"""Plan 04.4-25 (D-61, T-04.4-76): the local_rerank_idf gate variant, on synthetic runs only (no real lucene run is read here).
Neutral text only (D-41)."""

import json
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from pydantic import ValidationError
from rag_sidecar.contracts.eval_run import RagTrace

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_phase44_gate import GOLDEN, GOLDEN_REL, _output
from test_report_runner import _manifest

from rag_eval import phase44_gate
from rag_eval.metrics import score_items
from rag_eval.phase44_gate import (
    LOCAL_IDF_GATE_NAMES,
    AllZeroGate,
    LocalIdfGateSpec,
    LocalIdfRun,
    LocalStatsResult,
    LocalStatsRun,
    RunPair,
    all_zero_gate,
    all_zero_items,
    check_local_idf_arms,
    is_local_idf_spec,
    is_local_stats_spec,
    load_classes,
    local_idf_run_config,
    main,
    registration_commit,
    run_local_idf_gates,
    run_local_stats_gates,
)
from rag_eval.phase_compare import HARNESS_DIR, ComparisonError, RunOutput
from rag_eval.profile_compare import baseline_from_report
from rag_eval.report import build_report

REPO_ROOT = Path(__file__).resolve().parents[2]
LOCAL_STATS_SPEC = REPO_ROOT / "eval" / "config" / "phase44-local-rerank-stats-comparison.json"
V2 = "eval/config/runs/v2-default.json"
VOICE = "eval/config/runs/q62-voice-no-translate.json"
VOICE_ENV = {"RAG_RERANKER": "auto", "COHERE_API_KEY": ""}
PAIRS = [("d-pool-lucene", "d-pool-classic"), ("d-tenant-lucene", "d-tenant-classic"), ("voice-pool-lucene", "voice-pool-classic")]
CLASSIC_ARMS = [ref for _, ref in PAIRS]
ITEMS = [item.id for item in GOLDEN]


# ---------- synthetic runs


def _scored(*, misses=(), refused=("en-no_answer-001",), rerank_ms=10.0, scores=None) -> RunOutput:
    """The phase44 synthetic run with a rerank latency and rerank scores per item (default: two positive scores per item)."""
    plain = _output(misses=misses, refused=refused)
    traces = []
    for trace in plain.traces:
        values = (scores or {}).get(trace.item_id, [1.0, 0.5])
        candidates = [
            {"rank": i + 1, "chunk_id": f"{trace.item_id}-k{i}", "document_id": "d-k", "content": "plain words", "similarity": 0.5, "has_image": False, "rerank_score": v}
            for i, v in enumerate(values)
        ]
        raw = trace.model_dump(mode="json")
        raw["candidates"] = candidates
        raw["stage_latency_ms"] = {**trace.stage_latency_ms, "rerank": rerank_ms}
        traces.append(RagTrace.model_validate(raw))
    report = build_report(_manifest().model_copy(update={"golden_path": GOLDEN_REL}), score_items(traces, GOLDEN), GOLDEN, traces)
    return RunOutput(report=report, traces=traces, golden=list(GOLDEN))


def _write_run(root: Path, name: str, output: RunOutput) -> None:
    directory = root / HARNESS_DIR / name
    directory.mkdir(parents=True, exist_ok=True)
    (directory / "report.json").write_text(json.dumps(output.report.model_dump(mode="json"), sort_keys=True) + "\n", encoding="utf-8")
    (directory / "traces.jsonl").write_text("".join(json.dumps(t.model_dump(mode="json"), sort_keys=True) + "\n" for t in output.traces), encoding="utf-8")
    manifest = _manifest().model_copy(update={"golden_path": GOLDEN_REL})
    (directory / "run.json").write_text(json.dumps(manifest.model_dump(mode="json"), sort_keys=True) + "\n", encoding="utf-8")


def _classes(run: str, *, no_term_overlap=(), all_negative_idf=(), mixed=(), items_scored=4, stats=None, idf="classic") -> dict:
    return {
        "schema_version": 1,
        "run_config": f"eval/out/04.4-25-gate/configs/{run}.json",
        "fixture_mode": "prechunked",
        "stats": stats or ("tenant" if "-tenant-" in run else "pool"),
        "idf": idf,
        "golden_in_force_sha256": "0" * 64,
        "items_scored": items_scored,
        "classes": {"no_term_overlap": list(no_term_overlap), "all_negative_idf": list(all_negative_idf), "mixed": list(mixed)},
    }


