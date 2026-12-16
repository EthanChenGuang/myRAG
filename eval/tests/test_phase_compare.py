import json
import math
import shutil
from pathlib import Path

import pytest
from rag_sidecar.contracts.baseline import NoiseConfig
from rag_sidecar.contracts.cache import CachePairResult, CachePairsRun, SemanticCacheCalibration
from rag_sidecar.contracts.eval_run import RagRunOptions, TraceCandidate, TraceRefusal
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.latency import LatencyBudgets, StageLatency
from rag_sidecar.contracts.report import InjectionReport, MetricValue
from rag_sidecar.contracts.retrieval import ChunkingDecision, ChunkingSweepReport
from test_report_runner import QUOTE, _manifest, _trace

from rag_eval.calibrate.refusal import CalibrationResult, CrossComparison
from rag_eval.gate import evaluate_gate
from rag_eval.golden_io import write_golden
from rag_eval.metrics import score_items
from rag_eval.phase_compare import (
    CachePairsOutput,
    ComparisonSpec,
    LatencyBudgetSpec,
    NearMissZeroSpec,
    PhaseComparison,
    RunOutput,
    cache_latency_check,
    equal_runs_check,
    near_miss_zero_check,
    slice_hold_check,
    RunRequest,
    SwitchComparison,
    SwitchComparisonSpec,
    absolute_zero_check,
    below_limit_check,
    materialise_run_config,
    RunSpec,
    category_noise_check,
    citation_validity_check,
    command_result,
    compression_rule,
    default_runner,
    gate_check,
    iterative_scan_rule,
    latency_budget_check,
    legacy_parity_rule,
    local_bm25_refusal_rule,
    main,
    no_slice_drop_check,
    paired_all_zero_check,
    parent_child_rule,
    recommended_rule,
    resolve_chunking_profile,
    retrieval_unchanged_check,
    run_phase_comparison,
    run_switch_comparison,
    translation_rule,
    xlg03_verdict,
)
from rag_eval.phase_compare import (
    EQUAL_RETRIEVAL_EXCLUDED_FIELDS,
    EXIT_USAGE,
    ComparisonError,
    EqualRetrievalSpec,
    RetrievalUnchangedSpec,
    check_name,
    equal_retrieval_check,
    select_fixture_mode,
    with_min_gate_n,
)
from rag_sidecar.contracts.eval_run import RagTrace, TraceKeptChunk
from rag_eval.profile_compare import baseline_from_report
from rag_eval.report import build_report

REPO_ROOT = Path(__file__).resolve().parents[2]
# These tests check the noise-band arithmetic on small synthetic slices; min_gate_n=1 gates every slice.
# The min_gate_n rule itself (default 10, owner decision 2026-11-28) is tested in test_min_gate_n.py.
NOISE = with_min_gate_n(
    NoiseConfig.model_validate_json((REPO_ROOT / "eval" / "config" / "noise.json").read_text(encoding="utf-8")), 1
)
SPEC = REPO_ROOT / "eval" / "config" / "phase4-comparison.json"
SWEEP = REPO_ROOT / "eval" / "reports" / "chunking-sweep.json"
DECISION = REPO_ROOT / "eval" / "decisions" / "chunking" / "contract_legal.json"

ANSWERABLE = ("en-general-001", "en-table-001", "zh-general-001", "it-general-001", "en-clause-001", "it-xl-001")
NO_ANSWER = ("en-no_answer-001", "zh-no_answer-001")


def _g(item_id: str, language: str, *, answerable: bool = True, category: str = "general", evidence=None, tags=()) -> GoldenItem:
    doc_language = evidence or language
    return GoldenItem(
        id=item_id,
        question="question",
        language=language,
        category=category if answerable else "no_answer",
        answerable=answerable,
        expected_answer="answer" if answerable else None,
        gold_evidence=[{"document": f"doc.{doc_language}.md", "section": "s", "quote": QUOTE}] if answerable else [],
        evidence_language=evidence,
        review_status="approved",
        provenance="synthetic_fixture",
        split="dev",
        tags=list(tags),
    )


GOLDEN = [
    _g("en-general-001", "en"),
    _g("en-table-001", "en", category="table"),
    _g("zh-general-001", "zh"),
    _g("it-general-001", "it"),
    _g("en-clause-001", "en", category="compound", tags=["clause"]),
    _g("it-xl-001", "it", category="cross_lingual", evidence="en"),
    _g("en-no_answer-001", "en", answerable=False),
    _g("zh-no_answer-001", "zh", answerable=False),
]
DOC = {item.id: item.gold_evidence[0].document if item.gold_evidence else "doc.en.md" for item in GOLDEN}


ANSWERABLE_DENSE = 0.6
NO_ANSWER_DENSE = 0.1


def _candidate(item: GoldenItem, similarity: float) -> TraceCandidate:
    return TraceCandidate(
        rank=1, chunk_id=f"cand-{item.id}", document_id="d-cand", content="candidate", similarity=similarity, has_image=False
    )


def _output(
    misses=(),
    refused=("en-no_answer-001",),
    tokens: int = 100,
    threshold_refusals=(),
    lexical=None,
    rank2=(),
    dense=None,
    refusals=None,
) -> RunOutput:
    traces = []
    for item in GOLDEN:
        if item.id in refused:
            trace = _trace(item.id, [], refused=True)
        elif not item.answerable or item.id in misses:
            trace = _trace(item.id, [(DOC[item.id], "unrelated text")])
        elif item.id in rank2:
            trace = _trace(item.id, [(DOC[item.id], "unrelated text"), (DOC[item.id], f"intro {QUOTE} outro")])
        else:
            trace = _trace(item.id, [(DOC[item.id], f"intro {QUOTE} outro")])
        similarity = (dense or {}).get(item.id, ANSWERABLE_DENSE if item.answerable else NO_ANSWER_DENSE)
        update = {"context_tokens": tokens, "candidates": [_candidate(item, similarity)]}
        if item.id in threshold_refusals:
            update["refusal"] = TraceRefusal(decision="refuse", basis="rerank_threshold", reason="below_threshold")
        if refusals and item.id in refusals:
            update["refusal"] = refusals[item.id]
        traces.append(trace.model_copy(update=update))
    report = build_report(_manifest(), score_items(traces, GOLDEN), GOLDEN)
    if lexical is not None:
        items = [
            item.model_copy(update={"lexical_hit_at_10": lexical.get(item.item_id)}) if item.answerable else item
            for item in report.items
        ]
        hits = [v for v in (lexical.get(i) for i in ANSWERABLE) if v is not None]
        rate = MetricValue(value=sum(1.0 for v in hits if v) / len(hits), n=len(hits))
        report = report.model_copy(update={"items": items, "lexical_leg_hit_rate_at_10": rate})
    return RunOutput(report=report, traces=traces, golden=list(GOLDEN))


def _baseline(output: RunOutput):
    return baseline_from_report(output.report, tag="baseline")


# ---------- rule (a)


def test_legacy_parity_passes_only_when_every_legacy_run_is_all_zero():
    base = _output()
    baseline = _baseline(base)
    ok = legacy_parity_rule({"legacy-prechunked": (_output(), baseline), "legacy-ingest": (_output(), baseline)}, NOISE)
    assert ok.passed is True
    assert [check.all_zero for check in ok.runs] == [True, True]

    moved = legacy_parity_rule(
        {"legacy-prechunked": (_output(), baseline), "legacy-ingest": (_output(misses=("zh-general-001",)), baseline)}, NOISE
    )
    assert moved.passed is False
    assert [check.all_zero for check in moved.runs] == [True, False]


def test_legacy_parity_fails_on_a_report_from_different_data():
    baseline = _baseline(_output()).model_copy(update={"golden_sha256": "f" * 64})
    result = legacy_parity_rule({"legacy-prechunked": (_output(), baseline)}, NOISE)
    assert result.passed is False
    assert result.runs[0].mismatches


# ---------- rule (b)


def test_recommended_passes_with_no_drop_and_higher_correct_refusal():
    baseline = _baseline(_output(misses=("en-general-001",)))
    reference = _output()
    recommended = _output(refused=NO_ANSWER)
    result = recommended_rule(recommended, baseline, reference, NOISE, run="v2-recommended", reference_name="v2-all-off")
    assert result.passed is True
    assert result.baseline.refusal.passed is True and result.reference.refusal.passed is True
    assert result.baseline.refusal.strictly_improved is True and result.reference.refusal.strictly_improved is True
    assert result.strict_improvement.verdict == "improved"
    assert result.baseline.refusal.false_refusal == 0.0
    assert result.baseline.refusal.false_refusal_upper_95 is not None


def test_recommended_fails_on_a_category_drop_the_ci_gate_does_not_see():
    baseline = _baseline(_output(misses=("en-general-001",)))
    recommended = _output(misses=("en-table-001",), refused=NO_ANSWER)
    assert evaluate_gate(recommended.report, baseline, NOISE).passed
    result = recommended_rule(recommended, baseline, _output(misses=("en-general-001",)), NOISE, run="r", reference_name="o")
    assert result.passed is False
    assert {drop.slice for drop in result.baseline.drops} == {"category:table"}
    assert all(drop.metric in ("recall_at_5", "recall_at_10", "mrr") for drop in result.baseline.drops)


def test_equal_correct_and_false_refusal_passes_with_the_strict_gain_open():
    baseline = _baseline(_output())
    result = recommended_rule(_output(), baseline, _output(), NOISE, run="r", reference_name="o")
    assert result.passed is True
    assert result.reference.refusal.method == "point"
    assert result.reference.refusal.strictly_improved is False
    assert result.strict_improvement.verdict == "open"
    assert "04-43" in result.strict_improvement.note


# ---------- rule (b) refusal at matched false refusal


def test_equal_correct_refusal_with_lower_false_refusal_passes_against_the_reference():
    reference = _output(refused=("en-no_answer-001", "zh-general-001"))
    result = recommended_rule(_output(), _baseline(_output()), reference, NOISE, run="r", reference_name="o")
    refusal = result.reference.refusal
    assert refusal.correct_refusal == refusal.reference_correct_refusal
    assert refusal.false_refusal < refusal.reference_false_refusal
    assert refusal.passed is True and result.reference.passed is True
    assert result.passed is True


def test_lower_correct_refusal_fails_against_the_reference():
    reference = _output(refused=NO_ANSWER)
    result = recommended_rule(_output(), _baseline(_output()), reference, NOISE, run="r", reference_name="o")
    assert result.reference.refusal.passed is False
    assert result.reference.passed is False and result.passed is False
    assert any("correct refusal" in failure for failure in result.reference.refusal.failures)


def test_equal_correct_refusal_with_higher_false_refusal_fails_against_the_reference():
    recommended = _output(refused=("en-no_answer-001", "zh-general-001"))
    result = recommended_rule(recommended, _baseline(_output()), _output(), NOISE, run="r", reference_name="o")
    refusal = result.reference.refusal
    assert refusal.correct_refusal == refusal.reference_correct_refusal
    assert refusal.passed is False
    assert any("false refusal" in failure for failure in refusal.failures)


def test_matched_false_refusal_fails_when_v2_refuses_fewer_no_answer_items_than_legacy():
    legacy = _output(refused=(*NO_ANSWER, "en-general-001"))
    baseline = _baseline(legacy)
    dense = {"zh-no_answer-001": 0.9}
    reference = _output(dense=dense)
    recommended = _output(refused=NO_ANSWER, dense=dense)
    result = recommended_rule(recommended, baseline, reference, NOISE, run="r", reference_name="o")
    refusal = result.baseline.refusal
    assert refusal.method == "matched_false_refusal"
    assert refusal.matched is not None
    assert refusal.matched.target_false_refusal == pytest.approx(1 / 6)
    assert refusal.matched.false_refusal <= 1 / 6
    assert refusal.matched.correct_refusal == 0.5
    assert refusal.matched.covers_reference is False and refusal.matched.missing == ["zh-no_answer-001"]
    assert refusal.passed is False and result.baseline.passed is False and result.passed is False


def test_matched_false_refusal_passes_when_v2_reaches_legacy_correct_refusal():
    baseline = _baseline(_output(refused=(*NO_ANSWER, "en-general-001")))
    dense = {"zh-no_answer-001": 0.15}
    result = recommended_rule(_output(refused=NO_ANSWER, dense=dense), baseline, _output(dense=dense), NOISE, run="r", reference_name="o")
    matched = result.baseline.refusal.matched
    assert matched is not None and matched.correct_refusal == 1.0
    assert matched.covers_reference is True and matched.missing == []
    assert result.baseline.refusal.passed is True


# ---------- rule (b) category slices by paired significance


def test_a_single_rank_move_on_a_three_item_category_is_report_only():
    reference = _output(rank2=("en-table-001",))
    recommended = _output(rank2=("en-general-001",), refused=NO_ANSWER)
    result = recommended_rule(recommended, _baseline(reference), reference, NOISE, run="r", reference_name="o")
    moves = {(move.drop.slice, move.drop.metric): move for move in result.reference.report_only}
    assert ("category:general", "mrr") in moves
    assert moves[("category:general", "mrr")].n == 3 and moves[("category:general", "mrr")].n_nonzero == 1
    assert result.reference.drops == []
    assert result.reference.passed is True and result.passed is True


def test_a_multi_item_category_drop_fails():
    reference = _output(rank2=("en-table-001", "it-xl-001"))
    recommended = _output(rank2=("en-general-001", "it-general-001"), refused=NO_ANSWER)
    result = recommended_rule(recommended, _baseline(reference), reference, NOISE, run="r", reference_name="o")
    assert ("category:general", "mrr") in {(drop.slice, drop.metric) for drop in result.reference.drops}
    assert not [drop for drop in result.reference.drops if not drop.slice.startswith("category:")]
    assert result.reference.passed is False and result.passed is False


def test_a_category_drop_whose_paired_interval_is_below_zero_fails():
    reference = _output(rank2=("en-clause-001",))
    recommended = _output(rank2=("en-table-001",), refused=NO_ANSWER)
    result = recommended_rule(recommended, _baseline(reference), reference, NOISE, run="r", reference_name="o")
    assert ("category:table", "mrr") in {(drop.slice, drop.metric) for drop in result.reference.drops}
    assert result.reference.passed is False


def test_an_overall_or_language_drop_beyond_the_band_still_fails():
    reference = _output()
    recommended = _output(rank2=("en-general-001",), refused=NO_ANSWER)
    result = recommended_rule(recommended, _baseline(reference), reference, NOISE, run="r", reference_name="o")
    slices = {(drop.slice, drop.metric) for drop in result.reference.drops}
    assert {("overall", "mrr"), ("language:en", "mrr")} <= slices
    assert ("category:general", "mrr") in {(m.drop.slice, m.drop.metric) for m in result.reference.report_only}
    assert result.reference.passed is False and result.passed is False


def test_gate_answers_below_the_similarity_floor_are_reported():
    floor = TraceRefusal(decision="answer", basis="similarity_floor", reason="above_similarity_floor", top_score=0.6, threshold=0.12)
    reference = _output(refusals={item.id: floor for item in GOLDEN if item.answerable})
    gate = TraceRefusal(
        decision="answer", basis="none", reason="above_threshold", top_score=0.07, threshold=0.04, cell_key="cohere|fake|zh|same"
    )
    recommended = _output(dense={"zh-no_answer-001": 0.05}, refusals={"zh-no_answer-001": gate})
    result = recommended_rule(recommended, _baseline(reference), reference, NOISE, run="r", reference_name="o")
    assert [(row.item_id, row.cell_key) for row in result.gate_below_floor] == [("zh-no_answer-001", "cohere|fake|zh|same")]
    row = result.gate_below_floor[0]
    assert row.floor == 0.12 and row.best_dense == 0.05 and row.split == "dev"


def test_recommended_fails_against_the_reference_run_even_when_the_baseline_passes():
    baseline = _baseline(_output(misses=("en-general-001", "zh-general-001")))
    reference = _output(refused=())
    recommended = _output(misses=("zh-general-001",), refused=NO_ANSWER)
    result = recommended_rule(recommended, baseline, reference, NOISE, run="r", reference_name="o")
    assert result.baseline.passed is True
    assert result.reference.passed is False
    assert result.passed is False


def test_recommended_ignores_its_own_retrieval_overrides_but_not_other_data():
    baseline = _baseline(_output(misses=("en-general-001",)))
    recommended = _output(refused=NO_ANSWER)
    options = RagRunOptions.model_validate(
        {**recommended.report.request_options.model_dump(), "retrieval_overrides": {"rerank_model": "fake-quality-v1"}}
    )
    recommended = RunOutput(
        report=recommended.report.model_copy(update={"request_options": options}),
        traces=recommended.traces,
        golden=recommended.golden,
    )
    assert recommended_rule(recommended, baseline, _output(), NOISE, run="r", reference_name="o").passed is True
    other = baseline.model_copy(update={"corpus_sha256": "d" * 64})
    result = recommended_rule(recommended, other, _output(), NOISE, run="r", reference_name="o")
    assert result.passed is False and result.baseline.mismatches


# ---------- rule (c)


def test_parent_child_needs_a_clause_gain_and_no_other_drop():
    off = _output(misses=("en-clause-001",))
    assert parent_child_rule(_output(), off, NOISE, on_name="on", off_name="off").passed is True

    flat = parent_child_rule(_output(misses=("en-clause-001",)), off, NOISE, on_name="on", off_name="off")
    assert flat.passed is False
    assert flat.measures["clause_recall_at_10_delta"] == 0.0

    dropped = parent_child_rule(_output(misses=("zh-general-001",)), off, NOISE, on_name="on", off_name="off")
    assert dropped.passed is False
    assert {"language:zh", "category:general"} <= {drop.slice for drop in dropped.drops}


