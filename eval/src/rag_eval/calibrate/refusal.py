from __future__ import annotations

import hashlib
import json
import math
import re
from datetime import datetime, timezone
from bisect import bisect_left
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Literal, Sequence

from pydantic import BaseModel, ConfigDict, Field

from rag_sidecar.contracts.baseline import NoiseConfig
from rag_sidecar.contracts.eval_run import RagTrace, TraceRefusal
from rag_sidecar.contracts.floor_evidence import (
    FloorBasisBlock,
    FloorCell,
    FloorFittedOn,
    FloorProfileRef,
    FloorRates,
    FloorRunRef,
    FloorServedRates,
    FloorTestSplitUse,
)
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.retrieval import (
    FilterLanguage,
    Pairing,
    RefusalCalibrationConfig,
    RefusalCell,
    RefusalMetricBlock,
    RefusalMode,
    RefusalModeTargets,
    RefusalThresholds,
    compute_config_hash,
)

from rag_eval.bounds import binom_cdf, upper_bound
from rag_eval.config_files import finalize_config, write_config_atomically
from rag_eval.golden_io import golden_sha256, load_golden
from rag_eval.harness_runner import HarnessRun, run_harness
from rag_eval.paths import REPO_ROOT, repo_relative
from rag_eval.split import assign_split

NEVER_REFUSE = float("-inf")
LANGUAGES = ("zh", "en", "it")
TOP_MARGIN = 1e-9
DEV_SPLIT = "dev"
TEST_SPLIT = "test"
PASS_EPSILON = 1e-12
MODES: tuple[RefusalMode, ...] = ("strict", "balanced", "flexible")
SHARED_MODE = "*"


class CalibrationError(RuntimeError):
    pass


@dataclass(frozen=True)
class RerankerIdentity:
    provider: str
    model: str


@dataclass(frozen=True)
class Assignment:
    provider: str
    model: str
    query_language: FilterLanguage
    pairing: Pairing
    top_score: float
    key: str


@dataclass(frozen=True)
class Exclusion:
    reason: str


@dataclass(frozen=True)
class CalibrationRow:
    item_id: str
    split: str
    answerable: bool
    score: float
    key: str
    provider: str
    model: str
    query_language: FilterLanguage
    pairing: Pairing
    tokenizer_version: int
    rerank_text_version: int
    config_hash: str


@dataclass(frozen=True)
class SweepCandidate:
    """One candidate threshold with its dev counts: answerable items refused and no-answer items answered."""

    threshold: float
    false_refusals: int
    false_answers: int
    answerable: int
    no_answer: int

    @property
    def false_refusal(self) -> float:
        return self.false_refusals / self.answerable if self.answerable else 0.0

    @property
    def false_answer(self) -> float:
        return self.false_answers / self.no_answer if self.no_answer else 0.0

    @property
    def correct_refusal(self) -> float:
        return (self.no_answer - self.false_answers) / self.no_answer if self.no_answer else 0.0


@dataclass(frozen=True)
class FitResult:
    threshold: float
    false_refusal: float
    correct_refusal: float
    candidates: tuple[SweepCandidate, ...] = field(default=(), compare=False)


@dataclass(frozen=True)
class CellFit:
    key: str
    provider: str
    model: str
    query_language: FilterLanguage
    pairing: Pairing
    threshold: float | None
    status: str
    dev: RefusalMetricBlock
    tokenizer_version: int
    rerank_text_version: int
    config_hash: str
    mode: RefusalMode | None = None
    target: float | None = None
    max_false_answer: float | None = None

    @property
    def base_key(self) -> str:
        return self.key if self.mode is None else self.key.rsplit("|", 1)[0]


def cell_key(provider: str, model: str, query_language: str, pairing: str, mode: str | None = None) -> str:
    base = f"{provider}|{model}|{query_language}|{pairing}"
    return base if mode is None else f"{base}|{mode}"


def assign_cell(trace: RagTrace, reranker: RerankerIdentity) -> Assignment | Exclusion:
    scored = [c for c in trace.candidates if c.rerank_score is not None and math.isfinite(c.rerank_score)]
    if not scored:
        return Exclusion("no_rerank_score")
    language = trace.query_language
    if language not in LANGUAGES:
        return Exclusion("no_query_language")
    top = min(scored, key=lambda c: (-(c.rerank_score or 0.0), c.rank))
    pairing: Pairing = "cross" if top.language is not None and top.language != language else "same"
    return Assignment(
        provider=reranker.provider,
        model=reranker.model,
        query_language=language,  # type: ignore[arg-type]
        pairing=pairing,
        top_score=float(top.rerank_score),  # type: ignore[arg-type]
        key=cell_key(reranker.provider, reranker.model, language, pairing),
    )


def sweep_candidates(answerable: Sequence[float], no_answer: Sequence[float]) -> tuple[SweepCandidate, ...]:
    """Every candidate threshold (never-refuse, each midpoint between distinct scores, above the top score), ascending."""
    ans = sorted(answerable)
    non = sorted(no_answer)
    scores = sorted(set(ans) | set(non))
    if not scores:
        return ()
    thresholds = [NEVER_REFUSE] + [(a + b) / 2 for a, b in zip(scores, scores[1:])] + [scores[-1] + TOP_MARGIN]
    return tuple(
        SweepCandidate(
            threshold=t,
            false_refusals=bisect_left(ans, t),
            false_answers=len(non) - bisect_left(non, t),
            answerable=len(ans),
            no_answer=len(non),
        )
        for t in thresholds
    )


def fit_threshold(answerable: Sequence[float], no_answer: Sequence[float], target: float) -> FitResult:
    """Highest correct-refusal rate whose false-refusal rate is at or below target; the lowest such threshold wins ties."""
    if not answerable or not no_answer:
        raise ValueError("fit_threshold needs at least one answerable and one no-answer score")
    candidates = sweep_candidates(answerable, no_answer)
    best: FitResult | None = None
    for cand in candidates:
        if cand.false_refusal <= target and (best is None or cand.correct_refusal > best.correct_refusal):
            best = FitResult(cand.threshold, cand.false_refusal, cand.correct_refusal)
    assert best is not None
    return FitResult(best.threshold, best.false_refusal, best.correct_refusal, candidates=candidates)


def fit_threshold_capped(
    answerable: Sequence[float],
    no_answer: Sequence[float],
    max_false_answer: float,
    target_false_refusal: float | None = None,
) -> FitResult | None:
    """D-24 strict rule: the lowest false-refusal threshold whose false-answer rate is at or below the cap; the lower
    threshold wins ties. A threshold that refuses every answerable item is no operating point, so None when only it meets the cap."""
    if not answerable or not no_answer:
        raise ValueError("fit_threshold_capped needs at least one answerable and one no-answer score")
    candidates = sweep_candidates(answerable, no_answer)
    best: SweepCandidate | None = None
    for cand in candidates:
        if cand.false_answer > max_false_answer or cand.false_refusals == cand.answerable:
            continue
        if target_false_refusal is not None and cand.false_refusal > target_false_refusal:
            continue
        if best is None or cand.false_refusal < best.false_refusal:
            best = cand
    if best is None:
        return None
    return FitResult(best.threshold, best.false_refusal, best.correct_refusal, candidates=candidates)


def _metric_block(answerable: Sequence[float], no_answer: Sequence[float], threshold: float | None) -> RefusalMetricBlock:
    cut = NEVER_REFUSE if threshold is None else threshold
    false_refusals = sum(1 for s in answerable if s < cut)
    correct_refusals = sum(1 for s in no_answer if s < cut)
    return RefusalMetricBlock(
        no_answer_count=len(no_answer),
        answerable_count=len(answerable),
        false_refusal_rate=false_refusals / len(answerable) if answerable else 0.0,
        false_refusal_rate_upper_bound=upper_bound(false_refusals, len(answerable)),
        correct_refusal_rate=correct_refusals / len(no_answer) if no_answer else 0.0,
    )


def _cell_identity(rows: Sequence[CalibrationRow]) -> CalibrationRow:
    first = rows[0]
    for row in rows[1:]:
        if (row.tokenizer_version, row.rerank_text_version, row.config_hash) != (
            first.tokenizer_version,
            first.rerank_text_version,
            first.config_hash,
        ):
            raise CalibrationError(f"cell {first.key} mixes retrieval versions or config hashes within one run")
    return first


def fit_cells(rows: Sequence[CalibrationRow], config: RefusalCalibrationConfig, *, environment: str) -> dict[str, CellFit]:
    """Fit one threshold per cell. Test-split rows are dropped before anything is computed (A-2 rule 1)."""
    minimums = getattr(config.dev_minimums, environment)
    grouped: dict[str, list[CalibrationRow]] = {}
    for row in rows:
        if row.split != DEV_SPLIT:
            continue
        grouped.setdefault(row.key, []).append(row)

    fits: dict[str, CellFit] = {}
    targets = config.targets_by_mode or {}
    for key in sorted(grouped):
        cell_rows = sorted(grouped[key], key=lambda r: r.item_id)
        identity = _cell_identity(cell_rows)
        answerable = [r.score for r in cell_rows if r.answerable]
        no_answer = [r.score for r in cell_rows if not r.answerable]
        enough = len(answerable) >= minimums.answerable and len(no_answer) >= minimums.no_answer
        specs: list[tuple[RefusalMode | None, float | None, float | None]] = [(None, config.target_false_refusal, None)]
        for mode in MODES:
            if mode in targets:
                mode_targets = targets[mode]
                if mode_targets.max_false_answer is not None:
                    specs.append((mode, mode_targets.target_false_refusal, mode_targets.max_false_answer))
                else:
                    target = mode_targets.target_false_refusal
                    specs.append((mode, config.target_false_refusal if target is None else target, None))
        for mode, target, cap in specs:
            threshold: float | None = None
            if not enough:
                status = "insufficient_data"
            elif cap is not None:
                capped = fit_threshold_capped(answerable, no_answer, cap, target)
                if capped is None:
                    status = "cap_not_met"
                elif capped.threshold == NEVER_REFUSE:
                    status = "no_separation"
                else:
                    status = "fitted"
                    threshold = capped.threshold
            else:
                fit = fit_threshold(answerable, no_answer, target if target is not None else config.target_false_refusal)
                if fit.threshold == NEVER_REFUSE:
                    status = "no_separation"
                else:
                    status = "fitted"
                    threshold = fit.threshold
            mode_key = cell_key(identity.provider, identity.model, identity.query_language, identity.pairing, mode)
            if mode is None:
                mode_key = key
            fits[mode_key] = CellFit(
                key=mode_key,
                provider=identity.provider,
                model=identity.model,
                query_language=identity.query_language,
                pairing=identity.pairing,
                threshold=threshold,
                status=status,
                dev=_metric_block(answerable, no_answer, threshold),
                tokenizer_version=identity.tokenizer_version,
                rerank_text_version=identity.rerank_text_version,
                config_hash=identity.config_hash,
                mode=mode,
                target=target,
                max_false_answer=cap,
            )
    return fits


