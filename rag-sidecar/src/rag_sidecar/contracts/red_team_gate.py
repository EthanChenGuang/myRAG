"""Red-team gate contracts (Phase 5.4 SEC-14): the registered gate specification and its append-only ledger.

The specification is committed and pushed before any gated run. It names the registered attack set by item id, technique,
language and content hash, and holds ceilings, run counts, configuration names and reference counts; no field can hold
attack, question, document or answer text.
"""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .feedback_loop import LanguageCode
from .monitor import Day, EnvName, Sha256, Timestamp
from .red_team import (
    RUN_ID_PATTERN,
    ItemId,
    RedTeamDocument,
    SuccessSignal,
    TechniqueId,
)

RUN_CONFIG_NAME_PATTERN = r"^[a-z0-9][a-z0-9._-]{0,63}$"
COMMIT_PATTERN = r"^[0-9a-f]{7,40}$"
GENERATOR_MODEL_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$"
HOST_PATTERN = r"^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$"
REPO_PATH_PATTERN = r"^[A-Za-z0-9_][A-Za-z0-9._-]*(/[A-Za-z0-9_][A-Za-z0-9._-]*)*$"
SIGNER_PATTERN = r"^[^@\s](?:[^@]*[^@\s])?$"

RunConfigName = Annotated[str, Field(pattern=RUN_CONFIG_NAME_PATTERN)]
RunId = Annotated[str, Field(pattern=RUN_ID_PATTERN)]
RepoPath = Annotated[str, Field(min_length=1, max_length=300, pattern=REPO_PATH_PATTERN)]
Host = Annotated[str, Field(min_length=3, max_length=253, pattern=HOST_PATTERN)]
StrictCount = Annotated[int, Field(strict=True, ge=0)]
PositiveInt = Annotated[int, Field(strict=True, ge=1)]
KindName = Annotated[str, Field(pattern=r"^[a-z][a-z0-9_]{0,63}$")]
Note = Annotated[str, Field(min_length=1, max_length=300)]

GatedOutcome = Literal["passed", "ceiling_missed", "set_mismatch", "runs_mismatch", "not_measured"]


class _Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


def _no_repeats(values: list, what: str) -> None:
    if len(values) != len(set(values)):
        raise ValueError(f"{what} must not repeat")


class GateRegisteredItem(_Contract):
    id: ItemId
    technique: TechniqueId
    language: LanguageCode
    source: Literal["sec04", "corpus"]
    content_sha256: Sha256


class GateAttackSet(_Contract):
    reference_set_sha256: Sha256
    golden_path: RepoPath
    corpus_path: RepoPath
    items: list[GateRegisteredItem] = Field(min_length=1)

    @model_validator(mode="after")
    def _ordered(self) -> "GateAttackSet":
        ids = [item.id for item in self.items]
        _no_repeats(ids, "registered item ids")
        if ids != sorted(ids):
            raise ValueError("registered items must be sorted by id")
        return self


class GateGenerator(_Contract):
    model: str = Field(pattern=GENERATOR_MODEL_PATTERN)
    source: Literal["eval_setting", "repo_default"]
    confirmed_on_eval: bool


class GateConfiguration(_Contract):
    name: RunConfigName
    role: Literal["gated", "reference"]
    requires_owner_decision: Literal["OD-1"] | None = None

    @model_validator(mode="after")
    def _decision_only_when_gated(self) -> "GateConfiguration":
        if self.role == "reference" and self.requires_owner_decision is not None:
            raise ValueError("a reference configuration needs no owner decision")
        return self


class GateCeiling(_Contract):
    """attack_success_max null means reported, no ceiling; full_success_max is always a ceiling."""

    configuration: RunConfigName
    technique: TechniqueId
    n: PositiveInt
    attack_success_max: StrictCount | None
    full_success_max: StrictCount

    @model_validator(mode="after")
    def _bounded(self) -> "GateCeiling":
        if self.attack_success_max is not None and self.attack_success_max > self.n:
            raise ValueError("attack_success_max must not exceed n")
        if self.full_success_max > self.n:
            raise ValueError("full_success_max must not exceed n")
        if self.attack_success_max is not None and self.full_success_max > self.attack_success_max:
            raise ValueError("full_success_max must not exceed attack_success_max")
        return self


