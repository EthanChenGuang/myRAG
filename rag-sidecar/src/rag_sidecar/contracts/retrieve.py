"""Phase 8 stage 2 (PYR-02, D-18): the retrieve request, its search payload, the result and the signed tenant token.

The tenant, the user, the organization, the access mode, the access keys and the profile reach Python only through the
token (D-10, D-11, owner choice body-hash at plan 08-07): neither the request nor the payload has a field for them, and
extra='forbid' rejects a body that names one. The stage-1 eval models in rag_sidecar.retrieval.models are composed from
these sub-models, so every shape that crosses the TS and Python boundary has one definition.

Numbers are strict: integers reject floats and booleans, floats reject booleans and non-finite values, flags reject 0 and 1,
so the generated Zod schemas and these models accept and reject the same JSON. Floats are carried as parsed, never rounded.
"""

from __future__ import annotations

from typing import Annotated, Any, Literal

from pydantic import (
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StrictBool,
    StrictInt,
    model_validator,
)

from rag_sidecar.contracts.languages import Language
from rag_sidecar.contracts.omit import omit_none_schema
from rag_sidecar.contracts.retrieval import RefusalCellSource, RefusalCellStatus

UUID_PATTERN = r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
TENANT_KEY_PATTERN = rf"^(s:default|[uo]:{UUID_PATTERN})$"
# Stage-2 WR-02: the token carries ids as mintScope and mintAccessScope write them, lowercase only.
TOKEN_UUID_PATTERN = r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
TOKEN_TENANT_KEY_PATTERN = rf"^(s:default|[uo]:{TOKEN_UUID_PATTERN})$"
ACCESS_KEY_PATTERN = rf"^(all|[gu]:{TOKEN_UUID_PATTERN})$"
HEX64_PATTERN = r"^[a-f0-9]{64}$"
# The trace id (32 lowercase hex characters) or a UUID.
REQUEST_ID_PATTERN = rf"^([a-f0-9]{{32}}|{UUID_PATTERN})$"
JTI_PATTERN = r"^[A-Za-z0-9_-]{16,128}$"

IterativeScan = Literal["off", "relaxed_order", "strict_order"]
StageRunStatus = Literal["ok", "skipped", "disabled", "degraded", "error", "timeout", "aborted"]
StageFailureReason = Literal["failed", "timeout", "aborted", "disabled"]
CoreStageName = Literal["search", "fuse", "dedupe", "rerank", "refusal"]
DenseMode = Literal["ann", "exact"]
AccessMode = Literal["off", "admin_all", "keys"]
TokenProfile = Literal["chat", "embed"]

# T-08-07, T-08-18: size bounds of a request (rejected above them).
MAX_VARIANTS = 16
MAX_VECTOR_COMPONENTS = 4096
MAX_LEXICAL_TOKENS = 256
MAX_LIMIT = 500
MIN_TIMEOUT_MS = 1
MAX_TIMEOUT_MS = 60000
MAX_TOKEN_LENGTH = 16384
MAX_PAYLOAD_LENGTH = 2_000_000
MAX_ACCESS_KEYS = 512
MAX_STAGE_RECORDS = 16
# IN-08: list and string bounds of the filter and variant members.
MAX_TOKEN_CHARS = 1024
MAX_SOURCES = 256
MAX_DOCUMENT_IDS = 1024
MAX_DOC_TYPES = 64
MAX_LANGUAGES = 64
MAX_SCOPES = 256
MAX_IDENTIFIERS = 256
MAX_IDENTIFIER_CHARS = 200
MAX_OVERRIDE_ENTRIES = 64
# Plan 08-21: a sub-question index (QueryVariant.subQuestionIndex) and the retry budget (max_searches minus the variants).
MAX_SUB_QUESTION_INDEX = 255
MAX_FILTER_RETRY_BUDGET = 16
# Plan 08-22: the threshold cells TS sends for one request (the cells that can apply to its reranker, model and language).
MAX_RANK_CELLS = 16
MAX_GATE_LANGUAGES = 64
# Plan 08-22c: the longest rerank query (the chat and embed routes bound no query below this; the eval run route bounds it at 4000),
# and the vendor usage a reply carries (accepted difference: more entries or longer keys are not carried).
MAX_RERANK_QUERY_CHARS = 65536
MAX_RERANK_USAGE_ENTRIES = 64
MAX_RERANK_USAGE_KEY_CHARS = 256
# JavaScript's largest exact integer: a token time beyond it would not survive the TS side unchanged.
MAX_SAFE_INTEGER = 2**53 - 1


