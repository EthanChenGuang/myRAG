from __future__ import annotations

import argparse
import json
import math
import os
import re
import subprocess
import sys
from collections import Counter
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from pathlib import Path
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator
from rag_sidecar.contracts.baseline import (
    Baseline,
    GateOffender,
    GateResult,
    NoiseConfig,
    PairedStat,
)
from rag_sidecar.contracts.cache import CachePairsRun
from rag_sidecar.contracts.eval_run import RagTrace
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.latency import LatencyBudgets
from rag_sidecar.contracts.latency import Profile as LatencyProfile
from rag_sidecar.contracts.report import (
    EvalReport,
    InjectionReport,
    ItemResult,
    SliceMetrics,
)
from rag_sidecar.contracts.retrieval import ChunkingDecision, ChunkingSweepReport

from rag_eval.calibrate.cache import DEFAULT_MAX_DISTANCE, NEAR_MISS, CalibrationError, effective_threshold, hits_at, load_pairs, read_config
from rag_eval.calibrate.refusal import (
    IMAGE_FLOOR,
    CalibrationResult,
    CrossComparison,
    _best_dense,
    _gate_decided,
    fit_threshold,
)
from rag_eval.gate import _report_slices as report_slices
from rag_eval.gate import LIVE_QUERY_LLM_REFUSAL, evaluate_gate, is_live_query_llm_report
from rag_eval.golden_io import load_golden
from rag_eval.harness_runner import (
    HARNESS_SCRIPT,
    TAIL_LINES,
    HarnessError,
    Spawner,
    _tail,
    default_spawner,
)
from rag_eval.metrics import CLAUSE_TAG, CROSS_LINGUAL, language_pair_key
from rag_eval.native_review import counts_in_gated_slices
from rag_eval.paired import _stat, is_gated_slice, item_metrics
from rag_eval.paths import REPO_ROOT, repo_relative, resolve_cli_path
from rag_eval.profile_compare import baseline_from_report
from rag_eval.report import RETRIEVAL_TOTAL, _latency_stat, _retrieval_total, cache_outcome
from rag_eval.sweep.chunking import (
    CLAUSE_SLICE,
    GENERAL_DOC_TYPE,
    LEGACY_ID,
    _profiles_for,
    ingest_doc_types,
    parse_presets,
)
from rag_eval.traces import load_manifest, load_traces

FixtureMode = Literal["prechunked", "ingest"]

RETRIEVAL_METRICS = ("recall_at_5", "recall_at_10", "mrr")
SLICE_PREFIXES = ("overall", "language:", "category:")
CLAUSE_METRIC = "recall_at_10"
CROSS_LINGUAL_SLICE = f"category:{CROSS_LINGUAL}"
THRESHOLD_BASIS = "rerank_threshold"
RECORDED_PROFILE = "recorded"
ITERATIVE_RECALL_FLOOR = 0.9
SELECTIVE_MODES = ("off", "relaxed_order", "strict_order", "exact")
PRESET_SLUG = re.compile(r"^p(\d+)-(\d+)$")
HARNESS_DIR = "harness"
SELECTIVE_REPORT = "selective-filter.json"
JSON_NAME = "comparison.json"
MARKDOWN_NAME = "comparison.md"

CATEGORY_PREFIX = "category:"
MIN_GATE_N = 10
BELOW_MIN_N = "below_min_n"
FLOOR_REASONS = ("above_similarity_floor", "below_similarity_floor")
RATE_TOLERANCE = 1e-9
LIVE_PLAN = "04-43"
STRICT_OPEN_NOTE = (
    "the fixture shows no strict correct-refusal gain at the matched false-refusal point; whether correct refusal strictly "
    f"improves is decided by the live calibration ({LIVE_PLAN})"
)
STRICT_DONE_NOTE = "correct refusal is strictly higher at the matched false-refusal point against both references"

EXIT_PASS = 0
EXIT_USAGE = 2
EXIT_HARNESS = 3
EXIT_FAIL = 10

FIXTURE_NOTE = (
    "Fixture corpus only. Fixture gains mostly reflect the lexical fixture embedder (hashed n-grams, research F-9) and, "
    "against the legacy baseline, dropping the legacy 0.65 post-filter; live verification decides real gains."
)
DEFAULTS_NOTE = "The shipped defaults stay off (D-28): every switch compared here is off in src/lib/env.ts until the Phase 7 regression."
ALIGNED_NOTE = (
    "Slice comparisons of v2 runs align request_options with the observed run: a named run differs from its reference "
    "by design (for example rerank_model or chunking_profile_by_doc_type). Golden, corpus, embedder, tier and mode must still match."
)


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class SliceGateRule(_Model):
    """The no-slice-drop rule of the phase gates. Version 2 (owner decision 2026-11-28, option (a)): a slice with fewer
    than min_gate_n scored items is reported as below_min_n and never decides the gate. Version 1 had no minimum."""

    version: Literal[2] = 2
    min_gate_n: int = Field(default=MIN_GATE_N, ge=1)


class GateNoise(NoiseConfig):
    """The noise config with the spec's min_gate_n, so every slice comparison of a gate run applies the same rule."""

    min_gate_n: int = Field(default=MIN_GATE_N, ge=1)


class RunSpec(_Model):
    name: str = Field(pattern=r"^[a-z0-9][a-z0-9._-]{0,63}$")
    base: str
    fixture_mode: FixtureMode
    env: dict[str, str] = Field(default_factory=dict)
    drop_overrides: list[str] = Field(default_factory=list)
    chunking_profile: Literal["recorded"] | None = None


class SwitchPair(_Model):
    on: str
    off: str


class RecommendedRule(_Model):
    run: str
    reference: str


class IterativeScanRule(_Model):
    on: str
    off: str
    fixture_slice: str


class ComparisonRules(_Model):
    legacy_parity: list[str] = Field(min_length=1)
    recommended: RecommendedRule
    parent_child: SwitchPair
    compression: SwitchPair
    translation: SwitchPair
    iterative_scan: IterativeScanRule
    local_bm25_refusal: str


class ComparisonCommands(_Model):
    selective_filter: list[str] = Field(min_length=1)
    conformance: list[str] = Field(min_length=1)
    voice_budget: list[str] = Field(min_length=1)


class ComparisonSpec(_Model):
    schema_version: Literal[1] = 1
    noise: str
    no_slice_drop_rule: SliceGateRule = Field(default_factory=SliceGateRule)
    baselines: dict[FixtureMode, str]
    calibration_result: str
    calibration_outcome: str
    chunking_decision: str
    chunking_sweep: str
    runs: list[RunSpec] = Field(min_length=1)
    rules: ComparisonRules
    commands: ComparisonCommands

    @model_validator(mode="after")
    def _references(self) -> "ComparisonSpec":
        names = [run.name for run in self.runs]
        if len(names) != len(set(names)):
            raise ValueError("run names must be unique")
        rules = self.rules
        referenced = [
            *rules.legacy_parity,
            rules.recommended.run,
            rules.recommended.reference,
            rules.parent_child.on,
            rules.parent_child.off,
            rules.compression.on,
            rules.compression.off,
            rules.translation.on,
            rules.translation.off,
            rules.iterative_scan.on,
            rules.iterative_scan.off,
            rules.local_bm25_refusal,
        ]
        missing = sorted({name for name in referenced if name not in names})
        if missing:
            raise ValueError(f"rules name unknown runs: {', '.join(missing)}")
        modes = {run.fixture_mode for run in self.runs}
        if not modes <= set(self.baselines):
            raise ValueError("every fixture mode used by a run needs a baseline")
        if "{out}" not in self.commands.selective_filter:
            raise ValueError("the selective_filter command needs an {out} placeholder")
        return self


class LegacyRunCheck(_Model):
    run: str
    all_zero: bool
    gate_passed: bool
    mismatches: list[str]
    nonzero_cells: list[str]


class LegacyParityResult(_Model):
    passed: bool
    runs: list[LegacyRunCheck]


class MatchedRefusal(_Model):
    source: str
    target_false_refusal: float
    threshold: float | None
    false_refusal: float
    correct_refusal: float
    answerable_n: int
    no_answer_n: int
    excluded_no_similarity: int
    reference_refused: int | None
    covers_reference: bool | None
    missing: list[str]


class RefusalComparison(_Model):
    method: Literal["point", "matched_false_refusal"]
    correct_refusal: float | None
    correct_refusal_n: int
    reference_correct_refusal: float | None
    false_refusal: float | None
    false_refusal_n: int
    false_refusal_upper_95: float | None
    reference_false_refusal: float | None
    matched: MatchedRefusal | None
    passed: bool
    strictly_improved: bool
    failures: list[str]


class ReportOnlyMove(_Model):
    drop: GateOffender
    n: int
    n_nonzero: int
    ci_low: float | None
    ci_high: float | None


class RecommendedCheck(_Model):
    against: str
    passed: bool
    mismatches: list[str]
    drops: list[GateOffender]
    report_only: list[ReportOnlyMove]
    refusal: RefusalComparison
    below_min_n: list[str] = Field(default_factory=list)


class StrictImprovement(_Model):
    verdict: Literal["improved", "open"]
    note: str


class GateBelowFloor(_Model):
    item_id: str
    split: str
    cell_key: str | None
    gate_threshold: float | None
    best_dense: float
    floor: float


class RecommendedResult(_Model):
    run: str
    passed: bool
    baseline: RecommendedCheck
    reference: RecommendedCheck
    strict_improvement: StrictImprovement
    gate_below_floor: list[GateBelowFloor]


class SwitchResult(_Model):
    on: str
    off: str
    passed: bool
    failures: list[str]
    drops: list[GateOffender]
    measures: dict[str, float | None]
    below_min_n: list[str] = Field(default_factory=list)


class SelectiveModeMetrics(_Model):
    rows: int = Field(ge=0)
    recall_at_k: float = Field(ge=0, le=1)
    k: int = Field(ge=1)


class IterativeScanResult(_Model):
    on: str
    off: str
    passed: bool
    failures: list[str]
    fixture_slice: str
    fixture: dict[str, float | None]
    fixture_equal: bool
    synthetic: dict[str, dict[str, SelectiveModeMetrics]]


class CommandResult(_Model):
    command: list[str]
    exit_code: int
    passed: bool


class CrossLingualVerdict(_Model):
    verdict: Literal["pass", "fail", "not_comparable"]
    comparable_cells: int
    exceeding: list[str]
    comparisons: list[CrossComparison]
    note: str


class LocalBm25RefusalResult(_Model):
    run: str
    passed: bool
    threshold_decisions: int
    refusal_bases: dict[str, int]
    overall: SliceMetrics


class ChunkingChoice(_Model):
    profile_id: str
    source: Literal["decision", "sweep_candidate"]
    decision_profile_id: str
    doc_type: str


class RunRecord(_Model):
    name: str
    fixture_mode: FixtureMode
    env: dict[str, str]
    overrides: dict[str, Any] | None
    chunking_profiles: list[str]
    run_config_hash: str
    overall: SliceMetrics
    lexical_leg_hit_rate_at_10: float | None
    context_tokens_mean: float | None


class PhaseComparison(_Model):
    schema_version: Literal[1] = 1
    passed: bool
    noise_floor: float
    noise_k: float
    legacy_parity: LegacyParityResult
    recommended: RecommendedResult
    parent_child: SwitchResult
    compression: SwitchResult
    translation: SwitchResult
    iterative_scan: IterativeScanResult
    conformance: CommandResult
    voice_budget: CommandResult
    xlg03: CrossLingualVerdict
    local_bm25_refusal: LocalBm25RefusalResult
    calibration_outcome: dict[str, Any]
    chunking_profile: ChunkingChoice
    runs: list[RunRecord]
    notes: list[str]


@dataclass(frozen=True)
class RunRequest:
    name: str
    run_config: dict[str, Any]
    fixture_mode: str
    out_dir: Path
    process_env: dict[str, str] = field(default_factory=dict)
    harness_flags: tuple[str, ...] = ()


@dataclass(frozen=True)
class RunOutput:
    report: EvalReport
    traces: list[RagTrace]
    golden: list[GoldenItem]


Runner = Callable[[RunRequest], RunOutput]
CommandRunner = Callable[[list[str]], int]


class ComparisonError(RuntimeError):
    pass


# ---------- helpers over one run


def _gated_items(output: RunOutput) -> list[ItemResult]:
    split = output.report.golden_filter.gate_split
    return [item for item in output.report.items if item.split == split]


def _mean(values: list[float]) -> float | None:
    return math.fsum(values) / len(values) if values else None


def clause_recall(output: RunOutput) -> float | None:
    clause_ids = {item.id for item in output.golden if CLAUSE_TAG in item.tags}
    return _mean(
        [
            item.spans_hit_at_10 / item.span_count
            for item in _gated_items(output)
            if item.item_id in clause_ids and item.answerable and item.span_count
        ]
    )


def context_tokens_mean(output: RunOutput) -> float | None:
    ids = {item.item_id for item in _gated_items(output)}
    return _mean(
        [
            float(trace.context_tokens) if trace.context_tokens is not None else len(trace.context) / 4
            for trace in output.traces
            if trace.item_id in ids
        ]
    )


def _slice(report: EvalReport, slice_name: str) -> SliceMetrics | None:
    if slice_name == "overall":
        return report.overall
    kind, _, name = slice_name.partition(":")
    groups = {"language": report.by_language, "category": report.by_category, "pair": report.by_language_pair}
    return groups.get(kind, {}).get(name)


def _metric(report: EvalReport, slice_name: str, metric: str) -> float | None:
    metrics = _slice(report, slice_name)
    return getattr(metrics, metric).value if metrics is not None else None


def _lexical_rate(report: EvalReport) -> float | None:
    return report.lexical_leg_hit_rate_at_10.value if report.lexical_leg_hit_rate_at_10 is not None else None


def _cross_lingual_lexical_rate(output: RunOutput) -> float | None:
    return _mean(
        [
            1.0 if item.lexical_hit_at_10 else 0.0
            for item in _gated_items(output)
            if item.category == CROSS_LINGUAL and item.lexical_hit_at_10 is not None
        ]
    )


def _delta(on: float | None, off: float | None) -> float | None:
    return None if on is None or off is None else on - off


# ---------- slice comparisons (gate.py and paired.py do the arithmetic)


def _slice_noise(noise: NoiseConfig) -> NoiseConfig:
    """Overall, every language and every category slice, on Recall@5, Recall@10 and MRR; the CI gate checks fewer slices."""
    return noise.model_copy(
        update={
            "gated_slice_prefixes": list(SLICE_PREFIXES),
            "metrics": {metric: noise.metrics.get(metric, "higher") for metric in RETRIEVAL_METRICS},
        }
    )


def with_min_gate_n(noise: NoiseConfig, min_gate_n: int) -> GateNoise:
    return GateNoise(**noise.model_dump(), min_gate_n=min_gate_n)


def min_gate_n_of(noise: NoiseConfig) -> int:
    return getattr(noise, "min_gate_n", MIN_GATE_N)


def _slice_n(slices: Mapping[str, SliceMetrics], slice_name: str, metric: str) -> int | None:
    cell = getattr(slices.get(slice_name), metric, None)
    return cell.n if cell is not None else None


def apply_min_gate_n(gate: GateResult, report: EvalReport, min_gate_n: int) -> GateResult:
    """Noise-band offenders on a slice with fewer than min_gate_n scored items move to `skipped` as below_min_n notes."""
    slices = report_slices(report)
    kept: list[GateOffender] = []
    notes: list[str] = []
    for offender in gate.offenders:
        n = _slice_n(slices, offender.slice, offender.metric) if offender.kind == "noise_band" else None
        if n is not None and n < min_gate_n:
            notes.append(
                f"{offender.slice}:{offender.metric} {BELOW_MIN_N} (n={n} < min_gate_n={min_gate_n}, reported, not gated): "
                f"{offender.observed:.4f} vs threshold {offender.threshold:.4f}, reference {offender.baseline_mean:.4f}"
            )
        else:
            kept.append(offender)
    if not notes:
        return gate
    passed = not gate.mismatches and not kept
    return gate.model_copy(update={"offenders": kept, "skipped": [*gate.skipped, *notes], "passed": passed})


def below_min_n_notes(gate: GateResult) -> list[str]:
    return [line for line in gate.skipped if BELOW_MIN_N in line]


def is_below_min_n(line: str) -> bool:
    return BELOW_MIN_N in line


def note_slice(line: str) -> str:
    """The slice a below_min_n note names (notes start with `<slice>:<metric> below_min_n`)."""
    return line.split(f" {BELOW_MIN_N}", 1)[0].rsplit(":", 1)[0]


def slice_drops(observed: EvalReport, reference: Baseline, noise: NoiseConfig) -> GateResult:
    aligned = reference.model_copy(update={"request_options": observed.request_options})
    return apply_min_gate_n(evaluate_gate(observed, aligned, _slice_noise(noise)), observed, min_gate_n_of(noise))


# ---------- rule (a)


def legacy_parity_rule(runs: Mapping[str, tuple[RunOutput, Baseline]], noise: NoiseConfig) -> LegacyParityResult:
    checks: list[LegacyRunCheck] = []
    for name, (output, baseline) in runs.items():
        gate = evaluate_gate(output.report, baseline, noise)
        nonzero = []
        if gate.paired is not None:
            nonzero = [
                f"{slice_name}:{metric}"
                for slice_name, stats in sorted(gate.paired.slices.items())
                for metric, stat in stats.items()
                if stat.n_nonzero
            ]
        checks.append(
            LegacyRunCheck(
                run=name,
                all_zero=bool(gate.paired is not None and gate.paired.all_zero and not gate.mismatches),
                gate_passed=gate.passed,
                mismatches=list(gate.mismatches),
                nonzero_cells=nonzero,
            )
        )
    return LegacyParityResult(passed=bool(checks) and all(check.all_zero for check in checks), runs=checks)


# ---------- rule (b)


def _recorded(reference: Baseline, metric: str) -> float | None:
    stat = reference.slices.get("overall", {}).get(metric)
    return stat.mean if stat is not None else None


def _refusal_fields(report: EvalReport, reference: Baseline) -> dict[str, Any]:
    correct = report.overall.correct_refusal_rate
    false = report.overall.false_refusal_rate
    return {
        "correct_refusal": correct.value,
        "correct_refusal_n": correct.n,
        "reference_correct_refusal": _recorded(reference, "correct_refusal_rate"),
        "false_refusal": false.value,
        "false_refusal_n": false.n,
        "false_refusal_upper_95": report.overall.false_refusal_upper_95,
        "reference_false_refusal": _recorded(reference, "false_refusal_rate"),
    }


