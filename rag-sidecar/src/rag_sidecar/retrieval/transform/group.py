"""PYR-03, D-04, D-19: the query-rewrite group of `runQueryLayer` (src/lib/rag/query/run-layer.ts) on asyncio.

`run_transform_group` awaits condense, then runs expand, HyDE, decompose and translate concurrently with
`asyncio.gather(..., return_exceptions=True)`, each task under its own `asyncio.timeout_at` (the stage budget, cut by the group
deadline). A transform that times out, fails or reports a failed call is skipped with the TS reason; the others complete, and the
original query is always variant 0. Results, skip entries and stage records come back in the fixed TS order, whatever order the
transforms finished in. Scheduling, timeouts, skips and records are this module's own code (D-01); no framework object runs them.

What TS computes is an input (D-34): the gate and its protected tokens, the router's transforms, the stage budgets and query
params, the translation targets per source language, and the inputs that depend on the standalone query (required terms, the
HyDE terminology addendum), which a `StandaloneInputsProvider` supplies once condense has settled. Python reads no `RAG_*` switch,
logs no query text and reaches the model only through `QueryLlm`.
"""

from __future__ import annotations

import asyncio
import math
import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any, Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field

from rag_sidecar.contracts.query import (
    DateRange,
    Lang,
    QueryFramework,
    QueryPlan,
    QueryVariantOut,
    RewriteGateResult,
    SkippedTransform,
    SkipReason,
    SkippableTransform,
)

from .condense import condense
from .decompose import decompose
from .expand import expand
from .finish import JS_WHITESPACE, js_trim, normalize_for_compare
from .hyde import hyde
from .llm import QueryLlm
from .protocol import (
    CondenseInput,
    CondenseResult,
    DecomposeInput,
    DecomposeResult,
    ExpandInput,
    ExpandResult,
    HistoryTurn,
    HydeInput,
    HydeResult,
    NativeTransformSkip,
    PostCheckLimits,
    PostCheckSkip,
    PostCheckSkipReason,
    RequiredTerm,
    TranslateInput,
    TranslateResult,
    TranslateSkip,
    TranslateSkipReason,
)
from .translate import translate

T = TypeVar("T")

GroupTransform = Literal["condense", "expand", "hyde", "decompose", "translate"]
GROUP_TRANSFORMS: tuple[GroupTransform, ...] = ("condense", "expand", "hyde", "decompose", "translate")
PARALLEL_TRANSFORMS: tuple[GroupTransform, ...] = ("expand", "hyde", "decompose", "translate")
PLAN_NAME: dict[GroupTransform, SkippableTransform] = {
    "condense": "condense_history",
    "expand": "expand",
    "hyde": "hyde",
    "decompose": "decompose",
    "translate": "translate",
}
# D-27 mechanism, A-12 number (eval/decisions/06-query-timeouts.md): the parallel group never runs longer than this
# (GROUP_DEADLINE_CAP_MS in deadline.ts).
GROUP_DEADLINE_CAP_MS = 2000
MAX_PLAN_VARIANTS = 8
MAX_PLAN_SUB_QUESTIONS = 4
HISTORY_WINDOW_TURNS = 6
_FALLBACK_REASONS = frozenset({"timeout", "error", "aborted", "protected_token_lost"})
_TRANSLATE_POST_CHECK_REASONS = frozenset({"protected_token_lost", "length", "empty", "cap", "glossary_term_lost"})


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class TransformBudgets(_Model):
    """Per-transform stage timeouts in ms from the request profile (PROFILE_STAGE_DEFAULTS); None runs without one."""

    condense: int | None = Field(default=None, ge=1)
    expand: int | None = Field(default=None, ge=1)
    hyde: int | None = Field(default=None, ge=1)
    decompose: int | None = Field(default=None, ge=1)
    translate: int | None = Field(default=None, ge=1)


