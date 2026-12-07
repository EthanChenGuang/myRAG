"""Wire models of the retrieval core (D-08). Field names are the snake_case of the TS shapes they mirror.

Since plan 08-08 (PYR-02, D-18) the shapes are defined once, in rag_sidecar.contracts.retrieve; the stage-1 names below are
aliases of those contract sub-models. Only the eval worker's request (CoreRequest: the search payload plus the loopback-only
tenant_key and access) and the database row (HybridRow) are defined here.
"""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from rag_sidecar.contracts.retrieve import (
    MAX_LEXICAL_TOKENS,
    MAX_LIMIT,
    MAX_TIMEOUT_MS,
    MAX_VARIANTS,
    MAX_VECTOR_COMPONENTS,
    MIN_TIMEOUT_MS,
    TENANT_KEY_PATTERN,
    CoreStageName,
    DenseMode,
    FiniteFloat,
    IterativeScan,
    Limit,
    RequestId,
    RetrieveCoreParams,
    RetrieveDateRange,
    RetrieveDedupeCounts,
    RetrieveFilterRetry,
    RetrieveFusedHit,
    RetrieveHit,
    RetrieveHitDocument,
    RetrieveInvoiceFilter,
    RetrieveLexicalScoring,
    RetrieveRankPlan,
    RetrieveRankResult,
    RetrieveRefusalCell,
    RetrieveRefusalOutcome,
    RetrieveRefusalPlan,
    RetrieveRefusalRecord,
    RetrieveRerankCall,
    RetrieveRerankOutcome,
    RetrieveRerankRecord,
    RetrieveRerankSpan,
    RetrieveResult,
    RetrieveScanArgs,
    RetrieveScanForced,
    RetrieveSearchFilters,
    RetrieveSearchPayload,
    RetrieveStageRecord,
    RetrieveStageTimeouts,
    RetrieveTracking,
    RetrieveVariantRetry,
    RetrieveVariantSearch,
    RetrieveVersionRange,
    StageFailureReason,
    StageRunStatus,
    TimeoutMs,
)

__all__ = [
    "MAX_LEXICAL_TOKENS",
    "MAX_LIMIT",
    "MAX_TIMEOUT_MS",
    "MAX_VARIANTS",
    "MAX_VECTOR_COMPONENTS",
    "MIN_TIMEOUT_MS",
    "TENANT_KEY_PATTERN",
    "AccessFilter",
    "CoreParams",
    "CoreRequest",
    "CoreResult",
    "CoreStageName",
    "DateRange",
    "DedupeCounts",
    "DenseMode",
    "DenseScan",
    "FilterRetry",
    "FiniteFloat",
    "FusedHitOut",
    "Hit",
    "HitDocument",
    "HybridRow",
    "InvoiceFilter",
    "IterativeScan",
    "LexicalScoring",
    "Limit",
    "RankPlan",
    "RankResult",
    "RefusalCell",
    "RefusalOutcome",
    "RefusalPlan",
    "RefusalRecordOut",
    "RerankCall",
    "RerankOutcome",
    "RerankRecord",
    "RerankSpan",
    "ScanForced",
    "SearchFilters",
    "StageFailureReason",
    "StageRecord",
    "StageRunStatus",
    "StageTimeouts",
    "TimeoutMs",
    "Tracking",
    "VariantRetry",
    "VariantSearch",
    "VersionRange",
]

ScanForced = RetrieveScanForced
DenseScan = RetrieveScanArgs
CoreParams = RetrieveCoreParams
StageTimeouts = RetrieveStageTimeouts
DateRange = RetrieveDateRange
InvoiceFilter = RetrieveInvoiceFilter
SearchFilters = RetrieveSearchFilters
VersionRange = RetrieveVersionRange
VariantSearch = RetrieveVariantSearch
VariantRetry = RetrieveVariantRetry
LexicalScoring = RetrieveLexicalScoring
Tracking = RetrieveTracking
FilterRetry = RetrieveFilterRetry
HitDocument = RetrieveHitDocument
Hit = RetrieveHit
FusedHitOut = RetrieveFusedHit
DedupeCounts = RetrieveDedupeCounts
StageRecord = RetrieveStageRecord
CoreResult = RetrieveResult
RankPlan = RetrieveRankPlan
RerankRecord = RetrieveRerankRecord
RerankCall = RetrieveRerankCall
RerankSpan = RetrieveRerankSpan
RefusalPlan = RetrieveRefusalPlan
RefusalCell = RetrieveRefusalCell
RankResult = RetrieveRankResult
RerankOutcome = RetrieveRerankOutcome
RefusalOutcome = RetrieveRefusalOutcome
RefusalRecordOut = RetrieveRefusalRecord


class AccessFilter(BaseModel):
    """Eval only: the scope's access as TS resolves it. The service takes it from the signed token (RetrieveTenantToken.am, ak)."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    mode: Literal["off", "admin_all", "keys"]
    keys: list[str] = Field(default_factory=list)


class CoreRequest(RetrieveSearchPayload):
    """The eval worker's body (loopback only, D-14): the search payload plus tenant_key and access, which the service takes from the
    token instead. request_id stays optional here so a body of plans 08-01 to 08-06 is still accepted."""

    request_id: RequestId | None = None  # type: ignore[assignment]
    tenant_key: str = Field(pattern=TENANT_KEY_PATTERN)
    access: AccessFilter


class HybridRow(BaseModel):
    """One hybrid_search_chunks row as PostgREST returns it; values are kept as parsed (timestamps stay strings)."""

    model_config = ConfigDict(extra="ignore", frozen=True)

    leg: str
    rank: int
    chunk_id: str
    document_id: str
    content: str
    metadata: dict[str, Any] | None = None
    chunk_index: int | None = None
    similarity: float | None = None
    lexical_score: float | None = None
    doc_type: str | None = None
    language: str | None = None
    parent_id: str | None = None
    section_path: list[str] | None = None
    chunk_kind: str | None = None
    document_filename: str | None = None
    document_created_at: str | None = None
    document_metadata: dict[str, Any] | None = None
    document_content_preview: str | None = None
    dense_mode: str | None = None
    dup_cluster_id: Any = None
    is_current: Any = None
    document_version: Any = None