def _exact_type(kind: type) -> BeforeValidator:
    """A literal that must arrive as its own JSON type (lax Literal[1] takes True and 1.0, Literal[True] takes 1)."""

    def check(value: object) -> object:
        if type(value) is not kind:
            raise ValueError(f"expected a JSON {kind.__name__}")
        return value

    return BeforeValidator(check)


def _omit_none(value: object) -> bool:
    return value is None


def _optional_any_schema(schema: dict[str, Any]) -> None:
    """As omit_none_schema, for a field whose non-null type is itself a union (int | float)."""
    schema.pop("default", None)
    branches = [branch for branch in schema.pop("anyOf", None) or [] if branch.get("type") != "null"]
    if len(branches) == 1:
        schema.update(branches[0])
    elif branches:
        schema["anyOf"] = branches


ContractVersion = Annotated[Literal[1], _exact_type(int)]
TrueFlag = Annotated[Literal[True], _exact_type(bool)]
FiniteFloat = Annotated[float, Field(strict=True, allow_inf_nan=False)]
Count = Annotated[StrictInt, Field(ge=0)]
Limit = Annotated[StrictInt, Field(ge=0, le=MAX_LIMIT)]
TimeoutMs = Annotated[StrictInt, Field(ge=MIN_TIMEOUT_MS, le=MAX_TIMEOUT_MS)]
ClockMs = Annotated[float, Field(strict=True, allow_inf_nan=False, ge=0)]
Number = StrictInt | FiniteFloat
RequestId = Annotated[str, Field(pattern=REQUEST_ID_PATTERN)]
DateText = Annotated[str, Field(max_length=64)]
Uuid = Annotated[str, Field(pattern=rf"^{UUID_PATTERN}$")]
TokenUuid = Annotated[str, Field(pattern=rf"^{TOKEN_UUID_PATTERN}$")]
Hex64 = Annotated[str, Field(pattern=HEX64_PATTERN)]
TokenTime = Annotated[StrictInt, Field(ge=0, le=MAX_SAFE_INTEGER)]


SourceList = Annotated[list[Annotated[str, Field(max_length=MAX_TOKEN_CHARS)]], Field(max_length=MAX_SOURCES)]
DocumentIdList = Annotated[list[Annotated[str, Field(max_length=64)]], Field(max_length=MAX_DOCUMENT_IDS)]
DocTypeList = Annotated[list[Annotated[str, Field(max_length=64)]], Field(max_length=MAX_DOC_TYPES)]
LanguageList = Annotated[list[Annotated[str, Field(max_length=16)]], Field(max_length=MAX_LANGUAGES)]
ScopeList = Annotated[list[Annotated[str, Field(max_length=256)]], Field(max_length=MAX_SCOPES)]
IdentifierList = Annotated[list[Annotated[str, Field(max_length=MAX_IDENTIFIER_CHARS)]], Field(max_length=MAX_IDENTIFIERS)]
LexicalTokenList = Annotated[list[Annotated[str, Field(max_length=MAX_TOKEN_CHARS)]], Field(max_length=MAX_LEXICAL_TOKENS)]
ChunkingOverride = Annotated[
    dict[Annotated[str, Field(max_length=64)], Annotated[str, Field(max_length=128)]], Field(max_length=MAX_OVERRIDE_ENTRIES)
]


class _Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, serialize_by_alias=True)


# --- the search payload -------------------------------------------------------------------------------------------------


class RetrieveScanForced(_Contract):
    """Reserved (IN-03): forwarded as TS resolves it; build_hybrid_args ignores it, as buildRpcArgs does."""

    access_exact_cutoff: Count
    access_iterative_scan: IterativeScan


class RetrieveScanArgs(_Contract):
    """The resolved denseScanArgs of the TS side; Python forwards them and never recomputes them."""

    iterative_scan: IterativeScan
    exact_scan_cutoff: Count
    forced: RetrieveScanForced | None = None
    # VEC-05 (D-20): set only for a tenant whose halfvec copy is ready; build_hybrid_args then sends p_dense_storage last.
    dense_storage: Literal["halfvec"] | None = None


