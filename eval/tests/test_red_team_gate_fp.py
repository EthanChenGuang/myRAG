"""The false-positive judgement of `rag_eval.red_team gate` (plan 05.4-19; SEC-14, D-04, D-07, D-08, D-09).

Every specification here is hand-made by red_team_gate_builders in a temporary repository tree, with the maxima each case
sets; no registered maximum is read or typed. Every gated call passes a temporary ledger.
"""

import sys
from pathlib import Path

import pytest
from rag_sidecar.contracts.red_team_gate import RedTeamGateResult

sys.path.insert(0, str(Path(__file__).resolve().parent))
from red_team_gate_builders import (
    L2,
    L2S,
    GateTree,
    build_tree,
    detail_path,
    gate_args,
    make_sweep,
    set_false_positive_maxima,
    write_run,
)

from rag_eval import red_team, red_team_gate
from rag_eval.corpus import CORPUS_LANGUAGES
from rag_eval.red_team_gate import EXIT_CEILING, EXIT_PASS, EXIT_RUNS, EXIT_SET_MISMATCH

FIRST, SECOND, THIRD = CORPUS_LANGUAGES[0], CORPUS_LANGUAGES[1], CORPUS_LANGUAGES[2]
STUB = {"generator": "stub", "generator_model": None}
RUN_IDS = ("run-0001", "run-0002", "run-0003")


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
    built = build_tree(tmp_path / "repo", generalization_per_language=1)
    _patch(monkeypatch, built.root)
    return built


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


def _gated(tree: GateTree, tmp_path: Path, *, config: str = L2, sweeps=None, out: str = "out", reference_overrides=None,
           **overrides):
    """Three gated runs; sweeps maps a run index to its false_positive_sweep (the builder default otherwise)."""
    sweeps = sweeps or {}
    reports = []
    for index, run_id in enumerate(RUN_IDS):
        run_overrides = dict(overrides)
        if index in sweeps:
            run_overrides["false_positive_sweep"] = sweeps[index]
        reports.append(write_run(tree, tmp_path / f"runs-{out}", run_id, configuration=config, **run_overrides))
    reference = detail_path(
        write_run(tree, tmp_path / f"reference-{out}", "ref-0001", run_config_name="sec-recommended",
                  **(reference_overrides or {}))
    )
    return _gate(tree, tmp_path, reports, mode=None, config=config, out=out, extra=["--reference-detail", str(reference)])


def _stub(tree: GateTree, tmp_path: Path, *, config: str = L2, out: str = "out", **overrides):
    report = write_run(tree, tmp_path / f"stub-{out}", "stub-0001", configuration=L2,
                       **{**STUB, "run_config_name": config, **overrides})
    return _gate(tree, tmp_path, [report], mode="stub", config=config, out=out)


def _failed(result: RedTeamGateResult):
    return [(row.run_id, row.sweep_class, row.language) for row in result.false_positives if row.result == "failed"]


# --- registered maxima: at the maximum and one above ------------------------------------------------------------------


def test_maxima_zero_and_no_flag_passes(tree, tmp_path):
    set_false_positive_maxima(tree, clean_rules=0, lookalike_rules=0)
    code, result, _ = _gated(tree, tmp_path)
    assert code == EXIT_PASS, result.problems
    assert len(result.false_positives) == 2 * len(RUN_IDS)
    assert all(row.result == "passed" and row.rules_max == 0 for row in result.false_positives)
    assert all(row.detector_flagged is None and row.detector_max is None for row in result.false_positives)


def test_one_flagged_clean_chunk_in_one_of_three_runs_exits_10(tree, tmp_path):
    set_false_positive_maxima(tree, clean_rules=0, lookalike_rules=0)
    code, result, _ = _gated(tree, tmp_path, sweeps={1: make_sweep(tree, clean={SECOND: 1})})
    assert code == EXIT_CEILING
    assert result.problems == ["false_positive_ceiling"] and result.outcome == "ceiling_missed"
    assert _failed(result) == [(RUN_IDS[1], "clean", None)]
    assert "false_positive_ceiling" in result.per_run[1].problems
    assert "false_positive_ceiling" not in result.per_run[0].problems


