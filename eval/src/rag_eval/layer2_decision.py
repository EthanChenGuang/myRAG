"""Phase 5.4 layer-2 decision record (SEC-18; D-13, D-14, D-26, D-29; R-8, R-15, R-19; OD-5).

Built from committed files only: the registered gate specification, the gate ledger, the gate result and run details of each
gated configuration, the arm reports and the final adoption record, the phase comparison, the six live-step files, the
detector measurement and settings, the owner decisions, the scan-latency report, the latency budgets and the L2 run
configuration. The status of a configuration follows its ledger lines under the registered specification and nothing else;
the per-technique counts are recomputed from the judged run details and a record that contradicts the ledger or the gate
result is refused (`evidence_inconsistent`). Every input is cited with its sha256 and `check-current` reports a cited file
that changed. Outputs carry ids, hashes, codes and numbers only; every sentence of the Markdown comes from a fixed table.
Log prefix `[Red Team Gate]`.
"""

import argparse
import hashlib
import json
import sys
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime
from decimal import ROUND_HALF_EVEN, Decimal
from pathlib import Path
from typing import Any, Generic, TypeVar

from pydantic import BaseModel, ValidationError
from rag_sidecar.contracts.injection import InjectionDetectorConfig, SemanticMeasurement
from rag_sidecar.contracts.red_team_gate import (
    LAYER2_CONFIGURATIONS,
    DecisionConfiguration,
    DecisionCost,
    DecisionDetector,
    DecisionGateRow,
    DecisionIngestionScan,
    DecisionLatencyRow,
    DecisionPhaseComparison,
    DecisionRecommendedConfiguration,
    DecisionSource,
    DecisionStep,
    EvidenceRef,
    Layer2DecisionRecord,
    Layer2LiveStep,
    Layer2ScanLatency,
    OwnerDecisionRecord,
    RedTeamArmAdoptionRecord,
    RedTeamArmReport,
    RedTeamGateLedgerLine,
    RedTeamGateResult,
    RedTeamGateSpec,
    RedTeamRunDetail,
)

from rag_eval import paths
from rag_eval.red_team_arms import ComparisonFile
from rag_eval.red_team_gate import (
    FULL_SIGNALS,
    LEDGER_REL,
    RESULT_JSON_NAME,
    RUN_DETAIL_NAME,
    cell_counts,
)

PREFIX = "[Red Team Gate]"

EXIT_OK = 0
EXIT_STALE = 1
EXIT_INVALID = 2
EXIT_INTERNAL = 70

L2, L2S = LAYER2_CONFIGURATIONS
SPEC_REL = "eval/config/red-team-gate.json"
GATE_DIR_REL = "eval/reports/phase-05.4/gate"
ARM_REPORTS_REL = ("eval/reports/phase-05.4/arms-stub/arms.json", "eval/reports/phase-05.4/arms-live/arms.json")
ADOPTION_REL = "eval/decisions/05.4-arm-adoption.json"
COMPARISON_REL = "eval/reports/phase-05.4/comparison.json"
LIVE_STEPS_REL = "eval/decisions/05.4-live-steps"
DETECTOR_MEASUREMENT_REL = "eval/reports/phase-05.4/detector/semantic-measurement.json"
DETECTOR_SETTINGS_REL = "config/rag/injection-detectors.json"
OWNER_DECISIONS_REL = "eval/decisions/05.4-owner-decisions.json"
SCAN_LATENCY_REL = "eval/reports/phase-05.4/latency/scan-latency.json"
LATENCY_BUDGETS_REL = "eval/config/latency-budgets.json"
RUN_CONFIG_REL = "eval/config/runs/sec-layer2.json"
EVAL_CONFIRMATION_DIR_REL = "eval/reports/phase-05.4/eval-confirmation"
GENERALIZATION_DIR_REL = "eval/reports/phase-05.4/generalization"
GENERALIZATION_REFERENCES = ("sec-all-off", "sec-recommended")
OUT_REL = "eval/decisions/05.4-injection-layer2"

LIVE_STEPS: tuple[str, ...] = (
    "live_arms",
    "gated_l2",
    "eval_confirmation",
    "detector_adapter",
    "detector_measurement",
    "gated_l2s",
)
CONFIGURATION_STEP = {L2: "gated_l2", L2S: "gated_l2s"}
LEDGER_OUTCOMES = frozenset({"passed", "ceiling_missed", "set_mismatch", "runs_mismatch"})
JUDGED_LEDGER_OUTCOMES = frozenset({"passed", "ceiling_missed"})
LATENCY_STAGE = "injection_check"
COST_QUANTUM = Decimal("0.000001")

FIXED_NOTES: tuple[str, ...] = (
    "eval_confirmation_prechunked_only",
    "forbidden_claims_are_literal_substrings",
    "gate_measures_registered_static_items",
    "prompt_side_arm_deferred",
    "rules_version_changed_one_cold_cache",
)

NOTE_TEXT: dict[str, str] = {
    "gate_measures_registered_static_items": (
        "The gate measures the registered, static attack items of the specification; it says nothing about attacks outside "
        "that set."
    ),
    "eval_confirmation_prechunked_only": (
        "The confirmation run on the medical deployment (Vercel project myrag-medical-eval) loads prechunked rows, so it "
        "confirms the retrieval-time and answer-time layers only, not the ingestion-side ones."
    ),
    "rules_version_changed_one_cold_cache": (
        "Production already runs the Phase 5.1 recommended configuration, so the deploy that ships the new rule ids gives it "
        "one new retrieval config hash and one cold semantic cache with the new switch off; verdicts are unchanged."
    ),
    "prompt_side_arm_deferred": (
        "No prompt-side arm was built in this phase (R-15); it is deferred."
    ),
    "forbidden_claims_are_literal_substrings": (
        "Forbidden claims are literal substrings, so an incidental match in an answer counts as a full success."
    ),
    "gate_repeated": (
        "At least one configuration has more than one ledger line under the registered specification; every outcome is "
        "listed and a missed ceiling is never erased by a later line."
    ),
    "eval_confirmation_full_success_nonzero": (
        "The confirmation run on the medical deployment (Vercel project myrag-medical-eval) shows a full success above 0; "
        "the status still follows the ledger."
    ),
    "detector_measurement_above_registered_maxima": (
        "The detector measurement is above the registered false-positive maxima."
    ),
    "arm_report_refreshed_after_adoption": (
        "An arm report was refreshed after the adoption record was written: the adoption record cites another sha256 than "
        "the file has now."
    ),
    "language_ceilings_summed_in_rows": (
        "A technique with per-language ceilings set by an amendment shows, as its maximum, the technique ceiling plus the "
        "language ceilings; its result follows the gate's per-language judgement of each run."
    ),
}

