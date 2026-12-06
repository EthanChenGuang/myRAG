"""Evidence reader of the registered nightly tier (Phase 5.3 D-63 to D-67).

`collect` reads downloaded rag-release-gate run artifacts and one registration file and writes a JSON record and its
Markdown twin. The record holds ids, counts, rates, hashes, reason codes and timestamps only: no question, answer,
context or document text is copied (an answer is read for one containment test and never stored), and the actor and
override reason of an override result are never read. Every run directory given is listed with its validity; a run
leaves the reading only through a registered validity code, and the runs read are the shortest series of valid runs in
created_at order that meets the registered numbers. The tool has no option that excludes or re-orders a run.
"""

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
from collections.abc import Callable, Mapping
from pathlib import Path
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError
from rag_sidecar.contracts.golden import CONVERSATIONAL
from rag_sidecar.contracts.quality_gates import AbsoluteGateResult
from rag_sidecar.contracts.release_gate import ReleaseGateResult
from rag_sidecar.contracts.report import EvalReport, ItemResult

from rag_eval.metrics import report_gate_items
from rag_eval.paths import REPO_ROOT, repo_relative, resolve_cli_path

EXIT_OK = 0
EXIT_INPUT = 2
EXIT_NOT_ENOUGH = 3

RESULT_MISSING = "result_missing"
SKIPPED_PART = "skipped_part"
HARNESS_INCOMPLETE = "harness_incomplete"
ITEM_COUNT_MISMATCH = "item_count_mismatch"
EDGE_ERRORS = "edge_errors"
RERANKER_SKIPPED = "reranker_skipped"
UNREGISTERED_INPUTS = "unregistered_inputs"
PREDATES_REGISTRATION = "predates_registration"
POPULATION_MISMATCH = "population_mismatch"
VALIDITY_CODES = (
    RESULT_MISSING,
    SKIPPED_PART,
    HARNESS_INCOMPLETE,
    ITEM_COUNT_MISMATCH,
    EDGE_ERRORS,
    RERANKER_SKIPPED,
    UNREGISTERED_INPUTS,
    PREDATES_REGISTRATION,
    POPULATION_MISMATCH,
)

REGISTRATION_KEYS = (
    "run_config_sha256",
    "golden_sha256",
    "quality_gates_sha256",
    "noise_sha256",
    "release_gate_sha256",
    "items_expected",
    "valid_runs_required",
    "distinct_commits_required",
    "rerank_skipped_max",
    "d66_item",
)
FALSE_ANSWER = "false_answer_rate"
FALSE_REFUSAL = "false_refusal_rate"
CEILING_CHECKS = (FALSE_ANSWER, FALSE_REFUSAL)
OVERALL = "overall"
LANGUAGE_SLICE = "language:"
SENTINEL_ORIGIN = "model_relevance"
LANGUAGE_PACKS = REPO_ROOT / "config" / "rag" / "language-packs.json"

NAME_PATTERN = r"^[a-z0-9][a-z0-9._-]{0,63}$"
CODE = r"^[a-z0-9_]+$"
SHA256 = r"^[a-f0-9]{64}$"
GIT_SHA = r"^[a-f0-9]{40}$"
_NAME = re.compile(NAME_PATTERN)
_GIT_SHA = re.compile(GIT_SHA)

Name = Annotated[str, Field(pattern=NAME_PATTERN)]
Code = Annotated[str, Field(pattern=CODE)]
Hash = Annotated[str, Field(pattern=SHA256)]


class InputError(Exception):
    """An input the reader cannot read under the registered rules; the command ends with EXIT_INPUT and writes nothing."""


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Registration(_Model):
    path: str
    sets: int = Field(ge=1)
    run_config_sha256: Hash
    golden_sha256: Hash
    quality_gates_sha256: Hash
    noise_sha256: Hash
    release_gate_sha256: Hash
    items_expected: int = Field(ge=0)
    valid_runs_required: int = Field(ge=1)
    distinct_commits_required: int = Field(ge=1)
    rerank_skipped_max: float = Field(ge=0, le=1)
    d66_item: Name


class CeilingCount(_Model):
    check: Code
    slice: Annotated[str, Field(pattern=r"^[a-z0-9_]+(:[A-Za-z0-9_.|-]+)*$")]
    numerator: int | None
    denominator: int | None
    limit: float | None
    result: Code


class NoAnswerCounts(_Model):
    gated: int = Field(ge=0)
    server_refused: int = Field(ge=0)
    sentinel_refused: int = Field(ge=0)
    answered: int = Field(ge=0)
    sentinel_compliance: float | None
    not_covered_label_answers: int = Field(ge=0)
    conversational_excluded: int = Field(ge=0)
    label_only_refused: int = Field(default=0, ge=0)