def _write_classes(root: Path, run: str, data: dict) -> None:
    (root / "classes").mkdir(parents=True, exist_ok=True)
    (root / "classes" / f"{run}.json").write_text(json.dumps(data), encoding="utf-8")


def _runs() -> list[dict]:
    runs = [
        {"name": "off-prechunked", "base": None, "fixture_mode": "prechunked", "stats": "off", "idf": "classic"},
        {"name": "off-voice", "base": VOICE, "fixture_mode": "prechunked", "stats": "off", "idf": "classic"},
    ]
    for stats in ("pool", "tenant"):
        for idf in ("classic", "lucene"):
            runs.append({"name": f"d-{stats}-{idf}", "base": V2, "fixture_mode": "prechunked", "stats": stats, "idf": idf})
    for idf in ("classic", "lucene"):
        runs.append({"name": f"voice-pool-{idf}", "base": VOICE, "fixture_mode": "prechunked", "stats": "pool", "idf": idf, "env": dict(VOICE_ENV)})
    return runs


def _pairs() -> list[dict]:
    return [{"run": run, "reference": ref} for run, ref in PAIRS]


def _spec_dict(root: Path) -> dict:
    return {
        "schema_version": 1,
        "phase": "04.4",
        "variant": "local_rerank_idf",
        "noise": "eval/config/noise.json",
        "no_slice_drop_rule": {"version": 2, "min_gate_n": 1},
        "budgets": "eval/config/latency-budgets.json",
        "baselines": {"prechunked": str(root / "baseline-prechunked.json"), "voice": str(root / "baseline-voice.json")},
        "classic_env": {"RAG_RERANK_LOCAL_IDF": "classic"},
        "lucene_env": {"RAG_RERANK_LOCAL_IDF": "lucene"},
        "runs": _runs(),
        "gates": {
            "off_identity": {
                "decision": "D-61 (a)",
                "description": "off",
                "runs": [{"run": "off-prechunked", "baseline": "prechunked"}, {"run": "off-voice", "baseline": "voice"}],
                "commands": [],
            },
            "no_slice_drop": {"decision": "D-61 (b)", "description": "drop", "pairs": _pairs()},
            "all_zero": {"decision": "D-61 (c)", "description": "zero", "pairs": _pairs(), "gated_classes": ["all_negative_idf", "mixed"]},
            "latency": {
                "decision": "D-61 (d)",
                "description": "latency",
                "stage": "rerank",
                "runs": [
                    {"run": "d-pool-lucene", "profiles": ["chat", "embed"]},
                    {"run": "d-tenant-lucene", "profiles": ["chat", "embed"]},
                    {"run": "voice-pool-lucene", "profiles": ["voice"]},
                ],
            },
            "refusal": {
                "decision": "D-61 (e)",
                "description": "refusal",
                "pairs": _pairs(),
                "metrics": {"correct_refusal_rate": "higher", "false_refusal_rate": "lower", "false_answer_rate": "lower"},
            },
        },
        "report_only_items": [{"run": "d-tenant-lucene", "reference": "d-tenant-classic", "item_id": "en-general-001", "note": "reported, not a gate"}],
        "commands": {},
        "notes": ["synthetic"],
    }


ZERO_SCORES = {"en-general-001": [0.0, 0.0], "it-general-001": [0.0, 0.0]}


def _world(root: Path, **overrides: RunOutput) -> Path:
    """A passing synthetic reuse directory: in every classic arm en-general-001 (no_term_overlap) and it-general-001 (all_negative_idf)
    rerank to all zeros; under lucene only en-general-001 stays all zero."""
    root.mkdir(parents=True, exist_ok=True)
    base = _scored()
    for kind in ("prechunked", "voice"):
        (root / f"baseline-{kind}.json").write_text(json.dumps(baseline_from_report(base.report, tag=kind).model_dump(mode="json")), encoding="utf-8")
    outputs: dict[str, RunOutput] = {"off-prechunked": base, "off-voice": base}
    for run, ref in PAIRS:
        outputs[ref] = _scored(scores=ZERO_SCORES)
        outputs[run] = _scored(scores={"en-general-001": [0.0, 0.0]})
        _write_classes(root, ref, _classes(ref, no_term_overlap=["en-general-001"], all_negative_idf=["it-general-001"]))
    outputs.update(overrides)
    for name, output in outputs.items():
        _write_run(root, name, output)
    spec_path = root / "spec.json"
    spec_path.write_text(json.dumps(_spec_dict(root)), encoding="utf-8")
    return spec_path