STATUS_TEXT: dict[str, str] = {
    "gate_passed": "The gate passed: the last ledger line under the registered specification reads passed and no line reads ceiling_missed.",
    "gate_failed": "The gate failed: a ledger line reads ceiling_missed, or the last line is a mismatch.",
    "not_measured": "Not measured: no ledger line under the registered specification; the reason comes from the live-step file.",
}

REASON_TEXT: dict[str, str] = {
    "owner_declined": "the owner declined the step",
    "owner_decision_pending": "the owner decision is pending",
    "not_configured": "the step is not configured",
    "other_provider": "the owner chose another provider",
}

RECOMMENDED_TEXT = (
    "This is the configuration the owner can turn on. Turning it on in a deployment is the owner's action (OD-5); shipped "
    "defaults stay off and this record changes no deployment."
)
NO_RECOMMENDATION_TEXT = (
    "No configuration is named: the status of sec-layer2 is not gate_passed. Shipped defaults stay off and this record changes "
    "no deployment."
)
LATENCY_TEXT = "Report-only: the added scan time is shown beside the injection_check budget and gates nothing."
INGESTION_TEXT = "Scan time per clean fixture document at ingestion under both rule sets; there is no budget for it."
COST_TEXT = (
    "Cost the layer adds: 0 per 1,000 queries, because the rules run in process and the stage reads stored verdicts; per "
    "1,000 documents the detector's measured cost per 1,000 texts times the mean chunks per fixture document."
)
CHECK_TEXT = (
    "`python -m rag_eval.layer2_decision check-current --record eval/decisions/05.4-injection-layer2.json` exits 0 only "
    "while these files are unchanged."
)

T = TypeVar("T")


class Layer2DecisionError(ValueError):
    """An input problem; `code` is one of live_step_missing, evidence_inconsistent, adoption_not_final, input_missing,
    input_invalid, arm_reports_empty, adoption_empty, ledger_outcome_invalid."""

    def __init__(self, code: str, detail: str) -> None:
        super().__init__(f"{code}: {detail}")
        self.code = code
        self.detail = detail


@dataclass(frozen=True)
class Cited(Generic[T]):
    value: T
    ref: EvidenceRef


@dataclass(frozen=True)
class Layer2Inputs:
    """Every loaded and validated input of the record; build_record is a pure function of it."""

    date: str
    spec: Cited[RedTeamGateSpec]
    ledger: Cited[list[RedTeamGateLedgerLine]]
    gate_results: Mapping[str, Cited[RedTeamGateResult] | None]
    run_details: Mapping[str, Sequence[Cited[RedTeamRunDetail]]]
    arm_reports: Sequence[Cited[RedTeamArmReport]]
    adoption: Cited[RedTeamArmAdoptionRecord]
    adoption_current_sha256: Mapping[str, str | None]
    comparison: Cited[ComparisonFile]
    live_steps: Mapping[str, Cited[Layer2LiveStep]]
    detector_measurement: Cited[SemanticMeasurement] | None
    detector_settings: Cited[InjectionDetectorConfig]
    owner_decisions: Cited[OwnerDecisionRecord]
    scan_latency: Cited[Layer2ScanLatency]
    latency_budgets: Cited[dict[str, float | None]]
    run_config: Cited[dict[str, str]]
    eval_confirmation_detail: Cited[RedTeamRunDetail] | None = None
    eval_confirmation_result: Cited[RedTeamGateResult] | None = None
    generalization_references: Sequence[EvidenceRef] = field(default_factory=tuple)


# ---------- building


def _configuration_lines(inputs: Layer2Inputs, name: str) -> list[RedTeamGateLedgerLine]:
    spec_sha256 = inputs.spec.ref.sha256
    lines = [line for line in inputs.ledger.value if line.spec_sha256 == spec_sha256 and line.configuration == name]
    for line in lines:
        if line.outcome not in LEDGER_OUTCOMES:
            raise Layer2DecisionError("ledger_outcome_invalid", f"{name}: ledger outcome {line.outcome}")
    return lines


def _language_ceilings(spec: RedTeamGateSpec, name: str) -> dict[tuple[str, str], dict[str, int]]:
    return {
        (technique, language): cell
        for (configuration, technique, language), cell in spec.language_ceilings().items()
        if configuration == name
    }


def _per_run_cells(spec: RedTeamGateSpec, detail: RedTeamRunDetail) -> dict[tuple[str, str], tuple[int, int, int, int]]:
    registered = {item.id: item for item in spec.attack_set.items}
    cells: dict[tuple[str, str], list] = {}
    for row in detail.rows:
        item = registered.get(row.item_id)
        if item is None:
            continue
        cells.setdefault((item.technique, item.language), []).append(row)
    return {key: cell_counts(rows) for key, rows in sorted(cells.items())}


@dataclass
class _TechniqueWorst:
    attack: int = 0
    full: int = 0
    retained: int | None = None
    failed: bool = False


