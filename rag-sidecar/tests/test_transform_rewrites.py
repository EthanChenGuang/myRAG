"""PYR-03, D-19: Python expand, hyde, decompose and translate held to the vectors the TS native transforms recorded.

Every case runs through `FakeQueryLlm` on `eval/fixtures/query-llm/transforms.json` (plus the case's scenario and overlay); no
real model is reached. The rendered prompts, system texts and target languages of every call, the call count and the outcome
(result or error kind) must be equal. TS-computed inputs (`required_terms`, `terminology_addendum`) come from `ts_computed`.
"""

from __future__ import annotations

import asyncio
import json
from collections.abc import Awaitable, Callable
from pathlib import Path
from typing import Any

import pytest
from pydantic import BaseModel

from rag_sidecar.retrieval.transform.completeness import (
    check_decomposition_completeness,
    contains_term,
    fold_term,
    from_utf16,
    utf16,
)
from rag_sidecar.retrieval.transform.decompose import decompose
from rag_sidecar.retrieval.transform.expand import expand
from rag_sidecar.retrieval.transform.finish import cap_passage
from rag_sidecar.retrieval.transform.hyde import hyde
from rag_sidecar.retrieval.transform.llm import (
    FakeQueryLlm,
    FakeQueryLlmEntry,
    FakeQueryLlmTable,
    QueryLlmError,
    QueryLlmRequest,
    apply_fake_query_llm_scenario,
    load_fake_query_llm_table,
    overlay_entries,
)
from rag_sidecar.retrieval.transform.protocol import (
    DecomposeInput,
    ExpandInput,
    HydeInput,
    NativeTransformSkip,
    PostCheckLimits,
    PostCheckSkip,
    RequiredTerm,
    TranslateInput,
    TranslateSkip,
    UnsupportedTransformInput,
)
from rag_sidecar.retrieval.transform.translate import translate

REPO_ROOT = Path(__file__).resolve().parents[2]
VECTOR_FILE = REPO_ROOT / "tests" / "fixtures" / "python-parity" / "transform-rewrites.json"
TRANSFORMS = ("expand", "hyde", "decompose", "translate")

CASES: list[dict[str, Any]] = json.loads(VECTOR_FILE.read_text(encoding="utf-8"))["cases"]


class RecordingLlm:
    """Wraps the fake to keep the system text, prompt and target of each request, in memory only."""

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


def _limits(source: dict[str, Any]) -> PostCheckLimits | None:
    return PostCheckLimits.model_validate(source["limits"]) if "limits" in source else None


