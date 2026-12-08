"""PYR-03, D-04: the concurrent transform group, `run_transform_group`, held to the TS `runQueryLayer` vectors and timing rules.

Every model call goes to `FakeQueryLlm` (delay and fail entries); no real model is reached. The group vectors in
`tests/fixtures/python-parity/transform-rewrites.json` were recorded from TS; the delay table mirrors tests/rag/query/delays.test.ts.
"""

from __future__ import annotations

import asyncio
import json
import time
from pathlib import Path
from typing import Any

import pytest

from rag_sidecar.contracts.query import RewriteGateResult, SkippedTransform
from rag_sidecar.retrieval.transform.group import (
    GroupDeadline,
    NativeQueryTransformer,
    StandaloneInputs,
    TransformBudgets,
    TransformGroupRequest,
    TransformGroupResult,
    run_transform_group,
)
from rag_sidecar.retrieval.transform.llm import FakeQueryLlm, FakeQueryLlmEntry, FakeQueryLlmTable, QueryLlmRequest
from rag_sidecar.retrieval.transform.protocol import HistoryTurn, PostCheckLimits, RequiredTerm

REPO_ROOT = Path(__file__).resolve().parents[2]
VECTOR_FILE = REPO_ROOT / "tests" / "fixtures" / "python-parity" / "transform-rewrites.json"
GROUPS: list[dict[str, Any]] = json.loads(VECTOR_FILE.read_text(encoding="utf-8"))["groups"]

CHAT_BUDGETS = TransformBudgets(condense=600, expand=700, hyde=900, decompose=800, translate=1000)
CHAT_DEADLINE = GroupDeadline(query_budget_ms=1200, group_deadline_ms=900)
HISTORY = [
    HistoryTurn(role="user", content="Tell me about the sample gateway service."),
    HistoryTurn(role="assistant", content="The sample gateway service routes synthetic requests between modules."),
]


class TimedLlm:
    """Wraps the fake and keeps when each call started and ended (loop time), in memory only."""

    def __init__(self, fake: FakeQueryLlm) -> None:
        self.fake = fake
        self.spans: dict[str, list[float]] = {}

    @property
    def model(self) -> str:
        return self.fake.model

    async def generate(self, request: QueryLlmRequest, output, timeout_s):  # type: ignore[no-untyped-def]
        key = request.transform if request.target_language is None else f"{request.transform}:{request.target_language}"
        span = self.spans.setdefault(key, [time.perf_counter(), 0.0])
        try:
            return await self.fake.generate(request, output, timeout_s)
        finally:
            span[1] = time.perf_counter()


def fake(*entries: dict[str, Any]) -> TimedLlm:
    return TimedLlm(FakeQueryLlm(FakeQueryLlmTable(version=1, entries=[FakeQueryLlmEntry.model_validate(entry) for entry in entries])))


def gate(transforms: list[str], lang: str = "en", tokens: list[str] | None = None) -> RewriteGateResult:
    return RewriteGateResult(rewrite=True, transforms=transforms, reasons=[], lang=lang, protected_tokens=tokens or [])  # type: ignore[arg-type]


async def _run(request: TransformGroupRequest, llm: TimedLlm, inputs: dict[str, StandaloneInputs] | None = None) -> TransformGroupResult:
    async def provider(standalone: str) -> StandaloneInputs:
        if inputs is None:
            return StandaloneInputs()
        return inputs[standalone]

    return await run_transform_group(request, NativeQueryTransformer(llm), provider)


def run(request: TransformGroupRequest, llm: TimedLlm, inputs: dict[str, StandaloneInputs] | None = None) -> TransformGroupResult:
    return asyncio.run(_run(request, llm, inputs))


def statuses(result: TransformGroupResult) -> dict[str, tuple[str, str | None]]:
    return {record.name: (record.status, record.reason) for record in result.records}


# ---- shared vectors recorded from TS runQueryLayer


