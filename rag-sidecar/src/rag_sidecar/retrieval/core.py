"""run_core: the search, fuse and dedupe stages of runSearchStages for a core request (D-31), asyncio end to end (D-04)."""

from __future__ import annotations

import asyncio
import time
import uuid
from typing import Any, cast

from rag_sidecar.retrieval.args import build_hybrid_args
from rag_sidecar.retrieval.fusion import (
    DedupeResult,
    FusedHit,
    Legs,
    RankedList,
    dedupe_and_cap,
    lists_from_legs,
    rrf,
    slice_cap,
    split_legs,
)
from rag_sidecar.retrieval.models import (
    CoreRequest,
    CoreResult,
    FusedHitOut,
    HybridRow,
    StageRecord,
)
from rag_sidecar.retrieval.rpc_client import RetrievalRpcClient
from rag_sidecar.retrieval.stages import SKIPPED, run_stage

HYBRID_SEARCH = "hybrid_search_chunks"


async def _search_variant(args: dict[str, Any], client: RetrievalRpcClient) -> Legs:
    rows = await client.rpc(HYBRID_SEARCH, args)
    return split_legs([HybridRow.model_validate(row) for row in rows])


def _search_counts(legs_by_variant: list[Legs]) -> dict[str, int]:
    return {
        "dense": sum(len(legs.dense) for legs in legs_by_variant),
        "lexical": sum(len(legs.lexical) for legs in legs_by_variant),
    }


async def run_core(request: CoreRequest, client: RetrievalRpcClient) -> CoreResult:
    """Raises UnsupportedArgumentError before any stage (a contract refusal, no RPC sent) and StageFailed for search or fuse."""
    started_at = time.perf_counter()
    records: list[StageRecord] = []

    variants = sorted(request.variants, key=lambda variant: variant.index)
    args_by_variant = [build_hybrid_args(request.tenant_key, variant, request.access, request.scan) for variant in variants]

    async def search() -> list[Legs]:
        # D-04: the variants' RPC calls run concurrently; gather keeps the variant-index order whatever the completion order.
        return list(await asyncio.gather(*(_search_variant(args, client) for args in args_by_variant)))

    legs_by_variant = cast(
        list[Legs],
        await run_stage(
            "search",
            request.timeouts_ms.search,
            search,
            records,
            on_fail="throw",
            started_at=started_at,
            candidates_out=lambda value: sum(_search_counts(value).values()),
            counts=_search_counts,
        ),
    )

    async def fuse() -> list[FusedHit]:
        lists: list[RankedList] = []
        for variant, legs in zip(variants, legs_by_variant, strict=True):
            lists.extend(lists_from_legs(variant.index, legs.dense, legs.lexical, request.params, variant.dense_factor))
        return rrf(lists, request.params.rrf_k)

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
        fused_hits=[FusedHitOut(hit=row.hit, score=row.score, ranks=dict(row.ranks)) for row in capped.hits],
        dedupe_counts=capped.counts,
        dense_modes=[legs.dense_mode for legs in legs_by_variant],
        stages=records,
        rpc_calls=len(variants),
    )
