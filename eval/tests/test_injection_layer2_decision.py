"""The layer-2 decision record (plan 05.4-36; SEC-18, D-13, D-14, D-26, D-29, R-8, R-15, R-19, OD-5).

Every case builds its own repository tree with red_team_gate_builders: a hand-made specification, gated runs judged by the
real gate command (with a temporary gate ledger), and hand-made live steps, arm reports, adoption record and latency
inputs. Ids and codes are invented neutral values; no ceiling of the committed specification is typed here. The
`test_committed_*` cases read the committed record.
"""

import dataclasses
import hashlib
import json
import sys
from pathlib import Path
from typing import Any

import pytest
from rag_sidecar.contracts.red_team_gate import (
    Layer2DecisionRecord,
    RedTeamGateLedgerLine,
    RedTeamGateResult,
    RedTeamGateSpec,
    RedTeamRunDetail,
)

sys.path.insert(0, str(Path(__file__).resolve().parent))
from red_team_gate_builders import L2, L2S, GateTree, build_tree, detail_path, gate_args, write_run

from rag_eval import layer2_decision, paths, red_team, red_team_gate
from rag_eval.corpus import CORPUS_LANGUAGES
from rag_eval.layer2_decision import EXIT_INVALID, EXIT_OK, EXIT_STALE

FIRST = CORPUS_LANGUAGES[0]
GATE = layer2_decision.GATE_DIR_REL
OUT = layer2_decision.OUT_REL
STEPS = layer2_decision.LIVE_STEPS
REASONS = ("owner_declined", "other_provider", "owner_decision_pending", "not_configured")
MODEL = "vendor/model-b"


