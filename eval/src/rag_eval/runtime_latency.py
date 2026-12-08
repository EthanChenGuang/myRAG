"""Runtime latency report over exported retrieval log rows (PYR-05, D-26): rows and the serving-runtime classifier.

The input is an owner-approved export of `rag_retrieval_log` rows, one JSON object per line, holding numbers and codes only.
A row carrying any field outside the model (query text, masked query, answer, chunk content, ids) is refused, and the refusal
names the field, never its value.

The log stores `stage_latency` (stage name to milliseconds) and no per-stage status (plan 08-28, assumption A12). Since plan
08-28 the writer adds a derived key beside `python_runtime`: `python_runtime_fallback_<reason>` for a skipped hop and
`python_runtime_unsupported` for a refused one; a served hop has `python_runtime` alone. Rows written before that change
carry the key without the derived one, so they are read with `--marker-scheme none` (or kept out with `--since`), which
reports them as `python_unresolved`, never guessed. An explicit `python_runtime` block in the export wins over the keys.
"""

from __future__ import annotations

import argparse
import json
import math
import re
import sys
from datetime import UTC, datetime
from enum import Enum
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator
from rag_sidecar.contracts.latency import LatencyBudgets, ProfileBudget

from rag_eval.paths import resolve_cli_path
from rag_eval.report import (
    NON_RETRIEVAL_STAGES,
    RETRIEVAL_TOTAL,
    load_latency_budgets,
    nearest_rank,
)

PYTHON_RUNTIME_STAGE = "python_runtime"
FALLBACK_KEY = "python_runtime_fallback"
UNSUPPORTED_KEY = "python_runtime_unsupported"
MARKER_PREFIX = "python_runtime_"
MIN_ROWS = 30
MarkerScheme = Literal["derived", "none"]
TEXT_FIELDS = frozenset(
    {
        "query",
        "query_masked",
        "masked_query",
        "answer",
        "content",
        "chunk_text",
        "text",
        "question",
    }
)
STAGE_KEY = re.compile(r"^[a-z][a-z0-9_]{0,63}$")
REASON_CODE = re.compile(r"^[a-z][a-z0-9_:]{0,95}$")


class RuntimeGroup(str, Enum):
    TS_ONLY = "ts_only"
    PYTHON_SERVED = "python_served"
    PYTHON_FALLBACK = "python_fallback"
    PYTHON_UNSUPPORTED = "python_unsupported"
    PYTHON_UNRESOLVED = "python_unresolved"


class PythonRuntimeMarker(BaseModel):
    """The `python_runtime` stage record's status and detail (plan 08-25 vocabulary), when the export carries them."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    status: Literal["ok", "skipped", "disabled"]
    detail: str | None = None

    @field_validator("detail")
    @classmethod
    def _code_only(cls, value: str | None) -> str | None:
        if value is not None and not REASON_CODE.match(value):
            raise ValueError("detail must be a reason code")
        return value


class RuntimeLatencyRow(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, populate_by_name=True)

    created_at: datetime
    profile: Literal["chat", "embed", "voice"] = Field(alias="channel")
    stage_latency: dict[str, float | None]
    python_runtime: PythonRuntimeMarker | None = None

    @field_validator("stage_latency")
    @classmethod
    def _stage_names(cls, value: dict[str, float | None]) -> dict[str, float | None]:
        for name in value:
            if not STAGE_KEY.match(name):
                raise ValueError("stage names must be stage keys")
        return value


class RowRejected(ValueError):
    """An input row the tool refuses; the message names the line and the field, never a value."""


def is_marker_key(name: str) -> bool:
    """A derived marker key (plan 08-28): it repeats python_runtime's latency, so it is never a stage of its own."""
    return name.startswith(MARKER_PREFIX)


def _derived_markers(row: RuntimeLatencyRow) -> list[str]:
    return sorted(name for name in row.stage_latency if is_marker_key(name))


def classify(row: RuntimeLatencyRow, scheme: MarkerScheme = "derived") -> RuntimeGroup:
    marker = row.python_runtime
    if marker is not None:
        if marker.status == "ok":
            return RuntimeGroup.PYTHON_SERVED
        if marker.status == "skipped":
            return RuntimeGroup.PYTHON_FALLBACK
        return RuntimeGroup.PYTHON_UNSUPPORTED
    if scheme == "derived":
        derived = _derived_markers(row)
        if UNSUPPORTED_KEY in derived:
            return RuntimeGroup.PYTHON_UNSUPPORTED
        if any(
            name == FALLBACK_KEY or name.startswith(FALLBACK_KEY + "_")
            for name in derived
        ):
            return RuntimeGroup.PYTHON_FALLBACK
        if PYTHON_RUNTIME_STAGE in row.stage_latency:
            return RuntimeGroup.PYTHON_SERVED
        return RuntimeGroup.TS_ONLY
    if PYTHON_RUNTIME_STAGE in row.stage_latency:
        return RuntimeGroup.PYTHON_UNRESOLVED
    return RuntimeGroup.TS_ONLY


