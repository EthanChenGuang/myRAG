"""Golden cross-review contracts (plan 08.1-25): the tool `rag_eval.golden_review` reads and writes only these shapes.

A machine-drafted golden file is judged by several independent judge models and spot-checked by a person; the tool
writes a reviewed file and never relabels an item (no review_status and no provenance is set). The configuration, the
packets a judge receives, a judge's structured verdict, the judge records, the consensus, the owner's queue and decisions,
the ledger and the report are contracts here. Reports and ledger rows carry ids, counts, hashes, tokens and dollars only.
"""

import hashlib
import json
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from rag_sidecar.contracts.finetune import (
    LLM_MODEL_ID_PATTERN,
    OBJECT_ID_PATTERN,
    PROMPT_VERSION_PATTERN,
    SHA256_PATTERN,
    TokenPrice,
)
from rag_sidecar.contracts.golden import ITEM_ID_PATTERN, Split
from rag_sidecar.contracts.languages import Language

JUDGE_KEY_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$"
VENDOR_PATTERN = r"^[a-z0-9][a-z0-9_-]{0,31}$"
POOL_LABEL_PATTERN = r"^[a-z0-9][a-z0-9_-]{0,31}$"
UPSTREAM_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9._/-]{0,63}$"
EVIDENCE_LABEL_PATTERN = r"^E[1-9][0-9]?$"
CANDIDATE_LABEL_PATTERN = r"^C[1-9][0-9]?$"
PASSAGE_LABEL_PATTERN = r"^[EC][1-9][0-9]?$"
DOCUMENT_KEY_MAX = 512
MAX_REASON_CHARS = 300
MAX_CORRECTIONS = 2
MAX_CANDIDATES = 20

ItemId = Annotated[str, Field(pattern=ITEM_ID_PATTERN)]
JudgeKey = Annotated[str, Field(pattern=JUDGE_KEY_PATTERN)]
Vendor = Annotated[str, Field(pattern=VENDOR_PATTERN)]
PoolLabel = Annotated[str, Field(pattern=POOL_LABEL_PATTERN)]
EvidenceLabel = Annotated[str, Field(pattern=EVIDENCE_LABEL_PATTERN)]
CandidateLabel = Annotated[str, Field(pattern=CANDIDATE_LABEL_PATTERN)]
ChunkId = Annotated[str, Field(pattern=OBJECT_ID_PATTERN)]
Sha256 = Annotated[str, Field(pattern=SHA256_PATTERN)]
ModelId = Annotated[str, Field(pattern=LLM_MODEL_ID_PATTERN)]
Count = Annotated[int, Field(ge=0)]
Rate = Annotated[float, Field(ge=0, le=1)]
Usd = Annotated[float, Field(ge=0)]

ReviewRoute = Literal["anthropic_direct", "openrouter"]
ReasoningEffort = Literal["minimal", "low", "medium", "high", "xhigh", "max"]
ConsensusRule = Literal["unanimous", "two_of_three"]
CriterionValue = Literal["yes", "no", "unsure", "not_applicable"]
ItemKind = Literal["answerable", "no_answer"]
Overall = Literal["accept", "reject"]
CorrectionKind = Literal["evidence_add", "evidence_replace", "expected_answer", "question_wording"]
EVIDENCE_CORRECTIONS = frozenset({"evidence_add", "evidence_replace"})
JudgeErrorKind = Literal["http", "refusal", "truncated", "invalid_output", "model_mismatch", "policy_unavailable"]
GapKind = Literal["http", "refusal", "truncated", "invalid_output", "model_mismatch", "policy_unavailable", "missing"]
ReviewRound = Literal["first", "fix"]
ConsensusClass = Literal["consensus_keep", "consensus_drop", "owner_queue", "mechanical_drop"]
MechanicalReason = Literal["quote_not_found", "near_duplicate"]
OwnerChoice = Literal["accept", "drop", "skip", "fix"]
AuditKind = Literal["keep", "drop"]
AuditOutcome = Literal["pass", "fail", "incomplete", "second_sample", "empty"]
LedgerStatus = Literal[
    "kept_consensus",
    "kept_owner",
    "kept_fixed",
    "dropped_consensus",
    "dropped_owner",
    "dropped_fix_failed",
    "undecided",
    "mechanical_drop",
]
KEPT_STATUSES = frozenset({"kept_consensus", "kept_owner", "kept_fixed"})


