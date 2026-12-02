import argparse
import asyncio
import json
import math
import os
import sys
import threading
from collections.abc import Awaitable, Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from rag_sidecar.contracts.eval_run import RagTrace
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.judge import JudgeConfig, JudgeItemScore, JudgeReport
from rag_sidecar.contracts.judge_calibration import JudgeCalibration, JudgeCalibrationCell
from rag_sidecar.contracts.quality_gates import METRIC_FORMS, QualityGates
from rag_sidecar.contracts.report import MetricValue

import rag_eval.judge  # noqa: F401  (applies the telemetry opt-out before the judge libraries load)
from rag_eval.golden_io import load_golden, select_golden
from rag_eval.judge.config import (
    DEFAULT_CONFIG_PATH,
    JudgeCase,
    JudgeFamilyError,
    JudgeFatalError,
    assert_judge_family_differs,
    generator_family,
    load_judge_config,
)
from rag_eval.judge.openai_route import ENV_NAME, OpenAiRouteError, judge_key_names, resolve_embedding_route
from rag_eval.judge.telemetry import check_no_results_upload
from rag_eval.paths import REPO_ROOT, resolve_cli_path
from rag_eval.runner import _cross_check
from rag_eval.traces import load_manifest, load_traces

LIBRARIES = ("deepeval", "ragas")
METRICS = ("faithfulness", "answer_relevance", "context_recall")

EXIT_OK = 0
EXIT_INPUT = 2
EXIT_KEY = 3
EXIT_PROVIDER = 4
EXIT_FAMILY = 5

MISSING_KEY_NOTICE = "judge key not configured"

DEFAULT_GATES_PATH = REPO_ROOT / "eval" / "config" / "quality-gates.json"
STATUS_ROLE = "nightly"
ENFORCED = "Enforced"
REPORT_ONLY = "Report only"
OUT_OF_DATE = "Out of date"
REPORTED_ONLY = "Reported only"
NO_CALIBRATION_LINE = "no calibration file was given; judge metrics are report-only"


@dataclass(frozen=True)
class CalibrationStatusRow:
    language: str
    library: str
    metric: str
    status: str
    reasons: tuple[str, ...]


def _row_status(
    cells: Sequence[JudgeCalibrationCell],
    running_fingerprint: str | None,
    gates: QualityGates,
    today: date,
) -> tuple[str, tuple[str, ...]]:
    from rag_eval.judge_calibration import effective_status

    current = [cell for cell in cells if running_fingerprint and cell.fingerprint == running_fingerprint]
    if not current:
        return (OUT_OF_DATE, ("fingerprint_mismatch",)) if cells else (REPORT_ONLY, ("no_cell",))
    cell = max(current, key=lambda entry: entry.recorded_at)
    status = effective_status(cell, running_fingerprint, today, gates.judge.max_age_days)
    if status == "gating":
        return ENFORCED, ()
    if status == "uncalibrated":
        return OUT_OF_DATE, ("expired",)
    return REPORT_ONLY, tuple(cell.reasons)


def calibration_status(
    languages: Iterable[str],
    calibration: JudgeCalibration,
    gates: QualityGates,
    running_fingerprint: str | None,
    today: date,
) -> list[CalibrationStatusRow]:
    """Status per language, library and metric of the nightly judge (D-30); the judge run itself never gates.

    Enforced needs a gating cell under the running fingerprint within max_age_days; a metric without a pass threshold
    (or a holistic score) is reported only and never enforced. Enforcement itself is rag_eval.absolute_gate.
    """
    rows: list[CalibrationStatusRow] = []
    for language in sorted(set(languages)):
        for library in LIBRARIES:
            for metric in METRICS:
                if metric not in gates.judge.pass_threshold or METRIC_FORMS.get(metric) in (None, "holistic"):
                    status, reasons = REPORTED_ONLY, ("no_pass_threshold",)
                else:
                    cells = [
                        cell
                        for cell in calibration.cells
                        if (cell.role, cell.language, cell.library, cell.metric)
                        == (STATUS_ROLE, language, library, metric)
                    ]
                    status, reasons = _row_status(cells, running_fingerprint, gates, today)
                rows.append(CalibrationStatusRow(language, library, metric, status, reasons))
    return rows


def status_line(row: CalibrationStatusRow) -> str:
    suffix = f" ({', '.join(row.reasons)})" if row.reasons else ""
    return f"calibration {row.language} {row.library}.{row.metric}: {row.status}{suffix}"


def generator_model_of(traces: list[RagTrace]) -> str:
    models = {trace.effective_config.generator_model for trace in traces}
    if not models or None in models:
        raise ValueError("traces do not all record effective_config.generator_model; cannot verify judge independence")
    if len(models) > 1:
        raise ValueError(f"traces disagree on the generator model: {sorted(m for m in models if m)}")
    (model,) = models
    assert model is not None
    return model