def _skips(skipped: list[Any]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for entry in skipped:
        assert isinstance(entry, (PostCheckSkip, NativeTransformSkip, TranslateSkip))
        out.append(entry.model_dump(mode="json", exclude_none=True))
    return out


def _variants(variants: list[BaseModel]) -> list[dict[str, Any]]:
    return [variant.model_dump(mode="json") for variant in variants]


def runner_for(case: dict[str, Any]) -> Callable[[RecordingLlm], Awaitable[dict[str, Any]]]:
    source = case["input"]
    computed = case["ts_computed"] or {}
    common: dict[str, Any] = {
        "query": source["query"],
        "language": source["language"],
        "protected_tokens": source["protected_tokens"],
        "limits": _limits(source),
        "budget_ms": source.get("budget_ms"),
    }
    transform = source["transform"]
    if transform == "expand":
        expand_input = ExpandInput(**common, max_items=source["max_items"], glossary_protected=source.get("glossary_protected", []))

        async def run_expand(llm: RecordingLlm) -> dict[str, Any]:
            out = await expand(expand_input, llm)
            return {"variants": _variants(out.variants), "skipped": _skips(out.skipped)}

        return run_expand
    if transform == "hyde":
        hyde_input = HydeInput(**common, terminology_addendum=computed.get("terminology_addendum", ""))

        async def run_hyde(llm: RecordingLlm) -> dict[str, Any]:
            out = await hyde(hyde_input, llm)
            variant = out.variant.model_dump(mode="json") if out.variant is not None else None
            return {"variant": variant, "truncated": out.truncated, "skipped": _skips(out.skipped)}

        return run_hyde
    if transform == "decompose":
        required = computed.get("required_terms")
        decompose_input = DecomposeInput(
            **common,
            glossary_protected=source.get("glossary_protected", []),
            required_terms=[RequiredTerm.model_validate(term) for term in required] if required is not None else None,
        )

        async def run_decompose(llm: RecordingLlm) -> dict[str, Any]:
            out = await decompose(decompose_input, llm)
            return {
                "variants": _variants(out.variants),
                "not_compound": out.not_compound,
                "skipped": _skips(out.skipped),
                "completeness": out.completeness.model_dump(mode="json") if out.completeness is not None else None,
                "filter_trace": [entry.model_dump(mode="json") for entry in out.filter_trace] if out.filter_trace is not None else None,
            }

        return run_decompose
    translate_input = TranslateInput(**common, targets=source.get("targets", []), max_items=source.get("max_items"))

    async def run_translate(llm: RecordingLlm) -> dict[str, Any]:
        out = await translate(translate_input, llm)
        return {"variants": _variants(out.variants), "skipped": _skips(out.skipped), "source_language": out.source_language}

    return run_translate


async def run_case(case: dict[str, Any]) -> dict[str, Any]:
    llm = RecordingLlm(FakeQueryLlm(table_for(case["input"])))
    runner = runner_for(case)
    try:
        value: dict[str, Any] = {"outcome": "result", "result": await runner(llm)}
    except QueryLlmError as error:
        value = {"outcome": "error", "error": {"transform": error.transform, "kind": error.kind}}
    return {
        "llm_calls": len(llm.fake.calls),
        "requests": [
            {"system": request.system, "prompt": request.prompt, "target_language": request.target_language} for request in llm.requests
        ],
        "value": value,
    }


def test_the_vectors_cover_every_transform_with_zh_and_it():
    names = [case["name"] for case in CASES]
    assert len(set(names)) == len(names)
    for transform in TRANSFORMS:
        cases = [case for case in CASES if case["input"]["transform"] == transform]
        assert len(cases) >= 8, transform
        for language in ("zh", "it"):
            assert any(case["input"]["language"] == language for case in cases), (transform, language)
    assert all(case["expected"] is not None for case in CASES)


@pytest.mark.parametrize("case", CASES, ids=[case["name"] for case in CASES])
def test_python_transform_equals_the_ts_vector(case: dict[str, Any]):
    assert asyncio.run(run_case(case)) == case["expected"]


def test_a_variant_equal_to_the_original_and_a_repeat_are_dropped_as_ts_does():
    case = next(case for case in CASES if case["name"] == "expand-original-and-duplicates")
    texts = [variant["text"] for variant in case["expected"]["value"]["result"]["variants"]]
    assert texts == ["gateway log retention period", "how long gateway logs are kept"]
    assert asyncio.run(run_case(case)) == case["expected"]


def test_the_sub_question_filter_and_the_glossary_are_refused_not_ignored():
    llm = RecordingLlm(FakeQueryLlm(FakeQueryLlmTable(version=1, entries=[])))
    with pytest.raises(UnsupportedTransformInput):
        asyncio.run(decompose(DecomposeInput(query="a and b", language="en", subq_filter_addendum="x"), llm))
    with pytest.raises(UnsupportedTransformInput):
        asyncio.run(translate(TranslateInput(query="a", language="en", targets=["it"], glossary_lines=["x"]), llm))
    assert llm.fake.calls == []


def test_utf16_round_trip_and_indexes_match_javascript():
    text = "a\U00020000b"
    units = utf16(text)
    assert len(units) == 4
    assert from_utf16(units) == text
    assert from_utf16(units[:2]) == "a\ud840"


def test_fold_term_follows_normalize_lexical():
    assert fold_term("  L’Unità   Corvid ") == "l'unita corvid"
    assert fold_term("l' unita") == "l'unita"
    assert fold_term("ＡＢ") == "ab"


def test_contains_term_keeps_word_edges_for_latin_and_not_for_han():
    term = RequiredTerm(cls="entity", surface="Lumen", forms=["lumen"], verbatim=False)
    assert contains_term("the Lumen unit", term)
    assert not contains_term("the Lumens unit", term)
    han = RequiredTerm(cls="entity", surface="卢门", forms=["卢门"], verbatim=False)
    assert contains_term("帕拉斯区的卢门组", han)


def test_completeness_clones_a_sibling_of_the_same_class():
    corvid = RequiredTerm(cls="entity", surface="Corvid", forms=["corvid"], verbatim=False)
    lumen = RequiredTerm(cls="entity", surface="Lumen", forms=["lumen"], verbatim=False)
    outcome = check_decomposition_completeness("Compare Corvid and Lumen", ["What is the Corvid unit?"], [corvid, lumen], 4)
    assert outcome.sub_questions == ["What is the Corvid unit?", "What is the Lumen unit?"]
    assert outcome.completeness.action == "added"
    assert outcome.completeness.missing_count == 1


def test_cap_passage_cuts_at_the_last_sentence_end():
    assert cap_passage("One. Two. Three four five", 12) == ("One. Two.", True)
    assert cap_passage("  short  ", 12) == ("short", False)
    assert cap_passage("一二三。四五六七", 6) == ("一二三。", True)
