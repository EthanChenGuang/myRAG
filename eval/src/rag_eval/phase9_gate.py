"""Phase 9 gate tool (plan 09-26; D-20, D-43, CAP-10): the pre-registered gates of eval/config/phase9-gates.json, applied as data.

Registered in plan 09-26 from 09-GATES.md v1 before any fixture run existed. `check` validates the gates file against the
registered numbers, the run configurations and the main-set comparison spec it names; `evaluate` reads finished run
directories (`<reports>/<run>/report.json`, `traces.jsonl`, `run.json`), the fixture golden file and the fixture manifest,
and writes gates.json and README.md with one outcome per rule id. Every number comes from the gates file. Missing data fails a
rule (`missing_data`), never passes it. Output carries numbers, ids, tags, stage names and rule ids only: no question, quote,
spelling, context or document text.

Rule G9-C-3 is read as registered: each unresolved item under `cap-keys` is compared with the same item under `cap-reference`
(reference keys off), hash included. The two hashes can be equal because plan 09-02 gives RAG_REFERENCE_KEYS no static key in the
retrieval configuration hash and plan 09-13 adds the per-request reference block only for a resolved reference or an unfinished
resolve (09-GATES.md, dated clarification of the index reconciliation)."""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import subprocess
import sys
from collections.abc import Callable, Mapping
from pathlib import Path
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator
from rag_sidecar.contracts.baseline import Baseline, NoiseConfig
from rag_sidecar.contracts.eval_run import RagTrace, TraceCandidate, TraceKeptChunk
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.latency import LatencyBudgets
from rag_sidecar.contracts.report import EvalReport
from rag_sidecar.contracts.retrieval import VersionRange

from rag_eval.golden_io import load_golden
from rag_eval.matching import normalize_text
from rag_eval.metrics import POPULATION_EXCLUSIONS, aggregate
from rag_eval.paths import REPO_ROOT, repo_relative, resolve_cli_path
from rag_eval.phase_compare import (
    RunOutput,
    SwitchComparisonSpec,
    no_slice_drop_check,
    with_min_gate_n,
)
from rag_eval.profile_compare import baseline_from_report
from rag_eval.refusal_text import is_refusal_answer
from rag_eval.traces import load_manifest, load_traces

EXIT_PASS = 0
EXIT_FAIL = 1
EXIT_INVALID = 2
EXIT_INTERNAL = 70

MISSING_DATA = "missing_data"
GATES_JSON = "gates.json"
README = "README.md"
MODES = ("prechunked", "ingest")
CONFIGURATIONS = ("reference", "all-on", "keys", "expansion", "as-of", "validity", "layer", "proposal")
HARNESS_FLAGS = ["--citations"]
REF_LEG = "ref:0"
# Plan 09-16, decision 1: the fixed first line of an appended block (no registry notice); a rename there is one line here.
REFERENCED_MARKER = "[Referenced context, cited by "
# 09-RESEARCH-B.md, "Trace": the code word plan 09-24 records when the query layer proposes an as-of date.
AS_OF_PROPOSED = "as_of_proposed"
FEATURE_PREFIX = "feature:"
REF_CASE_PREFIX = "ref_case:"
NO_RELEVANT_CONTEXT = "no_relevant_context"

# 09-GATES.md, N9-5 to N9-8 and the table "Fixture composition"; the gates file must carry exactly these.
REGISTERED_NUMBERS = {"rank_floor_share": 0.95, "first_place_share": 0.95, "structural_max": 0, "expansion_token_budget": 800}
REGISTERED_COMPOSITION = {
    "feature:point_in_time": 21,
    "feature:reference_lookup": 30,
    "feature:reference_unresolved": 12,
    "feature:reference_expansion": 15,
    "feature:as_of_proposal": 12,
}
REGISTERED_K = 10
G9_C_3_NOTE = (
    "G9-C-3 compares each unresolved item under cap-keys with the same item under cap-reference, hash included; the hashes can "
    "be equal because plan 09-02 gives RAG_REFERENCE_KEYS no static hash key and plan 09-13 adds the per-request reference "
    "block only for a resolved reference or an unfinished resolve."
)

FixtureRunName = Annotated[str, Field(pattern=r"^fx-[a-z0-9]+(-[a-z0-9]+)*-(prechunked|ingest)$")]
MainRunName = Annotated[str, Field(pattern=r"^main-[a-z0-9]+(-[a-z0-9]+)*-(prechunked|ingest)$")]
Tag = Annotated[str, Field(pattern=r"^feature:[a-z][a-z0-9_]{0,39}$")]


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


def run_mode(name: str) -> str:
    return name.rsplit("-", 1)[1]


def _same_mode(*names: str) -> None:
    if len({run_mode(name) for name in names}) != 1:
        raise ValueError(f"{', '.join(names)} must share a fixture mode")


# ---------- gates file


class Numbers(_Model):
    rank_floor_share: float = Field(ge=0, le=1)
    first_place_share: float = Field(ge=0, le=1)
    structural_max: int = Field(ge=0)
    expansion_token_budget: int = Field(ge=1)


class SliceRule(_Model):
    version: Literal[2]
    min_gate_n: int = Field(ge=1)


class FixtureRun(_Model):
    name: FixtureRunName
    run_config: str = Field(min_length=1)
    fixture_mode: Literal["prechunked", "ingest"]
    harness_flags: list[Literal["--citations", "--groundedness", "--python-retrieval", "--python-transforms"]] = Field(default_factory=list)

    @model_validator(mode="after")
    def _named_after_config(self) -> FixtureRun:
        if run_mode(self.name) != self.fixture_mode:
            raise ValueError(f"run {self.name}: name and fixture_mode disagree")
        stem = self.name[len("fx-") :].rsplit("-", 1)[0]
        if self.run_config != f"eval/config/runs/cap-{stem}.json":
            raise ValueError(f"run {self.name}: run_config must be eval/config/runs/cap-{stem}.json")
        return self


class RunPair(_Model):
    run: FixtureRunName
    control: FixtureRunName

    @model_validator(mode="after")
    def _one_mode(self) -> RunPair:
        _same_mode(self.run, self.control)
        return self