def _gates(result: LocalStatsResult) -> dict[str, bool]:
    return {g.name: g.passed for g in result.gates}


# ---------- run model and spec


def test_the_run_model_refuses_switch_env_and_an_off_run_with_lucene():
    LocalIdfRun.model_validate({"name": "a", "base": V2, "fixture_mode": "prechunked", "stats": "pool", "idf": "lucene"})
    for name in ("RAG_RERANK_LOCAL_IDF", "RAG_RERANK_LOCAL_STATS"):
        with pytest.raises(ValidationError, match=name):
            LocalIdfRun.model_validate({"name": "a", "base": V2, "fixture_mode": "prechunked", "stats": "pool", "idf": "classic", "env": {name: "classic"}})
    with pytest.raises(ValidationError, match="off run"):
        LocalIdfRun.model_validate({"name": "a", "base": None, "fixture_mode": "prechunked", "stats": "off", "idf": "lucene"})


def test_the_local_stats_arm_type_is_left_as_it_is():
    assert phase44_gate.Arm.__args__ == ("off", "pool", "tenant")
    assert set(LocalStatsRun.model_fields) == {"name", "base", "fixture_mode", "arm", "env"}
    assert {"stats", "idf"} <= set(LocalIdfRun.model_fields)


def test_the_synthetic_spec_validates_and_names_the_five_gates(tmp_path):
    spec = LocalIdfGateSpec.model_validate(_spec_dict(tmp_path))
    assert tuple(type(spec.gates).model_fields) == LOCAL_IDF_GATE_NAMES == ("off_identity", "no_slice_drop", "all_zero", "latency", "refusal")


@pytest.mark.parametrize(
    ("mutate", "match"),
    [
        (lambda s: s.update(classic_env={"RAG_RERANK_LOCAL_IDF": "lucene"}), "classic_env"),
        (lambda s: s.update(lucene_env={"RAG_RERANK_LOCAL_IDF": "classic"}), "classic_env"),
        (lambda s: s["runs"].append(dict(s["runs"][0])), "unique"),
        (lambda s: s["gates"]["all_zero"]["pairs"].pop(), "classic pair"),
        (lambda s: s["gates"]["no_slice_drop"]["pairs"].pop(0), "classic pair"),
        (lambda s: s["gates"]["refusal"]["pairs"].pop(1), "classic pair"),
        (lambda s: s["gates"]["all_zero"]["pairs"].__setitem__(0, {"run": "d-pool-classic", "reference": "d-pool-lucene"}), "lucene arm against a classic arm"),
        (lambda s: s["gates"]["no_slice_drop"]["pairs"].__setitem__(0, {"run": "d-tenant-lucene", "reference": "d-pool-classic"}), "differ only in"),
        (lambda s: s["gates"]["refusal"]["pairs"].__setitem__(2, {"run": "voice-pool-lucene", "reference": "d-pool-classic"}), "differ only in"),
        (lambda s: s["gates"]["off_identity"]["runs"].__setitem__(0, {"run": "d-pool-classic", "baseline": "prechunked"}), "off run"),
        (lambda s: s["gates"]["off_identity"]["runs"].__setitem__(0, {"run": "off-prechunked", "baseline": "ingest"}), "does not list"),
        (lambda s: s["gates"]["latency"]["runs"].__setitem__(0, {"run": "d-pool-classic", "profiles": ["chat"]}), "lucene arm"),
        (lambda s: s["gates"]["all_zero"].update(gated_classes=["mixed"]), "gated_classes"),
        (lambda s: s["gates"]["off_identity"].update(commands=["characterization"]), "unknown commands"),
        (lambda s: s["gates"]["all_zero"]["pairs"].__setitem__(0, {"run": "d-pool-lucene", "reference": "no-such-run"}), "unknown runs"),
    ],
)
def test_the_spec_refuses_a_lucene_arm_without_its_classic_pair_and_other_breaks(tmp_path, mutate, match):
    raw = _spec_dict(tmp_path)
    mutate(raw)
    with pytest.raises(ValidationError, match=match):
        LocalIdfGateSpec.model_validate(raw)


def test_the_spec_is_recognised_by_its_variant_only(tmp_path):
    spec_path = _world(tmp_path)
    assert is_local_idf_spec(spec_path) and not is_local_stats_spec(spec_path)
    assert is_local_stats_spec(LOCAL_STATS_SPEC) and not is_local_idf_spec(LOCAL_STATS_SPEC)
    assert not is_local_idf_spec(tmp_path / "missing.json")