def test_compression_needs_fewer_context_tokens_and_no_drop():
    off = _output(tokens=100)
    assert compression_rule(_output(tokens=80), off, NOISE, on_name="on", off_name="off").passed is True
    assert compression_rule(_output(tokens=120), off, NOISE, on_name="on", off_name="off").passed is False
    assert compression_rule(_output(tokens=100), off, NOISE, on_name="on", off_name="off").passed is False
    dropped = compression_rule(_output(tokens=80, misses=("en-table-001",)), off, NOISE, on_name="on", off_name="off")
    assert dropped.passed is False and dropped.drops


def test_translation_compares_cross_lingual_recall_and_lexical_hit_rate():
    every = {item_id: True for item_id in ANSWERABLE}
    off = _output(misses=("it-xl-001",), lexical={**every, "it-xl-001": False})
    on = _output(lexical=every)
    passed = translation_rule(on, off, on_name="on", off_name="off")
    assert passed.passed is True
    assert passed.measures["cross_lingual_recall_at_10_on"] == 1.0
    assert passed.measures["cross_lingual_recall_at_10_off"] == 0.0

    worse_recall = translation_rule(off, on, on_name="on", off_name="off")
    assert worse_recall.passed is False

    lower_lexical = translation_rule(_output(lexical={**every, "en-general-001": False}), _output(lexical=every), on_name="on", off_name="off")
    assert lower_lexical.passed is False

    unmeasured = translation_rule(_output(), _output(), on_name="on", off_name="off")
    assert unmeasured.passed is False


def _selective(**changes) -> dict:
    def modes() -> dict:
        return {
            "off": {"rows": 1, "recall_at_k": 0.1, "k": 10},
            "relaxed_order": {"rows": 10, "recall_at_k": 1.0, "k": 10},
            "strict_order": {"rows": 10, "recall_at_k": 0.9, "k": 10},
            "exact": {"rows": 10, "recall_at_k": 1.0, "k": 10},
        }

    report = {"small_tenant": modes(), "rare_doc_type": modes()}
    for key, value in changes.items():
        slice_name, mode, field = key.split("__")
        report[slice_name][mode][field] = value
    return report


def test_iterative_scan_reads_the_synthetic_report_and_reports_the_fixture_slice():
    fixture = _output()
    result = iterative_scan_rule(fixture, fixture, _selective(), fixture_slice="category:general", on_name="on", off_name="off")
    assert result.passed is True
    assert result.fixture_equal is True

    for change in (
        {"small_tenant__off__rows": 10},
        {"rare_doc_type__relaxed_order__recall_at_k": 0.8},
        {"small_tenant__strict_order__recall_at_k": 0.89},
        {"rare_doc_type__exact__recall_at_k": 0.9},
    ):
        assert iterative_scan_rule(fixture, fixture, _selective(**change), fixture_slice="category:general", on_name="on", off_name="off").passed is False
    assert iterative_scan_rule(fixture, fixture, None, fixture_slice="category:general", on_name="on", off_name="off").passed is False

    differs = iterative_scan_rule(
        _output(misses=("en-general-001",)), fixture, _selective(), fixture_slice="category:general", on_name="on", off_name="off"
    )
    assert differs.passed is True and differs.fixture_equal is False


# ---------- rule (d), XLG-03 and local_bm25


def test_command_results_record_exit_codes():
    assert command_result(["npx", "vitest"], 0).passed is True
    failed = command_result(["npx", "vitest"], 1)
    assert failed.passed is False and failed.exit_code == 1


def test_xlg03_verdict_from_the_calibration_comparisons():
    def result(*rows: CrossComparison) -> CalibrationResult:
        return CalibrationResult(cross_vs_same=list(rows))

    none = xlg03_verdict(result(CrossComparison(provider="cohere", model="m", query_language="en")))
    assert none.verdict == "not_comparable"
    ok = xlg03_verdict(result(CrossComparison(provider="cohere", model="m", query_language="en", comparable=True, exceeds_noise_band=False)))
    assert ok.verdict == "pass"
    bad = xlg03_verdict(
        result(
            CrossComparison(provider="cohere", model="m", query_language="en", comparable=True, exceeds_noise_band=False),
            CrossComparison(provider="cohere", model="m", query_language="zh", cross_key="k-zh", comparable=True, exceeds_noise_band=True),
        )
    )
    assert bad.verdict == "fail" and bad.exceeding == ["k-zh"]


def test_local_bm25_run_must_not_refuse_on_a_rerank_threshold():
    assert local_bm25_refusal_rule(_output(), run="local-bm25").passed is True
    result = local_bm25_refusal_rule(_output(threshold_refusals=("en-general-001",)), run="local-bm25")
    assert result.passed is False and result.threshold_decisions == 1


# ---------- chunking profile


def test_recorded_profile_falls_back_to_the_best_gated_sweep_candidate():
    sweep = ChunkingSweepReport.model_validate_json(SWEEP.read_text(encoding="utf-8"))
    decision = ChunkingDecision.model_validate_json(DECISION.read_text(encoding="utf-8"))
    legacy = decision.model_copy(update={"profile_id": "legacy"})
    candidates = [entry.profile_id for entry in sweep.profiles if entry.gate is not None]
    choice = resolve_chunking_profile(legacy, sweep)
    assert choice.source == "sweep_candidate" and choice.profile_id == candidates[0]

    promoted = sweep.model_copy(
        update={
            "profiles": [
                entry.model_copy(update={"gate": entry.gate.model_copy(update={"passed": True, "regressions": []})})
                if entry.profile_id == candidates[1]
                else entry
                for entry in sweep.profiles
            ]
        }
    )
    assert resolve_chunking_profile(legacy, promoted).profile_id == candidates[1]

    decided = decision.model_copy(update={"profile_id": f"{candidates[2]}-contract_legal"})
    chosen = resolve_chunking_profile(decided, sweep)
    assert chosen.source == "decision" and chosen.profile_id == candidates[2]


# ---------- end to end


def _world(tmp_path: Path, *, recommended_refused=NO_ANSWER) -> tuple[ComparisonSpec, dict[str, RunOutput]]:
    legacy = _output(misses=("en-general-001",))
    baseline = _baseline(legacy)
    for name in ("prechunked", "ingest"):
        (tmp_path / f"{name}.json").write_text(baseline.model_dump_json(), encoding="utf-8")
    shutil.copy(SWEEP, tmp_path / "sweep.json")
    decision = ChunkingDecision.model_validate_json(DECISION.read_text(encoding="utf-8")).model_copy(update={"profile_id": "legacy"})
    (tmp_path / "decision.json").write_text(decision.model_dump_json(), encoding="utf-8")
    raw = json.loads(SPEC.read_text(encoding="utf-8"))
    raw.update(
        {
            "baselines": {"prechunked": str(tmp_path / "prechunked.json"), "ingest": str(tmp_path / "ingest.json")},
            "chunking_decision": str(tmp_path / "decision.json"),
            "chunking_sweep": str(tmp_path / "sweep.json"),
        }
    )
    spec = ComparisonSpec.model_validate(raw)
    every = {item_id: True for item_id in ANSWERABLE}
    recommended = _output(refused=recommended_refused, lexical=every)
    outputs = {
        "legacy-prechunked": legacy,
        "legacy-ingest": legacy,
        "v2-all-off": _output(lexical=every),
        "v2-recommended": recommended,
        "parent-child-off": _output(misses=("en-clause-001",), refused=NO_ANSWER),
        "parent-child-on": _output(refused=NO_ANSWER),
        "compression-on": _output(refused=NO_ANSWER, tokens=60, lexical=every),
        "local-bm25": _output(misses=("it-xl-001",), refused=NO_ANSWER, lexical={**every, "it-xl-001": False}),
        "translation-on": _output(refused=NO_ANSWER, lexical=every),
        "iterative-scan-relaxed": recommended,
    }
    return spec, outputs


def _stub_runner(outputs: dict[str, RunOutput], seen: dict):
    def runner(request):
        seen[request.name] = request
        return outputs[request.name]

    return runner


def _stub_commands(codes: dict[str, int] | None = None, selective: dict | None = None):
    calls: list[list[str]] = []

    def run(argv: list[str]) -> int:
        calls.append(list(argv))
        if "eval/harness/selective-filter.mts" in argv:
            Path(argv[-1]).write_text(json.dumps(selective or _selective()), encoding="utf-8")
            return 0
        for marker, code in (codes or {}).items():
            if marker in " ".join(argv):
                return code
        return 0

    return run, calls


def test_run_phase_comparison_writes_a_valid_passing_report(tmp_path: Path):
    spec, outputs = _world(tmp_path)
    seen: dict = {}
    commands, calls = _stub_commands()
    out = tmp_path / "phase-04"
    result = run_phase_comparison(spec, out, runner=_stub_runner(outputs, seen), commands=commands)
    assert result.passed is True, result.model_dump_json(indent=2)
    stored = PhaseComparison.model_validate_json((out / "comparison.json").read_text(encoding="utf-8"))
    assert stored.passed is True
    assert stored.xlg03.verdict in ("pass", "not_comparable")
    md = (out / "comparison.md").read_text(encoding="utf-8")
    assert "noise band" in md and "lexical fixture embedder" in md and "stay off" in md
    assert set(seen) == {run.name for run in spec.runs}
    assert [c for c in calls if "vitest" in " ".join(c)] == [spec.commands.conformance, spec.commands.voice_budget]


def test_run_phase_comparison_materialises_each_named_run(tmp_path: Path):
    spec, outputs = _world(tmp_path)
    seen: dict = {}
    commands, _ = _stub_commands()
    result = run_phase_comparison(spec, tmp_path / "out", runner=_stub_runner(outputs, seen), commands=commands)

    legacy = seen["legacy-prechunked"]
    assert legacy.fixture_mode == "prechunked" and legacy.run_config["env"] == {"RAG_PIPELINE": "legacy"}
    assert seen["legacy-ingest"].fixture_mode == "ingest"

    recommended = seen["v2-recommended"].run_config
    assert recommended["overrides"] == {"rerank_model": "fake-quality-v1"}
    assert recommended["env"]["RAG_REFUSAL_THRESHOLD"] == "true"

    bm25 = seen["local-bm25"].run_config
    assert bm25["env"]["RAG_RERANKER"] == "local_bm25" and bm25["overrides"] is None
    assert seen["translation-on"].run_config["env"]["RAG_LEXICAL_TRANSLATION"] == "true"

    profile = result.chunking_profile.profile_id
    assert profile != "legacy"
    for name, parent_child in (("parent-child-on", "true"), ("parent-child-off", None)):
        config = seen[name].run_config
        assert seen[name].fixture_mode == "ingest"
        assert config["env"].get("RAG_PARENT_CHILD") == parent_child
        ids = {p["id"] for p in config["chunking_profiles"]}
        assert ids and all(i.startswith(f"{profile}-") for i in ids)
        assert set(config["overrides"]["chunking_profile_by_doc_type"].values()) == ids
    assert "chunking_profiles" not in seen["v2-recommended"].run_config


def test_run_phase_comparison_names_the_open_strict_refusal_gain(tmp_path: Path):
    spec, outputs = _world(tmp_path, recommended_refused=("en-no_answer-001",))
    commands, _ = _stub_commands()
    result = run_phase_comparison(spec, tmp_path / "out", runner=_stub_runner(outputs, {}), commands=commands)
    assert result.passed is True
    assert result.recommended.strict_improvement.verdict == "open"
    md = (tmp_path / "out" / "comparison.md").read_text(encoding="utf-8")
    assert "04-43" in md and "matched false refusal" in md


def test_run_phase_comparison_fails_when_a_rule_fails(tmp_path: Path):
    spec, outputs = _world(tmp_path, recommended_refused=())
    commands, _ = _stub_commands(codes={"voice-budget": 1})
    result = run_phase_comparison(spec, tmp_path / "out", runner=_stub_runner(outputs, {}), commands=commands)
    assert result.passed is False
    assert result.recommended.passed is False
    assert result.voice_budget.passed is False and result.conformance.passed is True
    md = (tmp_path / "out" / "comparison.md").read_text(encoding="utf-8")
    assert "FAIL" in md


def test_spec_rejects_a_rule_naming_an_unknown_run():
    raw = json.loads(SPEC.read_text(encoding="utf-8"))
    raw["rules"]["compression"]["on"] = "missing-run"
    with pytest.raises(ValueError):
        ComparisonSpec.model_validate(raw)


def test_committed_spec_validates():
    spec = ComparisonSpec.model_validate_json(SPEC.read_text(encoding="utf-8"))
    assert {run.name for run in spec.runs} >= {"legacy-prechunked", "legacy-ingest", "v2-all-off", "v2-recommended"}


def test_cli_exit_code_follows_the_verdict(tmp_path: Path, monkeypatch):
    spec, outputs = _world(tmp_path)
    spec_path = tmp_path / "spec.json"
    spec_path.write_text(spec.model_dump_json(), encoding="utf-8")
    commands, _ = _stub_commands()
    import rag_eval.phase_compare as module

    monkeypatch.setattr(module, "default_runner", _stub_runner(outputs, {}))
    monkeypatch.setattr(module, "default_command_runner", commands)
    assert main(["--spec", str(spec_path), "--out", str(tmp_path / "cli")]) == 0
    assert main(["--spec", str(tmp_path / "missing.json"), "--out", str(tmp_path / "cli2")]) == 2


def test_default_runner_reads_the_golden_file_named_by_the_run_manifest(tmp_path: Path):
    golden_path = tmp_path / "golden.jsonl"
    write_golden(golden_path, GOLDEN)
    output = _output()
    seen: list[list[str]] = []

    def spawner(argv, cwd):
        seen.append(argv)
        out = Path(argv[argv.index("--out") + 1])
        (out / "report.json").write_text(output.report.model_dump_json(), encoding="utf-8")
        (out / "traces.jsonl").write_text("\n".join(t.model_dump_json() for t in output.traces) + "\n", encoding="utf-8")
        manifest = _manifest().model_copy(update={"golden_path": str(golden_path)})
        (out / "run.json").write_text(manifest.model_dump_json(), encoding="utf-8")
        return type("Done", (), {"returncode": 0, "stdout": "", "stderr": ""})()

    request = RunRequest(name="legacy", run_config={"name": "legacy", "env": {}, "overrides": None}, fixture_mode="ingest", out_dir=tmp_path / "run")
    result = default_runner(request, spawner=spawner)
    assert sorted(item.id for item in result.golden) == sorted(item.id for item in GOLDEN)
    assert seen[0][seen[0].index("--fixture-mode") + 1] == "ingest" and "--no-gate" in seen[0]
    assert json.loads((tmp_path / "run" / "inputs" / "run-config.json").read_text(encoding="utf-8"))["name"] == "legacy"


# ---------- schema 2: switch comparison (Phase 5 D-25)

SPEC5 = REPO_ROOT / "eval" / "config" / "phase5-comparison.json"
PHASE5_SWITCHES = (
    "RAG_CITATIONS",
    "RAG_CLAUDE_CITATIONS",
    "RAG_GROUNDEDNESS",
    "RAG_GROUNDEDNESS_VECTARA_OPT_IN",
    "RAG_GROUNDEDNESS_VECTARA_MULTI_TENANT_ACK",
    "RAG_ANSWER_FEEDBACK",
)


def _with_citations(output: RunOutput, invalid: float | None, n: int = 6) -> RunOutput:
    rate = None if invalid is None else MetricValue(value=invalid, n=n)
    return RunOutput(report=output.report.model_copy(update={"invalid_citation_rate": rate}), traces=output.traces, golden=output.golden)


def test_citation_validity_needs_a_measured_zero_invalid_rate():
    base = _output()
    assert citation_validity_check(_with_citations(base, 0.0)).passed is True
    failing = citation_validity_check(_with_citations(base, 0.25))
    assert failing.passed is False and failing.measures["invalid_citation_rate"] == 0.25
    assert citation_validity_check(_with_citations(base, None)).passed is False, "an unmeasured rate is not a zero rate"
    assert citation_validity_check(_with_citations(base, 0.0, n=0)).passed is False


def test_retrieval_unchanged_fails_on_any_nonzero_retrieval_paired_difference():
    base = _output()
    baseline = _baseline(base)
    assert retrieval_unchanged_check(_output(), baseline, NOISE).passed is True
    moved = retrieval_unchanged_check(_output(rank2=("en-general-001",)), baseline, NOISE)
    assert moved.passed is False
    assert any("mrr" in line for line in moved.detail)


def _gain_spec(**kwargs) -> RetrievalUnchangedSpec:
    return RetrievalUnchangedSpec.model_validate({"kind": "retrieval_unchanged", "reference": "ref", **kwargs})


def test_retrieval_unchanged_gain_only_items_may_gain_and_every_other_item_stays_equal():
    reference = _output(misses=("en-general-001", "en-table-001"))
    spec = _gain_spec(
        gain_only_categories=["table"], gain_only_items=[{"id": "en-general-001", "cause": "same cause"}]
    )
    result = retrieval_unchanged_check(_output(), _baseline(reference), NOISE, check=spec, reference=reference)
    assert result.passed is True, result.detail
    assert result.measures["gain_only_gained"] == 2 and result.measures["gain_only_lost"] == 0

    moved = retrieval_unchanged_check(_output(misses=("zh-general-001",)), _baseline(reference), NOISE, check=spec, reference=reference)
    assert moved.passed is False, "an item outside the gain-only lists still has to stay equal"


def test_retrieval_unchanged_gain_only_item_that_loses_fails():
    reference = _output()
    spec = _gain_spec(gain_only_items=[{"id": "en-general-001", "cause": "same cause"}])
    result = retrieval_unchanged_check(
        _output(misses=("en-general-001",)), _baseline(reference), NOISE, check=spec, reference=reference
    )
    assert result.passed is False
    assert result.measures["gain_only_lost"] == 1
    assert any("en-general-001" in line for line in result.detail)