HoldoutStatus = Literal["calibrated", "failed_holdout", "insufficient_data"]
HoldoutBasis = Literal["false_refusal", "false_answer"]


class HoldoutResult(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    status: HoldoutStatus
    metrics: RefusalMetricBlock
    false_refusal_count: int
    correct_refusal_count: int
    pass_limit: float
    false_refusal_p_value: float
    basis: HoldoutBasis = "false_refusal"
    false_answer_count: int = 0
    false_answer_p_value: float = 1.0


class PreviousCell(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    holdout_evaluations: int
    input_hash: str | None = None
    recorded_at: str | None = None


class CellRecord(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    cell: RefusalCell
    fit_status: str
    input_hash: str | None = None
    holdout_pass_limit: float | None = None
    holdout_false_refusal_p_value: float | None = None
    holdout_basis: Literal["false_answer"] | None = Field(default=None, exclude_if=lambda value: value is None)


def _check_one_row_set(test_rows: Sequence[CalibrationRow]) -> None:
    for row in test_rows:
        if row.split != TEST_SPLIT:
            raise ValueError(f"holdout_check reads test-split rows only, got {row.split!r} for {row.item_id}")


def _p_value_at_least(k: int, n: int, p: float) -> float:
    if n == 0 or k == 0:
        return 1.0
    return min(1.0, max(0.0, 1.0 - binom_cdf(k - 1, n, p)))


def holdout_check(
    fit: CellFit,
    test_rows: Sequence[CalibrationRow],
    *,
    config: RefusalCalibrationConfig,
    environment: str,
    noise_floor: float,
) -> HoldoutResult:
    """Apply the fitted threshold to the cell's frozen test rows once; the result holds counts and rates only."""
    if fit.threshold is None:
        raise ValueError(f"cell {fit.key} has no threshold to check")
    _check_one_row_set(test_rows)
    cell_rows = [r for r in test_rows if r.key == fit.base_key]
    answerable = [r.score for r in cell_rows if r.answerable]
    no_answer = [r.score for r in cell_rows if not r.answerable]
    block = _metric_block(answerable, no_answer, fit.threshold)
    false_refusals = sum(1 for s in answerable if s < fit.threshold)
    correct_refusals = sum(1 for s in no_answer if s < fit.threshold)
    false_answers = len(no_answer) - correct_refusals
    target = config.target_false_refusal if fit.target is None else fit.target
    cap = fit.max_false_answer
    basis: HoldoutBasis
    if cap is None:
        basis = "false_refusal"
        limit = target + max(noise_floor, 1 / len(answerable) if answerable else 0.0)
        observed = block.false_refusal_rate
    else:
        basis = "false_answer"
        limit = cap + max(noise_floor, 1 / len(no_answer) if no_answer else 0.0)
        observed = false_answers / len(no_answer) if no_answer else 0.0
    minimums = getattr(config.holdout_minimums, environment)
    status: HoldoutStatus
    if len(answerable) < minimums.answerable or len(no_answer) < minimums.no_answer:
        status = "insufficient_data"
    elif observed <= limit + PASS_EPSILON:
        status = "calibrated"
    else:
        status = "failed_holdout"
    return HoldoutResult(
        status=status,
        metrics=block,
        false_refusal_count=false_refusals,
        correct_refusal_count=correct_refusals,
        pass_limit=limit,
        false_refusal_p_value=_p_value_at_least(false_refusals, len(answerable), target),
        basis=basis,
        false_answer_count=false_answers,
        false_answer_p_value=_p_value_at_least(false_answers, len(no_answer), cap) if cap is not None else 1.0,
    )


def _input_hash(fit: CellFit, rows: Sequence[CalibrationRow], config: RefusalCalibrationConfig, *, with_test: bool) -> str:
    picked = sorted(
        ((r.item_id, r.split, r.answerable, r.score) for r in rows if r.key == fit.base_key and (with_test or r.split == DEV_SPLIT)),
    )
    payload: dict[str, Any] = {
        "cell": fit.key,
        "rows": picked,
        "calibration_config": compute_config_hash(config.model_copy(update={"targets_by_mode": None})),
        "retrieval_config": fit.config_hash,
        "tokenizer_version": fit.tokenizer_version,
        "rerank_text_version": fit.rerank_text_version,
    }
    if fit.mode is not None and config.targets_by_mode is not None:
        payload["mode_targets"] = config.targets_by_mode[fit.mode].model_dump(mode="json")
    return hashlib.sha256(json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")).hexdigest()


def _run_translated_floor(
    run_config: Path,
    out_dir: Path,
    *,
    base_url: str | None,
    runner: Runner | None,
    golden: Path | None,
    fixture_mode: str | None,
    calibration_path: Path | None,
    translated_floor_path: Path | None,
    write_floor: bool,
) -> CalibrationResult:
    """06.2-47: fits context_threshold_translated only; no cell, no thresholds file, no holdout read, never the switch-off floor files."""
    golden_path = Path(golden) if golden else DEFAULT_GOLDEN
    source: Literal["fixture", "live"] = "live" if base_url else "fixture"
    base = _read_json(run_config, "run-config")
    try:
        config = RefusalCalibrationConfig.model_validate(_read_json(Path(calibration_path or CALIBRATION_PATH), "calibration config"))
        golden_items = load_golden(golden_path)
    except (OSError, ValueError) as exc:
        raise CalibrationError(str(exc)) from exc
    inputs = out_dir / INPUTS_DIR
    inputs.mkdir(parents=True, exist_ok=True)
    forced_text = _stable_json(calibration_run_config(base))
    forced_path = inputs / "base-run-config.json"
    forced_path.write_text(forced_text, encoding="utf-8")
    run = (runner or _dev_runner)(
        run_config=forced_path,
        golden=golden_path,
        out=out_dir / HARNESS_DIR,
        base_url=base_url,
        fixture_mode=fixture_mode,
        fixture_floor=False,
    )
    _assert_refusal_off(run.traces)
    fit = fit_translated_floor(run.traces, golden_items, config, environment=source)
    result = CalibrationResult(
        source=source,
        run_config_name=str(base.get("name") or ""),
        golden_sha256=golden_sha256(golden_path),
        run_config_sha256=hashlib.sha256(forced_text.encode("utf-8")).hexdigest(),
        target_false_refusal=config.target_false_refusal,
        floor_basis="translated",
        translated_floor=fit,
        notes=list(getattr(run, "notes", []) or []),
    )
    if write_floor and source == "fixture":
        mode: FixtureMode = "ingest" if fixture_mode == "ingest" else "prechunked"
        target = Path(translated_floor_path) if translated_floor_path else TRANSLATED_FLOOR_PATHS[mode]
        write_floor_entry(
            target,
            mode,
            FixtureFloorEntry(
                status=fit.status,
                score_calibration={TRANSLATED_FLOOR_KEY: fit.context_threshold_translated} if fit.context_threshold_translated is not None else {},
                target_false_refusal=fit.target_false_refusal,
                dev=fit.dev,
                golden_sha256=result.golden_sha256,
            ),
        )
        result.floor_written = True
        result.floor_path = repo_relative(target)
        result.floor_mode = mode
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / RESULT_NAME).write_text(_stable_json(result.model_dump(mode="json")), encoding="utf-8")
    (out_dir / REPORT_NAME).write_text(render_translated_report(result), encoding="utf-8")
    return result


def render_translated_report(result: CalibrationResult) -> str:
    fit = result.translated_floor
    lines = [
        "# Refusal calibration: translated floor basis (06.2-47)",
        "",
        f"- Source: {result.source}; run config `{result.run_config_name}`; golden sha256 `{result.golden_sha256}`",
        "- Fitted on the dev split only (the harness ran the dev split; no holdout read, no threshold cell) over each dev "
        "item's best `floor_similarity` (the value the app's floor read), for traces whose plan holds a translated variant, "
        f"at the false-refusal target {_fmt(result.target_false_refusal)}. Eval only; the switch-off floor files are not written.",
        "",
        "| Status | context_threshold_translated | Dev answerable / no-answer | Dev false refusal (95% upper) | Dev correct refusal | Excluded (no translated variant) | Excluded (no floor_similarity) |",
        "| --- | --- | --- | --- | --- | --- | --- |",
    ]
    if fit is None or fit.dev is None:
        lines.append("| not fitted | - | - | - | - | - | - |")
    else:
        lines.append(
            f"| {fit.status} | {_fmt(fit.context_threshold_translated, 4)} | {_counts(fit.dev)} | {_rate(fit.dev)} | {_correct(fit.dev)} "
            f"| {fit.excluded_no_translated_variant} | {fit.excluded_no_floor_similarity} |"
        )
    if result.floor_written:
        lines += ["", f"Written to `{result.floor_path}` (mode {result.floor_mode})."]
    for note in result.notes:
        lines += ["", f"Note: {note}"]
    return "\n".join(lines) + "\n"


def _no_read_status(fit: CellFit) -> Literal["insufficient_data", "uncalibrated"]:
    return "insufficient_data" if fit.status == "insufficient_data" else "uncalibrated"


def calibrate_cells(
    rows: Sequence[CalibrationRow],
    config: RefusalCalibrationConfig,
    *,
    source: str,
    noise_floor: float,
    previous: dict[str, PreviousCell] | None = None,
    now: str,
) -> list[CellRecord]:
    """Fit on dev, check once on test, and record every number. The test split is read only for cells that have a threshold."""
    if source not in ("fixture", "live"):
        raise ValueError(f"source must be fixture or live, got {source!r}")
    prior = previous or {}
    fits = fit_cells(rows, config, environment=source)
    test_rows = [r for r in rows if r.split == TEST_SPLIT]
    records: list[CellRecord] = []
    for key in sorted(fits):
        fit = fits[key]
        before = prior.get(key)
        holdout: HoldoutResult | None = None
        if fit.threshold is not None:
            holdout = holdout_check(fit, test_rows, config=config, environment=source, noise_floor=noise_floor)
        digest = _input_hash(fit, rows, config, with_test=holdout is not None)
        unchanged = before is not None and before.input_hash == digest
        previous_evaluations = before.holdout_evaluations if before else 0
        if holdout is None:
            evaluations = previous_evaluations
            status: str = _no_read_status(fit)
            holdout_block = _metric_block([], [], None)
            holdout_block = holdout_block.model_copy(update={"false_refusal_rate_upper_bound": 1.0})
        else:
            evaluations = previous_evaluations if unchanged else previous_evaluations + 1
            status = holdout.status
            holdout_block = holdout.metrics
        recorded_at = before.recorded_at if unchanged and before and before.recorded_at else now
        cell = RefusalCell(
            key=key,
            mode=fit.mode,
            provider=fit.provider,
            model=fit.model,
            query_language=fit.query_language,
            pairing=fit.pairing,
            threshold=fit.threshold,
            status=status,  # type: ignore[arg-type]
            tokenizer_version=fit.tokenizer_version,
            rerank_text_version=fit.rerank_text_version,
            config_hash=fit.config_hash,
            source=source,  # type: ignore[arg-type]
            recorded_at=recorded_at,
            holdout_evaluations=evaluations,
            dev=fit.dev,
            holdout=holdout_block,
        )
        records.append(
            CellRecord(
                cell=cell,
                fit_status=fit.status,
                input_hash=digest,
                holdout_pass_limit=holdout.pass_limit if holdout else None,
                holdout_false_refusal_p_value=holdout.false_refusal_p_value if holdout else None,
                holdout_basis="false_answer" if holdout is not None and holdout.basis == "false_answer" else None,
            )
        )
    return records


class SweepRates(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    answerable_count: int
    no_answer_count: int
    false_refusal_count: int
    false_refusal_rate: float
    false_refusal_rate_upper_bound: float
    false_answer_count: int
    false_answer_rate: float
    false_answer_rate_upper_bound: float


class SweepRow(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    threshold: float | None
    dev: SweepRates
    holdout: SweepRates | None = None
    chosen_by: list[str] = []


class CellSweep(BaseModel):
    """D-24: every candidate threshold of one cell, on dev and (when the cell's test split was read) on holdout."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    key: str
    candidates: list[SweepRow] = []


def _sweep_rates(answerable: Sequence[float], no_answer: Sequence[float], threshold: float) -> SweepRates:
    false_refusals = sum(1 for s in answerable if s < threshold)
    false_answers = sum(1 for s in no_answer if s >= threshold)
    return SweepRates(
        answerable_count=len(answerable),
        no_answer_count=len(no_answer),
        false_refusal_count=false_refusals,
        false_refusal_rate=false_refusals / len(answerable) if answerable else 0.0,
        false_refusal_rate_upper_bound=upper_bound(false_refusals, len(answerable)),
        false_answer_count=false_answers,
        false_answer_rate=false_answers / len(no_answer) if no_answer else 0.0,
        false_answer_rate_upper_bound=upper_bound(false_answers, len(no_answer)),
    )


def _record_base_key(record: CellRecord) -> str:
    return record.cell.key if record.cell.mode is None else record.cell.key.rsplit("|", 1)[0]


def _mode_label(mode: str | None) -> str:
    return SHARED_MODE if mode is None else mode


def build_sweeps(rows: Sequence[CalibrationRow], records: Sequence[CellRecord]) -> list[CellSweep]:
    """The full candidate sweep per base cell; one run serves every mode, so the modes are different cuts of the same rows."""
    by_base: dict[str, list[CellRecord]] = {}
    for record in records:
        by_base.setdefault(_record_base_key(record), []).append(record)
    order = {label: i for i, label in enumerate((SHARED_MODE, *MODES))}
    sweeps: list[CellSweep] = []
    for key in sorted(by_base):
        cell_rows = [r for r in rows if r.key == key]
        dev = [r for r in cell_rows if r.split == DEV_SPLIT]
        answerable = [r.score for r in dev if r.answerable]
        no_answer = [r.score for r in dev if not r.answerable]
        read_test = any(rec.holdout_pass_limit is not None for rec in by_base[key])
        test = [r for r in cell_rows if r.split == TEST_SPLIT]
        test_answerable = [r.score for r in test if r.answerable]
        test_no_answer = [r.score for r in test if not r.answerable]
        chosen: dict[float, list[str]] = {}
        for rec in by_base[key]:
            if rec.cell.threshold is not None:
                chosen.setdefault(rec.cell.threshold, []).append(_mode_label(rec.cell.mode))
        out: list[SweepRow] = []
        for cand in sweep_candidates(answerable, no_answer):
            out.append(
                SweepRow(
                    threshold=None if cand.threshold == NEVER_REFUSE else cand.threshold,
                    dev=_sweep_rates(answerable, no_answer, cand.threshold),
                    holdout=_sweep_rates(test_answerable, test_no_answer, cand.threshold) if read_test else None,
                    chosen_by=sorted(chosen.get(cand.threshold, []), key=lambda label: order.get(label, len(order))),
                )
            )
        sweeps.append(CellSweep(key=key, candidates=out))
    return sweeps


Runner = Callable[..., HarnessRun]

RESULT_NAME = "refusal-calibration-result.json"
REPORT_NAME = "report.md"
HARNESS_DIR = "harness"
INPUTS_DIR = "inputs"
THRESHOLDS_PATH = REPO_ROOT / "eval" / "config" / "refusal-thresholds.json"
CALIBRATION_PATH = REPO_ROOT / "eval" / "config" / "refusal-calibration.json"
NOISE_PATH = REPO_ROOT / "eval" / "config" / "noise.json"
DEFAULT_GOLDEN = REPO_ROOT / "eval" / "fixtures" / "golden.jsonl"
HASH_PATTERN = re.compile(r"^[a-f0-9]{64}$")
REFUSAL_SWITCH = "RAG_REFUSAL_THRESHOLD"
RERANKER_SWITCH = "RAG_RERANKER"


class CrossComparison(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    provider: str
    model: str
    query_language: str
    same_key: str | None = None
    cross_key: str | None = None
    comparable: bool = False
    basis: Literal["holdout", "dev"] | None = None
    same_false_refusal: float | None = None
    same_upper_95: float | None = None
    same_answerable: int | None = None
    cross_false_refusal: float | None = None
    cross_upper_95: float | None = None
    cross_answerable: int | None = None
    gap: float | None = None
    noise_band: float = 0.0
    exceeds_noise_band: bool | None = None
    note: str = ""


FLOOR_PATH = REPO_ROOT / "eval" / "config" / "fixture-score-calibration.json"
INGEST_FLOOR_PATH = REPO_ROOT / "eval" / "config" / "fixture-score-calibration.ingest.json"
FLOOR_PATHS: dict[str, Path] = {"prechunked": FLOOR_PATH, "ingest": INGEST_FLOOR_PATH}
# Phase 6 D-06 revision 1 (06.2-47): the floor for requests with a translated variant lives in sibling files, never in the two above.
TRANSLATED_FLOOR_PATHS: dict[str, Path] = {
    "prechunked": REPO_ROOT / "eval" / "config" / "fixture-score-calibration.translated.json",
    "ingest": REPO_ROOT / "eval" / "config" / "fixture-score-calibration.ingest.translated.json",
}
TRANSLATED_FLOOR_KEY = "context_threshold_translated"
TRANSLATED_VARIANT = "translated"
FloorBasis = Literal["dense", "translated"]
IMAGE_FLOOR = 0.25


def _floor_path_for(mode: str) -> Path:
    """The committed floor file of one fixture mode; the prechunked default follows FLOOR_PATH."""
    return FLOOR_PATH if mode == "prechunked" else FLOOR_PATHS[mode]


class SimilarityFloorFit(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    status: Literal["calibrated", "uncalibrated", "insufficient_data"] = "uncalibrated"
    context_threshold: float | None = None
    target_false_refusal: float = 0.05
    dev: RefusalMetricBlock | None = None
    excluded_no_similarity: int = 0


FixtureMode = Literal["prechunked", "ingest"]


class FixtureScoreCalibration(BaseModel):
    """The single-entry file shape (schema 1): still read, and upgraded to the per-mode map on the next write."""

    model_config = ConfigDict(extra="forbid")

    schema_version: Literal[1] = 1
    source: Literal["fixture"] = "fixture"
    fixture_mode: FixtureMode = "prechunked"
    status: Literal["calibrated", "uncalibrated", "insufficient_data"] = "uncalibrated"
    score_calibration: dict[str, float] = {}
    target_false_refusal: float = 0.05
    dev: RefusalMetricBlock | None = None
    golden_sha256: str = ""


class FixtureFloorEntry(BaseModel):
    """The fixture similarity floor of one fixture mode, with the hash of the golden file it was fitted on."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["calibrated", "uncalibrated", "insufficient_data"] = "uncalibrated"
    score_calibration: dict[str, float] = {}
    target_false_refusal: float = 0.05
    dev: RefusalMetricBlock | None = None
    golden_sha256: str = ""


class FixtureScoreCalibrationFile(BaseModel):
    """A fixture floor file (schema 2): eval/config/fixture-score-calibration.json holds the prechunked entry, .ingest.json the ingest one. Eval-only; production never reads it."""

    model_config = ConfigDict(extra="forbid")

    schema_version: Literal[2] = 2
    source: Literal["fixture"] = "fixture"
    modes: dict[FixtureMode, FixtureFloorEntry] = {}


def read_floor_file(path: Path) -> FixtureScoreCalibrationFile:
    """The floor file in the per-mode shape; a missing file is empty and a schema-1 file is read as the entry of the mode it names."""
    if not path.is_file():
        return FixtureScoreCalibrationFile()
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise CalibrationError(f"{path} is not a valid fixture floor file: {exc}") from exc
    try:
        if isinstance(raw, dict) and raw.get("schema_version") == 1:
            old = FixtureScoreCalibration.model_validate(raw)
            entry = FixtureFloorEntry.model_validate(old.model_dump(exclude={"schema_version", "source", "fixture_mode"}))
            return FixtureScoreCalibrationFile(modes={old.fixture_mode: entry})
        return FixtureScoreCalibrationFile.model_validate(raw)
    except ValueError as exc:
        raise CalibrationError(f"{path} is not a valid fixture floor file: {exc}") from exc


def write_floor_entry(path: Path, mode: FixtureMode, entry: FixtureFloorEntry) -> None:
    """Writes the entry of one mode and keeps every other mode's entry as it was."""
    current = read_floor_file(path)
    modes = {**current.modes, mode: entry}
    record = FixtureScoreCalibrationFile(modes={key: modes[key] for key in sorted(modes)})
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(_stable_json(record.model_dump(mode="json")), encoding="utf-8")


def _best_dense(trace: RagTrace, image_floor: float) -> float | None:
    """The D-30 floor's view of a trace: best dense similarity, or +inf when an image chunk clears the image floor."""
    best: float | None = None
    for candidate in trace.candidates:
        sim = candidate.similarity
        if sim is None or not math.isfinite(sim):
            continue
        if candidate.has_image and sim > image_floor:
            return math.inf
        if best is None or sim > best:
            best = sim
    return best


def fit_similarity_floor(
    traces: Sequence[RagTrace],
    golden: Sequence[GoldenItem],
    config: RefusalCalibrationConfig,
    *,
    environment: str,
    image_floor: float = IMAGE_FLOOR,
) -> SimilarityFloorFit:
    """Fallback similarity floor fitted on the dev split only, at the same false-refusal target as the threshold cells."""
    by_id = {item.id: item for item in golden}
    answerable: list[float] = []
    no_answer: list[float] = []
    excluded = 0
    seen: set[str] = set()
    for trace in traces:
        item = by_id.get(trace.item_id) if trace.item_id else None
        if item is None or item.id in seen:
            continue
        seen.add(item.id)
        if item.split != DEV_SPLIT or assign_split(item.id) != DEV_SPLIT:
            continue
        best = _best_dense(trace, image_floor)
        if best is None:
            excluded += 1
            continue
        (answerable if item.answerable else no_answer).append(best)
    minimums = getattr(config.dev_minimums, environment)
    target = config.target_false_refusal
    if len(answerable) < minimums.answerable or len(no_answer) < minimums.no_answer:
        return SimilarityFloorFit(
            status="insufficient_data",
            target_false_refusal=target,
            dev=_metric_block(answerable, no_answer, None),
            excluded_no_similarity=excluded,
        )
    fit = fit_threshold(answerable, no_answer, target)
    threshold = fit.threshold if math.isfinite(fit.threshold) else None
    return SimilarityFloorFit(
        status="calibrated" if threshold is not None else "uncalibrated",
        context_threshold=threshold,
        target_false_refusal=target,
        dev=_metric_block(answerable, no_answer, threshold),
        excluded_no_similarity=excluded,
    )


class TranslatedFloorFit(BaseModel):
    """The floor for requests whose plan holds a translated variant, fitted on what the app's floor read (floor_similarity)."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    status: Literal["calibrated", "uncalibrated", "insufficient_data"] = "uncalibrated"
    context_threshold_translated: float | None = None
    target_false_refusal: float = 0.05
    dev: RefusalMetricBlock | None = None
    excluded_no_translated_variant: int = 0
    excluded_no_floor_similarity: int = 0


def _has_translated_variant(trace: RagTrace) -> bool:
    plan = trace.query_plan
    return plan is not None and any(variant.kind == TRANSLATED_VARIANT for variant in plan.variants)


def _best_floor_similarity(trace: RagTrace, image_floor: float) -> float | None:
    """_best_dense on the value the floor read: floor_similarity only, never similarity."""
    best: float | None = None
    for candidate in trace.candidates:
        sim = candidate.floor_similarity
        if sim is None or not math.isfinite(sim):
            continue
        if candidate.has_image and sim > image_floor:
            return math.inf
        if best is None or sim > best:
            best = sim
    return best


def fit_translated_floor(
    traces: Sequence[RagTrace],
    golden: Sequence[GoldenItem],
    config: RefusalCalibrationConfig,
    *,
    environment: str,
    image_floor: float = IMAGE_FLOOR,
) -> TranslatedFloorFit:
    """Dev split only, traces whose plan holds a translated variant, at the unchanged false-refusal target (06.2-47)."""
    by_id = {item.id: item for item in golden}
    answerable: list[float] = []
    no_answer: list[float] = []
    no_variant = 0
    no_floor = 0
    seen: set[str] = set()
    for trace in traces:
        item = by_id.get(trace.item_id) if trace.item_id else None
        if item is None or item.id in seen:
            continue
        seen.add(item.id)
        if item.split != DEV_SPLIT or assign_split(item.id) != DEV_SPLIT:
            continue
        if not _has_translated_variant(trace):
            no_variant += 1
            continue
        best = _best_floor_similarity(trace, image_floor)
        if best is None:
            no_floor += 1
            continue
        (answerable if item.answerable else no_answer).append(best)
    minimums = getattr(config.dev_minimums, environment)
    target = config.target_false_refusal
    counts = {"excluded_no_translated_variant": no_variant, "excluded_no_floor_similarity": no_floor}
    if len(answerable) < minimums.answerable or len(no_answer) < minimums.no_answer:
        return TranslatedFloorFit(status="insufficient_data", target_false_refusal=target, dev=_metric_block(answerable, no_answer, None), **counts)
    fit = fit_threshold(answerable, no_answer, target)
    threshold = fit.threshold if math.isfinite(fit.threshold) and 0 < fit.threshold < 1 else None
    return TranslatedFloorFit(
        status="calibrated" if threshold is not None else "uncalibrated",
        context_threshold_translated=threshold,
        target_false_refusal=target,
        dev=_metric_block(answerable, no_answer, threshold),
        **counts,
    )


class CalibrationResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schema_version: Literal[1] = 1
    source: Literal["fixture", "live"] = "fixture"
    dev_only_fit: bool = True
    run_config_name: str = ""
    reranker: str = ""
    golden_sha256: str = ""
    run_config_sha256: str = ""
    target_false_refusal: float = 0.05
    pass_rule: str = ""
    noise_floor: float = 0.0
    tokenizer_version: int | None = None
    rerank_text_version: int | None = None
    cells: list[CellRecord] = []
    excluded: dict[str, int] = {}
    stale_cells: list[str] = []
    cross_vs_same: list[CrossComparison] = []
    targets_by_mode: dict[RefusalMode, RefusalModeTargets] | None = Field(default=None, exclude_if=lambda value: value is None)
    sweeps: list[CellSweep] = []
    thresholds_written: bool = False
    thresholds_path: str | None = None
    similarity_floor: SimilarityFloorFit | None = None
    floor_written: bool = False
    floor_path: str | None = None
    floor_mode: FixtureMode | None = None
    floor_basis: FloorBasis = Field(default="dense", exclude_if=lambda value: value == "dense")
    translated_floor: TranslatedFloorFit | None = Field(default=None, exclude_if=lambda value: value is None)
    production_floor: "ProductionFloorFit | None" = Field(default=None, exclude_if=lambda value: value is None)
    notes: list[str] = []


def reranker_identity(run_config: dict[str, Any]) -> RerankerIdentity:
    """Provider from the run-config env, model from its rerank_model override; the reranker must be on and named."""
    env = run_config.get("env") or {}
    provider = str(env.get(RERANKER_SWITCH) or "").strip()
    if not provider or provider == "none":
        raise CalibrationError(f"the run-config must keep a reranker on: set env.{RERANKER_SWITCH} to a provider")
    overrides = run_config.get("overrides") or {}
    model = str(overrides.get("rerank_model") or "").strip()
    if not model:
        raise CalibrationError("the run-config must name the reranker model in overrides.rerank_model (cells are keyed by it)")
    return RerankerIdentity(provider, model)


def calibration_run_config(base: dict[str, Any]) -> dict[str, Any]:
    """Copy of the run-config with threshold refusal forced off; the reranker settings stay as given."""
    forced = json.loads(json.dumps(base))
    env = dict(forced.get("env") or {})
    env[REFUSAL_SWITCH] = "false"
    forced["env"] = env
    return forced


def collect_rows(
    traces: Sequence[RagTrace], golden: Sequence[GoldenItem], reranker: RerankerIdentity
) -> tuple[list[CalibrationRow], dict[str, int]]:
    by_id = {item.id: item for item in golden}
    rows: list[CalibrationRow] = []
    excluded: dict[str, int] = {}
    seen: set[str] = set()

    def skip(reason: str) -> None:
        excluded[reason] = excluded.get(reason, 0) + 1

    for trace in traces:
        item = by_id.get(trace.item_id) if trace.item_id else None
        if item is None:
            skip("unknown_item")
            continue
        if item.id in seen:
            skip("duplicate_trace")
            continue
        seen.add(item.id)
        if assign_split(item.id) != item.split:
            skip("split_mismatch")
            continue
        assignment = assign_cell(trace, reranker)
        if isinstance(assignment, Exclusion):
            skip(assignment.reason)
            continue
        if trace.retrieval_versions is None:
            skip("no_retrieval_versions")
            continue
        if not HASH_PATTERN.match(trace.retrieval_config_hash or ""):
            skip("no_config_hash")
            continue
        rows.append(
            CalibrationRow(
                item_id=item.id,
                split=item.split,
                answerable=item.answerable,
                score=assignment.top_score,
                key=assignment.key,
                provider=assignment.provider,
                model=assignment.model,
                query_language=assignment.query_language,
                pairing=assignment.pairing,
                tokenizer_version=trace.retrieval_versions.lexical,
                rerank_text_version=trace.retrieval_versions.rerank_text,
                config_hash=trace.retrieval_config_hash or "",
            )
        )
    return rows, excluded


GATE_REASONS = ("below_threshold", "above_threshold")


def _gate_decided(refusal: TraceRefusal) -> bool:
    """The threshold gate decided, as opposed to the fallback similarity floor (D-30), which runs with the switch off."""
    if refusal.decision not in ("refuse", "answer"):
        return False
    return refusal.basis == "rerank_threshold" or refusal.reason in GATE_REASONS or refusal.cell_key is not None


def _assert_refusal_off(traces: Sequence[RagTrace]) -> None:
    for trace in traces:
        if trace.refusal is not None and _gate_decided(trace.refusal):
            raise CalibrationError(
                f"the run applied the refusal threshold gate (decision {trace.refusal.decision!r} on item {trace.item_id!r}); "
                f"calibration needs {REFUSAL_SWITCH} off so every candidate is scored"
            )


def _run_versions(rows: Sequence[CalibrationRow]) -> tuple[int, int] | None:
    versions = {(r.tokenizer_version, r.rerank_text_version) for r in rows}
    if not versions:
        return None
    if len(versions) > 1:
        raise CalibrationError("the run mixes tokenizer or rerank-text versions; one run must use one configuration")
    return next(iter(versions))


def compare_cross_same(records: Sequence[CellRecord], noise_floor: float) -> list[CrossComparison]:
    groups: dict[tuple[str, str, str], dict[str, CellRecord]] = {}
    for record in records:
        cell = record.cell
        if cell.mode is not None:
            continue
        groups.setdefault((cell.provider, cell.model, cell.query_language), {})[cell.pairing] = record

    comparisons: list[CrossComparison] = []
    for (provider, model, language), pair in sorted(groups.items()):
        same, cross = pair.get("same"), pair.get("cross")
        base = {
            "provider": provider,
            "model": model,
            "query_language": language,
            "same_key": same.cell.key if same else None,
            "cross_key": cross.cell.key if cross else None,
            "noise_band": noise_floor,
        }
        if same is None or cross is None:
            missing = "same" if same is None else "cross"
            comparisons.append(CrossComparison(**base, note=f"no {missing} cell in this run"))
            continue
        if same.cell.threshold is None or cross.cell.threshold is None:
            comparisons.append(CrossComparison(**base, note="a cell without a threshold has no false-refusal rate to compare"))
            continue
        use_holdout = (
            same.holdout_pass_limit is not None
            and cross.holdout_pass_limit is not None
            and same.cell.holdout.answerable_count > 0
            and cross.cell.holdout.answerable_count > 0
        )
        basis: Literal["holdout", "dev"] = "holdout" if use_holdout else "dev"
        a = same.cell.holdout if use_holdout else same.cell.dev
        b = cross.cell.holdout if use_holdout else cross.cell.dev
        gap = b.false_refusal_rate - a.false_refusal_rate
        comparisons.append(
            CrossComparison(
                **base,
                comparable=True,
                basis=basis,
                same_false_refusal=a.false_refusal_rate,
                same_upper_95=a.false_refusal_rate_upper_bound,
                same_answerable=a.answerable_count,
                cross_false_refusal=b.false_refusal_rate,
                cross_upper_95=b.false_refusal_rate_upper_bound,
                cross_answerable=b.answerable_count,
                gap=gap,
                exceeds_noise_band=gap > noise_floor + PASS_EPSILON,
            )
        )
    return comparisons


def _is_stale(cell: RefusalCell, versions: tuple[int, int] | None) -> bool:
    return versions is not None and (cell.tokenizer_version, cell.rerank_text_version) != versions


def merge_thresholds(
    existing: RefusalThresholds,
    new_cells: Sequence[RefusalCell],
    *,
    tokenizer_version: int | None,
    rerank_text_version: int | None,
) -> RefusalThresholds:
    """New cells replace same-key cells; cells from another tokenizer or rerank-text version are stale and dropped."""
    versions = (tokenizer_version, rerank_text_version) if tokenizer_version is not None and rerank_text_version is not None else None
    fresh = {cell.key: cell for cell in new_cells}
    carried = [c for c in existing.cells if c.key not in fresh and not _is_stale(c, versions)]
    merged = sorted([*carried, *fresh.values()], key=lambda c: c.key)
    schema_version: Literal[1, 2] = 2 if any(c.mode is not None for c in merged) else 1
    return finalize_config(RefusalThresholds(schema_version=schema_version, cells=merged), provenance_source="calibration")


def _fmt(value: float | None, digits: int = 3) -> str:
    return "-" if value is None else f"{value:.{digits}f}"


def _cell_text(text: str) -> str:
    return text.replace("|", "\\|")


def _counts(block: RefusalMetricBlock) -> str:
    return f"{block.answerable_count} / {block.no_answer_count}"


def _rate(block: RefusalMetricBlock) -> str:
    if block.answerable_count == 0:
        return "-"
    return f"{_fmt(block.false_refusal_rate)} ({_fmt(block.false_refusal_rate_upper_bound)})"


def _correct(block: RefusalMetricBlock) -> str:
    return "-" if block.no_answer_count == 0 else _fmt(block.correct_refusal_rate)


def _false_answers(block: RefusalMetricBlock) -> int:
    return block.no_answer_count - round(block.correct_refusal_rate * block.no_answer_count)


def _false_answer_text(count: int, n: int) -> str:
    if n == 0:
        return "-"
    return f"{_fmt(count / n)} (n={n}, 95% upper {_fmt(upper_bound(count, n))})"


def _false_refusal_text(count: int, n: int, bound: float) -> str:
    if n == 0:
        return "-"
    return f"{_fmt(count / n)} (n={n}, 95% upper {_fmt(bound)})"


def _render_modes(result: CalibrationResult) -> list[str]:
    lines = ["", "## Operating points per mode", ""]
    targets = result.targets_by_mode
    if not targets:
        lines.append(
            "Not configured: `targets_by_mode` is unset, so every RAG mode uses the shared cell (`*`) and the thresholds file keeps schema version 1."
        )
        return lines
    for mode in MODES:
        if mode not in targets:
            continue
        mode_targets = targets[mode]
        if mode_targets.max_false_answer is not None:
            lines.append(
                f"- {mode} favours fewer false answers: the lowest false-refusal threshold whose dev false-answer rate (no-answer items "
                f"answered) is at or below {_fmt(mode_targets.max_false_answer)}; holdout rule "
                "`false_answer_test <= cap + max(noise_floor, 1 / n_test_no_answer)`."
            )
        else:
            target = result.target_false_refusal if mode_targets.target_false_refusal is None else mode_targets.target_false_refusal
            lines.append(
                f"- {mode} favours fewer false refusals: the threshold with the most correct refusals whose dev false-refusal rate is at or "
                f"below {_fmt(target)} (the Phase 4 rule); holdout rule `{result.pass_rule}`."
            )
    lines += [
        f"- `{SHARED_MODE}` is the shared cell: voice (no mode), bypass and any mode without its own cell use it.",
        "",
        "A cap on false answers is only as strong as the number of no-answer items behind it: with n items, a cap c admits at most "
        "floor(c * n) observed false answers, and the 95% upper bound beside each rate shows what the sample can prove.",
        "",
        "| Cell | Mode | Status | Threshold | Dev false-answer | Dev false refusal | Holdout false-answer | Holdout false refusal | Holdout evaluations |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for record in result.cells:
        c = record.cell
        read = record.holdout_pass_limit is not None
        dev_fr = round(c.dev.false_refusal_rate * c.dev.answerable_count)
        hold_fr = round(c.holdout.false_refusal_rate * c.holdout.answerable_count)
        lines.append(
            f"| {_cell_text(_record_base_key(record))} | {_mode_label(c.mode)} | {c.status} | {_fmt(c.threshold, 4)} "
            f"| {_false_answer_text(_false_answers(c.dev), c.dev.no_answer_count)} "
            f"| {_false_refusal_text(dev_fr, c.dev.answerable_count, c.dev.false_refusal_rate_upper_bound)} "
            f"| {_false_answer_text(_false_answers(c.holdout), c.holdout.no_answer_count) if read else '-'} "
            f"| {_false_refusal_text(hold_fr, c.holdout.answerable_count, c.holdout.false_refusal_rate_upper_bound) if read else '-'} "
            f"| {c.holdout_evaluations} |"
        )
    return lines


def _sweep_rate(count: int, n: int, bound: float) -> str:
    return "-" if n == 0 else f"{_fmt(count / n)} ({count}/{n}, 95% upper {_fmt(bound)})"


def _render_sweeps(result: CalibrationResult) -> list[str]:
    lines = ["", "## Candidate sweep", ""]
    if not result.sweeps:
        lines.append("No cells, so no candidates.")
        return lines
    lines += [
        "Every candidate threshold of each cell: never refuse, each midpoint between neighbouring dev scores, and just above the top "
        "score. A false refusal is an answerable item refused; a false-answer is a no-answer item answered. Holdout columns are filled "
        "only for cells whose frozen test split was read (a cell with a threshold). `Chosen by` names the modes that picked the row "
        f"(`{SHARED_MODE}` is the shared cell).",
    ]
    for sweep in result.sweeps:
        lines += [
            "",
            f"### {sweep.key}",
            "",
            "| Threshold | Dev false refusal (95% upper) | Dev false-answer (95% upper) | Holdout false refusal (95% upper) "
            "| Holdout false-answer (95% upper) | Chosen by |",
            "| --- | --- | --- | --- | --- | --- |",
        ]
        for row in sweep.candidates:
            d, h = row.dev, row.holdout
            threshold = "never refuse" if row.threshold is None else _fmt(row.threshold, 4)
            lines.append(
                f"| {threshold} "
                f"| {_sweep_rate(d.false_refusal_count, d.answerable_count, d.false_refusal_rate_upper_bound)} "
                f"| {_sweep_rate(d.false_answer_count, d.no_answer_count, d.false_answer_rate_upper_bound)} "
                f"| {_sweep_rate(h.false_refusal_count, h.answerable_count, h.false_refusal_rate_upper_bound) if h else '-'} "
                f"| {_sweep_rate(h.false_answer_count, h.no_answer_count, h.false_answer_rate_upper_bound) if h else '-'} "
                f"| {', '.join(row.chosen_by) if row.chosen_by else ''} |"
            )
    return lines


def render_report(result: CalibrationResult) -> str:
    lines = ["# Refusal calibration", ""]
    environment = (
        "live (deployed app; these cells can drive production refusal once calibrated)"
        if result.source == "live"
        else "fixture (fake edge; fixture cells never drive production refusal, they prove the tooling only)"
    )
    lines += [
        f"- Source: {environment}",
        f"- Run config: {result.run_config_name or '-'}",
        f"- Reranker: {result.reranker or '-'}",
        f"- Versions: tokenizer {result.tokenizer_version if result.tokenizer_version is not None else '-'}, "
        f"rerank text {result.rerank_text_version if result.rerank_text_version is not None else '-'}",
        f"- Target false-refusal rate: {_fmt(result.target_false_refusal)}",
        f"- Holdout pass rule: `{result.pass_rule}` (noise floor {_fmt(result.noise_floor)})",
        "- Scope: thresholds are fitted on the dev split only. The frozen test split is read once per cell that has a "
        "threshold; this report carries counts and rates for it, never per-item scores. A failed cell is not re-fitted on test.",
        "",
        "## Cells",
        "",
    ]
    if result.cells:
        lines += [
            "| Cell | Status | Threshold | Dev answerable / no-answer | Dev false refusal (95% upper) | Dev correct refusal "
            "| Holdout answerable / no-answer | Holdout false refusal (95% upper) | Holdout correct refusal | Holdout evaluations |",
            "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
        ]
        for record in result.cells:
            c = record.cell
            read = record.holdout_pass_limit is not None
            lines.append(
                f"| {_cell_text(c.key)} | {c.status} | {_fmt(c.threshold, 4)} | {_counts(c.dev)} | {_rate(c.dev)} | {_correct(c.dev)} "
                f"| {_counts(c.holdout) if read else '-'} | {_rate(c.holdout) if read else '-'} "
                f"| {_correct(c.holdout) if read else '-'} | {c.holdout_evaluations} |"
            )
        lines += [
            "",
            "A point estimate at or below target is not evidence until its 95% upper bound is. "
            "Only `calibrated` cells are applied; every other status never refuses.",
        ]
        unseparated = [r.cell.key for r in result.cells if r.fit_status == "no_separation"]
        if unseparated:
            lines += ["", "No threshold separated no-answer from answerable items within the target in: " + ", ".join(unseparated) + "."]
    else:
        lines.append("No cells: no trace had a usable rerank score and query language.")

    lines += _render_modes(result)
    lines += _render_sweeps(result)

    if result.excluded:
        lines += ["", "## Excluded traces", ""]
        lines += [f"- {reason}: {count}" for reason, count in sorted(result.excluded.items())]

    lines += ["", "## Stale cells", ""]
    if result.stale_cells:
        lines.append("The committed thresholds file holds cells from another tokenizer or rerank-text version. They are stale, never applied, and not carried over:")
        lines += [f"- {key}" for key in result.stale_cells]
    else:
        lines.append("None.")

    lines += ["", "## XLG-03: cross-lingual versus same-language cells", ""]
    band = _fmt(result.noise_floor)
    if not result.cross_vs_same:
        lines.append("No cells to compare.")
    else:
        lines += [
            f"The noise band is {band} (noise.json floor; single run, no spread). The gap is cross minus same false-refusal rate on the holdout split when both cells were read, otherwise on dev.",
            "",
            "| Query language | Basis | Same (n answerable) | Cross (n answerable) | Gap | Verdict |",
            "| --- | --- | --- | --- | --- | --- |",
        ]
        for cmp in result.cross_vs_same:
            if not cmp.comparable:
                lines.append(f"| {cmp.query_language} ({cmp.provider} / {cmp.model}) | - | - | - | - | not comparable: {cmp.note} |")
                continue
            verdict = (
                f"cross exceeds the same-language rate by more than the noise band ({band})"
                if cmp.exceeds_noise_band
                else f"cross does not exceed the same-language rate by more than the noise band ({band})"
            )
            lines.append(
                f"| {cmp.query_language} ({cmp.provider} / {cmp.model}) | {cmp.basis} "
                f"| {_fmt(cmp.same_false_refusal)} (upper {_fmt(cmp.same_upper_95)}, n={cmp.same_answerable}) "
                f"| {_fmt(cmp.cross_false_refusal)} (upper {_fmt(cmp.cross_upper_95)}, n={cmp.cross_answerable}) "
                f"| {cmp.gap:+.3f} | {verdict} |"
            )
        flagged = [c for c in result.cross_vs_same if c.exceeds_noise_band]
        comparable = [c for c in result.cross_vs_same if c.comparable]
        lines.append("")
        if not comparable:
            lines.append("No query language has both a same and a cross cell with a threshold, so the comparison is open.")
        elif flagged:
            lines.append(
                "Cross-lingual false refusal exceeds the same-language rate by more than the noise band for: "
                + ", ".join(c.query_language for c in flagged)
                + "."
            )
        else:
            lines.append("Cross-lingual false refusal does not exceed the same-language rate by more than the noise band in any comparable language.")
    lines += ["", "## Fixture similarity floor (D-30 fallback)", ""]
    floor = result.similarity_floor
    if floor is None or floor.dev is None:
        lines.append("Not fitted.")
    else:
        lines += [
            "Fitted on the dev split only (the test split is not read) over every dev item's best dense similarity, at the same "
            f"false-refusal target ({_fmt(floor.target_false_refusal)}); an image chunk above the image floor counts as answered. "
            "It applies where the threshold gate is not_applied. Fixture floors are written for the eval harness only; the "
            "production legacy profile keeps its own score_calibration.",
            "",
            "| Status | context_threshold | Dev answerable / no-answer | Dev false refusal (95% upper) | Dev correct refusal | Excluded (no similarity) |",
            "| --- | --- | --- | --- | --- | --- |",
            f"| {floor.status} | {_fmt(floor.context_threshold, 4)} | {_counts(floor.dev)} | {_rate(floor.dev)} | {_correct(floor.dev)} | {floor.excluded_no_similarity} |",
        ]
        if result.floor_written:
            lines += ["", f"Written to `{result.floor_path}` (source fixture)."]
    for note in result.notes:
        lines += ["", f"Note: {note}"]
    return "\n".join(lines) + "\n"


def _default_runner(**kwargs: Any) -> HarnessRun:
    return run_harness(splits=("dev", "test"), **kwargs)


def _dev_runner(**kwargs: Any) -> HarnessRun:
    """The translated basis reads no holdout: the harness gets the dev split only."""
    return run_harness(**kwargs)


def _stable_json(payload: Any) -> str:
    return json.dumps(payload, sort_keys=True, indent=2, ensure_ascii=False) + "\n"


def _read_json(path: Path, what: str) -> dict[str, Any]:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise CalibrationError(f"{what} {path} is unreadable: {exc}") from exc
    if not isinstance(payload, dict):
        raise CalibrationError(f"{what} {path} must be a JSON object")
    return payload


def _previous_cells(result_path: Path, existing: RefusalThresholds) -> dict[str, PreviousCell]:
    previous = {
        c.key: PreviousCell(holdout_evaluations=c.holdout_evaluations, input_hash=None, recorded_at=None) for c in existing.cells
    }
    if result_path.is_file():
        try:
            prior = CalibrationResult.model_validate_json(result_path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return previous
        for record in prior.cells:
            previous[record.cell.key] = PreviousCell(
                holdout_evaluations=record.cell.holdout_evaluations,
                input_hash=record.input_hash,
                recorded_at=record.cell.recorded_at,
            )
    return previous


def run_refusal_calibration(
    run_config: Path,
    out: Path,
    *,
    base_url: str | None = None,
    write: bool = False,
    runner: Runner | None = None,
    golden: Path | None = None,
    fixture_mode: str | None = None,
    thresholds_path: Path | None = None,
    calibration_path: Path | None = None,
    noise_path: Path | None = None,
    now: str | None = None,
    floor_path: Path | None = None,
    write_floor: bool = False,
    floor_basis: FloorBasis = "dense",
    translated_floor_path: Path | None = None,
) -> CalibrationResult:
    if write_floor and base_url:
        raise CalibrationError("--write-floor writes the fixture floor only; a live run (--base-url) cannot write it")
    if floor_basis == "translated":
        if write:
            raise CalibrationError("--floor-basis translated fits the translated floor only; it cannot be combined with --write-thresholds")
        return _run_translated_floor(
            Path(run_config),
            Path(out),
            base_url=base_url,
            runner=runner,
            golden=golden,
            fixture_mode=fixture_mode,
            calibration_path=calibration_path,
            translated_floor_path=translated_floor_path,
            write_floor=write_floor,
        )
    out_dir = Path(out)
    golden_path = Path(golden) if golden else DEFAULT_GOLDEN
    thresholds_file = Path(thresholds_path) if thresholds_path else THRESHOLDS_PATH
    source: Literal["fixture", "live"] = "live" if base_url else "fixture"
    day = now or datetime.now(timezone.utc).date().isoformat()

    base = _read_json(Path(run_config), "run-config")
    reranker = reranker_identity(base)
    try:
        config = RefusalCalibrationConfig.model_validate(_read_json(Path(calibration_path or CALIBRATION_PATH), "calibration config"))
        noise = NoiseConfig.model_validate(_read_json(Path(noise_path or NOISE_PATH), "noise config"))
        golden_items = load_golden(golden_path)
    except (OSError, ValueError) as exc:
        raise CalibrationError(str(exc)) from exc

    existing = RefusalThresholds(cells=[])
    notes: list[str] = []
    if thresholds_file.is_file():
        try:
            existing = RefusalThresholds.model_validate_json(thresholds_file.read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            if write:
                raise CalibrationError(f"{thresholds_file} is not a valid thresholds file: {exc}") from exc
            notes.append(f"{thresholds_file} is not a valid thresholds file; stale cells could not be checked")

    inputs = out_dir / INPUTS_DIR
    inputs.mkdir(parents=True, exist_ok=True)
    forced_text = _stable_json(calibration_run_config(base))
    forced_path = inputs / "base-run-config.json"
    forced_path.write_text(forced_text, encoding="utf-8")

    run = (runner or _default_runner)(
        run_config=forced_path,
        golden=golden_path,
        out=out_dir / HARNESS_DIR,
        base_url=base_url,
        fixture_mode=fixture_mode,
        # The fit reads pre-refusal similarities and rerank scores; the floor this run may write is never applied while fitting it.
        fixture_floor=False,
    )
    notes.extend(getattr(run, "notes", []) or [])
    _assert_refusal_off(run.traces)
    rows, excluded = collect_rows(run.traces, golden_items, reranker)
    versions = _run_versions(rows)

    records = calibrate_cells(
        rows,
        config,
        source=source,
        noise_floor=noise.floor,
        previous=_previous_cells(out_dir / RESULT_NAME, existing),
        now=day,
    )
    floor_fit = fit_similarity_floor(run.traces, golden_items, config, environment=source)
    new_keys = {r.cell.key for r in records}
    stale = sorted(c.key for c in existing.cells if c.key not in new_keys and _is_stale(c, versions))

    result = CalibrationResult(
        source=source,
        run_config_name=str(base.get("name") or ""),
        reranker=f"{reranker.provider} / {reranker.model}",
        golden_sha256=golden_sha256(golden_path),
        run_config_sha256=hashlib.sha256(forced_text.encode("utf-8")).hexdigest(),
        target_false_refusal=config.target_false_refusal,
        pass_rule=config.pass_rule,
        noise_floor=noise.floor,
        tokenizer_version=versions[0] if versions else None,
        rerank_text_version=versions[1] if versions else None,
        cells=records,
        excluded=excluded,
        stale_cells=stale,
        cross_vs_same=compare_cross_same(records, noise.floor),
        targets_by_mode=config.targets_by_mode,
        sweeps=build_sweeps(rows, records),
        similarity_floor=floor_fit,
        notes=notes,
    )

    if write:
        merged = merge_thresholds(
            existing,
            [r.cell for r in records],
            tokenizer_version=result.tokenizer_version,
            rerank_text_version=result.rerank_text_version,
        )
        write_config_atomically(thresholds_file, merged)
        result.thresholds_written = True
        result.thresholds_path = repo_relative(thresholds_file)
    if (write or write_floor) and source == "fixture":
        mode: FixtureMode = "ingest" if fixture_mode == "ingest" else "prechunked"
        floor_file = Path(floor_path) if floor_path else _floor_path_for(mode)
        write_floor_entry(
            floor_file,
            mode,
            FixtureFloorEntry(
                status=floor_fit.status,
                score_calibration={"context_threshold": floor_fit.context_threshold}
                if floor_fit.context_threshold is not None
                else {},
                target_false_refusal=floor_fit.target_false_refusal,
                dev=floor_fit.dev,
                golden_sha256=result.golden_sha256,
            ),
        )
        result.floor_written = True
        result.floor_path = repo_relative(floor_file)
        result.floor_mode = mode

    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / RESULT_NAME).write_text(_stable_json(result.model_dump(mode="json")), encoding="utf-8")
    (out_dir / REPORT_NAME).write_text(render_report(result), encoding="utf-8")
    return result


# ---------------------------------------------------------------- 04-50: production similarity floor fit (D-34)

INCUMBENT_FLOOR = 0.65
LEGACY_PROFILE_ID = "openai-3-small-1536"
LEGACY_DIMS = 1536
FIXTURE_TENANT = "fixture"


def _sha(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class FloorFitInputs(BaseModel):
    """The numbers the fit used; the gate checks them against the spec pins (spec_inputs_match)."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    environment: Literal["fixture", "live"]
    target_false_refusal: float
    dev_minimums: dict[str, int]
    holdout_minimums: dict[str, int]
    noise_floor: float
    incumbent_default: float
    cell_minimum_answerable: int
    provenances: list[str] | None = None
    review_status: str | None = None


class FloorRunFacts(BaseModel):
    """What the traces say about the run (a live run drops the run-config env, so validity is read from here)."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    trace_count: int
    pipelines: list[str]
    refusal_floors: list[str]
    query_layers: list[str]
    translated_floors: list[str]
    embedding_profiles: list[str]
    deployment_modes: list[str]
    embedding_models: list[str]
    config_hash_count: int
    gate_decided: int


class FloorPopulationCounts(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    counted: int
    counted_dev: int
    counted_test: int
    expected_dev: int
    expected_test: int
    missing_dev: int
    missing_test: int
    excluded: dict[str, int]
    violations: int


class ProductionFloorFit(BaseModel):
    """The floor-only fit: ids, hashes, counts and rates only; never question, chunk or document text, never a tenant id."""

    model_config = ConfigDict(extra="forbid")

    source: Literal["fixture", "live"]
    population: Literal["fixture", "real"]
    inputs: FloorFitInputs
    spec_sha256: str | None
    facts: FloorRunFacts
    population_counts: FloorPopulationCounts
    basis: Literal["similarity", "floor_similarity"]
    basis_verified: bool
    profile: FloorProfileRef
    profile_verified: bool
    text: FloorBasisBlock
    translated: FloorBasisBlock | None
    served_both: FloorServedRates
    served_text_only: FloorServedRates
    cells_both: list[FloorCell]
    cells_text_only: list[FloorCell]
    fitted_on: FloorFittedOn
    run: FloorRunRef
    test_split: FloorTestSplitUse


def _floor_rates(judged: Sequence[tuple[bool, float, float | None]]) -> FloorRates:
    """Rates over (answerable, score, threshold) triples; an item is refused when its score is below its threshold."""
    answerable = [(s, t) for a, s, t in judged if a]
    no_answer = [(s, t) for a, s, t in judged if not a]
    false_refusals = sum(1 for s, t in answerable if t is not None and s < t)
    correct_refusals = sum(1 for s, t in no_answer if t is not None and s < t)
    return FloorRates(
        answerable_count=len(answerable),
        no_answer_count=len(no_answer),
        false_refusal_rate=false_refusals / len(answerable) if answerable else 0.0,
        false_refusal_rate_upper_bound=upper_bound(false_refusals, len(answerable)),
        false_answer_rate=(len(no_answer) - correct_refusals) / len(no_answer) if no_answer else 0.0,
        correct_refusal_rate=correct_refusals / len(no_answer) if no_answer else 0.0,
    )


def _at(scored: Sequence[tuple[bool, float]], threshold: float | None) -> FloorRates:
    return _floor_rates([(a, s, threshold) for a, s in scored])


def _pass_limit(target: float, noise_floor: float, test_answerable: int) -> float:
    return min(1.0, target + max(noise_floor, 1 / test_answerable if test_answerable else 0.0))


def _basis_block(
    dev: Sequence[tuple[bool, float]],
    test: Sequence[tuple[bool, float]],
    *,
    basis: Literal["similarity", "floor_similarity"],
    config: RefusalCalibrationConfig,
    environment: str,
    noise_floor: float,
    incumbent: float,
    excluded: int,
) -> FloorBasisBlock:
    """The dev fit at the target with fit_threshold, its dev and holdout rates, and today's rates at the incumbent value."""
    answerable = [s for a, s in dev if a]
    no_answer = [s for a, s in dev if not a]
    minimums = getattr(config.dev_minimums, environment)
    target = config.target_false_refusal
    threshold: float | None = None
    status: Literal["calibrated", "uncalibrated", "insufficient_data"]
    if len(answerable) < minimums.answerable or len(no_answer) < minimums.no_answer:
        status = "insufficient_data"
    else:
        fit = fit_threshold(answerable, no_answer, target)
        if math.isfinite(fit.threshold) and 0 < fit.threshold < 1:
            threshold, status = fit.threshold, "calibrated"
        else:
            status = "uncalibrated"
    test_answerable = sum(1 for a, _ in test if a)
    return FloorBasisBlock(
        basis=basis,
        status=status,
        threshold=threshold,
        incumbent_threshold=incumbent,
        target_false_refusal=target,
        dev=_at(dev, threshold),
        holdout=_at(test, threshold),
        incumbent_dev=_at(dev, incumbent),
        incumbent_holdout=_at(test, incumbent),
        holdout_pass_limit=_pass_limit(target, noise_floor, test_answerable),
        excluded_no_similarity=excluded,
    )


@dataclass(frozen=True)
class _Judged:
    split: str
    answerable: bool
    translated: bool
    score: float
    language: str
    pairing: str


def _valid_unit(value: Any) -> float | None:
    return float(value) if isinstance(value, (int, float)) and not isinstance(value, bool) and 0 < value < 1 else None


def _served(
    judged: Sequence[_Judged], text: float | None, translated: float | None, inc_text: float, inc_translated: float
) -> FloorServedRates:
    def rates(split: str, t_text: float | None, t_tr: float | None) -> FloorRates:
        return _floor_rates([(j.answerable, j.score, t_tr if j.translated else t_text) for j in judged if j.split == split])

    return FloorServedRates(
        dev=rates(DEV_SPLIT, text, translated),
        holdout=rates(TEST_SPLIT, text, translated),
        incumbent_dev=rates(DEV_SPLIT, inc_text, inc_translated),
        incumbent_holdout=rates(TEST_SPLIT, inc_text, inc_translated),
    )


def _cells(
    judged: Sequence[_Judged], text: float | None, translated: float | None, inc_text: float, inc_translated: float, minimum: int
) -> list[FloorCell]:
    groups: dict[tuple[str, str, str], list[_Judged]] = {}
    for j in judged:
        groups.setdefault(("language", j.language, j.split), []).append(j)
        groups.setdefault(("pairing", j.pairing, j.split), []).append(j)
    cells: list[FloorCell] = []
    for (dimension, key, split) in sorted(groups):
        members = groups[(dimension, key, split)]
        cand = _floor_rates([(j.answerable, j.score, translated if j.translated else text) for j in members])
        inc = _floor_rates([(j.answerable, j.score, inc_translated if j.translated else inc_text) for j in members])
        cells.append(
            FloorCell(
                dimension=dimension,  # type: ignore[arg-type]
                key=key,
                split=split,  # type: ignore[arg-type]
                answerable_count=cand.answerable_count,
                no_answer_count=cand.no_answer_count,
                incumbent_false_refusal_rate=inc.false_refusal_rate,
                false_refusal_rate=cand.false_refusal_rate,
                incumbent_false_answer_rate=inc.false_answer_rate,
                false_answer_rate=cand.false_answer_rate,
                gated=split == DEV_SPLIT and cand.answerable_count >= minimum,
            )
        )
    return cells


def _best_candidate(trace: RagTrace, use_floor: bool) -> tuple[float | None, str | None]:
    """The floor's view (image rescue included) and the language of the candidate that scored best."""
    score = (_best_floor_similarity if use_floor else _best_dense)(trace, IMAGE_FLOOR)
    best_language: str | None = None
    best_value: float | None = None
    for candidate in trace.candidates:
        value = candidate.floor_similarity if use_floor else candidate.similarity
        if value is None or not math.isfinite(value):
            continue
        if best_value is None or value > best_value:
            best_value, best_language = value, candidate.language
    return score, best_language


def _env_values(traces: Sequence[RagTrace], name: str) -> list[str]:
    return sorted({t.effective_config.rag_env.get(name, "") for t in traces})


LEXICAL_SWITCHES = ("RAG_LEXICAL_SEARCH", "RAG_LEXICAL_DICTIONARY", "RAG_LEXICAL_STEM_IT", "RAG_LEXICAL_SCORING")
HOLDOUT_CONFIG_NAME = "04-similarity-floor.holdout"
ATTEMPTS_DIR = REPO_ROOT / "eval" / "out" / "floor-attempts"
MULTI_TENANT_JUDGMENT = "owner_accepted_deployment_wide"
MAX_STARTS = 2


def _refuse(code: str) -> CalibrationError:
    return CalibrationError(f"floor_fit_refused: {code}")


def _spec_sha(path: Path) -> tuple[dict[str, Any], str]:
    raw = _read_json(path, "gate spec")
    return raw, hashlib.sha256(json.dumps(raw, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")).hexdigest()


def _start_live(spec_sha: str, out_dir: Path, ledger: Path, attempts_dir: Path) -> None:
    """The registered restart rule, decided here from the ledger and the start count; no argument overrides it."""
    from rag_eval.regression import read_ledger

    if any(line.plan_sha256 == spec_sha and line.config_name == HOLDOUT_CONFIG_NAME for line in read_ledger(ledger)):
        raise _refuse("holdout_already_used")
    if out_dir.exists() and any(out_dir.iterdir()):
        raise _refuse("out_dir_not_empty")
    count_path = attempts_dir / f"{spec_sha}.json"
    starts = 0
    if count_path.is_file():
        starts = int(_read_json(count_path, "floor attempts").get("starts", 0))
    if starts >= MAX_STARTS:
        raise _refuse("restart_already_used")
    attempts_dir.mkdir(parents=True, exist_ok=True)
    count_path.write_text(_stable_json({"spec_sha256": spec_sha, "starts": starts + 1}), encoding="utf-8")


def _append_holdout_line(spec_sha: str, ledger: Path) -> str:
    from rag_eval.regression import LedgerLine, append_ledger

    run_id = f"{spec_sha[:12]}-{HOLDOUT_CONFIG_NAME}-1"
    append_ledger(
        ledger,
        LedgerLine(
            run_id=run_id,
            config_name=HOLDOUT_CONFIG_NAME,
            plan_sha256=spec_sha,
            used_at=_now_iso(),
            registered=True,
            golden_set="private",
            split="test",
        ),
    )
    return run_id


def _sha_or_join(values: set[str]) -> str:
    if len(values) == 1:
        only = next(iter(values))
        if HASH_PATTERN.match(only):
            return only
    return _sha("\n".join(sorted(values)))


def run_floor_calibration(
    run_config: Path,
    out: Path,
    *,
    base_url: str | None = None,
    runner: Runner | None = None,
    golden: Path | None = None,
    fixture_mode: str | None = None,
    calibration_path: Path | None = None,
    noise_path: Path | None = None,
    gate_spec: Path | None = None,
    registry_status: Path | None = None,
    tenant_key: str | None = None,
    multi_tenant_judgment: str | None = None,
    ledger_path: Path | None = None,
    attempts_dir: Path | None = None,
) -> CalibrationResult:
    """D-34 floor-only mode: fits the similarity floor on dev, checks it once on test; no reranker, no cells, no config file written."""
    from rag_sidecar.contracts.floor_evidence import SimilarityFloorStatus

    from rag_eval.regression import LEDGER_PATH

    out_dir = Path(out)
    golden_path = Path(golden) if golden else DEFAULT_GOLDEN
    source: Literal["fixture", "live"] = "live" if base_url else "fixture"
    if source == "live":
        missing = [flag for flag, value in (("--gate-spec", gate_spec), ("--registry-status", registry_status), ("--tenant-key", tenant_key)) if not value]
        if missing:
            raise CalibrationError(f"a live floor-only run (--base-url) needs {', '.join(missing)}")
    if multi_tenant_judgment not in (None, MULTI_TENANT_JUDGMENT):
        raise CalibrationError(f"--multi-tenant-judgment takes only {MULTI_TENANT_JUDGMENT}")
    base = _read_json(Path(run_config), "run-config")
    spec_raw, spec_sha = _spec_sha(Path(gate_spec)) if gate_spec else ({}, None)
    pins = spec_raw.get("pins") or {}
    status_file: SimilarityFloorStatus | None = None
    try:
        config = RefusalCalibrationConfig.model_validate(_read_json(Path(calibration_path or CALIBRATION_PATH), "calibration config"))
        noise = NoiseConfig.model_validate(_read_json(Path(noise_path or NOISE_PATH), "noise config"))
        golden_items = load_golden(golden_path)
        if registry_status:
            status_file = SimilarityFloorStatus.model_validate(_read_json(Path(registry_status), "registry status"))
    except (OSError, ValueError) as exc:
        raise CalibrationError(f"{type(exc).__name__}: an input file is invalid") from exc

    ledger = Path(ledger_path) if ledger_path else LEDGER_PATH
    if source == "live":
        assert spec_sha is not None
        _start_live(spec_sha, out_dir, ledger, Path(attempts_dir) if attempts_dir else ATTEMPTS_DIR)

    inputs = out_dir / INPUTS_DIR
    inputs.mkdir(parents=True, exist_ok=True)
    forced_text = _stable_json(calibration_run_config(base))
    forced_path = inputs / "base-run-config.json"
    forced_path.write_text(forced_text, encoding="utf-8")
    run = (runner or _default_runner)(
        run_config=forced_path,
        golden=golden_path,
        out=out_dir / HARNESS_DIR,
        base_url=base_url,
        fixture_mode=fixture_mode,
        fixture_floor=False,
    )
    ledger_run_id = _append_holdout_line(spec_sha, ledger) if source == "live" and spec_sha else None
    if source == "fixture":
        _assert_refusal_off(run.traces)
    traces = list(run.traces)

    # Population: live counts approved items of the spec's provenances; fixture counts every item with a consistent split.
    provenances = sorted(pins.get("provenances") or []) if source == "live" else None
    review_status = pins.get("review_status") if source == "live" else None
    excluded: dict[str, int] = {}
    eligible: dict[str, GoldenItem] = {}
    for item in golden_items:
        if assign_split(item.id) != item.split:
            excluded["split_mismatch"] = excluded.get("split_mismatch", 0) + 1
            continue
        if source == "live" and (item.provenance not in (provenances or []) or item.review_status != review_status):
            excluded["population"] = excluded.get("population", 0) + 1
            continue
        eligible[item.id] = item

    use_floor = any(c.floor_similarity is not None for t in traces for c in t.candidates)
    basis: Literal["similarity", "floor_similarity"] = "floor_similarity" if use_floor else "similarity"
    query_layers = _env_values(traces, "RAG_QUERY_LAYER")
    basis_verified = use_floor or "true" not in query_layers

    judged: list[_Judged] = []
    no_text_score = no_tr_score = 0
    seen: set[str] = set()
    for trace in traces:
        item = eligible.get(trace.item_id or "")
        if item is None or item.id in seen:
            continue
        seen.add(item.id)
        has_floor = any(c.floor_similarity is not None for c in trace.candidates)
        translated = has_floor and _has_translated_variant(trace)
        score, best_language = _best_candidate(trace, use_floor)
        if score is None:
            if translated:
                no_tr_score += 1
            else:
                no_text_score += 1
            continue
        language = trace.query_language or item.language
        pairing = "cross" if best_language is not None and best_language != language else "same"
        judged.append(_Judged(item.split, item.answerable, translated, score, language, pairing))

    serving = status_file.serving if status_file else None
    row = next((p for p in status_file.profiles if serving and p.id == serving.id), None) if status_file else None
    inc_text = _valid_unit(row.context_threshold if row else None) or INCUMBENT_FLOOR
    inc_translated = _valid_unit(row.context_threshold_translated if row else None) or inc_text

    def block(is_translated: bool, incumbent: float, excluded_count: int) -> FloorBasisBlock:
        dev = [(j.answerable, j.score) for j in judged if j.translated == is_translated and j.split == DEV_SPLIT]
        test = [(j.answerable, j.score) for j in judged if j.translated == is_translated and j.split == TEST_SPLIT]
        return _basis_block(
            dev, test, basis=basis, config=config, environment=source, noise_floor=noise.floor, incumbent=incumbent, excluded=excluded_count
        )

    text = block(False, inc_text, no_text_score)
    has_translated_class = any(j.translated for j in judged) or no_tr_score > 0
    translated_block = block(True, inc_translated, no_tr_score) if has_translated_class else None
    t_text = text.threshold if text.threshold is not None else inc_text
    t_tr_both = translated_block.threshold if translated_block and translated_block.threshold is not None else t_text
    cell_minimum = int(pins.get("cell_minimum_answerable", 20))

    models = sorted({t.effective_config.embedding_model for t in traces})
    switch_values = _env_values(traces, "RAG_EMBEDDING_PROFILES")
    trace_switch = "on" if switch_values == ["on"] else "off"
    if status_file is not None and serving is not None:
        profile = FloorProfileRef(id=serving.id, model=serving.model, dims=serving.dims)
        profile_verified = (
            len(switch_values) == 1
            and status_file.switch == trace_switch
            and (status_file.switch == "on" or models == [serving.model])
        )
    else:
        profile = FloorProfileRef(id=LEGACY_PROFILE_ID, model=models[0] if models else "unknown", dims=LEGACY_DIMS)
        profile_verified = False

    modes = sorted({t.effective_config.deployment_mode for t in traces})
    deployment: Literal["single-tenant", "multi-tenant"] = "multi-tenant" if "multi-tenant" in modes else "single-tenant"
    lexical_versions = sorted({t.retrieval_versions.lexical for t in traces if t.retrieval_versions is not None})
    first_env = traces[0].effective_config.rag_env if traces else {}
    gate_decided = sum(1 for t in traces if t.refusal is not None and _gate_decided(t.refusal))
    manifest = getattr(run, "manifest", None)
    dev_min = getattr(config.dev_minimums, source)
    hold_min = getattr(config.holdout_minimums, source)
    expected_dev = sum(1 for i in eligible.values() if i.split == DEV_SPLIT)
    expected_test = len(eligible) - expected_dev

    fit = ProductionFloorFit(
        source=source,
        population="real" if source == "live" else "fixture",
        inputs=FloorFitInputs(
            environment=source,
            target_false_refusal=config.target_false_refusal,
            dev_minimums={"answerable": dev_min.answerable, "no_answer": dev_min.no_answer},
            holdout_minimums={"answerable": hold_min.answerable, "no_answer": hold_min.no_answer},
            noise_floor=noise.floor,
            incumbent_default=INCUMBENT_FLOOR,
            cell_minimum_answerable=cell_minimum,
            provenances=provenances,
            review_status=review_status,
        ),
        spec_sha256=spec_sha,
        facts=FloorRunFacts(
            trace_count=len(traces),
            pipelines=_env_values(traces, "RAG_PIPELINE"),
            refusal_floors=_env_values(traces, "RAG_REFUSAL_FLOOR"),
            query_layers=query_layers,
            translated_floors=_env_values(traces, "RAG_REFUSAL_FLOOR_TRANSLATED"),
            embedding_profiles=switch_values,
            deployment_modes=modes,
            embedding_models=models,
            config_hash_count=len({t.config_hash for t in traces}),
            gate_decided=gate_decided,
        ),
        population_counts=FloorPopulationCounts(
            counted=len(eligible),
            counted_dev=expected_dev,
            counted_test=expected_test,
            expected_dev=expected_dev,
            expected_test=expected_test,
            missing_dev=sum(1 for i in eligible.values() if i.split == DEV_SPLIT and i.id not in seen),
            missing_test=sum(1 for i in eligible.values() if i.split == TEST_SPLIT and i.id not in seen),
            excluded=excluded,
            violations=0 if source == "live" else len(eligible),
        ),
        basis=basis,
        basis_verified=basis_verified,
        profile=profile,
        profile_verified=profile_verified,
        text=text,
        translated=translated_block,
        served_both=_served(judged, t_text, t_tr_both, inc_text, inc_translated),
        served_text_only=_served(judged, t_text, t_text, inc_text, inc_translated),
        cells_both=_cells(judged, t_text, t_tr_both, inc_text, inc_translated, cell_minimum),
        cells_text_only=_cells(judged, t_text, t_text, inc_text, inc_translated, cell_minimum),
        fitted_on=FloorFittedOn(
            tenant_key_sha256=_sha(tenant_key if tenant_key else FIXTURE_TENANT),
            tenant_source="operator_declared",
            deployment_mode=deployment,
            multi_tenant_judgment="owner_accepted_deployment_wide" if multi_tenant_judgment else "not_applicable",
            golden_manifest_sha256=golden_sha256(golden_path),
            golden_item_count=len(golden_items),
            effective_config_sha256=_sha_or_join({t.config_hash for t in traces}),
            retrieval_config_hash_count=len({t.retrieval_config_hash or "" for t in traces}),
            retrieval_config_hashes_sha256=_sha("\n".join(sorted({t.retrieval_config_hash or "" for t in traces}))),
            chunking_profiles=dict((status_file.chunking_profiles or {}) if status_file else {}),
            lexical_version=lexical_versions[-1] if lexical_versions else 0,
            lexical_switches={name: first_env.get(name, "unset") or "unset" for name in LEXICAL_SWITCHES},
            embedding_profiles_switch=trace_switch,
            query_layer="true" in query_layers,
            translated_floor="true" in _env_values(traces, "RAG_REFUSAL_FLOOR_TRANSLATED"),
        ),
        run=FloorRunRef(
            run_id=manifest.run_id if manifest else "unknown",
            created_at=manifest.created_at if manifest else _now_iso(),
            item_count=manifest.item_count if manifest else len(traces),
            edge_errors=manifest.edge_errors if manifest else 0,
        ),
        test_split=FloorTestSplitUse(ledger_run_id=ledger_run_id, evaluations=1),
    )
    result = CalibrationResult(
        source=source,
        run_config_name=str(base.get("name") or ""),
        golden_sha256=golden_sha256(golden_path),
        run_config_sha256=hashlib.sha256(forced_text.encode("utf-8")).hexdigest(),
        target_false_refusal=config.target_false_refusal,
        pass_rule=config.pass_rule,
        noise_floor=noise.floor,
        production_floor=fit,
        notes=list(getattr(run, "notes", []) or []),
    )
    (out_dir / RESULT_NAME).write_text(_stable_json(result.model_dump(mode="json")), encoding="utf-8")
    (out_dir / REPORT_NAME).write_text(render_floor_report(result), encoding="utf-8")
    return result


def _rates_line(label: str, rates: FloorRates) -> str:
    return (
        f"| {label} | {rates.answerable_count} | {rates.no_answer_count} | {_fmt(rates.false_refusal_rate)} | "
        f"{_fmt(rates.false_answer_rate)} | {_fmt(rates.correct_refusal_rate)} |"
    )


def render_floor_report(result: CalibrationResult) -> str:
    fit = result.production_floor
    lines = [f"# Similarity floor fit (floor-only, {result.source})", ""]
    if fit is None:
        return "\n".join(lines) + "\n"
    blocks = [("text", fit.text)] + ([("translated", fit.translated)] if getattr(fit, "translated", None) is not None else [])
    for name, block in blocks:
        lines += [
            f"## {name} ({block.basis})",
            "",
            f"Status {block.status}, threshold {_fmt(block.threshold, 4)}, incumbent {_fmt(block.incumbent_threshold, 4)}, "
            f"target {_fmt(block.target_false_refusal)}, holdout pass limit {_fmt(block.holdout_pass_limit)}, "
            f"excluded without a similarity {block.excluded_no_similarity}.",
            "",
            "| Rates | Answerable | No answer | False refusal | False answer | Correct refusal |",
            "|---|---|---|---|---|---|",
            _rates_line("dev", block.dev),
            _rates_line("holdout", block.holdout),
            _rates_line("incumbent dev", block.incumbent_dev),
            _rates_line("incumbent holdout", block.incumbent_holdout),
            "",
        ]
    lines.append("A fixture fit proves wiring only.")
    return "\n".join(lines) + "\n"


CalibrationResult.model_rebuild()