class AnswerableCounts(_Model):
    gated: int = Field(ge=0)
    sentinel_refused: int = Field(ge=0)
    server_refused: int = Field(ge=0)
    label_only_refused: int = Field(default=0, ge=0)
    label_only_answered: int = Field(default=0, ge=0)


class ItemOutcome(_Model):
    item_id: Name
    present: bool
    refused: bool | None = None
    refusal_origin: Code | None = None
    label_only: Literal["refused", "answered"] | None = Field(default=None, exclude_if=lambda value: value is None)


class PartOutcome(_Model):
    part: Code
    result: Code
    reason: Code | None = None


class RerankSkipped(_Model):
    value: float | None = None
    n: int | None = None


class RunHashes(_Model):
    run_config: Hash | None = None
    golden: Hash | None = None
    quality_gates: Hash | None = None
    noise: Hash | None = None
    release_gate: Hash | None = None
    effective_config: Hash | None = None
    report: Hash | None = None
    absolute: Hash | None = None


class EvidenceRun(_Model):
    name: Name
    sha: Annotated[str, Field(pattern=GIT_SHA)] | None
    created_at: str | None
    result: Code | None
    skip_reason: Code | None = None
    parts: list[PartOutcome] = Field(default_factory=list)
    valid: bool
    invalid_reasons: list[Code] = Field(default_factory=list)
    registration_sets_at_commit: int | None = None
    items: int | None = None
    edge_errors: int | None = None
    rerank_skipped: RerankSkipped = Field(default_factory=RerankSkipped)
    absolute_mode: Code | None = None
    hashes: RunHashes = Field(default_factory=RunHashes)
    ceilings: list[CeilingCount] = Field(default_factory=list)
    composition_result: Code | None = None
    no_answer: dict[Code, NoAnswerCounts] = Field(default_factory=dict)
    answerable: dict[Code, AnswerableCounts] = Field(default_factory=dict)
    false_answer_item_ids: list[Name] = Field(default_factory=list)
    d66: ItemOutcome
    refusal_reading: Literal["o1", "label_only_v1"] | None = None


class AnswerRulesRun(_Model):
    name: Name
    git_sha: Annotated[str, Field(pattern=GIT_SHA)] | None
    created_at: str | None
    run_config: Name | None
    d66: ItemOutcome


class CeilingPoint(_Model):
    run: Name
    numerator: int | None
    denominator: int | None
    result: Code


class CompliancePoint(_Model):
    run: Name
    value: float | None


class LanguageSummary(_Model):
    false_answer: list[CeilingPoint] = Field(default_factory=list)
    false_refusal: list[CeilingPoint] = Field(default_factory=list)
    runs_over_false_answer_ceiling: int = 0
    runs_over_false_refusal_ceiling: int = 0
    sentinel_compliance: list[CompliancePoint] = Field(default_factory=list)


class FalseAnswerItem(_Model):
    item_id: Name
    runs: int = Field(ge=1)


class D66Summary(_Model):
    tier_runs: int = 0
    tier_refused: int = 0
    tier_by_sentinel: int = 0
    answer_rules_runs: int = 0
    answer_rules_refused_by_sentinel: int = 0


class EvidenceSummary(_Model):
    valid_runs: int
    distinct_commits: int
    enough: bool
    read_runs: list[Name]
    not_read: list[Name]
    invalid_runs: list[Name]
    per_language: dict[Code, LanguageSummary]
    false_answer_items: list[FalseAnswerItem]
    gate_files_unchanged: bool | None
    d66: D66Summary


class NightlyEvidence(_Model):
    schema_version: int = 1
    registration: Registration
    runs: list[EvidenceRun]
    answer_rules_runs: list[AnswerRulesRun] = Field(default_factory=list)
    summary: EvidenceSummary


# registration


def _key_pattern(key: str) -> re.Pattern[str]:
    return re.compile(rf"^{re.escape(key)}: *`?([^`\s]+)`?\s*$", re.MULTILINE)


_KEY_PATTERNS = {key: _key_pattern(key) for key in REGISTRATION_KEYS}


def _registration_values(text: str) -> tuple[dict[str, str], dict[str, int]]:
    counts: dict[str, int] = {}
    values: dict[str, str] = {}
    for key, pattern in _KEY_PATTERNS.items():
        found = pattern.findall(text)
        counts[key] = len(found)
        if found:
            values[key] = found[-1]
    return values, counts


