"""PYR-03, XLG-01: translate, the native translate transform of src/lib/rag/query/llamaindex/translate.ts.

One query-LLM call per picked target (at most two, D-08), all concurrent, with the shared translate prompt (research A-6) and
the QueryTranslation contract; each output passes the D-15 checks and every failure is a recorded skip naming the target and
the reason only. The translation glossary (RAG_TRANSLATION_GLOSSARY, off by default) is not ported: an input carrying glossary
lines is refused.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass

from rag_sidecar.contracts.languages import get_language_pack
from rag_sidecar.contracts.query import Lang, QueryTranslation

from .finish import check_variant
from .llm import QueryLlm, QueryLlmError, QueryLlmRequest
from .native import budget_seconds
from .prompts import escape_tags, js_json_string_list, js_tag_regex, language_name, load_prompt, render_template
from .protocol import (
    DEFAULT_POST_CHECK_LIMITS,
    TranslatedVariant,
    TranslateInput,
    TranslateResult,
    TranslateSkip,
    TranslateSkipReason,
    UnsupportedTransformInput,
)

TRANSLATE_PROMPT_ID = "shared.translate"
MAX_TRANSLATIONS = 2
TRANSLATE_SYSTEM = "You translate search queries for document retrieval. Return only the requested JSON object."
_QUERY_TAG = js_tag_regex("query")


@dataclass(frozen=True)
class TranslateRequest:
    target: Lang
    system: str
    prompt: str


@dataclass(frozen=True)
class TranslateCallOutcome:
    """A call's validated output, or the reason it failed."""

    target: Lang
    output: QueryTranslation | None = None
    failure: TranslateSkipReason | None = None


def pick_targets(language: str, targets: list[Lang], max_items: int | None) -> list[Lang]:
    cap = max(0, min(MAX_TRANSLATIONS, max_items if max_items is not None else MAX_TRANSLATIONS))
    picked: list[Lang] = []
    for target in targets:
        if len(picked) >= cap:
            break
        if target == language or target in picked or get_language_pack(target) is None:
            continue
        picked.append(target)
    return picked


def translate_requests(input: TranslateInput) -> list[TranslateRequest]:
    """`translateRequests`: one call per picked target with the shared prompt; no glossary addendum (not ported)."""
    if input.glossary_lines:
        raise UnsupportedTransformInput("the translation glossary is not served by the Python translate")
    targets = pick_targets(input.language, input.targets, input.max_items)
    if not targets:
        return []
    prompt = load_prompt(TRANSLATE_PROMPT_ID)
    tokens = escape_tags(_QUERY_TAG, js_json_string_list(input.protected_tokens)) if input.protected_tokens else "none"
    query = escape_tags(_QUERY_TAG, input.query)
    return [
        TranslateRequest(
            target=target,
            system=TRANSLATE_SYSTEM,
            prompt=render_template(
                prompt,
                {"target_language": language_name(target), "protected_tokens": tokens, "target_code": target, "query": query},
            ),
        )
        for target in targets
    ]


def finish_translate(input: TranslateInput, outcomes: list[TranslateCallOutcome]) -> TranslateResult:
    """`finishTranslate`: per call in call order, the target check and the D-15 checks; anything else is a recorded skip."""
    limits = input.limits or DEFAULT_POST_CHECK_LIMITS
    variants: list[TranslatedVariant] = []
    skipped: list[TranslateSkip] = []
    source_language: Lang | None = None
    for outcome in outcomes:
        if outcome.failure is not None or outcome.output is None:
            skipped.append(TranslateSkip(target=outcome.target, reason=outcome.failure or "error"))
            continue
        if outcome.output.target_language != outcome.target:
            skipped.append(TranslateSkip(target=outcome.target, reason="invalid_output"))
            continue
        if source_language is None:
            source_language = outcome.output.source_language
        skip = check_variant("translate", outcome.output.text, input.query, input.protected_tokens, limits)
        if skip is not None:
            skipped.append(TranslateSkip(target=outcome.target, reason=skip.reason))
        else:
            variants.append(TranslatedVariant(language=outcome.target, text=outcome.output.text))
    return TranslateResult(variants=variants, skipped=skipped, source_language=source_language)


async def _call(llm: QueryLlm, input: TranslateInput, request: TranslateRequest) -> TranslateCallOutcome:
    call = QueryLlmRequest(
        transform="translate", system=request.system, prompt=request.prompt, input=input.query, target_language=request.target
    )
    try:
        output = await llm.generate(call, QueryTranslation, budget_seconds(input.budget_ms))
    except QueryLlmError as error:
        return TranslateCallOutcome(target=request.target, failure=error.kind)
    except Exception:
        return TranslateCallOutcome(target=request.target, failure="error")
    return TranslateCallOutcome(target=request.target, output=output)


async def translate(input: TranslateInput, llm: QueryLlm) -> TranslateResult:
    requests = translate_requests(input)
    if not requests:
        return TranslateResult(variants=[], skipped=[])
    outcomes = await asyncio.gather(*(_call(llm, input, request) for request in requests))
    return finish_translate(input, list(outcomes))