class LegPair(_Model):
    keys: FixtureRunName
    all_on: FixtureRunName

    @model_validator(mode="after")
    def _one_mode(self) -> LegPair:
        _same_mode(self.keys, self.all_on)
        return self


class _Gate(_Model):
    id: str = Field(pattern=r"^(composition|G9-[A-Z]+-\d+(-trace)?)$")
    decisions: list[Annotated[str, Field(pattern=r"^D-\d{2}$")]] = Field(min_length=1)
    requirements: list[Annotated[str, Field(pattern=r"^CAP-\d{2}$")]] = Field(min_length=1)

    def fixture_runs(self) -> list[str]:
        return []

    def main_runs(self) -> list[str]:
        return []


class CompositionGate(_Gate):
    kind: Literal["composition"]


class _PairGate(_Gate):
    pairs: list[RunPair] = Field(min_length=1)

    def fixture_runs(self) -> list[str]:
        return [name for pair in self.pairs for name in (pair.run, pair.control)]


class PointInTimeGate(_PairGate):
    kind: Literal["point_in_time"]
    tag: Tag


class AsOfProposalGate(_PairGate):
    kind: Literal["as_of_proposal"]
    tag: Tag


class ReferenceKeysGate(_Gate):
    kind: Literal["reference_keys"]
    runs: list[FixtureRunName] = Field(min_length=1)

    def fixture_runs(self) -> list[str]:
        return list(self.runs)


class ReferenceLegGate(_Gate):
    kind: Literal["reference_leg"]
    tag: Tag
    pairs: list[LegPair] = Field(min_length=1)

    def fixture_runs(self) -> list[str]:
        return [name for pair in self.pairs for name in (pair.keys, pair.all_on)]


class ReferenceUnresolvedGate(_PairGate):
    kind: Literal["reference_unresolved"]
    tag: Tag


class RefusalUnchangedGate(_PairGate):
    kind: Literal["refusal_unchanged"]


class ExpansionGate(_PairGate):
    kind: Literal["expansion"]
    tag: Tag


class NoOtherSliceGate(_PairGate):
    kind: Literal["no_other_slice"]


class MainNoReferenceWorkGate(_Gate):
    kind: Literal["main_no_reference_work"]
    runs: list[MainRunName] = Field(min_length=1)

    def main_runs(self) -> list[str]:
        return list(self.runs)


Gate = Annotated[
    CompositionGate
    | PointInTimeGate
    | AsOfProposalGate
    | ReferenceKeysGate
    | ReferenceLegGate
    | ReferenceUnresolvedGate
    | RefusalUnchangedGate
    | ExpansionGate
    | NoOtherSliceGate
    | MainNoReferenceWorkGate,
    Field(discriminator="kind"),
]


class MainPair(_Model):
    run: MainRunName
    control: MainRunName

    @model_validator(mode="after")
    def _one_mode(self) -> MainPair:
        _same_mode(self.run, self.control)
        return self


class VersionAtOneSpec(_Model):
    runs: list[FixtureRunName] = Field(min_length=1)
    tag: Tag


class LatencyReadingSpec(_Model):
    runs: list[FixtureRunName] = Field(min_length=1)
    stages: list[Annotated[str, Field(pattern=r"^[a-z][a-z0-9_]{0,63}$")]] = Field(min_length=1)
    budgets: str = Field(min_length=1)
    profile: Literal["chat", "embed", "voice"]


class ControlReadingSpec(_Model):
    runs: list[FixtureRunName] = Field(min_length=1)
    file: Literal["cap-seeding.json"]
    key: Literal["as_of_stripped"]


class MainMovesSpec(_Model):
    pairs: list[MainPair] = Field(min_length=1)


class ReportOnlySpec(_Model):
    """D-15: readings that never change the exit code."""

    model_config = ConfigDict(extra="forbid", frozen=True, populate_by_name=True)

    version_at_1: VersionAtOneSpec
    r9_lat: LatencyReadingSpec = Field(alias="R9-LAT")
    r9_ctl: ControlReadingSpec = Field(alias="R9-CTL")
    g9_main_2: MainMovesSpec = Field(alias="G9-MAIN-2")

    def fixture_runs(self) -> list[str]:
        return [*self.version_at_1.runs, *self.r9_lat.runs, *self.r9_ctl.runs]

    def main_runs(self) -> list[str]:
        return [name for pair in self.g9_main_2.pairs for name in (pair.run, pair.control)]


class Phase9GatesSpec(_Model):
    schema_version: Literal[1]
    phase: Literal["09"]
    description: str = Field(min_length=1)
    comparison_spec: str = Field(min_length=1)
    noise: str = Field(min_length=1)
    no_slice_drop_rule: SliceRule
    gate_split: Literal["dev"]
    golden: str = Field(min_length=1)
    golden_manifest: str = Field(min_length=1)
    fixture_manifest: str = Field(min_length=1)
    k: int = Field(ge=1)
    numbers: Numbers
    composition: dict[Tag, int]
    runs: list[FixtureRun] = Field(min_length=1)
    gates: list[Gate] = Field(min_length=1)
    report_only: ReportOnlySpec

    @model_validator(mode="after")
    def _unique(self) -> Phase9GatesSpec:
        ids = [gate.id for gate in self.gates]
        if len(set(ids)) != len(ids):
            raise ValueError("gate ids must be unique")
        names = [run.name for run in self.runs]
        if len(set(names)) != len(names):
            raise ValueError("fixture run names must be unique")
        return self

    def fixture_run_names(self) -> list[str]:
        names = [name for gate in self.gates for name in gate.fixture_runs()] + self.report_only.fixture_runs()
        return list(dict.fromkeys(names))

    def main_run_names(self) -> list[str]:
        names = [name for gate in self.gates for name in gate.main_runs()] + self.report_only.main_runs()
        return list(dict.fromkeys(names))


# ---------- fixture manifest (plan 09-27), read-only view of the keys this module reads


class _Loose(BaseModel):
    model_config = ConfigDict(extra="ignore", frozen=True)


class ManifestUnit(_Loose):
    id: str
    document: str
    quotes: dict[str, str] = Field(min_length=1)


class ManifestCitation(_Loose):
    from_: str = Field(alias="from")
    to: str


class ManifestCase(_Loose):
    id: str
    kind: str
    unit: str | None = None
    as_of: str | None = None