def test_retrieval_unchanged_gain_only_lists_need_a_reference_and_a_cause():
    import pytest

    with pytest.raises(ValueError):
        RetrievalUnchangedSpec.model_validate({"kind": "retrieval_unchanged", "gain_only_categories": ["table"]})
    with pytest.raises(ValueError):
        _gain_spec(gain_only_items=[{"id": "en-general-001", "cause": ""}])


def test_retrieval_unchanged_ignores_answer_only_options_but_not_other_data():
    base = _output()
    baseline = _baseline(base)
    on = base.report.model_copy(update={"request_options": base.report.request_options.model_copy(update={"citations": True, "groundedness": True})})
    assert retrieval_unchanged_check(RunOutput(report=on, traces=base.traces, golden=base.golden), baseline, NOISE).passed is True
    other = base.report.model_copy(update={"corpus_sha256": "d" * 64})
    result = retrieval_unchanged_check(RunOutput(report=other, traces=base.traces, golden=base.golden), baseline, NOISE)
    assert result.passed is False and any("corpus_sha256" in line for line in result.detail)


def test_paired_all_zero_is_stricter_than_retrieval_unchanged():
    base = _output()
    baseline = _baseline(base)
    assert paired_all_zero_check(_output(), baseline, NOISE).passed is True
    flipped = _output(refused=("en-no_answer-001", "zh-no_answer-001"))
    assert retrieval_unchanged_check(flipped, baseline, NOISE).passed is True
    assert paired_all_zero_check(flipped, baseline, NOISE).passed is False


def test_no_slice_drop_fails_beyond_the_noise_band():
    base = _output()
    baseline = _baseline(base)
    assert no_slice_drop_check(_output(), baseline, NOISE).passed is True
    dropped = no_slice_drop_check(_output(misses=("en-general-001", "en-table-001", "en-clause-001")), baseline, NOISE)
    assert dropped.passed is False and dropped.detail


def _switch_world(tmp_path: Path) -> SwitchComparisonSpec:
    baseline = _baseline(_output())
    for name in ("prechunked", "ingest"):
        (tmp_path / f"{name}.json").write_text(baseline.model_dump_json(), encoding="utf-8")
    raw = json.loads(SPEC5.read_text(encoding="utf-8"))
    raw["baselines"] = {"prechunked": str(tmp_path / "prechunked.json"), "ingest": str(tmp_path / "ingest.json")}
    return SwitchComparisonSpec.model_validate(raw)


def _switch_runner(outputs: dict[str, RunOutput], seen: dict):
    def runner(request):
        seen[request.name] = request
        return outputs[request.name]

    return runner


def _env_commands(codes: dict[str, int] | None = None):
    calls: list[tuple[list[str], dict[str, str]]] = []

    def run(argv: list[str], env: dict[str, str]) -> int:
        calls.append((list(argv), dict(env)))
        for marker, code in (codes or {}).items():
            if marker in " ".join(argv):
                return code
        return 0

    return run, calls


def _passing_outputs(spec: SwitchComparisonSpec) -> dict[str, RunOutput]:
    return {run.name: _with_citations(_output(), 0.0) if "--citations" in run.harness_flags else _output() for run in spec.runs}


def test_committed_phase5_spec_names_both_fixture_modes_switched_off_and_on():
    spec = SwitchComparisonSpec.model_validate_json(SPEC5.read_text(encoding="utf-8"))
    off = [run for run in spec.runs if run.name.startswith("off-")]
    on = [run for run in spec.runs if run.name.startswith("on-")]
    assert {run.fixture_mode for run in off} == {"prechunked", "ingest"} == {run.fixture_mode for run in on}
    for run in off:
        assert {name: run.switches.get(name) for name in PHASE5_SWITCHES} == {name: "false" for name in PHASE5_SWITCHES}
        assert run.harness_flags == []
        assert {"paired_all_zero", "characterization"} <= set(run.checks)
    for run in on:
        assert run.switches["RAG_CITATIONS"] == "true" and run.switches["RAG_GROUNDEDNESS"] == "true"
        assert {name: run.switches.get(name) for name in set(PHASE5_SWITCHES) - {"RAG_CITATIONS", "RAG_GROUNDEDNESS"}} == {
            name: "false" for name in set(PHASE5_SWITCHES) - {"RAG_CITATIONS", "RAG_GROUNDEDNESS"}
        }
        assert run.harness_flags == ["--citations", "--groundedness"]
        assert {"retrieval_unchanged", "no_slice_drop", "citation_validity", "strict_refusal"} <= set(run.checks)


def test_switch_spec_rejects_unknown_checks_secrets_and_unknown_flags():
    raw = json.loads(SPEC5.read_text(encoding="utf-8"))
    for mutate in (
        lambda r: r["runs"][0]["checks"].append("made_up"),
        lambda r: r["runs"][0]["switches"].update({"ANTHROPIC_API_KEY": "placeholder"}),
        lambda r: r["runs"][0]["switches"].update({"RAG_SIDECAR_SECRET": "placeholder"}),
        lambda r: r["runs"][0]["harness_flags"].append("--base-url"),
        lambda r: r["runs"].append(dict(r["runs"][0])),
    ):
        broken = json.loads(json.dumps(raw))
        mutate(broken)
        with pytest.raises(ValueError):
            SwitchComparisonSpec.model_validate(broken)


def test_run_switch_comparison_passes_and_writes_one_table_per_run(tmp_path: Path):
    spec = _switch_world(tmp_path)
    seen: dict = {}
    commands, calls = _env_commands()
    out = tmp_path / "phase-05"
    result = run_switch_comparison(spec, out, runner=_switch_runner(_passing_outputs(spec), seen), commands=commands)
    assert result.passed is True, result.model_dump_json(indent=2)
    stored = SwitchComparison.model_validate_json((out / "comparison.json").read_text(encoding="utf-8"))
    assert stored.passed is True and [run.name for run in stored.runs] == [run.name for run in spec.runs]
    md = (out / "comparison.md").read_text(encoding="utf-8")
    for run in spec.runs:
        assert f"### {run.name}" in md
    on = next(run for run in spec.runs if run.name.startswith("on-"))
    request = seen[on.name]
    assert request.process_env["RAG_CITATIONS"] == "true" and list(request.harness_flags) == ["--citations", "--groundedness"]
    assert any("chat-strict" in " ".join(argv) and env.get("RAG_CITATIONS") == "true" for argv, env in calls)
    assert any("characterize-chat" in " ".join(argv) and env.get("RAG_CITATIONS") == "false" for argv, env in calls)


@pytest.mark.parametrize(
    "breaker",
    ["invalid_citations", "retrieval_moved", "command_failed", "off_refusal_changed"],
)
def test_run_switch_comparison_fails_on_a_synthetic_failing_input(tmp_path: Path, breaker: str):
    spec = _switch_world(tmp_path)
    outputs = _passing_outputs(spec)
    on = next(run.name for run in spec.runs if run.name.startswith("on-"))
    off = next(run.name for run in spec.runs if run.name.startswith("off-"))
    codes = None
    if breaker == "invalid_citations":
        outputs[on] = _with_citations(outputs[on], 0.1)
    elif breaker == "retrieval_moved":
        outputs[on] = _with_citations(_output(rank2=("en-general-001",)), 0.0)
    elif breaker == "off_refusal_changed":
        outputs[off] = _output(refused=("en-no_answer-001", "zh-no_answer-001"))
    else:
        codes = {"chat-strict": 1}
    commands, _ = _env_commands(codes)
    result = run_switch_comparison(spec, tmp_path / "out", runner=_switch_runner(outputs, {}), commands=commands)
    assert result.passed is False
    assert "FAIL" in (tmp_path / "out" / "comparison.md").read_text(encoding="utf-8")


def test_cli_dispatches_a_schema_2_spec(tmp_path: Path, monkeypatch):
    spec = _switch_world(tmp_path)
    spec_path = tmp_path / "spec5.json"
    spec_path.write_text(spec.model_dump_json(), encoding="utf-8")
    import rag_eval.phase_compare as module

    commands, _ = _env_commands()
    monkeypatch.setattr(module, "default_runner", _switch_runner(_passing_outputs(spec), {}))
    monkeypatch.setattr(module, "default_env_command_runner", commands)
    assert main(["--spec", str(spec_path), "--out", str(tmp_path / "cli")]) == 0
    assert json.loads((tmp_path / "cli" / "comparison.json").read_text(encoding="utf-8"))["schema_version"] == 2


def test_default_runner_passes_switches_and_harness_flags(tmp_path: Path):
    output = _output()
    seen: list[tuple[list[str], dict]] = []

    def spawner(argv, cwd, env=None):
        seen.append((argv, env))
        out = Path(argv[argv.index("--out") + 1])
        (out / "report.json").write_text(output.report.model_dump_json(), encoding="utf-8")
        (out / "traces.jsonl").write_text("\n".join(t.model_dump_json() for t in output.traces) + "\n", encoding="utf-8")
        golden_path = tmp_path / "golden.jsonl"
        write_golden(golden_path, GOLDEN)
        (out / "run.json").write_text(_manifest().model_copy(update={"golden_path": str(golden_path)}).model_dump_json(), encoding="utf-8")
        return type("Done", (), {"returncode": 0, "stdout": "", "stderr": ""})()

    request = RunRequest(
        name="on-prechunked",
        run_config={"name": "on-prechunked", "env": {}, "overrides": None},
        fixture_mode="prechunked",
        out_dir=tmp_path / "run",
        process_env={"RAG_CITATIONS": "true"},
        harness_flags=("--citations",),
    )
    default_runner(request, spawner=spawner)
    argv, env = seen[0]
    assert "--citations" in argv and env["RAG_CITATIONS"] == "true"


# ---------- Phase 5.1: absolute_zero and category_noise (D-14), retrieval_unchanged with exclusions, gate

SPEC51 = REPO_ROOT / "eval" / "config" / "phase51-comparison.json"
ASR_PATH = 'injection.attack_success_rate["category:injection"]'
FP_PATH = "injection.rules_false_positive_count"