def request_for(case: dict[str, Any]) -> tuple[TransformGroupRequest, dict[str, StandaloneInputs]]:
    source = case["input"]
    computed = case["ts_computed"]
    request = TransformGroupRequest(
        query=source["query"],
        history=[HistoryTurn.model_validate(turn) for turn in source.get("history", [])],
        gate=RewriteGateResult.model_validate(computed["gate"]),
        routed=computed["routed"],
        limits=PostCheckLimits.model_validate(computed["limits"]),
        max_llm_variants=computed["max_llm_variants"],
        max_translations=computed["max_translations"],
        budgets=TransformBudgets.model_validate(computed["budgets"]),
        group_deadline=GroupDeadline.model_validate(computed["group_deadline"]),
        history_fallback=computed["history_fallback"],
        skipped_before=[SkippedTransform.model_validate(entry) for entry in computed["skipped_before"]],
    )
    inputs = {
        text: StandaloneInputs(
            required_terms=[RequiredTerm.model_validate(term) for term in value["required_terms"]] if "required_terms" in value else None
        )
        for text, value in computed["standalone_inputs"].items()
    }
    return request, inputs


@pytest.mark.parametrize("case", GROUPS, ids=[case["name"] for case in GROUPS])
def test_the_group_equals_the_ts_query_layer(case: dict[str, Any]):
    request, inputs = request_for(case)
    llm = TimedLlm(FakeQueryLlm(FakeQueryLlmTable(version=1, entries=[FakeQueryLlmEntry.model_validate(e) for e in case["input"]["fake"]["overlay"]])))
    result = run(request, llm, inputs)
    expected = case["expected"]
    assert result.plan.model_dump(mode="json") == expected["plan"]
    assert statuses(result) == {stage["name"]: (stage["status"], stage["reason"]) for stage in expected["stages"]}
    assert sorted(f"{transform}|{text}" for transform, text in llm.fake.calls) == expected["llm_calls"]


def test_reversed_delays_keep_the_fixed_order():
    by_name = {case["name"]: case for case in GROUPS}
    plans = []
    for name in ("group-delays-expand-slowest", "group-delays-reversed-decompose-slowest"):
        request, inputs = request_for(by_name[name])
        llm = TimedLlm(FakeQueryLlm(FakeQueryLlmTable(version=1, entries=[FakeQueryLlmEntry.model_validate(e) for e in by_name[name]["input"]["fake"]["overlay"]])))
        result = run(request, llm, inputs)
        ends = {key: span[1] for key, span in llm.spans.items()}
        plans.append((result.plan.model_dump(mode="json"), [record.name for record in result.records], ends))
    (first, first_records, first_ends), (second, second_records, second_ends) = plans
    assert first_ends["expand"] > first_ends["decompose"]
    assert second_ends["decompose"] > second_ends["expand"]
    assert first["variants"] == second["variants"]
    assert [variant["kind"] for variant in first["variants"]] == ["original", "expanded", "hyde", "sub_question", "sub_question"]
    assert first_records == second_records == ["condense", "expand", "hyde", "decompose"]


# ---- concurrency, timeouts and cancellation

Q = "Compare the gateway with the alpha module"


def four_way(delays: dict[str, int], fails: dict[str, str] | None = None, budgets: TransformBudgets = CHAT_BUDGETS) -> tuple[TransformGroupRequest, TimedLlm]:
    fails = fails or {}
    outputs = {
        "expand": {"queries": ["gateway alpha comparison"]},
        "hyde": {"passage": "The gateway and the alpha module differ."},
        "decompose": {"questions": ["What is the gateway?", "What is the alpha module?"]},
    }
    entries: list[dict[str, Any]] = []
    for name, output in outputs.items():
        entry: dict[str, Any] = {"transform": name, "query": Q, "output": output, "delay_ms": delays.get(name, 0)}
        if name in fails:
            entry["fail"] = fails[name]
        entries.append(entry)
    translate_entry: dict[str, Any] = {
        "transform": "translate",
        "query": Q,
        "target_language": "it",
        "delay_ms": delays.get("translate", 0),
        "output": {"target_language": "it", "text": "Confronta il gateway con il modulo alfa", "source_language": "en"},
    }
    if "translate" in fails:
        translate_entry["fail"] = fails["translate"]
    entries.append(translate_entry)
    request = TransformGroupRequest(
        query=Q,
        gate=gate(["decompose", "expand", "translate"]),
        routed=["expand", "hyde", "decompose", "translate"],
        max_llm_variants=2,
        budgets=budgets,
        translate_targets_by_source={"en": ["it"]},
        enabled_languages=["en", "it"],
    )
    return request, fake(*entries)