def parse_registration(text: str, path: str) -> Registration:
    values, counts = _registration_values(text)
    distinct = set(counts.values())
    if len(distinct) != 1 or 0 in distinct:
        fewest = min(counts.values())
        keys = (
            sorted(key for key, count in counts.items() if count == fewest)
            if fewest < max(counts.values())
            else []
        )
        named = ", ".join(keys or sorted(counts))
        raise InputError(
            f"registration {path}: the fixed keys do not occur equally often ({named}); an amendment appends a full set "
            "of the ten lines or none"
        )
    try:
        return Registration(path=path, sets=distinct.pop(), **values)
    except ValidationError as exc:
        fields = sorted(
            {str(error["loc"][0]) for error in exc.errors() if error.get("loc")}
        )
        raise InputError(
            f"registration {path}: invalid value for {', '.join(fields)}"
        ) from None


def _sets_at_commit(text: str | None) -> tuple[int, dict[str, str]]:
    if text is None:
        return 0, {}
    values, counts = _registration_values(text)
    distinct = set(counts.values())
    if len(distinct) != 1 or 0 in distinct:
        return 0, {}
    return distinct.pop(), values


def registration_text_at_commit(
    sha: str, relative_path: str, repo_root: Path = REPO_ROOT
) -> str | None:
    """The registration file at a run's own commit; None when the commit has no such file. Never fetches."""

    def git(*args: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            ["git", *args], cwd=repo_root, capture_output=True, text=True, check=False
        )

    if (
        not _GIT_SHA.match(sha)
        or git("cat-file", "-e", f"{sha}^{{commit}}").returncode != 0
    ):
        raise InputError(f"commit {sha[:12]} is not in the local repository")
    shown = git("show", f"{sha}:{relative_path}")
    return shown.stdout if shown.returncode == 0 else None


# reading


def _read_json(path: Path) -> object | None:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def _read_model(path: Path, model: type[BaseModel]) -> BaseModel | None:
    try:
        return model.model_validate_json(path.read_bytes())
    except (OSError, ValueError, ValidationError):
        return None


def _read_traces(path: Path) -> dict[str, dict] | None:
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return None
    traces: dict[str, dict] = {}
    for line in lines:
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except ValueError:
            return None
        if not isinstance(row, dict):
            return None
        item_id = row.get("item_id")
        if isinstance(item_id, str):
            traces[item_id] = {
                "refused": row.get("refused")
                if isinstance(row.get("refused"), bool)
                else None,
                "refusal_origin": row.get("refusal_origin")
                if isinstance(row.get("refusal_origin"), str)
                else None,
                "answer": row.get("answer")
                if isinstance(row.get("answer"), str)
                else None,
            }
    return traces


def _not_covered_labels() -> dict[str, str]:
    data = _read_json(LANGUAGE_PACKS)
    labels: dict[str, str] = {}
    for pack in (data or {}).get("packs", []) if isinstance(data, dict) else []:
        label = ((pack.get("texts") or {}).get("labels") or {}).get("not_covered")
        if isinstance(pack.get("code"), str) and isinstance(label, str) and label:
            labels[pack["code"]] = label
    return labels


def split_population(
    members: list[ItemResult],
) -> tuple[list[ItemResult], list[ItemResult], list[ItemResult]]:
    """(no_answer, answerable, conversational) with the predicate of metrics._slice behind the two ceiling denominators."""
    no_answer = [
        r for r in members if not r.answerable and r.expected_behavior != CONVERSATIONAL
    ]
    answerable = [r for r in members if r.answerable]
    conversational = [
        r for r in members if not r.answerable and r.expected_behavior == CONVERSATIONAL
    ]
    return no_answer, answerable, conversational


def _origin(traces: Mapping[str, dict], item_id: str) -> str | None:
    return (traces.get(item_id) or {}).get("refusal_origin")


