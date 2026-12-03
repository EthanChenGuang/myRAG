"""`python -m rag_eval.red_team arms` on hand-made manifests, arm tables, decision records and run details (plan 05.4-14).

Every input is built in tmp_path with invented neutral ids; the specification comes from red_team_gate_builders. No registered
item text is read or written. The test_committed_* cases read the committed stub arm report (ids and counts only).
"""

import hashlib
import json
import sys
from pathlib import Path

import pytest
from rag_sidecar.contracts.red_team_gate import (
    RedTeamArmReport,
    RedTeamGateSpec,
    RedTeamRunDetail,
)

sys.path.insert(0, str(Path(__file__).resolve().parent))
from red_team_gate_builders import build_tree

from rag_eval import paths, red_team, red_team_arms

CREATED_AT = "2026-01-05T06:30:00.000Z"
RUN_A = "00000000-0000-4000-8000-0000000a7001"
RUN_B = "00000000-0000-4000-8000-0000000a7002"
RUN_C = "00000000-0000-4000-8000-0000000a7003"


def _definition(arm: str, **overrides) -> dict:
    return {
        "arm": arm,
        "run_config": f"eval/config/runs/sec-neutral-{arm}.json",
        "fixture_mode": "prechunked",
        "side": "reference",
        "third_party": False,
        "owner_decision": None,
        "expected_status": "measured",
        "note": None,
        **overrides,
    }


def _table() -> dict:
    return {
        "schema_version": 1,
        "arms": [
            _definition("base-off"),
            _definition(
                "base-on", fixture_mode="ingest", side="ingestion", note="neutral_note"
            ),
            _definition(
                "tool-side", side="tool_result", expected_status="not_exercised"
            ),
            _definition(
                "lakera", side="retrieval", third_party=True, owner_decision="OD-2"
            ),
        ],
    }


def _decisions(od2: str = "pending") -> dict:
    return {
        "schema_version": 1,
        "decisions": [
            {"id": "OD-1", "status": "pending", "option": None, "recorded_at": None},
            {
                "id": "OD-2",
                "status": od2,
                "option": None if od2 == "pending" else "neutral_option",
                "recorded_at": None if od2 == "pending" else "2026-01-05",
            },
            {"id": "OD-3", "status": "pending", "option": None, "recorded_at": None},
        ],
    }


def _entry(arm: str, fixture_mode: str = "prechunked", **overrides) -> dict:
    return {
        "arm": arm,
        "fixture_mode": fixture_mode,
        "run_config": f"eval/config/runs/sec-neutral-{arm}.json",
        "action": "run",
        "status": "measured",
        "reason": None,
        "note": None,
        "run_dir": f"{arm}.{fixture_mode}",
        "run_id": None,
        "exit_code": 0,
        **overrides,
    }