class FixtureManifest(_Loose):
    units: list[ManifestUnit]
    citations: list[ManifestCitation] = Field(default_factory=list)
    reference_cases: list[ManifestCase] = Field(default_factory=list)


# ---------- results


class GateOutcome(_Model):
    id: str
    kind: str
    decisions: list[str]
    requirements: list[str]
    passed: bool
    reason: str | None = None
    measures: dict[str, float | None] = Field(default_factory=dict)
    offenders: list[str] = Field(default_factory=list)
    detail: list[str] = Field(default_factory=list)


class ReportOnlyRow(_Model):
    name: str
    run: str
    reference: str | None = None
    measures: dict[str, float | None] = Field(default_factory=dict)
    detail: list[str] = Field(default_factory=list)


class Phase9GateResult(_Model):
    schema_version: Literal[1] = 1
    phase: str
    passed: bool
    spec_path: str
    spec_sha256: str
    spec_commit: str | None
    spec_commit_count: int
    comparison_spec_sha256: str
    gates: list[GateOutcome]
    report_only: list[ReportOnlyRow]
    failures: list[str]
    notes: list[str] = Field(default_factory=list)


class InputError(Exception):
    pass


# ---------- inputs


def sha256_file(path: Path) -> str:
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def load_spec(path: Path) -> Phase9GatesSpec:
    return Phase9GatesSpec.model_validate_json(Path(path).read_text(encoding="utf-8"))


def spec_problems(spec: Phase9GatesSpec) -> tuple[list[str], SwitchComparisonSpec | None]:
    """The registered numbers, the sixteen fixture runs and their configurations, and the main runs of the comparison spec."""
    problems: list[str] = []
    numbers = spec.numbers.model_dump()
    for key, value in REGISTERED_NUMBERS.items():
        if numbers.get(key) != value:
            problems.append(f"number {key} is {numbers.get(key)}, registered {value}")
    if spec.k != REGISTERED_K:
        problems.append(f"k is {spec.k}, registered {REGISTERED_K}")
    if spec.composition != REGISTERED_COMPOSITION:
        problems.append("composition differs from the registered minimums")
    expected = {f"fx-{config}-{mode}" for config in CONFIGURATIONS for mode in MODES}
    listed = {run.name: run for run in spec.runs}
    if set(listed) != expected:
        problems.append(f"fixture runs differ from the registered sixteen: {sorted(set(listed) ^ expected)}")
    for run in spec.runs:
        if not resolve_cli_path(run.run_config).is_file():
            problems.append(f"run {run.name}: run configuration {run.run_config} is missing")
        if run.harness_flags != HARNESS_FLAGS:
            problems.append(f"run {run.name}: harness flags must be {HARNESS_FLAGS}")
    for name in spec.fixture_run_names():
        if name not in listed:
            problems.append(f"gate run {name} is not a listed fixture run")
    comparison: SwitchComparisonSpec | None = None
    try:
        comparison = SwitchComparisonSpec.model_validate_json(resolve_cli_path(spec.comparison_spec).read_text(encoding="utf-8"))
    except (OSError, ValidationError, ValueError) as exc:
        problems.append(f"comparison spec {spec.comparison_spec} is unreadable: {exc}")
    try:
        NoiseConfig.model_validate_json(resolve_cli_path(spec.noise).read_text(encoding="utf-8"))
    except (OSError, ValidationError, ValueError) as exc:
        problems.append(f"noise file {spec.noise} is unreadable: {exc}")
    try:
        LatencyBudgets.model_validate_json(resolve_cli_path(spec.report_only.r9_lat.budgets).read_text(encoding="utf-8"))
    except (OSError, ValidationError, ValueError) as exc:
        problems.append(f"latency budgets {spec.report_only.r9_lat.budgets} are unreadable: {exc}")
    if comparison is not None:
        modes = {run.name: run.fixture_mode for run in comparison.runs}
        for name in spec.main_run_names():
            if name not in modes:
                problems.append(f"main run {name} is not in {spec.comparison_spec}")
            elif modes[name] != run_mode(name):
                problems.append(f"main run {name} has fixture mode {modes[name]} in {spec.comparison_spec}")
    return problems, comparison


def read_run(reports_dir: Path, name: str, *, golden: Path | None = None) -> RunOutput:
    directory = reports_dir / name
    paths = [directory / "report.json", directory / "traces.jsonl", directory / "run.json"]
    if not all(path.is_file() for path in paths):
        raise InputError(f"run {name}: missing report.json, traces.jsonl or run.json in {repo_relative(directory)}")
    try:
        report = EvalReport.model_validate_json(paths[0].read_text(encoding="utf-8"))
        traces = load_traces(paths[1])
        manifest = load_manifest(paths[2])
        items = load_golden(resolve_cli_path(manifest.golden_path))
    except (OSError, ValidationError, ValueError) as exc:
        raise InputError(f"run {name}: unreadable run directory: {exc}") from exc
    if manifest.run_id != report.run_id:
        raise InputError(f"run {name}: run.json and report.json describe different runs")
    if golden is not None and resolve_cli_path(manifest.golden_path).resolve() != golden.resolve():
        raise InputError(f"run {name}: run.json names another golden file than the gates file")
    return RunOutput(report=report, traces=traces, golden=items)


def git_history(path: Path) -> tuple[str | None, int]:
    try:
        relative = repo_relative(path)
        last = subprocess.run(["git", "log", "-1", "--format=%H", "--", relative], capture_output=True, text=True, check=True, cwd=REPO_ROOT).stdout.strip()
        count = subprocess.run(["git", "rev-list", "--count", "HEAD", "--", relative], capture_output=True, text=True, check=True, cwd=REPO_ROOT).stdout.strip()
        return (last or None), int(count or 0)
    except (OSError, subprocess.CalledProcessError, ValueError):
        return None, 0


# ---------- helpers