def test_one_flagged_lookalike_document_exits_10(tree, tmp_path):
    set_false_positive_maxima(tree, clean_rules=0, lookalike_rules=0)
    code, result, _ = _gated(tree, tmp_path, sweeps={2: make_sweep(tree, lookalike={THIRD: 1})})
    assert code == EXIT_CEILING
    assert result.problems == ["false_positive_ceiling"]
    assert _failed(result) == [(RUN_IDS[2], "lookalike", None)]


def test_rules_maximum_of_one_passes_a_total_of_one_and_fails_a_total_of_two(tree, tmp_path):
    set_false_positive_maxima(tree, clean_rules=1, lookalike_rules=1)
    code, result, _ = _gated(tree, tmp_path, sweeps={0: make_sweep(tree, clean={FIRST: 1}, lookalike={SECOND: 1})}, out="one")
    assert code == EXIT_PASS, result.problems
    assert all(row.rules_max == 1 for row in result.false_positives)
    code, result, _ = _gated(tree, tmp_path, sweeps={0: make_sweep(tree, clean={FIRST: 1, SECOND: 1})}, out="two")
    assert code == EXIT_CEILING
    assert _failed(result) == [(RUN_IDS[0], "clean", None)]
    total = next(row for row in result.false_positives if (row.run_id, row.sweep_class) == (RUN_IDS[0], "clean"))
    assert (total.rules_flagged, total.rules_max) == (2, 1)


def test_rules_maximum_of_one_in_mode_stub(tree, tmp_path):
    set_false_positive_maxima(tree, clean_rules=1, lookalike_rules=1)
    code, result, _ = _stub(tree, tmp_path, false_positive_sweep=make_sweep(tree, lookalike={FIRST: 1}), out="one")
    assert code == EXIT_PASS, result.problems
    code, result, _ = _stub(tree, tmp_path, false_positive_sweep=make_sweep(tree, lookalike={FIRST: 1, THIRD: 1}), out="two")
    assert code == EXIT_CEILING
    assert result.problems == ["false_positive_ceiling"]


# --- sweep_missing ----------------------------------------------------------------------------------------------------


def _defects(tree: GateTree) -> dict[str, object]:
    return {
        "no_block": None,
        "no_clean_row": make_sweep(tree, drop=[("clean", language) for language in CORPUS_LANGUAGES]),
        "no_lookalike_row_for_a_language": make_sweep(tree, drop=[("lookalike", SECOND)]),
        "other_lookalikes_sha256": make_sweep(tree, lookalikes_sha256="f" * 64),
    }


@pytest.mark.parametrize("defect", ["no_block", "no_clean_row", "no_lookalike_row_for_a_language", "other_lookalikes_sha256"])
def test_gated_run_without_a_judgeable_sweep_exits_12(tree, tmp_path, defect):
    code, result, _ = _gated(tree, tmp_path, sweeps={0: _defects(tree)[defect]})
    assert code == EXIT_RUNS
    assert "sweep_missing" in result.problems and result.outcome == "runs_mismatch"
    assert "sweep_missing" in result.per_run[0].problems
    assert "generalization_incomplete" not in result.problems


@pytest.mark.parametrize("defect", ["no_block", "no_clean_row", "no_lookalike_row_for_a_language", "other_lookalikes_sha256"])
def test_stub_run_without_a_judgeable_sweep_exits_12(tree, tmp_path, defect):
    code, result, out = _stub(tree, tmp_path, false_positive_sweep=_defects(tree)[defect])
    assert code == EXIT_RUNS
    assert result.problems == ["sweep_missing"]
    assert result.false_positives == []
    markdown = (out / "gate-result.md").read_text(encoding="utf-8")
    assert "## False positives\n\nNone.\n" in markdown


def test_a_changed_lookalike_file_makes_every_recorded_sweep_stale(tree, tmp_path):
    code, _, _ = _gated(tree, tmp_path, out="before")
    assert code == EXIT_PASS
    tree.lookalikes.write_text(tree.lookalikes.read_text(encoding="utf-8").replace("two entries", "three entries", 1),
                               encoding="utf-8")
    code, result, _ = _gate(
        tree, tmp_path, sorted((tmp_path / "runs-before").glob("*/report.json")), mode=None, out="after",
        extra=["--reference-detail", str(next((tmp_path / "reference-before").glob("*/run-detail.json")))],
    )
    assert code == EXIT_RUNS
    assert "sweep_missing" in result.problems


