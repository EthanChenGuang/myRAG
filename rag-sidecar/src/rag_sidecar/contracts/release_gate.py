"""Release gate contracts (Phase 5.3 D-33 to D-36).

`skipped` and `not_applicable` are their own values and are never folded into `passed`; only ship_check may be
`not_applicable` (population legacy). The override reason is the only operator-written text.
"""

import re
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .monitor import CODE_PATTERN, SHA256_PATTERN, Code, Sha256, Timestamp
from .retrieval import ConfigProvenance

GIT_SHA_PATTERN = r"^[a-f0-9]{40}$"
GITHUB_LOGIN_PATTERN = r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})(\[bot\])?$"

ReleaseGatePartName = Literal["nightly_absolute", "judge_floors", "ship_check", "pr_smoke"]
ReleaseGatePartResult = Literal["passed", "failed", "skipped", "not_applicable"]
ReleaseGateOutcome = Literal["passed", "failed", "skipped"]
ReleaseGateSource = Literal["ci", "local_prerelease", "override"]
GateFile = Literal["quality_gates", "release_gate", "noise"]

GitSha = Annotated[str, Field(pattern=GIT_SHA_PATTERN)]
GithubLogin = Annotated[str, Field(pattern=GITHUB_LOGIN_PATTERN)]

CARRY_MAX_AGE_LIMIT = 30
CARRIED_FORWARD = "carried_forward"
CARRIED_PARTS: tuple[ReleaseGatePartName, ...] = ("nightly_absolute", "judge_floors", "ship_check")
ALL_PARTS: tuple[ReleaseGatePartName, ...] = ("nightly_absolute", "judge_floors", "ship_check", "pr_smoke")
CARRY_RULE_PATH = "eval/config/release-carry-forward.json"
REQUIRED_RECORDED = ("judge_running", "effective_config")

UTC_SECOND_PATTERN = r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$"
UtcSecond = Annotated[str, Field(pattern=UTC_SECOND_PATTERN)]

_SEGMENT = r"[A-Za-z0-9._-]+"
CARRY_TOP_LEVEL = r"^\*\.[A-Za-z0-9]+$"
CARRY_PREFIX = rf"^{_SEGMENT}(?:/{_SEGMENT})*/\*\*$"
CARRY_FILE = rf"^{_SEGMENT}(?:/{_SEGMENT})*$"
CARRY_PATTERN = "^(?:" + "|".join(p[1:-1] for p in (CARRY_TOP_LEVEL, CARRY_PREFIX, CARRY_FILE)) + ")$"
CARRY_REASON_PATTERN = r"^[A-Za-z0-9 ,.;:()'/_-]{10,200}$"


class _Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class ReleaseGatePart(_Contract):
    part: ReleaseGatePartName
    result: ReleaseGatePartResult
    reason: str | None = Field(default=None, pattern=CODE_PATTERN)

    @model_validator(mode="after")
    def _consistent(self) -> "ReleaseGatePart":
        if self.result == "not_applicable" and self.part != "ship_check":
            raise ValueError("only ship_check can be not_applicable")
        if self.result == "skipped" and self.reason is None:
            raise ValueError("a skipped part names its reason")
        return self


class GateInputFingerprint(_Contract):
    files: dict[Code, Sha256] = Field(min_length=1)
    recorded: dict[Code, Sha256] = Field(default_factory=dict)
    golden_set_version: int | None = Field(default=None, ge=1)


class CarriedFrom(_Contract):
    anchor_sha: GitSha
    anchor_run_id: int = Field(ge=1)
    anchor_created_at: UtcSecond
    anchor_result_sha256: Sha256
    rule_sha256: Sha256
    max_age_days: int = Field(ge=1, le=CARRY_MAX_AGE_LIMIT)
    differing_paths: int = Field(ge=0)
    anchor_parts: list[ReleaseGatePart] = Field(min_length=1)

    @model_validator(mode="after")
    def _anchor_parts(self) -> "CarriedFrom":
        names = [part.part for part in self.anchor_parts]
        if len(set(names)) != len(names):
            raise ValueError("anchor_parts must not repeat")
        missing = [name for name in CARRIED_PARTS if name not in names]
        if missing:
            raise ValueError(f"anchor_parts miss {missing}")
        for part in self.anchor_parts:
            if part.result == "passed":
                continue
            if part.result == "not_applicable" and part.part == "ship_check":
                continue
            raise ValueError(f"anchor part {part.part} is {part.result}, not passed")
        return self


