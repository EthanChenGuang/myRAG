from typing import Annotated, Literal, get_args

from pydantic import BaseModel, ConfigDict, Field, model_validator

from rag_sidecar.contracts.answer_checks import (
    AnswerNotice,
    AnswerSentence,
    Count,
    FinishReason,
    OutputGuardSummary,
    VersionConflict,
)
from rag_sidecar.contracts.calc import CalcCheck, CalcOrigin, DecimalString
from rag_sidecar.contracts.prompt_budget import PromptBudgetTrace
from rag_sidecar.contracts.answers import AnswerGroundedness, CitationRecord, CitationStrategy
from rag_sidecar.contracts.ingest import DocType
from rag_sidecar.contracts.language_monitor import TraceLanguages
from rag_sidecar.contracts.omit import omit_default_schema, omit_none_schema
from rag_sidecar.contracts.query import QueryFramework, QueryParamsOverride, QueryPlan, QueryTransformToggles
from rag_sidecar.contracts.query_additions import AnswerStructure, ModelRoute, SpeculativeTrace
from rag_sidecar.contracts.scope_gate import ScopeGateResult
from rag_sidecar.contracts.retrieval import (
    ChunkingProfile,
    RetrievalFilters,
    RetrievalOverrides,
    VectorBackend,
    VersionScope,
)


class _Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


TraceCacheState = Literal["hit", "miss", "bypass"]


def _omit_none(value: object) -> bool:
    return value is None


def _optional_field(**kwargs: object) -> object:
    return Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema, **kwargs)  # type: ignore[arg-type]


def _optional_any_schema(schema: dict) -> None:
    schema.pop("default", None)
    branches = [branch for branch in schema.pop("anyOf", None) or [] if branch.get("type") != "null"]
    if len(branches) == 1:
        schema.update(branches[0])
    elif branches:
        schema["anyOf"] = branches


BINDING_PROFILE_ID_PATTERN = r"^[a-z0-9][a-z0-9._-]{0,63}$"
BindingProfileId = Annotated[str, Field(pattern=BINDING_PROFILE_ID_PATTERN)]


class ConversationTurn(_Contract):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1)


StageName = Literal[
    "refs",
    "analyze",
    "embed",
    "search",
    "legacy_rank",
    "post_filter",
    "assemble",
    "voice_keyword_fallback",
    "local_rerank",
    "injection_check",
    "query_gate",
    "condense",
    "normalize_dates",
    "expand",
    "hyde",
    "decompose",
    "terminology",
    "semantic_cache",
    "scope_gate",
]

STAGE_COUNT = len(get_args(StageName))

SemanticCacheBackend = Literal["off", "pgvector", "redisvl"]

_TimeoutMs = Annotated[int, Field(ge=1, le=60000)]


class StageTimeoutsMs(_Contract):
    refs: _TimeoutMs | None = None
    analyze: _TimeoutMs | None = None
    embed: _TimeoutMs | None = None
    search: _TimeoutMs | None = None
    legacy_rank: _TimeoutMs | None = None
    post_filter: _TimeoutMs | None = None
    assemble: _TimeoutMs | None = None
    voice_keyword_fallback: _TimeoutMs | None = None
    local_rerank: _TimeoutMs | None = None
    injection_check: _TimeoutMs | None = None
    translate: _TimeoutMs | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    query_gate: _TimeoutMs | None = None
    condense: _TimeoutMs | None = None
    normalize_dates: _TimeoutMs | None = None
    expand: _TimeoutMs | None = None
    hyde: _TimeoutMs | None = None
    decompose: _TimeoutMs | None = None
    terminology: _TimeoutMs | None = None
    semantic_cache: _TimeoutMs | None = None
    scope_gate: _TimeoutMs | None = None