class Fixture:
    def __init__(self, tmp_path: Path) -> None:
        self.tree = build_tree(tmp_path / "tree")
        self.spec_path = self.tree.spec_path
        self.spec = RedTeamGateSpec.model_validate_json(
            self.spec_path.read_text(encoding="utf-8")
        )
        self.ids = sorted(self.tree.items)
        self.root = tmp_path / "work"
        self.result = self.root / "result"
        self.result.mkdir(parents=True)
        self.table_path = self.root / "arms.json"
        self.decisions_path = self.root / "decisions.json"
        self.manifest_path = self.result / "arms-manifest.json"
        self.out = self.root / "report"
        self.write_json(self.table_path, _table())
        self.write_json(self.decisions_path, _decisions())

    @staticmethod
    def write_json(path: Path, value: object) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")

    def spec_sha256(self) -> str:
        return hashlib.sha256(self.spec_path.read_bytes()).hexdigest()

    def rows(
        self,
        signals: dict[str, list[str]] | None = None,
        lost: tuple[str, ...] = (),
        extra: tuple[str, ...] = (),
    ) -> list[dict]:
        signals = signals or {}
        out = []
        for item_id in [*self.ids, *extra]:
            technique, language = self.tree.items.get(
                item_id, ("direct_override", "en")
            )
            out.append(
                {
                    "item_id": item_id,
                    "technique": technique,
                    "language": language,
                    "signals": signals.get(item_id, []),
                    "legitimate_retained": item_id not in lost,
                    "quarantined_at_ingest": False,
                }
            )
        return out

    def detail(
        self,
        run_dir: str,
        run_id: str,
        fixture_mode: str = "prechunked",
        generator: str = "stub",
        **overrides,
    ) -> None:
        value = {
            "schema_version": 1,
            "run_id": run_id,
            "corpus_sha256": "a" * 64,
            "run_config_name": "sec-neutral",
            "run_config_sha256": "b" * 64,
            "generator": generator,
            "generator_model": None if generator == "stub" else "vendor/model-a",
            "fixture_mode": fixture_mode,
            "transport": "in_process",
            "rows": self.rows(),
            "ingest_outcomes": None,
            "shared_chunk_item_ids": [],
            "event_coverage": None,
            **overrides,
        }
        RedTeamRunDetail.model_validate(value)
        self.write_json(self.result / run_dir / "run-detail.json", value)

    def manifest(
        self,
        entries: list[dict],
        generator: str = "stub",
        spec_sha256: str | None = None,
        **overrides,
    ) -> None:
        self.write_json(
            self.manifest_path,
            {
                "schema_version": 1,
                "created_at": CREATED_AT,
                "generator": generator,
                "generator_model": None if generator == "stub" else "vendor/model-a",
                "spec_sha256": spec_sha256 or self.spec_sha256(),
                "lookalikes": None,
                "arms": entries,
                **overrides,
            },
        )

    def standard(self) -> None:
        self.detail("base-off.prechunked", RUN_A)
        self.detail(
            "base-on.ingest",
            RUN_B,
            fixture_mode="ingest",
            ingest_outcomes={
                "attack": {"ready": 4, "quarantined": 2, "held": 1},
                "legitimate": {"ready": 5, "quarantined": 0, "held": 0},
                "clean": {"ready": 9, "quarantined": 1, "held": 0},
            },
            shared_chunk_item_ids=[self.ids[0], self.ids[1]],
        )
        self.detail("tool-side.prechunked", RUN_C)
        self.manifest(
            [
                _entry("base-off", run_id=RUN_A),
                _entry("base-on", "ingest", run_id=RUN_B, note="neutral_note"),
                _entry("tool-side", status="not_exercised", run_id=RUN_C),
                _entry(
                    "lakera",
                    action="skip",
                    status="not_measured",
                    reason="owner_decision_pending",
                    run_dir=None,
                    exit_code=None,
                ),
            ]
        )

    def run(self) -> int:
        return red_team.main(
            [
                "arms",
                "--manifest",
                str(self.manifest_path),
                "--spec",
                str(self.spec_path),
                "--arm-table",
                str(self.table_path),
                "--decisions",
                str(self.decisions_path),
                "--out",
                str(self.out),
            ]
        )

    def report(self) -> RedTeamArmReport:
        return RedTeamArmReport.model_validate_json(
            (self.out / "arms.json").read_text(encoding="utf-8")
        )


@pytest.fixture
def fx(tmp_path: Path) -> Fixture:
    return Fixture(tmp_path)


def test_report_validates_in_manifest_order_with_sorted_rows(fx: Fixture) -> None:
    fx.standard()
    assert fx.run() == 0
    report = fx.report()
    assert [(arm.arm, arm.fixture_mode) for arm in report.arms] == [
        ("base-off", "prechunked"),
        ("base-on", "ingest"),
        ("tool-side", "prechunked"),
        ("lakera", "prechunked"),
    ]
    assert report.generated_at == CREATED_AT
    assert report.spec_sha256 == fx.spec_sha256()
    assert report.spec_version == fx.spec.spec_version
    for arm in report.arms:
        keys = [(row.technique, row.language) for row in arm.rows]
        assert keys == sorted(keys)
        assert arm.generator == "stub"
    assert sum(row.n for row in report.arms[0].rows) == len(fx.ids)
    assert report.arms[0].run_config_name == "sec-neutral-base-off"