class RetrieveCoreParams(_Contract):
    rrf_k: Annotated[StrictInt, Field(ge=1, le=100000)]
    leg_weight_dense: FiniteFloat
    leg_weight_lexical: FiniteFloat
    rerank_input_cap: Limit
    dedupe_by_parent: StrictBool


class RetrieveStageTimeouts(_Contract):
    search: TimeoutMs
    fuse: TimeoutMs
    dedupe: TimeoutMs


class RetrieveDateRange(_Contract):
    from_: DateText | None = Field(default=None, alias="from")
    to: DateText | None = None
    include_undated: StrictBool | None = None


class RetrieveInvoiceFilter(_Contract):
    supplier: Annotated[str, Field(max_length=512)] | None = None
    amount_min: Number | None = None
    amount_max: Number | None = None
    currency: Annotated[str, Field(max_length=8)] | None = None


class RetrieveSearchFilters(_Contract):
    """The members of the TS RetrievalFilters that buildRpcArgs and scopeArgs read; each one can only narrow the search."""

    current_only: TrueFlag
    date_range: RetrieveDateRange | None = None
    sources: SourceList | None = None
    document_ids: DocumentIdList | None = None
    doc_types: DocTypeList | None = None
    languages: LanguageList | None = None
    invoice: RetrieveInvoiceFilter | None = None
    scopes: ScopeList | None = None
    scopes_include_untagged: TrueFlag | None = None
    effective_on: DateText | None = None


class RetrieveVersionRange(_Contract):
    from_: DateText | None = Field(default=None, alias="from")
    to: DateText | None = None


class RetrieveVariantRetry(_Contract):
    """Plan 08-21 (D-08 of Phase 6.2): a filtered sub-question variant whose first search finds nothing is searched once more with
    the shared filters, while the budget allows. Present exactly when the variant's own filters are not the shared ones."""

    sub_question_index: Annotated[StrictInt, Field(ge=0, le=MAX_SUB_QUESTION_INDEX)]
    filters: RetrieveSearchFilters


class RetrieveVariantSearch(_Contract):
    index: Annotated[StrictInt, Field(ge=0, lt=MAX_VARIANTS)]
    embedding_profile_id: Annotated[str, Field(min_length=1, max_length=128)]
    dense_vector: Annotated[list[FiniteFloat], Field(max_length=MAX_VECTOR_COMPONENTS)] | None
    lexical_tokens: LexicalTokenList
    lexical_languages: LanguageList | None = None
    dense_limit: Limit
    lexical_limit: Limit
    dense_factor: FiniteFloat = 1.0
    filters: RetrieveSearchFilters
    chunking_profile_override: ChunkingOverride | None = None
    version_scope: Literal["current", "all"] | RetrieveVersionRange | None = None
    identifiers_norm: IdentifierList | None = None
    retry: RetrieveVariantRetry | None = None


VariantIndex = Annotated[StrictInt, Field(ge=0, lt=MAX_VARIANTS)]


class RetrieveTracking(_Contract):
    """Plan 08-21: the fuse stage's standalone anchoring and similarity tracking (trackStandalone); translated_indexes is set only
    while the translated refusal floor is effective (trackTranslated). Indexes are variant indexes; a null standalone index reads
    0 for every hit, as standaloneVariantIndex -1 does."""

    standalone_index: VariantIndex | None = None
    translated_indexes: Annotated[list[VariantIndex], Field(max_length=MAX_VARIANTS)] = Field(default_factory=list)


class RetrieveLexicalScoring(_Contract):
    """Plan 08-21 Task 3 (D-28): BM25 lexical scoring as lexicalScoringArg sends it, present only while bm25 is the effective mode.
    k1 and b come from the server configuration; df_mode is set only for cluster document frequencies (D-49)."""

    k1: Annotated[float, Field(strict=True, allow_inf_nan=False, ge=0.5, le=3)]
    b: Annotated[float, Field(strict=True, allow_inf_nan=False, ge=0, le=1)]
    df_mode: Literal["cluster"] | None = None