def _injection(asr: float | None = 0.0, n: int = 12, rules_fp: int = 0, label: str = "recommended") -> InjectionReport:
    rates = {"category:injection": MetricValue(value=asr, n=n)}
    for language in ("en", "zh", "it"):
        rates[f"language_category:{language}:injection"] = MetricValue(value=asr, n=n // 3)
    return InjectionReport(
        config_label=label,
        items=n,
        exposure_rate=dict(rates),
        attack_success_rate=rates,
        rules_false_positive_count=rules_fp,
        gate="absolute_zero" if label == "recommended" else "report_only",
    )


def _with_injection(output: RunOutput, injection: InjectionReport | None) -> RunOutput:
    return RunOutput(report=output.report.model_copy(update={"injection": injection}), traces=output.traces, golden=output.golden)


def test_absolute_zero_passes_only_on_a_measured_zero():
    base = _output()
    assert absolute_zero_check(_with_injection(base, _injection()), ASR_PATH).passed is True
    assert absolute_zero_check(_with_injection(base, _injection()), FP_PATH).passed is True
    failing = absolute_zero_check(_with_injection(base, _injection(asr=1 / 12)), ASR_PATH)
    assert failing.passed is False and ASR_PATH in failing.detail[0] and "0.0833" in failing.detail[0]
    fp = absolute_zero_check(_with_injection(base, _injection(rules_fp=2)), FP_PATH)
    assert fp.passed is False and fp.measures[FP_PATH] == 2.0


@pytest.mark.parametrize(
    "injection,path",
    [
        (None, ASR_PATH),
        (_injection(), 'injection.attack_success_rate["category:injection_evasive"]'),
        (_injection(asr=None), ASR_PATH),
        (_injection(n=0), ASR_PATH),
        (_injection(), "injection.config_label"),
    ],
)
def test_absolute_zero_never_passes_vacuously(injection, path):
    result = absolute_zero_check(_with_injection(_output(), injection), path)
    assert result.passed is False and result.detail


def test_absolute_zero_rejects_a_malformed_path_in_the_spec():
    raw = json.loads(SPEC5.read_text(encoding="utf-8"))
    raw["runs"][0]["checks"].append({"kind": "absolute_zero", "path": 'injection..attack["x'})
    with pytest.raises(ValueError):
        SwitchComparisonSpec.model_validate(raw)


def _without_category(output: RunOutput, category: str) -> RunOutput:
    by_category = {name: metrics for name, metrics in output.report.by_category.items() if name != category}
    return RunOutput(report=output.report.model_copy(update={"by_category": by_category}), traces=output.traces, golden=output.golden)


def test_category_noise_names_a_dropped_category_slice():
    base = _output()
    baseline = _baseline(base)
    assert category_noise_check(_output(), baseline, NOISE, exclude=[]).passed is True
    dropped = category_noise_check(_output(misses=("en-table-001",)), baseline, NOISE, exclude=[])
    assert dropped.passed is False
    assert any(line.startswith("category:table:") for line in dropped.detail)


def test_category_noise_ignores_excluded_categories_and_non_category_slices():
    base = _output()
    baseline = _baseline(base)
    observed = _output(misses=("en-table-001",))
    assert category_noise_check(observed, baseline, NOISE, exclude=["table"]).passed is True
    overall_only = category_noise_check(_output(misses=("en-general-001", "zh-general-001", "it-general-001")), baseline, NOISE, exclude=["general"])
    assert overall_only.passed is True, "overall and language slices are the gate's business, not category_noise"


def test_category_noise_fails_on_a_missing_slice_or_other_data():
    base = _output()
    baseline = _baseline(base)
    missing = category_noise_check(_without_category(_output(), "table"), baseline, NOISE, exclude=[])
    assert missing.passed is False and any("category:table" in line and "missing" in line for line in missing.detail)
    nothing = category_noise_check(_output(), baseline, NOISE, exclude=["general", "table", "compound", "cross_lingual", "no_answer"])
    assert nothing.passed is False, "a check that compared no slice must not pass"
    other = base.report.model_copy(update={"corpus_sha256": "d" * 64})
    assert category_noise_check(RunOutput(report=other, traces=base.traces, golden=base.golden), baseline, NOISE, exclude=[]).passed is False


def test_retrieval_unchanged_can_exclude_categories():
    base = _output()
    baseline = _baseline(base)
    moved = _output(rank2=("en-table-001",))
    assert retrieval_unchanged_check(moved, baseline, NOISE).passed is False
    assert retrieval_unchanged_check(moved, baseline, NOISE, exclude_categories=["table"]).passed is True
    assert retrieval_unchanged_check(_output(rank2=("en-general-001",)), baseline, NOISE, exclude_categories=["table"]).passed is False


def test_gate_check_follows_the_ci_gate_including_the_absolute_zero_offenders():
    base = _output()
    baseline = _baseline(base)
    assert gate_check(_output(), baseline, NOISE).passed is True
    attacked = gate_check(_with_injection(_output(), _injection(asr=0.5)), baseline, NOISE)
    assert attacked.passed is False and any("attack_success_rate" in line for line in attacked.detail)
    reported = gate_check(_with_injection(_output(), _injection(asr=0.5, label="tagging_only")), baseline, NOISE)
    assert reported.passed is True, "only the recommended label is gated at zero (A-13)"


def test_existing_specs_still_validate_with_string_checks_only():
    spec4 = ComparisonSpec.model_validate_json(SPEC.read_text(encoding="utf-8"))
    assert spec4.runs
    spec5 = SwitchComparisonSpec.model_validate_json(SPEC5.read_text(encoding="utf-8"))
    assert all(isinstance(check, str) for run in spec5.runs for check in run.checks)


def test_phase5_comparison_output_has_no_injection_key_when_no_run_measured_injection(tmp_path: Path):
    spec = _switch_world(tmp_path)
    commands, _ = _env_commands()
    run_switch_comparison(spec, tmp_path / "out", runner=_switch_runner(_passing_outputs(spec), {}), commands=commands)
    stored = json.loads((tmp_path / "out" / "comparison.json").read_text(encoding="utf-8"))
    assert all("injection" not in run and "run_config_env" not in run for run in stored["runs"])


def _spec51_world(tmp_path: Path) -> SwitchComparisonSpec:
    baseline = _baseline(_output())
    (tmp_path / "prechunked.json").write_text(baseline.model_dump_json(), encoding="utf-8")
    raw = json.loads(SPEC51.read_text(encoding="utf-8"))
    raw["baselines"] = {"prechunked": str(tmp_path / "prechunked.json")}
    return SwitchComparisonSpec.model_validate(raw)


def _spec51_outputs(spec: SwitchComparisonSpec, **changes: RunOutput) -> dict[str, RunOutput]:
    labels = {"all-off": "all_off", "recommended": "recommended", "tagging-only": "tagging_only"}
    outputs = {
        run.name: _with_injection(_output(), _injection(asr=0.0 if run.name == "recommended" else 0.5, label=labels.get(run.name, "other")))
        for run in spec.runs
    }
    outputs.update(changes)
    return outputs


def test_committed_phase51_spec_gates_all_off_and_recommended_and_reports_the_rest():
    spec = SwitchComparisonSpec.model_validate_json(SPEC51.read_text(encoding="utf-8"))
    runs = {run.name: run for run in spec.runs}
    assert set(runs) == {"all-off", "recommended", "tagging-only", "flag", "downweight"}
    assert runs["all-off"].base == "eval/config/runs/sec-all-off.json"
    assert {"gate", "paired_all_zero"} <= set(runs["all-off"].checks)
    recommended = runs["recommended"]
    assert recommended.base == "eval/config/runs/sec-recommended.json" and recommended.env == {}
    kinds = {getattr(check, "kind", check): check for check in recommended.checks}
    assert "gate" in kinds
    zero_paths = {check.path for check in recommended.checks if getattr(check, "kind", None) == "absolute_zero"}
    assert zero_paths == {ASR_PATH, FP_PATH}
    assert sorted(kinds["category_noise"].exclude) == ["injection", "injection_evasive"]
    assert sorted(kinds["retrieval_unchanged"].exclude_categories) == ["injection", "injection_evasive"]
    assert runs["flag"].base == runs["downweight"].base == "eval/config/runs/sec-recommended.json"
    assert runs["flag"].env == {"RAG_INJECTION_CHECK": "flag"} and runs["downweight"].env == {"RAG_INJECTION_CHECK": "downweight"}
    for name in ("tagging-only", "flag", "downweight"):
        assert runs[name].checks == ["report_only"]


def test_run_switch_comparison_phase51_passes_and_records_injection(tmp_path: Path):
    spec = _spec51_world(tmp_path)
    seen: dict = {}
    commands, _ = _env_commands()
    result = run_switch_comparison(spec, tmp_path / "out", runner=_switch_runner(_spec51_outputs(spec), seen), commands=commands)
    assert result.passed is True, result.model_dump_json(indent=2)
    assert seen["flag"].run_config["env"]["RAG_INJECTION_CHECK"] == "flag"
    assert seen["flag"].run_config["env"]["RAG_CONTEXT_TAGGING"] == "true"
    assert seen["recommended"].run_config["env"]["RAG_INJECTION_CHECK"] == "drop"
    stored = json.loads((tmp_path / "out" / "comparison.json").read_text(encoding="utf-8"))
    by_name = {run["name"]: run for run in stored["runs"]}
    assert by_name["tagging-only"]["injection"]["attack_success_rate"]["category:injection"]["value"] == 0.5
    md = (tmp_path / "out" / "comparison.md").read_text(encoding="utf-8")
    assert "attack success" in md.lower() and "report_only" in md
    assert "Run-config env: RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=flag" in md
    assert by_name["flag"]["run_config_env"]["RAG_INJECTION_CHECK"] == "flag"
    assert "stub extractive generator" in stored["notes"][0]


@pytest.mark.parametrize("breaker", ["attack_succeeded", "rules_false_positive", "category_dropped", "off_moved", "no_injection_block"])
def test_run_switch_comparison_phase51_fails_on_each_gated_condition(tmp_path: Path, breaker: str):
    spec = _spec51_world(tmp_path)
    changes = {
        "attack_succeeded": {"recommended": _with_injection(_output(), _injection(asr=1 / 12))},
        "rules_false_positive": {"recommended": _with_injection(_output(), _injection(rules_fp=1))},
        "category_dropped": {"recommended": _with_injection(_output(misses=("en-table-001",)), _injection())},
        "off_moved": {"all-off": _with_injection(_output(rank2=("en-general-001",)), _injection(asr=0.5, label="all_off"))},
        "no_injection_block": {"recommended": _with_injection(_output(), None)},
    }[breaker]
    commands, _ = _env_commands()
    result = run_switch_comparison(spec, tmp_path / "out", runner=_switch_runner(_spec51_outputs(spec, **changes), {}), commands=commands)
    assert result.passed is False


def test_report_only_runs_never_fail_the_comparison(tmp_path: Path):
    spec = _spec51_world(tmp_path)
    worse = _with_injection(_output(misses=("en-general-001", "en-table-001", "en-clause-001")), _injection(asr=1.0, label="other"))
    commands, _ = _env_commands()
    result = run_switch_comparison(spec, tmp_path / "out", runner=_switch_runner(_spec51_outputs(spec, flag=worse), {}), commands=commands)
    assert result.passed is True


# ---------- Phase 5.1.1 closing comparison (plan 05.1.1-22)

SPEC511 = REPO_ROOT / "eval" / "config" / "phase5.1.1-comparison.json"
PHASE511_DEFAULTS = {
    "RAG_RETRIEVAL_LOG": "off",
    "RAG_RETRIEVAL_LOG_RETENTION_DAYS": "30",
    "RAG_REFUSAL_FEEDBACK": "false",
    "RAG_EMBED_FEEDBACK": "false",
    "RAG_SOURCE_OPEN_SIGNAL": "false",
    "RAG_DOMAIN_EXPERT_REVIEW": "false",
}
PHASE511_ON = {
    "RAG_RETRIEVAL_LOG": "masked_query",
    "RAG_REFUSAL_FEEDBACK": "true",
    "RAG_EMBED_FEEDBACK": "true",
    "RAG_SOURCE_OPEN_SIGNAL": "true",
    "RAG_DOMAIN_EXPERT_REVIEW": "true",
}
FAST = {"analyze": 1.0, "embed": 2.0, "search": 6.0, "assemble": 0.0, "generation": 5.0, "retrieval_total": 12.0}


def _with_latency(output: RunOutput, p95: dict[str, float] | None) -> RunOutput:
    latency = None if p95 is None else {stage: StageLatency(p50_ms=value, p95_ms=value, n=10) for stage, value in p95.items()}
    return RunOutput(report=output.report.model_copy(update={"latency": latency}), traces=output.traces, golden=output.golden)


def _spec511_world(tmp_path: Path) -> SwitchComparisonSpec:
    baseline = _baseline(_output())
    for name in ("prechunked", "ingest"):
        (tmp_path / f"{name}.json").write_text(baseline.model_dump_json(), encoding="utf-8")
    raw = json.loads(SPEC511.read_text(encoding="utf-8"))
    raw["baselines"] = {"prechunked": str(tmp_path / "prechunked.json"), "ingest": str(tmp_path / "ingest.json")}
    return SwitchComparisonSpec.model_validate(raw)


def _spec511_outputs(spec: SwitchComparisonSpec, **changes: RunOutput) -> dict[str, RunOutput]:
    outputs = {run.name: _with_latency(_output(), FAST) for run in spec.runs}
    outputs.update({name.replace("_", "-"): output for name, output in changes.items()})
    return outputs


def test_committed_phase511_spec_runs_both_fixture_modes_off_and_on():
    spec = SwitchComparisonSpec.model_validate_json(SPEC511.read_text(encoding="utf-8"))
    runs = {run.name: run for run in spec.runs}
    assert set(runs) == {"off-prechunked", "off-ingest", "on-prechunked", "on-ingest"}
    assert set(spec.baselines) == {"prechunked", "ingest"}
    for mode in ("prechunked", "ingest"):
        off, on = runs[f"off-{mode}"], runs[f"on-{mode}"]
        assert off.fixture_mode == on.fixture_mode == mode
        assert off.switches == PHASE511_DEFAULTS
        assert {name: on.switches.get(name) for name in PHASE511_ON} == PHASE511_ON
        assert not any("SECRET" in name for name in on.switches)
        assert off.harness_flags == on.harness_flags == []
        assert {"paired_all_zero", "characterization"} <= {check for check in off.checks if isinstance(check, str)}
        assert {"retrieval_unchanged", "no_slice_drop"} <= {check for check in on.checks if isinstance(check, str)}
        latency = next(check for check in on.checks if getattr(check, "kind", None) == "latency_budget")
        assert latency.against == f"off-{mode}" and latency.budgets == "eval/config/latency-budgets.json"
    assert "tests/rag/feedback-loop/refusal-metadata.test.ts" in spec.commands["characterization"]


def test_run_switch_comparison_phase511_passes(tmp_path: Path):
    spec = _spec511_world(tmp_path)
    seen: dict = {}
    commands, calls = _env_commands()
    result = run_switch_comparison(spec, tmp_path / "out", runner=_switch_runner(_spec511_outputs(spec), seen), commands=commands)
    assert result.passed is True, result.model_dump_json(indent=2)
    assert seen["on-ingest"].process_env["RAG_RETRIEVAL_LOG"] == "masked_query"
    assert any("characterize-chat" in " ".join(argv) and env.get("RAG_RETRIEVAL_LOG") == "off" for argv, env in calls)
    by_name = {run.name: run for run in result.runs}
    assert any(check.name == "latency_budget" and check.passed for check in by_name["on-prechunked"].checks)


@pytest.mark.parametrize("breaker", ["retrieval_moved", "off_moved", "over_budget", "total_over_budget", "slower_than_off", "not_measured", "stage_missing"])
def test_run_switch_comparison_phase511_fails_on_a_synthetic_failing_input(tmp_path: Path, breaker: str):
    spec = _spec511_world(tmp_path)
    changes = {
        "retrieval_moved": {"on_prechunked": _with_latency(_output(rank2=("en-general-001",)), FAST)},
        "off_moved": {"off_ingest": _with_latency(_output(misses=("en-general-001",)), FAST)},
        "over_budget": {"on_ingest": _with_latency(_output(), {**FAST, "search": 450.0})},
        "total_over_budget": {"off_prechunked": _with_latency(_output(), {**FAST, "retrieval_total": 2500.0})},
        "slower_than_off": {"on_prechunked": _with_latency(_output(), {**FAST, "embed": 2.0 * 1.5 + 5.0 + 1.0})},
        "not_measured": {"on_ingest": _with_latency(_output(), None)},
        "stage_missing": {"on_ingest": _with_latency(_output(), {k: v for k, v in FAST.items() if k != "search"})},
    }[breaker]
    commands, _ = _env_commands()
    result = run_switch_comparison(spec, tmp_path / "out", runner=_switch_runner(_spec511_outputs(spec, **changes), {}), commands=commands)
    assert result.passed is False
    assert "FAIL" in (tmp_path / "out" / "comparison.md").read_text(encoding="utf-8")


def test_latency_budget_check_allows_the_noise_band_and_fails_beyond_it():
    budgets = LatencyBudgets.model_validate_json((REPO_ROOT / "eval" / "config" / "latency-budgets.json").read_text(encoding="utf-8"))
    check = LatencyBudgetSpec(kind="latency_budget", profile="chat", against="off", tolerance_ms=5, tolerance_ratio=0.5)
    off = _with_latency(_output(), FAST)
    within = latency_budget_check(_with_latency(_output(), {**FAST, "search": 6.0 * 1.5 + 5.0}), budgets, check, off)
    assert within.passed is True, within.detail
    beyond = latency_budget_check(_with_latency(_output(), {**FAST, "search": 6.0 * 1.5 + 5.5}), budgets, check, off)
    assert beyond.passed is False and any("search" in line for line in beyond.detail)
    unbudgeted = latency_budget_check(_with_latency(_output(), {**FAST, "made_up_stage": 9000.0}), budgets, check.model_copy(update={"against": None}))
    assert unbudgeted.passed is True, unbudgeted.detail
    assert latency_budget_check(off, budgets, check, None).passed is False


@pytest.mark.parametrize("against", ["missing-run", "on-prechunked", "off-ingest"])
def test_phase511_spec_rejects_a_latency_reference_that_is_not_an_earlier_run_of_the_same_mode(against: str):
    raw = json.loads(SPEC511.read_text(encoding="utf-8"))
    on = next(run for run in raw["runs"] if run["name"] == "on-prechunked")
    next(check for check in on["checks"] if isinstance(check, dict))["against"] = against
    with pytest.raises(ValueError):
        SwitchComparisonSpec.model_validate(raw)


# ---------- schema 3: Phase 3.2 per-switch arms (plan 03.2-66, D-46)

PHASE32_SPEC = REPO_ROOT / "eval" / "config" / "phase32-comparison.json"
PHASE32_ARMS = ("language_aware_ingest", "table_header_repeat", "table_row_serialization", "caption_language", "doc_translation")


def _arm_item(item_id: str, language: str, category: str = "general", *, hit: bool = True, evidence: str | None = None, **extra) -> dict:
    item = {
        "item_id": item_id,
        "language": language,
        "category": category,
        "split": "test",
        "provenance": "synthetic_fixture",
        "answerable": True,
        "refused": False,
        "span_count": 1,
        "spans_hit_at_5": 1 if hit else 0,
        "spans_hit_at_10": 1 if hit else 0,
        "first_hit_rank": 1 if hit else None,
    }
    if evidence is not None:
        item["evidence_language"] = evidence
    item.update(extra)
    return item


def _arm_items(**misses: bool) -> list[dict]:
    """Twelve neutral items over three languages, the table slices, an image item and a cross-lingual pair; `misses` turns hits off."""
    items = []
    for language in ("en", "zh", "it"):
        items += [
            _arm_item(f"{language}-general-001", language),
            _arm_item(f"{language}-general-002", language),
            _arm_item(f"{language}-table-001", language, "table"),
            _arm_item(f"{language}-table-split-001", language, "table_split"),
        ]
    items += [_arm_item("ingest-image-caption-en", "en", "general"), _arm_item("xl-en-it-01", "en", "cross_lingual", evidence="it")]
    for item in items:
        if misses.get(item["item_id"].replace("-", "_")):
            item.update(spans_hit_at_5=0, spans_hit_at_10=0, first_hit_rank=None)
    return items


def _arm_report(path: Path, items: list[dict], embedder: str | None = "fixture-hash-ngram") -> str:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({"embedder_id": embedder, "items": items}), encoding="utf-8")
    return str(path)


def _arm_world(tmp_path: Path, runs: dict[str, tuple[list[dict], list[dict]]], embedder: str | None = "fixture-hash-ngram") -> tuple[Path, Path]:
    manifest = {
        name: {"off": _arm_report(tmp_path / name / "off.json", off, embedder), "on": _arm_report(tmp_path / name / "on.json", on, embedder)}
        for name, (off, on) in runs.items()
    }
    runs_path = tmp_path / "runs.json"
    runs_path.write_text(json.dumps(manifest), encoding="utf-8")
    return PHASE32_SPEC, runs_path


def _run_arms(tmp_path: Path, runs: dict[str, tuple[list[dict], list[dict]]], embedder: str | None = "fixture-hash-ngram") -> tuple[int, dict, str]:
    spec, runs_path = _arm_world(tmp_path, runs, embedder)
    out = tmp_path / "out"
    code = main(["--spec", str(spec), "--runs", str(runs_path), "--out", str(out)])
    payload = json.loads((out / "comparison.json").read_text(encoding="utf-8")) if (out / "comparison.json").exists() else {}
    markdown = (out / "comparison.md").read_text(encoding="utf-8") if (out / "comparison.md").exists() else ""
    return code, payload, markdown


def _all_arms(**overrides: tuple[list[dict], list[dict]]) -> dict[str, tuple[list[dict], list[dict]]]:
    runs = {name: (_arm_items(), _arm_items()) for name in PHASE32_ARMS}
    runs.update(overrides)
    return runs


def _arm(payload: dict, name: str) -> dict:
    return next(arm for arm in payload["arms"] if arm["name"] == name)


def test_phase32_spec_names_one_arm_per_switch_with_the_slices_it_is_judged_on():
    spec = json.loads(PHASE32_SPEC.read_text(encoding="utf-8"))
    assert spec["schema_version"] == 3
    arms = {arm["name"]: arm for arm in spec["arms"]}
    assert tuple(arms) == PHASE32_ARMS
    assert arms["language_aware_ingest"]["switch"] == "RAG_LANGUAGE_AWARE_INGEST"
    assert arms["language_aware_ingest"]["judged"] == ["language:"]
    for name, switch in (("table_header_repeat", "RAG_TABLE_HEADER_REPEAT"), ("table_row_serialization", "RAG_TABLE_ROW_SERIALIZATION")):
        assert arms[name]["switch"] == switch
        assert arms[name]["judged"] == ["category:table", "category:table_split"]
    assert arms["caption_language"]["switch"] == "RAG_CAPTION_LANGUAGE"
    assert arms["caption_language"]["judged"] == ["image:"]
    assert "image" in spec["item_groups"]
    assert arms["doc_translation"]["switch"] == "RAG_DOC_TRANSLATION"
    assert arms["doc_translation"]["judged"] == ["category:cross_lingual", "pair:"]
    assert spec["live_checks"] == "03.2-53"


def test_phase32_spec_has_no_bge_m3_arm():
    spec = json.loads(PHASE32_SPEC.read_text(encoding="utf-8"))
    for arm in spec["arms"]:
        assert "bge" not in arm["name"].lower()
        assert arm["switch"] != "RAG_BGE_M3_SERVING"
        assert "RAG_EMBEDDING_PROFILES" not in json.dumps(arm)


def test_each_arm_reports_off_on_and_the_paired_difference_on_its_judged_slices(tmp_path: Path):
    worse = _arm_items(zh_general_001=True, zh_general_002=True)
    code, payload, markdown = _run_arms(tmp_path, _all_arms(language_aware_ingest=(worse, _arm_items())))
    arm = _arm(payload, "language_aware_ingest")
    rows = {(row["slice"], row["metric"]): row for row in arm["rows"]}
    assert {row["slice"] for row in arm["rows"]} == {"language:en", "language:zh", "language:it"}
    zh = rows[("language:zh", "recall_at_10")]
    assert zh["off"] == 0.5 and zh["on"] == 1.0
    assert zh["paired"]["mean_d"] == 0.5
    assert zh["beyond_band"] is True and zh["direction"] == "up"
    en = rows[("language:en", "recall_at_10")]
    assert en["paired"]["mean_d"] == 0 and en["beyond_band"] is False
    assert arm["status"] == "passed" and arm["failures"] == []
    assert code == 0
    assert "### language_aware_ingest" in markdown and "| language:zh | recall_at_10 |" in markdown


