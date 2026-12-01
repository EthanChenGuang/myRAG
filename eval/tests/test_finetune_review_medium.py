"""Phase 6.1 review mediums, second pass: M9 (duplicates across splits), the rest of M2 (bundle lock, no SDK retries,
failed calls charged), the rest of M10 (staging directories) and M3 (consent re-checked before publish)."""
import hashlib
import json
import os
import sys
import types
from datetime import UTC, datetime, timedelta

import httpx
import pytest
from finetune_fakes import FakeQueryLLM
from rag_sidecar.contracts.finetune import DatasetManifest, ExportedChunk, TokenPrice

from rag_eval.finetune import (
    budget,
    bundle,
    export,
    filters,
    generate,
    llm,
    prune,
    split,
)
from rag_eval.finetune.config import load_finetune_config
from rag_eval.finetune.filters import RawSyntheticQuery
from rag_eval.finetune.llm import LLMCallFailed
from rag_eval.paths import REPO_ROOT

TENANT_A = "o:00000000-0000-4000-8000-0000000000a1"
TENANT_B = "o:00000000-0000-4000-8000-0000000000b2"
TEXT = "This neutral sample paragraph describes record number {i} and its three generic attributes in plain words. "


def _uuid(n: int) -> str:
    return f"00000000-0000-4000-8000-{n:012d}"


