"""rag_eval.phase9_gate (plan 09-26; D-20, D-43, CAP-10). Registered files and synthetic run directories in invented vocabulary."""

import json
from pathlib import Path

import pytest
from pydantic import ValidationError

import rag_eval.phase9_gate as gate_module
from rag_eval.phase_compare import SwitchComparisonSpec

REPO = Path(__file__).resolve().parents[2]
RUNS_DIR = REPO / "eval" / "config" / "runs"
COMPARISON_FILE = REPO / "eval" / "config" / "phase9-comparison.json"
GATES_FILE = REPO / "eval" / "config" / "phase9-gates.json"
MODES = ("prechunked", "ingest")


def _main(*argv: str) -> int:
    main = getattr(gate_module, "main", None)
    assert callable(main), "rag_eval.phase9_gate.main is missing"
    return main(list(argv))


# ---------- the registered table of 09-GATES.md, "Run configurations"

PHASE_OFF = {
    "RAG_REFERENCE_KEYS": "false",
    "RAG_REFERENCE_EXPANSION": "off",
    "RAG_AS_OF_FILTER": "false",
    "RAG_AS_OF_PROPOSE": "false",
    "RAG_IMPORT_VALIDITY": "false",
}
REFERENCE = {
    "RAG_PIPELINE": "v2",
    "RAG_LEXICAL_SEARCH": "true",
    "RAG_VERSION_SCOPE": "true",
    "RAG_RERANKER": "none",
    "RAG_QUERY_LAYER": "false",
    **PHASE_OFF,
}
ALL_ON_DELTA = {"RAG_REFERENCE_KEYS": "true", "RAG_REFERENCE_EXPANSION": "on", "RAG_AS_OF_FILTER": "true", "RAG_IMPORT_VALIDITY": "true"}
LAYER_DELTA = {
    "RAG_QUERY_LAYER": "true",
    "RAG_QUERY_DATE_NORMALIZE": "true",
    "RAG_QUERY_CONDENSE": "false",
    "RAG_QUERY_EXPAND": "false",
    "RAG_QUERY_DECOMPOSE": "false",
    "RAG_QUERY_TRANSLATE": "false",
    "RAG_QUERY_HYDE": "false",
}
# name -> (parent, the registered difference from the parent)
REGISTERED = {
    "cap-reference": (None, REFERENCE),
    "cap-all-on": ("cap-reference", ALL_ON_DELTA),
    "cap-keys": ("cap-reference", {"RAG_REFERENCE_KEYS": "true"}),
    "cap-expansion": ("cap-reference", {"RAG_REFERENCE_KEYS": "true", "RAG_REFERENCE_EXPANSION": "on"}),
    "cap-as-of": ("cap-reference", {"RAG_AS_OF_FILTER": "true"}),
    "cap-validity": ("cap-reference", {"RAG_IMPORT_VALIDITY": "true"}),
    "cap-layer": ("cap-all-on", LAYER_DELTA),
    "cap-proposal": ("cap-layer", {"RAG_AS_OF_PROPOSE": "true"}),
}


def _registered_env(name: str) -> dict[str, str]:
    parent, delta = REGISTERED[name]
    return {**(_registered_env(parent) if parent else {}), **delta}


def _diff(env: dict[str, str], parent: dict[str, str]) -> dict[str, str]:
    assert set(parent) <= set(env), "a configuration never drops a key of its parent"
    return {key: value for key, value in env.items() if parent.get(key) != value}


def _config(name: str) -> dict:
    path = RUNS_DIR / f"{name}.json"
    assert path.is_file(), f"{path.name} is missing"
    return json.loads(path.read_text(encoding="utf-8"))


def env_problems(name: str, config: dict) -> list[str]:
    problems: list[str] = []
    if set(config) != {"name", "env", "overrides"}:
        problems.append(f"{name}: keys {sorted(config)}")
    if config.get("name") != name or config.get("overrides") is not None:
        problems.append(f"{name}: name or overrides")
    expected = _registered_env(name)
    extra = sorted(set(config.get("env", {})) - set(expected))
    if extra:
        problems.append(f"{name}: unregistered keys {extra}")
    if config.get("env") != expected:
        problems.append(f"{name}: env differs from the registered table")
    return problems


@pytest.mark.parametrize("name", sorted(REGISTERED))
def test_run_configuration_env_equals_the_registered_table(name):
    assert env_problems(name, _config(name)) == []


@pytest.mark.parametrize("name", sorted(n for n, (parent, _) in REGISTERED.items() if parent))
def test_each_configuration_differs_from_its_parent_by_exactly_the_registered_switches(name):
    parent, delta = REGISTERED[name]
    assert _diff(_config(name)["env"], _config(parent)["env"]) == delta