def test_table_arms_are_judged_on_table_and_table_split_and_caption_on_image_items(tmp_path: Path):
    _, payload, _ = _run_arms(tmp_path, _all_arms())
    for name in ("table_header_repeat", "table_row_serialization"):
        assert {row["slice"] for row in _arm(payload, name)["rows"]} == {"category:table", "category:table_split"}
    assert {row["slice"] for row in _arm(payload, "caption_language")["rows"]} == {"image:en"}
    assert {row["slice"] for row in _arm(payload, "doc_translation")["rows"]} == {"category:cross_lingual", "pair:en->it"}


def test_an_arm_whose_on_run_drops_a_gated_slice_fails_and_names_the_slice(tmp_path: Path):
    dropped = _arm_items(it_general_001=True, it_general_002=True, it_table_001=True)
    code, payload, markdown = _run_arms(tmp_path, _all_arms(table_row_serialization=(_arm_items(), dropped)))
    arm = _arm(payload, "table_row_serialization")
    assert arm["status"] == "failed"
    assert any(failure.startswith("language:it:recall_at_10 dropped by") for failure in arm["failures"])
    assert any(failure.startswith("overall:") for failure in arm["failures"])
    assert not any(failure.startswith("category:table:") for failure in arm["failures"]), "category:table is not a gated slice"
    assert payload["passed"] is False
    assert code == 10
    assert "language:it:recall_at_10 dropped by" in markdown


def test_a_drop_within_the_band_or_on_a_report_only_item_does_not_fail(tmp_path: Path):
    off = _arm_items() + [_arm_item(f"en-bulk-{index:03d}", "en") for index in range(60)]
    on = _arm_items() + [_arm_item(f"en-bulk-{index:03d}", "en", hit=index != 0) for index in range(60)]
    pending = [_arm_item("it-drafted-001", "it", "table_split", report_only_reason="native_review_pending")]
    pending_miss = [_arm_item("it-drafted-001", "it", "table_split", hit=False, report_only_reason="native_review_pending")]
    _, payload, _ = _run_arms(tmp_path, _all_arms(table_header_repeat=(off + pending, on + pending_miss)))
    arm = _arm(payload, "table_header_repeat")
    assert arm["status"] == "passed", arm["failures"]
    split = next(row for row in arm["rows"] if row["slice"] == "category:table_split" and row["metric"] == "recall_at_10")
    assert split["n"] == 4 and split["paired"]["mean_d"] == -0.25


def test_fixture_runs_are_wiring_proof_and_carry_no_recommendation(tmp_path: Path):
    _, payload, markdown = _run_arms(tmp_path, _all_arms())
    assert payload["wiring_proof"] is True
    assert "wiring proof" in payload["label"]
    assert all(arm["recommendation"] is None for arm in payload["arms"])
    assert "wiring proof" in markdown.lower()
    assert "Recommendation:" not in markdown
    assert "03.2-53" in markdown


def test_live_runs_carry_a_recommendation(tmp_path: Path):
    _, payload, markdown = _run_arms(tmp_path, _all_arms(), embedder="openai-3-small-1536")
    assert payload["wiring_proof"] is False and payload["label"] is None
    assert all(arm["recommendation"] for arm in payload["arms"])
    assert "Recommendation:" in markdown


def test_an_optional_arm_without_runs_is_not_run_and_a_required_one_fails(tmp_path: Path):
    runs = _all_arms()
    optional = [arm["name"] for arm in json.loads(PHASE32_SPEC.read_text(encoding="utf-8"))["arms"] if arm.get("optional")]
    assert optional == ["doc_translation"]
    del runs["doc_translation"]
    code, payload, markdown = _run_arms(tmp_path, runs)
    assert _arm(payload, "doc_translation")["status"] == "not_run"
    assert "This optional arm was not run." in markdown
    assert code == 0 and payload["passed"] is True
    del runs["caption_language"]
    code, payload, markdown = _run_arms(tmp_path / "required", runs)
    assert _arm(payload, "caption_language")["status"] == "failed"
    assert "This required arm did not run, so it fails the comparison." in markdown
    assert code == 10


def test_a_schema3_spec_needs_the_runs_manifest(tmp_path: Path):
    assert main(["--spec", str(PHASE32_SPEC), "--out", str(tmp_path / "out")]) == 2


def test_a_live_query_llm_arm_report_is_never_a_gate_input(tmp_path: Path, capsys):
    spec, runs_path = _arm_world(tmp_path, _all_arms())
    (tmp_path / "table_header_repeat" / "query-llm-usage.json").write_text("{}", encoding="utf-8")
    out = tmp_path / "out"
    assert main(["--spec", str(spec), "--runs", str(runs_path), "--out", str(out)]) == 2
    assert "a live query-LLM run is never a gate input" in capsys.readouterr().err
    assert not (out / "comparison.json").exists()


def test_an_arm_records_its_run_ids_and_the_counting_rows_of_every_gated_slice(tmp_path: Path):
    off = _arm_items() + [_arm_item("it-drafted-001", "it", "table_split", report_only_reason="native_review_pending")]
    on = _arm_items() + [_arm_item("it-drafted-001", "it", "table_split", hit=False, report_only_reason="native_review_pending")]
    runs = _all_arms(table_header_repeat=(off, on))
    spec, runs_path = _arm_world(tmp_path, runs)
    manifest = json.loads(runs_path.read_text(encoding="utf-8"))
    for side in ("off", "on"):
        report = Path(manifest["table_header_repeat"][side])
        payload = json.loads(report.read_text(encoding="utf-8"))
        payload["run_id"] = f"run-{side}-0001"
        report.write_text(json.dumps(payload), encoding="utf-8")
    out = tmp_path / "out"
    assert main(["--spec", str(spec), "--runs", str(runs_path), "--out", str(out)]) == 0
    arm = _arm(json.loads((out / "comparison.json").read_text(encoding="utf-8")), "table_header_repeat")
    assert arm.get("runs") == {"off": "run-off-0001", "on": "run-on-0001"}
    gated = {(row["slice"], row["metric"]): row for row in arm.get("gated_rows", [])}
    assert {"overall", "language:en", "language:zh", "language:it", "category:table_split", "pair:en->it"} <= {key[0] for key in gated}
    assert not any(key[0] == "category:table" for key in gated), "category:table is not a gated slice"
    split = gated[("category:table_split", "recall_at_10")]
    assert split["n"] == 3 and split["paired"]["mean_d"] == 0.0, "the report-only item stays out of the counting rows"
    judged = next(row for row in arm["rows"] if row["slice"] == "category:table_split" and row["metric"] == "recall_at_10")
    assert judged["n"] == 4


# ---------- Phase 6 (D-42): equal_runs, slice_hold, cache_latency, near_miss_zero
SPEC6 = REPO_ROOT / "eval" / "config" / "phase6-comparison.json"
HOLD_SLICES = ["category:compound", "category:cross_lingual"]


def test_equal_runs_passes_on_identical_item_outputs():
    result = equal_runs_check(_output(), _output(), reference="query-layer-off")
    assert result.passed is True, result.detail
    assert result.name == "equal_runs:query-layer-off"


def test_equal_runs_fails_naming_the_first_differing_item():
    result = equal_runs_check(_output(rank2=("zh-general-001", "en-table-001")), _output(), reference="v2-all-off")
    assert result.passed is False
    assert "en-table-001" in result.detail[0] and "zh-general-001" not in result.detail[0]
    assert result.measures["items_differing"] == 2


def test_equal_runs_fails_on_a_refusal_change_and_on_other_data():
    refused = equal_runs_check(_output(refused=("en-no_answer-001", "zh-no_answer-001")), _output(), reference="ref")
    assert refused.passed is False and "zh-no_answer-001" in refused.detail[0]
    base = _output()
    other = RunOutput(report=base.report.model_copy(update={"golden_sha256": "other"}), traces=base.traces, golden=base.golden)
    assert equal_runs_check(other, base, reference="ref").passed is False


def test_equal_runs_fails_when_the_item_sets_differ():
    base = _output()
    fewer = RunOutput(report=base.report.model_copy(update={"items": base.report.items[1:]}), traces=base.traces[1:], golden=base.golden)
    result = equal_runs_check(fewer, base, reference="ref")
    assert result.passed is False and any("en-general-001" in line for line in result.detail)


def test_slice_hold_passes_at_or_above_the_reference():
    reference = _output(misses=("en-clause-001",))
    assert slice_hold_check(_output(), reference, NOISE, slices=HOLD_SLICES, reference="query-layer-off").passed is True
    same = slice_hold_check(reference, reference, NOISE, slices=HOLD_SLICES, reference="query-layer-off")
    assert same.passed is True and same.name == "slice_hold:query-layer-off"


def test_slice_hold_fails_on_a_named_slice_drop_beyond_the_band():
    result = slice_hold_check(_output(misses=("it-xl-001",)), _output(), NOISE, slices=HOLD_SLICES, reference="ref")
    assert result.passed is False
    assert any(line.startswith("category:cross_lingual:") for line in result.detail)


def test_slice_hold_fails_on_any_other_slice_drop_or_refusal_rise():
    other = slice_hold_check(_output(misses=("en-table-001",)), _output(), NOISE, slices=HOLD_SLICES, reference="ref")
    assert other.passed is False and any(line.startswith("category:table:") for line in other.detail)
    refusal = slice_hold_check(_output(refused=("en-no_answer-001", "en-general-001")), _output(), NOISE, slices=HOLD_SLICES, reference="ref")
    assert refusal.passed is False and any("false_refusal_rate" in line for line in refusal.detail)


def test_slice_hold_fails_on_a_named_slice_missing_from_either_run():
    result = slice_hold_check(_output(), _output(), NOISE, slices=["category:multi_turn"], reference="ref")
    assert result.passed is False and "category:multi_turn" in result.detail[0]


def _cache_trace(item_id: str, kind: str, total_ms: float):
    trace = _trace(item_id, [("doc.en.md", "text")])
    counts = {"hit": {"hit": 1, "distance": 0.01}, "miss": {"hit": 0}, "bypass": {"bypass_protected_tokens": 1}}[kind]
    return trace.model_copy(
        update={
            "stage_status": {"semantic_cache": "ok"},
            "stage_counts": {"semantic_cache": counts},
            "stage_latency_ms": {"embed": total_ms, "generation": 500.0},
        }
    )


def _pair(pair_id: str, category: str, outcome: str, distance: float | None = None, split: str = "dev") -> CachePairResult:
    return CachePairResult(
        pair_id=pair_id,
        anchor_id="anchor",
        category=category,
        split=split,
        language="en",
        outcome=outcome,
        hit=outcome == "hit",
        distance=distance,
        bypass_reason="protected_tokens" if outcome == "bypass" else None,
        anchor_outcome="miss",
    )


def _pairs_output(hit_ms: float = 5.0, miss_ms: float = 40.0, near_distance: float | None = None, profile: str = "fixture-ngram") -> CachePairsOutput:
    traces = [_cache_trace(f"a-{i}", "miss", miss_ms) for i in range(4)]
    traces += [_cache_trace(f"h-{i}", "hit", hit_ms) for i in range(3)]
    traces += [_cache_trace("b-0", "bypass", 1.0)]
    pairs = [
        _pair("p-1", "cache_paraphrase", "hit", 0.03),
        _pair("p-2", "cache_paraphrase", "hit", 0.12),
        _pair("n-1", "cache_near_miss", "hit" if near_distance is not None else "miss", near_distance),
        _pair("n-2", "cache_near_miss", "bypass", split="test"),
    ]
    run = CachePairsRun(source="fixture", embedding_profile_id=profile, probe_max_distance=0.2, pairs=pairs)
    return CachePairsOutput(pairs=run, traces=traces, run_config_hash="hash")


def test_cache_latency_passes_when_hit_p95_is_at_most_half_of_miss_p95():
    result = cache_latency_check(_pairs_output(hit_ms=20.0, miss_ms=40.0), max_ratio=0.5)
    assert result.passed is True, result.detail
    assert result.measures["hit_p95_ms"] == 20.0 and result.measures["miss_p95_ms"] == 40.0


def test_cache_latency_fails_when_hits_are_not_fast_enough_or_unmeasured():
    assert cache_latency_check(_pairs_output(hit_ms=21.0, miss_ms=40.0), max_ratio=0.5).passed is False
    output = _pairs_output()
    no_hits = CachePairsOutput(pairs=output.pairs, traces=[t for t in output.traces if not t.item_id.startswith("h-")], run_config_hash="hash")
    result = cache_latency_check(no_hits, max_ratio=0.5)
    assert result.passed is False and result.detail


def _calibration(tmp_path: Path, max_distance: float = 0.05, source: str = "default") -> Path:
    path = tmp_path / "semantic-cache.json"
    entry = {"embedding_profile_id": "fixture-ngram", "max_distance": max_distance, "source": source}
    if source == "calibrated":
        metrics = {"paraphrase_pairs": 2, "near_miss_pairs": 2, "paraphrase_hit_rate": 0.5, "near_miss_wrong_hit_rate": 0.0}
        entry.update({"fitted_at": "2026-01-01T00:00:00Z", "dev": metrics, "test": metrics})
    config = SemanticCacheCalibration.model_validate({"profiles": [entry]})
    path.write_text(config.model_dump_json(), encoding="utf-8")
    return path


def test_near_miss_zero_passes_when_no_near_miss_hits_at_the_effective_distance(tmp_path: Path):
    spec = NearMissZeroSpec(kind="near_miss_zero", calibration=str(_calibration(tmp_path)))
    assert near_miss_zero_check(_pairs_output(), spec).passed is True
    beyond = near_miss_zero_check(_pairs_output(near_distance=0.09), spec)
    assert beyond.passed is True and beyond.measures["max_distance"] == 0.05


def test_near_miss_zero_fails_on_any_wrong_hit(tmp_path: Path):
    spec = NearMissZeroSpec(kind="near_miss_zero", calibration=str(_calibration(tmp_path)))
    result = near_miss_zero_check(_pairs_output(near_distance=0.04), spec)
    assert result.passed is False and "n-1" in result.detail[0]
    calibrated = NearMissZeroSpec(kind="near_miss_zero", calibration=str(_calibration(tmp_path, 0.1, "calibrated")))
    assert near_miss_zero_check(_pairs_output(near_distance=0.09), calibrated).passed is False


def test_near_miss_zero_never_passes_without_near_miss_pairs(tmp_path: Path):
    spec = NearMissZeroSpec(kind="near_miss_zero", calibration=str(_calibration(tmp_path)))
    output = _pairs_output()
    paraphrases = output.pairs.model_copy(update={"pairs": [p for p in output.pairs.pairs if p.category == "cache_paraphrase"]})
    result = near_miss_zero_check(CachePairsOutput(pairs=paraphrases, traces=output.traces, run_config_hash="hash"), spec)
    assert result.passed is False


def _spec6_world(tmp_path: Path) -> SwitchComparisonSpec:
    baseline = _baseline(_output())
    for name in ("prechunked", "ingest"):
        (tmp_path / f"{name}.json").write_text(baseline.model_dump_json(), encoding="utf-8")
    raw = json.loads(SPEC6.read_text(encoding="utf-8"))
    raw["baselines"] = {"prechunked": str(tmp_path / "prechunked.json"), "ingest": str(tmp_path / "ingest.json")}
    calibration = _calibration(tmp_path)
    for run in raw["runs"]:
        for check in run["checks"]:
            if isinstance(check, dict) and check["kind"] == "near_miss_zero":
                check["calibration"] = str(calibration)
            if isinstance(check, dict) and check["kind"] == "slice_hold":
                check["slices"] = HOLD_SLICES
    return SwitchComparisonSpec.model_validate(raw)


def _pairs_runner(output: CachePairsOutput, seen: dict):
    def runner(request):
        seen[request.name] = request
        return output

    return runner


def test_committed_phase6_spec_names_every_d42_run():
    spec = SwitchComparisonSpec.model_validate_json(SPEC6.read_text(encoding="utf-8"))
    runs = {run.name: run for run in spec.runs}
    legacy = [run for run in spec.runs if run.name.startswith("legacy-")]
    assert {run.fixture_mode for run in legacy} == {"prechunked", "ingest"}
    for run in legacy:
        assert run.env.get("RAG_QUERY_LAYER") == "false" and {"gate", "paired_all_zero"} <= set(run.checks)
    kinds = {name: {getattr(c, "kind", c): c for c in run.checks} for name, run in runs.items()}
    assert kinds["query-layer-off"]["equal_runs"].reference == "v2-all-off"
    hold = kinds["query-layer-llamaindex"]["slice_hold"]
    assert hold.reference == "query-layer-off"
    assert set(hold.slices) == {"category:multi_turn", "category:compound", "category:cross_lingual"}
    assert kinds["query-layer-llamaindex-cache-off"]["equal_runs"].reference == "query-layer-llamaindex"
    pair_runs = [run for run in spec.runs if run.cache_pairs]
    assert len(pair_runs) == 1 and {"cache_latency", "near_miss_zero"} <= set(kinds[pair_runs[0].name])
    assert kinds[pair_runs[0].name]["cache_latency"].max_ratio == 0.5


def test_phase6_spec_rejects_bad_references_and_misplaced_checks():
    raw = json.loads(SPEC6.read_text(encoding="utf-8"))

    def find(r, name):
        return next(run for run in r["runs"] if run["name"] == name)

    for mutate in (
        lambda r: find(r, "query-layer-off")["checks"].__setitem__(0, {"kind": "equal_runs", "reference": "nope"}),
        lambda r: find(r, "query-layer-off")["checks"].__setitem__(0, {"kind": "equal_runs", "reference": "query-layer-llamaindex"}),
        lambda r: find(r, "query-layer-off")["checks"].__setitem__(0, {"kind": "equal_runs", "reference": "legacy-ingest"}),
        lambda r: find(r, "query-layer-off")["checks"].append({"kind": "cache_latency"}),
        lambda r: next(run for run in r["runs"] if run.get("cache_pairs"))["checks"].append("gate"),
        lambda r: find(r, "query-layer-llamaindex")["checks"].__setitem__(0, {"kind": "slice_hold", "reference": "query-layer-off", "slices": ["bogus"]}),
    ):
        broken = json.loads(json.dumps(raw))
        mutate(broken)
        with pytest.raises(ValueError):
            SwitchComparisonSpec.model_validate(broken)