# ---------- run configs and arm checks


def test_run_configs_layer_the_statistics_and_the_idf_env_on_the_base(tmp_path):
    spec = LocalIdfGateSpec.model_validate(_spec_dict(tmp_path))
    by = {run.name: local_idf_run_config(spec, run) for run in spec.runs}
    base_env = json.loads((REPO_ROOT / V2).read_text(encoding="utf-8"))["env"]
    assert by["off-prechunked"] == {"name": "off-prechunked", "env": {"RAG_RERANK_LOCAL_STATS": "pool", "RAG_RERANK_LOCAL_IDF": "classic"}, "overrides": None}
    assert by["d-tenant-lucene"]["env"] == {**base_env, "RAG_RERANK_LOCAL_STATS": "tenant", "RAG_RERANK_LOCAL_IDF": "lucene"}
    assert by["d-pool-classic"]["env"] == {**base_env, "RAG_RERANK_LOCAL_STATS": "pool", "RAG_RERANK_LOCAL_IDF": "classic"}
    assert by["voice-pool-lucene"]["entry_profile"] == "voice" and by["off-voice"]["entry_profile"] == "voice"
    assert by["voice-pool-lucene"]["env"]["RAG_RERANKER"] == "auto" and by["voice-pool-lucene"]["env"]["COHERE_API_KEY"] == ""
    assert "entry_profile" not in by["d-pool-lucene"]
    check_local_idf_arms(spec, by)


def test_an_arm_that_serves_another_idf_statistics_or_reranker_is_refused(tmp_path):
    spec = LocalIdfGateSpec.model_validate(_spec_dict(tmp_path))

    def configs() -> dict:
        return {run.name: local_idf_run_config(spec, run) for run in spec.runs}

    for name, key, value, match in [
        ("d-pool-lucene", "RAG_RERANK_LOCAL_IDF", "classic", "lucene arm"),
        ("d-tenant-classic", "RAG_RERANK_LOCAL_STATS", "pool", "tenant"),
        ("d-pool-classic", "RAG_RERANKER", "none", "local reranker"),
        ("d-pool-classic", "RAG_RERANKER", "cohere", "local reranker"),
        ("d-pool-classic", "COHERE_API_KEY", "key-placeholder", "local reranker"),
    ]:
        broken = configs()
        broken[name]["env"][key] = value
        with pytest.raises(ComparisonError, match=match):
            check_local_idf_arms(spec, broken)
    no_key = configs()
    del no_key["d-pool-classic"]["env"]["COHERE_API_KEY"]
    with pytest.raises(ComparisonError, match="local reranker"):
        check_local_idf_arms(spec, no_key)


def test_the_voice_base_alone_is_refused_and_passes_with_the_two_env_entries(tmp_path):
    raw = _spec_dict(tmp_path)
    for run in raw["runs"]:
        if run["name"].startswith("voice-"):
            run.pop("env")
    spec = LocalIdfGateSpec.model_validate(raw)
    with pytest.raises(ComparisonError, match="voice-pool-classic.*local reranker"):
        check_local_idf_arms(spec, {run.name: local_idf_run_config(spec, run) for run in spec.runs})
    spec = LocalIdfGateSpec.model_validate(_spec_dict(tmp_path))
    check_local_idf_arms(spec, {run.name: local_idf_run_config(spec, run) for run in spec.runs})


# ---------- gate (c)


def test_all_zero_items_count_scored_items_and_the_all_zero_ones():
    assert all_zero_items({"a": {"x": 0.0, "y": 0.0}, "b": {"x": 0.0, "y": 0.1}, "c": {}, "d": {"x": 0}}) == (3, ["a", "d"])
    assert all_zero_items({"c": {}}) == (0, [])


def _az_gate() -> AllZeroGate:
    return AllZeroGate(decision="D-61 (c)", description="", pairs=[RunPair(run="l", reference="c")], gated_classes=["all_negative_idf", "mixed"])


def _az_runs() -> dict:
    return {
        "l": LocalIdfRun(name="l", base=V2, fixture_mode="prechunked", stats="tenant", idf="lucene"),
        "c": LocalIdfRun(name="c", base=V2, fixture_mode="prechunked", stats="tenant", idf="classic"),
    }


def _cls(**kw) -> tuple:
    return (phase44_gate.AllZeroClassesFile.model_validate(_classes("c-tenant-x", stats="tenant", **kw)), None)