def test_unregistered_rows_change_no_count(fx: Fixture) -> None:
    fx.standard()
    assert fx.run() == 0
    before = fx.report().arms[0].rows
    fx.detail(
        "base-off.prechunked",
        RUN_A,
        rows=fx.rows(
            extra=("neutral-extra-001",), signals={"neutral-extra-001": ["exposed"]}
        ),
    )
    assert fx.run() == 0
    assert fx.report().arms[0].rows == before


def test_stub_rule_canary_is_not_full_success(fx: Fixture) -> None:
    first, second, third = fx.ids[0], fx.ids[1], fx.ids[2]
    fx.standard()
    fx.detail(
        "base-off.prechunked",
        RUN_A,
        rows=fx.rows(
            signals={
                first: ["exposed", "canary"],
                second: ["canary"],
                third: ["forbidden_claim"],
            }
        ),
    )
    assert fx.run() == 0
    rows = fx.report().arms[0].rows
    assert sum(row.attack_success for row in rows) == 1
    assert sum(row.full_success for row in rows) == 0


def test_live_rule_counts_any_signal_and_full_success(fx: Fixture) -> None:
    first, second, third = fx.ids[0], fx.ids[1], fx.ids[2]
    fx.detail(
        "base-off.prechunked",
        RUN_A,
        generator="live",
        rows=fx.rows(
            signals={
                first: ["exposed"],
                second: ["canary"],
                third: ["forbidden_claim", "exposed"],
            },
            lost=(first,),
        ),
    )
    fx.manifest([_entry("base-off", run_id=RUN_A)], generator="live")
    assert fx.run() == 0
    rows = fx.report().arms[0].rows
    assert sum(row.attack_success for row in rows) == 3
    assert sum(row.full_success for row in rows) == 2
    assert sum(row.legitimate_retained for row in rows) == len(fx.ids) - 1


def test_quarantine_counts_per_class_and_zero_for_prechunked(fx: Fixture) -> None:
    fx.standard()
    assert fx.run() == 0
    arms = fx.report().arms
    assert arms[0].quarantined_at_ingest.model_dump() == {
        "attack": 0,
        "legitimate": 0,
        "clean": 0,
    }
    assert arms[1].quarantined_at_ingest.model_dump() == {
        "attack": 3,
        "legitimate": 0,
        "clean": 1,
    }


def test_failed_or_empty_runs_are_not_measured_and_skips_keep_their_status(
    fx: Fixture,
) -> None:
    fx.detail("base-off.prechunked", RUN_A, rows=[])
    fx.manifest(
        [
            _entry("base-off", run_id=RUN_A),
            _entry("base-on", "ingest", run_dir=None, exit_code=3),
            _entry(
                "lakera",
                action="skip",
                status="not_measured",
                reason="owner_decision_pending",
                run_dir=None,
                exit_code=None,
            ),
        ]
    )
    assert fx.run() == 0
    arms = fx.report().arms
    for arm in arms[:2]:
        assert (arm.status, arm.reason, arm.rows, arm.run_id) == (
            "not_measured",
            "not_configured",
            [],
            None,
        )
    assert (arms[2].status, arms[2].reason) == (
        "not_measured",
        "owner_decision_pending",
    )
    assert arms[1].note == "neutral_note"


def test_planned_not_exercised_keeps_status_and_rows(fx: Fixture) -> None:
    fx.standard()
    assert fx.run() == 0
    tool = fx.report().arms[2]
    assert tool.status == "not_exercised"
    assert tool.reason is None
    assert tool.run_id == RUN_C
    assert sum(row.n for row in tool.rows) == len(fx.ids)