class RagRunOptions(_Contract):
    max_results: int | None = Field(default=None, ge=1, le=100)
    organization_id: str | None = None
    user_id: str | None = None
    generator_model: str | None = None
    degrade: Literal["drop_top_candidate"] | None = None
    disabled_stages: list[StageName] | None = Field(default=None, max_length=STAGE_COUNT)
    stage_timeouts_ms: StageTimeoutsMs | None = None
    embedding_profile: str | None = None
    retrieval_overrides: RetrievalOverrides | None = None
    retrieval_filters: RetrievalFilters | None = None
    citations: bool = False
    groundedness: bool = False
    query_framework: QueryFramework | None = None
    query_layer: bool | None = None
    query_transforms: QueryTransformToggles | None = None
    semantic_cache: SemanticCacheBackend | None = None
    query_params: QueryParamsOverride | None = None
    cache_seed_answer: str | None = Field(default=None, min_length=1, max_length=4000)
    embedding_bindings: dict[DocType, BindingProfileId] | None = Field(default=None, max_length=6)
    domain_control_leg: DocType | None = None
    entry_profile: Literal["eval", "voice"] = Field(
        default="eval", exclude_if=lambda value: value == "eval", json_schema_extra=omit_default_schema
    )
    selected_model: str | None = Field(
        default=None, min_length=1, max_length=200, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    # Plan 06-59: eval only. The query layer's group deadline follows this profile's rule from the request's own numbers.
    query_deadline_profile: Literal["chat", "embed"] | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )

    @model_validator(mode="after")
    def _deadline_profile_numbers(self) -> "RagRunOptions":
        profile = self.query_deadline_profile
        if profile is None:
            return self
        params = self.query_params
        budget = params.query_budget_ms if params else None
        if params is None or params.group_deadline_ms is None or budget is None or getattr(budget, profile) is None:
            raise ValueError("query_deadline_profile needs query_params.group_deadline_ms and query_params.query_budget_ms for its profile")
        return self


class RagRunRequest(_Contract):
    schema_version: Literal[1] = 1
    item_id: str | None = None
    query: str = Field(min_length=1, max_length=4000)
    conversation: list[ConversationTurn] = Field(default_factory=list)
    rag_mode: Literal["strict", "balanced", "flexible"] = "strict"
    web_search: Literal[False] = False
    options: RagRunOptions = Field(default_factory=RagRunOptions)
    include_answer: bool = False


class TraceQueryContext(_Contract):
    is_temporal_query: bool
    is_financial_query: bool
    required_precision: Literal["low", "medium", "high", "exact"]
    suggested_threshold: float
    search_strategy: Literal["semantic_only", "temporal_boost", "exact_match", "multi_stage"]


class TraceCandidate(_Contract):
    rank: int = Field(ge=1)
    chunk_id: str
    document_id: str
    document_name: str | None = None
    content: str
    similarity: float
    final_score: float | None = None
    match_reason: str | None = None
    has_image: bool
    rerank_score: float | None = None
    fused_score: float | None = None
    language: str | None = None
    legs: dict[str, int] = Field(default_factory=dict)
    # Phase 6 D-06 revision 1: the value the refusal floor read; present only while RAG_REFUSAL_FLOOR_TRANSLATED is effective.
    floor_similarity: float | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)