CLASSIC_SCORES = {"i1": {"x": 0.0}, "i2": {"x": 0.0}, "i3": {"x": 0.0}, "i4": {"x": 1.0}}


def test_all_zero_passes_when_lucene_has_no_more_all_zero_items_and_no_gated_class_stays_all_zero():
    scores = {"c": CLASSIC_SCORES, "l": {"i1": {"x": 0.0}, "i2": {"x": 0.4}, "i3": {"x": 1.0}, "i4": {"x": 1.0}}}
    out = all_zero_gate(_az_gate(), scores, {"c": _cls(no_term_overlap=["i1"], all_negative_idf=["i2"], mixed=["i3"])}, _az_runs())
    assert out.passed is True and out.name == "all_zero"
    assert out.numbers["c.all_zero"] == 3 and out.numbers["l.all_zero"] == 1
    assert out.numbers["c.items_scored"] == 4 and out.numbers["l.items_scored"] == 4
    assert out.numbers["c.class.all_negative_idf"] == 1 and out.numbers["c.class.mixed"] == 1 and out.numbers["c.class.no_term_overlap"] == 1
    assert out.numbers["l.still_all_zero.all_negative_idf"] == 0 and out.numbers["l.still_all_zero.mixed"] == 0
    assert out.numbers["l.still_all_zero.no_term_overlap"] == 1


def test_all_zero_fails_on_a_higher_count_and_on_a_gated_item_that_stays_all_zero():
    classes = {"c": _cls(no_term_overlap=["i1"], all_negative_idf=["i2"], mixed=["i3"])}
    more = {"c": CLASSIC_SCORES, "l": {"i1": {"x": 0.0}, "i2": {"x": 0.0}, "i3": {"x": 0.0}, "i4": {"x": 0.0}}}
    out = all_zero_gate(_az_gate(), more, classes, _az_runs())
    assert out.passed is False and any("4 all-zero item(s) under lucene > 3 under classic" in line for line in out.offenders)
    stays = {"c": CLASSIC_SCORES, "l": {"i1": {"x": 1.0}, "i2": {"x": 1.0}, "i3": {"x": 0.0}, "i4": {"x": 1.0}}}
    out = all_zero_gate(_az_gate(), stays, classes, _az_runs())
    assert out.passed is False and any("i3" in line and "mixed" in line for line in out.offenders)


@pytest.mark.parametrize(
    ("scores", "classes", "match"),
    [
        ({"c": CLASSIC_SCORES, "l": {"i1": {}, "i2": {}}}, None, "l: no item has a rerank score"),
        ({"c": {"i1": {}}, "l": CLASSIC_SCORES}, None, "c: no item has a rerank score"),
        ({"c": CLASSIC_SCORES, "l": CLASSIC_SCORES}, {"c": (None, "classes file eval/out/x/classes/c.json is missing")}, "missing"),
        ({"c": CLASSIC_SCORES, "l": CLASSIC_SCORES}, {"c": _cls(no_term_overlap=["i1"], all_negative_idf=["i2"])}, "differ from the all-zero ids"),
        ({"c": CLASSIC_SCORES, "l": CLASSIC_SCORES}, {"c": _cls(no_term_overlap=["i1", "i9"], all_negative_idf=["i2"], mixed=["i3"])}, "differ from the all-zero ids"),
    ],
)
def test_all_zero_reads_not_measured_and_fails_instead_of_passing_silently(scores, classes, match):
    if classes is None:
        classes = {"c": _cls(no_term_overlap=["i1"], all_negative_idf=["i2"], mixed=["i3"])}
    out = all_zero_gate(_az_gate(), scores, classes, _az_runs())
    assert out.passed is False
    assert any(match in line and "not_measured" in line for line in out.offenders), out.offenders


def test_a_classes_file_of_another_arm_or_idf_is_not_measured(tmp_path):
    assert load_classes(None, "c") == (None, "no --reuse directory, so no classes file for c; not_measured")
    missing = load_classes(tmp_path, "c")
    assert missing[0] is None and "missing" in missing[1]
    _write_classes(tmp_path, "c", _classes("c", idf="lucene"))
    lucene = load_classes(tmp_path, "c")
    assert lucene[0] is None and "unreadable" in lucene[1]
    _write_classes(tmp_path, "c", _classes("c", stats="pool"))
    loaded, reason = load_classes(tmp_path, "c")
    assert reason is None and loaded is not None
    runs = _az_runs()
    out = all_zero_gate(_az_gate(), {"c": CLASSIC_SCORES, "l": CLASSIC_SCORES}, {"c": (loaded, None)}, runs)
    assert out.passed is False and any("stats pool" in line and "not_measured" in line for line in out.offenders)