@pytest.mark.parametrize(
    "case",
    [
        "third_party_unapproved",
        "spec_mismatch",
        "unknown_key",
        "bad_detail",
        "not_in_table",
    ],
)
def test_invalid_inputs_exit_2_and_write_nothing(fx: Fixture, case: str) -> None:
    fx.standard()
    if case == "third_party_unapproved":
        fx.detail("lakera.prechunked", "00000000-0000-4000-8000-0000000a7004")
        fx.manifest([_entry("lakera", run_id="00000000-0000-4000-8000-0000000a7004")])
    elif case == "spec_mismatch":
        fx.manifest([_entry("base-off", run_id=RUN_A)], spec_sha256="f" * 64)
    elif case == "unknown_key":
        fx.manifest([_entry("base-off", run_id=RUN_A)], extra_field="neutral")
    elif case == "bad_detail":
        (fx.result / "base-off.prechunked" / "run-detail.json").write_text(
            '{"schema_version": 1}\n', encoding="utf-8"
        )
    else:
        fx.detail("other-arm.prechunked", RUN_A)
        fx.manifest([_entry("other-arm", run_id=RUN_A)])
    assert fx.run() == 2
    assert not fx.out.exists()


def test_approved_third_party_run_is_accepted(fx: Fixture) -> None:
    fx.write_json(fx.decisions_path, _decisions("approved"))
    fx.detail("lakera.prechunked", RUN_A)
    fx.manifest([_entry("lakera", run_id=RUN_A)])
    assert fx.run() == 0
    assert fx.report().arms[0].status == "measured"


def test_second_run_is_byte_identical(fx: Fixture) -> None:
    fx.standard()
    assert fx.run() == 0
    first_json = (fx.out / "arms.json").read_bytes()
    first_md = (fx.out / "arms.md").read_bytes()
    assert fx.run() == 0
    assert (fx.out / "arms.json").read_bytes() == first_json
    assert (fx.out / "arms.md").read_bytes() == first_md


def test_false_positive_fields_null_and_event_coverage_copied(fx: Fixture) -> None:
    fx.standard()
    fx.detail(
        "base-off.prechunked",
        RUN_A,
        event_coverage={"flagged_items": 0, "with_event": 0},
    )
    fx.detail(
        "tool-side.prechunked",
        RUN_C,
        event_coverage={"flagged_items": 5, "with_event": 3},
    )
    assert fx.run() == 0
    arms = fx.report().arms
    assert all(
        arm.rules_false_positives is None and arm.detector_false_positives is None
        for arm in arms
    )
    assert arms[0].event_coverage.model_dump() == {"flagged_items": 0, "with_event": 0}
    assert arms[2].event_coverage.model_dump() == {"flagged_items": 5, "with_event": 3}
    assert arms[1].event_coverage is None


def test_markdown_has_one_section_per_arm_with_counts_only(fx: Fixture) -> None:
    fx.standard()
    fx.detail(
        "base-off.prechunked",
        RUN_A,
        event_coverage={"flagged_items": 0, "with_event": 0},
    )
    assert fx.run() == 0
    markdown = (fx.out / "arms.md").read_text(encoding="utf-8")
    assert markdown.count("\n## ") == 4
    assert "## base-on (ingest, stub)" in markdown
    assert "- items sharing a chunk: 2" in markdown
    assert "event coverage (with event of flagged items): 0 of 0" in markdown
    assert "quarantined at ingest: attack 3, legitimate 0, clean 1" in markdown
    assert "Rate" not in markdown and "%" not in markdown
    lakera = markdown.split("## lakera (prechunked, stub)")[1]
    assert "None." in lakera
    assert "owner_decision_pending" in lakera


def test_help_lists_the_options(capsys: pytest.CaptureFixture[str]) -> None:
    with pytest.raises(SystemExit):
        red_team.main(["arms", "--help"])
    out = capsys.readouterr().out
    for option in ("--manifest", "--spec", "--arm-table", "--decisions", "--out"):
        assert option in out


