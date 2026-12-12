"""rag_eval.phase9_gate (plan 09-26; D-20, D-43, CAP-10). Registered files and synthetic run directories in invented vocabulary."""

import json
import math
from hashlib import sha256
from pathlib import Path

import pytest
from pydantic import ValidationError
from rag_sidecar.contracts.eval_run import RagTrace, RunManifest
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.latency import LatencyBudgets, StageLatency
from rag_sidecar.contracts.report import MetricValue
from rag_sidecar.contracts.retrieval import VersionRange

import rag_eval.phase9_gate as gate_module
from rag_eval.golden_io import write_golden
from rag_eval.metrics import score_items
from rag_eval.phase_compare import SwitchComparisonSpec
from rag_eval.refusal_text import load_refusal_texts
from rag_eval.report import build_report

REPO = Path(__file__).resolve().parents[2]
RUNS_DIR = REPO / "eval" / "config" / "runs"
COMPARISON_FILE = REPO / "eval" / "config" / "phase9-comparison.json"
GATES_FILE = REPO / "eval" / "config" / "phase9-gates.json"
MODES = ("prechunked", "ingest")


def _main(*argv: str) -> int:
    main = getattr(gate_module, "main", None)
    assert callable(main), "rag_eval.phase9_gate.main is missing"
    return main(list(argv))


# ---------- the registered table of 09-GATES.md, "Run configurations"

PHASE_OFF = {
    "RAG_REFERENCE_KEYS": "false",
    "RAG_REFERENCE_EXPANSION": "off",
    "RAG_AS_OF_FILTER": "false",
    "RAG_AS_OF_PROPOSE": "false",
    "RAG_IMPORT_VALIDITY": "false",
}
REFERENCE = {
    "RAG_PIPELINE": "v2",
    "RAG_LEXICAL_SEARCH": "true",
    "RAG_VERSION_SCOPE": "true",
    "RAG_RERANKER": "none",
    "RAG_QUERY_LAYER": "false",
    **PHASE_OFF,
}
# Owner amendment 2026-12-12 (09-GATES.md, decision 1): dense scoring of past versions (plan 09-34) in cap-all-on and its children.
ALL_ON_DELTA = {
    "RAG_REFERENCE_KEYS": "true",
    "RAG_REFERENCE_EXPANSION": "on",
    "RAG_AS_OF_FILTER": "true",
    "RAG_IMPORT_VALIDITY": "true",
    "RAG_VERSION_SCOPE_DENSE": "query_time",
}
LAYER_DELTA = {
    "RAG_QUERY_LAYER": "true",
    "RAG_QUERY_DATE_NORMALIZE": "true",
    "RAG_QUERY_CONDENSE": "false",
    "RAG_QUERY_EXPAND": "false",
    "RAG_QUERY_DECOMPOSE": "false",
    "RAG_QUERY_TRANSLATE": "false",
    "RAG_QUERY_HYDE": "false",
}
# name -> (parent, the registered difference from the parent)
REGISTERED = {
    "cap-reference": (None, REFERENCE),
    "cap-all-on": ("cap-reference", ALL_ON_DELTA),
    "cap-keys": ("cap-reference", {"RAG_REFERENCE_KEYS": "true"}),
    "cap-expansion": ("cap-reference", {"RAG_REFERENCE_KEYS": "true", "RAG_REFERENCE_EXPANSION": "on"}),
    "cap-as-of": ("cap-reference", {"RAG_AS_OF_FILTER": "true"}),
    "cap-validity": ("cap-reference", {"RAG_IMPORT_VALIDITY": "true"}),
    "cap-layer": ("cap-all-on", LAYER_DELTA),
    "cap-proposal": ("cap-layer", {"RAG_AS_OF_PROPOSE": "true"}),
}


def _registered_env(name: str) -> dict[str, str]:
    parent, delta = REGISTERED[name]
    return {**(_registered_env(parent) if parent else {}), **delta}


def _diff(env: dict[str, str], parent: dict[str, str]) -> dict[str, str]:
    assert set(parent) <= set(env), "a configuration never drops a key of its parent"
    return {key: value for key, value in env.items() if parent.get(key) != value}


def _config(name: str) -> dict:
    path = RUNS_DIR / f"{name}.json"
    assert path.is_file(), f"{path.name} is missing"
    return json.loads(path.read_text(encoding="utf-8"))


def env_problems(name: str, config: dict) -> list[str]:
    problems: list[str] = []
    if set(config) != {"name", "env", "overrides"}:
        problems.append(f"{name}: keys {sorted(config)}")
    if config.get("name") != name or config.get("overrides") is not None:
        problems.append(f"{name}: name or overrides")
    expected = _registered_env(name)
    extra = sorted(set(config.get("env", {})) - set(expected))
    if extra:
        problems.append(f"{name}: unregistered keys {extra}")
    if config.get("env") != expected:
        problems.append(f"{name}: env differs from the registered table")
    return problems


@pytest.mark.parametrize("name", sorted(REGISTERED))
def test_run_configuration_env_equals_the_registered_table(name):
    assert env_problems(name, _config(name)) == []


@pytest.mark.parametrize("name", sorted(n for n, (parent, _) in REGISTERED.items() if parent))
def test_each_configuration_differs_from_its_parent_by_exactly_the_registered_switches(name):
    parent, delta = REGISTERED[name]
    assert _diff(_config(name)["env"], _config(parent)["env"]) == delta


