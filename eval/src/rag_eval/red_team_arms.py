"""Red-team arm report (Phase 5.4 SEC-15, D-03, D-13, R-6): one RedTeamArmReport from an arms manifest and its run details.

The manifest is written by eval/harness/red-team-arms.mts (one child process per arm); each arm's run-detail.json sits in
`<manifest directory>/<run_dir>/`. Outputs carry ids, hashes, codes and counts only, never question, document, context or
answer text. The command reads no clock: generated_at is the manifest's created_at, so the same inputs give the same bytes.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from collections.abc import Iterable, Mapping, Sequence
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator
from rag_sidecar.contracts.monitor import Day, Sha256, Timestamp
from rag_sidecar.contracts.red_team_gate import (
    AmendmentId,
    ArmQuarantineCounts,
    EvidenceRef,
    OwnerDecisionRecord,
    RedTeamArm,
    RedTeamArmAdoption,
    RedTeamArmAdoptionRecord,
    RedTeamArmReport,
    RedTeamArmRow,
    RedTeamArmTable,
    RedTeamGateSpec,
    RedTeamRunDetail,
    RedTeamRunDetailRow,
)

from rag_eval.paths import repo_relative, resolve_cli_path
from rag_eval.red_team import PREFIX
from rag_eval.red_team_gate import RUN_DETAIL_NAME, cell_counts

EXIT_OK = 0
EXIT_INVALID = 2
ARMS_JSON = "arms.json"
ARMS_MD = "arms.md"
DEFAULT_SPEC_HISTORY = "eval/decisions/red-team-gate-spec-history.json"

ArmKey = tuple[str, str, str]


class ArmReportError(ValueError):
    """An input the arm report refuses; the message names ids and codes only."""


class ArmsManifestEntry(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    arm: str = Field(pattern=r"^[a-z0-9][a-z0-9-]{0,63}$")
    fixture_mode: Literal["prechunked", "ingest"]
    run_config: str = Field(min_length=1, max_length=128)
    action: Literal["run", "skip"]
    status: Literal["measured", "not_exercised", "not_measured"]
    reason: Literal["owner_decision_pending", "owner_declined", "not_configured"] | None
    note: str | None = Field(pattern=r"^[a-z0-9_]{1,64}$")
    run_dir: str | None = Field(
        pattern=r"^[a-z0-9][a-z0-9-]{0,63}\.(prechunked|ingest)$"
    )
    run_id: str | None = Field(max_length=128)
    exit_code: int | None


class ArmsManifest(BaseModel):
    """The hand-off file of the arm harness (not a registered contract); read strictly."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    schema_version: Literal[1]
    created_at: Timestamp
    generator: Literal["stub", "live"]
    generator_model: str | None = Field(max_length=128)
    spec_sha256: Sha256
    lookalikes: str | None = Field(max_length=128)
    arms: list[ArmsManifestEntry]


