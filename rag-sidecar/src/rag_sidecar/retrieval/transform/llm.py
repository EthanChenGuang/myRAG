"""PYR-03, D-29: the query-LLM seam and the shared fake that reads `eval/fixtures/query-llm/transforms.json`.

`QueryLlm` mirrors src/lib/rag/query/llm.ts: one structured call per request, the output validated against a Pydantic contract
(strict, as the generated zod schemas are), and failures named only by transform and kind. `FakeQueryLlm` is the Python twin of
eval/harness/fake-query-llm.mts (key format, defaults, scenarios, `delay_ms` and `fail`); no test or comparison reaches a real model.
Nothing in this module logs a prompt, a query or an output.
"""

from __future__ import annotations

import asyncio
import json
import re
from pathlib import Path
from typing import Any, Literal, Protocol, TypeVar

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from rag_sidecar.contracts.query import Lang

from .finish import JS_WHITESPACE_CLASS, js_trim, nfc

QueryLlmTransform = Literal["condense", "expand", "hyde", "decompose", "translate"]
QueryLlmErrorKind = Literal["unavailable", "aborted", "invalid_output", "error"]
FAKE_TRANSFORMS: tuple[str, ...] = ("condense", "expand", "hyde", "decompose", "translate")

REPO_ROOT = Path(__file__).resolve().parents[5]
DEFAULT_FAKE_QUERY_LLM_TABLE = REPO_ROOT / "eval" / "fixtures" / "query-llm" / "transforms.json"

M = TypeVar("M", bound=BaseModel)


class QueryLlmError(Exception):
    """The message names only the transform and the kind: never the prompt, the output or provider text."""

    def __init__(self, kind: QueryLlmErrorKind, transform: QueryLlmTransform) -> None:
        super().__init__(f"query LLM {transform}: {kind}")
        self.kind: QueryLlmErrorKind = kind
        self.transform: QueryLlmTransform = transform


class QueryLlmRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    transform: QueryLlmTransform
    system: str
    prompt: str
    # The query the transform works on; a real client has it in the prompt, the fake keys on it.
    input: str
    # translate only: the language asked for.
    target_language: Lang | None = None


class QueryLlm(Protocol):
    @property
    def model(self) -> str: ...

    async def generate(self, request: QueryLlmRequest, output: type[M], timeout_s: float | None) -> M:
        """One structured call; raises QueryLlmError (`aborted` when `timeout_s` runs out)."""
        ...


def validate_output(output: type[M], raw: Any, transform: QueryLlmTransform) -> M:
    """Strict validation of a parsed JSON value, as the generated zod schemas check it (no coercion, no extra field)."""
    try:
        return output.model_validate_json(json.dumps(raw, ensure_ascii=False), strict=True)
    except (ValidationError, TypeError, ValueError):
        raise QueryLlmError("invalid_output", transform) from None


class FakeQueryLlmEntry(BaseModel):
    model_config = ConfigDict(extra="ignore", frozen=True)

    transform: QueryLlmTransform
    query: str
    item_id: str | None = None
    target_language: Lang | None = None
    output: Any = None
    delay_ms: int | None = None
    fail: Literal["invalid", "error"] | None = None

    @property
    def has_output(self) -> bool:
        return "output" in self.model_fields_set


class FakeQueryLlmScenario(BaseModel):
    model_config = ConfigDict(extra="ignore", frozen=True)

    description: str | None = None
    entries: list[FakeQueryLlmEntry]


class FakeQueryLlmTable(BaseModel):
    model_config = ConfigDict(extra="ignore", frozen=True)

    version: Literal[1]
    description: str | None = None
    defaults: dict[str, str] | None = None
    entries: list[FakeQueryLlmEntry]
    scenarios: dict[str, FakeQueryLlmScenario] = Field(default_factory=dict)


_FAKE_WHITESPACE_RUN = re.compile(f"[{JS_WHITESPACE_CLASS}]+")


def normalize_fake_query(text: str) -> str:
    return _FAKE_WHITESPACE_RUN.sub(" ", js_trim(nfc(text)))


def _entry_target(entry: FakeQueryLlmEntry) -> str | None:
    if entry.transform != "translate":
        return None
    if entry.target_language:
        return entry.target_language
    output = entry.output
    if isinstance(output, dict):
        target = output.get("target_language")
        return target if isinstance(target, str) and target else None
    return None