def fallback_reason(
    row: RuntimeLatencyRow, scheme: MarkerScheme = "derived"
) -> str | None:
    if classify(row, scheme) is not RuntimeGroup.PYTHON_FALLBACK:
        return None
    marker = row.python_runtime
    if marker is not None:
        return marker.detail or "unspecified"
    for name in _derived_markers(row):
        if name.startswith(FALLBACK_KEY + "_"):
            return name[len(FALLBACK_KEY) + 1 :]
    return "unspecified"


def usable_latency(value: float | None) -> bool:
    return value is not None and math.isfinite(value) and value >= 0


def parse_row(raw: object, line: int) -> RuntimeLatencyRow:
    if not isinstance(raw, dict):
        raise RowRejected(f"line {line}: not a JSON object")
    text_keys = sorted(
        key for key in raw if isinstance(key, str) and key in TEXT_FIELDS
    )
    if text_keys:
        raise RowRejected(f"line {line}: text field refused: {', '.join(text_keys)}")
    try:
        return RuntimeLatencyRow.model_validate(raw)
    except ValidationError as error:
        fields = sorted(
            {".".join(str(part) for part in issue["loc"]) for issue in error.errors()}
        )
        raise RowRejected(
            f"line {line}: invalid or refused field: {', '.join(fields)}"
        ) from None


def load_rows(path: Path) -> list[RuntimeLatencyRow]:
    rows: list[RuntimeLatencyRow] = []
    with path.open(encoding="utf-8") as handle:
        for line, text in enumerate(handle, start=1):
            if not text.strip():
                continue
            try:
                raw = json.loads(text)
            except json.JSONDecodeError:
                raise RowRejected(f"line {line}: not valid JSON") from None
            rows.append(parse_row(raw, line))
    return rows


# --- Report (Task 2) ---------------------------------------------------------------------------------------------------


class UsageError(ValueError):
    """A usage error: exit 2 with the message."""


