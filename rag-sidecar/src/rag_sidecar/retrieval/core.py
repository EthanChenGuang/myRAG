"""run_core: the search, fuse and dedupe stages of runSearchStages for a core request (D-31), asyncio end to end (D-04)."""

from __future__ import annotations

import asyncio
import time

from rag_sidecar.retrieval.args import build_hybrid_args
from rag_sidecar.retrieval.fusion import (
    FusedHit,
    Legs,
    RankedList,
    dedupe_and_cap,
    lists_from_legs,
    rrf,
    split_legs,
)
from rag_sidecar.retrieval.models import (
    CoreRequest,
    CoreResult,
    FusedHitOut,
    HybridRow,
    StageRecord,
    VariantSearch,
)
from rag_sidecar.retrieval.rpc_client import RetrievalRpcClient

HYBRID_SEARCH = "hybrid_search_chunks"


async def _search_variant(request: CoreRequest, variant: VariantSearch, client: RetrievalRpcClient) -> Legs:
    args = build_hybrid_args(request.tenant_key, variant, request.access, request.scan)
    rows = await client.rpc(HYBRID_SEARCH, args)
    return split_legs([HybridRow.model_validate(row) for row in rows])


async def run_core(request: CoreRequest, client: RetrievalRpcClient) -> CoreResult:
    start = time.perf_counter()

    def offset_ms() -> float:
        return (time.perf_counter() - start) * 1000.0

    variants = sorted(request.variants, key=lambda variant: variant.index)

    search_started = offset_ms()
    legs_by_variant = list(await asyncio.gather(*(_search_variant(request, variant, client) for variant in variants)))
    dense_total = sum(len(legs.dense) for legs in legs_by_variant)
    lexical_total = sum(len(legs.lexical) for legs in legs_by_variant)
    search_record = StageRecord(
        name="search",
        status="ok",
        started_ms=search_started,
        ended_ms=offset_ms(),
        candidates_out=dense_total + lexical_total,
        counts={"dense": dense_total, "lexical": lexical_total},
    )

    fuse_started = offset_ms()
    lists: list[RankedList] = []
    for variant, legs in zip(variants, legs_by_variant, strict=True):
        lists.extend(lists_from_legs(variant.index, legs.dense, legs.lexical, request.params, variant.dense_factor))
    fused: list[FusedHit] = rrf(lists, request.params.rrf_k)
    fuse_record = StageRecord(name="fuse", status="ok", started_ms=fuse_started, ended_ms=offset_ms(), candidates_out=len(fused))

    dedupe_started = offset_ms()
    deduped = dedupe_and_cap(fused, by_parent=request.params.dedupe_by_parent, cap=request.params.rerank_input_cap)
    dedupe_record = StageRecord(
        name="dedupe",
        status="ok",
        started_ms=dedupe_started,
        ended_ms=offset_ms(),
        candidates_in=len(fused),
        candidates_out=len(deduped.hits),
        counts=deduped.counts.model_dump(),
    )

    return CoreResult(
        fused_hits=[FusedHitOut(hit=row.hit, score=row.score, ranks=dict(row.ranks)) for row in deduped.hits],
        dedupe_counts=deduped.counts,
        dense_modes=[legs.dense_mode for legs in legs_by_variant],
        stages=[search_record, fuse_record, dedupe_record],
        rpc_calls=len(variants),
    )
