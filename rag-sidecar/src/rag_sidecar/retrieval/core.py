"""run_core: the search, fuse and dedupe stages of runSearchStages for a core request (D-31), asyncio end to end (D-04)."""

from __future__ import annotations

import asyncio
import time
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any, cast

from rag_sidecar.retrieval.args import UnsupportedArgumentError, build_hybrid_args
from rag_sidecar.retrieval.fusion import (
    DedupeResult,
    FusedHit,
    Legs,
    dedupe_and_cap,
    fuse_round,
    slice_cap,
    split_legs,
)
from rag_sidecar.retrieval.models import (
    CoreRequest,
    CoreResult,
    FilterRetry,
    FusedHitOut,
    HybridRow,
    StageRecord,
)
from rag_sidecar.retrieval.rpc_client import RetrievalRpcClient
from rag_sidecar.retrieval.stages import SKIPPED, run_stage

HYBRID_SEARCH = "hybrid_search_chunks"

Rpc = Callable[[str, dict[str, Any]], Awaitable[list[dict[str, Any]]]]


async def _search_variant(args: dict[str, Any], rpc: Rpc) -> Legs:
    rows = await rpc(HYBRID_SEARCH, args)
    return split_legs([HybridRow.model_validate(row) for row in rows])


@dataclass(frozen=True)
class _Round:
    """The search stage's value: the final legs per variant (index order) and the retry entries (None without a retry)."""

    legs: list[Legs]
    filter_retries: list[FilterRetry] | None


def _check_indexes(request: CoreRequest) -> None:
    """What JSON Schema cannot say: unique variant indexes, and tracking indexes that name a variant. Nothing is sent otherwise."""
    indexes = [variant.index for variant in request.variants]
    if len(set(indexes)) != len(indexes):
        raise UnsupportedArgumentError("variant_index_duplicate")
    tracking = request.tracking
    if tracking is None:
        return
    named = [tracking.standalone_index] if tracking.standalone_index is not None else []
    if any(index not in indexes for index in [*named, *tracking.translated_indexes]):
        raise UnsupportedArgumentError("tracking_index_unknown")


def _search_counts(legs_by_variant: list[Legs]) -> dict[str, int]:
    return {
        "dense": sum(len(legs.dense) for legs in legs_by_variant),
        "lexical": sum(len(legs.lexical) for legs in legs_by_variant),
    }


async def run_core(request: CoreRequest, client: RetrievalRpcClient) -> CoreResult:
    """Raises UnsupportedArgumentError before any stage (a contract refusal, no RPC sent) and StageFailed for search or fuse."""
    started_at = time.perf_counter()
    records: list[StageRecord] = []

    _check_indexes(request)
    variants = sorted(request.variants, key=lambda variant: variant.index)
    args_by_variant = [build_hybrid_args(request.tenant_key, variant, request.access, request.scan) for variant in variants]
    # A retry searches the shared filters with the same tenant, access, vector, tokens and limits; built here so an unsupported
    # argument is refused before anything is sent.
    retry_args = [
        build_hybrid_args(request.tenant_key, variant.model_copy(update={"filters": variant.retry.filters}), request.access, request.scan)
        if variant.retry is not None
        else None
        for variant in variants
    ]
    sent = 0

    async def rpc(fn: str, args: dict[str, Any]) -> list[dict[str, Any]]:
        # The calls this request sent; the shared client serves other requests too, so its own counter is not used.
        nonlocal sent
        sent += 1
        return await client.rpc(fn, args)

    async def search() -> _Round:
        # D-04: the variants' RPC calls run concurrently; gather keeps the variant-index order whatever the completion order.
        legs = list(await asyncio.gather(*(_search_variant(args, rpc) for args in args_by_variant)))
        if all(args is None for args in retry_args):
            return _Round(legs=legs, filter_retries=None)
        # runRound: in variant order, an empty filtered first search is retried once with the shared filters while the budget
        # allows; the retries then run concurrently and replace the first search's legs.
        entries: list[dict[str, Any]] = []
        budget = request.filter_retry_budget
        pending: list[int] = []
        for position, variant in enumerate(variants):
            if variant.retry is None:
                continue
            entry = {"sub_question_index": variant.retry.sub_question_index, "retried": False, "retry_skipped_cap": False}
            entries.append(entry)
            first = legs[position]
            if len(first.dense) + len(first.lexical) > 0:
                continue
            if budget <= 0:
                entry["retry_skipped_cap"] = True
                continue
            budget -= 1
            entry["retried"] = True
            pending.append(position)
        retried = await asyncio.gather(*(_search_variant(cast(dict[str, Any], retry_args[position]), rpc) for position in pending))
        for position, replaced in zip(pending, retried, strict=True):
            legs[position] = replaced
        return _Round(legs=legs, filter_retries=[FilterRetry.model_validate(entry) for entry in entries])

    searched = cast(
        _Round,
        await run_stage(
            "search",
            request.timeouts_ms.search,
            search,
            records,
            on_fail="throw",
            started_at=started_at,
            candidates_out=lambda value: sum(_search_counts(value.legs).values()),
            counts=lambda value: _search_counts(value.legs),
        ),
    )
    legs_by_variant = searched.legs

    async def fuse() -> list[FusedHit]:
        rounds = [(variant.index, legs, variant.dense_factor) for variant, legs in zip(variants, legs_by_variant, strict=True)]
        return fuse_round(rounds, request.params, request.tracking)

    fused = cast(
        list[FusedHit],
        await run_stage(
            "fuse",
            request.timeouts_ms.fuse,
            fuse,
            records,
            on_fail="throw",
            started_at=started_at,
            candidates_out=len,
        ),
    )

    async def dedupe() -> DedupeResult:
        return dedupe_and_cap(fused, by_parent=request.params.dedupe_by_parent, cap=request.params.rerank_input_cap)

    deduped = await run_stage(
        "dedupe",
        request.timeouts_ms.dedupe,
        dedupe,
        records,
        on_fail="skip",
        started_at=started_at,
        candidates_in=len(fused),
        candidates_out=lambda value: len(value.hits),
        counts=lambda value: value.counts.model_dump(),
    )
    capped = slice_cap(fused, request.params.rerank_input_cap) if deduped is SKIPPED else cast(DedupeResult, deduped)

    return CoreResult(
        contract_version=1,
        # The payload's id is echoed; a body of plans 08-01 to 08-06 carries none and gets a fresh one.
        request_id=request.request_id if request.request_id is not None else uuid.uuid4().hex,
        fused_hits=[
            FusedHitOut(
                hit=row.hit,
                score=row.score,
                ranks=dict(row.ranks),
                standalone_similarity=row.standalone_similarity,
                translated_similarity=row.translated_similarity,
            )
            for row in capped.hits
        ],
        dedupe_counts=capped.counts,
        dense_modes=[legs.dense_mode for legs in legs_by_variant],
        stages=records,
        rpc_calls=sent,
        filter_retries=searched.filter_retries,
    )