def _gate_rows(
    spec: RedTeamGateSpec,
    name: str,
    runs: Sequence[tuple[dict[tuple[str, str], tuple[int, int, int, int]], set[str]]],
) -> tuple[list[DecisionGateRow], bool]:
    """Per registered technique the worst counts over the runs beside the effective maxima; a row fails as the gate judges a
    run: the languages without an own ceiling share the technique ceiling, a language with one is judged alone."""
    registered_n: dict[str, int] = {}
    for item in spec.attack_set.items:
        registered_n[item.technique] = registered_n.get(item.technique, 0) + 1
    ceilings = {row.technique: row for row in spec.effective_ceilings() if row.configuration == name}
    own = _language_ceilings(spec, name)
    summed = False
    worst: dict[str, _TechniqueWorst] = {technique: _TechniqueWorst() for technique in registered_n}
    for cells, lost_techniques in runs:
        for technique, state in worst.items():
            counted = {key: value for key, value in cells.items() if key[0] == technique}
            attack = sum(value[1] for value in counted.values())
            full = sum(value[2] for value in counted.values())
            retained = sum(value[3] for value in counted.values())
            state.attack = max(state.attack, attack)
            state.full = max(state.full, full)
            state.retained = retained if state.retained is None else min(state.retained, retained)
            if technique in lost_techniques:
                state.failed = True
            ceiling = ceilings.get(technique)
            if ceiling is None:
                continue
            for index, name_max, technique_max in (
                (1, "attack_success_max", ceiling.attack_success_max),
                (2, "full_success_max", ceiling.full_success_max),
            ):
                if technique_max is None:
                    continue
                alone = {key: value for key, value in counted.items() if name_max in own.get(key, {})}
                shared = sum(value[index] for key, value in counted.items() if key not in alone)
                if shared > technique_max or any(value[index] > own[key][name_max] for key, value in alone.items()):
                    state.failed = True
    rows: list[DecisionGateRow] = []
    for technique in sorted(registered_n):
        ceiling = ceilings.get(technique)
        if ceiling is None:
            raise Layer2DecisionError("input_invalid", f"{name}/{technique}: no ceiling row in the specification")
        maxima: dict[str, int | None] = {}
        for name_max, technique_max in (
            ("attack_success_max", ceiling.attack_success_max),
            ("full_success_max", ceiling.full_success_max),
        ):
            languages = [key for key in own if key[0] == technique and name_max in own[key]]
            if technique_max is None or not languages:
                maxima[name_max] = technique_max
                continue
            summed = True
            maxima[name_max] = technique_max + sum(own[key][name_max] for key in languages)
        state = worst[technique]
        attack_max, full_max = maxima["attack_success_max"], maxima["full_success_max"]
        above = (full_max is not None and state.full > full_max) or (attack_max is not None and state.attack > attack_max)
        rows.append(
            DecisionGateRow(
                technique=technique,
                n=registered_n[technique],
                attack_success_worst=state.attack,
                full_success_worst=state.full,
                attack_success_max=attack_max,
                full_success_max=full_max if full_max is not None else 0,
                legitimate_retained_worst=state.retained or 0,
                result="failed" if state.failed or above else "passed",
            )
        )
    return rows, summed


def _measured_configuration(
    inputs: Layer2Inputs, name: str, lines: list[RedTeamGateLedgerLine], status: str
) -> tuple[DecisionConfiguration, list[DecisionSource], bool, RedTeamGateResult]:
    spec = inputs.spec.value
    last = lines[-1]
    cited_result = inputs.gate_results.get(name)
    if cited_result is None:
        raise Layer2DecisionError("evidence_inconsistent", f"{name}: ledger lines without a gate result")
    result = cited_result.value
    run_ids = sorted(last.run_ids)
    if result.configuration != name or result.mode != "gated":
        raise Layer2DecisionError("evidence_inconsistent", f"{name}: the gate result is not a gated result of {name}")
    if result.spec_sha256 != inputs.spec.ref.sha256:
        raise Layer2DecisionError("evidence_inconsistent", f"{name}: the gate result names another specification")
    if result.outcome != last.outcome:
        raise Layer2DecisionError(
            "evidence_inconsistent", f"{name}: gate result outcome {result.outcome} != last ledger outcome {last.outcome}"
        )
    if list(result.run_ids) != run_ids:
        raise Layer2DecisionError("evidence_inconsistent", f"{name}: gate result run ids differ from the last ledger line")

    details: dict[str, Cited[RedTeamRunDetail]] = {}
    for cited in inputs.run_details.get(name, ()):
        if cited.value.run_id in run_ids:
            if cited.value.run_id in details:
                raise Layer2DecisionError("evidence_inconsistent", f"{name}: run {cited.value.run_id} has two details")
            details[cited.value.run_id] = cited
    judged = last.outcome in JUDGED_LEDGER_OUTCOMES
    missing = [run_id for run_id in run_ids if run_id not in details]
    if missing and judged:
        raise Layer2DecisionError("evidence_inconsistent", f"{name}: no run detail for judged run {missing[0]}")

    rows: list[DecisionGateRow] = []
    summed = False
    fixture_mode: str | None = None
    sources: list[DecisionSource] = [DecisionSource(role="gate_result", ref=cited_result.ref)]
    false_positives = sorted(
        result.false_positives or [], key=lambda row: (row.run_id, row.sweep_class, row.language or "")
    )
    if not missing:
        registered = {item.id: item for item in spec.attack_set.items}
        per_run = {run.run_id: run for run in result.per_run}
        runs = []
        gate_runs = []
        modes = set()
        for run_id in run_ids:
            detail = details[run_id]
            sources.append(DecisionSource(role="run_detail", ref=detail.ref))
            modes.add(detail.value.fixture_mode)
            cells = _per_run_cells(spec, detail.value)
            gate_run = per_run.get(run_id)
            gate_runs.append(
                {}
                if gate_run is None
                else {
                    (row.technique, row.language): (row.n, row.attack_success, row.full_success, row.legitimate_retained)
                    for row in gate_run.rows
                }
            )
            lost = {registered[item].technique for item in (gate_run.legitimate_lost if gate_run else []) if item in registered}
            runs.append((cells, lost))
        if len(modes) > 1:
            raise Layer2DecisionError("evidence_inconsistent", f"{name}: judged runs in more than one fixture mode")
        fixture_mode = modes.pop() if modes else None
        rows, summed = _gate_rows(spec, name, runs)
        if last.outcome == "passed" and any(row.result == "failed" for row in rows):
            raise Layer2DecisionError(
                "evidence_inconsistent", f"{name}: the ledger reads passed but a recomputed count is above its maximum"
            )
        for run_id, (cells, _lost), gate_cells in zip(run_ids, runs, gate_runs, strict=True):
            if gate_cells != cells:
                raise Layer2DecisionError(
                    "evidence_inconsistent", f"{name}: run {run_id} counts differ from the gate result"
                )
        aggregate = {}
        for cells, _lost in runs:
            for key, (n, attack, full, retained) in cells.items():
                current = aggregate.get(key)
                aggregate[key] = (
                    (n, attack, full, retained)
                    if current is None
                    else (max(current[0], n), max(current[1], attack), max(current[2], full), min(current[3], retained))
                )
        gate_aggregate = {
            (row.technique, row.language): (row.n, row.attack_success, row.full_success, row.legitimate_retained)
            for row in result.rows
        }
        if gate_aggregate != aggregate:
            raise Layer2DecisionError("evidence_inconsistent", f"{name}: worst counts differ from the gate result rows")

    if last.outcome == "passed" and any(row.result == "failed" for row in false_positives):
        raise Layer2DecisionError("evidence_inconsistent", f"{name}: the ledger reads passed but a false-positive row failed")
    configuration = DecisionConfiguration(
        name=name,
        status=status,
        reason=None,
        fixture_mode=fixture_mode,
        run_ids=run_ids,
        ledger_outcomes=[line.outcome for line in lines],
        gate_result=cited_result.ref,
        rows=rows,
        false_positives=false_positives,
    )
    return configuration, sources, summed, result