class GroupDeadline(_Model):
    """`groupDeadlineMs` inputs (chat and embed only): min(GROUP_DEADLINE_CAP_MS, budget - cache timeout - elapsed), then QueryParams.group_deadline_ms."""

    query_budget_ms: int = Field(ge=0)
    cache_timeout_ms: int = Field(default=0, ge=0)
    # Time TS spent since the gate started, before it handed the request over.
    elapsed_before_ms: int = Field(default=0, ge=0)
    group_deadline_ms: int = Field(default=GROUP_DEADLINE_CAP_MS, ge=0)


class StandaloneInputs(_Model):
    """TS-computed inputs that depend on the standalone query (D-34)."""

    required_terms: list[RequiredTerm] | None = None
    hyde_terminology_addendum: str = ""


StandaloneInputsProvider = Callable[[str], Awaitable[StandaloneInputs]]


async def no_standalone_inputs(_standalone: str) -> StandaloneInputs:
    return StandaloneInputs()


class TransformGroupRequest(_Model):
    query: str = Field(min_length=1, max_length=4000)
    history: list[HistoryTurn] = Field(default_factory=list)
    gate: RewriteGateResult
    # The router's transforms for this request (route.transforms), condense included when routed.
    routed: list[GroupTransform] = Field(default_factory=list)
    # Routed transforms whose stage is disabled for the request (recorded `disabled`, never a skip).
    disabled: list[GroupTransform] = Field(default_factory=list)
    framework: QueryFramework = "llamaindex"
    limits: PostCheckLimits | None = None
    max_llm_variants: int = Field(default=2, ge=0)
    max_translations: int | None = Field(default=None, ge=0)
    budgets: TransformBudgets = Field(default_factory=TransformBudgets)
    group_deadline: GroupDeadline | None = None
    condense_terminology_addendum: str = ""
    translate_targets_by_source: dict[Lang, list[Lang]] = Field(default_factory=dict)
    enabled_languages: list[Lang] = Field(default_factory=list)
    history_fallback: bool = False
    previous_standalone: str | None = None
    # Skips TS recorded before the group (translate `disabled_for_profile` or a failed KB-share read).
    skipped_before: list[SkippedTransform] = Field(default_factory=list)
    date_range: DateRange | None = None


TransformStatus = Literal["ok", "skipped", "disabled", "aborted"]
TransformRecordReason = Literal["timeout", "failed", "disabled", "aborted"]


class TransformStageRecord(_Model):
    """One stage record per transform that the request routed: status and reason only, never text."""

    name: GroupTransform
    status: TransformStatus
    reason: TransformRecordReason | None = None
    started_ms: float
    ended_ms: float
    detail: str | None = None


class TransformGroupResult(_Model):
    plan: QueryPlan
    standalone: str
    condensed: str | None
    condense_ok: bool
    answer_language: Lang | None
    records: list[TransformStageRecord]
    expand: ExpandResult | None = None
    hyde: HydeResult | None = None
    decompose: DecomposeResult | None = None
    translate: TranslateResult | None = None


@dataclass(frozen=True)
class _Ran(Generic[T]):
    value: T


@dataclass(frozen=True)
class _NotRan:
    reason: Literal["disabled", "timeout", "failed"]


class _CallFailed(Exception):
    """A result that reports a failed model call: the stage is recorded skipped, not ok (TransformCallFailed in TS)."""


@dataclass
class _Clock:
    started: float

    def now_ms(self) -> float:
        return (time.perf_counter() - self.started) * 1000.0


