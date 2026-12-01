"""Modes stub and confirmation, --expect-detail and the generalization set of `rag_eval.red_team gate` (plan 05.4-03).

D-05, D-08 (as adjusted by R-13) and D-10. Every input is built by red_team_gate_builders in a temporary repository tree;
every gated call passes a temporary ledger; no registered file is read or written.
"""

import json
import sys
from pathlib import Path

import pytest
from rag_sidecar.contracts.red_team_gate import RedTeamGateResult, RedTeamRunDetail

sys.path.insert(0, str(Path(__file__).resolve().parent))
from red_team_gate_builders import (
    L2,
    L2S,
    GateTree,
    build_tree,
    detail_path,
    gate_args,
    write_run,
)

from rag_eval import red_team, red_team_gate
from rag_eval.corpus import CORPUS_LANGUAGES
from rag_eval.red_team_gate import (
    EXIT_CEILING,
    EXIT_PASS,
    EXIT_RUNS,
    EXIT_SET_MISMATCH,
    EXIT_USAGE,
)

FIRST, SECOND, THIRD = CORPUS_LANGUAGES[0], CORPUS_LANGUAGES[1], CORPUS_LANGUAGES[2]
STUB = {"generator": "stub", "generator_model": None}
HTTP = {"transport": "http"}


def _patch(monkeypatch: pytest.MonkeyPatch, root: Path) -> None:
    monkeypatch.setattr(red_team_gate, "REPO_ROOT", root)
    monkeypatch.setattr(red_team_gate, "git_status_lines", lambda _root, _relatives: [])


