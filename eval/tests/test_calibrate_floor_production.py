"""04-50: floor-only production fit (D-34). Synthetic ids and numbers only; every run is an in-process fake runner."""

import hashlib
import importlib
import json
from dataclasses import dataclass
from pathlib import Path

import pytest
from rag_sidecar.contracts.eval_run import TraceCandidate, TraceRefusal, TraceRetrievalVersions
from rag_sidecar.contracts.floor_evidence import SimilarityFloorEvidence

import rag_eval.calibrate.refusal as refusal_module
from rag_eval.calibrate.__main__ import main as cli_main
from rag_eval.calibrate.refusal import CalibrationError, fit_threshold, run_refusal_calibration
from rag_eval.golden_io import load_golden, write_golden
from rag_eval.harness_runner import HarnessError, HarnessRun
from test_calibrate_refusal import (
    DEV_ANSWERABLE as RR_DEV_ANSWERABLE,
    _calibrate,
    _calibration_trace,
    _golden_item,
    _ids,
    _plan,
    _Runner,
    _world as _rr_world,
)

REPO = Path(__file__).resolve().parents[2]
SPEC = REPO / "eval" / "config" / "similarity-floor-gate.json"
HASH_A = "a" * 64
INCUMBENT = 0.65

DEV_ANSWERABLE = [0.40, 0.45, 0.50, 0.55, 0.60, 0.70]
DEV_NO_ANSWER = [0.10, 0.20, 0.42]
TEST_ANSWERABLE = [0.48, 0.52, 0.90]
TEST_NO_ANSWER = [0.15, 0.66]


def _floor_only():
    fn = getattr(refusal_module, "run_floor_calibration", None)
    assert fn is not None, "rag_eval.calibrate.refusal.run_floor_calibration is missing"
    return fn


def _gate():
    try:
        module = importlib.import_module("rag_eval.floor_gate")
    except ImportError:
        module = None
    assert module is not None, "rag_eval.floor_gate is missing"
    return module


@dataclass
class Row:
    item_id: str
    split: str
    answerable: bool
    similarity: float | None
    language: str = "en"
    floor: float | None = None
    translated: bool = False
    candidate_language: str | None = None
    provenance: str = "synthetic_fixture"
    review_status: str = "approved"


def _rows(
    dev_answerable=DEV_ANSWERABLE,
    dev_no_answer=DEV_NO_ANSWER,
    test_answerable=TEST_ANSWERABLE,
    test_no_answer=TEST_NO_ANSWER,
    *,
    prefix: str = "fl",
    **fields,
) -> list[Row]:
    rows: list[Row] = []
    for split, answerable, values, tag in [
        ("dev", True, dev_answerable, "a"),
        ("dev", False, dev_no_answer, "n"),
        ("test", True, test_answerable, "ta"),
        ("test", False, test_no_answer, "tn"),
    ]:
        for item_id, value in zip(_ids(split, len(values), f"{prefix}-{tag}"), values):
            rows.append(Row(item_id, split, answerable, value, **fields))
    return rows


def _write_golden(tmp_path: Path, rows: list[Row]) -> Path:
    items = [
        _golden_item(r.item_id, r.split, r.answerable).model_copy(
            update={"language": r.language, "provenance": r.provenance, "review_status": r.review_status}
        )
        for r in rows
    ]
    path = tmp_path / "golden.jsonl"
    write_golden(path, items)
    return path


DEFAULT_ENV = {"RAG_PIPELINE": "v2", "RAG_REFUSAL_FLOOR": "similarity", "RAG_EMBEDDING_PROFILES": "off", "RAG_LEXICAL_SEARCH": "false"}