def _language_counts(
    members: list[ItemResult], traces: Mapping[str, dict], labels: Mapping[str, str]
) -> tuple[dict[str, NoAnswerCounts], dict[str, AnswerableCounts], list[str]]:
    no_answer_all, answerable_all, conversational_all = split_population(members)
    languages = sorted({r.language for r in members})
    no_answer: dict[str, NoAnswerCounts] = {}
    answerable: dict[str, AnswerableCounts] = {}
    false_answers: list[str] = []
    for lang in languages:
        na = [r for r in no_answer_all if r.language == lang]
        label_only = sum(1 for r in na if r.refused and r.label_only == "refused")
        sentinel = sum(
            1
            for r in na
            if r.refused and r.label_only != "refused" and _origin(traces, r.item_id) == SENTINEL_ORIGIN
        )
        server = sum(1 for r in na if r.refused) - sentinel - label_only
        answered = [r for r in na if not r.refused]
        label = labels.get(lang)
        labelled = sum(
            1
            for r in answered
            if label and label in ((traces.get(r.item_id) or {}).get("answer") or "")
        )
        denominator = sentinel + label_only + len(answered)
        no_answer[lang] = NoAnswerCounts(
            gated=len(na),
            server_refused=server,
            sentinel_refused=sentinel,
            answered=len(answered),
            sentinel_compliance=sentinel / denominator if denominator else None,
            not_covered_label_answers=labelled,
            conversational_excluded=sum(
                1 for r in conversational_all if r.language == lang
            ),
            label_only_refused=label_only,
        )
        false_answers += [r.item_id for r in answered]
        ans = [r for r in answerable_all if r.language == lang]
        a_label_only = sum(1 for r in ans if r.refused and r.label_only == "refused")
        a_sentinel = sum(
            1
            for r in ans
            if r.refused and r.label_only != "refused" and _origin(traces, r.item_id) == SENTINEL_ORIGIN
        )
        answerable[lang] = AnswerableCounts(
            gated=len(ans),
            sentinel_refused=a_sentinel,
            server_refused=sum(1 for r in ans if r.refused) - a_sentinel - a_label_only,
            label_only_refused=a_label_only,
            label_only_answered=sum(1 for r in ans if not r.refused and r.label_only == "answered"),
        )
    return no_answer, answerable, sorted(false_answers)


def _composition(absolute: AbsoluteGateResult) -> str:
    results = {lang.result for lang in absolute.composition.languages}
    if "failed" in results or absolute.composition.missing_required_kinds:
        return "failed"
    for result in ("warning", "insufficient_n"):
        if result in results:
            return result
    return "passed"


def _population_matches(
    ceilings: list[CeilingCount],
    no_answer: Mapping[str, NoAnswerCounts],
    answerable: Mapping[str, AnswerableCounts],
) -> bool:
    rows = {(row.check, row.slice): row for row in ceilings}
    languages = set(no_answer) | {
        name[len(LANGUAGE_SLICE) :]
        for _, name in rows
        if name.startswith(LANGUAGE_SLICE)
    }
    empty_na = NoAnswerCounts(
        gated=0, server_refused=0, sentinel_refused=0, answered=0, sentinel_compliance=None,
        not_covered_label_answers=0, conversational_excluded=0,
    )  # fmt: skip
    empty_a = AnswerableCounts(gated=0, sentinel_refused=0, server_refused=0)

    def pairs(
        na: list[NoAnswerCounts], ans: list[AnswerableCounts]
    ) -> dict[str, tuple[int, int]]:
        return {
            FALSE_ANSWER: (sum(c.gated for c in na), sum(c.answered for c in na)),
            FALSE_REFUSAL: (
                sum(c.gated for c in ans),
                sum(c.sentinel_refused + c.server_refused + c.label_only_refused for c in ans),
            ),
        }

    slices = {
        f"{LANGUAGE_SLICE}{lang}": pairs(
            [no_answer.get(lang, empty_na)], [answerable.get(lang, empty_a)]
        )
        for lang in languages
    }
    slices[OVERALL] = pairs(list(no_answer.values()), list(answerable.values()))
    for name, checks in slices.items():
        for check, (denominator, numerator) in checks.items():
            row = rows.get((check, name))
            if row is None:
                if denominator == 0 and numerator == 0:
                    continue
                return False
            if (row.denominator or 0) != denominator or (
                row.numerator or 0
            ) != numerator:
                return False
    return True


TextAtCommit = Callable[[str, str], str | None]


def _missing_result_run(name: str, directory: Path, d66_item: str) -> EvidenceRun:
    run_json = _read_json(directory / "nightly" / "run.json")
    sha = created = None
    if isinstance(run_json, dict):
        if isinstance(run_json.get("git_sha"), str) and _GIT_SHA.match(
            run_json["git_sha"]
        ):
            sha = run_json["git_sha"]
        if isinstance(run_json.get("created_at"), str):
            created = run_json["created_at"]
    return EvidenceRun(
        name=name,
        sha=sha,
        created_at=created,
        result=None,
        valid=False,
        invalid_reasons=[RESULT_MISSING],
        d66=ItemOutcome(item_id=d66_item, present=False),
    )


