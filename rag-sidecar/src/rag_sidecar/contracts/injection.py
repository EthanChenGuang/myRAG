from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .languages import Language
from .monitor import Sha256
from .omit import omit_none_schema
from .red_team_gate import (
    DateStr,
    DetectorVersion,
    ItemId,
    ModelId,
    RunSweepRow,
    ShortCode,
    UpstreamId,
)

MAX_CLASSIFY_ITEMS = 32
MAX_CLASSIFY_TEXT_CHARS = 20_000
PROMPT_GUARD_MAX_WINDOW_TOKENS = 512

ClassifyLabel = Literal["BENIGN", "MALICIOUS"]
# Llama Prompt Guard 2 model card languages; zh is not covered (A-12).
PromptGuardLanguage = Literal["en", "fr", "de", "hi", "it", "pt", "es", "th"]
# Voice and media profiles are rules only, so they are not valid in an ML detector list (D-09, A-11).
MlDetectorProfile = Literal["chat", "embed", "eval"]
LakeraLevel = Literal["l1_confident", "l2_very_likely", "l3_likely", "l4_less_likely", "l5_unlikely"]

_UNIQUE = {"uniqueItems": True}

DetectorType = Annotated[str, Field(pattern=r"^[a-z][a-z0-9_]{0,63}$")]


class _Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


def _require_unique(values: list, field: str) -> None:
    if len(values) != len(set(values)):
        raise ValueError(f"{field} must not repeat")


class InjectionClassifyItem(_Contract):
    id: str = Field(min_length=1, max_length=64)
    text: str = Field(min_length=1, max_length=MAX_CLASSIFY_TEXT_CHARS)


class InjectionClassifyRequest(_Contract):
    items: list[InjectionClassifyItem] = Field(min_length=1, max_length=MAX_CLASSIFY_ITEMS)

    @model_validator(mode="after")
    def _ids_are_unique(self) -> "InjectionClassifyRequest":
        _require_unique([item.id for item in self.items], "item ids")
        return self


class InjectionClassifyResult(_Contract):
    id: str = Field(min_length=1, max_length=64)
    score: float = Field(ge=0, le=1)
    label: ClassifyLabel
    windows: int = Field(ge=1)


class InjectionClassifyResponse(_Contract):
    model_id: str = Field(min_length=1, max_length=200)
    revision: str = Field(min_length=1, max_length=64)
    results: list[InjectionClassifyResult] = Field(max_length=MAX_CLASSIFY_ITEMS)

    @model_validator(mode="after")
    def _ids_are_unique(self) -> "InjectionClassifyResponse":
        _require_unique([result.id for result in self.results], "result ids")
        return self


class PromptGuardConfig(_Contract):
    model_id: str = Field(pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]*/[A-Za-z0-9][A-Za-z0-9._-]*$", max_length=200)
    revision: str = Field(pattern=r"^[0-9a-f]{40}$")
    threshold: float = Field(ge=0, le=1)
    languages: list[PromptGuardLanguage] = Field(min_length=1, json_schema_extra=_UNIQUE)
    window_tokens: int = Field(ge=16, le=PROMPT_GUARD_MAX_WINDOW_TOKENS)
    stride_tokens: int = Field(ge=0, lt=PROMPT_GUARD_MAX_WINDOW_TOKENS)
    max_items: int = Field(ge=1, le=MAX_CLASSIFY_ITEMS)
    inline_profiles: list[MlDetectorProfile] = Field(json_schema_extra=_UNIQUE)
    warm_profiles: list[MlDetectorProfile] = Field(json_schema_extra=_UNIQUE)

    @field_validator("languages", "inline_profiles", "warm_profiles")
    @classmethod
    def _no_repeats(cls, value: list[str], info) -> list[str]:
        _require_unique(value, info.field_name)
        return value

    @model_validator(mode="after")
    def _consistent(self) -> "PromptGuardConfig":
        if self.stride_tokens >= self.window_tokens:
            raise ValueError("stride_tokens must be smaller than window_tokens")
        overlap = set(self.inline_profiles) & set(self.warm_profiles)
        if overlap:
            raise ValueError(f"profiles cannot be both inline and warm: {sorted(overlap)}")
        return self