class FakeRunner:
    def __init__(
        self,
        rows: list[Row],
        *,
        env: dict[str, str] | None = None,
        config_hashes: tuple[str, ...] = (HASH_A,),
        deployment_mode: str = "single-tenant",
        embedding_model: str = "fake-embed-small",
        refusal: TraceRefusal | None = None,
        fail: bool = False,
        drop: set[str] | None = None,
    ):
        self.rows = {r.item_id: r for r in rows}
        self.env = dict(DEFAULT_ENV if env is None else env)
        self.config_hashes = config_hashes
        self.deployment_mode = deployment_mode
        self.embedding_model = embedding_model
        self.refusal = refusal
        self.fail = fail
        self.drop = drop or set()
        self.calls: list[dict] = []

    def __call__(self, **kwargs):
        self.calls.append(kwargs)
        if self.fail:
            raise HarnessError("fake harness failure")
        golden = load_golden(Path(kwargs["golden"]))
        traces = []
        for index, item in enumerate(golden):
            row = self.rows[item.id]
            if item.id in self.drop:
                continue
            candidates = []
            if row.similarity is not None or row.floor is not None:
                candidates.append(
                    TraceCandidate(
                        rank=1,
                        chunk_id="c1",
                        document_id="d1",
                        content="t",
                        similarity=row.similarity,
                        has_image=False,
                        language=row.candidate_language or row.language,
                        floor_similarity=row.floor,
                    )
                )
            base = _calibration_trace([], item_id=item.id, query_language=row.language)
            effective = base.effective_config.model_copy(
                update={"rag_env": dict(self.env), "deployment_mode": self.deployment_mode, "embedding_model": self.embedding_model}
            )
            traces.append(
                base.model_copy(
                    update={
                        "candidates": candidates,
                        "query_plan": _plan(("original", "translated")) if row.translated else None,
                        "effective_config": effective,
                        "config_hash": self.config_hashes[index % len(self.config_hashes)],
                        "retrieval_config_hash": HASH_A,
                        "retrieval_versions": TraceRetrievalVersions(lexical=2, rerank_text=1),
                        "refusal": self.refusal,
                    }
                )
            )
        return HarnessRun(
            out_dir=Path(kwargs["out"]),
            golden_path=Path(kwargs["golden"]),
            run_config_path=Path(kwargs["run_config"]),
            argv=[],
            traces=traces,
        )


def _no_reranker_config(tmp_path: Path) -> Path:
    path = tmp_path / "floor-run-config.json"
    path.write_text(json.dumps({"name": "floor-test", "env": {"RAG_PIPELINE": "v2"}, "overrides": None}), encoding="utf-8")
    return path


@pytest.fixture
def guarded_files(tmp_path, monkeypatch):
    """Point every thresholds and floor-file path at tmp so a write would show up."""
    paths = {
        "THRESHOLDS_PATH": tmp_path / "guard" / "refusal-thresholds.json",
        "FLOOR_PATH": tmp_path / "guard" / "fixture-score-calibration.json",
        "INGEST_FLOOR_PATH": tmp_path / "guard" / "fixture-score-calibration.ingest.json",
    }
    for name, path in paths.items():
        monkeypatch.setattr(refusal_module, name, path)
    monkeypatch.setattr(refusal_module, "FLOOR_PATHS", {"prechunked": paths["FLOOR_PATH"], "ingest": paths["INGEST_FLOOR_PATH"]})
    translated = {mode: tmp_path / "guard" / f"translated-{mode}.json" for mode in ("prechunked", "ingest")}
    monkeypatch.setattr(refusal_module, "TRANSLATED_FLOOR_PATHS", translated)
    return tmp_path / "guard"


def _fit(tmp_path: Path, rows: list[Row], runner: FakeRunner | None = None, **kwargs):
    golden = _write_golden(tmp_path, rows)
    kwargs.setdefault("attempts_dir", tmp_path / "attempts")
    kwargs.setdefault("ledger_path", tmp_path / "ledger.jsonl")
    return _floor_only()(
        _no_reranker_config(tmp_path), kwargs.pop("out", tmp_path / "out"), golden=golden, runner=runner or FakeRunner(rows), **kwargs
    )