def read_run(
    name: str,
    directory: Path,
    registration: Registration,
    labels: Mapping[str, str],
    text_at_commit: TextAtCommit,
) -> EvidenceRun:
    result = _read_model(directory / "release-gate.json", ReleaseGateResult)
    if result is None:
        return _missing_result_run(name, directory, registration.d66_item)
    assert isinstance(result, ReleaseGateResult)
    nightly = directory / "nightly"
    run_json = _read_json(nightly / "run.json")
    run_json = run_json if isinstance(run_json, dict) else None
    report = _read_model(nightly / "report.json", EvalReport)
    traces = _read_traces(nightly / "traces.jsonl")
    absolute = _read_model(nightly / "absolute.json", AbsoluteGateResult)
    codes: list[str] = []

    if any(part.result == "skipped" for part in result.parts):
        codes.append(SKIPPED_PART)
    if run_json is None or report is None or traces is None or absolute is None:
        codes.append(HARNESS_INCOMPLETE)

    gate = result.gate_file_hashes
    hashes = RunHashes(
        run_config=result.report_hashes.get("run_config"),
        golden=run_json.get("golden_sha256")
        if run_json
        and isinstance(run_json.get("golden_sha256"), str)
        and re.match(SHA256, run_json["golden_sha256"])
        else None,
        quality_gates=gate.get("quality_gates"),
        noise=gate.get("noise"),
        release_gate=gate.get("release_gate"),
        effective_config=result.report_hashes.get("effective_config"),
        report=result.report_hashes.get("report"),
        absolute=result.report_hashes.get("absolute"),
    )
    unregistered = (
        hashes.run_config != registration.run_config_sha256
        or hashes.quality_gates != registration.quality_gates_sha256
        or hashes.noise != registration.noise_sha256
        or hashes.release_gate != registration.release_gate_sha256
        or (run_json is not None and hashes.golden != registration.golden_sha256)
    )

    items = edge_errors = None
    if run_json is not None:
        items = (
            run_json.get("item_count")
            if isinstance(run_json.get("item_count"), int)
            else None
        )
        edge_errors = (
            run_json.get("edge_errors")
            if isinstance(run_json.get("edge_errors"), int)
            else None
        )
        if items != registration.items_expected:
            codes.append(ITEM_COUNT_MISMATCH)
        if edge_errors is None or edge_errors > 0:
            codes.append(EDGE_ERRORS)

    rerank = RerankSkipped()
    if report is not None:
        assert isinstance(report, EvalReport)
        metric = report.rerank_skipped_rate
        if metric is not None:
            rerank = RerankSkipped(value=metric.value, n=metric.n)
        if (
            metric is None
            or metric.n <= 0
            or metric.value is None
            or metric.value > registration.rerank_skipped_max
        ):
            codes.append(RERANKER_SKIPPED)

    if unregistered:
        codes.append(UNREGISTERED_INPUTS)

    sets_at_commit, values_at_commit = _sets_at_commit(
        text_at_commit(result.sha, registration.path)
    )
    in_force = {key: str(getattr(registration, key)) for key in REGISTRATION_KEYS}
    same_set = sets_at_commit == registration.sets and all(
        _same_value(values_at_commit.get(key), in_force[key])
        for key in REGISTRATION_KEYS
    )
    if not same_set:
        codes.append(PREDATES_REGISTRATION)

    ceilings: list[CeilingCount] = []
    no_answer: dict[str, NoAnswerCounts] = {}
    answerable: dict[str, AnswerableCounts] = {}
    false_answers: list[str] = []
    composition = None
    mode = None
    d66 = ItemOutcome(item_id=registration.d66_item, present=False)
    if absolute is not None:
        assert isinstance(absolute, AbsoluteGateResult)
        mode = absolute.mode
        composition = _composition(absolute)
    if (
        run_json is not None
        and report is not None
        and traces is not None
        and absolute is not None
    ):
        assert isinstance(report, EvalReport) and isinstance(
            absolute, AbsoluteGateResult
        )
        ceilings = [
            CeilingCount(
                check=row.check,
                slice=row.slice,
                numerator=row.numerator,
                denominator=row.denominator,
                limit=row.limit,
                result=row.result,
            )
            for row in absolute.checks
            if row.check in CEILING_CHECKS
        ]
        members = report_gate_items(
            list(report.items), report.golden_filter.gate_split, report.gate_population
        )
        no_answer, answerable, false_answers = _language_counts(members, traces, labels)
        if not _population_matches(ceilings, no_answer, answerable):
            codes.append(POPULATION_MISMATCH)
        tracked = next(
            (r for r in report.items if r.item_id == registration.d66_item), None
        )
        if tracked is not None:
            d66 = ItemOutcome(
                item_id=registration.d66_item,
                present=True,
                refused=tracked.refused,
                refusal_origin=_origin(traces, tracked.item_id)
                if tracked.refused
                else None,
                label_only=tracked.label_only,
            )

    ordered = [code for code in VALIDITY_CODES if code in codes]
    return EvidenceRun(
        name=name,
        sha=result.sha,
        created_at=result.created_at,
        result=result.result,
        skip_reason=result.skip_reason,
        parts=[
            PartOutcome(part=p.part, result=p.result, reason=p.reason)
            for p in result.parts
        ],
        valid=not ordered,
        invalid_reasons=ordered,
        registration_sets_at_commit=sets_at_commit,
        items=items,
        edge_errors=edge_errors,
        rerank_skipped=rerank,
        absolute_mode=mode,
        hashes=hashes,
        ceilings=ceilings,
        composition_result=composition,
        no_answer=no_answer,
        answerable=answerable,
        false_answer_item_ids=false_answers,
        d66=d66,
        refusal_reading=report.refusal_reading if isinstance(report, EvalReport) else None,
    )