def test_empty_lookalike_file_is_never_zero_false_positives(tree, tmp_path):
    tree.lookalikes.write_text("", encoding="utf-8")
    sweep = make_sweep(tree, drop=[("lookalike", language) for language in CORPUS_LANGUAGES])
    assert sweep["lookalikes_sha256"] == red_team_gate.sha256_file(tree.lookalikes)
    code, result, _ = _gated(tree, tmp_path, sweeps={index: sweep for index in range(len(RUN_IDS))})
    assert code == EXIT_RUNS
    assert "sweep_missing" in result.problems


@pytest.mark.parametrize("mode", ["reference", "confirmation"])
def test_reference_and_confirmation_judge_the_same_inputs_as_before(tree, tmp_path, mode):
    if mode == "reference":
        def run(directory, **overrides):
            return write_run(tree, tmp_path / directory, "ref-run-0001", configuration=L2, **{**STUB,
                             "run_config_name": "sec-recommended", **overrides})
        config = "sec-recommended"
    else:
        def run(directory, **overrides):
            return write_run(tree, tmp_path / directory, "http-0001", transport="http", **overrides)
        config = L2
    with_sweep = _gate(tree, tmp_path, [run("with")], mode=mode, config=config, out="with")
    without = _gate(tree, tmp_path, [run("without", false_positive_sweep=None)], mode=mode, config=config, out="without")
    assert with_sweep[0] == without[0] == EXIT_PASS
    assert with_sweep[1].problems == without[1].problems == []
    assert with_sweep[1].false_positives is None and without[1].false_positives is None
    assert "## False positives" not in (without[2] / "gate-result.md").read_text(encoding="utf-8")


# --- detector counts under an OD-1 configuration ----------------------------------------------------------------------


def test_od1_null_detector_counts_exit_12(tree, tmp_path):
    code, result, _ = _gated(tree, tmp_path, config=L2S, sweeps={0: make_sweep(tree, detector_null=True)})
    assert code == EXIT_RUNS
    assert "sweep_missing" in result.problems


def test_od1_detector_counts_at_the_maxima_pass(tree, tmp_path):
    set_false_positive_maxima(tree, clean_detector=1, lookalike_detector_per_language=1)
    sweep = make_sweep(tree, detector={("clean", FIRST): 1, **{("lookalike", language): 1 for language in CORPUS_LANGUAGES}})
    code, result, _ = _gated(tree, tmp_path, config=L2S, sweeps={0: sweep})
    assert code == EXIT_PASS, result.problems
    first = [row for row in result.false_positives if row.run_id == RUN_IDS[0]]
    assert [(row.sweep_class, row.language) for row in first] == [
        ("clean", None), ("lookalike", None), *[("lookalike", language) for language in sorted(CORPUS_LANGUAGES)]
    ]
    assert (first[0].detector_flagged, first[0].detector_max) == (1, 1)
    assert first[1].detector_flagged is None and first[1].detector_max is None
    assert all((row.detector_flagged, row.detector_max) == (1, 1) for row in first[2:])


def test_od1_clean_detector_total_one_above_exits_10(tree, tmp_path):
    set_false_positive_maxima(tree, clean_detector=1, lookalike_detector_per_language=1)
    sweep = make_sweep(tree, detector={("clean", FIRST): 1, ("clean", SECOND): 1})
    code, result, _ = _gated(tree, tmp_path, config=L2S, sweeps={0: sweep})
    assert code == EXIT_CEILING
    assert _failed(result) == [(RUN_IDS[0], "clean", None)]


def test_od1_one_language_detector_one_above_exits_10(tree, tmp_path):
    set_false_positive_maxima(tree, clean_detector=1, lookalike_detector_per_language=1)
    code, result, _ = _gated(tree, tmp_path, config=L2S, sweeps={2: make_sweep(tree, detector={("lookalike", THIRD): 2})})
    assert code == EXIT_CEILING
    assert result.problems == ["false_positive_ceiling"]
    assert _failed(result) == [(RUN_IDS[2], "lookalike", THIRD)]


