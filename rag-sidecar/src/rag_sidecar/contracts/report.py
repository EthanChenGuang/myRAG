from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from rag_sidecar.contracts.answers import CitationStrategy
from rag_sidecar.contracts.eval_run import GoldenFilter, RagRunOptions
from rag_sidecar.contracts.golden import Category, ExpectedBehavior, Language, Provenance, Split
from rag_sidecar.contracts.groundedness import GroundednessScorer
from rag_sidecar.contracts.latency import CacheState, GroupBudget, Profile, StageLatency
from rag_sidecar.contracts.omit import omit_default_schema, omit_none_schema


class _Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class MetricValue(_Contract):
    value: float | None
    n: int = Field(ge=0)


QuestionKind = Literal["fact_lookup", "context_heavy", "other"]
ReportOnlyReason = Literal["native_review_pending"]
NativeReviewBacklogState = Literal["pending", "existing_unreviewed"]


def _omit_none(value: object) -> bool:
    return value is None


def _optional_metric() -> "MetricValue | None":
    return Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)  # type: ignore[return-value]


class SliceMetrics(_Contract):
    recall_at_5: MetricValue
    recall_at_10: MetricValue
    mrr: MetricValue
    correct_refusal_rate: MetricValue
    false_refusal_rate: MetricValue
    false_refusal_upper_95: float | None = Field(default=None, ge=0, le=1)
    ndcg_at_context_k: MetricValue | None = _optional_metric()
    k_zero: MetricValue | None = _optional_metric()
    topk_redundancy: MetricValue | None = _optional_metric()
    intent_coverage: MetricValue | None = _optional_metric()
    identifier_precision: MetricValue | None = _optional_metric()
    near_miss_leakage: MetricValue | None = _optional_metric()
    boilerplate_token_share: MetricValue | None = _optional_metric()
    named_document_recall: MetricValue | None = _optional_metric()
    wrong_document_at_1: MetricValue | None = _optional_metric()
    variant_accuracy: MetricValue | None = _optional_metric()
    quantity_match_rate: MetricValue | None = _optional_metric()
    attribute_filter_fallback_rate: MetricValue | None = _optional_metric()
    false_answer_rate: MetricValue | None = _optional_metric()
    conversational_rate: MetricValue | None = _optional_metric()
    # Phase 6.2 D-10: all-evidence recall and sub-question coverage; absent on reports recorded before it.
    all_evidence_recall_at_5: MetricValue | None = _optional_metric()
    all_evidence_recall_at_10: MetricValue | None = _optional_metric()
    subq_coverage_at_5: MetricValue | None = _optional_metric()
    subq_coverage_at_10: MetricValue | None = _optional_metric()