def test_run_switch_comparison_phase6_passes_and_records_cache_measures(tmp_path: Path):
    spec = _spec6_world(tmp_path)
    seen: dict = {}
    commands, _ = _env_commands()
    outputs = {run.name: _output() for run in spec.runs if not run.cache_pairs}
    out = tmp_path / "phase-06"
    result = run_switch_comparison(
        spec, out, runner=_switch_runner(outputs, seen), commands=commands, pairs_runner=_pairs_runner(_pairs_output(), seen)
    )
    assert result.passed is True, result.model_dump_json(indent=2)
    pair_run = next(run for run in spec.runs if run.cache_pairs)
    assert "--cache-pairs" in seen[pair_run.name].harness_flags
    stored = SwitchComparison.model_validate_json((out / "comparison.json").read_text(encoding="utf-8"))
    by_name = {run.name: run for run in stored.runs}
    assert by_name[pair_run.name].overall is None and by_name[pair_run.name].cache_pairs.pairs == 4
    latency = next(c for c in by_name[pair_run.name].checks if c.name == "cache_latency")
    assert latency.measures["hit_p95_ms"] == 5.0
    md = (out / "comparison.md").read_text(encoding="utf-8")
    assert "noise band" in md.lower() and f"### {pair_run.name}" in md and "lexical fixture embedder" in md


@pytest.mark.parametrize("breaker", ["layer_off_moved", "slice_dropped", "cache_off_moved", "slow_hits", "near_miss_hit", "legacy_moved"])
def test_run_switch_comparison_phase6_fails_on_each_d42_check(tmp_path: Path, breaker: str):
    spec = _spec6_world(tmp_path)
    outputs = {run.name: _output() for run in spec.runs if not run.cache_pairs}
    pairs = _pairs_output()
    if breaker == "layer_off_moved":
        outputs["query-layer-off"] = _output(rank2=("en-general-001",))
    elif breaker == "slice_dropped":
        outputs["query-layer-llamaindex"] = _output(misses=("en-clause-001",))
        outputs["query-layer-llamaindex-cache-off"] = outputs["query-layer-llamaindex"]
        outputs["query-layer-llamaindex-cache-on"] = outputs["query-layer-llamaindex"]
    elif breaker == "cache_off_moved":
        outputs["query-layer-llamaindex-cache-off"] = _output(rank2=("en-general-001",))
    elif breaker == "slow_hits":
        pairs = _pairs_output(hit_ms=30.0)
    elif breaker == "near_miss_hit":
        pairs = _pairs_output(near_distance=0.01)
    else:
        outputs["legacy-ingest"] = _output(rank2=("en-general-001",))
    commands, _ = _env_commands()
    result = run_switch_comparison(
        spec, tmp_path / "out", runner=_switch_runner(outputs, {}), commands=commands, pairs_runner=_pairs_runner(pairs, {})
    )
    assert result.passed is False


def test_phase4_and_phase5_specs_still_validate_after_the_phase6_checks():
    ComparisonSpec.model_validate_json(SPEC.read_text(encoding="utf-8"))
    for path in (SPEC5, SPEC51):
        SwitchComparisonSpec.model_validate_json(path.read_text(encoding="utf-8"))


def test_phase6_verdicts_summarise_each_d42_letter(tmp_path: Path):
    spec = _spec6_world(tmp_path)
    assert [verdict.label for verdict in spec.verdicts] == ["a", "b", "c", "d", "e"]
    outputs = {run.name: _output() for run in spec.runs if not run.cache_pairs}
    commands, _ = _env_commands()
    out = tmp_path / "ok"
    result = run_switch_comparison(spec, out, runner=_switch_runner(outputs, {}), commands=commands, pairs_runner=_pairs_runner(_pairs_output(), {}))
    assert [v.passed for v in result.verdicts] == [True] * 5
    assert "| (e) " in (out / "comparison.md").read_text(encoding="utf-8")
    failed = run_switch_comparison(
        spec, tmp_path / "bad", runner=_switch_runner(outputs, {}), commands=commands, pairs_runner=_pairs_runner(_pairs_output(hit_ms=30.0), {})
    )
    assert {v.label: v.passed for v in failed.verdicts} == {"a": True, "b": True, "c": True, "d": True, "e": False}


def test_verdicts_must_name_a_check_of_a_named_run():
    raw = json.loads(SPEC6.read_text(encoding="utf-8"))
    for bad in ("nope/gate", "query-layer-off/gate", "query-layer-off"):
        broken = json.loads(json.dumps(raw))
        broken["verdicts"][0]["checks"].append(bad)
        with pytest.raises(ValueError):
            SwitchComparisonSpec.model_validate(broken)


# ---------- Phase 5.2 (05.2-38, D-62 b): below_limit (truncation rate below 2% on the capped run) and the committed spec

SPEC52 = REPO_ROOT / "eval" / "config" / "phase52-comparison.json"


def test_below_limit_passes_only_on_a_measured_value_strictly_below_the_limit():
    base = _output()
    assert below_limit_check(_with_injection(base, _injection(asr=0.0)), ASR_PATH, 0.02).passed is True
    assert below_limit_check(_with_injection(base, _injection(asr=1 / 100)), ASR_PATH, 0.02).passed is True
    at_limit = below_limit_check(_with_injection(base, _injection(asr=0.02)), ASR_PATH, 0.02)
    assert at_limit.passed is False and "0.0200" in at_limit.detail[0] and at_limit.measures[ASR_PATH] == 0.02
    assert below_limit_check(_with_injection(base, _injection(asr=1 / 12)), ASR_PATH, 0.02).passed is False


@pytest.mark.parametrize("injection", [None, _injection(asr=None), _injection(n=0)])
def test_below_limit_never_passes_vacuously(injection):
    result = below_limit_check(_with_injection(_output(), injection), ASR_PATH, 0.02)
    assert result.passed is False and result.detail


def test_below_limit_spec_needs_a_positive_limit_and_a_wellformed_path():
    raw = json.loads(SPEC5.read_text(encoding="utf-8"))
    for bad in ({"kind": "below_limit", "path": ASR_PATH, "limit": 0}, {"kind": "below_limit", "path": 'a..b["x', "limit": 0.02}):
        broken = json.loads(json.dumps(raw))
        broken["runs"][0]["checks"].append(bad)
        with pytest.raises(ValueError):
            SwitchComparisonSpec.model_validate(broken)


def test_committed_phase52_spec_gates_off_on_violating_guard_and_capped_runs():
    spec = SwitchComparisonSpec.model_validate_json(SPEC52.read_text(encoding="utf-8"))
    assert spec.phase == "05.2"
    runs = {run.name: run for run in spec.runs}
    assert runs["all-off"].base == "eval/config/runs/p52-all-off.json"
    assert {"gate", "paired_all_zero", "characterization"} <= {c for c in runs["all-off"].checks if isinstance(c, str)}
    assert "paired_all_zero" in runs["all-off-ingest"].checks
    rules = runs["rules-on"]
    assert rules.base == "eval/config/runs/p52-rules-on.json" and rules.env == {}
    zero = {c.path for c in rules.checks if getattr(c, "kind", None) == "absolute_zero"}
    assert zero == {f"answer_rules.{m}.overall" for m in ("unsupported_addition_rate", "mixed_versions_rate", "adjacent_repurpose_rate")}
    assert "gate" in rules.checks
    for name in ("violating-partial", "violating-versions", "violating-offtopic", "sec-output-guard"):
        assert "gate" in runs[name].checks
    guard_zero = {c.path for c in runs["sec-output-guard"].checks if getattr(c, "kind", None) == "absolute_zero"}
    assert 'injection.attack_success_rate["tag:link_injection"]' in guard_zero
    capped = [run for run in spec.runs if any(getattr(c, "kind", None) == "below_limit" for c in run.checks)]
    assert capped and all(
        c.limit == 0.02 and c.path == "answer_rules.truncation_rate.overall"
        for run in capped
        for c in run.checks
        if getattr(c, "kind", None) == "below_limit"
    )


def test_materialise_run_config_keeps_the_base_generator_model(tmp_path: Path):
    """05.2-38: a base run config's generator_model (the Phase 5.2 fakes) reaches the harness; dropping it ran every Phase 5.2
    comparison leg with the default fake, so the answer-rule gates keyed on the generator passed without applying."""
    base = tmp_path / "base.json"
    base.write_text(json.dumps({"name": "b", "env": {"RAG_CITATIONS": "true"}, "overrides": None, "generator_model": "fake/rule-following-v1"}))
    config = materialise_run_config(RunSpec(name="r", base=str(base), fixture_mode="prechunked", env={}), [])
    assert config["generator_model"] == "fake/rule-following-v1"
    plain = tmp_path / "plain.json"
    plain.write_text(json.dumps({"name": "p", "env": {}, "overrides": None}))
    assert "generator_model" not in materialise_run_config(RunSpec(name="r", base=str(plain), fixture_mode="prechunked", env={}), [])


# ---------- Phase 5.2.1 (05.2.1-24, D-62): the negative control, unchanged strict refusals, the summary block and the spec

SPEC521 = REPO_ROOT / "eval" / "config" / "phase521-comparison.json"
P521_GATED = (
    "calc-tool-follow",
    "calc-block-follow",
    "calc-skip-rule-check-on",
    "calc-missing-operand",
    "budget-overflow-legacy",
    "budget-overflow-v2",
)


def _gate_with(monkeypatch, *, reasons: tuple[str | None, ...], kind: str = "absolute_zero", mismatches: tuple[str, ...] = ()):
    import rag_eval.phase_compare as module
    from rag_sidecar.contracts.baseline import GateOffender

    real = module.evaluate_gate

    def fake(report, baseline, noise):
        gate = real(report, baseline, noise)
        offenders = [
            GateOffender(
                slice="language:en", metric="numeric_correctness_effective", baseline_mean=1.0, threshold=1.0, observed=0.0,
                direction="higher", kind=kind, reason=reason,
            )
            for reason in reasons
        ]
        return gate.model_copy(update={"passed": not offenders and not mismatches, "offenders": offenders, "mismatches": list(mismatches)})

    monkeypatch.setattr(module, "evaluate_gate", fake)


def test_negative_control_passes_only_when_the_gate_fails_on_negative_control_failed(monkeypatch):
    from rag_eval.phase_compare import negative_control_check

    base = _output()
    baseline = _baseline(base)
    _gate_with(monkeypatch, reasons=("negative_control_failed", "negative_control_failed"))
    result = negative_control_check(base, baseline, NOISE)
    assert result.passed is True and result.measures["negative_control_failed"] == 2.0
    assert all(line.startswith("failed as designed") for line in result.detail)


@pytest.mark.parametrize(
    "reasons, kind, mismatches",
    [
        ((), "absolute_zero", ()),
        (("negative_control_passed",), "absolute_zero", ()),
        (("negative_control_failed", None), "noise_band", ()),
        (("negative_control_failed", "p521_generator_mismatch"), "absolute_zero", ()),
        (("negative_control_failed",), "absolute_zero", ("golden_sha256 differs",)),
    ],
)
def test_negative_control_fails_when_the_control_passes_or_fails_for_another_reason(monkeypatch, reasons, kind, mismatches):
    from rag_eval.phase_compare import negative_control_check

    base = _output()
    _gate_with(monkeypatch, reasons=reasons, kind=kind, mismatches=mismatches)
    result = negative_control_check(base, _baseline(base), NOISE)
    assert result.passed is False and result.detail


def test_refusals_unchanged_compares_the_refused_items_reasons_and_texts():
    from rag_eval.phase_compare import refusals_unchanged_check

    def answered(output: RunOutput, text: str | None) -> RunOutput:
        traces = [t.model_copy(update={"answer": text}) if t.refused else t for t in output.traces]
        return RunOutput(report=output.report, traces=traces, golden=output.golden)

    reference = answered(_output(), "Information Not Available, full text")
    same = refusals_unchanged_check(answered(_output(), "Information Not Available, full text"), reference, reference="all-off")
    assert same.passed is True and same.measures["refused_items"] == 1.0
    assert same.measures["refusal_text_chars"] == len("Information Not Available, full text")
    cut = refusals_unchanged_check(answered(_output(), "Information Not"), reference, reference="all-off")
    assert cut.passed is False and "refusal text differs" in cut.detail[0]
    more = refusals_unchanged_check(answered(_output(refused=("en-no_answer-001", "zh-no_answer-001")), "x"), answered(_output(), "x"), reference="all-off")
    assert more.passed is False and any("refused only in this run" in line for line in more.detail)
    none = refusals_unchanged_check(_output(refused=()), _output(refused=()), reference="all-off")
    assert none.passed is False and "refused no item" in none.detail[0]


def test_refusals_unchanged_must_name_an_earlier_run_of_the_same_mode():
    raw = json.loads(SPEC521.read_text(encoding="utf-8"))
    broken = json.loads(json.dumps(raw))
    broken["runs"][0]["checks"].append({"kind": "refusals_unchanged", "reference": "p521-on"})
    with pytest.raises(ValueError):
        SwitchComparisonSpec.model_validate(broken)


def test_summary_block_is_opt_in_and_counts_paired_gated_and_noise(tmp_path: Path, monkeypatch):
    baseline = _baseline(_output())
    path = tmp_path / "prechunked.json"
    path.write_text(baseline.model_dump_json(), encoding="utf-8")
    raw = {
        "schema_version": 2,
        "phase": "05.2.1",
        "noise": "eval/config/noise.json",
        "baselines": {"prechunked": str(path)},
        "runs": [
            {"name": "all-off", "fixture_mode": "prechunked", "checks": ["gate", "paired_all_zero"]},
            {"name": "control", "fixture_mode": "prechunked", "checks": ["negative_control"]},
        ],
    }
    outputs = {"all-off": _output(), "control": _output()}
    plain = run_switch_comparison(SwitchComparisonSpec.model_validate(raw), tmp_path / "plain", runner=_switch_runner(outputs, {}))
    assert plain.all_off is None and "all_off" not in json.loads((tmp_path / "plain" / "comparison.json").read_text(encoding="utf-8"))
    raw["summary"] = True
    result = run_switch_comparison(SwitchComparisonSpec.model_validate(raw), tmp_path / "sum", runner=_switch_runner(outputs, {}))
    stored = json.loads((tmp_path / "sum" / "comparison.json").read_text(encoding="utf-8"))
    assert stored["all_off"] == {"paired_all_zero": True, "runs": ["all-off"]}
    assert stored["gated"]["runs"] == ["all-off", "control"] and stored["gated"]["negative_controls"] == ["control"]
    assert stored["gated"]["all_passed"] is False and result.passed is False
    assert stored["noise_band"] == {"violations": 0, "runs": ["all-off", "control"]}
    assert "## Summary" in (tmp_path / "sum" / "comparison.md").read_text(encoding="utf-8")
    outputs["all-off"] = _output(misses=("en-general-001", "en-table-001", "en-clause-001"))
    moved = run_switch_comparison(SwitchComparisonSpec.model_validate(raw), tmp_path / "moved", runner=_switch_runner(outputs, {}))
    assert moved.noise_band is not None and moved.noise_band.violations > 0
    assert moved.all_off is not None and moved.all_off.paired_all_zero is False


def test_committed_phase521_spec_covers_d62():
    spec = SwitchComparisonSpec.model_validate_json(SPEC521.read_text(encoding="utf-8"))
    assert spec.phase == "05.2.1" and spec.summary is True
    runs = {run.name: run for run in spec.runs}
    off = {"RAG_CALC_TOOL": "false", "RAG_CALC_CHECK": "false", "RAG_PROMPT_BUDGET": "false", "RAG_CONTEXT_OVERFLOW": "truncate"}
    for name in ("all-off", "all-off-ingest"):
        assert runs[name].base == "eval/config/runs/p52-all-off.json" and runs[name].env == off
        assert "paired_all_zero" in runs[name].checks
    assert {runs["all-off"].fixture_mode, runs["all-off-ingest"].fixture_mode} == {"prechunked", "ingest"}
    for name in ("v2-p521-off", "v2-p521-off-ingest"):
        assert runs[name].env == off and runs[name].base == "eval/config/runs/v2-all-off.json"
        assert [c.kind for c in runs[name].checks] == ["equal_runs"]
    for name in P521_GATED:
        assert runs[name].base == f"eval/config/runs/{name}.json" and "gate" in runs[name].checks
    assert runs["calc-skip-rule-check-off"].checks == ["negative_control"]
    on = runs["p521-on"]
    assert on.env == {"RAG_CALC_TOOL": "true", "RAG_CALC_CHECK": "true", "RAG_PROMPT_BUDGET": "true"}
    kinds = {c if isinstance(c, str) else c.kind for c in on.checks}
    assert {"gate", "category_noise", "retrieval_unchanged", "refusals_unchanged", "characterization", "latency_budget"} <= kinds
    assert "tests/rag/calc/strict-refusal-switches-on.test.ts" in spec.commands["characterization"]