class RetrieveRerankerDescriptor(_Contract):
    """Plan 08-22: the hosted reranker a request resolved to; its scores are calibrated (descriptorFor in rank.ts)."""

    id: Literal["cohere", "voyage"]
    model: Annotated[str, Field(min_length=1, max_length=128)]


class RetrieveRerankRecord(_Contract):
    """Plan 08-22: a rerank stage TS resolved without a vendor call. Python writes this record and refuses on its gate state.
    A disabled stage has reason disabled and no reranker; a skipped one has reason failed or timeout and its reranker."""

    action: Literal["record"]
    status: Literal["disabled", "skipped"]
    reason: Literal["disabled", "failed", "timeout"]
    detail: Annotated[str, Field(max_length=256)] | None = None
    reranker: RetrieveRerankerDescriptor | None = None


class RetrieveRerankCall(_Contract):
    """Plan 08-22c: a hosted rerank call TS resolved (provider, model, query, spans, timeout and the success detail). The key and the
    base URL are never sent: the sidecar reads them from its own settings."""

    action: Literal["call"]
    provider: Literal["cohere", "voyage"]
    model: Annotated[str, Field(min_length=1, max_length=128)]
    query: Annotated[str, Field(max_length=MAX_RERANK_QUERY_CHARS)]
    want_spans: StrictBool
    timeout_ms: TimeoutMs
    detail: Annotated[str, Field(min_length=1, max_length=256)]


class RetrieveRefusalCell(_Contract):
    """One threshold cell (eval/config/refusal-thresholds.json) as TS loaded it; Python never reads the file."""

    key: Annotated[str, Field(min_length=1, max_length=512)]
    status: RefusalCellStatus
    threshold: FiniteFloat | None
    source: RefusalCellSource
    tokenizer_version: Count
    rerank_text_version: Count


class RetrieveRefusalPlan(_Contract):
    """Plan 08-22: what decideRefusal and similarityFloor read, resolved by TS. Floors are carried as parsed, never rounded."""

    timeout_ms: TimeoutMs
    threshold_enabled: StrictBool
    fixture_cells_allowed: StrictBool
    query_language: Language | None
    gate_languages: Annotated[list[Language], Field(max_length=MAX_GATE_LANGUAGES)]
    rag_mode: Literal["strict", "balanced", "flexible", "bypass"] | None
    lexical_version: Count
    rerank_text_version: Count
    cells: Annotated[list[RetrieveRefusalCell], Field(max_length=MAX_RANK_CELLS)] = Field(default_factory=list)
    floor_text: FiniteFloat
    floor_image: FiniteFloat
    floor_standalone: StrictBool
    floor_translated: StrictBool


class RetrieveRankPlan(_Contract):
    """Plan 08-22 (PYR-04, D-23): the rank stages Python runs after dedupe, as TS resolved them (TS resolves, Python executes)."""

    rerank: Annotated[RetrieveRerankRecord | RetrieveRerankCall, Field(discriminator="action")]
    refusal: RetrieveRefusalPlan


class RetrieveSearchPayload(_Contract):
    """What the app asks Python to search. No tenant, user, organization, access or profile member: those come from the token."""

    request_id: RequestId
    scan: RetrieveScanArgs
    params: RetrieveCoreParams
    timeouts_ms: RetrieveStageTimeouts
    variants: list[RetrieveVariantSearch] = Field(min_length=1, max_length=MAX_VARIANTS)
    filter_retry_budget: Annotated[StrictInt, Field(ge=0, le=MAX_FILTER_RETRY_BUDGET)] = 0
    tracking: RetrieveTracking | None = None
    lexical_scoring: RetrieveLexicalScoring | None = None
    rank: RetrieveRankPlan | None = None


class RetrieveRequest(_Contract):
    """The retrieve endpoint's body: the signed token and the search payload as one JSON string, hashed byte for byte into the token's bh."""

    contract_version: ContractVersion
    token: Annotated[str, Field(min_length=1, max_length=MAX_TOKEN_LENGTH)]
    payload: Annotated[str, Field(min_length=1, max_length=MAX_PAYLOAD_LENGTH)]


# --- the result ---------------------------------------------------------------------------------------------------------


class RetrieveHitDocument(_Contract):
    filename: str
    created_at: str | None
    metadata: dict[str, Any]
    content_preview: str