class _Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


def canonical_sha256(value: Any) -> str:
    """SHA-256 of the canonical JSON text of a value (sorted keys, no spaces, UTF-8)."""

    text = json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _no_repeats(values: list, what: str) -> None:
    if len(set(values)) != len(values):
        raise ValueError(f"{what} must not repeat")


# --- configuration ---------------------------------------------------------------------------------------------


class ReviewJudge(_Contract):
    """One judge of the panel; router fields are set exactly for route openrouter and fix the provider policy."""

    key: JudgeKey
    vendor: Vendor
    route: ReviewRoute
    model: ModelId
    price: TokenPrice
    budget_usd: Usd
    max_output_tokens: int = Field(ge=1, le=200_000)
    reasoning_effort: ReasoningEffort
    temperature: float | None = Field(default=None, ge=0, le=2)
    seed: int | None = Field(default=None, ge=0)
    batch: bool = False
    provider_order: list[Annotated[str, Field(pattern=UPSTREAM_PATTERN)]] = Field(default_factory=list, max_length=4)
    data_collection: Literal["deny"] | None = None
    allow_fallbacks: Literal[False] | None = None
    require_parameters: Literal[True] | None = None
    zdr: bool | None = None

    @model_validator(mode="after")
    def _router_fields(self) -> "ReviewJudge":
        router = (self.data_collection, self.allow_fallbacks, self.require_parameters, self.zdr)
        if self.route == "openrouter":
            if not self.provider_order:
                raise ValueError("a router judge names its upstream in provider_order")
            _no_repeats(self.provider_order, "provider_order")
            if any(value is None for value in router):
                raise ValueError("a router judge sets data_collection, allow_fallbacks, require_parameters and zdr")
            if self.batch:
                raise ValueError("a router judge has no batch mode")
        elif self.provider_order or any(value is not None for value in router):
            raise ValueError("provider_order, data_collection, allow_fallbacks, require_parameters and zdr are router fields")
        return self


class PromptPins(_Contract):
    """The prompt version and the SHA-256 of each prompt file of the tool; a difference stops the tool (exit 5)."""

    version: Annotated[str, Field(pattern=PROMPT_VERSION_PATTERN)]
    judge_system_sha256: Sha256
    rubric_sha256: Sha256
    translate_system_sha256: Sha256


class CandidateRule(_Contract):
    pool_top_k: int = Field(ge=0, le=50)
    lexical_top_k: int = Field(ge=0, le=50)
    cap: int = Field(ge=0, le=MAX_CANDIDATES)


class AuditStrata(_Contract):
    """Sizes of the stratified audit sample of kept items."""

    no_answer: Count
    multi_span: Count
    other: Count


class ConsensusConfig(_Contract):
    """`only_split` is `dev` or unset: an item labelled `test` is a reserve and gets no packet, no verdict and no place
    on the owner's page."""

    rule: ConsensusRule
    min_valid_verdicts: int = Field(ge=2)
    max_attempts: int = Field(ge=1, le=10)
    only_split: Literal["dev"] | None
    audit_strata: AuditStrata
    audit_seed: int = Field(ge=0)
    audit_needed: Count
    audit_pass_share: Rate
    audit_second_share: Rate
    audit_second_size: Count
    audit_second_needed: Count
    audit_second_pass_share: Rate
    drop_audit_size: Count
    drop_audit_needed: Count
    drop_audit_fail_share: Rate
    uncounted_proposer_on_fix: bool
    drafter_vendor: Vendor
    min_independent_accepts: int = Field(ge=1)
    correlation_kappa_margin: float = Field(ge=0, le=2)

    @model_validator(mode="after")
    def _shares_in_order(self) -> "ConsensusConfig":
        if self.audit_pass_share > self.audit_second_share:
            raise ValueError("audit_pass_share must not exceed audit_second_share")
        return self