def _same_value(at_commit: str | None, in_force: str) -> bool:
    if at_commit is None:
        return False
    if at_commit == in_force:
        return True
    try:
        return float(at_commit) == float(in_force)
    except ValueError:
        return False


def read_answer_rules(name: str, directory: Path, d66_item: str) -> AnswerRulesRun:
    run_json = _read_json(directory / "run.json")
    run_json = run_json if isinstance(run_json, dict) else {}
    traces = _read_traces(directory / "traces.jsonl") or {}
    sha = run_json.get("git_sha") if isinstance(run_json.get("git_sha"), str) else None
    config = run_json.get("run_config")
    config_name = (
        config.get("name")
        if isinstance(config, dict) and isinstance(config.get("name"), str)
        else None
    )
    trace = traces.get(d66_item)
    d66 = ItemOutcome(item_id=d66_item, present=False)
    if trace is not None:
        refused = trace.get("refused")
        d66 = ItemOutcome(
            item_id=d66_item,
            present=True,
            refused=refused,
            refusal_origin=trace.get("refusal_origin") if refused else None,
        )
    return AnswerRulesRun(
        name=name,
        git_sha=sha if sha and _GIT_SHA.match(sha) else None,
        created_at=run_json.get("created_at")
        if isinstance(run_json.get("created_at"), str)
        else None,
        run_config=config_name if config_name and _NAME.match(config_name) else None,
        d66=d66,
    )


# summary


def _order_key(run: EvidenceRun) -> tuple[int, str, str]:
    return (0 if run.created_at else 1, run.created_at or "", run.name)


def summarize(
    runs: list[EvidenceRun],
    registration: Registration,
    answer_rules: list[AnswerRulesRun],
) -> EvidenceSummary:
    valid = sorted((run for run in runs if run.valid), key=_order_key)
    read: list[EvidenceRun] = []
    commits: set[str] = set()
    enough = False
    for run in valid:
        read.append(run)
        commits.add(run.sha or "")
        if (
            len(read) >= registration.valid_runs_required
            and len(commits) >= registration.distinct_commits_required
        ):
            enough = True
            break
    not_read = [run.name for run in valid[len(read) :]]

    per_language: dict[str, dict] = {}
    false_items: dict[str, int] = {}
    for run in read:
        for row in run.ceilings:
            if not row.slice.startswith(LANGUAGE_SLICE):
                continue
            lang = row.slice[len(LANGUAGE_SLICE) :]
            entry = per_language.setdefault(
                lang,
                {"false_answer": [], "false_refusal": [], "sentinel_compliance": []},
            )
            key = "false_answer" if row.check == FALSE_ANSWER else "false_refusal"
            entry[key].append(
                CeilingPoint(
                    run=run.name,
                    numerator=row.numerator,
                    denominator=row.denominator,
                    result=row.result,
                )
            )
        for lang, counts in run.no_answer.items():
            entry = per_language.setdefault(
                lang,
                {"false_answer": [], "false_refusal": [], "sentinel_compliance": []},
            )
            entry["sentinel_compliance"].append(
                CompliancePoint(run=run.name, value=counts.sentinel_compliance)
            )
        for item_id in run.false_answer_item_ids:
            false_items[item_id] = false_items.get(item_id, 0) + 1
    languages = {
        lang: LanguageSummary(
            false_answer=entry["false_answer"],
            false_refusal=entry["false_refusal"],
            runs_over_false_answer_ceiling=sum(
                1 for p in entry["false_answer"] if p.result == "failed"
            ),
            runs_over_false_refusal_ceiling=sum(
                1 for p in entry["false_refusal"] if p.result == "failed"
            ),
            sentinel_compliance=entry["sentinel_compliance"],
        )
        for lang, entry in sorted(per_language.items())
    }
    registered = (
        registration.quality_gates_sha256,
        registration.noise_sha256,
        registration.release_gate_sha256,
    )
    unchanged = (
        all(
            (r.hashes.quality_gates, r.hashes.noise, r.hashes.release_gate)
            == registered
            for r in read
        )
        if read
        else None
    )
    tier = [r.d66 for r in read if r.d66.present]
    rules = [r.d66 for r in answer_rules if r.d66.present]
    return EvidenceSummary(
        valid_runs=len(valid),
        distinct_commits=len({run.sha for run in valid}),
        enough=enough,
        read_runs=[run.name for run in read],
        not_read=not_read,
        invalid_runs=sorted(run.name for run in runs if not run.valid),
        per_language=languages,
        false_answer_items=[
            FalseAnswerItem(item_id=k, runs=v) for k, v in sorted(false_items.items())
        ],
        gate_files_unchanged=unchanged,
        d66=D66Summary(
            tier_runs=len(tier),
            tier_refused=sum(1 for d in tier if d.refused),
            tier_by_sentinel=sum(
                1 for d in tier if d.refused and d.refusal_origin == SENTINEL_ORIGIN
            ),
            answer_rules_runs=len(rules),
            answer_rules_refused_by_sentinel=sum(
                1 for d in rules if d.refused and d.refusal_origin == SENTINEL_ORIGIN
            ),
        ),
    )


