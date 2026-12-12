"""Phase 12 dense-leg reading of 12-GATES.md (VEC-06, D-17): half-precision against float4 storage.

Reads the output directory of eval/harness/dense-leg-run.mts (four arms per item: F-ANN, H-ANN, F-EXACT, H-EXACT) and, for a site
reading, the two eval-route runs (float4, then halfvec) of the site's deployment. Computes exactly the definitions of 12-GATES.md:
recall@5/10/20, MRR@10 and nDCG@10 (gold by rag_eval.matching.chunk_matches_span, nDCG through rag_eval.ndcg with k 10), overlap@10 and
overlap@50 against F-EXACT, the delta cos distribution, paired per-item differences H-ANN minus F-ANN with the bootstrap of
rag_eval.paired (10,000 resamples, seed 20261128), dense-leg p50 and p95 by nearest rank, refusal agreement (G12-SITE-4) and the contract
gate (G12-SITE-5, rag_eval.gate with the float4 run as the baseline). Writes the verdict words of 12-GATES.md. The report holds metric
values, counts, item ids, hashes and verdicts, never a question, chunk text or tenant key, and is written to a git-ignored directory
unless --allow-committed-out.

Usage:
  python -m rag_eval.dense_compare --dense-leg-dir <dir> --fixture --out <dir> [--golden <file>] [--rule-results <json>]
  python -m rag_eval.dense_compare --dense-leg-dir <dir> --golden <file> --site <slug> --eval-reports <float4 run> <halfvec run> --out <dir>
Paths are repository-relative (rag_eval.paths.resolve_cli_path) or absolute. A fixture result proves wiring only and allows no site's
switch; --rule-results names the statuses (PASS or FAIL) of the gating rules read elsewhere, so the fixture verdict covers all of them.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import subprocess
import sys
import tempfile
from collections.abc import Sequence
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError
from rag_sidecar.contracts.baseline import NoiseConfig
from rag_sidecar.contracts.eval_run import RagTrace
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.report import EvalReport

from rag_eval.golden_io import load_golden
from rag_eval.harness_runner import golden_for_splits
from rag_eval.matching import chunk_matches_span
from rag_eval.ndcg import gold_unit_first_hits, ndcg_at_context_k
from rag_eval.paired import _bootstrap_interval
from rag_eval.paths import REPO_ROOT, repo_relative, resolve_cli_path
from rag_eval.traces import load_traces

# ---------- registered numbers (12-GATES.md, N12; never tuned toward a pass)

#: N12-1: band of a paired dense-leg metric (the floor of eval/config/noise.json).
BAND = 0.02
#: N12-2: overlap margin of H-ANN against F-ANN, both against F-EXACT, at k 10 and 50.
OVERLAP_MARGIN = 0.01
#: N12-3: H-EXACT against F-EXACT, mean overlap@10 at least.
EXACT_OVERLAP_MIN = 0.99
#: N12-4: fixture cosine bound, max abs(delta cos).
FIXTURE_COS_MAX = 0.002
#: N12-5: site cosine bound, p99 and max of abs(delta cos).
SITE_COS_P99 = 0.0001
SITE_COS_MAX = 0.0005
#: N12-6: refusal agreement share and the window of a flip around the floor that decided it.
REFUSAL_AGREEMENT = 0.99
REFUSAL_FLIP_WINDOW = 0.001
#: N12-7: answerable items a site reading needs.
MIN_ANSWERABLE = 30
#: N12-8: bootstrap (passed explicitly: rag_eval.paired defaults to seed 20261123).
SEED = 20261128
RESAMPLES = 10000
#: Noise band rule of the contract gate (eval/config/noise.json, no-slice-drop rule version 2).
NOISE_PATH = "eval/config/noise.json"
MIN_GATE_N = 10
#: A comparison against a registered bound tolerates the representation error of doubles only.
EPS = 1e-9

ARMS = ("F-ANN", "H-ANN", "F-EXACT", "H-EXACT")
OVERLAP_KS = (10, 50)
METRICS = ("recall_at_5", "recall_at_10", "recall_at_20", "mrr_at_10", "ndcg_at_10")
NDCG_K = 10
FIXTURE_GATING_RULES = (
    *(f"G12-OFF-{n}" for n in range(1, 7)),
    *(f"G12-FIX-{n}" for n in range(1, 6)),
    *(f"G12-X-{n}" for n in range(1, 6)),
)
LEGS_FILE = "dense-legs.jsonl"
LEGS_MANIFEST = "manifest.json"
JSON_NAME = "dense-compare.json"
MARKDOWN_NAME = "dense-compare.md"
SLUG = re.compile(r"^[a-z0-9][a-z0-9-]{0,31}$")
RULE_ID = re.compile(r"^G12-(OFF|FIX|X|SITE)-\d+$")

EXIT_OK = 0
EXIT_USAGE = 2

RuleStatus = Literal["PASS", "FAIL", "NOT_READ", "REPORT"]


class CompareError(ValueError):
    pass


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


# ---------- leg outputs


class LegHit(_Model):
    rank: int
    chunk_id: str
    document_id: str
    document_name: str | None
    content: str
    similarity: float


class ArmLeg(_Model):
    ms: float
    dense_mode: Literal["ann", "exact"] | None
    hits: list[LegHit]


class LegRecord(_Model):
    item_id: str
    language: str
    arms: dict[str, ArmLeg]


class LegRun:
    def __init__(self, manifest: dict, records: list[LegRecord]) -> None:
        self.manifest = manifest
        self.records = records
        self.by_item = {record.item_id: record for record in records}


def load_legs(directory: Path) -> LegRun:
    directory = Path(directory)
    manifest_path = directory / LEGS_MANIFEST
    legs_path = directory / LEGS_FILE
    if not manifest_path.is_file() or not legs_path.is_file():
        raise CompareError(
            f"{repo_relative(directory)} holds no dense-leg run ({LEGS_FILE}, {LEGS_MANIFEST})"
        )
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise CompareError(f"{repo_relative(manifest_path)} is not JSON") from exc
    names = [arm.get("name") for arm in manifest.get("arms") or []]
    if names != list(ARMS):
        raise CompareError(
            f"{repo_relative(manifest_path)} does not name the four arms {', '.join(ARMS)} in order"
        )
    records: list[LegRecord] = []
    seen: set[str] = set()
    for number, line in enumerate(
        legs_path.read_text(encoding="utf-8").splitlines(), start=1
    ):
        if not line.strip():
            continue
        try:
            record = LegRecord.model_validate_json(line)
        except ValidationError as exc:
            raise CompareError(
                f"{repo_relative(legs_path)} line {number} is not a dense-leg record"
            ) from exc
        missing = [arm for arm in ARMS if arm not in record.arms]
        if missing:
            raise CompareError(
                f"{repo_relative(legs_path)} item {record.item_id} has no arm {', '.join(missing)}"
            )
        if record.item_id in seen:
            raise CompareError(
                f"{repo_relative(legs_path)} repeats item {record.item_id}"
            )
        seen.add(record.item_id)
        records.append(record)
    if not records:
        raise CompareError(f"{repo_relative(legs_path)} holds no item")
    return LegRun(manifest, records)


def restrict(run: LegRun, item_ids: Sequence[str]) -> LegRun:
    """The leg run over exactly these items (every one must be present)."""
    missing = [item_id for item_id in item_ids if item_id not in run.by_item]
    if missing:
        raise CompareError(
            f"the dense-leg run has no result for {len(missing)} item(s) of the eval set, first {missing[0]}"
        )
    return LegRun(run.manifest, [run.by_item[item_id] for item_id in item_ids])


# ---------- per-item metrics (12-GATES.md, common definitions)


def _relevant(hit: LegHit, item: GoldenItem) -> bool:
    return any(
        chunk_matches_span(hit.document_name or "", hit.content, span)
        for span in item.gold_evidence
    )


def item_metrics(ranked: Sequence[LegHit], item: GoldenItem) -> dict[str, float]:
    """recall@k: 1 when a relevant chunk is in the first k; MRR@10: 1 / rank of the first relevant chunk within 10; nDCG@10: binary
    relevance, each gold unit at its first matching rank only (rag_eval.ndcg), ideal over min(units, 10)."""
    if not item.gold_evidence:
        raise CompareError(f"answerable item {item.id} has no gold span")
    first = next(
        (rank for rank, hit in enumerate(ranked, start=1) if _relevant(hit, item)), None
    )

    def recall(k: int) -> float:
        return 1.0 if first is not None and first <= k else 0.0

    return {
        "recall_at_5": recall(5),
        "recall_at_10": recall(10),
        "recall_at_20": recall(20),
        "mrr_at_10": 1 / first if first is not None and first <= 10 else 0.0,
        "ndcg_at_10": ndcg_at_context_k(
            gold_unit_first_hits(None, item, ranked=list(ranked)), NDCG_K
        ),  # type: ignore[arg-type]
    }


# ---------- overlap and cosine


def overlap_at(arm_ids: Sequence[str], reference_ids: Sequence[str], k: int) -> float:
    """|first k ids of the arm and first k ids of the reference| / k."""
    return len(set(arm_ids[:k]) & set(reference_ids[:k])) / k


def mean_overlaps(run: LegRun) -> dict[str, dict[str, float]]:
    """Mean overlap@10 and overlap@50 of every arm against F-EXACT, over every item (no gold needed)."""
    out: dict[str, dict[str, float]] = {}
    for arm in ARMS:
        if arm == "F-EXACT":
            continue
        values: dict[str, float] = {}
        for k in OVERLAP_KS:
            per_item = [
                overlap_at(
                    [h.chunk_id for h in r.arms[arm].hits],
                    [h.chunk_id for h in r.arms["F-EXACT"].hits],
                    k,
                )
                for r in run.records
            ]
            values[f"overlap_at_{k}"] = math.fsum(per_item) / len(per_item)
        out[arm] = values
    return out


def percentile_nearest_rank(values: Sequence[float], q: float) -> float | None:
    """The nearest-rank percentile of eval/harness/query-llm-stats.mts (percentileNearestRank)."""
    if not values:
        return None
    ordered = sorted(values)
    index = min(len(ordered) - 1, max(0, math.ceil(q * len(ordered) / 100) - 1))
    return ordered[index]


def delta_cos(run: LegRun) -> list[float]:
    """For every chunk that F-EXACT and H-EXACT both return for an item: the halfvec similarity minus the float4 similarity."""
    deltas: list[float] = []
    for record in run.records:
        halfvec = {hit.chunk_id: hit.similarity for hit in record.arms["H-EXACT"].hits}
        for hit in record.arms["F-EXACT"].hits:
            if hit.chunk_id in halfvec:
                deltas.append(halfvec[hit.chunk_id] - hit.similarity)
    return deltas


class CosineDistribution(_Model):
    n: int
    mean: float | None
    p50_abs: float | None
    p99_abs: float | None
    max_abs: float | None


def cosine_distribution(deltas: Sequence[float]) -> CosineDistribution:
    absolute = [abs(d) for d in deltas]
    return CosineDistribution(
        n=len(deltas),
        mean=math.fsum(deltas) / len(deltas) if deltas else None,
        p50_abs=percentile_nearest_rank(absolute, 50),
        p99_abs=percentile_nearest_rank(absolute, 99),
        max_abs=max(absolute) if absolute else None,
    )


class Latency(_Model):
    p50_ms: float | None
    p95_ms: float | None


def arm_latency(run: LegRun) -> dict[str, Latency]:
    return {
        arm: Latency(
            p50_ms=percentile_nearest_rank([r.arms[arm].ms for r in run.records], 50),
            p95_ms=percentile_nearest_rank([r.arms[arm].ms for r in run.records], 95),
        )
        for arm in ARMS
    }


# ---------- report models


class RuleResult(_Model):
    id: str
    status: RuleStatus
    detail: list[str] = Field(default_factory=list)
    measures: dict[str, float | None] = Field(default_factory=dict)


class PairedDiff(_Model):
    n: int
    n_nonzero: int
    mean_d: float | None
    ci_low: float | None
    ci_high: float | None


class MetricMeans(_Model):
    n: int
    recall_at_5: float | None
    recall_at_10: float | None
    recall_at_20: float | None
    mrr_at_10: float | None
    ndcg_at_10: float | None


class EvalRouteReading(_Model):
    items: int
    agreement: float | None
    flips: list[str]
    flips_outside_window: list[str]
    gate_passed: bool | None
    gate_offenders: list[str]


class DenseComparison(_Model):
    schema_version: Literal[1] = 1
    mode: Literal["fixture", "site"]
    site: str | None = None
    eval_set_sha256: str
    dev_set_sha256: str | None = None
    item_ids_sha256: str
    tenant_hash: str
    iterative_scan: str
    exact_scan_cutoff: int
    limit: int
    access: str
    item_count: int
    answerable_count: int | None
    seed: int
    resamples: int
    registered: dict[str, float]
    halfvec: dict[str, float | str | bool | None]
    metrics: dict[str, MetricMeans]
    paired: dict[str, PairedDiff]
    overlap: dict[str, dict[str, float]]
    delta_cos: CosineDistribution
    latency: dict[str, Latency]
    eval_route: EvalRouteReading | None = None
    rules: list[RuleResult]
    verdict: str
    notes: list[str] = Field(default_factory=list)


def registered_numbers() -> dict[str, float]:
    return {
        "band": BAND,
        "overlap_margin": OVERLAP_MARGIN,
        "exact_overlap_min": EXACT_OVERLAP_MIN,
        "fixture_cos_max": FIXTURE_COS_MAX,
        "site_cos_p99": SITE_COS_P99,
        "site_cos_max": SITE_COS_MAX,
        "refusal_agreement": REFUSAL_AGREEMENT,
        "refusal_flip_window": REFUSAL_FLIP_WINDOW,
        "min_answerable": MIN_ANSWERABLE,
        "seed": SEED,
        "resamples": RESAMPLES,
        "ndcg_k": NDCG_K,
        "min_gate_n": MIN_GATE_N,
    }


# ---------- metrics over items


def _means(rows: list[dict[str, float]]) -> MetricMeans:
    def mean(metric: str) -> float | None:
        return math.fsum(row[metric] for row in rows) / len(rows) if rows else None

    return MetricMeans(n=len(rows), **{metric: mean(metric) for metric in METRICS})


def _paired(differences: list[float]) -> PairedDiff:
    if not differences:
        return PairedDiff(n=0, n_nonzero=0, mean_d=None, ci_low=None, ci_high=None)
    low, high = _bootstrap_interval(differences, seed=SEED, resamples=RESAMPLES)
    return PairedDiff(
        n=len(differences),
        n_nonzero=sum(1 for d in differences if d != 0),
        mean_d=math.fsum(differences) / len(differences),
        ci_low=low,
        ci_high=high,
    )


def arm_scores(
    run: LegRun, answerable: Sequence[GoldenItem]
) -> dict[str, dict[str, dict[str, float]]]:
    """Per arm, per answerable item: the five dense-leg metrics."""
    return {
        arm: {
            item.id: item_metrics(run.by_item[item.id].arms[arm].hits, item)
            for item in answerable
        }
        for arm in ARMS
    }


# ---------- rules


def fixture_cosine_rule(distribution: CosineDistribution) -> RuleResult:
    measures = {
        "n": float(distribution.n),
        "p50_abs": distribution.p50_abs,
        "p99_abs": distribution.p99_abs,
        "max_abs": distribution.max_abs,
    }
    if distribution.n == 0 or distribution.max_abs is None:
        return RuleResult(
            id="G12-FIX-2",
            status="FAIL",
            detail=["F-EXACT and H-EXACT share no chunk"],
            measures=measures,
        )
    passed = distribution.max_abs <= FIXTURE_COS_MAX + EPS
    detail = (
        []
        if passed
        else [f"max abs(delta cos) {distribution.max_abs:.6f} above {FIXTURE_COS_MAX}"]
    )
    return RuleResult(
        id="G12-FIX-2",
        status="PASS" if passed else "FAIL",
        detail=detail,
        measures=measures,
    )


def fixture_overlap_rule(overlap: dict[str, dict[str, float]]) -> RuleResult:
    measures = {
        f"{arm}:{metric}": value
        for arm, values in overlap.items()
        for metric, value in values.items()
    }
    return RuleResult(
        id="G12-FIX-6",
        status="REPORT",
        detail=["report only on the fixture"],
        measures=measures,
    )


def inputs_rule(halfvec: dict, answerable: int) -> tuple[RuleResult, list[str]]:
    """G12-SITE-0: the tenant is ready (0 missing, 0 orphans, index valid) and the gated population has at least N12-7 answerable items."""
    reasons: list[str] = []
    detail: list[str] = []
    ready = (
        halfvec.get("status") == "ready"
        and halfvec.get("missing") == 0
        and halfvec.get("orphans") == 0
        and halfvec.get("index_valid") is True
    )
    if not ready:
        reasons.append("tenant not ready")
        detail.append(
            f"copy state {halfvec.get('status')}, missing {halfvec.get('missing')}, orphans {halfvec.get('orphans')}, index valid {halfvec.get('index_valid')}"
        )
    if answerable < MIN_ANSWERABLE:
        reasons.append("golden set too small")
        detail.append(f"{answerable} answerable item(s), {MIN_ANSWERABLE} needed")
    rule = RuleResult(
        id="G12-SITE-0",
        status="PASS" if not reasons else "FAIL",
        detail=detail,
        measures={"answerable": float(answerable)},
    )
    return rule, reasons


def dense_metrics_rule(paired: dict[str, PairedDiff]) -> RuleResult:
    """G12-SITE-1: H-ANN against F-ANN, each metric's interval lower bound at or above minus the band."""
    detail: list[str] = []
    for metric in METRICS:
        stat = paired[metric]
        if stat.n == 0 or stat.ci_low is None:
            detail.append(f"{metric}: no paired item")
        elif stat.ci_low < -BAND - EPS:
            detail.append(
                f"{metric}: interval lower bound {stat.ci_low:.4f} below -{BAND}"
            )
    measures = {f"{metric}:ci_low": paired[metric].ci_low for metric in METRICS}
    return RuleResult(
        id="G12-SITE-1",
        status="FAIL" if detail else "PASS",
        detail=detail,
        measures=measures,
    )


