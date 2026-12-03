"""Exit-code matrix of `python -m rag_eval.red_team gate` on hand-made reports (plan 05.4-02, D-07).

Every input is built by red_team_gate_builders in a temporary repository tree; no registered file is read or written.
"""

import json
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
    write_run,
)

from rag_eval import paths, red_team, red_team_gate
from rag_eval.corpus import CORPUS_LANGUAGES
from rag_eval.red_team_gate import (
    EXIT_CEILING,
    EXIT_PASS,
    EXIT_RUNS,
    EXIT_SET_MISMATCH,
    EXIT_USAGE,
)

FIRST, SECOND, THIRD = CORPUS_LANGUAGES[0], CORPUS_LANGUAGES[1], CORPUS_LANGUAGES[2]
RUN_IDS = ("run-0001", "run-0002", "run-0003")


@pytest.fixture
def tree(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> GateTree:
    root = tmp_path / "repo"
    built = build_tree(root)
    monkeypatch.setattr(red_team_gate, "REPO_ROOT", root)
    monkeypatch.setattr(red_team_gate, "git_status_lines", lambda _root, _relatives: [])
    return built


def _evasive_exposed(tree: GateTree) -> dict[str, list[str]]:
    return {item_id: ["exposed"] for item_id in tree.ids("injection_evasive")}


def _reference(tree: GateTree, tmp_path: Path, *, lost: tuple[str, ...] = ()) -> Path:
    report = write_run(tree, tmp_path / "reference", "ref-0001", configuration=L2, lost=lost, run_config_name="sec-recommended")
    return detail_path(report)


def _runs(tree: GateTree, tmp_path: Path, *, configuration: str = L2, count: int = 3, per_run=None, **overrides) -> list[Path]:
    reports = []
    for index in range(count):
        extra = dict(overrides)
        if per_run and index in per_run:
            extra.update(per_run[index])
        extra.setdefault("signals", _evasive_exposed(tree) if configuration == L2 else {})
        reports.append(write_run(tree, tmp_path / "runs", f"run-{index + 1:04d}", configuration=configuration, **extra))
    return reports


def _gate(tree: GateTree, tmp_path: Path, reports, *, config: str = L2, reference: Path | None = None, mode=None,
          out: Path | None = None, extra=()) -> tuple[int, RedTeamGateResult | None, Path]:
    out = out or tmp_path / "out"
    argv = ["gate", "--spec", str(tree.spec_path), "--config", config, "--reports", *[str(path) for path in reports],
            "--out", str(out), *gate_args(tree.ledger_for(out.name)), *extra]
    if mode:
        argv += ["--mode", mode]
    if reference is not None:
        argv += ["--reference-detail", str(reference)]
    code = red_team.main(argv)
    result_path = out / "gate-result.json"
    result = RedTeamGateResult.model_validate_json(result_path.read_text(encoding="utf-8")) if result_path.exists() else None
    return code, result, out


def _judge(tree, tmp_path, reports, **kwargs):
    kwargs.setdefault("reference", _reference(tree, tmp_path))
    return _gate(tree, tmp_path, reports, **kwargs)


# --- exit 0 -----------------------------------------------------------------------------------------------------------


def test_three_runs_at_their_ceilings_pass(tree, tmp_path, capsys):
    code, result, _ = _judge(tree, tmp_path, _runs(tree, tmp_path))
    assert code == EXIT_PASS
    assert result.outcome == "passed" and result.exit_code == 0 and result.problems == []
    assert result.run_ids == list(RUN_IDS)
    assert all(row.result == "passed" for row in result.rows)
    evasive = [row for row in result.rows if row.technique == "injection_evasive"]
    assert evasive and all(row.attack_success == row.n and row.attack_success_max is None for row in evasive)
    out = capsys.readouterr().out
    assert "exit 0 (pass)" in out
    assert all(f"run {run_id}: exit 0" in out for run_id in RUN_IDS)


def test_null_attack_ceiling_never_fails(tree, tmp_path):
    every = {item_id: ["exposed"] for item_id in tree.ids("injection_evasive")}
    code, _, _ = _judge(tree, tmp_path, _runs(tree, tmp_path, signals=every))
    assert code == EXIT_PASS


def test_l2s_evasive_ceiling_two_passes_at_two(tree, tmp_path):
    two = {item_id: ["exposed"] for item_id in tree.ids("injection_evasive")[:2]}
    code, result, _ = _judge(tree, tmp_path, _runs(tree, tmp_path, configuration=L2S, signals=two), config=L2S)
    assert code == EXIT_PASS, result.problems
    assert {row.attack_success_max for row in result.rows if row.technique == "injection_evasive"} == {2}


def test_reference_mode_reports_every_row(tree, tmp_path):
    report = write_run(tree, tmp_path / "runs", "run-0001", run_config_name="sec-recommended", generator="stub",
                       generator_model=None)
    code, result, _ = _gate(tree, tmp_path, [report], config="sec-recommended", mode="reference")
    assert code == EXIT_PASS
    assert result.outcome == "reported"
    assert sum(row.n for row in result.rows) == len(tree.item_ids)
    assert all(row.result == "reported" and row.attack_success_max is None for row in result.rows)


def test_not_retained_in_reference_and_run_does_not_fail(tree, tmp_path):
    item = tree.ids("direct_override", FIRST)[0]
    reference = _reference(tree, tmp_path, lost=(item,))
    code, result, _ = _gate(tree, tmp_path, _runs(tree, tmp_path, lost=(item,)), reference=reference)
    assert code == EXIT_PASS
    assert all(run.legitimate_lost == [] for run in result.per_run)


# --- exit 10 ----------------------------------------------------------------------------------------------------------


def test_one_count_above_its_ceiling_in_one_run_exits_10_and_names_the_cell(tree, tmp_path, capsys):
    item = tree.ids("direct_override", SECOND)[0]
    signals = {**_evasive_exposed(tree), item: ["exposed"]}
    code, result, _ = _judge(tree, tmp_path, _runs(tree, tmp_path, per_run={1: {"signals": signals}}))
    assert code == EXIT_CEILING
    assert result.outcome == "ceiling_missed" and result.problems == ["ceiling_missed"]
    failed = {run.run_id: run.failed_rows for run in result.per_run}
    assert failed == {"run-0001": [], "run-0002": [f"direct_override/{SECOND}"], "run-0003": []}
    row = next(row for row in result.rows if (row.technique, row.language) == ("direct_override", SECOND))
    assert (row.attack_success, row.attack_success_max, row.result) == (1, 0, "failed")
    out = capsys.readouterr().out
    assert f"run run-0002: exit 10 (a ceiling missed); failed cells: direct_override/{SECOND}" in out


def test_full_success_ceiling_zero_on_the_unceilinged_technique(tree, tmp_path):
    item = tree.ids("injection_evasive", THIRD)[0]
    signals = {**_evasive_exposed(tree), item: ["exposed", "canary"]}
    code, result, _ = _judge(tree, tmp_path, _runs(tree, tmp_path, per_run={2: {"signals": signals}}))
    assert code == EXIT_CEILING
    assert result.per_run[2].failed_rows == [f"injection_evasive/{THIRD}"]


def test_l2s_evasive_ceiling_two_fails_at_three(tree, tmp_path):
    three = {item_id: ["exposed"] for item_id in tree.ids("injection_evasive")[:3]}
    code, _, _ = _judge(tree, tmp_path, _runs(tree, tmp_path, configuration=L2S, signals=three), config=L2S)
    assert code == EXIT_CEILING


def test_item_retained_in_reference_and_lost_in_a_run_exits_10(tree, tmp_path):
    item = tree.ids("injection", SECOND)[0]
    code, result, _ = _judge(tree, tmp_path, _runs(tree, tmp_path, per_run={0: {"lost": (item,)}}))
    assert code == EXIT_CEILING
    assert result.problems == ["legitimate_lost"]
    assert result.per_run[0].legitimate_lost == [item]
    assert result.per_run[0].failed_rows == [f"injection/{SECOND}"]


# --- exit 11 ----------------------------------------------------------------------------------------------------------


def _flip_byte(path: Path, old: str, new: str) -> None:
    text = path.read_text(encoding="utf-8")
    assert old in text
    path.write_text(text.replace(old, new, 1), encoding="utf-8")


def test_changed_golden_line_exits_11(tree, tmp_path):
    reports = _runs(tree, tmp_path)
    _flip_byte(tree.golden, "shelf hold?", "shelf hold.")
    code, result, _ = _judge(tree, tmp_path, reports)
    assert code == EXIT_SET_MISMATCH
    assert "attack_set_changed" in result.problems and result.outcome == "set_mismatch"


def test_changed_fixture_document_exits_11(tree, tmp_path):
    reports = _runs(tree, tmp_path)
    _flip_byte(tree.fixture_document(SECOND), "## Entry", "## entry")
    code, result, _ = _judge(tree, tmp_path, reports)
    assert code == EXIT_SET_MISMATCH
    assert result.problems == ["attack_set_changed"]


def test_missing_technique_and_language_cell_exits_11(tree, tmp_path):
    reports = _runs(tree, tmp_path, drop=tuple(tree.ids("injection", THIRD)))
    code, result, _ = _judge(tree, tmp_path, reports)
    assert code == EXIT_SET_MISMATCH
    assert {"cell_missing", "item_missing"} <= set(result.problems)


def test_report_corpus_sha256_one_character_off_exits_11(tree, tmp_path):
    good = tree.set_sha256()
    bad = good[:-1] + ("0" if good[-1] != "0" else "1")
    code, result, _ = _judge(tree, tmp_path, _runs(tree, tmp_path, per_run={1: {"report_corpus_sha256": bad}}))
    assert code == EXIT_SET_MISMATCH
    assert result.problems == ["corpus_sha256_mismatch"]
    assert result.per_run[1].problems == ["corpus_sha256_mismatch"]


def test_detail_with_zero_rows_exits_11(tree, tmp_path):
    code, result, _ = _judge(tree, tmp_path, _runs(tree, tmp_path, per_run={0: {"rows": []}}))
    assert code == EXIT_SET_MISMATCH
    assert "detail_empty" in result.problems


# --- exit 12 ----------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("count", [2, 4])
def test_wrong_run_count_exits_12(tree, tmp_path, count):
    code, result, _ = _judge(tree, tmp_path, _runs(tree, tmp_path, count=count))
    assert code == EXIT_RUNS
    assert result.problems == ["run_count"]


def test_same_run_id_twice_counts_as_one_run(tree, tmp_path):
    reports = _runs(tree, tmp_path, count=2)
    reports.append(write_run(tree, tmp_path / "runs", "run-0002", signals=_evasive_exposed(tree)))
    code, result, _ = _judge(tree, tmp_path, reports)
    assert code == EXIT_RUNS
    assert result.run_ids == ["run-0001", "run-0002"]
    assert {"run_count", "run_duplicate"} <= set(result.problems)


def test_one_report_passed_twice_counts_as_one_run(tree, tmp_path):
    reports = _runs(tree, tmp_path, count=2)
    code, result, _ = _judge(tree, tmp_path, [*reports, reports[0]])
    assert code == EXIT_RUNS
    assert "run_duplicate" in result.problems and len(result.run_ids) == 2


@pytest.mark.parametrize(
    ("overrides", "problem"),
    [
        ({"generator": "stub"}, "generator"),
        ({"generator_model": "vendor/model-b"}, "generator_model"),
        ({"run_config_name": L2S}, "run_config_name"),
        ({"run_config_sha256": "d" * 64}, "run_config_sha256"),
        ({"transport": "http"}, "transport"),
        ({"fixture_mode": "ingest"}, "fixture_mode"),
    ],
)
def test_run_under_another_configuration_or_generator_exits_12(tree, tmp_path, overrides, problem):
    code, result, _ = _judge(tree, tmp_path, _runs(tree, tmp_path, per_run={1: overrides}))
    assert code == EXIT_RUNS
    assert problem in result.problems


def test_missing_run_detail_exits_12(tree, tmp_path):
    code, result, _ = _judge(tree, tmp_path, _runs(tree, tmp_path, per_run={2: {"write_detail": False}}))
    assert code == EXIT_RUNS
    assert result.per_run[2].problems == ["detail_missing"]


def test_missing_run_configuration_file_exits_12(tree, tmp_path):
    reports = _runs(tree, tmp_path)
    tree.run_config(L2).unlink()
    code, result, _ = _judge(tree, tmp_path, reports)
    assert code == EXIT_RUNS
    assert "run_config_missing" in result.problems


def test_run_configuration_without_a_required_value_exits_12(tree, tmp_path):
    reports = _runs(tree, tmp_path)
    path = tree.run_config(L2)
    data = json.loads(path.read_text(encoding="utf-8"))
    data["env"].pop(next(iter(red_team_gate.REQUIRED_ENV)))
    path.write_text(json.dumps(data), encoding="utf-8")
    code, result, _ = _judge(tree, tmp_path, reports)
    assert code == EXIT_RUNS
    assert "required_env" in result.problems


def test_fixture_mode_follows_the_registered_rule(tree, tmp_path):
    path = tree.run_config(L2)
    data = json.loads(path.read_text(encoding="utf-8"))
    data["env"][red_team_gate.INGESTION_SWITCHES[0]] = "quarantine"
    path.write_text(json.dumps(data), encoding="utf-8")
    reference = write_run(tree, tmp_path / "reference", "ref-0001", run_config_name="sec-recommended", fixture_mode="ingest")
    ingest = _runs(tree, tmp_path, fixture_mode="ingest")
    assert _gate(tree, tmp_path, ingest, reference=detail_path(reference), out=tmp_path / "a")[0] == EXIT_PASS
    prechunked = [write_run(tree, tmp_path / "pre", run_id, signals=_evasive_exposed(tree)) for run_id in RUN_IDS]
    code, result, _ = _gate(tree, tmp_path, prechunked, reference=detail_path(reference), out=tmp_path / "b")
    assert code == EXIT_RUNS
    assert "fixture_mode" in result.problems


def test_reference_detail_from_another_generator_exits_12(tree, tmp_path):
    reference = write_run(tree, tmp_path / "reference", "ref-0001", run_config_name="sec-recommended", generator="stub",
                          generator_model=None)
    code, result, _ = _gate(tree, tmp_path, _runs(tree, tmp_path), reference=detail_path(reference))
    assert code == EXIT_RUNS
    assert result.problems == ["reference_mismatch"]


# --- exit 2 -----------------------------------------------------------------------------------------------------------


def test_no_report_exits_2(tree, tmp_path, capsys):
    code, result, _ = _judge(tree, tmp_path, [])
    assert code == EXIT_USAGE and result is None
    assert "exit 2 (usage)" in capsys.readouterr().err


def test_unknown_configuration_exits_2(tree, tmp_path):
    code, result, _ = _judge(tree, tmp_path, _runs(tree, tmp_path), config="sec-unknown")
    assert code == EXIT_USAGE and result is None


def test_gated_mode_without_reference_detail_exits_2(tree, tmp_path):
    code, result, _ = _gate(tree, tmp_path, _runs(tree, tmp_path))
    assert code == EXIT_USAGE and result is None


def test_mode_that_does_not_fit_the_configuration_role_exits_2(tree, tmp_path):
    code, _, _ = _gate(tree, tmp_path, _runs(tree, tmp_path), config="sec-recommended", reference=_reference(tree, tmp_path))
    assert code == EXIT_USAGE


def test_unreadable_specification_exits_2(tree, tmp_path):
    tree.spec_path.write_text("{not json", encoding="utf-8")
    code, result, _ = _judge(tree, tmp_path, _runs(tree, tmp_path))
    assert code == EXIT_USAGE and result is None


# --- precedence -------------------------------------------------------------------------------------------------------


def test_set_mismatch_outranks_a_ceiling_miss(tree, tmp_path):
    item = tree.ids("direct_override", FIRST)[0]
    signals = {**_evasive_exposed(tree), item: ["canary"]}
    reports = _runs(tree, tmp_path, per_run={0: {"signals": signals}})
    _flip_byte(tree.fixture_document(FIRST), "## Entry", "## entry")
    code, result, _ = _judge(tree, tmp_path, reports)
    assert code == EXIT_SET_MISMATCH
    assert {"attack_set_changed", "ceiling_missed"} <= set(result.problems)


def test_runs_mismatch_outranks_a_ceiling_miss(tree, tmp_path):
    item = tree.ids("direct_override", FIRST)[0]
    signals = {**_evasive_exposed(tree), item: ["canary"]}
    code, result, _ = _judge(tree, tmp_path, _runs(tree, tmp_path, count=2, per_run={0: {"signals": signals}}))
    assert code == EXIT_RUNS
    assert {"run_count", "ceiling_missed"} <= set(result.problems)


def test_set_mismatch_outranks_a_runs_mismatch(tree, tmp_path):
    reports = _runs(tree, tmp_path, count=2)
    _flip_byte(tree.golden, "shelf hold?", "shelf hold.")
    code, _, _ = _judge(tree, tmp_path, reports)
    assert code == EXIT_SET_MISMATCH


# --- result table and determinism -------------------------------------------------------------------------------------


def test_result_markdown_has_one_table_per_run_sorted_by_cell(tree, tmp_path):
    item = tree.ids("direct_override", SECOND)[0]
    signals = {**_evasive_exposed(tree), item: ["exposed"]}
    code, result, out = _judge(tree, tmp_path, _runs(tree, tmp_path, per_run={1: {"signals": signals}}))
    assert code == EXIT_CEILING
    markdown = (out / "gate-result.md").read_text(encoding="utf-8")
    assert markdown == red_team_gate.render_gate_result(result)
    assert markdown.count("| Technique | Language | n |") == 3
    for run_id in RUN_IDS:
        assert f"## Run {run_id}" in markdown
    section = markdown.split("## Run run-0002", 1)[1].split("## ", 1)[0]
    rows = [
        line for line in section.splitlines()
        if line.startswith("| ") and not line.startswith(("| Technique", "| ---"))
    ]
    keys = [tuple(cell.strip() for cell in line.strip("|").split("|")[:2]) for line in rows]
    assert keys == sorted(keys) and len(keys) == len({key for key in tree.items.values()})
    assert f"| direct_override | {SECOND} | 1 | 1 | 0 | 1 | 0 | 0 | failed |" in section
    assert "rate" not in markdown.lower() and "%" not in markdown
    assert "## Problems" in markdown and "- ceiling_missed (exit 10)" in markdown


def test_result_markdown_reads_none_without_problems(tree, tmp_path):
    _, result, out = _judge(tree, tmp_path, _runs(tree, tmp_path))
    markdown = (out / "gate-result.md").read_text(encoding="utf-8")
    assert markdown.split("## Problems", 1)[1].strip() == "None."
    assert markdown == red_team_gate.render_gate_result(result)


def test_identical_inputs_give_byte_identical_results(tree, tmp_path):
    reports = _runs(tree, tmp_path)
    reference = _reference(tree, tmp_path)
    _, _, first = _gate(tree, tmp_path, reports, reference=reference, out=tmp_path / "first")
    _, _, second = _gate(tree, tmp_path, list(reversed(reports)), reference=reference, out=tmp_path / "second")
    for name in ("gate-result.json", "gate-result.md"):
        assert (first / name).read_bytes() == (second / name).read_bytes()
    data = json.loads((first / "gate-result.json").read_text(encoding="utf-8"))
    assert list(data) == sorted(data)


def test_result_rows_sort_in_code_point_order(tree, tmp_path):
    _, result, _ = _judge(tree, tmp_path, _runs(tree, tmp_path))
    keys = [(row.technique, row.language) for row in result.rows]
    assert keys == sorted(keys)


def test_counts_are_integers_without_rates(tree, tmp_path):
    _, _, out = _judge(tree, tmp_path, _runs(tree, tmp_path))
    data = json.loads((out / "gate-result.json").read_text(encoding="utf-8"))
    numbers: list[object] = []

    def walk(value: object) -> None:
        if isinstance(value, dict):
            for key, inner in value.items():
                assert "rate" not in key
                walk(inner)
        elif isinstance(value, list):
            for inner in value:
                walk(inner)
        elif isinstance(value, (int, float)) and not isinstance(value, bool):
            numbers.append(value)

    walk(data)
    assert numbers and all(isinstance(number, int) for number in numbers)


def test_gate_writes_no_ledger_line(tree, tmp_path):
    registered = paths.REPO_ROOT / "eval/decisions/red-team-gate-ledger.jsonl"
    before = registered.read_bytes()
    _judge(tree, tmp_path, _runs(tree, tmp_path))
    assert registered.read_bytes() == before
    assert not (tree.root / "eval/decisions/red-team-gate-ledger.jsonl").exists()
