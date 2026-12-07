"""PYR-03, D-19: Python condense held to the shared vectors the TS native condense recorded with the shared fake query LLM.

Every case runs through `FakeQueryLlm` on `eval/fixtures/query-llm/transforms.json` (plus the case's scenario and overlay); no
real model is reached. The rendered prompt, the system text, the call count and the outcome (result or error kind) must be equal.
"""

from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Any

import pytest

from rag_sidecar.retrieval.transform.condense import condense
from rag_sidecar.retrieval.transform.llm import (
    DEFAULT_FAKE_QUERY_LLM_TABLE,
    FakeQueryLlm,
    FakeQueryLlmEntry,
    FakeQueryLlmTable,
    QueryLlmError,
    QueryLlmRequest,
    apply_fake_query_llm_scenario,
    load_fake_query_llm_table,
    overlay_entries,
)
from rag_sidecar.retrieval.transform.protocol import CondenseInput, CondenseResult, PostCheckLimits

REPO_ROOT = Path(__file__).resolve().parents[2]
VECTOR_FILE = REPO_ROOT / "tests" / "fixtures" / "python-parity" / "transform-condense.json"
REQUIRED_CASES = (
    "en-follow-up-with-history",
    "en-standalone-question-pass-through",
    "en-empty-history-pass-through",
    "en-protected-token-lost",
    "llm-empty-string-answer",
    "zh-follow-up",
    "it-follow-up",
)

CASES: list[dict[str, Any]] = json.loads(VECTOR_FILE.read_text(encoding="utf-8"))["cases"]


class RecordingLlm:
    """Wraps the fake to keep the system text and prompt of each request, in memory only."""

    def __init__(self, fake: FakeQueryLlm) -> None:
        self.fake = fake
        self.requests: list[QueryLlmRequest] = []

    @property
    def model(self) -> str:
        return self.fake.model

    async def generate(self, request, output, timeout_s):  # type: ignore[no-untyped-def]
        self.requests.append(request)
        return await self.fake.generate(request, output, timeout_s)


def table_for(source: dict[str, Any]) -> FakeQueryLlmTable:
    table = load_fake_query_llm_table()
    fake = source.get("fake") or {}
    if fake.get("scenario"):
        table = apply_fake_query_llm_scenario(table, fake["scenario"])
    if fake.get("overlay"):
        table = overlay_entries(table, [FakeQueryLlmEntry.model_validate(entry) for entry in fake["overlay"]])
    return table


def input_for(case: dict[str, Any]) -> CondenseInput:
    source = case["input"]
    computed = case["ts_computed"] or {}
    return CondenseInput(
        query=source["query"],
        language=source["language"],
        history=source["history"],
        protected_tokens=source["protected_tokens"],
        glossary_protected=source.get("glossary_protected", []),
        terminology_addendum=computed.get("terminology_addendum", ""),
        limits=PostCheckLimits.model_validate(source["limits"]) if "limits" in source else None,
        budget_ms=source.get("budget_ms"),
    )


def wire(result: CondenseResult) -> dict[str, Any]:
    skip = None
    if result.skip is not None:
        skip = {"kind": result.skip.kind, "reason": result.skip.reason}
        if result.skip.index is not None:
            skip["index"] = result.skip.index
        if result.skip.count is not None:
            skip["count"] = result.skip.count
    return {
        "standalone": result.standalone,
        "pass_through": result.pass_through,
        "skip": skip,
        "reported_language": result.reported_language,
    }


async def run_python(case: dict[str, Any]) -> dict[str, Any]:
    llm = RecordingLlm(FakeQueryLlm(table_for(case["input"])))
    try:
        value: dict[str, Any] = {"outcome": "result", "result": wire(await condense(input_for(case), llm))}
    except QueryLlmError as error:
        value = {"outcome": "error", "error": {"transform": error.transform, "kind": error.kind}}
    return {
        "llm_calls": len(llm.fake.calls),
        "system": llm.requests[0].system if llm.requests else None,
        "prompt": llm.requests[0].prompt if llm.requests else None,
        "value": value,
    }


def test_the_vector_file_holds_the_named_recorded_cases() -> None:
    names = [case["name"] for case in CASES]
    assert len(set(names)) == len(names)
    for name in REQUIRED_CASES:
        assert name in names, name
    assert any(not case["input"]["history"] for case in CASES)
    assert any(not case["input"]["protected_tokens"] for case in CASES)
    for case in CASES:
        assert case["expected"] is not None and case["ts_computed"] is not None, f"{case['name']}: record it with the TS runner"


@pytest.mark.parametrize("case", CASES, ids=[case["name"] for case in CASES])
def test_python_condense_equals_the_ts_vector(case: dict[str, Any]) -> None:
    assert asyncio.run(run_python(case)) == case["expected"]


def test_the_fake_reads_the_shared_table() -> None:
    assert DEFAULT_FAKE_QUERY_LLM_TABLE == REPO_ROOT / "eval" / "fixtures" / "query-llm" / "transforms.json"
    assert len(FakeQueryLlm().calls) == 0


def test_the_fake_rejects_duplicate_keys_and_unknown_scenarios() -> None:
    table = load_fake_query_llm_table()
    entry = FakeQueryLlmEntry(transform="condense", query="  dup   probe ", output={"standalone": "x", "unchanged": True, "language": None})
    twin = FakeQueryLlmEntry(transform="condense", query="dup probe", output={"standalone": "y", "unchanged": True, "language": None})
    with pytest.raises(ValueError, match="duplicate"):
        FakeQueryLlm(table.model_copy(update={"entries": [*table.entries, entry, twin]}))
    with pytest.raises(ValueError, match="unknown scenario"):
        apply_fake_query_llm_scenario(table, "no_such_scenario")


def test_a_zero_budget_is_aborted_before_any_lookup() -> None:
    source = {"query": "What accuracy does it have?", "language": "en", "history": [], "protected_tokens": []}
    case = {"name": "zero", "input": source, "ts_computed": {"terminology_addendum": ""}}
    fake = FakeQueryLlm()
    with pytest.raises(QueryLlmError) as raised:
        asyncio.run(condense(input_for(case).model_copy(update={"budget_ms": None}), _ZeroBudget(fake)))
    assert (raised.value.transform, raised.value.kind) == ("condense", "aborted")
    assert str(raised.value) == "query LLM condense: aborted"


class _ZeroBudget:
    def __init__(self, fake: FakeQueryLlm) -> None:
        self.fake = fake

    @property
    def model(self) -> str:
        return self.fake.model

    async def generate(self, request, output, timeout_s):  # type: ignore[no-untyped-def]
        return await self.fake.generate(request, output, 0)
