"""PYR-03, D-19: the Python `QueryTransformer` contract, mirroring `QueryTransformer` in src/lib/rag/query/transformer.ts.

The five operations take the TS input fields (snake_case, no AbortSignal and no deps) plus what TS computes and sends under the
owner's `ts-computes` decision (D-34): the gate's language and protected tokens, the glossary source terms, the rendered
terminology and glossary lines, and the time budget. Python never runs the gate, the protected-token scan or a glossary read.
"""

from __future__ import annotations

from typing import Literal, Protocol

from pydantic import BaseModel, ConfigDict, Field

from rag_sidecar.contracts.query import CompletenessResult, Lang, SubQuestionFilterTrace

CheckedKind = Literal["condense", "expand", "translate", "decompose", "hyde"]
# `language_mismatch`, `duplicate` and `single` (A-13) are internal: TS turns them into stage counts, never query_plan.skipped.
PostCheckSkipReason = Literal["protected_token_lost", "length", "empty", "cap", "error", "language_mismatch", "duplicate", "single"]
NativeTransform = Literal["expand", "hyde", "decompose"]
TranslateSkipReason = Literal[
    "protected_token_lost", "length", "empty", "cap", "error", "glossary_term_lost", "invalid_output", "unavailable", "aborted"
]
RequiredTermClass = Literal["protected", "period", "scope", "entity"]


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class PostCheckLimits(_Model):
    """QueryParams `variant_max_chars`, `variant_max_ratio`, `max_sub_questions` (DEFAULT_POST_CHECK_LIMITS in post-checks.ts).

    The bounds follow the QueryParams contract: `max_sub_questions` 0 is allowed, and decompose then keeps no sub-question.
    """

    variant_max_chars: int = Field(default=500, ge=1)
    variant_max_ratio: float = Field(default=4, gt=0)
    max_sub_questions: int = Field(default=4, ge=0)


DEFAULT_POST_CHECK_LIMITS = PostCheckLimits()


class HistoryTurn(_Model):
    role: Literal["user", "assistant"]
    content: str


class PostCheckSkip(_Model):
    """A discarded output: the transform and the reason only, never query text."""

    kind: CheckedKind
    reason: PostCheckSkipReason
    index: int | None = Field(default=None, ge=0)
    count: int | None = Field(default=None, ge=0)


class NativeTransformSkip(_Model):
    transform: NativeTransform
    reason: Literal["error"]


class _TransformInput(_Model):
    query: str
    language: Lang
    protected_tokens: list[str] = Field(default_factory=list)
    limits: PostCheckLimits | None = None
    budget_ms: int | None = Field(default=None, ge=1)


class CondenseInput(_TransformInput):
    history: list[HistoryTurn] = Field(default_factory=list)
    glossary_protected: list[str] = Field(default_factory=list)
    terminology_addendum: str = ""


class ExpandInput(_TransformInput):
    max_items: int = Field(ge=0)
    glossary_protected: list[str] = Field(default_factory=list)


class HydeInput(_TransformInput):
    terminology_addendum: str = ""


class RequiredTerm(_Model):
    cls: RequiredTermClass
    surface: str
    forms: list[str]
    verbatim: bool


class DecomposeInput(_TransformInput):
    glossary_protected: list[str] = Field(default_factory=list)
    required_terms: list[RequiredTerm] | None = None
    subq_filter_addendum: str = ""


class TranslateInput(_TransformInput):
    targets: list[Lang]
    max_items: int | None = Field(default=None, ge=0)
    glossary_lines: list[str] = Field(default_factory=list)


class CondenseResult(_Model):
    """The standalone query: the rewrite when it passed the D-15 checks, otherwise the original."""

    standalone: str
    pass_through: bool
    skip: PostCheckSkip | None
    reported_language: Lang | None = None


class ExpandedVariant(_Model):
    text: str
    language: Lang
    kind: Literal["expanded"] = "expanded"
    legs: Literal["both"] = "both"
    protected_ok: Literal[True] = True


class ExpandResult(_Model):
    variants: list[ExpandedVariant]
    skipped: list[PostCheckSkip | NativeTransformSkip]


class HydeVariant(_Model):
    text: str
    language: Lang
    kind: Literal["hyde"] = "hyde"
    legs: Literal["dense"] = "dense"
    protected_ok: bool


class HydeResult(_Model):
    variant: HydeVariant | None
    truncated: bool
    skipped: list[PostCheckSkip | NativeTransformSkip]


class SubQuestionVariant(_Model):
    text: str
    language: Lang
    kind: Literal["sub_question"] = "sub_question"
    legs: Literal["both"] = "both"
    protected_ok: Literal[True] = True
    sub_question_index: int = Field(ge=0)


class DecomposeResult(_Model):
    variants: list[SubQuestionVariant]
    not_compound: bool
    skipped: list[PostCheckSkip | NativeTransformSkip]
    completeness: CompletenessResult | None = None
    # P-18: with the sub-question filter switch off, one `stripped_switch_off` entry per variant when the output carried a filter.
    filter_trace: list[SubQuestionFilterTrace] | None = None


class TranslateSkip(_Model):
    kind: Literal["translate"] = "translate"
    target: Lang
    reason: TranslateSkipReason


class TranslatedVariant(_Model):
    kind: Literal["translated"] = "translated"
    language: Lang
    text: str


class TranslateResult(_Model):
    variants: list[TranslatedVariant]
    skipped: list[TranslateSkip]
    source_language: Lang | None = None


class UnsupportedTransformInput(ValueError):
    """An input this port does not serve yet: the sub-question filter context or translation-glossary lines (switches off by default)."""


class QueryTransformer(Protocol):
    """D-02, D-19: the one transform seam. Scheduling, timeouts of the group, skip records and the trace stay with the caller (D-01)."""

    async def condense(self, input: CondenseInput) -> CondenseResult: ...

    async def expand(self, input: ExpandInput) -> ExpandResult: ...

    async def hyde(self, input: HydeInput) -> HydeResult: ...

    async def decompose(self, input: DecomposeInput) -> DecomposeResult: ...

    async def translate(self, input: TranslateInput) -> TranslateResult: ...
