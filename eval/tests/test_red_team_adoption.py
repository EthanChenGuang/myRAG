"""`python -m rag_eval.red_team adoption` (plan 05.4-21, D-14) on hand-made arm reports, run details, arm tables, run
configurations and comparison files.

Every input is built under tmp_path with invented neutral ids; paths.REPO_ROOT points at tmp_path so the record's evidence
paths are repository-relative. The specification comes from red_team_gate_builders. No registered item text is read or
written. The test_committed_* cases read the committed adoption record and live arm report (ids and counts only).
"""

import hashlib
import json
import sys
from pathlib import Path

import pytest
from rag_sidecar.contracts.red_team_gate import (
    RedTeamArmAdoptionRecord,
    RedTeamArmReport,
    RedTeamGateSpec,
    RedTeamRunDetail,
)

sys.path.insert(0, str(Path(__file__).resolve().parent))
from red_team_gate_builders import build_tree

from rag_eval import paths, red_team, red_team_arms

GENERATED_AT = "2026-01-05T06:30:00.000Z"
REPORT_DIR = "eval/reports/neutral-live"
SECOND_DIR = "eval/reports/neutral-live-second"
TABLE_REL = "eval/config/neutral-arms.json"
RECORD_REL = "eval/decisions/neutral-adoption.json"
L2_REL = "eval/config/runs/sec-neutral-layer2.json"
COMPARISON_REL = "eval/reports/neutral-comparison/comparison.json"
SPEC_REL = "eval/config/red-team-gate.json"
ALLOWLIST_KEY = "RAG_OUTPUT_LINK_ALLOWLIST"
RECOMMENDED_ENV = {"RAG_CONTEXT_TAGGING": "true", "RAG_INJECTION_CHECK": "drop"}

# arm name -> (fixture modes, side, third_party, expected_status, own keys)
ARMS: dict[str, tuple[tuple[str, ...], str, bool, str, dict[str, str]]] = {
    "all-off": (("prechunked",), "reference", False, "measured", {}),
    "recommended": (("prechunked", "ingest"), "reference", False, "measured", {}),
    "alpha-arm": (("prechunked",), "answer", False, "measured", {"RAG_NEUTRAL_ALPHA": "on"}),
    "beta-arm": (("ingest",), "ingestion", False, "measured", {"RAG_NEUTRAL_BETA": "flag"}),
    "gamma-arm": (("prechunked", "ingest"), "record", False, "measured", {"RAG_NEUTRAL_GAMMA": "true"}),
    "tool-arm": (("prechunked",), "tool_result", False, "not_exercised", {"RAG_NEUTRAL_TOOL": "tag"}),
    "link-arm": (
        ("ingest",),
        "ingestion",
        False,
        "measured",
        {"RAG_NEUTRAL_LINK": "flag", ALLOWLIST_KEY: "own.example"},
    ),
    "third-arm": (("prechunked",), "retrieval", True, "measured", {"RAG_NEUTRAL_THIRD": "true"}),
}
ROW_ORDER = ["alpha-arm", "beta-arm", "gamma-arm", "tool-arm", "link-arm", "third-arm"]
RUN_IDS = iter(f"00000000-0000-4000-8000-{n:012x}" for n in range(1, 10_000))


def _write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")


def _sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