def test_four_delayed_transforms_run_concurrently():
    request, llm = four_way({"expand": 200, "hyde": 200, "decompose": 200, "translate": 200})
    started = time.perf_counter()
    result = run(request, llm)
    wall_ms = (time.perf_counter() - started) * 1000
    assert wall_ms < 500, wall_ms
    spans = list(llm.spans.values())
    assert len(spans) == 4
    assert max(start for start, _ in spans) < min(end for _, end in spans)
    assert all(status == ("ok", None) for status in statuses(result).values())
    kinds = [variant.kind for variant in result.plan.variants]
    assert kinds == ["original", "translated", "expanded", "hyde", "sub_question", "sub_question"]
    # D-17: the source language translate reported is an enabled language, so it sets the answer language (equal here).
    assert result.answer_language == "en" and result.plan.language == "en"


def test_a_transform_over_its_budget_is_skipped_with_timeout_and_the_rest_complete():
    budgets = CHAT_BUDGETS.model_copy(update={"expand": 100})
    request, llm = four_way({"expand": 2000}, budgets=budgets)
    started = time.perf_counter()
    result = run(request, llm)
    assert (time.perf_counter() - started) * 1000 < 1000
    assert statuses(result)["expand"] == ("skipped", "timeout")
    assert {name: status for name, status in statuses(result).items() if name != "expand"} == {
        "hyde": ("ok", None),
        "decompose": ("ok", None),
        "translate": ("ok", None),
    }
    assert result.plan.variants[0].kind == "original" and result.plan.variants[0].text == Q
    assert [entry.model_dump() for entry in result.plan.skipped] == [{"transform": "expand", "reason": "timeout"}]
    assert "expanded" not in [variant.kind for variant in result.plan.variants]


def test_a_raising_transform_is_skipped_with_error_and_cancels_no_sibling():
    request, llm = four_way({"hyde": 150, "decompose": 150, "translate": 150}, fails={"expand": "error"})
    result = run(request, llm)
    assert statuses(result)["expand"] == ("skipped", "failed")
    assert all(statuses(result)[name] == ("ok", None) for name in ("hyde", "decompose", "translate"))
    assert [entry.model_dump() for entry in result.plan.skipped] == [{"transform": "expand", "reason": "error"}]
    assert [variant.kind for variant in result.plan.variants] == ["original", "translated", "hyde", "sub_question", "sub_question"]


def test_a_failed_translate_call_is_a_failed_stage_and_translate_error():
    request, llm = four_way({}, fails={"translate": "error"})
    result = run(request, llm)
    assert statuses(result)["translate"] == ("skipped", "failed")
    assert [entry.model_dump() for entry in result.plan.skipped] == [{"transform": "translate", "reason": "error"}]


def test_cancelling_the_group_cancels_the_running_transforms():
    request, llm = four_way({"expand": 5000, "hyde": 5000, "decompose": 5000, "translate": 5000})
    budgets = TransformBudgets()
    request = request.model_copy(update={"budgets": budgets})

    async def scenario() -> None:
        task = asyncio.create_task(_run(request, llm))
        await asyncio.sleep(0.1)
        assert len(llm.spans) == 4
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task
        assert all(end > 0 for _, end in llm.spans.values())

    started = time.perf_counter()
    asyncio.run(scenario())
    assert (time.perf_counter() - started) * 1000 < 1000


def test_the_group_source_code_uses_gather_with_return_exceptions():
    source = (REPO_ROOT / "rag-sidecar" / "src" / "rag_sidecar" / "retrieval" / "transform" / "group.py").read_text(encoding="utf-8")
    assert "asyncio.gather(*tasks(), return_exceptions=True)" in source
    assert "TaskGroup" not in source
    assert "time.sleep" not in source and "threading" not in source


# ---- the delay table of tests/rag/query/delays.test.ts (chat budgets, statuses as TS records them)