def overlap_rule(overlap: dict[str, dict[str, float]]) -> RuleResult:
    """G12-SITE-2: mean overlap@10 and @50 of H-ANN against F-EXACT at least F-ANN's minus N12-2."""
    detail: list[str] = []
    measures: dict[str, float | None] = {}
    for k in OVERLAP_KS:
        key = f"overlap_at_{k}"
        h, f = overlap["H-ANN"][key], overlap["F-ANN"][key]
        measures[f"H-ANN:{key}"], measures[f"F-ANN:{key}"] = h, f
        if h < f - OVERLAP_MARGIN - EPS:
            detail.append(
                f"{key}: H-ANN {h:.4f} below F-ANN {f:.4f} minus {OVERLAP_MARGIN}"
            )
    return RuleResult(
        id="G12-SITE-2",
        status="FAIL" if detail else "PASS",
        detail=detail,
        measures=measures,
    )


def rounding_rule(
    overlap: dict[str, dict[str, float]], distribution: CosineDistribution
) -> RuleResult:
    """G12-SITE-3: H-EXACT against F-EXACT, mean overlap@10 at least N12-3, abs(delta cos) within N12-5."""
    detail: list[str] = []
    exact10 = overlap["H-EXACT"]["overlap_at_10"]
    if exact10 < EXACT_OVERLAP_MIN - EPS:
        detail.append(f"H-EXACT overlap_at_10 {exact10:.4f} below {EXACT_OVERLAP_MIN}")
    if (
        distribution.n == 0
        or distribution.p99_abs is None
        or distribution.max_abs is None
    ):
        detail.append("F-EXACT and H-EXACT share no chunk")
    else:
        if distribution.p99_abs > SITE_COS_P99 + EPS:
            detail.append(
                f"p99 abs(delta cos) {distribution.p99_abs:.6f} above {SITE_COS_P99}"
            )
        if distribution.max_abs > SITE_COS_MAX + EPS:
            detail.append(
                f"max abs(delta cos) {distribution.max_abs:.6f} above {SITE_COS_MAX}"
            )
    measures = {
        "H-EXACT:overlap_at_10": exact10,
        "p99_abs": distribution.p99_abs,
        "max_abs": distribution.max_abs,
    }
    return RuleResult(
        id="G12-SITE-3",
        status="FAIL" if detail else "PASS",
        detail=detail,
        measures=measures,
    )