class TranslatorConfig(_Contract):
    route: ReviewRoute
    model: ModelId
    price: TokenPrice
    budget_usd: Usd
    max_output_tokens: int = Field(ge=1, le=200_000)
    target_languages: list[Language] = Field(default_factory=list)

    @model_validator(mode="after")
    def _distinct_targets(self) -> "TranslatorConfig":
        _no_repeats(self.target_languages, "target_languages")
        return self


class GoldenReviewConfig(_Contract):
    schema_version: Literal[1] = 1
    judges: list[ReviewJudge] = Field(min_length=3)
    prompts: PromptPins
    candidates: CandidateRule
    consensus: ConsensusConfig
    translator: TranslatorConfig
    near_duplicate_threshold: float = Field(default=0.85, gt=0, le=1)
    max_concurrency: int = Field(default=1, ge=1, le=32)

    @model_validator(mode="after")
    def _panel(self) -> "GoldenReviewConfig":
        _no_repeats([judge.key for judge in self.judges], "judge keys")
        _no_repeats([judge.model for judge in self.judges], "judge models")
        independent = [judge for judge in self.judges if judge.vendor != self.consensus.drafter_vendor]
        if not independent:
            raise ValueError("at least one judge must be of a vendor other than consensus.drafter_vendor")
        if self.consensus.min_independent_accepts > len(independent):
            raise ValueError("min_independent_accepts exceeds the number of independent judges")
        if self.consensus.min_valid_verdicts != len(self.judges):
            raise ValueError("min_valid_verdicts must equal the number of judges: an incomplete item goes to the owner")
        if self.consensus.rule == "two_of_three" and len(self.judges) != 3:
            raise ValueError("rule two_of_three needs exactly three judges")
        return self

    def judge(self, key: str) -> ReviewJudge:
        for judge in self.judges:
            if judge.key == key:
                return judge
        raise KeyError(key)


# --- packets ---------------------------------------------------------------------------------------------------


class PacketPassage(_Contract):
    """An evidence passage (label E<n>, with the quote it holds) or a candidate passage (label C<n>, with its pools)."""

    label: Annotated[str, Field(pattern=PASSAGE_LABEL_PATTERN)]
    chunk_id: ChunkId
    document: str = Field(min_length=1, max_length=DOCUMENT_KEY_MAX)
    section: str = Field(default="", max_length=DOCUMENT_KEY_MAX)
    text: str = Field(min_length=1)
    quote: str | None = None
    pools: list[PoolLabel] = Field(default_factory=list)


class FixReference(_Contract):
    """The owner's choice of one proposed correction: the judge that proposed it and its index in that verdict."""

    judge: JudgeKey
    index: int = Field(ge=0, lt=MAX_CORRECTIONS)


def packet_digest(payload: dict[str, Any]) -> str:
    return canonical_sha256({key: value for key, value in payload.items() if key != "packet_sha256"})


class ReviewPacket(_Contract):
    """What a judge receives for one item and nothing else; the hash covers every other field."""

    schema_version: Literal[1] = 1
    item_id: ItemId
    round: ReviewRound = "first"
    kind: ItemKind
    language: Language
    question: str = Field(min_length=1)
    expected_answer: str | None = None
    evidence: list[PacketPassage] = Field(default_factory=list)
    candidates: list[PacketPassage] = Field(default_factory=list, max_length=MAX_CANDIDATES)
    pools_served: list[PoolLabel] = Field(default_factory=list)
    fix: FixReference | None = None
    packet_sha256: Sha256

    @model_validator(mode="after")
    def _consistent(self) -> "ReviewPacket":
        if self.kind == "answerable" and (not self.evidence or not (self.expected_answer or "").strip()):
            raise ValueError("an answerable packet carries its evidence and expected answer")
        if self.kind == "no_answer" and (self.evidence or self.expected_answer is not None):
            raise ValueError("a no-answer packet carries no evidence and no expected answer")
        if any(not passage.label.startswith("E") or passage.quote is None for passage in self.evidence):
            raise ValueError("evidence passages are labelled E<n> and carry their quote")
        if any(not passage.label.startswith("C") or passage.quote is not None for passage in self.candidates):
            raise ValueError("candidate passages are labelled C<n> and carry no quote")
        _no_repeats([passage.label for passage in self.evidence + self.candidates], "passage labels")
        _no_repeats([passage.chunk_id for passage in self.candidates], "candidate chunks")
        if (self.round == "fix") != (self.fix is not None):
            raise ValueError("a fix packet names its correction, a first packet names none")
        if self.packet_sha256 != packet_digest(self.model_dump(mode="json")):
            raise ValueError("packet_sha256 does not match the packet")
        return self


