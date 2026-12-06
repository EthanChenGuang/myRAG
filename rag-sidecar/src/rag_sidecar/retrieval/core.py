"""run_core: the search, fuse and dedupe stages of runSearchStages for a core request (D-31), asyncio end to end (D-04).

Since plan 08-21 a variant with a lexical leg is searched through the BM25 ladder while the request carries lexical_scoring, and the
calls of one round (first searches, retries) are gathered so that a failing call cancels the others before the stage fails (D-22).

Since plan 08-22 a request with a rank plan also runs the rank stages after dedupe (run_rank): the rerank record TS resolved, then the
refusal stage (threshold gate, then the similarity floor). The record and the floors come from the plan; nothing is kept between
requests (D-22).

Since plan 08-22c a call action runs the hosted rerank stage through RerankClients (retrieval/rerank_client.py, keys and base URLs from
the sidecar settings only) with TS's stage timeout and skip rule; a provider that is not ready returns `unserved` after dedupe and TS
ranks. The call is awaited inside its stage deadline and cancelled with it.
"""

from __future__ import annotations

import time
import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, cast

from rag_sidecar.contracts.retrieve import (
    MAX_RERANK_USAGE_ENTRIES,
    MAX_RERANK_USAGE_KEY_CHARS,
)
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
    RankPlan,
    RankResult,
    RefusalOutcome,
    RefusalRecordOut,
    RerankCall,
    RerankOutcome,
    RerankSpan,
    StageRecord,
)
from rag_sidecar.retrieval.refusal import (
    Cell,
    FloorCandidate,
    Floors,
    GateCandidate,
    RefusalRecord,
    RerankerDescriptor,
    decide_refusal,
    floor_similarity,
    gate_language,
    has_image,
    refusal_counts,
    refusal_detail,
    similarity_floor,
    translated_floor_count,
)
from rag_sidecar.retrieval.rerank import (
    cohere_body,
    complete_scores,
    ordered_indexes,
    parse_cohere_reply,
    parse_js_json,
    parse_voyage_reply,
    rerank_text,
    voyage_body,
)
from rag_sidecar.retrieval.rerank_client import RerankClients
from rag_sidecar.retrieval.rpc_client import RetrievalRpcClient
from rag_sidecar.retrieval.stages import (
    SKIPPED,
    gather_cancelling,
    record_not_run,
    run_stage,
)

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


def _check_rank(request: CoreRequest) -> None:
    """What JSON Schema cannot say about a rank plan: a record consistent with its status, and unique cell keys. Nothing is sent
    otherwise."""
    rank = request.rank
    if rank is None:
        return
    record = rank.rerank
    if record.action == "call":
        consistent = True
    elif record.status == "disabled":
        consistent = record.reason == "disabled" and record.reranker is None
    else:
        consistent = record.reason in ("failed", "timeout") and record.reranker is not None
    if not consistent:
        raise UnsupportedArgumentError("rank_record_inconsistent")
    keys = [cell.key for cell in rank.refusal.cells]
    if len(set(keys)) != len(keys):
        raise UnsupportedArgumentError("rank_cell_duplicate")


def _record_out(record: RefusalRecord) -> RefusalRecordOut:
    return RefusalRecordOut(
        decision=record.decision,
        basis=record.basis,
        reason=record.reason,
        top_score=record.top_score,
        threshold=record.threshold,
        cell_key=record.cell_key,
    )


@dataclass(frozen=True)
class _Refusal:
    record: RefusalRecord
    gate: RefusalRecord
    floor_translated_candidates: int | None


@dataclass(frozen=True)
class _Reranked:
    scores: list[float]
    spans: list[list[RerankSpan] | None] | None
    usage: dict[str, float] | None


def _carried_usage(usage: dict[str, float] | None) -> dict[str, float] | None:
    """Accepted difference (owner, 08-22b): usage beyond the contract's bounds is not carried (stage counts only)."""
    if usage is None or len(usage) > MAX_RERANK_USAGE_ENTRIES or any(len(key) > MAX_RERANK_USAGE_KEY_CHARS for key in usage):
        return None
    return usage