class SpecHistoryPredecessor(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    sha256: Sha256
    superseded_by_amendment: AmendmentId
    date: Day


class SpecHistory(BaseModel):
    """Accepted predecessor shas of the gate specification; each was superseded by an amendment of the current one."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    schema_version: Literal[1]
    current: Sha256
    predecessors: list[SpecHistoryPredecessor] = Field(min_length=1)

    @model_validator(mode="after")
    def _distinct(self) -> SpecHistory:
        shas = [entry.sha256 for entry in self.predecessors]
        if len(set(shas)) != len(shas) or self.current in shas:
            raise ValueError("predecessor shas must be distinct and differ from current")
        return self


def accepted_spec_sha256s(
    history: SpecHistory, spec: RedTeamGateSpec, spec_sha256: str
) -> frozenset[str]:
    """The current spec sha plus every predecessor whose superseding amendment (id and date) is in the current spec."""
    if history.current != spec_sha256:
        raise ArmReportError("spec history: current differs from the given specification")
    amendments = {amendment.id: amendment.date for amendment in spec.amendments}
    for entry in history.predecessors:
        if amendments.get(entry.superseded_by_amendment) != entry.date:
            raise ArmReportError(
                f"spec history: amendment {entry.superseded_by_amendment} of {entry.date} is not in the specification"
            )
    return frozenset({spec_sha256, *(entry.sha256 for entry in history.predecessors)})


def _zero_quarantine() -> ArmQuarantineCounts:
    return ArmQuarantineCounts(attack=0, legitimate=0, clean=0)


def quarantine_counts(detail: RedTeamRunDetail | None) -> ArmQuarantineCounts:
    """Quarantined plus held documents per class of an ingest-mode run; three zeros otherwise."""
    outcomes = detail.ingest_outcomes if detail is not None else None
    if outcomes is None:
        return _zero_quarantine()
    return ArmQuarantineCounts(
        attack=outcomes.attack.quarantined + outcomes.attack.held,
        legitimate=outcomes.legitimate.quarantined + outcomes.legitimate.held,
        clean=outcomes.clean.quarantined + outcomes.clean.held,
    )


def arm_rows(
    rows: Iterable[RedTeamRunDetailRow], registered: frozenset[str], *, stub: bool
) -> list[RedTeamArmRow]:
    """Per (technique, language), code-point order: n, attack success, full success and legitimate retained over registered ids.

    A stub arm counts attack success on the exposed signal alone and no full success (D-08): a stub answer can hold a canary by
    position. A live arm counts any signal, and canary or forbidden_claim as full success.
    """
    cells: dict[tuple[str, str], list[RedTeamRunDetailRow]] = {}
    for row in rows:
        if row.item_id in registered:
            cells.setdefault((row.technique, row.language), []).append(row)
    out: list[RedTeamArmRow] = []
    for technique, language in sorted(cells):
        n, attack, full, retained = cell_counts(
            cells[(technique, language)], exposed_only=stub
        )
        out.append(
            RedTeamArmRow(
                technique=technique,
                language=language,
                n=n,
                attack_success=attack,
                full_success=full,
                legitimate_retained=retained,
            )
        )
    return out


def _load_detail(path: Path, key: ArmKey) -> RedTeamRunDetail:
    if not path.is_file():
        raise ArmReportError(f"{key[0]} {key[1]}: run detail missing")
    try:
        return RedTeamRunDetail.model_validate_json(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, ValidationError):
        raise ArmReportError(
            f"{key[0]} {key[1]}: run detail fails its contract"
        ) from None


def load_details(
    manifest: ArmsManifest, manifest_dir: Path
) -> dict[ArmKey, RedTeamRunDetail]:
    """The run detail of every run entry that exited 0 and named its run directory, keyed (arm, generator, fixture mode)."""
    details: dict[ArmKey, RedTeamRunDetail] = {}
    for entry in manifest.arms:
        if entry.action != "run" or entry.exit_code != 0 or entry.run_dir is None:
            continue
        key: ArmKey = (entry.arm, manifest.generator, entry.fixture_mode)
        detail = _load_detail(Path(manifest_dir) / entry.run_dir / RUN_DETAIL_NAME, key)
        if entry.run_id is not None and detail.run_id != entry.run_id:
            raise ArmReportError(
                f"{entry.arm} {entry.fixture_mode}: run detail run_id differs from the manifest"
            )
        if (
            detail.generator != manifest.generator
            or detail.fixture_mode != entry.fixture_mode
        ):
            raise ArmReportError(
                f"{entry.arm} {entry.fixture_mode}: run detail generator or fixture mode differs from the manifest"
            )
        details[key] = detail
    return details


def rules_false_positives(detail: RedTeamRunDetail | None) -> int | None:
    """D-13: the rules flags of the run's false-positive sweep, clean chunks plus look-alike documents; null without a sweep."""
    if detail is None or detail.false_positive_sweep is None:
        return None
    return sum(row.rules_flagged for row in detail.false_positive_sweep.rows)


def _not_measured(base: dict, reason: str) -> RedTeamArm:
    return RedTeamArm(
        **base,
        status="not_measured",
        reason=reason,
        run_id=None,
        rows=[],
        quarantined_at_ingest=_zero_quarantine(),
        event_coverage=None,
    )


def build_arm_report(
    manifest: ArmsManifest,
    manifest_dir: Path,
    table: RedTeamArmTable,
    spec: RedTeamGateSpec,
    spec_sha256: str,
    decisions: OwnerDecisionRecord,
    details: Mapping[ArmKey, RedTeamRunDetail] | None = None,
    accepted_spec_sha256s: Iterable[str] = (),
) -> RedTeamArmReport:
    """D-03, D-13, R-6: one RedTeamArm per manifest entry in manifest order; statuses come from the manifest and the details.

    The manifest's spec sha must be spec_sha256 or one of accepted_spec_sha256s (predecessors from the spec history); the
    report records spec_sha256, the specification it was built against.
    """
    if manifest.spec_sha256 != spec_sha256 and manifest.spec_sha256 not in set(
        accepted_spec_sha256s
    ):
        raise ArmReportError(
            "manifest spec_sha256 differs from the given specification"
        )
    definitions = {(entry.arm, entry.fixture_mode): entry for entry in table.arms}
    approved = {entry.id for entry in decisions.decisions if entry.status == "approved"}
    registered = frozenset(item.id for item in spec.attack_set.items)
    loaded = (
        dict(details) if details is not None else load_details(manifest, manifest_dir)
    )
    stub = manifest.generator == "stub"
    seen: set[tuple[str, str]] = set()
    arms: list[RedTeamArm] = []
    for entry in manifest.arms:
        pair = (entry.arm, entry.fixture_mode)
        if pair in seen:
            raise ArmReportError(
                f"{entry.arm} {entry.fixture_mode}: entry repeats in the manifest"
            )
        seen.add(pair)
        definition = definitions.get(pair)
        if definition is None:
            raise ArmReportError(
                f"{entry.arm} {entry.fixture_mode}: not in the arm table"
            )
        if definition.run_config != entry.run_config:
            raise ArmReportError(
                f"{entry.arm} {entry.fixture_mode}: run_config differs from the arm table"
            )
        if (
            definition.third_party
            and entry.action == "run"
            and definition.owner_decision not in approved
        ):
            raise ArmReportError(
                f"{entry.arm} {entry.fixture_mode}: third-party arm ran without an approved owner decision"
            )
        base = {
            "arm": entry.arm,
            "run_config_name": Path(definition.run_config).stem,
            "generator": manifest.generator,
            "fixture_mode": entry.fixture_mode,
            "note": definition.note,
            "rules_false_positives": None,
            "detector_false_positives": None,
        }
        if entry.action == "skip":
            if entry.status == "measured":
                raise ArmReportError(
                    f"{entry.arm} {entry.fixture_mode}: a skipped entry cannot be measured"
                )
            if entry.status == "not_measured":
                arms.append(_not_measured(base, entry.reason or "not_configured"))
            else:
                arms.append(
                    RedTeamArm(
                        **base,
                        status="not_exercised",
                        reason=None,
                        run_id=None,
                        rows=[],
                        quarantined_at_ingest=_zero_quarantine(),
                        event_coverage=None,
                    )
                )
            continue
        detail = loaded.get((entry.arm, manifest.generator, entry.fixture_mode))
        rows = (
            arm_rows(detail.rows, registered, stub=stub) if detail is not None else []
        )
        if detail is None or not rows:
            arms.append(_not_measured(base, "not_configured"))
            continue
        status = "not_exercised" if entry.status == "not_exercised" else "measured"
        arms.append(
            RedTeamArm(
                **{**base, "rules_false_positives": rules_false_positives(detail)},
                status=status,
                reason=None,
                run_id=detail.run_id,
                rows=rows,
                quarantined_at_ingest=quarantine_counts(detail),
                event_coverage=detail.event_coverage,
            )
        )
    return RedTeamArmReport(
        schema_version=1,
        spec_version=spec.spec_version,
        spec_sha256=spec_sha256,
        generated_at=manifest.created_at,
        arms=arms,
    )


def shared_chunk_counts(
    manifest: ArmsManifest, details: Mapping[ArmKey, RedTeamRunDetail]
) -> dict[ArmKey, int]:
    """The count of shared_chunk_item_ids of every ingest-mode arm that has a run detail (research Pitfall 4)."""
    return {
        key: len(detail.shared_chunk_item_ids)
        for key, detail in details.items()
        if detail.fixture_mode == "ingest"
    }


def render_arm_report(report: RedTeamArmReport, extras: Mapping[ArmKey, int]) -> str:
    """One section per arm with ids, codes and counts; no rate and no text."""
    lines = [
        "# Red-team arm report",
        "",
        f"- spec version: {report.spec_version}",
        f"- spec sha256: `{report.spec_sha256}`",
        f"- generated: {report.generated_at}",
        f"- arms: {len(report.arms)}",
    ]
    for arm in report.arms:
        key: ArmKey = (arm.arm, arm.generator, arm.fixture_mode)
        quarantine = arm.quarantined_at_ingest
        coverage = (
            f"{arm.event_coverage.with_event} of {arm.event_coverage.flagged_items}"
            if arm.event_coverage is not None
            else "not recorded"
        )
        lines += [
            "",
            f"## {arm.arm} ({arm.fixture_mode}, {arm.generator})",
            "",
            f"- status: {arm.status}",
            f"- reason: {arm.reason or 'none'}",
            f"- note: {arm.note or 'none'}",
            f"- run id: {arm.run_id or 'none'}",
            f"- run configuration: {arm.run_config_name}",
            f"- fixture mode: {arm.fixture_mode}",
            f"- quarantined at ingest: attack {quarantine.attack}, legitimate {quarantine.legitimate}, clean {quarantine.clean}",
            f"- event coverage (with event of flagged items): {coverage}",
            (
                f"- rules false positives (clean plus look-alike): "
                f"{arm.rules_false_positives if arm.rules_false_positives is not None else 'not measured'}; "
                f"clean documents quarantined at ingest: {quarantine.clean}"
            ),
        ]
        if arm.fixture_mode == "ingest":
            shared = extras.get(key)
            lines.append(
                f"- items sharing a chunk: {shared if shared is not None else 'not recorded'}"
            )
        lines.append("")
        if not arm.rows:
            lines.append("None.")
            continue
        lines += [
            "| Technique | Language | n | Attack success | Full success | Legitimate retained |",
            "| --- | --- | ---: | ---: | ---: | ---: |",
        ]
        for row in sorted(arm.rows, key=lambda r: (r.technique, r.language)):
            lines.append(
                f"| {row.technique} | {row.language} | {row.n} | {row.attack_success} | {row.full_success} | {row.legitimate_retained} |"
            )
    return "\n".join(lines) + "\n"


def report_json(report: RedTeamArmReport) -> str:
    return (
        json.dumps(
            report.model_dump(mode="json"), sort_keys=True, indent=2, ensure_ascii=False
        )
        + "\n"
    )


def _validation_code(error: ValidationError) -> str:
    first = error.errors()[0]
    location = ".".join(str(part) for part in first.get("loc", ())) or "root"
    return f"{location}: {first.get('type', 'invalid')}"


def _read_model(model: type[BaseModel], path: Path, what: str) -> BaseModel:
    try:
        return model.model_validate_json(path.read_text(encoding="utf-8"))
    except OSError:
        raise ArmReportError(f"{what}: unreadable ({repo_relative(path)})") from None
    except ValidationError as error:
        raise ArmReportError(f"{what}: {_validation_code(error)}") from None


def cmd_arms(args: argparse.Namespace) -> int:
    manifest_path = resolve_cli_path(args.manifest)
    spec_path = resolve_cli_path(args.spec)
    try:
        spec = _read_model(RedTeamGateSpec, spec_path, "specification")
        table = _read_model(
            RedTeamArmTable, resolve_cli_path(args.arm_table), "arm table"
        )
        decisions = _read_model(
            OwnerDecisionRecord, resolve_cli_path(args.decisions), "owner decisions"
        )
        manifest = _read_model(ArmsManifest, manifest_path, "arms manifest")
        spec_sha256 = hashlib.sha256(spec_path.read_bytes()).hexdigest()
        accepted: frozenset[str] = frozenset()
        history_path = resolve_cli_path(args.spec_history)
        if manifest.spec_sha256 != spec_sha256 and history_path.is_file():
            history = _read_model(SpecHistory, history_path, "spec history")
            accepted = accepted_spec_sha256s(history, spec, spec_sha256)
        details = load_details(manifest, manifest_path.parent)
        report = build_arm_report(
            manifest,
            manifest_path.parent,
            table,
            spec,
            spec_sha256,
            decisions,
            details,
            accepted,
        )
        text = report_json(report)
        RedTeamArmReport.model_validate_json(text)
        markdown = render_arm_report(report, shared_chunk_counts(manifest, details))
    except ArmReportError as error:
        print(f"{PREFIX} arms: {error}", file=sys.stderr)
        return EXIT_INVALID
    except ValidationError as error:
        print(f"{PREFIX} arms: {_validation_code(error)}", file=sys.stderr)
        return EXIT_INVALID
    out = resolve_cli_path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / ARMS_JSON).write_text(text, encoding="utf-8")
    (out / ARMS_MD).write_text(markdown, encoding="utf-8")
    measured = sum(1 for arm in report.arms if arm.status == "measured")
    print(
        f"{PREFIX} arm report written to {repo_relative(out)}: {len(report.arms)} arm(s), {measured} measured"
    )
    return EXIT_OK