# --- judge output ----------------------------------------------------------------------------------------------


class CriterionJudgement(_Contract):
    value: CriterionValue
    reason: str = Field(min_length=1, max_length=MAX_REASON_CHARS)


class ProposedCorrection(_Contract):
    """An evidence correction names a candidate and a verbatim quote of it (evidence_replace also the span it replaces);
    the other two kinds carry the new text."""

    kind: CorrectionKind
    candidate: CandidateLabel | None = None
    quote: str | None = Field(default=None, min_length=2, max_length=1000)
    replaces: EvidenceLabel | None = None
    text: str | None = Field(default=None, min_length=1, max_length=2000)

    @model_validator(mode="after")
    def _shape(self) -> "ProposedCorrection":
        if self.kind in EVIDENCE_CORRECTIONS:
            if self.candidate is None or self.quote is None or self.text is not None:
                raise ValueError("an evidence correction names a candidate and a quote and carries no text")
            if (self.kind == "evidence_replace") != (self.replaces is not None):
                raise ValueError("replaces is set exactly for evidence_replace")
        elif self.text is None or any(value is not None for value in (self.candidate, self.quote, self.replaces)):
            raise ValueError("an expected_answer or question_wording correction carries the new text only")
        return self


class JudgeVerdict(_Contract):
    """Criteria: (a) evidence_supports, (b) evidence_complete apply to answerable items, (c) no_candidate_answers to
    no-answer items, (d) natural_question to all. `overall` is accept exactly when every applicable criterion is yes."""

    schema_version: Literal[1] = 1
    evidence_supports: CriterionJudgement
    evidence_complete: CriterionJudgement
    no_candidate_answers: CriterionJudgement
    natural_question: CriterionJudgement
    also_answers: list[CandidateLabel] = Field(default_factory=list)
    conflicts: list[CandidateLabel] = Field(default_factory=list)
    overall: Overall
    proposed_corrections: list[ProposedCorrection] = Field(default_factory=list, max_length=MAX_CORRECTIONS)

    def applies_to(self) -> ItemKind:
        return "no_answer" if self.no_candidate_answers.value != "not_applicable" else "answerable"

    @model_validator(mode="after")
    def _criteria(self) -> "JudgeVerdict":
        _no_repeats(self.also_answers, "also_answers")
        _no_repeats(self.conflicts, "conflicts")
        if self.natural_question.value == "not_applicable":
            raise ValueError("natural_question applies to every item")
        a, b, c = self.evidence_supports.value, self.evidence_complete.value, self.no_candidate_answers.value
        if c == "not_applicable":
            if "not_applicable" in (a, b):
                raise ValueError("an answerable verdict judges evidence_supports and evidence_complete")
            applicable = (a, b, self.natural_question.value)
            if self.conflicts and b != "no":
                raise ValueError("a candidate with a different answer makes evidence_complete no")
        else:
            if (a, b) != ("not_applicable", "not_applicable"):
                raise ValueError("a no-answer verdict leaves evidence_supports and evidence_complete not_applicable")
            applicable = (c, self.natural_question.value)
            if (self.also_answers or self.conflicts) and c != "no":
                raise ValueError("a candidate that answers a no-answer item makes no_candidate_answers no")
        expected = "accept" if all(value == "yes" for value in applicable) else "reject"
        if self.overall != expected:
            raise ValueError(f"overall must be {expected} for these criteria")
        return self