# ---------- eval-route runs (G12-SITE-4, G12-SITE-5)


class EvalRun:
    def __init__(self, label: str, report: EvalReport, traces: list[RagTrace]) -> None:
        self.label = label
        self.report = report
        self.traces = {
            trace.item_id: trace for trace in traces if trace.item_id is not None
        }


def load_eval_run(directory: Path, label: str) -> EvalRun:
    directory = Path(directory)
    try:
        report = EvalReport.model_validate_json(
            (directory / "report.json").read_text(encoding="utf-8")
        )
    except (OSError, ValidationError, ValueError) as exc:
        raise CompareError(
            f"the {label} eval-route run in {repo_relative(directory)} has no readable report.json"
        ) from exc
    traces_path = directory / "traces.jsonl"
    try:
        traces = load_traces(traces_path) if traces_path.is_file() else []
    except (OSError, ValueError) as exc:
        raise CompareError(
            f"the {label} eval-route run in {repo_relative(directory)} has an unreadable traces.jsonl"
        ) from exc
    return EvalRun(label, report, traces)


def _near_floor(trace: RagTrace | None) -> bool | None:
    """True when the trace's top similarity is within N12-6 of the floor that decided it; None when the trace records neither."""
    refusal = trace.refusal if trace is not None else None
    if refusal is None or refusal.top_score is None or refusal.threshold is None:
        return None
    return abs(refusal.top_score - refusal.threshold) <= REFUSAL_FLIP_WINDOW + EPS