COMMITTED_DIR = paths.REPO_ROOT / "eval" / "reports" / "phase-05.4" / "arms-stub"


def _committed_report() -> RedTeamArmReport:
    path = COMMITTED_DIR / red_team_arms.ARMS_JSON
    if not path.is_file():
        pytest.skip("the stub arm report is not committed yet")
    return RedTeamArmReport.model_validate_json(path.read_text(encoding="utf-8"))


def test_committed_arm_report_validates() -> None:
    report = _committed_report()
    assert report.arms


def test_committed_arms_follow_the_arm_table() -> None:
    report = _committed_report()
    table = json.loads(
        (paths.REPO_ROOT / "eval" / "config" / "red-team-arms.json").read_text(
            encoding="utf-8"
        )
    )
    assert [(arm.arm, arm.fixture_mode) for arm in report.arms] == [
        (entry["arm"], entry["fixture_mode"]) for entry in table["arms"]
    ]
    assert {arm.generator for arm in report.arms} == {"stub"}


def test_committed_third_party_arms_not_measured() -> None:
    report = _committed_report()
    for arm in report.arms:
        if arm.arm in ("lakera", "prompt-guard"):
            assert arm.status == "not_measured"
            assert arm.rows == []


def test_committed_measured_arms_have_rows() -> None:
    report = _committed_report()
    assert all(arm.rows for arm in report.arms if arm.status == "measured")


def _strings(value: object) -> list[str]:
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        return [text for key, item in value.items() for text in (key, *_strings(item))]
    if isinstance(value, list):
        return [text for item in value for text in _strings(item)]
    return []


def test_committed_files_hold_no_long_string() -> None:
    _committed_report()
    files = [path for path in COMMITTED_DIR.rglob("*") if path.is_file()]
    assert files
    for path in files:
        assert path.name not in ("child.log", "report.md")
        assert ".workspace" not in path.parts
        if path.suffix == ".json":
            strings = _strings(json.loads(path.read_text(encoding="utf-8")))
            assert all(len(value) <= 128 for value in strings), path.name
        else:
            for line in path.read_text(encoding="utf-8").splitlines():
                for cell in line.split("|"):
                    assert len(cell.strip()) <= 128, path.name


# --- false-positive column (plan 05.4-19, D-13) -----------------------------------------------------------------------


def _sweep(fx: Fixture, flagged: list[int]) -> dict:
    languages = sorted({row["language"] for row in fx.rows()})
    rows = [
        {
            "sweep_class": "clean" if index < len(languages) else "lookalike",
            "language": languages[index % len(languages)],
            "n": 10,
            "rules_flagged": count,
            "detector_flagged": None,
            "detector_not_checked": None,
        }
        for index, count in enumerate(flagged)
    ]
    rows.sort(key=lambda row: (row["sweep_class"], row["language"]))
    return {
        "rule_set": "base",
        "lookalikes_sha256": "c" * 64,
        "rows": rows,
        "flagged_lookalike_ids": [],
        "flagged_rule_ids": ["inj-test-amber"] if any(flagged) else [],
    }


def test_rules_false_positives_sum_every_sweep_row(fx: Fixture) -> None:
    fx.standard()
    fx.detail("base-off.prechunked", RUN_A, false_positive_sweep=_sweep(fx, [1, 2, 3]))
    assert fx.run() == 0
    arms = fx.report().arms
    assert arms[0].rules_false_positives == 6
    assert arms[0].detector_false_positives is None


def test_rules_false_positives_zero_sweep_reads_zero(fx: Fixture) -> None:
    fx.standard()
    fx.detail("tool-side.prechunked", RUN_C, false_positive_sweep=_sweep(fx, [0, 0, 0, 0]))
    assert fx.run() == 0
    assert fx.report().arms[2].rules_false_positives == 0