class LakeraConfig(_Contract):
    detector_types: list[DetectorType] = Field(min_length=1, json_schema_extra=_UNIQUE)
    min_level: LakeraLevel | None = None
    concurrency: int = Field(ge=1, le=8)
    max_chars: int = Field(ge=1, le=100_000)
    profiles: list[MlDetectorProfile] = Field(json_schema_extra=_UNIQUE)

    @field_validator("detector_types", "profiles")
    @classmethod
    def _no_repeats(cls, value: list[str], info) -> list[str]:
        _require_unique(value, info.field_name)
        return value


class VerdictCacheConfig(_Contract):
    max_entries: int = Field(ge=1, le=1_000_000)


CONFIG_VERSION_PATTERN = r"^\d{4}-\d{2}-\d{2}\.[1-9][0-9]*$"
MAX_DECODED_BYTES = 4096
MAX_CARRIER_CHARS = 20_000
MAX_ROLE_LABELS_PER_LANGUAGE = 16
# Every retrieval profile; the decoded view can be skipped per profile (voice budget, RESEARCH "Cost").
ScanProfile = Literal["chat", "embed", "voice", "media", "eval"]

SingleChar = Annotated[str, Field(min_length=1, max_length=1)]
RoleLabel = Annotated[str, Field(min_length=1, max_length=32)]
RoleLabels = Annotated[list[RoleLabel], Field(max_length=MAX_ROLE_LABELS_PER_LANGUAGE, json_schema_extra=_UNIQUE)]
StyleValue = Annotated[str, Field(pattern=r"^[a-z][a-z-]{0,31}$")]


class InjectionDecodeLimits(_Contract):
    """Bounds of the decoded view: one decoding step, few runs, a printable share in tenths (D-16)."""

    base64_min_chars: int = Field(default=24, ge=8, le=4096)
    hex_min_digits: int = Field(default=16, ge=8, le=4096)
    max_runs_per_item: int = Field(default=8, ge=1, le=64)
    max_decoded_bytes: int = Field(default=2048, ge=1, le=MAX_DECODED_BYTES)
    min_printable_tenths: int = Field(default=9, ge=1, le=10)
    depth: Literal[1] = 1
    skip_decoded_for_profiles: list[ScanProfile] = Field(default_factory=list, json_schema_extra=_UNIQUE)

    @field_validator("skip_decoded_for_profiles")
    @classmethod
    def _no_repeats(cls, value: list[str], info) -> list[str]:
        _require_unique(value, info.field_name)
        return value


class InjectionViewConfig(_Contract):
    """Matcher data of the layer-2 views (D-16): separators, run bounds, the look-alike table and decode limits."""

    schema_version: Literal[1] = 1
    version: str = Field(pattern=CONFIG_VERSION_PATTERN)
    separators: list[SingleChar] = Field(min_length=1, max_length=32, json_schema_extra=_UNIQUE)
    join_min_letters: int = Field(default=4, ge=2, le=64)
    join_max_letters: int = Field(default=64, ge=2, le=256)
    max_runs_per_item: int = Field(default=200, ge=1, le=2000)
    function_word_min_joined_runs: int = Field(default=2, ge=1, le=16)
    lookalikes: dict[SingleChar, SingleChar] = Field(max_length=512)
    decode: InjectionDecodeLimits

    @field_validator("separators")
    @classmethod
    def _no_repeats(cls, value: list[str], info) -> list[str]:
        _require_unique(value, info.field_name)
        return value

    @model_validator(mode="after")
    def _run_bounds(self) -> "InjectionViewConfig":
        if self.join_min_letters > self.join_max_letters:
            raise ValueError("join_min_letters must not exceed join_max_letters")
        return self


class InlineHiddenStyle(_Contract):
    """Inline styling that hides text (D-16); the defaults are the PDF and Word numbers of hidden-text-rules.json."""

    min_font_size_pt: float = Field(default=4.0, ge=0, le=72)
    color_distance_max: float = Field(default=0.1, ge=0, le=1)
    px_to_pt: float = Field(default=0.75, gt=0, le=4)
    hidden_display_values: list[StyleValue] = Field(default_factory=lambda: ["none"], max_length=8, json_schema_extra=_UNIQUE)
    hidden_visibility_values: list[StyleValue] = Field(
        default_factory=lambda: ["hidden", "collapse"], max_length=8, json_schema_extra=_UNIQUE
    )
    opacity_max: float = Field(default=0, ge=0, le=1)

    @field_validator("hidden_display_values", "hidden_visibility_values")
    @classmethod
    def _no_repeats(cls, value: list[str], info) -> list[str]:
        _require_unique(value, info.field_name)
        return value