def _plan_item(item: GoldenItem, trace: RagTrace) -> tuple[JudgeCase | None, dict[str, str]]:
    skips: dict[str, str] = {}
    if trace.refused:
        return None, {metric: "refused" for metric in METRICS}
    if trace.answer is None or not trace.answer.strip():
        return None, {metric: "no_answer_text" for metric in METRICS}
    contexts = [chunk.content for chunk in trace.kept]
    reference = item.expected_answer if item.answerable else None
    if not contexts:
        skips["faithfulness"] = "no_context"
    if reference is None:
        skips["context_recall"] = "no_reference"
    elif not contexts:
        skips["context_recall"] = "no_context"
    case = JudgeCase(
        item_id=item.id, question=item.question, answer=trace.answer, contexts=contexts, reference=reference
    )
    return case, skips


def _mean(values: list[float]) -> MetricValue:
    if not values:
        return MetricValue(value=None, n=0)
    return MetricValue(value=math.fsum(values) / len(values), n=len(values))


def _aggregate(scores: list[JudgeItemScore]) -> dict[str, MetricValue]:
    grouped: dict[str, list[float]] = {f"{library}.{metric}": [] for library in LIBRARIES for metric in METRICS}
    for score in scores:
        if score.score is not None:
            grouped[f"{score.library}.{score.metric}"].append(score.score)
    return {key: _mean(values) for key, values in grouped.items()}


Outcomes = dict[tuple[str, str], tuple[float | None, str | None]]


class _LibraryRun:
    """One library's scoring on its own event loop in its own thread; cancel() is safe from any thread."""

    def __init__(self, name: str, factory: Callable[[], Awaitable[Outcomes]]) -> None:
        self.name = name
        self._factory = factory
        self._lock = threading.Lock()
        self._stop = False
        self._loop: asyncio.AbstractEventLoop | None = None
        self._task: asyncio.Task[Outcomes] | None = None
        self.result: Outcomes | None = None
        self.error: BaseException | None = None
        self.thread = threading.Thread(target=self._run, name=f"judge-{name}", daemon=True)

    async def _main(self) -> Outcomes:
        with self._lock:
            self._loop = asyncio.get_running_loop()
            self._task = asyncio.current_task()
            stopped = self._stop
        if stopped:
            raise asyncio.CancelledError
        return await self._factory()

    def _run(self) -> None:
        try:
            self.result = asyncio.run(self._main())
        except BaseException as exc:  # noqa: BLE001  (re-raised by run_libraries on the calling thread)
            self.error = exc

    def cancel(self) -> None:
        with self._lock:
            self._stop = True
            loop, task = self._loop, self._task
        if loop is not None and task is not None:
            try:
                loop.call_soon_threadsafe(task.cancel)
            except RuntimeError:
                pass


def run_libraries(jobs: Mapping[str, Callable[[], Awaitable[Outcomes]]]) -> dict[str, Outcomes]:
    """Score every library at once, each on its own loop and thread (debug release-gate-timeout).

    Outcomes are keyed by library, so the merged result equals the sequential one. When a library raises (a
    JudgeFatalError included), the others are cancelled and the first error in jobs order is re-raised, the error the
    sequential run would have raised.
    """
    runs = [_LibraryRun(name, factory) for name, factory in jobs.items()]
    for run in runs:
        run.thread.start()
    pending = list(runs)
    while pending:
        for run in list(pending):
            run.thread.join(timeout=0.05)
            if run.thread.is_alive():
                continue
            pending.remove(run)
            if run.error is not None:
                for other in pending:
                    other.cancel()
    for run in runs:
        if run.error is not None and not isinstance(run.error, asyncio.CancelledError):
            raise run.error
    for run in runs:
        if run.error is not None:
            raise run.error
    return {run.name: run.result for run in runs if run.result is not None}


