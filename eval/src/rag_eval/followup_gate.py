"""Follow-up refusal floor gate (plan 06.2-64, QRY-12): the rule of 06.2-58-GATES.md section C, applied as data.

Registered in .planning/phases/06.2-query-layer-additions/06.2-58-GATES.md (sections B, C, E and F.1) and carried by the
spec eval/config/q62-followup-gate.json (plan 06.2-62). `check` validates the spec against the registration; `check --inputs`
also validates both golden populations, their manifests and the fake query LLM scenario; `evaluate` reads the eight arm run
directories (`<reports>/<arm>-<population>`), the three default-run gate.json files of G5, the vitest JSON report and the
parity comparison.json of G6, and writes gates.json, README.md, the decision record and its Markdown rendering; `verify`
re-derives the record from gates.json.

Every threshold comes from the spec and from the noise file it names; arm roles come from the arms' run configurations
(switch value and scenario presence, section B). Missing data fails a rule, never passes it. Outputs carry numbers, item ids,
tags, arm names, rule ids and reason codes only: no question, conversation, quote, chunk or document text."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError
from rag_sidecar.contracts.baseline import NoiseConfig
from rag_sidecar.contracts.eval_run import RagTrace, RunManifest
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.report import EvalReport, ItemResult

from rag_eval.golden_io import golden_sha256, load_golden
from rag_eval.golden_set import LifecycleError, verify_manifest
from rag_eval.golden_set import load_manifest as load_golden_manifest
from rag_eval.native_review import counts_in_gated_slices
from rag_eval.paths import repo_relative, resolve_cli_path
from rag_eval.split import load_manifest as load_split_manifest
from rag_eval.traces import load_manifest, load_traces

EXIT_ELIGIBLE = 0
EXIT_NOT_ELIGIBLE = 1
EXIT_INVALID = 2
EXIT_INTERNAL = 70

DECIDED_BY = "rag_eval.followup_gate"
GATES_JSON = "gates.json"
README = "README.md"
QUERY_LLM_TABLE = "eval/fixtures/query-llm/transforms.json"
MISSING_DATA = "missing_data"
CONDENSE_OK_HAS_FALLBACK = "condense_ok_has_fallback"
FALLBACK_SET_DIFFERS = "fallback_set_differs"
MAX_LISTED_IDS = 20
DIGITS = 9
POPULATIONS = ("main", "followup")

# Arm roles of section B, keyed by (switch effective, scenario named); arm names are read from the spec.
ROLE_CONDENSED_OFF = "condensed_off"
ROLE_SKIPPED_OFF = "skipped_off"
ROLE_SKIPPED_ON = "skipped_on"
ROLE_CONDENSED_ON = "condensed_on"
ROLE_OF = {
    (False, False): ROLE_CONDENSED_OFF,
    (False, True): ROLE_SKIPPED_OFF,
    (True, True): ROLE_SKIPPED_ON,
    (True, False): ROLE_CONDENSED_ON,
}
REFERENCE_ROLES = (ROLE_SKIPPED_OFF, ROLE_CONDENSED_OFF)

RULE_NAMES = {
    "V1": "inputs",
    "V2": "config_hash",
    "V3": "fallback_sets",
    "V4": "slice_a_list",
    "G1": "gain",
    "G2": "no_new_false_answers",
    "G3": "no_other_item_moves",
    "G4": "inert",
    "G5": "off_equals_baselines",
    "G6": "python_runtime",
}

# The registration values `check` compares the spec with (06.2-58-GATES.md sections B and C); `evaluate` reads the spec only.
REGISTRATION: dict[str, object] = {
    "min_gate_n": 10,
    "gate_split": "dev",
    "validity": ["V1", "V2", "V3", "V4"],
    "gates": ["G1", "G2", "G3", "G4", "G5", "G6"],
    "arm_env": {"RAG_PIPELINE": "v2", "RAG_QUERY_LAYER": "true", "RAG_QUERY_DECOMPOSE": "false"},
    "run_config_keys": {"name", "env", "overrides", "query_llm_scenario"},
}

Status = Literal["pass", "fail", "not_measured", "invalid", "missing_data"]
ArmName = Annotated[str, Field(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


# ---------- spec


class ArmSpec(_Model):
    name: ArmName
    run_config: str = Field(min_length=1)


class PopulationSpec(_Model):
    name: Literal["main", "followup"]
    golden: str = Field(min_length=1)
    golden_manifest: str = Field(min_length=1)
    split_manifest: str = Field(min_length=1)
    golden_sha256_at_registration: str | None = Field(default=None, pattern=r"^[a-f0-9]{64}$")
    conversation_items_at_registration: int | None = Field(default=None, ge=0)
    item_count: int | None = Field(default=None, ge=0)


class TagsSpec(_Model):
    follow_up: str = Field(min_length=1)
    near_topic: str = Field(min_length=1)
    far_topic: str = Field(min_length=1)


class RulesSpec(_Model):
    validity: list[str]
    gates: list[str]


class G5RunSpec(_Model):
    name: ArmName
    fixture_mode: Literal["prechunked", "ingest"]
    run_config: str | None
    requires: dict[str, bool] = Field(min_length=1)


class G6Spec(_Model):
    test_files: list[str] = Field(min_length=1)
    parity_spec: str = Field(min_length=1)


class FollowupGateSpec(_Model):
    schema_version: Literal[1]
    phase: str
    description: str
    registration: str = Field(min_length=1)
    switch: str = Field(pattern=r"^RAG_[A-Z0-9_]+$")
    noise: str = Field(min_length=1)
    min_gate_n: int = Field(ge=1)
    gate_split: Literal["dev"]
    rag_mode: Literal["strict", "balanced", "flexible"]
    fixture_mode: Literal["prechunked", "ingest"]
    harness_flags: list[str]
    reference_arm: ArmName
    reported_reference_arm: ArmName
    scenario: str = Field(pattern=r"^[a-z0-9_]{1,64}$")
    arms: list[ArmSpec]
    populations: list[PopulationSpec]
    tags: TagsSpec
    fallback_variant_kind: str = Field(min_length=1)
    rules: RulesSpec
    slice_a_premeasured: list[str] = Field(min_length=1)
    g5_default_runs: list[G5RunSpec]
    g6: G6Spec
    report_dir: str = Field(min_length=1)
    decision_record: str = Field(min_length=1)

    def population(self, name: str) -> PopulationSpec:
        return next(population for population in self.populations if population.name == name)


# ---------- results


class RuleOutcome(_Model):
    id: str
    name: str
    status: Status
    code: str | None = None
    n: dict[str, int] = Field(default_factory=dict)
    rates: dict[str, float | None] = Field(default_factory=dict)
    reported: dict[str, float | None] = Field(default_factory=dict)
    ids: list[str] = Field(default_factory=list)
    ids_total: int = Field(default=0, ge=0)
    detail: list[str] = Field(default_factory=list)


class ReportedRow(_Model):
    slice: str
    group: str
    population: str
    arm: str
    metric: Literal["false_refusal_rate", "false_answer_rate"]
    n: int = Field(ge=0)
    misses: int = Field(ge=0)
    rate: float | None


class InputFile(_Model):
    path: str
    sha256: str | None


class FollowupGateResult(_Model):
    schema_version: Literal[1] = 1
    switch: str
    eligible: bool
    source: Literal["fixture"] = "fixture"
    spec_path: str
    spec_sha256: str
    reference_arm: str
    reported_reference_arm: str
    band: float
    min_gate_n: int
    arms: dict[str, str]
    inputs: list[InputFile]
    outcomes: list[RuleOutcome]
    reported: list[ReportedRow]
    codes: list[str]


class RecordOutcome(_Model):
    id: str
    name: str
    status: Status
    code: str | None = None
    n: dict[str, int] = Field(default_factory=dict)
    rates: dict[str, float | None] = Field(default_factory=dict)


class FollowupFloorDecisionRecord(_Model):
    schema_version: Literal[1] = 1
    switch: str
    eligible: bool
    codes: list[str]
    source: Literal["fixture"]
    reference_arm: str
    spec_sha256: str
    report_hash: str
    outcomes: list[RecordOutcome]
    reported: list[ReportedRow]
    decided_by: Literal["rag_eval.followup_gate"]
    recorded_at: datetime
    shipped_default_changed: Literal[False] = False
    owner: Literal[""] = ""


class InputError(Exception):
    pass


# ---------- small helpers


def sha256_file(path: Path) -> str:
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def _round(value: float | None) -> float | None:
    return None if value is None else round(value, DIGITS)


def _stable_json(payload: object) -> str:
    return json.dumps(payload, sort_keys=True, indent=2, ensure_ascii=False) + "\n"


def _write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)


def _listed(ids: Iterable[str]) -> tuple[list[str], int]:
    unique = list(dict.fromkeys(ids))
    return unique[:MAX_LISTED_IDS], len(unique)


def _outcome(rule: str, status: Status, *, code: str | None = None, ids: Iterable[str] = (), **fields) -> RuleOutcome:
    listed, total = _listed(ids)
    if status == "invalid" and code is None:
        code = rule
    return RuleOutcome(id=rule, name=RULE_NAMES[rule], status=status, code=code, ids=listed, ids_total=total, **fields)


def load_spec(path: Path) -> FollowupGateSpec:
    return FollowupGateSpec.model_validate_json(Path(path).read_text(encoding="utf-8"))


def load_noise(spec: FollowupGateSpec) -> NoiseConfig:
    return NoiseConfig.model_validate_json(resolve_cli_path(spec.noise).read_text(encoding="utf-8"))


def band_of(noise: NoiseConfig) -> float:
    """The band of a single-run reference: max(k * spread, floor) with spread 0, so the noise floor."""
    return max(noise.k * 0.0, noise.floor)


# ---------- registration


_ID_CELL = re.compile(r"`(fu-[a-z]+-[a-z]+-)(\d{3})`(?:\s+to\s+`-(\d{3})`|((?:,\s*`-\d{3}`)+))?")


def registered_followup_ids(registration: Path) -> list[str]:
    """The follow-up ids of the table in section E of the registration (ids only; the table is the registration)."""
    text = Path(registration).read_text(encoding="utf-8")
    start = text.find("\n## E.")
    end = text.find("\n## ", start + 1)
    if start < 0:
        raise InputError(f"{repo_relative(registration)}: section E is missing")
    ids: list[str] = []
    for line in text[start:end if end > 0 else None].splitlines():
        if not line.startswith("| `fu-"):
            continue
        match = _ID_CELL.search(line.split("|")[1])
        if match is None:
            raise InputError(f"{repo_relative(registration)}: unreadable id cell in section E")
        prefix, first, last, more = match.group(1), int(match.group(2)), match.group(3), match.group(4)
        numbers = [first]
        if last is not None:
            numbers = list(range(first, int(last) + 1))
        elif more:
            numbers += [int(value) for value in re.findall(r"-(\d{3})", more)]
        ids += [f"{prefix}{number:03d}" for number in numbers]
    if not ids:
        raise InputError(f"{repo_relative(registration)}: section E lists no follow-up id")
    return ids


@dataclass(frozen=True)
class Arms:
    """Arm name per role, and the run-config name each arm records."""

    by_role: dict[str, str]
    config_names: dict[str, str]

    def role(self, arm: str) -> str:
        return next(role for role, name in self.by_role.items() if name == arm)


def _read_json(path: Path) -> object:
    return json.loads(path.read_text(encoding="utf-8"))


def _arm_problems(spec: FollowupGateSpec) -> tuple[list[str], Arms | None]:
    problems: list[str] = []
    by_role: dict[str, str] = {}
    config_names: dict[str, str] = {}
    registered_env = REGISTRATION["arm_env"]
    assert isinstance(registered_env, dict)
    names = [arm.name for arm in spec.arms]
    if len(spec.arms) != len(ROLE_OF) or len(set(names)) != len(names):
        problems.append(f"arm table must hold {len(ROLE_OF)} distinct arms, it holds {sorted(names)}")
    for arm in spec.arms:
        path = resolve_cli_path(arm.run_config)
        try:
            config = _read_json(path)
        except (OSError, ValueError):
            problems.append(f"arm {arm.name}: run config {arm.run_config} is missing or unreadable")
            continue
        if not isinstance(config, dict):
            problems.append(f"arm {arm.name}: run config {arm.run_config} is not an object")
            continue
        extra = sorted(set(config) - REGISTRATION["run_config_keys"])  # type: ignore[operator]
        if extra:
            problems.append(f"arm {arm.name}: run config carries unregistered keys {extra}")
        if config.get("overrides") is not None:
            problems.append(f"arm {arm.name}: overrides must be null")
        env = config.get("env")
        expected_keys = set(registered_env) | {spec.switch}
        if not isinstance(env, dict) or set(env) != expected_keys:
            problems.append(f"arm {arm.name}: env keys must be exactly {sorted(expected_keys)}")
            continue
        for key, value in registered_env.items():
            if env.get(key) != value:
                problems.append(f"arm {arm.name}: {key} must be {value}")
        switch = env.get(spec.switch)
        if switch not in ("true", "false"):
            problems.append(f"arm {arm.name}: {spec.switch} must be true or false")
            continue
        scenario = config.get("query_llm_scenario")
        if scenario is not None and scenario != spec.scenario:
            problems.append(f"arm {arm.name}: query_llm_scenario must be {spec.scenario} or absent")
            continue
        role = ROLE_OF[(switch == "true", scenario is not None)]
        if role in by_role:
            problems.append(f"arm {arm.name}: same switch and scenario as arm {by_role[role]}")
            continue
        by_role[role] = arm.name
        name = config.get("name")
        if not isinstance(name, str) or not name:
            problems.append(f"arm {arm.name}: run config has no name")
            continue
        config_names[arm.name] = name
    missing_roles = [role for role in ROLE_OF.values() if role not in by_role]
    if missing_roles and not problems:
        problems.append(f"arm table lacks the roles {missing_roles} of section B")
    if problems:
        return problems, None
    arms = Arms(by_role=by_role, config_names=config_names)
    reference_names = {by_role[role] for role in REFERENCE_ROLES}
    if spec.reference_arm not in reference_names:
        problems.append(f"reference_arm {spec.reference_arm} must be the switch-off arm with or without the scenario")
    if spec.reported_reference_arm not in reference_names or spec.reported_reference_arm == spec.reference_arm:
        problems.append(f"reported_reference_arm {spec.reported_reference_arm} must be the other switch-off arm")
    return problems, arms


def spec_problems(spec: FollowupGateSpec) -> tuple[list[str], Arms | None]:
    """The spec against the registration: arms and run configs, numbers, rule ids, noise file, G5 and G6 inputs."""
    problems, arms = _arm_problems(spec)
    if spec.min_gate_n != REGISTRATION["min_gate_n"]:
        problems.append(f"min_gate_n is {spec.min_gate_n}, registered {REGISTRATION['min_gate_n']}")
    if spec.gate_split != REGISTRATION["gate_split"]:
        problems.append(f"gate_split is {spec.gate_split}, registered {REGISTRATION['gate_split']}")
    if spec.rules.validity != REGISTRATION["validity"]:
        problems.append(f"validity rules are {spec.rules.validity}, registered {REGISTRATION['validity']}")
    if spec.rules.gates != REGISTRATION["gates"]:
        problems.append(f"gate rules are {spec.rules.gates}, registered {REGISTRATION['gates']}")
    if sorted(population.name for population in spec.populations) != sorted(POPULATIONS):
        problems.append(f"populations must be {list(POPULATIONS)}")
    try:
        load_noise(spec)
    except (OSError, ValidationError, ValueError):
        problems.append(f"noise file {spec.noise} is missing or unreadable")
    if not resolve_cli_path(spec.registration).is_file():
        problems.append(f"registration {spec.registration} is missing")
    for test_file in spec.g6.test_files:
        if not resolve_cli_path(test_file).is_file():
            problems.append(f"G6 test file {test_file} is missing")
    if not resolve_cli_path(spec.g6.parity_spec).is_file():
        problems.append(f"G6 parity spec {spec.g6.parity_spec} is missing")
    for run in spec.g5_default_runs:
        if run.run_config is not None and not resolve_cli_path(run.run_config).is_file():
            problems.append(f"G5 run {run.name}: run config {run.run_config} is missing")
    if len(set(spec.slice_a_premeasured)) != len(spec.slice_a_premeasured):
        problems.append("slice_a_premeasured repeats an id")
    return problems, arms


def _scenario_items(table: Path, scenario: str) -> set[str]:
    payload = _read_json(table)
    scenarios = payload.get("scenarios") if isinstance(payload, dict) else None
    entry = scenarios.get(scenario) if isinstance(scenarios, dict) else None
    if not isinstance(entry, dict):
        raise InputError(f"scenario {scenario} is missing from {repo_relative(table)}")
    return {
        row["item_id"]
        for row in entry.get("entries", [])
        if isinstance(row, dict) and row.get("transform") == "condense" and isinstance(row.get("item_id"), str)
    }


def input_problems(spec: FollowupGateSpec, *, table: Path | None = None) -> list[str]:
    """Both populations: golden file against its manifest and split manifest, registered ids, scenario coverage."""
    problems: list[str] = []
    try:
        covered = _scenario_items(table or resolve_cli_path(QUERY_LLM_TABLE), spec.scenario)
    except (OSError, ValueError, InputError) as exc:
        return [f"query LLM scenario unreadable: {type(exc).__name__}"]
    for population in spec.populations:
        label = f"population {population.name}"
        golden_path = resolve_cli_path(population.golden)
        try:
            items = load_golden(golden_path)
        except (OSError, ValueError):
            problems.append(f"{label}: golden file {population.golden} is missing or unreadable")
            continue
        try:
            manifest = load_golden_manifest(resolve_cli_path(population.golden_manifest))
            differences = verify_manifest(items, manifest)
        except (OSError, LifecycleError):
            problems.append(f"{label}: golden manifest {population.golden_manifest} is missing or unreadable")
            continue
        if differences:
            problems.append(f"{label}: golden file differs from its manifest ({len(differences)} difference(s))")
        try:
            splits = load_split_manifest(resolve_cli_path(population.split_manifest))
        except (OSError, ValidationError, ValueError):
            splits = {}
        if not splits:
            problems.append(f"{label}: split manifest {population.split_manifest} is missing or empty")
        else:
            wrong = sorted(item.id for item in items if splits.get(item.id) != item.split)
            if wrong:
                problems.append(f"{label}: split differs from the split manifest for {wrong[:MAX_LISTED_IDS]}")
        if population.golden_sha256_at_registration is not None and golden_sha256(golden_path) != population.golden_sha256_at_registration:
            problems.append(f"{label}: golden sha256 differs from the registration")
        conversation = [item.id for item in items if item.conversation]
        if population.conversation_items_at_registration is not None and len(conversation) != population.conversation_items_at_registration:
            problems.append(
                f"{label}: {len(conversation)} conversation item(s), registered {population.conversation_items_at_registration}"
            )
        if population.item_count is not None and len(items) != population.item_count:
            problems.append(f"{label}: {len(items)} item(s), registered {population.item_count}")
        if population.name == "followup":
            try:
                registered = registered_followup_ids(resolve_cli_path(spec.registration))
            except (OSError, InputError):
                problems.append(f"{label}: registration {spec.registration} is unreadable")
                registered = []
            if registered and sorted(item.id for item in items) != sorted(registered):
                problems.append(f"{label}: ids differ from the registered ids of section E")
        else:
            absent = [item_id for item_id in spec.slice_a_premeasured if item_id not in {item.id for item in items}]
            if absent:
                problems.append(f"{label}: slice_a_premeasured ids not in the golden file: {absent[:MAX_LISTED_IDS]}")
        uncovered = [item_id for item_id in conversation if item_id not in covered]
        if uncovered:
            problems.append(f"{label}: scenario {spec.scenario} has no condense entry for {uncovered[:MAX_LISTED_IDS]}")
    return problems


# ---------- runs


@dataclass(frozen=True)
class Run:
    arm: str
    population: str
    directory: Path
    report: EvalReport
    manifest: RunManifest
    rows: dict[str, ItemResult]
    traces: dict[str, RagTrace]
    golden: dict[str, GoldenItem]


def run_dir(reports: Path, arm: str, population: str) -> Path:
    return reports / f"{arm}-{population}"


def read_run(reports: Path, arm: str, population: str) -> Run:
    directory = run_dir(reports, arm, population)
    paths = [directory / "report.json", directory / "traces.jsonl", directory / "run.json"]
    if not all(path.is_file() for path in paths):
        raise InputError(f"run {directory.name}: report.json, traces.jsonl or run.json is missing")
    try:
        report = EvalReport.model_validate_json(paths[0].read_text(encoding="utf-8"))
        traces = load_traces(paths[1])
        manifest = load_manifest(paths[2])
        golden = load_golden(resolve_cli_path(manifest.golden_path))
    except (OSError, ValidationError, ValueError) as exc:
        raise InputError(f"run {directory.name}: unreadable run directory ({type(exc).__name__})") from None
    return Run(
        arm=arm,
        population=population,
        directory=directory,
        report=report,
        manifest=manifest,
        rows={row.item_id: row for row in report.items},
        traces={trace.item_id: trace for trace in traces if trace.item_id is not None},
        golden={item.id: item for item in golden},
    )


RunKey = tuple[str, str]


def read_runs(spec: FollowupGateSpec, reports: Path) -> tuple[dict[RunKey, Run], list[str]]:
    runs: dict[RunKey, Run] = {}
    errors: list[str] = []
    for arm in spec.arms:
        for population in POPULATIONS:
            try:
                runs[(arm.name, population)] = read_run(reports, arm.name, population)
            except InputError as exc:
                errors.append(str(exc))
    return runs, errors


# ---------- shared pure helpers


def fallback_set(run: Run, kind: str) -> set[str]:
    return {
        item_id
        for item_id, trace in run.traces.items()
        if trace.query_plan is not None and any(variant.kind == kind for variant in trace.query_plan.variants)
    }


def is_gated(item: GoldenItem, split: str) -> bool:
    return item.split == split and counts_in_gated_slices(item)


def _latency_field(name: str) -> bool:
    return name.endswith("_ms") or "latency" in name


def row_view(row: ItemResult) -> dict[str, object]:
    """Every scored field of a result row, latency fields left out."""
    return {key: value for key, value in row.model_dump(mode="json").items() if not _latency_field(key)}


def candidate_ids(trace: RagTrace) -> list[str]:
    return [candidate.chunk_id for candidate in sorted(trace.candidates, key=lambda candidate: candidate.rank)]


def kept_ids(trace: RagTrace) -> list[str]:
    return [chunk.chunk_id for chunk in sorted(trace.kept, key=lambda chunk: chunk.rank)]


def false_refusal(row: ItemResult) -> bool:
    return row.answerable and row.refused


def counts_for_false_answer(row: ItemResult) -> bool:
    return not row.answerable and row.expected_behavior != "conversational"


def false_answer(row: ItemResult) -> bool:
    return counts_for_false_answer(row) and not row.refused


@dataclass(frozen=True)
class Rate:
    n: int
    misses: int

    @property
    def rate(self) -> float | None:
        return _round(self.misses / self.n) if self.n else None


def rate_of(rows: Iterable[ItemResult], missed: Callable[[ItemResult], bool]) -> Rate:
    listed = list(rows)
    return Rate(n=len(listed), misses=sum(1 for row in listed if missed(row)))


# ---------- context


@dataclass(frozen=True)
class Context:
    spec: FollowupGateSpec
    arms: Arms
    band: float
    runs: dict[RunKey, Run]
    load_errors: list[str]
    registered_ids: list[str]

    def run(self, role: str, population: str) -> Run | None:
        return self.runs.get((self.arms.by_role[role], population))

    def complete(self) -> bool:
        return len(self.runs) == len(self.spec.arms) * len(POPULATIONS)

    def golden(self, population: str) -> dict[str, GoldenItem]:
        run = self.run(ROLE_SKIPPED_OFF, population)
        return run.golden if run is not None else {}

    def fb(self, role: str, population: str) -> set[str]:
        run = self.run(role, population)
        return fallback_set(run, self.spec.fallback_variant_kind) if run is not None else set()

    def gated_ids(self, population: str, ids: Iterable[str]) -> list[str]:
        golden = self.golden(population)
        return sorted(item_id for item_id in ids if item_id in golden and is_gated(golden[item_id], self.spec.gate_split))


# ---------- validity rules


def rule_v1(ctx: Context) -> RuleOutcome:
    detail: list[str] = list(ctx.load_errors)
    if not ctx.complete():
        return _outcome("V1", "invalid", code=MISSING_DATA, detail=detail)
    for population in POPULATIONS:
        runs = [ctx.runs[(arm.name, population)] for arm in ctx.spec.arms]
        expected = resolve_cli_path(ctx.spec.population(population).golden).resolve()
        for run in runs:
            if resolve_cli_path(run.manifest.golden_path).resolve() != expected:
                detail.append(f"{run.directory.name}: run.json names another golden file than the spec")
            if run.manifest.run_id != run.report.run_id:
                detail.append(f"{run.directory.name}: run.json and report.json describe different runs")
            recorded = run.manifest.run_config.name if run.manifest.run_config is not None else run.report.run_config_name
            if recorded != ctx.arms.config_names[run.arm]:
                detail.append(f"{run.directory.name}: recorded run config {recorded}, arm run config {ctx.arms.config_names[run.arm]}")
            missing_traces = sorted(set(run.rows) - set(run.traces))
            if missing_traces:
                detail.append(f"{run.directory.name}: {len(missing_traces)} scored item(s) without a trace")
        if len({run.manifest.golden_sha256 for run in runs} | {run.report.golden_sha256 for run in runs}) != 1:
            detail.append(f"population {population}: the arms recorded different golden sha256")
        if len({frozenset(run.rows) for run in runs}) != 1:
            detail.append(f"population {population}: the arms scored different item ids")
    followup_ids = set(ctx.runs[(ctx.arms.by_role[ROLE_SKIPPED_OFF], "followup")].rows)
    if followup_ids != set(ctx.registered_ids):
        detail.append("population followup: scored ids differ from the registered ids of section E")
    main_ids = set(ctx.runs[(ctx.arms.by_role[ROLE_SKIPPED_OFF], "main")].rows)
    absent = [item_id for item_id in ctx.spec.slice_a_premeasured if item_id not in main_ids]
    if absent:
        detail.append(f"population main: {len(absent)} pre-measured slice A id(s) not scored")
    return _outcome("V1", "invalid" if detail else "pass", ids=absent, detail=detail)


def rule_v2(ctx: Context) -> RuleOutcome:
    if not ctx.complete():
        return _outcome("V2", "invalid", code=MISSING_DATA)
    offenders: list[str] = []
    checked = 0
    for population in POPULATIONS:
        runs = {role: ctx.run(role, population) for role in ROLE_OF.values()}
        for item_id in sorted(runs[ROLE_SKIPPED_OFF].traces):  # type: ignore[union-attr]
            hashes = {}
            for role, run in runs.items():
                trace = run.traces.get(item_id) if run is not None else None
                hashes[role] = trace.retrieval_config_hash if trace is not None else None
            if any(value is None for value in hashes.values()):
                continue
            checked += 1
            off_equal = hashes[ROLE_CONDENSED_OFF] == hashes[ROLE_SKIPPED_OFF]
            on_equal = hashes[ROLE_CONDENSED_ON] == hashes[ROLE_SKIPPED_ON]
            if not (off_equal and on_equal and hashes[ROLE_SKIPPED_OFF] != hashes[ROLE_SKIPPED_ON]):
                offenders.append(item_id)
    if checked == 0:
        return _outcome("V2", "invalid", code=MISSING_DATA, detail=["no item carries a retrieval config hash in all four arms"])
    return _outcome("V2", "invalid" if offenders else "pass", ids=offenders, n={"checked": checked})


def rule_v3(ctx: Context) -> RuleOutcome:
    if not ctx.complete():
        return _outcome("V3", "invalid", code=MISSING_DATA)
    with_fallback = sorted(
        item_id
        for population in POPULATIONS
        for role in (ROLE_CONDENSED_OFF, ROLE_CONDENSED_ON)
        for item_id in ctx.fb(role, population)
    )
    if with_fallback:
        return _outcome("V3", "invalid", code=CONDENSE_OK_HAS_FALLBACK, ids=with_fallback)
    offenders: list[str] = []
    detail: list[str] = []
    for population in POPULATIONS:
        off, on = ctx.fb(ROLE_SKIPPED_OFF, population), ctx.fb(ROLE_SKIPPED_ON, population)
        if off != on:
            detail.append(f"population {population}: fallback sets of the two scenario arms differ")
            offenders += sorted(off ^ on)
    outside = sorted(set(ctx.run(ROLE_SKIPPED_OFF, "followup").rows) - ctx.fb(ROLE_SKIPPED_OFF, "followup"))  # type: ignore[union-attr]
    if outside:
        detail.append(f"population followup: {len(outside)} item(s) outside the fallback set")
        offenders += outside
    n = {population: len(ctx.fb(ROLE_SKIPPED_OFF, population)) for population in POPULATIONS}
    return _outcome("V3", "invalid" if detail else "pass", ids=offenders, n=n, detail=detail)


def rule_v4(ctx: Context) -> RuleOutcome:
    if not ctx.complete():
        return _outcome("V4", "invalid", code=MISSING_DATA)
    run = ctx.run(ROLE_SKIPPED_OFF, "main")
    assert run is not None
    answerable = {item_id for item_id in ctx.fb(ROLE_SKIPPED_OFF, "main") if item_id in run.rows and run.rows[item_id].answerable}
    registered = set(ctx.spec.slice_a_premeasured)
    differs = sorted(answerable ^ registered)
    status: Status = "invalid" if differs else "pass"
    return _outcome("V4", status, code=FALLBACK_SET_DIFFERS if differs else None, ids=differs, n={"slice_a": len(answerable)})


# ---------- gates


def slice_a_ids(ctx: Context) -> list[str]:
    run = ctx.run(ROLE_SKIPPED_OFF, "main")
    assert run is not None
    return sorted(item_id for item_id in ctx.fb(ROLE_SKIPPED_OFF, "main") if item_id in run.rows and run.rows[item_id].answerable)


def _rows(run: Run, ids: Iterable[str]) -> list[ItemResult]:
    return [run.rows[item_id] for item_id in ids if item_id in run.rows]


def u_slices(ctx: Context) -> dict[str, list[str]]:
    golden = ctx.golden("followup")
    everything = sorted(golden)
    return {
        "U": everything,
        "U-near": [item_id for item_id in everything if ctx.spec.tags.near_topic in golden[item_id].tags],
        "U-far": [item_id for item_id in everything if ctx.spec.tags.far_topic in golden[item_id].tags],
    }


def gate_g1(ctx: Context) -> RuleOutcome:
    if not ctx.complete():
        return _outcome("G1", MISSING_DATA)
    gated = ctx.gated_ids("main", slice_a_ids(ctx))
    off_run, on_run = ctx.run(ROLE_SKIPPED_OFF, "main"), ctx.run(ROLE_SKIPPED_ON, "main")
    off = rate_of(_rows(off_run, gated), false_refusal)  # type: ignore[arg-type]
    on = rate_of(_rows(on_run, gated), false_refusal)  # type: ignore[arg-type]
    n = {ctx.arms.by_role[ROLE_SKIPPED_OFF]: off.n, ctx.arms.by_role[ROLE_SKIPPED_ON]: on.n}
    rates = {ctx.arms.by_role[ROLE_SKIPPED_OFF]: off.rate, ctx.arms.by_role[ROLE_SKIPPED_ON]: on.rate}
    if min(off.n, on.n) < ctx.spec.min_gate_n:
        return _outcome("G1", "not_measured", n=n, rates=rates, detail=[f"A n={min(off.n, on.n)} < min_gate_n {ctx.spec.min_gate_n}"])
    gain = _round(off.rate - on.rate)  # type: ignore[operator]
    rates["gain"] = gain
    return _outcome("G1", "pass" if gain > ctx.band else "fail", n=n, rates=rates)  # type: ignore[operator]


def gate_g2(ctx: Context) -> RuleOutcome:
    if not ctx.complete():
        return _outcome("G2", MISSING_DATA)
    candidate = ctx.run(ROLE_SKIPPED_ON, "followup")
    reference = ctx.runs[(ctx.spec.reference_arm, "followup")]
    reported_reference = ctx.runs[(ctx.spec.reported_reference_arm, "followup")]
    assert candidate is not None
    n: dict[str, int] = {}
    rates: dict[str, float | None] = {}
    reported: dict[str, float | None] = {}
    failed: list[str] = []
    unmeasured: list[str] = []
    for name, ids in u_slices(ctx).items():
        gated = ctx.gated_ids("followup", ids)
        on = rate_of([row for row in _rows(candidate, gated) if counts_for_false_answer(row)], false_answer)
        ref = rate_of([row for row in _rows(reference, gated) if counts_for_false_answer(row)], false_answer)
        alt = rate_of([row for row in _rows(reported_reference, gated) if counts_for_false_answer(row)], false_answer)
        n[name] = min(on.n, ref.n)
        rates[f"{name}:{candidate.arm}"] = on.rate
        rates[f"{name}:{reference.arm}"] = ref.rate
        if min(on.n, ref.n) < ctx.spec.min_gate_n:
            unmeasured.append(f"{name} n={min(on.n, ref.n)} < min_gate_n {ctx.spec.min_gate_n}")
            continue
        rise = _round(on.rate - ref.rate)  # type: ignore[operator]
        rates[f"{name}:rise"] = rise
        if rise > ctx.band:  # type: ignore[operator]
            failed.append(name)
        if alt.n and on.n:
            reported[f"{name}:rise_vs_{reported_reference.arm}"] = _round(on.rate - alt.rate)  # type: ignore[operator]
    status: Status = "fail" if failed else ("not_measured" if unmeasured else "pass")
    detail = [f"{name} rise above the band" for name in failed] + unmeasured
    return _outcome("G2", status, n=n, rates=rates, reported=reported, detail=detail)


def _paired(ctx: Context, role_a: str, role_b: str, population: str, item_id: str) -> tuple[ItemResult, RagTrace, ItemResult, RagTrace] | None:
    a, b = ctx.run(role_a, population), ctx.run(role_b, population)
    if a is None or b is None:
        return None
    parts = (a.rows.get(item_id), a.traces.get(item_id), b.rows.get(item_id), b.traces.get(item_id))
    return parts if all(part is not None for part in parts) else None  # type: ignore[return-value]


def _all_ids(ctx: Context, role_a: str, role_b: str, population: str) -> list[str]:
    a, b = ctx.run(role_a, population), ctx.run(role_b, population)
    return sorted(set(a.rows if a else {}) | set(b.rows if b else {}))


def _differences(a_row: ItemResult, a_trace: RagTrace, b_row: ItemResult, b_trace: RagTrace) -> list[str]:
    codes = []
    if row_view(a_row) != row_view(b_row):
        codes.append("result_row")
    if a_row.refused != b_row.refused:
        codes.append("refusal")
    if candidate_ids(a_trace) != candidate_ids(b_trace):
        codes.append("candidates")
    if kept_ids(a_trace) != kept_ids(b_trace):
        codes.append("kept")
    return codes


def gate_g3(ctx: Context) -> RuleOutcome:
    if not ctx.complete():
        return _outcome("G3", MISSING_DATA)
    offenders: list[str] = []
    counts: dict[str, int] = {}
    for population in POPULATIONS:
        fb = ctx.fb(ROLE_SKIPPED_OFF, population)
        for item_id in _all_ids(ctx, ROLE_SKIPPED_OFF, ROLE_SKIPPED_ON, population):
            paired = _paired(ctx, ROLE_SKIPPED_OFF, ROLE_SKIPPED_ON, population, item_id)
            if paired is None:
                codes = [MISSING_DATA]
            elif item_id not in fb:
                codes = _differences(*paired)
            else:
                off_row, off_trace, on_row, on_trace = paired
                codes = []
                if candidate_ids(off_trace) != candidate_ids(on_trace):
                    codes.append("candidates")
                if off_row.refused != on_row.refused and not (off_row.refused and not on_row.refused):
                    codes.append("answer_to_refuse")
            for code in codes:
                counts[code] = counts.get(code, 0) + 1
            if codes:
                offenders.append(item_id)
    status: Status = MISSING_DATA if MISSING_DATA in counts else ("fail" if offenders else "pass")
    return _outcome("G3", status, ids=offenders, n=dict(sorted(counts.items())))


def gate_g4(ctx: Context) -> RuleOutcome:
    if not ctx.complete():
        return _outcome("G4", MISSING_DATA)
    offenders: list[str] = []
    counts: dict[str, int] = {}
    for population in POPULATIONS:
        for item_id in _all_ids(ctx, ROLE_CONDENSED_OFF, ROLE_CONDENSED_ON, population):
            paired = _paired(ctx, ROLE_CONDENSED_OFF, ROLE_CONDENSED_ON, population, item_id)
            codes = [MISSING_DATA] if paired is None else _differences(*paired)
            for code in codes:
                counts[code] = counts.get(code, 0) + 1
            if codes:
                offenders.append(item_id)
    status: Status = MISSING_DATA if MISSING_DATA in counts else ("fail" if offenders else "pass")
    return _outcome("G4", status, ids=offenders, n=dict(sorted(counts.items())))


def _dotted(payload: object, key: str) -> object:
    value = payload
    for part in key.split("."):
        if not isinstance(value, dict) or part not in value:
            return None
        value = value[part]
    return value


def gate_g5(spec: FollowupGateSpec, parity: list[Path]) -> RuleOutcome:
    detail: list[str] = []
    missing = False
    failed = False
    if len(parity) != len(spec.g5_default_runs):
        return _outcome("G5", MISSING_DATA, detail=[f"{len(parity)} gate.json file(s) given, {len(spec.g5_default_runs)} registered"])
    for run, path in zip(spec.g5_default_runs, parity, strict=True):
        try:
            payload = _read_json(path)
        except (OSError, ValueError):
            missing = True
            detail.append(f"{run.name}: gate.json missing or unreadable")
            continue
        for key, expected in run.requires.items():
            value = _dotted(payload, key)
            if not isinstance(value, bool):
                missing = True
                detail.append(f"{run.name}: {key} absent")
            elif value != expected:
                failed = True
                detail.append(f"{run.name}: {key} is {str(value).lower()}")
    status: Status = "fail" if failed else (MISSING_DATA if missing else "pass")
    return _outcome("G5", status, detail=detail)


def _vitest_statuses(path: Path, required: list[str]) -> dict[str, str] | None:
    try:
        payload = _read_json(path)
    except (OSError, ValueError):
        return None
    statuses: dict[str, str] = {}
    for result in payload.get("testResults", []) if isinstance(payload, dict) else []:
        if not isinstance(result, dict):
            continue
        name = str(result.get("name", "")).replace("\\", "/")
        for test in required:
            if name == test or name.endswith("/" + test):
                failed = result.get("status") != "passed" or statuses.get(test) == "failed"
                statuses[test] = "failed" if failed else "passed"
    return statuses


def gate_g6(spec: FollowupGateSpec, tests: Path, phase8: Path) -> RuleOutcome:
    detail: list[str] = []
    missing = False
    failed = False
    statuses = _vitest_statuses(tests, spec.g6.test_files)
    if statuses is None:
        missing = True
        detail.append("vitest report missing or unreadable")
    else:
        for test in spec.g6.test_files:
            status = statuses.get(test)
            if status is None:
                missing = True
                detail.append(f"{test}: absent from the vitest report")
            elif status != "passed":
                failed = True
                detail.append(f"{test}: failed")
    try:
        passed = _dotted(_read_json(phase8), "passed")
    except (OSError, ValueError):
        passed = None
    if not isinstance(passed, bool):
        missing = True
        detail.append("parity comparison missing or without a verdict")
    elif not passed:
        failed = True
        detail.append("parity comparison failed")
    status: Status = "fail" if failed else (MISSING_DATA if missing else "pass")
    return _outcome("G6", status, detail=detail)


# ---------- reported rows


def reported_rows(ctx: Context) -> list[ReportedRow]:
    if not ctx.complete():
        return []
    rows: list[ReportedRow] = []
    slices: list[tuple[str, str, list[str], Callable[[ItemResult], bool], Literal["false_refusal_rate", "false_answer_rate"]]] = [
        ("A", "main", slice_a_ids(ctx), false_refusal, "false_refusal_rate"),
        *[(name, "followup", ids, false_answer, "false_answer_rate") for name, ids in u_slices(ctx).items()],
    ]
    for slice_name, population, ids, missed, metric in slices:
        golden = ctx.golden(population)
        groups: dict[str, list[str]] = {}
        for item_id in ids:
            item = golden.get(item_id)
            if item is None:
                continue
            if item.split != ctx.spec.gate_split:
                groups.setdefault(f"split:{item.split}", []).append(item_id)
            if not counts_in_gated_slices(item):
                groups.setdefault("native_review:pending", []).append(item_id)
            groups.setdefault(f"language:{item.language}", []).append(item_id)
        for group in sorted(groups):
            for arm in ctx.spec.arms:
                run = ctx.runs[(arm.name, population)]
                selected = _rows(run, groups[group])
                if metric == "false_answer_rate":
                    selected = [row for row in selected if counts_for_false_answer(row)]
                rate = rate_of(selected, missed)
                rows.append(
                    ReportedRow(slice=slice_name, group=group, population=population, arm=arm.name, metric=metric, n=rate.n, misses=rate.misses, rate=rate.rate)
                )
    return rows


# ---------- assembly


def evaluate_gate(
    spec: FollowupGateSpec,
    arms: Arms,
    noise: NoiseConfig,
    runs: dict[RunKey, Run],
    load_errors: list[str],
    *,
    parity: list[Path],
    tests: Path,
    phase8: Path,
    spec_path: str,
    spec_sha256: str,
    inputs: list[InputFile],
) -> FollowupGateResult:
    registered = registered_followup_ids(resolve_cli_path(spec.registration))
    ctx = Context(spec=spec, arms=arms, band=_round(band_of(noise)), runs=runs, load_errors=load_errors, registered_ids=registered)
    outcomes = [rule_v1(ctx), rule_v2(ctx), rule_v3(ctx), rule_v4(ctx)]
    outcomes += [gate_g1(ctx), gate_g2(ctx), gate_g3(ctx), gate_g4(ctx), gate_g5(spec, parity), gate_g6(spec, tests, phase8)]
    codes = sorted({outcome.code or outcome.status for outcome in outcomes if outcome.status != "pass"})
    return FollowupGateResult(
        switch=spec.switch,
        eligible=all(outcome.status == "pass" for outcome in outcomes),
        spec_path=spec_path,
        spec_sha256=spec_sha256,
        reference_arm=spec.reference_arm,
        reported_reference_arm=spec.reported_reference_arm,
        band=ctx.band,
        min_gate_n=spec.min_gate_n,
        arms={arms.by_role[role]: role for role in ROLE_OF.values()},
        inputs=inputs,
        outcomes=outcomes,
        reported=reported_rows(ctx),
        codes=codes,
    )


def has_invalid(result: FollowupGateResult) -> bool:
    return any(outcome.status == "invalid" for outcome in result.outcomes)


def exit_code(result: FollowupGateResult) -> int:
    if has_invalid(result):
        return EXIT_INVALID
    return EXIT_ELIGIBLE if result.eligible else EXIT_NOT_ELIGIBLE


def gates_text(result: FollowupGateResult) -> str:
    return _stable_json(result.model_dump(mode="json"))


def build_record(gates: str, result: FollowupGateResult, recorded_at: datetime) -> FollowupFloorDecisionRecord:
    return FollowupFloorDecisionRecord(
        switch=result.switch,
        eligible=all(outcome.status == "pass" for outcome in result.outcomes),
        codes=result.codes,
        source=result.source,
        reference_arm=result.reference_arm,
        spec_sha256=result.spec_sha256,
        report_hash=hashlib.sha256(gates.encode("utf-8")).hexdigest(),
        outcomes=[RecordOutcome(id=o.id, name=o.name, status=o.status, code=o.code, n=o.n, rates=o.rates) for o in result.outcomes],
        reported=result.reported,
        decided_by=DECIDED_BY,
        recorded_at=recorded_at,
    )


def _num(value: float | None) -> str:
    return "n/a" if value is None else f"{value:.4f}"


def _pairs(values: Mapping[str, object]) -> str:
    return "; ".join(f"{key} {_num(value) if isinstance(value, float) or value is None else value}" for key, value in values.items()) or "-"


def render_readme(result: FollowupGateResult) -> str:
    lines = [
        f"# Follow-up refusal floor gate ({result.switch}): {'ELIGIBLE' if result.eligible else 'NOT ELIGIBLE'}",
        "",
        f"- Spec: `{result.spec_path}` (sha256 {result.spec_sha256[:12]})",
        f"- Reference arm: {result.reference_arm}; reported reference arm: {result.reported_reference_arm}",
        f"- Band {result.band:.4f}; minimum gated n {result.min_gate_n}; source {result.source}",
        f"- Codes: {', '.join(result.codes) or 'none'}",
        "",
        "## Rules",
        "",
        "| Rule | Name | Status | Code | n | Rates | Ids |",
        "|---|---|---|---|---|---|---|",
    ]
    for outcome in result.outcomes:
        ids = ", ".join(outcome.ids) + (f" (+{outcome.ids_total - len(outcome.ids)})" if outcome.ids_total > len(outcome.ids) else "")
        lines.append(
            f"| {outcome.id} | {outcome.name} | {outcome.status} | {outcome.code or '-'} | {_pairs(outcome.n)} | "
            f"{_pairs(outcome.rates)} | {ids or '-'} |"
        )
    detail = [f"- {outcome.id}: {line}" for outcome in result.outcomes for line in outcome.detail]
    reported = [f"- {outcome.id}: {_pairs(outcome.reported)}" for outcome in result.outcomes if outcome.reported]
    if detail:
        lines += ["", "## Detail", "", *detail]
    if reported:
        lines += ["", "## Reported differences (never deciding)", "", *reported]
    lines += ["", "## Reported rows (never gated)", "", "| Slice | Group | Population | Arm | Metric | n | Misses | Rate |", "|---|---|---|---|---|---|---|---|"]
    for row in result.reported:
        lines.append(f"| {row.slice} | {row.group} | {row.population} | {row.arm} | {row.metric} | {row.n} | {row.misses} | {_num(row.rate)} |")
    lines.append("")
    return "\n".join(lines)


def render_record(record: FollowupFloorDecisionRecord) -> str:
    lines = [
        f"# Decision record: {record.switch}",
        "",
        f"- Eligible: {'yes' if record.eligible else 'no'}{' (' + ', '.join(record.codes) + ')' if record.codes else ''}",
        f"- Source: {record.source}; reference arm: {record.reference_arm}",
        f"- Spec sha256: {record.spec_sha256}",
        f"- Report hash (gates.json): {record.report_hash}",
        f"- Decided by: {record.decided_by}; recorded at {record.recorded_at.isoformat()}",
        f"- Shipped default changed: {'yes' if record.shipped_default_changed else 'no'}",
        f"- Owner: {record.owner}",
        "",
        "| Rule | Name | Status | Code | n | Rates |",
        "|---|---|---|---|---|---|",
    ]
    for outcome in record.outcomes:
        lines.append(f"| {outcome.id} | {outcome.name} | {outcome.status} | {outcome.code or '-'} | {_pairs(outcome.n)} | {_pairs(outcome.rates)} |")
    lines.append("")
    return "\n".join(lines)


def record_markdown_path(decision: Path) -> Path:
    return decision.with_suffix(".md")


def _read_record(path: Path) -> FollowupFloorDecisionRecord | None:
    try:
        return FollowupFloorDecisionRecord.model_validate_json(path.read_text(encoding="utf-8"))
    except (OSError, ValidationError, ValueError):
        return None


def _parse_time(value: str) -> datetime:
    parsed = datetime.fromisoformat(value)
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=UTC)


def write_outputs(result: FollowupGateResult, out: Path, decision: Path, recorded_at: str | None) -> FollowupFloorDecisionRecord:
    text = gates_text(result)
    result = FollowupGateResult.model_validate_json(text)
    previous = _read_record(decision)
    stamp = _parse_time(recorded_at) if recorded_at else datetime.now(UTC).replace(microsecond=0)
    record = build_record(text, result, stamp)
    if previous is not None and recorded_at is None and record.model_copy(update={"recorded_at": previous.recorded_at}) == previous:
        record = previous
    _write_text(out / GATES_JSON, text)
    _write_text(out / README, render_readme(result))
    record_text = _stable_json(record.model_dump(mode="json"))
    record = FollowupFloorDecisionRecord.model_validate_json(record_text)
    _write_text(decision, record_text)
    _write_text(record_markdown_path(decision), render_record(record))
    return record


# ---------- commands


def _print_problems(problems: list[str]) -> None:
    for problem in problems:
        print(f"error: {problem}", file=sys.stderr)


def cmd_check(spec_path: Path, *, inputs: bool, table: Path | None = None) -> int:
    spec = load_spec(spec_path)
    problems, arms = spec_problems(spec)
    if inputs and not problems:
        problems += input_problems(spec, table=table)
    if problems or arms is None:
        _print_problems(problems)
        return EXIT_INVALID
    print(f"followup_gate: spec valid; reference arm {spec.reference_arm}; {len(spec.arms)} arms; inputs {'checked' if inputs else 'not checked'}")
    return EXIT_ELIGIBLE


def _input_files(spec: FollowupGateSpec, reports: Path, parity: list[Path], tests: Path, phase8: Path) -> list[InputFile]:
    paths: list[Path] = []
    for arm in spec.arms:
        for population in POPULATIONS:
            directory = run_dir(reports, arm.name, population)
            paths += [directory / "report.json", directory / "traces.jsonl", directory / "run.json"]
    paths += [*parity, tests, phase8]
    return [InputFile(path=repo_relative(path), sha256=sha256_file(path) if path.is_file() else None) for path in paths]


def cmd_evaluate(
    spec_path: Path,
    *,
    reports: Path,
    parity: list[Path],
    tests: Path,
    phase8: Path,
    out: Path,
    decision: Path,
    recorded_at: str | None,
) -> int:
    spec = load_spec(spec_path)
    problems, arms = spec_problems(spec)
    if problems or arms is None:
        _print_problems(problems)
        return EXIT_INVALID
    runs, errors = read_runs(spec, reports)
    result = evaluate_gate(
        spec,
        arms,
        load_noise(spec),
        runs,
        errors,
        parity=parity,
        tests=tests,
        phase8=phase8,
        spec_path=repo_relative(spec_path),
        spec_sha256=sha256_file(spec_path),
        inputs=_input_files(spec, reports, parity, tests, phase8),
    )
    write_outputs(result, out, decision, recorded_at)
    code = exit_code(result)
    verdict = {EXIT_ELIGIBLE: "ELIGIBLE", EXIT_NOT_ELIGIBLE: "NOT ELIGIBLE", EXIT_INVALID: "INVALID"}[code]
    statuses = ", ".join(f"{outcome.id} {outcome.status}" for outcome in result.outcomes)
    print(f"followup_gate: {verdict} ({statuses})", file=sys.stdout if code == EXIT_ELIGIBLE else sys.stderr)
    return code


def cmd_verify(decision: Path, out: Path) -> int:
    committed = _read_record(decision)
    if committed is None:
        print(f"error: {repo_relative(decision)} is not a readable decision record", file=sys.stderr)
        return EXIT_INVALID
    try:
        text = (out / GATES_JSON).read_text(encoding="utf-8")
        result = FollowupGateResult.model_validate_json(text)
    except (OSError, ValidationError, ValueError) as exc:
        print(f"error: {repo_relative(out / GATES_JSON)} is missing or unreadable ({type(exc).__name__})", file=sys.stderr)
        return EXIT_INVALID
    problems: list[str] = []
    if gates_text(result) != text:
        problems.append("gates.json is not in its canonical form")
    if result.eligible != all(outcome.status == "pass" for outcome in result.outcomes):
        problems.append("gates.json eligibility differs from its rule statuses")
    if build_record(text, result, committed.recorded_at) != committed:
        problems.append("the decision record differs from a fresh derivation (hand-edited or stale)")
    readme = out / README
    if not readme.is_file() or readme.read_text(encoding="utf-8") != render_readme(result):
        problems.append("README.md differs from gates.json")
    rendering = record_markdown_path(decision)
    if not rendering.is_file() or rendering.read_text(encoding="utf-8") != render_record(committed):
        problems.append("the record rendering differs from the record")
    for problem in problems:
        print(f"stale: {problem}", file=sys.stderr)
    if problems:
        return EXIT_NOT_ELIGIBLE
    print(f"followup_gate: {repo_relative(decision)} re-derived from {repo_relative(out / GATES_JSON)}")
    return EXIT_ELIGIBLE


def _main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="rag_eval.followup_gate", description="Follow-up refusal floor gate (06.2-58-GATES.md section C)")
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("check")
    check.add_argument("--spec", required=True)
    check.add_argument("--inputs", action="store_true")
    evaluate = commands.add_parser("evaluate")
    evaluate.add_argument("--spec", required=True)
    evaluate.add_argument("--reports", required=True)
    evaluate.add_argument("--parity", required=True, nargs="+")
    evaluate.add_argument("--tests", required=True)
    evaluate.add_argument("--phase8", required=True)
    evaluate.add_argument("--out", required=True)
    evaluate.add_argument("--decision", required=True)
    evaluate.add_argument("--recorded-at", default=None)
    verify = commands.add_parser("verify")
    verify.add_argument("--decision", required=True)
    verify.add_argument("--out", required=True)
    try:
        args = parser.parse_args(argv)
    except SystemExit as exc:
        return EXIT_INVALID if exc.code else EXIT_ELIGIBLE
    try:
        if args.command == "check":
            return cmd_check(resolve_cli_path(args.spec), inputs=args.inputs)
        if args.command == "evaluate":
            return cmd_evaluate(
                resolve_cli_path(args.spec),
                reports=resolve_cli_path(args.reports),
                parity=[resolve_cli_path(path) for path in args.parity],
                tests=resolve_cli_path(args.tests),
                phase8=resolve_cli_path(args.phase8),
                out=resolve_cli_path(args.out),
                decision=resolve_cli_path(args.decision),
                recorded_at=args.recorded_at,
            )
        return cmd_verify(resolve_cli_path(args.decision), resolve_cli_path(args.out))
    except (OSError, ValidationError, ValueError, InputError) as exc:
        print(f"error: {type(exc).__name__}: {exc if isinstance(exc, InputError) else 'invalid input'}", file=sys.stderr)
        return EXIT_INVALID


def main(argv: list[str] | None = None) -> int:
    try:
        return _main(argv)
    except Exception as exc:  # noqa: BLE001 - a crash must not look like a verdict
        print(f"followup_gate: INTERNAL ERROR {type(exc).__name__}", file=sys.stderr)
        return EXIT_INTERNAL


if __name__ == "__main__":
    raise SystemExit(main())
