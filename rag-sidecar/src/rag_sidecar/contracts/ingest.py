from datetime import date
from typing import Annotated, Literal, get_args

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .languages import LANGUAGE_CODES, Language, build_language_type
from .omit import OmitNoneModel, omit_default_schema, omit_none_schema

DocType = Literal[
    "general",
    "financial_report",
    "contract_legal",
    "invoice_receipt",
    "product_technical",
    "scanned_image",
]
DocTypeChoice = Literal[
    "auto",
    "general",
    "financial_report",
    "contract_legal",
    "invoice_receipt",
    "product_technical",
    "scanned_image",
]
ParserPreference = Literal["configured", "docling", "llamaparse"]
TableMode = Literal["off", "fast", "accurate"]
OcrLanguage = Language
ChunkerKind = Literal["markdown_sections", "legal_clauses", "table_aware", "invoice", "image_caption", "rule_sections"]
Extractor = Literal["dates", "financial", "invoice", "urls"]
Tier = Literal["fast", "structured", "premium"]
RuleKind = Literal["phrase", "regex"]
RuleSeverity = Literal["low", "medium", "high"]
RuleLanguage = build_language_type(LANGUAGE_CODES, extra=("any",))
RuleTier = Literal["base", "layer2"]
CarrierKind = Literal["body", "link_text", "link_target", "table_cell", "image_text", "conversation_turn", "hidden_span"]
ViewKind = Literal["base", "joined", "spaced_letters", "tag_decoded", "folded", "decoded"]
DetectionMethod = Literal["rules", "llm"]
InputFormat = Literal["pdf", "docx", "html", "image", "json_docling"]
ParserUsed = Literal["docling", "llamaparse", "text"]
JobStatus = Literal["queued", "running", "succeeded", "failed", "expired"]
TaxIdScheme = Literal["it_iva", "cn_uscc", "eu_vat", "unknown"]
Tokenizer = Literal["cl100k_base"]

_TIER_ORDER = {"fast": 0, "structured": 1, "premium": 2}
_PATTERN_MAX_LENGTH = 200
_SAFE_NAME = r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$"
_DECIMAL = r"^-?\d+(\.\d{1,4})?$"

JobId = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,64}$")]
ArtifactName = Annotated[str, Field(pattern=_SAFE_NAME)]
Decimal = Annotated[str, Field(pattern=_DECIMAL)]


class _Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


def _require_unique(values: list[str], what: str) -> list[str]:
    if len(set(values)) != len(values):
        raise ValueError(f"{what} must not repeat a value")
    return values


def has_backreference(pattern: str) -> bool:
    """True when a regex uses a numbered, named (JS) or (?P=name) back-reference; escaped backslashes are skipped."""
    index = 0
    while index < len(pattern):
        char = pattern[index]
        if char == "\\":
            following = pattern[index + 1 : index + 2]
            if following != "" and "1" <= following <= "9":
                return True
            if following == "k" and pattern[index + 2 : index + 3] == "<":
                return True
            index += 2
            continue
        if pattern.startswith("(?P=", index):
            return True
        index += 1
    return False


class DoclingOptions(_Contract):
    ocr: bool
    force_full_page_ocr: bool
    table_mode: TableMode
    heading_hierarchy: bool
    generate_picture_images: bool


class ParserSettings(_Contract):
    preference: list[ParserPreference] = Field(min_length=1)
    docling: DoclingOptions
    ocr_languages: list[OcrLanguage] = Field(min_length=1)

    @field_validator("preference")
    @classmethod
    def _preference_unique(cls, value: list[str]) -> list[str]:
        return _require_unique(value, "parser preference")

    @field_validator("ocr_languages")
    @classmethod
    def _languages_unique(cls, value: list[str]) -> list[str]:
        return _require_unique(value, "ocr_languages")