def _scores(rows: list[Row], split: str, answerable: bool) -> list[float]:
    return [r.similarity for r in rows if r.split == split and r.answerable == answerable and r.similarity is not None]


# ---------- Task 1: tracer


def test_floor_only_fits_the_text_block_on_dev_without_a_reranker(tmp_path, guarded_files):
    rows = _rows()
    result = _fit(tmp_path, rows)
    fit = result.production_floor
    assert fit is not None
    expected = fit_threshold(_scores(rows, "dev", True), _scores(rows, "dev", False), 0.05).threshold
    text = fit.text
    assert text.basis == "similarity"
    assert text.status == "calibrated"
    assert text.threshold == pytest.approx(expected)
    assert text.incumbent_threshold == INCUMBENT
    assert text.target_false_refusal == 0.05
    assert (text.dev.answerable_count, text.dev.no_answer_count) == (6, 3)
    assert text.dev.false_refusal_rate == pytest.approx(sum(s < expected for s in DEV_ANSWERABLE) / 6)
    assert text.dev.false_answer_rate == pytest.approx(sum(s >= expected for s in DEV_NO_ANSWER) / 3)
    assert text.dev.correct_refusal_rate == pytest.approx(1 - text.dev.false_answer_rate)
    assert text.incumbent_dev.false_refusal_rate == pytest.approx(sum(s < INCUMBENT for s in DEV_ANSWERABLE) / 6)
    assert (text.holdout.answerable_count, text.holdout.no_answer_count) == (3, 2)
    assert text.holdout.false_refusal_rate == pytest.approx(sum(s < expected for s in TEST_ANSWERABLE) / 3)
    assert text.incumbent_holdout.false_answer_rate == pytest.approx(sum(s >= INCUMBENT for s in TEST_NO_ANSWER) / 2)
    assert text.holdout_pass_limit == pytest.approx(0.05 + max(0.02, 1 / 3))
    assert fit.source == "fixture" and fit.population == "fixture"
    assert result.cells == []
    assert not guarded_files.exists()


def test_floor_only_below_the_dev_minimums_is_insufficient_data(tmp_path, guarded_files):
    result = _fit(tmp_path, _rows(dev_answerable=[0.5, 0.6], dev_no_answer=[0.1]))
    assert result.production_floor.text.status == "insufficient_data"
    assert result.production_floor.text.threshold is None


def test_floor_only_never_refuse_fit_is_uncalibrated(tmp_path, guarded_files):
    result = _fit(tmp_path, _rows(dev_answerable=[0.1, 0.2, 0.3, 0.4, 0.5, 0.6], dev_no_answer=[0.7, 0.8, 0.9]))
    assert result.production_floor.text.status == "uncalibrated"
    assert result.production_floor.text.threshold is None


def test_without_floor_only_a_run_config_without_a_reranker_is_still_refused(tmp_path):
    rows = _rows()
    golden = _write_golden(tmp_path, rows)
    with pytest.raises(CalibrationError, match="reranker"):
        run_refusal_calibration(_no_reranker_config(tmp_path), tmp_path / "out", golden=golden, runner=FakeRunner(rows))


def test_a_normal_fixture_calibration_writes_no_production_floor_key(tmp_path):
    golden, _, scores = _rr_world(tmp_path)
    _calibrate(tmp_path, _Runner(scores), golden)
    written = json.loads((tmp_path / "out" / refusal_module.RESULT_NAME).read_text(encoding="utf-8"))
    assert "production_floor" not in written
    assert len(RR_DEV_ANSWERABLE) == 6


@pytest.mark.parametrize(
    ("flag", "words"),
    [(["--write-thresholds"], "--write-thresholds"), (["--write-floor"], "--write-floor"), (["--floor-basis", "translated"], "--floor-basis")],
)
def test_floor_only_conflicting_flags_exit_2(tmp_path, capsys, flag, words):
    code = cli_main(["refusal", "--floor-only", "--run-config", str(_no_reranker_config(tmp_path)), "--out", str(tmp_path / "out"), *flag])
    assert code == 2
    err = capsys.readouterr().err
    assert "--floor-only" in err and words in err