async def _run_transform(
    name: GroupTransform,
    request: TransformGroupRequest,
    records: dict[GroupTransform, TransformStageRecord],
    clock: _Clock,
    fn: Callable[[], Awaitable[T]],
    *,
    deadline_at: float | None,
    failed: Callable[[T], bool] | None = None,
    detail: Callable[[T], str | None] | None = None,
) -> _Ran[T] | _NotRan:
    """`runTransform`: one transform as its own stage, with the TS record semantics (ok, skipped timeout|failed, aborted)."""
    if name in request.disabled:
        at = clock.now_ms()
        records[name] = TransformStageRecord(name=name, status="disabled", reason="disabled", started_ms=at, ended_ms=at)
        return _NotRan("disabled")
    started = clock.now_ms()
    budget = getattr(request.budgets, name)
    loop = asyncio.get_running_loop()
    ends = [at for at in (loop.time() + budget / 1000 if budget is not None else None, deadline_at) if at is not None]
    scope = asyncio.timeout_at(min(ends) if ends else None)
    try:
        async with scope:
            value = await fn()
        if failed is not None and failed(value):
            raise _CallFailed()
    except asyncio.CancelledError:
        records[name] = TransformStageRecord(name=name, status="aborted", reason="aborted", started_ms=started, ended_ms=clock.now_ms())
        raise
    except Exception:
        reason: Literal["timeout", "failed"] = "timeout" if scope.expired() else "failed"
        records[name] = TransformStageRecord(name=name, status="skipped", reason=reason, started_ms=started, ended_ms=clock.now_ms())
        return _NotRan(reason)
    records[name] = TransformStageRecord(
        name=name, status="ok", started_ms=started, ended_ms=clock.now_ms(), detail=detail(value) if detail is not None else None
    )
    return _Ran(value)


def _call_failed(skipped: list[Any]) -> bool:
    return any(isinstance(entry, NativeTransformSkip) for entry in skipped)


def _post_check_reason(reason: PostCheckSkipReason) -> SkipReason:
    return "error" if reason == "empty" else reason


def _translate_skip_reason(reason: TranslateSkipReason) -> SkipReason:
    if reason in ("protected_token_lost", "length", "cap", "glossary_term_lost"):
        return reason  # type: ignore[return-value]
    if reason == "aborted":
        return "timeout"
    return "error"


def usable_history(history: list[HistoryTurn]) -> list[HistoryTurn]:
    return [turn for turn in history if len(js_trim(turn.content)) > 0]


def previous_user_turn(history: list[HistoryTurn]) -> str | None:
    for turn in reversed(history):
        if turn.role == "user" and js_trim(turn.content):
            return turn.content
    return None


def _js_trim_end(text: str) -> str:
    return text.rstrip(JS_WHITESPACE)


def build_history_fallback(
    gate: RewriteGateResult,
    skipped: list[SkippedTransform],
    previous_standalone: str | None,
    previous_user_text: str | None,
    follow_up: str,
    limits: PostCheckLimits,
) -> str | None:
    """`buildHistoryFallbackVariant` (D-22, D-23): previous standalone (or user turn) + newline + follow-up, when condense was skipped."""
    if "condense_history" not in gate.transforms:
        return None
    if not any(entry.transform == "condense_history" and entry.reason in _FALLBACK_REASONS for entry in skipped):
        return None
    follow = js_trim(follow_up)
    previous = js_trim(previous_standalone or "") or js_trim(previous_user_text or "") or ""
    if not follow or not previous or normalize_for_compare(previous) == normalize_for_compare(follow):
        return None
    room = limits.variant_max_chars - len(follow) - 1
    if room < 1:
        return None
    head = previous if len(previous) <= room else _js_trim_end(previous[:room])
    return f"{head}\n{follow}" if head else None


def reported_query_language(reports: list[str | None], enabled: list[Lang]) -> Lang | None:
    for report in reports:
        for language in enabled:
            if language == report:
                return language
    return None


def _variant_key(text: str) -> str:
    return normalize_for_compare(text)


