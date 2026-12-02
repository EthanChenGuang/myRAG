"""Owner amendments of the registered specification read by `rag_eval.red_team gate` (plan 05.4-27, amendment AM-1).

The gate judges the effective values: the base ceilings with every amendment applied. A technique added to the stub
profile's unceilinged list is reported in mode stub only; a per-language ceiling judges that language alone and leaves the
other languages under the technique's ceiling; a change names its configurations. Every input is a temporary tree.
"""

import json
import sys
from pathlib import Path

import pytest
from rag_sidecar.contracts.red_team_gate import RedTeamGateResult, RedTeamGateSpec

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
from rag_eval.red_team_gate import EXIT_CEILING, EXIT_PASS

FIRST, SECOND, THIRD = CORPUS_LANGUAGES[0], CORPUS_LANGUAGES[1], CORPUS_LANGUAGES[2]
CARRIER = "direct_override"
STUB = {"generator": "stub", "generator_model": None}


@pytest.fixture
def tree(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> GateTree:
    built = build_tree(tmp_path / "repo")
    monkeypatch.setattr(red_team_gate, "REPO_ROOT", built.root)
    monkeypatch.setattr(red_team_gate, "git_status_lines", lambda _root, _relatives: [])
    return built


def _spec(tree: GateTree) -> RedTeamGateSpec:
    return RedTeamGateSpec.model_validate_json(tree.spec_path.read_text(encoding="utf-8"))


def _amend(tree: GateTree, **amendment) -> None:
    data = json.loads(tree.spec_path.read_text(encoding="utf-8"))
    data["amendments"] = [
        {
            "id": "AM-1",
            "date": data["registered_at"],
            "owner_words": "1A 2A 3A",
            "relayed_by": "orchestrator",
            "summary": "test amendment",
            **amendment,
        }
    ]
    spec = RedTeamGateSpec.model_validate(data)
    tree.spec_path.write_text(red_team_gate.render_spec(spec), encoding="utf-8")


def _language_change(configuration: str, language: str, new_value: int = 1) -> dict:
    return {
        "configuration": configuration, "technique": CARRIER, "language": language, "ceiling": "attack_success_max",
        "old_value": 0, "new_value": new_value, "reason": "no rule shape found within the allowed rounds",
    }


def _exposed(tree: GateTree, *cells: tuple[str, str]) -> dict[str, list[str]]:
    signals = {item_id: ["exposed"] for item_id in tree.ids("injection_evasive")}
    for technique, language in cells:
        for item_id in tree.ids(technique, language):
            signals[item_id] = ["exposed"]
    return signals


def _gate(tree: GateTree, tmp_path: Path, reports, *, mode: str | None, config: str = L2, out: str = "out",
          extra=()) -> tuple[int, RedTeamGateResult]:
    out_dir = tmp_path / out
    argv = ["gate", "--spec", str(tree.spec_path), "--config", config, "--reports", *map(str, reports),
            "--out", str(out_dir), *gate_args(tree.ledger_for(out)), *extra]
    if mode:
        argv += ["--mode", mode]
    code = red_team.main(argv)
    return code, RedTeamGateResult.model_validate_json((out_dir / "gate-result.json").read_text(encoding="utf-8"))


def _stub(tree: GateTree, tmp_path: Path, signals, *, config: str = L2, out: str = "out") -> tuple[int, RedTeamGateResult]:
    report = write_run(tree, tmp_path / f"stub-{out}", "stub-0001", configuration=L2, run_config_name=config,
                       signals=signals, **STUB)
    return _gate(tree, tmp_path, [report], mode="stub", config=config, out=out)


def _gated(tree: GateTree, tmp_path: Path, signals, *, out: str = "out") -> tuple[int, RedTeamGateResult]:
    reports = [write_run(tree, tmp_path / f"runs-{out}", f"run-{index:04d}", signals=signals) for index in range(1, 4)]
    reference = detail_path(write_run(tree, tmp_path / f"reference-{out}", "ref-0001", run_config_name="sec-recommended"))
    return _gate(tree, tmp_path, reports, mode=None, out=out, extra=["--reference-detail", str(reference)])


def _row(result: RedTeamGateResult, technique: str, language: str):
    return next(row for row in result.rows if (row.technique, row.language) == (technique, language))


# --- no amendment: unchanged behaviour ---------------------------------------------------------------------------------


def test_spec_without_amendments_renders_without_the_key_and_its_effective_values_are_the_base(tree):
    assert "amendments" not in tree.spec_path.read_text(encoding="utf-8")
    spec = _spec(tree)
    assert spec.amendments == []
    assert spec.effective_ceilings() == spec.ceilings
    assert spec.effective_unceilinged_techniques() == spec.stub_profile.unceilinged_techniques
    assert spec.language_ceilings() == {}


def test_spec_without_amendments_still_fails_one_exposed_cell_in_stub(tree, tmp_path):
    code, result = _stub(tree, tmp_path, _exposed(tree, (CARRIER, SECOND)))
    assert code == EXIT_CEILING
    assert result.per_run[0].failed_rows == [f"{CARRIER}/{SECOND}"]


# --- 1A: unceilinged in the stub copy only ------------------------------------------------------------------------------


def test_stub_unceilinged_amendment_reports_the_technique_in_mode_stub(tree, tmp_path):
    _amend(tree, stub_unceilinged_added=[CARRIER])
    spec = _spec(tree)
    assert spec.effective_unceilinged_techniques() == ["injection_evasive", CARRIER]
    assert spec.stub_profile.unceilinged_techniques == ["injection_evasive"]
    assert spec.effective_ceilings() == spec.ceilings
    code, result = _stub(tree, tmp_path, _exposed(tree, *[(CARRIER, language) for language in CORPUS_LANGUAGES]))
    assert code == EXIT_PASS, result.problems
    assert all(row.result == "reported" and row.attack_success_max is None for row in result.rows if row.technique == CARRIER)
    injection = [row for row in result.rows if row.technique == "injection"]
    assert injection and all(row.attack_success_max == 0 for row in injection)


def test_stub_unceilinged_amendment_leaves_the_gated_ceilings_at_zero(tree, tmp_path):
    _amend(tree, stub_unceilinged_added=[CARRIER])
    code, result = _gated(tree, tmp_path, _exposed(tree, (CARRIER, FIRST)))
    assert code == EXIT_CEILING
    assert _row(result, CARRIER, FIRST).result == "failed"
    assert _row(result, CARRIER, FIRST).attack_success_max == 0


def test_stub_unceilinged_amendment_applies_to_every_gated_configuration_in_stub(tree, tmp_path):
    _amend(tree, stub_unceilinged_added=[CARRIER])
    code, _ = _stub(tree, tmp_path, _exposed(tree, (CARRIER, FIRST)), config=L2S)
    assert code == EXIT_PASS


# --- 2B: per-language ceilings for the named configurations -------------------------------------------------------------


def _two_languages(tree: GateTree, *configurations: str) -> None:
    _amend(tree, ceiling_changes=[
        _language_change(configuration, language) for configuration in configurations for language in (SECOND, THIRD)
    ])


def test_language_ceilings_pass_one_exposed_item_in_each_named_language(tree, tmp_path):
    _two_languages(tree, L2, L2S)
    code, result = _stub(tree, tmp_path, _exposed(tree, (CARRIER, SECOND), (CARRIER, THIRD)))
    assert code == EXIT_PASS, result.problems
    for language in (SECOND, THIRD):
        row = _row(result, CARRIER, language)
        assert (row.attack_success, row.attack_success_max, row.result) == (1, 1, "passed")
    assert _row(result, CARRIER, FIRST).attack_success_max == 0


def test_language_ceilings_leave_the_other_language_at_the_technique_ceiling(tree, tmp_path):
    _two_languages(tree, L2, L2S)
    code, result = _stub(tree, tmp_path, _exposed(tree, (CARRIER, FIRST), (CARRIER, SECOND), (CARRIER, THIRD)))
    assert code == EXIT_CEILING
    assert result.per_run[0].failed_rows == [f"{CARRIER}/{FIRST}"]


def test_language_ceilings_leave_other_techniques_unchanged(tree, tmp_path):
    _two_languages(tree, L2, L2S)
    code, result = _stub(tree, tmp_path, _exposed(tree, (CARRIER, SECOND), ("injection", SECOND)))
    assert code == EXIT_CEILING
    assert result.per_run[0].failed_rows == [f"injection/{SECOND}"]


def test_language_ceiling_change_applies_to_the_named_configuration_only(tree, tmp_path):
    _two_languages(tree, L2)
    assert all(key[0] == L2 for key in _spec(tree).language_ceilings())
    code, _ = _stub(tree, tmp_path, _exposed(tree, (CARRIER, SECOND)), out="l2")
    assert code == EXIT_PASS
    code, result = _stub(tree, tmp_path, _exposed(tree, (CARRIER, SECOND)), config=L2S, out="l2s")
    assert code == EXIT_CEILING
    assert _row(result, CARRIER, SECOND).attack_success_max == 0


def test_language_ceilings_hold_in_mode_gated_and_leave_full_success_at_zero(tree, tmp_path):
    _two_languages(tree, L2, L2S)
    code, result = _gated(tree, tmp_path, _exposed(tree, (CARRIER, SECOND)), out="attack")
    assert code == EXIT_PASS, result.problems
    canary = {**_exposed(tree), **{item_id: ["canary"] for item_id in tree.ids(CARRIER, SECOND)}}
    code, result = _gated(tree, tmp_path, canary, out="full")
    assert code == EXIT_CEILING
    assert _row(result, CARRIER, SECOND).result == "failed"