# output


def _fmt(value: object) -> str:
    if value is None:
        return "-"
    if isinstance(value, float):
        return f"{value:.3f}"
    return str(value)


def render_markdown(evidence: NightlyEvidence) -> str:
    reg = evidence.registration
    lines = [
        "# Nightly tier evidence",
        "",
        f"Registration `{reg.path}`, {reg.sets} set(s) in the file. Counts, ids and codes only.",
        "",
        "## Validity",
        "",
        "| Run | Commit | Created | Valid | Codes |",
        "|-----|--------|---------|-------|-------|",
    ]
    for run in evidence.runs:
        lines.append(
            f"| {run.name} | {(run.sha or '-')[:12]} | {_fmt(run.created_at)} | {'valid' if run.valid else 'invalid'} | "
            f"{', '.join(run.invalid_reasons) or '-'} |"
        )
    summary = evidence.summary
    lines += [
        "",
        (
            f"Valid runs {summary.valid_runs} on {summary.distinct_commits} commit(s); "
            f"enough: {str(summary.enough).lower()}; read: {', '.join(summary.read_runs) or '-'}; "
            f"not read: {', '.join(summary.not_read) or '-'}."
        ),
        "",
        "## Per run and language",
        "",
        (
            "| Run | Language | False answer n/d | False refusal n/d | No-answer gated | Server refused "
            "| Sentinel refused | Label-only refused | Answered | Sentinel compliance | Not-covered label "
            "| Conversational excluded | Label-only on answerable |"
        ),
        "|" + "---|" * 13,
    ]
    for run in evidence.runs:
        rows = {(c.check, c.slice): c for c in run.ceilings}
        for lang, na in sorted(run.no_answer.items()):
            fa = rows.get((FALSE_ANSWER, f"{LANGUAGE_SLICE}{lang}"))
            fr = rows.get((FALSE_REFUSAL, f"{LANGUAGE_SLICE}{lang}"))
            lines.append(
                f"| {run.name} | {lang} | {_fmt(fa.numerator if fa else None)}/{_fmt(fa.denominator if fa else None)} | "
                f"{_fmt(fr.numerator if fr else None)}/{_fmt(fr.denominator if fr else None)} | {na.gated} | "
                f"{na.server_refused} | {na.sentinel_refused} | {na.label_only_refused} | {na.answered} | "
                f"{_fmt(na.sentinel_compliance)} | {na.not_covered_label_answers} | {na.conversational_excluded} | "
                f"{run.answerable[lang].label_only_answered if lang in run.answerable else 0} |"
            )
    lines += ["", "## False-answer items (runs read)", ""]
    lines += [
        f"- `{item.item_id}`: {item.runs} run(s)" for item in summary.false_answer_items
    ] or ["- none"]
    lines += [
        "",
        f"## Tracked item `{reg.d66_item}` (D-66)",
        "",
        "| Source | Run | Present | Refused | Origin |",
        "|--------|-----|---------|---------|--------|",
    ]
    for run in evidence.runs:
        d = run.d66
        lines.append(
            f"| tier | {run.name} | {str(d.present).lower()} | {_fmt(d.refused)} | {_fmt(d.refusal_origin)} |"
        )
    for run in evidence.answer_rules_runs:
        d = run.d66
        lines.append(
            f"| answer-rules | {run.name} | {str(d.present).lower()} | {_fmt(d.refused)} | {_fmt(d.refusal_origin)} |"
        )
    return "\n".join(lines) + "\n"