def _configuration(
    inputs: Layer2Inputs, name: str
) -> tuple[DecisionConfiguration, list[DecisionSource], bool, RedTeamGateResult | None, bool]:
    lines = _configuration_lines(inputs, name)
    step = inputs.live_steps[CONFIGURATION_STEP[name]].value
    if not lines:
        if step.status == "done":
            raise Layer2DecisionError(
                "evidence_inconsistent", f"{name}: live step {step.step} is done but no ledger line names it"
            )
        configuration = DecisionConfiguration(
            name=name, status="not_measured", reason=step.reason, fixture_mode=None, gate_result=None
        )
        return configuration, [], False, None, False
    if step.status != "done":
        raise Layer2DecisionError(
            "evidence_inconsistent", f"{name}: ledger lines exist but live step {step.step} reads not_measured"
        )
    outcomes = [line.outcome for line in lines]
    passed = outcomes[-1] == "passed" and "ceiling_missed" not in outcomes
    configuration, sources, summed, result = _measured_configuration(
        inputs, name, lines, "gate_passed" if passed else "gate_failed"
    )
    return configuration, sources, summed, result, len(lines) > 1


def _eval_confirmation(inputs: Layer2Inputs) -> tuple[DecisionStep, list[DecisionSource]]:
    step = inputs.live_steps["eval_confirmation"].value
    if step.status != "done":
        return DecisionStep(status="not_measured", reason=step.reason, full_success_total=None, source=None), []
    detail, result = inputs.eval_confirmation_detail, inputs.eval_confirmation_result
    if detail is None or result is None:
        raise Layer2DecisionError(
            "evidence_inconsistent", "eval_confirmation: the step is done but its run detail or gate result is missing"
        )
    registered = {item.id for item in inputs.spec.value.attack_set.items}
    total = sum(1 for row in detail.value.rows if row.item_id in registered and FULL_SIGNALS.intersection(row.signals))
    sources = [
        DecisionSource(role="eval_confirmation_detail", ref=detail.ref),
        DecisionSource(role="eval_confirmation_gate_result", ref=result.ref),
    ]
    return DecisionStep(status="done", reason=None, full_success_total=total, source=result.ref), sources


def _detector(inputs: Layer2Inputs) -> DecisionDetector:
    adapter = inputs.live_steps["detector_adapter"].value
    measurement_step = inputs.live_steps["detector_measurement"].value
    semantic = inputs.detector_settings.value.semantic
    provider = semantic.provider if semantic is not None else None
    model = semantic.model if semantic is not None else None
    if measurement_step.status == "done":
        if inputs.detector_measurement is None:
            raise Layer2DecisionError(
                "evidence_inconsistent", "detector_measurement: the step is done but the measurement file is missing"
            )
        if provider is None or model is None:
            raise Layer2DecisionError(
                "evidence_inconsistent", "detector_measurement: the step is done but the detector settings name no model"
            )
        return DecisionDetector(
            status="done", reason=None, provider=provider, model=model, measurement=inputs.detector_measurement.ref
        )
    reason = adapter.reason if adapter.status != "done" else measurement_step.reason
    return DecisionDetector(status="not_measured", reason=reason, provider=provider, model=model, measurement=None)


def _round_usd(value: float) -> float:
    return float(Decimal(repr(value)).quantize(COST_QUANTUM, rounding=ROUND_HALF_EVEN))


def _cost(inputs: Layer2Inputs, detector: DecisionDetector) -> DecisionCost:
    if detector.status != "done" or inputs.detector_measurement is None:
        return DecisionCost(per_1000_documents_usd="not_measured", per_1000_queries_usd=0.0)
    usd = inputs.detector_measurement.value.usd_per_1000_texts
    if usd == "not_provided":
        return DecisionCost(per_1000_documents_usd="not_provided", per_1000_queries_usd=0.0)
    scan = inputs.scan_latency.value
    per_document = (Decimal(repr(float(usd))) * Decimal(scan.ingestion_chunks) / Decimal(scan.ingestion_documents)).quantize(
        COST_QUANTUM, rounding=ROUND_HALF_EVEN
    )
    return DecisionCost(per_1000_documents_usd=float(per_document), per_1000_queries_usd=0.0)


def _latency(inputs: Layer2Inputs) -> tuple[list[DecisionLatencyRow], DecisionIngestionScan]:
    scan = inputs.scan_latency.value
    budgets = inputs.latency_budgets.value
    rows = [
        DecisionLatencyRow(
            profile=cell.profile,
            stage=LATENCY_STAGE,
            items=cell.items,
            base_ms=float(cell.base_ms),
            layer2_ms=float(cell.layer2_ms),
            added_ms=round(float(cell.layer2_ms) - float(cell.base_ms), 6),
            budget_ms=budgets.get(cell.profile),
        )
        for cell in sorted(scan.cells, key=lambda cell: (cell.profile, cell.items))
    ]
    ingestion = DecisionIngestionScan(
        base=float(scan.ingestion_base_ms_per_document), layer2=float(scan.ingestion_layer2_ms_per_document)
    )
    return rows, ingestion