SECTION_HIT_LINE_MAX_LENGTH = 1000
SECTION_HITS_MAX = 5000
RuleRowId = Annotated[str, Field(pattern=r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")]
SectionName = Annotated[str, Field(min_length=1, max_length=80)]
SectionLevel = Annotated[int, Field(ge=1, le=6)]
SectionHitLine = Annotated[str, Field(min_length=1, max_length=SECTION_HIT_LINE_MAX_LENGTH)]


def _omit_unset(value: object) -> bool:
    return value is None


class SectionHeadingHit(_Contract):
    """Canonical heading a matched line opens (Phase 3.3 D-17)."""

    name: SectionName
    level: SectionLevel
    restart: bool = False


class ResolvedSectionRules(_Contract):
    """Plain heading-hit data the `rule_sections` chunker reads (Phase 3.3 D-17, D-19); no pattern reaches a chunker."""

    rule_set_id: RuleRowId
    version: int = Field(ge=1)
    skip_toc: bool = True
    toc_min_run: int = Field(default=3, ge=2, le=20)
    hits: dict[SectionHitLine, SectionHeadingHit] = Field(max_length=SECTION_HITS_MAX)

    @field_validator("hits")
    @classmethod
    def _keys_are_trimmed(cls, value: dict[str, SectionHeadingHit]) -> dict[str, SectionHeadingHit]:
        for key in value:
            if key.strip() != key:
                raise ValueError("hit keys must be trimmed line text")
        return value


class ChunkerSettings(_Contract):
    kind: ChunkerKind
    max_tokens: int = Field(ge=64, le=4096)
    overlap_tokens: int = Field(ge=0)
    repeat_table_header: bool
    min_chunk_tokens: int = Field(ge=0)
    clause_patterns: list[str] = Field(default_factory=list)
    lead_in_phrases: list[str] = Field(default_factory=list)
    section_rules: ResolvedSectionRules | None = Field(
        default=None, exclude_if=_omit_unset, json_schema_extra=omit_none_schema
    )

    @model_validator(mode="after")
    def _budgets_are_consistent(self) -> "ChunkerSettings":
        if self.overlap_tokens >= self.max_tokens:
            raise ValueError("overlap_tokens must be smaller than max_tokens")
        if self.min_chunk_tokens > self.max_tokens:
            raise ValueError("min_chunk_tokens must not exceed max_tokens")
        return self


class EmbeddingTextTemplate(_Contract):
    version: int = Field(ge=1)
    header: str | None = Field(default=None, max_length=200)


class ParentChild(_Contract):
    parent_max_tokens: int = Field(ge=64, le=16384)
    child_max_tokens: int = Field(ge=32, le=4096)

    @model_validator(mode="after")
    def _child_fits_in_parent(self) -> "ParentChild":
        if self.child_max_tokens >= self.parent_max_tokens:
            raise ValueError("child_max_tokens must be smaller than parent_max_tokens")
        return self


class ProcessingProfile(_Contract):
    id: str = Field(pattern=r"^[a-z][a-z_]*@[1-9][0-9]*$")
    version: int = Field(ge=1)
    doc_type: DocType
    parser: ParserSettings
    chunker: ChunkerSettings
    extractors: list[Extractor]
    embedding_text_template: EmbeddingTextTemplate
    scan_injection: bool
    min_tier: Tier | None = None
    max_tier: Tier | None = None
    parent_child: ParentChild | None = None

    @field_validator("extractors")
    @classmethod
    def _extractors_unique(cls, value: list[str]) -> list[str]:
        return _require_unique(value, "extractors")

    @model_validator(mode="after")
    def _identity_and_tiers_are_consistent(self) -> "ProcessingProfile":
        if self.id != f"{self.doc_type}@{self.version}":
            raise ValueError("id must equal <doc_type>@<version>")
        if self.min_tier and self.max_tier and _TIER_ORDER[self.min_tier] > _TIER_ORDER[self.max_tier]:
            raise ValueError("min_tier must not rank above max_tier")
        return self


class ProcessingProfileSet(_Contract):
    schema_version: Literal[1] = 1
    profiles: list[ProcessingProfile]

    @model_validator(mode="after")
    def _one_profile_per_doc_type(self) -> "ProcessingProfileSet":
        seen = [profile.doc_type for profile in self.profiles]
        if len(set(seen)) != len(seen):
            raise ValueError("a doc type must have exactly one profile")
        missing = sorted(set(get_args(DocType)) - set(seen))
        if missing:
            raise ValueError(f"missing profiles for doc types: {', '.join(missing)}")
        return self


def _omit_none(value: object) -> bool:
    return value is None


def _omit_none_unique(schema: dict) -> None:
    omit_none_schema(schema)
    schema["uniqueItems"] = True


class InjectionRule(_Contract):
    """A scan rule. The tier fields are optional and left out of the dump while unset, so a rule without them is today's rule (D-15, R-8)."""

    id: str = Field(pattern=r"^[a-z0-9][a-z0-9._-]{1,63}$")
    language: RuleLanguage
    pattern: str = Field(min_length=1, max_length=_PATTERN_MAX_LENGTH)
    kind: RuleKind
    severity: RuleSeverity
    tier: RuleTier = Field(
        default="base", exclude_if=lambda value: value == "base", json_schema_extra=omit_default_schema
    )
    carriers: list[CarrierKind] | None = Field(
        default=None, min_length=1, exclude_if=_omit_none, json_schema_extra=_omit_none_unique
    )
    views: list[ViewKind] | None = Field(
        default=None, min_length=1, exclude_if=_omit_none, json_schema_extra=_omit_none_unique
    )
    family: int | None = Field(default=None, ge=1, le=7, exclude_if=_omit_none, json_schema_extra=omit_none_schema)

    @model_validator(mode="after")
    def _regex_has_no_backreference(self) -> "InjectionRule":
        if self.kind == "regex" and has_backreference(self.pattern):
            raise ValueError("regex rules must not use back-references")
        return self

    @model_validator(mode="after")
    def _tiers_do_not_blur(self) -> "InjectionRule":
        if self.tier == "base":
            if self.carriers is not None or self.views is not None or self.family is not None:
                raise ValueError("a base rule sets no carriers, views or family")
            return self
        if self.family is None:
            raise ValueError("a layer2 rule needs its family")
        if self.carriers is not None:
            _require_unique(list(self.carriers), "carriers")
        if self.views is not None:
            _require_unique(list(self.views), "views")
        return self


class InjectionRuleSet(_Contract):
    schema_version: Literal[1] = 1
    rules: list[InjectionRule]

    @model_validator(mode="after")
    def _rule_ids_are_unique(self) -> "InjectionRuleSet":
        ids = [rule.id for rule in self.rules]
        if len(set(ids)) != len(ids):
            raise ValueError("rule ids must be unique")
        return self


class DocTypeDetection(_Contract):
    doc_type: DocType
    confidence: float = Field(ge=0, le=1)
    signals: list[str]
    method: DetectionMethod



def check_language_selection(languages: list[str], primary: str | None) -> None:
    """Shared rule of the Phase 3.2 language fields: no repeats, and a primary only from the selected languages."""
    _require_unique(languages, "languages")
    if primary is not None and primary not in languages:
        raise ValueError("primary_language must be one of languages")


class ParseJobRequest(_Contract):
    """Body of `POST /v1/parse/jobs`.

    The Phase 3.2 fields default to today's behaviour and the app sends them only when they differ from it. The
    model keeps extra="forbid", so an older sidecar rejects a request carrying them: deploy the sidecar first.
    """

    profile_id: str = Field(pattern=r"^[a-z][a-z_]*@[1-9][0-9]*$")
    profile_version: int = Field(ge=1)
    docling: DoclingOptions
    ocr_languages: list[OcrLanguage] = Field(min_length=1)
    tokenizer: Tokenizer = "cl100k_base"
    max_tokens: int = Field(ge=64, le=4096)
    repeat_table_header: bool
    input_format: InputFormat | None = None
    page_cap: int | None = Field(default=None, ge=1)
    # Phase 3.2 (D-13, D-20): defaults reproduce the behaviour before this phase.
    language_aware: bool = False
    languages: list[Language] = Field(default_factory=list)
    primary_language: Language | None = None
    carry_table_header: bool = False

    @field_validator("ocr_languages")
    @classmethod
    def _languages_unique(cls, value: list[str]) -> list[str]:
        return _require_unique(value, "ocr_languages")

    @model_validator(mode="after")
    def _language_selection(self) -> "ParseJobRequest":
        check_language_selection(self.languages, self.primary_language)
        return self


class ParseJobAccepted(_Contract):
    job_id: JobId


class ParseChunk(OmitNoneModel):
    _omit_when_none = ("table_header_carried",)

    text: str
    contextualized_text: str
    headings: list[str]
    pages: list[Annotated[int, Field(ge=1)]]
    is_table: bool
    table_header: str | None = None
    # D-20: true on a chunk of a table that took a carried header; left out of the serialised chunk otherwise.
    table_header_carried: bool | None = Field(default=None, json_schema_extra=omit_none_schema)

    @model_validator(mode="after")
    def _only_table_chunks_have_a_header(self) -> "ParseChunk":
        if self.table_header is not None and not self.is_table:
            raise ValueError("table_header is only allowed on table chunks")
        if self.table_header_carried is not None and not self.is_table:
            raise ValueError("table_header_carried is only allowed on table chunks")
        return self


class ParsePicture(_Contract):
    page: int = Field(ge=1)
    bbox: list[float] = Field(min_length=4, max_length=4)
    image_ref: ArtifactName
    page_area_share: float = Field(ge=0, le=1)


class ParseResult(_Contract):
    markdown: str
    chunks: list[ParseChunk]
    pictures: list[ParsePicture]
    page_count: int = Field(ge=0)
    language: str | None = Field(default=None, pattern=r"^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$")
    parser: ParserUsed
    parser_version: str
    warnings: list[str] = Field(default_factory=list)
    partial: bool = False
    artifacts: list[ArtifactName] = Field(default_factory=list)
    text_layer_page_share: float | None = Field(default=None, ge=0, le=1)


class ParseJobState(_Contract):
    job_id: JobId
    status: JobStatus
    result: ParseResult | None = None
    error_class: str | None = Field(default=None, pattern=r"^[a-z][a-z0-9_]{0,63}$")

    @model_validator(mode="after")
    def _terminal_states_carry_their_outcome(self) -> "ParseJobState":
        if (self.status == "succeeded") != (self.result is not None):
            raise ValueError("a result is present exactly when the job succeeded")
        if (self.status == "failed") != (self.error_class is not None):
            raise ValueError("an error_class is present exactly when the job failed")
        return self


class InvoiceExtractRequest(_Contract):
    markdown: str = Field(min_length=1, max_length=2_000_000)
    tables: list[Annotated[str, Field(max_length=500_000)]] = Field(default_factory=list, max_length=500)
    language_hint: OcrLanguage | None = None


class InvoiceParty(_Contract):
    name: str | None = None
    tax_id: str | None = None
    tax_id_scheme: TaxIdScheme = "unknown"


class InvoiceLineItem(_Contract):
    description: str
    quantity: Decimal | None = None
    unit_price: Decimal | None = None
    amount: Decimal | None = None
    tax_rate: Decimal | None = None


class InvoiceFields(_Contract):
    invoice_number: str | None = None
    issue_date: date | None = None
    due_date: date | None = None
    supplier: InvoiceParty = Field(default_factory=InvoiceParty)
    buyer: InvoiceParty = Field(default_factory=InvoiceParty)
    currency: str | None = Field(default=None, pattern=r"^[A-Z]{3}$")
    net_total: Decimal | None = None
    tax_total: Decimal | None = None
    gross_total: Decimal | None = None
    line_items: list[InvoiceLineItem] = Field(default_factory=list)
    confidence: float = Field(ge=0, le=1)
    errors: list[str] = Field(default_factory=list)