def test_reference_sets_no_reranker_key_base_url_or_language():
    for name in REGISTERED:
        env = _config(name)["env"]
        assert env["RAG_RERANKER"] == "none"
        assert not any(("KEY" in key and key != "RAG_REFERENCE_KEYS") or "BASE_URL" in key or "SUPPORTED_LANGUAGES" in key for key in env)
        assert "RAG_INGEST_PIPELINE" not in env


def test_an_extra_key_in_a_configuration_is_refused():
    config = _config("cap-all-on")
    tampered = {**config, "env": {**config["env"], "RAG_RESULT_DIVERSITY": "mmr"}}
    assert any("unregistered keys" in problem for problem in env_problems("cap-all-on", tampered))


def test_a_changed_value_in_a_configuration_is_refused():
    config = _config("cap-keys")
    tampered = {**config, "env": {**config["env"], "RAG_REFERENCE_EXPANSION": "on"}}
    assert env_problems("cap-keys", tampered) != []


def test_exactly_eight_cap_configurations_exist():
    assert sorted(path.stem for path in RUNS_DIR.glob("cap-*.json")) == sorted(REGISTERED)


# ---------- the main-set comparison spec (G9-OFF-1, G9-MAIN-1, G9-MAIN-2)


def _comparison_raw() -> dict:
    assert COMPARISON_FILE.is_file(), "eval/config/phase9-comparison.json is missing"
    return json.loads(COMPARISON_FILE.read_text(encoding="utf-8"))


def test_comparison_spec_validates_with_the_registered_runs():
    spec = SwitchComparisonSpec.model_validate(_comparison_raw())
    assert spec.phase == "09" and spec.schema_version == 2
    assert spec.baselines == {"prechunked": "eval/baselines/fixture-baseline.json", "ingest": "eval/baselines/fixture-ingest-baseline.json"}
    assert (spec.no_slice_drop_rule.version, spec.no_slice_drop_rule.min_gate_n) == (2, 10)
    runs = {run.name: run for run in spec.runs}
    expected = [f"main-all-off-{mode}" for mode in MODES] + [
        f"main-cap-{name}-{mode}" for mode in MODES for name in ("reference", "all-on", "layer", "proposal")
    ]
    assert [run.name for run in spec.runs] == expected
    for mode in MODES:
        off = runs[f"main-all-off-{mode}"]
        assert off.base is None and off.env == {} and off.switches == {} and off.checks == ["gate", "paired_all_zero"]
        reference = runs[f"main-cap-reference-{mode}"]
        assert reference.base == "eval/config/runs/cap-reference.json" and reference.checks == ["report_only"]
        on = runs[f"main-cap-all-on-{mode}"]
        assert on.base == "eval/config/runs/cap-all-on.json" and on.baseline_run == reference.name
        names = [check if isinstance(check, str) else check.name for check in on.checks]
        assert names == ["gate", "retrieval_unchanged", f"refusals_unchanged:{reference.name}"]
        # Owner amendment 2 of 2026-12-12 (09-GATES.md): version_compare and the listed same-cause items may only gain.
        unchanged = on.checks[1]
        assert unchanged.reference == reference.name and unchanged.exclude_categories == []
        assert unchanged.gain_only_categories == ["version_compare"]
        assert [item.id for item in unchanged.gain_only_items] == ["it-general-007", "zh-general-008"]
        assert all("RAG_VERSION_SCOPE_DENSE=query_time" in item.cause for item in unchanged.gain_only_items)
        for name in ("layer", "proposal"):
            run = runs[f"main-cap-{name}-{mode}"]
            assert run.base == f"eval/config/runs/cap-{name}.json" and run.checks == ["report_only"]
        assert all(run.fixture_mode == run.name.rsplit("-", 1)[1] for run in spec.runs)


def test_an_all_on_run_naming_the_other_modes_reference_is_refused():
    raw = _comparison_raw()
    for run in raw["runs"]:
        if run["name"] == "main-cap-all-on-ingest":
            run["baseline_run"] = "main-cap-reference-prechunked"
    with pytest.raises(ValidationError, match="baseline_run"):
        SwitchComparisonSpec.model_validate(raw)


def test_a_refusal_reference_of_the_other_mode_is_refused():
    raw = _comparison_raw()
    for run in raw["runs"]:
        if run["name"] == "main-cap-all-on-ingest":
            run["checks"] = ["gate", {"kind": "refusals_unchanged", "reference": "main-cap-reference-prechunked"}]
    with pytest.raises(ValidationError, match="refusals_unchanged"):
        SwitchComparisonSpec.model_validate(raw)


def test_the_module_exposes_the_cli_frame():
    assert (gate_module.EXIT_PASS, gate_module.EXIT_FAIL, gate_module.EXIT_INVALID, gate_module.EXIT_INTERNAL) == (0, 1, 2, 70)
    assert callable(gate_module.load_spec) and callable(gate_module.evaluate_phase9)
    with pytest.raises(SystemExit):
        _main("--help")


# ---------- Task 2: the gates file and the fixture gates on synthetic run directories




REGISTERED_NUMBERS = {"rank_floor_share": 0.95, "first_place_share": 0.95, "structural_max": 0, "expansion_token_budget": 800}
REGISTERED_COMPOSITION = {
    "feature:point_in_time": 21,
    "feature:reference_lookup": 30,
    "feature:reference_unresolved": 12,
    "feature:reference_expansion": 15,
    "feature:as_of_proposal": 12,
}
CONFIGS = ("reference", "all-on", "keys", "expansion", "as-of", "validity", "layer", "proposal")
GATE_IDS = ("G9-B-3", "G9-B-5", "G9-C-1", "G9-C-2", "G9-C-3", "G9-C-4", "G9-C-5")