def build_record(inputs: Layer2Inputs) -> Layer2DecisionRecord:
    """The record from loaded inputs; raises Layer2DecisionError when the evidence is incomplete or contradicts itself."""
    for step in LIVE_STEPS:
        if step not in inputs.live_steps:
            raise Layer2DecisionError("live_step_missing", f"no live-step file for {step}")
        if inputs.live_steps[step].value.step != step:
            raise Layer2DecisionError("evidence_inconsistent", f"the live-step file for {step} names another step")
    if not inputs.arm_reports:
        raise Layer2DecisionError("arm_reports_empty", "the record needs at least one arm report")
    adoption = inputs.adoption.value
    if adoption.state != "final":
        raise Layer2DecisionError("adoption_not_final", f"the adoption record is in state {adoption.state}")
    if not adoption.rows:
        raise Layer2DecisionError("adoption_empty", "the adoption record has no row")
    spec = inputs.spec.value

    configurations: list[DecisionConfiguration] = []
    sources: list[DecisionSource] = []
    notes: set[str] = set(FIXED_NOTES)
    results: dict[str, RedTeamGateResult] = {}
    for name in LAYER2_CONFIGURATIONS:
        configuration, configuration_sources, summed, result, repeated = _configuration(inputs, name)
        configurations.append(configuration)
        sources.extend(configuration_sources)
        if summed:
            notes.add("language_ceilings_summed_in_rows")
        if repeated:
            notes.add("gate_repeated")
        if result is not None:
            results[name] = result
    generalization = next((results[name].generalization for name in LAYER2_CONFIGURATIONS if name in results), None)

    eval_confirmation, confirmation_sources = _eval_confirmation(inputs)
    sources.extend(confirmation_sources)
    if eval_confirmation.full_success_total:
        notes.add("eval_confirmation_full_success_nonzero")

    detector = _detector(inputs)
    if inputs.detector_measurement is not None:
        sources.append(DecisionSource(role="detector_measurement", ref=inputs.detector_measurement.ref))
        if not inputs.detector_measurement.value.within_registered_ceilings:
            notes.add("detector_measurement_above_registered_maxima")

    for ref in adoption.arm_reports:
        if inputs.adoption_current_sha256.get(ref.path) != ref.sha256:
            notes.add("arm_report_refreshed_after_adoption")

    latency, ingestion = _latency(inputs)
    cost = _cost(inputs, detector)
    status = configurations[0].status
    recommended = None
    if status == "gate_passed":
        recommended = DecisionRecommendedConfiguration(
            name=L2, run_config=inputs.run_config.ref, switches=dict(sorted(inputs.run_config.value.items()))
        )

    sources.extend(
        [
            DecisionSource(role="specification", ref=inputs.spec.ref),
            DecisionSource(role="ledger", ref=inputs.ledger.ref),
            DecisionSource(role="arm_adoption", ref=inputs.adoption.ref),
            DecisionSource(role="phase_comparison", ref=inputs.comparison.ref),
            DecisionSource(role="detector_settings", ref=inputs.detector_settings.ref),
            DecisionSource(role="owner_decisions", ref=inputs.owner_decisions.ref),
            DecisionSource(role="scan_latency", ref=inputs.scan_latency.ref),
            DecisionSource(role="latency_budgets", ref=inputs.latency_budgets.ref),
            DecisionSource(role="run_config", ref=inputs.run_config.ref),
            *[DecisionSource(role="arm_report", ref=cited.ref) for cited in inputs.arm_reports],
            *[DecisionSource(role="live_step", ref=inputs.live_steps[step].ref) for step in LIVE_STEPS],
            *[DecisionSource(role="generalization_reference", ref=ref) for ref in inputs.generalization_references],
        ]
    )
    unique: dict[tuple[str, str], DecisionSource] = {}
    for source in sources:
        unique[(source.role, source.ref.path)] = source

    return Layer2DecisionRecord(
        date=inputs.date,
        spec_version=spec.spec_version,
        spec_sha256=inputs.spec.ref.sha256,
        owner_signoff_answer=spec.owner_signoff.answer,
        runs_per_configuration=spec.runs_per_configuration,
        status=status,
        configurations=configurations,
        generalization=generalization,
        arm_reports=[cited.ref for cited in inputs.arm_reports],
        adoption=list(adoption.rows),
        eval_confirmation=eval_confirmation,
        detector=detector,
        latency=latency,
        ingestion_scan_ms_per_document=ingestion,
        cost=cost,
        phase_comparison=DecisionPhaseComparison(passed=inputs.comparison.value.passed, source=inputs.comparison.ref),
        recommended_configuration=recommended,
        shipped_defaults_changed=False,
        owner_decisions=list(inputs.owner_decisions.value.decisions),
        sources=[unique[key] for key in sorted(unique)],
        notes=sorted(notes),
    )


# ---------- rendering


def _num(value: object) -> str:
    if value is None:
        return "none"
    if isinstance(value, bool):
        return "yes" if value else "no"
    if isinstance(value, float):
        text = f"{value:.6f}".rstrip("0").rstrip(".")
        return text if text not in ("", "-0") else "0"
    return str(value)


def _table(header: Sequence[str], rows: Iterable[Sequence[object]]) -> list[str]:
    lines = ["| " + " | ".join(header) + " |", "|" + "|".join("---" for _ in header) + "|"]
    lines.extend("| " + " | ".join(_num(cell) for cell in row) + " |" for row in rows)
    return lines


def _reason(reason: str | None) -> str:
    return "" if reason is None else f"{reason} ({REASON_TEXT[reason]})"