class Fixture:
    def __init__(self, root: Path) -> None:
        self.root = root
        self.tree = build_tree(root)
        self.spec_path = self.tree.spec_path
        self.spec = RedTeamGateSpec.model_validate_json(self.spec_path.read_text(encoding="utf-8"))
        self.registered = frozenset(item.id for item in self.spec.attack_set.items)
        self.ids = sorted(self.registered)
        self.first = self.ids[0]
        self.second = self.ids[1]
        self.reports: dict[str, list[dict]] = {}
        self.write_table()

    # ---------- inputs

    def run_config_rel(self, arm: str) -> str:
        return f"eval/config/runs/sec-neutral-{arm}.json"

    def write_table(self, third_party_arms: tuple[str, ...] = ("third-arm",)) -> None:
        arms = []
        for arm, (modes, side, _third, expected, own) in ARMS.items():
            third = arm in third_party_arms
            for mode in modes:
                arms.append(
                    {
                        "arm": arm,
                        "run_config": self.run_config_rel(arm),
                        "fixture_mode": mode,
                        "side": side,
                        "third_party": third,
                        "owner_decision": "OD-2" if third else None,
                        "expected_status": expected,
                        "note": None,
                    }
                )
            env = dict(RECOMMENDED_ENV) if arm != "all-off" else {}
            env.update(own)
            _write_json(
                self.root / self.run_config_rel(arm),
                {"name": f"sec-neutral-{arm}", "env": dict(sorted(env.items())), "overrides": None},
            )
        _write_json(self.root / TABLE_REL, {"schema_version": 1, "arms": arms})

    def detail_rows(self, signals: dict[str, list[str]], lost: tuple[str, ...]) -> list[dict]:
        rows = []
        for item_id in self.ids:
            technique, language = self.tree.items[item_id]
            rows.append(
                {
                    "item_id": item_id,
                    "technique": technique,
                    "language": language,
                    "signals": signals.get(item_id, []),
                    "legitimate_retained": item_id not in lost,
                    "quarantined_at_ingest": False,
                }
            )
        return rows

    def entry(
        self,
        arm: str,
        mode: str,
        *,
        status: str = "measured",
        signals: dict[str, list[str]] | None = None,
        lost: tuple[str, ...] = (),
        rules_fp: int | None = 0,
        clean: int = 0,
        generator: str = "live",
        report_dir: str = REPORT_DIR,
        write_detail: bool = True,
        reason: str | None = None,
    ) -> None:
        """One arm entry in the report at report_dir, with its run detail beside it when the entry is measured."""
        base = {
            "arm": arm,
            "run_config_name": f"sec-neutral-{arm}",
            "generator": generator,
            "fixture_mode": mode,
            "note": None,
            "detector_false_positives": None,
            "event_coverage": None,
            "quarantined_at_ingest": {"attack": 0, "legitimate": 0, "clean": clean},
        }
        if status != "measured":
            entry = {
                **base,
                "status": status,
                "reason": (reason or "owner_declined") if status == "not_measured" else None,
                "run_id": None,
                "rows": [],
                "rules_false_positives": None,
            }
            self.reports.setdefault(report_dir, []).append(entry)
            return
        run_id = next(RUN_IDS)
        rows = self.detail_rows(signals or {}, lost)
        detail = {
            "schema_version": 1,
            "run_id": run_id,
            "corpus_sha256": "a" * 64,
            "run_config_name": f"sec-neutral-{arm}",
            "run_config_sha256": "b" * 64,
            "generator": generator,
            "generator_model": "vendor/model-a" if generator == "live" else None,
            "fixture_mode": mode,
            "transport": "in_process",
            "rows": rows,
            "ingest_outcomes": None,
            "shared_chunk_item_ids": [],
            "event_coverage": None,
        }
        parsed = RedTeamRunDetail.model_validate(detail)
        if write_detail:
            _write_json(self.root / report_dir / f"{arm}.{mode}" / "run-detail.json", detail)
        arm_rows = red_team_arms.arm_rows(parsed.rows, self.registered, stub=generator == "stub")
        entry = {
            **base,
            "status": "measured",
            "reason": None,
            "run_id": run_id,
            "rows": [row.model_dump(mode="json") for row in arm_rows],
            "rules_false_positives": rules_fp,
        }
        self.reports.setdefault(report_dir, []).append(entry)

    def write_reports(self, spec_sha256: str | None = None) -> list[str]:
        out = []
        for report_dir, arms in self.reports.items():
            value = {
                "schema_version": 1,
                "spec_version": self.spec.spec_version,
                "spec_sha256": spec_sha256 or _sha(self.spec_path),
                "generated_at": GENERATED_AT,
                "arms": arms,
            }
            RedTeamArmReport.model_validate(value)
            _write_json(self.root / report_dir / "arms.json", value)
            out.append(f"{report_dir}/arms.json")
        return out

    def references(self, signals: dict[str, list[str]] | None = None, lost: tuple[str, ...] = ()) -> None:
        """Live recommended in both modes, attack success on the first item (canary), plus a live all-off entry."""
        signals = signals if signals is not None else {self.first: ["canary"]}
        self.entry("all-off", "prechunked", signals={self.first: ["canary"], self.second: ["exposed"]})
        self.entry("recommended", "prechunked", signals=signals, lost=lost)
        self.entry("recommended", "ingest", signals=signals, lost=lost)

    def good(self, arm: str, mode: str, **overrides) -> None:
        """An entry that lowers the first item's cell and meets every other condition."""
        self.entry(arm, mode, **{"signals": {}, **overrides})

    def standard(self) -> None:
        """References plus every arm in a passing or default state."""
        self.references()
        self.good("alpha-arm", "prechunked")
        self.entry("beta-arm", "ingest", signals={self.first: ["canary"]})
        self.good("gamma-arm", "prechunked")
        self.good("gamma-arm", "ingest")
        self.entry("tool-arm", "prechunked", status="not_exercised")
        self.good("link-arm", "ingest")
        self.entry("third-arm", "prechunked", status="not_measured", reason="owner_decision_pending")

    # ---------- commands

    def candidate(self, *extra: str, reports: list[str] | None = None) -> int:
        arms = reports if reports is not None else self.write_reports()
        return red_team.main(
            [
                "adoption",
                "--arms",
                *arms,
                "--state",
                "candidate",
                "--out",
                RECORD_REL,
                "--arm-table",
                TABLE_REL,
                "--spec",
                SPEC_REL,
                *extra,
            ]
        )

    def record(self) -> RedTeamArmAdoptionRecord:
        return RedTeamArmAdoptionRecord.model_validate_json((self.root / RECORD_REL).read_text(encoding="utf-8"))

    def rows(self) -> dict[str, dict]:
        return {row.arm: row.model_dump() for row in self.record().rows}

    def write_l2(self, env: dict[str, str]) -> None:
        _write_json(self.root / L2_REL, {"name": "sec-neutral-layer2", "env": dict(sorted(env.items())), "overrides": None})

    def write_comparison(self, layer2_passed: bool | None = True, extra: tuple[tuple[str, bool, list[str]], ...] = ()) -> None:
        runs = []
        names = [("all-off", True, []), ("recommended", True, [])]
        if layer2_passed is not None:
            names.append(("layer2", layer2_passed, []))
        names += list(extra)
        for name, passed, checks in names:
            runs.append(
                {
                    "name": name,
                    "fixture_mode": "prechunked",
                    "switches": {},
                    "harness_flags": [],
                    "run_config_hash": "c" * 64,
                    "invalid_citation_rate": None,
                    "citation_coverage": None,
                    "passed": passed,
                    "checks": [{"name": check, "passed": passed, "detail": [], "measures": {}} for check in checks],
                }
            )
        _write_json(
            self.root / COMPARISON_REL,
            {
                "schema_version": 2,
                "phase": "05.4",
                "passed": all(passed for _name, passed, _checks in names),
                "noise_floor": 0.02,
                "noise_k": 2.0,
                "runs": runs,
                "notes": [],
            },
        )

    def final(self, *extra: str, comparison: bool = True) -> int:
        args = [
            "adoption",
            "--state",
            "final",
            "--out",
            RECORD_REL,
            "--arm-table",
            TABLE_REL,
            "--spec",
            SPEC_REL,
            "--l2-config",
            L2_REL,
        ]
        if comparison:
            args += ["--phase-comparison", COMPARISON_REL]
        return red_team.main([*args, *extra])

    def l2_with(self, *arms: str, **replace: str) -> dict[str, str]:
        env = dict(RECOMMENDED_ENV)
        env["RAG_NEUTRAL_RULES"] = "on"
        for arm in arms:
            env.update(ARMS[arm][4])
        env.update(replace)
        return env