def refusal_rule(
    float4: EvalRun, halfvec: EvalRun
) -> tuple[RuleResult, EvalRouteReading]:
    """G12-SITE-4: the share of items with the same refusal decision is at least N12-6, and every item that flips has its top
    similarity within 0.001 of the floor that decided it (read from each run's trace; a flip with no recorded floor is outside)."""
    ours = {item.item_id: item for item in halfvec.report.items}
    theirs = {item.item_id: item for item in float4.report.items}
    detail: list[str] = []
    if set(ours) != set(theirs):
        detail.append(
            f"the two runs hold different items ({len(set(ours) ^ set(theirs))} not in both)"
        )
    common = sorted(set(ours) & set(theirs))
    flips = [
        item_id
        for item_id in common
        if ours[item_id].refused != theirs[item_id].refused
    ]
    outside: list[str] = []
    for item_id in flips:
        readings = [_near_floor(run.traces.get(item_id)) for run in (float4, halfvec)]
        known = [reading for reading in readings if reading is not None]
        if not known or not all(known):
            outside.append(item_id)
    agreement = (len(common) - len(flips)) / len(common) if common else None
    if agreement is None:
        detail.append("no item in both runs")
    elif agreement < REFUSAL_AGREEMENT - EPS:
        detail.append(f"agreement {agreement:.4f} below {REFUSAL_AGREEMENT}")
    if outside:
        detail.append(f"flip(s) away from the deciding floor: {', '.join(outside)}")
    rule = RuleResult(
        id="G12-SITE-4",
        status="FAIL" if detail else "PASS",
        detail=detail,
        measures={
            "agreement": agreement,
            "items": float(len(common)),
            "flips": float(len(flips)),
        },
    )
    reading = EvalRouteReading(
        items=len(common),
        agreement=agreement,
        flips=flips,
        flips_outside_window=outside,
        gate_passed=None,
        gate_offenders=[],
    )
    return rule, reading