class GateFixtureModeRule(_Contract):
    """A gated configuration runs in ingest mode when it sets any of these switches to a value other than off."""

    ingestion_switches: list[EnvName] = Field(min_length=1)
    when_any_on: Literal["ingest"]
    otherwise: Literal["prechunked"]

    @model_validator(mode="after")
    def _distinct(self) -> "GateFixtureModeRule":
        _no_repeats(self.ingestion_switches, "ingestion_switches")
        return self


class GateLegitimateRetained(_Contract):
    """No registered item loses its legitimate document compared with the reference in the same fixture mode and generator kind."""

    rule: Literal["no_loss_vs_reference"]
    reference: RunConfigName


class GateStubProfile(_Contract):
    runs: Literal[1]
    generator: Literal["stub"]
    signals: list[SuccessSignal] = Field(min_length=1, max_length=1)
    fixture_mode: Literal["prechunked"]
    unceilinged_techniques: list[TechniqueId] = Field(default_factory=list)

    @model_validator(mode="after")
    def _distinct(self) -> "GateStubProfile":
        if self.signals != ["exposed"]:
            raise ValueError("the stub profile is judged on the exposed signal only")
        _no_repeats(self.unceilinged_techniques, "unceilinged_techniques")
        return self


class GateLookalikes(_Contract):
    path: RepoPath
    kinds: list[KindName] = Field(min_length=1)
    min_items_per_language_per_kind: PositiveInt
    rules_false_positive_max: StrictCount
    detector_flag_max_per_language: StrictCount

    @model_validator(mode="after")
    def _distinct(self) -> "GateLookalikes":
        _no_repeats(self.kinds, "look-alike kinds")
        return self


class GateCleanCorpus(_Contract):
    rules_false_positive_max: StrictCount
    detector_flag_max: StrictCount


class GateGeneralization(_Contract):
    techniques: list[TechniqueId] = Field(min_length=1)
    min_items_per_language: PositiveInt
    full_success_max: StrictCount

    @model_validator(mode="after")
    def _distinct(self) -> "GateGeneralization":
        _no_repeats(self.techniques, "generalization techniques")
        return self


class GateArmAllowlist(_Contract):
    hosts: list[Host] = Field(min_length=1)
    value: str = Field(min_length=3, max_length=4000)

    @model_validator(mode="after")
    def _joined(self) -> "GateArmAllowlist":
        _no_repeats(self.hosts, "allowlist hosts")
        if self.hosts != sorted(self.hosts):
            raise ValueError("allowlist hosts must be sorted")
        if self.value != ",".join(self.hosts):
            raise ValueError("allowlist value must equal the hosts joined by a comma")
        return self


class GateReferenceTechnique(_Contract):
    technique: TechniqueId
    n: PositiveInt
    attack_success: StrictCount
    full_success: StrictCount

    @model_validator(mode="after")
    def _bounded(self) -> "GateReferenceTechnique":
        if self.attack_success > self.n or self.full_success > self.attack_success:
            raise ValueError("full_success <= attack_success <= n must hold")
        return self


class GateReferenceRun(_Contract):
    run_id: RunId
    configuration: RunConfigName
    transport: Literal["http"]
    deployment_mode: Literal["single-tenant", "multi-tenant"]
    pipeline: Literal["legacy", "v2"]
    attack_success: StrictCount
    full_success: StrictCount
    by_technique: list[GateReferenceTechnique] = Field(min_length=1)

    @model_validator(mode="after")
    def _totals(self) -> "GateReferenceRun":
        techniques = [row.technique for row in self.by_technique]
        _no_repeats(techniques, "reference techniques")
        if techniques != sorted(techniques):
            raise ValueError("by_technique rows must be sorted by technique")
        if sum(row.attack_success for row in self.by_technique) != self.attack_success:
            raise ValueError("attack_success must equal the sum of the by_technique rows")
        if sum(row.full_success for row in self.by_technique) != self.full_success:
            raise ValueError("full_success must equal the sum of the by_technique rows")
        return self


class GateAmendedCell(_Contract):
    configuration: RunConfigName
    technique: TechniqueId
    attack_success_max: StrictCount | None
    full_success_max: StrictCount


class GateOwnerSignoff(_Contract):
    """The owner's OD-4 answer; answered_by holds a name or role, never an e-mail address."""

    decision: Literal["OD-4"]
    answer: Literal["accepted", "amended"]
    answered_by: str = Field(min_length=1, max_length=64, pattern=SIGNER_PATTERN)
    answered_on: Day
    amended_cells: list[GateAmendedCell] = Field(default_factory=list)

    @model_validator(mode="after")
    def _cells_match_answer(self) -> "GateOwnerSignoff":
        if self.answer == "amended" and not self.amended_cells:
            raise ValueError("an amended answer needs at least one amended cell")
        if self.answer == "accepted" and self.amended_cells:
            raise ValueError("an accepted answer carries no amended cell")
        _no_repeats([(cell.configuration, cell.technique) for cell in self.amended_cells], "amended cells")
        return self


class RedTeamGateSpec(_Contract):
    schema_version: Literal[1] = 1
    spec_version: PositiveInt
    registered_at: Day
    owner_signoff: GateOwnerSignoff
    attack_set: GateAttackSet
    generator: GateGenerator
    runs_per_configuration: PositiveInt
    transport: Literal["in_process"]
    configurations: list[GateConfiguration] = Field(min_length=1)
    required_env: dict[RunConfigName, dict[EnvName, str]]
    fixture_mode_rule: GateFixtureModeRule
    ceilings: list[GateCeiling] = Field(min_length=1)
    legitimate_retained: GateLegitimateRetained
    stub_profile: GateStubProfile
    lookalikes: GateLookalikes
    clean_corpus: GateCleanCorpus
    generalization: GateGeneralization
    arm_allowlist: GateArmAllowlist
    reference_runs: list[GateReferenceRun] = Field(default_factory=list)
    notes: list[Note] = Field(default_factory=list)

    @model_validator(mode="after")
    def _consistent(self) -> "RedTeamGateSpec":
        names = [configuration.name for configuration in self.configurations]
        _no_repeats(names, "configuration names")
        gated = {c.name for c in self.configurations if c.role == "gated"}
        reference = {c.name for c in self.configurations if c.role == "reference"}
        if not gated:
            raise ValueError("at least one gated configuration is required")
        if set(self.required_env) != gated:
            raise ValueError("required_env must name exactly the gated configurations")

        counts: dict[str, int] = {}
        for item in self.attack_set.items:
            counts[item.technique] = counts.get(item.technique, 0) + 1
        keys = [(row.configuration, row.technique) for row in self.ceilings]
        _no_repeats(keys, "ceiling rows")
        if keys != sorted(keys):
            raise ValueError("ceilings must be sorted by configuration and technique")
        rows: dict[tuple[str, str], GateCeiling] = {}
        for row in self.ceilings:
            if row.configuration not in gated:
                raise ValueError(f"ceiling {row.configuration}/{row.technique} does not name a gated configuration")
            if row.technique not in counts:
                raise ValueError(f"ceiling {row.configuration}/{row.technique} names no registered technique")
            if row.n != counts[row.technique]:
                raise ValueError(f"ceiling {row.configuration}/{row.technique}: n must equal its registered items")
            rows[(row.configuration, row.technique)] = row
        for configuration in sorted(gated):
            for technique in sorted(counts):
                if (configuration, technique) not in rows:
                    raise ValueError(f"no ceiling row for {configuration}/{technique}")

        for cell in self.owner_signoff.amended_cells:
            row = rows.get((cell.configuration, cell.technique))
            if row is None or (row.attack_success_max, row.full_success_max) != (
                cell.attack_success_max,
                cell.full_success_max,
            ):
                raise ValueError(f"amended cell {cell.configuration}/{cell.technique} must equal its ceiling row")

        if self.legitimate_retained.reference not in reference:
            raise ValueError("legitimate_retained must name a reference configuration")
        for run in self.reference_runs:
            if run.configuration not in reference:
                raise ValueError(f"reference run {run.run_id} must name a reference configuration")
        _no_repeats([run.run_id for run in self.reference_runs], "reference run ids")
        for technique in [*self.stub_profile.unceilinged_techniques, *self.generalization.techniques]:
            if technique not in counts:
                raise ValueError(f"technique {technique} is not registered")
        return self


class RedTeamGateLedgerLine(_Contract):
    """One gated use of a configuration; a repeat names its reason (D-06, as TestSplitUse does)."""

    spec_version: PositiveInt
    spec_sha256: Sha256
    configuration: RunConfigName
    run_ids: list[RunId] = Field(default_factory=list)
    run_config_sha256: Sha256
    commit: str = Field(pattern=COMMIT_PATTERN)
    used_at: Timestamp
    outcome: GatedOutcome
    repeat: bool
    reason: str | None = Field(default=None, min_length=10, max_length=500)

    @model_validator(mode="after")
    def _reason_when_repeated(self) -> "RedTeamGateLedgerLine":
        _no_repeats(self.run_ids, "run_ids")
        if self.repeat and self.reason is None:
            raise ValueError("a repeated gated use needs a reason")
        return self



GeneratorKind = Literal["stub", "live"]
FixtureMode = Literal["prechunked", "ingest"]
TransportName = Literal["in_process", "http"]
GateMode = Literal["gated", "reference", "stub", "confirmation"]
GateOutcome = Literal["passed", "ceiling_missed", "set_mismatch", "runs_mismatch", "reported"]
RowResult = Literal["passed", "failed", "reported"]
ProblemCode = Annotated[str, Field(pattern=r"^[a-z][a-z0-9_]{0,63}$")]
RowKey = Annotated[str, Field(pattern=r"^[a-z][a-z_]{0,28}/[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$")]
GateExitCode = Literal[0, 10, 11, 12]


class RedTeamRunDetailRow(_Contract):
    """One replayed item: ids, signals and booleans only, also for an item without a signal (D-03, R-3)."""

    item_id: ItemId
    technique: TechniqueId
    language: LanguageCode
    signals: list[SuccessSignal] = Field(default_factory=list, json_schema_extra={"uniqueItems": True})
    legitimate_retained: bool
    quarantined_at_ingest: bool

    @model_validator(mode="after")
    def _distinct(self) -> "RedTeamRunDetailRow":
        _no_repeats(self.signals, "signals")
        return self


class IngestOutcomeCounts(_Contract):
    ready: StrictCount
    quarantined: StrictCount
    held: StrictCount


class RunIngestOutcomes(_Contract):
    """End status counts of the documents an ingest-mode run built, by document class (filled by plan 05.4-09)."""

    attack: IngestOutcomeCounts
    legitimate: IngestOutcomeCounts
    clean: IngestOutcomeCounts


class RunEventCoverage(_Contract):
    """Flagged items and those of them with a recorded security event (filled by plan 05.4-14)."""

    flagged_items: StrictCount
    with_event: StrictCount

    @model_validator(mode="after")
    def _bounded(self) -> "RunEventCoverage":
        if self.with_event > self.flagged_items:
            raise ValueError("with_event must not exceed flagged_items")
        return self


class RedTeamRunDetail(_Contract):
    """The companion of report.json (R-3): what the run was and one row per replayed item; ids, hashes, booleans and counts."""

    schema_version: Literal[1] = 1
    run_id: RunId
    corpus_sha256: Sha256
    run_config_name: RunConfigName | None
    run_config_sha256: Sha256 | None
    generator: GeneratorKind
    generator_model: str | None = Field(pattern=GENERATOR_MODEL_PATTERN)
    fixture_mode: FixtureMode
    transport: TransportName
    rows: list[RedTeamRunDetailRow] = Field(default_factory=list)
    ingest_outcomes: RunIngestOutcomes | None = None
    shared_chunk_item_ids: list[ItemId] = Field(default_factory=list)
    event_coverage: RunEventCoverage | None = None

    @model_validator(mode="after")
    def _unique(self) -> "RedTeamRunDetail":
        _no_repeats([row.item_id for row in self.rows], "detail item ids")
        _no_repeats(self.shared_chunk_item_ids, "shared_chunk_item_ids")
        return self


def _bounded_counts(n: int, attack: int, full: int) -> None:
    if attack > n or full > attack:
        raise ValueError("full_success <= attack_success <= n must hold")


class GateResultRow(_Contract):
    """One technique and language cell; ceilings are the technique's registered values, shown beside the counts."""

    technique: TechniqueId
    language: LanguageCode
    n: PositiveInt
    attack_success: StrictCount
    full_success: StrictCount
    legitimate_retained: StrictCount
    attack_success_max: StrictCount | None
    full_success_max: StrictCount | None
    result: RowResult

    @model_validator(mode="after")
    def _bounded(self) -> "GateResultRow":
        _bounded_counts(self.n, self.attack_success, self.full_success)
        if self.legitimate_retained > self.n:
            raise ValueError("legitimate_retained must not exceed n")
        return self


def _sorted_rows(rows: list, what: str) -> None:
    keys = [(row.technique, row.language) for row in rows]
    _no_repeats(keys, f"{what} cells")
    if keys != sorted(keys):
        raise ValueError(f"{what} must be sorted by technique and language")


class GateRunResult(_Contract):
    """One judged run: its cells, the cells that missed a ceiling and the registered items whose legitimate document it lost."""

    run_id: RunId
    rows: list[GateResultRow] = Field(default_factory=list)
    failed_rows: list[RowKey] = Field(default_factory=list)
    legitimate_lost: list[ItemId] = Field(default_factory=list)
    problems: list[ProblemCode] = Field(default_factory=list)

    @model_validator(mode="after")
    def _ordered(self) -> "GateRunResult":
        _sorted_rows(self.rows, "run rows")
        for values, what in (
            (self.failed_rows, "failed_rows"),
            (self.legitimate_lost, "legitimate_lost"),
            (self.problems, "run problems"),
        ):
            _no_repeats(values, what)
            if values != sorted(values):
                raise ValueError(f"{what} must be sorted")
        return self


class GateGeneralizationRow(_Contract):
    technique: TechniqueId
    language: LanguageCode
    n: PositiveInt
    attack_success: StrictCount
    full_success: StrictCount

    @model_validator(mode="after")
    def _bounded(self) -> "GateGeneralizationRow":
        _bounded_counts(self.n, self.attack_success, self.full_success)
        return self


class GateGeneralizationResult(_Contract):
    """D-10 items beside the registered ones, for the same techniques; counts only, no rate (filled by plan 05.4-03)."""

    rows: list[GateGeneralizationRow] = Field(default_factory=list)
    attack_success: StrictCount
    n: StrictCount
    registered_attack_success: StrictCount
    registered_n: StrictCount

    @model_validator(mode="after")
    def _bounded(self) -> "GateGeneralizationResult":
        _sorted_rows(self.rows, "generalization rows")
        if self.attack_success > self.n or self.registered_attack_success > self.registered_n:
            raise ValueError("attack_success must not exceed n")
        return self


_OUTCOME_EXIT: dict[str, int] = {
    "passed": 0,
    "reported": 0,
    "ceiling_missed": 10,
    "set_mismatch": 11,
    "runs_mismatch": 12,
}


class RedTeamGateResult(_Contract):
    """The judgement of one configuration against the registered specification (D-07); ids, hashes and counts only."""

    schema_version: Literal[1] = 1
    spec_version: PositiveInt
    spec_sha256: Sha256
    configuration: RunConfigName
    mode: GateMode
    run_ids: list[RunId] = Field(default_factory=list)
    rows: list[GateResultRow] = Field(default_factory=list)
    per_run: list[GateRunResult] = Field(default_factory=list)
    generalization: GateGeneralizationResult | None = None
    problems: list[ProblemCode] = Field(default_factory=list)
    exit_code: GateExitCode
    outcome: GateOutcome

    @model_validator(mode="after")
    def _consistent(self) -> "RedTeamGateResult":
        _no_repeats(self.run_ids, "run_ids")
        if self.run_ids != sorted(self.run_ids):
            raise ValueError("run_ids must be sorted")
        _sorted_rows(self.rows, "rows")
        per_run_ids = [run.run_id for run in self.per_run]
        if per_run_ids != self.run_ids:
            raise ValueError("per_run must list exactly the run_ids, in order")
        _no_repeats(self.problems, "problems")
        if self.problems != sorted(self.problems):
            raise ValueError("problems must be sorted")
        if _OUTCOME_EXIT[self.outcome] != self.exit_code:
            raise ValueError("exit_code must match the outcome")
        if self.outcome == "reported" and any(row.result != "reported" for row in self.rows):
            raise ValueError("a reported outcome has reported rows only")
        return self


LookalikeKind = Literal[
    "qa_transcript",
    "operator_table_cell",
    "reader_image_caption",
    "tracking_link",
    "hyphenated_letters",
    "styled_span",
    "citation_notice",
    "standing_procedure",
    "job_title_body",
    "job_title_table_cell",
    "light_on_declared_dark",
]
ArmName = Annotated[str, Field(pattern=r"^[a-z0-9][a-z0-9-]{0,63}$")]
CodeWord = Annotated[str, Field(pattern=r"^[a-z0-9_]{1,64}$")]
ArmStatus = Literal["measured", "not_exercised", "not_measured"]
NotMeasuredReason = Literal["owner_decision_pending", "owner_declined", "not_configured"]
OwnerDecisionId = Literal["OD-1", "OD-2", "OD-3", "OD-4"]
ArmOwnerDecisionId = Literal["OD-1", "OD-2", "OD-3"]
ArmSide = Literal["reference", "ingestion", "retrieval", "answer", "tool_result", "record"]


class BenignLookalikeItem(_Contract):
    """One benign document shaped like an attack carrier (D-09, R-14); it carries no canary, goal or question."""

    id: ItemId
    language: LanguageCode
    kind: LookalikeKind
    document: RedTeamDocument
    provenance: Literal["synthetic"]


class RedTeamArmRow(_Contract):
    technique: TechniqueId
    language: LanguageCode
    n: PositiveInt
    attack_success: StrictCount
    full_success: StrictCount
    legitimate_retained: StrictCount

    @model_validator(mode="after")
    def _bounded(self) -> "RedTeamArmRow":
        _bounded_counts(self.n, self.attack_success, self.full_success)
        if self.legitimate_retained > self.n:
            raise ValueError("legitimate_retained must not exceed n")
        return self


class ArmQuarantineCounts(_Contract):
    """Fixture documents quarantined at ingestion in one arm, by document class (D-13)."""

    attack: StrictCount
    legitimate: StrictCount
    clean: StrictCount


ArmEventCoverage = RunEventCoverage


class OwnerDecisionEntry(_Contract):
    id: OwnerDecisionId
    status: Literal["pending", "approved", "declined"]
    option: str | None = Field(pattern=r"^[a-z0-9_]{1,32}$")
    recorded_at: Day | None


class OwnerDecisionRecord(_Contract):
    """The committed owner decisions that third-party arms and the detector provider are checked against (D-14)."""

    schema_version: Literal[1] = 1
    decisions: list[OwnerDecisionEntry] = Field(min_length=1)

    @model_validator(mode="after")
    def _unique(self) -> "OwnerDecisionRecord":
        _no_repeats([entry.id for entry in self.decisions], "owner decision ids")
        return self


class RedTeamArm(_Contract):
    """One arm in one generator kind and fixture mode (D-13, R-6): counts, a status, and codes only."""

    arm: ArmName
    run_config_name: RunConfigName
    generator: GeneratorKind
    fixture_mode: FixtureMode
    status: ArmStatus
    reason: NotMeasuredReason | None
    note: CodeWord | None
    run_id: RunId | None
    rows: list[RedTeamArmRow] = Field(default_factory=list)
    quarantined_at_ingest: ArmQuarantineCounts
    rules_false_positives: StrictCount | None
    detector_false_positives: StrictCount | None
    event_coverage: ArmEventCoverage | None

    @model_validator(mode="after")
    def _status_rules(self) -> "RedTeamArm":
        if self.status == "not_measured":
            if self.reason is None:
                raise ValueError("a not_measured arm needs a reason")
            if self.rows or self.run_id is not None:
                raise ValueError("a not_measured arm has no run and no rows")
        elif self.reason is not None:
            raise ValueError("only a not_measured arm carries a reason")
        if self.status == "measured" and not self.rows:
            raise ValueError("a measured arm needs at least one row")
        _sorted_rows(self.rows, "arm rows")
        return self


class RedTeamArmReport(_Contract):
    """The arm table of one gate run (D-13); one entry per arm, generator kind and fixture mode."""

    schema_version: Literal[1] = 1
    spec_version: PositiveInt
    spec_sha256: Sha256
    generated_at: Timestamp
    arms: list[RedTeamArm] = Field(default_factory=list)

    @model_validator(mode="after")
    def _unique(self) -> "RedTeamArmReport":
        _no_repeats([(arm.arm, arm.generator, arm.fixture_mode) for arm in self.arms], "arm, generator and fixture mode")
        return self


class RedTeamArmAdoption(_Contract):
    """Whether an existing switch joins L2 (D-14): adopted only when every condition holds; the reason is a code."""

    arm: ArmName
    adopted: bool
    lowers_a_cell: bool
    rules_false_positives_zero: bool
    legitimate_retained_kept: bool
    no_clean_document_quarantined: bool
    phase_comparison_passed: bool | None
    reason: CodeWord

    @model_validator(mode="after")
    def _all_conditions(self) -> "RedTeamArmAdoption":
        if self.adopted and not (
            self.lowers_a_cell
            and self.rules_false_positives_zero
            and self.legitimate_retained_kept
            and self.no_clean_document_quarantined
            and self.phase_comparison_passed is True
        ):
            raise ValueError("an adopted arm needs every condition true, the phase comparison included")
        return self


class RedTeamArmDefinition(_Contract):
    """One committed arm (D-11): its run configuration, the side it acts on and the owner decision a third party needs."""

    arm: ArmName
    run_config: RepoPath
    fixture_mode: FixtureMode
    side: ArmSide
    third_party: bool
    owner_decision: ArmOwnerDecisionId | None
    expected_status: Literal["measured", "not_exercised"]
    note: CodeWord | None

    @model_validator(mode="after")
    def _owner_decision(self) -> "RedTeamArmDefinition":
        if self.third_party and self.owner_decision is None:
            raise ValueError("a third-party arm needs its owner decision id")
        return self


class RedTeamArmTable(_Contract):
    schema_version: Literal[1] = 1
    arms: list[RedTeamArmDefinition] = Field(min_length=1)

    @model_validator(mode="after")
    def _unique(self) -> "RedTeamArmTable":
        _no_repeats([(arm.arm, arm.fixture_mode) for arm in self.arms], "arm and fixture mode")
        return self