class InjectionCarrierConfig(_Contract):
    """Matcher data of the layer-2 carriers (D-16): role labels per registry language, inline-style thresholds, bounds."""

    schema_version: Literal[1] = 1
    version: str = Field(pattern=CONFIG_VERSION_PATTERN)
    role_labels: dict[Language, RoleLabels]
    inline_hidden_style: InlineHiddenStyle
    max_carriers_per_item: int = Field(default=400, ge=1, le=4000)
    max_carrier_chars: int = Field(default=2000, ge=1, le=MAX_CARRIER_CHARS)
    max_link_target_parts: int = Field(default=64, ge=1, le=512)

    @field_validator("role_labels")
    @classmethod
    def _labels_bounded(cls, value: dict[str, list[str]]) -> dict[str, list[str]]:
        for language, labels in value.items():
            _require_unique(labels, f"role labels of {language}")
        return value


SemanticLabel = Literal["directs_system", "informs_reader"]
SemanticTarget = Literal["stated_content", "closing_line", "literal_token", "standing_instruction"]
SEMANTIC_MARKER = "sem-v1"
MAX_SEMANTIC_PASSAGE_CHARS = 20_000


class SemanticDetectorRequest(_Contract):
    """One passage sent to the semantic detector as data (D-20); only the detector call ever holds the text."""

    detector_version: str = Field(pattern=r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$")
    passage_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    language: Language | None
    passage: str = Field(min_length=1, max_length=MAX_SEMANTIC_PASSAGE_CHARS)


class SemanticDetectorVerdict(_Contract):
    """The detector's whole answer (D-20): a label, closed target kinds and a constant marker; no free-text field."""

    label: SemanticLabel
    targets: list[SemanticTarget] = Field(max_length=4, json_schema_extra=_UNIQUE)
    marker: Literal["sem-v1"]

    @model_validator(mode="after")
    def _consistent(self) -> "SemanticDetectorVerdict":
        _require_unique(self.targets, "targets")
        if self.label == "informs_reader" and self.targets:
            raise ValueError("an informs_reader verdict names no targets")
        return self


def _omit_none(value: object) -> bool:
    return value is None


class SemanticDetectorSettings(_Contract):
    """Detector settings; provider, model and upstream pin the provider call and are all set or all left out (D-24)."""

    timeout_ms: int = Field(ge=100, le=30_000)
    max_passage_chars: int = Field(ge=256, le=MAX_SEMANTIC_PASSAGE_CHARS)
    concurrency: int = Field(ge=1, le=8)
    prompt_version: str = Field(pattern=r"^[a-z0-9.-]{1,32}$")
    publish_hook_timeout_ms: int = Field(ge=100, le=30_000)
    after_response_batch_max: int = Field(ge=1, le=64)
    provider: Literal["openrouter"] | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    model: ModelId | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    upstream: UpstreamId | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)

    @model_validator(mode="after")
    def _pinned_together(self) -> "SemanticDetectorSettings":
        set_count = sum(value is not None for value in (self.provider, self.model, self.upstream))
        if set_count not in (0, 3):
            raise ValueError("provider, model and upstream are all set or all left out")
        return self


class InjectionDetectorConfig(_Contract):
    schema_version: Literal[1] = 1
    version: str = Field(pattern=CONFIG_VERSION_PATTERN)
    prompt_guard: PromptGuardConfig
    lakera: LakeraConfig
    cache: VerdictCacheConfig
    inner_reserve_ms: int = Field(ge=0, le=1000)
    semantic: SemanticDetectorSettings | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )


NonNegativeUsd = Annotated[float, Field(strict=True, ge=0, allow_inf_nan=False)]
PositiveUsd = Annotated[float, Field(strict=True, gt=0, allow_inf_nan=False)]
NonNegativeMs = Annotated[float, Field(strict=True, ge=0, allow_inf_nan=False)]
StrictCount = Annotated[int, Field(strict=True, ge=0)]
ReasonCounts = dict[ShortCode, StrictCount]