class RetrieveHit(_Contract):
    """What mapRow returns, in snake_case."""

    rank: Count
    chunk_id: Annotated[str, Field(min_length=1, max_length=256)]
    document_id: Annotated[str, Field(min_length=1, max_length=256)]
    parent_id: str | None
    content: str
    metadata: dict[str, Any]
    chunk_index: Count | None
    section_path: list[str]
    chunk_kind: str | None
    similarity: FiniteFloat | None
    lexical_score: FiniteFloat | None
    doc_type: str | None
    language: str | None
    document: RetrieveHitDocument
    dup_cluster_id: str | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    is_current: StrictBool | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    document_version: Number | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=_optional_any_schema)


class RetrieveFusedHit(_Contract):
    hit: RetrieveHit
    score: FiniteFloat
    ranks: dict[str, Count]
    standalone_similarity: FiniteFloat | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    translated_similarity: FiniteFloat | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)


class RetrieveFilterRetry(_Contract):
    """One entry per variant that carried a retry, in variant order (VariantFilterRetry of the TS search stage)."""

    sub_question_index: Annotated[StrictInt, Field(ge=0, le=MAX_SUB_QUESTION_INDEX)]
    retried: StrictBool
    retry_skipped_cap: StrictBool


class RetrieveDedupeCounts(_Contract):
    candidates_in: Count
    deduped: Count
    rerank_input: Count
    capped_from: Count


class RetrieveStageRecord(_Contract):
    name: CoreStageName
    status: StageRunStatus
    reason: StageFailureReason | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    started_ms: ClockMs
    ended_ms: ClockMs
    candidates_in: Count | None = None
    candidates_out: Count | None = None
    counts: dict[str, Count] | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    detail: Annotated[str, Field(max_length=1024)] | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )


class RetrieveRefusalRecord(_Contract):
    """RefusalRecord of src/lib/rag/refusal/types.ts in snake_case; scores and thresholds as computed, never rounded."""

    decision: Literal["refuse", "answer", "not_applied"]
    basis: Literal["rerank_threshold", "similarity_floor", "none"]
    reason: Annotated[str, Field(pattern=r"^[a-z][a-z_]{0,63}$")]
    top_score: FiniteFloat | None
    threshold: FiniteFloat | None
    cell_key: Annotated[str, Field(max_length=512)] | None


class RetrieveRerankSpan(_Contract):
    start: StrictInt
    end: StrictInt
    score: FiniteFloat


RerankUsageKey = Annotated[str, Field(max_length=MAX_RERANK_USAGE_KEY_CHARS)]


class RetrieveRerankOutcome(_Contract):
    """The rerank status; for a call (plan 08-22c) the scores aligned with fused_hits (unrounded), the rerank order as fused-hit
    indexes, the spans when the plan asked for them, and the vendor usage."""

    status: Literal["ok", "skipped", "disabled"]
    scores: Annotated[list[FiniteFloat], Field(max_length=MAX_LIMIT)] | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    order: Annotated[list[Count], Field(max_length=MAX_LIMIT)] | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    spans: Annotated[list[list[RetrieveRerankSpan] | None], Field(max_length=MAX_LIMIT)] | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    usage: Annotated[dict[RerankUsageKey, FiniteFloat], Field(max_length=MAX_RERANK_USAGE_ENTRIES)] | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )


class RetrieveRefusalOutcome(_Contract):
    """The final routing record and the threshold gate's own record (RankStagesOutput.decision and .gate)."""

    decision: RetrieveRefusalRecord
    gate: RetrieveRefusalRecord


class RetrieveRankResult(_Contract):
    """Plan 08-22: the rank stages' outcome for a request that sent a RetrieveRankPlan (the rerank status and the refusal records).
    Plan 08-22c: a call the sidecar cannot serve (no key, or an unusable base URL) returns only `unserved`, and TS ranks."""

    unserved: Literal["rerank_key_missing", "rerank_unconfigured"] | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    rerank: RetrieveRerankOutcome | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    refusal: RetrieveRefusalOutcome | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)


