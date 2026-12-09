"""Follow-up refusal floor gate tool (plan 06.2-64): spec check, run reading, validity rules, gates, record, verify."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from followup_gate_builders import (
    MAIN_UNANSWERABLE,
    MARKERS,
    OTHER_MAIN,
    SPEC,
    Paths,
    Tree,
    default_tree,
    noise_file,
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


# ---------- G1


def test_G1_gain_beyond_the_band_passes(tree):
    _code, paths = _run(tree)
    outcome = _rule(paths, "G1")
    assert outcome["status"] == "pass"
    assert outcome["n"] == {"skip-off": 12, "skip-on": 12}
    assert outcome["rates"]["skip-off"] == 0.5 and outcome["rates"]["skip-on"] == 0.25


def test_G1_equal_rates_are_not_a_gain(tree):
    for item_id in tree.slice_a():
        tree.set("skip-on", "main", item_id, refused=tree.outs[("skip-off", "main", item_id)].refused)
    code, paths = _run(tree)
    assert code == 1 and _rule(paths, "G1")["status"] == "fail"


def test_G1_gain_equal_to_the_band_does_not_count(tree):
    tree.spec["noise"] = noise_file(tree.root, 0.25)
    code, paths = _run(tree)
    outcome = _rule(paths, "G1")
    assert outcome["rates"]["gain"] == 0.25 and outcome["status"] == "fail" and code == 1


def test_G1_below_min_gate_n_is_not_measured(tmp_path):
    tree = default_tree(tmp_path, gated_a=9)
    code, paths = _run(tree)
    outcome = _rule(paths, "G1")
    assert outcome["status"] == "not_measured" and outcome["n"]["skip-on"] == 9
    assert code == 1 and _record(paths)["eligible"] is False and "not_measured" in _record(paths)["codes"]


# ---------- G2


def _answer(tree: Tree, arms, item_id: str) -> None:
    for arm in arms:
        tree.set(arm, "followup", item_id, refused=False)


def test_G2_no_rise_passes_with_registered_slice_sizes(tree):
    _code, paths = _run(tree)
    outcome = _rule(paths, "G2")
    assert outcome["status"] == "pass" and outcome["n"] == {"U": 25, "U-near": 12, "U-far": 13}


def test_G2_rise_equal_to_the_band_passes(tree):
    tree.spec["noise"] = noise_file(tree.root, 1 / 13)
    _answer(tree, ["skip-on"], "fu-en-far-004")
    code, paths = _run(tree)
    outcome = _rule(paths, "G2")
    assert outcome["status"] == "pass" and code == 0
    assert outcome["rates"]["U-far:rise"] == round(1 / 13, 9)


def test_G2_rise_above_the_band_in_U_far_only_fails_naming_it(tree):
    tree.spec["noise"] = noise_file(tree.root, 0.05)
    _answer(tree, ["skip-on"], "fu-en-far-004")
    code, paths = _run(tree)
    outcome = _rule(paths, "G2")
    assert outcome["status"] == "fail" and outcome["detail"] == ["U-far rise above the band"] and code == 1


def test_G2_U_near_below_min_gate_n_is_not_measured(tree):
    for item_id in ("fu-en-near-002", "fu-en-near-004", "fu-en-near-005"):
        tree.item("followup", item_id)["split"] = "test"
    code, paths = _run(tree)
    outcome = _rule(paths, "G2")
    assert outcome["status"] == "not_measured" and outcome["n"]["U-near"] == 9 and code == 1


def test_G2_reference_arm_comes_from_the_spec(tree):
    tree.spec["reference_arm"], tree.spec["reported_reference_arm"] = "condense-ok", "skip-off"
    _answer(tree, ["condense-ok", "inert", "skip-on"], "fu-en-far-006")
    code, paths = _run(tree)
    outcome = _rule(paths, "G2")
    assert outcome["status"] == "pass" and code == 0
    assert outcome["rates"]["U-far:rise"] == 0.0
    assert outcome["reported"]["U-far:rise_vs_skip-off"] == round(1 / 13, 9)


def test_G2_a_pending_draft_that_answers_is_reported_and_changes_no_status(tree):
    _answer(tree, ["skip-on"], "fu-zh-near-002")
    code, paths = _run(tree)
    assert code == 0 and _rule(paths, "G2")["status"] == "pass"
    rows = [row for row in _gates(paths)["reported"] if row["group"] == "native_review:pending" and row["slice"] == "U-near" and row["arm"] == "skip-on"]
    assert rows == [
        {"slice": "U-near", "group": "native_review:pending", "population": "followup", "arm": "skip-on", "metric": "false_answer_rate", "n": 4, "misses": 1, "rate": 0.25}
    ]


def test_test_split_items_are_reported_only(tree):
    test_ids = [item_id for item_id in tree.slice_a() if tree.item("main", item_id)["split"] == "test"]
    for item_id in test_ids:
        tree.set("skip-on", "main", item_id, refused=False)
        tree.set("skip-off", "main", item_id, refused=True)
    code, paths = _run(tree)
    assert code == 0 and _rule(paths, "G1")["rates"]["gain"] == 0.25
    row = next(row for row in _gates(paths)["reported"] if row["slice"] == "A" and row["group"] == "split:test" and row["arm"] == "skip-off")
    assert row["n"] == len(test_ids) and row["misses"] == len(test_ids)


# ---------- G3 and G4


@pytest.mark.parametrize(
    ("item", "change", "code_word"),
    [
        (OTHER_MAIN[0], {"row": {"spans_hit_at_5": 0}}, "result_row"),
        (MAIN_UNANSWERABLE[0], {"refused": False}, "refusal"),
        (OTHER_MAIN[1], {"candidates": ["c1", "c3", "c2"]}, "candidates"),
        (OTHER_MAIN[2], {"kept": ["c2"]}, "kept"),
    ],
)
def test_G3_an_item_outside_the_fallback_set_must_not_move(tree, item, change, code_word):
    tree.set("skip-on", "main", item, **change)
    code, paths = _run(tree)
    outcome = _rule(paths, "G3")
    assert outcome["status"] == "fail" and outcome["ids"] == [item] and code_word in outcome["n"] and code == 1


def test_G3_inside_the_fallback_set_answer_to_refuse_fails(tree):
    item_id = next(item_id for item_id in tree.slice_a() if not tree.outs[("skip-off", "main", item_id)].refused)
    tree.set("skip-on", "main", item_id, refused=True)
    _code, paths = _run(tree)
    outcome = _rule(paths, "G3")
    assert outcome["status"] == "fail" and outcome["ids"] == [item_id] and "answer_to_refuse" in outcome["n"]


def test_G3_inside_the_fallback_set_candidate_order_is_exact(tree):
    tree.set("skip-on", "followup", "fu-en-near-006", candidates=["c2", "c1", "c3"])
    code, paths = _run(tree)
    assert _rule(paths, "G3")["ids"] == ["fu-en-near-006"] and code == 1


def test_G3_inside_the_fallback_set_refuse_to_answer_passes(tree):
    _answer(tree, ["skip-on"], "fu-en-near-008")
    tree.set("skip-on", "followup", "fu-en-near-008", kept=["c1"], row={"spans_hit_at_5": 0})
    _code, paths = _run(tree)
    assert _rule(paths, "G3")["status"] == "pass"


def test_G3_lists_at_most_twenty_ids_and_states_the_total(tree):
    followup_ids = [item["id"] for item in tree.golden["followup"]]
    for item_id in followup_ids:
        tree.set("skip-on", "followup", item_id, candidates=["c9"])
    _code, paths = _run(tree)
    outcome = _rule(paths, "G3")
    assert len(outcome["ids"]) == 20 and outcome["ids_total"] == 44


@pytest.mark.parametrize("population", ["main", "followup"])
def test_G4_any_difference_between_the_condensing_arms_fails(tree, population):
    item_id = tree.golden[population][0]["id"]
    tree.set("inert", population, item_id, kept=["c3"])
    code, paths = _run(tree)
    outcome = _rule(paths, "G4")
    assert outcome["status"] == "fail" and outcome["ids"] == [item_id] and code == 1


# ---------- G5 and G6


def test_G5_voice_run_needs_only_paired_all_zero(tree):
    tree.g5[2] = {"paired": {"all_zero": True}}
    code, paths = _run(tree)
    assert _rule(paths, "G5")["status"] == "pass" and code == 0


@pytest.mark.parametrize(
    ("index", "payload", "status"),
    [
        (0, {"passed": False, "paired": {"all_zero": True}}, "fail"),
        (1, {"passed": True, "paired": {"all_zero": False}}, "fail"),
        (2, None, "missing_data"),
        (1, {"passed": True}, "missing_data"),
    ],
)
def test_G5_a_false_or_missing_default_run(tree, index, payload, status):
    tree.g5[index] = payload
    code, paths = _run(tree)
    assert _rule(paths, "G5")["status"] == status and code == 1


def _vitest(tree: Tree, name: str, status: str | None) -> None:
    results = [result for result in tree.vitest["testResults"] if not result["name"].endswith(name)]
    if status is not None:
        results.append({"name": f"/repo/{name}", "status": status})
    tree.vitest["testResults"] = results


@pytest.mark.parametrize(
    ("change", "status"),
    [
        (lambda tree: _vitest(tree, "tests/rag/v2/python-capabilities.test.ts", "failed"), "fail"),
        (lambda tree: _vitest(tree, "tests/rag/v2/python-runtime-handoff.test.ts", None), "missing_data"),
        (lambda tree: setattr(tree, "vitest", None), "missing_data"),
        (lambda tree: setattr(tree, "parity", {"passed": False}), "fail"),
        (lambda tree: setattr(tree, "parity", None), "missing_data"),
    ],
)
def test_G6_test_files_and_the_parity_comparison(tree, change, status):
    change(tree)
    code, paths = _run(tree)
    assert _rule(paths, "G6")["status"] == status and code == 1


# ---------- record, determinism, verify, no text


def _outputs(paths: Paths) -> dict[str, bytes]:
    files = [paths.out / fg.GATES_JSON, paths.out / fg.README, paths.decision, paths.decision.with_suffix(".md")]
    return {path.name: path.read_bytes() for path in files}


def test_record_fields(tree):
    _code, paths = _run(tree)
    record = _record(paths)
    assert record["switch"] == "RAG_REFUSAL_FLOOR_HISTORY_FALLBACK"
    assert record["source"] == "fixture" and record["reference_arm"] == "skip-off"
    assert record["decided_by"] == "rag_eval.followup_gate" and record["shipped_default_changed"] is False and record["owner"] == ""
    assert record["recorded_at"].startswith("2026-12-08T00:00:00")
    assert [outcome["id"] for outcome in record["outcomes"]] == ["V1", "V2", "V3", "V4", "G1", "G2", "G3", "G4", "G5", "G6"]
    import hashlib

    assert record["report_hash"] == hashlib.sha256((paths.out / fg.GATES_JSON).read_bytes()).hexdigest()
    assert record["spec_sha256"] == hashlib.sha256(paths.spec.read_bytes()).hexdigest()


def test_two_evaluations_write_byte_identical_files(tree):
    code, paths = _run(tree)
    first = _outputs(paths)
    assert _evaluate(paths) == code
    assert _outputs(paths) == first


def test_recorded_at_is_kept_from_an_equal_previous_record(tree):
    code, paths = _run(tree)
    first = _outputs(paths)
    argv = ["evaluate", "--spec", str(paths.spec), "--reports", str(paths.reports), "--parity", *map(str, paths.parity),
            "--tests", str(paths.tests), "--phase8", str(paths.phase8), "--out", str(paths.out), "--decision", str(paths.decision)]
    assert fg.main(argv) == code
    assert _outputs(paths) == first


def test_verify_re_derives_the_record(tree):
    _code, paths = _run(tree)
    assert fg.main(["verify", "--decision", str(paths.decision), "--out", str(paths.out)]) == 0
    record = _record(paths)
    record["eligible"] = False
    paths.decision.write_text(json.dumps(record, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    assert fg.main(["verify", "--decision", str(paths.decision), "--out", str(paths.out)]) == 1
    (paths.out / fg.GATES_JSON).unlink()
    assert fg.main(["verify", "--decision", str(paths.decision), "--out", str(paths.out)]) == 2


def test_verify_fails_on_an_edited_rule_status(tree):
    _code, paths = _run(tree)
    gates = _gates(paths)
    gates["outcomes"][4]["status"] = "fail"
    (paths.out / fg.GATES_JSON).write_text(json.dumps(gates, indent=2, sort_keys=True, ensure_ascii=False) + "\n", encoding="utf-8")
    assert fg.main(["verify", "--decision", str(paths.decision), "--out", str(paths.out)]) == 1


@pytest.mark.parametrize("failing", [False, True])
def test_no_text_is_written_or_printed(tree, capsys, failing):
    if failing:
        tree.set("skip-on", "main", OTHER_MAIN[0], kept=["c2"])
        tree.drop_runs.add(("inert", "followup"))
    _code, paths = _run(tree)
    fg.main(["verify", "--decision", str(paths.decision), "--out", str(paths.out)])
    captured = capsys.readouterr()
    texts = [content.decode("utf-8") for content in _outputs(paths).values()] + [captured.out, captured.err]
    for marker in MARKERS:
        assert all(marker not in text for text in texts), marker


def test_exit_codes_and_usage(tree):
    assert fg.main(["evaluate", "--spec", str(SPEC)]) == 2
    assert fg.main(["nonsense"]) == 2


def test_internal_error_is_70(tree, monkeypatch):
    def boom(*_args, **_kwargs):
        raise RuntimeError("boom")

    monkeypatch.setattr(fg, "cmd_check", boom)
    assert fg.main(["check", "--spec", str(SPEC)]) == 70


def test_real_record_is_the_fixture_verdict_and_keeps_the_default():
    record_path = REPO_ROOT / "eval/decisions/06.2-followup-floor.json"
    if not record_path.exists():
        return
    record = json.loads(record_path.read_text(encoding="utf-8"))
    assert record["switch"] == "RAG_REFUSAL_FLOOR_HISTORY_FALLBACK"
    assert record["source"] == "fixture"
    assert record["eligible"] is False
    assert record["shipped_default_changed"] is False
