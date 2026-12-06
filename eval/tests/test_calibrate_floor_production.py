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
    language: str = "lang_a"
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
            update={"language": "en", "provenance": r.provenance, "review_status": r.review_status}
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