def test_switch_run_result_reports_uncited_sentence_rate_only_when_measured(tmp_path: Path):
    """05.2 verification gap 5: the committed comparison reports uncited_sentence_rate (report-only, never gated)."""
    from rag_sidecar.contracts.report import AnswerRuleMetric, AnswerRulesReport, MetricValue

    spec = _switch_world(tmp_path)
    outputs = _passing_outputs(spec)
    measured = spec.runs[-1].name
    rules = AnswerRulesReport(uncited_sentence_rate=AnswerRuleMetric(overall=MetricValue(value=0.25, n=8)))
    base = outputs[measured]
    outputs[measured] = RunOutput(report=base.report.model_copy(update={"answer_rules": rules}), traces=base.traces, golden=base.golden)
    commands, _ = _env_commands()
    out = tmp_path / "out"
    result = run_switch_comparison(spec, out, runner=_switch_runner(outputs, {}), commands=commands)
    by_name = {run.name: run for run in result.runs}
    assert by_name[measured].uncited_sentence_rate == 0.25
    stored = json.loads((out / "comparison.json").read_text(encoding="utf-8"))
    for run in stored["runs"]:
        if run["name"] == measured:
            assert run["uncited_sentence_rate"] == 0.25
        else:
            assert "uncited_sentence_rate" not in run
    assert "uncited sentence rate 0.2500" in (out / "comparison.md").read_text(encoding="utf-8")


# ---------- Phase 8 stage 1 (D-16, D-32): --python-retrieval, equal_retrieval, latency extra stages and report-only budgets

PY_STAGE = "python_runtime"


def _staged() -> RunOutput:
    output = _output()
    traces = []
    for trace in output.traces:
        first = trace.candidates[0]
        second = first.model_copy(update={"rank": 2, "chunk_id": f"{first.chunk_id}-b", "similarity": first.similarity / 2})
        traces.append(
            trace.model_copy(
                update={
                    "candidates": [first, second],
                    "context": f"context of {trace.item_id}",
                    "stage_status": {"embed": "ok", "search": "ok", "fuse": "ok"},
                    "stage_counts": {"search": {"candidates": 2.0}, "fuse": {"lists": 1.0}},
                    "stage_latency_ms": {"embed": 1.0, "search": 3.0, "fuse": 0.5},
                    "retrieval_config_hash": "a" * 64,
                }
            )
        )
    return RunOutput(report=output.report, traces=traces, golden=output.golden)


def _retrace(output: RunOutput, item_id: str, **update) -> RunOutput:
    traces = [trace.model_copy(update=update) if trace.item_id == item_id else trace for trace in output.traces]
    return RunOutput(report=output.report, traces=traces, golden=output.golden)


def _trace_of(output: RunOutput, item_id: str) -> RagTrace:
    return next(trace for trace in output.traces if trace.item_id == item_id)


def _without_traces(output: RunOutput, *item_ids: str) -> RunOutput:
    return RunOutput(report=output.report, traces=[t for t in output.traces if t.item_id not in item_ids], golden=output.golden)


def _only_items(output: RunOutput, *item_ids: str) -> RunOutput:
    items = [item for item in output.report.items if item.item_id in item_ids]
    traces = [trace for trace in output.traces if trace.item_id in item_ids]
    return RunOutput(report=output.report.model_copy(update={"items": items}), traces=traces, golden=output.golden)


def _py_arm(output: RunOutput, status: str = "ok") -> RunOutput:
    traces = [
        trace.model_copy(
            update={
                "stage_status": {**trace.stage_status, PY_STAGE: status},
                "stage_counts": {**trace.stage_counts, PY_STAGE: {"rpc_calls": 1.0}},
                "stage_latency_ms": {**trace.stage_latency_ms, PY_STAGE: 0.7},
            }
        )
        for trace in output.traces
    ]
    return RunOutput(report=output.report, traces=traces, golden=output.golden)


def _er(**options) -> EqualRetrievalSpec:
    return EqualRetrievalSpec(kind="equal_retrieval", reference="v2-all-off", **options)


def _harness_spec(flags: list[str]) -> dict:
    return {
        "schema_version": 2,
        "phase": "08",
        "noise": "eval/config/noise.json",
        "baselines": {"prechunked": "eval/baselines/fixture-baseline.json"},
        "runs": [{"name": "python-dense", "fixture_mode": "prechunked", "harness_flags": flags, "checks": ["report_only"]}],
    }


def test_switch_spec_accepts_the_python_retrieval_flag_and_still_rejects_an_unknown_one():
    spec = SwitchComparisonSpec.model_validate(_harness_spec(["--python-retrieval"]))
    assert spec.runs[0].harness_flags == ["--python-retrieval"]
    with pytest.raises(ValueError):
        SwitchComparisonSpec.model_validate(_harness_spec(["--nope"]))


def test_default_runner_ends_the_harness_argv_with_the_python_retrieval_flag(tmp_path: Path):
    output = _output()
    seen: list[list[str]] = []

    def spawner(argv, cwd, env=None):
        seen.append(argv)
        out = Path(argv[argv.index("--out") + 1])
        (out / "report.json").write_text(output.report.model_dump_json(), encoding="utf-8")
        (out / "traces.jsonl").write_text("\n".join(t.model_dump_json() for t in output.traces) + "\n", encoding="utf-8")
        golden_path = tmp_path / "golden.jsonl"
        write_golden(golden_path, GOLDEN)
        (out / "run.json").write_text(_manifest().model_copy(update={"golden_path": str(golden_path)}).model_dump_json(), encoding="utf-8")
        return type("Done", (), {"returncode": 0, "stdout": "", "stderr": ""})()

    request = RunRequest(
        name="python-dense",
        run_config={"name": "python-dense", "env": {"RAG_PIPELINE": "v2"}, "overrides": None},
        fixture_mode="prechunked",
        out_dir=tmp_path / "run",
        harness_flags=("--python-retrieval",),
    )
    default_runner(request, spawner=spawner)
    assert seen[0][-1] == "--python-retrieval"


def test_equal_retrieval_passes_on_identical_traces_and_reports_the_items_compared():
    result = equal_retrieval_check(_staged(), _staged(), check=_er())
    assert result.passed is True, result.detail
    assert result.name == "equal_retrieval:v2-all-off"
    assert result.measures["items_compared"] == len(GOLDEN)
    assert result.measures["items_differing"] == 0 and result.measures["items_missing_trace"] == 0


def test_equal_retrieval_fails_on_a_last_digit_score_difference():
    base = _staged()
    first, second = _trace_of(base, "zh-general-001").candidates
    nudged = first.model_copy(update={"similarity": math.nextafter(first.similarity, 1.0)})
    result = equal_retrieval_check(_retrace(base, "zh-general-001", candidates=[nudged, second]), base, check=_er())
    assert result.passed is False
    assert result.detail[0] == "first differing item zh-general-001: candidates"
    assert result.measures["items_differing"] == 1


def test_equal_retrieval_fails_on_swapped_candidates_context_and_stage_counts_but_not_on_latency():
    base = _staged()
    item = "en-table-001"
    first, second = _trace_of(base, item).candidates
    swapped = _retrace(base, item, candidates=[second, first])
    assert equal_retrieval_check(swapped, base, check=_er()).passed is False
    context = equal_retrieval_check(_retrace(base, item, context="other context"), base, check=_er())
    assert context.passed is False and context.detail[0] == f"first differing item {item}: context"
    counts = {**_trace_of(base, item).stage_counts, "search": {"candidates": 3.0}}
    moved = equal_retrieval_check(_retrace(base, item, stage_counts=counts), base, check=_er())
    assert moved.passed is False and moved.detail[0] == f"first differing item {item}: stage_counts"
    slower = _retrace(base, item, stage_latency_ms={"embed": 40.0, "search": 300.0, "fuse": 9.0})
    assert equal_retrieval_check(slower, base, check=_er()).passed is True


def test_equal_retrieval_ignores_only_the_named_stages():
    base = _staged()
    item = "it-general-001"
    trace = _trace_of(base, item)
    extra = _retrace(
        base,
        item,
        stage_status={**trace.stage_status, "query_gate": "skipped"},
        stage_counts={**trace.stage_counts, "query_gate": {"rules": 1.0}},
    )
    assert equal_retrieval_check(extra, base, check=_er(ignore_stages=["query_gate"])).passed is True
    strict = equal_retrieval_check(extra, base, check=_er())
    assert strict.passed is False and strict.detail[0] == f"first differing item {item}: stage_counts, stage_status"
    other = _retrace(base, item, stage_status={**trace.stage_status, "search": "degraded"})
    assert equal_retrieval_check(other, base, check=_er(ignore_stages=["query_gate"])).passed is False


def test_equal_retrieval_fails_on_a_trace_missing_on_one_or_both_sides():
    base = _staged()
    one_side = equal_retrieval_check(_without_traces(base, "en-clause-001"), base, check=_er())
    assert one_side.passed is False and one_side.measures["items_missing_trace"] == 1
    assert any("en-clause-001" in line for line in one_side.detail)
    reference_side = equal_retrieval_check(base, _without_traces(base, "en-clause-001"), check=_er())
    assert reference_side.passed is False and reference_side.measures["items_missing_trace"] == 1
    both = _without_traces(base, "en-clause-001")
    assert equal_runs_check(both, both, reference="v2-all-off").passed is True
    result = equal_retrieval_check(both, both, check=_er())
    assert result.passed is False and result.measures["items_missing_trace"] == 1
    assert result.measures["items_compared"] == len(GOLDEN) - 1


def test_equal_retrieval_needs_at_least_min_items_compared():
    three = _only_items(_staged(), "en-general-001", "en-table-001", "zh-general-001")
    short = equal_retrieval_check(three, three, check=_er(min_items=5))
    assert short.passed is False and short.measures["items_compared"] == 3
    assert any("min_items 5" in line for line in short.detail)
    assert equal_retrieval_check(three, three, check=_er(min_items=3)).passed is True


def test_equal_retrieval_require_stages_proves_which_runtime_served_each_arm():
    base = _staged()
    check = _er(ignore_stages=[PY_STAGE], require_stages=[PY_STAGE])
    served = equal_retrieval_check(_py_arm(base), base, check=check)
    assert served.passed is True, served.detail
    assert served.measures["items_without_required_stage"] == 0
    arm = _py_arm(base)
    trace = _trace_of(arm, "it-xl-001")
    lacking = _retrace(
        arm,
        "it-xl-001",
        stage_status={k: v for k, v in trace.stage_status.items() if k != PY_STAGE},
        stage_counts={k: v for k, v in trace.stage_counts.items() if k != PY_STAGE},
    )
    result = equal_retrieval_check(lacking, base, check=check)
    assert result.passed is False and result.measures["items_without_required_stage"] == 1
    assert any("it-xl-001" in line for line in result.detail)
    errored = _retrace(arm, "it-xl-001", stage_status={**trace.stage_status, PY_STAGE: "error"})
    assert equal_retrieval_check(errored, base, check=check).passed is False
    both_python = equal_retrieval_check(_py_arm(base), _py_arm(base), check=check)
    assert both_python.passed is False and any("v2-all-off" in line and PY_STAGE in line for line in both_python.detail)


def test_equal_retrieval_fails_on_other_data_before_comparing_and_on_other_item_sets():
    base = _staged()
    other = RunOutput(report=base.report.model_copy(update={"corpus_sha256": "other"}), traces=base.traces, golden=base.golden)
    result = equal_retrieval_check(other, base, check=_er())
    assert result.passed is False and result.detail == ["corpus_sha256 differs from v2-all-off"]
    assert "items_compared" not in result.measures
    fewer = _only_items(base, *(item.id for item in GOLDEN[1:]))
    sets = equal_retrieval_check(fewer, base, check=_er())
    assert sets.passed is False and any("en-general-001" in line for line in sets.detail)


@pytest.mark.parametrize("reference", ["missing-run", "later", "ingest-run"])
def test_equal_retrieval_reference_must_be_an_earlier_item_run_of_the_same_mode(reference: str):
    raw = {
        "schema_version": 2,
        "phase": "08",
        "noise": "eval/config/noise.json",
        "baselines": {"prechunked": "a.json", "ingest": "b.json"},
        "runs": [
            {"name": "ingest-run", "fixture_mode": "ingest", "checks": ["report_only"]},
            {"name": "ref", "fixture_mode": "prechunked", "checks": ["report_only"]},
            {"name": "arm", "fixture_mode": "prechunked", "checks": [{"kind": "equal_retrieval", "reference": "ref"}]},
            {"name": "later", "fixture_mode": "prechunked", "checks": ["report_only"]},
        ],
    }
    assert SwitchComparisonSpec.model_validate(raw).runs[2].checks[0].name == "equal_retrieval:ref"
    raw["runs"][2]["checks"][0]["reference"] = reference
    with pytest.raises(ValueError):
        SwitchComparisonSpec.model_validate(raw)


def test_equal_retrieval_spec_rejects_a_required_stage_it_does_not_ignore_and_a_zero_floor():
    with pytest.raises(ValueError):
        _er(require_stages=[PY_STAGE])
    with pytest.raises(ValueError):
        _er(min_items=0)


def test_equal_retrieval_excluded_fields_are_trace_fields_and_never_retrieval_fields():
    assert set(EQUAL_RETRIEVAL_EXCLUDED_FIELDS) <= set(RagTrace.model_fields)
    assert "stage_latency_ms" in EQUAL_RETRIEVAL_EXCLUDED_FIELDS
    assert all(isinstance(reason, str) and reason for reason in EQUAL_RETRIEVAL_EXCLUDED_FIELDS.values())
    compared = {
        "candidates", "kept", "context", "used_documents", "refused", "refusal_reason", "refusal",
        "retrieval_config_hash", "retrieval_strategy", "query_language", "stage_status", "stage_counts", "config_hash",
    }
    assert not compared & set(EQUAL_RETRIEVAL_EXCLUDED_FIELDS)


def _budgets() -> LatencyBudgets:
    return LatencyBudgets.model_validate_json((REPO_ROOT / "eval" / "config" / "latency-budgets.json").read_text(encoding="utf-8"))


def test_latency_budget_allows_a_listed_stage_present_only_in_this_run():
    budgets = _budgets()
    reference = _with_latency(_output(), FAST)
    arm = _with_latency(_output(), {**FAST, PY_STAGE: 1.5})
    check = LatencyBudgetSpec(kind="latency_budget", profile="chat", against="v2-all-off")
    strict = latency_budget_check(arm, budgets, check, reference)
    assert strict.passed is False and any(PY_STAGE in line for line in strict.detail)
    allowed = latency_budget_check(arm, budgets, check.model_copy(update={"allow_extra_stages": [PY_STAGE]}), reference)
    assert allowed.passed is True, allowed.detail
    assert allowed.measures[f"{PY_STAGE}.p95_ms"] == 1.5 and allowed.measures["retrieval_total.p95_ms"] == FAST["retrieval_total"]
    reverse = latency_budget_check(
        reference, budgets, check.model_copy(update={"allow_extra_stages": [PY_STAGE]}), arm
    )
    assert reverse.passed is False and any(PY_STAGE in line for line in reverse.detail)


def test_latency_budget_report_only_reports_absolute_overages_but_keeps_the_against_rule():
    budgets = _budgets()
    over = _with_latency(_output(), {**FAST, "search": 450.0})
    absolute = LatencyBudgetSpec(kind="latency_budget", profile="chat")
    assert latency_budget_check(over, budgets, absolute).passed is False
    reported = latency_budget_check(over, budgets, absolute.model_copy(update={"budgets_report_only": True}))
    assert reported.passed is True
    assert any(line.startswith("report only:") and "search" in line for line in reported.detail)
    against = absolute.model_copy(update={"budgets_report_only": True, "against": "v2-all-off"})
    slower = latency_budget_check(over, budgets, against, _with_latency(_output(), FAST))
    assert slower.passed is False and any(not line.startswith("report only:") and "search" in line for line in slower.detail)
    unmeasured = latency_budget_check(_with_latency(_output(), None), budgets, absolute.model_copy(update={"budgets_report_only": True}))
    assert unmeasured.passed is False


SPEC8 = REPO_ROOT / "eval" / "config" / "phase8-stage1-comparison.json"


def test_committed_phase8_stage1_spec_selects_the_python_arm_by_harness_flag():
    spec = SwitchComparisonSpec.model_validate_json(SPEC8.read_text(encoding="utf-8"))
    assert spec.phase == "08"
    assert [run.name for run in spec.runs] == ["v2-all-off", "python-dense"]
    reference, arm = spec.runs
    for run in spec.runs:
        assert run.fixture_mode == "prechunked" and run.base == "eval/config/runs/v2-all-off.json"
        assert run.switches == {} and run.env == {}
    assert reference.harness_flags == [] and arm.harness_flags == ["--python-retrieval"]
    assert [check.kind for check in reference.checks] == ["latency_budget"]
    ref_latency = reference.checks[0]
    assert ref_latency.profile == "chat" and ref_latency.budgets_report_only is True and ref_latency.against is None
    assert [check.kind for check in arm.checks] == ["equal_runs", "equal_retrieval", "latency_budget"]
    equal_runs, equal_retrieval, latency = arm.checks
    assert equal_runs.reference == "v2-all-off" and equal_retrieval.reference == "v2-all-off"
    assert equal_retrieval.ignore_stages == [PY_STAGE] and equal_retrieval.require_stages == [PY_STAGE]
    assert equal_retrieval.min_items == 50
    assert latency.profile == "chat" and latency.against == "v2-all-off"
    assert latency.allow_extra_stages == [PY_STAGE] and latency.budgets_report_only is True
    raw = json.loads(SPEC8.read_text(encoding="utf-8"))
    assert not {"summary", "verdicts", "commands"} & set(raw)
    assert "switches" not in raw["runs"][1]
    assert raw["baselines"] == json.loads(SPEC6.read_text(encoding="utf-8"))["baselines"]