def gate_rule(float4: EvalRun, halfvec: EvalRun) -> RuleResult:
    """G12-SITE-5: rag_eval.gate with the float4 run as the baseline finds no gated slice beyond the noise band."""
    from rag_eval.gate import evaluate_gate
    from rag_eval.phase_compare import with_min_gate_n
    from rag_eval.profile_compare import baseline_from_report

    noise = with_min_gate_n(
        NoiseConfig.model_validate_json(
            resolve_cli_path(NOISE_PATH).read_text(encoding="utf-8")
        ),
        MIN_GATE_N,
    )
    result = evaluate_gate(
        halfvec.report, baseline_from_report(float4.report, tag="float4"), noise
    )
    detail = [*result.mismatches] + [
        f"{o.slice}:{o.metric} {o.observed:.4f} vs threshold {o.threshold:.4f} ({o.kind})"
        for o in result.offenders
    ]
    return RuleResult(
        id="G12-SITE-5",
        status="PASS" if result.passed else "FAIL",
        detail=detail,
        measures={"offenders": float(len(result.offenders))},
    )


# ---------- verdicts


def fixture_verdict(rules: Sequence[RuleResult], supplied: dict[str, str]) -> str:
    """`fixture: wiring proven` only when every gating rule of G12-OFF, G12-FIX and G12-X reads PASS, here or in --rule-results."""
    statuses = {rule_id: status for rule_id, status in supplied.items()}
    for rule in rules:
        if rule.status in ("PASS", "FAIL"):
            statuses[rule.id] = rule.status
    failed = [
        rule_id for rule_id in FIXTURE_GATING_RULES if statuses.get(rule_id) == "FAIL"
    ]
    unread = [rule_id for rule_id in FIXTURE_GATING_RULES if rule_id not in statuses]
    if not failed and not unread:
        return "fixture: wiring proven"
    parts = [", ".join(failed)] if failed else []
    if unread:
        parts.append(f"not read: {', '.join(unread)}")
    return f"fixture: wiring failed ({'; '.join(parts)})"