HANDBOOK = "kelvo-handbook.en.md"
GUIDE = "kelvo-guide.en.md"
SHEET = "kelvo-sheet.en.md"
PLAIN = "fendel-notes.en.md"
QUOTES = {"1": "the drimble rests fourteen pell", "2": "the drimble rests seventeen pell", "3": "the drimble rests twentyone pell"}
GUIDE_QUOTE = "the pellam holds nine sorrels"
SHEET_QUOTE = "the vintor spans six brells"
VERSION_OF_DATE = {"2023-06-15": "1", "2024-06-15": "2", "2025-06-15": "3"}
QUESTION = "which brask keeps the quenmar tally"
SPELLINGS = ("klv one point one", "kelvo unit 1.1")
MARKER = "[Referenced context, cited by "
SECRET_TEXTS = (*QUOTES.values(), GUIDE_QUOTE, SHEET_QUOTE, QUESTION, *SPELLINGS, "fendel fact")


def _manifest_data() -> dict:
    return {
        "description": "synthetic",
        "units": [
            {"id": "en-handbook-1.1", "language": "en", "document": HANDBOOK, "files": {v: f"kelvo-handbook.v{v}.en.md" for v in QUOTES},
             "doc_key": "kelvo", "unit_path": ["1", "1.1"], "quotes": dict(QUOTES)},
            {"id": "en-guide-2.1", "language": "en", "document": GUIDE, "files": {"1": GUIDE}, "doc_key": "kelguide", "unit_path": ["2", "2.1"],
             "quotes": {"1": GUIDE_QUOTE}},
            {"id": "en-sheet-3.1", "language": "en", "document": SHEET, "files": {"1": SHEET}, "doc_key": "kelsheet", "unit_path": ["3", "3.1"],
             "quotes": {"1": SHEET_QUOTE}},
        ],
        "citations": [{"from": "en-guide-2.1", "to": "en-sheet-3.1"}],
        "reference_cases": [
            *[
                {"id": f"en-lookup-{n:02d}", "language": "en", "kind": "lookup", "spellings": list(SPELLINGS), "unit": "en-handbook-1.1",
                 "alias": "imported", "as_of": "2024-06-15" if n == 0 else None}
                for n in range(15)
            ],
            *[
                {"id": f"en-unres-{n:02d}", "language": "en", "kind": "unresolved", "spellings": [SPELLINGS[0]], "unit": None, "alias": "none",
                 "as_of": None}
                for n in range(12)
            ],
        ],
    }


def _gi(item_id, *, tags, answerable=True, gold=(), as_of=None, category="exact_term", split="dev") -> GoldenItem:
    return GoldenItem(
        id=item_id,
        question=QUESTION,
        language="en",
        category=("no_answer" if not answerable else category),
        answerable=answerable,
        expected_answer="tally" if answerable else None,
        gold_evidence=[{"document": doc, "section": "1. Bel", "quote": quote} for doc, quote in gold],
        review_status="approved",
        provenance="synthetic_fixture",
        split=split,
        retrieval_filters={"as_of": as_of} if as_of else None,
        tags=list(tags),
    )


def _cap_golden() -> list[GoldenItem]:
    items: list[GoldenItem] = []
    dates = list(VERSION_OF_DATE)
    for n in range(21):
        date = dates[n % 3]
        items.append(_gi(f"cap-en-pit-{n:03d}", tags=["feature:point_in_time", f"asked_date:{date}"], gold=[(HANDBOOK, QUOTES[VERSION_OF_DATE[date]])], as_of=date))
    items.append(_gi("cap-en-pit-900", tags=["feature:point_in_time", "asked_date:2022-06-15"], answerable=False, as_of="2022-06-15"))
    items.append(_gi("cap-en-pit-901", tags=["feature:point_in_time"], gold=[(HANDBOOK, QUOTES["3"])]))
    for n in range(15):
        for s in range(2):
            as_of = "2024-06-15" if n == 0 else None
            quote = QUOTES["2"] if as_of else QUOTES["3"]
            items.append(_gi(f"cap-en-ref-{n:02d}{s}", tags=["feature:reference_lookup", f"ref_case:en-lookup-{n:02d}"], gold=[(HANDBOOK, quote)], as_of=as_of))
    for n in range(12):
        items.append(_gi(f"cap-en-unr-{n:03d}", tags=["feature:reference_unresolved", f"ref_case:en-unres-{n:02d}"], answerable=False))
    for n in range(15):
        items.append(_gi(f"cap-en-exp-{n:03d}", tags=["feature:reference_expansion"], gold=[(GUIDE, GUIDE_QUOTE), (SHEET, SHEET_QUOTE)]))
    items.append(_gi("cap-en-exp-900", tags=["feature:reference_expansion"], answerable=False))
    for n in range(12):
        items.append(_gi(f"cap-en-prop-{n:03d}", tags=["feature:as_of_proposal", "asked_date:2024-06-15"], gold=[(HANDBOOK, QUOTES["2"])]))
    for n in range(12):
        items.append(_gi(f"cap-en-plain-{n:03d}", tags=[], gold=[(PLAIN, f"fendel fact {n}")], category="general"))
    return items