class ReleaseGateResult(_Contract):
    sha: GitSha
    result: ReleaseGateOutcome
    skip_reason: Code | None = None
    parts: list[ReleaseGatePart] = Field(min_length=1)
    gate_file_hashes: dict[GateFile, Sha256] = Field(default_factory=dict)
    changed_gate_files: list[GateFile] = Field(default_factory=list)
    source: ReleaseGateSource
    actor: GithubLogin | None = None
    override_reason: str | None = Field(default=None, min_length=10, max_length=500)
    report_hashes: dict[Code, Sha256] = Field(default_factory=dict)
    gate_input_fingerprint: GateInputFingerprint | None = None
    carried_from: CarriedFrom | None = None
    created_at: Timestamp

    @model_validator(mode="after")
    def _consistent(self) -> "ReleaseGateResult":
        names = [part.part for part in self.parts]
        if len(set(names)) != len(names):
            raise ValueError("parts must not repeat")
        self._carried_consistent(names)
        if len(set(self.changed_gate_files)) != len(self.changed_gate_files):
            raise ValueError("changed_gate_files must not repeat")
        if (self.result == "skipped") != (self.skip_reason is not None):
            raise ValueError("skip_reason is set exactly when the result is skipped")
        if self.source == "override":
            if self.actor is None or self.override_reason is None:
                raise ValueError("an override needs actor and override_reason")
            if self.result != "passed":
                raise ValueError("an override records result passed")
            return self
        if self.override_reason is not None:
            raise ValueError("override_reason belongs to an override only")
        results = {part.result for part in self.parts}
        if "failed" in results:
            expected = "failed"
        elif "skipped" in results:
            expected = "skipped"
        else:
            expected = "passed"
        if self.result != expected:
            raise ValueError(f"parts give result {expected}, not {self.result}")
        return self

    def _carried_consistent(self, names: list[str]) -> None:
        carried_reason = [part.part for part in self.parts if part.reason == CARRIED_FORWARD]
        if "pr_smoke" in carried_reason:
            raise ValueError("pr_smoke is read fresh and is never carried_forward")
        if self.carried_from is None:
            if carried_reason:
                raise ValueError("carried_forward needs carried_from")
            return
        if self.source != "ci":
            raise ValueError("carried_from belongs to source ci only")
        if self.gate_input_fingerprint is not None:
            raise ValueError("a carried result records no gate_input_fingerprint")
        if sorted(names) != sorted(ALL_PARTS):
            raise ValueError("a carried result names all four parts")
        if sorted(carried_reason) != sorted(CARRIED_PARTS):
            raise ValueError("the carried parts and only they have reason carried_forward")
        anchor = {part.part: part.result for part in self.carried_from.anchor_parts}
        for part in self.parts:
            if part.part in CARRIED_PARTS and part.result != anchor[part.part]:
                raise ValueError(f"carried part {part.part} differs from the anchor")
        if re.fullmatch(UTC_SECOND_PATTERN, self.created_at) is None:
            raise ValueError("a carried result has created_at in the form YYYY-MM-DDTHH:MM:SSZ")
        if self.carried_from.anchor_created_at > self.created_at:
            raise ValueError("anchor_created_at is later than created_at")


class ReleaseGateConfig(_Contract):
    schema_version: Literal[1] = 1
    status_context: Literal["rag-release-gate"]
    required_parts: list[ReleaseGatePartName] = Field(min_length=1)
    provenance: ConfigProvenance
    config_hash: str | None = Field(default=None, pattern=SHA256_PATTERN)

    @model_validator(mode="after")
    def _distinct(self) -> "ReleaseGateConfig":
        if len(set(self.required_parts)) != len(self.required_parts):
            raise ValueError("required_parts must not repeat")
        return self


class CarryPathRule(_Contract):
    pattern: str = Field(max_length=200, pattern=CARRY_PATTERN)
    reason: str = Field(pattern=CARRY_REASON_PATTERN)

    @model_validator(mode="after")
    def _segments(self) -> "CarryPathRule":
        _check_segments(self.pattern)
        return self


class CarryFingerprintFile(_Contract):
    name: Code
    path: str = Field(max_length=200, pattern=CARRY_FILE)

    @model_validator(mode="after")
    def _segments(self) -> "CarryFingerprintFile":
        _check_segments(self.path)
        return self


class CarryProvenance(_Contract):
    source: Literal["defaults", "owner_decision"]


class ReleaseCarryForwardConfig(_Contract):
    schema_version: Literal[1] = 1
    max_age_days: Annotated[int, Field(strict=True, ge=1, le=CARRY_MAX_AGE_LIMIT)] | None = None
    non_affecting: list[CarryPathRule] = Field(default_factory=list)
    always_affecting: list[CarryPathRule] = Field(min_length=1)
    fingerprint_files: list[CarryFingerprintFile] = Field(min_length=1)
    fingerprint_recorded: list[Code] = Field(default_factory=list)
    provenance: CarryProvenance

    @model_validator(mode="after")
    def _consistent(self) -> "ReleaseCarryForwardConfig":
        if (self.max_age_days is None) != (self.provenance.source == "defaults"):
            raise ValueError("max_age_days null goes with source defaults, a number with owner_decision")
        non_affecting = [rule.pattern for rule in self.non_affecting]
        always = [rule.pattern for rule in self.always_affecting]
        if len(set(non_affecting)) != len(non_affecting):
            raise ValueError("non_affecting patterns must not repeat")
        if len(set(always)) != len(always):
            raise ValueError("always_affecting patterns must not repeat")
        both = sorted(set(non_affecting) & set(always))
        if both:
            raise ValueError(f"patterns in both lists: {both}")
        if CARRY_RULE_PATH not in always:
            raise ValueError(f"always_affecting must name {CARRY_RULE_PATH}")
        names = [entry.name for entry in self.fingerprint_files]
        if len(set(names)) != len(names):
            raise ValueError("fingerprint_files names must not repeat")
        if not any(e.name == "carry_rule" and e.path == CARRY_RULE_PATH for e in self.fingerprint_files):
            raise ValueError(f"fingerprint_files must hold carry_rule {CARRY_RULE_PATH}")
        if len(set(self.fingerprint_recorded)) != len(self.fingerprint_recorded):
            raise ValueError("fingerprint_recorded must not repeat")
        missing = [name for name in REQUIRED_RECORDED if name not in self.fingerprint_recorded]
        if missing:
            raise ValueError(f"fingerprint_recorded misses {missing}")
        return self


def _check_segments(path: str) -> None:
    if any(segment in (".", "..") for segment in path.split("/")):
        raise ValueError("a path segment is never . or ..")


def default_release_gate() -> ReleaseGateConfig:
    return ReleaseGateConfig(
        status_context="rag-release-gate",
        required_parts=["nightly_absolute", "judge_floors", "ship_check", "pr_smoke"],
        provenance=ConfigProvenance(source="defaults"),
    )