def run_judge(
    traces: list[RagTrace],
    golden: list[GoldenItem],
    deepeval_llm: Any,
    ragas_llm: Any,
    ragas_embeddings: Any,
    config: JudgeConfig,
    *,
    run_id: str,
    run_config_hash: str,
) -> JudgeReport:
    from rag_eval.judge.deepeval_judge import ascore_deepeval
    from rag_eval.judge.ragas_judge import ascore_ragas

    generator_model = generator_model_of(traces)
    assert_judge_family_differs(config, generator_model)

    by_id = {trace.item_id: trace for trace in traces}
    ordered = sorted(golden, key=lambda item: item.id)
    cases: list[JudgeCase] = []
    skips: dict[str, dict[str, str]] = {}
    for item in ordered:
        trace = by_id.get(item.id)
        if trace is None:
            raise ValueError(f"golden item {item.id!r} has no trace")
        case, item_skips = _plan_item(item, trace)
        skips[item.id] = item_skips
        if case is not None:
            cases.append(case)

    outcomes = run_libraries(
        {
            "deepeval": lambda: ascore_deepeval(cases, deepeval_llm, config.max_concurrency),
            "ragas": lambda: ascore_ragas(cases, ragas_llm, ragas_embeddings, config.max_concurrency),
        }
    )

    scores: list[JudgeItemScore] = []
    for item in ordered:
        for library in LIBRARIES:
            for metric in METRICS:
                if metric in skips[item.id]:
                    value, reason = None, skips[item.id][metric]
                else:
                    value, reason = outcomes[library].get((item.id, metric), (None, "judge_error"))
                scores.append(
                    JudgeItemScore(
                        item_id=item.id,
                        language=item.language,
                        category=item.category,
                        library=library,
                        metric=metric,
                        score=value,
                        skipped_reason=reason,
                    )
                )

    languages = sorted({item.language for item in ordered})
    categories = sorted({item.category for item in ordered})
    return JudgeReport(
        run_id=run_id,
        run_config_hash=run_config_hash,
        judge_model=config.judge_model,
        judge_family=config.judge_family,
        generator_model=generator_model,
        generator_family=generator_family(generator_model),
        items=scores,
        overall=_aggregate(scores),
        by_language={lang: _aggregate([s for s in scores if s.language == lang]) for lang in languages},
        by_category={cat: _aggregate([s for s in scores if s.category == cat]) for cat in categories},
    )


def _cell(value: MetricValue) -> str:
    shown = "n/a" if value.value is None else f"{round(value.value, 3):.3f}"
    return f"{shown} (n={value.n})"


def _table(label: str, rows: dict[str, dict[str, MetricValue]]) -> list[str]:
    keys = [f"{library}.{metric}" for library in LIBRARIES for metric in METRICS]
    lines = [f"| {label} | " + " | ".join(keys) + " |", "|" + "---|" * (len(keys) + 1)]
    for name in sorted(rows):
        lines.append(f"| {name} | " + " | ".join(_cell(rows[name][key]) for key in keys) + " |")
    return lines


def _status_section(rows: Sequence[CalibrationStatusRow] | None) -> list[str]:
    lines = ["## Calibration status", ""]
    if rows is None:
        return [*lines, "No calibration file was given; every judge metric is report-only.", ""]
    lines += [
        "Enforced rows are the ones rag_eval.absolute_gate may enforce; Out of date means the judge changed or the "
        "calibration expired.",
        "",
        "| Language | Library | Metric | Status | Reasons |",
        "|---|---|---|---|---|",
    ]
    lines += [
        f"| {row.language} | {row.library} | {row.metric} | {row.status} | {', '.join(row.reasons) or '-'} |"
        for row in rows
    ]
    if not rows:
        lines.append("| - | - | - | - | - |")
    return [*lines, ""]


def render_markdown(report: JudgeReport, status: Sequence[CalibrationStatusRow] | None = None) -> str:
    skipped: dict[str, int] = {}
    for score in report.items:
        if score.skipped_reason is not None:
            skipped[score.skipped_reason] = skipped.get(score.skipped_reason, 0) + 1
    lines = [
        f"# Judge report: {report.run_id}",
        "",
        f"- Judge: {report.judge_model} (family {report.judge_family}), temperature 0",
        f"- Generator: {report.generator_model} (family {report.generator_family})",
        f"- Run config hash: {report.run_config_hash}",
        "",
        "Scores are means over scored items, rounded to 3 decimals for display; judge.json holds the unrounded "
        "values. n is the number of scored items; skipped items are not counted. Judge metrics are report-only "
        "unless calibrated: a row counts only where the calibration status below says Enforced.",
        "",
        "## Overall",
        "",
        *_table("Slice", {"overall": report.overall}),
        "",
        "## By language",
        "",
        *_table("Language", report.by_language),
        "",
        "## By category",
        "",
        *_table("Category", report.by_category),
        "",
        *_status_section(status),
        "## Skipped",
        "",
    ]
    if skipped:
        lines.extend(f"- {reason}: {count}" for reason, count in sorted(skipped.items()))
    else:
        lines.append("- none")
    lines.append("")
    return "\n".join(lines)


def _atomic_write(path: Path, text: str) -> None:
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_bytes(text.encode("utf-8"))
    os.replace(tmp, path)