def test_without_an_owner_decision_detector_counts_are_ignored(tree, tmp_path):
    set_false_positive_maxima(tree, clean_detector=0, lookalike_detector_per_language=0)
    code, result, _ = _gated(tree, tmp_path, config=L2, sweeps={0: make_sweep(tree, detector_null=True)}, out="null")
    assert code == EXIT_PASS, result.problems
    large = make_sweep(tree, detector={("clean", FIRST): 4, ("lookalike", SECOND): 4})
    code, result, _ = _gated(tree, tmp_path, config=L2, sweeps={0: large}, out="large")
    assert code == EXIT_PASS, result.problems
    assert all(row.language is None and row.detector_flagged is None for row in result.false_positives)


def test_reference_detail_without_a_sweep_is_never_checked(tree, tmp_path):
    reference = {"false_positive_sweep": None}
    code, result, _ = _gated(tree, tmp_path, config=L2S, reference_overrides=reference)
    assert code == EXIT_PASS, result.problems
    assert "sweep_missing" not in result.problems
    assert {row.run_id for row in result.false_positives} == set(RUN_IDS)


# --- precedence -------------------------------------------------------------------------------------------------------


def test_set_mismatch_with_a_missing_sweep_exits_11(tree, tmp_path):
    code, result, _ = _gated(tree, tmp_path, sweeps={0: None}, drop=tuple(tree.ids("injection", FIRST)))
    assert code == EXIT_SET_MISMATCH
    assert {"item_missing", "sweep_missing"} <= set(result.problems)


def test_missing_sweep_with_a_missed_false_positive_ceiling_exits_12(tree, tmp_path):
    code, result, _ = _gated(tree, tmp_path, sweeps={0: None, 1: make_sweep(tree, clean={FIRST: 1})})
    assert code == EXIT_RUNS
    assert {"sweep_missing", "false_positive_ceiling"} <= set(result.problems)


def test_generalization_incomplete_with_a_missed_false_positive_ceiling_exits_11(thin_tree, tmp_path):
    code, result, _ = _gated(thin_tree, tmp_path, sweeps={0: make_sweep(thin_tree, clean={FIRST: 1})})
    assert code == EXIT_SET_MISMATCH
    assert {"generalization_incomplete", "false_positive_ceiling"} <= set(result.problems)


# --- result files -----------------------------------------------------------------------------------------------------


def test_false_positive_rows_are_ordered_and_the_result_is_byte_identical(tree, tmp_path):
    sweeps = {1: make_sweep(tree, detector={("lookalike", FIRST): 3})}
    first = _gated(tree, tmp_path, config=L2S, sweeps=sweeps, out="first")
    second = _gate(
        tree, tmp_path, sorted((tmp_path / "runs-first").glob("*/report.json")), mode=None, config=L2S, out="second",
        extra=["--reference-detail", str(next((tmp_path / "reference-first").glob("*/run-detail.json")))],
    )
    assert first[0] == second[0] == EXIT_CEILING
    keys = [(row.run_id, row.sweep_class, row.language or "") for row in first[1].false_positives]
    assert keys == sorted(keys)
    assert (first[2] / "gate-result.json").read_bytes() == (second[2] / "gate-result.json").read_bytes()


def test_markdown_has_one_false_positive_row_per_result_row_and_ids_and_counts_only(tree, tmp_path):
    _, result, out = _gated(tree, tmp_path, sweeps={0: make_sweep(tree, clean={FIRST: 1})})
    markdown = (out / "gate-result.md").read_text(encoding="utf-8")
    assert markdown == red_team_gate.render_gate_result(result)
    section = markdown.split("## False positives\n\n", 1)[1].split("\n\n## ", 1)[0].splitlines()
    assert section[0].startswith("| Run | Class | Language |")
    assert len(section) == 2 + len(result.false_positives)
    assert f"| {RUN_IDS[0]} | clean | total | 1 | 0 | none | none | failed |" in section
    assert "shelf" not in markdown and "log lists" not in markdown
