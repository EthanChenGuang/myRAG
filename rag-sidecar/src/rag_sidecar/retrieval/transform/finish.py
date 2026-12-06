"""PYR-03: the D-15 post-checks of src/lib/rag/query/post-checks.ts and the shared finishers of `QUERY_TRANSFORM_FINISHERS`.

Text rules follow JavaScript exactly: NFC, `String.prototype.trim` and the `\\s` class of a JS regex (which differ from Python's
`str.strip` and `\\s`), lengths in code points (`Array.from(text).length`), and a case-sensitive substring test for protected tokens.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from rag_sidecar.contracts.query import CompletenessResult, CondensedQuery, SubQuestionFilterTrace

from .protocol import (
    DEFAULT_POST_CHECK_LIMITS,
    CheckedKind,
    CondenseInput,
    CondenseResult,
    DecomposeInput,
    DecomposeResult,
    ExpandedVariant,
    ExpandInput,
    ExpandResult,
    HydeInput,
    HydeResult,
    HydeVariant,
    NativeTransformSkip,
    PostCheckLimits,
    PostCheckSkip,
    PostCheckSkipReason,
    RequiredTerm,
    SubQuestionVariant,
)

# Upper bound on what the decomposer may return before D-15 cuts the list to max_sub_questions (WIRE_MAX_QUESTIONS in TS).
WIRE_MAX_QUESTIONS = 16

# The characters JavaScript's `\s` and `trim()` treat as white space (WhiteSpace plus LineTerminator).
JS_WHITESPACE = "\t\n\v\f\r                  　﻿"
JS_WHITESPACE_CLASS = "".join(f"\\u{ord(char):04x}" for char in JS_WHITESPACE)
_JS_WHITESPACE_RUN = re.compile(f"[{JS_WHITESPACE_CLASS}]+")


def js_trim(text: str) -> str:
    return text.strip(JS_WHITESPACE)


def nfc(text: str) -> str:
    return unicodedata.normalize("NFC", text)


def normalize_for_compare(text: str) -> str:
    return _JS_WHITESPACE_RUN.sub(" ", js_trim(nfc(text))).lower()


def keeps_protected_tokens(text: str, tokens: list[str]) -> bool:
    """Every token appears verbatim: NFC-normalized, case-sensitive, no width folding. An empty list checks nothing."""
    haystack = nfc(text)
    return all(nfc(token) in haystack for token in tokens)


def _failure(
    kind: CheckedKind,
    text: str,
    source: str,
    protected_tokens: list[str],
    limits: PostCheckLimits,
    glossary_protected: list[str],
) -> PostCheckSkipReason | None:
    if len(js_trim(text)) == 0:
        return "empty"
    length = len(text)
    if length > limits.variant_max_chars:
        return "length"
    if kind == "hyde":
        return None
    if length > limits.variant_max_ratio * len(source):
        return "length"
    if not keeps_protected_tokens(text, protected_tokens):
        return "protected_token_lost"
    if not keeps_protected_tokens(text, glossary_protected):
        return "protected_token_lost"
    return None


def finish_condense(input: CondenseInput, output: CondensedQuery) -> CondenseResult:
    """`finishCondense` then `checkCondensed`: pass-through keeps the original; a failed check falls back to it with a skip."""
    text = input.query if output.unchanged else output.standalone
    limits = input.limits or DEFAULT_POST_CHECK_LIMITS
    if normalize_for_compare(text) == normalize_for_compare(input.query):
        return CondenseResult(standalone=input.query, pass_through=True, skip=None, reported_language=output.language)
    reason = _failure("condense", text, input.query, input.protected_tokens, limits, input.glossary_protected)
    if reason is not None:
        return CondenseResult(
            standalone=input.query,
            pass_through=False,
            skip=PostCheckSkip(kind="condense", reason=reason),
            reported_language=output.language,
        )
    return CondenseResult(standalone=text, pass_through=False, skip=None, reported_language=output.language)


def same_text(a: str, b: str) -> bool:
    """`sameText` of llamaindex/call.ts (the same comparison as `normalizeForCompare`)."""
    return normalize_for_compare(a) == normalize_for_compare(b)


def check_variant(
    kind: CheckedKind,
    text: str,
    source: str,
    protected_tokens: list[str],
    limits: PostCheckLimits,
    glossary_protected: list[str] | None = None,
) -> PostCheckSkip | None:
    """`checkVariant`: None when the text passes, else the skip record (kind and reason only)."""
    reason = _failure(kind, text, source, protected_tokens, limits, glossary_protected or [])
    return None if reason is None else PostCheckSkip(kind=kind, reason=reason)


def finish_expand(input: ExpandInput, queries: list[str]) -> ExpandResult:
    """`finishExpand`: in order, drop the original and repeats, cap at max_items, apply the D-15 checks."""
    max_items = max(0, input.max_items)
    limits = input.limits or DEFAULT_POST_CHECK_LIMITS
    variants: list[ExpandedVariant] = []
    skipped: list[PostCheckSkip | NativeTransformSkip] = []
    over_cap = 0
    for index, text in enumerate(queries):
        if same_text(text, input.query) or any(same_text(variant.text, text) for variant in variants):
            continue
        if len(variants) >= max_items:
            over_cap += 1
            continue
        skip = check_variant("expand", text, input.query, input.protected_tokens, limits, input.glossary_protected)
        if skip is not None:
            skipped.append(skip.model_copy(update={"index": index}))
            continue
        variants.append(ExpandedVariant(text=js_trim(text), language=input.language))
    if over_cap > 0:
        skipped.append(PostCheckSkip(kind="expand", reason="cap", count=over_cap))
    return ExpandResult(variants=variants, skipped=skipped)


_CJK_SENTENCE_END = frozenset("。！？")
_LATIN_SENTENCE_END = frozenset(".!?")


def _is_sentence_end(chars: list[str], index: int) -> bool:
    char = chars[index]
    if char in _CJK_SENTENCE_END:
        return True
    if char not in _LATIN_SENTENCE_END:
        return False
    return index + 1 >= len(chars) or chars[index + 1] in JS_WHITESPACE


def cap_passage(passage: str, max_chars: int) -> tuple[str, bool]:
    """`capPassage`: cut at the last sentence end within max_chars (code points); with none, at max_chars."""
    text = js_trim(passage)
    chars = list(text)
    if len(chars) <= max_chars:
        return text, False
    for index in range(max_chars - 1, -1, -1):
        if _is_sentence_end(chars, index):
            return js_trim("".join(chars[: index + 1])), True
    return js_trim("".join(chars[:max_chars])), True


def finish_hyde(input: HydeInput, passage: str) -> HydeResult:
    limits = input.limits or DEFAULT_POST_CHECK_LIMITS
    text, truncated = cap_passage(passage, limits.variant_max_chars)
    skip = check_variant("hyde", text, input.query, input.protected_tokens, limits)
    if skip is not None:
        return HydeResult(variant=None, truncated=truncated, skipped=[skip])
    variant = HydeVariant(text=text, language=input.language, protected_ok=keeps_protected_tokens(text, input.protected_tokens))
    return HydeResult(variant=variant, truncated=truncated, skipped=[])


@dataclass(frozen=True)
class SubQuestionsCheck:
    sub_questions: list[str]
    not_compound: bool
    skipped: list[PostCheckSkip]
    completeness: CompletenessResult | None = None


def _per_question_checks(
    questions: list[str], source: str, protected_tokens: list[str], limits: PostCheckLimits
) -> SubQuestionsCheck | tuple[list[str], list[PostCheckSkip]]:
    non_empty = [question for question in questions if len(js_trim(question)) > 0]
    if not non_empty:
        return SubQuestionsCheck([], True, [])
    if len(non_empty) == 1 and normalize_for_compare(non_empty[0]) == normalize_for_compare(source):
        return SubQuestionsCheck([], True, [])
    skipped: list[PostCheckSkip] = []
    kept: list[str] = []
    for index, question in enumerate(non_empty):
        reason = _failure("decompose", question, source, [], limits, [])
        if reason is not None:
            skipped.append(PostCheckSkip(kind="decompose", reason=reason, index=index))
            continue
        if protected_tokens and not any(keeps_protected_tokens(question, [token]) for token in protected_tokens):
            skipped.append(PostCheckSkip(kind="decompose", reason="protected_token_lost", index=index))
            continue
        kept.append(question)
    return kept, skipped


def _cap_and_union(
    kept: list[str], skipped: list[PostCheckSkip], protected_tokens: list[str], limits: PostCheckLimits, glossary_protected: list[str]
) -> SubQuestionsCheck:
    if len(kept) > limits.max_sub_questions:
        skipped.append(PostCheckSkip(kind="decompose", reason="cap", count=len(kept) - limits.max_sub_questions))
        kept = kept[: limits.max_sub_questions]
    if kept and not keeps_protected_tokens("\n".join(kept), [*protected_tokens, *glossary_protected]):
        return SubQuestionsCheck([], False, [PostCheckSkip(kind="decompose", reason="protected_token_lost")])
    return SubQuestionsCheck(kept, False, skipped)


def check_sub_questions(
    questions: list[str],
    source: str,
    protected_tokens: list[str],
    limits: PostCheckLimits,
    glossary_protected: list[str],
    required: list[RequiredTerm] | None,
) -> SubQuestionsCheck:
    """`checkSubQuestions`, or `checkSubQuestionsWithCompleteness` when required terms are given (D-04 order)."""
    from .completeness import check_decomposition_completeness

    checked = _per_question_checks(questions, source, protected_tokens, limits)
    if isinstance(checked, SubQuestionsCheck):
        return checked
    kept, skipped = checked
    if required is None or not kept:
        return _cap_and_union(kept, skipped, protected_tokens, limits, glossary_protected)
    repaired = check_decomposition_completeness(source, kept, required, limits.max_sub_questions)
    if repaired.completeness.action == "discarded":
        return SubQuestionsCheck([], False, skipped, repaired.completeness)
    capped = _cap_and_union(repaired.sub_questions, skipped, protected_tokens, limits, glossary_protected)
    return SubQuestionsCheck(capped.sub_questions, capped.not_compound, capped.skipped, repaired.completeness)


class DecomposeWireSpec(BaseModel):
    """A `{text, filter}` item; `filter` is kept raw and, with the filter switch off, only stripped and traced."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    text: str
    filter: Any = None