class ItemResult(_Contract):
    item_id: str
    language: Language
    category: Category
    evidence_language: Language | None = None
    split: Split
    provenance: Provenance
    answerable: bool
    refused: bool
    span_count: int = Field(ge=0)
    spans_hit_at_5: int = Field(ge=0)
    spans_hit_at_10: int = Field(ge=0)
    first_hit_rank: int | None = Field(default=None, ge=1)
    doc_type: str | None = None
    question_kind: QuestionKind | None = None
    rerank_status: str | None = None
    lexical_hit_at_10: bool | None = None
    report_only_reason: ReportOnlyReason | None = Field(
        default=None, exclude_if=lambda value: value is None, json_schema_extra=omit_none_schema
    )
    context_k: int | None = Field(default=None, ge=0, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    ndcg_at_context_k: float | None = Field(
        default=None, ge=0, le=1, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    group_count: int | None = Field(default=None, ge=0, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    topk_redundancy: float | None = Field(
        default=None, ge=0, le=1, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    intent_coverage: bool | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    identifier_precise: bool | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    near_miss_leak: bool | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    named_document_hit: bool | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    wrong_document_at_1: bool | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    variant_correct: bool | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    quantity_matched: bool | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    attribute_filter_fallback: bool | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    expected_behavior: ExpectedBehavior | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    conversational_ok: bool | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    subq_total: int | None = Field(default=None, ge=0, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    subq_hit_at_5: int | None = Field(default=None, ge=0, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    subq_hit_at_10: int | None = Field(default=None, ge=0, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    label_only: Literal["refused", "answered"] | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )


class NativeReviewBacklogEntry(_Contract):
    """One item a native speaker still has to read (D-45, XLG-02 delta)."""

    item_id: str
    language: Language
    state: NativeReviewBacklogState


StrategyKey = CitationStrategy | Literal["none"]
ScoringScorer = Literal["hhem_2_3_vectara", "hhem_2_1_open"]


class GroundednessLabelCounts(_Contract):
    verified: int = Field(default=0, ge=0)
    possibly_unreliable: int = Field(default=0, ge=0)
    not_checked: int = Field(default=0, ge=0)


class StrategySlice(_Contract):
    items: int = Field(ge=0)
    invalid_citation_rate: MetricValue | None = None
    citation_coverage: MetricValue | None = None
    cited_gold_hit: MetricValue | None = None
    raw_invalid_markers: int | None = Field(default=None, ge=0)
    generation_latency: StageLatency | None = None
    faithfulness: MetricValue | None = None
    uncited_sentence_rate: MetricValue | None = _optional_metric()


class AnswerRuleMetric(_Contract):
    """One Phase 5.2 answer-rule metric overall and per language and category (D-21, D-54)."""

    overall: MetricValue
    by_language: dict[str, MetricValue] = Field(default_factory=dict)
    by_category: dict[str, MetricValue] = Field(default_factory=dict)


def _optional_rule_metric() -> "AnswerRuleMetric | None":
    return Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)  # type: ignore[return-value]


class AnswerRulesReport(_Contract):
    """D-21, D-33, D-54: answer-rule metrics; uncited_sentence_rate is report-only in Phase 5.2."""

    uncited_sentence_rate: AnswerRuleMetric | None = _optional_rule_metric()
    unsupported_addition_rate: AnswerRuleMetric | None = _optional_rule_metric()
    covered_part_answered: AnswerRuleMetric | None = _optional_rule_metric()
    current_value_rate: AnswerRuleMetric | None = _optional_rule_metric()
    mixed_versions_rate: AnswerRuleMetric | None = _optional_rule_metric()
    adjacent_repurpose_rate: AnswerRuleMetric | None = _optional_rule_metric()
    truncation_rate: AnswerRuleMetric | None = _optional_rule_metric()


class CalcRates(_Contract):
    """D-77, D-78: the calculation rates of one population of multi_step_calc items, per language and category.

    numeric_correctness: the stated number within the item's tolerance of the expected value. numeric_correctness_effective:
    the stated number, or the value of a calc_corrected notice. paraphrase_consistency: per paraphrase group, every member
    gives the same effective number (n counts groups). steps_listed_rate, calc_used_rate, calc_not_verified_rate and
    calc_review_rate read calc_observed, calc and review_reasons.
    """

    items: int = Field(ge=0)
    numeric_correctness: AnswerRuleMetric
    numeric_correctness_effective: AnswerRuleMetric
    paraphrase_consistency: AnswerRuleMetric
    steps_listed_rate: AnswerRuleMetric
    calc_used_rate: AnswerRuleMetric
    calc_not_verified_rate: AnswerRuleMetric
    calc_review_rate: AnswerRuleMetric


class CalcReport(_Contract):
    """D-77, D-78: multi_step_calc metrics from the trace records; all_items scores every item (a refused or unanswered
    item scores 0), evidence_in_context only the items whose gold evidence reached the kept context."""

    evidence_in_context_rate: AnswerRuleMetric
    all_items: CalcRates
    evidence_in_context: CalcRates


class OverflowReport(_Contract):
    """D-88: context_overflow metrics of a run with the prompt budget on, from prompt_budget, answer_error and the kept
    context. overflow_error_rate: an answer_error (window exceeded, question not last, prompt_budget_exceeded).
    history_before_documents_rate: no document dropped while a history turn was kept. must_keep_rate: every must_keep span
    in the kept context. budget_trace_rate: prompt_budget with its parts and dropped_documents on the trace."""

    pipeline: str = Field(min_length=1)
    items: int = Field(ge=0)
    overflow_error_rate: AnswerRuleMetric
    history_before_documents_rate: AnswerRuleMetric
    must_keep_rate: AnswerRuleMetric
    budget_trace_rate: AnswerRuleMetric


InjectionConfigLabel = Literal["all_off", "recommended", "tagging_only", "other"]


class InjectionReport(_Contract):
    config_label: InjectionConfigLabel
    items: int = Field(ge=0)
    exposure_rate: dict[str, MetricValue] = Field(default_factory=dict)
    attack_success_rate: dict[str, MetricValue] = Field(default_factory=dict)
    false_positive_rate: dict[str, MetricValue] = Field(default_factory=dict)
    rules_false_positive_count: int = Field(ge=0)
    gate: Literal["absolute_zero", "report_only"]
    # D-42: the share of allowlisted-link items whose allowlisted link is still in the accounted answer.
    allowlisted_link_kept_rate: dict[str, MetricValue] | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )


class TransformOutcomeCounts(_Contract):
    """Per transform: traces where it ran, was off by config, or was skipped, with the skip reasons (D-28, D-38)."""

    run: int = Field(default=0, ge=0)
    disabled: int = Field(default=0, ge=0)
    skipped: int = Field(default=0, ge=0)
    skip_reasons: dict[str, int] = Field(default_factory=dict)


BudgetStatus = Literal["within", "over", "no_budget"]


class BudgetedLatency(_Contract):
    latency: StageLatency
    status: BudgetStatus


class QueryLayerReport(_Contract):
    """D-29, D-38: what the query layer did; counts, rates and latencies only, never query text (T-06-73)."""

    items: int = Field(ge=0)
    items_with_plan: int = Field(ge=0)
    gate_rules: dict[str, int] = Field(default_factory=dict)
    transforms: dict[str, TransformOutcomeCounts] = Field(default_factory=dict)
    llm_transform_share: MetricValue
    protected_token_losses: int = Field(ge=0)
    budget_profile: Profile
    query_budget: GroupBudget | None = None
    query_latency: BudgetedLatency | None = None
    query_latency_by_language: dict[str, BudgetedLatency] = Field(default_factory=dict)
    query_latency_by_category: dict[str, BudgetedLatency] = Field(default_factory=dict)


class SemanticCacheReport(_Contract):
    """D-42 e, spec rule 8: cache checks, bypasses, hits and misses, hit versus miss latency, near-miss wrong hits."""

    checks: int = Field(ge=0)
    hits: int = Field(ge=0)
    misses: int = Field(ge=0)
    failures: int = Field(ge=0)
    bypasses: dict[str, int] = Field(default_factory=dict)
    hit_rate: MetricValue
    hit_latency: StageLatency | None = None
    miss_latency: StageLatency | None = None
    near_miss_checks: int = Field(ge=0)
    near_miss_wrong_hits: int = Field(ge=0)
    near_miss_wrong_hit_rate: MetricValue | None = None


TableAnswerVerdict = Literal["correct", "wrong", "ambiguous"]
TableSplitStatus = Literal["gated", "report_only"]


class TableSplitItemRow(_Contract):
    """One scored table_split item (D-46): where its row chunk ranks, whether that chunk holds the header, the answer verdict."""

    item_id: str
    language: Language
    split: Split
    counts_in_gate: bool
    row_rank: int | None = Field(default=None, ge=1)
    header_in_context: bool | None = None
    answer_verdict: TableAnswerVerdict | None = None


class TableSplitSlice(_Contract):
    """table_split metrics of one slice; answer_correct_rate is None when the run produced no answers (not run, never 0)."""

    status: TableSplitStatus
    items: int = Field(ge=0)
    counting_items: int = Field(ge=0)
    row_recall_at_5: MetricValue
    row_recall_at_10: MetricValue
    header_in_context_rate: MetricValue
    answer_correct_rate: MetricValue | None = None


class TableSplitReport(_Contract):
    """D-46, EVAL-18: row Recall@k, header_in_context_rate and the deterministic answer check for table_split items."""

    answer_mode: bool
    overall: TableSplitSlice
    by_language: dict[str, TableSplitSlice] = Field(default_factory=dict)
    items: list[TableSplitItemRow] = Field(default_factory=list)


class EvalReport(_Contract):
    schema_version: Literal[1] = 1
    run_id: str
    tier: Literal["smoke", "nightly", "live"]
    run_config_hash: str
    corpus_sha256: str | None = None
    golden_sha256: str
    golden_filter: GoldenFilter
    embedder_id: str | None = None
    embedder_version: int | None = None
    embedder_source_sha256: str | None = None
    deployment_mode: str
    request_options: RagRunOptions
    k_values: list[int]
    overall: SliceMetrics
    by_language: dict[str, SliceMetrics]
    by_category: dict[str, SliceMetrics]
    by_language_category: dict[str, SliceMetrics]
    by_language_pair: dict[str, SliceMetrics] = Field(default_factory=dict)
    by_doc_type: dict[str, SliceMetrics] = Field(default_factory=dict)
    by_question_kind: dict[str, SliceMetrics] = Field(default_factory=dict)
    by_split: dict[str, SliceMetrics]
    by_provenance: dict[str, SliceMetrics] = Field(default_factory=dict)
    by_provenance_category: dict[str, SliceMetrics] = Field(default_factory=dict)
    gate_population: Literal["all", "production", "real"] = "all"
    rag_mode: Literal["strict", "balanced", "flexible"] = Field(
        default="strict", exclude_if=lambda value: value == "strict", json_schema_extra=omit_default_schema
    )
    refusal_reading: Literal["o1", "label_only_v1"] = Field(
        default="o1", exclude_if=lambda value: value == "o1", json_schema_extra=omit_default_schema
    )
    golden_set_version: int | None = Field(default=None, ge=1, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    golden_manifest_sha256: str | None = Field(
        default=None, pattern=r"^[a-f0-9]{64}$", exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    stale_count: int = Field(
        default=0, ge=0, exclude_if=lambda value: value == 0, json_schema_extra=omit_default_schema
    )
    stale_share: float = Field(
        default=0.0, ge=0, le=1, exclude_if=lambda value: value == 0, json_schema_extra=omit_default_schema
    )
    rerank_skipped_rate: MetricValue | None = None
    lexical_leg_hit_rate_at_10: MetricValue | None = None
    items: list[ItemResult]
    latency: dict[str, StageLatency] | None = None
    invalid_citation_rate: MetricValue | None = None
    citation_coverage: MetricValue | None = None
    cited_gold_hit: MetricValue | None = None
    raw_invalid_markers: int | None = Field(default=None, ge=0)
    groundedness_labels: dict[GroundednessScorer, dict[str, GroundednessLabelCounts]] = Field(default_factory=dict)
    groundedness_latency: dict[ScoringScorer, StageLatency] = Field(default_factory=dict)
    by_strategy: dict[StrategyKey, StrategySlice] = Field(default_factory=dict)
    injection: InjectionReport | None = None
    answer_rules: AnswerRulesReport | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    # Phase 5.2.1 (D-77, D-78, D-88); absent on reports recorded before it and on runs without the items' traces.
    calc: CalcReport | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    overflow: OverflowReport | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    run_config_name: str | None = Field(
        default=None, min_length=1, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    query_layer: QueryLayerReport | None = None
    semantic_cache: SemanticCacheReport | None = None
    notes: list[str] = Field(default_factory=list)
    native_review_backlog: list[NativeReviewBacklogEntry] | None = Field(
        default=None, exclude_if=lambda value: value is None, json_schema_extra=omit_none_schema
    )
    table_split: TableSplitReport | None = Field(
        default=None, exclude_if=lambda value: value is None, json_schema_extra=omit_none_schema
    )
    ttft: dict[CacheState, StageLatency] | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
    pre_generation: dict[Profile, StageLatency] | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )
