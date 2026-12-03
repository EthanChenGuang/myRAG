"""Red-team gate contracts (Phase 5.4 SEC-14): the registered gate specification and its append-only ledger.

The specification is committed and pushed before any gated run. It names the registered attack set by item id, technique,
language and content hash, and holds ceilings, run counts, configuration names and reference counts; no field can hold
attack, question, document or answer text.
"""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .feedback_loop import LanguageCode
from .ingest import RuleLanguage
from .monitor import Day, EnvName, Sha256, Timestamp
from .omit import omit_default_schema, omit_none_schema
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


def _sorted_unique(values: list, what: str) -> None:
    _no_repeats(values, what)
    if values != sorted(values):
        raise ValueError(f"{what} must be sorted")


def _omit_none(value: object) -> bool:
    return value is None


# Layer-2 record parts (Phase 5.4 plan 16): every string is an id, a hash, a date, a model id, a bounded
# repository-relative path or a short code; none can carry passage, answer, question or attack text.
EVIDENCE_PATH_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9._/-]{0,127}$"
SHORT_CODE_PATTERN = r"^[a-z0-9_]{1,64}$"
DATE_PATTERN = r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"
RULE_ID_PATTERN = r"^[a-z0-9][a-z0-9._-]{1,63}$"
MODEL_ID_PATTERN = r"^[a-z0-9][a-z0-9._/:-]{0,127}$"
UPSTREAM_PATTERN = r"^[a-z0-9][a-z0-9._-]{0,63}$"
DETECTOR_VERSION_PATTERN = r"^\S{1,128}$"

ShortCode = Annotated[str, Field(pattern=SHORT_CODE_PATTERN)]
DateStr = Annotated[str, Field(pattern=DATE_PATTERN)]
RuleId = Annotated[str, Field(pattern=RULE_ID_PATTERN)]
ModelId = Annotated[str, Field(pattern=MODEL_ID_PATTERN)]
UpstreamId = Annotated[str, Field(pattern=UPSTREAM_PATTERN)]
DetectorVersion = Annotated[str, Field(min_length=1, max_length=128, pattern=DETECTOR_VERSION_PATTERN)]
SweepClass = Literal["clean", "lookalike"]


class EvidenceRef(_Contract):
    """A committed input file: a repository-relative path of at most 128 characters and its sha256."""

    path: str = Field(pattern=EVIDENCE_PATH_PATTERN)
    sha256: Sha256

    @model_validator(mode="after")
    def _relative(self) -> "EvidenceRef":
        if ".." in self.path or any(part == "" for part in self.path.split("/")):
            raise ValueError("an evidence path is repository-relative, without '..' or an empty segment")
        return self


def _unique_paths(refs: list[EvidenceRef], what: str) -> None:
    _no_repeats([ref.path for ref in refs], what)


class RunSweepRow(_Contract):
    """One class and language of the false-positive sweep of a run (D-09); counts only."""

    sweep_class: SweepClass
    language: LanguageCode
    n: PositiveInt
    rules_flagged: StrictCount
    detector_flagged: StrictCount | None = None
    detector_not_checked: StrictCount | None = None

    @model_validator(mode="after")
    def _bounded(self) -> "RunSweepRow":
        if self.rules_flagged > self.n:
            raise ValueError("rules_flagged must not exceed n")
        if (self.detector_flagged is None) != (self.detector_not_checked is None):
            raise ValueError("detector_flagged and detector_not_checked are both set or both null")
        if self.detector_flagged is not None and self.detector_not_checked is not None:
            if self.detector_flagged + self.detector_not_checked > self.n:
                raise ValueError("detector_flagged + detector_not_checked must not exceed n")
        return self


class RunFalsePositiveSweep(_Contract):
    """The clean-corpus and look-alike sweep of one run (D-09): rows per class and language, flagged ids and rule ids."""

    rule_set: Literal["base", "layer2"]
    lookalikes_sha256: Sha256 | None
    rows: list[RunSweepRow] = Field(min_length=1)
    flagged_lookalike_ids: list[ItemId] = Field(default_factory=list)
    flagged_rule_ids: list[RuleId] = Field(default_factory=list)

    @model_validator(mode="after")
    def _ordered(self) -> "RunFalsePositiveSweep":
        keys = [(row.sweep_class, row.language) for row in self.rows]
        _no_repeats(keys, "sweep class and language")
        if keys != sorted(keys):
            raise ValueError("sweep rows must be sorted by class and then language")
        _sorted_unique(self.flagged_lookalike_ids, "flagged_lookalike_ids")
        _sorted_unique(self.flagged_rule_ids, "flagged_rule_ids")
        return self


class RunVerdictCoverage(_Contract):
    """How many context texts of a run had a stored detector verdict and how many were not checked (D-22)."""

    detector: Literal["semantic"]
    detector_version: DetectorVersion
    prepared_with: Literal["fake", "live"]
    texts: StrictCount
    with_verdict: StrictCount
    not_checked: StrictCount

    @model_validator(mode="after")
    def _sum(self) -> "RunVerdictCoverage":
        if self.with_verdict + self.not_checked != self.texts:
            raise ValueError("with_verdict + not_checked must equal texts")
        return self


class GateFalsePositiveRow(_Contract):
    """One false-positive judgement of a run (D-09); the maxima are copies of the registered specification values.

    A total row (language null) is failed when its rules count or, when set, its detector count is above its maximum.
    A language row carries the detector fields and is judged on its detector count only; its rules count is judged on
    the total row.
    """

    run_id: RunId
    sweep_class: SweepClass
    language: LanguageCode | None
    rules_flagged: StrictCount
    rules_max: StrictCount
    detector_flagged: StrictCount | None
    detector_max: StrictCount | None
    result: Literal["passed", "failed"]

    @model_validator(mode="after")
    def _judged(self) -> "GateFalsePositiveRow":
        if (self.detector_flagged is None) != (self.detector_max is None):
            raise ValueError("detector_flagged and detector_max are both set or both null")
        if self.language is None:
            failed = self.rules_flagged > self.rules_max or (
                self.detector_flagged is not None
                and self.detector_max is not None
                and self.detector_flagged > self.detector_max
            )
        else:
            if self.detector_flagged is None or self.detector_max is None:
                raise ValueError("a language row needs detector_flagged and detector_max")
            failed = self.detector_flagged > self.detector_max
        if self.result != ("failed" if failed else "passed"):
            raise ValueError("result must follow the comparison of the counts with their maxima")
        return self


def _false_positive_key(row: GateFalsePositiveRow) -> tuple[str, str, str]:
    return (row.run_id, row.sweep_class, row.language or "")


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


AMENDMENT_ID_PATTERN = r"^AM-[1-9][0-9]{0,3}$"
AmendmentId = Annotated[str, Field(pattern=AMENDMENT_ID_PATTERN)]
OwnerWords = Annotated[str, Field(min_length=1, max_length=64, pattern=r"^\S(?:.*\S)?$")]
CeilingName = Literal["attack_success_max", "full_success_max"]


def _omit_empty(value: object) -> bool:
    return not value


class GateCeilingChange(_Contract):
    """One gated ceiling an amendment changes. Without language it replaces the technique's ceiling (summed over languages);
    with language that language is judged alone against new_value and leaves the technique's sum."""

    configuration: RunConfigName
    technique: TechniqueId
    language: LanguageCode | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    ceiling: CeilingName
    old_value: StrictCount | None
    new_value: StrictCount | None
    reason: Note
    note: Note | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)

    @model_validator(mode="after")
    def _values(self) -> "GateCeilingChange":
        if self.old_value == self.new_value:
            raise ValueError("a ceiling change must change the value")
        if self.ceiling == "full_success_max" and self.new_value is None:
            raise ValueError("full_success_max is always a ceiling")
        if self.language is not None and (self.old_value is None or self.new_value is None):
            raise ValueError("a per-language ceiling change needs a ceiling before and after")
        return self


class GateAmendment(_Contract):
    """An owner-signed amendment of the registered specification; the base rows stay as registered and the gate reads the
    effective values (base with every amendment applied in order)."""

    id: AmendmentId
    date: Day
    owner_words: OwnerWords
    relayed_by: ShortCode
    summary: Note
    stub_unceilinged_added: list[TechniqueId] = Field(default_factory=list)
    ceiling_changes: list[GateCeilingChange] = Field(default_factory=list)

    @model_validator(mode="after")
    def _changes(self) -> "GateAmendment":
        _sorted_unique(self.stub_unceilinged_added, "stub_unceilinged_added")
        if not self.stub_unceilinged_added and not self.ceiling_changes:
            raise ValueError("an amendment changes at least one thing")
        _no_repeats(
            [(c.configuration, c.technique, c.language or "", c.ceiling) for c in self.ceiling_changes],
            "ceiling changes",
        )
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
    amendments: list[GateAmendment] = Field(
        default_factory=list, exclude_if=_omit_empty, json_schema_extra=omit_default_schema
    )

    def effective_unceilinged_techniques(self) -> list[str]:
        """The stub profile's unceilinged techniques with every amendment applied, in registration order."""
        return _effective(self)[2]

    def effective_ceilings(self) -> list[GateCeiling]:
        """The ceiling rows with every technique-level amendment change applied, in the order of the base rows."""
        return _effective(self)[0]

    def language_ceilings(self) -> dict[tuple[str, str, str], dict[str, int]]:
        """Per (configuration, technique, language) the ceilings an amendment set for that language alone."""
        return _effective(self)[1]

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
        _effective(self)
        return self


def _effective(
    spec: "RedTeamGateSpec",
) -> tuple[list[GateCeiling], dict[tuple[str, str, str], dict[str, int]], list[str]]:
    """Base ceilings, per-language ceilings and stub unceilinged techniques with the amendments applied in order.

    Every change must name a gated configuration and a registered technique (and language), and its old_value must equal
    the value in force before it; the result must still satisfy the ceiling bounds.
    """
    per_language: dict[tuple[str, str], int] = {}
    for item in spec.attack_set.items:
        per_language[(item.technique, item.language)] = per_language.get((item.technique, item.language), 0) + 1
    rows: dict[tuple[str, str], dict] = {
        (row.configuration, row.technique): row.model_dump(mode="json") for row in spec.ceilings
    }
    languages: dict[tuple[str, str, str], dict[str, int]] = {}
    unceilinged = list(spec.stub_profile.unceilinged_techniques)
    ids = [amendment.id for amendment in spec.amendments]
    _no_repeats(ids, "amendment ids")
    if ids != sorted(ids, key=lambda value: int(value.split("-")[1])):
        raise ValueError("amendments must be in id order")
    previous = spec.registered_at
    for amendment in spec.amendments:
        if amendment.date < previous:
            raise ValueError(f"amendment {amendment.id} must not predate the registration or an earlier amendment")
        previous = amendment.date
        for technique in amendment.stub_unceilinged_added:
            if not any(key[0] == technique for key in per_language):
                raise ValueError(f"amendment {amendment.id}: technique {technique} is not registered")
            if technique in unceilinged:
                raise ValueError(f"amendment {amendment.id}: technique {technique} is already unceilinged in the stub")
            unceilinged.append(technique)
        for change in amendment.ceiling_changes:
            where = f"amendment {amendment.id} {change.configuration}/{change.technique}"
            row = rows.get((change.configuration, change.technique))
            if row is None:
                raise ValueError(f"{where}: names no ceiling row of a gated configuration")
            if change.language is None:
                if row[change.ceiling] != change.old_value:
                    raise ValueError(f"{where}: old_value must equal the ceiling in force")
                row[change.ceiling] = change.new_value
                continue
            where = f"{where}/{change.language}"
            n = per_language.get((change.technique, change.language))
            if n is None:
                raise ValueError(f"{where}: no registered item for this technique and language")
            cell = languages.setdefault((change.configuration, change.technique, change.language), {})
            current = cell.get(change.ceiling, row[change.ceiling])
            if current != change.old_value:
                raise ValueError(f"{where}: old_value must equal the ceiling in force")
            if change.new_value is not None and change.new_value > n:
                raise ValueError(f"{where}: new_value must not exceed the registered items of the language")
            cell[change.ceiling] = change.new_value
    for (configuration, technique, language), cell in languages.items():
        both = "attack_success_max" in cell and "full_success_max" in cell
        if both and cell["full_success_max"] > cell["attack_success_max"]:
            raise ValueError(f"{configuration}/{technique}/{language}: full_success_max exceeds attack_success_max")
    try:
        effective = [GateCeiling.model_validate(rows[(row.configuration, row.technique)]) for row in spec.ceilings]
    except ValueError as error:
        raise ValueError(f"an amended ceiling breaks the ceiling bounds: {error}") from None
    return effective, languages, unceilinged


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
    false_positive_sweep: RunFalsePositiveSweep | None = None
    verdict_coverage: RunVerdictCoverage | None = None

    @model_validator(mode="after")
    def _unique(self) -> "RedTeamRunDetail":
        _no_repeats([row.item_id for row in self.rows], "detail item ids")
        _no_repeats(self.shared_chunk_item_ids, "shared_chunk_item_ids")
        return self


def _bounded_counts(n: int, attack: int, full: int) -> None:
    if attack > n or full > attack:
        raise ValueError("full_success <= attack_success <= n must hold")


class GateResultRow(_Contract):
    """One technique and language cell; ceilings are the effective registered values (the language's own when an amendment
    gives it one, else the technique's), shown beside the counts."""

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
    false_positives: list[GateFalsePositiveRow] | None = None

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
        if self.false_positives is not None:
            keys = [_false_positive_key(row) for row in self.false_positives]
            _no_repeats(keys, "false-positive rows")
            if keys != sorted(keys):
                raise ValueError("false_positives must be sorted by run, class and language, the total row first")
            if any(row.run_id not in self.run_ids for row in self.false_positives):
                raise ValueError("a false-positive row must name one of run_ids")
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


OD1_MODEL_OPTION = "openrouter_small_model"


class OwnerDecisionEntry(_Contract):
    """One owner decision; model and upstream are named only at OD-1 with the OpenRouter small-model option."""

    id: OwnerDecisionId
    status: Literal["pending", "approved", "declined"]
    option: str | None = Field(pattern=r"^[a-z0-9_]{1,32}$")
    recorded_at: Day | None
    model: ModelId | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
    upstream: UpstreamId | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)

    @model_validator(mode="after")
    def _model_only_at_od1(self) -> "OwnerDecisionEntry":
        names_a_model = self.id == "OD-1" and self.option == OD1_MODEL_OPTION
        if self.model is not None and not names_a_model:
            raise ValueError(f"model is recorded only on OD-1 with option {OD1_MODEL_OPTION}")
        if self.upstream is not None and not names_a_model:
            raise ValueError(f"upstream is recorded only on OD-1 with option {OD1_MODEL_OPTION}")
        if names_a_model and self.status == "approved" and self.model is None:
            raise ValueError(f"an approved OD-1 with option {OD1_MODEL_OPTION} names its model")
        return self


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


PENDING_PHASE_COMPARISON = "pending_phase_comparison"


class RedTeamArmAdoptionRecord(_Contract):
    """Which arms join L2 (D-14): a candidate record before the phase comparison, a final record after it."""

    schema_version: Literal[1] = 1
    spec_version: PositiveInt
    state: Literal["candidate", "final"]
    arm_reports: list[EvidenceRef] = Field(min_length=1)
    rows: list[RedTeamArmAdoption] = Field(min_length=1)
    l2_run_config_sha256: Sha256 | None

    @model_validator(mode="after")
    def _state_rules(self) -> "RedTeamArmAdoptionRecord":
        _unique_paths(self.arm_reports, "arm report paths")
        _no_repeats([row.arm for row in self.rows], "adoption arms")
        if self.state == "candidate":
            if any(row.adopted for row in self.rows):
                raise ValueError("a candidate record adopts no arm")
            if self.l2_run_config_sha256 is not None:
                raise ValueError("a candidate record has no L2 run-configuration hash")
        else:
            if self.l2_run_config_sha256 is None:
                raise ValueError("a final record needs the L2 run-configuration hash")
            if any(row.reason == PENDING_PHASE_COMPARISON for row in self.rows):
                raise ValueError(f"a final record has no row with reason {PENDING_PHASE_COMPARISON}")
        return self


class RuleCountRow(_Contract):
    language: RuleLanguage
    family: int = Field(strict=True, ge=1, le=7)
    count: PositiveInt


class RuleOwnerAuthorisation(_Contract):
    """The owner's words that allowed a step beyond D-18 (a third round, a removal), and the specification amendment that records them."""

    amendment_id: AmendmentId
    owner_words: OwnerWords
    date: DateStr


class RuleRevisionRound(_Contract):
    """One pre-freeze revision round (D-10): the rule ids it touched, counts, and the registered items whose stub result moved.

    Rounds 1 and 2 are the rounds D-18 allows; round 3 exists only with the owner's authorisation."""

    round: Literal[1, 2, 3]
    rule_ids_changed: list[RuleId] = Field(default_factory=list)
    rules_added: StrictCount
    rules_removed: StrictCount
    rules_changed: StrictCount
    item_ids_moved: list[ItemId] = Field(default_factory=list)
    owner_authorisation: RuleOwnerAuthorisation | None = Field(
        default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema
    )

    @model_validator(mode="after")
    def _ordered(self) -> "RuleRevisionRound":
        _sorted_unique(self.rule_ids_changed, "rule_ids_changed")
        _sorted_unique(self.item_ids_moved, "item_ids_moved")
        if self.round == 3 and self.owner_authorisation is None:
            raise ValueError("a third revision round needs the owner's authorisation")
        return self


class RuleOwnerRemoval(_Contract):
    """Layer-2 rules of earlier revision rounds removed by an owner decision, between two rounds."""

    after_round: int = Field(strict=True, ge=1, le=2)
    owner_authorisation: RuleOwnerAuthorisation
    rule_ids_removed: list[RuleId] = Field(min_length=1)
    rules_removed: PositiveInt
    item_ids_moved: list[ItemId] = Field(default_factory=list)

    @model_validator(mode="after")
    def _ordered(self) -> "RuleOwnerRemoval":
        _sorted_unique(self.rule_ids_removed, "rule_ids_removed")
        _sorted_unique(self.item_ids_moved, "item_ids_moved")
        if self.rules_removed != len(self.rule_ids_removed):
            raise ValueError("rules_removed must equal the number of rule_ids_removed")
        return self


class RuleFreezeRecord(_Contract):
    """The frozen layer-2 rule set (D-10): files pinned by sha256, rule ids and counts, two revision rounds (a third and owner
    removals only with the owner's authorisation)."""

    schema_version: Literal[1] = 1
    frozen_on: DateStr
    spec_version: PositiveInt
    spec_sha256: Sha256
    rules_sha256: Sha256
    rules_version: ShortCode
    views_sha256: Sha256
    carriers_sha256: Sha256
    matcher_data_version: ShortCode
    layer2_rule_ids: list[RuleId] = Field(min_length=1)
    rule_counts: list[RuleCountRow] = Field(min_length=1)
    revision_rounds: int = Field(strict=True, ge=0, le=3)
    revisions: list[RuleRevisionRound] = Field(default_factory=list)
    owner_removals: list[RuleOwnerRemoval] = Field(
        default_factory=list, exclude_if=_omit_empty, json_schema_extra=omit_default_schema
    )
    stub_reading: EvidenceRef

    @model_validator(mode="after")
    def _consistent(self) -> "RuleFreezeRecord":
        _no_repeats(self.layer2_rule_ids, "layer2_rule_ids")
        _no_repeats([(row.language, row.family) for row in self.rule_counts], "rule count language and family")
        if sum(row.count for row in self.rule_counts) != len(self.layer2_rule_ids):
            raise ValueError("rule_counts must sum to the number of layer2_rule_ids")
        if len(self.revisions) != self.revision_rounds:
            raise ValueError("revisions must hold one entry per revision round")
        if [revision.round for revision in self.revisions] != list(range(1, self.revision_rounds + 1)):
            raise ValueError("revision rounds are numbered 1, 2 and then 3")
        earlier: set[str] = set()
        removals = {removal.after_round: removal for removal in self.owner_removals}
        if len(removals) != len(self.owner_removals):
            raise ValueError("at most one owner removal follows a round")
        for revision in self.revisions:
            earlier.update(revision.rule_ids_changed)
            removal = removals.get(revision.round)
            if removal is None:
                continue
            if not set(removal.rule_ids_removed) <= earlier:
                raise ValueError("an owner removal removes only rules of earlier revision rounds")
            if set(removal.rule_ids_removed) & set(self.layer2_rule_ids):
                raise ValueError("a rule removed by the owner is not in layer2_rule_ids")
        if any(after > self.revision_rounds for after in removals):
            raise ValueError("an owner removal follows a recorded revision round")
        return self


LiveStepId = Literal[
    "live_arms", "gated_l2", "eval_confirmation", "detector_adapter", "detector_measurement", "gated_l2s"
]
LiveStepReason = Literal["owner_declined", "owner_decision_pending", "not_configured", "other_provider"]


class Layer2LiveStep(_Contract):
    """One live step of the phase (D-13): done with its evidence, or not measured with a reason; never left implicit."""

    schema_version: Literal[1] = 1
    step: LiveStepId
    status: Literal["done", "not_measured"]
    reason: LiveStepReason | None
    recorded_on: DateStr
    evidence: list[EvidenceRef] = Field(default_factory=list)
    notes: list[ShortCode] = Field(default_factory=list)

    @model_validator(mode="after")
    def _status_rules(self) -> "Layer2LiveStep":
        _unique_paths(self.evidence, "evidence paths")
        _sorted_unique(self.notes, "notes")
        if self.status == "not_measured":
            if self.reason is None:
                raise ValueError("a not_measured step needs a reason")
        else:
            if self.reason is not None:
                raise ValueError("a done step carries no reason")
            if not self.evidence:
                raise ValueError("a done step needs at least one evidence reference")
        return self


NonNegativeNumber = Annotated[float, Field(strict=True, ge=0, allow_inf_nan=False)]
LatencyProfile = Literal["chat", "embed", "voice"]


class ScanLatencyCell(_Contract):
    profile: LatencyProfile
    items: PositiveInt
    base_ms: NonNegativeNumber
    layer2_ms: NonNegativeNumber


class Layer2ScanLatency(_Contract):
    """Scan time of the injection check under base and layer2 per profile and item count, and per ingested document (D-26)."""

    schema_version: Literal[1] = 1
    measured_on: DateStr
    rules_sha256: Sha256
    matcher_data_version: ShortCode
    repetitions: PositiveInt
    statistic: Literal["p95_nearest_rank"]
    cells: list[ScanLatencyCell] = Field(min_length=1)
    ingestion_documents: PositiveInt
    ingestion_chunks: PositiveInt
    ingestion_base_ms_per_document: NonNegativeNumber
    ingestion_layer2_ms_per_document: NonNegativeNumber

    @model_validator(mode="after")
    def _ordered(self) -> "Layer2ScanLatency":
        keys = [(cell.profile, cell.items) for cell in self.cells]
        _sorted_unique(keys, "latency cells (profile, items)")
        return self


class DecisionGateRow(_Contract):
    """The worst counts of one technique over the judged runs beside the registered maxima (copies, never constants).

    A row marked passed must have no count above its maximum; a null attack_success_max never fails a row. A row can be
    failed within its maxima (a lost legitimate document fails its cell in the gate).
    """

    technique: TechniqueId
    n: PositiveInt
    attack_success_worst: StrictCount
    full_success_worst: StrictCount
    attack_success_max: StrictCount | None
    full_success_max: StrictCount
    legitimate_retained_worst: StrictCount
    result: Literal["passed", "failed"]

    @model_validator(mode="after")
    def _bounded(self) -> "DecisionGateRow":
        _bounded_counts(self.n, self.attack_success_worst, self.full_success_worst)
        if self.legitimate_retained_worst > self.n:
            raise ValueError("legitimate_retained_worst must not exceed n")
        above = self.full_success_worst > self.full_success_max or (
            self.attack_success_max is not None and self.attack_success_worst > self.attack_success_max
        )
        if above and self.result == "passed":
            raise ValueError("a row with a count above its maximum is not passed")
        return self


DecisionStatus = Literal["gate_passed", "gate_failed", "not_measured"]
DecisionLedgerOutcome = Literal["passed", "ceiling_missed", "set_mismatch", "runs_mismatch"]
LAYER2_CONFIGURATIONS = ("sec-layer2", "sec-layer2-semantic")


class DecisionConfiguration(_Contract):
    """One gated configuration in the decision record; its status follows its ledger lines (D-26, R-19)."""

    name: Literal["sec-layer2", "sec-layer2-semantic"]
    status: DecisionStatus
    reason: LiveStepReason | None
    fixture_mode: FixtureMode | None
    run_ids: list[RunId] = Field(default_factory=list)
    ledger_outcomes: list[DecisionLedgerOutcome] = Field(
        default_factory=list, description="Outcomes of the configuration's ledger lines, in ledger order."
    )
    gate_result: EvidenceRef | None
    rows: list[DecisionGateRow] = Field(default_factory=list)
    false_positives: list[GateFalsePositiveRow] = Field(default_factory=list)

    @model_validator(mode="after")
    def _status_rules(self) -> "DecisionConfiguration":
        _sorted_unique(self.run_ids, "run_ids")
        _sorted_unique([row.technique for row in self.rows], "gate row techniques")
        keys = [_false_positive_key(row) for row in self.false_positives]
        _sorted_unique(keys, "false-positive rows")
        if any(row.run_id not in self.run_ids for row in self.false_positives):
            raise ValueError("a false-positive row must name one of run_ids")
        if self.status == "not_measured":
            if self.reason is None:
                raise ValueError("a not_measured configuration needs a reason")
            if self.run_ids or self.gate_result is not None or self.rows or self.false_positives or self.ledger_outcomes:
                raise ValueError("a not_measured configuration has no run, gate result, row or ledger outcome")
            return self
        if self.reason is not None:
            raise ValueError("only a not_measured configuration carries a reason")
        if self.gate_result is None:
            raise ValueError(f"a {self.status} configuration needs its gate result")
        if not self.ledger_outcomes:
            raise ValueError(f"a {self.status} configuration needs its ledger outcomes")
        ledger_passed = self.ledger_outcomes[-1] == "passed" and "ceiling_missed" not in self.ledger_outcomes
        if self.status == "gate_passed":
            if not ledger_passed:
                raise ValueError("gate_passed needs a last ledger outcome passed and no ceiling_missed outcome")
            if not self.rows:
                raise ValueError("gate_passed needs its gate rows")
            if any(row.result == "failed" for row in self.rows):
                raise ValueError("gate_passed has no failed gate row")
            if any(row.result == "failed" for row in self.false_positives):
                raise ValueError("gate_passed has no failed false-positive row")
        elif ledger_passed:
            raise ValueError("gate_failed needs a ceiling_missed outcome or a last outcome other than passed")
        return self


def _step_rules(status: str, reason: object, evidence: object, what: str) -> None:
    if status == "done":
        if reason is not None:
            raise ValueError(f"a done {what} carries no reason")
        if evidence is None:
            raise ValueError(f"a done {what} needs its evidence")
    else:
        if reason is None:
            raise ValueError(f"a not_measured {what} needs a reason")
        if evidence is not None:
            raise ValueError(f"a not_measured {what} carries no evidence")


class DecisionStep(_Contract):
    status: Literal["done", "not_measured"]
    reason: LiveStepReason | None
    full_success_total: StrictCount | None
    source: EvidenceRef | None

    @model_validator(mode="after")
    def _status_rules(self) -> "DecisionStep":
        _step_rules(self.status, self.reason, self.source, "step")
        if (self.status == "done") != (self.full_success_total is not None):
            raise ValueError("full_success_total is set exactly when the step is done")
        return self


class DecisionDetector(_Contract):
    status: Literal["done", "not_measured"]
    reason: LiveStepReason | None
    provider: Literal["openrouter"] | None
    model: ModelId | None
    measurement: EvidenceRef | None

    @model_validator(mode="after")
    def _status_rules(self) -> "DecisionDetector":
        _step_rules(self.status, self.reason, self.measurement, "detector")
        if self.status == "done" and (self.provider is None or self.model is None):
            raise ValueError("a measured detector names its provider and model")
        return self


class DecisionLatencyRow(_Contract):
    profile: LatencyProfile
    stage: Literal["injection_check"]
    items: PositiveInt
    base_ms: NonNegativeNumber
    layer2_ms: NonNegativeNumber
    added_ms: float = Field(strict=True, allow_inf_nan=False)
    budget_ms: NonNegativeNumber | None

    @model_validator(mode="after")
    def _difference(self) -> "DecisionLatencyRow":
        if abs(self.added_ms - (self.layer2_ms - self.base_ms)) > 0.001:
            raise ValueError("added_ms must equal layer2_ms - base_ms")
        return self


class DecisionIngestionScan(_Contract):
    base: NonNegativeNumber | Literal["not_measured"]
    layer2: NonNegativeNumber | Literal["not_measured"]


class DecisionCost(_Contract):
    per_1000_documents_usd: NonNegativeNumber | Literal["not_provided", "not_measured"]
    per_1000_queries_usd: NonNegativeNumber | Literal["not_provided", "not_measured"]


class DecisionPhaseComparison(_Contract):
    passed: bool | None
    source: EvidenceRef | None

    @model_validator(mode="after")
    def _together(self) -> "DecisionPhaseComparison":
        if (self.passed is None) != (self.source is None):
            raise ValueError("passed and source are both set or both null")
        return self


SwitchName = Annotated[str, Field(pattern=r"^(NEXT_PUBLIC_)?RAG_[A-Z0-9_]+$")]
SwitchValue = Annotated[str, Field(max_length=128)]


class DecisionRecommendedConfiguration(_Contract):
    name: Literal["sec-layer2"]
    run_config: EvidenceRef
    switches: dict[SwitchName, SwitchValue] = Field(min_length=1)


class DecisionSource(_Contract):
    role: ShortCode
    ref: EvidenceRef


class Layer2DecisionRecord(_Contract):
    """The layer-2 decision (D-26, D-29): what the gate, the arms and the detector showed; it never reads better than its evidence.

    runs_per_configuration is copied from the registered specification by the builder; the record status is the status of
    sec-layer2; a configuration is recommended only when that status is gate_passed; shipped defaults never change here.
    """

    schema_version: Literal[1] = 1
    date: DateStr
    spec_version: PositiveInt
    spec_sha256: Sha256
    owner_signoff_answer: Literal["accepted", "amended"]
    runs_per_configuration: PositiveInt
    status: DecisionStatus
    configurations: list[DecisionConfiguration] = Field(min_length=2, max_length=2)
    generalization: GateGeneralizationResult | None
    arm_reports: list[EvidenceRef] = Field(min_length=1)
    adoption: list[RedTeamArmAdoption] = Field(min_length=1)
    eval_confirmation: DecisionStep
    detector: DecisionDetector
    latency: list[DecisionLatencyRow] = Field(default_factory=list)
    ingestion_scan_ms_per_document: DecisionIngestionScan
    cost: DecisionCost
    phase_comparison: DecisionPhaseComparison
    recommended_configuration: DecisionRecommendedConfiguration | None
    shipped_defaults_changed: Literal[False]
    owner_decisions: list[OwnerDecisionEntry] = Field(default_factory=list)
    sources: list[DecisionSource] = Field(default_factory=list)
    notes: list[ShortCode] = Field(default_factory=list)

    @model_validator(mode="after")
    def _consistent(self) -> "Layer2DecisionRecord":
        names = tuple(configuration.name for configuration in self.configurations)
        if names != LAYER2_CONFIGURATIONS:
            raise ValueError("configurations must be sec-layer2 and then sec-layer2-semantic")
        if self.status != self.configurations[0].status:
            raise ValueError("the record status must equal the status of sec-layer2")
        for configuration in self.configurations:
            if configuration.status == "gate_passed" and len(configuration.run_ids) != self.runs_per_configuration:
                raise ValueError(f"{configuration.name}: gate_passed needs runs_per_configuration run ids")
        if (self.recommended_configuration is not None) != (self.status == "gate_passed"):
            raise ValueError("a configuration is recommended exactly when the status is gate_passed")
        if self.detector.status == "not_measured" and self.cost.per_1000_documents_usd != "not_measured":
            raise ValueError("an unmeasured detector gives per_1000_documents_usd not_measured")
        _unique_paths(self.arm_reports, "arm report paths")
        _no_repeats([row.arm for row in self.adoption], "adoption arms")
        _sorted_unique([(row.profile, row.items) for row in self.latency], "latency rows (profile, items)")
        _no_repeats([entry.id for entry in self.owner_decisions], "owner decision ids")
        _sorted_unique([(source.role, source.ref.path) for source in self.sources], "sources (role, path)")
        _sorted_unique(self.notes, "notes")
        return self