def _cid(doc: str, content: str) -> str:
    return "c-" + sha256(f"{doc}|{content}".encode()).hexdigest()[:16]


def _chunk(doc, content, rank, legs=None):
    return {"rank": rank, "chunk_id": _cid(doc, content), "document_id": f"d-{doc}", "document_name": doc, "content": content,
            "similarity": 0.5, "has_image": False, "legs": legs or {"dense": rank}}


def _kept(doc, content, rank):
    return {"rank": rank, "chunk_id": _cid(doc, content), "document_id": f"d-{doc}", "document_name": doc, "content": content,
            "similarity": 0.5, "kept_by": "similarity"}


def _ref_block(matched, resolved, unresolved, leg_ids=(), expansion=None):
    block = {"resolve": {"matched": matched, "resolved": resolved, "unresolved": unresolved, "ambiguous": 0, "doc_only": 0, "capped": 0}}
    if leg_ids:
        block["leg"] = {"chunk_ids": list(leg_ids), "leg_only": 0, "reserved": 0}
    if expansion is not None:
        block["expansion"] = expansion
    return block


def _tag(item: GoldenItem, prefix: str) -> str | None:
    return next((tag[len(prefix):] for tag in item.tags if tag.startswith(prefix)), None)


FILLER = [(PLAIN, f"filler sorrel {n}") for n in range(12)]


def _cap_trace(item: GoldenItem, config: str, bad: frozenset[str]) -> RagTrace:
    keys = config in ("keys", "all-on", "expansion", "layer", "proposal")
    refused = not item.answerable
    candidates: list[tuple[str, str, dict | None]] = []
    kept: list[tuple[str, str]] = []
    context_parts: list[str] = []
    reference = _ref_block(0, 0, 0) if keys else None
    config_hash = "h-base"
    version_scope = None
    tokens = 100
    case = _tag(item, "ref_case:")
    feature = next((t for t in item.tags if t.startswith("feature:")), None)
    if refused:
        if case is not None and keys:
            reference = _ref_block(1, 0, 1)
        if feature == "feature:reference_unresolved" and config == "keys":
            if "unresolved_candidates" in bad:
                candidates = [(PLAIN, "stray sorrel", None)]
            if "unresolved_hash" in bad:
                config_hash = "h-other"
            if "refusal" in bad:
                refused = False
        trace_refused = refused
    else:
        gold_doc, gold_quote = item.gold_evidence[0].document, item.gold_evidence[0].quote
        trace_refused = False
        first = (gold_doc, gold_quote, None)
        if case is not None and keys:
            first = (gold_doc, gold_quote, {"ref:0": 1, "dense": 1})
            if "ref_unit" in bad and item.id.startswith("cap-en-ref-03"):
                first = (PLAIN, "stray sorrel", {"ref:0": 1, "dense": 1})
            reference = _ref_block(1, 1, 0, leg_ids=[_cid(first[0], first[1])])
            config_hash = f"h-{case}"
            if "pair_hash" in bad and item.id == "cap-en-ref-051":
                config_hash = "h-split"
        candidates = [first] + [(doc, content, None) for doc, content in FILLER]
        if "plain_drop" in bad and config == "all-on" and feature is None:
            first = FILLER[0] + (None,)
            candidates = [(doc, content, None) for doc, content in FILLER]
        if "rank" in bad and config == "all-on" and item.id in ("cap-en-pit-000", "cap-en-pit-001"):
            candidates = [(doc, content, None) for doc, content in FILLER] + [first]
        if "proposal_rank" in bad and config == "proposal" and item.id in ("cap-en-prop-000",):
            candidates = [(doc, content, None) for doc, content in FILLER] + [first]
        kept = [(first[0], first[1])]
        if "wrong_version" in bad and config == "all-on" and item.id == "cap-en-pit-004":
            kept.append((HANDBOOK, QUOTES["3"] if gold_quote != QUOTES["3"] else QUOTES["1"]))
        context_parts.append(f"[S1] {first[1]}")
        if feature == "feature:as_of_proposal" and config == "proposal":
            version_scope = {"from": "2024-06-15", "to": "2024-06-15"}
        if feature == "feature:reference_expansion" and config == "expansion":
            extra_tokens = 900 if "budget" in bad else 200
            kept.append((SHEET, SHEET_QUOTE))
            if "prefix" in bad:
                kept.reverse()
            context_parts.append(f"{MARKER}S1]\n[S2] {SHEET_QUOTE}")
            tokens += extra_tokens
            reference = _ref_block(0, 0, 0, expansion={"appended_chunk_ids": [_cid(SHEET, SHEET_QUOTE)], "appended_tokens": extra_tokens, "budget_tokens": 800})
    answer = None
    if feature == "feature:reference_expansion" and refused and config == "expansion" and "expansion_no_answer" in bad:
        trace_refused = False
        answer = "Based on general knowledge, the answer is yes."
    if feature == "feature:reference_expansion" and refused and config in ("expansion", "keys") and "expansion_text_refusal" in bad:
        trace_refused = False
        answer = load_refusal_texts()[item.language][0]
    if "missing_tokens" in bad:
        tokens = None
    return RagTrace.model_validate(
        {
            "item_id": item.id,
            "query": item.question,
            "query_context": {"is_temporal_query": False, "is_financial_query": False, "required_precision": "low",
                              "suggested_threshold": 0.3, "search_strategy": "semantic_only"},
            "retrieval_strategy": "standard",
            "candidates": [_chunk(doc, content, rank, legs) for rank, (doc, content, legs) in enumerate(candidates, start=1)],
            "kept": [_kept(doc, content, rank) for rank, (doc, content) in enumerate(kept, start=1)],
            "used_documents": [],
            "context": "\n".join(context_parts),
            "refused": trace_refused,
            "refusal_reason": "no_relevant_context" if trace_refused else None,
            **({"answer": answer} if answer is not None else {}),
            "retrieval_config_hash": config_hash,
            "context_tokens": tokens,
            "citations": [],
            "stage_latency_ms": {},
            "effective_config": {"rag_env": {}, "rag_prompt_sha256": {}, "deployment_mode": "single", "embedding_model": "fixture", "endpoint_version": "1"},
            "config_hash": "0" * 64,
            **({"version_scope": version_scope} if version_scope else {}),
            **({"reference": reference} if reference is not None and "no_reference_block" not in bad else {}),
        }
    )