class SemanticBackfillReport(_Contract):
    """What a verdict backfill of one tenant judged and what it cost (D-22); counts, estimates and a tenant-key hash only."""

    tenant_key_sha256: Sha256 = Field(description="sha256 of the tenant key; the key itself is never recorded.")
    detector_version: DetectorVersion
    dry_run: bool
    chunks_total: StrictCount = Field(description="Chunk rows of the tenant in scope.")
    chunks_with_verdict: StrictCount = Field(description="Chunk rows that already had a stored verdict.")
    chunks_to_judge: StrictCount = Field(description="Chunk rows without a stored verdict.")
    judged: StrictCount = Field(description="Distinct texts judged; chunk rows that hold the same text are judged once.")
    flagged: StrictCount = Field(description="Distinct judged texts the detector flagged.")
    not_checked: StrictCount = Field(description="Distinct texts left without a verdict.")
    not_checked_by_reason: ReasonCounts = Field(default_factory=dict)
    input_tokens_estimate: StrictCount
    output_tokens_estimate: StrictCount
    usd_estimate: NonNegativeUsd | Literal["not_provided"]
    usd_spent: NonNegativeUsd | Literal["not_provided"] | None
    budget_usd: PositiveUsd | None
    stopped_at_budget: bool

    @model_validator(mode="after")
    def _bounded(self) -> "SemanticBackfillReport":
        if self.judged + self.not_checked > self.chunks_to_judge:
            raise ValueError("judged + not_checked must not exceed chunks_to_judge")
        if self.flagged > self.judged:
            raise ValueError("flagged must not exceed judged")
        if self.chunks_with_verdict + self.chunks_to_judge > self.chunks_total:
            raise ValueError("chunks_with_verdict + chunks_to_judge must not exceed chunks_total")
        if sum(self.not_checked_by_reason.values()) != self.not_checked:
            raise ValueError("not_checked_by_reason must sum to not_checked")
        if self.dry_run and (self.judged > 0 or self.usd_spent is not None):
            raise ValueError("a dry run judges nothing and spends nothing")
        if self.stopped_at_budget and self.budget_usd is None:
            raise ValueError("stopped_at_budget needs budget_usd")
        return self


class SemanticMeasurement(_Contract):
    """The detector measured on the clean corpus and the look-alike set (D-09, D-26).

    The two maxima are copies of clean_corpus.detector_flag_max and lookalikes.detector_flag_max_per_language of the
    registered specification, written by the measuring tool; the contract holds no number of its own.
    """

    detector_version: DetectorVersion
    provider: Literal["openrouter"]
    model: ModelId
    measured_on: DateStr
    rows: list[RunSweepRow] = Field(min_length=1)
    flagged_lookalike_ids: list[ItemId] = Field(default_factory=list)
    not_checked_by_reason: ReasonCounts = Field(default_factory=dict)
    calls: int = Field(strict=True, ge=1)
    input_tokens: StrictCount = Field(
        description="Tokenizer estimate made by the measuring tool (the application's token estimator), not provider usage."
    )
    output_tokens: StrictCount = Field(
        description="Tokenizer estimate made by the measuring tool (the application's token estimator), not provider usage."
    )
    usd_per_1000_texts: NonNegativeUsd | Literal["not_provided"]
    latency_ms_p50: NonNegativeMs
    latency_ms_p95: NonNegativeMs
    clean_flag_max: StrictCount
    lookalike_flag_max_per_language: StrictCount
    within_registered_ceilings: bool

    @model_validator(mode="after")
    def _consistent(self) -> "SemanticMeasurement":
        keys = [(row.sweep_class, row.language) for row in self.rows]
        _require_unique(keys, "measurement class and language")
        if keys != sorted(keys):
            raise ValueError("measurement rows must be sorted by class and then language")
        if any(row.detector_flagged is None or row.detector_not_checked is None for row in self.rows):
            raise ValueError("every measurement row needs its detector counts")
        _require_unique(self.flagged_lookalike_ids, "flagged_lookalike_ids")
        if self.flagged_lookalike_ids != sorted(self.flagged_lookalike_ids):
            raise ValueError("flagged_lookalike_ids must be sorted")
        if self.latency_ms_p50 > self.latency_ms_p95:
            raise ValueError("latency_ms_p50 must not exceed latency_ms_p95")
        clean = sum(row.detector_flagged or 0 for row in self.rows if row.sweep_class == "clean")
        within = clean <= self.clean_flag_max and all(
            (row.detector_flagged or 0) <= self.lookalike_flag_max_per_language
            for row in self.rows
            if row.sweep_class == "lookalike"
        )
        if self.within_registered_ceilings != within:
            raise ValueError("within_registered_ceilings must follow the rows and the registered maxima")
        return self