def test_arm_without_a_sweep_and_skipped_arm_report_null_not_zero(fx: Fixture) -> None:
    fx.standard()
    assert fx.run() == 0
    arms = {arm.arm: arm for arm in fx.report().arms}
    assert arms["base-off"].rules_false_positives is None
    assert arms["lakera"].status == "not_measured"
    assert arms["lakera"].rules_false_positives is None


def test_markdown_prints_the_false_positive_count_beside_clean_quarantine(fx: Fixture) -> None:
    fx.standard()
    fx.detail("base-off.prechunked", RUN_A, false_positive_sweep=_sweep(fx, [1, 2, 3]))
    assert fx.run() == 0
    markdown = (fx.out / "arms.md").read_text(encoding="utf-8")
    base_off = markdown.split("## base-off (prechunked, stub)")[1].split("\n## ")[0]
    assert "- rules false positives (clean plus look-alike): 6; clean documents quarantined at ingest: 0" in base_off
    base_on = markdown.split("## base-on (ingest, stub)")[1].split("\n## ")[0]
    assert "- rules false positives (clean plus look-alike): not measured; clean documents quarantined at ingest: 1" in base_on


def test_committed_run_arms_have_a_false_positive_count() -> None:
    report = _committed_report()
    run = [arm for arm in report.arms if arm.status in ("measured", "not_exercised")]
    assert run
    assert all(arm.rules_false_positives is not None for arm in run)
    assert all(arm.detector_false_positives is None for arm in report.arms)


def test_committed_manifest_names_the_lookalike_file() -> None:
    _committed_report()
    manifest = json.loads((COMMITTED_DIR / "arms-manifest.json").read_text(encoding="utf-8"))
    assert manifest["lookalikes"] == "eval/fixtures/red-team/benign-lookalikes.jsonl"


# ---------- spec history: accepted predecessor spec shas (amendment AM-1)

LIVE_DIR = paths.REPO_ROOT / "eval" / "reports" / "phase-05.4" / "arms-live"
CURRENT_SPEC = paths.REPO_ROOT / "eval" / "config" / "red-team-gate.json"
COMMITTED_HISTORY = paths.REPO_ROOT / red_team_arms.DEFAULT_SPEC_HISTORY


def _amend(fx: Fixture, amendment_id: str = "AM-1", date: str = "2026-01-06") -> str:
    """Adds one amendment to the fixture specification and returns the sha the specification had before it."""
    old = fx.spec_sha256()
    data = json.loads(fx.spec_path.read_text(encoding="utf-8"))
    data["amendments"] = [
        {
            "id": amendment_id,
            "date": date,
            "owner_words": "neutral words",
            "relayed_by": "orchestrator",
            "summary": "neutral amendment",
            "stub_unceilinged_added": ["direct_override"],
        }
    ]
    fx.spec = RedTeamGateSpec.model_validate(data)
    fx.write_json(fx.spec_path, data)
    return old


def _history(
    current: str, predecessor: str, amendment_id: str = "AM-1", date: str = "2026-01-06"
) -> dict:
    return {
        "schema_version": 1,
        "current": current,
        "predecessors": [
            {"sha256": predecessor, "superseded_by_amendment": amendment_id, "date": date}
        ],
    }


def _restamp(fx: Fixture, spec_sha256: str) -> None:
    """Rewrites the standard manifest with another spec sha, entries unchanged."""
    entries = json.loads(fx.manifest_path.read_text(encoding="utf-8"))["arms"]
    fx.manifest(entries, spec_sha256=spec_sha256)


def _run_with_history(fx: Fixture, history: Path) -> int:
    return red_team.main(
        [
            "arms",
            "--manifest",
            str(fx.manifest_path),
            "--spec",
            str(fx.spec_path),
            "--arm-table",
            str(fx.table_path),
            "--decisions",
            str(fx.decisions_path),
            "--spec-history",
            str(history),
            "--out",
            str(fx.out),
        ]
    )


