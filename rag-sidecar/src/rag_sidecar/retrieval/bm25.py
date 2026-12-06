"""The BM25 ladder of the pgvector backend (Phase 4.4, D-22, D-25, D-26, D-49), call for call as searchWithBm25, bm25Served,
bm25Rows, bm25ArgsFrom and bm25CandidateLimit in src/lib/rag/backend/pgvector.ts and lexstatsReadiness in src/lib/rag/lexical/stats.ts
do it; tests/fixtures/python-parity/bm25.json holds both sides to the same calls, arguments and outcomes.

The tenant key is the `p_tenant_key` of the built hybrid arguments (build_hybrid_args, from the verified request). Nothing here logs,
reads the environment or reaches HTTP: every call goes through the caller's RPC object, and a PostgREST refusal is known only by the
marker name rpc_client.py reduced its message to (T-08-77). The readiness cache is per process and bounded (D-22): 60 s per tenant
key, at most 1000 entries, values two booleans (T-08-78).

Accepted differences with TS (recorded in the plan 08-21 SUMMARY): when the dense call fails, the BM25 call beside it is cancelled
(TS lets it finish and discards it); no log line for a failed BM25 call or a cluster refusal; a BM25 answer that is not a JSON list
reads bm25_failed.
"""

from __future__ import annotations

import time
from collections.abc import Iterable
from dataclasses import dataclass
from typing import Any, Literal, Protocol

from rag_sidecar.retrieval.fusion import Legs, split_legs
from rag_sidecar.retrieval.models import HybridRow, LexicalScoring
from rag_sidecar.retrieval.rpc_client import (
    LEXICAL_CLUSTER_STATS_NOT_READY,
    LEXICAL_STATS_NOT_READY,
    RetrievalRpcError,
    RetrievalRpcTransient,
)
from rag_sidecar.retrieval.stages import gather_cancelling

HYBRID_SEARCH = "hybrid_search_chunks"
BM25_SEARCH = "rag_bm25_search_chunks"
LEXSTATS_STATUS = "rag_lexstats_status"

LEXSTATS_READY_TTL_MS = 60_000
MAX_READY_ENTRIES = 1000

# The search stage detail codes, equal to the exported constants of src/lib/rag/v2/stages/search.ts.
LEXICAL_SCORING_BM25 = "lexical_scoring_bm25"
LEXICAL_STATS_UNAVAILABLE = "lexical_stats_unavailable"
LEXICAL_BM25_FAILED = "lexical_bm25_failed"
LEXICAL_DF_CLUSTER = "lexical_df_cluster"
LEXICAL_DF_CLUSTER_UNAVAILABLE = "lexical_df_cluster_unavailable"

DENSE_ONLY_ARGS = ("p_dense_limit", "p_iterative_scan", "p_exact_scan_cutoff")

ScoringOutcome = Literal["bm25", "stats_unavailable", "bm25_failed"]
DfOutcome = Literal["cluster", "cluster_unavailable"]
_Fallback = Literal["stats_unavailable", "bm25_failed", "cluster_not_ready"]


class RpcCaller(Protocol):
    """What the ladder needs of the RPC client: rows of a set-returning function, and the parsed value of any function."""

    async def rpc(self, fn: str, args: dict[str, Any]) -> list[dict[str, Any]]: ...

    async def rpc_json(self, fn: str, args: dict[str, Any]) -> Any: ...


# --- arguments ----------------------------------------------------------------------------------------------------------


def bm25_candidate_limit(lexical_limit: int) -> int:
    """D-26: the first-pass candidate cap, min(2000, max(500, 5 x lexical limit))."""
    return min(2000, max(500, 5 * lexical_limit))


def bm25_args_from(hybrid_args: dict[str, Any], k1: float, b: float, lexical_limit: int) -> dict[str, Any]:
    """D-22: the hybrid arguments without the three dense-only keys, order kept, then p_k1, p_b and p_candidate_limit."""
    args = {key: value for key, value in hybrid_args.items() if key not in DENSE_ONLY_ARGS}
    args["p_k1"] = k1
    args["p_b"] = b
    args["p_candidate_limit"] = bm25_candidate_limit(lexical_limit)
    return args