class StageRow(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    stage: str
    p50_ms: float
    p95_ms: float
    n: int
    skipped: int = 0
    budget_p95_ms: float | None = None
    mark: Literal["within", "over", "no_budget"]


class TotalRow(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    p50_ms: float
    p95_ms: float
    n: int
    budget_p50_ms: float | None = None
    budget_p95_ms: float | None = None
    mark_p50: Literal["within", "over", "no_budget"]
    mark_p95: Literal["within", "over", "no_budget"]


class GroupReport(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    profile: Literal["chat", "embed"]
    runtime: RuntimeGroup
    rows: int
    status: Literal["ok", "insufficient_data"]
    stages: list[StageRow] = Field(default_factory=list)
    retrieval_total: TotalRow | None = None


class FallbackReport(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    profile: Literal["chat", "embed"]
    python_attempted: int
    python_served: int
    python_fallback: int
    python_unsupported: int
    python_unresolved: int
    fallback_rate: float | Literal["not_applicable"]
    reasons: dict[str, int] = Field(default_factory=dict)


class RuntimeLatencyReport(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    schema_version: Literal[1] = 1
    since: datetime | None = None
    until: datetime | None = None
    marker_scheme: MarkerScheme
    min_rows: int = MIN_ROWS
    rows_read: int
    rows_in_window: int
    groups: list[GroupReport]
    fallback: list[FallbackReport]


def _mark(value: float, budget: float | None) -> Literal["within", "over", "no_budget"]:
    if budget is None:
        return "no_budget"
    return "within" if value <= budget else "over"


def _group_report(
    profile: Literal["chat", "embed"],
    runtime: RuntimeGroup,
    rows: list[RuntimeLatencyRow],
    budget: ProfileBudget | None,
) -> GroupReport:
    if len(rows) < MIN_ROWS:
        return GroupReport(
            profile=profile, runtime=runtime, rows=len(rows), status="insufficient_data"
        )
    values: dict[str, list[float]] = {}
    skipped: dict[str, int] = {}
    totals: list[float] = []
    for row in rows:
        retrieval = 0.0
        has_retrieval_stage = False
        for stage, value in row.stage_latency.items():
            if is_marker_key(stage):
                continue
            if value is None or not usable_latency(value):
                skipped[stage] = skipped.get(stage, 0) + 1
                continue
            values.setdefault(stage, []).append(value)
            if stage not in NON_RETRIEVAL_STAGES:
                retrieval += value
                has_retrieval_stage = True
        if has_retrieval_stage:
            totals.append(retrieval)
    stage_budgets = budget.stages if budget is not None else {}
    stages = []
    for stage in sorted(set(values) | set(skipped)):
        measured = values.get(stage, [])
        if not measured:
            continue
        p95 = nearest_rank(measured, 0.95)
        stage_budget = stage_budgets.get(stage)
        stages.append(
            StageRow(
                stage=stage,
                p50_ms=nearest_rank(measured, 0.5),
                p95_ms=p95,
                n=len(measured),
                skipped=skipped.get(stage, 0),
                budget_p95_ms=stage_budget,
                mark=_mark(p95, stage_budget),
            )
        )
    total = None
    if totals:
        p50, p95 = nearest_rank(totals, 0.5), nearest_rank(totals, 0.95)
        b50 = budget.total_p50_ms if budget is not None else None
        b95 = budget.total_p95_ms if budget is not None else None
        total = TotalRow(
            p50_ms=p50,
            p95_ms=p95,
            n=len(totals),
            budget_p50_ms=b50,
            budget_p95_ms=b95,
            mark_p50=_mark(p50, b50),
            mark_p95=_mark(p95, b95),
        )
    return GroupReport(
        profile=profile,
        runtime=runtime,
        rows=len(rows),
        status="ok",
        stages=stages,
        retrieval_total=total,
    )


def _fallback_report(
    profile: Literal["chat", "embed"],
    rows: list[RuntimeLatencyRow],
    scheme: MarkerScheme,
) -> FallbackReport:
    counts = {group: 0 for group in RuntimeGroup}
    reasons: dict[str, int] = {}
    for row in rows:
        group = classify(row, scheme)
        counts[group] += 1
        reason = fallback_reason(row, scheme)
        if reason is not None:
            reasons[reason] = reasons.get(reason, 0) + 1
    served, fallback = (
        counts[RuntimeGroup.PYTHON_SERVED],
        counts[RuntimeGroup.PYTHON_FALLBACK],
    )
    attempted = served + fallback
    return FallbackReport(
        profile=profile,
        python_attempted=attempted,
        python_served=served,
        python_fallback=fallback,
        python_unsupported=counts[RuntimeGroup.PYTHON_UNSUPPORTED],
        python_unresolved=counts[RuntimeGroup.PYTHON_UNRESOLVED],
        fallback_rate=round(fallback / attempted, 6) if attempted else "not_applicable",
        reasons=dict(sorted(reasons.items())),
    )


def build_report(
    rows: list[RuntimeLatencyRow],
    budgets: LatencyBudgets,
    *,
    profiles: tuple[Literal["chat", "embed"], ...] = ("chat", "embed"),
    since: datetime | None = None,
    until: datetime | None = None,
    scheme: MarkerScheme = "derived",
) -> RuntimeLatencyReport:
    if not rows:
        raise UsageError("the rows file holds no row")
    window = [
        row
        for row in rows
        if (since is None or row.created_at >= since)
        and (until is None or row.created_at < until)
    ]
    groups: list[GroupReport] = []
    fallback: list[FallbackReport] = []
    for profile in profiles:
        in_profile = [row for row in window if row.profile == profile]
        budget = budgets.profiles.get(profile)
        for runtime in RuntimeGroup:
            members = [row for row in in_profile if classify(row, scheme) is runtime]
            if members:
                groups.append(_group_report(profile, runtime, members, budget))
        fallback.append(_fallback_report(profile, in_profile, scheme))
    return RuntimeLatencyReport(
        since=since,
        until=until,
        marker_scheme=scheme,
        rows_read=len(rows),
        rows_in_window=len(window),
        groups=groups,
        fallback=fallback,
    )


def render_markdown(report: RuntimeLatencyReport) -> str:
    lines = [
        "# Runtime latency report",
        "",
        (
            f"Rows read: {report.rows_read}; in window: {report.rows_in_window}; "
            f"marker scheme: {report.marker_scheme}; percentiles need {report.min_rows} rows."
        ),
        "",
        "## Fallback rate",
        "",
        "| Profile | Attempted | Served | Fallback | Rate | Unsupported | Unresolved | Reasons |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
    ]
    for item in report.fallback:
        rate = (
            item.fallback_rate
            if isinstance(item.fallback_rate, str)
            else f"{item.fallback_rate:.2%}"
        )
        reasons = (
            ", ".join(f"{code} {count}" for code, count in item.reasons.items()) or "-"
        )
        lines.append(
            f"| {item.profile} | {item.python_attempted} | {item.python_served} | {item.python_fallback} | {rate} | "
            f"{item.python_unsupported} | {item.python_unresolved} | {reasons} |"
        )
    for group in report.groups:
        lines += [
            "",
            f"## {group.profile} / {group.runtime.value} ({group.rows} rows)",
            "",
        ]
        if group.status == "insufficient_data":
            lines.append("insufficient_data")
            continue
        lines += [
            "| Stage | p50 ms | p95 ms | n | skipped | p95 budget | mark |",
            "| --- | ---: | ---: | ---: | ---: | ---: | --- |",
        ]
        for stage in group.stages:
            budget = "-" if stage.budget_p95_ms is None else f"{stage.budget_p95_ms:g}"
            lines.append(
                f"| {stage.stage} | {stage.p50_ms:g} | {stage.p95_ms:g} | {stage.n} | {stage.skipped} | {budget} | {stage.mark} |"
            )
        total = group.retrieval_total
        if total is not None:
            b50 = "-" if total.budget_p50_ms is None else f"{total.budget_p50_ms:g}"
            b95 = "-" if total.budget_p95_ms is None else f"{total.budget_p95_ms:g}"
            lines.append(
                f"| {RETRIEVAL_TOTAL} | {total.p50_ms:g} ({b50}, {total.mark_p50}) | {total.p95_ms:g} ({b95}, {total.mark_p95}) "
                f"| {total.n} | 0 | {b95} | {total.mark_p95} |"
            )
    return "\n".join(lines) + "\n"


def write_report(report: RuntimeLatencyReport, out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "latency.json").write_text(
        report.model_dump_json(indent=2) + "\n", encoding="utf-8"
    )
    (out_dir / "latency.md").write_text(render_markdown(report), encoding="utf-8")


def _parse_time(raw: str | None) -> datetime | None:
    if raw is None:
        return None
    try:
        value = datetime.fromisoformat(raw)
    except ValueError:
        raise UsageError(f"not an ISO 8601 date or time: {raw!r}") from None
    return value if value.tzinfo is not None else value.replace(tzinfo=UTC)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="rag_eval.runtime_latency",
        description="Per-stage latency by retrieval runtime from exported retrieval log rows (numbers and codes only)",
    )
    parser.add_argument(
        "--rows",
        required=True,
        help="JSONL export of retrieval log rows (created_at, channel, stage_latency)",
    )
    parser.add_argument("--budgets", default="eval/config/latency-budgets.json")
    parser.add_argument("--profile", choices=["chat", "embed", "all"], default="all")
    parser.add_argument(
        "--out", required=True, help="directory for latency.json and latency.md"
    )
    parser.add_argument(
        "--since", default=None, help="window start (inclusive), ISO 8601"
    )
    parser.add_argument(
        "--until", default=None, help="window end (exclusive), ISO 8601"
    )
    parser.add_argument(
        "--marker-scheme",
        choices=["derived", "none"],
        default="derived",
        help="derived: rows written with the plan 08-28 derived keys; none: older rows (python_runtime alone is unresolved)",
    )
    args = parser.parse_args(argv)
    try:
        rows_path = resolve_cli_path(args.rows)
        if not rows_path.is_file():
            raise UsageError("the rows file does not exist")
        rows = load_rows(rows_path)
        budgets = load_latency_budgets(resolve_cli_path(args.budgets))
        profiles: tuple[Literal["chat", "embed"], ...] = (
            ("chat", "embed") if args.profile == "all" else (args.profile,)
        )
        report = build_report(
            rows,
            budgets,
            profiles=profiles,
            since=_parse_time(args.since),
            until=_parse_time(args.until),
            scheme=args.marker_scheme,
        )
    except (UsageError, RowRejected) as error:
        print(f"[Runtime Latency] {error}", file=sys.stderr)
        return 2
    write_report(report, resolve_cli_path(args.out))
    print(
        f"[Runtime Latency] rows {report.rows_read}, in window {report.rows_in_window}, groups {len(report.groups)}",
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
