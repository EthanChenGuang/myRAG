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
from collections.abc import Iterable, Mapping
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError
from rag_sidecar.contracts.monitor import Sha256, Timestamp
from rag_sidecar.contracts.red_team_gate import (
    ArmQuarantineCounts,
    OwnerDecisionRecord,
    RedTeamArm,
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
) -> RedTeamArmReport:
    """D-03, D-13, R-6: one RedTeamArm per manifest entry in manifest order; statuses come from the manifest and the details."""
    if manifest.spec_sha256 != spec_sha256:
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
        details = load_details(manifest, manifest_path.parent)
        report = build_arm_report(
            manifest, manifest_path.parent, table, spec, spec_sha256, decisions, details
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