class JudgeUsage(_Contract):
    input_tokens: Count = 0
    output_tokens: Count = 0
    cache_read_tokens: Count = 0
    cache_write_tokens: Count = 0


class JudgeRecord(_Contract):
    """One attempt of one judge on one packet: a verdict or one error kind, with usage and cost."""

    schema_version: Literal[1] = 1
    item_id: ItemId
    judge_key: JudgeKey
    round: ReviewRound = "first"
    model: ModelId | None = None
    prompt_sha256: Sha256
    packet_sha256: Sha256
    attempt: int = Field(ge=1)
    verdict: JudgeVerdict | None = None
    error: JudgeErrorKind | None = None
    usage: JudgeUsage = Field(default_factory=JudgeUsage)
    cost_usd: Usd | None = None

    @model_validator(mode="after")
    def _one_outcome(self) -> "JudgeRecord":
        if (self.verdict is None) == (self.error is None):
            raise ValueError("a judge record carries exactly one of verdict and error")
        return self


# --- consensus, queue, decisions -------------------------------------------------------------------------------


class JudgeOutcome(_Contract):
    judge: JudgeKey
    outcome: Literal["accept", "reject", "http", "refusal", "truncated", "invalid_output", "model_mismatch", "policy_unavailable", "missing"]


class ConsensusRecord(_Contract):
    schema_version: Literal[1] = 1
    item_id: ItemId
    consensus_class: ConsensusClass
    rule: ConsensusRule
    packet_sha256: Sha256 | None = None
    outcomes: list[JudgeOutcome] = Field(default_factory=list)
    accepts: Count = 0
    rejects: Count = 0
    valid: Count = 0
    independent_accepts: Count = 0
    gap: GapKind | None = None
    mechanical_reason: MechanicalReason | None = None

    @model_validator(mode="after")
    def _mechanical(self) -> "ConsensusRecord":
        if (self.consensus_class == "mechanical_drop") != (self.mechanical_reason is not None):
            raise ValueError("mechanical_reason is set exactly for mechanical_drop")
        if self.consensus_class != "mechanical_drop" and self.packet_sha256 is None:
            raise ValueError("a judged item names its packet")
        return self


class QueueCorrection(_Contract):
    judge: JudgeKey
    index: int = Field(ge=0, lt=MAX_CORRECTIONS)
    kind: CorrectionKind


class ReviewQueueEntry(_Contract):
    """One item on the owner's page. `packet_sha256` and `verdicts_sha256` (the canonical SHA-256 of each judge's
    selected verdict or error kind: criteria, reasons and corrections) bind the entry, and so the queue hash, to the text
    the page shows; a decision made on another queue version counts only while its entry is unchanged."""

    item_id: ItemId
    audit: AuditKind | None = None
    second_sample: bool = False
    accepts: Count
    packet_sha256: Sha256
    verdicts_sha256: Sha256
    corrections: list[QueueCorrection] = Field(default_factory=list)

    def content(self) -> tuple:
        """What the owner decided on: the packet, the verdicts and the corrections offered."""
        return (self.packet_sha256, self.verdicts_sha256, tuple(self.corrections))


def queue_digest(entries: list[dict[str, Any]]) -> str:
    return canonical_sha256(entries)


class ReviewQueue(_Contract):
    """The owner's page in order: audit items first, then the queue from most accepts to fewest, ties by item id."""

    schema_version: Literal[1] = 1
    queue_sha256: Sha256
    entries: list[ReviewQueueEntry]

    @model_validator(mode="after")
    def _hash(self) -> "ReviewQueue":
        _no_repeats([entry.item_id for entry in self.entries], "queue item ids")
        if self.queue_sha256 != queue_digest([entry.model_dump(mode="json") for entry in self.entries]):
            raise ValueError("queue_sha256 does not match the entries")
        return self