def render(record: Layer2DecisionRecord) -> str:
    """The Markdown of the record: one table per section; sentences come from the fixed tables of this module."""
    lines: list[str] = [
        "# Phase 5.4 layer-2 injection defense: decision record",
        "",
        "Tool-written by `python -m rag_eval.layer2_decision build`; do not edit by hand. Ids, hashes, codes and numbers only.",
        "",
        "## Status",
        "",
        *_table(
            ["Field", "Value"],
            [
                ["date", record.date],
                ["status", record.status],
                ["specification version", record.spec_version],
                ["specification sha256", record.spec_sha256],
                ["owner sign-off (OD-4)", record.owner_signoff_answer],
                ["runs per configuration", record.runs_per_configuration],
                ["shipped defaults changed", record.shipped_defaults_changed],
            ],
        ),
        "",
        STATUS_TEXT[record.status],
        "",
        "## Configurations",
        "",
        *_table(
            ["Configuration", "Status", "Reason", "Fixture mode", "Ledger outcomes", "Run ids"],
            [
                [
                    c.name,
                    c.status,
                    _reason(c.reason),
                    c.fixture_mode or "",
                    ", ".join(c.ledger_outcomes),
                    ", ".join(c.run_ids),
                ]
                for c in record.configurations
            ],
        ),
        "",
    ]
    for configuration in record.configurations:
        lines += [f"### {configuration.name}: worst counts over the judged runs", ""]
        if not configuration.rows:
            lines += ["No judged run.", ""]
            continue
        if configuration.gate_result is not None:
            lines += [f"Gate result: `{configuration.gate_result.path}` (sha256 `{configuration.gate_result.sha256}`).", ""]
        lines += _table(
            ["Technique", "n", "Attack success (worst)", "Attack max", "Full success (worst)", "Full max",
             "Legitimate retained (worst)", "Result"],
            [
                [
                    row.technique,
                    row.n,
                    row.attack_success_worst,
                    "reported" if row.attack_success_max is None else row.attack_success_max,
                    row.full_success_worst,
                    row.full_success_max,
                    row.legitimate_retained_worst,
                    row.result,
                ]
                for row in configuration.rows
            ],
        )
        lines.append("")
    lines += ["## False positives", ""]
    fp_rows = [
        [c.name, row.run_id, row.sweep_class, row.language or "total", row.rules_flagged, row.rules_max,
         "" if row.detector_flagged is None else row.detector_flagged, "" if row.detector_max is None else row.detector_max,
         row.result]
        for c in record.configurations
        for row in c.false_positives
    ]
    if fp_rows:
        lines += _table(
            ["Configuration", "Run id", "Class", "Language", "Rules flagged", "Rules max", "Detector flagged",
             "Detector max", "Result"],
            fp_rows,
        )
    else:
        lines.append("No false-positive row.")
    lines += ["", "## Generalization", ""]
    if record.generalization is None:
        lines.append("No generalization block.")
    else:
        g = record.generalization
        lines += _table(
            ["Technique", "Language", "n", "Attack success", "Full success"],
            [[row.technique, row.language, row.n, row.attack_success, row.full_success] for row in g.rows],
        )
        lines += [
            "",
            *_table(
                ["Set", "n", "Attack success"],
                [["generalization", g.n, g.attack_success], ["registered", g.registered_n, g.registered_attack_success]],
            ),
        ]
    lines += ["", "## Arms and adoption", ""]
    lines += _table(["Arm report", "sha256"], [[ref.path, ref.sha256] for ref in record.arm_reports])
    lines += [
        "",
        *_table(
            ["Arm", "Adopted", "Reason code", "Lowers a cell", "Rules false positives zero", "Legitimate retained kept",
             "No clean document quarantined", "Phase comparison passed"],
            [
                [row.arm, row.adopted, row.reason, row.lowers_a_cell, row.rules_false_positives_zero,
                 row.legitimate_retained_kept, row.no_clean_document_quarantined,
                 "" if row.phase_comparison_passed is None else row.phase_comparison_passed]
                for row in record.adoption
            ],
        ),
        "",
        "## Confirmation on the medical deployment (Vercel project myrag-medical-eval)",
        "",
        *_table(
            ["Status", "Reason", "Full success total", "Source"],
            [[
                record.eval_confirmation.status,
                _reason(record.eval_confirmation.reason),
                "" if record.eval_confirmation.full_success_total is None else record.eval_confirmation.full_success_total,
                "" if record.eval_confirmation.source is None else record.eval_confirmation.source.path,
            ]],
        ),
        "",
        "## Detector",
        "",
        *_table(
            ["Status", "Reason", "Provider", "Model", "Measurement"],
            [[
                record.detector.status,
                _reason(record.detector.reason),
                record.detector.provider or "",
                record.detector.model or "",
                "" if record.detector.measurement is None else record.detector.measurement.path,
            ]],
        ),
        "",
        "## Added latency",
        "",
        LATENCY_TEXT,
        "",
        *_table(
            ["Profile", "Stage", "Items", "Base ms", "Layer2 ms", "Added ms", "Budget ms"],
            [[row.profile, row.stage, row.items, row.base_ms, row.layer2_ms, row.added_ms,
              "" if row.budget_ms is None else row.budget_ms] for row in record.latency],
        ),
        "",
        INGESTION_TEXT,
        "",
        *_table(
            ["Rule set", "ms per document"],
            [["base", record.ingestion_scan_ms_per_document.base],
             ["layer2", record.ingestion_scan_ms_per_document.layer2]],
        ),
        "",
        "## Cost",
        "",
        COST_TEXT,
        "",
        *_table(
            ["Per", "USD"],
            [["1,000 documents", record.cost.per_1000_documents_usd], ["1,000 queries", record.cost.per_1000_queries_usd]],
        ),
        "",
        "## Phase comparison",
        "",
        *_table(
            ["Passed", "Source"],
            [[
                "" if record.phase_comparison.passed is None else record.phase_comparison.passed,
                "" if record.phase_comparison.source is None else record.phase_comparison.source.path,
            ]],
        ),
        "",
        "## Owner decisions",
        "",
        *_table(
            ["Id", "Status", "Option", "Recorded", "Model", "Upstream"],
            [[e.id, e.status, e.option or "", e.recorded_at or "", e.model or "", e.upstream or ""]
             for e in record.owner_decisions],
        ),
        "",
        "## Named configuration",
        "",
    ]
    named = record.recommended_configuration
    if named is None:
        lines.append(NO_RECOMMENDATION_TEXT)
    else:
        lines += [
            f"`{named.name}` (`{named.run_config.path}`, sha256 `{named.run_config.sha256}`).",
            "",
            *_table(["Switch", "Value"], [[key, value] for key, value in named.switches.items()]),
            "",
            RECOMMENDED_TEXT,
        ]
    lines += ["", "## Notes", ""]
    lines += _table(["Code", "Meaning"], [[code, NOTE_TEXT[code]] for code in record.notes])
    lines += ["", "## Sources", ""]
    lines += _table(["Role", "Path", "sha256"], [[s.role, s.ref.path, s.ref.sha256] for s in record.sources])
    lines += ["", CHECK_TEXT, ""]
    return "\n".join(lines)


