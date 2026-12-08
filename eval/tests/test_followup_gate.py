"""Follow-up refusal floor gate tool (plan 06.2-64): spec check, run reading, validity rules V1 to V4."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from followup_gate_builders import (
    MAIN_UNANSWERABLE,
    OTHER_MAIN,
    SPEC,
    Paths,
    Tree,
    default_tree,
    remove_item,
    write_tree,
)

from rag_eval import followup_gate as fg
from rag_eval.paths import REPO_ROOT

RECORDED_AT = "2026-12-08T00:00:00+00:00"
TOOL = REPO_ROOT / "eval" / "src" / "rag_eval" / "followup_gate.py"


def _evaluate(paths: Paths, *extra: str) -> int:
    return fg.main(
        [
            "evaluate",
            "--spec", str(paths.spec),
            "--reports", str(paths.reports),
            "--parity", *[str(path) for path in paths.parity],
            "--tests", str(paths.tests),
            "--phase8", str(paths.phase8),
            "--out", str(paths.out),
            "--decision", str(paths.decision),
            "--recorded-at", RECORDED_AT,
            *extra,
        ]
    )


def _gates(paths: Paths) -> dict:
    return json.loads((paths.out / fg.GATES_JSON).read_text(encoding="utf-8"))


def _record(paths: Paths) -> dict:
    return json.loads(paths.decision.read_text(encoding="utf-8"))


def _rule(paths: Paths, rule: str) -> dict:
    return next(outcome for outcome in _gates(paths)["outcomes"] if outcome["id"] == rule)


def _run(tree: Tree) -> tuple[int, Paths]:
    paths = write_tree(tree)
    return _evaluate(paths), paths


@pytest.fixture
def tree(tmp_path: Path) -> Tree:
    return default_tree(tmp_path)


def _spec_copy(tmp_path: Path, change) -> Path:
    spec = json.loads(SPEC.read_text(encoding="utf-8"))
    change(spec)
    path = tmp_path / "spec.json"
    path.write_text(json.dumps(spec), encoding="utf-8")
    return path


# ---------- check


def test_check_accepts_the_committed_spec(capsys):
    assert fg.main(["check", "--spec", "eval/config/q62-followup-gate.json"]) == 0
    assert "reference arm skip-off" in capsys.readouterr().out


def _no_scenario_arm(tmp_path: Path):
    config = json.loads((REPO_ROOT / "eval/config/runs/q62-fu-skip-on.json").read_text(encoding="utf-8"))
    del config["query_llm_scenario"]
    path = tmp_path / "skip-on-no-scenario.json"
    path.write_text(json.dumps(config), encoding="utf-8")

    def change(spec):
        next(arm for arm in spec["arms"] if arm["name"] == "skip-on")["run_config"] = str(path)

    return change


@pytest.mark.parametrize(
    ("label", "expected"),
    [
        ("min_gate_n", "min_gate_n is 9"),
        ("arm", "arm table must hold 4"),
        ("scenario", "same switch and scenario"),
        ("rule", "gate rules are"),
        ("reference_skip_on", "reference_arm skip-on"),
        ("reference_unknown", "reference_arm other-arm"),
    ],
)
def test_check_rejects_a_spec_that_differs_from_the_registration(tmp_path, capsys, label, expected):
    changes = {
        "min_gate_n": lambda spec: spec.update(min_gate_n=9),
        "arm": lambda spec: spec.update(arms=spec["arms"][:3]),
        "scenario": _no_scenario_arm(tmp_path),
        "rule": lambda spec: spec["rules"].update(gates=spec["rules"]["gates"][:5]),
        "reference_skip_on": lambda spec: spec.update(reference_arm="skip-on"),
        "reference_unknown": lambda spec: spec.update(reference_arm="other-arm"),
    }
    path = _spec_copy(tmp_path, changes[label])
    assert fg.main(["check", "--spec", str(path)]) == 2
    assert expected in capsys.readouterr().err


def test_check_inputs_passes_on_a_complete_synthetic_tree(tree, monkeypatch, capsys):
    paths = write_tree(tree)
    monkeypatch.setattr(fg, "QUERY_LLM_TABLE", str(paths.table))
    assert fg.main(["check", "--spec", str(paths.spec), "--inputs"]) == 0
    assert "inputs checked" in capsys.readouterr().out


def test_check_inputs_names_a_golden_file_that_left_its_manifest(tree, monkeypatch, capsys):
    paths = write_tree(tree)
    monkeypatch.setattr(fg, "QUERY_LLM_TABLE", str(paths.table))
    golden = Path(json.loads(paths.spec.read_text(encoding="utf-8"))["populations"][1]["golden"])
    lines = golden.read_text(encoding="utf-8").splitlines(keepends=True)
    golden.write_text("".join(lines[1:]), encoding="utf-8")
    assert fg.main(["check", "--spec", str(paths.spec), "--inputs"]) == 2
    err = capsys.readouterr().err
    assert "population followup: golden file differs from its manifest" in err
    assert "ids differ from the registered ids" in err


def test_check_inputs_names_a_conversation_item_without_a_scenario_entry(tree, monkeypatch, capsys):
    paths = write_tree(tree)
    table = json.loads(paths.table.read_text(encoding="utf-8"))
    scenario = next(iter(table["scenarios"].values()))
    scenario["entries"] = [entry for entry in scenario["entries"] if entry["item_id"] != "fu-en-far-004"]
    paths.table.write_text(json.dumps(table), encoding="utf-8")
    monkeypatch.setattr(fg, "QUERY_LLM_TABLE", str(paths.table))
    assert fg.main(["check", "--spec", str(paths.spec), "--inputs"]) == 2
    assert "has no condense entry for ['fu-en-far-004']" in capsys.readouterr().err


def test_check_inputs_refuses_the_real_tree_until_the_followup_population_exists():
    if (REPO_ROOT / "eval/fixtures/followup/golden.jsonl").is_file():
        pytest.skip("06.2-63 wrote the follow-up population")
    assert fg.main(["check", "--spec", str(SPEC), "--inputs"]) == 2


def test_source_holds_no_band_minimum_arm_name_or_item_id():
    source = TOOL.read_text(encoding="utf-8")
    for literal in ("0.02", "MIN_GATE_N = ", "skip-off", "skip-on", "condense-ok", "fu-en-", "multi-turn-"):
        assert literal not in source


def test_registered_ids_are_the_44_of_section_e():
    ids = fg.registered_followup_ids(REPO_ROOT / ".planning/phases/06.2-query-layer-additions/06.2-58-GATES.md")
    assert len(ids) == len(set(ids)) == 44
    assert ids[0] == "fu-en-near-001" and "fu-en-far-018" in ids and ids[-1] == "fu-it-far-002"


# ---------- builder and the all-pass case


def test_builder_writes_eight_runs_and_the_default_tree_is_eligible(tree):
    code, paths = _run(tree)
    assert sorted(path.name for path in paths.reports.iterdir()) == sorted(
        f"{arm}-{population}" for arm in ("condense-ok", "skip-off", "skip-on", "inert") for population in ("main", "followup")
    )
    assert code == 0
    gates = _gates(paths)
    assert gates["eligible"] is True and gates["codes"] == []
    assert [outcome["status"] for outcome in gates["outcomes"]] == ["pass"] * 10
    assert _record(paths)["eligible"] is True


# ---------- V1


def _assert_invalid(code: int, paths: Paths, rule: str, expected_code: str) -> None:
    assert code == 2
    outcome = _rule(paths, rule)
    assert outcome["status"] == "invalid" and outcome["code"] == expected_code
    record = _record(paths)
    assert record["eligible"] is False and expected_code in record["codes"]


def test_V1_missing_run_directory_is_missing_data(tree):
    tree.drop_runs.add(("skip-on", "followup"))
    code, paths = _run(tree)
    _assert_invalid(code, paths, "V1", "missing_data")
    assert _rule(paths, "G3")["status"] == "missing_data"


def test_V1_missing_file_is_missing_data(tree):
    tree.drop_files.add(("inert", "main", "traces.jsonl"))
    code, paths = _run(tree)
    _assert_invalid(code, paths, "V1", "missing_data")


def test_V1_different_golden_sha_inside_a_population(tree):
    tree.golden_sha_override[("inert", "main")] = "f" * 64
    code, paths = _run(tree)
    _assert_invalid(code, paths, "V1", "V1")


def test_V1_different_item_ids_inside_a_population(tree):
    tree.drop_items.add(("condense-ok", "main", OTHER_MAIN[0]))
    code, paths = _run(tree)
    _assert_invalid(code, paths, "V1", "V1")


def test_V1_followup_ids_not_the_registered_set(tree):
    remove_item(tree, "followup", "fu-it-far-002")
    code, paths = _run(tree)
    _assert_invalid(code, paths, "V1", "V1")


def test_V1_main_set_without_a_premeasured_slice_a_id(tree):
    remove_item(tree, "main", tree.slice_a()[-1])
    code, paths = _run(tree)
    _assert_invalid(code, paths, "V1", "V1")
    assert tree.slice_a()[-1] in _rule(paths, "V1")["ids"]


def test_V1_recorded_run_config_name_is_not_the_arms(tree):
    tree.config_names["skip-on"] = "q62-fu-skip-off"
    code, paths = _run(tree)
    _assert_invalid(code, paths, "V1", "V1")


# ---------- V2


def test_V2_items_without_a_hash_are_left_out(tree):
    tree.set("skip-on", "main", OTHER_MAIN[0], config_hash=None)
    code, paths = _run(tree)
    assert code == 0 and _rule(paths, "V2")["status"] == "pass"


def test_V2_other_pattern_is_invalid(tree):
    tree.set("skip-on", "main", OTHER_MAIN[1], config_hash="h-off")
    code, paths = _run(tree)
    _assert_invalid(code, paths, "V2", "V2")
    assert _rule(paths, "V2")["ids"] == [OTHER_MAIN[1]]


def test_V2_all_four_hashes_equal_is_invalid(tree):
    for arm in ("condense-ok", "skip-off", "skip-on", "inert"):
        tree.set(arm, "followup", "fu-en-near-002", config_hash="same")
    code, paths = _run(tree)
    _assert_invalid(code, paths, "V2", "V2")


def test_V2_no_hash_anywhere_is_missing_data(tree):
    for out in tree.outs.values():
        out.config_hash = None
    code, paths = _run(tree)
    _assert_invalid(code, paths, "V2", "missing_data")


# ---------- V3


def test_V3_fallback_sets_of_the_scenario_arms_differ(tree):
    tree.set("skip-on", "main", tree.slice_a()[0], fallback=False)
    code, paths = _run(tree)
    _assert_invalid(code, paths, "V3", "V3")


def test_V3_followup_item_outside_the_fallback_set(tree):
    for arm in ("skip-off", "skip-on"):
        tree.set(arm, "followup", "fu-en-far-005", fallback=False)
    code, paths = _run(tree)
    _assert_invalid(code, paths, "V3", "V3")
    assert "fu-en-far-005" in _rule(paths, "V3")["ids"]


@pytest.mark.parametrize("arm", ["condense-ok", "inert"])
def test_V3_fallback_variant_without_the_scenario(tree, arm):
    tree.set(arm, "main", tree.slice_a()[2], fallback=True)
    code, paths = _run(tree)
    _assert_invalid(code, paths, "V3", "condense_ok_has_fallback")


# ---------- V4


def test_V4_fallback_set_differs_from_the_premeasured_list(tree):
    for arm in ("skip-off", "skip-on"):
        tree.set(arm, "main", OTHER_MAIN[2], fallback=True)
    code, paths = _run(tree)
    _assert_invalid(code, paths, "V4", "fallback_set_differs")
    assert _rule(paths, "V4")["ids"] == [OTHER_MAIN[2]]


def test_V4_unanswerable_fallback_items_do_not_enter_slice_a(tree):
    for arm in ("skip-off", "skip-on"):
        tree.set(arm, "main", MAIN_UNANSWERABLE[0], fallback=True)
    code, paths = _run(tree)
    assert _rule(paths, "V4")["status"] == "pass" and code == 0
