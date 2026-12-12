"""Plan 08.1-34 (G34-4): the lexical_df_cutoff gate on synthetic runs (no real run is read). Neutral text only."""

import json
import sys
from pathlib import Path

from rag_sidecar.contracts.eval_run import RagTrace

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_phase44_df_cutoff_spec import _spec
from test_phase44_gate import GOLDEN, _output

from rag_eval.phase44_gate import cutoff_outcomes, run_df_cutoff_gates, run_pair_differences
from rag_eval.phase_compare import RunOutput
from rag_eval.profile_compare import baseline_from_report


def _with_counts(output: RunOutput, counts: dict[str, float] | None, *, hash_: str | None = None) -> RunOutput:
    traces = []
    for trace in output.traces:
        update: dict = {}
        if counts is not None:
            update["stage_counts"] = {**trace.stage_counts, "search": dict(counts)}
        if hash_ is not None:
            update["retrieval_config_hash"] = hash_
        traces.append(RagTrace.model_validate({**trace.model_dump(mode="json"), **update}))
    return RunOutput(report=output.report, traces=traces, golden=output.golden)


DROPPED = {"common_terms_tokens_seen": 3, "common_terms_tokens_dropped": 1, "common_terms_request_dropped": 1}
KEPT = {"common_terms_tokens_seen": 3, "common_terms_tokens_dropped": 0, "common_terms_request_kept": 1}
UNAVAILABLE = {"common_terms_tokens_seen": 3, "common_terms_tokens_dropped": 0, "common_terms_request_unavailable": 1}


def _setup(tmp_path: Path, on_counts=DROPPED, off_hash="h-off", absent_hash="h-off", off_output=None):
    base = _output()
    for kind in ("prechunked", "ingest"):
        (tmp_path / f"baseline-{kind}.json").write_text(json.dumps(baseline_from_report(base.report, tag=kind).model_dump(mode="json")), encoding="utf-8")
    raw = _spec()
    raw["baselines"] = {kind: str(tmp_path / f"baseline-{kind}.json") for kind in ("prechunked", "ingest")}
    spec = tmp_path / "spec.json"
    spec.write_text(json.dumps(raw), encoding="utf-8")

    def runner(request):
        name = request.name
        if name.startswith("default-"):
            return base
        if name.startswith("lex-absent-"):
            return _with_counts(base, None, hash_=absent_hash)
        if name.startswith("lex-off-"):
            return _with_counts(off_output or base, None, hash_=off_hash)
        return _with_counts(base, on_counts, hash_="h-on")

    return spec, runner


def test_pass_when_off_equals_and_the_main_runs_drop(tmp_path: Path) -> None:
    spec, runner = _setup(tmp_path)
    result = run_df_cutoff_gates(spec, tmp_path / "out", runner, check_registration=False)
    assert result.passed, [g.offenders for g in result.gates]
    wiring = next(g for g in result.gates if g.name == "wiring")
    assert wiring.numbers["prechunked_dropped"] == len(GOLDEN) and wiring.numbers["unavailable"] == 0
    assert (tmp_path / "out" / "gate.json").is_file() and (tmp_path / "out" / "gate.md").is_file()


def test_identity_fails_on_a_hash_or_metric_difference(tmp_path: Path) -> None:
    spec, runner = _setup(tmp_path, off_hash="h-other")
    result = run_df_cutoff_gates(spec, tmp_path / "out", runner, check_registration=False)
    assert not next(g for g in result.gates if g.name == "off_identity").passed
    spec, runner = _setup(tmp_path, off_output=_output(misses=(GOLDEN[0].id,)))
    result = run_df_cutoff_gates(spec, tmp_path / "out2", runner, check_registration=False)
    assert not next(g for g in result.gates if g.name == "off_identity").passed


def test_wiring_fails_without_a_drop_or_with_an_unavailable_request(tmp_path: Path) -> None:
    for counts in (KEPT, UNAVAILABLE):
        spec, runner = _setup(tmp_path, on_counts=counts)
        result = run_df_cutoff_gates(spec, tmp_path / "out", runner, check_registration=False)
        assert not next(g for g in result.gates if g.name == "wiring").passed


def test_outcomes_and_pair_differences_read_counts_only() -> None:
    out = _with_counts(_output(), DROPPED)
    counts = cutoff_outcomes(out)
    assert counts["dropped"] == len(GOLDEN) and counts["tokens_dropped"] == len(GOLDEN)
    assert run_pair_differences(_output(), _output()) == []