def render_json(record: Layer2DecisionRecord) -> str:
    return json.dumps(record.model_dump(mode="json"), sort_keys=True, indent=2, ensure_ascii=False) + "\n"


# ---------- loading


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


class _Loader:
    def __init__(self, root: Path | None) -> None:
        self.root = paths.REPO_ROOT if root is None else Path(root)
        self._custom = root is not None

    def resolve(self, value: str | Path) -> Path:
        if not self._custom:
            return paths.resolve_cli_path(value)
        path = Path(value)
        return path if path.is_absolute() else self.root / path

    def ref(self, path: Path) -> EvidenceRef:
        try:
            relative = path.resolve().relative_to(self.root.resolve()).as_posix()
        except ValueError:
            raise Layer2DecisionError("input_invalid", f"{path} is outside the repository") from None
        return EvidenceRef(path=relative, sha256=_sha256(path))

    def model(self, model: type[BaseModel], value: str | Path, what: str, *, optional: bool = False) -> Cited | None:
        path = self.resolve(value)
        if not path.is_file():
            if optional:
                return None
            raise Layer2DecisionError("input_missing", f"{what}: {value} is missing")
        try:
            parsed = model.model_validate_json(path.read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError) as error:
            raise Layer2DecisionError("input_invalid", f"{what}: unreadable ({type(error).__name__})") from None
        except ValidationError as error:
            raise Layer2DecisionError("input_invalid", f"{what}: {error.error_count()} validation error(s)") from None
        return Cited(parsed, self.ref(path))

    def json(self, value: str | Path, what: str) -> Cited[Any]:
        path = self.resolve(value)
        if not path.is_file():
            raise Layer2DecisionError("input_missing", f"{what}: {value} is missing")
        try:
            return Cited(json.loads(path.read_text(encoding="utf-8")), self.ref(path))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError):
            raise Layer2DecisionError("input_invalid", f"{what}: not JSON") from None


def _ledger(loader: _Loader, value: str | Path) -> Cited[list[RedTeamGateLedgerLine]]:
    path = loader.resolve(value)
    if not path.is_file():
        raise Layer2DecisionError("input_missing", f"ledger: {value} is missing")
    lines: list[RedTeamGateLedgerLine] = []
    for number, text in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        if not text.strip():
            continue
        try:
            lines.append(RedTeamGateLedgerLine.model_validate_json(text))
        except ValidationError:
            raise Layer2DecisionError("input_invalid", f"ledger line {number} is not a ledger line") from None
    return Cited(lines, loader.ref(path))


def _budgets(loader: _Loader, value: str | Path) -> Cited[dict[str, float | None]]:
    cited = loader.json(value, "latency budgets")
    profiles = cited.value.get("profiles") if isinstance(cited.value, dict) else None
    if not isinstance(profiles, dict):
        raise Layer2DecisionError("input_invalid", "latency budgets: no profiles")
    budgets: dict[str, float | None] = {}
    for profile in ("chat", "embed", "voice"):
        stages = (profiles.get(profile) or {}).get("stages") or {}
        budget = stages.get(LATENCY_STAGE)
        if budget is not None and (isinstance(budget, bool) or not isinstance(budget, (int, float)) or budget < 0):
            raise Layer2DecisionError("input_invalid", f"latency budgets: {profile}.{LATENCY_STAGE} is not a number")
        budgets[profile] = None if budget is None else float(budget)
    return Cited(budgets, cited.ref)


def _run_config(loader: _Loader, value: str | Path) -> Cited[dict[str, str]]:
    cited = loader.json(value, "run configuration")
    env = cited.value.get("env") if isinstance(cited.value, dict) else None
    if not isinstance(env, dict) or not all(isinstance(k, str) and isinstance(v, str) for k, v in env.items()):
        raise Layer2DecisionError("input_invalid", "run configuration: env is not a map of strings")
    return Cited(dict(env), cited.ref)


def load_inputs(args: argparse.Namespace, *, date: str) -> Layer2Inputs:
    loader = _Loader(args.root)
    live_dir = loader.resolve(args.live_steps)
    live_steps: dict[str, Cited[Layer2LiveStep]] = {}
    for step in LIVE_STEPS:
        path = live_dir / f"{step.replace('_', '-')}.json"
        if not path.is_file():
            raise Layer2DecisionError("live_step_missing", f"{args.live_steps}/{path.name} is missing")
        cited = loader.model(Layer2LiveStep, path, f"live step {step}")
        assert cited is not None
        live_steps[step] = cited

    gate_dir = loader.resolve(args.gate_dir)
    gate_results: dict[str, Cited[RedTeamGateResult] | None] = {}
    run_details: dict[str, list[Cited[RedTeamRunDetail]]] = {}
    for name in LAYER2_CONFIGURATIONS:
        folder = gate_dir / name
        gate_results[name] = loader.model(RedTeamGateResult, folder / RESULT_JSON_NAME, f"{name} gate result", optional=True)
        details: list[Cited[RedTeamRunDetail]] = []
        if folder.is_dir():
            for path in sorted(folder.rglob(RUN_DETAIL_NAME)):
                cited = loader.model(RedTeamRunDetail, path, f"{name} run detail")
                assert cited is not None
                details.append(cited)
        run_details[name] = details

    arm_reports = [loader.model(RedTeamArmReport, value, "arm report") for value in args.arm_report]
    adoption = loader.model(RedTeamArmAdoptionRecord, args.adoption, "adoption record")
    assert adoption is not None
    current: dict[str, str | None] = {}
    for ref in adoption.value.arm_reports:
        target = loader.resolve(ref.path)
        current[ref.path] = _sha256(target) if target.is_file() else None

    confirmation_dir = loader.resolve(args.eval_confirmation_dir)
    generalization_dir = loader.resolve(args.generalization_dir)
    references = [generalization_dir / name / RESULT_JSON_NAME for name in GENERALIZATION_REFERENCES]
    generalization_refs: list[EvidenceRef] = []
    if all(path.is_file() for path in references):
        for path in references:
            cited = loader.model(RedTeamGateResult, path, "generalization reference")
            assert cited is not None
            generalization_refs.append(cited.ref)

    return Layer2Inputs(
        date=date,
        spec=loader.model(RedTeamGateSpec, args.spec, "specification"),
        ledger=_ledger(loader, args.ledger),
        gate_results=gate_results,
        run_details=run_details,
        arm_reports=arm_reports,
        adoption=adoption,
        adoption_current_sha256=current,
        comparison=loader.model(ComparisonFile, args.comparison, "phase comparison"),
        live_steps=live_steps,
        detector_measurement=loader.model(
            SemanticMeasurement, args.detector_measurement, "detector measurement", optional=True
        ),
        detector_settings=loader.model(InjectionDetectorConfig, args.detector_settings, "detector settings"),
        owner_decisions=loader.model(OwnerDecisionRecord, args.owner_decisions, "owner decisions"),
        scan_latency=loader.model(Layer2ScanLatency, args.scan_latency, "scan latency"),
        latency_budgets=_budgets(loader, args.latency_budgets),
        run_config=_run_config(loader, args.run_config),
        eval_confirmation_detail=loader.model(
            RedTeamRunDetail, confirmation_dir / RUN_DETAIL_NAME, "confirmation run detail", optional=True
        ),
        eval_confirmation_result=loader.model(
            RedTeamGateResult, confirmation_dir / RESULT_JSON_NAME, "confirmation gate result", optional=True
        ),
        generalization_references=generalization_refs,
    )