def site_verdict(
    site: str, rules: Sequence[RuleResult], not_read: Sequence[str]
) -> str:
    if not_read:
        return f"site {site}: halfvec not read ({'; '.join(not_read)})"
    if any(rule.status == "NOT_READ" for rule in rules):
        return f"site {site}: halfvec not read (eval-route runs missing)"
    failed = [rule.id for rule in rules if rule.status == "FAIL"]
    if failed:
        return f"site {site}: halfvec not equivalent ({', '.join(failed)})"
    return f"site {site}: halfvec equivalent"


# ---------- build


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _halfvec_summary(manifest: dict) -> dict[str, float | str | bool | None]:
    raw = manifest.get("halfvec") or {}
    keys = (
        "status",
        "float4_rows",
        "copy_rows",
        "missing",
        "orphans",
        "mismatched_sample",
        "index_valid",
    )
    return {key: raw.get(key) for key in keys}


def _golden_hash_check(run: LegRun, golden_path: Path) -> str:
    digest = _sha256(Path(golden_path).read_bytes())
    if run.manifest.get("eval_set_sha256") != digest:
        raise CompareError(
            "the dense-leg run's eval-set hash differs from the eval set given with --golden"
        )
    return digest


def _dev_items(golden_path: Path) -> tuple[list[GoldenItem], str]:
    with tempfile.TemporaryDirectory() as tmp:
        dev_path = golden_for_splits(golden_path, Path(tmp) / "golden.dev.jsonl")
        return load_golden(dev_path), _sha256(dev_path.read_bytes())