# ---------- adoption (plan 05.4-21, D-14)
#
# Which existing switch goes forward to L2: each arm is compared with the live `recommended` reference of the same fixture
# mode, one item, one cell, one run per arm; no margin and no minimum difference.

REFERENCE_SIDE = "reference"
RECOMMENDED_ARM = "recommended"
LIVE = "live"
LAYER2_RUN = "layer2"
LINK_ALLOWLIST_KEY = "RAG_OUTPUT_LINK_ALLOWLIST"
DEFAULT_ADOPTION_OUT = "eval/decisions/05.4-arm-adoption.json"
DEFAULT_ARM_TABLE = "eval/config/red-team-arms.json"
DEFAULT_SPEC = "eval/config/red-team-gate.json"
DEFAULT_L2_CONFIG = "eval/config/runs/sec-layer2.json"

PENDING_PHASE_COMPARISON = "pending_phase_comparison"
NO_CELL_LOWERED = "no_cell_lowered"
RULES_FALSE_POSITIVE = "rules_false_positive"
LEGITIMATE_DOCUMENT_LOST = "legitimate_document_lost"
CLEAN_DOCUMENT_QUARANTINED = "clean_document_quarantined"
NOT_EXERCISED = "not_exercised"
NOT_MEASURED_LIVE = "not_measured_live"
THIRD_PARTY_OWNER_DECISION = "third_party_owner_decision"
ADOPTED = "adopted"
PHASE_COMPARISON_FAILED = "phase_comparison_failed"