async def _run_rerank_call(
    action: RerankCall,
    hits: Sequence[FusedHitOut],
    rerank: RerankClients,
    *,
    capped_from: int,
    records: list[StageRecord],
    started_at: float,
) -> _Reranked | None:
    """runRerankStage's hosted branch: the stage with TS's timeout and skip rule; None when it was skipped (failed or timed out)."""
    count = len(hits)

    async def rerank_stage() -> _Reranked:
        if count == 0:
            return _Reranked(scores=[], spans=None, usage=None)
        documents = [rerank_text(row.hit.section_path, row.hit.content)[0] for row in hits]
        if action.provider == "cohere":
            body = cohere_body(action.model, action.query, documents, action.want_spans)
        else:
            body = voyage_body(action.model, action.query, documents)
        status, content = await rerank.post(action.provider, body)
        if not 200 <= status < 300:
            raise RerankStatusError()
        value = parse_js_json(content)
        parsed = parse_cohere_reply(value, count) if action.provider == "cohere" else parse_voyage_reply(value, count)
        entries, usage = parsed
        scores = complete_scores(count, entries)
        spans: list[list[RerankSpan] | None] = [
            [RerankSpan.model_validate(span) for span in entry["spans"]] if entry.get("spans") else None for entry in scores
        ]
        return _Reranked(scores=[entry["score"] for entry in scores], spans=spans, usage=_carried_usage(usage))

    outcome = await run_stage(
        "rerank",
        action.timeout_ms,
        rerank_stage,
        records,
        on_fail="skip",
        started_at=started_at,
        candidates_in=count,
        candidates_out=lambda value: len(value.scores),
        counts=lambda _value: {"rerank_input": count, "capped_from": capped_from},
        detail=lambda _value: action.detail,
    )
    return None if outcome is SKIPPED else cast(_Reranked, outcome)


class RerankStatusError(Exception):
    """A non-2xx vendor answer; carries no text (the stage records reason failed only)."""


async def run_rank(
    plan: RankPlan,
    hits: Sequence[FusedHitOut],
    *,
    capped_from: int,
    records: list[StageRecord],
    started_at: float,
    rerank: RerankClients | None = None,
) -> RankResult:
    """The rank stages of runRankStages up to refusal: the rerank record TS resolved (no vendor call), or (plan 08-22c) the hosted call
    through `rerank`, then the refusal stage on the hits in rerank order. capped_from is the dedupe count a rerank call reports."""
    count = len(hits)
    action = plan.rerank
    refusal = plan.refusal
    if action.action == "call":
        if rerank is None:
            raise UnsupportedArgumentError("rank_call_without_rerank_clients")
        called = await _run_rerank_call(action, hits, rerank, capped_from=capped_from, records=records, started_at=started_at)
        descriptor: RerankerDescriptor | None = RerankerDescriptor(id=action.provider, model=action.model, score_semantics="calibrated")
        rerank_status = "ok" if called is not None else "skipped"
        order = ordered_indexes(count, [{"index": i, "score": s} for i, s in enumerate(called.scores)]) if called else list(range(count))
        ranked = [hits[index] for index in order]
        reranked = (
            [
                GateCandidate(score=called.scores[index], language=gate_language(hits[index].hit.language, refusal.gate_languages))
                for index in order
            ]
            if called is not None
            else []
        )
        rerank_outcome = (
            RerankOutcome(
                status="ok",
                scores=called.scores,
                order=order,
                spans=called.spans if action.want_spans else None,
                usage=called.usage,
            )
            if called is not None
            else RerankOutcome(status="skipped")
        )
    else:
        record_not_run(
            "rerank", records, started_at=started_at, status=action.status, reason=action.reason, candidates_in=count, detail=action.detail
        )
        # notRun: a disabled stage gives the gate no reranker; a skipped one its descriptor (cohere and voyage are calibrated).
        descriptor = (
            RerankerDescriptor(id=action.reranker.id, model=action.reranker.model, score_semantics="calibrated")
            if action.status != "disabled" and action.reranker is not None
            else None
        )
        rerank_status = action.status
        ranked = list(hits)
        reranked = []
        rerank_outcome = RerankOutcome(status=action.status)
    cells = {
        cell.key: Cell(
            key=cell.key,
            status=cell.status,
            threshold=cell.threshold,
            source=cell.source,
            tokenizer_version=cell.tokenizer_version,
            rerank_text_version=cell.rerank_text_version,
        )
        for cell in refusal.cells
    }
    standalone = refusal.floor_standalone
    translated = refusal.floor_translated

    def decide() -> _Refusal:
        gate = decide_refusal(
            enabled=refusal.threshold_enabled,
            fixture_cells_allowed=refusal.fixture_cells_allowed,
            reranker=descriptor,
            rerank_status=rerank_status,
            reranked=reranked,
            query_language=refusal.query_language,
            cells=cells,
            lexical_version=refusal.lexical_version,
            rerank_text_version=refusal.rerank_text_version,
            rag_mode=refusal.rag_mode,
        )
        if gate.decision != "not_applied":
            return _Refusal(record=gate, gate=gate, floor_translated_candidates=None)
        candidates = [
            FloorCandidate(
                similarity=floor_similarity(
                    row.hit.similarity,
                    row.standalone_similarity,
                    row.translated_similarity,
                    standalone=standalone,
                    translated=translated,
                ),
                has_image=has_image(row.hit.metadata, row.hit.document.filename),
            )
            for row in ranked
        ]
        record = similarity_floor(candidates, Floors(text=refusal.floor_text, image=refusal.floor_image))
        observed = (
            translated_floor_count((row.standalone_similarity, row.translated_similarity) for row in hits) if translated else None
        )
        return _Refusal(record=record, gate=gate, floor_translated_candidates=observed)

    async def refusal_stage() -> _Refusal:
        return decide()

    outcome = await run_stage(
        "refusal",
        refusal.timeout_ms,
        refusal_stage,
        records,
        on_fail="skip",
        started_at=started_at,
        candidates_in=count,
        counts=lambda value: refusal_counts(value.record, value.floor_translated_candidates),
        detail=lambda value: refusal_detail(value.record),
    )
    # A skipped refusal stage decides again outside the stage, as runRankStages does (the evidence read is legacy_rule only).
    decided = decide() if outcome is SKIPPED else cast(_Refusal, outcome)
    return RankResult(
        rerank=rerank_outcome,
        refusal=RefusalOutcome(decision=_record_out(decided.record), gate=_record_out(decided.gate)),
    )