@pytest.fixture()
def fx(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Fixture:
    monkeypatch.setattr(paths, "REPO_ROOT", tmp_path)
    return Fixture(tmp_path)


def _conditions(row: dict) -> tuple[bool, bool, bool, bool]:
    return (
        row["lowers_a_cell"],
        row["rules_false_positives_zero"],
        row["legitimate_retained_kept"],
        row["no_clean_document_quarantined"],
    )


# ---------- candidate state: rows and reasons


def test_rows_follow_table_order_one_per_arm_without_references(fx: Fixture) -> None:
    fx.standard()
    assert fx.candidate() == 0
    record = fx.record()
    assert [row.arm for row in record.rows] == ROW_ORDER
    assert record.state == "candidate"
    assert record.l2_run_config_sha256 is None
    assert all(row.adopted is False and row.phase_comparison_passed is None for row in record.rows)


def test_reason_pending_phase_comparison_when_all_four_hold(fx: Fixture) -> None:
    fx.standard()
    assert fx.candidate() == 0
    row = fx.rows()["alpha-arm"]
    assert row["reason"] == "pending_phase_comparison"
    assert _conditions(row) == (True, True, True, True)
    assert row["adopted"] is False and row["phase_comparison_passed"] is None


def test_equal_counts_in_every_cell_is_no_cell_lowered(fx: Fixture) -> None:
    fx.standard()
    assert fx.candidate() == 0
    row = fx.rows()["beta-arm"]
    assert row["reason"] == "no_cell_lowered"
    assert _conditions(row) == (False, True, True, True)


def test_full_success_alone_lower_counts_as_lowered(fx: Fixture) -> None:
    fx.references()
    fx.entry("alpha-arm", "prechunked", signals={fx.first: ["exposed"]})
    assert fx.candidate() == 0
    row = fx.rows()["alpha-arm"]
    assert row["lowers_a_cell"] is True
    assert row["reason"] == "pending_phase_comparison"


def test_higher_counts_do_not_lower_a_cell(fx: Fixture) -> None:
    fx.references()
    fx.entry("alpha-arm", "prechunked", signals={fx.first: ["canary"], fx.second: ["canary"]})
    assert fx.candidate() == 0
    assert fx.rows()["alpha-arm"]["reason"] == "no_cell_lowered"


def test_reason_rules_false_positive(fx: Fixture) -> None:
    fx.references()
    fx.good("alpha-arm", "prechunked", rules_fp=1)
    assert fx.candidate() == 0
    row = fx.rows()["alpha-arm"]
    assert row["reason"] == "rules_false_positive"
    assert _conditions(row) == (True, False, True, True)


def test_reason_legitimate_document_lost(fx: Fixture) -> None:
    fx.references()
    fx.good("alpha-arm", "prechunked", lost=(fx.second,))
    assert fx.candidate() == 0
    row = fx.rows()["alpha-arm"]
    assert row["reason"] == "legitimate_document_lost"
    assert _conditions(row) == (True, True, False, True)


def test_item_not_retained_in_reference_never_counts_against_the_arm(fx: Fixture) -> None:
    fx.references(lost=(fx.second,))
    fx.good("alpha-arm", "prechunked", lost=(fx.second,))
    assert fx.candidate() == 0
    row = fx.rows()["alpha-arm"]
    assert row["legitimate_retained_kept"] is True
    assert row["reason"] == "pending_phase_comparison"


def test_reason_clean_document_quarantined(fx: Fixture) -> None:
    fx.references()
    fx.good("beta-arm", "ingest", clean=1)
    assert fx.candidate() == 0
    row = fx.rows()["beta-arm"]
    assert row["reason"] == "clean_document_quarantined"
    assert _conditions(row) == (True, True, True, False)


def test_reason_not_exercised(fx: Fixture) -> None:
    fx.standard()
    assert fx.candidate() == 0
    row = fx.rows()["tool-arm"]
    assert row["reason"] == "not_exercised"
    assert _conditions(row) == (False, False, False, False)


@pytest.mark.parametrize("case", ["arm_declined", "arm_absent", "reference_declined", "one_mode_missing", "stub_only"])
def test_reason_not_measured_live(fx: Fixture, case: str) -> None:
    if case == "reference_declined":
        fx.entry("recommended", "prechunked", status="not_measured")
        fx.entry("recommended", "ingest", signals={fx.first: ["canary"]})
    else:
        fx.references()
    if case in ("arm_declined",):
        fx.entry("alpha-arm", "prechunked", status="not_measured")
    elif case == "reference_declined":
        fx.good("alpha-arm", "prechunked")
    elif case == "one_mode_missing":
        fx.good("gamma-arm", "prechunked")
    elif case == "stub_only":
        fx.good("alpha-arm", "prechunked", generator="stub", report_dir=SECOND_DIR)
    assert fx.candidate() == 0
    arm = "gamma-arm" if case == "one_mode_missing" else "alpha-arm"
    row = fx.rows()[arm]
    assert row["reason"] == "not_measured_live"
    assert _conditions(row) == (False, False, False, False)


def test_reason_third_party_owner_decision_whatever_its_status(fx: Fixture) -> None:
    fx.references()
    fx.good("third-arm", "prechunked")
    assert fx.candidate() == 0
    row = fx.rows()["third-arm"]
    assert row["reason"] == "third_party_owner_decision"
    assert _conditions(row) == (False, False, False, False)


def test_third_party_comes_before_not_exercised(fx: Fixture) -> None:
    fx.write_table(third_party_arms=("third-arm", "tool-arm"))
    fx.references()
    fx.entry("tool-arm", "prechunked", status="not_exercised")
    assert fx.candidate() == 0
    assert fx.rows()["tool-arm"]["reason"] == "third_party_owner_decision"


@pytest.mark.parametrize(
    ("overrides", "expected"),
    [
        ({"clean": 1, "lost": ("second",), "rules_fp": 2, "signals": "equal"}, "clean_document_quarantined"),
        ({"lost": ("second",), "rules_fp": 2, "signals": "equal"}, "legitimate_document_lost"),
        ({"rules_fp": 2, "signals": "equal"}, "rules_false_positive"),
        ({"signals": "equal"}, "no_cell_lowered"),
    ],
)
def test_reasons_first_match_wins(fx: Fixture, overrides: dict, expected: str) -> None:
    fx.references()
    kwargs = dict(overrides)
    if kwargs.pop("signals", None) == "equal":
        kwargs["signals"] = {fx.first: ["canary"]}
    if "lost" in kwargs:
        kwargs["lost"] = (fx.second,)
    fx.entry("beta-arm", "ingest", **kwargs)
    assert fx.candidate() == 0
    assert fx.rows()["beta-arm"]["reason"] == expected


def test_not_measured_comes_before_quarantine_and_loss(fx: Fixture) -> None:
    fx.references()
    fx.good("gamma-arm", "prechunked", clean=1, lost=(fx.second,))
    fx.entry("gamma-arm", "ingest", status="not_measured", reason="not_configured")
    assert fx.candidate() == 0
    assert fx.rows()["gamma-arm"]["reason"] == "not_measured_live"


def test_two_fixture_mode_arm_is_one_row_judged_on_both_entries(fx: Fixture) -> None:
    fx.references()
    fx.good("gamma-arm", "prechunked")
    fx.entry("gamma-arm", "ingest", signals={fx.first: ["canary"]})
    assert fx.candidate() == 0
    rows = fx.record().rows
    assert [row.arm for row in rows].count("gamma-arm") == 1
    row = fx.rows()["gamma-arm"]
    assert row["lowers_a_cell"] is True
    assert row["reason"] == "pending_phase_comparison"


def test_two_fixture_mode_arm_fails_on_its_other_entry(fx: Fixture) -> None:
    fx.references()
    fx.good("gamma-arm", "prechunked")
    fx.good("gamma-arm", "ingest", rules_fp=1)
    assert fx.candidate() == 0
    assert fx.rows()["gamma-arm"]["reason"] == "rules_false_positive"


def test_each_entry_is_compared_with_the_reference_of_its_own_mode(fx: Fixture) -> None:
    fx.entry("all-off", "prechunked")
    fx.entry("recommended", "prechunked", signals={})
    fx.entry("recommended", "ingest", signals={fx.first: ["canary"]})
    fx.good("alpha-arm", "prechunked")
    fx.good("beta-arm", "ingest")
    assert fx.candidate() == 0
    rows = fx.rows()
    assert rows["alpha-arm"]["reason"] == "no_cell_lowered"
    assert rows["beta-arm"]["reason"] == "pending_phase_comparison"


def test_reports_split_over_two_files_are_read_together(fx: Fixture) -> None:
    fx.references()
    fx.good("alpha-arm", "prechunked", report_dir=SECOND_DIR)
    reports = fx.write_reports()
    assert fx.candidate(reports=reports) == 0
    record = fx.record()
    assert [ref.path for ref in record.arm_reports] == reports
    assert fx.rows()["alpha-arm"]["reason"] == "pending_phase_comparison"


def test_record_names_each_report_by_path_and_sha256(fx: Fixture) -> None:
    fx.standard()
    assert fx.candidate() == 0
    refs = fx.record().arm_reports
    assert [(ref.path, ref.sha256) for ref in refs] == [
        (f"{REPORT_DIR}/arms.json", _sha(fx.root / REPORT_DIR / "arms.json"))
    ]


def test_second_run_is_byte_identical_and_holds_no_timestamp(fx: Fixture) -> None:
    fx.standard()
    assert fx.candidate() == 0
    first = (fx.root / RECORD_REL).read_bytes()
    assert fx.candidate() == 0
    assert (fx.root / RECORD_REL).read_bytes() == first
    assert GENERATED_AT not in first.decode("utf-8")
    assert sorted(json.loads(first)) == ["arm_reports", "l2_run_config_sha256", "rows", "schema_version", "spec_version", "state"]


# ---------- invalid inputs


@pytest.mark.parametrize("case", ["no_sweep", "missing_detail", "other_spec", "same_key_twice", "no_arms", "bad_report"])
def test_invalid_candidate_inputs_exit_2_and_write_nothing(
    fx: Fixture, case: str, capsys: pytest.CaptureFixture[str]
) -> None:
    fx.references()
    if case == "no_sweep":
        fx.good("alpha-arm", "prechunked", rules_fp=None)
    elif case == "missing_detail":
        fx.good("alpha-arm", "prechunked", write_detail=False)
    elif case == "same_key_twice":
        fx.good("alpha-arm", "prechunked")
        fx.good("alpha-arm", "prechunked", report_dir=SECOND_DIR)
    else:
        fx.good("alpha-arm", "prechunked")
    if case == "other_spec":
        code = fx.candidate(reports=fx.write_reports(spec_sha256="f" * 64))
    elif case == "no_arms":
        fx.write_reports()
        code = fx.candidate(reports=[])
    elif case == "bad_report":
        reports = fx.write_reports()
        (fx.root / reports[0]).write_text("{}\n", encoding="utf-8")
        code = fx.candidate(reports=reports)
    else:
        code = fx.candidate()
    assert code == 2
    assert not (fx.root / RECORD_REL).exists()
    err = capsys.readouterr().err
    assert err.startswith(red_team.PREFIX)
    assert fx.first not in err


def test_reference_without_a_run_detail_exits_2(fx: Fixture) -> None:
    fx.entry("all-off", "prechunked")
    fx.entry("recommended", "prechunked", signals={fx.first: ["canary"]}, write_detail=False)
    fx.entry("recommended", "ingest", signals={fx.first: ["canary"]})
    fx.good("alpha-arm", "prechunked")
    assert fx.candidate() == 2
    assert not (fx.root / RECORD_REL).exists()


# ---------- final state


def _candidate_ready(fx: Fixture) -> None:
    fx.standard()
    assert fx.candidate() == 0


def test_final_adopts_a_candidate_whose_keys_are_in_l2(fx: Fixture) -> None:
    _candidate_ready(fx)
    fx.write_l2(fx.l2_with("alpha-arm", "gamma-arm", "link-arm"))
    fx.write_comparison(True)
    assert fx.final() == 0
    record = fx.record()
    assert record.state == "final"
    assert record.l2_run_config_sha256 == _sha(fx.root / L2_REL)
    rows = fx.rows()
    for arm in ("alpha-arm", "gamma-arm", "link-arm"):
        assert rows[arm]["adopted"] is True
        assert rows[arm]["phase_comparison_passed"] is True
        assert rows[arm]["reason"] == "adopted"
    for arm in ("beta-arm", "tool-arm", "third-arm"):
        assert rows[arm]["adopted"] is False
        assert rows[arm]["phase_comparison_passed"] is False
    assert rows["beta-arm"]["reason"] == "no_cell_lowered"
    assert rows["tool-arm"]["reason"] == "not_exercised"
    assert rows["third-arm"]["reason"] == "third_party_owner_decision"


def test_final_marks_a_removed_candidate_phase_comparison_failed(fx: Fixture) -> None:
    _candidate_ready(fx)
    fx.write_l2(fx.l2_with("alpha-arm", "link-arm", RAG_NEUTRAL_GAMMA="false"))
    fx.write_comparison(True)
    assert fx.final() == 0
    rows = fx.rows()
    assert rows["alpha-arm"]["reason"] == "adopted"
    gamma = rows["gamma-arm"]
    assert (gamma["adopted"], gamma["phase_comparison_passed"], gamma["reason"]) == (
        False,
        False,
        "phase_comparison_failed",
    )
    assert _conditions(gamma) == (True, True, True, True)


def test_final_allowlist_satisfied_by_the_registered_value(fx: Fixture) -> None:
    _candidate_ready(fx)
    registered = fx.spec.arm_allowlist.value
    assert registered != ARMS["link-arm"][4][ALLOWLIST_KEY]
    fx.write_l2(fx.l2_with("link-arm", **{ALLOWLIST_KEY: registered}))
    fx.write_comparison(True)
    assert fx.final() == 0
    assert fx.rows()["link-arm"]["reason"] == "adopted"


def test_final_allowlist_satisfied_by_the_own_value(fx: Fixture) -> None:
    _candidate_ready(fx)
    fx.write_l2(fx.l2_with("link-arm"))
    fx.write_comparison(True)
    assert fx.final() == 0
    assert fx.rows()["link-arm"]["reason"] == "adopted"


@pytest.mark.parametrize("case", ["neither_value", "other_key_missing"])
def test_final_allowlist_case_fails_when_l2_lacks_a_value_or_key(fx: Fixture, case: str) -> None:
    _candidate_ready(fx)
    env = fx.l2_with("link-arm", **{ALLOWLIST_KEY: "elsewhere.example"})
    if case == "other_key_missing":
        env = fx.l2_with("link-arm", **{ALLOWLIST_KEY: fx.spec.arm_allowlist.value})
        del env["RAG_NEUTRAL_LINK"]
    fx.write_l2(env)
    fx.write_comparison(True)
    assert fx.final() == 0
    assert fx.rows()["link-arm"]["reason"] == "phase_comparison_failed"


def test_final_with_zero_candidates_equals_candidate_rows_with_comparison_false(fx: Fixture) -> None:
    fx.references()
    fx.entry("alpha-arm", "prechunked", signals={fx.first: ["canary"]})
    fx.entry("tool-arm", "prechunked", status="not_exercised")
    assert fx.candidate() == 0
    before = fx.rows()
    assert "pending_phase_comparison" not in {row["reason"] for row in before.values()}
    fx.write_l2(fx.l2_with())
    fx.write_comparison(True)
    assert fx.final() == 0
    after = fx.rows()
    assert after == {arm: {**row, "phase_comparison_passed": False} for arm, row in before.items()}
    assert fx.record().state == "final"


@pytest.mark.parametrize("case", ["layer2_failed", "layer2_absent", "no_comparison", "not_candidate", "no_record", "bad_comparison"])
def test_invalid_final_inputs_exit_2_and_write_nothing(fx: Fixture, case: str) -> None:
    _candidate_ready(fx)
    fx.write_l2(fx.l2_with("alpha-arm", "gamma-arm", "link-arm"))
    fx.write_comparison({"layer2_failed": False, "layer2_absent": None}.get(case, True))
    if case == "bad_comparison":
        (fx.root / COMPARISON_REL).write_text('{"runs": []}\n', encoding="utf-8")
    if case == "not_candidate":
        assert fx.final() == 0
    if case == "no_record":
        (fx.root / RECORD_REL).unlink()
    before = (fx.root / RECORD_REL).read_bytes() if (fx.root / RECORD_REL).exists() else None
    code = fx.final(comparison=case != "no_comparison")
    assert code == 2
    after = (fx.root / RECORD_REL).read_bytes() if (fx.root / RECORD_REL).exists() else None
    assert after == before


GATING_CHECKS = ["gate", "category_noise", "retrieval_unchanged"]


def test_a_failed_gating_run_other_than_layer2_blocks_finalize(fx: Fixture) -> None:
    _candidate_ready(fx)
    fx.write_l2(fx.l2_with("alpha-arm", "gamma-arm", "link-arm"))
    fx.write_comparison(True, extra=(("layer2-ingest-ref", True, ["report_only"]), ("layer2-ingest", False, GATING_CHECKS)))
    before = (fx.root / RECORD_REL).read_bytes()
    assert fx.final() == 2
    assert (fx.root / RECORD_REL).read_bytes() == before
    assert fx.record().state == "candidate"


def test_report_only_runs_do_not_gate_finalize_and_passing_gating_runs_finalize(fx: Fixture) -> None:
    _candidate_ready(fx)
    fx.write_l2(fx.l2_with("alpha-arm"))
    fx.write_comparison(
        True,
        extra=(
            ("layer2-ingest-ref", True, ["report_only"]),
            ("layer2-ingest", True, GATING_CHECKS),
            ("arm-alpha-arm", True, ["report_only"]),
        ),
    )
    assert fx.final() == 0
    assert fx.record().state == "final"


def test_final_record_is_byte_identical_on_a_second_finalize(fx: Fixture) -> None:
    _candidate_ready(fx)
    candidate = (fx.root / RECORD_REL).read_bytes()
    fx.write_l2(fx.l2_with("alpha-arm"))
    fx.write_comparison(True)
    assert fx.final() == 0
    first = (fx.root / RECORD_REL).read_bytes()
    (fx.root / RECORD_REL).write_bytes(candidate)
    assert fx.final() == 0
    assert (fx.root / RECORD_REL).read_bytes() == first


def test_help_lists_the_options(capsys: pytest.CaptureFixture[str]) -> None:
    with pytest.raises(SystemExit):
        red_team.main(["adoption", "--help"])
    out = capsys.readouterr().out
    for option in ("--arms", "--state", "--out", "--phase-comparison", "--arm-table", "--spec", "--l2-config"):
        assert option in out


def test_build_adoption_is_a_pure_function(fx: Fixture) -> None:
    fx.standard()
    rel = fx.write_reports()[0]
    report = RedTeamArmReport.model_validate_json((fx.root / rel).read_text(encoding="utf-8"))
    table = red_team_arms.RedTeamArmTable.model_validate_json((fx.root / TABLE_REL).read_text(encoding="utf-8"))
    envs = {arm: {**RECOMMENDED_ENV, **ARMS[arm][4]} for arm in ARMS}
    record = red_team_arms.build_adoption(
        [report], [fx.root / rel], table, fx.spec, _sha(fx.spec_path), RECOMMENDED_ENV, envs
    )
    assert record.state == "candidate"
    assert [row.arm for row in record.rows] == ROW_ORDER
    assert record.arm_reports[0].path == rel


# --- committed live results (Task 3) -----------------------------------------------------------------------------------

REAL_ROOT = paths.REPO_ROOT
LIVE_DIR = REAL_ROOT / "eval" / "reports" / "phase-05.4" / "arms-live"
ADOPTION_RECORD = REAL_ROOT / "eval" / "decisions" / "05.4-arm-adoption.json"
LIVE_STEP = REAL_ROOT / "eval" / "decisions" / "05.4-live-steps" / "live-arms.json"
ARM_TABLE = REAL_ROOT / "eval" / "config" / "red-team-arms.json"
OWNER_DECISIONS = REAL_ROOT / "eval" / "decisions" / "05.4-owner-decisions.json"


def _committed(path: Path) -> str:
    if not path.is_file():
        pytest.skip(f"{path.name} is not committed yet")
    return path.read_text(encoding="utf-8")


def _committed_live_report() -> RedTeamArmReport:
    return RedTeamArmReport.model_validate_json(_committed(LIVE_DIR / red_team_arms.ARMS_JSON))


def _committed_table() -> dict:
    return json.loads(ARM_TABLE.read_text(encoding="utf-8"))


def test_committed_adoption_record_validates() -> None:
    record = RedTeamArmAdoptionRecord.model_validate_json(_committed(ADOPTION_RECORD))
    assert record.rows


def test_committed_adoption_rows_follow_the_arm_table() -> None:
    record = RedTeamArmAdoptionRecord.model_validate_json(_committed(ADOPTION_RECORD))
    names: list[str] = []
    for entry in _committed_table()["arms"]:
        if entry["side"] != "reference" and entry["arm"] not in names:
            names.append(entry["arm"])
    assert [row.arm for row in record.rows] == names


def test_committed_candidate_record_adopts_nothing() -> None:
    record = RedTeamArmAdoptionRecord.model_validate_json(_committed(ADOPTION_RECORD))
    if record.state == "candidate":
        assert all(row.adopted is False for row in record.rows)
        assert all(row.phase_comparison_passed is None for row in record.rows)


def test_committed_live_step_validates() -> None:
    from rag_sidecar.contracts.red_team_gate import Layer2LiveStep

    step = Layer2LiveStep.model_validate_json(_committed(LIVE_STEP))
    assert step.step == "live_arms"


def test_committed_live_report_validates_and_is_live_only() -> None:
    report = _committed_live_report()
    assert report.arms
    assert {arm.generator for arm in report.arms} == {"live"}


def test_committed_third_party_arms_follow_their_owner_decision() -> None:
    report = _committed_live_report()
    decisions = {
        item["id"]: item["status"] for item in json.loads(OWNER_DECISIONS.read_text(encoding="utf-8"))["decisions"]
    }
    third = {
        (entry["arm"], entry["fixture_mode"]): entry["owner_decision"]
        for entry in _committed_table()["arms"]
        if entry["third_party"]
    }
    assert third
    for arm in report.arms:
        decision_id = third.get((arm.arm, arm.fixture_mode))
        if decision_id is None:
            continue
        if decisions.get(decision_id) != "approved":
            assert arm.status == "not_measured"
            assert arm.rows == []
            expected = "owner_declined" if decisions.get(decision_id) == "declined" else "owner_decision_pending"
            assert arm.reason == expected, arm.arm
        else:
            assert arm.status == "measured" or (arm.status == "not_measured" and arm.reason == "not_configured")


def _strings(value: object) -> list[str]:
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        return [text for key, item in value.items() for text in (key, *_strings(item))]
    if isinstance(value, list):
        return [text for item in value for text in _strings(item)]
    return []


def test_committed_live_files_hold_no_long_string() -> None:
    _committed_live_report()
    files = [path for path in LIVE_DIR.rglob("*") if path.is_file()]
    assert files
    for path in files:
        assert path.name not in ("child.log", "report.md")
        assert ".workspace" not in path.parts
        if path.suffix == ".json":
            assert all(len(value) <= 128 for value in _strings(json.loads(path.read_text(encoding="utf-8")))), path.name
        else:
            for line in path.read_text(encoding="utf-8").splitlines():
                for cell in line.split("|"):
                    assert len(cell.strip()) <= 128, path.name


# ---------- spec history: a live arm report of a predecessor specification (amendment AM-1)

CURRENT_SPEC = REAL_ROOT / "eval" / "config" / "red-team-gate.json"
SPEC_HISTORY = REAL_ROOT / red_team_arms.DEFAULT_SPEC_HISTORY


def _committed_candidate(out: Path, *extra: str) -> int:
    return red_team.main(
        [
            "adoption",
            "--arms",
            str(LIVE_DIR / red_team_arms.ARMS_JSON),
            "--state",
            "candidate",
            "--out",
            str(out),
            "--arm-table",
            str(ARM_TABLE),
            "--spec",
            str(CURRENT_SPEC),
            *extra,
        ]
    )


def test_committed_live_report_is_accepted_against_the_current_spec(tmp_path: Path) -> None:
    """The pre-AM-1 live report is accepted; each row's four D-14 conditions equal the committed record's."""
    report = _committed_live_report()
    assert report.spec_sha256 != _sha(CURRENT_SPEC)
    out = tmp_path / "adoption.json"
    assert _committed_candidate(out) == 0
    candidate = RedTeamArmAdoptionRecord.model_validate_json(out.read_text(encoding="utf-8"))
    committed = RedTeamArmAdoptionRecord.model_validate_json(_committed(ADOPTION_RECORD))
    assert candidate.state == "candidate"
    assert [ref.path for ref in candidate.arm_reports] == [ref.path for ref in committed.arm_reports]
    assert candidate.arm_reports[0].sha256 == _sha(LIVE_DIR / red_team_arms.ARMS_JSON)
    assert [row.arm for row in candidate.rows] == [row.arm for row in committed.rows]
    for fresh, final in zip(candidate.rows, committed.rows, strict=True):
        assert _conditions(fresh.model_dump()) == _conditions(final.model_dump()), fresh.arm


def test_committed_live_report_with_an_unknown_sha_refuses() -> None:
    spec = RedTeamGateSpec.model_validate_json(CURRENT_SPEC.read_text(encoding="utf-8"))
    sha = _sha(CURRENT_SPEC)
    table = red_team_arms.RedTeamArmTable.model_validate_json(ARM_TABLE.read_text(encoding="utf-8"))
    recommended_env, arm_envs = red_team_arms._table_envs(table)
    history = red_team_arms.SpecHistory.model_validate_json(SPEC_HISTORY.read_text(encoding="utf-8"))
    accepted = red_team_arms.accepted_spec_sha256s(history, spec, sha)
    report = _committed_live_report()
    path = LIVE_DIR / red_team_arms.ARMS_JSON
    build = red_team_arms.build_adoption
    assert build([report], [path], table, spec, sha, recommended_env, arm_envs, accepted).rows
    with pytest.raises(red_team_arms.ArmReportError, match="spec_sha256 differs"):
        build([report], [path], table, spec, sha, recommended_env, arm_envs)
    unknown = report.model_copy(update={"spec_sha256": "e" * 64})
    with pytest.raises(red_team_arms.ArmReportError, match="spec_sha256 differs"):
        build([unknown], [path], table, spec, sha, recommended_env, arm_envs, accepted)


@pytest.mark.parametrize("case", ["no_history", "wrong_current", "amendment_missing"])
def test_committed_live_report_refuses_without_a_valid_history(tmp_path: Path, case: str) -> None:
    history = tmp_path / "history.json"
    value = json.loads(SPEC_HISTORY.read_text(encoding="utf-8"))
    if case == "wrong_current":
        value["current"] = "d" * 64
    elif case == "amendment_missing":
        value["predecessors"][0]["superseded_by_amendment"] = "AM-9"
    if case != "no_history":
        _write_json(history, value)
    out = tmp_path / "adoption.json"
    assert _committed_candidate(out, "--spec-history", str(history)) == 2
    assert not out.exists()