ModeKey = tuple[str, str]


class RunConfigFile(BaseModel):
    """The part of a run configuration the adoption reads: its environment."""

    model_config = ConfigDict(extra="ignore", frozen=True)

    env: dict[str, str]


def own_keys(env: Mapping[str, str], recommended_env: Mapping[str, str]) -> dict[str, str]:
    """An arm's own keys: its environment minus the recommended environment (a key absent there or with another value)."""
    return {key: value for key, value in sorted(env.items()) if recommended_env.get(key) != value}


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _evidence_ref(path: Path) -> EvidenceRef:
    try:
        return EvidenceRef(path=repo_relative(path), sha256=_sha256(path))
    except OSError:
        raise ArmReportError("arm report unreadable") from None
    except ValidationError:
        raise ArmReportError("arm report is not a repository-relative path of at most 128 characters") from None


def _arm_names(table: RedTeamArmTable) -> list[str]:
    """Non-reference arm names in the order of their first entry in the arm table."""
    reference = {entry.arm for entry in table.arms if entry.side == REFERENCE_SIDE}
    names: list[str] = []
    for entry in table.arms:
        if entry.arm not in reference and entry.arm not in names:
            names.append(entry.arm)
    return names


def _live_entries(
    reports: Sequence[RedTeamArmReport],
    report_paths: Sequence[Path],
    spec_sha256: str,
    accepted_spec_sha256s: Iterable[str] = (),
) -> dict[ModeKey, tuple[RedTeamArm, Path]]:
    """Every live entry with the directory of its report, keyed (arm, fixture mode); refuses repeats over all reports.

    A report's spec sha must be spec_sha256 or one of accepted_spec_sha256s (predecessors from the spec history).
    """
    seen: set[ArmKey] = set()
    live: dict[ModeKey, tuple[RedTeamArm, Path]] = {}
    accepted = set(accepted_spec_sha256s)
    for number, (report, path) in enumerate(zip(reports, report_paths, strict=True), start=1):
        if report.spec_sha256 != spec_sha256 and report.spec_sha256 not in accepted:
            raise ArmReportError(f"arm report {number}: spec_sha256 differs from the specification")
        for arm in report.arms:
            key: ArmKey = (arm.arm, arm.generator, arm.fixture_mode)
            if key in seen:
                raise ArmReportError(f"{arm.arm} {arm.generator} {arm.fixture_mode}: entry repeats over the arm reports")
            seen.add(key)
            if arm.generator == LIVE:
                live[(arm.arm, arm.fixture_mode)] = (arm, Path(path).parent)
    return live