def _run_manifest(golden_path: Path, run_id: str) -> RunManifest:
    return RunManifest.model_validate(
        {"run_id": run_id, "tier": "smoke", "created_at": "2026-01-01T00:00:00Z", "git_sha": None, "deployment_mode": "single",
         "embedder": {"id": "fixture-embedder", "version": "3", "source_sha256": "e" * 64}, "corpus_sha256": "c" * 64,
         "golden_path": str(golden_path), "golden_sha256": "g" * 64, "golden_filter": {"review_statuses": ["approved"], "gate_split": "dev"},
         "sql_sha256": {}, "request_options": {"max_results": 10}, "effective_config_hash": "h" * 64, "run_config_hash": "r" * 64,
         "item_count": 1, "edge_errors": 0}
    )


def _main_trace(item: GoldenItem, run: str, main_bad: frozenset[str]) -> RagTrace:
    from rag_sidecar.contracts.eval_run import TraceReference

    trace = _cap_trace(item, "reference", frozenset())
    update: dict = {}
    first = item.id == "main-000"
    if run.startswith("main-cap-all-on") and first and "matched" in main_bad:
        update["reference"] = TraceReference.model_validate(_ref_block(1, 1, 0))
    if run.startswith("main-cap-all-on") and first and "one_day" in main_bad:
        update["version_scope"] = VersionRange.model_validate({"from": "2024-06-15", "to": "2024-06-15"})
    if run.startswith("main-cap-proposal") and "proposal_moves" in main_bad:
        moved = list(reversed(trace.candidates))
        update["candidates"] = [candidate.model_copy(update={"rank": rank}) for rank, candidate in enumerate(moved, start=1)]
    return trace.model_copy(update=update) if update else trace


def _write_run(reports: Path, name: str, golden_path: Path, golden: list[GoldenItem], traces: list[RagTrace], *, invalid_rate: float | None = 0.0,
               latency: dict | None = None):
    directory = reports / name
    directory.mkdir(parents=True)
    manifest = _run_manifest(golden_path, name)
    report = build_report(manifest, score_items(traces, golden), golden, traces)
    if invalid_rate is not None:
        report = report.model_copy(update={"invalid_citation_rate": MetricValue(value=invalid_rate, n=10)})
    if latency is not None:
        report = report.model_copy(update={"latency": {**(report.latency or {}), **{stage: StageLatency(**value) for stage, value in latency.items()}}})
    (directory / "report.json").write_text(report.model_dump_json(), encoding="utf-8")
    (directory / "traces.jsonl").write_text("".join(trace.model_dump_json() + "\n" for trace in traces), encoding="utf-8")
    (directory / "run.json").write_text(manifest.model_dump_json(), encoding="utf-8")
    return report


def _gates_raw() -> dict:
    assert GATES_FILE.is_file(), "eval/config/phase9-gates.json is missing"
    return json.loads(GATES_FILE.read_text(encoding="utf-8"))


def _cap_world(tmp_path: Path, *, bad: frozenset[str] = frozenset(), golden: list[GoldenItem] | None = None, run_golden: Path | None = None,
               spec_update: dict | None = None, invalid_rate: float | None = 0.0, main_bad: frozenset[str] = frozenset(),
               latency: dict | None = None, seeding: int | None = 3) -> Path:
    golden = golden if golden is not None else _cap_golden()
    tmp_path.mkdir(parents=True, exist_ok=True)
    golden_path = tmp_path / "cap-golden.jsonl"
    write_golden(golden_path, golden)
    manifest_path = tmp_path / "cap-manifest.json"
    manifest_path.write_text(json.dumps(_manifest_data()), encoding="utf-8")
    reports = tmp_path / "harness"
    raw = _gates_raw()
    fx = [run["name"] for run in raw["runs"]]
    for name in fx:
        config = name[len("fx-"):].rsplit("-", 1)[0]
        traces = [_cap_trace(item, config, bad) for item in golden]
        _write_run(reports, name, run_golden or golden_path, golden, traces, invalid_rate=invalid_rate if config == "expansion" else 0.0,
                   latency=latency if config == "all-on" else None)
        if config == "reference" and seeding is not None:
            (reports / name / "cap-seeding.json").write_text(json.dumps({"as_of_stripped": seeding, "aliases": 2}), encoding="utf-8")
    main_golden = [_gi(f"main-{n:03d}", tags=[], gold=[(PLAIN, f"fendel fact {n}")], category="general") for n in range(12)]
    main_path = tmp_path / "main-golden.jsonl"
    write_golden(main_path, main_golden)
    comparison = SwitchComparisonSpec.model_validate_json(COMPARISON_FILE.read_text(encoding="utf-8"))
    for run in comparison.runs:
        traces = [_main_trace(item, run.name, main_bad) for item in main_golden]
        _write_run(reports, run.name, main_path, main_golden, traces)
    raw.update({"golden": str(golden_path), "fixture_manifest": str(manifest_path), **(spec_update or {})})
    spec_path = tmp_path / "phase9-gates.json"
    spec_path.write_text(json.dumps(raw), encoding="utf-8")
    return spec_path