def _search_counts(legs_by_variant: list[Legs]) -> dict[str, int]:
    return {
        "dense": sum(len(legs.dense) for legs in legs_by_variant),
        "lexical": sum(len(legs.lexical) for legs in legs_by_variant),
    }


async def run_core(request: CoreRequest, client: RetrievalRpcClient, rerank: RerankClients | None = None) -> CoreResult:
    """Raises UnsupportedArgumentError before any stage (a contract refusal, no RPC sent) and StageFailed for search or fuse.

    A call action whose provider is not ready (no RerankClients, no key, an unusable base URL) is read before any call: search, fuse
    and dedupe run and the reply carries `rank.unserved` with no rank stages, so TS ranks (plan 08-22c)."""
    started_at = time.perf_counter()
    records: list[StageRecord] = []

    _check_indexes(request)
    _check_rank(request)
    unserved: str | None = None
    if request.rank is not None and request.rank.rerank.action == "call":
        ready = rerank.status(request.rank.rerank.provider) if rerank is not None else "rerank_unconfigured"
        unserved = None if ready == "ready" else ready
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
    fused_out = [
        FusedHitOut(
            hit=row.hit,
            score=row.score,
            ranks=dict(row.ranks),
            standalone_similarity=row.standalone_similarity,
            translated_similarity=row.translated_similarity,
        )
        for row in capped.hits
    ]
    if request.rank is None:
        rank = None
    elif unserved is not None:
        rank = RankResult(unserved=unserved)
    else:
        rank = await run_rank(
            request.rank, fused_out, capped_from=capped.counts.capped_from, records=records, started_at=started_at, rerank=rerank
        )

    return CoreResult(
        contract_version=1,
        # The payload's id is echoed; a body of plans 08-01 to 08-06 carries none and gets a fresh one.
        request_id=request.request_id if request.request_id is not None else uuid.uuid4().hex,
        fused_hits=fused_out,
        dedupe_counts=capped.counts,
        dense_modes=[legs.dense_mode for legs in legs_by_variant],
        stages=records,
        rpc_calls=rpc.sent,
        filter_retries=searched.filter_retries,
        rank=rank,
    )
