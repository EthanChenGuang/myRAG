"""Plan 08.1-34 (G34-4): the lexical_df_cutoff spec model validates the registered spec unchanged and refuses inconsistent ones.
The registered spec lives on the phase branch; RAG_DF_CUTOFF_SPEC points at a copy of it (read with git show), else a local copy of
its shape is checked. Neutral text only."""

import copy
import json
import os
from pathlib import Path

import pytest
from pydantic import ValidationError

from rag_eval.phase44_gate import DfCutoffGateSpec, df_cutoff_env, is_df_cutoff_spec

V2 = "eval/config/runs/v2-default.json"


def _spec() -> dict:
    registered = os.environ.get("RAG_DF_CUTOFF_SPEC")
    if registered:
        return json.loads(Path(registered).read_text(encoding="utf-8"))
    runs = []
    for mode in ("prechunked", "ingest"):
        runs += [
            {"name": f"default-{mode}", "base": None, "fixture_mode": mode, "cutoff": "absent", "share": None},
            {"name": f"lex-absent-{mode}", "base": V2, "fixture_mode": mode, "cutoff": "absent", "share": None},
            {"name": f"lex-off-{mode}", "base": V2, "fixture_mode": mode, "cutoff": "off", "share": None},
        ]
        runs += [{"name": f"lex-on-{s}-{mode}", "base": V2, "fixture_mode": mode, "cutoff": "on", "share": f"0.{s[1:]}"} for s in ("010", "020", "030")]
    return {
        "schema_version": 1,
        "phase": "08.1",
        "plan": "08.1-34",
        "variant": "lexical_df_cutoff",
        "noise": "eval/config/noise.json",
        "no_slice_drop_rule": {"version": 2, "min_gate_n": 10},
        "budgets": "eval/config/latency-budgets.json",
        "baselines": {"prechunked": "eval/baselines/fixture-baseline.json", "ingest": "eval/baselines/fixture-ingest-baseline.json"},
        "lexical_env": {"RAG_LEXICAL_SEARCH": "true"},
        "off_env": {"RAG_LEXICAL_DF_CUTOFF": "off"},
        "on_env": {"RAG_LEXICAL_DF_CUTOFF": "on", "RAG_LEXICAL_DF_CUTOFF_KEEP": "2", "RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS": "0"},
        "share_key": "RAG_LEXICAL_DF_CUTOFF_SHARE",
        "shares": {"main": "0.20", "report_only": ["0.10", "0.30"]},
        "runs": runs,
        "gates": {
            "off_identity": {
                "rule": "G34-4",
                "description": "off identity",
                "baseline_runs": [{"run": "default-prechunked", "baseline": "prechunked"}, {"run": "default-ingest", "baseline": "ingest"}],
                "off_pairs": [{"run": "lex-off-prechunked", "reference": "lex-absent-prechunked"}, {"run": "lex-off-ingest", "reference": "lex-absent-ingest"}],
            },
            "wiring": {
                "rule": "G34-4",
                "description": "wiring",
                "main_runs": [{"run": "lex-on-020-prechunked", "mode": "prechunked"}, {"run": "lex-on-020-ingest", "mode": "ingest"}],
                "dropped_code": "lexical_common_terms_dropped",
                "failing_codes": ["lexical_common_terms_unavailable", "lexical_common_terms_small_corpus"],
            },
            "paired_report_only": {
                "rule": "G34-4",
                "description": "report only",
                "pairs": [{"run": f"lex-on-{s}-{m}", "reference": f"lex-off-{m}"} for m in ("prechunked", "ingest") for s in ("010", "020", "030")],
            },
        },
        "readings": "wiring proof only (no verdict)",
    }


def test_the_registered_spec_validates_unchanged(tmp_path: Path) -> None:
    raw = _spec()
    spec = DfCutoffGateSpec.model_validate(raw)
    assert len(spec.runs) == 12
    path = tmp_path / "spec.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    assert is_df_cutoff_spec(path)


def test_the_env_of_each_run_kind() -> None:
    spec = DfCutoffGateSpec.model_validate(_spec())
    by = {run.name: run for run in spec.runs}
    assert df_cutoff_env(spec, by["default-ingest"]) == {}
    assert df_cutoff_env(spec, by["lex-absent-ingest"]) == {"RAG_LEXICAL_SEARCH": "true"}
    assert df_cutoff_env(spec, by["lex-off-ingest"]) == {"RAG_LEXICAL_SEARCH": "true", "RAG_LEXICAL_DF_CUTOFF": "off"}
    assert df_cutoff_env(spec, by["lex-on-030-ingest"]) == {
        "RAG_LEXICAL_SEARCH": "true",
        "RAG_LEXICAL_DF_CUTOFF": "on",
        "RAG_LEXICAL_DF_CUTOFF_KEEP": "2",
        "RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS": "0",
        "RAG_LEXICAL_DF_CUTOFF_SHARE": "0.30",
    }


def _mutated(change) -> dict:
    raw = copy.deepcopy(_spec())
    change(raw)
    return raw


@pytest.mark.parametrize(
    "change",
    [
        lambda r: r["off_env"].update({"RAG_LEXICAL_SEARCH": "false"}),
        lambda r: r["on_env"].update({"RAG_RERANKER": "none"}),
        lambda r: r["lexical_env"].update({"RAG_LEXICAL_DF_CUTOFF": "on"}),
        lambda r: r["runs"][2].update({"base": "eval/config/runs/q62-voice-no-translate.json"}),
        lambda r: r["runs"][2].update({"fixture_mode": "ingest"}),
        lambda r: r["runs"][3].update({"share": "0.50"}),
        lambda r: r["runs"][0].update({"cutoff": "off"}),
        lambda r: r["gates"]["wiring"]["main_runs"][0].update({"run": "lex-on-010-prechunked"}),
        lambda r: r["gates"]["off_identity"]["off_pairs"][0].update({"reference": "lex-on-010-prechunked"}),
        lambda r: r.update({"readings": "verdict"}),
    ],
)
def test_an_inconsistent_spec_is_refused(change) -> None:
    with pytest.raises(ValidationError):
        DfCutoffGateSpec.model_validate(_mutated(change))