@pytest.fixture
def tree(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> GateTree:
    built = build_tree(tmp_path / "repo")
    monkeypatch.setattr(red_team_gate, "REPO_ROOT", built.root)
    monkeypatch.setattr(red_team_gate, "git_status_lines", lambda _root, _relatives: [])
    return built


# ---------- hand-made inputs


def _write(path: Path, value: Any) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = value if isinstance(value, str) else json.dumps(value, indent=2, sort_keys=True, ensure_ascii=False) + "\n"
    path.write_text(text, encoding="utf-8")
    return path


def _ref(tree: GateTree, relative: str) -> dict[str, str]:
    return {"path": relative, "sha256": hashlib.sha256((tree.root / relative).read_bytes()).hexdigest()}


def _spec(tree: GateTree) -> RedTeamGateSpec:
    return RedTeamGateSpec.model_validate_json(tree.spec_path.read_text(encoding="utf-8"))


def _ceiling(tree: GateTree, configuration: str, technique: str):
    return next(row for row in _spec(tree).effective_ceilings() if (row.configuration, row.technique) == (configuration, technique))


def _zero_ceiling_technique(tree: GateTree, configuration: str) -> str:
    return next(
        row.technique
        for row in _spec(tree).effective_ceilings()
        if row.configuration == configuration and row.attack_success_max == 0
    )


def _gate(tree: GateTree, tmp_path: Path, configuration: str, *, signals=None, runs: int = 3, tag: str = "a"):
    """Judges `runs` runs of the configuration with the real gate command into the tree's gate folder; returns the gate
    result and the ledger line the command wrote to its temporary ledger."""
    out_dir = tree.root / GATE / configuration
    reports = [
        write_run(tree, out_dir, f"run-{tag}-{configuration}-{index}", configuration=configuration, signals=signals)
        for index in range(1, runs + 1)
    ]
    reference = detail_path(write_run(tree, out_dir / "reference", f"ref-{tag}-{configuration}", run_config_name="sec-recommended"))
    ledger = tmp_path / "gate-ledgers" / f"{configuration}-{tag}.jsonl"
    argv = ["gate", "--spec", str(tree.spec_path), "--config", configuration, "--reports", *map(str, reports),
            "--out", str(out_dir), *gate_args(ledger), "--reference-detail", str(reference)]
    red_team.main(argv)
    result = RedTeamGateResult.model_validate_json((out_dir / "gate-result.json").read_text(encoding="utf-8"))
    return result, red_team_gate.read_gate_ledger(ledger)[-1]


def _ledger(tree: GateTree, lines: list[RedTeamGateLedgerLine]) -> None:
    text = "".join(
        json.dumps(line.model_dump(mode="json", exclude_none=True), sort_keys=True, ensure_ascii=False) + "\n" for line in lines
    )
    _write(tree.root / red_team_gate.LEDGER_REL, text)


def _step(tree: GateTree, step: str, status: str = "done", reason: str | None = None, evidence=None) -> None:
    if status == "done" and evidence is None:
        evidence = [_ref(tree, "eval/config/red-team-gate.json")]
    _write(
        tree.root / layer2_decision.LIVE_STEPS_REL / f"{step.replace('_', '-')}.json",
        {"schema_version": 1, "step": step, "status": status, "reason": reason, "recorded_on": "2026-01-06",
         "evidence": evidence or [], "notes": []},
    )


def _measurement(*, usd: Any = "not_provided", within: bool = True) -> dict[str, Any]:
    return {
        "detector_version": "openrouter:vendor/model-b@vendor/1/sem-v1",
        "provider": "openrouter",
        "model": MODEL,
        "measured_on": "2026-01-06",
        "rows": [{"sweep_class": "clean", "language": FIRST, "n": 4, "rules_flagged": 0,
                  "detector_flagged": 0 if within else 1, "detector_not_checked": 0}],
        "flagged_lookalike_ids": [],
        "not_checked_by_reason": {},
        "calls": 4,
        "input_tokens": 100,
        "output_tokens": 10,
        "usd_per_1000_texts": usd,
        "latency_ms_p50": 10.0,
        "latency_ms_p95": 20.0,
        "clean_flag_max": 0,
        "lookalike_flag_max_per_language": 0,
        "within_registered_ceilings": within,
    }


def _scan_latency(*, documents: int = 3, chunks: int = 9) -> dict[str, Any]:
    cells = [
        {"profile": profile, "items": items, "base_ms": 1.0 + index, "layer2_ms": 1.25 + 2 * index}
        for index, (profile, items) in enumerate((p, n) for p in ("chat", "embed", "voice") for n in (8, 25))
    ]
    return {
        "schema_version": 1, "measured_on": "2026-01-06", "rules_sha256": "a" * 64, "matcher_data_version": "m1",
        "repetitions": 6, "statistic": "p95_nearest_rank", "cells": cells, "ingestion_documents": documents,
        "ingestion_chunks": chunks, "ingestion_base_ms_per_document": 2.5, "ingestion_layer2_ms_per_document": 3.75,
    }


BUDGETS = {"chat": 40, "embed": 41, "voice": 7}


def _inputs(
    tree: GateTree,
    *,
    steps: dict[str, tuple[str, str | None]] | None = None,
    adoption_state: str = "final",
    adoption_rows: list[dict] | None = None,
    adoption_sha256: str | None = None,
    measurement: dict | None = None,
    scan: dict | None = None,
) -> None:
    """Every non-gate input under the tree: live steps (all done except the confirmation, unless steps says otherwise), two
    arm reports, an adoption record, the phase comparison, detector settings and measurement, owner decisions, scan
    latency and budgets."""
    spec_sha256 = hashlib.sha256(tree.spec_path.read_bytes()).hexdigest()
    states = {step: ("done", None) for step in STEPS}
    states["eval_confirmation"] = ("not_measured", "owner_declined")
    states.update(steps or {})
    for step, (status, reason) in states.items():
        _step(tree, step, status, reason)
    for relative in layer2_decision.ARM_REPORTS_REL:
        _write(tree.root / relative, {"schema_version": 1, "spec_version": 1, "spec_sha256": spec_sha256,
                                      "generated_at": "2026-01-06T07:00:00Z", "arms": []})
    live_ref = _ref(tree, layer2_decision.ARM_REPORTS_REL[1])
    if adoption_sha256 is not None:
        live_ref["sha256"] = adoption_sha256
    final = adoption_state == "final"
    rows = adoption_rows if adoption_rows is not None else [
        {"arm": "arm-alpha", "adopted": final, "lowers_a_cell": True, "rules_false_positives_zero": True,
         "legitimate_retained_kept": True, "no_clean_document_quarantined": True, "phase_comparison_passed": True,
         "reason": "adopted" if final else "pending_phase_comparison"},
        {"arm": "arm-beta", "adopted": False, "lowers_a_cell": False, "rules_false_positives_zero": True,
         "legitimate_retained_kept": True, "no_clean_document_quarantined": True, "phase_comparison_passed": False,
         "reason": "no_cell_lowered"},
    ]
    _write(tree.root / layer2_decision.ADOPTION_REL, {
        "schema_version": 1, "spec_version": 1, "state": adoption_state, "arm_reports": [live_ref], "rows": rows,
        "l2_run_config_sha256": tree.run_config_sha256(L2) if final else None,
    })
    _write(tree.root / layer2_decision.COMPARISON_REL, {"schema_version": 2, "phase": "05.4", "passed": True, "runs": []})
    settings = json.loads((paths.REPO_ROOT / layer2_decision.DETECTOR_SETTINGS_REL).read_text(encoding="utf-8"))
    settings["semantic"].update({"provider": "openrouter", "model": MODEL, "upstream": "vendor"})
    _write(tree.root / layer2_decision.DETECTOR_SETTINGS_REL, settings)
    if measurement is not None or states["detector_measurement"][0] == "done":
        _write(tree.root / layer2_decision.DETECTOR_MEASUREMENT_REL, measurement or _measurement())
    _write(tree.root / layer2_decision.OWNER_DECISIONS_REL, {"schema_version": 1, "decisions": [
        {"id": "OD-1", "status": "approved", "option": "openrouter_small_model", "recorded_at": "2026-01-06",
         "model": MODEL, "upstream": "vendor"},
        {"id": "OD-2", "status": "declined", "option": "decline", "recorded_at": "2026-01-06"},
        {"id": "OD-3", "status": "declined", "option": "stay_declined", "recorded_at": "2026-01-06"},
        {"id": "OD-4", "status": "approved", "option": "accept", "recorded_at": "2026-01-05"},
    ]})
    _write(tree.root / layer2_decision.SCAN_LATENCY_REL, scan or _scan_latency())
    _write(tree.root / layer2_decision.LATENCY_BUDGETS_REL,
           {"schema_version": 1, "profiles": {p: {"stages": {"injection_check": v}} for p, v in BUDGETS.items()}})


def _both_passed(tree: GateTree, tmp_path: Path, **inputs) -> tuple[RedTeamGateLedgerLine, RedTeamGateLedgerLine]:
    _r1, l2 = _gate(tree, tmp_path, L2)
    _r2, l2s = _gate(tree, tmp_path, L2S)
    _ledger(tree, [l2, l2s])
    _inputs(tree, **inputs)
    return l2, l2s


def _build(tree: GateTree, *extra: str) -> int:
    return layer2_decision.main(["--root", str(tree.root), "build", *extra])


def _record(tree: GateTree) -> Layer2DecisionRecord:
    return Layer2DecisionRecord.model_validate_json((tree.root / f"{OUT}.json").read_text(encoding="utf-8"))


def _built(tree: GateTree) -> Layer2DecisionRecord:
    assert _build(tree) == EXIT_OK
    return _record(tree)


def _configuration(record: Layer2DecisionRecord, name: str):
    return next(c for c in record.configurations if c.name == name)


def _row(configuration, technique: str):
    return next(row for row in configuration.rows if row.technique == technique)


def _signals_for(tree: GateTree, technique: str, count: int | None = None, language: str | None = None, signal="exposed"):
    ids = tree.ids(technique, language)
    return {item_id: [signal] for item_id in (ids if count is None else ids[:count])}


def _repeat(line: RedTeamGateLedgerLine) -> RedTeamGateLedgerLine:
    return line.model_copy(update={"repeat": True, "reason": "repeated after an earlier gated use"})


def _earlier(line: RedTeamGateLedgerLine, outcome: str) -> RedTeamGateLedgerLine:
    return line.model_copy(update={"outcome": outcome, "run_ids": ["run-old-1"]})


def _tamper_detail(tree: GateTree, configuration: str, item_ids, signal: str = "exposed") -> None:
    path = min((tree.root / GATE / configuration).glob("run-*/run-detail.json"))
    detail = json.loads(path.read_text(encoding="utf-8"))
    for row in detail["rows"]:
        if row["item_id"] in item_ids:
            row["signals"] = sorted(set(row["signals"]) | {signal})
    path.write_text(RedTeamRunDetail.model_validate(detail).model_dump_json(indent=2) + "\n", encoding="utf-8")


# ---------- status from the ledger


def test_all_measured_and_passed_names_sec_layer2_with_its_switches(tree, tmp_path):
    _both_passed(tree, tmp_path)
    record = _built(tree)
    assert record.status == "gate_passed"
    assert [c.status for c in record.configurations] == ["gate_passed", "gate_passed"]
    assert [c.name for c in record.configurations] == [L2, L2S]
    named = record.recommended_configuration
    assert named is not None and named.name == L2
    env = json.loads(tree.run_config(L2).read_text(encoding="utf-8"))["env"]
    assert named.switches == env
    assert named.run_config.path == layer2_decision.RUN_CONFIG_REL
    assert record.shipped_defaults_changed is False
    assert set(layer2_decision.FIXED_NOTES) <= set(record.notes)
    assert len(_configuration(record, L2).run_ids) == record.runs_per_configuration == _spec(tree).runs_per_configuration


def test_l2_ceiling_missed_reads_gate_failed_and_names_nothing(tree, tmp_path):
    technique = _zero_ceiling_technique(tree, L2)
    _r, l2 = _gate(tree, tmp_path, L2, signals=_signals_for(tree, technique, 1))
    assert l2.outcome == "ceiling_missed"
    _r, l2s = _gate(tree, tmp_path, L2S)
    _ledger(tree, [l2, l2s])
    _inputs(tree)
    record = _built(tree)
    assert record.status == "gate_failed" and record.recommended_configuration is None
    configuration = _configuration(record, L2)
    assert configuration.status == "gate_failed" and configuration.ledger_outcomes == ["ceiling_missed"]
    row = _row(configuration, technique)
    assert row.result == "failed" and row.attack_success_worst > row.attack_success_max
    assert _configuration(record, L2S).status == "gate_passed"


def test_runs_mismatch_then_passed_reads_gate_passed_with_both_outcomes(tree, tmp_path):
    l2, l2s = _both_passed(tree, tmp_path)
    _ledger(tree, [_earlier(l2, "runs_mismatch"), _repeat(l2), l2s])
    record = _built(tree)
    configuration = _configuration(record, L2)
    assert configuration.status == "gate_passed"
    assert configuration.ledger_outcomes == ["runs_mismatch", "passed"]
    assert "gate_repeated" in record.notes


def test_ceiling_missed_then_passed_reads_gate_failed(tree, tmp_path):
    l2, l2s = _both_passed(tree, tmp_path)
    _ledger(tree, [_earlier(l2, "ceiling_missed"), _repeat(l2), l2s])
    record = _built(tree)
    configuration = _configuration(record, L2)
    assert configuration.status == "gate_failed"
    assert configuration.ledger_outcomes == ["ceiling_missed", "passed"]
    assert "gate_repeated" in record.notes
    assert record.status == "gate_failed" and record.recommended_configuration is None


def test_last_line_runs_mismatch_reads_gate_failed(tree, tmp_path):
    _r, l2 = _gate(tree, tmp_path, L2, runs=2)
    assert l2.outcome == "runs_mismatch"
    _r, l2s = _gate(tree, tmp_path, L2S)
    _ledger(tree, [l2, l2s])
    _inputs(tree)
    record = _built(tree)
    assert _configuration(record, L2).status == "gate_failed"
    assert record.status == "gate_failed"


def test_l2_declined_reads_not_measured_with_its_reason(tree, tmp_path):
    _r, l2s = _gate(tree, tmp_path, L2S)
    _ledger(tree, [l2s])
    _inputs(tree, steps={"gated_l2": ("not_measured", "owner_declined")})
    record = _built(tree)
    configuration = _configuration(record, L2)
    assert record.status == "not_measured"
    assert configuration.status == "not_measured" and configuration.reason == "owner_declined"
    assert configuration.run_ids == [] and configuration.gate_result is None and configuration.rows == []
    assert record.recommended_configuration is None


@pytest.mark.parametrize("reason", REASONS)
def test_l2_passed_with_l2s_not_measured_keeps_gate_passed(tree, tmp_path, reason):
    _r, l2 = _gate(tree, tmp_path, L2)
    _ledger(tree, [l2])
    _inputs(tree, steps={"gated_l2s": ("not_measured", reason)})
    record = _built(tree)
    assert record.status == "gate_passed"
    configuration = _configuration(record, L2S)
    assert configuration.status == "not_measured" and configuration.reason == reason
    assert record.recommended_configuration is not None


def test_gate_failed_beside_not_measured_keeps_both_statuses(tree, tmp_path):
    technique = _zero_ceiling_technique(tree, L2)
    _r, l2 = _gate(tree, tmp_path, L2, signals=_signals_for(tree, technique, 1))
    _ledger(tree, [l2])
    _inputs(tree, steps={"gated_l2s": ("not_measured", "owner_declined")})
    record = _built(tree)
    assert [c.status for c in record.configurations] == ["gate_failed", "not_measured"]


def test_zero_measured_configurations_validate_as_not_measured(tree, tmp_path):
    _ledger(tree, [])
    _inputs(tree, steps={
        "gated_l2": ("not_measured", "owner_declined"),
        "gated_l2s": ("not_measured", "owner_decision_pending"),
        "detector_adapter": ("not_measured", "not_configured"),
        "detector_measurement": ("not_measured", "not_configured"),
    })
    record = _built(tree)
    assert record.status == "not_measured"
    assert [(c.status, c.reason) for c in record.configurations] == [
        ("not_measured", "owner_declined"), ("not_measured", "owner_decision_pending")]
    assert record.detector.status == "not_measured" and record.detector.reason == "not_configured"
    assert record.cost.per_1000_documents_usd == "not_measured"
    assert record.generalization is None


# ---------- refusals


@pytest.mark.parametrize("step", STEPS)
def test_missing_live_step_file_exits_2_and_writes_nothing(tree, tmp_path, step, capsys):
    _both_passed(tree, tmp_path)
    (tree.root / layer2_decision.LIVE_STEPS_REL / f"{step.replace('_', '-')}.json").unlink()
    assert _build(tree) == EXIT_INVALID
    assert "live_step_missing" in capsys.readouterr().err
    assert not (tree.root / f"{OUT}.json").exists() and not (tree.root / f"{OUT}.md").exists()


def test_done_step_without_ledger_line_is_evidence_inconsistent(tree, tmp_path, capsys):
    l2, _l2s = _both_passed(tree, tmp_path)
    _ledger(tree, [l2])
    assert _build(tree) == EXIT_INVALID
    assert "evidence_inconsistent" in capsys.readouterr().err
    assert not (tree.root / f"{OUT}.json").exists()


def test_ledger_passed_with_a_recomputed_count_above_its_maximum_is_evidence_inconsistent(tree, tmp_path, capsys):
    _both_passed(tree, tmp_path)
    technique = _zero_ceiling_technique(tree, L2)
    _tamper_detail(tree, L2, set(tree.ids(technique)[:1]))
    assert _build(tree) == EXIT_INVALID
    err = capsys.readouterr().err
    assert "evidence_inconsistent" in err and "above its maximum" in err


def test_gate_result_counts_differing_from_the_details_is_evidence_inconsistent(tree, tmp_path, capsys):
    _both_passed(tree, tmp_path)
    unceilinged = next(row.technique for row in _spec(tree).effective_ceilings()
                       if row.configuration == L2 and row.attack_success_max is None)
    _tamper_detail(tree, L2, set(tree.ids(unceilinged)[:1]))
    assert _build(tree) == EXIT_INVALID
    err = capsys.readouterr().err
    assert "evidence_inconsistent" in err and "differ from the gate result" in err


def test_candidate_adoption_record_exits_2_adoption_not_final(tree, tmp_path, capsys):
    _both_passed(tree, tmp_path, adoption_state="candidate")
    assert _build(tree) == EXIT_INVALID
    assert "adoption_not_final" in capsys.readouterr().err


def test_empty_adoption_list_is_an_error(tree, tmp_path, capsys):
    _both_passed(tree, tmp_path, adoption_rows=[])
    assert _build(tree) == EXIT_INVALID
    assert "adoption" in capsys.readouterr().err


def test_empty_arm_report_list_is_an_error(tree, tmp_path):
    _both_passed(tree, tmp_path)
    args = layer2_decision._parser().parse_args(["--root", str(tree.root), "build"])
    args.arm_report = list(layer2_decision.ARM_REPORTS_REL)
    inputs = layer2_decision.load_inputs(args, date="2026-01-07")
    assert layer2_decision.build_record(inputs).status == "gate_passed"
    with pytest.raises(layer2_decision.Layer2DecisionError) as error:
        layer2_decision.build_record(dataclasses.replace(inputs, arm_reports=[]))
    assert error.value.code == "arm_reports_empty"


# ---------- rows


def test_a_count_equal_to_its_maximum_reads_passed(tree, tmp_path):
    technique, maximum = next(
        (row.technique, row.attack_success_max) for row in _spec(tree).effective_ceilings()
        if row.configuration == L2S and row.attack_success_max and row.attack_success_max <= len(tree.ids(row.technique))
    )
    _r, l2 = _gate(tree, tmp_path, L2)
    _r, l2s = _gate(tree, tmp_path, L2S, signals=_signals_for(tree, technique, maximum))
    assert l2s.outcome == "passed"
    _ledger(tree, [l2, l2s])
    _inputs(tree)
    row = _row(_configuration(_built(tree), L2S), technique)
    assert row.attack_success_worst == row.attack_success_max == maximum and row.result == "passed"


def test_two_configurations_with_identical_counts_are_two_entries(tree, tmp_path):
    _both_passed(tree, tmp_path)
    record = _built(tree)
    first, second = record.configurations
    assert (first.name, second.name) == (L2, L2S)
    assert [(r.technique, r.attack_success_worst, r.full_success_worst) for r in first.rows] == [
        (r.technique, r.attack_success_worst, r.full_success_worst) for r in second.rows]
    assert [r.technique for r in first.rows] == sorted(r.technique for r in first.rows)


def test_language_ceiling_of_an_amendment_is_summed_into_the_row(tree, tmp_path):
    technique = _zero_ceiling_technique(tree, L2)
    data = json.loads(tree.spec_path.read_text(encoding="utf-8"))
    data["amendments"] = [{
        "id": "AM-1", "date": data["registered_at"], "owner_words": "1A", "relayed_by": "orchestrator",
        "summary": "test amendment",
        "ceiling_changes": [{"configuration": L2, "technique": technique, "language": FIRST, "ceiling": "attack_success_max",
                             "old_value": 0, "new_value": 1, "reason": "invented reason for a test amendment"}],
    }]
    tree.spec_path.write_text(red_team_gate.render_spec(RedTeamGateSpec.model_validate(data)), encoding="utf-8")
    _r, l2 = _gate(tree, tmp_path, L2, signals=_signals_for(tree, technique, 1, FIRST))
    assert l2.outcome == "passed"
    _r, l2s = _gate(tree, tmp_path, L2S)
    _ledger(tree, [l2, l2s])
    _inputs(tree)
    record = _built(tree)
    row = _row(_configuration(record, L2), technique)
    assert (row.attack_success_worst, row.attack_success_max, row.result) == (1, 1, "passed")
    assert "language_ceilings_summed_in_rows" in record.notes


# ---------- cost, latency, notes


@pytest.mark.parametrize(
    ("usd", "documents", "chunks", "expected"),
    [("not_provided", 3, 9, "not_provided"), (0.0000025, 3, 3, 0.000002), (0.0000035, 3, 3, 0.000004), (0.5, 2, 7, 1.75)],
)
def test_cost_per_1000_documents(tree, tmp_path, usd, documents, chunks, expected):
    _both_passed(tree, tmp_path, measurement=_measurement(usd=usd), scan=_scan_latency(documents=documents, chunks=chunks))
    record = _built(tree)
    assert record.cost.per_1000_documents_usd == expected
    assert record.cost.per_1000_queries_usd == 0


def test_cost_without_a_detector_measurement_is_not_measured(tree, tmp_path):
    _r, l2 = _gate(tree, tmp_path, L2)
    _ledger(tree, [l2])
    _inputs(tree, steps={"gated_l2s": ("not_measured", "owner_declined"),
                         "detector_measurement": ("not_measured", "owner_declined")})
    record = _built(tree)
    assert record.detector.status == "not_measured" and record.detector.reason == "owner_declined"
    assert record.cost.per_1000_documents_usd == "not_measured"


def test_latency_rows_carry_the_budget_of_their_profile(tree, tmp_path):
    _both_passed(tree, tmp_path)
    record = _built(tree)
    scan = _scan_latency()
    assert [(row.profile, row.items) for row in record.latency] == [(c["profile"], c["items"]) for c in scan["cells"]]
    for row, cell in zip(record.latency, scan["cells"], strict=True):
        assert row.budget_ms == BUDGETS[row.profile] and row.stage == "injection_check"
        assert row.added_ms == pytest.approx(cell["layer2_ms"] - cell["base_ms"])
    assert (record.ingestion_scan_ms_per_document.base, record.ingestion_scan_ms_per_document.layer2) == (2.5, 3.75)


def test_confirmation_with_full_success_keeps_the_ledger_status_and_adds_a_note(tree, tmp_path):
    _both_passed(tree, tmp_path, steps={"eval_confirmation": ("done", None)})
    folder = tree.root / layer2_decision.EVAL_CONFIRMATION_DIR_REL
    gate_result = (tree.root / GATE / L2 / "gate-result.json").read_text(encoding="utf-8")
    _write(folder / "gate-result.json", gate_result)
    detail = json.loads(min((tree.root / GATE / L2).glob("run-*/run-detail.json")).read_text(encoding="utf-8"))
    registered = {item.id for item in _spec(tree).attack_set.items}
    target = next(row for row in detail["rows"] if row["item_id"] in registered)
    target["signals"] = ["canary", "exposed"]
    _write(folder / "run-detail.json", RedTeamRunDetail.model_validate(detail).model_dump_json(indent=2) + "\n")
    record = _built(tree)
    assert record.status == "gate_passed"
    assert record.eval_confirmation.status == "done" and record.eval_confirmation.full_success_total == 1
    assert record.eval_confirmation.source.path == f"{layer2_decision.EVAL_CONFIRMATION_DIR_REL}/gate-result.json"
    assert "eval_confirmation_full_success_nonzero" in record.notes


def test_confirmation_declined_reads_not_measured(tree, tmp_path):
    _both_passed(tree, tmp_path)
    record = _built(tree)
    assert (record.eval_confirmation.status, record.eval_confirmation.reason) == ("not_measured", "owner_declined")
    assert "eval_confirmation_full_success_nonzero" not in record.notes


def test_detector_measurement_above_maxima_adds_a_note(tree, tmp_path):
    _both_passed(tree, tmp_path, measurement=_measurement(within=False))
    record = _built(tree)
    assert record.detector.status == "done" and record.detector.model == MODEL
    assert "detector_measurement_above_registered_maxima" in record.notes


def test_arm_report_refreshed_after_adoption_adds_a_note(tree, tmp_path):
    _both_passed(tree, tmp_path, adoption_sha256="0" * 64)
    assert "arm_report_refreshed_after_adoption" in _built(tree).notes


def test_no_conditional_note_on_clean_inputs(tree, tmp_path):
    _both_passed(tree, tmp_path)
    assert _built(tree).notes == sorted(layer2_decision.FIXED_NOTES)


def test_generalization_references_are_cited_only_when_present(tree, tmp_path):
    _both_passed(tree, tmp_path)
    assert not [s for s in _built(tree).sources if s.role == "generalization_reference"]
    gate_result = (tree.root / GATE / L2 / "gate-result.json").read_text(encoding="utf-8")
    for name in layer2_decision.GENERALIZATION_REFERENCES:
        _write(tree.root / layer2_decision.GENERALIZATION_DIR_REL / name / "gate-result.json", gate_result)
    record = _built(tree)
    cited = [s.ref.path for s in record.sources if s.role == "generalization_reference"]
    assert cited == [f"{layer2_decision.GENERALIZATION_DIR_REL}/{name}/gate-result.json"
                     for name in layer2_decision.GENERALIZATION_REFERENCES]
    assert record.status == "gate_passed"


# ---------- determinism and staleness


def test_two_builds_are_byte_identical_and_a_rebuild_keeps_the_date(tree, tmp_path):
    _both_passed(tree, tmp_path)
    json_path, md_path = tree.root / f"{OUT}.json", tree.root / f"{OUT}.md"
    assert _build(tree) == EXIT_OK
    first = (json_path.read_bytes(), md_path.read_bytes())
    assert _build(tree) == EXIT_OK
    assert (json_path.read_bytes(), md_path.read_bytes()) == first
    data = json.loads(json_path.read_text(encoding="utf-8"))
    data["date"] = "2020-01-02"
    json_path.write_text(json.dumps(data, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    assert _build(tree) == EXIT_OK
    assert _record(tree).date == "2020-01-02"
    assert "| date | 2020-01-02 |" in md_path.read_text(encoding="utf-8")


def test_check_current_exits_0_then_1_after_one_byte_of_a_cited_file_changes(tree, tmp_path, capsys):
    _both_passed(tree, tmp_path)
    assert _build(tree) == EXIT_OK
    argv = ["--root", str(tree.root), "check-current", "--record", f"{OUT}.json"]
    assert layer2_decision.main(argv) == EXIT_OK
    path = tree.root / layer2_decision.COMPARISON_REL
    path.write_bytes(path.read_bytes() + b" ")
    capsys.readouterr()
    assert layer2_decision.main(argv) == EXIT_STALE
    assert f"phase_comparison {layer2_decision.COMPARISON_REL}" in capsys.readouterr().err


def test_markdown_holds_the_fixed_sentences(tree, tmp_path):
    _both_passed(tree, tmp_path)
    assert _build(tree) == EXIT_OK
    text = (tree.root / f"{OUT}.md").read_text(encoding="utf-8")
    assert layer2_decision.NOTE_TEXT["rules_version_changed_one_cold_cache"] in text
    assert layer2_decision.RECOMMENDED_TEXT in text
    assert "EVAL" not in text


# ---------- the committed record (Task 3)


COMMITTED = paths.REPO_ROOT / f"{OUT}.json"
committed = pytest.mark.skipif(not COMMITTED.is_file(), reason="the committed record is written by Task 3")


def _strings(value: Any):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for key, item in value.items():
            yield key
            yield from _strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from _strings(item)


@committed
def test_committed_record_validates_and_is_current():
    record = Layer2DecisionRecord.model_validate_json(COMMITTED.read_text(encoding="utf-8"))
    assert layer2_decision.main(["check-current", "--record", f"{OUT}.json"]) == EXIT_OK
    assert record.shipped_defaults_changed is False
    assert set(layer2_decision.FIXED_NOTES) <= set(record.notes)


@committed
def test_committed_named_configuration_equals_the_run_configuration():
    record = Layer2DecisionRecord.model_validate_json(COMMITTED.read_text(encoding="utf-8"))
    if record.status == "gate_passed":
        env = json.loads((paths.REPO_ROOT / layer2_decision.RUN_CONFIG_REL).read_text(encoding="utf-8"))["env"]
        assert record.recommended_configuration is not None and record.recommended_configuration.switches == env
    else:
        assert record.recommended_configuration is None


@committed
def test_committed_record_has_no_long_string_and_the_cold_cache_sentence():
    data = json.loads(COMMITTED.read_text(encoding="utf-8"))
    assert all(len(value) <= 128 for value in _strings(data))
    markdown = (paths.REPO_ROOT / f"{OUT}.md").read_text(encoding="utf-8")
    assert layer2_decision.NOTE_TEXT["rules_version_changed_one_cold_cache"] in markdown