class DecomposeWire(BaseModel):
    """`LenientWireSchema` of llamaindex/decompose.ts: plain strings or `{text, filter}` items, at most 16 (D-15 cuts later)."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    questions: list[str | DecomposeWireSpec] = Field(max_length=WIRE_MAX_QUESTIONS)


def finish_decompose(input: DecomposeInput, output: DecomposeWire) -> DecomposeResult:
    """`finishDecompose` with the sub-question filter switch off: a returned filter is stripped and traced, texts go to D-15."""
    texts = [item if isinstance(item, str) else item.text for item in output.questions]
    stripped = any(isinstance(item, DecomposeWireSpec) and item.filter is not None for item in output.questions)
    limits = input.limits or DEFAULT_POST_CHECK_LIMITS
    try:
        checked = check_sub_questions(
            texts, input.query, input.protected_tokens, limits, input.glossary_protected, input.required_terms
        )
    except Exception:
        if input.required_terms is None:
            raise
        checked = check_sub_questions(texts, input.query, input.protected_tokens, limits, input.glossary_protected, None)
        checked = SubQuestionsCheck(
            checked.sub_questions, checked.not_compound, [*checked.skipped, PostCheckSkip(kind="decompose", reason="error")]
        )
    variants = [
        SubQuestionVariant(text=js_trim(text), language=input.language, sub_question_index=index)
        for index, text in enumerate(checked.sub_questions)
    ]
    trace = (
        [SubQuestionFilterTrace(index=index, status="stripped_switch_off", retried=False, retry_skipped_cap=False) for index in range(len(variants))]
        if stripped
        else None
    )
    return DecomposeResult(
        variants=variants,
        not_compound=checked.not_compound,
        skipped=list(checked.skipped),
        completeness=checked.completeness,
        filter_trace=trace,
    )