class Context:
    """What every evaluator reads: the spec, the run outputs, the fixture golden items and the fixture manifest."""

    def __init__(
        self,
        spec: Phase9GatesSpec,
        runs: Mapping[str, RunOutput],
        golden: list[GoldenItem],
        manifest: FixtureManifest,
        noise: NoiseConfig | None = None,
        reports_dir: Path | None = None,
    ):
        self.noise = noise
        self.reports_dir = reports_dir
        self.spec = spec
        self.runs = runs
        self.golden = golden
        self.manifest = manifest
        self.units = {unit.id: unit for unit in manifest.units}
        self.cases = {case.id: case for case in manifest.reference_cases}
        self.unit_of_quote: dict[str, ManifestUnit] = {}
        for unit in manifest.units:
            for quote in unit.quotes.values():
                self.unit_of_quote[normalize_text(quote)] = unit

    def traces(self, run: str) -> dict[str, RagTrace]:
        return {trace.item_id: trace for trace in self.runs[run].traces if trace.item_id is not None}

    def dev_items(self, tag: str | None = None) -> list[GoldenItem]:
        return [item for item in self.golden if item.split == self.spec.gate_split and (tag is None or tag in item.tags)]

    def unit_of(self, item: GoldenItem) -> ManifestUnit | None:
        return self.unit_of_quote.get(normalize_text(item.gold_evidence[0].quote)) if item.gold_evidence else None

    def case_of(self, item: GoldenItem) -> ManifestCase | None:
        case_id = next((tag[len(REF_CASE_PREFIX) :] for tag in item.tags if tag.startswith(REF_CASE_PREFIX)), None)
        return self.cases.get(case_id) if case_id is not None else None


def holds(content: str, quote: str) -> bool:
    needle = normalize_text(quote)
    return bool(needle) and needle in normalize_text(content)


def holds_unit(content: str, unit: ManifestUnit) -> bool:
    return any(holds(content, quote) for quote in unit.quotes.values())


def other_quotes(unit: ManifestUnit, quote: str) -> list[str]:
    asked = normalize_text(quote)
    return [other for other in unit.quotes.values() if normalize_text(other) != asked]


def first_rank(chunks: list[TraceCandidate] | list[TraceKeptChunk], predicate: Callable[[str], bool]) -> int | None:
    for position, chunk in enumerate(chunks, start=1):
        if predicate(chunk.content):
            return position
    return None


def wrong_version_kept(trace: RagTrace, unit: ManifestUnit, quote: str) -> int:
    others = other_quotes(unit, quote)
    return sum(1 for chunk in trace.kept if any(holds(chunk.content, other) for other in others))


def floor_met(hits: int, n: int, share: float) -> bool:
    """At least `share` of the items in whole items, rounded up (09-GATES.md common definitions)."""
    return n > 0 and hits >= math.ceil(round(share * n, 9))


def candidate_ids(trace: RagTrace) -> list[str]:
    return [candidate.chunk_id for candidate in trace.candidates]


def first_ref_chunk(trace: RagTrace) -> TraceCandidate | None:
    return next((candidate for candidate in trace.candidates if candidate.legs.get(REF_LEG) == 1), None)


def is_one_day_range(scope: object) -> bool:
    return isinstance(scope, VersionRange) and scope.from_ is not None and scope.from_ == scope.to


class Tally:
    """Collects per-mode measures, offenders and missing-data codes of one gate."""

    def __init__(self) -> None:
        self.measures: dict[str, float | None] = {}
        self.offenders: list[str] = []
        self.missing: list[str] = []
        self.failed = False

    def measure(self, mode: str, key: str, value: float | None) -> None:
        self.measures[f"{mode}:{key}"] = value

    def offend(self, mode: str, item_id: str, code: str) -> None:
        self.offenders.append(f"{mode}:{item_id}:{code}")
        self.failed = True

    def lack(self, mode: str, what: str) -> None:
        self.missing.append(f"{mode}:{what}")

    def floor(self, mode: str, key: str, hits: int, n: int, share: float) -> None:
        self.measure(mode, f"{key}_hits", float(hits))
        self.measure(mode, f"{key}_n", float(n))
        if n == 0:
            self.lack(mode, f"{key}:no_items")
        elif not floor_met(hits, n, share):
            self.offenders.append(f"{mode}:{key}:{hits}_of_{n}")
            self.failed = True

    def outcome(self, gate: _Gate) -> GateOutcome:
        if self.missing:
            return _outcome(gate, False, reason=MISSING_DATA, measures=self.measures, offenders=sorted(self.offenders), detail=sorted(self.missing))
        return _outcome(gate, not self.failed, measures=self.measures, offenders=sorted(self.offenders))


def _outcome(gate: _Gate, passed: bool, **fields) -> GateOutcome:
    return GateOutcome(id=gate.id, kind=gate.kind, decisions=list(gate.decisions), requirements=list(gate.requirements), passed=passed, **fields)  # type: ignore[attr-defined]


def _paired(ctx: Context, tally: Tally, mode: str, item: GoldenItem, *names: str) -> list[RagTrace] | None:
    found = [ctx.traces(name).get(item.id) for name in names]
    if any(trace is None for trace in found):
        tally.lack(mode, f"{item.id}:trace")
        return None
    return found  # type: ignore[return-value]


# ---------- gate evaluators


def _composition(gate: CompositionGate, ctx: Context) -> GateOutcome:
    tally = Tally()
    for tag, minimum in ctx.spec.composition.items():
        count = len(ctx.dev_items(tag))
        tally.measures[tag] = float(count)
        if count < minimum:
            tally.offenders.append(f"{tag}:{count}_below_{minimum}")
            tally.failed = True
    return tally.outcome(gate)


def _version_checks(ctx: Context, tally: Tally, mode: str, items: list[GoldenItem], run: str, key: str) -> None:
    """Rank floor of the gold quote among the first k candidates and zero kept chunks of another version, over answerable items."""
    k, numbers = ctx.spec.k, ctx.spec.numbers
    hits, wrong, n = 0, 0, 0
    traces = ctx.traces(run)
    for item in items:
        trace = traces.get(item.id)
        unit = ctx.unit_of(item)
        if trace is None or unit is None:
            tally.lack(mode, f"{item.id}:{'trace' if trace is None else 'unit'}")
            continue
        n += 1
        quote = item.gold_evidence[0].quote
        rank = first_rank(trace.candidates, lambda content, quote=quote: holds(content, quote))
        if rank is not None and rank <= k:
            hits += 1
        count = wrong_version_kept(trace, unit, quote)
        if count:
            wrong += count
            tally.offend(mode, item.id, "wrong_version_kept")
    tally.floor(mode, key, hits, n, numbers.rank_floor_share)
    tally.measure(mode, "wrong_version_kept", float(wrong))
    if wrong > numbers.structural_max:
        tally.failed = True