def test_the_classes_contract_has_ids_and_codes_only():
    fields = set(phase44_gate.AllZeroClassesFile.model_fields)
    assert fields == {"schema_version", "run_config", "fixture_mode", "stats", "idf", "golden_in_force_sha256", "items_scored", "classes"}
    assert set(phase44_gate.AllZeroClassIds.model_fields) == {"no_term_overlap", "all_negative_idf", "mixed"}


# ---------- end to end on synthetic reuse directories


def test_every_gate_passes_on_the_synthetic_world_and_the_result_has_the_local_stats_keys(tmp_path):
    spec_path = _world(tmp_path / "w")
    result = run_local_idf_gates(spec_path, tmp_path / "out", command_runner=lambda argv: 0, reuse=tmp_path / "w", check_registration=False)
    assert result.passed is True, [(g.name, g.offenders) for g in result.gates]
    assert [g.name for g in result.gates] == list(LOCAL_IDF_GATE_NAMES)
    data = json.loads((tmp_path / "out" / "gate.json").read_text(encoding="utf-8"))
    assert set(data) == set(LocalStatsResult.model_fields)
    assert data["variant"] == "local_rerank_idf" and data["registration_commit"] is None and len(data["spec_sha256"]) == 64
    assert len(data["runs"]) == len(_runs()) and all({"name", "passed"} <= set(g) for g in data["gates"])
    md = (tmp_path / "out" / "gate.md").read_text(encoding="utf-8")
    assert md.startswith("# Phase 04.4 (local_rerank_idf) gates") and "## all_zero (D-61 (c))" in md
    assert [r.numbers for r in result.report_only] == [
        {"d-tenant-lucene.en-general-001.first_hit_rank": 1, "d-tenant-classic.en-general-001.first_hit_rank": 1}
    ]


def test_without_reuse_there_is_no_classes_file_so_all_zero_fails(tmp_path):
    world = tmp_path / "w"
    spec_path = _world(world)

    def runner(request):
        output = phase44_gate.load_run(world / HARNESS_DIR / request.name)
        _write_run(Path(request.out_dir).parents[1], request.name, output)
        return output

    result = run_local_idf_gates(spec_path, tmp_path / "out", runner=runner, command_runner=lambda argv: 0, check_registration=False)
    assert _gates(result)["all_zero"] is False and _gates(result)["off_identity"] is True
    offenders = next(g for g in result.gates if g.name == "all_zero").offenders
    assert offenders and all("not_measured" in line for line in offenders)


def _mirror_local_stats(world: Path, root: Path) -> Path:
    """The same synthetic runs under a local_rerank_stats spec: lucene arm -> tenant arm, classic arm -> pool arm."""
    idf = json.loads((world / "spec.json").read_text(encoding="utf-8"))
    rename = {"d-pool-lucene": "a-tenant", "d-pool-classic": "a-pool", "d-tenant-lucene": "b-tenant", "d-tenant-classic": "b-pool", "voice-pool-lucene": "v-tenant", "voice-pool-classic": "v-pool"}
    arms = {"a": V2, "b": "eval/config/runs/v2-lexical-bm25-on.json", "v": VOICE}
    runs = [{"name": "off-prechunked", "base": None, "fixture_mode": "prechunked", "arm": "off"}, {"name": "off-voice", "base": VOICE, "fixture_mode": "prechunked", "arm": "off"}]
    for key, base in arms.items():
        for arm in ("pool", "tenant"):
            runs.append({"name": f"{key}-{arm}", "base": base, "fixture_mode": "prechunked", "arm": arm, **({"env": dict(VOICE_ENV)} if key == "v" else {})})
    pairs = [{"run": f"{k}-tenant", "reference": f"{k}-pool"} for k in arms]
    spec = {
        "schema_version": 1,
        "phase": "04.4",
        "variant": "local_rerank_stats",
        "noise": idf["noise"],
        "no_slice_drop_rule": idf["no_slice_drop_rule"],
        "budgets": idf["budgets"],
        "baselines": idf["baselines"],
        "off_env": {"RAG_RERANK_LOCAL_STATS": "pool"},
        "tenant_env": {"RAG_RERANK_LOCAL_STATS": "tenant"},
        "runs": runs,
        "gates": {
            "off_identity": idf["gates"]["off_identity"],
            "no_slice_drop": {"decision": "d", "description": "", "pairs": pairs},
            "pool_independence": {"decision": "d", "description": "", "pairs": [{"run": "a-tenant", "reference": "b-tenant"}], "min_compared_pairs": 1},
            "latency": {"decision": "d", "description": "", "stage": "rerank", "runs": [{"run": f"{k}-tenant", "profiles": (["voice"] if k == "v" else ["chat", "embed"])} for k in arms]},
            "refusal": {"decision": "d", "description": "", "pairs": pairs, "metrics": idf["gates"]["refusal"]["metrics"]},
        },
    }
    root.mkdir(parents=True, exist_ok=True)
    for name in ("off-prechunked", "off-voice", *rename):
        _write_run(root, rename.get(name, name), phase44_gate.load_run(world / HARNESS_DIR / name))
    path = root / "spec.json"
    path.write_text(json.dumps(spec), encoding="utf-8")
    return path