def _sha(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def _chunk(n: int, *, tenant: str = TENANT_A, doc: int | None = None, split_name: str = "train", text: str | None = None):
    text = text if text is not None else (TEXT.format(i=n) * 8)[:420]
    return ExportedChunk(
        tenant_key=tenant,
        document_id=_uuid(doc if doc is not None else n),
        chunk_id=f"chunk-{n:03d}",
        chunk_index=0,
        content_hash=_sha(text),
        language="en",
        split=split_name,
        text=text,
        token_count=120,
        is_golden_test_evidence=False,
    )


def _write_bundle(root, chunks, *, run_id="run-1", tenants=(TENANT_A,)):
    run_dir = bundle.new_run_dir(root, run_id)
    sha = bundle.write_jsonl(run_dir / bundle.CHUNKS_FILE, chunks, ExportedChunk)
    bundle.write_manifest(
        run_dir,
        DatasetManifest(
            run_id=run_id,
            purpose="private" if len(tenants) == 1 else "deployment",
            split_rule="ft-sha256-first8hex-mod100-80-10-10",
            tenant_keys=sorted(tenants),
            chunks={},
            counts={},
            files={bundle.CHUNKS_FILE: sha},
            created_at="2026-11-26T00:00:00Z",
        ),
    )
    return run_dir


def _replace_chunks(run_dir, chunks):
    sha = bundle.write_jsonl(run_dir / bundle.CHUNKS_FILE, chunks, ExportedChunk)
    manifest = bundle.read_manifest(run_dir)
    bundle.write_manifest(run_dir, manifest.model_copy(update={"files": {**manifest.files, bundle.CHUNKS_FILE: sha}}))


def _gen_config(input_price=3.0, output_price=15.0):
    config = load_finetune_config()
    prices = config.prices.model_copy(
        update={"generator": TokenPrice(input_usd_per_mtok=input_price, output_usd_per_mtok=output_price)}
    )
    return config.model_copy(update={"prices": prices})


def _ledger(run_dir):
    path = run_dir / budget.SPEND_LEDGER
    return [json.loads(line) for line in path.read_text().splitlines()] if path.exists() else []


# --- M9: duplicates across splits -----------------------------------------------------------------------------------


def test_m9_chunks_sharing_content_take_the_strictest_split_of_their_documents():
    shared = "A shared neutral paragraph that two documents both carry word for word."
    rows = [
        _chunk(1, doc=1, split_name="train", text=shared),
        _chunk(2, doc=1, split_name="train"),
        _chunk(3, tenant=TENANT_B, doc=2, split_name="test", text=shared),
        _chunk(4, doc=3, split_name="train"),
        _chunk(5, doc=4, split_name="dev", text=_chunk(4).text),
        _chunk(6, doc=5, split_name="train"),
    ]
    unified, moved = split.unify_duplicate_splits(rows)
    by_doc = {(c.tenant_key, c.document_id): c.split for c in unified}
    assert by_doc[(TENANT_A, _uuid(1))] == "test"
    assert by_doc[(TENANT_B, _uuid(2))] == "test"
    assert by_doc[(TENANT_A, _uuid(3))] == "dev"
    assert by_doc[(TENANT_A, _uuid(4))] == "dev"
    assert by_doc[(TENANT_A, _uuid(5))] == "train"
    assert moved == 2
    assert [c.chunk_id for c in unified] == [c.chunk_id for c in rows]


def test_m9_documents_with_the_same_document_hash_share_a_split_across_tenants():
    rows = [
        _chunk(1, doc=1, split_name="train").model_copy(update={"document_content_hash": _sha("doc")}),
        _chunk(2, tenant=TENANT_B, doc=2, split_name="test").model_copy(update={"document_content_hash": _sha("doc")}),
    ]
    unified, moved = split.unify_duplicate_splits(rows)
    assert [c.split for c in unified] == ["test", "test"] and moved == 1


class _Supabase:
    """PostgREST fake for one tenant; consent answers come from `consents` in call order (last one repeats)."""

    def __init__(self, documents, chunks, consents=(True,)):
        self.tables = {"documents": documents, "document_chunks": chunks}
        self.consents = list(consents)
        self.consent_calls = 0

    def handler(self, request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/rpc/rag_finetune_consent_for_export"):
            body = json.loads(request.content)
            ok = self.consents[min(self.consent_calls, len(self.consents) - 1)]
            self.consent_calls += 1
            if not ok:
                return httpx.Response(403, json={"code": "42501", "message": "consent_refused: revoked"})
            return httpx.Response(200, json=body["p_tenant_keys"])
        table = request.url.path.rsplit("/", 1)[-1]
        params = dict(request.url.params)
        tenant = params["tenant_key"].removeprefix("eq.")
        rows = sorted((r for r in self.tables[table] if r["tenant_key"] == tenant), key=lambda r: r["id"])
        if "id" in params:
            rows = [r for r in rows if r["id"] > params["id"].removeprefix("gt.")]
        return httpx.Response(200, json=rows[: int(params.get("limit", "1000"))])

    def source(self):
        client = httpx.Client(transport=httpx.MockTransport(self.handler))
        return export.SupabaseExportSource("http://supabase.invalid", "service-key-placeholder", client=client)


def _train_doc_id(start: int) -> int:
    n = start
    while split.assign_document_split(TENANT_A, _uuid(n)) != "train":
        n += 1
    return n


def _doc_row(n, filename):
    return {"id": _uuid(n), "tenant_key": TENANT_A, "filename": filename, "content_hash": None, "language": "en"}


def _chunk_row(n, doc, text):
    return {
        "id": _uuid(500 + n),
        "document_id": _uuid(doc),
        "tenant_key": TENANT_A,
        "chunk_index": 0,
        "content": text,
        "content_hash": None,
        "language": "en",
        "metadata": {},
    }


def _golden(tmp_path, document_name):
    line = json.loads((REPO_ROOT / "eval" / "fixtures" / "golden.jsonl").read_text().splitlines()[0])
    line.update(
        {"id": "en-ambiguous-991", "split": "test", "gold_evidence": [{"document": document_name, "section": "S", "quote": "a neutral quote"}]}
    )
    path = tmp_path / "golden.jsonl"
    path.write_text(json.dumps(line) + "\n", encoding="utf-8")
    return path


def test_m9_export_forces_a_copy_of_a_forced_test_document_to_test(tmp_path):
    copy = _train_doc_id(10)
    shared = "A neutral paragraph that the forced document and its copy both carry word for word."
    fake = _Supabase(
        [_doc_row(1, "forced-one.en.md"), _doc_row(copy, "copy-of-forced.en.md")],
        [_chunk_row(1, 1, shared), _chunk_row(2, copy, shared), _chunk_row(3, copy, "Another neutral copy sentence.")],
    )
    result = export.run_export(
        tenants=[TENANT_A],
        purpose="private",
        out=tmp_path / "out",
        source=fake.source(),
        run_id="r-m9",
        golden_paths=[_golden(tmp_path, "forced-one.en.md")],
    )
    rows = bundle.read_jsonl(tmp_path / "out" / "r-m9" / bundle.CHUNKS_FILE, ExportedChunk)
    assert {row.split for row in rows} == {"test"}
    assert result.chunks == {"train": 0, "dev": 0, "test": 3}
    assert bundle.read_manifest(tmp_path / "out" / "r-m9").chunks == {"train": 0, "dev": 0, "test": 3}


def test_m9_generate_cache_key_includes_the_split():
    assert generate.cache_key("abc", "ft-generate-v1", "m", "train") != generate.cache_key("abc", "ft-generate-v1", "m", "test")
    expected = hashlib.sha256(b"abc|ft-generate-v1|m|test").hexdigest()
    assert generate.cache_key("abc", "ft-generate-v1", "m", "test") == expected


def test_m9_a_test_copy_of_a_train_chunk_is_not_served_the_train_queries_from_the_cache(tmp_path):
    train = _chunk(1, split_name="train")
    run_dir = _write_bundle(tmp_path / "out", [train])
    config = _gen_config()
    assert generate.run_generate(run_dir, budget_usd=1.0, llm=FakeQueryLLM(), config=config).exit_code == 0
    test_copy = _chunk(2, doc=2, split_name="test", text=train.text)
    _replace_chunks(run_dir, [train, test_copy])
    again = FakeQueryLLM()
    assert generate.run_generate(run_dir, budget_usd=1.0, llm=again, config=config).exit_code == 0
    assert again.generate_calls == 1


def _raw(chunk: ExportedChunk, query: str) -> RawSyntheticQuery:
    return RawSyntheticQuery(
        query_id=f"q-{chunk.chunk_id}",
        tenant_key=chunk.tenant_key,
        document_id=chunk.document_id,
        chunk_id=chunk.chunk_id,
        split=chunk.split,
        chunk_language="en",
        language="en",
        style="question",
        query=query,
        prompt_version="ft-generate-v1",
        model="fake-generator",
    )


def test_m9_filter_drops_a_train_query_that_also_appears_in_test():
    train = _chunk(1, split_name="train", text="The sample retention period is 24 months from the creation date.")
    test = _chunk(2, doc=2, split_name="test", text="The held out record describes one generic attribute in plain words.")
    other = _chunk(3, doc=3, split_name="dev", text="Another neutral record lists two plain attributes for testing.")
    chunks_by_key = {(c.tenant_key, c.chunk_id): c for c in (train, test, other)}
    query = "how long do we keep a sample around"
    candidates = [
        filters._Candidate(_raw(train, query), False),
        filters._Candidate(_raw(other, "How long do we keep a sample around?"), False),
        filters._Candidate(_raw(other.model_copy(update={"chunk_id": "chunk-004"}), "which record lists attributes"), False),
        filters._Candidate(_raw(test, query), True),
    ]
    chunks_by_key[(TENANT_A, "chunk-004")] = other.model_copy(update={"chunk_id": "chunk-004"})
    filters.apply_rules(candidates, chunks_by_key, filters.GoldenIndex([]), load_finetune_config().filters)
    assert [c.reason for c in candidates] == ["near_duplicate", "near_duplicate", None, None]


# --- M2: bundle lock, SDK retries off, failed calls charged ----------------------------------------------------------


def test_m2_the_anthropic_client_is_built_with_sdk_retries_off(monkeypatch):
    seen: dict = {}
    fake = types.ModuleType("anthropic")
    fake.Anthropic = lambda **kwargs: seen.update(kwargs) or object()
    monkeypatch.setitem(sys.modules, "anthropic", fake)
    llm._default_client_factory("placeholder")
    assert seen["max_retries"] == 0


class _Unknown(Exception):
    pass


class _BadRequest(Exception):
    status_code = 400


class _Overloaded(Exception):
    status_code = 529


def _adapter(errors: list):
    config = load_finetune_config()

    class Messages:
        def create(self, **kwargs):
            raise errors[0] if len(errors) == 1 else errors.pop(0)

    return llm.AnthropicQueryLLM(
        config, client_factory=lambda key: types.SimpleNamespace(messages=Messages()), sleep=lambda seconds: None
    )


@pytest.mark.parametrize(
    "error,billed,retryable",
    [(_Unknown("u"), True, False), (_Overloaded("o"), True, True), (_BadRequest("b"), False, False)],
)
def test_m2_a_provider_failure_says_whether_it_may_be_billed_and_retried(monkeypatch, error, billed, retryable):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "placeholder-key")
    with pytest.raises(LLMCallFailed) as caught:
        _adapter([error]).submit_queries(
            llm.GenerationRequest(chunks=(llm.GenerationChunk(0, "en", "x"),), styles=("keyword",), prompt_version="v")
        )
    assert caught.value.billed is billed
    assert caught.value.retryable is retryable


def test_m2_a_timeout_class_name_is_retryable_and_billed(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "placeholder-key")
    timeout = type("APITimeoutError", (Exception,), {})("t")
    with pytest.raises(LLMCallFailed) as caught:
        _adapter([timeout]).submit_queries(
            llm.GenerationRequest(chunks=(llm.GenerationChunk(0, "en", "x"),), styles=("keyword",), prompt_version="v")
        )
    assert caught.value.billed and caught.value.retryable


def test_m2_a_missing_key_is_neither_billed_nor_retryable(monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    with pytest.raises(LLMCallFailed) as caught:
        _adapter([]).submit_queries(
            llm.GenerationRequest(chunks=(llm.GenerationChunk(0, "en", "x"),), styles=("keyword",), prompt_version="v")
        )
    assert not caught.value.billed and not caught.value.retryable


class _Flaky(FakeQueryLLM):
    def __init__(self, failures: list[LLMCallFailed]):
        super().__init__()
        self.failures = failures
        self.attempts = 0

    def submit_queries(self, request):
        self.attempts += 1
        if self.failures:
            raise self.failures.pop(0)
        return super().submit_queries(request)


def test_m2_generate_retries_a_retryable_failure_and_charges_each_failed_attempt(tmp_path):
    run_dir = _write_bundle(tmp_path / "out", [_chunk(1)])
    config = _gen_config()
    flaky = _Flaky([LLMCallFailed("timeout", billed=True, retryable=True)])
    result = generate.run_generate(run_dir, budget_usd=1.0, llm=flaky, config=config)
    assert result.exit_code == 0 and result.report.complete
    assert flaky.attempts == 2
    batch = generate.plan_batches(generate.load_chunks(run_dir), config)[0]
    estimate = budget.cost_usd(generate.worst_case_batch_usage(batch, config), config.prices.generator)
    rows = _ledger(run_dir)
    assert [row.get("kind") for row in rows] == ["failed_call", "call"]
    assert rows[0]["cost_usd"] == pytest.approx(estimate)
    assert result.report.cumulative_spent_usd == pytest.approx(sum(row["cost_usd"] for row in rows))


def test_m2_generate_stops_after_the_last_attempt_and_charges_every_billed_one(tmp_path):
    run_dir = _write_bundle(tmp_path / "out", [_chunk(1)])
    failures = [LLMCallFailed("overloaded", billed=True, retryable=True) for _ in range(budget.MAX_CALL_ATTEMPTS)]
    flaky = _Flaky(failures)
    result = generate.run_generate(run_dir, budget_usd=1.0, llm=flaky, config=_gen_config())
    assert result.exit_code == 1 and result.report.stopped_reason == "llm_error"
    assert flaky.attempts == budget.MAX_CALL_ATTEMPTS
    assert [row["kind"] for row in _ledger(run_dir)] == ["failed_call"] * budget.MAX_CALL_ATTEMPTS


def test_m2_an_unbilled_failure_is_not_charged_or_retried(tmp_path):
    run_dir = _write_bundle(tmp_path / "out", [_chunk(1)])
    flaky = _Flaky([LLMCallFailed("bad_request", billed=False, retryable=False)])
    result = generate.run_generate(run_dir, budget_usd=1.0, llm=flaky, config=_gen_config())
    assert result.exit_code == 1 and flaky.attempts == 1
    assert _ledger(run_dir) == []


def test_m2_a_retry_that_would_cross_the_budget_is_not_made(tmp_path):
    run_dir = _write_bundle(tmp_path / "out", [_chunk(1)])
    config = _gen_config()
    batch = generate.plan_batches(generate.load_chunks(run_dir), config)[0]
    estimate = budget.cost_usd(generate.worst_case_batch_usage(batch, config), config.prices.generator)
    flaky = _Flaky([LLMCallFailed("timeout", billed=True, retryable=True)])
    result = generate.run_generate(run_dir, budget_usd=estimate * 1.5, llm=flaky, config=config)
    assert result.exit_code == 5 and result.report.stopped_reason == "budget"
    assert flaky.attempts == 1


def test_m2_generate_refuses_a_bundle_another_run_holds(tmp_path, capsys):
    run_dir = _write_bundle(tmp_path / "out", [_chunk(1)])
    fake = FakeQueryLLM()
    with budget.bundle_lock(run_dir):
        result = generate.run_generate(run_dir, budget_usd=1.0, llm=fake, config=_gen_config())
    assert result.exit_code == 1
    assert "bundle_locked" in capsys.readouterr().err
    assert fake.generate_calls == 0
    assert generate.run_generate(run_dir, budget_usd=1.0, llm=fake, config=_gen_config()).exit_code == 0


def test_m2_filter_refuses_a_bundle_another_run_holds(tmp_path, capsys):
    run_dir = _write_bundle(tmp_path / "out", [_chunk(1)])
    generate.run_generate(run_dir, budget_usd=1.0, llm=FakeQueryLLM(), config=_gen_config())
    judge = FakeQueryLLM()
    config = load_finetune_config()
    config = config.model_copy(
        update={"prices": config.prices.model_copy(update={"judge": TokenPrice(input_usd_per_mtok=3.0, output_usd_per_mtok=15.0)})}
    )
    with budget.bundle_lock(run_dir):
        result = filters.run_filter(run_dir, budget_usd=1.0, llm=judge, config=config)
    assert result.exit_code == 1
    assert "bundle_locked" in capsys.readouterr().err
    assert judge.judge_calls == 0


def test_m2_the_lock_is_exclusive_and_released():
    import tempfile
    from pathlib import Path

    with tempfile.TemporaryDirectory() as tmp:
        run_dir = Path(tmp)
        with budget.bundle_lock(run_dir), pytest.raises(budget.BundleLocked), budget.bundle_lock(run_dir):
            pass
        with budget.bundle_lock(run_dir):
            pass


# --- M10: staging directories --------------------------------------------------------------------------------------

NOW = datetime(2026, 11, 26, 12, 0, tzinfo=UTC)


def _staging(root, name, files=("chunks.jsonl", ".chunks.jsonl.123.tmp"), age_days=0):
    directory = root / name
    directory.mkdir(parents=True)
    for file in files:
        (directory / file).write_text("a neutral synthetic sentence")
    stamp = (NOW - timedelta(days=age_days)).timestamp()
    for path in [directory, *directory.rglob("*")]:
        os.utime(path, (stamp, stamp))
    return directory


def test_m10_a_tenant_prune_deletes_export_and_kit_staging_directories(tmp_path, capsys):
    partial = _staging(tmp_path, ".partial-abc123")
    kit = _staging(tmp_path, ".kit-a.4242.staging", files=("train_ntuple.jsonl", "training-config.json"))
    result = prune.run_prune(tmp_path, tenant=TENANT_A, now=NOW)
    assert result.exit_code == 0
    assert not partial.exists() and not kit.exists()
    assert sorted(result.deleted) == [".kit-a.4242.staging", ".partial-abc123"]
    assert "a neutral" not in capsys.readouterr().out


def test_m10_an_age_prune_deletes_old_staging_directories_and_keeps_fresh_ones(tmp_path):
    old = _staging(tmp_path, ".partial-old", age_days=40)
    fresh = _staging(tmp_path, ".partial-new", age_days=0)
    result = prune.run_prune(tmp_path, older_than_days=30, now=NOW)
    assert result.exit_code == 0
    assert not old.exists() and fresh.is_dir()


def test_m10_a_tenant_prune_fails_on_a_directory_without_a_manifest_that_holds_text(tmp_path, capsys):
    stray = tmp_path / "loose-kit"
    stray.mkdir()
    (stray / "train_ntuple.jsonl").write_text("a neutral synthetic sentence")
    (tmp_path / "empty-notes").mkdir()
    result = prune.run_prune(tmp_path, tenant=TENANT_A, now=NOW)
    assert result.exit_code == 1
    assert result.skipped == ["loose-kit"]
    assert (stray / "train_ntuple.jsonl").is_file()
    assert "no_manifest" in capsys.readouterr().err


# --- M3: consent re-checked before the bundle is published -------------------------------------------------------


def test_m3_export_rechecks_consent_before_publishing_and_leaves_nothing_on_a_revoke(tmp_path):
    fake = _Supabase(
        [_doc_row(1, "one.en.md")], [_chunk_row(1, 1, "A neutral sentence about entry one.")], consents=(True, False)
    )
    with pytest.raises(export.ExportRefused) as caught:
        export.run_export(
            tenants=[TENANT_A], purpose="private", out=tmp_path / "out", source=fake.source(), run_id="r-m3", golden_paths=[]
        )
    assert caught.value.code == "consent_refused"
    assert fake.consent_calls == 2
    assert list((tmp_path / "out").iterdir()) == []