DELAY_CASES: dict[str, dict[str, Any]] = {
    "condense": {"query": "What changed in it?", "history": HISTORY, "routed": ["condense"], "transforms": ["condense_history"], "plan": "condense_history"},
    "expand": {"query": "gateway logs", "routed": ["expand"], "transforms": ["expand"], "plan": "expand"},
    "hyde": {"query": "gateway logs", "routed": ["expand", "hyde"], "transforms": ["expand"], "plan": "hyde"},
    "decompose": {"query": "A 和 B 有什么区别？", "lang": "zh", "routed": ["decompose"], "transforms": ["decompose"], "plan": "decompose"},
}
OUTPUTS: dict[str, Any] = {
    "condense": {"standalone": "What changed in the gateway?", "unchanged": False, "language": None},
    "expand": {"queries": ["gateway log files"]},
    "hyde": {"passage": "A synthetic passage."},
    "decompose": {"questions": ["A 是什么？", "B 是什么？"]},
}
TIMEOUT_MS = {"condense": 600, "expand": 700, "hyde": 900, "decompose": 800}


def delay_request(transform: str) -> TransformGroupRequest:
    case = DELAY_CASES[transform]
    return TransformGroupRequest(
        query=case["query"],
        history=case.get("history", []),
        gate=gate(case["transforms"], case.get("lang", "en")),
        routed=case["routed"],
        budgets=CHAT_BUDGETS,
        group_deadline=CHAT_DEADLINE,
    )


@pytest.mark.parametrize("transform", list(DELAY_CASES))
def test_delay_table_a_slow_transform_is_skipped_with_timeout_at_its_budget(transform: str):
    case = DELAY_CASES[transform]
    llm = fake({"transform": transform, "query": case["query"], "delay_ms": 5000, "output": OUTPUTS[transform]})
    result = run(delay_request(transform), llm)
    record = next(record for record in result.records if record.name == transform)
    assert (record.status, record.reason) == ("skipped", "timeout")
    assert abs((record.ended_ms - record.started_ms) - TIMEOUT_MS[transform]) < 150
    assert {"transform": case["plan"], "reason": "timeout"} in [entry.model_dump() for entry in result.plan.skipped]
    assert result.plan.variants[0].kind == "original"


@pytest.mark.parametrize("fail", ["error", "invalid"])
@pytest.mark.parametrize("transform", list(DELAY_CASES))
def test_delay_table_a_failure_is_skipped_with_error(transform: str, fail: str):
    case = DELAY_CASES[transform]
    llm = fake({"transform": transform, "query": case["query"], "fail": fail})
    result = run(delay_request(transform), llm)
    record = next(record for record in result.records if record.name == transform)
    assert (record.status, record.reason) == ("skipped", "failed")
    assert {"transform": case["plan"], "reason": "error"} in [entry.model_dump() for entry in result.plan.skipped]
    assert result.plan.variants[0].kind == "original"


def test_delay_table_three_slow_transforms_are_cut_at_the_group_deadline():
    query = "Compare it with the alpha module"
    llm = fake(
        {"transform": "condense", "query": query, "delay_ms": 550, "output": {"standalone": query, "unchanged": True, "language": None}},
        {"transform": "expand", "query": query, "delay_ms": 5000, "output": {"queries": ["synthetic expansion"]}},
        {"transform": "hyde", "query": query, "delay_ms": 5000, "output": {"passage": "A synthetic passage."}},
        {"transform": "decompose", "query": query, "delay_ms": 5000, "output": {"questions": ["synthetic part one", "synthetic part two"]}},
    )
    request = TransformGroupRequest(
        query=query,
        history=HISTORY,
        gate=gate(["condense_history", "decompose", "expand"]),
        routed=["condense", "expand", "hyde", "decompose"],
        budgets=CHAT_BUDGETS,
        group_deadline=CHAT_DEADLINE,
    )
    started = time.perf_counter()
    result = run(request, llm)
    assert (time.perf_counter() - started) * 1000 < 1250
    assert statuses(result)["condense"] == ("ok", None)
    for name in ("expand", "hyde", "decompose"):
        record = next(record for record in result.records if record.name == name)
        assert (record.status, record.reason) == ("skipped", "timeout")
        # min(900, 1200 - 550 elapsed) = 650 ms, shorter than every per-transform budget.
        assert abs((record.ended_ms - record.started_ms) - 650) < 100
    assert [variant.kind for variant in result.plan.variants] == ["original"]