def build_query_plan(
    *,
    original: str,
    gate: RewriteGateResult,
    framework: QueryFramework,
    condensed: str | None,
    history_fallback: str | None,
    skipped: list[SkippedTransform],
    date_range: DateRange | None,
    translated: list[tuple[str, Lang]],
    expanded: list[str],
    hyde: tuple[str, bool] | None,
    sub_questions: list[str],
    decompose: DecomposeResult | None,
) -> QueryPlan:
    """`buildQueryPlan` (D-03): original first, then condensed, history fallback, translations, expansions, HyDE, sub-questions."""
    kept_condensed = condensed if condensed and condensed != original else None
    variants = [QueryVariantOut(text=original, language=gate.lang, kind="original", protected_ok=True)]
    if kept_condensed:
        variants.append(QueryVariantOut(text=kept_condensed, language=gate.lang, kind="condensed", protected_ok=True))
    seen = {_variant_key(variant.text) for variant in variants}

    def add(text: str, language: Lang, kind: Any, protected_ok: bool = True, index: int | None = None) -> None:
        key = _variant_key(text)
        if key == "" or key in seen or len(variants) >= MAX_PLAN_VARIANTS:
            return
        seen.add(key)
        variants.append(QueryVariantOut(text=text, language=language, kind=kind, sub_question_index=index, protected_ok=protected_ok))

    if history_fallback:
        add(history_fallback, gate.lang, "history_fallback")
    for text, language in translated:
        add(text, language, "translated")
    for text in expanded:
        add(text, gate.lang, "expanded")
    if hyde is not None:
        add(hyde[0], gate.lang, "hyde", hyde[1])
    subs = sub_questions[:MAX_PLAN_SUB_QUESTIONS]
    for index, text in enumerate(subs):
        add(text, gate.lang, "sub_question", True, index)
    extra: dict[str, Any] = {}
    if decompose is not None and decompose.completeness is not None:
        extra["completeness"] = decompose.completeness
    if decompose is not None and decompose.filter_trace is not None:
        extra["filter_trace"] = decompose.filter_trace[: len(subs)]
    return QueryPlan(
        original=original,
        standalone=kept_condensed or original,
        language=gate.lang,
        gate=gate,
        date_range=date_range,
        variants=variants,
        sub_questions=list(subs),
        skipped=list(skipped),
        framework=framework,
        **extra,
    )


def _deadline_at(request: TransformGroupRequest, clock: _Clock) -> float | None:
    deadline = request.group_deadline
    if deadline is None:
        return None
    remaining = deadline.query_budget_ms - deadline.cache_timeout_ms - (deadline.elapsed_before_ms + clock.now_ms())
    group_ms = 0 if not math.isfinite(remaining) or remaining <= 0 else math.floor(min(GROUP_DEADLINE_CAP_MS, remaining))
    return asyncio.get_running_loop().time() + min(group_ms, deadline.group_deadline_ms) / 1000


class NativeQueryTransformer:
    """The five native transforms behind the `QueryTransformer` protocol, on one `QueryLlm` (the shared fake in every test)."""

    framework: QueryFramework = "llamaindex"

    def __init__(self, llm: QueryLlm) -> None:
        self._llm = llm

    async def condense(self, input: CondenseInput) -> CondenseResult:
        return await condense(input, self._llm)

    async def expand(self, input: ExpandInput) -> ExpandResult:
        return await expand(input, self._llm)

    async def hyde(self, input: HydeInput) -> HydeResult:
        return await hyde(input, self._llm)

    async def decompose(self, input: DecomposeInput) -> DecomposeResult:
        return await decompose(input, self._llm)

    async def translate(self, input: TranslateInput) -> TranslateResult:
        return await translate(input, self._llm)