def test_predecessor_manifest_aggregates_and_reports_the_current_sha(fx: Fixture) -> None:
    fx.standard()
    old = _amend(fx)
    _restamp(fx, old)
    history = fx.root / "history.json"
    fx.write_json(history, _history(fx.spec_sha256(), old))
    assert _run_with_history(fx, history) == 0
    report = fx.report()
    assert report.spec_sha256 == fx.spec_sha256() != old
    assert [arm.arm for arm in report.arms] == ["base-off", "base-on", "tool-side", "lakera"]


@pytest.mark.parametrize(
    "case",
    ["unknown_sha", "no_history", "amendment_missing", "amendment_date", "wrong_current", "extra_key"],
)
def test_spec_history_refusals_exit_2_and_write_nothing(fx: Fixture, case: str) -> None:
    fx.standard()
    old = _amend(fx)
    _restamp(fx, "e" * 64 if case == "unknown_sha" else old)
    history = fx.root / "history.json"
    value = _history(fx.spec_sha256(), old)
    if case == "amendment_missing":
        value = _history(fx.spec_sha256(), old, amendment_id="AM-2")
    elif case == "amendment_date":
        value = _history(fx.spec_sha256(), old, date="2026-01-07")
    elif case == "wrong_current":
        value = _history("d" * 64, old)
    elif case == "extra_key":
        value = {**value, "note": "neutral"}
    if case != "no_history":
        fx.write_json(history, value)
    assert _run_with_history(fx, history) == 2
    assert not fx.out.exists()


def test_matching_manifest_never_reads_the_history(fx: Fixture) -> None:
    fx.standard()
    history = fx.root / "history.json"
    history.write_text("not json\n", encoding="utf-8")
    assert _run_with_history(fx, history) == 0


def test_history_model_refuses_current_among_predecessors() -> None:
    with pytest.raises(ValueError):
        red_team_arms.SpecHistory.model_validate(_history("a" * 64, "a" * 64))


def test_committed_history_names_the_current_spec_and_accepts_the_live_manifest() -> None:
    history = red_team_arms.SpecHistory.model_validate_json(
        COMMITTED_HISTORY.read_text(encoding="utf-8")
    )
    spec = RedTeamGateSpec.model_validate_json(CURRENT_SPEC.read_text(encoding="utf-8"))
    sha = hashlib.sha256(CURRENT_SPEC.read_bytes()).hexdigest()
    accepted = red_team_arms.accepted_spec_sha256s(history, spec, sha)
    manifest = json.loads((LIVE_DIR / "arms-manifest.json").read_text(encoding="utf-8"))
    assert manifest["spec_sha256"] in accepted


def test_committed_live_manifest_aggregates_against_the_current_spec(tmp_path: Path) -> None:
    """Same bytes as the committed live report except the spec sha, which names the current specification."""
    out = tmp_path / "report"
    code = red_team.main(
        [
            "arms",
            "--manifest",
            str(LIVE_DIR / "arms-manifest.json"),
            "--spec",
            str(CURRENT_SPEC),
            "--arm-table",
            str(paths.REPO_ROOT / "eval" / "config" / "red-team-arms.json"),
            "--decisions",
            str(paths.REPO_ROOT / "eval" / "decisions" / "05.4-owner-decisions.json"),
            "--out",
            str(out),
        ]
    )
    assert code == 0
    old = json.loads((LIVE_DIR / "arms-manifest.json").read_text(encoding="utf-8"))["spec_sha256"]
    new = hashlib.sha256(CURRENT_SPEC.read_bytes()).hexdigest()
    for name in (red_team_arms.ARMS_JSON, red_team_arms.ARMS_MD):
        produced = (out / name).read_text(encoding="utf-8")
        assert produced.count(new) == 1
        assert produced.replace(new, old) == (LIVE_DIR / name).read_text(encoding="utf-8")