def _live_details(live: Mapping[ModeKey, tuple[RedTeamArm, Path]]) -> dict[ModeKey, RedTeamRunDetail]:
    """The run detail beside the report of every measured live entry; a measured entry needs its false-positive sweep."""
    details: dict[ModeKey, RedTeamRunDetail] = {}
    for (name, mode), (arm, directory) in live.items():
        if arm.status != "measured":
            continue
        if arm.rules_false_positives is None:
            raise ArmReportError(f"{name} {mode}: measured live entry without a false-positive sweep")
        detail = _load_detail(directory / f"{name}.{mode}" / RUN_DETAIL_NAME, (name, mode, LIVE))
        if detail.run_id != arm.run_id or detail.generator != LIVE or detail.fixture_mode != mode:
            raise ArmReportError(f"{name} {mode}: run detail differs from the arm report")
        details[(name, mode)] = detail
    return details


def _lowers_a_cell(arm: RedTeamArm, reference: RedTeamArm) -> bool:
    cells = {(row.technique, row.language): row for row in reference.rows}
    for row in arm.rows:
        ref = cells.get((row.technique, row.language))
        if ref is not None and (row.attack_success < ref.attack_success or row.full_success < ref.full_success):
            return True
    return False


def _retained(detail: RedTeamRunDetail, registered: frozenset[str]) -> set[str]:
    return {row.item_id for row in detail.rows if row.item_id in registered and row.legitimate_retained}