# --- readiness ----------------------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class LexstatsReadiness:
    ready: bool
    cluster_ready: bool


NOT_READY = LexstatsReadiness(ready=False, cluster_ready=False)

# Keyed by the verified tenant key; insertion order is the eviction order (remember moves a key to the end).
_ready_cache: dict[str, tuple[LexstatsReadiness, float]] = {}


def status_value(data: Any) -> Any:
    """The jsonb answer itself, or the single value of a one-row answer keyed by the function name."""
    if not isinstance(data, list):
        return data
    if len(data) != 1:
        return None
    row = data[0]
    if isinstance(row, dict) and LEXSTATS_STATUS in row:
        return row[LEXSTATS_STATUS]
    return row


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def readiness_from(data: Any) -> LexstatsReadiness:
    value = status_value(data)
    if not isinstance(value, dict):
        return NOT_READY
    count = value.get("chunk_count")
    ready = value.get("state") == "ready" and _is_number(count) and count > 0
    return LexstatsReadiness(ready=ready, cluster_ready=ready and value.get("cluster_status") == "ready")


def _now_ms() -> float:
    return time.monotonic() * 1000.0


def _remember(tenant_key: str, readiness: LexstatsReadiness, now_ms: float) -> None:
    _ready_cache.pop(tenant_key, None)
    _ready_cache[tenant_key] = (readiness, now_ms)
    while len(_ready_cache) > MAX_READY_ENTRIES:
        del _ready_cache[next(iter(_ready_cache))]


async def lexstats_readiness(client: RpcCaller, tenant_key: str, now_ms: float | None = None) -> LexstatsReadiness:
    """Never raises for an answer: an error answer or a transport failure reads not ready and is stored like any other answer.
    A cancellation propagates and stores nothing."""
    now = _now_ms() if now_ms is None else now_ms
    cached = _ready_cache.get(tenant_key)
    if cached is not None and now - cached[1] < LEXSTATS_READY_TTL_MS:
        return cached[0]
    try:
        readiness = readiness_from(await client.rpc_json(LEXSTATS_STATUS, {"p_tenant_key": tenant_key}))
    except (RetrievalRpcError, RetrievalRpcTransient):
        readiness = NOT_READY
    _remember(tenant_key, readiness, now)
    return readiness


def drop_lexstats_ready(tenant_key: str) -> None:
    """Forgets one tenant, so the next request reads the status again."""
    _ready_cache.pop(tenant_key, None)


def reset_lexstats_cache_for_tests() -> None:
    _ready_cache.clear()


# --- the ladder ---------------------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class _Rows:
    rows: list[dict[str, Any]]


@dataclass(frozen=True)
class Bm25Search:
    """The legs of one search plus how its lexical leg was served (and, for a BM25-served cluster request, the DF outcome)."""

    legs: Legs
    scoring: ScoringOutcome
    df: DfOutcome | None


def _split(rows: list[dict[str, Any]]) -> Legs:
    return split_legs([HybridRow.model_validate(row) for row in rows])


async def bm25_rows(client: RpcCaller, args: dict[str, Any], tenant_key: str) -> _Rows | _Fallback:
    """One rag_bm25_search_chunks call: rows, or which fallback its refusal or failure reads as."""
    try:
        return _Rows(await client.rpc(BM25_SEARCH, args))
    except RetrievalRpcError as error:
        if error.marker == LEXICAL_CLUSTER_STATS_NOT_READY:
            return "cluster_not_ready"
        if error.marker == LEXICAL_STATS_NOT_READY:
            drop_lexstats_ready(tenant_key)
            return "stats_unavailable"
        return "bm25_failed"
    except RetrievalRpcTransient:
        return "bm25_failed"


