"""run_core: the search, fuse and dedupe stages of runSearchStages for a core request (D-31), asyncio end to end (D-04).

Since plan 08-21 a variant with a lexical leg is searched through the BM25 ladder while the request carries lexical_scoring, and the
calls of one round (first searches, retries) are gathered so that a failing call cancels the others before the stage fails (D-22).
"""

from __future__ import annotations

import time
import uuid
from dataclasses import dataclass
from typing import Any, cast

from rag_sidecar.retrieval.args import UnsupportedArgumentError, build_hybrid_args
from rag_sidecar.retrieval.bm25 import Bm25Search, lexical_detail, search_with_bm25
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
    LexicalScoring,
    StageRecord,
)
from rag_sidecar.retrieval.rpc_client import RetrievalRpcClient
from rag_sidecar.retrieval.stages import SKIPPED, gather_cancelling, run_stage

HYBRID_SEARCH = "hybrid_search_chunks"


class _CountedRpc:
    """The calls one request sent (first searches, retries, readiness reads, BM25 calls, fallbacks); the shared client serves other
    requests too, so its own counter is not used."""

    def __init__(self, client: RetrievalRpcClient) -> None:
        self._client = client
        self.sent = 0

    async def rpc(self, fn: str, args: dict[str, Any]) -> list[dict[str, Any]]:
        self.sent += 1
        return await self._client.rpc(fn, args)

    async def rpc_json(self, fn: str, args: dict[str, Any]) -> Any:
        self.sent += 1
        return await self._client.rpc_json(fn, args)


@dataclass(frozen=True)
class _Searched:
    legs: Legs
    bm25: Bm25Search | None


async def _search_variant(args: dict[str, Any], rpc: _CountedRpc, scoring: LexicalScoring | None) -> _Searched:
    """As the pgvector backend's search: BM25 only when the request carries scoring and the variant has a lexical leg to serve."""
    if scoring is not None and args["p_lexical_limit"] > 0 and len(args["p_lexical_tokens"]) > 0:
        found = await search_with_bm25(rpc, args, scoring, args["p_lexical_limit"])
        return _Searched(legs=found.legs, bm25=found)
    rows = await rpc.rpc(HYBRID_SEARCH, args)
    return _Searched(legs=split_legs([HybridRow.model_validate(row) for row in rows]), bm25=None)


@dataclass(frozen=True)
class _Round:
    """The search stage's value: the final legs per variant (index order), the retry entries (None without a retry) and the lexical
    scoring and DF outcomes of every call of the round, a first search that a retry replaced included (withLexicalScoring)."""

    legs: list[Legs]
    filter_retries: list[FilterRetry] | None
    scoring_outcomes: list[str]
    df_outcomes: list[str]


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
    rpc = _CountedRpc(client)
    scoring = request.lexical_scoring
    scoring_outcomes: list[str] = []
    df_outcomes: list[str] = []

    async def searched_round(all_args: list[dict[str, Any]]) -> list[Legs]:
        # D-04: concurrent calls; results keep the input order whatever the completion order. A failing call cancels the others.
        found = cast(list[_Searched], await gather_cancelling([_search_variant(args, rpc, scoring) for args in all_args]))
        for item in found:
            if item.bm25 is not None:
                scoring_outcomes.append(item.bm25.scoring)
                if item.bm25.df is not None:
                    df_outcomes.append(item.bm25.df)
        return [item.legs for item in found]

    def round_value(legs: list[Legs], filter_retries: list[FilterRetry] | None) -> _Round:
        return _Round(legs=legs, filter_retries=filter_retries, scoring_outcomes=list(scoring_outcomes), df_outcomes=list(df_outcomes))

    async def search() -> _Round:
        legs = await searched_round(args_by_variant)
        if all(args is None for args in retry_args):
            return round_value(legs, None)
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
        retried = await searched_round([cast(dict[str, Any], retry_args[position]) for position in pending])
        for position, replaced in zip(pending, retried, strict=True):
            legs[position] = replaced
        return round_value(legs, [FilterRetry.model_validate(entry) for entry in entries])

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
            detail=lambda value: lexical_detail(value.scoring_outcomes, value.df_outcomes),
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
        rpc_calls=rpc.sent,
        filter_retries=searched.filter_retries,
    )
