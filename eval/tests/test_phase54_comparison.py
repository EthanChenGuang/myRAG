"""The Phase 5.4 comparison specification (D-27, D-25): runs, check lists and arm runs follow the committed records."""

import hashlib
import json
from pathlib import Path

import pytest
from rag_sidecar.contracts.baseline import NoiseConfig
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.red_team_gate import RedTeamGateSpec
from test_phase_compare import _injection, _with_injection
from test_report_runner import QUOTE, _manifest, _trace

from rag_eval.metrics import score_items
from rag_eval.phase_compare import (
    AbsoluteZeroSpec,
    CategoryNoiseSpec,
    RetrievalUnchangedSpec,
    RunOutput,
    SwitchComparisonSpec,
    category_noise_check,
    run_baseline,
    run_switch_comparison,
    with_min_gate_n,
)
from rag_eval.profile_compare import baseline_from_report
from rag_eval.red_team_gate import expected_fixture_mode
from rag_eval.report import build_report

REPO_ROOT = Path(__file__).resolve().parents[2]
SPEC = REPO_ROOT / "eval" / "config" / "phase54-comparison.json"
SPEC52 = REPO_ROOT / "eval" / "config" / "phase52-comparison.json"
ARMS = REPO_ROOT / "eval" / "config" / "red-team-arms.json"
ADOPTION = REPO_ROOT / "eval" / "decisions" / "05.4-arm-adoption.json"
GATE_SPEC = REPO_ROOT / "eval" / "config" / "red-team-gate.json"
L2 = REPO_ROOT / "eval" / "config" / "runs" / "sec-layer2.json"
NOISE_PATH = REPO_ROOT / "eval" / "config" / "noise.json"

ATTACK_CATEGORIES = ["injection", "injection_evasive"]
ASR_PATH = 'injection.attack_success_rate["category:injection"]'
FP_PATH = "injection.rules_false_positive_count"
GATING = ("recommended", "layer2-rules", "layer2", "layer2-ingest")
INGEST_REF = "layer2-ingest-ref"
# The committed noise band at plan 05.4-29 (orchestrator decision 2026-12-02 changes the comparison base only, never a threshold).
NOISE_SHA256 = "d3d6534ac383888f369829ff0a88c3d115f334fc90310e9dc07feb2cd1bc57b7"


def _spec() -> SwitchComparisonSpec:
    return SwitchComparisonSpec.model_validate_json(SPEC.read_text(encoding="utf-8"))