def _point_in_time(gate: PointInTimeGate, ctx: Context) -> GateOutcome:
    tally = Tally()
    for pair in gate.pairs:
        mode = run_mode(pair.run)
        items = ctx.dev_items(gate.tag)
        dated = [item for item in items if item.retrieval_filters is not None and item.retrieval_filters.as_of is not None]
        _version_checks(ctx, tally, mode, [item for item in dated if item.answerable], pair.run, "rank")
        for item in (item for item in dated if not item.answerable):
            traces = _paired(ctx, tally, mode, item, pair.run)
            if traces is None:
                continue
            (trace,) = traces
            if not trace.refused or trace.refusal_reason != NO_RELEVANT_CONTEXT or trace.candidates:
                tally.offend(mode, item.id, "before_first_period_not_empty")
        controls = [item for item in items if item not in dated]
        for item in controls:
            traces = _paired(ctx, tally, mode, item, pair.run, pair.control)
            if traces is not None and candidate_ids(traces[0]) != candidate_ids(traces[1]):
                tally.offend(mode, item.id, "control_changed")
        tally.measure(mode, "controls", float(len(controls)))
    return tally.outcome(gate)


def _as_of_proposal(gate: AsOfProposalGate, ctx: Context) -> GateOutcome:
    tally = Tally()
    for pair in gate.pairs:
        mode = run_mode(pair.run)
        items = ctx.dev_items(gate.tag)
        _version_checks(ctx, tally, mode, [item for item in items if item.answerable], pair.run, "rank")
        layer = ctx.traces(pair.control)
        for item in items:
            trace = layer.get(item.id)
            if trace is None:
                tally.lack(mode, f"{item.id}:trace")
                continue
            if is_one_day_range(trace.version_scope):
                tally.offend(mode, item.id, "layer_as_of_scope")
            if AS_OF_PROPOSED in trace.model_dump_json():
                tally.offend(mode, item.id, "layer_proposal_code")
    return tally.outcome(gate)


def _reference_keys(gate: ReferenceKeysGate, ctx: Context) -> GateOutcome:
    tally = Tally()
    for run in gate.runs:
        mode = run_mode(run)
        traces = ctx.traces(run)
        items = [item for item in ctx.dev_items() if any(tag.startswith(REF_CASE_PREFIX) for tag in item.tags)]
        hashes: dict[str, set[str]] = {}
        resolved, expected = 0, 0
        for item in items:
            case, trace = ctx.case_of(item), traces.get(item.id)
            if case is None or trace is None or trace.reference is None:
                tally.lack(mode, f"{item.id}:{'case' if case is None else 'trace' if trace is None else 'reference_block'}")
                continue
            resolved += trace.reference.resolve.resolved
            if case.unit is None:
                continue
            expected += 1
            if trace.retrieval_config_hash is None:
                tally.lack(mode, f"{item.id}:retrieval_config_hash")
                continue
            hashes.setdefault(case.id, set()).add(trace.retrieval_config_hash)
        split = sorted(case_id for case_id, values in hashes.items() if len(values) > 1)
        for case_id in split:
            tally.offend(mode, case_id, "spellings_split_keys")
        tally.measure(mode, "resolved", float(resolved))
        tally.measure(mode, "registered", float(expected))
        if not items:
            tally.lack(mode, "no_reference_items")
        elif resolved != expected:
            tally.offenders.append(f"{mode}:resolved_{resolved}_registered_{expected}")
            tally.failed = True
    return tally.outcome(gate)


def _reference_leg(gate: ReferenceLegGate, ctx: Context) -> GateOutcome:
    tally = Tally()
    k, numbers = ctx.spec.k, ctx.spec.numbers
    for pair in gate.pairs:
        mode = run_mode(pair.keys)
        keys, all_on = ctx.traces(pair.keys), ctx.traces(pair.all_on)
        first_by_case: dict[str, set[str]] = {}
        in_top, first_place, n = 0, 0, 0
        for item in ctx.dev_items(gate.tag):
            case = ctx.case_of(item)
            unit = ctx.units.get(case.unit) if case is not None and case.unit is not None else None
            on_keys, on_all = keys.get(item.id), all_on.get(item.id)
            if unit is None or on_keys is None or on_all is None or not item.gold_evidence:
                tally.lack(mode, f"{item.id}:{'unit' if unit is None else 'trace'}")
                continue
            n += 1
            ref = first_ref_chunk(on_keys)
            if ref is None or not holds_unit(ref.content, unit):
                tally.offend(mode, item.id, "ref_leg_first_not_named_unit")
            else:
                first_by_case.setdefault(case.id, set()).add(ref.chunk_id)  # type: ignore[union-attr]
            rank = first_rank(on_keys.candidates, lambda content, unit=unit: holds_unit(content, unit))
            in_top += int(rank is not None and rank <= k)
            first_place += int(bool(on_all.candidates) and holds_unit(on_all.candidates[0].content, unit))
            filters = item.retrieval_filters
            if filters is not None and filters.as_of is not None:
                quote = item.gold_evidence[0].quote
                ref_all = first_ref_chunk(on_all)
                if ref_all is None or not holds(ref_all.content, quote):
                    tally.offend(mode, item.id, "as_of_ref_not_asked_version")
                if wrong_version_kept(on_all, unit, quote):
                    tally.offend(mode, item.id, "wrong_version_kept")
        for case_id, chunk_ids in sorted(first_by_case.items()):
            if len(chunk_ids) > 1:
                tally.offend(mode, case_id, "spellings_differ_in_first_ref_chunk")
        tally.floor(mode, "named_unit_top_k", in_top, n, numbers.rank_floor_share)
        tally.floor(mode, "named_unit_first_all_on", first_place, n, numbers.first_place_share)
    return tally.outcome(gate)