def build_comparison(
    run: LegRun,
    *,
    mode: Literal["fixture", "site"],
    golden_path: Path | None = None,
    site: str | None = None,
    eval_runs: tuple[EvalRun, EvalRun] | None = None,
    rule_results: dict[str, str] | None = None,
) -> DenseComparison:
    manifest = run.manifest
    if mode == "site":
        if manifest.get("fixture") is not False:
            raise CompareError("a fixture dense-leg run is never read as a site (D-08)")
        if golden_path is None or site is None:
            raise CompareError("a site reading needs --golden and --site")
    elif manifest.get("fixture") is not True:
        raise CompareError("--fixture reads a dense-leg run made with --fixture")

    eval_hash = str(manifest.get("eval_set_sha256", ""))
    dev_hash: str | None = None
    answerable: list[GoldenItem] = []
    scope = run
    if golden_path is not None:
        eval_hash = _golden_hash_check(run, golden_path)
        if mode == "site":
            # The site's gated population: the dev items; the test items stay an unread reserve.
            items, dev_hash = _dev_items(golden_path)
        else:
            items = load_golden(golden_path)
        scope = restrict(run, [item.id for item in items])
        answerable = [item for item in items if item.answerable]

    scores = arm_scores(scope, answerable) if answerable else {arm: {} for arm in ARMS}
    metrics = {
        arm: _means([scores[arm][item.id] for item in answerable]) for arm in ARMS
    }
    paired = {
        metric: _paired(
            [
                scores["H-ANN"][item.id][metric] - scores["F-ANN"][item.id][metric]
                for item in answerable
            ]
        )
        for metric in METRICS
    }
    overlap = mean_overlaps(scope)
    distribution = cosine_distribution(delta_cos(scope))
    halfvec = _halfvec_summary(manifest)
    eval_route: EvalRouteReading | None = None
    notes: list[str] = []

    if mode == "fixture":
        rules = [fixture_cosine_rule(distribution), fixture_overlap_rule(overlap)]
        verdict = fixture_verdict(rules, rule_results or {})
        notes.append(
            "A fixture result proves wiring only and allows no site's switch (12-GATES.md, D-08)."
        )
        if golden_path is not None:
            notes.append(
                "Fixture dense-leg metrics and paired differences are report only."
            )
    else:
        assert site is not None
        inputs, not_read = inputs_rule(halfvec, len(answerable))
        rules = [
            inputs,
            dense_metrics_rule(paired),
            overlap_rule(overlap),
            rounding_rule(overlap, distribution),
        ]
        if eval_runs is None:
            rules.append(
                RuleResult(
                    id="G12-SITE-4",
                    status="NOT_READ",
                    detail=["no eval-route runs given (--eval-reports)"],
                )
            )
            rules.append(
                RuleResult(
                    id="G12-SITE-5",
                    status="NOT_READ",
                    detail=["no eval-route runs given (--eval-reports)"],
                )
            )
        else:
            float4, halfvec_run = eval_runs
            refusal, eval_route = refusal_rule(float4, halfvec_run)
            gate = gate_rule(float4, halfvec_run)
            rules += [refusal, gate]
            eval_route = eval_route.model_copy(
                update={
                    "gate_passed": gate.status == "PASS",
                    "gate_offenders": list(gate.detail),
                }
            )
        verdict = site_verdict(site, rules, not_read)
        notes.append(
            "Only the site's dev items are read; the test items stay an unread reserve."
        )

    item_ids = [record.item_id for record in scope.records]
    return DenseComparison(
        mode=mode,
        site=site,
        eval_set_sha256=eval_hash,
        dev_set_sha256=dev_hash,
        item_ids_sha256=_sha256("\n".join(sorted(item_ids)).encode("utf-8")),
        tenant_hash=str(manifest.get("tenant_hash", "")),
        iterative_scan=str(manifest.get("iterative_scan", "")),
        exact_scan_cutoff=int(manifest.get("exact_scan_cutoff", 0)),
        limit=int(manifest.get("limit", 0)),
        access=str(manifest.get("access", "off")),
        item_count=len(item_ids),
        answerable_count=len(answerable) if golden_path is not None else None,
        seed=SEED,
        resamples=RESAMPLES,
        registered=registered_numbers(),
        halfvec=halfvec,
        metrics=metrics,
        paired=paired,
        overlap=overlap,
        delta_cos=distribution,
        latency=arm_latency(scope),
        eval_route=eval_route,
        rules=rules,
        verdict=verdict,
        notes=notes,
    )


# ---------- rendering and output


def _fmt(value: float | None, digits: int = 4) -> str:
    return "-" if value is None else f"{value:.{digits}f}"


def rule_lines(report: DenseComparison) -> list[str]:
    return [
        f"{rule.id}: {rule.status}{' (' + '; '.join(rule.detail) + ')' if rule.detail and rule.status == 'FAIL' else ''}"
        for rule in report.rules
    ]


def _header_line(report: DenseComparison) -> str:
    site = f" {report.site}" if report.site else ""
    answerable = (
        f", {report.answerable_count} answerable"
        if report.answerable_count is not None
        else ""
    )
    return (
        f"Mode {report.mode}{site}; eval set `{report.eval_set_sha256[:12]}`, "
        f"{report.item_count} item(s){answerable}; iterative scan {report.iterative_scan}, "
        f"exact cutoff {report.exact_scan_cutoff}, limit {report.limit}; "
        f"seed {report.seed}, {report.resamples} resamples."
    )