def point_refusal(report: EvalReport, reference: Baseline) -> RefusalComparison:
    """Against the all-off v2 run: correct refusal not lower and the false-refusal point estimate not higher."""
    fields = _refusal_fields(report, reference)
    correct, ref_correct = fields["correct_refusal"], fields["reference_correct_refusal"]
    false, ref_false = fields["false_refusal"], fields["reference_false_refusal"]
    failures: list[str] = []
    if correct is None or ref_correct is None:
        failures.append("correct refusal not measured")
    elif correct < ref_correct - RATE_TOLERANCE:
        failures.append(f"correct refusal {correct:.4f} below the reference {ref_correct:.4f}")
    if false is None or ref_false is None:
        failures.append("false refusal not measured")
    elif false > ref_false + RATE_TOLERANCE:
        failures.append(f"false refusal {false:.4f} above the reference {ref_false:.4f}")
    strictly = not failures and correct > ref_correct + RATE_TOLERANCE
    return RefusalComparison(method="point", **fields, matched=None, passed=not failures, strictly_improved=strictly, failures=failures)


def _dense_scores(output: RunOutput) -> tuple[dict[str, float], dict[str, float], int]:
    traces = {trace.item_id: trace for trace in output.traces}
    answerable: dict[str, float] = {}
    no_answer: dict[str, float] = {}
    excluded = 0
    for item in _gated_items(output):
        trace = traces.get(item.item_id)
        best = _best_dense(trace, IMAGE_FLOOR) if trace is not None else None
        if best is None:
            excluded += 1
            continue
        (answerable if item.answerable else no_answer)[item.item_id] = best
    return answerable, no_answer, excluded


def _refused_in_baseline(reference: Baseline, item_ids: set[str]) -> set[str] | None:
    """Gated no-answer items the baseline refused in every recorded run."""
    if reference.items is None:
        return None
    refused: set[str] = set()
    for item_id in item_ids:
        present = [value for value in reference.items.get(item_id, {}).get("correct_refusal_rate") or [] if value is not None]
        if present and all(value == 1.0 for value in present):
            refused.add(item_id)
    return refused


def matched_refusal(report: EvalReport, reference: Baseline, source: RunOutput, *, source_name: str) -> RefusalComparison:
    """Against the committed baseline: a threshold fitted on the source run's dense scores at the baseline's false-refusal
    rate (calibrate.refusal.fit_threshold) must reach the baseline's correct refusal (research D-28 row)."""
    fields = _refusal_fields(report, reference)
    ref_correct, target = fields["reference_correct_refusal"], fields["reference_false_refusal"]
    if ref_correct is None or target is None:
        return RefusalComparison(
            method="matched_false_refusal",
            **fields,
            matched=None,
            passed=False,
            strictly_improved=False,
            failures=["the baseline records no overall correct- or false-refusal rate"],
        )
    answerable, no_answer, excluded = _dense_scores(source)
    if not answerable or not no_answer:
        return RefusalComparison(
            method="matched_false_refusal",
            **fields,
            matched=None,
            passed=False,
            strictly_improved=False,
            failures=[f"run {source_name} has no dense score for its answerable or no-answer items"],
        )
    fit = fit_threshold(list(answerable.values()), list(no_answer.values()), target + RATE_TOLERANCE)
    refused = {item_id for item_id, score in no_answer.items() if score < fit.threshold}
    no_answer_ids = {item.item_id for item in _gated_items(source) if not item.answerable}
    baseline_refused = _refused_in_baseline(reference, no_answer_ids)
    missing = sorted(baseline_refused - refused) if baseline_refused is not None else []
    matched = MatchedRefusal(
        source=source_name,
        target_false_refusal=target,
        threshold=fit.threshold if math.isfinite(fit.threshold) else None,
        false_refusal=fit.false_refusal,
        correct_refusal=fit.correct_refusal,
        answerable_n=len(answerable),
        no_answer_n=len(no_answer),
        excluded_no_similarity=excluded,
        reference_refused=len(baseline_refused) if baseline_refused is not None else None,
        covers_reference=None if baseline_refused is None else not missing,
        missing=missing,
    )
    failures: list[str] = []
    if fit.correct_refusal < ref_correct - RATE_TOLERANCE:
        failures.append(
            f"correct refusal {fit.correct_refusal:.4f} at the matched false refusal {fit.false_refusal:.4f} "
            f"(target {target:.4f}) below the baseline {ref_correct:.4f}"
        )
    strictly = not failures and fit.correct_refusal > ref_correct + RATE_TOLERANCE
    return RefusalComparison(
        method="matched_false_refusal", **fields, matched=matched, passed=not failures, strictly_improved=strictly, failures=failures
    )


def split_category_moves(gate: GateResult) -> tuple[list[GateOffender], list[ReportOnlyMove]]:
    """Overall and language offenders are drops. A category offender is a drop only with paired support (interval upper
    end below 0, or at least two items moved); otherwise it is a report-only move."""
    drops: list[GateOffender] = []
    moves: list[ReportOnlyMove] = []
    for drop in gate.offenders:
        stat = gate.paired.slices.get(drop.slice, {}).get(drop.metric) if gate.paired is not None else None
        supported = stat is None or (stat.ci_high is not None and stat.ci_high < 0) or stat.n_nonzero >= 2
        if not drop.slice.startswith(CATEGORY_PREFIX) or supported:
            drops.append(drop)
        else:
            moves.append(ReportOnlyMove(drop=drop, n=stat.n, n_nonzero=stat.n_nonzero, ci_low=stat.ci_low, ci_high=stat.ci_high))
    return drops, moves


def _recommended_check(output: RunOutput, reference: Baseline, noise: NoiseConfig, against: str, refusal: RefusalComparison) -> RecommendedCheck:
    gate = slice_drops(output.report, reference, noise)
    drops, moves = split_category_moves(gate)
    return RecommendedCheck(
        against=against,
        passed=not gate.mismatches and not drops and refusal.passed,
        mismatches=list(gate.mismatches),
        drops=drops,
        report_only=moves,
        refusal=refusal,
        below_min_n=below_min_n_notes(gate),
    )


def gate_answers_below_floor(output: RunOutput, reference: RunOutput) -> list[GateBelowFloor]:
    """No-answer items the rerank gate answered although their best dense score is below the similarity floor (the gate
    supersedes the floor, D-30). The floor is the one the reference run's floor decisions used."""
    floors = {
        trace.refusal.threshold
        for trace in reference.traces
        if trace.refusal is not None and trace.refusal.reason in FLOOR_REASONS and trace.refusal.threshold is not None
    }
    if len(floors) != 1:
        return []
    floor = floors.pop()
    items = {item.item_id: item for item in output.report.items}
    rows: list[GateBelowFloor] = []
    for trace in output.traces:
        item = items.get(trace.item_id) if trace.item_id else None
        refusal = trace.refusal
        if item is None or item.answerable or item.refused or refusal is None:
            continue
        if refusal.decision != "answer" or not _gate_decided(refusal):
            continue
        best = _best_dense(trace, IMAGE_FLOOR)
        if best is None or best >= floor:
            continue
        rows.append(
            GateBelowFloor(
                item_id=item.item_id, split=item.split, cell_key=refusal.cell_key, gate_threshold=refusal.threshold, best_dense=best, floor=floor
            )
        )
    return sorted(rows, key=lambda row: (row.split, row.item_id))


def recommended_rule(
    output: RunOutput,
    baseline: Baseline,
    reference: RunOutput,
    noise: NoiseConfig,
    *,
    run: str,
    reference_name: str,
) -> RecommendedResult:
    """D-28 (b), read at the target false-refusal point (research D-28 row; decision 2026-11-25): against the all-off v2
    run by point estimates, against the committed baseline at a matched false-refusal rate on the all-off run's dense scores."""
    reference_baseline = baseline_from_report(reference.report, tag=reference_name)
    against_baseline = _recommended_check(
        output, baseline, noise, "baseline", matched_refusal(output.report, baseline, reference, source_name=reference_name)
    )
    against_reference = _recommended_check(
        output, reference_baseline, noise, reference_name, point_refusal(output.report, reference_baseline)
    )
    strict = against_baseline.refusal.strictly_improved and against_reference.refusal.strictly_improved
    return RecommendedResult(
        run=run,
        passed=against_baseline.passed and against_reference.passed,
        baseline=against_baseline,
        reference=against_reference,
        strict_improvement=StrictImprovement(verdict="improved" if strict else "open", note=STRICT_DONE_NOTE if strict else STRICT_OPEN_NOTE),
        gate_below_floor=gate_answers_below_floor(output, reference),
    )


# ---------- rule (c)


def _switch(
    on: str, off: str, failures: list[str], drops: list[GateOffender], measures: dict[str, float | None], below: list[str] | None = None
) -> SwitchResult:
    return SwitchResult(on=on, off=off, passed=not failures, failures=failures, drops=drops, measures=measures, below_min_n=below or [])


def _drop_failures(gate: GateResult) -> list[str]:
    failures = [f"report and reference differ: {problem}" for problem in gate.mismatches]
    failures += [
        f"{drop.slice} {drop.metric} dropped beyond the noise band ({drop.observed:.4f} < {drop.threshold:.4f})" for drop in gate.offenders
    ]
    return failures


def parent_child_rule(on_run: RunOutput, off_run: RunOutput, noise: NoiseConfig, *, on_name: str, off_name: str) -> SwitchResult:
    """Success criterion 6: a clause-slice Recall gain and no slice dropping beyond the noise band."""
    gate = slice_drops(on_run.report, baseline_from_report(off_run.report, tag=off_name), noise)
    failures = _drop_failures(gate)
    clause_on, clause_off = clause_recall(on_run), clause_recall(off_run)
    clause_delta = _delta(clause_on, clause_off)
    if clause_delta is None:
        failures.append(f"no {CLAUSE_SLICE} items scored in one of the runs")
    elif clause_delta <= 0:
        failures.append(f"no {CLAUSE_SLICE}-slice Recall@10 gain ({clause_on:.4f} on vs {clause_off:.4f} off)")
    measures = {
        "clause_recall_at_10_on": clause_on,
        "clause_recall_at_10_off": clause_off,
        "clause_recall_at_10_delta": clause_delta,
        "overall_recall_at_10_delta": _delta(_metric(on_run.report, "overall", CLAUSE_METRIC), _metric(off_run.report, "overall", CLAUSE_METRIC)),
        "context_tokens_on": context_tokens_mean(on_run),
        "context_tokens_off": context_tokens_mean(off_run),
    }
    return _switch(on_name, off_name, failures, list(gate.offenders), measures, below_min_n_notes(gate))


def compression_rule(on_run: RunOutput, off_run: RunOutput, noise: NoiseConfig, *, on_name: str, off_name: str) -> SwitchResult:
    """No slice dropping beyond the noise band, with fewer context tokens than the off run."""
    gate = slice_drops(on_run.report, baseline_from_report(off_run.report, tag=off_name), noise)
    failures = _drop_failures(gate)
    tokens_on, tokens_off = context_tokens_mean(on_run), context_tokens_mean(off_run)
    if tokens_on is None or tokens_off is None:
        failures.append("context tokens not measured")
    elif tokens_on >= tokens_off:
        failures.append(f"context tokens not reduced ({tokens_on:.1f} on vs {tokens_off:.1f} off)")
    measures = {
        "context_tokens_on": tokens_on,
        "context_tokens_off": tokens_off,
        "context_tokens_delta": _delta(tokens_on, tokens_off),
        "overall_recall_at_10_delta": _delta(_metric(on_run.report, "overall", "recall_at_10"), _metric(off_run.report, "overall", "recall_at_10")),
        "overall_mrr_delta": _delta(_metric(on_run.report, "overall", "mrr"), _metric(off_run.report, "overall", "mrr")),
    }
    return _switch(on_name, off_name, failures, list(gate.offenders), measures, below_min_n_notes(gate))


def translation_rule(on_run: RunOutput, off_run: RunOutput, *, on_name: str, off_name: str) -> SwitchResult:
    """Success criterion 8: cross_lingual Recall@k and the lexical-leg hit rate at or above the off run."""
    failures: list[str] = []
    measures: dict[str, float | None] = {}
    pairs = [
        (f"cross_lingual_{metric}", _metric(on_run.report, CROSS_LINGUAL_SLICE, metric), _metric(off_run.report, CROSS_LINGUAL_SLICE, metric))
        for metric in ("recall_at_5", "recall_at_10")
    ]
    pairs.append(("lexical_leg_hit_rate_at_10", _lexical_rate(on_run.report), _lexical_rate(off_run.report)))
    pairs.append(("cross_lingual_lexical_leg_hit_rate_at_10", _cross_lingual_lexical_rate(on_run), _cross_lingual_lexical_rate(off_run)))
    for name, value_on, value_off in pairs:
        measures[f"{name}_on"] = value_on
        measures[f"{name}_off"] = value_off
        if value_on is None or value_off is None:
            failures.append(f"{name} not measured")
        elif value_on < value_off:
            failures.append(f"{name} below the off run ({value_on:.4f} on vs {value_off:.4f} off)")
    return _switch(on_name, off_name, failures, [], measures)


def _parse_selective(report: Mapping[str, Any] | None) -> tuple[dict[str, dict[str, SelectiveModeMetrics]], list[str]]:
    if not report:
        return {}, ["the synthetic selective-filter report is missing"]
    parsed: dict[str, dict[str, SelectiveModeMetrics]] = {}
    failures: list[str] = []
    for slice_name, modes in sorted(report.items()):
        try:
            parsed[slice_name] = {mode: SelectiveModeMetrics.model_validate(modes[mode]) for mode in SELECTIVE_MODES}
        except (KeyError, TypeError, ValidationError) as exc:
            failures.append(f"synthetic slice {slice_name} is incomplete: {exc}")
    return parsed, failures


def iterative_scan_rule(
    on_run: RunOutput,
    off_run: RunOutput,
    synthetic: Mapping[str, Any] | None,
    *,
    fixture_slice: str,
    on_name: str,
    off_name: str,
) -> IterativeScanResult:
    """Success criterion 10 on the synthetic indexed database (research F-6); the fixture slice is reported, not judged."""
    parsed, failures = _parse_selective(synthetic)
    if synthetic and not parsed:
        failures.append("the synthetic selective-filter report has no slice")
    for slice_name, modes in parsed.items():
        off = modes["off"]
        if off.rows >= off.k:
            failures.append(f"{slice_name}: iterative scan off returned {off.rows} rows, expected fewer than k={off.k}")
        for mode in ("relaxed_order", "strict_order"):
            if modes[mode].recall_at_k < ITERATIVE_RECALL_FLOOR:
                failures.append(f"{slice_name}: {mode} recall {modes[mode].recall_at_k:.2f} below {ITERATIVE_RECALL_FLOOR}")
        if modes["exact"].recall_at_k != 1.0:
            failures.append(f"{slice_name}: the exact path differs from exact search (recall {modes['exact'].recall_at_k:.2f})")
    fixture: dict[str, float | None] = {}
    for metric in RETRIEVAL_METRICS:
        fixture[f"{metric}_on"] = _metric(on_run.report, fixture_slice, metric)
        fixture[f"{metric}_off"] = _metric(off_run.report, fixture_slice, metric)
    equal = all(fixture[f"{metric}_on"] == fixture[f"{metric}_off"] for metric in RETRIEVAL_METRICS)
    return IterativeScanResult(
        on=on_name,
        off=off_name,
        passed=not failures,
        failures=failures,
        fixture_slice=fixture_slice,
        fixture=fixture,
        fixture_equal=equal,
        synthetic=parsed,
    )


# ---------- rule (d), XLG-03 and local_bm25


def command_result(command: list[str], exit_code: int) -> CommandResult:
    return CommandResult(command=list(command), exit_code=exit_code, passed=exit_code == 0)


def xlg03_verdict(result: CalibrationResult) -> CrossLingualVerdict:
    comparable = [row for row in result.cross_vs_same if row.comparable]
    exceeding = [row.cross_key or f"{row.provider}|{row.model}|{row.query_language}|cross" for row in comparable if row.exceeds_noise_band]
    if exceeding:
        verdict, note = "fail", "cross-language false refusal is above same-language beyond the noise band"
    elif comparable:
        verdict, note = "pass", "cross-language false refusal is not above same-language beyond the noise band"
    else:
        verdict, note = "not_comparable", "no cross cell has a threshold on the fixture; XLG-03 is decided by the live calibration (04-43)"
    return CrossLingualVerdict(
        verdict=verdict, comparable_cells=len(comparable), exceeding=exceeding, comparisons=list(result.cross_vs_same), note=note
    )


def local_bm25_refusal_rule(output: RunOutput, *, run: str) -> LocalBm25RefusalResult:
    """Research F-3: local_bm25 scores are relative, so no refusal may rest on a rerank threshold."""
    ids = {item.item_id for item in _gated_items(output)}
    traces = [trace for trace in output.traces if trace.item_id in ids]
    bases = Counter(
        f"{trace.refusal.basis}/{trace.refusal.decision}" if trace.refusal is not None else "none" for trace in traces
    )
    threshold = sum(1 for trace in traces if trace.refusal is not None and trace.refusal.basis == THRESHOLD_BASIS)
    return LocalBm25RefusalResult(
        run=run, passed=threshold == 0, threshold_decisions=threshold, refusal_bases=dict(sorted(bases.items())), overall=output.report.overall
    )


# ---------- chunking profile


def _slug(profile_id: str, doc_type: str) -> str:
    suffix = f"-{doc_type}"
    return profile_id[: -len(suffix)] if profile_id.endswith(suffix) else profile_id


def resolve_chunking_profile(decision: ChunkingDecision, sweep: ChunkingSweepReport) -> ChunkingChoice:
    """The recorded decision, or, when it is legacy, the best gated candidate of the sweep (gate passed first, then fewest
    regressions, then clause Recall@k, clause MRR and overall Recall@k; ties keep report order)."""
    if decision.profile_id != LEGACY_ID:
        return ChunkingChoice(
            profile_id=_slug(decision.profile_id, decision.doc_type),
            source="decision",
            decision_profile_id=decision.profile_id,
            doc_type=decision.doc_type,
        )
    candidates = [entry for entry in sweep.profiles if entry.gate is not None]
    if not candidates:
        return ChunkingChoice(profile_id=LEGACY_ID, source="decision", decision_profile_id=decision.profile_id, doc_type=decision.doc_type)

    def key(entry) -> tuple:
        clause = entry.metrics.by_question_kind.get(CLAUSE_SLICE)
        clause_recall = clause.recall_at_k.value if clause is not None and clause.recall_at_k.value is not None else -1.0
        clause_mrr = clause.mrr.value if clause is not None and clause.mrr.value is not None else -1.0
        overall = entry.metrics.overall.recall_at_k.value if entry.metrics.overall.recall_at_k.value is not None else -1.0
        return (not entry.gate.passed, len(entry.gate.regressions), -clause_recall, -clause_mrr, -overall)

    best = min(candidates, key=key)
    return ChunkingChoice(
        profile_id=best.profile_id, source="sweep_candidate", decision_profile_id=decision.profile_id, doc_type=decision.doc_type
    )