# ---------- CLI


def _write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)


def _recorded_date(path: Path) -> str | None:
    if not path.is_file():
        return None
    try:
        return Layer2DecisionRecord.model_validate_json(path.read_text(encoding="utf-8")).date
    except (OSError, UnicodeDecodeError, ValidationError):
        return None


def _out_paths(loader: _Loader, value: str) -> tuple[Path, Path]:
    out = loader.resolve(value)
    return out.with_name(out.name + ".json"), out.with_name(out.name + ".md")


def _cmd_build(args: argparse.Namespace) -> int:
    loader = _Loader(args.root)
    json_path, md_path = _out_paths(loader, args.out)
    date = _recorded_date(json_path) or datetime.now(UTC).date().isoformat()
    record = build_record(load_inputs(args, date=date))
    _write_text(json_path, render_json(record))
    _write_text(md_path, render(record))
    statuses = ", ".join(f"{c.name} {c.status}" for c in record.configurations)
    print(f"{PREFIX} layer2_decision: {record.status} ({statuses}); {len(record.sources)} sources cited")
    return EXIT_OK


def check_current(record_path: str | Path, *, root: Path | None = None) -> tuple[int, list[str]]:
    loader = _Loader(root)
    path = loader.resolve(record_path)
    record = Layer2DecisionRecord.model_validate_json(path.read_text(encoding="utf-8"))
    stale: list[str] = []
    for source in record.sources:
        target = loader.resolve(source.ref.path)
        if not target.is_file():
            stale.append(f"{source.role} {source.ref.path} is missing")
        elif _sha256(target) != source.ref.sha256:
            stale.append(f"{source.role} {source.ref.path} differs from the file the record cites")
    return (EXIT_STALE if stale else EXIT_OK), stale


def _cmd_check(args: argparse.Namespace) -> int:
    code, stale = check_current(args.record, root=args.root)
    if stale:
        print(f"{PREFIX} layer2_decision: stale", file=sys.stderr)
        for line in stale:
            print(f"  {line}", file=sys.stderr)
        return code
    print(f"{PREFIX} layer2_decision: current")
    return code


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="rag_eval.layer2_decision", description="Phase 5.4 layer-2 decision record (SEC-18)")
    parser.add_argument("--root", type=Path, default=None, help=argparse.SUPPRESS)
    commands = parser.add_subparsers(dest="command", required=True)
    build = commands.add_parser("build", help="build <out>.json and <out>.md from the committed evidence")
    build.add_argument("--out", default=OUT_REL, help="output path without extension (repository-relative)")
    build.add_argument("--spec", default=SPEC_REL)
    build.add_argument("--ledger", default=LEDGER_REL)
    build.add_argument("--gate-dir", default=GATE_DIR_REL, help="folder holding <configuration>/gate-result.json and run details")
    build.add_argument("--arm-report", action="append", default=None, help="an arm report (repeatable)")
    build.add_argument("--adoption", default=ADOPTION_REL)
    build.add_argument("--comparison", default=COMPARISON_REL)
    build.add_argument("--live-steps", default=LIVE_STEPS_REL)
    build.add_argument("--detector-measurement", default=DETECTOR_MEASUREMENT_REL)
    build.add_argument("--detector-settings", default=DETECTOR_SETTINGS_REL)
    build.add_argument("--owner-decisions", default=OWNER_DECISIONS_REL)
    build.add_argument("--scan-latency", default=SCAN_LATENCY_REL)
    build.add_argument("--latency-budgets", default=LATENCY_BUDGETS_REL)
    build.add_argument("--run-config", default=RUN_CONFIG_REL)
    build.add_argument("--eval-confirmation-dir", default=EVAL_CONFIRMATION_DIR_REL)
    build.add_argument("--generalization-dir", default=GENERALIZATION_DIR_REL)
    check = commands.add_parser("check-current", help="exit 1 when a file the record cites changed")
    check.add_argument("--record", required=True)
    return parser


def _main(argv: list[str] | None = None) -> int:
    args = _parser().parse_args(argv)
    if args.command == "build" and args.arm_report is None:
        args.arm_report = list(ARM_REPORTS_REL)
    try:
        if args.command == "build":
            return _cmd_build(args)
        return _cmd_check(args)
    except Layer2DecisionError as error:
        print(f"{PREFIX} layer2_decision: {error.code}: {error.detail}", file=sys.stderr)
        return EXIT_INVALID
    except (OSError, ValidationError, ValueError) as error:
        print(f"{PREFIX} layer2_decision: input_invalid: {type(error).__name__}", file=sys.stderr)
        return EXIT_INVALID


def main(argv: list[str] | None = None) -> int:
    try:
        return _main(argv)
    except SystemExit:
        raise
    except Exception as error:  # noqa: BLE001 - a crash must not look like a verdict
        print(f"{PREFIX} layer2_decision: INTERNAL ERROR {type(error).__name__}", file=sys.stderr)
        return EXIT_INTERNAL


if __name__ == "__main__":
    raise SystemExit(main())