async def bm25_served(
    client: RpcCaller, raw_args: dict[str, Any], tenant_key: str, want_cluster: bool, cluster_ready: bool
) -> tuple[_Rows | Literal["stats_unavailable", "bm25_failed"], DfOutcome | None]:
    """D-49: cluster DF on a cluster-ready tenant; one raw retry after a cluster refusal; raw BM25 at once otherwise."""

    def settle(outcome: _Rows | _Fallback, df: DfOutcome | None) -> tuple[_Rows | Literal["stats_unavailable", "bm25_failed"], DfOutcome | None]:
        if isinstance(outcome, _Rows):
            return outcome, df
        # G5: a raw call made because cluster statistics were unavailable keeps that DF outcome when it fails too.
        return ("bm25_failed" if outcome == "cluster_not_ready" else outcome), (df if df == "cluster_unavailable" else None)

    if not want_cluster:
        return settle(await bm25_rows(client, raw_args, tenant_key), None)
    if not cluster_ready:
        return settle(await bm25_rows(client, raw_args, tenant_key), "cluster_unavailable")
    first = await bm25_rows(client, {**raw_args, "p_df_mode": "cluster"}, tenant_key)
    if first != "cluster_not_ready":
        return settle(first, "cluster")
    drop_lexstats_ready(tenant_key)
    return settle(await bm25_rows(client, raw_args, tenant_key), "cluster_unavailable")


async def search_with_bm25(client: RpcCaller, args: dict[str, Any], scoring: LexicalScoring, lexical_limit: int) -> Bm25Search:
    """The readiness read; then the dense hybrid call (lexical limit 0) beside the BM25 call; the ts_rank_cd leg of hybrid_search_chunks
    when BM25 does not serve. A dense failure fails the search (the BM25 call is cancelled); a BM25 failure never does."""
    tenant_key = str(args["p_tenant_key"])
    readiness = await lexstats_readiness(client, tenant_key)
    if not readiness.ready:
        return Bm25Search(legs=_split(await client.rpc(HYBRID_SEARCH, args)), scoring="stats_unavailable", df=None)

    dense_limit = args.get("p_dense_limit")
    dense_wanted = _is_number(dense_limit) and dense_limit > 0
    raw_args = bm25_args_from(args, scoring.k1, scoring.b, lexical_limit)
    want_cluster = scoring.df_mode == "cluster"
    if dense_wanted:
        # Created first, so the dense call starts first, as densePending does.
        dense_rows, (bm25, df) = await gather_cancelling(
            [
                client.rpc(HYBRID_SEARCH, {**args, "p_lexical_limit": 0}),
                bm25_served(client, raw_args, tenant_key, want_cluster, readiness.cluster_ready),
            ]
        )
    else:
        dense_rows = []
        bm25, df = await bm25_served(client, raw_args, tenant_key, want_cluster, readiness.cluster_ready)
    dense = _split(dense_rows)
    if isinstance(bm25, _Rows):
        return Bm25Search(legs=Legs(dense=dense.dense, lexical=_split(bm25.rows).lexical, dense_mode=dense.dense_mode), scoring="bm25", df=df)
    fallback = _split(await client.rpc(HYBRID_SEARCH, {**args, "p_dense_limit": 0})).lexical
    return Bm25Search(legs=Legs(dense=dense.dense, lexical=fallback, dense_mode=dense.dense_mode), scoring=bm25, df=df)


def lexical_detail(scoring_outcomes: Iterable[str], df_outcomes: Iterable[str]) -> str | None:
    """D-40, D-49: the worst scoring outcome of every call of the request, then the worst DF outcome, joined with a semicolon."""
    scoring = set(scoring_outcomes)
    dfs = set(df_outcomes)
    parts: list[str] = []
    if "bm25_failed" in scoring:
        parts.append(LEXICAL_BM25_FAILED)
    elif "stats_unavailable" in scoring:
        parts.append(LEXICAL_STATS_UNAVAILABLE)
    elif "bm25" in scoring:
        parts.append(LEXICAL_SCORING_BM25)
    if "cluster_unavailable" in dfs:
        parts.append(LEXICAL_DF_CLUSTER_UNAVAILABLE)
    elif "cluster" in dfs:
        parts.append(LEXICAL_DF_CLUSTER)
    return ";".join(parts) if parts else None