def chunking_profiles(slug: str, doc_types: Mapping[str, str] | None = None) -> list[dict[str, Any]]:
    if slug == LEGACY_ID:
        return []
    match = PRESET_SLUG.match(slug)
    if match is None:
        raise ComparisonError(f"chunking profile {slug!r} is not a sweep preset id (p<child>-<parent>)")
    preset = parse_presets(f"{match.group(1)}/{match.group(2)}")[0]
    types = sorted(set((doc_types if doc_types is not None else ingest_doc_types()).values()) | {GENERAL_DOC_TYPE})
    return [profile.model_dump(mode="json") for profile in _profiles_for(preset, types)]


# ---------- runs


def materialise_run_config(run: RunSpec, profiles: list[dict[str, Any]]) -> dict[str, Any]:
    try:
        base = json.loads(resolve_cli_path(run.base).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ComparisonError(f"run {run.name}: base run-config {run.base} is unreadable: {exc}") from exc
    if not isinstance(base, dict):
        raise ComparisonError(f"run {run.name}: base run-config {run.base} must be a JSON object")
    overrides = dict(base.get("overrides") or {})
    for key in run.drop_overrides:
        overrides.pop(key, None)
    config: dict[str, Any] = {"name": run.name, "env": {**(base.get("env") or {}), **run.env}}
    if run.chunking_profile == RECORDED_PROFILE and profiles:
        overrides["chunking_profile_by_doc_type"] = {profile["doc_type"]: profile["id"] for profile in profiles}
        config["chunking_profiles"] = [dict(profile) for profile in profiles]
    config["overrides"] = overrides or None
    if base.get("generator_model") is not None:
        config["generator_model"] = base["generator_model"]
    # Plan 12-09: the fixture preparation key of the phase 12 runs (halfvec-not-ready); absent everywhere else.
    if base.get("halfvec_prepare") is not None:
        config["halfvec_prepare"] = base["halfvec_prepare"]
    return config


def _spawn_harness(request: RunRequest, spawner: Spawner | None) -> Path:
    out_dir = Path(request.out_dir)
    inputs = out_dir / "inputs"
    inputs.mkdir(parents=True, exist_ok=True)
    config_path = inputs / "run-config.json"
    config_path.write_text(json.dumps(request.run_config, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    argv = [
        "npx",
        "tsx",
        HARNESS_SCRIPT,
        "--run-config",
        str(config_path),
        "--fixture-mode",
        request.fixture_mode,
        "--no-gate",
        "--out",
        str(out_dir),
        *request.harness_flags,
    ]
    if request.process_env:
        env = {**os.environ, **request.process_env}
        if spawner is not None:
            result = spawner(argv, REPO_ROOT, env=env)
        else:
            result = subprocess.run(argv, cwd=REPO_ROOT, capture_output=True, text=True, check=False, env=env)
    else:
        result = (spawner or default_spawner)(argv, REPO_ROOT)
    if result.returncode != 0:
        tail = _tail(result.stderr) or _tail(result.stdout)
        raise HarnessError(
            f"run {request.name}: harness exited with exit code {result.returncode}\n--- last {TAIL_LINES} lines ---\n{tail}",
            exit_code=result.returncode,
        )
    return out_dir


def default_runner(request: RunRequest, spawner: Spawner | None = None) -> RunOutput:
    """One in-process smoke run over the default golden files of its fixture mode; scoring only, the gate runs here."""
    out_dir = _spawn_harness(request, spawner)
    try:
        report = EvalReport.model_validate_json((out_dir / "report.json").read_text(encoding="utf-8"))
        traces = load_traces(out_dir / "traces.jsonl")
        golden = load_golden(resolve_cli_path(load_manifest(out_dir / "run.json").golden_path))
    except (OSError, ValidationError, ValueError) as exc:
        raise HarnessError(f"run {request.name}: harness output in {out_dir} is unreadable: {exc}", exit_code=0) from exc
    return RunOutput(report=report, traces=traces, golden=golden)


def default_pairs_runner(request: RunRequest, spawner: Spawner | None = None) -> CachePairsOutput:
    """D-37 cache-pair run (--cache-pairs): fresh fixture database, anchors stored, candidates checked at the probe distance."""
    out_dir = _spawn_harness(request, spawner)
    try:
        pairs = load_pairs(out_dir / "cache-pairs.json")
        traces = load_traces(out_dir / "traces.jsonl")
        manifest = load_manifest(out_dir / "run.json")
    except (OSError, ValidationError, ValueError, CalibrationError) as exc:
        raise HarnessError(f"run {request.name}: cache-pair output in {out_dir} is unreadable: {exc}", exit_code=0) from exc
    return CachePairsOutput(pairs=pairs, traces=traces, run_config_hash=manifest.run_config_hash)


def default_command_runner(argv: list[str]) -> int:
    result = subprocess.run(argv, cwd=REPO_ROOT, capture_output=True, text=True, check=False)
    if result.returncode != 0:
        print(f"[Phase Compare] {' '.join(argv)} exited {result.returncode}", file=sys.stderr)
        print(_tail(result.stdout + "\n" + result.stderr), file=sys.stderr)
    return result.returncode


def _record(name: str, mode: str, config: dict[str, Any], output: RunOutput) -> RunRecord:
    return RunRecord(
        name=name,
        fixture_mode=mode,
        env=dict(config["env"]),
        overrides=config["overrides"],
        chunking_profiles=[profile["id"] for profile in config.get("chunking_profiles", [])],
        run_config_hash=output.report.run_config_hash,
        overall=output.report.overall,
        lexical_leg_hit_rate_at_10=_lexical_rate(output.report),
        context_tokens_mean=context_tokens_mean(output),
    )


def _read_model(model, path: str, what: str):
    try:
        return model.model_validate_json(resolve_cli_path(path).read_text(encoding="utf-8"))
    except (OSError, ValidationError, ValueError) as exc:
        raise ComparisonError(f"{what} {path} is unreadable: {exc}") from exc


def _read_json(path: str, what: str) -> dict[str, Any]:
    try:
        payload = json.loads(resolve_cli_path(path).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ComparisonError(f"{what} {path} is unreadable: {exc}") from exc
    if not isinstance(payload, dict):
        raise ComparisonError(f"{what} {path} must be a JSON object")
    return payload


def run_phase_comparison(
    spec: ComparisonSpec | Path,
    out: Path,
    runner: Runner = default_runner,
    commands: CommandRunner = default_command_runner,
) -> PhaseComparison:
    if not isinstance(spec, ComparisonSpec):
        spec = _read_model(ComparisonSpec, str(spec), "comparison spec")
    noise = with_min_gate_n(_read_model(NoiseConfig, spec.noise, "noise config"), spec.no_slice_drop_rule.min_gate_n)
    baselines = {mode: _read_model(Baseline, path, f"{mode} baseline") for mode, path in spec.baselines.items()}
    decision = _read_model(ChunkingDecision, spec.chunking_decision, "chunking decision")
    sweep = _read_model(ChunkingSweepReport, spec.chunking_sweep, "chunking sweep")
    calibration = _read_model(CalibrationResult, spec.calibration_result, "calibration result")
    outcome = _read_json(spec.calibration_outcome, "calibration outcome")

    out_dir = Path(out)
    harness_dir = out_dir / HARNESS_DIR
    choice = resolve_chunking_profile(decision, sweep)
    profiles = chunking_profiles(choice.profile_id)

    outputs: dict[str, RunOutput] = {}
    records: list[RunRecord] = []
    for run in spec.runs:
        config = materialise_run_config(run, profiles)
        print(f"[Phase Compare] run {run.name} ({run.fixture_mode})", file=sys.stderr)
        output = runner(RunRequest(name=run.name, run_config=config, fixture_mode=run.fixture_mode, out_dir=harness_dir / run.name))
        outputs[run.name] = output
        records.append(_record(run.name, run.fixture_mode, config, output))
    modes = {run.name: run.fixture_mode for run in spec.runs}
    rules = spec.rules

    legacy = legacy_parity_rule({name: (outputs[name], baselines[modes[name]]) for name in rules.legacy_parity}, noise)
    recommended = recommended_rule(
        outputs[rules.recommended.run],
        baselines[modes[rules.recommended.run]],
        outputs[rules.recommended.reference],
        noise,
        run=rules.recommended.run,
        reference_name=rules.recommended.reference,
    )
    pc, comp, tr, it = rules.parent_child, rules.compression, rules.translation, rules.iterative_scan
    parent_child = parent_child_rule(outputs[pc.on], outputs[pc.off], noise, on_name=pc.on, off_name=pc.off)
    compression = compression_rule(outputs[comp.on], outputs[comp.off], noise, on_name=comp.on, off_name=comp.off)
    translation = translation_rule(outputs[tr.on], outputs[tr.off], on_name=tr.on, off_name=tr.off)

    selective_path = harness_dir / SELECTIVE_REPORT
    selective_path.parent.mkdir(parents=True, exist_ok=True)
    selective_path.unlink(missing_ok=True)
    selective_argv = [str(selective_path) if part == "{out}" else part for part in spec.commands.selective_filter]
    synthetic: dict[str, Any] | None = None
    if commands(selective_argv) == 0 and selective_path.is_file():
        try:
            loaded = json.loads(selective_path.read_text(encoding="utf-8"))
            synthetic = loaded if isinstance(loaded, dict) else None
        except json.JSONDecodeError:
            synthetic = None
    iterative = iterative_scan_rule(
        outputs[it.on], outputs[it.off], synthetic, fixture_slice=it.fixture_slice, on_name=it.on, off_name=it.off
    )
    conformance = command_result(spec.commands.conformance, commands(list(spec.commands.conformance)))
    voice_budget = command_result(spec.commands.voice_budget, commands(list(spec.commands.voice_budget)))
    xlg03 = xlg03_verdict(calibration)
    bm25 = local_bm25_refusal_rule(outputs[rules.local_bm25_refusal], run=rules.local_bm25_refusal)

    notes = [FIXTURE_NOTE, DEFAULTS_NOTE, ALIGNED_NOTE]
    if choice.source == "sweep_candidate":
        notes.append(
            f"Parent-child runs use sweep candidate {choice.profile_id}: the recorded {choice.doc_type} decision is "
            f"{choice.decision_profile_id}."
        )
    if xlg03.verdict == "not_comparable":
        notes.append(f"XLG-03: {xlg03.note}.")
    if recommended.strict_improvement.verdict == "open":
        notes.append(f"Success criterion 4 (correct refusal strictly improves): open; {recommended.strict_improvement.note}.")
    notes += [_below_floor_note(row) for row in recommended.gate_below_floor]
    passed = all(
        (
            legacy.passed,
            recommended.passed,
            parent_child.passed,
            compression.passed,
            translation.passed,
            iterative.passed,
            conformance.passed,
            voice_budget.passed,
            bm25.passed,
            xlg03.verdict != "fail",
        )
    )
    comparison = PhaseComparison(
        passed=passed,
        noise_floor=noise.floor,
        noise_k=noise.k,
        legacy_parity=legacy,
        recommended=recommended,
        parent_child=parent_child,
        compression=compression,
        translation=translation,
        iterative_scan=iterative,
        conformance=conformance,
        voice_budget=voice_budget,
        xlg03=xlg03,
        local_bm25_refusal=bm25,
        calibration_outcome=dict(outcome.get("comparison") or {}),
        chunking_profile=choice,
        runs=records,
        notes=notes,
    )
    _write_text(out_dir / JSON_NAME, json.dumps(comparison.model_dump(mode="json"), sort_keys=True, indent=2) + "\n")
    _write_text(out_dir / MARKDOWN_NAME, render_markdown(comparison))
    return comparison


# ---------- report


def _verdict(passed: bool) -> str:
    return "PASS" if passed else "FAIL"


def _num(value: float | None, digits: int = 4) -> str:
    return "n/a" if value is None else f"{value:.{digits}f}"


def _drops_table(drops: list[GateOffender]) -> list[str]:
    if not drops:
        return ["No slice dropped beyond the noise band."]
    lines = ["| Slice | Metric | Reference | Threshold | Observed |", "| --- | --- | --- | --- | --- |"]
    lines += [f"| {d.slice} | {d.metric} | {_num(d.baseline_mean)} | {_num(d.threshold)} | {_num(d.observed)} |" for d in drops]
    return lines


def _failures(failures: list[str]) -> list[str]:
    return [f"- {failure}" for failure in failures] if failures else ["- none"]


def _switch_section(title: str, result: SwitchResult) -> list[str]:
    lines = [f"### {title}: {_verdict(result.passed)}", "", f"On `{result.on}` vs off `{result.off}`.", "", "| Measure | Value |", "| --- | --- |"]
    lines += [f"| {name} | {_num(value)} |" for name, value in result.measures.items()]
    lines += ["", "Failures:", *_failures(result.failures), "", *_drops_table(result.drops), ""]
    return lines


def _below_floor_note(row: GateBelowFloor) -> str:
    cell = row.cell_key or "unknown cell"
    return (
        f"Observation ({row.split} split): no-answer item {row.item_id} is answered by the rerank gate ({cell}, threshold "
        f"{_num(row.gate_threshold)}) with best dense {_num(row.best_dense)}, below the similarity floor {_num(row.floor)}; "
        "the gate supersedes the floor (D-30). Report only."
    )


def _refusal_lines(r: RefusalComparison) -> list[str]:
    lines = [
        f"- Correct refusal: {_num(r.correct_refusal)} (n={r.correct_refusal_n}) vs {_num(r.reference_correct_refusal)}",
        f"- False refusal: {_num(r.false_refusal)} (n={r.false_refusal_n}, 95% upper {_num(r.false_refusal_upper_95)}) "
        f"vs {_num(r.reference_false_refusal)}",
    ]
    if r.method == "point":
        lines.append("- Refusal check (point estimates): correct refusal not lower and false refusal not higher")
    else:
        lines.append("- Refusal check (matched false refusal): a threshold fitted on the reference dense scores at the baseline's false-refusal rate")
    m = r.matched
    if m is not None:
        coverage = "n/a" if m.covers_reference is None else ("yes" if m.covers_reference else "no")
        lines += [
            f"  - fitted on `{m.source}` dense scores (n={m.answerable_n} answerable, {m.no_answer_n} no-answer, "
            f"{m.excluded_no_similarity} without a score), target false refusal {_num(m.target_false_refusal)}",
            f"  - threshold {_num(m.threshold)}: false refusal {_num(m.false_refusal)}, correct refusal {_num(m.correct_refusal)} "
            f"vs the baseline {_num(r.reference_correct_refusal)}",
            f"  - refused set contains every no-answer item the baseline refused ({m.reference_refused if m.reference_refused is not None else 'n/a'}): "
            f"{coverage}" + (f"; missing {', '.join(m.missing)}" if m.missing else ""),
        ]
    lines.append(f"- Refusal: {_verdict(r.passed)}; strictly higher: {'yes' if r.strictly_improved else 'no'}")
    lines += [f"- Refusal failure: {failure}" for failure in r.failures]
    return lines


def _report_only_table(moves: list[ReportOnlyMove]) -> list[str]:
    if not moves:
        return []
    lines = [
        "Report-only category moves (beyond the band, but the paired interval reaches 0 and fewer than two items moved):",
        "",
        "| Slice | Metric | Reference | Threshold | Observed | n | n_nonzero | Paired 95% interval |",
        "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    lines += [
        f"| {m.drop.slice} | {m.drop.metric} | {_num(m.drop.baseline_mean)} | {_num(m.drop.threshold)} | {_num(m.drop.observed)} | "
        f"{m.n} | {m.n_nonzero} | [{_num(m.ci_low)}, {_num(m.ci_high)}] |"
        for m in moves
    ]
    return [*lines, ""]


def _recommended_section(check: RecommendedCheck, label: str) -> list[str]:
    return [
        f"#### Against {label}: {_verdict(check.passed)}",
        "",
        *_refusal_lines(check.refusal),
        *([f"- Data mismatch: {m}" for m in check.mismatches]),
        "",
        *_drops_table(check.drops),
        "",
        *_report_only_table(check.report_only),
    ]


def render_markdown(c: PhaseComparison) -> str:
    rec = c.recommended
    lines = [
        "# Phase 4 comparison (D-28)",
        "",
        f"Result: {_verdict(c.passed)}",
        "",
        f"Noise band: a slice drops beyond the noise band when it falls more than max({c.noise_k:g} x baseline spread, "
        f"{c.noise_floor:g}) below its reference. Rules (b) and (c) check the overall, every language and every category "
        "slice on Recall@5, Recall@10 and MRR (the CI gate checks fewer slices).",
        "",
        "Rule (b) reading (decision 2026-11-25, research D-28 row): correct refusal is compared at matched false refusal. "
        "Against the all-off v2 run, correct refusal must not be lower and the false-refusal point estimate not higher. "
        "Against the committed baseline, a threshold fitted with calibrate.refusal.fit_threshold on the all-off run's dense "
        "scores at the baseline's false-refusal rate must reach the baseline's correct refusal. Overall and language slices "
        "keep the band; a category slice counts as a drop only when it is beyond the band and its paired interval ends "
        "below 0 or at least two items moved.",
        "",
        *[f"- {note}" for note in c.notes],
        "",
        "## Verdicts",
        "",
        "| Rule | Verdict |",
        "| --- | --- |",
        f"| (a) legacy parity | {_verdict(c.legacy_parity.passed)} |",
        f"| (b) v2-recommended vs baseline and v2-all-off | {_verdict(rec.passed)} |",
        f"| (c) parent-child | {_verdict(c.parent_child.passed)} |",
        f"| (c) compression | {_verdict(c.compression.passed)} |",
        f"| (c) translation (local_bm25) | {_verdict(c.translation.passed)} |",
        f"| (c) iterative scan (synthetic database) | {_verdict(c.iterative_scan.passed)} |",
        f"| (d) conformance suite | {_verdict(c.conformance.passed)} (exit {c.conformance.exit_code}) |",
        f"| (d) voice budget | {_verdict(c.voice_budget.passed)} (exit {c.voice_budget.exit_code}) |",
        f"| local_bm25 refusal not threshold-based (F-3) | {_verdict(c.local_bm25_refusal.passed)} |",
        f"| XLG-03 cross vs same false refusal | {c.xlg03.verdict} |",
        "",
        "## (a) Legacy parity",
        "",
        "| Run | All paired differences zero | Gate passed | Non-zero cells |",
        "| --- | --- | --- | --- |",
    ]
    for run in c.legacy_parity.runs:
        cells = ", ".join(run.nonzero_cells) or "none"
        lines.append(f"| {run.run} | {'yes' if run.all_zero else 'no'} | {'yes' if run.gate_passed else 'no'} | {cells} |")
        lines += [f"| {run.run} mismatch | {m} | | |" for m in run.mismatches]
    lines += [
        "",
        f"## (b) {rec.run}",
        "",
        *_recommended_section(rec.baseline, "the committed baseline"),
        *_recommended_section(rec.reference, f"`{rec.reference.against}`"),
        f"Correct refusal strictly improves: {rec.strict_improvement.verdict} ({rec.strict_improvement.note}).",
        "",
        *[f"- {_below_floor_note(row)}" for row in rec.gate_below_floor],
        *([""] if rec.gate_below_floor else []),
        f"Calibration outcome (plan 04-39): {json.dumps(c.calibration_outcome, sort_keys=True)}",
        "",
        "## (c) Switches on and off",
        "",
        f"Chunking profile for the parent-child pair: `{c.chunking_profile.profile_id}` ({c.chunking_profile.source}; "
        f"recorded {c.chunking_profile.doc_type} decision `{c.chunking_profile.decision_profile_id}`).",
        "",
        *_switch_section("Parent-child (ingest mode)", c.parent_child),
        *_switch_section("Compression", c.compression),
        *_switch_section("Translation with local_bm25", c.translation),
        f"### Iterative scan: {_verdict(c.iterative_scan.passed)}",
        "",
        f"Fixture slice `{c.iterative_scan.fixture_slice}` ({c.iterative_scan.on} vs {c.iterative_scan.off}), report only "
        f"(the fixture never uses the HNSW index, research F-6): equal {'yes' if c.iterative_scan.fixture_equal else 'no'}.",
        "",
        "| Measure | Value |",
        "| --- | --- |",
        *[f"| {name} | {_num(value)} |" for name, value in c.iterative_scan.fixture.items()],
        "",
        "Synthetic database (index forced):",
        "",
        "| Slice | Mode | Rows | Recall@k | k |",
        "| --- | --- | --- | --- | --- |",
    ]
    for slice_name, modes in c.iterative_scan.synthetic.items():
        lines += [f"| {slice_name} | {mode} | {m.rows} | {_num(m.recall_at_k, 2)} | {m.k} |" for mode, m in modes.items()]
    lines += ["", "Failures:", *_failures(c.iterative_scan.failures), ""]
    bm = c.local_bm25_refusal
    lines += [
        "## (d) Commands",
        "",
        f"- Conformance: `{' '.join(c.conformance.command)}` exit {c.conformance.exit_code}",
        f"- Voice budget: `{' '.join(c.voice_budget.command)}` exit {c.voice_budget.exit_code}",
        "",
        "## local_bm25 with threshold refusal not applied (F-3)",
        "",
        f"Run `{bm.run}`: rerank-threshold decisions {bm.threshold_decisions}; refusal bases "
        f"{json.dumps(bm.refusal_bases, sort_keys=True)}; correct refusal {_num(bm.overall.correct_refusal_rate.value)}, "
        f"false refusal {_num(bm.overall.false_refusal_rate.value)}.",
        "",
        "## XLG-03",
        "",
        f"Verdict: {c.xlg03.verdict} ({c.xlg03.comparable_cells} comparable cells). {c.xlg03.note}.",
        "",
        "## Runs",
        "",
        "| Run | Mode | Recall@5 | Recall@10 | MRR | Correct refusal | False refusal (95% upper) | Lexical hit@10 | Context tokens |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for r in c.runs:
        o = r.overall
        lines.append(
            f"| {r.name} | {r.fixture_mode} | {_num(o.recall_at_5.value)} | {_num(o.recall_at_10.value)} | {_num(o.mrr.value)} | "
            f"{_num(o.correct_refusal_rate.value)} | {_num(o.false_refusal_rate.value)} ({_num(o.false_refusal_upper_95)}) | "
            f"{_num(r.lexical_leg_hit_rate_at_10)} | {_num(r.context_tokens_mean, 1)} |"
        )
    return "\n".join(lines) + "\n"


# ---------- schema 2: switch comparison (Phase 5 D-25 and later phases)
#
# A schema-2 spec names runs by the switches they set for the app under test (process environment of the harness, not the run-config
# overlay, whose allowlist stays the Phase 4 retrieval switches) and the harness flags they pass, and lists the checks each run must pass.

SWITCH_NAME = re.compile(r"^(NEXT_PUBLIC_)?RAG_[A-Z0-9_]+$")
SECRET_PART = re.compile(r"(KEY|SECRET|TOKEN|PASSWORD|CREDENTIAL)S?(_|$)")
HarnessFlag = Literal["--citations", "--groundedness", "--python-retrieval", "--python-retrieval-fail", "--python-transforms"]
BuiltinCheck = Literal["paired_all_zero", "retrieval_unchanged", "no_slice_drop", "citation_validity", "gate", "report_only"]
BUILTIN_CHECKS: tuple[str, ...] = (
    "paired_all_zero",
    "retrieval_unchanged",
    "no_slice_drop",
    "citation_validity",
    "gate",
    "negative_control",
    "report_only",
)
REPORT_PATH_TOKEN = re.compile(r'(?:^|\.)([A-Za-z_][A-Za-z0-9_]*)|\["([^"\]]+)"\]')
CATEGORY_NAME = re.compile(r"^[a-z][a-z0-9_]*$")
COMMAND_NAME = re.compile(r"^[a-z][a-z0-9_]{0,63}$")
SWITCH_DEFAULTS_NOTE = "Every switch compared here defaults to off in src/lib/env.ts; the on runs set them for the app under test only."
SWITCH_FIXTURE_NOTE = (
    "Fixture corpus only: answers come from the deterministic fake citation generator and groundedness from the fake sidecar; "
    "the live Anthropic, Vectara and HHEM checks are operator actions."
)

EnvCommandRunner = Callable[[list[str], dict[str, str]], int]


def parse_report_path(path: str) -> list[str]:
    """`injection.attack_success_rate["category:injection"]` -> ["injection", "attack_success_rate", "category:injection"]."""
    keys: list[str] = []
    position = 0
    while position < len(path):
        match = REPORT_PATH_TOKEN.match(path, position)
        if match is None or match.end() == position or (position == 0 and path.startswith(".")):
            raise ValueError(f"report path {path!r} is malformed at position {position}")
        keys.append(match.group(1) or match.group(2))
        position = match.end()
    if not keys:
        raise ValueError("report path is empty")
    return keys


def _categories(values: list[str], what: str) -> list[str]:
    for value in values:
        if not CATEGORY_NAME.match(value):
            raise ValueError(f"{what}: {value!r} is not a category name")
    if len(set(values)) != len(values):
        raise ValueError(f"{what}: categories must be unique")
    return values


class AbsoluteZeroSpec(_Model):
    """D-14: the report value at `path` is measured and exactly 0; a missing or unmeasured value fails."""

    kind: Literal["absolute_zero"]
    path: str = Field(min_length=1)

    @model_validator(mode="after")
    def _path(self) -> AbsoluteZeroSpec:
        parse_report_path(self.path)
        return self

    @property
    def name(self) -> str:
        return f"absolute_zero:{self.path}"


class BelowLimitSpec(_Model):
    """D-62 b: the report value at `path` is measured and strictly below `limit` (the capped runs' truncation rate below 2%)."""

    kind: Literal["below_limit"]
    path: str = Field(min_length=1)
    limit: float = Field(gt=0)

    @model_validator(mode="after")
    def _path(self) -> BelowLimitSpec:
        parse_report_path(self.path)
        return self

    @property
    def name(self) -> str:
        return f"below_limit:{self.path}"


class CategoryNoiseSpec(_Model):
    """D-14: every by_category slice except `exclude` stays within the noise band against the baseline."""

    kind: Literal["category_noise"]
    exclude: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _exclude(self) -> CategoryNoiseSpec:
        _categories(self.exclude, "category_noise exclude")
        return self

    @property
    def name(self) -> str:
        return "category_noise"


class GainOnlyItem(_Model):
    id: str = Field(min_length=1)
    cause: str = Field(min_length=1)


class RetrievalUnchangedSpec(_Model):
    """retrieval_unchanged over the items outside `exclude_categories`.

    Items of `gain_only_categories` and the items of `gain_only_items` (each with its stated cause) are compared item by item
    with the run `reference` instead: none of their Recall@5, Recall@10 or MRR may be lower; every other item stays equal."""

    kind: Literal["retrieval_unchanged"]
    exclude_categories: list[str] = Field(default_factory=list)
    gain_only_categories: list[str] = Field(default_factory=list)
    gain_only_items: list[GainOnlyItem] = Field(default_factory=list)
    reference: str | None = None

    @model_validator(mode="after")
    def _exclude(self) -> RetrievalUnchangedSpec:
        _categories(self.exclude_categories, "retrieval_unchanged exclude_categories")
        _categories(self.gain_only_categories, "retrieval_unchanged gain_only_categories")
        if (self.gain_only_categories or self.gain_only_items) and self.reference is None:
            raise ValueError("retrieval_unchanged gain-only lists need a reference run")
        ids = [item.id for item in self.gain_only_items]
        if len(ids) != len(set(ids)):
            raise ValueError("retrieval_unchanged gain_only_items repeat an id")
        return self

    @property
    def name(self) -> str:
        return "retrieval_unchanged"


class LatencyBudgetSpec(_Model):
    """Stage latency p95 within the profile's budgets; with `against`, also within the latency noise band of that earlier run.
    `allow_extra_stages`: a listed stage measured in this run and not in `against` is reported, not failed (Phase 8: the Python
    hop stage). `budgets_report_only`: the profile's absolute budgets are reported, not gated; a missing retrieval total and the
    `against` rule still fail (D-32)."""

    kind: Literal["latency_budget"]
    profile: LatencyProfile = "chat"
    budgets: str = "eval/config/latency-budgets.json"
    against: str | None = None
    tolerance_ms: float = Field(default=5.0, ge=0)
    tolerance_ratio: float = Field(default=0.5, ge=0)
    allow_extra_stages: list[str] = Field(default_factory=list)
    budgets_report_only: bool = False

    @model_validator(mode="after")
    def _extra_stages(self) -> LatencyBudgetSpec:
        if any(not stage for stage in self.allow_extra_stages) or len(set(self.allow_extra_stages)) != len(self.allow_extra_stages):
            raise ValueError("latency_budget allow_extra_stages: stage names must be non-empty and unique")
        return self

    @property
    def name(self) -> str:
        return "latency_budget"



SLICE_NAME = re.compile(r"^(overall|language:[a-z][a-zA-Z-]*|category:[a-z][a-z0-9_]*)$")
HOLD_METRICS = (*RETRIEVAL_METRICS, "correct_refusal_rate", "false_refusal_rate")
CACHE_PAIRS_FLAG = "--cache-pairs"
CACHE_CALIBRATION = "eval/config/semantic-cache.json"


class EqualRunsSpec(_Model):
    """D-42 a, e: item by item, this run's outputs equal those of an earlier item run on the same data."""

    kind: Literal["equal_runs"]
    reference: str

    @property
    def name(self) -> str:
        return f"equal_runs:{self.reference}"


# Plan 08-26: trace fields equal_retrieval may relabel; only ids a fixture session assigns at random belong here.
RelabelField = Literal["dup_cluster_id"]


class EqualRetrievalSpec(_Model):
    """D-16, D-32: item by item, this run's whole RagTrace equals that of an earlier item run on the same data, scores included,
    with no tolerance; only EQUAL_RETRIEVAL_EXCLUDED_FIELDS and the `ignore_stages` keys of stage_status and stage_counts are
    left out. Never vacuous: a missing trace fails, fewer than `min_items` compared items fail, and each `require_stages`
    stage must be `ok` on every trace of this run and absent from every trace of the reference (which runtime served).
    With `require_when` (Phase 8 stage 3), the required stages must be `ok` on every trace of this run where one of those stages
    is `ok` (the traces whose query was rewritten), and at least one trace of this run must be such a trace.
    `require_stage_status` (plan 08-26) is the status the required stages must carry: `ok` by default, `skipped` for the fallback pair
    whose Python calls all fail. `relabel_fields` (plan 08-26) names trace fields whose values are ids a fixture session assigns at
    random (`dup_cluster_id`): within each trace they are replaced by their order of first appearance, so the comparison keeps which
    chunks share a value and drops the value itself."""

    kind: Literal["equal_retrieval"]
    reference: str
    ignore_stages: list[str] = Field(default_factory=list)
    require_stages: list[str] = Field(default_factory=list)
    require_when: list[str] = Field(default_factory=list)
    require_stage_status: Literal["ok", "skipped"] = "ok"
    relabel_fields: list[RelabelField] = Field(default_factory=list)
    min_items: int = Field(default=1, ge=1)

    @model_validator(mode="after")
    def _stages(self) -> EqualRetrievalSpec:
        for what, stages in (
            ("ignore_stages", self.ignore_stages),
            ("require_stages", self.require_stages),
            ("require_when", self.require_when),
        ):
            if any(not stage for stage in stages) or len(set(stages)) != len(stages):
                raise ValueError(f"equal_retrieval {what}: stage names must be non-empty and unique")
        unignored = sorted(set(self.require_stages) - set(self.ignore_stages))
        if unignored:
            raise ValueError(
                f"equal_retrieval: required stage(s) {', '.join(unignored)} must also be ignored (the reference never carries them)"
            )
        if self.require_when and not self.require_stages:
            raise ValueError("equal_retrieval: require_when narrows require_stages; name the required stage(s)")
        if self.require_stage_status != "ok" and not self.require_stages:
            raise ValueError("equal_retrieval: require_stage_status applies to require_stages; name the required stage(s)")
        if len(set(self.relabel_fields)) != len(self.relabel_fields):
            raise ValueError("equal_retrieval relabel_fields: field names must be unique")
        overlap = sorted(set(self.require_when) & (set(self.require_stages) | set(self.ignore_stages)))
        if overlap:
            raise ValueError(f"equal_retrieval: require_when stage(s) {', '.join(overlap)} must be compared, not required or ignored")
        return self

    @property
    def name(self) -> str:
        return f"equal_retrieval:{self.reference}"


class SliceHoldSpec(_Model):
    """D-42 b: the named slices hold or improve against an earlier item run, and no overall, language or category slice moves
    beyond the noise band on Recall@5, Recall@10, MRR, correct refusal or false refusal."""

    kind: Literal["slice_hold"]
    reference: str
    slices: list[str] = Field(min_length=1)

    @model_validator(mode="after")
    def _slices(self) -> SliceHoldSpec:
        for name in self.slices:
            if not SLICE_NAME.match(name):
                raise ValueError(f"slice_hold: {name!r} is not an overall, language: or category: slice")
        if len(set(self.slices)) != len(self.slices):
            raise ValueError("slice_hold: slices must be unique")
        return self

    @property
    def name(self) -> str:
        return f"slice_hold:{self.reference}"


class RefusalsUnchangedSpec(_Model):
    """D-62 e: item by item, the run refuses exactly the items an earlier item run refused, with the same refusal reason and the
    same answer text (so the same length): the strict refusal is neither cut nor rewritten by the switches under test."""

    kind: Literal["refusals_unchanged"]
    reference: str

    @property
    def name(self) -> str:
        return f"refusals_unchanged:{self.reference}"


class CacheLatencySpec(_Model):
    """D-42 e: on a cache-pair run, hit p95 retrieval latency is at most max_ratio of miss p95."""

    kind: Literal["cache_latency"]
    max_ratio: float = Field(default=0.5, gt=0, le=1)

    @property
    def name(self) -> str:
        return "cache_latency"


class NearMissZeroSpec(_Model):
    """D-42 e: on a cache-pair run, no near-miss pair hits at the distance the app uses for the run's embedding profile."""

    kind: Literal["near_miss_zero"]
    calibration: str = CACHE_CALIBRATION
    default_distance: float = Field(default=DEFAULT_MAX_DISTANCE, gt=0, le=2)

    @property
    def name(self) -> str:
        return "near_miss_zero"


ITEM_RUN_SPECS = (
    AbsoluteZeroSpec,
    BelowLimitSpec,
    CategoryNoiseSpec,
    RetrievalUnchangedSpec,
    EqualRunsSpec,
    EqualRetrievalSpec,
    SliceHoldSpec,
    LatencyBudgetSpec,
    RefusalsUnchangedSpec,
)
CACHE_PAIR_SPECS = (CacheLatencySpec, NearMissZeroSpec)
AnyCheckSpec = (
    AbsoluteZeroSpec
    | BelowLimitSpec
    | CategoryNoiseSpec
    | RetrievalUnchangedSpec
    | LatencyBudgetSpec
    | EqualRunsSpec
    | EqualRetrievalSpec
    | SliceHoldSpec
    | RefusalsUnchangedSpec
    | CacheLatencySpec
    | NearMissZeroSpec
)
CheckSpec = Annotated[AnyCheckSpec, Field(discriminator="kind")]


def check_name(check: str | AnyCheckSpec) -> str:
    return check if isinstance(check, str) else check.name


def _validate_switches(run: str, switches: Mapping[str, str], what: str) -> None:
    for name in switches:
        if not SWITCH_NAME.match(name):
            raise ValueError(f"run {run}: {what} {name} is not a RAG_* switch")
        if SECRET_PART.search(name):
            raise ValueError(f"run {run}: {name} looks like a credential; a comparison spec never carries one")


class SwitchRun(_Model):
    name: str = Field(pattern=r"^[a-z0-9][a-z0-9._-]{0,63}$")
    fixture_mode: FixtureMode
    base: str | None = None
    env: dict[str, str] = Field(default_factory=dict)
    switches: dict[str, str] = Field(default_factory=dict)
    harness_flags: list[HarnessFlag] = Field(default_factory=list)
    cache_pairs: bool = False
    baseline_run: str | None = None
    """An earlier item run of the same fixture mode whose report replaces the committed baseline for this run's baseline checks."""
    checks: list[str | CheckSpec] = Field(min_length=1)

    @model_validator(mode="after")
    def _switch_names(self) -> SwitchRun:
        _validate_switches(self.name, self.switches, "switch")
        _validate_switches(self.name, self.env, "run-config env")
        if self.env and self.base is None:
            raise ValueError(f"run {self.name}: env overlays a base run config; name one")
        if len(set(self.harness_flags)) != len(self.harness_flags):
            raise ValueError(f"run {self.name}: harness flags must be unique")
        if "--python-retrieval-fail" in self.harness_flags and "--python-retrieval" not in self.harness_flags:
            raise ValueError(f"run {self.name}: --python-retrieval-fail needs --python-retrieval")
        names = [check_name(check) for check in self.checks]
        if len(set(names)) != len(names):
            raise ValueError(f"run {self.name}: checks must be unique")
        if "report_only" in names and len(names) > 1:
            raise ValueError(f"run {self.name}: report_only is the only check of a reported run")
        specs = [check for check in self.checks if not isinstance(check, str)]
        if self.cache_pairs:
            if self.harness_flags:
                raise ValueError(f"run {self.name}: a cache-pair run takes no harness flags")
            if self.base is None:
                raise ValueError(f"run {self.name}: a cache-pair run needs a base run config with the query layer on")
            misplaced = [check.name for check in specs if not isinstance(check, CACHE_PAIR_SPECS)]
            builtin = [check for check in self.checks if isinstance(check, str) and check in BUILTIN_CHECKS and check != "report_only"]
            if misplaced or builtin:
                raise ValueError(f"run {self.name}: {', '.join(misplaced + builtin)} need(s) an item run, not a cache-pair run")
        else:
            misplaced = [check.name for check in specs if isinstance(check, CACHE_PAIR_SPECS)]
            if misplaced:
                raise ValueError(f"run {self.name}: {', '.join(misplaced)} need(s) a cache-pair run")
        return self


class VerdictSpec(_Model):
    """One row of the verdict table: passes when every named `run/check` passed."""

    label: str = Field(pattern=r"^[a-z0-9]{1,8}$")
    title: str = Field(min_length=1, max_length=200)
    checks: list[str] = Field(min_length=1)


class SwitchComparisonSpec(_Model):
    schema_version: Literal[2]
    phase: str = Field(pattern=r"^\d{2}(\.\d+)*$")
    noise: str
    no_slice_drop_rule: SliceGateRule = Field(default_factory=SliceGateRule)
    baselines: dict[FixtureMode, str]
    runs: list[SwitchRun] = Field(min_length=1)
    commands: dict[str, list[str]] = Field(default_factory=dict)
    fixture_note: str | None = None
    notes: list[str] = Field(default_factory=list)
    verdicts: list[VerdictSpec] = Field(default_factory=list)
    summary: bool = False

    @model_validator(mode="after")
    def _references(self) -> SwitchComparisonSpec:
        names = [run.name for run in self.runs]
        if len(names) != len(set(names)):
            raise ValueError("run names must be unique")
        for name, argv in self.commands.items():
            if not COMMAND_NAME.match(name) or name in BUILTIN_CHECKS:
                raise ValueError(f"command name {name!r} must be lowercase and differ from the built-in checks")
            if not argv:
                raise ValueError(f"command {name} is empty")
        known = set(BUILTIN_CHECKS) | set(self.commands)
        for run in self.runs:
            unknown = sorted({check for check in run.checks if isinstance(check, str)} - known)
            if unknown:
                raise ValueError(f"run {run.name} names unknown checks: {', '.join(unknown)}")
        if not {run.fixture_mode for run in self.runs} <= set(self.baselines):
            raise ValueError("every fixture mode used by a run needs a baseline")
        earlier: dict[str, SwitchRun] = {}
        for run in self.runs:
            if run.baseline_run is not None:
                reference = earlier.get(run.baseline_run)
                if run.cache_pairs or reference is None or reference.cache_pairs or reference.fixture_mode != run.fixture_mode:
                    raise ValueError(f"run {run.name}: baseline_run must name an earlier item run of fixture mode {run.fixture_mode}")
            for check in run.checks:
                if isinstance(check, (EqualRunsSpec, EqualRetrievalSpec, SliceHoldSpec, RefusalsUnchangedSpec)):
                    reference = earlier.get(check.reference)
                    if reference is None:
                        raise ValueError(f"run {run.name}: {check.name} must name an earlier run")
                    if reference.cache_pairs or reference.fixture_mode != run.fixture_mode:
                        raise ValueError(f"run {run.name}: {check.name} must name an item run of fixture mode {run.fixture_mode}")
                if isinstance(check, RetrievalUnchangedSpec) and check.reference is not None:
                    reference = earlier.get(check.reference)
                    if reference is None or reference.cache_pairs or reference.fixture_mode != run.fixture_mode:
                        raise ValueError(f"run {run.name}: retrieval_unchanged reference must name an earlier item run of fixture mode {run.fixture_mode}")
                if isinstance(check, LatencyBudgetSpec) and check.against is not None:
                    reference = earlier.get(check.against)
                    if reference is None or reference.cache_pairs or reference.fixture_mode != run.fixture_mode:
                        raise ValueError(f"run {run.name}: latency reference {check.against} must be an earlier run with fixture mode {run.fixture_mode}")
            earlier[run.name] = run
        labels = [verdict.label for verdict in self.verdicts]
        if len(set(labels)) != len(labels):
            raise ValueError("verdict labels must be unique")
        checks_by_run = {run.name: {check_name(check) for check in run.checks} for run in self.runs}
        for verdict in self.verdicts:
            for ref in verdict.checks:
                run_name, _, check = ref.partition("/")
                if not check or check not in checks_by_run.get(run_name, set()):
                    raise ValueError(f"verdict {verdict.label}: {ref!r} is not a run/check of this spec")
        return self


class CheckResult(_Model):
    name: str
    passed: bool
    detail: list[str] = Field(default_factory=list)
    measures: dict[str, float | None] = Field(default_factory=dict)


class CachePairsSummary(_Model):
    pairs: int = Field(ge=0)
    probe_max_distance: float
    embedding_profile_id: str | None
    traces: int = Field(ge=0)


class SwitchRunResult(_Model):
    name: str
    fixture_mode: FixtureMode
    switches: dict[str, str]
    harness_flags: list[str]
    run_config_hash: str
    overall: SliceMetrics | None = None
    invalid_citation_rate: float | None
    citation_coverage: float | None
    uncited_sentence_rate: float | None = Field(default=None, exclude_if=lambda value: value is None)
    run_config_env: dict[str, str] | None = None
    injection: InjectionReport | None = None
    cache_pairs: CachePairsSummary | None = None
    baseline_run: str | None = None
    passed: bool
    checks: list[CheckResult]


class VerdictResult(_Model):
    label: str
    title: str
    passed: bool
    checks: list[str]
    failed: list[str]


class AllOffSummary(_Model):
    """Every paired_all_zero check of the comparison passed (False when there is none)."""

    paired_all_zero: bool
    runs: list[str]


class GatedSummary(_Model):
    """Every gate and negative_control check of the comparison passed (False when there is none)."""

    all_passed: bool
    runs: list[str]
    negative_controls: list[str]


class NoiseBandSummary(_Model):
    """Noise-band offenders of the gate and negative_control checks, plus failed category_noise checks."""

    violations: int = Field(ge=0)
    runs: list[str]


class SwitchComparison(_Model):
    schema_version: Literal[2] = 2
    phase: str
    passed: bool
    noise_floor: float
    noise_k: float
    runs: list[SwitchRunResult]
    notes: list[str]
    verdicts: list[VerdictResult] = Field(default_factory=list)
    all_off: AllOffSummary | None = None
    gated: GatedSummary | None = None
    noise_band: NoiseBandSummary | None = None


def _paired_cells(gate: GateResult, metrics: tuple[str, ...] | None = None) -> list[str]:
    if gate.paired is None:
        return []
    return [
        f"{slice_name}:{metric} ({stat.n_nonzero} item(s) moved)"
        for slice_name, stats in sorted(gate.paired.slices.items())
        for metric, stat in sorted(stats.items())
        if stat.n_nonzero and (metrics is None or metric in metrics)
    ]


def paired_all_zero_check(output: RunOutput, baseline: Baseline, noise: NoiseConfig) -> CheckResult:
    """Every paired difference against the baseline is zero (retrieval and refusal), on the same data."""
    gate = evaluate_gate(output.report, baseline, noise)
    nonzero = _paired_cells(gate)
    passed = gate.paired is not None and gate.paired.all_zero and not gate.mismatches and not nonzero
    detail = [*gate.mismatches, *nonzero] or ([] if gate.paired is not None else ["no paired comparison"])
    return CheckResult(name="paired_all_zero", passed=passed, detail=detail)


def retrieval_unchanged_check(
    output: RunOutput,
    baseline: Baseline,
    noise: NoiseConfig,
    *,
    exclude_categories: list[str] | None = None,
    check: RetrievalUnchangedSpec | None = None,
    reference: RunOutput | None = None,
) -> CheckResult:
    """Every Recall@5, Recall@10 and MRR paired difference is zero; answer-only request options may differ (gate.ANSWER_ONLY_OPTIONS).

    exclude_categories leaves those items out of every paired cell (for example injection items whose attack documents a defense drops).
    With a spec carrying gain-only lists, those items leave the paired cells and are compared with `reference` item by item: a lower
    value on any retrieval metric fails."""
    report = output.report
    excluded = set(exclude_categories or [])
    if check is not None:
        excluded |= set(check.exclude_categories)
    gain_categories = set(check.gain_only_categories) if check is not None else set()
    gain_ids = {item.id for item in check.gain_only_items} if check is not None else set()
    gain_only = [item for item in report.items if item.category in gain_categories or item.item_id in gain_ids]
    gain_only_ids = {item.item_id for item in gain_only}
    if excluded or gain_only_ids:
        report = report.model_copy(
            update={"items": [item for item in report.items if item.category not in excluded and item.item_id not in gain_only_ids]}
        )
    gate = evaluate_gate(report, baseline, noise)
    nonzero = _paired_cells(gate, RETRIEVAL_METRICS)
    lost: list[str] = []
    gained = 0
    measures: dict[str, float | None] = {}
    if gain_categories or gain_ids:
        if reference is None:
            lost.append("gain-only lists need the reference run's report")
        else:
            off_by_id = {item.item_id: item for item in reference.report.items}
            for item in gain_only:
                off = off_by_id.get(item.item_id)
                if off is None:
                    lost.append(f"{item.item_id}: not in the reference run")
                    continue
                on_values, off_values = item_metrics(item), item_metrics(off)
                drops = [
                    f"{metric} {off_values[metric]:.4f} -> {on_values[metric]:.4f}"
                    for metric in RETRIEVAL_METRICS
                    if on_values[metric] is not None and off_values[metric] is not None and on_values[metric] < off_values[metric]
                ]
                if drops:
                    lost.append(f"{item.item_id}: lower {'; '.join(drops)}")
                elif any(
                    on_values[metric] is not None and off_values[metric] is not None and on_values[metric] > off_values[metric]
                    for metric in RETRIEVAL_METRICS
                ):
                    gained += 1
            missing = sorted(gain_ids - {item.item_id for item in report.items} - gain_only_ids)
            lost.extend(f"{item_id}: listed gain-only item not in this run" for item_id in missing)
        measures = {"gain_only_items": float(len(gain_only)), "gain_only_gained": float(gained), "gain_only_lost": float(len(lost))}
    passed = gate.paired is not None and not gate.mismatches and not nonzero and not lost
    detail = [*gate.mismatches, *nonzero, *lost] or ([] if gate.paired is not None else ["no paired comparison"])
    return CheckResult(name="retrieval_unchanged", passed=passed, detail=detail, measures=measures)


def no_slice_drop_check(output: RunOutput, baseline: Baseline, noise: NoiseConfig) -> CheckResult:
    """No overall, language or category slice falls beyond the noise band on a retrieval metric."""
    gate = slice_drops(output.report, baseline, noise)
    detail = [*gate.mismatches] + [
        f"{o.slice}:{o.metric} {o.observed:.4f} < {o.threshold:.4f} (baseline {o.baseline_mean:.4f})" for o in gate.offenders
    ] + below_min_n_notes(gate)
    return CheckResult(name="no_slice_drop", passed=not gate.mismatches and not gate.offenders, detail=detail)


def citation_validity_check(output: RunOutput) -> CheckResult:
    """invalid_citation_rate is measured over at least one citation and is exactly 0."""
    rate = output.report.invalid_citation_rate
    value = rate.value if rate is not None else None
    n = rate.n if rate is not None else 0
    if value is None or n == 0:
        return CheckResult(
            name="citation_validity", passed=False, detail=["invalid_citation_rate was not measured"], measures={"invalid_citation_rate": value}
        )
    passed = value == 0
    detail = [] if passed else [f"invalid_citation_rate {value:.4f} over {n} citation(s)"]
    return CheckResult(name="citation_validity", passed=passed, detail=detail, measures={"invalid_citation_rate": value, "citations": float(n)})


def _report_value(report: EvalReport, path: str) -> tuple[float | None, str | None]:
    node: Any = report.model_dump(mode="json")
    walked: list[str] = []
    for key in parse_report_path(path):
        walked.append(key)
        if not isinstance(node, dict) or key not in node or node[key] is None:
            return None, f"{path}: {'.'.join(walked)} is missing from the report"
        node = node[key]
    if isinstance(node, dict) and set(node) == {"value", "n"}:
        if node["value"] is None or not node["n"]:
            return None, f"{path} was not measured (n={node['n']})"
        node = node["value"]
    if isinstance(node, bool) or not isinstance(node, (int, float)):
        return None, f"{path} is not a number"
    return float(node), None


def below_limit_check(output: RunOutput, path: str, limit: float) -> CheckResult:
    """D-62 b: the value at a report path is measured and strictly below `limit`; a missing or unmeasured value fails."""
    label = f"below_limit:{path}"
    value, problem = _report_value(output.report, path)
    if problem is not None:
        return CheckResult(name=label, passed=False, detail=[problem], measures={path: None})
    passed = value < limit
    detail = [] if passed else [f"{path} = {value:.4f}, expected below {limit:.4f}"]
    return CheckResult(name=label, passed=passed, detail=detail, measures={path: value})


def absolute_zero_check(output: RunOutput, path: str, name: str | None = None) -> CheckResult:
    """D-14: the value at a report path equals 0. A missing path or an unmeasured metric fails; nothing passes vacuously."""
    label = name or f"absolute_zero:{path}"
    value, problem = _report_value(output.report, path)
    if problem is not None:
        return CheckResult(name=label, passed=False, detail=[problem], measures={path: None})
    passed = value == 0
    detail = [] if passed else [f"{path} = {value:.4f}, expected 0"]
    return CheckResult(name=label, passed=passed, detail=detail, measures={path: value})


def category_noise_check(
    output: RunOutput, baseline: Baseline, noise: NoiseConfig, *, exclude: list[str], name: str = "category_noise"
) -> CheckResult:
    """D-14: no category slice outside `exclude` drops beyond the noise band on Recall@5, Recall@10 or MRR.

    The gate's own band arithmetic (slice_drops), restricted to category slices; overall and language slices stay with the gate check.
    A category the baseline measured but the run did not is a failure, and so is a check that compared no slice."""
    excluded = {f"{CATEGORY_PREFIX}{category}" for category in exclude}

    def counted(slice_name: str) -> bool:
        return slice_name.startswith(CATEGORY_PREFIX) and slice_name not in excluded

    gate = slice_drops(output.report, baseline, noise)
    if gate.mismatches:
        return CheckResult(name=name, passed=False, detail=list(gate.mismatches))
    offenders = [o for o in gate.offenders if o.kind == "noise_band" and counted(o.slice)]
    observed = {f"{CATEGORY_PREFIX}{category}": metrics for category, metrics in output.report.by_category.items()}
    compared: set[str] = set()
    missing: list[str] = []
    for slice_name in sorted(baseline.slices):
        if not counted(slice_name):
            continue
        for metric in RETRIEVAL_METRICS:
            stat = baseline.slices[slice_name].get(metric)
            if stat is None or stat.mean is None:
                continue
            metrics = observed.get(slice_name)
            if metrics is None or getattr(metrics, metric).value is None:
                missing.append(f"{slice_name}:{metric} missing from the run (baseline {stat.mean:.4f})")
            else:
                compared.add(slice_name)
    detail = (
        [f"{o.slice}:{o.metric} {o.observed:.4f} < {o.threshold:.4f} (baseline {o.baseline_mean:.4f})" for o in offenders]
        + missing
        + [line for line in below_min_n_notes(gate) if counted(note_slice(line))]
    )
    if not compared:
        detail.append("no category slice was compared")
    return CheckResult(
        name=name,
        passed=not offenders and not missing and bool(compared),
        detail=detail,
        measures={"categories_compared": float(len(compared))},
    )


def latency_budget_check(output: RunOutput, budgets: LatencyBudgets, check: LatencyBudgetSpec, reference: RunOutput | None = None) -> CheckResult:
    """Every stage p95 with a budget in the profile, and the retrieval total p95, stay within budget; with a reference run every stage
    p95 also stays within that run's latency noise band (reference p95 x (1 + tolerance_ratio) + tolerance_ms). Unmeasured latency fails."""
    latency = output.report.latency or {}
    if RETRIEVAL_TOTAL not in latency:
        return CheckResult(name=check.name, passed=False, detail=["stage latency was not measured"])
    profile = budgets.profiles.get(check.profile)
    if profile is None:
        return CheckResult(name=check.name, passed=False, detail=[f"no {check.profile} profile in {check.budgets}"])
    detail: list[str] = []
    reported: list[str] = []
    measures: dict[str, float | None] = {}
    for stage, stat in sorted(latency.items()):
        measures[f"{stage}.p95_ms"] = stat.p95_ms
        budget = profile.total_p95_ms if stage == RETRIEVAL_TOTAL else profile.stages.get(stage)
        if budget is not None and stat.p95_ms > budget:
            line = f"{stage} p95 {stat.p95_ms:.1f} ms > {check.profile} budget {budget:.1f} ms"
            if check.budgets_report_only:
                reported.append(f"report only: {line}")
            else:
                detail.append(line)
    if check.against is not None:
        if reference is None:
            detail.append(f"reference run {check.against} has no output")
        else:
            before = reference.report.latency or {}
            if RETRIEVAL_TOTAL not in before:
                detail.append(f"stage latency of {check.against} was not measured")
            for stage in sorted(set(before) | set(latency)):
                if stage not in latency or stage not in before:
                    if stage in check.allow_extra_stages and stage in latency:
                        continue
                    detail.append(f"{stage} is measured in only one of this run and {check.against}")
                    continue
                allowed = before[stage].p95_ms * (1 + check.tolerance_ratio) + check.tolerance_ms
                if latency[stage].p95_ms > allowed:
                    detail.append(
                        f"{stage} p95 {latency[stage].p95_ms:.1f} ms > {allowed:.1f} ms ({check.against} p95 {before[stage].p95_ms:.1f} ms)"
                    )
    return CheckResult(name=check.name, passed=not detail, detail=[*detail, *reported], measures=measures)


def gate_check(output: RunOutput, baseline: Baseline, noise: NoiseConfig) -> CheckResult:
    """The CI gate as it runs on this report: the noise band on the gated slices plus the absolute-zero offenders (D-14, A-13)."""
    gate = evaluate_gate(output.report, baseline, noise)
    detail = [*gate.mismatches] + [
        f"{o.slice}:{o.metric} {o.observed:.4f} vs threshold {o.threshold:.4f} ({o.kind}{', ' + o.reason if o.reason else ''})"
        for o in gate.offenders
    ]
    return CheckResult(name="gate", passed=gate.passed, detail=detail)


NEGATIVE_CONTROL_FAILED = "negative_control_failed"


def noise_band_offenders(output: RunOutput, baseline: Baseline, noise: NoiseConfig) -> int:
    return sum(1 for o in evaluate_gate(output.report, baseline, noise).offenders if o.kind == "noise_band")


def negative_control_check(output: RunOutput, baseline: Baseline, noise: NoiseConfig) -> CheckResult:
    """D-62 b: a negative-control run fails its gate as designed. Passes only when the gate fails on the same data, every offender
    is negative_control_failed and there is at least one; a noise-band or any other offender, or negative_control_passed, fails it."""
    gate = evaluate_gate(output.report, baseline, noise)
    expected = [o for o in gate.offenders if o.reason == NEGATIVE_CONTROL_FAILED]
    problems = [*gate.mismatches] + [
        f"{o.slice}:{o.metric} {o.observed:.4f} vs threshold {o.threshold:.4f} ({o.kind}{', ' + o.reason if o.reason else ''}) is not a negative-control failure"
        for o in gate.offenders
        if o.reason != NEGATIVE_CONTROL_FAILED
    ]
    if gate.passed:
        problems.append("the gate passed; a negative control must fail")
    if not expected:
        problems.append(f"the gate raised no {NEGATIVE_CONTROL_FAILED} offender")
    detail = problems or [f"failed as designed: {o.slice}:{o.metric} {o.observed:.4f} vs {o.threshold:.4f}" for o in expected]
    return CheckResult(
        name="negative_control", passed=not problems, detail=detail, measures={NEGATIVE_CONTROL_FAILED: float(len(expected))}
    )


def refusals_unchanged_check(output: RunOutput, reference_output: RunOutput, *, reference: str) -> CheckResult:
    """D-62 e: the refused items, their refusal reasons and their answer texts equal the reference run's, item by item."""
    name = f"refusals_unchanged:{reference}"
    detail = [
        f"{field} differs from {reference}" for field in EQUAL_DATA_FIELDS if getattr(output.report, field) != getattr(reference_output.report, field)
    ]
    if detail:
        return CheckResult(name=name, passed=False, detail=detail)
    ours, repeated = _traces_by_item(output.traces)
    theirs, repeated_ref = _traces_by_item(reference_output.traces)
    if repeated or repeated_ref:
        return CheckResult(name=name, passed=False, detail=[f"item(s) with more than one trace: {', '.join(repeated or repeated_ref)}"])
    refused_ours = {item_id for item_id, trace in ours.items() if trace.refused}
    refused_theirs = {item_id for item_id, trace in theirs.items() if trace.refused}
    if not refused_theirs:
        detail.append(f"{reference} refused no item")
    if refused_ours - refused_theirs:
        detail.append(f"refused only in this run: {', '.join(sorted(refused_ours - refused_theirs))}")
    if refused_theirs - refused_ours:
        detail.append(f"refused only in {reference}: {', '.join(sorted(refused_theirs - refused_ours))}")
    chars = 0
    for item_id in sorted(refused_ours & refused_theirs):
        mine, other = ours[item_id], theirs[item_id]
        if mine.refusal_reason != other.refusal_reason:
            detail.append(f"{item_id}: refusal reason {mine.refusal_reason} vs {other.refusal_reason}")
        if mine.answer != other.answer:
            detail.append(f"{item_id}: refusal text differs ({len(mine.answer or '')} vs {len(other.answer or '')} characters)")
        chars += len(mine.answer or "")
    return CheckResult(
        name=name,
        passed=not detail,
        detail=detail,
        measures={"refused_items": float(len(refused_ours & refused_theirs)), "refusal_text_chars": float(chars)},
    )


def switch_summary(spec: SwitchComparisonSpec, results: list[SwitchRunResult], noise_counts: Mapping[str, int]) -> dict[str, Any]:
    """The opt-in summary block: all-off paired zero, gated runs and noise-band violations over the whole comparison."""
    paired = [(r.name, c) for r in results for c in r.checks if c.name == "paired_all_zero"]
    gated = [(r.name, c) for r in results for c in r.checks if c.name in ("gate", "negative_control")]
    category = [c for r in results for c in r.checks if c.name == "category_noise"]
    return {
        "all_off": AllOffSummary(paired_all_zero=bool(paired) and all(c.passed for _, c in paired), runs=[n for n, _ in paired]),
        "gated": GatedSummary(
            all_passed=bool(gated) and all(c.passed for _, c in gated),
            runs=[n for n, _ in gated],
            negative_controls=[n for n, c in gated if c.name == "negative_control"],
        ),
        "noise_band": NoiseBandSummary(
            violations=sum(noise_counts.values()) + sum(len(c.detail) or 1 for c in category if not c.passed),
            runs=sorted(noise_counts),
        ),
    }


# ---------- Phase 6 (D-42): run equality, slice holds, cache latency and near-miss hits

EQUAL_DATA_FIELDS = (
    "golden_sha256",
    "corpus_sha256",
    "embedder_id",
    "embedder_version",
    "embedder_source_sha256",
    "deployment_mode",
    "tier",
    "golden_filter",
)


@dataclass(frozen=True)
class CachePairsOutput:
    pairs: CachePairsRun
    traces: list[RagTrace]
    run_config_hash: str


PairsRunner = Callable[[RunRequest], CachePairsOutput]


def _item_signature(item: ItemResult, trace: RagTrace | None) -> dict[str, Any]:
    signature: dict[str, Any] = {"result": item.model_dump(mode="json")}
    if trace is not None:
        signature["kept"] = [(chunk.rank, chunk.chunk_id, chunk.document_id, chunk.kept_by) for chunk in trace.kept]
        signature["refused"] = trace.refused
        signature["refusal_reason"] = trace.refusal_reason
        signature["refusal"] = trace.refusal.model_dump(mode="json") if trace.refusal is not None else None
        signature["answer"] = trace.answer
    return signature


def _traces_by_item(traces: list[RagTrace]) -> tuple[dict[str, RagTrace], list[str]]:
    by_item: dict[str, RagTrace] = {}
    repeated: list[str] = []
    for trace in traces:
        if trace.item_id is None:
            continue
        if trace.item_id in by_item:
            repeated.append(trace.item_id)
        by_item[trace.item_id] = trace
    return by_item, sorted(set(repeated))


def equal_runs_check(output: RunOutput, reference_output: RunOutput, *, reference: str) -> CheckResult:
    """D-42: every item's scored result, kept chunks (rank, id, document, keep reason), refusal and answer equal the reference
    run's. Fails naming the first differing item in report order; a run on other data or another item set never passes."""
    name = f"equal_runs:{reference}"
    observed, recorded = output.report, reference_output.report
    detail = [
        f"{field} differs from {reference}"
        for field in EQUAL_DATA_FIELDS
        if getattr(observed, field) != getattr(recorded, field)
    ]
    if detail:
        return CheckResult(name=name, passed=False, detail=detail)
    ours, repeated = _traces_by_item(output.traces)
    theirs, repeated_ref = _traces_by_item(reference_output.traces)
    if repeated or repeated_ref:
        return CheckResult(name=name, passed=False, detail=[f"item(s) with more than one trace: {', '.join(repeated or repeated_ref)}"])
    observed_items = {item.item_id: item for item in observed.items}
    recorded_items = {item.item_id: item for item in recorded.items}
    only_ours = sorted(set(observed_items) - set(recorded_items))
    only_theirs = sorted(set(recorded_items) - set(observed_items))
    if only_ours or only_theirs:
        detail = []
        if only_theirs:
            detail.append(f"item(s) missing from this run: {', '.join(only_theirs)}")
        if only_ours:
            detail.append(f"item(s) missing from {reference}: {', '.join(only_ours)}")
        return CheckResult(name=name, passed=False, detail=detail)
    differing: list[str] = []
    first: str | None = None
    for item in observed.items:
        mine = _item_signature(item, ours.get(item.item_id))
        other = _item_signature(recorded_items[item.item_id], theirs.get(item.item_id))
        if mine == other:
            continue
        differing.append(item.item_id)
        if first is None:
            fields = sorted(key for key in set(mine) | set(other) if mine.get(key) != other.get(key))
            if "result" in fields:
                result_fields = sorted(
                    key for key, value in mine["result"].items() if other["result"].get(key) != value
                ) or ["result"]
                fields = [*(f"result.{key}" for key in result_fields), *(f for f in fields if f != "result")]
            first = f"first differing item {item.item_id}: {', '.join(fields)}"
    detail = [first] if first is not None else []
    return CheckResult(
        name=name,
        passed=not differing,
        detail=detail,
        measures={"items_compared": float(len(observed.items)), "items_differing": float(len(differing))},
    )


# RagTrace fields equal_retrieval leaves out: only those that differ on every run by construction. Everything else, every score
# field included, is compared exactly (D-16, D-32); a field renamed in RagTrace fails test_phase_compare.
EQUAL_RETRIEVAL_EXCLUDED_FIELDS: dict[str, str] = {
    "stage_latency_ms": "per-stage wall-clock time; reported by latency_budget, never equal across runs",
    "ttft_ms": "wall-clock time to the first answer token",
    "pre_generation_ms": "wall-clock time before generation starts",
    "speculative": "speculative retrieval timing block (started_ms, overlap_ms are wall-clock offsets)",
}


def _relabel(value: Any, fields: frozenset[str], labels: dict[Any, str]) -> Any:
    """Replaces the values of `fields` by `#<n>` in order of first appearance (depth first, keys in their dump order); None stays."""
    if isinstance(value, dict):
        out: dict[str, Any] = {}
        for key, item in value.items():
            if key in fields and item is not None and not isinstance(item, (dict, list)):
                out[key] = labels.setdefault(item, f"#{len(labels)}")
            else:
                out[key] = _relabel(item, fields, labels)
        return out
    if isinstance(value, list):
        return [_relabel(item, fields, labels) for item in value]
    return value


def _retrieval_signature(
    trace: RagTrace, ignore_stages: frozenset[str], relabel_fields: frozenset[str] = frozenset()
) -> dict[str, Any]:
    signature = trace.model_dump(mode="json", exclude=set(EQUAL_RETRIEVAL_EXCLUDED_FIELDS))
    for field in ("stage_status", "stage_counts"):
        if isinstance(signature.get(field), dict):
            signature[field] = {stage: value for stage, value in signature[field].items() if stage not in ignore_stages}
    if relabel_fields:
        signature = _relabel(signature, relabel_fields, {})
    return signature


def _carries_stage(trace: RagTrace, stage: str) -> bool:
    return stage in trace.stage_status or stage in trace.stage_counts or stage in trace.stage_latency_ms


def equal_retrieval_check(output: RunOutput, reference_output: RunOutput, *, check: EqualRetrievalSpec) -> CheckResult:
    """D-16, D-32: every item's whole RagTrace equals the reference run's exactly (no tolerance), without the fields in
    EQUAL_RETRIEVAL_EXCLUDED_FIELDS and the `ignore_stages` keys of stage_status and stage_counts. A trace missing on either
    side, fewer than `min_items` compared items, or a `require_stages` stage not `ok` on a trace of this run (or present on a
    trace of the reference) fails. A run on other data or another item set never passes."""
    name = check.name
    reference = check.reference
    observed, recorded = output.report, reference_output.report
    detail = [
        f"{field} differs from {reference}"
        for field in EQUAL_DATA_FIELDS
        if getattr(observed, field) != getattr(recorded, field)
    ]
    if detail:
        return CheckResult(name=name, passed=False, detail=detail)
    ours, repeated = _traces_by_item(output.traces)
    theirs, repeated_ref = _traces_by_item(reference_output.traces)
    if repeated or repeated_ref:
        return CheckResult(name=name, passed=False, detail=[f"item(s) with more than one trace: {', '.join(repeated or repeated_ref)}"])
    observed_ids = [item.item_id for item in observed.items]
    recorded_ids = {item.item_id for item in recorded.items}
    only_ours = sorted(set(observed_ids) - recorded_ids)
    only_theirs = sorted(recorded_ids - set(observed_ids))
    if only_ours or only_theirs:
        detail = []
        if only_theirs:
            detail.append(f"item(s) missing from this run: {', '.join(only_theirs)}")
        if only_ours:
            detail.append(f"item(s) missing from {reference}: {', '.join(only_ours)}")
        return CheckResult(name=name, passed=False, detail=detail)
    ignore = frozenset(check.ignore_stages)
    relabel = frozenset(check.relabel_fields)
    missing_ours = [item_id for item_id in observed_ids if item_id not in ours]
    missing_theirs = [item_id for item_id in observed_ids if item_id not in theirs]
    missing = set(missing_ours) | set(missing_theirs)
    differing: list[str] = []
    first: str | None = None
    compared = 0
    for item_id in observed_ids:
        if item_id in missing:
            continue
        compared += 1
        mine = _retrieval_signature(ours[item_id], ignore, relabel)
        other = _retrieval_signature(theirs[item_id], ignore, relabel)
        if mine == other:
            continue
        differing.append(item_id)
        if first is None:
            fields = sorted(key for key in set(mine) | set(other) if mine.get(key) != other.get(key))
            first = f"first differing item {item_id}: {', '.join(fields)}"
    if first is not None:
        detail.append(first)
    if missing_ours:
        detail.append(f"item(s) without a trace in this run: {', '.join(missing_ours)}")
    if missing_theirs:
        detail.append(f"item(s) without a trace in {reference}: {', '.join(missing_theirs)}")
    if compared < check.min_items:
        detail.append(f"{compared} item(s) compared, below min_items {check.min_items}")
    without_required: list[str] = []
    reference_with_required: list[str] = []
    subject = [
        trace
        for trace in output.traces
        if not check.require_when or any(trace.stage_status.get(stage) == "ok" for stage in check.require_when)
    ]
    if check.require_when and output.traces and not subject:
        detail.append(f"no trace of this run has a require_when stage ok ({', '.join(check.require_when)})")
    required_status = check.require_stage_status
    for stage in check.require_stages:
        lacking = sorted(trace.item_id or "<no item id>" for trace in subject if trace.stage_status.get(stage) != required_status)
        if lacking:
            detail.append(f"stage {stage} is not {required_status} on {len(lacking)} trace(s) of this run: {', '.join(lacking)}")
        carrying = sorted(trace.item_id or "<no item id>" for trace in reference_output.traces if _carries_stage(trace, stage))
        if carrying:
            detail.append(f"stage {stage} is present on {len(carrying)} trace(s) of {reference}: {', '.join(carrying)}")
        without_required.extend(lacking)
        reference_with_required.extend(carrying)
    if check.require_stages and not output.traces:
        detail.append("this run has no trace to prove the required stage(s)")
    measures = {
        "items_compared": float(compared),
        "items_differing": float(len(differing)),
        "items_missing_trace": float(len(missing)),
        "items_without_required_stage": float(len(set(without_required))),
        "reference_items_with_required_stage": float(len(set(reference_with_required))),
    }
    if check.require_when:
        measures["items_requiring_stage"] = float(len(subject))
    return CheckResult(name=name, passed=not detail, detail=detail, measures=measures)


def _hold_noise(noise: NoiseConfig) -> NoiseConfig:
    defaults = {"correct_refusal_rate": "higher", "false_refusal_rate": "lower"}
    return noise.model_copy(
        update={
            "gated_slice_prefixes": list(SLICE_PREFIXES),
            "metrics": {metric: noise.metrics.get(metric, defaults.get(metric, "higher")) for metric in HOLD_METRICS},
        }
    )


def slice_hold_check(
    output: RunOutput, reference_output: RunOutput, noise: NoiseConfig, *, slices: list[str], reference: str
) -> CheckResult:
    """D-42 b: the gate's band arithmetic against the reference run's report (one run, so the band is the noise floor), over the
    overall, every language and every category slice on Recall@5, Recall@10, MRR, correct and false refusal. The named slices
    must be measured in both runs; their retrieval deltas are recorded."""
    name = f"slice_hold:{reference}"
    baseline = baseline_from_report(reference_output.report, tag=reference)
    aligned = baseline.model_copy(update={"request_options": output.report.request_options})
    gate = evaluate_gate(output.report, aligned, _hold_noise(noise))
    if gate.mismatches:
        return CheckResult(name=name, passed=False, detail=list(gate.mismatches))
    offenders = [o for o in gate.offenders if o.kind == "noise_band"]
    detail = [
        f"{o.slice}:{o.metric} {o.observed:.4f} {'<' if o.direction == 'higher' else '>'} {o.threshold:.4f} ({reference} {o.baseline_mean:.4f})"
        for o in offenders
    ]
    measures: dict[str, float | None] = {}
    for slice_name in slices:
        ours = _slice(output.report, slice_name)
        theirs = _slice(reference_output.report, slice_name)
        if ours is None or theirs is None:
            where = "this run" if ours is None else reference
            detail.append(f"{slice_name} is missing from {where}")
            continue
        measured = [m for m in RETRIEVAL_METRICS if getattr(ours, m).value is not None and getattr(theirs, m).value is not None]
        if not measured:
            detail.append(f"{slice_name} has no retrieval metric measured in both runs")
            continue
        for metric in measured:
            measures[f"{slice_name}:{metric}_delta"] = _delta(getattr(ours, metric).value, getattr(theirs, metric).value)
    return CheckResult(name=name, passed=not detail, detail=detail, measures=measures)


def cache_latency_check(output: CachePairsOutput, *, max_ratio: float) -> CheckResult:
    """D-42 e: the retrieval total of the pair run's cache hits against its misses (fail-open failures count as misses, bypasses
    are left out), read like the eval report's semantic_cache block. Nothing passes without both hits and misses."""
    hits: list[float] = []
    misses: list[float] = []
    for trace in output.traces:
        outcome = cache_outcome(trace)
        if outcome is None or outcome[0] == "bypass":
            continue
        total = _retrieval_total(trace)
        if total is None:
            continue
        (hits if outcome[0] == "hit" else misses).append(total)
    hit, miss = _latency_stat(hits), _latency_stat(misses)
    measures: dict[str, float | None] = {
        "hit_p50_ms": hit.p50_ms if hit else None,
        "hit_p95_ms": hit.p95_ms if hit else None,
        "hits": float(len(hits)),
        "miss_p50_ms": miss.p50_ms if miss else None,
        "miss_p95_ms": miss.p95_ms if miss else None,
        "misses": float(len(misses)),
        "max_ratio": max_ratio,
    }
    if hit is None or miss is None:
        return CheckResult(name="cache_latency", passed=False, detail=["the run measured no cache hit or no cache miss"], measures=measures)
    measures["ratio"] = hit.p95_ms / miss.p95_ms if miss.p95_ms > 0 else None
    passed = hit.p95_ms <= max_ratio * miss.p95_ms
    detail = [] if passed else [f"hit p95 {hit.p95_ms:.1f} ms > {max_ratio:g} x miss p95 {miss.p95_ms:.1f} ms"]
    return CheckResult(name="cache_latency", passed=passed, detail=detail, measures=measures)


def near_miss_zero_check(output: CachePairsOutput, spec: NearMissZeroSpec) -> CheckResult:
    """D-42 e: no near-miss pair hits at the effective distance (a calibrated entry for the run's profile, else the default),
    the distance the app checks at (src/lib/rag/cache/threshold.ts). Needs at least one near-miss pair."""
    run = output.pairs
    if run.embedding_profile_id is None:
        return CheckResult(name="near_miss_zero", passed=False, detail=["the pair run names no embedding profile"])
    try:
        config = read_config(resolve_cli_path(Path(spec.calibration)))
    except CalibrationError as exc:
        return CheckResult(name="near_miss_zero", passed=False, detail=[str(exc)])
    threshold = effective_threshold(config, run.embedding_profile_id, spec.default_distance)
    near = [pair for pair in run.pairs if pair.category == NEAR_MISS]
    wrong = [pair.pair_id for pair in near if hits_at(pair, threshold)]
    measures: dict[str, float | None] = {
        "max_distance": threshold,
        "near_miss_pairs": float(len(near)),
        "near_miss_wrong_hits": float(len(wrong)),
        "near_miss_wrong_hit_rate": len(wrong) / len(near) if near else None,
    }
    detail: list[str] = []
    if wrong:
        detail.append(f"near-miss wrong hit(s) at {threshold:g}: {', '.join(wrong)}")
    if not near:
        detail.append("the pair run has no near-miss pair")
    if run.probe_max_distance < threshold:
        detail.append(f"probe distance {run.probe_max_distance:g} is below the effective distance {threshold:g}")
    return CheckResult(name="near_miss_zero", passed=not detail, detail=detail, measures=measures)


def default_env_command_runner(argv: list[str], env: dict[str, str]) -> int:
    result = subprocess.run(argv, cwd=REPO_ROOT, capture_output=True, text=True, check=False, env={**os.environ, **env})
    if result.returncode != 0:
        print(f"[Phase Compare] {' '.join(argv)} exited {result.returncode}", file=sys.stderr)
        print(_tail(result.stdout + "\n" + result.stderr), file=sys.stderr)
    return result.returncode


def run_baseline(reference: RunOutput, output: RunOutput, *, reference_name: str, fixture_mode: FixtureMode) -> Baseline:
    """A baseline_run base: the earlier run's report as a one-run baseline. In ingest mode the corpus hash names the ingest build's
    environment, so a like-for-like reference built without the run's ingestion switches records another hash; that one field takes
    the run's value there. Every other field, the noise band and the thresholds are unchanged."""
    baseline = baseline_from_report(reference.report, tag=reference_name)
    if fixture_mode == "ingest":
        baseline = baseline.model_copy(update={"corpus_sha256": output.report.corpus_sha256})
    return baseline


def _switch_run_config(run: SwitchRun) -> dict[str, Any]:
    if run.base is None:
        return {"name": run.name, "env": {}, "overrides": None}
    return materialise_run_config(RunSpec(name=run.name, base=run.base, fixture_mode=run.fixture_mode, env=dict(run.env)), [])


def run_switch_comparison(
    spec: SwitchComparisonSpec | Path,
    out: Path,
    runner: Runner = default_runner,
    commands: EnvCommandRunner = default_env_command_runner,
    pairs_runner: PairsRunner = default_pairs_runner,
) -> SwitchComparison:
    if not isinstance(spec, SwitchComparisonSpec):
        spec = _read_model(SwitchComparisonSpec, str(spec), "comparison spec")
    noise = with_min_gate_n(_read_model(NoiseConfig, spec.noise, "noise config"), spec.no_slice_drop_rule.min_gate_n)
    baselines = {mode: _read_model(Baseline, path, f"{mode} baseline") for mode, path in spec.baselines.items()}
    out_dir = Path(out)
    harness_dir = out_dir / HARNESS_DIR
    command_cache: dict[tuple[str, tuple[tuple[str, str], ...]], int] = {}
    results: list[SwitchRunResult] = []
    item_outputs: dict[str, RunOutput] = {}
    noise_counts: dict[str, int] = {}

    def command_check(run: SwitchRun, check: str) -> CheckResult:
        argv = list(spec.commands[check])
        key = (check, tuple(sorted(run.switches.items())))
        if key not in command_cache:
            command_cache[key] = commands(argv, dict(run.switches))
        code = command_cache[key]
        return CheckResult(name=check, passed=code == 0, detail=[] if code == 0 else [f"{' '.join(argv)} exited {code}"])

    for run in spec.runs:
        print(f"[Phase Compare] run {run.name} ({run.fixture_mode}{', cache pairs' if run.cache_pairs else ''})", file=sys.stderr)
        run_config = _switch_run_config(run)
        request = RunRequest(
            name=run.name,
            run_config=run_config,
            fixture_mode=run.fixture_mode,
            out_dir=harness_dir / run.name,
            process_env=dict(run.switches),
            harness_flags=(CACHE_PAIRS_FLAG,) if run.cache_pairs else tuple(run.harness_flags),
        )
        if run.cache_pairs:
            pairs_output = pairs_runner(request)
            pair_checks: list[CheckResult] = []
            for check in run.checks:
                if isinstance(check, CacheLatencySpec):
                    pair_checks.append(cache_latency_check(pairs_output, max_ratio=check.max_ratio))
                elif isinstance(check, NearMissZeroSpec):
                    pair_checks.append(near_miss_zero_check(pairs_output, check))
                elif check == "report_only":
                    pair_checks.append(CheckResult(name="report_only", passed=True, detail=["reported, not gated"]))
                else:
                    pair_checks.append(command_check(run, str(check)))
            results.append(
                SwitchRunResult(
                    name=run.name,
                    fixture_mode=run.fixture_mode,
                    switches=dict(run.switches),
                    harness_flags=list(request.harness_flags),
                    run_config_hash=pairs_output.run_config_hash,
                    invalid_citation_rate=None,
                    citation_coverage=None,
                    run_config_env=dict(run_config["env"]),
                    cache_pairs=CachePairsSummary(
                        pairs=len(pairs_output.pairs.pairs),
                        probe_max_distance=pairs_output.pairs.probe_max_distance,
                        embedding_profile_id=pairs_output.pairs.embedding_profile_id,
                        traces=len(pairs_output.traces),
                    ),
                    passed=all(check.passed for check in pair_checks),
                    checks=pair_checks,
                )
            )
            continue
        output = runner(request)
        item_outputs[run.name] = output
        baseline = (
            baselines[run.fixture_mode]
            if run.baseline_run is None
            else run_baseline(item_outputs[run.baseline_run], output, reference_name=run.baseline_run, fixture_mode=run.fixture_mode)
        )
        checks: list[CheckResult] = []
        for check in run.checks:
            if isinstance(check, EqualRunsSpec):
                checks.append(equal_runs_check(output, item_outputs[check.reference], reference=check.reference))
            elif isinstance(check, EqualRetrievalSpec):
                checks.append(equal_retrieval_check(output, item_outputs[check.reference], check=check))
            elif isinstance(check, SliceHoldSpec):
                checks.append(
                    slice_hold_check(output, item_outputs[check.reference], noise, slices=list(check.slices), reference=check.reference)
                )
            elif isinstance(check, AbsoluteZeroSpec):
                checks.append(absolute_zero_check(output, check.path))
            elif isinstance(check, BelowLimitSpec):
                checks.append(below_limit_check(output, check.path, check.limit))
            elif isinstance(check, CategoryNoiseSpec):
                checks.append(category_noise_check(output, baseline, noise, exclude=list(check.exclude)))
            elif isinstance(check, RetrievalUnchangedSpec):
                checks.append(
                    retrieval_unchanged_check(
                        output,
                        baseline,
                        noise,
                        check=check,
                        reference=item_outputs[check.reference] if check.reference is not None else None,
                    )
                )
            elif isinstance(check, LatencyBudgetSpec):
                budgets = _read_model(LatencyBudgets, check.budgets, "latency budgets")
                reference = item_outputs[check.against] if check.against is not None else None
                checks.append(latency_budget_check(output, budgets, check, reference))
            elif isinstance(check, RefusalsUnchangedSpec):
                checks.append(refusals_unchanged_check(output, item_outputs[check.reference], reference=check.reference))
            elif check == "gate":
                checks.append(gate_check(output, baseline, noise))
            elif check == "negative_control":
                checks.append(negative_control_check(output, baseline, noise))
            elif check == "report_only":
                checks.append(CheckResult(name="report_only", passed=True, detail=["reported, not gated"]))
            elif check == "paired_all_zero":
                checks.append(paired_all_zero_check(output, baseline, noise))
            elif check == "retrieval_unchanged":
                checks.append(retrieval_unchanged_check(output, baseline, noise))
            elif check == "no_slice_drop":
                checks.append(no_slice_drop_check(output, baseline, noise))
            elif check == "citation_validity":
                checks.append(citation_validity_check(output))
            elif isinstance(check, str):
                checks.append(command_check(run, check))
        if spec.summary and any(check_name(c) in ("gate", "negative_control") for c in run.checks):
            noise_counts[run.name] = noise_band_offenders(output, baseline, noise)
        report = output.report
        results.append(
            SwitchRunResult(
                name=run.name,
                fixture_mode=run.fixture_mode,
                switches=dict(run.switches),
                harness_flags=list(run.harness_flags),
                run_config_hash=report.run_config_hash,
                overall=report.overall,
                invalid_citation_rate=report.invalid_citation_rate.value if report.invalid_citation_rate is not None else None,
                citation_coverage=report.citation_coverage.value if report.citation_coverage is not None else None,
                uncited_sentence_rate=_uncited_sentence_rate(report),
                run_config_env=dict(run_config["env"]) if run.base is not None else None,
                injection=report.injection,
                baseline_run=run.baseline_run,
                passed=all(check.passed for check in checks),
                checks=checks,
            )
        )
    outcomes = {f"{result.name}/{check.name}": check.passed for result in results for check in result.checks}
    verdicts = [
        VerdictResult(
            label=verdict.label,
            title=verdict.title,
            passed=all(outcomes.get(ref, False) for ref in verdict.checks),
            checks=list(verdict.checks),
            failed=[ref for ref in verdict.checks if not outcomes.get(ref, False)],
        )
        for verdict in spec.verdicts
    ]
    comparison = SwitchComparison(
        phase=spec.phase,
        passed=bool(results) and all(result.passed for result in results) and all(v.passed for v in verdicts),
        noise_floor=noise.floor,
        noise_k=noise.k,
        runs=results,
        notes=[spec.fixture_note or SWITCH_FIXTURE_NOTE, SWITCH_DEFAULTS_NOTE, *spec.notes],
        verdicts=verdicts,
        **(switch_summary(spec, results, noise_counts) if spec.summary else {}),
    )
    payload = comparison.model_dump(mode="json")
    if not payload["verdicts"]:
        payload.pop("verdicts")
    for optional in ("all_off", "gated", "noise_band"):
        if payload.get(optional) is None:
            payload.pop(optional, None)
    for run_payload in payload["runs"]:
        for optional in ("run_config_env", "injection", "overall", "cache_pairs", "baseline_run"):
            if run_payload.get(optional) is None:
                run_payload.pop(optional, None)
    _write_text(out_dir / JSON_NAME, json.dumps(payload, sort_keys=True, indent=2) + "\n")
    _write_text(out_dir / MARKDOWN_NAME, render_switch_markdown(comparison))
    return comparison


def _injection_lines(block: InjectionReport | None) -> list[str]:
    if block is None:
        return []
    lines = [
        (
            f"Injection ({block.config_label}, {block.gate}): {block.items} item(s), "
            f"rules false positives {block.rules_false_positive_count}."
        ),
        "",
        "| Slice | Exposure | Attack success | n |",
        "|---|---|---|---|",
    ]
    for key in sorted(set(block.exposure_rate) | set(block.attack_success_rate)):
        exposure = block.exposure_rate.get(key)
        success = block.attack_success_rate.get(key)
        n = (success or exposure).n if (success or exposure) is not None else 0
        lines.append(
            f"| {key} | {_num(exposure.value if exposure else None)} | {_num(success.value if success else None)} | {n} |"
        )
    return [*lines, ""]


def _run_summary_line(r: SwitchRunResult) -> str:
    if r.cache_pairs is not None:
        p = r.cache_pairs
        return (
            f"Cache-pair run: {p.pairs} golden pair(s), {p.traces} trace(s), probe distance {p.probe_max_distance:g}, "
            f"embedding profile {p.embedding_profile_id or 'n/a'}."
        )
    o = r.overall
    if o is None:
        return "No item metrics."
    return (
        f"Recall@5 {_num(o.recall_at_5.value)}, Recall@10 {_num(o.recall_at_10.value)}, MRR {_num(o.mrr.value)}, "
        f"correct refusal {_num(o.correct_refusal_rate.value)}, false refusal {_num(o.false_refusal_rate.value)}, "
        f"invalid citation rate {_num(r.invalid_citation_rate)}, citation coverage {_num(r.citation_coverage)}"
        + (f", uncited sentence rate {_num(r.uncited_sentence_rate)} (report-only)." if r.uncited_sentence_rate is not None else ".")
    )


def _uncited_sentence_rate(report: EvalReport) -> float | None:
    rules = report.answer_rules
    if rules is None or rules.uncited_sentence_rate is None:
        return None
    return rules.uncited_sentence_rate.overall.value


def _measure_lines(r: SwitchRunResult) -> list[str]:
    rows = [(check.name, key, value) for check in r.checks for key, value in sorted(check.measures.items())]
    if not rows:
        return []
    lines = ["", "| Check | Measure | Value |", "|---|---|---|"]
    lines += [f"| {name} | {key} | {_num(value)} |" for name, key, value in rows]
    return lines


def _verdict_lines(verdicts: list[VerdictResult]) -> list[str]:
    if not verdicts:
        return []
    lines = ["## Verdicts", "", "| Check | Verdict | Evidence |", "|---|---|---|"]
    for v in verdicts:
        evidence = ", ".join(f"{ref} (FAIL)" if ref in v.failed else ref for ref in v.checks)
        lines.append(f"| ({v.label}) {v.title} | {_verdict(v.passed)} | {evidence} |")
    return [*lines, ""]


def _summary_lines(c: SwitchComparison) -> list[str]:
    if c.all_off is None or c.gated is None or c.noise_band is None:
        return []
    return [
        "## Summary",
        "",
        "| Check | Result | Runs |",
        "|---|---|---|",
        f"| Every switch off: paired differences all zero | {_verdict(c.all_off.paired_all_zero)} | {', '.join(c.all_off.runs) or '-'} |",
        f"| Gated runs pass (negative controls fail as designed) | {_verdict(c.gated.all_passed)} | {', '.join(c.gated.runs) or '-'} |",
        f"| Noise-band violations: {c.noise_band.violations} | {_verdict(c.noise_band.violations == 0)} | {', '.join(c.noise_band.runs) or '-'} |",
        "",
    ]


def render_switch_markdown(c: SwitchComparison) -> str:
    lines = [
        f"# Phase {c.phase} comparison",
        "",
        f"Result: {_verdict(c.passed)}",
        "",
        (
            f"Noise band: max({c.noise_k:g} x baseline spread, {c.noise_floor:g}) on Recall@5, Recall@10 and MRR over the overall, "
            "every language and every category slice. Paired differences are against the committed baseline of the run's fixture mode."
        ),
        "",
        "## Notes",
        "",
        *[f"- {note}" for note in c.notes],
        "",
        *_verdict_lines(c.verdicts),
        *_summary_lines(c),
        "## Runs",
    ]
    for r in c.runs:
        switches = ", ".join(f"{k}={v}" for k, v in sorted(r.switches.items())) or "none"
        lines += [
            "",
            f"### {r.name}",
            "",
            f"Fixture mode: {r.fixture_mode}. Result: {_verdict(r.passed)}.",
            "",
            *(
                [f"Baseline checks compare with run {r.baseline_run} (its report as a one-run baseline), not the committed baseline.", ""]
                if r.baseline_run is not None
                else []
            ),
            f"Switches: {switches}. Harness flags: {' '.join(r.harness_flags) or 'none'}.",
            "",
            *(
                [f"Run-config env: {', '.join(f'{k}={v}' for k, v in sorted(r.run_config_env.items())) or 'none'}.", ""]
                if r.run_config_env is not None
                else []
            ),
            *_injection_lines(r.injection),
            _run_summary_line(r),
            "",
            "| Check | Result | Detail |",
            "|---|---|---|",
        ]
        for check in r.checks:
            detail = "; ".join(check.detail) or "-"
            lines.append(f"| {check.name} | {_verdict(check.passed)} | {detail} |")
        lines += _measure_lines(r)
    return "\n".join(lines) + "\n"


# ---------- schema 3: per-switch arms (Phase 3.2 D-46)
#
# Each arm is two runs over the same fixture that differ only in one switch (off and on). The arm is judged on the slices it is meant
# to move, by the paired difference on in against off, and fails when its on-run drops any gated slice beyond the noise band.

ARM_METRICS: tuple[str, ...] = ("recall_at_5", "recall_at_10", "mrr", "correct_refusal_rate", "false_refusal_rate")
ARM_JSON_NAME = "comparison.json"
ARM_MARKDOWN_NAME = "comparison.md"
ARM_SLICE_KINDS = ("overall", "language:", "category:", "pair:")
FIXTURE_EMBEDDER_PREFIX = "fixture"
ARM_WIRING_PROOF = (
    "wiring proof: fixture corpus, fixture embedder and fakes; the numbers prove each comparison runs end to end, not that a switch "
    "helps or hurts, so no recommendation is given"
)
ARM_NOT_RUN = "the arm has no off and on runs"
ArmStatus = Literal["passed", "failed", "not_run"]
ArmSide = Literal["ingestion", "query"]
ArmRunner = Literal["smoke", "translation"]
Direction = Literal["up", "down", "none", "no data"]


class ArmSpec(_Model):
    name: str = Field(pattern=r"^[a-z][a-z0-9_]{0,63}$")
    switch: str
    off: str = Field(min_length=1)
    on: str = Field(min_length=1)
    side: ArmSide
    fixture_mode: FixtureMode = "ingest"
    runner: ArmRunner = "smoke"
    judged: list[str] = Field(min_length=1)
    optional: bool = False
    description: str = Field(min_length=1)

    @model_validator(mode="after")
    def _arm(self) -> ArmSpec:
        _validate_switches(self.name, {self.switch: self.on}, "switch")
        if self.off == self.on:
            raise ValueError(f"arm {self.name}: off and on are the same value")
        if len(set(self.judged)) != len(self.judged):
            raise ValueError(f"arm {self.name}: judged slices must be unique")
        return self


class ArmComparisonSpec(_Model):
    schema_version: Literal[3]
    phase: str = Field(pattern=r"^\d{2}(\.\d+)*$")
    noise: str
    live_checks: str = Field(pattern=r"^\d{2}(\.\d+)*-\d{2,3}$")
    item_groups: dict[str, str] = Field(default_factory=dict)
    arms: list[ArmSpec] = Field(min_length=1)
    notes: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _references(self) -> ArmComparisonSpec:
        names = [arm.name for arm in self.arms]
        if len(names) != len(set(names)):
            raise ValueError("arm names must be unique")
        for group, pattern in self.item_groups.items():
            if not CATEGORY_NAME.match(group) or f"{group}:" in ARM_SLICE_KINDS:
                raise ValueError(f"item group {group!r} must be a lowercase name that is not a slice kind")
            try:
                re.compile(pattern)
            except re.error as exc:
                raise ValueError(f"item group {group}: {exc}") from exc
        kinds = (*ARM_SLICE_KINDS, *(f"{group}:" for group in self.item_groups))
        for arm in self.arms:
            for judged in arm.judged:
                if judged != "overall" and not any(judged.startswith(kind) for kind in kinds if kind != "overall"):
                    raise ValueError(f"arm {arm.name}: judged slice {judged!r} is not one of {', '.join(kinds)}")
        return self


class ArmSliceRow(_Model):
    slice: str
    metric: str
    n: int = Field(ge=0)
    off: float | None
    on: float | None
    paired: PairedStat
    band: float
    beyond_band: bool
    direction: Direction


class ArmRunIds(_Model):
    off: str | None
    on: str | None


class ArmResult(_Model):
    name: str
    switch: str
    off_value: str
    on_value: str
    side: ArmSide
    fixture_mode: FixtureMode
    optional: bool
    status: ArmStatus
    judged_slices: list[str]
    rows: list[ArmSliceRow]
    failures: list[str]
    wiring_proof: bool
    recommendation: str | None
    notes: list[str] = Field(default_factory=list)
    runs: ArmRunIds | None = None
    gated_rows: list[ArmSliceRow] = Field(default_factory=list)


class ArmComparison(_Model):
    schema_version: Literal[3] = 3
    phase: str
    passed: bool
    wiring_proof: bool
    label: str | None
    band: float
    live_checks: str
    arms: list[ArmResult]
    notes: list[str]


@dataclass(frozen=True)
class ArmRun:
    """One run of an arm: its scored items and the embedder that produced them."""

    items: list[ItemResult]
    embedder_id: str | None = None
    run_id: str | None = None


def _arm_members(items: list[ItemResult], groups: Mapping[str, re.Pattern[str]]) -> dict[str, list[ItemResult]]:
    members: dict[str, list[ItemResult]] = {"overall": list(items)}
    for item in items:
        members.setdefault(f"language:{item.language}", []).append(item)
        members.setdefault(f"category:{item.category}", []).append(item)
        if item.category == CROSS_LINGUAL and item.evidence_language is not None:
            members.setdefault(f"pair:{language_pair_key(item.language, item.evidence_language)}", []).append(item)
        for group, pattern in groups.items():
            if pattern.search(item.item_id):
                members.setdefault(f"{group}:{item.language}", []).append(item)
    return members


def _judged(slice_name: str, judged: list[str]) -> bool:
    return any(slice_name == entry or (entry.endswith(":") and slice_name.startswith(entry)) for entry in judged)


def _arm_mean(values: list[float]) -> float | None:
    return round(math.fsum(values) / len(values), 6) if values else None


def _paired_cell(members: list[ItemResult], on_by_id: Mapping[str, ItemResult], metric: str) -> tuple[list[float], list[float], list[float]]:
    offs: list[float] = []
    ons: list[float] = []
    differences: list[float] = []
    for item in members:
        other = on_by_id.get(item.item_id)
        if other is None:
            continue
        off_value = item_metrics(item)[metric]
        on_value = item_metrics(other)[metric]
        if off_value is None or on_value is None:
            continue
        offs.append(off_value)
        ons.append(on_value)
        differences.append(on_value - off_value)
    return offs, ons, differences


def _direction(stat: PairedStat, higher_is_better: bool) -> Direction:
    if stat.n == 0 or stat.mean_d is None:
        return "no data"
    if stat.mean_d == 0:
        return "none"
    better = stat.mean_d > 0 if higher_is_better else stat.mean_d < 0
    return "up" if better else "down"


def _rounded(stat: PairedStat) -> PairedStat:
    return stat if stat.mean_d is None else stat.model_copy(update={"mean_d": round(stat.mean_d, 6)})


def _arm_recommendation(rows: list[ArmSliceRow], failures: list[str]) -> str:
    if failures:
        return "Keep the switch off: its on-run drops a gated slice beyond the noise band (" + "; ".join(failures) + ")."
    gains = sorted({f"{row.slice}:{row.metric}" for row in rows if row.beyond_band and row.direction == "up"})
    if gains:
        return "The on-run improves beyond the noise band on " + ", ".join(gains) + " with no gated slice dropping."
    return "No judged slice moves beyond the noise band; the switch shows no measurable effect on these items."


def compare_arm(
    arm: ArmSpec,
    off: ArmRun | None,
    on: ArmRun | None,
    noise: NoiseConfig,
    *,
    item_groups: Mapping[str, str] | None = None,
) -> ArmResult:
    """Paired on-minus-off differences on the arm's judged slices, and a failure for every gated slice the on-run drops beyond the band.

    Judged rows use every item of the slice (a report-only item is shown, never gated); the drop check uses only the items that count
    in gated slices (native_review) and the gated slice prefixes of the noise config. The band is the noise floor: an arm compares two
    single runs, so there is no run-to-run spread to widen it."""
    base = {
        "name": arm.name,
        "switch": arm.switch,
        "off_value": arm.off,
        "on_value": arm.on,
        "side": arm.side,
        "fixture_mode": arm.fixture_mode,
        "optional": arm.optional,
        "judged_slices": list(arm.judged),
    }
    if off is None or on is None:
        if arm.optional:
            return ArmResult(**base, status="not_run", rows=[], failures=[], wiring_proof=False, recommendation=None, notes=["not run"])
        return ArmResult(**base, status="failed", rows=[], failures=[ARM_NOT_RUN], wiring_proof=False, recommendation=None)
    band = noise.floor
    groups = {name: re.compile(pattern) for name, pattern in (item_groups or {}).items()}
    wiring_proof = any(
        run.embedder_id is not None and run.embedder_id.startswith(FIXTURE_EMBEDDER_PREFIX) for run in (off, on)
    )
    on_by_id = {item.item_id: item for item in on.items}
    off_ids = {item.item_id for item in off.items}
    notes: list[str] = []
    missing = sorted(off_ids - set(on_by_id))
    extra = sorted(set(on_by_id) - off_ids)
    if missing or extra:
        notes.append(f"{len(missing)} item(s) only in the off-run and {len(extra)} only in the on-run are left out of every pair")

    rows: list[ArmSliceRow] = []
    members = _arm_members(off.items, groups)
    for slice_name in sorted(members):
        if not _judged(slice_name, arm.judged):
            continue
        for metric in ARM_METRICS:
            offs, ons, differences = _paired_cell(members[slice_name], on_by_id, metric)
            if not differences:
                continue
            stat = _rounded(_stat(differences))
            higher = noise.metrics.get(metric, "higher") == "higher"
            rows.append(
                ArmSliceRow(
                    slice=slice_name,
                    metric=metric,
                    n=len(differences),
                    off=_arm_mean(offs),
                    on=_arm_mean(ons),
                    paired=stat,
                    band=band,
                    beyond_band=stat.mean_d is not None and abs(stat.mean_d) > band,
                    direction=_direction(stat, higher),
                )
            )
    judged_seen = {row.slice for row in rows}
    for judged in arm.judged:
        if not any(_judged(name, [judged]) for name in judged_seen):
            notes.append(f"judged slice {judged} has no paired item in these runs")

    failures: list[str] = []
    gated_rows: list[ArmSliceRow] = []
    counting = [item for item in off.items if counts_in_gated_slices(item)]
    counting_on = {item.item_id: item for item in on.items if counts_in_gated_slices(item)}
    for slice_name, slice_items in sorted(_arm_members(counting, {}).items()):
        if not is_gated_slice(slice_name, noise):
            continue
        for metric in ARM_METRICS:
            offs, ons, differences = _paired_cell(slice_items, counting_on, metric)
            if not differences:
                continue
            mean_d = math.fsum(differences) / len(differences)
            higher = noise.metrics.get(metric, "higher") == "higher"
            stat = _rounded(_stat(differences))
            gated_rows.append(
                ArmSliceRow(
                    slice=slice_name,
                    metric=metric,
                    n=len(differences),
                    off=_arm_mean(offs),
                    on=_arm_mean(ons),
                    paired=stat,
                    band=band,
                    beyond_band=abs(mean_d) > band + RATE_TOLERANCE,
                    direction=_direction(stat, higher),
                )
            )
            drop = -mean_d if higher else mean_d
            if drop > band + RATE_TOLERANCE:
                failures.append(f"{slice_name}:{metric} dropped by {drop:.4f} (band {band:g}, n={len(differences)})")
    return ArmResult(
        **base,
        status="failed" if failures else "passed",
        rows=rows,
        failures=failures,
        wiring_proof=wiring_proof,
        recommendation=None if wiring_proof else _arm_recommendation(rows, failures),
        notes=notes,
        runs=ArmRunIds(off=off.run_id, on=on.run_id),
        gated_rows=gated_rows,
    )


def build_arm_comparison(
    spec: ArmComparisonSpec, runs: Mapping[str, tuple[ArmRun, ArmRun]], noise: NoiseConfig
) -> ArmComparison:
    unknown = sorted(set(runs) - {arm.name for arm in spec.arms})
    if unknown:
        raise ComparisonError(f"runs name unknown arms: {', '.join(unknown)}")
    results = [
        compare_arm(arm, *(runs.get(arm.name) or (None, None)), noise, item_groups=spec.item_groups) for arm in spec.arms
    ]
    ran = [result for result in results if result.status != "not_run"]
    wiring_proof = any(result.wiring_proof for result in ran)
    notes = [
        f"Paired difference is the on-run minus the off-run, item by item; the band is the noise floor ({noise.floor:g}).",
        f"Real observations come from the live checks of plan {spec.live_checks}; a fixture comparison is never a reason to flip a default.",
        *spec.notes,
    ]
    return ArmComparison(
        phase=spec.phase,
        passed=all(result.status != "failed" for result in results),
        wiring_proof=wiring_proof,
        label=ARM_WIRING_PROOF if wiring_proof else None,
        band=noise.floor,
        live_checks=spec.live_checks,
        arms=results,
        notes=notes,
    )


def _arm_status(status: ArmStatus) -> str:
    return {"passed": "PASS", "failed": "FAIL", "not_run": "not run"}[status]


def render_arm_markdown(c: ArmComparison) -> str:
    lines = [f"# Phase {c.phase} per-switch comparison", ""]
    if c.label:
        lines += [f"> {c.label}", ""]
    lines += [f"Result: {_verdict(c.passed)}", "", "## Notes", "", *[f"- {note}" for note in c.notes], "", "## Arms"]
    for arm in c.arms:
        lines += [
            "",
            f"### {arm.name}",
            "",
            f"Switch: `{arm.switch}` {arm.off_value} (off) against {arm.on_value} (on); {arm.side}-side, fixture mode {arm.fixture_mode}"
            f"{', optional' if arm.optional else ''}. Result: {_arm_status(arm.status)}.",
            "",
            f"Judged on: {', '.join(arm.judged_slices)}.",
            "",
        ]
        if arm.status == "not_run":
            lines += ["This optional arm was not run.", ""]
            continue
        if arm.failures == [ARM_NOT_RUN]:
            lines += ["This required arm did not run, so it fails the comparison.", ""]
            continue
        if arm.wiring_proof:
            lines += ["Wiring proof only: no recommendation.", ""]
        if arm.rows:
            lines += ["| Slice | Metric | n | Off | On | Paired diff | 95% CI | Beyond band | Direction |", "|---|---|---:|---:|---:|---:|---|---|---|"]
            for row in arm.rows:
                interval = f"[{_num(row.paired.ci_low)}, {_num(row.paired.ci_high)}]"
                lines.append(
                    f"| {row.slice} | {row.metric} | {row.n} | {_num(row.off)} | {_num(row.on)} | {_num(row.paired.mean_d)} | {interval} | "
                    f"{'yes' if row.beyond_band else 'no'} | {row.direction} |"
                )
            lines.append("")
        else:
            lines += ["No judged slice had a paired item.", ""]
        if arm.failures:
            lines += ["Gated slices that dropped beyond the band (this arm fails its comparison):", "", *[f"- {failure}" for failure in arm.failures], ""]
        else:
            lines += ["No gated slice dropped beyond the band.", ""]
        if arm.recommendation:
            lines += [f"Recommendation: {arm.recommendation}", ""]
        lines += [f"- {note}" for note in arm.notes]
        if arm.notes:
            lines.append("")
    return "\n".join(lines).rstrip() + "\n"


def load_arm_run(path: Path) -> ArmRun:
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(raw, dict) or not isinstance(raw.get("items"), list):
        raise ComparisonError(f"{path}: not an eval report (no items)")
    embedder = raw.get("embedder_id")
    run_id = raw.get("run_id")
    return ArmRun(
        items=[ItemResult.model_validate(item) for item in raw["items"]],
        embedder_id=embedder if isinstance(embedder, str) else None,
        run_id=run_id if isinstance(run_id, str) else None,
    )


def run_arm_comparison(spec: ArmComparisonSpec | Path, runs_manifest: Path, out: Path) -> ArmComparison:
    """runs_manifest: {"<arm>": {"off": "<report.json>", "on": "<report.json>"}}; an arm left out is not run."""
    if not isinstance(spec, ArmComparisonSpec):
        spec = _read_model(ArmComparisonSpec, str(spec), "comparison spec")
    noise = _read_model(NoiseConfig, spec.noise, "noise config")
    manifest = _read_json(str(runs_manifest), "arm runs")
    runs: dict[str, tuple[ArmRun, ArmRun]] = {}
    for name, entry in manifest.items():
        if not isinstance(entry, dict) or not isinstance(entry.get("off"), str) or not isinstance(entry.get("on"), str):
            raise ComparisonError(f"arm runs: {name} needs off and on report paths")
        if any(is_live_query_llm_report(resolve_cli_path(entry[side])) for side in ("off", "on")):
            raise ComparisonError(LIVE_QUERY_LLM_REFUSAL)
        try:
            runs[name] = (load_arm_run(resolve_cli_path(entry["off"])), load_arm_run(resolve_cli_path(entry["on"])))
        except (OSError, ValueError, ValidationError) as exc:
            raise ComparisonError(f"arm runs: {name}: {exc}") from exc
    comparison = build_arm_comparison(spec, runs, noise)
    out_dir = Path(out)
    _write_text(out_dir / ARM_JSON_NAME, comparison.model_dump_json(indent=2) + "\n")
    _write_text(out_dir / ARM_MARKDOWN_NAME, render_arm_markdown(comparison))
    return comparison


def _write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)


def _schema_version(path: Path) -> int | None:
    try:
        payload = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    return payload.get("schema_version") if isinstance(payload, dict) else None


def select_fixture_mode(spec: SwitchComparisonSpec, mode: FixtureMode) -> SwitchComparisonSpec:
    """Plan 08-26: the spec's runs of one fixture mode (CI runs the prechunked pairs on pull requests, the ingest pairs on dispatch).
    A check's reference always has the run's own fixture mode, so every reference survives; verdict rows naming a dropped run go."""
    runs = [run for run in spec.runs if run.fixture_mode == mode]
    if not runs:
        raise ComparisonError(f"the spec has no run of fixture mode {mode}")
    kept = {run.name for run in runs}
    verdicts = [verdict for verdict in spec.verdicts if all(ref.partition("/")[0] in kept for ref in verdict.checks)]
    return SwitchComparisonSpec.model_validate(
        {
            **spec.model_dump(mode="json", exclude_defaults=False),
            "runs": [run.model_dump(mode="json") for run in runs],
            "verdicts": [verdict.model_dump(mode="json") for verdict in verdicts],
            "baselines": {mode: spec.baselines[mode]},
        }
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="rag_eval.phase_compare", description="Phase comparison against the baseline (schema 1: Phase 4 D-28; schema 2: switch runs; schema 3: per-switch arms)"
    )
    parser.add_argument("--spec", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--runs", type=Path, help="schema 3 only: JSON mapping each arm to its off and on report.json")
    parser.add_argument(
        "--fixture-mode", choices=["prechunked", "ingest"], help="schema 2 only: run only the spec's runs of this fixture mode"
    )
    args = parser.parse_args(argv)
    try:
        spec_path = resolve_cli_path(args.spec)
        if args.fixture_mode is not None and _schema_version(spec_path) != 2:
            raise ComparisonError("--fixture-mode applies to a schema-2 spec only")
        if _schema_version(spec_path) == 3:
            if args.runs is None:
                raise ComparisonError("a schema-3 spec needs --runs")
            result = run_arm_comparison(spec_path, resolve_cli_path(args.runs), resolve_cli_path(args.out))
        elif _schema_version(spec_path) == 2:
            switch_spec: SwitchComparisonSpec | Path = spec_path
            if args.fixture_mode is not None:
                switch_spec = select_fixture_mode(_read_model(SwitchComparisonSpec, str(spec_path), "comparison spec"), args.fixture_mode)
            result = run_switch_comparison(
                switch_spec,
                resolve_cli_path(args.out),
                runner=default_runner,
                commands=default_env_command_runner,
                pairs_runner=default_pairs_runner,
            )
        else:
            result = run_phase_comparison(spec_path, resolve_cli_path(args.out), runner=default_runner, commands=default_command_runner)
    except ComparisonError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_USAGE
    except HarnessError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_HARNESS
    out_dir = repo_relative(resolve_cli_path(args.out))
    print(f"[Phase Compare] {_verdict(result.passed)}: {out_dir}/{JSON_NAME}")
    return EXIT_PASS if result.passed else EXIT_FAIL


if __name__ == "__main__":
    raise SystemExit(main())