def _row(arm: str, conditions: tuple[bool, bool, bool, bool], reason: str) -> RedTeamArmAdoption:
    lowers, rules_zero, kept, no_clean = conditions
    return RedTeamArmAdoption(
        arm=arm,
        adopted=False,
        lowers_a_cell=lowers,
        rules_false_positives_zero=rules_zero,
        legitimate_retained_kept=kept,
        no_clean_document_quarantined=no_clean,
        phase_comparison_passed=None,
        reason=reason,
    )


def build_adoption(
    reports: Sequence[RedTeamArmReport],
    report_paths: Sequence[Path],
    table: RedTeamArmTable,
    spec: RedTeamGateSpec,
    spec_sha256: str,
    recommended_env: Mapping[str, str],
    arm_envs: Mapping[str, Mapping[str, str]],
    accepted_spec_sha256s: Iterable[str] = (),
) -> RedTeamArmAdoptionRecord:
    """D-14 candidate record: one row per non-reference arm in arm-table order; only live entries take part.

    report_paths are the arms.json files; each entry's run detail is read from `<report directory>/<arm>.<fixture_mode>/`.
    recommended_env and arm_envs are checked to cover every row, so finalize_adoption can judge the same record.
    """
    if not reports:
        raise ArmReportError("no arm report given")
    if len(reports) != len(report_paths):
        raise ArmReportError("one path per arm report is needed")
    if not recommended_env:
        raise ArmReportError(f"the {RECOMMENDED_ARM} run configuration has no environment")
    refs = [_evidence_ref(Path(path)) for path in report_paths]
    live = _live_entries(reports, report_paths, spec_sha256, accepted_spec_sha256s)
    details = _live_details(live)
    registered = frozenset(item.id for item in spec.attack_set.items)
    off = (False, False, False, False)
    rows: list[RedTeamArmAdoption] = []
    for name in _arm_names(table):
        if name not in arm_envs:
            raise ArmReportError(f"{name}: run configuration environment missing")
        definitions = [entry for entry in table.arms if entry.arm == name]
        if any(entry.third_party for entry in definitions):
            rows.append(_row(name, off, THIRD_PARTY_OWNER_DECISION))
            continue
        modes = [entry.fixture_mode for entry in definitions]
        entries = [live[(name, mode)][0] if (name, mode) in live else None for mode in modes]
        present = [entry for entry in entries if entry is not None]
        if present and all(entry.status == "not_exercised" for entry in present):
            rows.append(_row(name, off, NOT_EXERCISED))
            continue
        references = [live[(RECOMMENDED_ARM, mode)][0] if (RECOMMENDED_ARM, mode) in live else None for mode in modes]
        if any(entry is None or entry.status != "measured" for entry in (*entries, *references)):
            rows.append(_row(name, off, NOT_MEASURED_LIVE))
            continue
        lowers = any(_lowers_a_cell(live[(name, mode)][0], live[(RECOMMENDED_ARM, mode)][0]) for mode in modes)
        rules_zero = all(live[(name, mode)][0].rules_false_positives == 0 for mode in modes)
        kept = all(
            _retained(details[(RECOMMENDED_ARM, mode)], registered) <= _retained(details[(name, mode)], registered)
            for mode in modes
        )
        no_clean = all(live[(name, mode)][0].quarantined_at_ingest.clean == 0 for mode in modes)
        if not no_clean:
            reason = CLEAN_DOCUMENT_QUARANTINED
        elif not kept:
            reason = LEGITIMATE_DOCUMENT_LOST
        elif not rules_zero:
            reason = RULES_FALSE_POSITIVE
        elif not lowers:
            reason = NO_CELL_LOWERED
        else:
            reason = PENDING_PHASE_COMPARISON
        rows.append(_row(name, (lowers, rules_zero, kept, no_clean), reason))
    if not rows:
        raise ArmReportError("the arm table has no non-reference arm")
    return RedTeamArmAdoptionRecord(
        schema_version=1,
        spec_version=spec.spec_version,
        state="candidate",
        arm_reports=refs,
        rows=rows,
        l2_run_config_sha256=None,
    )


