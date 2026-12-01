"""Plan 04.4-25 (D-61, T-04.4-76, T-04.4-77): the lucene idf spec is pre-registered and pinned by hash, shares the bands, slice rule,
budgets, baselines, refusal metrics and characterization command of the 04.4-22 spec (pinned, not edited, not reused), and every
lucene arm has its classic pair."""

import hashlib
import json
from pathlib import Path

from rag_eval.phase44_gate import (
    LocalIdfGateSpec,
    check_local_idf_arms,
    is_local_idf_spec,
    is_local_stats_spec,
    local_idf_run_config,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
SPEC = REPO_ROOT / "eval" / "config" / "phase44-local-rerank-idf-comparison.json"
LOCAL_STATS = REPO_ROOT / "eval" / "config" / "phase44-local-rerank-stats-comparison.json"
SPEC_SHA256 = "7d6b59c2da5305507ccb9285bfef9397b4f7a6985af7416466be4aad33ab6b27"
LOCAL_STATS_SHA256 = "37054fc730f9a5a943a0c54841af356440cee8e8060f758f8e60450792fe6b2e"
VOICE_ENV = {"RAG_RERANKER": "auto", "COHERE_API_KEY": ""}


def _load(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def _spec() -> LocalIdfGateSpec:
    return LocalIdfGateSpec.model_validate_json(SPEC.read_text(encoding="utf-8"))


def test_both_specs_are_pinned():
    assert hashlib.sha256(SPEC.read_bytes()).hexdigest() == SPEC_SHA256
    assert hashlib.sha256(LOCAL_STATS.read_bytes()).hexdigest() == LOCAL_STATS_SHA256


def test_bands_slice_rule_budgets_baselines_and_refusal_metrics_equal_the_local_stats_spec():
    spec, local = _load(SPEC), _load(LOCAL_STATS)
    for key in ("noise", "no_slice_drop_rule", "budgets", "baselines"):
        assert spec[key] == local[key], key
    assert spec["no_slice_drop_rule"] == {"version": 2, "min_gate_n": 10}
    assert spec["baselines"] == {
        "prechunked": "eval/baselines/fixture-baseline.json",
        "ingest": "eval/baselines/fixture-ingest-baseline.json",
        "voice": "eval/baselines/fixture-voice-baseline.json",
    }
    assert not any("fixture-local-stats" in path for path in spec["baselines"].values())
    assert spec["gates"]["refusal"]["metrics"] == local["gates"]["refusal"]["metrics"]
    assert spec["commands"]["characterization"] == local["commands"]["characterization"]


def test_the_spec_validates_with_21_runs_and_nine_pairs():
    spec = _spec()
    assert spec.variant == "local_rerank_idf" and is_local_idf_spec(SPEC) and not is_local_stats_spec(SPEC)
    assert len(spec.runs) == 21
    by_name = {run.name: run for run in spec.runs}
    lucene = sorted(name for name, run in by_name.items() if run.idf == "lucene")
    assert len(lucene) == 9
    g = spec.gates
    for gate in (g.no_slice_drop, g.all_zero, g.refusal):
        assert sorted(pair.run for pair in gate.pairs) == lucene
        for pair in gate.pairs:
            assert pair.reference == pair.run.replace("-lucene-", "-classic-") and by_name[pair.reference].idf == "classic"
    assert sorted(entry.run for entry in g.latency.runs) == lucene
    for entry in g.latency.runs:
        assert entry.profiles == (["voice"] if entry.run.startswith("voice-") else ["chat", "embed"])
    assert g.all_zero.gated_classes == ["all_negative_idf", "mixed"]
    assert [(e.run, e.baseline) for e in g.off_identity.runs] == [("off-prechunked", "prechunked"), ("off-ingest", "ingest"), ("off-voice", "voice")]
    assert g.off_identity.commands == ["characterization"]
    assert [(line.run, line.reference, line.item_id) for line in spec.report_only_items] == [
        ("v2-default-tenant-lucene-ingest", "v2-default-tenant-classic-ingest", "en-scanned-001"),
        ("v2-bm25-tenant-lucene-ingest", "v2-bm25-tenant-classic-ingest", "en-scanned-001"),
    ]


def test_every_arm_serves_its_labels_and_the_voice_arms_carry_the_local_reranker_env():
    spec = _spec()
    configs = {run.name: local_idf_run_config(spec, run) for run in spec.runs}
    check_local_idf_arms(spec, configs)
    raw = {run["name"]: run for run in _load(SPEC)["runs"]}
    assert [raw[name].get("env") for name in ("voice-pool-classic-prechunked", "voice-pool-lucene-prechunked")] == [VOICE_ENV, VOICE_ENV]
    assert "env" not in raw["off-voice"]
    assert configs["voice-pool-lucene-prechunked"]["entry_profile"] == "voice"
    for name, config in configs.items():
        assert config["env"]["RAG_RERANK_LOCAL_IDF"] == ("lucene" if "-lucene-" in name else "classic"), name
        assert config["env"]["RAG_RERANK_LOCAL_STATS"] == ("tenant" if "-tenant-" in name else "pool"), name


def test_the_notes_hold_the_outcome_rule_the_registration_and_the_voice_query_statement():
    notes = _spec().notes
    assert any(note.startswith("Outcome rule, fixed in advance: every gate passes") for note in notes)
    assert any("neither edited nor reused" in note and LOCAL_STATS_SHA256 in note for note in notes)
    assert any("Voice classes are captured on the reranked query" in note for note in notes)
    assert any("no count of all-zero items under lucene exists" in note for note in notes)
