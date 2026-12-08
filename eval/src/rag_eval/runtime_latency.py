"""Runtime latency report over exported retrieval log rows (PYR-05, D-26): rows and the serving-runtime classifier.

The input is an owner-approved export of `rag_retrieval_log` rows, one JSON object per line, holding numbers and codes only.
A row carrying any field outside the model (query text, masked query, answer, chunk content, ids) is refused, and the refusal
names the field, never its value.

The log stores `stage_latency` (stage name to milliseconds) and no per-stage status, so the `python_runtime` key alone tells
a Python-attempted request from a TS-only one but not a served hop from a fallback (plan 08-28, assumption A12). A row is
classified as served, fallen back or unsupported only when the export carries the `python_runtime` block; otherwise it is
`python_unresolved` and never guessed.
"""

from __future__ import annotations

import json
import math
import re
from datetime import datetime
from enum import Enum
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

PYTHON_RUNTIME_STAGE = "python_runtime"
TEXT_FIELDS = frozenset(
    {"query", "query_masked", "masked_query", "answer", "content", "chunk_text", "text", "question"}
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
    stage_latency: dict[str, float]
    python_runtime: PythonRuntimeMarker | None = None

    @field_validator("stage_latency")
    @classmethod
    def _stage_names(cls, value: dict[str, float]) -> dict[str, float]:
        for name in value:
            if not STAGE_KEY.match(name):
                raise ValueError("stage names must be stage keys")
        return value


class RowRejected(ValueError):
    """An input row the tool refuses; the message names the line and the field, never a value."""


def classify(row: RuntimeLatencyRow) -> RuntimeGroup:
    marker = row.python_runtime
    if marker is not None:
        if marker.status == "ok":
            return RuntimeGroup.PYTHON_SERVED
        if marker.status == "skipped":
            return RuntimeGroup.PYTHON_FALLBACK
        return RuntimeGroup.PYTHON_UNSUPPORTED
    if PYTHON_RUNTIME_STAGE in row.stage_latency:
        return RuntimeGroup.PYTHON_UNRESOLVED
    return RuntimeGroup.TS_ONLY


def fallback_reason(row: RuntimeLatencyRow) -> str | None:
    marker = row.python_runtime
    if marker is None or marker.status != "skipped":
        return None
    return marker.detail or "unknown"


def usable_latency(value: float) -> bool:
    return math.isfinite(value) and value >= 0


def parse_row(raw: object, line: int) -> RuntimeLatencyRow:
    if not isinstance(raw, dict):
        raise RowRejected(f"line {line}: not a JSON object")
    text_keys = sorted(key for key in raw if isinstance(key, str) and key in TEXT_FIELDS)
    if text_keys:
        raise RowRejected(f"line {line}: text field refused: {', '.join(text_keys)}")
    try:
        return RuntimeLatencyRow.model_validate(raw)
    except ValidationError as error:
        fields = sorted({".".join(str(part) for part in issue["loc"]) for issue in error.errors()})
        raise RowRejected(f"line {line}: invalid or refused field: {', '.join(fields)}") from None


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
