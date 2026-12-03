"""Append-only gate ledger and the judged-once rule of `python -m rag_eval.red_team gate` (plan 05.4-03, D-06).

Every gated call passes a temporary ledger; the committed eval/decisions/red-team-gate-ledger.jsonl is never written.
Inputs come from red_team_gate_builders in a temporary repository tree.
"""

import json
import subprocess
import sys
from pathlib import Path

import pytest
from rag_sidecar.contracts.red_team_gate import RedTeamGateLedgerLine

sys.path.insert(0, str(Path(__file__).resolve().parent))
from red_team_gate_builders import (
    COMMIT,
    L2,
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

FIRST, SECOND = CORPUS_LANGUAGES[0], CORPUS_LANGUAGES[1]
COMMITTED_LEDGER = paths.REPO_ROOT / "eval/decisions/red-team-gate-ledger.jsonl"
REASON = "rerun after a fixed runner defect"


@pytest.fixture
def tree(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> GateTree:
    root = tmp_path / "repo"
    built = build_tree(root)
    monkeypatch.setattr(red_team_gate, "REPO_ROOT", root)
    monkeypatch.setattr(red_team_gate, "git_status_lines", lambda _root, _relatives: [])
    return built


def _evasive(tree: GateTree) -> dict[str, list[str]]:
    return {item_id: ["exposed"] for item_id in tree.ids("injection_evasive")}


def _runs(tree: GateTree, out: Path, *, count: int = 3, signals=None, **overrides) -> list[Path]:
    return [
        write_run(tree, out, f"run-{index + 1:04d}", signals=signals if signals is not None else _evasive(tree), **overrides)
        for index in range(count)
    ]


def _reference(tree: GateTree, tmp_path: Path) -> Path:
    return detail_path(write_run(tree, tmp_path / "reference", "ref-0001", run_config_name="sec-recommended"))


def _gate(tree: GateTree, tmp_path: Path, reports, *, ledger: Path, out: str = "out", mode: str | None = None,
          config: str = L2, spec: Path | None = None, extra=(), commit: str | None = COMMIT) -> int:
    argv = ["gate", "--spec", str(spec or tree.spec_path), "--config", config, "--reports", *map(str, reports),
            "--out", str(tmp_path / out), "--ledger", str(ledger), *extra]
    if commit is not None:
        argv += ["--commit", commit]
    if mode:
        argv += ["--mode", mode]
    if mode in (None, "gated"):
        argv += ["--reference-detail", str(_reference(tree, tmp_path))]
    return red_team.main(argv)


def _lines(path: Path) -> list[RedTeamGateLedgerLine]:
    return [RedTeamGateLedgerLine.model_validate_json(text) for text in path.read_text(encoding="utf-8").splitlines()]


# --- one line per gated judgement -------------------------------------------------------------------------------------


def _ceiling_miss(tree: GateTree) -> dict:
    return {"signals": {**_evasive(tree), tree.ids("direct_override", SECOND)[0]: ["exposed"]}}


@pytest.mark.parametrize(
    ("case", "code", "outcome"),
    [
        ("pass", EXIT_PASS, "passed"),
        ("ceiling", EXIT_CEILING, "ceiling_missed"),
        ("set", EXIT_SET_MISMATCH, "set_mismatch"),
        ("runs", EXIT_RUNS, "runs_mismatch"),
    ],
)
def test_gated_judgement_appends_one_line_whose_outcome_matches_the_exit(tree, tmp_path, case, code, outcome):
    ledger = tree.ledger
    if case == "ceiling":
        reports = _runs(tree, tmp_path / "runs", **_ceiling_miss(tree))
    elif case == "set":
        reports = _runs(tree, tmp_path / "runs", drop=tuple(tree.ids("injection", FIRST)))
    elif case == "runs":
        reports = _runs(tree, tmp_path / "runs", count=2)
    else:
        reports = _runs(tree, tmp_path / "runs")
    assert _gate(tree, tmp_path, reports, ledger=ledger) == code
    lines = _lines(ledger)
    assert len(lines) == 1
    line = lines[0]
    assert line.outcome == outcome and line.repeat is False and line.reason is None
    assert line.configuration == L2 and line.commit == COMMIT
    assert line.spec_sha256 == red_team_gate.sha256_file(tree.spec_path)
    assert line.run_config_sha256 == tree.run_config_sha256(L2)
    assert line.run_ids == sorted(line.run_ids) and len(line.run_ids) == len(reports)
    raw = json.loads(ledger.read_text(encoding="utf-8").splitlines()[0])
    assert list(raw) == sorted(raw)


def test_earlier_lines_keep_their_bytes(tree, tmp_path):
    ledger = tree.ledger
    ledger.parent.mkdir(parents=True, exist_ok=True)
    earlier = RedTeamGateLedgerLine(
        spec_version=1, spec_sha256="a" * 64, configuration="sec-layer2-semantic", run_ids=["run-0009"],
        run_config_sha256="b" * 64, commit="abcdef1", used_at="2026-01-04T10:00:00Z", outcome="passed", repeat=False,
    )
    red_team_gate.append_gate_ledger(ledger, earlier)
    prefix = ledger.read_bytes()
    assert _gate(tree, tmp_path, _runs(tree, tmp_path / "runs"), ledger=ledger) == EXIT_PASS
    data = ledger.read_bytes()
    assert data.startswith(prefix) and len(data) > len(prefix)
    assert len(_lines(ledger)) == 2


# --- judged once ------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("first", ["pass", "ceiling"])
def test_a_judged_configuration_is_refused_without_a_reason(tree, tmp_path, capsys, first):
    ledger = tree.ledger
    overrides = _ceiling_miss(tree) if first == "ceiling" else {}
    _gate(tree, tmp_path, _runs(tree, tmp_path / "first", **overrides), ledger=ledger, out="out1")
    before = ledger.read_bytes()
    code = _gate(tree, tmp_path, _runs(tree, tmp_path / "second"), ledger=ledger, out="out2")
    assert code == EXIT_USAGE
    assert ledger.read_bytes() == before
    assert not (tmp_path / "out2" / "gate-result.json").exists()
    assert "repeat-reason" in capsys.readouterr().err


def test_a_repeat_with_a_reason_runs_and_is_recorded(tree, tmp_path):
    ledger = tree.ledger
    _gate(tree, tmp_path, _runs(tree, tmp_path / "first"), ledger=ledger, out="out1")
    code = _gate(tree, tmp_path, _runs(tree, tmp_path / "second"), ledger=ledger, out="out2",
                 extra=["--repeat-reason", REASON])
    assert code == EXIT_PASS
    lines = _lines(ledger)
    assert len(lines) == 2
    assert (lines[1].repeat, lines[1].reason) == (True, REASON)


@pytest.mark.parametrize("reason", ["too short", "x" * 501])
def test_a_reason_outside_ten_to_five_hundred_characters_exits_2(tree, tmp_path, reason):
    ledger = tree.ledger
    _gate(tree, tmp_path, _runs(tree, tmp_path / "first"), ledger=ledger, out="out1")
    code = _gate(tree, tmp_path, _runs(tree, tmp_path / "second"), ledger=ledger, out="out2",
                 extra=["--repeat-reason", reason])
    assert code == EXIT_USAGE
    assert len(_lines(ledger)) == 1


@pytest.mark.parametrize("first", ["set", "runs"])
def test_after_a_mismatch_a_new_judgement_needs_no_reason(tree, tmp_path, first):
    ledger = tree.ledger
    if first == "set":
        reports = _runs(tree, tmp_path / "first", drop=tuple(tree.ids("injection", FIRST)))
    else:
        reports = _runs(tree, tmp_path / "first", count=2)
    assert _gate(tree, tmp_path, reports, ledger=ledger, out="out1") in (EXIT_SET_MISMATCH, EXIT_RUNS)
    assert _gate(tree, tmp_path, _runs(tree, tmp_path / "second"), ledger=ledger, out="out2") == EXIT_PASS
    lines = _lines(ledger)
    assert [line.repeat for line in lines] == [False, False]


def test_another_specification_or_configuration_is_not_a_repeat(tree, tmp_path):
    ledger = tree.ledger
    _gate(tree, tmp_path, _runs(tree, tmp_path / "first"), ledger=ledger, out="out1")
    changed = tmp_path / "spec-copy.json"
    changed.write_text(tree.spec_path.read_text(encoding="utf-8") + "\n", encoding="utf-8")
    assert _gate(tree, tmp_path, _runs(tree, tmp_path / "second"), ledger=ledger, out="out2", spec=changed) == EXIT_PASS
    assert [line.repeat for line in _lines(ledger)] == [False, False]


def test_an_invalid_ledger_line_exits_2_naming_the_line(tree, tmp_path, capsys):
    ledger = tree.ledger
    ledger.parent.mkdir(parents=True, exist_ok=True)
    good = RedTeamGateLedgerLine(
        spec_version=1, spec_sha256="a" * 64, configuration=L2, run_ids=[], run_config_sha256="b" * 64,
        commit="abcdef1", used_at="2026-01-04T10:00:00Z", outcome="runs_mismatch", repeat=False,
    )
    red_team_gate.append_gate_ledger(ledger, good)
    with ledger.open("a", encoding="utf-8") as handle:
        handle.write('{"spec_version": 1}\n')
    before = ledger.read_bytes()
    assert _gate(tree, tmp_path, _runs(tree, tmp_path / "runs"), ledger=ledger) == EXIT_USAGE
    assert "line 2" in capsys.readouterr().err
    assert ledger.read_bytes() == before


def test_an_empty_or_missing_ledger_has_no_lines(tmp_path):
    empty = tmp_path / "empty.jsonl"
    empty.write_bytes(b"")
    assert red_team_gate.read_gate_ledger(empty) == []
    assert red_team_gate.read_gate_ledger(tmp_path / "missing.jsonl") == []
    assert red_team_gate.already_judged([], "a" * 64, L2) is False


def test_reference_mode_never_writes_to_the_ledger(tree, tmp_path):
    ledger = tree.ledger
    report = write_run(tree, tmp_path / "runs", "run-0001", run_config_name="sec-recommended", generator="stub",
                       generator_model=None)
    assert _gate(tree, tmp_path, [report], ledger=ledger, mode="reference", config="sec-recommended") == EXIT_PASS
    assert not ledger.exists()


def test_an_invalid_commit_exits_2(tree, tmp_path):
    code = _gate(tree, tmp_path, _runs(tree, tmp_path / "runs"), ledger=tree.ledger, commit="not-a-commit")
    assert code == EXIT_USAGE
    assert not tree.ledger.exists()


# --- ledger path ------------------------------------------------------------------------------------------------------


def test_the_default_ledger_comes_from_the_repository_root_whatever_the_working_directory(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    assert red_team_gate.ledger_path(None) == paths.REPO_ROOT / "eval/decisions/red-team-gate-ledger.jsonl"
    assert red_team_gate.ledger_path("some/dir/ledger.jsonl") == paths.REPO_ROOT / "some/dir/ledger.jsonl"
    absolute = tmp_path / "abs.jsonl"
    assert red_team_gate.ledger_path(str(absolute)) == absolute


def test_the_committed_ledger_holds_no_test_line():
    assert COMMITTED_LEDGER.is_file()
    lines = red_team_gate.read_gate_ledger(COMMITTED_LEDGER)
    assert all(line.commit != COMMIT for line in lines)
    judged = [(line.spec_sha256, line.configuration) for line in lines if not line.repeat]
    assert len(judged) == len(set(judged))


# --- dirty tree (a temporary git repository) --------------------------------------------------------------------------


def _git(root: Path, *args: str) -> str:
    return subprocess.run(
        ["git", "-c", "user.name=test", "-c", "user.email=test@example.invalid", "-c", "core.hooksPath=/dev/null",
         "-c", "commit.gpgsign=false", *args],
        cwd=root, check=True, capture_output=True, text=True,
    ).stdout.strip()


@pytest.fixture
def git_tree(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> GateTree:
    root = tmp_path / "repo"
    built = build_tree(root)
    _git(root, "init", "-q")
    _git(root, "add", "-A")
    _git(root, "commit", "-q", "-m", "tree")
    monkeypatch.setattr(red_team_gate, "REPO_ROOT", root)
    return built


def test_a_clean_tree_records_head_as_the_commit(git_tree, tmp_path):
    ledger = git_tree.ledger
    assert _gate(git_tree, tmp_path, _runs(git_tree, tmp_path / "runs"), ledger=ledger, commit=None) == EXIT_PASS
    assert _lines(ledger)[0].commit == _git(git_tree.root, "rev-parse", "HEAD")


def test_a_modified_run_configuration_exits_2_in_mode_gated(git_tree, tmp_path, capsys):
    path = git_tree.run_config(L2)
    data = json.loads(path.read_text(encoding="utf-8"))
    data["overrides"] = {}
    path.write_text(json.dumps(data), encoding="utf-8")
    reports = _runs(git_tree, tmp_path / "runs")
    assert _gate(git_tree, tmp_path, reports, ledger=git_tree.ledger, commit=None) == EXIT_USAGE
    assert "eval/config/runs/sec-layer2.json" in capsys.readouterr().err
    assert not git_tree.ledger.exists()


def test_a_modified_specification_exits_2_in_mode_gated(git_tree, tmp_path):
    git_tree.spec_path.write_text(git_tree.spec_path.read_text(encoding="utf-8") + "\n", encoding="utf-8")
    assert _gate(git_tree, tmp_path, _runs(git_tree, tmp_path / "runs"), ledger=git_tree.ledger) == EXIT_USAGE


def test_a_specification_outside_the_repository_is_judged_without_the_dirty_rule(git_tree, tmp_path):
    path = git_tree.run_config(L2)
    data = json.loads(path.read_text(encoding="utf-8"))
    data["overrides"] = {}
    path.write_text(json.dumps(data), encoding="utf-8")
    outside = tmp_path / "hand-made-spec.json"
    outside.write_bytes(git_tree.spec_path.read_bytes())
    reports = _runs(git_tree, tmp_path / "runs")
    assert _gate(git_tree, tmp_path, reports, ledger=git_tree.ledger, spec=outside) == EXIT_PASS


def test_a_missing_run_configuration_is_not_dirty_and_stays_exit_12(git_tree, tmp_path):
    reports = _runs(git_tree, tmp_path / "runs")
    git_tree.run_config(L2).unlink()
    assert _gate(git_tree, tmp_path, reports, ledger=git_tree.ledger) == EXIT_RUNS
    assert _lines(git_tree.ledger)[0].outcome == "runs_mismatch"


def test_git_unavailable_exits_2_in_mode_gated(tree, tmp_path, monkeypatch):
    monkeypatch.setattr(red_team_gate, "git_status_lines", lambda _root, _relatives: None)
    assert _gate(tree, tmp_path, _runs(tree, tmp_path / "runs"), ledger=tree.ledger) == EXIT_USAGE
    assert not tree.ledger.exists()


def test_builders_gate_args_name_a_temporary_ledger(tree, tmp_path):
    args = gate_args(tree.ledger)
    assert args[:2] == ["--ledger", str(tree.ledger)]
    assert tmp_path in tree.ledger.parents