def _key_of(transform: str, query: str, target: str | None = None) -> str:
    return f"{transform}:{target}|{normalize_fake_query(query)}" if target else f"{transform}|{normalize_fake_query(query)}"


def _entry_key(entry: FakeQueryLlmEntry) -> str:
    return _key_of(entry.transform, entry.query, _entry_target(entry))


def load_fake_query_llm_table(path: Path = DEFAULT_FAKE_QUERY_LLM_TABLE) -> FakeQueryLlmTable:
    return FakeQueryLlmTable.model_validate(json.loads(path.read_text(encoding="utf-8")))


def overlay_entries(table: FakeQueryLlmTable, overlay: list[FakeQueryLlmEntry]) -> FakeQueryLlmTable:
    """`applyFakeQueryLlmScenario` for a list: each overlay entry replaces the base entry with its key, or is added at the end."""
    by_key: dict[str, FakeQueryLlmEntry] = {}
    for entry in overlay:
        by_key[_entry_key(entry)] = entry
    entries = [by_key.get(_entry_key(entry), entry) for entry in table.entries]
    present = {_entry_key(entry) for entry in table.entries}
    entries.extend(entry for key, entry in by_key.items() if key not in present)
    return table.model_copy(update={"entries": entries})


def apply_fake_query_llm_scenario(table: FakeQueryLlmTable, name: str) -> FakeQueryLlmTable:
    scenario = table.scenarios.get(name)
    if scenario is None:
        raise ValueError(f"[Fake Query LLM] unknown scenario {name}")
    return overlay_entries(table, scenario.entries)


def _default_output(transform: str, input: str, target: str | None) -> dict[str, Any]:
    if transform == "condense":
        return {"standalone": input, "unchanged": True, "language": None}
    if transform == "expand":
        return {"queries": []}
    if transform == "decompose":
        return {"questions": []}
    if transform == "hyde":
        return {"passage": input}
    return {"target_language": target or "en", "text": "", "source_language": None}


_INVALID_OUTPUT: dict[str, Any] = {"unexpected_field": True}


class FakeQueryLlm:
    """Deterministic stand-in for the query LLM (D-39 of Phase 6). Production code never constructs it."""

    def __init__(self, table: FakeQueryLlmTable | None = None, *, model: str = "fake-query-llm") -> None:
        self._table = table if table is not None else load_fake_query_llm_table()
        self._model = model
        self._by_key: dict[str, FakeQueryLlmEntry] = {}
        for entry in self._table.entries:
            key = _entry_key(entry)
            if key in self._by_key:
                raise ValueError(f"[Fake Query LLM] duplicate entry {entry.transform}")
            self._by_key[key] = entry
        self.calls: list[tuple[str, str]] = []

    @property
    def model(self) -> str:
        return self._model

    def _find(self, transform: str, input: str, target: str | None) -> FakeQueryLlmEntry | None:
        if transform == "translate" and target:
            return self._by_key.get(_key_of(transform, input, target)) or self._by_key.get(_key_of(transform, input))
        return self._by_key.get(_key_of(transform, input))

    def raw_output(self, transform: str, input: str, target: str | None = None) -> Any:
        entry = self._find(transform, input, target)
        if entry is not None and entry.fail == "invalid":
            return entry.output if entry.has_output and entry.output is not None else _INVALID_OUTPUT
        if entry is not None and entry.has_output:
            if transform == "translate" and target and _entry_target(entry) != target:
                return _default_output(transform, input, target)
            return entry.output
        return _default_output(transform, input, target)

    async def generate(self, request: QueryLlmRequest, output: type[M], timeout_s: float | None) -> M:
        transform = request.transform
        self.calls.append((transform, request.input))
        if timeout_s is not None and timeout_s <= 0:
            raise QueryLlmError("aborted", transform)
        entry = self._find(transform, request.input, request.target_language)
        if entry is not None and entry.delay_ms and entry.delay_ms > 0:
            try:
                async with asyncio.timeout(timeout_s):
                    await asyncio.sleep(entry.delay_ms / 1000)
            except TimeoutError:
                raise QueryLlmError("aborted", transform) from None
        if entry is not None and entry.fail == "error":
            raise QueryLlmError("error", transform)
        return validate_output(output, self.raw_output(transform, request.input, request.target_language), transform)