class TraceKeptChunk(_Contract):
    rank: int = Field(ge=1)
    chunk_id: str
    document_id: str
    document_name: str
    content: str
    similarity: float
    kept_by: Literal["similarity", "name", "image", "rerank", "fused"]
    dup_cluster_id: str | None = Field(
        default=None, min_length=1, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    document_version: int | None = Field(
        default=None, ge=0, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    is_current: bool | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    identifiers_norm: list[Annotated[str, Field(min_length=1, max_length=200)]] | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    variant_index: int | None = Field(default=None, ge=0, exclude_if=_omit_none, json_schema_extra=omit_none_schema)


class TraceUsedDocument(_Contract):
    document_id: str
    name: str
    similarity: float | None = None
    image_url: str | None = None


TraceTransformName = Literal["condense", "normalize_dates", "expand", "hyde", "decompose", "translate"]
TraceTransformStatus = Literal["ok", "skipped", "disabled", "degraded", "error", "timeout", "aborted"]


class TraceQueryTransform(_Contract):
    kind: str
    text: str
    transform: TraceTransformName | None = None
    status: TraceTransformStatus | None = None
    reason: str | None = Field(default=None, max_length=64)


TraceCitation = CitationRecord


class TraceRetrievalVersions(_Contract):
    lexical: int = Field(ge=0)
    rerank_text: int = Field(ge=0)


class TraceRefusal(_Contract):
    decision: Literal["refuse", "answer", "not_applied"]
    basis: str
    reason: str
    top_score: float | None = None
    threshold: float | None = None
    cell_key: str | None = None


class TraceSecurityVersions(_Contract):
    """Security versions of a trace; the three layer-2 keys are left out while unset, so a default trace keeps its bytes (D-15)."""

    rules_version: str = Field(min_length=1)
    detectors_version: str = Field(min_length=1)
    rule_set: Literal["base", "layer2"] | None = _optional_field()
    matcher_data_version: str | None = _optional_field(min_length=1, max_length=128)
    semantic_version: str | None = _optional_field(min_length=1, max_length=128)


class TraceEffectiveConfig(_Contract):
    rag_env: dict[str, str]
    rag_prompt_sha256: dict[str, str]
    deployment_mode: str
    embedding_model: str
    endpoint_version: str
    generator_model: str | None = None
    security: TraceSecurityVersions | None = None


InjectionCheckMode = Literal["flag", "drop", "downweight"]


class TraceInjectionChecked(_Contract):
    chunk_id: str = Field(min_length=1)
    document: str


class TraceInjectionFlagged(_Contract):
    chunk_id: str = Field(min_length=1)
    document: str
    detectors: list[str] = Field(min_length=1)
    rule_ids: list[str] = Field(default_factory=list)


class TraceInjection(_Contract):
    mode: InjectionCheckMode
    checked: list[TraceInjectionChecked] = Field(default_factory=list)
    flagged: list[TraceInjectionFlagged] = Field(default_factory=list)
    dropped: list[str] = Field(default_factory=list)
    downweighted: list[str] = Field(default_factory=list)
    detectors_unavailable: list[str] = Field(default_factory=list)


BackendFallbackReason = Literal["backend_not_ready", "backend_error", "backend_slow", "filter_unsupported"]


class TraceRetrievalBackend(_Contract):
    backend: VectorBackend
    fallback_reason: BackendFallbackReason | None = None
    tenant_validation_dropped: int = Field(default=0, ge=0)


RefusalReason = Literal[
    "no_relevant_context",
    "below_threshold",
    "below_similarity_floor",
    "injection_filtered",
    "identifier_not_found",
    "out_of_scope",
]


class TraceIdentifier(_Contract):
    """D-31, T-04.2-04: identifier filter counts and at most 3 suggestions from the caller's tenant."""

    asked: int = Field(ge=0)
    resolved: int = Field(ge=0)
    near_miss_dropped: int = Field(default=0, ge=0)
    fallback: bool = False
    suggestions: list[Annotated[str, Field(min_length=1, max_length=200)]] = Field(default_factory=list, max_length=3)


class TraceAccess(_Contract):
    """D-09, D-26: the access mode the run retrieved under and the citations the access recheck dropped; absent while access is off."""

    mode: Literal["off", "admin_all", "keys"]
    violations: int = Field(default=0, ge=0)


class TraceAttributeFilter(_Contract):
    """Phase 3.3 D-29, D-30, F-25: attribute filter counts and flags; never an attribute key or value."""

    mode: Literal["hard", "soft"]
    explicit: bool
    matched_attributes: int = Field(ge=0)
    resolved_documents: int = Field(ge=0)
    applied: bool
    fallback: bool
    too_broad: bool


TraceChunkId = Annotated[str, Field(min_length=1, max_length=128)]
TraceCodeWord = Annotated[str, Field(pattern=r"^[a-z][a-z0-9_]{0,63}$")]


class TraceReferenceResolve(_Contract):
    """D-40: what the reference resolve stage found, as counts; a resolve timeout is unresolved and recorded."""

    matched: Count
    resolved: Count
    unresolved: Count
    ambiguous: Count
    doc_only: Count
    capped: Count
    timed_out: bool = Field(default=False, exclude_if=lambda value: value is False, json_schema_extra=omit_default_schema)


class TraceReferenceLeg(_Contract):
    """The exact reference leg: the ordered chunk ids of list ref:0, counts and the code word of a stand-down."""

    chunk_ids: list[TraceChunkId] = Field(max_length=50)
    leg_only: Count
    reserved: Count
    stood_down: TraceCodeWord | None = _optional_field()


class TraceReferenceExpansion(_Contract):
    """One-hop expansion: the appended chunk ids and the tokens they took against their budget."""

    appended_chunk_ids: list[TraceChunkId] = Field(max_length=10)
    appended_tokens: Count
    budget_tokens: Count


class TraceReference(_Contract):
    """Phase 9 CAP-08, D-40: counts, fixed code words and chunk ids only; never a spelling, a key, an alias or text."""

    resolve: TraceReferenceResolve
    leg: TraceReferenceLeg | None = _optional_field()
    expansion: TraceReferenceExpansion | None = _optional_field()


RefusalOrigin = Literal["server", "model_relevance"]
AnswerRulePartId = Annotated[str, Field(pattern=r"^[a-z][a-z0-9_]{0,31}$")]
ResidualRuleId = Annotated[str, Field(pattern=r"^[a-z0-9][a-z0-9._-]{1,63}$")]


class TraceResidualOutputFindings(_Contract):
    """D-42: what a flag-mode guard pass still finds in the final answer; counts and rule ids only, never text."""

    links: Count = 0
    credential_matches: Count = 0
    rule_ids: list[ResidualRuleId] = Field(default_factory=list)

    @property
    def total(self) -> int:
        return self.links + self.credential_matches


class TraceCalcObserved(_Contract):
    """D-77: what the answer showed of a calculation, recorded with the check on or off."""

    stated: DecimalString | None = None
    steps_listed: bool
    tool_used: bool
    origin: CalcOrigin | None = None


# D-75: the review reasons the calculation check gives an eval answer (the chat path records them on the answer record).
CalcReviewReason = Literal["calc_mismatch", "calc_unverified"]


class TraceUsage(_Contract):
    input_tokens: int = Field(ge=0)
    output_tokens: int = Field(ge=0)


# A short error code from the generation step; never provider text.
AnswerErrorCode = Annotated[str, Field(pattern=r"^[a-z][a-z0-9_]{0,63}$")]


class RagTrace(_Contract):
    schema_version: Literal[1] = 1
    item_id: str | None = None
    query: str
    query_context: TraceQueryContext
    retrieval_strategy: str
    query_transforms: list[TraceQueryTransform] = Field(default_factory=list)
    query_plan: QueryPlan | None = None
    candidates: list[TraceCandidate]
    # 04.4-25: voice entry only, the voice branch's reranked final list; read only by the local-rerank tooling, never by metrics.
    voice_rank_candidates: list[TraceCandidate] | None = _optional_field()
    kept: list[TraceKeptChunk]
    used_documents: list[TraceUsedDocument]
    context: str
    refused: bool
    refusal_reason: RefusalReason | None = None
    query_language: str | None = None
    retrieval_versions: TraceRetrievalVersions | None = None
    refusal: TraceRefusal | None = None
    retrieval_config_hash: str | None = None
    context_tokens: int | None = Field(default=None, ge=0)
    stale_index_drop: int | None = Field(
        default=None, ge=0, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    stage_counts: dict[str, dict[str, float]] = Field(default_factory=dict)
    answer: str | None = None
    citations: list[CitationRecord]
    citation_strategy: CitationStrategy | None = None
    invalid_citations: int = Field(default=0, ge=0)
    groundedness: AnswerGroundedness | None = None
    injection: TraceInjection | None = None
    retrieval_backend: TraceRetrievalBackend | None = Field(
        default=None,
        exclude_if=lambda value: value is None,
        json_schema_extra=omit_none_schema,
    )
    stage_latency_ms: dict[str, float]
    stage_status: dict[str, str] = Field(default_factory=dict)
    effective_config: TraceEffectiveConfig
    config_hash: str
    ttft_ms: float | None = Field(default=None, ge=0, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    pre_generation_ms: float | None = Field(
        default=None, ge=0, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    cache: TraceCacheState | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    version_scope: VersionScope | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=_optional_any_schema
    )
    topk_redundancy: float | None = Field(
        default=None, ge=0, le=1, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    identifier: TraceIdentifier | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    attribute_filter: TraceAttributeFilter | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    # Phase 9 CAP-08, D-40: counts, code words and chunk ids only; present only when the reference switch is effective for the request.
    reference: TraceReference | None = _optional_field()
    # Phase 5.2 (D-16, D-18, D-33, D-41, D-42, D-52, D-89); absent on traces recorded before it.
    answer_language: str | None = _optional_field(min_length=1, max_length=16)
    sentences: list[AnswerSentence] | None = _optional_field()
    refusal_origin: RefusalOrigin | None = _optional_field()
    output_guard: OutputGuardSummary | None = _optional_field()
    residual_output_findings: TraceResidualOutputFindings | None = _optional_field()
    version_conflict: VersionConflict | None = _optional_field()
    mixed_versions: bool | None = _optional_field()
    finish_reason: FinishReason | None = _optional_field()
    answer_rules_parts: list[AnswerRulePartId] | None = _optional_field()
    notices: list[AnswerNotice] | None = _optional_field()
    # Phase 5.2.1 (D-77, D-86); absent on traces recorded before it.
    calc: list[CalcCheck] | None = _optional_field()
    calc_observed: TraceCalcObserved | None = _optional_field()
    review_reasons: list[CalcReviewReason] | None = _optional_field()
    prompt_budget: PromptBudgetTrace | None = _optional_field()
    usage: TraceUsage | None = _optional_field()
    answer_error: AnswerErrorCode | None = _optional_field()
    # Phase 6.2 (D-20, D-21, D-26, P-10); absent on traces recorded before it. Counts, codes and scores only.
    scope_gate: ScopeGateResult | None = _optional_field()
    model_route: ModelRoute | None = _optional_field()
    speculative: SpeculativeTrace | None = _optional_field()
    answer_structure: AnswerStructure | None = _optional_field()
    searches_counted: int | None = _optional_field(ge=0)
    # Phase 7 LANG-10; absent on traces recorded before it.
    languages: TraceLanguages | None = _optional_field()
    # Phase 4.3 (D-25, A-06); absent on traces recorded before it.
    access: TraceAccess | None = _optional_field()

    @model_validator(mode="after")
    def _phase52_rules(self) -> "RagTrace":
        if self.sentences is not None:
            indexes = [sentence.index for sentence in self.sentences]
            if len(indexes) != len(set(indexes)):
                raise ValueError("sentence indexes must not repeat")
        if self.answer_rules_parts is not None and len(set(self.answer_rules_parts)) != len(
            self.answer_rules_parts
        ):
            raise ValueError("answer_rules_parts must not repeat")
        return self


class RunEmbedder(_Contract):
    id: str
    version: str
    source_sha256: str


class GoldenFilter(_Contract):
    review_statuses: list[Literal["approved", "draft"]] = Field(min_length=1)
    gate_split: Literal["dev"]


class RunConfigRecord(_Contract):
    name: str = Field(min_length=1)
    env: dict[str, str] = Field(default_factory=dict)
    overrides: RetrievalOverrides | None = None
    chunking_profiles: list[ChunkingProfile] = Field(default_factory=list)


class RunBackendSnapshot(_Contract):
    """D-06, Pitfall 20: the retrieval backend a run measured and its index settings; key names and parameters only, never a key."""

    backend: Literal["pgvector", "weaviate", "qdrant"]
    backend_impl: Literal["real", "fake"]
    collection: str | None = None
    hnsw_m: int = Field(ge=1)
    hnsw_ef_construction: int = Field(ge=1)
    lexical_mode: str = Field(min_length=1)
    quantization: Literal["none"] = "none"


class RunManifest(_Contract):
    schema_version: Literal[1] = 1
    run_id: str
    tier: Literal["smoke", "nightly", "live"]
    created_at: str
    git_sha: str | None = None
    deployment_mode: str
    embedder: RunEmbedder | None = None
    corpus_sha256: str | None = None
    golden_path: str
    golden_sha256: str
    golden_filter: GoldenFilter
    sql_sha256: dict[str, str]
    request_options: RagRunOptions
    embedding_profile: str | None = None
    effective_config_hash: str
    run_config_hash: str
    item_count: int = Field(ge=0)
    edge_errors: int = Field(ge=0)
    run_config: RunConfigRecord | None = None
    backend_snapshot: RunBackendSnapshot | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    rag_mode: Literal["strict", "balanced", "flexible"] = Field(
        default="strict", exclude_if=lambda value: value == "strict", json_schema_extra=omit_default_schema
    )