def _evaluate(tmp_path: Path, **world) -> tuple[int, dict, str]:
    spec_path = _cap_world(tmp_path, **world)
    out = tmp_path / "out"
    code = _main("evaluate", "--spec", str(spec_path), "--reports", str(tmp_path / "harness"), "--out", str(out))
    result = json.loads((out / "gates.json").read_text(encoding="utf-8")) if (out / "gates.json").is_file() else {}
    readme = (out / "README.md").read_text(encoding="utf-8") if (out / "README.md").is_file() else ""
    return code, result, readme


def _gate(result: dict, gate_id: str) -> dict:
    matches = [gate for gate in result.get("gates", []) if gate["id"] == gate_id]
    assert matches, f"no outcome for {gate_id}"
    return matches[0]


def test_gates_file_holds_the_registered_numbers_and_composition():
    raw = _gates_raw()
    assert (raw["schema_version"], raw["phase"], raw["gate_split"], raw["k"]) == (1, "09", "dev", 10)
    assert raw["numbers"] == REGISTERED_NUMBERS
    assert raw["composition"] == REGISTERED_COMPOSITION
    assert raw["comparison_spec"] == "eval/config/phase9-comparison.json" and raw["noise"] == "eval/config/noise.json"
    assert raw["no_slice_drop_rule"] == {"version": 2, "min_gate_n": 10}
    assert raw["golden"] == "eval/fixtures/cap/golden.jsonl"
    assert raw["golden_manifest"] == "eval/fixtures/cap/golden.manifest.json"
    assert raw["fixture_manifest"] == "eval/fixtures/cap-corpus/manifest.json"
    assert math.ceil(REGISTERED_NUMBERS["rank_floor_share"] * 21) == 20 and math.ceil(0.95 * 30) == 29 and math.ceil(0.95 * 12) == 12


def test_gates_file_registers_sixteen_fixture_runs_with_citations():
    runs = _gates_raw()["runs"]
    expected = {f"fx-{config}-{mode}" for config in CONFIGS for mode in MODES}
    assert {run["name"] for run in runs} == expected and len(runs) == 16
    for run in runs:
        config, mode = run["name"][3:].rsplit("-", 1)
        assert run["run_config"] == f"eval/config/runs/cap-{config}.json" and run["fixture_mode"] == mode
        assert run["harness_flags"] == ["--citations"]


def test_gates_file_has_one_entry_per_rule_id():
    ids = [gate["id"] for gate in _gates_raw()["gates"]]
    assert set(GATE_IDS) <= set(ids) and len(ids) == len(set(ids))


def test_check_passes_on_the_committed_gates_file():
    assert _main("check", "--spec", str(GATES_FILE)) == 0


@pytest.mark.parametrize(
    "mutation",
    [
        "number",
        "composition",
        "unlisted_run",
        "missing_config",
        "two_modes",
    ],
)
def test_check_refuses_a_broken_gates_file(tmp_path, mutation):
    raw = _gates_raw()
    if mutation == "number":
        raw["numbers"]["rank_floor_share"] = 0.9
    elif mutation == "composition":
        raw["composition"]["feature:reference_lookup"] = 20
    elif mutation == "unlisted_run":
        raw["runs"] = [run for run in raw["runs"] if run["name"] != "fx-keys-ingest"]
    elif mutation == "missing_config":
        raw["runs"][0]["run_config"] = "eval/config/runs/cap-missing.json"
    elif mutation == "two_modes":
        for gate in raw["gates"]:
            if gate["id"] == "G9-C-3":
                gate["pairs"][0]["control"] = "fx-reference-ingest"
    elif mutation == "main_not_in_comparison":
        comparison = json.loads(COMPARISON_FILE.read_text(encoding="utf-8"))
        comparison["runs"] = [run for run in comparison["runs"] if not run["name"].startswith(("main-cap-all-on", "main-cap-layer", "main-cap-proposal"))]
        other = tmp_path / "comparison.json"
        other.write_text(json.dumps(comparison), encoding="utf-8")
        raw["comparison_spec"] = str(other)
    path = tmp_path / "gates.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    assert _main("check", "--spec", str(path)) == 2


def test_evaluate_passes_on_a_good_synthetic_world(tmp_path):
    code, result, _ = _evaluate(tmp_path)
    failing = [(gate["id"], gate.get("reason"), gate.get("offenders")) for gate in result.get("gates", []) if not gate["passed"]]
    assert failing == []
    assert code == 0
    assert {gate["id"] for gate in result["gates"]} >= {*GATE_IDS, "composition"}