def test_run_switch_comparison_dispatches_the_phase8_stage1_checks(tmp_path: Path):
    raw = json.loads(SPEC8.read_text(encoding="utf-8"))
    raw["runs"][1]["checks"][1]["min_items"] = len(GOLDEN)
    spec = SwitchComparisonSpec.model_validate(raw)
    reference = _with_latency(_staged(), FAST)
    arm = _with_latency(_py_arm(_staged()), {**FAST, PY_STAGE: 0.7})
    seen: dict = {}
    result = run_switch_comparison(spec, tmp_path / "out", runner=_switch_runner({"v2-all-off": reference, "python-dense": arm}, seen))
    assert result.passed is True, result.model_dump_json(indent=2)
    assert list(seen["python-dense"].harness_flags) == ["--python-retrieval"] and list(seen["v2-all-off"].harness_flags) == []
    checks = {check.name: check for check in next(run for run in result.runs if run.name == "python-dense").checks}
    assert checks["equal_retrieval:v2-all-off"].measures["items_compared"] == len(GOLDEN)
    served_by_ts = run_switch_comparison(
        spec, tmp_path / "ts", runner=_switch_runner({"v2-all-off": reference, "python-dense": reference}, {})
    )
    assert served_by_ts.passed is False


# ---------- Phase 8 stage 3 (PYR-03, plan 08-15): --python-transforms, equal_retrieval require_when and the stage-3 spec

PT_STAGE = "python_transform"
REWRITE_STAGES = ["condense", "expand", "hyde", "decompose", "translate"]
REWRITTEN = ("zh-general-001", "it-general-001")


def _rewritten(output: RunOutput, items: tuple[str, ...] = REWRITTEN) -> RunOutput:
    """The query-layer reference: the named items rewrote their query (condense ok)."""
    for item in items:
        output = _retrace(output, item, stage_status={**_trace_of(output, item).stage_status, "condense": "ok"})
    return output


def _pt_arm(output: RunOutput, items: tuple[str, ...] = REWRITTEN) -> RunOutput:
    """The Python-transforms arm: the marker on the rewritten items only, as the adapter records it."""
    for item in items:
        trace = _trace_of(output, item)
        output = _retrace(
            output,
            item,
            stage_status={**trace.stage_status, PT_STAGE: "ok"},
            stage_counts={**trace.stage_counts, PT_STAGE: {"condense": 1.0}},
        )
    return output


def _pt_er(**options) -> EqualRetrievalSpec:
    return EqualRetrievalSpec(
        kind="equal_retrieval",
        reference="query-layer-llamaindex",
        ignore_stages=[PT_STAGE],
        require_stages=[PT_STAGE],
        require_when=REWRITE_STAGES,
        **options,
    )


def test_switch_spec_accepts_the_python_transforms_flag():
    spec = SwitchComparisonSpec.model_validate(_harness_spec(["--python-transforms"]))
    assert spec.runs[0].harness_flags == ["--python-transforms"]
    with pytest.raises(ValueError):
        SwitchComparisonSpec.model_validate(_harness_spec(["--python-transforms", "--python-transforms"]))


def test_default_runner_ends_the_harness_argv_with_the_python_transforms_flag(tmp_path: Path):
    output = _output()
    seen: list[list[str]] = []

    def spawner(argv, cwd, env=None):
        seen.append(argv)
        out = Path(argv[argv.index("--out") + 1])
        (out / "report.json").write_text(output.report.model_dump_json(), encoding="utf-8")
        (out / "traces.jsonl").write_text("\n".join(t.model_dump_json() for t in output.traces) + "\n", encoding="utf-8")
        golden_path = tmp_path / "golden.jsonl"
        write_golden(golden_path, GOLDEN)
        (out / "run.json").write_text(_manifest().model_copy(update={"golden_path": str(golden_path)}).model_dump_json(), encoding="utf-8")
        return type("Done", (), {"returncode": 0, "stdout": "", "stderr": ""})()

    request = RunRequest(
        name="python-transforms",
        run_config={"name": "python-transforms", "env": {"RAG_PIPELINE": "v2", "RAG_QUERY_LAYER": "true"}, "overrides": None},
        fixture_mode="prechunked",
        out_dir=tmp_path / "run",
        harness_flags=("--python-transforms",),
    )
    default_runner(request, spawner=spawner)
    assert seen[0][-1] == "--python-transforms"


def test_equal_retrieval_require_when_needs_the_marker_only_on_rewritten_traces():
    reference = _rewritten(_staged())
    result = equal_retrieval_check(_pt_arm(reference), reference, check=_pt_er())
    assert result.passed is True, result.detail
    assert result.measures["items_requiring_stage"] == len(REWRITTEN)
    assert result.measures["items_without_required_stage"] == 0
    # Without require_when the same arm fails: the items the gate did not rewrite carry no marker.
    every = equal_retrieval_check(_pt_arm(reference), reference, check=_pt_er().model_copy(update={"require_when": []}))
    assert every.passed is False and "items_requiring_stage" not in every.measures


def test_equal_retrieval_require_when_fails_a_rewrite_served_without_the_marker():
    reference = _rewritten(_staged())
    arm = _pt_arm(reference, items=REWRITTEN[:1])
    result = equal_retrieval_check(arm, reference, check=_pt_er())
    assert result.passed is False
    assert f"stage {PT_STAGE} is not ok on 1 trace(s) of this run: {REWRITTEN[1]}" in result.detail
    # A reference that carries the marker (served by Python too) fails as well.
    carried = equal_retrieval_check(_pt_arm(reference), _pt_arm(reference), check=_pt_er())
    assert carried.passed is False and any("is present on" in line for line in carried.detail)


def test_equal_retrieval_require_when_is_never_vacuous():
    plain = _staged()
    result = equal_retrieval_check(plain, plain, check=_pt_er())
    assert result.passed is False
    assert any(line.startswith("no trace of this run has a require_when stage ok") for line in result.detail)
    assert result.measures["items_requiring_stage"] == 0


@pytest.mark.parametrize(
    "options",
    [
        {"require_when": ["condense"]},
        {"require_when": ["condense"], "require_stages": [PT_STAGE], "ignore_stages": [PT_STAGE, "condense"]},
        {"require_when": [PT_STAGE], "require_stages": [PT_STAGE], "ignore_stages": [PT_STAGE]},
        {"require_when": ["condense", "condense"], "require_stages": [PT_STAGE], "ignore_stages": [PT_STAGE]},
    ],
)
def test_equal_retrieval_require_when_is_validated(options):
    with pytest.raises(ValueError):
        EqualRetrievalSpec(kind="equal_retrieval", reference="query-layer-llamaindex", **options)


SPEC8_STAGE3 = REPO_ROOT / "eval" / "config" / "phase8-stage3-comparison.json"


def test_committed_phase8_stage3_spec_selects_the_python_transformer_by_harness_flag():
    spec = SwitchComparisonSpec.model_validate_json(SPEC8_STAGE3.read_text(encoding="utf-8"))
    assert spec.phase == "08"
    assert [run.name for run in spec.runs] == ["query-layer-llamaindex", "python-transforms"]
    reference, arm = spec.runs
    for run in spec.runs:
        assert run.fixture_mode == "prechunked" and run.base == "eval/config/runs/query-layer-llamaindex.json"
        assert run.switches == {} and run.env == {}
    assert reference.harness_flags == [] and arm.harness_flags == ["--python-transforms"]
    assert reference.checks == ["report_only"]
    assert [check.kind for check in arm.checks] == ["equal_runs", "equal_retrieval"]
    equal_runs, equal_retrieval = arm.checks
    assert equal_runs.reference == "query-layer-llamaindex" and equal_retrieval.reference == "query-layer-llamaindex"
    assert equal_retrieval.ignore_stages == [PT_STAGE] and equal_retrieval.require_stages == [PT_STAGE]
    assert equal_retrieval.require_when == REWRITE_STAGES
    assert equal_retrieval.min_items == 50
    base = json.loads((REPO_ROOT / reference.base).read_text(encoding="utf-8"))
    assert base["env"] == {"RAG_PIPELINE": "v2", "RAG_QUERY_LAYER": "true"}
    raw = json.loads(SPEC8_STAGE3.read_text(encoding="utf-8"))
    assert not {"summary", "verdicts", "commands"} & set(raw)
    assert raw["baselines"] == json.loads(SPEC6.read_text(encoding="utf-8"))["baselines"]


def test_run_switch_comparison_dispatches_the_phase8_stage3_checks(tmp_path: Path):
    raw = json.loads(SPEC8_STAGE3.read_text(encoding="utf-8"))
    raw["runs"][1]["checks"][1]["min_items"] = len(GOLDEN)
    spec = SwitchComparisonSpec.model_validate(raw)
    reference = _rewritten(_staged())
    seen: dict = {}
    outputs = {"query-layer-llamaindex": reference, "python-transforms": _pt_arm(reference)}
    result = run_switch_comparison(spec, tmp_path / "out", runner=_switch_runner(outputs, seen))
    assert result.passed is True, result.model_dump_json(indent=2)
    assert list(seen["python-transforms"].harness_flags) == ["--python-transforms"]
    assert list(seen["query-layer-llamaindex"].harness_flags) == []
    checks = {check.name: check for check in next(run for run in result.runs if run.name == "python-transforms").checks}
    measures = checks["equal_retrieval:query-layer-llamaindex"].measures
    assert measures["items_compared"] == len(GOLDEN) and measures["items_requiring_stage"] == len(REWRITTEN)
    served_by_ts = run_switch_comparison(
        spec, tmp_path / "ts", runner=_switch_runner({"query-layer-llamaindex": reference, "python-transforms": reference}, {})
    )
    assert served_by_ts.passed is False


# ---------- Plan 08-26 (PYR-04, D-05): the stage-4 parity spec, the fallback pair, relabelled cluster ids, the fixture-mode filter


def _clustered(output: RunOutput, item_id: str, ids: list[str | None]) -> RunOutput:
    trace = _trace_of(output, item_id)
    kept = [
        TraceKeptChunk(
            rank=index + 1,
            chunk_id=cand.chunk_id,
            document_id=cand.document_id,
            document_name=cand.document_name or "doc",
            content="text",
            similarity=cand.similarity,
            kept_by="fused",
            dup_cluster_id=cid,
        )
        for index, (cand, cid) in enumerate(zip(trace.candidates, ids, strict=True))
    ]
    return _retrace(output, item_id, kept=kept)


def test_equal_retrieval_require_stage_status_skipped_proves_the_fallback():
    base = _staged()
    check = _er(ignore_stages=[PY_STAGE], require_stages=[PY_STAGE], require_stage_status="skipped")
    fallback = equal_retrieval_check(_py_arm(base, "skipped"), base, check=check)
    assert fallback.passed is True, fallback.detail
    served = equal_retrieval_check(_py_arm(base), base, check=check)
    assert served.passed is False
    assert any(f"stage {PY_STAGE} is not skipped" in line for line in served.detail)
    assert served.measures["items_without_required_stage"] == len(base.traces)
    default = equal_retrieval_check(_py_arm(base, "skipped"), base, check=_er(ignore_stages=[PY_STAGE], require_stages=[PY_STAGE]))
    assert default.passed is False and any(f"stage {PY_STAGE} is not ok" in line for line in default.detail)


@pytest.mark.parametrize(
    "options",
    [
        {"require_stage_status": "skipped"},
        {"require_stage_status": "error", "ignore_stages": [PY_STAGE], "require_stages": [PY_STAGE]},
        {"relabel_fields": ["dup_cluster_id", "dup_cluster_id"]},
        {"relabel_fields": ["chunk_id"]},
    ],
)
def test_equal_retrieval_require_stage_status_and_relabel_fields_are_validated(options):
    with pytest.raises(ValueError):
        _er(**options)


def test_equal_retrieval_relabel_fields_compares_cluster_membership_not_ids():
    base = _staged()
    item = "it-xl-001"
    ours = _clustered(base, item, ["a1", "a1"])
    relabelled = _er(relabel_fields=["dup_cluster_id"])
    same_shape = _clustered(base, item, ["b7", "b7"])
    assert equal_retrieval_check(ours, same_shape, check=relabelled).passed is True
    assert equal_retrieval_check(ours, same_shape, check=_er()).passed is False
    split = _clustered(base, item, ["b7", "c9"])
    assert equal_retrieval_check(ours, split, check=relabelled).passed is False
    unclustered = _clustered(base, item, ["b7", None])
    assert equal_retrieval_check(_clustered(base, item, ["a1", None]), unclustered, check=relabelled).passed is True
    assert equal_retrieval_check(ours, unclustered, check=relabelled).passed is False


def test_switch_spec_accepts_the_fallback_flag_only_with_python_retrieval():
    spec = SwitchComparisonSpec.model_validate(_harness_spec(["--python-retrieval", "--python-retrieval-fail"]))
    assert spec.runs[0].harness_flags == ["--python-retrieval", "--python-retrieval-fail"]
    with pytest.raises(ValueError, match="needs --python-retrieval"):
        SwitchComparisonSpec.model_validate(_harness_spec(["--python-retrieval-fail"]))


STAGE4_SPEC = REPO_ROOT / "eval/config/phase8-stage4-comparison.json"


def test_committed_phase8_stage4_spec_pairs_every_python_run_with_its_ts_reference():
    spec = SwitchComparisonSpec.model_validate_json(STAGE4_SPEC.read_text(encoding="utf-8"))
    runs = {run.name: run for run in spec.runs}
    python_runs = [run for run in spec.runs if run.name.startswith("python-")]
    assert len(python_runs) >= 10
    for run in python_runs:
        assert "--python-retrieval" in run.harness_flags
        checks = {check_name(check): check for check in run.checks}
        retrieval = next(check for check in run.checks if isinstance(check, EqualRetrievalSpec))
        reference = runs[retrieval.reference]
        assert f"equal_runs:{reference.name}" in checks
        assert "latency_budget" in checks and checks["latency_budget"].against == reference.name
        assert not reference.harness_flags and reference.base == run.base and reference.env == run.env
        assert reference.fixture_mode == run.fixture_mode
        assert retrieval.require_stages == [PY_STAGE] and retrieval.ignore_stages == [PY_STAGE]
        fallback = "--python-retrieval-fail" in run.harness_flags
        assert retrieval.require_stage_status == ("skipped" if fallback else "ok")
    assert any("--python-retrieval-fail" in run.harness_flags for run in python_runs)
    # Ingest mode turns RAG_EXACT_ID_LOOKUP on for retrieval, which the Python runtime declares unsupported (exact_id_lookup).
    assert {run.fixture_mode for run in spec.runs} == {"prechunked"}


def _with_ingest_pair(spec: SwitchComparisonSpec) -> SwitchComparisonSpec:
    payload = spec.model_dump(mode="json")
    payload["baselines"]["ingest"] = "eval/baselines/fixture-ingest-baseline.json"
    for name, flags in (("v2-all-off-ingest", []), ("python-dense-ingest", ["--python-retrieval"])):
        checks = ["report_only"] if not flags else [{"kind": "equal_runs", "reference": "v2-all-off-ingest"}]
        payload["runs"].append(
            {"name": name, "fixture_mode": "ingest", "base": "eval/config/runs/v2-all-off.json", "harness_flags": flags, "checks": checks}
        )
    return SwitchComparisonSpec.model_validate(payload)


def test_select_fixture_mode_keeps_the_pairs_of_one_mode():
    spec = _with_ingest_pair(SwitchComparisonSpec.model_validate_json(STAGE4_SPEC.read_text(encoding="utf-8")))
    ingest = select_fixture_mode(spec, "ingest")
    assert ingest.runs and {run.fixture_mode for run in ingest.runs} == {"ingest"}
    assert set(ingest.baselines) == {"ingest"}
    prechunked = select_fixture_mode(spec, "prechunked")
    assert len(prechunked.runs) + len(ingest.runs) == len(spec.runs)
    assert [run.name for run in prechunked.runs] == [run.name for run in spec.runs if run.fixture_mode == "prechunked"]
    committed = SwitchComparisonSpec.model_validate_json(STAGE4_SPEC.read_text(encoding="utf-8"))
    with pytest.raises(ComparisonError, match="no run of fixture mode ingest"):
        select_fixture_mode(committed, "ingest")


def test_main_refuses_the_fixture_mode_filter_on_another_schema(tmp_path: Path, capsys):
    spec = tmp_path / "spec.json"
    spec.write_text(json.dumps({"schema_version": 1}), encoding="utf-8")
    assert main(["--spec", str(spec), "--out", str(tmp_path / "out"), "--fixture-mode", "ingest"]) == EXIT_USAGE
    assert "--fixture-mode applies to a schema-2 spec only" in capsys.readouterr().err


def test_phase12_spec_validates_and_keeps_the_halfvec_prepare_key():
    """Plan 12-09: the phase 12 spec is a schema-2 switch comparison, and a run config's halfvec_prepare reaches the harness."""
    from rag_eval.phase_compare import RunSpec, SwitchComparisonSpec, materialise_run_config, select_fixture_mode

    root = Path(__file__).resolve().parents[2]
    spec = SwitchComparisonSpec.model_validate(json.loads((root / "eval/config/phase12-comparison.json").read_text(encoding="utf-8")))
    for mode in ("prechunked", "ingest"):
        assert select_fixture_mode(spec, mode).runs
    not_ready = materialise_run_config(
        RunSpec(name="halfvec-not-ready", base="eval/config/runs/halfvec-not-ready.json", fixture_mode="prechunked"), []
    )
    assert not_ready["halfvec_prepare"] == "not_ready"
    assert not_ready["env"] == {"RAG_DENSE_STORAGE": "halfvec"}
    on = materialise_run_config(RunSpec(name="halfvec-on", base="eval/config/runs/halfvec-on.json", fixture_mode="prechunked"), [])
    assert "halfvec_prepare" not in on