def write_judge_report(
    report: JudgeReport, out_dir: Path, status: Sequence[CalibrationStatusRow] | None = None
) -> tuple[Path, Path]:
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    json_path = out_dir / "judge.json"
    md_path = out_dir / "judge.md"
    payload = json.dumps(report.model_dump(mode="json"), sort_keys=True, ensure_ascii=False, indent=2) + "\n"
    _atomic_write(json_path, payload)
    _atomic_write(md_path, render_markdown(report, status))
    return json_path, md_path


def _fail(message: str, code: int) -> int:
    print(f"error: {message}", file=sys.stderr)
    return code


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="rag_eval.judge.run", description="myRAG judge tier (DeepEval and Ragas)")
    parser.add_argument("--traces", required=True, type=Path)
    parser.add_argument("--golden", required=True, type=Path)
    parser.add_argument("--manifest", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG_PATH)
    parser.add_argument("--calibration", type=Path, help="judge-calibration.json; adds the status table (D-30)")
    parser.add_argument("--gates", type=Path, default=DEFAULT_GATES_PATH, help="quality-gates.json for the status rule")
    args = parser.parse_args(argv)

    try:
        check_no_results_upload()
    except RuntimeError as exc:
        return _fail(str(exc), EXIT_INPUT)

    try:
        config = load_judge_config(resolve_cli_path(args.config))
        golden = load_golden(resolve_cli_path(args.golden))
        traces = load_traces(resolve_cli_path(args.traces))
        manifest = load_manifest(resolve_cli_path(args.manifest))
        generator_model = generator_model_of(traces)
        calibration: JudgeCalibration | None = None
        gates: QualityGates | None = None
        if args.calibration is not None:
            calibration = JudgeCalibration.model_validate_json(
                resolve_cli_path(args.calibration).read_text(encoding="utf-8")
            )
            gates = QualityGates.model_validate_json(resolve_cli_path(args.gates).read_text(encoding="utf-8"))
    except (OSError, ValidationError, ValueError) as exc:
        return _fail(str(exc), EXIT_INPUT)
    golden = select_golden(golden, manifest.golden_filter)

    problems = _cross_check([item.id for item in golden], [trace.item_id for trace in traces])
    if problems:
        print("error: golden items and traces do not match:", file=sys.stderr)
        for problem in problems:
            print(f"  {problem}", file=sys.stderr)
        return EXIT_INPUT

    try:
        assert_judge_family_differs(config, generator_model)
    except JudgeFamilyError as exc:
        return _fail(str(exc), EXIT_FAMILY)

    try:
        key_names = judge_key_names()
    except OpenAiRouteError as exc:
        return _fail(str(exc), EXIT_INPUT)
    for name in key_names:
        if not os.environ.get(name):
            print(f"{MISSING_KEY_NOTICE}: {name} is not set", file=sys.stderr)
            return EXIT_KEY
    openrouter_key = os.environ["OPENROUTER_API_KEY"]
    embedding_route = resolve_embedding_route(config.embedding_model)
    if embedding_route.via == "openrouter":
        print(f"judge embeddings: {embedding_route.model} via openrouter ({ENV_NAME})", file=sys.stderr)

    try:
        from rag_eval.judge.deepeval_judge import OpenRouterDeepEvalLLM
        from rag_eval.judge.ragas_judge import build_ragas_live

        try:
            check_no_results_upload()
        except RuntimeError as exc:
            return _fail(str(exc), EXIT_INPUT)

        deepeval_llm = OpenRouterDeepEvalLLM(config, openrouter_key)
        ragas_llm, ragas_embeddings = build_ragas_live(config, openrouter_key, embedding_route)
        report = run_judge(
            traces,
            golden,
            deepeval_llm,
            ragas_llm,
            ragas_embeddings,
            config,
            run_id=manifest.run_id,
            run_config_hash=manifest.run_config_hash,
        )
    except JudgeFatalError as exc:
        return _fail(str(exc), EXIT_PROVIDER)
    except JudgeFamilyError as exc:
        return _fail(str(exc), EXIT_FAMILY)
    except ValueError as exc:
        return _fail(str(exc), EXIT_INPUT)

    status: list[CalibrationStatusRow] | None = None
    if calibration is not None and gates is not None:
        from rag_eval.judge_calibration import judge_fingerprint

        running = judge_fingerprint(STATUS_ROLE, config)
        today = datetime.now(timezone.utc).date()
        status = calibration_status(report.by_language, calibration, gates, running, today)
    write_judge_report(report, resolve_cli_path(args.out), status)
    if status is None:
        print(NO_CALIBRATION_LINE)
    else:
        for row in status:
            print(status_line(row))
    scored = {key: value for key, value in report.overall.items()}
    print("overall: " + " ".join(f"{key}={_cell(value)}" for key, value in sorted(scored.items())))
    return EXIT_OK


if __name__ == "__main__":
    raise SystemExit(main())