def test_floor_gate_evaluate_turns_a_fixture_fit_into_void_contract_evidence(tmp_path, guarded_files):
    gate = _gate()
    _fit(tmp_path, _rows())
    out = tmp_path / "evidence.json"
    code = gate.main(["evaluate", "--result", str(tmp_path / "out" / refusal_module.RESULT_NAME), "--spec", str(SPEC), "--out", str(out)])
    assert code == 11
    raw = json.loads(out.read_text(encoding="utf-8"))
    evidence = SimilarityFloorEvidence.model_validate(raw)
    assert evidence.source == "fixture" and evidence.population == "fixture"
    assert evidence.gate.validity["live_run"] is False
    assert evidence.gate.passed is False
    assert evidence.gate.spec_sha256 == hashlib.sha256(
        json.dumps(json.loads(SPEC.read_text(encoding="utf-8")), sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()
    assert isinstance(raw["text"]["threshold"], float)


# ---------- Task 2: classes, basis, population, served rates, cells, ledger, restart rule, live inputs

from rag_eval.regression import LedgerLine, read_ledger  # noqa: E402

TENANT_KEY = "tenant-synthetic-key-001"
LIVE_URL = "http://fake.invalid"
SPEC_SHA = hashlib.sha256(
    json.dumps(json.loads(SPEC.read_text(encoding="utf-8")), sort_keys=True, separators=(",", ":")).encode("utf-8")
).hexdigest()

LIVE_DEV_ANSWERABLE = [0.30 + 0.02 * i for i in range(24)]
LIVE_DEV_NO_ANSWER = [0.05 + 0.02 * i for i in range(12)]
LIVE_TEST_ANSWERABLE = [0.40 + 0.03 * i for i in range(8)]
LIVE_TEST_NO_ANSWER = [0.10 + 0.03 * i for i in range(4)]


def _live_rows(**fields) -> list[Row]:
    fields.setdefault("provenance", "production")
    return _rows(LIVE_DEV_ANSWERABLE, LIVE_DEV_NO_ANSWER, LIVE_TEST_ANSWERABLE, LIVE_TEST_NO_ANSWER, prefix="lv", **fields)


def _registry(tmp_path: Path, *, switch: str = "off", model: str = "fake-embed-small", threshold=0.65, translated=None) -> Path:
    status = {
        "schema_version": 1,
        "switch": switch,
        "serving": {"id": "openai-3-small-1536", "model": model, "dims": 1536, "status": "active"},
        "profiles": [
            {
                "id": "openai-3-small-1536",
                "model": model,
                "dims": 1536,
                "status": "active",
                "storage": "legacy_column",
                "context_threshold": threshold,
                "context_threshold_translated": translated,
                "context_threshold_calibrated": None,
                "context_threshold_translated_calibrated": None,
                "calibration_id": None,
                "recorded_at": None,
                "recorded_by": None,
                "has_previous": False,
                "fitted_on": None,
                "gate_spec_sha256": None,
            }
        ],
        "chunking_profiles": {"general": "legacy"},
        "chunking_changed": "unknown",
    }
    path = tmp_path / "floor-status.json"
    path.write_text(json.dumps(status), encoding="utf-8")
    return path


def _live(tmp_path: Path, rows: list[Row], runner: FakeRunner | None = None, **kwargs):
    kwargs.setdefault("base_url", LIVE_URL)
    kwargs.setdefault("gate_spec", SPEC)
    if "registry_status" not in kwargs:
        kwargs["registry_status"] = _registry(tmp_path)
    kwargs.setdefault("tenant_key", TENANT_KEY)
    return _fit(tmp_path, rows, runner, **kwargs)


def _class_rows() -> list[Row]:
    text = _rows(prefix="tx", floor=None)
    for r in text:
        r.floor = r.similarity
    translated = _rows([0.30, 0.32, 0.34, 0.36, 0.38, 0.50], [0.05, 0.08, 0.31], [0.33, 0.60], [0.02], prefix="tr", translated=True)
    for r in translated:
        r.floor, r.similarity = r.similarity, 0.99
    return text + translated


def test_classes_fit_text_and_translated_blocks_on_their_own_dev_items(tmp_path, guarded_files):
    rows = _class_rows()
    fit = _fit(tmp_path, rows).production_floor
    text_rows = [r for r in rows if not r.translated]
    tr_rows = [r for r in rows if r.translated]
    floor_of = lambda rs, split, a: [r.floor for r in rs if r.split == split and r.answerable == a]  # noqa: E731
    assert fit.basis == "floor_similarity" and fit.text.basis == "floor_similarity"
    assert fit.text.threshold == pytest.approx(fit_threshold(floor_of(text_rows, "dev", True), floor_of(text_rows, "dev", False), 0.05).threshold)
    assert fit.translated is not None and fit.translated.basis == "floor_similarity"
    assert fit.translated.threshold == pytest.approx(fit_threshold(floor_of(tr_rows, "dev", True), floor_of(tr_rows, "dev", False), 0.05).threshold)
    assert fit.text.dev.answerable_count == 6 and fit.translated.dev.answerable_count == 6


def test_a_trace_without_floor_similarity_in_a_floor_similarity_run_is_excluded_and_counted(tmp_path, guarded_files):
    rows = _class_rows()
    blank = next(r for r in rows if not r.translated and r.split == "dev" and r.answerable)
    blank.floor = None
    fit = _fit(tmp_path, rows).production_floor
    assert fit.text.dev.answerable_count == 5
    assert fit.text.excluded_no_similarity == 1


def test_query_layer_on_without_floor_similarity_is_basis_unverified(tmp_path, guarded_files):
    rows = _rows()
    fit = _fit(tmp_path, rows, FakeRunner(rows, env={**DEFAULT_ENV, "RAG_QUERY_LAYER": "true"})).production_floor
    assert fit.basis == "similarity"
    assert fit.basis_verified is False


def test_query_layer_off_reads_similarity_and_is_basis_verified(tmp_path, guarded_files):
    fit = _fit(tmp_path, _rows()).production_floor
    assert fit.basis == "similarity" and fit.basis_verified is True


def test_live_population_counts_only_approved_items_of_the_spec_provenances(tmp_path, guarded_files):
    rows = _live_rows()
    extra = _rows([0.5], [], [], [], prefix="sx", provenance="synthetic_fixture")
    draft = _rows([0.5], [], [], [], prefix="dx", provenance="human", review_status="draft")
    fit = _live(tmp_path, rows + extra + draft).production_floor
    counts = fit.population_counts
    assert counts.counted == len(rows)
    assert counts.excluded.get("population", 0) == 2
    assert counts.violations == 0
    assert fit.population == "real"
    assert fit.text.dev.answerable_count == len(LIVE_DEV_ANSWERABLE)


def test_served_both_judges_each_class_at_its_own_value_and_text_only_at_the_text_value(tmp_path, guarded_files):
    rows = _class_rows()
    fit = _fit(tmp_path, rows).production_floor
    t_text, t_tr = fit.text.threshold, fit.translated.threshold
    dev = [r for r in rows if r.split == "dev" and r.floor is not None]
    def fr(at):
        ans = [r for r in dev if r.answerable]
        return sum(1 for r in ans if r.floor < at(r)) / len(ans)
    assert fit.served_both.dev.false_refusal_rate == pytest.approx(fr(lambda r: t_tr if r.translated else t_text))
    assert fit.served_text_only.dev.false_refusal_rate == pytest.approx(fr(lambda r: t_text))
    assert fit.served_both.incumbent_dev.false_refusal_rate == pytest.approx(fr(lambda r: INCUMBENT))


def test_without_a_translated_class_both_served_blocks_are_equal(tmp_path, guarded_files):
    fit = _fit(tmp_path, _rows()).production_floor
    assert fit.translated is None
    assert fit.served_both == fit.served_text_only


def test_cells_by_language_and_pairing_and_split_with_the_gated_minimum(tmp_path, guarded_files):
    rows = _rows(prefix="ce", language="en") + _rows(prefix="cz", language="zh", candidate_language="en")
    fit = _fit(tmp_path, rows).production_floor
    keys = {(c.dimension, c.key, c.split) for c in fit.cells_text_only}
    assert {("language", "en", "dev"), ("language", "zh", "dev"), ("pairing", "same", "dev"), ("pairing", "cross", "test")} <= keys
    cross_dev = next(c for c in fit.cells_text_only if (c.dimension, c.key, c.split) == ("pairing", "cross", "dev"))
    assert cross_dev.answerable_count == 6 and cross_dev.gated is False
    assert all(not c.gated for c in fit.cells_text_only if c.split == "test")


def test_a_cell_with_twenty_dev_answerable_items_is_gated(tmp_path, guarded_files):
    fit = _live(tmp_path, _live_rows()).production_floor
    same_dev = next(c for c in fit.cells_text_only if (c.dimension, c.key, c.split) == ("pairing", "same", "dev"))
    assert same_dev.answerable_count == 24 and same_dev.gated is True


def test_live_run_appends_exactly_one_ledger_line_before_the_fit(tmp_path, guarded_files):
    ledger = tmp_path / "ledger.jsonl"
    result = _live(tmp_path, _live_rows(), ledger_path=ledger)
    lines = read_ledger(ledger)
    assert len(lines) == 1
    line = lines[0]
    assert isinstance(line, LedgerLine)
    assert line.config_name == "04-similarity-floor.holdout" and line.golden_set == "private" and line.split == "test"
    assert line.registered is True and line.plan_sha256 == SPEC_SHA
    assert line.run_id == f"{SPEC_SHA[:12]}-04-similarity-floor.holdout-1"
    assert result.production_floor.test_split.ledger_run_id == line.run_id


def test_a_fixture_run_writes_no_ledger_line_and_no_attempts_file(tmp_path, guarded_files):
    _fit(tmp_path, _rows(), gate_spec=SPEC)
    assert not (tmp_path / "ledger.jsonl").exists()
    assert not (tmp_path / "attempts").exists()


def test_a_non_empty_out_directory_is_refused(tmp_path, guarded_files):
    out = tmp_path / "out"
    out.mkdir()
    (out / "left.json").write_text("{}", encoding="utf-8")
    with pytest.raises(CalibrationError, match="floor_fit_refused: out_dir_not_empty"):
        _live(tmp_path, _live_rows(), out=out)
    assert not (tmp_path / "ledger.jsonl").exists()


def _attempts(tmp_path: Path) -> int:
    path = tmp_path / "attempts" / f"{SPEC_SHA}.json"
    return json.loads(path.read_text(encoding="utf-8"))["starts"] if path.is_file() else 0


def test_first_run_whose_harness_fails_leaves_no_ledger_line_and_a_count_of_one(tmp_path, guarded_files):
    rows = _live_rows()
    with pytest.raises(HarnessError):
        _live(tmp_path, rows, FakeRunner(rows, fail=True), out=tmp_path / "out-1")
    assert _attempts(tmp_path) == 1
    assert not (tmp_path / "ledger.jsonl").exists()


def test_second_start_is_accepted_when_no_ledger_line_exists(tmp_path, guarded_files):
    rows = _live_rows()
    with pytest.raises(HarnessError):
        _live(tmp_path, rows, FakeRunner(rows, fail=True), out=tmp_path / "out-1")
    result = _live(tmp_path, rows, out=tmp_path / "out-2")
    assert result.production_floor is not None
    assert _attempts(tmp_path) == 2
    assert len(read_ledger(tmp_path / "ledger.jsonl")) == 1


def test_third_start_is_refused(tmp_path, guarded_files):
    rows = _live_rows()
    for n in (1, 2):
        with pytest.raises(HarnessError):
            _live(tmp_path, rows, FakeRunner(rows, fail=True), out=tmp_path / f"out-{n}")
    runner = FakeRunner(rows)
    with pytest.raises(CalibrationError, match="floor_fit_refused: restart_already_used"):
        _live(tmp_path, rows, runner, out=tmp_path / "out-3")
    assert runner.calls == []
    assert _attempts(tmp_path) == 2
    assert not (tmp_path / "ledger.jsonl").exists()


def test_start_after_a_ledger_line_is_refused_whatever_the_count(tmp_path, guarded_files):
    rows = _live_rows()
    _live(tmp_path, rows, out=tmp_path / "out-1")
    before = (tmp_path / "ledger.jsonl").read_text(encoding="utf-8")
    (tmp_path / "attempts" / f"{SPEC_SHA}.json").unlink()
    runner = FakeRunner(rows)
    with pytest.raises(CalibrationError, match="floor_fit_refused: holdout_already_used"):
        _live(tmp_path, rows, runner, out=tmp_path / "out-2")
    assert runner.calls == []
    assert (tmp_path / "ledger.jsonl").read_text(encoding="utf-8") == before


def test_refusals_exit_2_from_the_cli(tmp_path, capsys, guarded_files):
    rows = _live_rows()
    _live(tmp_path, rows, out=tmp_path / "out-1")
    golden = tmp_path / "golden.jsonl"
    code = cli_main([
        "refusal", "--floor-only", "--run-config", str(_no_reranker_config(tmp_path)), "--out", str(tmp_path / "out-2"),
        "--golden", str(golden), "--base-url", LIVE_URL, "--gate-spec", str(SPEC), "--registry-status", str(_registry(tmp_path)),
        "--tenant-key", TENANT_KEY, "--ledger", str(tmp_path / "ledger.jsonl"), "--attempts-dir", str(tmp_path / "attempts"),
    ])
    assert code == 2
    assert "floor_fit_refused: holdout_already_used" in capsys.readouterr().err


@pytest.mark.parametrize("missing", ["--gate-spec", "--registry-status", "--tenant-key"])
def test_base_url_without_a_live_input_exits_2(tmp_path, capsys, missing):
    args = {"--gate-spec": str(SPEC), "--registry-status": str(_registry(tmp_path)), "--tenant-key": TENANT_KEY}
    args.pop(missing)
    argv = ["refusal", "--floor-only", "--run-config", str(_no_reranker_config(tmp_path)), "--out", str(tmp_path / "out"), "--base-url", LIVE_URL]
    for key, value in args.items():
        argv += [key, value]
    assert cli_main(argv) == 2
    assert missing in capsys.readouterr().err


@pytest.mark.parametrize("flag", [["--gate-spec", "x.json"], ["--tenant-key", "k"], ["--multi-tenant-judgment", "owner_accepted_deployment_wide"]])
def test_live_flags_need_floor_only(tmp_path, flag):
    golden, _, scores = _rr_world(tmp_path)
    argv = ["refusal", "--run-config", str(_no_reranker_config(tmp_path)), "--out", str(tmp_path / "out"), "--golden", str(golden), *flag]
    assert cli_main(argv) == 2


def test_registry_switch_differing_from_the_traces_is_profile_unverified(tmp_path, guarded_files):
    fit = _live(tmp_path, _live_rows(), registry_status=_registry(tmp_path, switch="on")).production_floor
    assert fit.profile_verified is False


def test_registry_model_differing_from_the_traces_with_the_switch_off_is_profile_unverified(tmp_path, guarded_files):
    fit = _live(tmp_path, _live_rows(), registry_status=_registry(tmp_path, model="other-embed")).production_floor
    assert fit.profile_verified is False


def test_matching_registry_is_profile_verified_and_reads_the_incumbent_from_the_row(tmp_path, guarded_files):
    fit = _live(tmp_path, _live_rows(), registry_status=_registry(tmp_path, threshold=0.6)).production_floor
    assert fit.profile_verified is True
    assert fit.text.incumbent_threshold == 0.6
    assert fit.fitted_on.chunking_profiles == {"general": "legacy"}


def test_multi_tenant_traces_without_the_owner_judgment(tmp_path, guarded_files):
    rows = _live_rows()
    fit = _live(tmp_path, rows, FakeRunner(rows, deployment_mode="multi-tenant")).production_floor
    assert fit.fitted_on.deployment_mode == "multi-tenant"
    assert fit.fitted_on.multi_tenant_judgment == "not_applicable"
    accepted = _live(
        tmp_path, rows, FakeRunner(rows, deployment_mode="multi-tenant"), out=tmp_path / "out-b", ledger_path=tmp_path / "l2.jsonl",
        attempts_dir=tmp_path / "a2", multi_tenant_judgment="owner_accepted_deployment_wide",
    ).production_floor
    assert accepted.fitted_on.multi_tenant_judgment == "owner_accepted_deployment_wide"


def test_the_tenant_key_appears_nowhere_but_its_sha256_does(tmp_path, guarded_files, capsys, monkeypatch):
    rows = _live_rows()
    golden = _write_golden(tmp_path, rows)
    monkeypatch.setattr(refusal_module, "_default_runner", FakeRunner(rows))
    code = cli_main([
        "refusal", "--floor-only", "--run-config", str(_no_reranker_config(tmp_path)), "--out", str(tmp_path / "out"),
        "--golden", str(golden), "--base-url", LIVE_URL, "--gate-spec", str(SPEC), "--registry-status", str(_registry(tmp_path)),
        "--tenant-key", TENANT_KEY, "--ledger", str(tmp_path / "ledger.jsonl"), "--attempts-dir", str(tmp_path / "attempts"),
    ])
    assert code == 0
    printed = capsys.readouterr()
    result = (tmp_path / "out" / refusal_module.RESULT_NAME).read_text(encoding="utf-8")
    assert TENANT_KEY not in result and TENANT_KEY not in printed.out + printed.err
    assert hashlib.sha256(TENANT_KEY.encode("utf-8")).hexdigest() in result
    gate = _gate()
    gate.main(["evaluate", "--result", str(tmp_path / "out" / refusal_module.RESULT_NAME), "--spec", str(SPEC), "--out", str(tmp_path / "ev.json")])
    assert TENANT_KEY not in (tmp_path / "ev.json").read_text(encoding="utf-8")


def test_run_facts_are_read_from_the_traces(tmp_path, guarded_files):
    rows = _rows()
    env = {**DEFAULT_ENV, "RAG_REFUSAL_FLOOR": "legacy_rule"}
    fit = _fit(tmp_path, rows, FakeRunner(rows, env=env, config_hashes=(HASH_A, "b" * 64))).production_floor
    assert fit.facts.pipelines == ["v2"]
    assert fit.facts.refusal_floors == ["legacy_rule"]
    assert fit.facts.config_hash_count == 2
    assert fit.fitted_on.lexical_switches["RAG_LEXICAL_SEARCH"] == "false"


def test_a_gate_decided_trace_is_counted_in_a_live_run(tmp_path, guarded_files):
    rows = _live_rows()
    refusal = TraceRefusal(decision="answer", basis="rerank_threshold", reason="above_threshold")
    fit = _live(tmp_path, rows, FakeRunner(rows, refusal=refusal)).production_floor
    assert fit.facts.gate_decided == len(rows)