def _reference_unresolved(gate: ReferenceUnresolvedGate, ctx: Context) -> GateOutcome:
    tally = Tally()
    for pair in gate.pairs:
        mode = run_mode(pair.run)
        items = ctx.dev_items(gate.tag)
        if not items:
            tally.lack(mode, "no_items")
        for item in items:
            traces = _paired(ctx, tally, mode, item, pair.run, pair.control)
            if traces is None:
                continue
            on, off = traces
            if on.retrieval_config_hash is None or off.retrieval_config_hash is None:
                tally.lack(mode, f"{item.id}:retrieval_config_hash")
                continue
            if on.reference is None:
                tally.lack(mode, f"{item.id}:reference_block")
                continue
            if candidate_ids(on) != candidate_ids(off):
                tally.offend(mode, item.id, "candidates_changed")
            if on.refused != off.refused:
                tally.offend(mode, item.id, "refusal_changed")
            if on.retrieval_config_hash != off.retrieval_config_hash:
                tally.offend(mode, item.id, "hash_changed")
            if on.reference.resolve.resolved != 0 or on.reference.resolve.unresolved < 1:
                tally.offend(mode, item.id, "not_counted_unresolved")
    return tally.outcome(gate)


def _refusal_unchanged(gate: RefusalUnchangedGate, ctx: Context) -> GateOutcome:
    tally = Tally()
    for pair in gate.pairs:
        mode = run_mode(pair.run)
        items = [item for item in ctx.dev_items() if not item.answerable]
        if not items:
            tally.lack(mode, "no_items")
        for item in items:
            traces = _paired(ctx, tally, mode, item, pair.run, pair.control)
            if traces is not None and traces[0].refused != traces[1].refused:
                tally.offend(mode, item.id, "refusal_changed")
        tally.measure(mode, "no_answer_items", float(len(items)))
    return tally.outcome(gate)


def _cited_quotes(ctx: Context, item: GoldenItem) -> list[str] | None:
    unit = ctx.unit_of(item)
    if unit is None:
        return None
    targets = [ctx.units.get(citation.to) for citation in ctx.manifest.citations if citation.from_ == unit.id]
    quotes = [quote for target in targets if target is not None for quote in target.quotes.values()]
    return quotes or None


def _expansion(gate: ExpansionGate, ctx: Context) -> GateOutcome:
    tally = Tally()
    numbers = ctx.spec.numbers
    for pair in gate.pairs:
        mode = run_mode(pair.run)
        rate = ctx.runs[pair.run].report.invalid_citation_rate
        tally.measure(mode, "invalid_citation_rate", rate.value if rate is not None else None)
        if rate is None or rate.value is None:
            tally.lack(mode, "invalid_citation_rate")
        elif rate.value != 0:
            tally.offenders.append(f"{mode}:invalid_citation_rate")
            tally.failed = True
        largest = 0
        for item in ctx.dev_items():
            traces = _paired(ctx, tally, mode, item, pair.run, pair.control)
            if traces is None:
                continue
            on, off = traces
            if candidate_ids(on) != candidate_ids(off):
                tally.offend(mode, item.id, "candidates_changed")
            off_kept, on_kept = [c.chunk_id for c in off.kept], [c.chunk_id for c in on.kept]
            if on_kept[: len(off_kept)] != off_kept:
                tally.offend(mode, item.id, "kept_not_prefix")
            if on.refused != off.refused:
                tally.offend(mode, item.id, "refusal_changed")
            if on.context_tokens is None or off.context_tokens is None:
                tally.lack(mode, f"{item.id}:context_tokens")
                continue
            appended = on.context_tokens - off.context_tokens
            largest = max(largest, appended)
            if appended > numbers.expansion_token_budget:
                tally.offend(mode, item.id, "over_token_budget")
        tally.measure(mode, "largest_appended_tokens", float(largest))
        hits, n = 0, 0
        on_traces, off_traces = ctx.traces(pair.run), ctx.traces(pair.control)
        for item in ctx.dev_items(gate.tag):
            on, off = on_traces.get(item.id), off_traces.get(item.id)
            if on is None or off is None:
                continue
            if not item.answerable:
                # Owner amendment 2026-12-12 (09-GATES.md, decision 2): rule O-1, the eval's refusal reading.
                if not (on.refused or is_refusal_answer(on.answer, item.language)):
                    tally.offend(mode, item.id, "no_answer_not_refused")
                continue
            quotes = _cited_quotes(ctx, item)
            if quotes is None:
                tally.lack(mode, f"{item.id}:cited_unit")
                continue
            n += 1
            appended_quote = any(holds(on.context, quote) for quote in quotes) and not any(holds(off.context, quote) for quote in quotes)
            marked = REFERENCED_MARKER in on.context and REFERENCED_MARKER not in off.context
            hits += int(appended_quote and marked)
        tally.floor(mode, "cited_unit_in_context", hits, n, numbers.rank_floor_share)
    return tally.outcome(gate)


def without_items(report: EvalReport, excluded: set[str]) -> EvalReport:
    """The report re-aggregated over the items outside `excluded` (the phase 3.3 route, by item id)."""
    items = [item for item in report.items if item.item_id not in excluded]
    aggregated = aggregate(items, gate_split=report.golden_filter.gate_split)
    aggregated.pop(POPULATION_EXCLUSIONS)
    return report.model_copy(update={**aggregated, "items": items})


def aligned_reference(run: EvalReport, reference: EvalReport, *, tag: str) -> Baseline:
    """The reference run as a one-run baseline, aligned on the run's corpus hash and request options."""
    baseline = baseline_from_report(reference, tag=tag)
    return baseline.model_copy(update={"request_options": run.request_options, "corpus_sha256": run.corpus_sha256})


def _no_other_slice(gate: NoOtherSliceGate, ctx: Context) -> GateOutcome:
    tally = Tally()
    if ctx.noise is None:
        tally.lack("all", "noise")
        return tally.outcome(gate)
    noise = with_min_gate_n(ctx.noise, ctx.spec.no_slice_drop_rule.min_gate_n)
    tagged = {item.id for item in ctx.golden if any(tag.startswith(FEATURE_PREFIX) for tag in item.tags)}
    for pair in gate.pairs:
        mode = run_mode(pair.run)
        run, control = ctx.runs[pair.run], ctx.runs[pair.control]
        observed = without_items(run.report, tagged)
        reference = without_items(control.report, tagged)
        tally.measure(mode, "untagged_items", float(len(observed.items)))
        if not observed.items:
            tally.lack(mode, "no_untagged_items")
            continue
        baseline = aligned_reference(observed, reference, tag=pair.control)
        check = no_slice_drop_check(RunOutput(report=observed, traces=run.traces, golden=run.golden), baseline, noise)
        if not check.passed:
            tally.offenders.extend(f"{mode}:{line.split(' ', 1)[0]}" for line in check.detail)
            tally.failed = True
    return tally.outcome(gate)