NEGATIVE = [
    ("wrong_version", "G9-B-3"),
    ("rank", "G9-B-3"),
    ("pair_hash", "G9-C-1"),
    ("ref_unit", "G9-C-2"),
    ("unresolved_candidates", "G9-C-3"),
    ("unresolved_hash", "G9-C-3"),
    ("refusal", "G9-C-4"),
    ("budget", "G9-C-5"),
    ("prefix", "G9-C-5"),
]


@pytest.mark.parametrize(("bad", "gate_id"), NEGATIVE)
def test_one_changed_number_fails_its_gate(tmp_path, bad, gate_id):
    code, result, _ = _evaluate(tmp_path, bad=frozenset({bad}))
    outcome = _gate(result, gate_id)
    assert outcome["passed"] is False and outcome.get("reason") != "missing_data"
    assert code == 1


def test_a_rank_above_ten_on_one_of_twentyone_items_still_passes(tmp_path):
    golden = _cap_golden()
    spec_path = _cap_world(tmp_path, golden=golden)
    # 20 of 21 is the registered floor (rounded up); one item out is a pass
    traces_dir = tmp_path / "harness" / "fx-all-on-prechunked"
    lines = (traces_dir / "traces.jsonl").read_text(encoding="utf-8").splitlines()
    patched = []
    for line in lines:
        trace = RagTrace.model_validate_json(line)
        if trace.item_id == "cap-en-pit-000":
            moved = [trace.candidates[0]] 
            rest = trace.candidates[1:]
            trace = trace.model_copy(update={"candidates": [c.model_copy(update={"rank": i}) for i, c in enumerate(rest + moved, start=1)]})
        patched.append(trace.model_dump_json())
    (traces_dir / "traces.jsonl").write_text("\n".join(patched) + "\n", encoding="utf-8")
    out = tmp_path / "out"
    _main("evaluate", "--spec", str(spec_path), "--reports", str(tmp_path / "harness"), "--out", str(out))
    outcome = _gate(json.loads((out / "gates.json").read_text(encoding="utf-8")), "G9-B-3")
    assert outcome["passed"] is True


def test_composition_counts_dev_items_only(tmp_path):
    golden = [item.model_copy(update={"split": "test"}) if item.id == "cap-en-prop-000" else item for item in _cap_golden()]
    code, result, _ = _evaluate(tmp_path, golden=golden)
    outcome = _gate(result, "composition")
    assert outcome["passed"] is False and "feature:as_of_proposal" in " ".join(outcome["offenders"])
    assert code == 1


def test_a_run_of_another_golden_file_is_refused(tmp_path):
    other = tmp_path / "other-golden.jsonl"
    write_golden(other, _cap_golden())
    code, result, _ = _evaluate(tmp_path, run_golden=other)
    assert code == 2 and result == {}


def test_missing_reference_block_is_missing_data(tmp_path):
    _, result, _ = _evaluate(tmp_path, bad=frozenset({"no_reference_block"}))
    for gate_id in ("G9-C-1", "G9-C-3"):
        outcome = _gate(result, gate_id)
        assert outcome["passed"] is False and outcome["reason"] == "missing_data"


def test_missing_context_tokens_is_missing_data(tmp_path):
    _, result, _ = _evaluate(tmp_path, bad=frozenset({"missing_tokens"}))
    outcome = _gate(result, "G9-C-5")
    assert outcome["passed"] is False and outcome["reason"] == "missing_data"


def test_missing_invalid_citation_rate_is_missing_data(tmp_path):
    _, result, _ = _evaluate(tmp_path, invalid_rate=None)
    outcome = _gate(result, "G9-C-5")
    assert outcome["passed"] is False and outcome["reason"] == "missing_data"


def test_unrefused_expansion_no_answer_item_fails(tmp_path):
    _, result, _ = _evaluate(tmp_path, bad=frozenset({"expansion_no_answer"}))
    assert _gate(result, "G9-C-5")["passed"] is False


def test_expansion_no_answer_item_answered_with_the_exact_refusal_text_counts_as_refused(tmp_path):
    """Owner amendment 2026-12-12 (decision 2): the no-answer item of G9-C-5 is read by rule O-1, the eval's own
    refusal reading: the pipeline refused, or the answer is exactly a registered refusal text of the item's language."""
    _, result, _ = _evaluate(tmp_path, bad=frozenset({"expansion_text_refusal"}))
    outcome = _gate(result, "G9-C-5")
    assert not any("no_answer_not_refused" in offender for offender in outcome["offenders"])
    assert outcome["passed"] is True


def test_outputs_hold_no_question_quote_spelling_or_context_text(tmp_path):
    bad = frozenset({"wrong_version", "ref_unit", "budget"})
    spec_path = _cap_world(tmp_path, bad=bad)
    out = tmp_path / "out"
    _main("evaluate", "--spec", str(spec_path), "--reports", str(tmp_path / "harness"), "--out", str(out))
    for name in ("gates.json", "README.md"):
        text = (out / name).read_text(encoding="utf-8").casefold()
        for secret in SECRET_TEXTS:
            assert secret.casefold() not in text, f"{name} leaks a synthetic text"
        assert MARKER.casefold() not in text


def test_g9_c_3_readme_states_why_hashes_can_match(tmp_path):
    _, _, readme = _evaluate(tmp_path)
    assert "RAG_REFERENCE_KEYS" in readme and "09-13" in readme


# ---------- Task 3: no other slice, the main-set trace gate, the report-only rows and the latency budgets