def render_markdown(report: DenseComparison) -> str:
    cos = report.delta_cos
    lines = [
        "# Dense-leg reading (Phase 12, 12-GATES.md)",
        "",
        _header_line(report),
        "",
        "| Arm | Recall@5 | Recall@10 | Recall@20 | MRR@10 | nDCG@10 | overlap@10 | overlap@50 | p50 ms | p95 ms |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for arm in ARMS:
        m = report.metrics[arm]
        o = report.overlap.get(arm, {"overlap_at_10": 1.0, "overlap_at_50": 1.0})
        lat = report.latency[arm]
        lines.append(
            f"| {arm} | {_fmt(m.recall_at_5)} | {_fmt(m.recall_at_10)} | {_fmt(m.recall_at_20)} | {_fmt(m.mrr_at_10)} | {_fmt(m.ndcg_at_10)} | "
            f"{_fmt(o['overlap_at_10'])} | {_fmt(o['overlap_at_50'])} | {_fmt(lat.p50_ms, 2)} | {_fmt(lat.p95_ms, 2)} |"
        )
    lines += [
        "",
        "H-ANN minus F-ANN, paired:",
        "",
        "| Metric | n | mean d | 95% interval |",
        "| --- | --- | --- | --- |",
    ]
    for metric in METRICS:
        s = report.paired[metric]
        lines.append(
            f"| {metric} | {s.n} | {_fmt(s.mean_d)} | [{_fmt(s.ci_low)}, {_fmt(s.ci_high)}] |"
        )
    lines += [
        "",
        f"delta cos (H-EXACT minus F-EXACT): n {cos.n}, p50 abs {_fmt(cos.p50_abs, 6)}, p99 abs {_fmt(cos.p99_abs, 6)}, max abs {_fmt(cos.max_abs, 6)}",
        "",
        "| Rule | Status |",
        "| --- | --- |",
        *(f"| {rule.id} | {rule.status} |" for rule in report.rules),
        "",
        f"**{report.verdict}**",
        "",
        *(f"> {note}" for note in report.notes),
        "",
    ]
    return "\n".join(lines)


def assert_private_out(
    out: Path, *, allow_committed: bool, repo_root: Path = REPO_ROOT
) -> None:
    """The report must land in a git-ignored directory (eval/out/, eval/reports/<run>/private/, ...) unless --allow-committed-out."""
    if allow_committed:
        return
    try:
        relative = Path(out).resolve().relative_to(repo_root.resolve())
    except ValueError:
        return
    probe = relative / JSON_NAME
    result = subprocess.run(
        ["git", "check-ignore", "-q", "--no-index", str(probe)],
        cwd=repo_root,
        capture_output=True,
        check=False,
    )
    if result.returncode != 0:
        raise CompareError(
            f"--out {repo_relative(out)} is not git-ignored; write under eval/out/ or eval/reports/<run>/private/, or pass --allow-committed-out"
        )


def write_report(report: DenseComparison, out: Path) -> None:
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    (out / JSON_NAME).write_text(
        json.dumps(report.model_dump(mode="json"), sort_keys=True, indent=2) + "\n",
        encoding="utf-8",
    )
    (out / MARKDOWN_NAME).write_text(render_markdown(report), encoding="utf-8")


def read_rule_results(path: Path) -> dict[str, str]:
    try:
        raw = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise CompareError("--rule-results is not a readable JSON object") from exc
    if not isinstance(raw, dict):
        raise CompareError("--rule-results maps rule ids to PASS or FAIL")
    for rule_id, status in raw.items():
        if (
            not isinstance(rule_id, str)
            or not RULE_ID.match(rule_id)
            or status not in ("PASS", "FAIL")
        ):
            raise CompareError(
                "--rule-results maps rule ids (G12-OFF-n, G12-FIX-n, G12-X-n) to PASS or FAIL"
            )
        if rule_id.startswith("G12-SITE-"):
            raise CompareError("--rule-results takes fixture rules only")
    return {str(k): str(v) for k, v in raw.items()}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="rag_eval.dense_compare",
        description="halfvec against float4 dense legs (Phase 12, 12-GATES.md)",
    )
    parser.add_argument(
        "--dense-leg-dir",
        required=True,
        type=Path,
        help="output of eval/harness/dense-leg-run.mts",
    )
    parser.add_argument(
        "--golden",
        type=Path,
        help="the eval set the dense-leg run read (required for --site)",
    )
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument(
        "--fixture",
        action="store_true",
        help="the fixture reading (G12-FIX-2, G12-FIX-6)",
    )
    target.add_argument(
        "--site", help="the site slug of a site reading (G12-SITE-0 to G12-SITE-5)"
    )
    parser.add_argument(
        "--eval-reports",
        nargs=2,
        type=Path,
        metavar=("FLOAT4_RUN", "HALFVEC_RUN"),
        help="the two eval-route run directories",
    )
    parser.add_argument(
        "--rule-results",
        type=Path,
        help="fixture only: JSON mapping of the gating rules read elsewhere to PASS or FAIL",
    )
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument(
        "--allow-committed-out",
        action="store_true",
        help="write the report outside a git-ignored directory",
    )
    args = parser.parse_args(argv)
    try:
        if args.site is not None and not SLUG.match(args.site):
            raise CompareError(
                "--site takes a slug of lowercase letters, digits and dashes"
            )
        if args.site is not None and args.golden is None:
            raise CompareError("--site needs --golden")
        if args.fixture and args.eval_reports:
            raise CompareError("--eval-reports belongs to a site reading")
        if args.site is not None and args.rule_results:
            raise CompareError("--rule-results belongs to the fixture reading")
        out = resolve_cli_path(args.out)
        assert_private_out(out, allow_committed=args.allow_committed_out)
        run = load_legs(resolve_cli_path(args.dense_leg_dir))
        eval_runs = None
        if args.eval_reports:
            eval_runs = (
                load_eval_run(resolve_cli_path(args.eval_reports[0]), "float4"),
                load_eval_run(resolve_cli_path(args.eval_reports[1]), "halfvec"),
            )
        report = build_comparison(
            run,
            mode="fixture" if args.fixture else "site",
            golden_path=resolve_cli_path(args.golden) if args.golden else None,
            site=args.site,
            eval_runs=eval_runs,
            rule_results=read_rule_results(resolve_cli_path(args.rule_results))
            if args.rule_results
            else None,
        )
    except (CompareError, OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_USAGE
    write_report(report, out)
    for line in rule_lines(report):
        print(line)
    print(report.verdict)
    print(
        f"[Dense Compare] {report.item_count} item(s): {repo_relative(out)}/{JSON_NAME}"
    )
    return EXIT_OK


if __name__ == "__main__":
    raise SystemExit(main())