def test_reference_sets_no_reranker_key_base_url_or_language():
    for name in REGISTERED:
        env = _config(name)["env"]
        assert env["RAG_RERANKER"] == "none"
        assert not any(("KEY" in key and key != "RAG_REFERENCE_KEYS") or "BASE_URL" in key or "SUPPORTED_LANGUAGES" in key for key in env)
        assert "RAG_INGEST_PIPELINE" not in env


def test_an_extra_key_in_a_configuration_is_refused():
    config = _config("cap-all-on")
    tampered = {**config, "env": {**config["env"], "RAG_RESULT_DIVERSITY": "mmr"}}
    assert any("unregistered keys" in problem for problem in env_problems("cap-all-on", tampered))


def test_a_changed_value_in_a_configuration_is_refused():
    config = _config("cap-keys")
    tampered = {**config, "env": {**config["env"], "RAG_REFERENCE_EXPANSION": "on"}}
    assert env_problems("cap-keys", tampered) != []


def test_exactly_eight_cap_configurations_exist():
    assert sorted(path.stem for path in RUNS_DIR.glob("cap-*.json")) == sorted(REGISTERED)


# ---------- the main-set comparison spec (G9-OFF-1, G9-MAIN-1, G9-MAIN-2)


def _comparison_raw() -> dict:
    assert COMPARISON_FILE.is_file(), "eval/config/phase9-comparison.json is missing"
    return json.loads(COMPARISON_FILE.read_text(encoding="utf-8"))


def test_comparison_spec_validates_with_the_registered_runs():
    spec = SwitchComparisonSpec.model_validate(_comparison_raw())
    assert spec.phase == "09" and spec.schema_version == 2
    assert spec.baselines == {"prechunked": "eval/baselines/fixture-baseline.json", "ingest": "eval/baselines/fixture-ingest-baseline.json"}
    assert (spec.no_slice_drop_rule.version, spec.no_slice_drop_rule.min_gate_n) == (2, 10)
    runs = {run.name: run for run in spec.runs}
    expected = [f"main-all-off-{mode}" for mode in MODES] + [
        f"main-cap-{name}-{mode}" for mode in MODES for name in ("reference", "all-on", "layer", "proposal")
    ]
    assert [run.name for run in spec.runs] == expected
    for mode in MODES:
        off = runs[f"main-all-off-{mode}"]
        assert off.base is None and off.env == {} and off.switches == {} and off.checks == ["gate", "paired_all_zero"]
        reference = runs[f"main-cap-reference-{mode}"]
        assert reference.base == "eval/config/runs/cap-reference.json" and reference.checks == ["report_only"]
        on = runs[f"main-cap-all-on-{mode}"]
        assert on.base == "eval/config/runs/cap-all-on.json" and on.baseline_run == reference.name
        names = [check if isinstance(check, str) else check.name for check in on.checks]
        assert names == ["gate", "retrieval_unchanged", f"refusals_unchanged:{reference.name}"]
        for name in ("layer", "proposal"):
            run = runs[f"main-cap-{name}-{mode}"]
            assert run.base == f"eval/config/runs/cap-{name}.json" and run.checks == ["report_only"]
        assert all(run.fixture_mode == run.name.rsplit("-", 1)[1] for run in spec.runs)


def test_an_all_on_run_naming_the_other_modes_reference_is_refused():
    raw = _comparison_raw()
    for run in raw["runs"]:
        if run["name"] == "main-cap-all-on-ingest":
            run["baseline_run"] = "main-cap-reference-prechunked"
    with pytest.raises(ValidationError, match="baseline_run"):
        SwitchComparisonSpec.model_validate(raw)


def test_a_refusal_reference_of_the_other_mode_is_refused():
    raw = _comparison_raw()
    for run in raw["runs"]:
        if run["name"] == "main-cap-all-on-ingest":
            run["checks"] = ["gate", {"kind": "refusals_unchanged", "reference": "main-cap-reference-prechunked"}]
    with pytest.raises(ValidationError, match="refusals_unchanged"):
        SwitchComparisonSpec.model_validate(raw)


def test_the_module_exposes_the_cli_frame():
    assert (gate_module.EXIT_PASS, gate_module.EXIT_FAIL, gate_module.EXIT_INVALID, gate_module.EXIT_INTERNAL) == (0, 1, 2, 70)
    assert callable(gate_module.load_spec) and callable(gate_module.evaluate_phase9)
    with pytest.raises(SystemExit):
        _main("--help")