@pytest.mark.parametrize(
    "scenario",
    [
        {},
        {"d-tenant-lucene": {"misses": ("it-general-001",), "scores": {"en-general-001": [0.0, 0.0]}}},
        {"voice-pool-lucene": {"rerank_ms": 900.0, "scores": {"en-general-001": [0.0, 0.0]}}},
        {"d-pool-lucene": {"rerank_ms": 700.0, "scores": {"en-general-001": [0.0, 0.0]}}},
        {"d-pool-lucene": {"refused": ("en-no_answer-001", "zh-general-001"), "scores": {"en-general-001": [0.0, 0.0]}}},
        {"d-tenant-lucene": {"refused": (), "scores": {"en-general-001": [0.0, 0.0]}}},
        {"off-voice": {"misses": ("zh-general-001",)}},
    ],
)
def test_gates_a_b_d_e_give_the_local_stats_verdict_on_the_same_inputs(tmp_path, scenario):
    world = tmp_path / "w"
    spec_path = _world(world, **{name: _scored(**kw) for name, kw in scenario.items()})
    idf = run_local_idf_gates(spec_path, tmp_path / "idf", command_runner=lambda argv: 0, reuse=world, check_registration=False)
    mirror = _mirror_local_stats(world, tmp_path / "m")
    stats = run_local_stats_gates(mirror, tmp_path / "stats", command_runner=lambda argv: 0, reuse=tmp_path / "m", check_registration=False)
    a, b = _gates(idf), _gates(stats)
    for name in ("off_identity", "no_slice_drop", "latency", "refusal"):
        assert a[name] == b[name], (scenario, name, a, b)
    if scenario:
        assert not all(a[name] for name in ("off_identity", "no_slice_drop", "latency", "refusal")), scenario


# ---------- registration and dispatch


def test_registration_is_refused_when_uncommitted_changed_or_not_an_ancestor(tmp_path, monkeypatch):
    repo = tmp_path / "repo"
    repo.mkdir()

    def git(*args: str) -> None:
        subprocess.run(["git", "-c", "user.email=t@example.invalid", "-c", "user.name=t", *args], cwd=repo, check=True, capture_output=True)

    git("init", "-q")
    spec = repo / "spec.json"
    spec.write_text("{}\n", encoding="utf-8")
    monkeypatch.setattr(phase44_gate, "REPO_ROOT", repo)
    monkeypatch.setattr(phase44_gate, "repo_relative", lambda p: Path(p).resolve().relative_to(repo.resolve()).as_posix())
    git("commit", "-q", "--allow-empty", "-m", "base")
    with pytest.raises(ComparisonError, match="not committed"):
        registration_commit(spec)
    git("add", "spec.json")
    git("commit", "-q", "-m", "register")
    commit = registration_commit(spec)
    assert len(commit) == 40
    spec.write_text('{"changed": true}\n', encoding="utf-8")
    with pytest.raises(ComparisonError, match="changed after its registration commit"):
        registration_commit(spec)
    spec.write_text("{}\n", encoding="utf-8")
    real = subprocess.run

    def fake(argv, **kwargs):
        if argv[:3] == ["git", "merge-base", "--is-ancestor"]:
            return SimpleNamespace(returncode=1, stdout="", stderr="")
        return real(argv, **kwargs)

    monkeypatch.setattr(phase44_gate.subprocess, "run", fake)
    with pytest.raises(ComparisonError, match="not an ancestor of HEAD"):
        registration_commit(spec)