REFERENCE_STAGES = {"reference_resolve": 60, "reference_lookup": 60, "reference_expand": 100}


def test_gates_file_registers_g9_x_1_the_main_trace_gate_and_the_report_only_block():
    raw = _gates_raw()
    gates = {gate["id"]: gate for gate in raw["gates"]}
    assert {"G9-X-1", "G9-MAIN-1-trace"} <= set(gates)
    assert gates["G9-X-1"]["kind"] == "no_other_slice"
    assert gates["G9-X-1"]["pairs"] == [{"run": f"fx-all-on-{m}", "control": f"fx-reference-{m}"} for m in MODES]
    assert gates["G9-MAIN-1-trace"]["kind"] == "main_no_reference_work"
    assert gates["G9-MAIN-1-trace"]["runs"] == [f"main-cap-all-on-{m}" for m in MODES]
    assert set(raw["report_only"]) == {"version_at_1", "R9-LAT", "R9-CTL", "G9-MAIN-2"}
    assert raw["report_only"]["R9-LAT"]["stages"] == ["reference_resolve", "reference_lookup", "reference_expand", "source_recheck"]
    assert raw["report_only"]["G9-MAIN-2"]["pairs"] == [{"run": f"main-cap-proposal-{m}", "control": f"main-cap-layer-{m}"} for m in MODES]


def test_check_refuses_a_main_run_missing_from_the_comparison_spec(tmp_path):
    raw = _gates_raw()
    comparison = json.loads(COMPARISON_FILE.read_text(encoding="utf-8"))
    comparison["runs"] = [run for run in comparison["runs"] if not run["name"].startswith(("main-cap-all-on", "main-cap-layer", "main-cap-proposal"))]
    other = tmp_path / "comparison.json"
    other.write_text(json.dumps(comparison), encoding="utf-8")
    raw["comparison_spec"] = str(other)
    path = tmp_path / "gates.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    assert _main("check", "--spec", str(path)) == 2


def test_g9_x_1_passes_on_unchanged_untagged_items_and_fails_on_a_recall_drop(tmp_path):
    code, result, _ = _evaluate(tmp_path / "good")
    assert _gate(result, "G9-X-1")["passed"] is True and code == 0
    code, result, _ = _evaluate(tmp_path / "bad", bad=frozenset({"plain_drop"}))
    outcome = _gate(result, "G9-X-1")
    assert outcome["passed"] is False and outcome.get("reason") != "missing_data" and code == 1


@pytest.mark.parametrize("main_bad", ["matched", "one_day"])
def test_main_trace_gate_fails_on_reference_work_on_the_main_set(tmp_path, main_bad):
    code, result, _ = _evaluate(tmp_path, main_bad=frozenset({main_bad}))
    outcome = _gate(result, "G9-MAIN-1-trace")
    assert outcome["passed"] is False and code == 1


def _row(result: dict, name: str, run: str) -> dict:
    rows = [row for row in result["report_only"] if row["name"] == name and row["run"] == run]
    assert rows, f"no report-only row {name} for {run}"
    return rows[0]


def test_report_only_rows_are_written_and_never_change_the_exit_code(tmp_path):
    extreme = {stage: {"p50_ms": 9e8, "p95_ms": 9e9, "n": 7} for stage in (*REFERENCE_STAGES, "source_recheck")}
    code, result, readme = _evaluate(tmp_path, latency=extreme, seeding=10**6, main_bad=frozenset({"proposal_moves"}))
    assert code == 0, result.get("failures")
    for mode in MODES:
        lat = _row(result, "R9-LAT", f"fx-all-on-{mode}")
        assert lat["measures"]["reference_resolve:p95_ms"] == 9e9 and lat["measures"]["reference_resolve:budget_p95_ms"] == 60
        assert lat["measures"]["source_recheck:n"] == 7
        ctl = _row(result, "R9-CTL", f"fx-reference-{mode}")
        assert ctl["measures"]["as_of_stripped"] == 10**6 and ctl["measures"]["feature_tagged_dev_items"] == 93
        moved = _row(result, "G9-MAIN-2", f"main-cap-proposal-{mode}")
        assert moved["measures"]["changed_items"] == 12 and "main-000" in moved["detail"]
        assert _row(result, "version_at_1", f"fx-all-on-{mode}")["measures"]["version_at_1"] == 1.0
    assert "never gates" in readme


def test_r9_ctl_reads_not_measured_without_the_seeding_file(tmp_path):
    code, result, _ = _evaluate(tmp_path, seeding=None)
    row = _row(result, "R9-CTL", "fx-reference-prechunked")
    assert row["measures"]["as_of_stripped"] is None and "not measured" in row["detail"]
    assert code == 0


def test_r9_lat_reads_none_for_an_unmeasured_stage(tmp_path):
    _, result, _ = _evaluate(tmp_path)
    row = _row(result, "R9-LAT", "fx-all-on-ingest")
    assert row["measures"]["reference_expand:p95_ms"] is None


def test_latency_budgets_gain_report_only_reference_stages_for_chat_and_embed_only():
    budgets = LatencyBudgets.model_validate_json((REPO / "eval" / "config" / "latency-budgets.json").read_text(encoding="utf-8"))
    for profile in ("chat", "embed"):
        assert {key: budgets.profiles[profile].stages.get(key) for key in REFERENCE_STAGES} == REFERENCE_STAGES
    assert not any(key.startswith("reference_") for key in budgets.profiles["voice"].stages)
