"""PYR-03, D-04, D-19: the eval worker's transform wire (plan 08-15). Bodies and replies of `POST /v1/eval/query/condense` and
`POST /v1/eval/query/group`, and the two runners behind them.

The TS adapter (src/lib/rag/query/python-transformer.ts) keeps the TS `QueryTransformer` contract: condense is one call, and each
parallel transform is its own one-transform group call (stage-3 WR-03), so every transform settles and times out on its own as it does
natively; the worker serves those calls concurrently. A group call may carry up to four transforms, run here concurrently
(`asyncio.gather`). Each transform
answers its own result or the error the TS transform would throw: a `QueryLlmError` keeps its kind, an input this port does not
serve (`UnsupportedTransformInput`) is `unsupported`. Any other exception is not mapped: it fails the call, so a bug never turns into
a skip. Nothing here logs or echoes query text.
"""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .group import NativeQueryTransformer
from .llm import QueryLlmError, QueryLlmTransform
from .protocol import (
    CondenseInput,
    CondenseResult,
    DecomposeInput,
    DecomposeResult,
    ExpandInput,
    ExpandResult,
    HydeInput,
    HydeResult,
    TranslateInput,
    TranslateResult,
    UnsupportedTransformInput,
)

TransformErrorKind = Literal["unavailable", "aborted", "invalid_output", "error", "unsupported"]
PARALLEL_WIRE_TRANSFORMS: tuple[Literal["expand", "hyde", "decompose", "translate"], ...] = ("expand", "hyde", "decompose", "translate")


class _Wire(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class TransformError(_Wire):
    """The transform and the kind only: never the prompt, the output or provider text."""

    transform: QueryLlmTransform
    kind: TransformErrorKind


class TransformFailed(_Wire):
    outcome: Literal["error"] = "error"
    error: TransformError


class CondenseOk(_Wire):
    outcome: Literal["result"] = "result"
    result: CondenseResult


class ExpandOk(_Wire):
    outcome: Literal["result"] = "result"
    result: ExpandResult


class HydeOk(_Wire):
    outcome: Literal["result"] = "result"
    result: HydeResult


class DecomposeOk(_Wire):
    outcome: Literal["result"] = "result"
    result: DecomposeResult


class TranslateOk(_Wire):
    outcome: Literal["result"] = "result"
    result: TranslateResult


CondenseOutcome = Annotated[CondenseOk | TransformFailed, Field(discriminator="outcome")]
ExpandOutcome = Annotated[ExpandOk | TransformFailed, Field(discriminator="outcome")]
HydeOutcome = Annotated[HydeOk | TransformFailed, Field(discriminator="outcome")]
DecomposeOutcome = Annotated[DecomposeOk | TransformFailed, Field(discriminator="outcome")]
TranslateOutcome = Annotated[TranslateOk | TransformFailed, Field(discriminator="outcome")]


class CondenseReply(_Wire):
    condense: CondenseOutcome


class TransformGroupCall(_Wire):
    """The parallel transforms one request called; at least one. Each input is the TS input with what TS computed (D-34)."""

    expand: ExpandInput | None = None
    hyde: HydeInput | None = None
    decompose: DecomposeInput | None = None
    translate: TranslateInput | None = None

    @model_validator(mode="after")
    def _at_least_one(self) -> TransformGroupCall:
        if all(getattr(self, name) is None for name in PARALLEL_WIRE_TRANSFORMS):
            raise ValueError("empty_group")
        return self


class TransformGroupReply(_Wire):
    """One outcome per transform the call carried, and none for the others."""

    expand: ExpandOutcome | None = None
    hyde: HydeOutcome | None = None
    decompose: DecomposeOutcome | None = None
    translate: TranslateOutcome | None = None

    def to_wire(self) -> dict[str, Any]:
        """The JSON body: a key per transform the call carried (a result's own null fields are kept)."""
        return {name: outcome.model_dump(mode="json") for name in PARALLEL_WIRE_TRANSFORMS if (outcome := getattr(self, name)) is not None}


async def _outcome[R: BaseModel](transform: QueryLlmTransform, call: Awaitable[R]) -> R | TransformFailed:
    try:
        return await call
    except QueryLlmError as error:
        return TransformFailed(error=TransformError(transform=transform, kind=error.kind))
    except UnsupportedTransformInput:
        return TransformFailed(error=TransformError(transform=transform, kind="unsupported"))


async def run_condense_call(body: CondenseInput, transformer: NativeQueryTransformer) -> CondenseReply:
    outcome = await _outcome("condense", transformer.condense(body))
    return CondenseReply(condense=CondenseOk(result=outcome) if isinstance(outcome, CondenseResult) else outcome)


_OK: dict[str, type[_Wire]] = {"expand": ExpandOk, "hyde": HydeOk, "decompose": DecomposeOk, "translate": TranslateOk}


async def run_group_call(body: TransformGroupCall, transformer: NativeQueryTransformer) -> TransformGroupReply:
    """D-04: the transforms of the call run concurrently; an unmapped exception of any of them fails the whole call."""
    names: list[Literal["expand", "hyde", "decompose", "translate"]] = []
    calls: list[Awaitable[Any]] = []
    for name in PARALLEL_WIRE_TRANSFORMS:
        input = getattr(body, name)
        if input is None:
            continue
        names.append(name)
        calls.append(_outcome(name, getattr(transformer, name)(input)))
    settled = await asyncio.gather(*calls, return_exceptions=True)
    for outcome in settled:
        if isinstance(outcome, BaseException):
            raise outcome
    reply: dict[str, Any] = {}
    for name, outcome in zip(names, settled, strict=True):
        reply[name] = outcome if isinstance(outcome, TransformFailed) else _OK[name](result=outcome)
    return TransformGroupReply(**reply)


__all__ = [
    "CondenseReply",
    "TransformError",
    "TransformFailed",
    "TransformGroupCall",
    "TransformGroupReply",
    "run_condense_call",
    "run_group_call",
]