async def run_transform_group(
    request: TransformGroupRequest,
    transformer: NativeQueryTransformer,
    standalone_inputs: StandaloneInputsProvider = no_standalone_inputs,
) -> TransformGroupResult:
    """Condense first, then the four rewrites concurrently; the plan, results and records in the fixed TS order."""
    clock = _Clock(time.perf_counter())
    records: dict[GroupTransform, TransformStageRecord] = {}
    skipped: list[SkippedTransform] = []

    def skip(transform: SkippableTransform, reason: SkipReason) -> None:
        if not any(entry.transform == transform and entry.reason == reason for entry in skipped):
            skipped.append(SkippedTransform(transform=transform, reason=reason))

    for entry in request.skipped_before:
        skip(entry.transform, entry.reason)
    gate = request.gate
    limits = request.limits
    history = usable_history(request.history)
    routed = set(request.routed)

    condensed: str | None = None
    condense_ok = False
    condense_language: str | None = None
    if "condense" in routed:

        def condense_detail(value: CondenseResult) -> str | None:
            return f"discarded={value.skip.reason}" if value.skip else "pass_through" if value.pass_through else None

        outcome = await _run_transform(
            "condense",
            request,
            records,
            clock,
            lambda: transformer.condense(
                CondenseInput(
                    query=request.query,
                    language=gate.lang,
                    protected_tokens=gate.protected_tokens,
                    history=history,
                    terminology_addendum=request.condense_terminology_addendum,
                    limits=limits,
                )
            ),
            deadline_at=None,
            detail=condense_detail,
        )
        if isinstance(outcome, _Ran):
            if outcome.value.skip is not None:
                skip("condense_history", _post_check_reason(outcome.value.skip.reason))
            else:
                condense_ok = True
                condense_language = outcome.value.reported_language
                if not outcome.value.pass_through:
                    condensed = outcome.value.standalone
        elif outcome.reason != "disabled":
            skip("condense_history", "timeout" if outcome.reason == "timeout" else "error")
    standalone = condensed if condensed is not None else request.query

    history_fallback = (
        build_history_fallback(
            gate, skipped, request.previous_standalone, previous_user_turn(history), request.query, limits or PostCheckLimits()
        )
        if request.history_fallback
        else None
    )

    deadline_at = _deadline_at(request, clock)
    run_hyde = "hyde" in routed and request.max_llm_variants - (1 if condensed else 0) >= 1
    if "hyde" in routed and not run_hyde:
        skip("hyde", "cap")
    expand_items = max(0, request.max_llm_variants - (1 if condensed is not None else 0) - (1 if run_hyde else 0))
    run_expand = "expand" in routed and expand_items > 0
    if "expand" in routed and not run_expand:
        skip("expand", "cap")

    condense_reported = reported_query_language([condense_language], request.enabled_languages)
    translate_source: Lang = condense_reported or gate.lang
    run_translate = "translate" in routed
    translate_targets = request.translate_targets_by_source.get(translate_source, []) if run_translate else []
    translate_skips: list[TranslateSkip] = []
    translate_reported: list[Lang] = []
    base: dict[str, Any] = {"query": standalone, "language": gate.lang, "protected_tokens": gate.protected_tokens, "limits": limits}

    async def run_expand_call() -> ExpandResult:
        return await transformer.expand(ExpandInput(**base, max_items=expand_items))

    async def run_hyde_call() -> HydeResult:
        inputs = await standalone_inputs(standalone)
        return await transformer.hyde(HydeInput(**base, terminology_addendum=inputs.hyde_terminology_addendum))

    async def run_decompose_call() -> DecomposeResult:
        inputs = await standalone_inputs(standalone)
        return await transformer.decompose(DecomposeInput(**base, required_terms=inputs.required_terms))

    async def run_translate_call() -> TranslateResult:
        """`queryLayerTranslator.translate`: no targets translates nothing; every target failed in the call is a failed stage."""
        if not translate_targets:
            return TranslateResult(variants=[], skipped=[])
        result = await transformer.translate(
            TranslateInput(
                query=standalone,
                language=translate_source,
                targets=translate_targets,
                protected_tokens=gate.protected_tokens,
                max_items=request.max_translations,
                limits=limits,
            )
        )
        translate_skips.extend(result.skipped)
        if result.source_language is not None:
            translate_reported.append(result.source_language)
        if not result.variants and any(entry.reason not in _TRANSLATE_POST_CHECK_REASONS for entry in result.skipped):
            raise _CallFailed()
        return result

    def translate_detail(value: TranslateResult) -> str:
        if not translate_targets:
            return "no_targets"
        return f"targets={','.join(translate_targets)} variants={len(value.variants)}"

    def tasks() -> list[Awaitable[Any]]:
        async def nothing() -> None:
            return None

        def failed(value: Any) -> bool:
            return _call_failed(value.skipped)

        return [
            _run_transform("expand", request, records, clock, run_expand_call, deadline_at=deadline_at, failed=failed)
            if run_expand
            else nothing(),
            _run_transform("hyde", request, records, clock, run_hyde_call, deadline_at=deadline_at, failed=failed)
            if run_hyde
            else nothing(),
            _run_transform(
                "decompose",
                request,
                records,
                clock,
                run_decompose_call,
                deadline_at=deadline_at,
                failed=failed,
                detail=lambda value: "not_compound" if value.not_compound else None,
            )
            if "decompose" in routed
            else nothing(),
            _run_transform("translate", request, records, clock, run_translate_call, deadline_at=deadline_at, detail=translate_detail)
            if run_translate
            else nothing(),
        ]

    settled = await asyncio.gather(*tasks(), return_exceptions=True)
    for outcome in settled:
        if isinstance(outcome, BaseException):
            raise outcome
    expand_outcome, hyde_outcome, decompose_outcome, translate_outcome = settled

    def recorded(name: GroupTransform, outcome: Any) -> Any:
        if outcome is None:
            return None
        if isinstance(outcome, _NotRan):
            if outcome.reason != "disabled":
                skip(PLAN_NAME[name], "timeout" if outcome.reason == "timeout" else "error")
            return None
        for entry in outcome.value.skipped:
            if isinstance(entry, PostCheckSkip):
                skip(PLAN_NAME[name], _post_check_reason(entry.reason))
        return outcome.value

    expanded: ExpandResult | None = recorded("expand", expand_outcome)
    hypothetical: HydeResult | None = recorded("hyde", hyde_outcome)
    sub_questions: DecomposeResult | None = recorded("decompose", decompose_outcome)
    translation: TranslateResult | None = None
    if isinstance(translate_outcome, _NotRan) and translate_outcome.reason != "disabled":
        skip("translate", "timeout" if translate_outcome.reason == "timeout" else "error")
    if isinstance(translate_outcome, _Ran):
        translation = translate_outcome.value
        for entry in translate_skips:
            skip("translate", _translate_skip_reason(entry.reason))

    answer_language = condense_reported or (
        reported_query_language(list(translate_reported[:1]), request.enabled_languages) if translation is not None else None
    )
    built = build_query_plan(
        original=request.query,
        gate=gate,
        framework=request.framework,
        condensed=condensed,
        history_fallback=history_fallback,
        skipped=skipped,
        date_range=request.date_range,
        translated=[(variant.text, variant.language) for variant in translation.variants] if translation is not None else [],
        expanded=[variant.text for variant in expanded.variants] if expanded is not None else [],
        hyde=(hypothetical.variant.text, hypothetical.variant.protected_ok) if hypothetical is not None and hypothetical.variant else None,
        sub_questions=[variant.text for variant in sub_questions.variants] if sub_questions is not None else [],
        decompose=sub_questions,
    )
    plan = built.model_copy(update={"language": answer_language}) if answer_language and answer_language != built.language else built
    return TransformGroupResult(
        plan=plan,
        standalone=standalone,
        condensed=condensed,
        condense_ok=condense_ok,
        answer_language=answer_language,
        records=[records[name] for name in GROUP_TRANSFORMS if name in records],
        expand=expanded,
        hyde=hypothetical,
        decompose=sub_questions,
        translate=translation,
    )


__all__ = [
    "GroupDeadline",
    "NativeQueryTransformer",
    "StandaloneInputs",
    "StandaloneInputsProvider",
    "TransformBudgets",
    "TransformGroupRequest",
    "TransformGroupResult",
    "TransformStageRecord",
    "build_history_fallback",
    "build_query_plan",
    "run_transform_group",
]