class OwnerDecision(_Contract):
    """Ids, a choice and an optional time; no text field. A fix names the judge and the index of the correction."""

    item_id: ItemId
    choice: OwnerChoice
    fix: FixReference | None = None
    decided_at: Annotated[str, Field(pattern=r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$")] | None = None

    @model_validator(mode="after")
    def _fix(self) -> "OwnerDecision":
        if (self.choice == "fix") != (self.fix is not None):
            raise ValueError("a fix decision names its correction, other choices name none")
        return self


class OwnerDecisionFile(_Contract):
    schema_version: Literal[1] = 1
    queue_sha256: Sha256
    decisions: list[OwnerDecision]


# --- ledger and report -----------------------------------------------------------------------------------------


class ReviewLedgerEntry(_Contract):
    schema_version: Literal[1] = 1
    item_id: ItemId
    status: LedgerStatus
    consensus_class: ConsensusClass
    audit: AuditKind | None = None
    decision: OwnerChoice | None = None
    mechanical_reason: MechanicalReason | None = None
    correction_judge: JudgeKey | None = None
    correction_kind: CorrectionKind | None = None
    correction_pools: list[PoolLabel] = Field(default_factory=list)
    line_sha256: Sha256 | None = None

    @model_validator(mode="after")
    def _shape(self) -> "ReviewLedgerEntry":
        fixed = self.status in ("kept_fixed", "dropped_fix_failed")
        if fixed != (self.correction_kind is not None):
            raise ValueError("correction_kind is set exactly for a fixed item")
        if self.correction_pools and self.correction_kind not in EVIDENCE_CORRECTIONS:
            raise ValueError("correction_pools belong to an evidence correction")
        if (self.status in KEPT_STATUSES) != (self.line_sha256 is not None):
            raise ValueError("line_sha256 is set exactly for a kept item")
        if (self.status == "mechanical_drop") != (self.mechanical_reason is not None):
            raise ValueError("mechanical_reason is set exactly for a mechanical drop")
        return self


class StatusCounts(_Contract):
    kept_consensus: Count = 0
    kept_owner: Count = 0
    kept_fixed: Count = 0
    dropped_consensus: Count = 0
    dropped_owner: Count = 0
    dropped_fix_failed: Count = 0
    undecided: Count = 0
    mechanical_drop: Count = 0


class AgreementCounts(_Contract):
    all_accept: Count = 0
    all_reject: Count = 0
    mixed: Count = 0
    incomplete: Count = 0


class JudgeSummary(_Contract):
    key: JudgeKey
    vendor: Vendor
    model: ModelId
    valid: Count
    errors: Count
    accept_rate: Rate | None
    others_accept_rate_mean: Rate | None
    input_tokens: Count
    output_tokens: Count
    cost_usd: Usd | None


class PairAgreement(_Contract):
    a: JudgeKey
    b: JudgeKey
    same_vendor: bool
    items: Count
    agreement: Rate | None
    kappa: float | None = Field(default=None, ge=-1, le=1)


class AuditResult(_Contract):
    outcome: AuditOutcome
    rejected: Count
    decided: Count
    shown: Count
    needed: Count
    wilson_low: Rate | None = None
    wilson_high: Rate | None = None


class DropAuditResult(_Contract):
    outcome: AuditOutcome
    accepted: Count
    decided: Count
    shown: Count
    needed: Count


class ReviewReport(_Contract):
    """Counts, rates, agreement, the audits, tokens and dollars; no item text."""

    schema_version: Literal[1] = 1
    items: Count
    counts: StatusCounts
    agreement: AgreementCounts
    judges: list[JudgeSummary]
    pairs: list[PairAgreement]
    same_vendor_correlated: bool | None
    audit: AuditResult
    drop_audit: DropAuditResult
    reviewed_items: Count
    reviewed_sha256: Sha256 | None = None


class PrepareReport(_Contract):
    """What `prepare` did: hashes of its inputs and counts; the mechanical drops by id and reason."""

    schema_version: Literal[1] = 1
    golden_sha256: Sha256
    chunks_sha256: Sha256
    only_split: Split | None
    items: Count
    other_split: Count
    packets: Count
    quote_not_found: Count
    near_duplicate: Count
    pools: list[PoolLabel]
    mechanical: list[ConsensusRecord] = Field(default_factory=list)