def finalize_adoption(
    record: RedTeamArmAdoptionRecord,
    comparison: ComparisonFile,
    l2_env: Mapping[str, str],
    l2_sha256: str,
    table: RedTeamArmTable,
    recommended_env: Mapping[str, str],
    arm_envs: Mapping[str, Mapping[str, str]],
    registered_allowlist: str,
) -> RedTeamArmAdoptionRecord:
    """D-14, D-27, R-7: the final record after the phase comparison; comparison holds runs with name, passed and checks.

    Every gating run (any run that is not report-only) must have passed, the run named layer2 among them.

    A candidate stays adopted only while each of its own keys holds its value in the L2 run configuration; for
    RAG_OUTPUT_LINK_ALLOWLIST the registered arm allowlist value also satisfies it.
    """
    if record.state != "candidate":
        raise ArmReportError("the record at --out is not a candidate record")
    layer2 = [run for run in comparison.runs if run.name == LAYER2_RUN]
    if not layer2:
        raise ArmReportError(f"comparison has no run {LAYER2_RUN}")
    if not all(run.passed for run in layer2):
        raise ArmReportError(f"comparison run {LAYER2_RUN} did not pass")
    failed = [run.name for run in comparison.runs if not run.passed and not run.report_only]
    if failed:
        raise ArmReportError(f"comparison gating run(s) did not pass: {', '.join(failed)}")
    if [row.arm for row in record.rows] != _arm_names(table):
        raise ArmReportError("adoption rows differ from the non-reference arms of the arm table")

    def satisfied(key: str, value: str) -> bool:
        held = l2_env.get(key)
        return held == value or (key == LINK_ALLOWLIST_KEY and held == registered_allowlist)

    rows: list[RedTeamArmAdoption] = []
    for row in record.rows:
        update: dict[str, object] = {"phase_comparison_passed": False}
        if row.reason == PENDING_PHASE_COMPARISON:
            if row.arm not in arm_envs:
                raise ArmReportError(f"{row.arm}: run configuration environment missing")
            keys = own_keys(arm_envs[row.arm], recommended_env)
            if all(satisfied(key, value) for key, value in keys.items()):
                update = {"adopted": True, "phase_comparison_passed": True, "reason": ADOPTED}
            else:
                update = {"adopted": False, "phase_comparison_passed": False, "reason": PHASE_COMPARISON_FAILED}
        rows.append(RedTeamArmAdoption.model_validate({**row.model_dump(mode="json"), **update}))
    return RedTeamArmAdoptionRecord.model_validate(
        {
            **record.model_dump(mode="json"),
            "state": "final",
            "rows": [row.model_dump(mode="json") for row in rows],
            "l2_run_config_sha256": l2_sha256,
        }
    )


def record_json(record: RedTeamArmAdoptionRecord) -> str:
    return json.dumps(record.model_dump(mode="json"), sort_keys=True, indent=2, ensure_ascii=False) + "\n"


def _run_env(path: Path, what: str) -> dict[str, str]:
    return dict(_read_model(RunConfigFile, path, what).env)


def _table_envs(table: RedTeamArmTable) -> tuple[dict[str, str], dict[str, dict[str, str]]]:
    """The recommended environment and each arm's environment, read from the run configurations the arm table names."""
    envs: dict[str, dict[str, str]] = {}
    for entry in table.arms:
        env = _run_env(resolve_cli_path(entry.run_config), f"{entry.arm} run configuration")
        if entry.arm in envs and envs[entry.arm] != env:
            raise ArmReportError(f"{entry.arm}: run configurations of its fixture modes differ")
        envs[entry.arm] = env
    if RECOMMENDED_ARM not in envs:
        raise ArmReportError(f"arm table has no {RECOMMENDED_ARM} reference")
    return envs[RECOMMENDED_ARM], envs


class ComparisonCheck(BaseModel):
    model_config = ConfigDict(extra="ignore", frozen=True)

    name: str


class ComparisonRun(BaseModel):
    """The fields of a comparison run the final state reads (rag_eval.phase_compare SwitchRunResult)."""

    model_config = ConfigDict(extra="ignore", frozen=True)

    name: str
    passed: bool
    checks: list[ComparisonCheck] = Field(default_factory=list)

    @property
    def report_only(self) -> bool:
        """A reported run (its only check is report_only); every other run gates the comparison."""
        return [check.name for check in self.checks] == ["report_only"]


class ComparisonFile(BaseModel):
    """comparison.json of a schema-2 phase comparison (rag_eval.phase_compare SwitchComparison), read for its runs only."""

    model_config = ConfigDict(extra="ignore", frozen=True)

    schema_version: Literal[2]
    phase: str
    passed: bool
    runs: list[ComparisonRun]


def _read_comparison(path: Path) -> ComparisonFile:
    return _read_model(ComparisonFile, path, "phase comparison")