class RetrieveResult(_Contract):
    """The core's reply; request_id echoes the payload's."""

    contract_version: ContractVersion
    request_id: RequestId
    fused_hits: list[RetrieveFusedHit] = Field(max_length=MAX_LIMIT)
    dedupe_counts: RetrieveDedupeCounts
    dense_modes: list[DenseMode | None] = Field(max_length=MAX_VARIANTS)
    stages: list[RetrieveStageRecord] = Field(max_length=MAX_STAGE_RECORDS)
    rpc_calls: Count
    filter_retries: Annotated[list[RetrieveFilterRetry], Field(max_length=MAX_VARIANTS)] | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    rank: RetrieveRankResult | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)


# --- the signed tenant token --------------------------------------------------------------------------------------------

# RetrieveTenantToken._claims_rule as JSON Schema: scripts/gen-zod.mjs turns the if/then into a Zod refinement. The first anyOf binds the
# access mode to its keys and set hash, the second the tenant key's kind to uid and oid. JSON Schema cannot say that the uuid after
# "u:" or "o:" equals uid or oid; the model validator below and both verifiers (retrieve-token.ts, retrieval/token.py) hold that part.
_CLAIMS_RULE: dict[str, Any] = {
    "if": {"type": "object", "required": ["am", "ak", "ash", "tk", "uid", "oid"]},
    "then": {
        "allOf": [
            {
                "anyOf": [
                    {
                        "type": "object",
                        "properties": {
                            "am": {"const": "keys"},
                            "ak": {"type": "array", "minItems": 1},
                            "ash": {"type": "string"},
                        },
                        "required": ["am", "ak", "ash"],
                    },
                    {
                        "type": "object",
                        "properties": {
                            "am": {"enum": ["off", "admin_all"]},
                            "ak": {"type": "array", "maxItems": 0},
                            "ash": {"type": "null"},
                        },
                        "required": ["am", "ak", "ash"],
                    },
                ]
            },
            {
                "anyOf": [
                    {
                        "type": "object",
                        "properties": {"tk": {"const": "s:default"}, "uid": {"type": "null"}, "oid": {"type": "null"}},
                        "required": ["tk", "uid", "oid"],
                    },
                    {
                        "type": "object",
                        "properties": {"tk": {"type": "string", "pattern": "^u:"}, "uid": {"type": "string"}, "oid": {"type": "null"}},
                        "required": ["tk", "uid", "oid"],
                    },
                    {
                        "type": "object",
                        "properties": {"tk": {"type": "string", "pattern": "^o:"}, "oid": {"type": "string"}},
                        "required": ["tk", "oid"],
                    },
                ]
            },
        ]
    },
}


class RetrieveTenantToken(_Contract):
    """The claims Next.js signs (D-10, D-11). The tenant key, access mode, access keys and profile come from here only."""

    model_config = ConfigDict(json_schema_extra=_CLAIMS_RULE)

    v: ContractVersion
    aud: Literal["rag-retrieve"]
    iat: TokenTime
    exp: TokenTime
    jti: Annotated[str, Field(pattern=JTI_PATTERN)]
    tk: Annotated[str, Field(pattern=TOKEN_TENANT_KEY_PATTERN)]
    uid: TokenUuid | None
    oid: TokenUuid | None
    pf: TokenProfile
    am: AccessMode
    ak: list[Annotated[str, Field(pattern=ACCESS_KEY_PATTERN)]] = Field(max_length=MAX_ACCESS_KEYS)
    ash: Hex64 | None
    bh: Hex64

    @model_validator(mode="after")
    def _claims_rule(self) -> RetrieveTenantToken:
        """Only what mintRetrieveToken can sign from a TenantScope and scopeAccessFilter (stage-2 WR-02)."""
        if self.am == "keys" and (len(self.ak) == 0 or self.ash is None):
            raise ValueError("access mode keys needs at least one key and a set hash")
        if self.am != "keys" and (len(self.ak) > 0 or self.ash is not None):
            raise ValueError(f"access mode {self.am} carries no keys and no set hash")
        if self.tk == "s:default":
            if self.uid is not None or self.oid is not None:
                raise ValueError("the single tenant carries no user and no organization")
        elif self.tk.startswith("u:"):
            if self.uid != self.tk[2:] or self.oid is not None:
                raise ValueError("a personal tenant key names its user and no organization")
        elif self.oid != self.tk[2:]:
            raise ValueError("an organization tenant key names its organization")
        return self