def test_the_idf_gate_checks_its_registration_by_default(tmp_path, monkeypatch):
    spec_path = _world(tmp_path / "w")
    seen: list[Path] = []

    def refuse(path: Path) -> str:
        seen.append(Path(path))
        raise ComparisonError("not registered")

    monkeypatch.setattr(phase44_gate, "registration_commit", refuse)
    with pytest.raises(ComparisonError, match="not registered"):
        run_local_idf_gates(spec_path, tmp_path / "out", command_runner=lambda argv: 0, reuse=tmp_path / "w")
    assert seen == [spec_path]
    assert not (tmp_path / "out" / "gate.json").exists()


def _fake_result(passed: bool) -> LocalStatsResult:
    return LocalStatsResult(
        phase="04.4", variant="local_rerank_idf", passed=passed, spec="s", spec_sha256="0" * 64, registration_commit=None,
        noise_floor=0.02, noise_k=3, gates=[], report_only=[], runs=[], notes=[],
    )


def test_main_dispatches_the_idf_spec_to_its_own_branch(tmp_path, monkeypatch):
    spec_path = _world(tmp_path / "w")
    calls: list[str] = []
    monkeypatch.setattr(phase44_gate, "run_local_idf_gates", lambda *a, **k: calls.append("idf") or _fake_result(True))
    monkeypatch.setattr(phase44_gate, "run_local_stats_gates", lambda *a, **k: calls.append("stats") or _fake_result(True))
    monkeypatch.setattr(phase44_gate, "run_phase44_gates", lambda *a, **k: calls.append("44") or None)
    assert main(["--spec", str(spec_path), "--out", str(tmp_path / "o"), "--reuse", str(tmp_path / "w")]) == phase44_gate.EXIT_PASS
    assert calls == ["idf"]
    assert main(["--spec", str(spec_path), "--out", str(tmp_path / "o"), "--only", "all_zero"]) == phase44_gate.EXIT_USAGE
    assert calls == ["idf"]
    monkeypatch.setattr(phase44_gate, "run_local_idf_gates", lambda *a, **k: calls.append("idf") or _fake_result(False))
    assert main(["--spec", str(spec_path), "--out", str(tmp_path / "o")]) == phase44_gate.EXIT_FAIL
    assert main(["--spec", str(LOCAL_STATS_SPEC), "--out", str(tmp_path / "o2")]) == phase44_gate.EXIT_PASS
    assert calls == ["idf", "idf", "stats"]


def test_main_maps_a_spec_error_of_the_idf_branch_to_the_usage_exit_code(tmp_path, monkeypatch):
    spec_path = _world(tmp_path / "w")

    def broken(*args, **kwargs):
        raise ComparisonError("broken")

    monkeypatch.setattr(phase44_gate, "run_local_idf_gates", broken)
    assert main(["--spec", str(spec_path), "--out", str(tmp_path / "o")]) == phase44_gate.EXIT_USAGE


# ---------- voice-entry traces (quick 261129-lgr: the reranked list is in voice_rank_candidates, candidates stays [])


def _voice_scored(**kw) -> RunOutput:
    """A voice-entry run: the rerank scores sit in voice_rank_candidates and candidates is empty, as the eval route writes them."""
    plain = _scored(**kw)
    traces = []
    for trace in plain.traces:
        raw = trace.model_dump(mode="json")
        raw["voice_rank_candidates"], raw["candidates"] = raw["candidates"], []
        traces.append(RagTrace.model_validate(raw))
    return RunOutput(report=plain.report, traces=traces, golden=plain.golden)


def test_the_idf_gate_reads_voice_rank_candidates_and_the_shared_reader_is_unchanged(tmp_path):
    world = tmp_path / "w"
    spec_path = _world(
        world,
        **{"voice-pool-classic": _voice_scored(scores=ZERO_SCORES), "voice-pool-lucene": _voice_scored(scores={"en-general-001": [0.0, 0.0]})},
    )
    assert phase44_gate.read_trace_scores(world / HARNESS_DIR / "voice-pool-classic", "voice-pool-classic") == {item: {} for item in ITEMS}
    result = run_local_idf_gates(spec_path, tmp_path / "out", command_runner=lambda argv: 0, reuse=world, check_registration=False)
    zero = next(g for g in result.gates if g.name == "all_zero")
    assert zero.passed is True, zero.offenders
    assert zero.numbers["voice-pool-classic.items_scored"] == 4 and zero.numbers["voice-pool-classic.all_zero"] == 2
    assert zero.numbers["voice-pool-lucene.all_zero"] == 1