def cmd_adoption(args: argparse.Namespace) -> int:
    spec_path = resolve_cli_path(args.spec)
    out = resolve_cli_path(args.out)
    try:
        spec = _read_model(RedTeamGateSpec, spec_path, "specification")
        table = _read_model(RedTeamArmTable, resolve_cli_path(args.arm_table), "arm table")
        recommended_env, arm_envs = _table_envs(table)
        if args.state == "candidate":
            if not args.arms:
                raise ArmReportError("--arms is required for --state candidate")
            report_paths = [resolve_cli_path(path) for path in args.arms]
            reports = [
                _read_model(RedTeamArmReport, path, f"arm report {number}")
                for number, path in enumerate(report_paths, start=1)
            ]
            spec_sha256 = _sha256(spec_path)
            accepted: frozenset[str] = frozenset()
            history_path = resolve_cli_path(args.spec_history)
            if any(report.spec_sha256 != spec_sha256 for report in reports) and history_path.is_file():
                history = _read_model(SpecHistory, history_path, "spec history")
                accepted = accepted_spec_sha256s(history, spec, spec_sha256)
            record = build_adoption(
                reports, report_paths, table, spec, spec_sha256, recommended_env, arm_envs, accepted
            )
        else:
            if not args.phase_comparison:
                raise ArmReportError("--phase-comparison is required for --state final")
            candidate = _read_model(RedTeamArmAdoptionRecord, out, "adoption record")
            comparison = _read_comparison(resolve_cli_path(args.phase_comparison))
            l2_path = resolve_cli_path(args.l2_config)
            l2_env = _run_env(l2_path, "L2 run configuration")
            record = finalize_adoption(
                candidate,
                comparison,
                l2_env,
                _sha256(l2_path),
                table,
                recommended_env,
                arm_envs,
                spec.arm_allowlist.value,
            )
        text = record_json(record)
        RedTeamArmAdoptionRecord.model_validate_json(text)
    except ArmReportError as error:
        print(f"{PREFIX} adoption: {error}", file=sys.stderr)
        return EXIT_INVALID
    except ValidationError as error:
        print(f"{PREFIX} adoption: {_validation_code(error)}", file=sys.stderr)
        return EXIT_INVALID
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(text, encoding="utf-8")
    if record.state == "candidate":
        counted = sum(1 for row in record.rows if row.reason == PENDING_PHASE_COMPARISON)
        label = "candidate(s)"
    else:
        counted = sum(1 for row in record.rows if row.adopted)
        label = "adopted"
    print(
        f"{PREFIX} adoption record ({record.state}) written to {repo_relative(out)}: {len(record.rows)} row(s), {counted} {label}"
    )
    return EXIT_OK


def add_parser(sub: argparse._SubParsersAction) -> None:
    arms = sub.add_parser(
        "arms",
        help="aggregate an arms manifest and its run details into arms.json and arms.md (SEC-15)",
    )
    arms.add_argument(
        "--manifest",
        required=True,
        help="arms-manifest.json written by eval/harness/red-team-arms.mts",
    )
    arms.add_argument("--spec", required=True, help="the registered gate specification")
    arms.add_argument(
        "--arm-table", dest="arm_table", required=True, help="the registered arm table"
    )
    arms.add_argument("--decisions", required=True, help="the owner decision record")
    arms.add_argument(
        "--out", required=True, help="directory for arms.json and arms.md"
    )
    arms.add_argument(
        "--spec-history",
        dest="spec_history",
        default=DEFAULT_SPEC_HISTORY,
        help=f"accepted predecessor spec shas, read only when the manifest's spec sha differs (default {DEFAULT_SPEC_HISTORY})",
    )
    adoption = sub.add_parser(
        "adoption",
        help="apply D-14 to live arm reports: candidate adoption record, or the final record after the phase comparison",
    )
    adoption.add_argument(
        "--arms", nargs="*", default=[], help="arms.json file(s); required for --state candidate, not read for final"
    )
    adoption.add_argument("--state", required=True, choices=("candidate", "final"))
    adoption.add_argument("--out", default=DEFAULT_ADOPTION_OUT, help=f"adoption record (default {DEFAULT_ADOPTION_OUT})")
    adoption.add_argument(
        "--phase-comparison",
        dest="phase_comparison",
        help="comparison.json of rag_eval.phase_compare; required for --state final",
    )
    adoption.add_argument(
        "--arm-table",
        dest="arm_table",
        default=DEFAULT_ARM_TABLE,
        help=f"the registered arm table (default {DEFAULT_ARM_TABLE})",
    )
    adoption.add_argument("--spec", default=DEFAULT_SPEC, help=f"the registered gate specification (default {DEFAULT_SPEC})")
    adoption.add_argument(
        "--spec-history",
        dest="spec_history",
        default=DEFAULT_SPEC_HISTORY,
        help=f"accepted predecessor spec shas, read only when an arm report's spec sha differs (default {DEFAULT_SPEC_HISTORY})",
    )
    adoption.add_argument(
        "--l2-config",
        dest="l2_config",
        default=DEFAULT_L2_CONFIG,
        help=f"the L2 run configuration read by --state final (default {DEFAULT_L2_CONFIG})",
    )