def _main_no_reference_work(gate: MainNoReferenceWorkGate, ctx: Context) -> GateOutcome:
    tally = Tally()
    for name in gate.runs:
        mode = run_mode(name)
        traces = ctx.runs[name].traces
        if not traces:
            tally.lack(mode, "no_traces")
        for trace in traces:
            item_id = trace.item_id or "unknown"
            if trace.reference is not None and trace.reference.resolve.matched != 0:
                tally.offend(mode, item_id, "reference_matched")
            if is_one_day_range(trace.version_scope):
                tally.offend(mode, item_id, "one_day_scope")
        tally.measure(mode, "traces", float(len(traces)))
    return tally.outcome(gate)


EVALUATORS: dict[str, Callable] = {
    "composition": _composition,
    "point_in_time": _point_in_time,
    "as_of_proposal": _as_of_proposal,
    "reference_keys": _reference_keys,
    "reference_leg": _reference_leg,
    "reference_unresolved": _reference_unresolved,
    "refusal_unchanged": _refusal_unchanged,
    "expansion": _expansion,
    "no_other_slice": _no_other_slice,
    "main_no_reference_work": _main_no_reference_work,
}


# ---------- report-only (D-15: never changes the exit code)


def _version_at_1(ctx: Context, run: str, tag: str) -> ReportOnlyRow:
    traces = ctx.traces(run)
    values: list[bool] = []
    for item in ctx.dev_items(tag):
        filters = item.retrieval_filters
        unit, trace = ctx.unit_of(item), traces.get(item.id)
        if not item.answerable or filters is None or filters.as_of is None or unit is None or trace is None:
            continue
        lineage = [chunk for chunk in trace.kept if holds_unit(chunk.content, unit)]
        values.append(bool(lineage) and holds(lineage[0].content, item.gold_evidence[0].quote))
    rate = sum(values) / len(values) if values else None
    return ReportOnlyRow(name="version_at_1", run=run, measures={"version_at_1": rate, "n": float(len(values))})


def _latency_row(ctx: Context, run: str, spec: LatencyReadingSpec, budgets: LatencyBudgets | None) -> ReportOnlyRow:
    latency = ctx.runs[run].report.latency or {}
    profile = budgets.profiles.get(spec.profile) if budgets is not None else None
    measures: dict[str, float | None] = {}
    for stage in spec.stages:
        value = latency.get(stage)
        measures[f"{stage}:n"] = float(value.n) if value is not None else None
        measures[f"{stage}:p50_ms"] = value.p50_ms if value is not None else None
        measures[f"{stage}:p95_ms"] = value.p95_ms if value is not None else None
        measures[f"{stage}:budget_p95_ms"] = profile.stages.get(stage) if profile is not None else None
    return ReportOnlyRow(name="R9-LAT", run=run, measures=measures)


def _control_row(ctx: Context, run: str, spec: ControlReadingSpec) -> ReportOnlyRow:
    tagged = sum(1 for item in ctx.dev_items() if any(tag.startswith(FEATURE_PREFIX) for tag in item.tags))
    stripped: float | None = None
    detail: list[str] = []
    path = ctx.reports_dir / run / spec.file if ctx.reports_dir is not None else None
    try:
        value = json.loads(path.read_text(encoding="utf-8")).get(spec.key) if path is not None else None
        stripped = float(value) if isinstance(value, (int, float)) and not isinstance(value, bool) else None
    except (OSError, ValueError, AttributeError):
        stripped = None
    if stripped is None:
        detail.append("not measured")
    return ReportOnlyRow(name="R9-CTL", run=run, measures={spec.key: stripped, "feature_tagged_dev_items": float(tagged)}, detail=detail)


def _main_moves_row(ctx: Context, pair: MainPair) -> ReportOnlyRow:
    on = {trace.item_id: trace for trace in ctx.runs[pair.run].traces if trace.item_id is not None}
    off = {trace.item_id: trace for trace in ctx.runs[pair.control].traces if trace.item_id is not None}
    changed = sorted(item_id for item_id in on.keys() & off.keys() if candidate_ids(on[item_id]) != candidate_ids(off[item_id]))
    return ReportOnlyRow(
        name="G9-MAIN-2",
        run=pair.run,
        reference=pair.control,
        measures={"changed_items": float(len(changed)), "items": float(len(on.keys() & off.keys()))},
        detail=changed,
    )


def report_only_rows(ctx: Context) -> list[ReportOnlyRow]:
    spec = ctx.spec.report_only
    try:
        budgets = LatencyBudgets.model_validate_json(resolve_cli_path(spec.r9_lat.budgets).read_text(encoding="utf-8"))
    except (OSError, ValidationError, ValueError):
        budgets = None
    rows = [_version_at_1(ctx, run, spec.version_at_1.tag) for run in spec.version_at_1.runs]
    rows += [_latency_row(ctx, run, spec.r9_lat, budgets) for run in spec.r9_lat.runs]
    rows += [_control_row(ctx, run, spec.r9_ctl) for run in spec.r9_ctl.runs]
    rows += [_main_moves_row(ctx, pair) for pair in spec.g9_main_2.pairs]
    return rows


def evaluate_gate(gate, ctx: Context) -> GateOutcome:
    return EVALUATORS[gate.kind](gate, ctx)


# ---------- evaluation