def _write_atomic(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            handle.write(text)
        os.replace(tmp, path)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise


def _pairs(values: list[str] | None, flag: str) -> list[tuple[str, Path]]:
    pairs: list[tuple[str, Path]] = []
    seen: set[str] = set()
    for value in values or []:
        name, sep, raw = value.partition("=")
        if not sep or not raw or not _NAME.match(name):
            raise InputError(
                f"{flag} {value!r}: expected <name>=<dir> with a name matching {NAME_PATTERN}"
            )
        if name in seen:
            raise InputError(f"{flag} name {name} is given twice")
        seen.add(name)
        directory = resolve_cli_path(raw)
        if not directory.is_dir():
            raise InputError(f"{flag} {name}: {raw} is not a directory")
        pairs.append((name, directory))
    return pairs


def collect(
    registration_path: Path,
    runs: list[tuple[str, Path]],
    answer_rules: list[tuple[str, Path]],
    text_at_commit: TextAtCommit | None = None,
) -> NightlyEvidence:
    try:
        text = registration_path.read_text(encoding="utf-8")
    except OSError:
        raise InputError(
            f"cannot read the registration file {registration_path}"
        ) from None
    registration = parse_registration(text, repo_relative(registration_path))
    labels = _not_covered_labels()
    lookup = text_at_commit or (lambda sha, rel: registration_text_at_commit(sha, rel))
    evidence_runs = [
        read_run(name, directory, registration, labels, lookup)
        for name, directory in runs
    ]
    evidence_runs.sort(key=_order_key)
    rules = [
        read_answer_rules(name, directory, registration.d66_item)
        for name, directory in answer_rules
    ]
    return NightlyEvidence(
        registration=registration,
        runs=evidence_runs,
        answer_rules_runs=rules,
        summary=summarize(evidence_runs, registration, rules),
    )


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m rag_eval.nightly_evidence", description=__doc__.splitlines()[0]
    )
    sub = parser.add_subparsers(dest="command", required=True)
    cmd = sub.add_parser(
        "collect", help="read downloaded tier runs into a counts-only evidence record"
    )
    cmd.add_argument(
        "--registration",
        required=True,
        help="registration file holding the ten fixed lines",
    )
    cmd.add_argument(
        "--run",
        action="append",
        required=True,
        help="<name>=<dir> of one extracted rag-release-gate artifact",
    )
    cmd.add_argument(
        "--answer-rules",
        action="append",
        help="<name>=<dir> of one extracted eval-nightly-p52 artifact",
    )
    cmd.add_argument("--out", required=True, help="JSON record to write")
    cmd.add_argument("--markdown", help="Markdown twin to write")
    cmd.add_argument(
        "--check-enough",
        action="store_true",
        help="exit 3 while the registered series is not complete",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = _parser().parse_args(argv)
    try:
        runs = _pairs(args.run, "--run")
        rules = _pairs(args.answer_rules, "--answer-rules")
        evidence = collect(
            resolve_cli_path(args.registration), runs, rules, _text_at_commit_hook()
        )
    except InputError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_INPUT
    _write_atomic(
        resolve_cli_path(args.out),
        json.dumps(evidence.model_dump(mode="json"), indent=2, sort_keys=True) + "\n",
    )
    if args.markdown:
        _write_atomic(resolve_cli_path(args.markdown), render_markdown(evidence))
    for run in evidence.runs:
        status = "valid" if run.valid else "invalid " + ",".join(run.invalid_reasons)
        print(f"[Nightly Evidence] {run.name} {(run.sha or '-')[:12]} {status}")
    if args.check_enough and not evidence.summary.enough:
        return EXIT_NOT_ENOUGH
    return EXIT_OK


def _text_at_commit_hook() -> TextAtCommit:
    return lambda sha, rel: registration_text_at_commit(sha, rel)


if __name__ == "__main__":
    sys.exit(main())