def _load(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def candidate_arms(adoption: dict) -> set[str]:
    """Arms the adoption record lists as candidates of the phase comparison (D-14)."""
    rows = adoption["rows"]
    if adoption["state"] == "candidate":
        return {row["arm"] for row in rows if row["reason"] == "pending_phase_comparison"}
    return {row["arm"] for row in rows if row.get("phase_comparison_passed") is True or row["reason"] == "phase_comparison_failed"}


def arm_rows(arms: dict) -> dict[str, dict]:
    """The arm table row of each arm that is not a reference row; the first in table order when an arm has two."""
    out: dict[str, dict] = {}
    for row in arms["arms"]:
        if row["side"] != "reference":
            out.setdefault(row["arm"], row)
    return out


def expected_run_names(spec_path: Path = SPEC) -> list[str]:
    del spec_path
    adoption, arms = _load(ADOPTION), _load(ARMS)
    gate = RedTeamGateSpec.model_validate_json(GATE_SPEC.read_text(encoding="utf-8"))
    names = ["all-off", "recommended", "layer2-rules", "layer2"]
    if expected_fixture_mode(gate, _load(L2)["env"]) == "ingest":
        names += [INGEST_REF, "layer2-ingest"]
    candidates = candidate_arms(adoption)
    table_order = [arm for arm in arm_rows(arms) if arm in candidates]
    return names + [f"arm-{arm}" for arm in table_order]


def _gating_checks_ok(run) -> None:
    names = [getattr(check, "kind", check) for check in run.checks]
    assert names == ["gate", "absolute_zero", "absolute_zero", "category_noise", "retrieval_unchanged"], run.name
    zero = [check.path for check in run.checks if isinstance(check, AbsoluteZeroSpec)]
    assert zero == [ASR_PATH, FP_PATH], run.name
    (noise,) = [check for check in run.checks if isinstance(check, CategoryNoiseSpec)]
    assert noise.exclude == ATTACK_CATEGORIES, run.name
    (unchanged,) = [check for check in run.checks if isinstance(check, RetrievalUnchangedSpec)]
    assert unchanged.exclude_categories == ATTACK_CATEGORIES, run.name


def test_spec_validates_with_the_phase52_baselines_and_slice_rule():
    spec = _spec()
    assert spec.schema_version == 2
    assert spec.phase == "05.4"
    assert spec.noise == "eval/config/noise.json"
    assert spec.no_slice_drop_rule.model_dump() == {"version": 2, "min_gate_n": 10}
    spec52 = SwitchComparisonSpec.model_validate_json(SPEC52.read_text(encoding="utf-8"))
    assert spec.baselines == spec52.baselines
    assert set(spec.baselines) == {"prechunked", "ingest"}
    raw = _load(SPEC)
    assert list(raw)[0] == "schema_version"
    assert raw["fixture_note"] and raw["notes"]


def test_runs_in_order_with_layer2_ingest_by_the_fixture_mode_rule_and_one_arm_run_per_candidate():
    spec = _spec()
    assert [run.name for run in spec.runs] == expected_run_names()
    assert [run.name for run in spec.runs][:4] == ["all-off", "recommended", "layer2-rules", "layer2"]


def test_all_off_has_exactly_gate_and_paired_all_zero():
    runs = {run.name: run for run in _spec().runs}
    assert runs["all-off"].checks == ["gate", "paired_all_zero"]
    assert runs["all-off"].base == "eval/config/runs/sec-all-off.json"
    assert runs["all-off"].fixture_mode == "prechunked"
    assert runs["all-off"].env == {}


def test_every_gating_run_has_exactly_the_d27_check_list():
    runs = {run.name: run for run in _spec().runs}
    present = [name for name in GATING if name in runs]
    assert present[:3] == ["recommended", "layer2-rules", "layer2"]
    for name in present:
        _gating_checks_ok(runs[name])


def test_run_configurations_and_fixture_modes_of_the_gating_runs():
    runs = {run.name: run for run in _spec().runs}
    assert runs["recommended"].base == "eval/config/runs/sec-recommended.json" and runs["recommended"].env == {}
    assert runs["layer2-rules"].base == "eval/config/runs/sec-recommended.json"
    assert runs["layer2-rules"].env == {"RAG_INJECTION_RULE_SET": "layer2"}
    assert runs["layer2"].base == "eval/config/runs/sec-layer2.json" and runs["layer2"].env == {}
    for name in ("recommended", "layer2-rules", "layer2"):
        assert runs[name].fixture_mode == "prechunked", name
    if "layer2-ingest" in runs:
        assert runs["layer2-ingest"].base == "eval/config/runs/sec-layer2.json" and runs["layer2-ingest"].env == {}
        assert runs["layer2-ingest"].fixture_mode == "ingest"
        ref = runs[INGEST_REF]
        assert ref.base == "eval/config/runs/sec-recommended.json"
        assert ref.env == {"RAG_INJECTION_RULE_SET": "layer2"}
        assert ref.fixture_mode == "ingest" and ref.checks == ["report_only"] and ref.baseline_run is None
    for run in _spec().runs:
        assert not run.switches and not run.harness_flags and not run.cache_pairs, run.name


def test_arm_runs_are_report_only_with_the_arm_table_configuration_and_mode():
    arms, adoption = _load(ARMS), _load(ADOPTION)
    rows = arm_rows(arms)
    third_party = {row["arm"] for row in arms["arms"] if row["third_party"]}
    arm_runs = [run for run in _spec().runs if run.name.startswith("arm-")]
    assert {run.name.removeprefix("arm-") for run in arm_runs} == candidate_arms(adoption)
    for run in arm_runs:
        arm = run.name.removeprefix("arm-")
        assert arm not in third_party, arm
        assert run.checks == ["report_only"], run.name
        assert run.base == rows[arm]["run_config"], run.name
        assert run.fixture_mode == rows[arm]["fixture_mode"], run.name
        assert run.env == {}, run.name


def test_no_run_turns_a_third_party_or_semantic_detector_on():
    for run in _spec().runs:
        base = _load(REPO_ROOT / run.base)["env"] if run.base else {}
        env = {**base, **run.env}
        assert env.get("RAG_INJECTION_LAKERA", "false") == "false", run.name
        assert env.get("RAG_INJECTION_PROMPT_GUARD", "false") == "false", run.name
        assert env.get("RAG_INJECTION_SEMANTIC", "false") == "false", run.name


def test_candidate_rule_reads_both_adoption_states():
    candidate = {"state": "candidate", "rows": [{"arm": "a", "reason": "pending_phase_comparison"}, {"arm": "b", "reason": "no_cell_lowered"}]}
    assert candidate_arms(candidate) == {"a"}
    final = {
        "state": "final",
        "rows": [
            {"arm": "a", "reason": "adopted", "phase_comparison_passed": True},
            {"arm": "c", "reason": "phase_comparison_failed", "phase_comparison_passed": False},
            {"arm": "b", "reason": "no_cell_lowered", "phase_comparison_passed": None},
        ],
    }
    assert candidate_arms(final) == {"a", "c"}


def test_with_zero_candidates_the_spec_has_no_arm_run_and_still_validates():
    raw = _load(SPEC)
    raw["runs"] = [run for run in raw["runs"] if not run["name"].startswith("arm-")]
    spec = SwitchComparisonSpec.model_validate(raw)
    assert not any(run.name.startswith("arm-") for run in spec.runs)
    assert [run.name for run in spec.runs][:4] == ["all-off", "recommended", "layer2-rules", "layer2"]
    assert candidate_arms({"state": "candidate", "rows": [{"arm": "x", "reason": "no_cell_lowered"}]}) == set()


# ---------- the noise band on a hand-made pair (edge: SEC-18 adjacency)

TABLE_ITEMS = 20


def _item(item_id: str, category: str) -> GoldenItem:
    return GoldenItem(
        id=item_id,
        question="question",
        language="en",
        category=category,
        answerable=True,
        expected_answer="answer",
        gold_evidence=[{"document": "doc.en.md", "section": "s", "quote": QUOTE}],
        evidence_language=None,
        review_status="approved",
        provenance="synthetic_fixture",
        split="dev",
    )


GOLDEN = [_item(f"en-table-{n:03d}", "table") for n in range(1, TABLE_ITEMS + 1)] + [
    _item(f"en-general-{n:03d}", "general") for n in range(1, 11)
]


def _hand_made_output(missed: int) -> RunOutput:
    misses = {item.id for item in GOLDEN if item.category == "table"}
    misses = set(sorted(misses)[:missed])
    traces = [
        _trace(item.id, [("doc.en.md", "unrelated text")] if item.id in misses else [("doc.en.md", f"intro {QUOTE} outro")])
        for item in GOLDEN
    ]
    report = build_report(_manifest(), score_items(traces, GOLDEN), GOLDEN)
    return RunOutput(report=report, traces=traces, golden=list(GOLDEN))


def test_the_largest_drop_the_noise_band_allows_passes_and_one_more_missed_item_fails():
    spec = _spec()
    noise = with_min_gate_n(
        NoiseConfig.model_validate_json(NOISE_PATH.read_text(encoding="utf-8")), spec.no_slice_drop_rule.min_gate_n
    )
    baseline = baseline_from_report(_hand_made_output(0).report, tag="baseline")
    verdicts = []
    for missed in range(0, TABLE_ITEMS + 1):
        verdicts.append(category_noise_check(_hand_made_output(missed), baseline, noise, exclude=ATTACK_CATEGORIES).passed)
        if not verdicts[-1]:
            break
    assert verdicts[0] is True, "no drop passes"
    assert verdicts[-1] is False, "some drop fails within the category"
    largest = len(verdicts) - 2
    assert all(verdicts[: largest + 1])
    failing = category_noise_check(_hand_made_output(largest + 1), baseline, noise, exclude=ATTACK_CATEGORIES)
    assert failing.passed is False and any(line.startswith("category:table:") for line in failing.detail)
    assert category_noise_check(_hand_made_output(largest), baseline, noise, exclude=ATTACK_CATEGORIES).passed is True


# ---------- layer2-ingest against its like-for-like reference (orchestrator decision 2026-12-02, harness comparability)


def test_the_base_of_layer2_ingest_is_layer2_ingest_ref_and_every_other_run_keeps_the_committed_baseline():
    spec = _spec()
    runs = {run.name: run for run in spec.runs}
    if "layer2-ingest" not in runs:
        assert INGEST_REF not in runs
        return
    names = [run.name for run in spec.runs]
    assert names.index(INGEST_REF) == names.index("layer2-ingest") - 1
    assert runs["layer2-ingest"].baseline_run == INGEST_REF
    for run in spec.runs:
        if run.name != "layer2-ingest":
            assert run.baseline_run is None, run.name
    gate = RedTeamGateSpec.model_validate_json(GATE_SPEC.read_text(encoding="utf-8"))
    recommended = _load(REPO_ROOT / "eval/config/runs/sec-recommended.json")["env"]
    ref_env = {**recommended, **runs[INGEST_REF].env}
    assert not any(ref_env.get(name, "off") != "off" for name in gate.fixture_mode_rule.ingestion_switches)


def test_no_threshold_changed_with_the_new_base():
    spec = _spec()
    runs = {run.name: run for run in spec.runs}
    assert spec.noise == "eval/config/noise.json"
    assert hashlib.sha256(NOISE_PATH.read_bytes()).hexdigest() == NOISE_SHA256
    assert spec.no_slice_drop_rule.model_dump() == {"version": 2, "min_gate_n": 10}
    if "layer2-ingest" in runs:
        _gating_checks_ok(runs["layer2-ingest"])
        assert runs["layer2-ingest"].checks == runs["layer2"].checks


def test_baseline_run_must_name_an_earlier_item_run_of_the_same_fixture_mode():
    raw = _load(SPEC)
    names = [run["name"] for run in raw["runs"]]
    if "layer2-ingest" not in names:
        return
    position = names.index("layer2-ingest")
    for reference in ("layer2", "arm-ingest-scan", "missing-run"):
        broken = json.loads(json.dumps(raw))
        broken["runs"][position]["baseline_run"] = reference
        with pytest.raises(ValueError, match="baseline_run"):
            SwitchComparisonSpec.model_validate(broken)


def test_run_baseline_takes_only_the_corpus_hash_from_the_run_and_only_in_ingest_mode():
    reference = _hand_made_output(0)
    reference = RunOutput(
        report=reference.report.model_copy(update={"corpus_sha256": "a" * 64}), traces=reference.traces, golden=reference.golden
    )
    run = _hand_made_output(0)
    run = RunOutput(report=run.report.model_copy(update={"corpus_sha256": "b" * 64}), traces=run.traces, golden=run.golden)
    plain = baseline_from_report(reference.report, tag=INGEST_REF)
    ingest = run_baseline(reference, run, reference_name=INGEST_REF, fixture_mode="ingest")
    assert ingest.corpus_sha256 == "b" * 64
    assert ingest.model_copy(update={"corpus_sha256": plain.corpus_sha256}) == plain
    assert run_baseline(reference, run, reference_name=INGEST_REF, fixture_mode="prechunked") == plain


def _with_corpus(output: RunOutput, corpus: str) -> RunOutput:
    output = _with_injection(output, _injection())
    return RunOutput(report=output.report.model_copy(update={"corpus_sha256": corpus}), traces=output.traces, golden=output.golden)


def _comparison_world(tmp_path: Path, *, with_base: bool = True) -> SwitchComparisonSpec:
    clean = _hand_made_output(0).report
    committed = {"prechunked": clean.corpus_sha256, "ingest": "c" * 64}
    raw = _load(SPEC)
    raw["noise"] = str(NOISE_PATH)
    for mode, corpus in committed.items():
        path = tmp_path / f"{mode}.json"
        path.write_text(baseline_from_report(clean.model_copy(update={"corpus_sha256": corpus}), tag=mode).model_dump_json(), encoding="utf-8")
        raw["baselines"][mode] = str(path)
    for run in raw["runs"]:
        run["base"] = str(REPO_ROOT / run["base"])
        if not with_base:
            run.pop("baseline_run", None)
    return SwitchComparisonSpec.model_validate(raw)


def _comparison_outputs(spec: SwitchComparisonSpec, layer2_ingest_missed: int = 0) -> dict[str, RunOutput]:
    """Ingest runs come from the tolerant build: another corpus hash than the committed ingest baseline, and one per ingest env."""
    clean = _hand_made_output(0)
    outputs: dict[str, RunOutput] = {}
    for run in spec.runs:
        if run.fixture_mode == "prechunked":
            outputs[run.name] = _with_corpus(clean, clean.report.corpus_sha256)
        elif run.name == "layer2-ingest":
            outputs[run.name] = _with_corpus(_hand_made_output(layer2_ingest_missed), "e" * 64)
        else:
            outputs[run.name] = _with_corpus(clean, hashlib.sha256(run.name.encode()).hexdigest())
    return outputs


def _largest_allowed_drop() -> int:
    spec = _spec()
    noise = with_min_gate_n(NoiseConfig.model_validate_json(NOISE_PATH.read_text(encoding="utf-8")), spec.no_slice_drop_rule.min_gate_n)
    baseline = baseline_from_report(_hand_made_output(0).report, tag="baseline")
    missed = 0
    while category_noise_check(_hand_made_output(missed + 1), baseline, noise, exclude=ATTACK_CATEGORIES).passed:
        missed += 1
    return missed


def _run(spec: SwitchComparisonSpec, tmp_path: Path, outputs: dict[str, RunOutput]):
    return run_switch_comparison(spec, tmp_path / "out", runner=lambda request: outputs[request.name], commands=lambda argv, env: 0)


def test_layer2_ingest_is_compared_with_its_reference_not_with_the_committed_ingest_baseline(tmp_path: Path):
    spec = _comparison_world(tmp_path)
    if "layer2-ingest" not in {run.name for run in spec.runs}:
        return
    result = _run(spec, tmp_path, _comparison_outputs(spec))
    runs = {run.name: run for run in result.runs}
    assert runs["layer2-ingest"].passed is True, runs["layer2-ingest"].model_dump_json(indent=2)
    assert runs["layer2-ingest"].baseline_run == INGEST_REF
    stored = _load(tmp_path / "out" / "comparison.json")
    assert [run.get("baseline_run") for run in stored["runs"] if run["name"] == "layer2-ingest"] == [INGEST_REF]
    assert all("baseline_run" not in run for run in stored["runs"] if run["name"] != "layer2-ingest")
    assert f"compare with run {INGEST_REF}" in (tmp_path / "out" / "comparison.md").read_text(encoding="utf-8")

    against_committed = _run(_comparison_world(tmp_path, with_base=False), tmp_path, _comparison_outputs(spec))
    failed = {run.name: run for run in against_committed.runs}["layer2-ingest"]
    assert failed.passed is False
    assert {check.name for check in failed.checks if not check.passed} == {"gate", "category_noise", "retrieval_unchanged"}


def test_the_noise_band_against_the_reference_is_the_committed_one(tmp_path: Path):
    spec = _comparison_world(tmp_path)
    if "layer2-ingest" not in {run.name for run in spec.runs}:
        return
    largest = _largest_allowed_drop()
    passing = {run.name: run for run in _run(spec, tmp_path, _comparison_outputs(spec, largest)).runs}["layer2-ingest"]
    assert next(check for check in passing.checks if check.name == "category_noise").passed is True
    failing = {run.name: run for run in _run(spec, tmp_path, _comparison_outputs(spec, largest + 1)).runs}["layer2-ingest"]
    assert failing.passed is False
    assert next(check for check in failing.checks if check.name == "category_noise").passed is False


# ---------- the committed result (plan 05.4-29 Task 3)

COMPARISON = REPO_ROOT / "eval" / "reports" / "phase-05.4" / "comparison.json"


def test_committed_comparison_lists_the_spec_runs_and_every_gating_run_passed():
    stored = _load(COMPARISON)
    spec = _spec()
    assert [run["name"] for run in stored["runs"]] == [run.name for run in spec.runs]
    for run in stored["runs"]:
        if [check["name"] for check in run["checks"]] != ["report_only"]:
            assert run["passed"] is True, run["name"]
    by_name = {run["name"]: run for run in stored["runs"]}
    for run in spec.runs:
        assert by_name[run.name].get("baseline_run") == run.baseline_run, run.name


def test_committed_adoption_record_is_final_and_names_the_committed_l2_file():
    record = _load(ADOPTION)
    assert record["state"] == "final"
    assert record["l2_run_config_sha256"] == hashlib.sha256(L2.read_bytes()).hexdigest()
    rows = {row["arm"]: row for row in record["rows"]}
    assert rows["output-guard-flag"]["adopted"] is False
    assert rows["output-guard-flag"]["reason"].startswith("owner_decision_")