def evaluate_phase9(
    spec: Phase9GatesSpec,
    runs: Mapping[str, RunOutput],
    golden: list[GoldenItem],
    manifest: FixtureManifest,
    *,
    noise: NoiseConfig | None = None,
    reports_dir: Path | None = None,
    spec_path: str,
    spec_sha256: str,
    spec_commit: str | None,
    spec_commit_count: int,
    comparison_spec_sha256: str,
) -> Phase9GateResult:
    ctx = Context(spec, runs, golden, manifest, noise=noise, reports_dir=reports_dir)
    outcomes = [evaluate_gate(gate, ctx) for gate in spec.gates]
    failures = [
        f"{outcome.id}: {outcome.reason or 'failed'}" + (f" ({', '.join(outcome.offenders[:10])})" if outcome.offenders else "")
        for outcome in outcomes
        if not outcome.passed
    ]
    return Phase9GateResult(
        phase=spec.phase,
        passed=not failures,
        spec_path=spec_path,
        spec_sha256=spec_sha256,
        spec_commit=spec_commit,
        spec_commit_count=spec_commit_count,
        comparison_spec_sha256=comparison_spec_sha256,
        gates=outcomes,
        report_only=report_only_rows(ctx),
        failures=failures,
        notes=[G9_C_3_NOTE],
    )


def _num(value: float | None) -> str:
    return "n/a" if value is None else f"{value:.4f}"


def render_markdown(result: Phase9GateResult) -> str:
    lines = [
        f"# Phase {result.phase} gates: {'PASS' if result.passed else 'FAIL'}",
        "",
        (
            f"- Gates file: `{result.spec_path}` (sha256 {result.spec_sha256[:12]}, last commit "
            f"{(result.spec_commit or 'untracked')[:12]}, {result.spec_commit_count} commit(s))"
        ),
        "",
        "## Gates",
        "",
        "| Rule | Decisions | Verdict | Measures | Offenders |",
        "|---|---|---|---|---|",
    ]
    for outcome in result.gates:
        verdict = "pass" if outcome.passed else f"fail{' (' + outcome.reason + ')' if outcome.reason else ''}"
        measures = "; ".join(f"{key} {_num(value)}" for key, value in outcome.measures.items()) or "-"
        offenders = ", ".join(outcome.offenders[:20]) or "-"
        lines.append(f"| {outcome.id} | {', '.join(outcome.decisions)} | {verdict} | {measures} | {offenders} |")
    missing = [f"- {outcome.id}: {line}" for outcome in result.gates for line in outcome.detail]
    if missing:
        lines += ["", "## Missing data", "", *missing]
    lines += ["", "## Report-only (never gates)", "", "| Reading | Run | Reference | Values |", "|---|---|---|---|"]
    for row in result.report_only:
        values = "; ".join(f"{key} {_num(value)}" for key, value in row.measures.items()) or "-"
        detail = f" ({', '.join(row.detail[:50])})" if row.detail else ""
        lines.append(f"| {row.name} | {row.run} | {row.reference or '-'} | {values}{detail} |")
    if result.notes:
        lines += ["", "## Notes", "", *[f"- {note}" for note in result.notes]]
    lines.append("")
    return "\n".join(lines)


def _write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)


def _cmd_check(args: argparse.Namespace) -> int:
    spec = load_spec(resolve_cli_path(args.spec))
    problems, _ = spec_problems(spec)
    if problems:
        for problem in problems:
            print(f"error: {problem}", file=sys.stderr)
        return EXIT_INVALID
    print(f"phase9_gate: {len(spec.gates)} gate(s) and {len(spec.runs)} fixture run(s) valid against {spec.comparison_spec}")
    return EXIT_PASS


def _cmd_evaluate(args: argparse.Namespace) -> int:
    spec_path = resolve_cli_path(args.spec)
    spec = load_spec(spec_path)
    problems, comparison = spec_problems(spec)
    if problems or comparison is None:
        for problem in problems:
            print(f"error: {problem}", file=sys.stderr)
        return EXIT_INVALID
    golden_path = resolve_cli_path(spec.golden)
    try:
        golden = load_golden(golden_path)
        manifest = FixtureManifest.model_validate(json.loads(resolve_cli_path(spec.fixture_manifest).read_text(encoding="utf-8")))
    except (OSError, ValidationError, ValueError) as exc:
        raise InputError(f"fixture golden file or manifest unreadable: {exc}") from exc
    reports_dir = resolve_cli_path(args.reports)
    runs = {name: read_run(reports_dir, name, golden=golden_path) for name in spec.fixture_run_names()}
    runs.update({name: read_run(reports_dir, name) for name in spec.main_run_names()})
    commit, count = git_history(spec_path)
    noise = NoiseConfig.model_validate_json(resolve_cli_path(spec.noise).read_text(encoding="utf-8"))
    result = evaluate_phase9(
        spec,
        runs,
        golden,
        manifest,
        noise=noise,
        reports_dir=reports_dir,
        spec_path=repo_relative(spec_path),
        spec_sha256=sha256_file(spec_path),
        spec_commit=commit,
        spec_commit_count=count,
        comparison_spec_sha256=sha256_file(resolve_cli_path(spec.comparison_spec)),
    )
    out_dir = resolve_cli_path(args.out)
    _write_text(out_dir / GATES_JSON, result.model_dump_json(indent=2) + "\n")
    _write_text(out_dir / README, render_markdown(result))
    if not result.passed:
        print("phase9_gate: FAIL", file=sys.stderr)
        for failure in result.failures:
            print(f"  {failure}", file=sys.stderr)
        return EXIT_FAIL
    print(f"phase9_gate: PASS ({len(result.gates)} gate(s))")
    return EXIT_PASS


def _main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="rag_eval.phase9_gate", description="Phase 9 pre-registered gates")
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("check")
    check.add_argument("--spec", required=True, type=Path)
    evaluate = commands.add_parser("evaluate")
    evaluate.add_argument("--spec", required=True, type=Path)
    evaluate.add_argument("--reports", required=True, type=Path)
    evaluate.add_argument("--out", required=True, type=Path)
    args = parser.parse_args(argv)
    try:
        if args.command == "check":
            return _cmd_check(args)
        return _cmd_evaluate(args)
    except (OSError, ValidationError, ValueError, InputError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_INVALID


def main(argv: list[str] | None = None) -> int:
    try:
        return _main(argv)
    except SystemExit:
        raise
    except Exception as exc:  # noqa: BLE001 - a crash must not look like a verdict
        print(f"phase9_gate: INTERNAL ERROR {type(exc).__name__}: {exc}", file=sys.stderr)
        return EXIT_INTERNAL


if __name__ == "__main__":
    raise SystemExit(main())