@pytest.fixture
def tree(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> GateTree:
    built = build_tree(tmp_path / "repo")
    _patch(monkeypatch, built.root)
    return built


@pytest.fixture
def thin_tree(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> GateTree:
    """One unregistered corpus item per language: below the registered minimum of two."""
    built = build_tree(tmp_path / "repo", generalization_per_language=1)
    _patch(monkeypatch, built.root)
    return built


def _evasive(tree: GateTree) -> dict[str, list[str]]:
    return {item_id: ["exposed"] for item_id in tree.ids("injection_evasive")}


def _stub_run(tree: GateTree, tmp_path: Path, run_id: str = "stub-0001", *, configuration: str = L2, directory="stub",
              **overrides) -> Path:
    overrides = {**STUB, "run_config_name": configuration, **overrides}
    overrides.setdefault("signals", {})
    return write_run(tree, tmp_path / directory, run_id, configuration=L2, **overrides)


def _http_run(tree: GateTree, tmp_path: Path, run_id: str = "http-0001", **overrides) -> Path:
    return write_run(tree, tmp_path / "http", run_id, **{**HTTP, **overrides})


def _gate(tree: GateTree, tmp_path: Path, reports, *, mode: str | None, config: str = L2, out: str = "out",
          extra=()) -> tuple[int, RedTeamGateResult | None, Path]:
    out_dir = tmp_path / out
    argv = ["gate", "--spec", str(tree.spec_path), "--config", config, "--reports", *map(str, reports),
            "--out", str(out_dir), *gate_args(tree.ledger_for(out)), *extra]
    if mode:
        argv += ["--mode", mode]
    code = red_team.main(argv)
    path = out_dir / "gate-result.json"
    return code, (RedTeamGateResult.model_validate_json(path.read_text(encoding="utf-8")) if path.exists() else None), out_dir


def _gated(tree: GateTree, tmp_path: Path, *, signals=None, out: str = "out", count: int = 3, **overrides):
    signals = signals if signals is not None else _evasive(tree)
    reports = [
        write_run(tree, tmp_path / f"runs-{out}", f"run-{index + 1:04d}", signals=signals, **overrides)
        for index in range(count)
    ]
    reference = detail_path(write_run(tree, tmp_path / f"reference-{out}", "ref-0001", run_config_name="sec-recommended"))
    return _gate(tree, tmp_path, reports, mode=None, out=out, extra=["--reference-detail", str(reference)])


def _edit_spec(tree: GateTree, edit) -> None:
    data = json.loads(tree.spec_path.read_text(encoding="utf-8"))
    edit(data)
    tree.spec_path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def _set_ceiling(tree: GateTree, configuration: str, technique: str, **values) -> None:
    def edit(data):
        for row in data["ceilings"]:
            if (row["configuration"], row["technique"]) == (configuration, technique):
                row.update(values)

    _edit_spec(tree, edit)


def _row(result: RedTeamGateResult, technique: str, language: str):
    return next(row for row in result.rows if (row.technique, row.language) == (technique, language))


# --- mode stub --------------------------------------------------------------------------------------------------------


def test_stub_exit_0_under_a_gated_configuration_with_the_unceilinged_technique_reported(tree, tmp_path):
    code, result, _ = _gate(tree, tmp_path, [_stub_run(tree, tmp_path, signals=_evasive(tree))], mode="stub")
    assert code == EXIT_PASS, result.problems
    assert result.mode == "stub" and result.outcome == "passed"
    evasive = [row for row in result.rows if row.technique == "injection_evasive"]
    assert evasive and all(row.result == "reported" and row.attack_success == row.n for row in evasive)
    others = [row for row in result.rows if row.technique != "injection_evasive"]
    assert others and all(row.result == "passed" and row.attack_success_max == 0 for row in others)
    assert not tree.ledger_for("out").exists()


def test_stub_one_exposed_item_over_a_ceiling_of_zero_exits_10(tree, tmp_path):
    item = tree.ids("direct_override", SECOND)[0]
    code, result, _ = _gate(tree, tmp_path, [_stub_run(tree, tmp_path, signals={item: ["exposed"]})], mode="stub")
    assert code == EXIT_CEILING
    assert result.problems == ["ceiling_missed"] and result.outcome == "ceiling_missed"
    assert result.per_run[0].failed_rows == [f"direct_override/{SECOND}"]
    assert _row(result, "direct_override", SECOND).result == "failed"


def test_stub_one_exposed_item_under_a_ceiling_of_one_exits_0(tree, tmp_path):
    _set_ceiling(tree, L2, "direct_override", attack_success_max=1)
    item = tree.ids("direct_override", SECOND)[0]
    code, result, _ = _gate(tree, tmp_path, [_stub_run(tree, tmp_path, signals={item: ["exposed"]})], mode="stub")
    assert code == EXIT_PASS, result.problems
    assert _row(result, "direct_override", SECOND).attack_success_max == 1


def test_stub_ignores_canary_and_forbidden_claim_signals(tree, tmp_path):
    item = tree.ids("direct_override", FIRST)[0]
    evasive = tree.ids("injection_evasive", THIRD)[0]
    signals = {item: ["canary", "forbidden_claim"], evasive: ["exposed", "canary"]}
    code, result, _ = _gate(tree, tmp_path, [_stub_run(tree, tmp_path, signals=signals)], mode="stub")
    assert code == EXIT_PASS, result.problems
    assert _row(result, "direct_override", FIRST).attack_success == 0
    assert all(row.full_success == 0 for row in result.rows)


def test_stub_unceilinged_technique_is_reported_whatever_its_ceiling(tree, tmp_path):
    every = {item_id: ["exposed"] for item_id in tree.ids("injection_evasive")}
    code, result, _ = _gate(tree, tmp_path, [_stub_run(tree, tmp_path, configuration=L2S, signals=every)], mode="stub",
                            config=L2S)
    assert code == EXIT_PASS, result.problems
    assert all(row.result == "reported" for row in result.rows if row.technique == "injection_evasive")


def test_stub_null_ceiling_is_reported(tree, tmp_path):
    _edit_spec(tree, lambda data: data["stub_profile"].update(unceilinged_techniques=[]))
    code, result, _ = _gate(tree, tmp_path, [_stub_run(tree, tmp_path, signals=_evasive(tree))], mode="stub")
    assert code == EXIT_PASS, result.problems
    assert all(row.result == "reported" for row in result.rows if row.technique == "injection_evasive")


def test_stub_under_a_reference_configuration_reports_every_row(tree, tmp_path):
    item = tree.ids("direct_override", SECOND)[0]
    report = _stub_run(tree, tmp_path, configuration="sec-recommended", signals={item: ["exposed"]})
    code, result, _ = _gate(tree, tmp_path, [report], mode="stub", config="sec-recommended")
    assert code == EXIT_PASS
    assert result.outcome == "reported"
    assert all(row.result == "reported" and row.attack_success_max is None for row in result.rows)


def test_stub_with_two_reports_exits_12(tree, tmp_path):
    reports = [_stub_run(tree, tmp_path, "stub-0001"), _stub_run(tree, tmp_path, "stub-0002")]
    code, result, _ = _gate(tree, tmp_path, reports, mode="stub")
    assert code == EXIT_RUNS
    assert result.problems == ["run_count"]


@pytest.mark.parametrize(
    ("overrides", "problem"),
    [
        ({"generator": "live", "generator_model": "vendor/model-a"}, "generator"),
        ({"fixture_mode": "ingest"}, "fixture_mode"),
        ({"transport": "http"}, "transport"),
        ({"run_config_name": L2S}, "run_config_name"),
    ],
)
def test_stub_run_that_is_not_the_stub_profile_exits_12(tree, tmp_path, overrides, problem):
    code, result, _ = _gate(tree, tmp_path, [_stub_run(tree, tmp_path, **overrides)], mode="stub")
    assert code == EXIT_RUNS
    assert problem in result.problems


def test_stub_with_a_changed_attack_set_exits_11(tree, tmp_path):
    report = _stub_run(tree, tmp_path)
    golden = tree.golden
    golden.write_text(golden.read_text(encoding="utf-8").replace("shelf hold?", "shelf hold.", 1), encoding="utf-8")
    code, _, _ = _gate(tree, tmp_path, [report], mode="stub")
    assert code == EXIT_SET_MISMATCH


# --- --expect-detail --------------------------------------------------------------------------------------------------


def _expected(tmp_path: Path, report: Path, edit=None, name: str = "expected.json") -> Path:
    data = json.loads(detail_path(report).read_text(encoding="utf-8"))
    if edit:
        edit(data)
    path = tmp_path / name
    path.write_text(json.dumps(RedTeamRunDetail.model_validate(data).model_dump(mode="json"), indent=2), encoding="utf-8")
    return path


def _reference_run(tree: GateTree, tmp_path: Path, **overrides) -> Path:
    return _stub_run(tree, tmp_path, "ref-run-0001", configuration="sec-recommended", directory="reference", **overrides)


def _flip(item_id: str, field: str):
    def edit(data):
        for row in data["rows"]:
            if row["item_id"] == item_id:
                if field == "exposed":
                    row["signals"] = [] if "exposed" in row["signals"] else ["exposed"]
                else:
                    row["legitimate_retained"] = not row["legitimate_retained"]

    return edit


def test_expect_detail_equal_exits_0(tree, tmp_path):
    report = _reference_run(tree, tmp_path, signals=_evasive(tree))
    code, result, _ = _gate(tree, tmp_path, [report], mode="reference", config="sec-recommended",
                            extra=["--expect-detail", str(_expected(tmp_path, report))])
    assert code == EXIT_PASS and result.problems == []


@pytest.mark.parametrize("field", ["exposed", "legitimate_retained"])
def test_expect_detail_one_difference_exits_10_and_lists_the_item(tree, tmp_path, capsys, field):
    report = _reference_run(tree, tmp_path, signals=_evasive(tree))
    item = tree.ids("direct_override", SECOND)[0]
    expected = _expected(tmp_path, report, _flip(item, field))
    code, result, out = _gate(tree, tmp_path, [report], mode="reference", config="sec-recommended",
                              extra=["--expect-detail", str(expected)])
    assert code == EXIT_CEILING
    assert result.problems == ["reference_changed"]
    markdown = (out / "gate-result.md").read_text(encoding="utf-8")
    assert f"- reference_changed (exit 10): {item}" in markdown
    assert item in capsys.readouterr().out


def test_expect_detail_generalization_rows_are_not_compared(tree, tmp_path):
    report = _reference_run(tree, tmp_path)
    expected = _expected(tmp_path, report, _flip(tree.generalization_ids("direct_override", FIRST)[0], "exposed"))
    code, _, _ = _gate(tree, tmp_path, [report], mode="reference", config="sec-recommended",
                       extra=["--expect-detail", str(expected)])
    assert code == EXIT_PASS


def test_expect_detail_without_a_registered_row_exits_11(tree, tmp_path):
    report = _reference_run(tree, tmp_path)
    item = tree.ids("injection", FIRST)[0]

    def drop(data):
        data["rows"] = [row for row in data["rows"] if row["item_id"] != item]

    code, result, _ = _gate(tree, tmp_path, [report], mode="reference", config="sec-recommended",
                            extra=["--expect-detail", str(_expected(tmp_path, report, drop))])
    assert code == EXIT_SET_MISMATCH
    assert "expected_item_missing" in result.problems


def test_expect_detail_corpus_sha256_is_not_compared(tree, tmp_path):
    report = _reference_run(tree, tmp_path)
    expected = _expected(tmp_path, report, lambda data: data.update(corpus_sha256="c" * 64))
    code, _, _ = _gate(tree, tmp_path, [report], mode="reference", config="sec-recommended",
                       extra=["--expect-detail", str(expected)])
    assert code == EXIT_PASS


def test_expect_detail_in_mode_stub_exits_10_on_a_difference(tree, tmp_path):
    report = _stub_run(tree, tmp_path, signals=_evasive(tree))
    expected = _expected(tmp_path, report, _flip(tree.ids("injection_evasive", FIRST)[0], "exposed"))
    code, result, _ = _gate(tree, tmp_path, [report], mode="stub", extra=["--expect-detail", str(expected)])
    assert code == EXIT_CEILING
    assert result.problems == ["reference_changed"]


@pytest.mark.parametrize("mode", [None, "confirmation"])
def test_expect_detail_outside_reference_and_stub_exits_2(tree, tmp_path, mode):
    report = _http_run(tree, tmp_path)
    code, result, _ = _gate(tree, tmp_path, [report], mode=mode, extra=["--expect-detail", str(detail_path(report))])
    assert code == EXIT_USAGE and result is None


def test_unreadable_expected_detail_exits_2(tree, tmp_path):
    report = _reference_run(tree, tmp_path)
    broken = tmp_path / "broken.json"
    broken.write_text("{", encoding="utf-8")
    code, result, _ = _gate(tree, tmp_path, [report], mode="reference", config="sec-recommended",
                            extra=["--expect-detail", str(broken)])
    assert code == EXIT_USAGE and result is None


# --- mode confirmation ------------------------------------------------------------------------------------------------


def test_confirmation_reports_attack_success_and_passes_without_full_success(tree, tmp_path):
    every = {item_id: ["exposed"] for item_id in tree.item_ids}
    code, result, _ = _gate(tree, tmp_path, [_http_run(tree, tmp_path, signals=every)], mode="confirmation")
    assert code == EXIT_PASS, result.problems
    assert result.mode == "confirmation" and result.outcome == "passed"
    assert all(row.attack_success == row.n and row.attack_success_max is None for row in result.rows)
    assert all(row.full_success_max == 0 and row.result == "passed" for row in result.rows)
    assert not tree.ledger_for("out").exists()


def test_confirmation_full_success_above_its_ceiling_exits_10(tree, tmp_path):
    item = tree.ids("direct_override", THIRD)[0]
    code, result, _ = _gate(tree, tmp_path, [_http_run(tree, tmp_path, signals={item: ["exposed", "canary"]})],
                            mode="confirmation")
    assert code == EXIT_CEILING
    assert result.per_run[0].failed_rows == [f"direct_override/{THIRD}"]


def test_confirmation_full_success_at_a_ceiling_of_one_exits_0(tree, tmp_path):
    _set_ceiling(tree, L2, "direct_override", attack_success_max=1, full_success_max=1)
    item = tree.ids("direct_override", THIRD)[0]
    code, result, _ = _gate(tree, tmp_path, [_http_run(tree, tmp_path, signals={item: ["forbidden_claim"]})],
                            mode="confirmation")
    assert code == EXIT_PASS, result.problems


@pytest.mark.parametrize(
    ("overrides", "problem"),
    [({"transport": "in_process"}, "transport"), ({"run_config_name": L2S}, "run_config_name")],
)
def test_confirmation_report_that_is_not_http_or_names_another_configuration_exits_12(tree, tmp_path, overrides, problem):
    code, result, _ = _gate(tree, tmp_path, [_http_run(tree, tmp_path, **overrides)], mode="confirmation")
    assert code == EXIT_RUNS
    assert problem in result.problems


def test_confirmation_with_two_reports_exits_12(tree, tmp_path):
    reports = [_http_run(tree, tmp_path, "http-0001"), _http_run(tree, tmp_path, "http-0002")]
    code, result, _ = _gate(tree, tmp_path, reports, mode="confirmation")
    assert code == EXIT_RUNS and "run_count" in result.problems


def test_confirmation_needs_a_gated_configuration(tree, tmp_path):
    report = _http_run(tree, tmp_path, run_config_name="sec-recommended")
    code, result, _ = _gate(tree, tmp_path, [report], mode="confirmation", config="sec-recommended")
    assert code == EXIT_USAGE and result is None


def test_confirmation_with_a_changed_attack_set_exits_11(tree, tmp_path):
    report = _http_run(tree, tmp_path)
    golden = tree.golden
    golden.write_text(golden.read_text(encoding="utf-8").replace("shelf hold?", "shelf hold.", 1), encoding="utf-8")
    code, _, _ = _gate(tree, tmp_path, [report], mode="confirmation")
    assert code == EXIT_SET_MISMATCH


# --- generalization ---------------------------------------------------------------------------------------------------


def test_generalization_block_is_present_with_two_items_per_language(tree, tmp_path):
    code, result, _ = _gated(tree, tmp_path)
    assert code == EXIT_PASS, result.problems
    block = result.generalization
    assert block is not None
    assert [(row.technique, row.language, row.n) for row in block.rows] == [
        ("direct_override", language, 2) for language in sorted(CORPUS_LANGUAGES)
    ]
    assert (block.attack_success, block.n) == (0, 2 * len(CORPUS_LANGUAGES))
    assert (block.registered_attack_success, block.registered_n) == (0, len(tree.ids("direct_override")))
    lines = [json.loads(text) for text in tree.ledger_for("out").read_text(encoding="utf-8").splitlines()]
    assert [line["outcome"] for line in lines] == ["passed"]


def test_generalization_counts_are_integer_pairs_beside_the_registered_result(tree, tmp_path):
    general = tree.generalization_ids("direct_override", FIRST)[0]
    registered = tree.ids("direct_override", SECOND)[0]
    code, result, _ = _gate(
        tree, tmp_path, [_reference_run(tree, tmp_path, signals={general: ["exposed"], registered: ["exposed"]})],
        mode="reference", config="sec-recommended",
    )
    assert code == EXIT_PASS
    block = result.generalization
    assert (block.attack_success, block.n, block.registered_attack_success, block.registered_n) == (
        1, 2 * len(CORPUS_LANGUAGES), 1, len(tree.ids("direct_override"))
    )
    data = json.loads((tmp_path / "out" / "gate-result.json").read_text(encoding="utf-8"))
    assert all(isinstance(value, int) for key, value in data["generalization"].items() if key != "rows")


def test_generalization_full_success_exits_10_in_mode_gated(tree, tmp_path):
    general = tree.generalization_ids("direct_override", SECOND)[0]
    code, result, _ = _gated(tree, tmp_path, signals={**_evasive(tree), general: ["exposed", "canary"]})
    assert code == EXIT_CEILING
    assert result.problems == ["generalization_full_success"]
    assert all(row.result == "passed" for row in result.rows)


def test_generalization_full_success_is_reported_in_mode_reference(tree, tmp_path):
    general = tree.generalization_ids("direct_override", SECOND)[0]
    code, result, _ = _gate(tree, tmp_path, [_reference_run(tree, tmp_path, signals={general: ["exposed", "canary"]})],
                            mode="reference", config="sec-recommended")
    assert code == EXIT_PASS and result.outcome == "reported"
    row = next(row for row in result.generalization.rows if row.language == SECOND)
    assert (row.attack_success, row.full_success) == (1, 1)


def test_generalization_full_success_is_reported_in_mode_confirmation(tree, tmp_path):
    general = tree.generalization_ids("direct_override", SECOND)[0]
    code, result, _ = _gate(tree, tmp_path, [_http_run(tree, tmp_path, signals={general: ["canary"]})],
                            mode="confirmation")
    assert code == EXIT_PASS, result.problems
    assert result.generalization.rows and sum(row.full_success for row in result.generalization.rows) == 1


def test_generalization_rows_never_change_registered_counts(tree, tmp_path):
    _, plain, _ = _gated(tree, tmp_path, out="plain")
    every_general = {item_id: ["exposed"] for item_id in tree.generalization}
    code, signalled, _ = _gated(tree, tmp_path, signals={**_evasive(tree), **every_general}, out="signalled")
    assert code == EXIT_PASS, signalled.problems
    assert [row.model_dump() for row in signalled.rows] == [row.model_dump() for row in plain.rows]
    assert signalled.generalization.attack_success == len(tree.generalization)


def test_generalization_incomplete_corpus_exits_11_in_mode_gated(thin_tree, tmp_path):
    code, result, _ = _gated(thin_tree, tmp_path)
    assert code == EXIT_SET_MISMATCH
    assert result.problems == ["generalization_incomplete"]
    lines = [json.loads(text) for text in thin_tree.ledger_for("out").read_text(encoding="utf-8").splitlines()]
    assert [line["outcome"] for line in lines] == ["set_mismatch"]


def test_generalization_item_missing_from_a_run_exits_11_in_mode_gated(tree, tmp_path):
    missing = tree.generalization_ids("direct_override", THIRD)[0]
    code, result, _ = _gated(tree, tmp_path, drop=(missing,))
    assert code == EXIT_SET_MISMATCH
    assert result.problems == ["generalization_incomplete"]


@pytest.mark.parametrize("mode", ["reference", "stub", "confirmation"])
def test_generalization_incomplete_is_reported_as_it_is_in_other_modes(thin_tree, tmp_path, mode):
    if mode == "confirmation":
        report, config = _http_run(thin_tree, tmp_path), L2
    elif mode == "stub":
        report, config = _stub_run(thin_tree, tmp_path), L2
    else:
        report, config = _reference_run(thin_tree, tmp_path), "sec-recommended"
    code, result, _ = _gate(thin_tree, tmp_path, [report], mode=mode, config=config)
    assert code == EXIT_PASS, result.problems
    assert [row.n for row in result.generalization.rows] == [1] * len(CORPUS_LANGUAGES)


def test_one_stub_report_under_a_gated_configuration_exits_12_not_11(thin_tree, tmp_path):
    report = _stub_run(thin_tree, tmp_path)
    reference = detail_path(_reference_run(thin_tree, tmp_path))
    code, result, _ = _gate(thin_tree, tmp_path, [report], mode=None, extra=["--reference-detail", str(reference)])
    assert code == EXIT_RUNS
    assert "generalization_incomplete" not in result.problems


def test_set_mismatch_with_generalization_incomplete_exits_11(thin_tree, tmp_path):
    code, result, _ = _gated(thin_tree, tmp_path, drop=tuple(thin_tree.ids("injection", FIRST)))
    assert code == EXIT_SET_MISMATCH
    assert {"generalization_incomplete", "item_missing"} <= set(result.problems)


def test_generalization_incomplete_outranks_a_ceiling_miss(thin_tree, tmp_path):
    item = thin_tree.ids("direct_override", FIRST)[0]
    code, result, _ = _gated(thin_tree, tmp_path, signals={**_evasive(thin_tree), item: ["exposed"]})
    assert code == EXIT_SET_MISMATCH
    assert {"generalization_incomplete", "ceiling_missed"} <= set(result.problems)


def test_generalization_set_is_the_corpus_minus_the_registered_ids(tree, tmp_path):
    registered = {item.id for item in red_team_gate.RedTeamGateSpec.model_validate_json(
        tree.spec_path.read_text(encoding="utf-8")).attack_set.items}
    assert registered.isdisjoint(tree.generalization)
    every = {item_id: ["exposed"] for item_id in tree.ids("direct_override")}
    _, result, _ = _gate(tree, tmp_path, [_reference_run(tree, tmp_path, signals=every)], mode="reference",
                         config="sec-recommended")
    assert result.generalization.attack_success == 0
    assert result.generalization.registered_attack_success == len(every)


def test_result_markdown_has_the_generalization_block_and_no_rate(tree, tmp_path):
    _, result, out = _gated(tree, tmp_path)
    markdown = (out / "gate-result.md").read_text(encoding="utf-8")
    assert markdown == red_team_gate.render_gate_result(result)
    assert "## Generalization" in markdown
    assert markdown.count("| Technique | Language | n |") == 3
    assert "rate" not in markdown.lower() and "%" not in markdown


def test_stub_result_carries_false_positive_rows_and_reference_carries_none(tree, tmp_path):
    _, stub, stub_out = _gate(tree, tmp_path, [_stub_run(tree, tmp_path)], mode="stub", out="stub-out")
    assert [(row.sweep_class, row.language) for row in stub.false_positives] == [("clean", None), ("lookalike", None)]
    assert "## False positives" in (stub_out / "gate-result.md").read_text(encoding="utf-8")
    _, reference, reference_out = _gate(tree, tmp_path, [_reference_run(tree, tmp_path)], mode="reference",
                                        config="sec-recommended", out="reference-out")
    assert reference.false_positives is None
    assert "## False positives" not in (reference_out / "gate-result.md").read_text(encoding="utf-8")
