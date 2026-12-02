"""Wire models of the retrieval core (D-08). Field names are the snake_case of the TS shapes they mirror."""

from __future__ import annotations

from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from rag_sidecar.contracts.omit import omit_none_schema

TENANT_KEY_PATTERN = r"^(s:default|[uo]:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$"

IterativeScan = Literal["off", "relaxed_order", "strict_order"]
StageRunStatus = Literal["ok", "skipped", "disabled", "degraded", "error", "timeout", "aborted"]
StageFailureReason = Literal["failed", "timeout", "aborted", "disabled"]
CoreStageName = Literal["search", "fuse", "dedupe"]
DenseMode = Literal["ann", "exact"]

# T-08-07: request size bounds of the eval worker (422 above them).
MAX_VARIANTS = 16
MAX_VECTOR_COMPONENTS = 4096
MAX_LEXICAL_TOKENS = 256
MAX_LIMIT = 500
MIN_TIMEOUT_MS = 1
MAX_TIMEOUT_MS = 60000

FiniteFloat = Annotated[float, Field(allow_inf_nan=False)]
Limit = Annotated[int, Field(ge=0, le=MAX_LIMIT)]
TimeoutMs = Annotated[int, Field(ge=MIN_TIMEOUT_MS, le=MAX_TIMEOUT_MS)]


def _omit_none(value: object) -> bool:
    return value is None


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, serialize_by_alias=True)


class AccessFilter(_Model):
    mode: Literal["off", "admin_all", "keys"]
    keys: list[str] = Field(default_factory=list)


class ScanForced(_Model):
    access_exact_cutoff: int
    access_iterative_scan: IterativeScan


class DenseScan(_Model):
    """The resolved denseScanArgs of the TS side; Python forwards them and never recomputes them."""

    iterative_scan: IterativeScan
    exact_scan_cutoff: int
    forced: ScanForced | None = None


class CoreParams(_Model):
    rrf_k: int = Field(ge=1)
    leg_weight_dense: FiniteFloat
    leg_weight_lexical: FiniteFloat
    rerank_input_cap: Limit
    dedupe_by_parent: bool


class StageTimeouts(_Model):
    search: TimeoutMs
    fuse: TimeoutMs
    dedupe: TimeoutMs


class DateRange(_Model):
    from_: str | None = Field(default=None, alias="from")
    to: str | None = None
    include_undated: bool | None = None


class InvoiceFilter(_Model):
    supplier: str | None = None
    amount_min: int | float | None = None
    amount_max: int | float | None = None
    currency: str | None = None


class SearchFilters(_Model):
    """The members of the TS RetrievalFilters that buildRpcArgs and scopeArgs read."""

    current_only: Literal[True]
    date_range: DateRange | None = None
    sources: list[str] | None = None
    document_ids: list[str] | None = None
    doc_types: list[str] | None = None
    languages: list[str] | None = None
    invoice: InvoiceFilter | None = None
    scopes: list[str] | None = None
    scopes_include_untagged: Literal[True] | None = None
    effective_on: str | None = None


class VersionRange(_Model):
    from_: str | None = Field(default=None, alias="from")
    to: str | None = None


class VariantSearch(_Model):
    index: int = Field(ge=0)
    embedding_profile_id: str
    dense_vector: Annotated[list[FiniteFloat], Field(max_length=MAX_VECTOR_COMPONENTS)] | None
    lexical_tokens: list[str] = Field(max_length=MAX_LEXICAL_TOKENS)
    lexical_languages: list[str] | None = None
    dense_limit: Limit
    lexical_limit: Limit
    dense_factor: FiniteFloat = 1.0
    filters: SearchFilters
    chunking_profile_override: dict[str, str] | None = None
    version_scope: Literal["current", "all"] | VersionRange | None = None
    identifiers_norm: list[str] | None = None


class CoreRequest(_Model):
    tenant_key: str = Field(pattern=TENANT_KEY_PATTERN)
    access: AccessFilter
    scan: DenseScan
    params: CoreParams
    timeouts_ms: StageTimeouts
    variants: list[VariantSearch] = Field(min_length=1, max_length=MAX_VARIANTS)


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


class HitDocument(_Model):
    filename: str
    created_at: str | None
    metadata: dict[str, Any]
    content_preview: str


class Hit(_Model):
    """What mapRow returns, in snake_case."""

    rank: int
    chunk_id: str
    document_id: str
    parent_id: str | None
    content: str
    metadata: dict[str, Any]
    chunk_index: int | None
    section_path: list[str]
    chunk_kind: str | None
    similarity: float | None
    lexical_score: float | None
    doc_type: str | None
    language: str | None
    document: HitDocument
    dup_cluster_id: str | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    is_current: bool | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    document_version: int | float | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)


class FusedHitOut(_Model):
    hit: Hit
    score: float
    ranks: dict[str, int]


class DedupeCounts(_Model):
    candidates_in: int
    deduped: int
    rerank_input: int
    capped_from: int


class StageRecord(_Model):
    name: CoreStageName
    status: StageRunStatus
    reason: StageFailureReason | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    started_ms: float
    ended_ms: float
    candidates_in: int | None = None
    candidates_out: int | None = None
    counts: dict[str, int] | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    detail: str | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)


class CoreResult(_Model):
    fused_hits: list[FusedHitOut]
    dedupe_counts: DedupeCounts
    dense_modes: list[DenseMode | None]
    stages: list[StageRecord]
    rpc_calls: int = Field(ge=0)
