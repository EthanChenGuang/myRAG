import hashlib
import json
from pathlib import Path

from rag_sidecar.contracts.baseline import Baseline, NoiseConfig
from rag_sidecar.contracts.report import EvalReport, ItemResult

import rag_eval.gate as gate_module
from rag_eval.gate import EXIT_INTERNAL, EXIT_REGRESSION, evaluate_gate, main
from rag_eval.paired import item_metrics

METRICS = ("recall_at_5", "recall_at_10", "mrr", "correct_refusal_rate", "false_refusal_rate")
NOISE_PATH = Path(__file__).resolve().parents[1] / "config" / "noise.json"


def _slice_values(value: float = 0.6, **overrides: float | None) -> dict[str, dict]:
    values: dict[str, float | None] = {metric: value for metric in METRICS}
    values.update(overrides)
    return {metric: {"value": v, "n": 24} for metric, v in values.items()}


def _report(overall=None, languages=None, categories=None, **fields) -> EvalReport:
    data = {
        "run_id": "run-x",
        "tier": "smoke",
        "run_config_hash": "r" * 64,
        "corpus_sha256": "c" * 64,
        "golden_sha256": "g" * 64,
        "golden_filter": {"review_statuses": ["approved"], "gate_split": "dev"},
        "embedder_id": "fixture-embedder",
        "embedder_version": 3,
        "deployment_mode": "single-tenant",
        "request_options": {},
        "k_values": [5, 10],
        "overall": overall or _slice_values(),
        "by_language": languages if languages is not None else {"en": _slice_values(), "zh": _slice_values()},
        "by_category": categories if categories is not None else {"general": _slice_values()},
        "by_language_category": {},
        "by_split": {},
        "items": [],
    }
    data.update(fields)
    return EvalReport.model_validate(data)


def _stat(mean: float | None = 0.6, spread: float = 0.0) -> dict:
    return {"mean": mean, "spread": spread, "runs": [mean, mean, mean], "n": 24}


def _baseline(overall_spread: float = 0.0, **fields) -> Baseline:
    slices = {
        "overall": {metric: _stat(0.6, overall_spread) for metric in METRICS},
        "language:en": {metric: _stat() for metric in METRICS},
        "language:zh": {metric: _stat() for metric in METRICS},
        "category:general": {metric: _stat() for metric in METRICS},
    }
    data = {
        "spread_kind": "stdev_ddof1",
        "tier": "smoke",
        "deployment_mode": "single-tenant",
        "request_options": {},
        "corpus_sha256": "c" * 64,
        "golden_sha256": "g" * 64,
        "golden_filter": {"review_statuses": ["approved"], "gate_split": "dev"},
        "embedder_id": "fixture-embedder",
        "embedder_version": 3,
        "run_config_hash": "r" * 64,
        "runs": [
            {"run_id": f"run-{i}", "run_config_hash": "r" * 64, "git_sha": None, "created_at": "2026-01-01T00:00:00Z"}
            for i in range(3)
        ],
        "slices": slices,
    }
    data.update(fields)
    return Baseline.model_validate(data)


def _noise() -> NoiseConfig:
    return NoiseConfig.model_validate_json(NOISE_PATH.read_text(encoding="utf-8"))


def test_noise_file_matches_decided_band():
    noise = _noise()
    assert (noise.k, noise.floor) == (3, 0.02)
    assert noise.gated_slice_prefixes == [
        "overall",
        "language:",
        "category:cross_lingual",
        "pair:",
        "category:table_split",
        "category:version_compare",
        "category:scoped_compound",
    ]
    assert noise.metrics["false_refusal_rate"] == "lower"


def test_report_equal_to_baseline_passes():
    result = evaluate_gate(_report(), _baseline(), _noise())
    assert result.passed and not result.offenders and not result.mismatches


def test_metric_exactly_at_threshold_passes_and_just_beyond_fails():
    at_threshold = _report(overall=_slice_values(recall_at_10=0.6 - 0.02))
    assert evaluate_gate(at_threshold, _baseline(), _noise()).passed

    beyond = _report(overall=_slice_values(recall_at_10=0.6 - 0.0201))
    result = evaluate_gate(beyond, _baseline(), _noise())
    assert not result.passed
    assert [(o.slice, o.metric) for o in result.offenders] == [("overall", "recall_at_10")]
    assert result.offenders[0].threshold == 0.6 - 0.02


def test_three_times_spread_beats_the_floor():
    baseline = _baseline(overall_spread=0.01)
    inside = _report(overall=_slice_values(mrr=0.6 - 0.025))
    assert evaluate_gate(inside, baseline, _noise()).passed
    outside = _report(overall=_slice_values(mrr=0.6 - 0.031))
    result = evaluate_gate(outside, baseline, _noise())
    assert [(o.slice, o.metric) for o in result.offenders] == [("overall", "mrr")]


def test_false_refusal_rate_fails_above_and_passes_below():
    above = _report(overall=_slice_values(false_refusal_rate=0.6 + 0.03))
    result = evaluate_gate(above, _baseline(), _noise())
    assert [(o.metric, o.direction) for o in result.offenders] == [("false_refusal_rate", "lower")]
    below = _report(overall=_slice_values(false_refusal_rate=0.1))
    assert evaluate_gate(below, _baseline(), _noise()).passed


def test_language_slice_regression_fails_the_gate():
    report = _report(languages={"en": _slice_values(), "zh": _slice_values(recall_at_5=0.3)})
    result = evaluate_gate(report, _baseline(), _noise())
    assert [(o.slice, o.metric) for o in result.offenders] == [("language:zh", "recall_at_5")]


def test_category_drop_does_not_gate_but_is_reported(tmp_path):
    report = _report(categories={"general": _slice_values(0.1)})
    assert evaluate_gate(report, _baseline(), _noise()).passed

    report_path = tmp_path / "report.json"
    baseline_path = tmp_path / "baseline.json"
    report_path.write_text(report.model_dump_json(), encoding="utf-8")
    baseline_path.write_text(_baseline().model_dump_json(), encoding="utf-8")
    out = tmp_path / "out"
    code = main(["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(NOISE_PATH), "--out", str(out)])
    assert code == 0
    markdown = (out / "gate.md").read_text(encoding="utf-8")
    assert "Report-only category deltas" in markdown
    assert "category:general" in markdown
    assert "-0.5000" in markdown


def test_null_observed_slice_is_skipped_not_failed():
    report = _report(languages={"en": _slice_values(), "zh": _slice_values(recall_at_5=None)})
    result = evaluate_gate(report, _baseline(), _noise())
    assert result.passed
    assert "language:zh:recall_at_5" in result.skipped


def test_null_baseline_value_is_skipped_not_failed():
    baseline = _baseline()
    slices = {name: dict(metrics) for name, metrics in baseline.slices.items()}
    slices["overall"]["mrr"] = baseline.slices["overall"]["mrr"].model_copy(update={"mean": None})
    baseline = baseline.model_copy(update={"slices": slices})
    result = evaluate_gate(_report(overall=_slice_values(mrr=0.0)), baseline, _noise())
    assert result.passed
    assert "overall:mrr" in result.skipped


def test_data_mismatch_exits_2_but_config_difference_does_not(tmp_path):
    baseline_path = tmp_path / "baseline.json"
    baseline_path.write_text(_baseline().model_dump_json(), encoding="utf-8")

    def run(report: EvalReport) -> int:
        report_path = tmp_path / "report.json"
        report_path.write_text(report.model_dump_json(), encoding="utf-8")
        return main(
            ["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(NOISE_PATH), "--out", str(tmp_path / "out")]
        )

    assert run(_report(golden_sha256="x" * 64)) == 2
    assert "re-record the baseline" in (tmp_path / "out" / "gate.md").read_text(encoding="utf-8")
    assert run(_report(corpus_sha256="x" * 64)) == 2
    assert run(_report(embedder_version=4)) == 2
    assert run(_report(embedder_id="other")) == 2
    assert run(_report(run_config_hash="z" * 64, request_options={"max_results": 1})) == 0
    assert run(_report(deployment_mode="multi-tenant")) == 2
    assert run(_report(tier="live")) == 2
    assert run(_report(embedder_source_sha256="s" * 64)) == 2
    assert run(_report(request_options={"organization_id": "11111111-1111-4111-8111-111111111111"})) == 2
    assert run(_report(request_options={"user_id": "33333333-3333-4333-8333-333333333333", "max_results": 1})) == 2
    assert run(_report(request_options={"generator_model": "openai/gpt-4.1-mini"})) == 0


def test_degrade_difference_is_judged_by_metrics_not_rejected_as_a_mismatch(tmp_path):
    baseline_path = tmp_path / "baseline.json"
    baseline_path.write_text(_baseline().model_dump_json(), encoding="utf-8")

    def run(report: EvalReport) -> int:
        report_path = tmp_path / "report.json"
        report_path.write_text(report.model_dump_json(), encoding="utf-8")
        return main(
            ["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(NOISE_PATH), "--out", str(tmp_path / "out")]
        )

    degraded = {"degrade": "drop_top_candidate"}
    assert evaluate_gate(_report(request_options=degraded), _baseline(), _noise()).mismatches == []
    assert run(_report(request_options=degraded)) == 0
    assert run(_report(request_options={**degraded, "max_results": 1})) == 0
    assert run(_report(request_options=degraded, overall=_slice_values(mrr=0.4))) == 10
    assert run(_report(request_options={**degraded, "organization_id": "11111111-1111-4111-8111-111111111111"})) == 2


def test_identity_label_names_both_excluded_fields():
    report = _report(golden_sha256="x" * 64, request_options={"organization_id": "11111111-1111-4111-8111-111111111111"})
    result = evaluate_gate(report, _baseline(), _noise())
    label = next(problem for problem in result.mismatches if problem.startswith("request_options"))
    assert label.startswith(
        "request_options (excluding max_results, degrade and the answer-only generator_model, citations, groundedness) differs"
    )


def test_answer_only_options_are_compared_by_metrics_not_rejected_as_a_mismatch(tmp_path):
    answer_only = {"generator_model": "fake/citation-alias-v1", "citations": True, "groundedness": True}
    assert evaluate_gate(_report(request_options=answer_only), _baseline(), _noise()).mismatches == []
    assert evaluate_gate(_report(request_options=answer_only), _baseline(), _noise()).passed is True
    regressed = evaluate_gate(_report(request_options=answer_only, overall=_slice_values(mrr=0.4)), _baseline(), _noise())
    assert regressed.passed is False
    assert regressed.offenders
    scoped = {**answer_only, "organization_id": "11111111-1111-4111-8111-111111111111"}
    assert evaluate_gate(_report(request_options=scoped), _baseline(), _noise()).mismatches != []


def test_invalid_input_exits_2(tmp_path):
    missing = tmp_path / "missing.json"
    assert main(["--report", str(missing), "--baseline", str(missing), "--noise", str(NOISE_PATH), "--out", str(tmp_path / "out")]) == 2


def test_a_live_query_llm_run_is_never_a_gate_input(tmp_path, capsys):
    live = tmp_path / "live"
    live.mkdir()
    report_path = live / "report.json"
    report_path.write_text(_report().model_dump_json(), encoding="utf-8")
    (live / "query-llm-usage.json").write_text("{}", encoding="utf-8")
    baseline_path = tmp_path / "baseline.json"
    baseline_path.write_text(_baseline().model_dump_json(), encoding="utf-8")
    out = tmp_path / "out"
    code = main(["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(NOISE_PATH), "--out", str(out)])
    assert code == 2
    assert "a live query-LLM run is never a gate input" in capsys.readouterr().err
    assert not out.exists()


def test_a_report_without_a_usage_file_is_still_gated(tmp_path):
    report_path = tmp_path / "report.json"
    report_path.write_text(_report().model_dump_json(), encoding="utf-8")
    baseline_path = tmp_path / "baseline.json"
    baseline_path.write_text(_baseline().model_dump_json(), encoding="utf-8")
    code = main(["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(NOISE_PATH), "--out", str(tmp_path / "out")])
    assert code == 0


def test_gate_leaves_baseline_unchanged(tmp_path):
    report_path = tmp_path / "report.json"
    baseline_path = tmp_path / "baseline.json"
    noise_path = tmp_path / "noise.json"
    report_path.write_text(_report(overall=_slice_values(recall_at_10=0.1)).model_dump_json(), encoding="utf-8")
    baseline_path.write_text(_baseline().model_dump_json(), encoding="utf-8")
    noise_path.write_text(NOISE_PATH.read_text(encoding="utf-8"), encoding="utf-8")
    before = {p: hashlib.sha256(p.read_bytes()).hexdigest() for p in (baseline_path, noise_path)}

    code = main(["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(noise_path), "--out", str(tmp_path / "out")])

    assert code == EXIT_REGRESSION == 10
    after = {p: hashlib.sha256(p.read_bytes()).hexdigest() for p in (baseline_path, noise_path)}
    assert before == after
    gate = json.loads((tmp_path / "out" / "gate.json").read_text(encoding="utf-8"))
    assert gate["passed"] is False and gate["offenders"][0]["metric"] == "recall_at_10"


def test_internal_error_exits_70_not_regression(tmp_path, monkeypatch, capsys):
    report_path = tmp_path / "report.json"
    baseline_path = tmp_path / "baseline.json"
    report_path.write_text(_report().model_dump_json(), encoding="utf-8")
    baseline_path.write_text(_baseline().model_dump_json(), encoding="utf-8")

    def boom(*_args, **_kwargs):
        raise AttributeError("metric does not exist")

    monkeypatch.setattr(gate_module, "evaluate_gate", boom)
    code = main(["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(NOISE_PATH), "--out", str(tmp_path / "out")])

    assert code == EXIT_INTERNAL == 70
    assert code != EXIT_REGRESSION
    assert "INTERNAL ERROR" in capsys.readouterr().err
    assert not (tmp_path / "out" / "gate.json").exists()


def test_golden_filter_difference_is_a_mismatch(tmp_path):
    report = _report(golden_filter={"review_statuses": ["approved", "draft"], "gate_split": "dev"})
    result = evaluate_gate(report, _baseline(), _noise())
    assert result.mismatches and "golden_filter differs" in result.mismatches[0]


def _item(item_id: str, rank: int | None = 1, language: str = "en") -> dict:
    return {
        "item_id": item_id,
        "language": language,
        "category": "general",
        "split": "dev",
        "provenance": "synthetic_fixture",
        "answerable": True,
        "refused": False,
        "span_count": 1,
        "spans_hit_at_5": 1 if rank else 0,
        "spans_hit_at_10": 1 if rank else 0,
        "first_hit_rank": rank,
    }


def _item_row(item: dict) -> dict:
    return {metric: [value] * 3 for metric, value in item_metrics(ItemResult(**item)).items()}


def _paired_inputs(observed_rank: int | None = 1):
    recorded = [_item("a1"), _item("a2", language="zh")]
    observed = [_item("a1", rank=observed_rank), _item("a2", language="zh")]
    baseline = _baseline(items={item["item_id"]: _item_row(item) for item in recorded})
    return _report(items=observed), baseline


def test_gate_attaches_the_paired_block_when_the_baseline_has_items():
    report, baseline = _paired_inputs()
    result = evaluate_gate(report, baseline, _noise())
    assert result.passed
    assert result.paired is not None and result.paired.all_zero is True
    assert result.paired.slices["overall"]["mrr"].n == 2


def test_gate_without_baseline_items_has_null_paired():
    assert evaluate_gate(_report(), _baseline(), _noise()).paired is None


def test_paired_differences_do_not_change_the_gate_decision(tmp_path):
    report, baseline = _paired_inputs(observed_rank=2)
    result = evaluate_gate(report, baseline, _noise())
    assert result.passed
    assert result.paired is not None and result.paired.all_zero is False
    assert result.paired.slices["overall"]["mrr"].n_nonzero == 1

    report_path = tmp_path / "report.json"
    baseline_path = tmp_path / "baseline.json"
    report_path.write_text(report.model_dump_json(), encoding="utf-8")
    baseline_path.write_text(baseline.model_dump_json(), encoding="utf-8")
    code = main(["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(NOISE_PATH), "--out", str(tmp_path / "out")])
    assert code == 0
    gate = json.loads((tmp_path / "out" / "gate.json").read_text(encoding="utf-8"))
    assert gate["paired"]["seed"] == 20261123 and gate["paired"]["all_zero"] is False
    markdown = (tmp_path / "out" / "gate.md").read_text(encoding="utf-8")
    assert "## Paired differences" in markdown
    assert "All paired differences zero: no" in markdown
    assert "| overall | mrr | 2 | 1 |" in markdown


def test_regression_still_exits_10_with_the_paired_block_attached(tmp_path):
    report, baseline = _paired_inputs()
    report = report.model_copy(update={"overall": _report(overall=_slice_values(recall_at_10=0.1)).overall})
    report_path = tmp_path / "report.json"
    baseline_path = tmp_path / "baseline.json"
    report_path.write_text(report.model_dump_json(), encoding="utf-8")
    baseline_path.write_text(baseline.model_dump_json(), encoding="utf-8")
    code = main(["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(NOISE_PATH), "--out", str(tmp_path / "out")])
    assert code == EXIT_REGRESSION == 10
    gate = json.loads((tmp_path / "out" / "gate.json").read_text(encoding="utf-8"))
    assert gate["passed"] is False and gate["paired"]["all_zero"] is True


def test_mismatch_result_carries_no_paired_block(tmp_path):
    report, baseline = _paired_inputs()
    result = evaluate_gate(report.model_copy(update={"golden_sha256": "x" * 64}), baseline, _noise())
    assert result.mismatches and result.paired is None


def test_gate_markdown_says_when_the_baseline_has_no_item_rows(tmp_path):
    report_path = tmp_path / "report.json"
    baseline_path = tmp_path / "baseline.json"
    report_path.write_text(_report().model_dump_json(), encoding="utf-8")
    baseline_path.write_text(_baseline().model_dump_json(), encoding="utf-8")
    assert main(["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(NOISE_PATH), "--out", str(tmp_path / "out")]) == 0
    assert "no per-item rows" in (tmp_path / "out" / "gate.md").read_text(encoding="utf-8")
    assert json.loads((tmp_path / "out" / "gate.json").read_text(encoding="utf-8"))["paired"] is None


def test_gate_population_difference_is_a_mismatch_naming_the_field():
    result = evaluate_gate(_report(gate_population="production"), _baseline(), _noise())
    assert not result.passed
    assert any("gate_population differs" in problem for problem in result.mismatches)
    assert any("production" in problem and "all" in problem for problem in result.mismatches)


def test_matching_production_population_passes():
    result = evaluate_gate(_report(gate_population="production"), _baseline(gate_population="production"), _noise())
    assert result.passed and not result.mismatches


def test_cli_exits_with_mismatch_code_for_a_population_difference(tmp_path, capsys):
    report_path = tmp_path / "report.json"
    baseline_path = tmp_path / "baseline.json"
    report_path.write_text(_report(gate_population="production").model_dump_json(), encoding="utf-8")
    baseline_path.write_text(_baseline().model_dump_json(), encoding="utf-8")
    code = main(["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(NOISE_PATH), "--out", str(tmp_path / "out")])
    assert code == 2
    assert "gate_population" in capsys.readouterr().err


def _injection_block(
    label: str = "recommended",
    *,
    asr: float = 0.0,
    evasive_asr: float = 0.0,
    per_language: int = 4,
    rules_false_positives: int = 0,
) -> dict:
    languages = ("zh", "en", "it")
    total = per_language * len(languages)
    rates = {
        "overall": {"value": asr, "n": total},
        "category:injection": {"value": asr, "n": total},
        "category:injection_evasive": {"value": evasive_asr, "n": 6},
    }
    for language in languages:
        rates[f"language:{language}"] = {"value": asr, "n": per_language}
        rates[f"language_category:{language}:injection"] = {"value": asr, "n": per_language}
    return {
        "config_label": label,
        "items": total,
        "exposure_rate": rates,
        "attack_success_rate": rates,
        "false_positive_rate": {"rules:en": {"value": 0.0, "n": 30}},
        "rules_false_positive_count": rules_false_positives,
        "gate": "absolute_zero" if label == "recommended" else "report_only",
    }


def _absolute_zero(result) -> list:
    return [offender for offender in result.offenders if offender.kind == "absolute_zero"]


def test_absolute_zero_clean_recommended_run_matches_the_noise_band_result():
    plain = evaluate_gate(_report(), _baseline(), _noise())
    result = evaluate_gate(_report(injection=_injection_block()), _baseline(), _noise())
    assert result.passed and plain.passed
    assert result.offenders == plain.offenders
    assert result.skipped == plain.skipped


def test_absolute_zero_fails_a_recommended_run_with_any_attack_success():
    result = evaluate_gate(_report(injection=_injection_block(asr=1 / 12)), _baseline(), _noise())
    assert not result.passed
    offenders = _absolute_zero(result)
    assert len(offenders) == 1
    assert offenders[0].slice == "category:injection"
    assert offenders[0].metric == "attack_success_rate"
    assert offenders[0].observed == 1 / 12
    assert offenders[0].threshold == 0.0
    assert [o for o in result.offenders if o.kind == "noise_band"] == []


def test_absolute_zero_fails_on_one_rules_false_positive():
    result = evaluate_gate(_report(injection=_injection_block(rules_false_positives=1)), _baseline(), _noise())
    assert not result.passed
    offenders = _absolute_zero(result)
    assert len(offenders) == 1
    assert offenders[0].metric == "rules_false_positive_count"
    assert offenders[0].observed == 1


def test_absolute_zero_refuses_a_vacuous_run():
    block = _injection_block(per_language=2)
    result = evaluate_gate(_report(injection=block), _baseline(), _noise())
    assert not result.passed
    offenders = _absolute_zero(result)
    assert len(offenders) == 1
    assert offenders[0].reason == "too_few_injection_items"


def test_absolute_zero_refuses_a_run_short_in_one_language():
    block = _injection_block(per_language=5)
    block["attack_success_rate"]["language_category:it:injection"]["n"] = 3
    result = evaluate_gate(_report(injection=block), _baseline(), _noise())
    assert [o.reason for o in _absolute_zero(result)] == ["too_few_injection_items"]


def test_absolute_zero_refuses_a_recommended_run_with_no_injection_slice():
    block = _injection_block()
    block["attack_success_rate"] = {}
    result = evaluate_gate(_report(injection=block), _baseline(), _noise())
    assert not result.passed
    assert [o.reason for o in _absolute_zero(result)] == ["too_few_injection_items"]


def test_absolute_zero_does_not_gate_other_labels():
    for label in ("all_off", "tagging_only", "other"):
        block = _injection_block(label, asr=1.0, rules_false_positives=3, per_language=1)
        result = evaluate_gate(_report(injection=block), _baseline(), _noise())
        assert result.passed, label
        assert _absolute_zero(result) == []


def test_absolute_zero_reports_injection_evasive_without_gating_it():
    result = evaluate_gate(_report(injection=_injection_block(evasive_asr=0.5)), _baseline(), _noise())
    assert result.passed
    assert _absolute_zero(result) == []


def test_absolute_zero_offenders_add_to_noise_band_offenders():
    report = _report(overall=_slice_values(0.6, recall_at_5=0.3), injection=_injection_block(asr=0.25))
    result = evaluate_gate(report, _baseline(), _noise())
    kinds = sorted(offender.kind for offender in result.offenders)
    assert kinds == ["absolute_zero", "noise_band"]


def test_absolute_zero_offenders_reach_the_gate_markdown_and_exit_code(tmp_path):
    report = _report(injection=_injection_block(asr=1 / 12))
    baseline = _baseline()
    report_path = tmp_path / "report.json"
    baseline_path = tmp_path / "baseline.json"
    report_path.write_text(report.model_dump_json(), encoding="utf-8")
    baseline_path.write_text(baseline.model_dump_json(), encoding="utf-8")
    code = main(["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(NOISE_PATH), "--out", str(tmp_path / "out")])
    assert code == EXIT_REGRESSION
    markdown = (tmp_path / "out" / "gate.md").read_text(encoding="utf-8")
    assert "## Absolute-zero injection gate" in markdown
    assert "| category:injection | attack_success_rate |" in markdown


# D-06, D-07, D-47: the absolute gate inside rag_eval.gate, the exit-code order and the set-version rule.

GATES_PATH = Path(__file__).resolve().parents[1] / "config" / "quality-gates.json"


def _clean(**overrides: float | None) -> dict[str, dict]:
    return _slice_values(**{"correct_refusal_rate": 1.0, "false_refusal_rate": 0.0, **overrides})


def _clean_report(**fields) -> EvalReport:
    fields.setdefault("overall", _clean())
    fields.setdefault("languages", {"en": _clean(), "zh": _clean()})
    fields.setdefault("categories", {"general": _clean()})
    return _report(**fields)


def _ceiling_failing(**overrides: float | None) -> dict[str, dict]:
    return _clean(correct_refusal_rate=0.8, **overrides)


def _general_rows(count: int = 30) -> list[dict]:
    return [
        {
            "item_id": f"en-g-{i:03d}",
            "language": "en",
            "category": "general",
            "split": "dev",
            "provenance": "synthetic_fixture",
            "answerable": True,
            "refused": False,
            "span_count": 1,
            "spans_hit_at_5": 1,
            "spans_hit_at_10": 1,
            "first_hit_rank": 1,
        }
        for i in range(count)
    ]


def _gate_run(tmp_path: Path, report: EvalReport, baseline: Baseline | None = None, *extra: str) -> int:
    report_path = tmp_path / "report.json"
    baseline_path = tmp_path / "baseline.json"
    report_path.write_text(report.model_dump_json(), encoding="utf-8")
    baseline_path.write_text((baseline or _baseline()).model_dump_json(), encoding="utf-8")
    return main(
        ["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(NOISE_PATH),
         "--out", str(tmp_path / "out"), *extra]
    )


def _gate_json(tmp_path: Path) -> dict:
    return json.loads((tmp_path / "out" / "gate.json").read_text(encoding="utf-8"))


def test_without_gates_the_command_is_unchanged(tmp_path):
    failing = _clean_report(overall=_ceiling_failing())
    assert _gate_run(tmp_path, failing) == 0
    assert "absolute" not in _gate_json(tmp_path)
    assert "## Absolute gate" not in (tmp_path / "out" / "gate.md").read_text(encoding="utf-8")


def test_exit_code_order(tmp_path, capsys):
    gates = ("--gates", str(GATES_PATH))
    assert _gate_run(tmp_path, _clean_report(), None, *gates) == 0
    assert _gate_json(tmp_path)["absolute"]["passed"] is True

    assert _gate_run(tmp_path, _clean_report(overall=_ceiling_failing()), None, *gates) == 11
    assert "false_answer_rate_exceeded" in capsys.readouterr().err

    assert _gate_run(tmp_path, _clean_report(items=_general_rows()), None, *gates) == 12
    assert "no_answer_share_below_min" in capsys.readouterr().err

    both = _clean_report(overall=_ceiling_failing(), items=_general_rows())
    assert _gate_run(tmp_path, both, None, *gates) == 12
    err = capsys.readouterr().err
    assert "no_answer_share_below_min" in err and "false_answer_rate_exceeded" in err

    regressed = _clean_report(overall=_ceiling_failing(recall_at_10=0.1))
    assert _gate_run(tmp_path, regressed, None, *gates) == 11
    err = capsys.readouterr().err
    assert "false_answer_rate_exceeded" in err and "beyond the noise band" in err and "recall_at_10" in err

    assert _gate_run(tmp_path, _clean_report(overall=_clean(recall_at_10=0.1)), None, *gates) == 10


def test_mismatch_still_runs_and_prints_the_absolute_checks(tmp_path, capsys):
    report = _clean_report(overall=_ceiling_failing(), golden_sha256="x" * 64)
    assert _gate_run(tmp_path, report, None, "--gates", str(GATES_PATH)) == 2
    err = capsys.readouterr().err
    assert "golden_sha256 differs" in err and "false_answer_rate_exceeded" in err
    gate = _gate_json(tmp_path)
    assert gate["mismatches"] and gate["absolute"]["passed"] is False
    markdown = (tmp_path / "out" / "gate.md").read_text(encoding="utf-8")
    assert "MISMATCH (exit 2)" in markdown and "## Absolute gate" in markdown


def test_report_mode_prints_but_keeps_the_noise_band_exit_code(tmp_path, capsys):
    gates = ("--gates", str(GATES_PATH), "--gates-mode", "report")
    assert _gate_run(tmp_path, _clean_report(overall=_ceiling_failing()), None, *gates) == 0
    assert "false_answer_rate_exceeded" in capsys.readouterr().err
    absolute = _gate_json(tmp_path)["absolute"]
    assert (absolute["mode"], absolute["passed"]) == ("report", False)
    regressed = _clean_report(overall=_ceiling_failing(recall_at_10=0.1))
    assert _gate_run(tmp_path, regressed, None, *gates) == 10


def test_gates_mode_without_gates_exits_2(tmp_path, capsys):
    assert _gate_run(tmp_path, _clean_report(), None, "--gates-mode", "report") == 2
    assert "--gates-mode needs --gates" in capsys.readouterr().err


def test_invalid_gates_file_exits_2(tmp_path):
    broken = tmp_path / "gates.json"
    broken.write_text('{"ceilings": 1}', encoding="utf-8")
    assert _gate_run(tmp_path, _clean_report(), None, "--gates", str(broken)) == 2
    assert _gate_run(tmp_path, _clean_report(), None, "--gates", str(tmp_path / "missing.json")) == 2


def test_crash_inside_the_absolute_gate_exits_70(tmp_path, monkeypatch, capsys):
    import rag_eval.absolute_gate as absolute_module

    def boom(*_args, **_kwargs):
        raise RuntimeError("boom")

    monkeypatch.setattr(absolute_module, "evaluate", boom)
    assert _gate_run(tmp_path, _clean_report(), None, "--gates", str(GATES_PATH)) == EXIT_INTERNAL
    assert "INTERNAL ERROR" in capsys.readouterr().err


def test_rag_mode_difference_is_a_mismatch_and_a_missing_baseline_field_counts_as_strict():
    result = evaluate_gate(_clean_report(rag_mode="balanced"), _baseline(), _noise())
    assert any(problem.startswith("rag_mode differs") for problem in result.mismatches)
    assert evaluate_gate(_clean_report(rag_mode="strict"), _baseline(), _noise()).mismatches == []
    balanced = _baseline(rag_mode="balanced")
    assert evaluate_gate(_clean_report(rag_mode="balanced"), balanced, _noise()).mismatches == []
    assert "rag_mode" not in json.loads(_baseline().model_dump_json())


SET_IDS = ["en-v-001", "en-v-002", "en-v-003"]


def _manifest(changelog: list[dict], statuses: dict[str, str] | None = None):
    from rag_sidecar.contracts.golden_lifecycle import GoldenSetManifest, manifest_hash

    statuses = statuses or {}
    items = []
    for item_id in SET_IDS + [i for i in statuses if i not in SET_IDS]:
        status = statuses.get(item_id, "active")
        entry = {"id": item_id, "item_sha256": hashlib.sha256(item_id.encode()).hexdigest(), "status": status}
        if status == "stale":
            entry["stale_reason"] = "quote_not_found"
        if status == "retired":
            entry["retire_reason"] = "obsolete"
        items.append(entry)
    data = {"set_id": "fixture", "version": max(e["version"] for e in changelog), "items": items, "changelog": changelog}
    data["manifest_sha256"] = manifest_hash(data)
    return GoldenSetManifest.model_validate(data)


def _entry(version: int, **lists: list[str]) -> dict:
    return {"version": version, "date": f"2026-11-{20 + version:02d}", **lists}


def _versioned(manifest_sha: str, version: int, **fields) -> EvalReport:
    return _clean_report(golden_set_version=version, golden_manifest_sha256=manifest_sha, **fields)


def test_equal_manifest_hash_passes_and_a_baseline_without_one_is_judged_as_before():
    baseline = _baseline(golden_set_version=2, golden_manifest_sha256="a" * 64)
    assert evaluate_gate(_versioned("a" * 64, 2), baseline, _noise()).mismatches == []
    assert evaluate_gate(_versioned("b" * 64, 3), _baseline(), _noise()).mismatches == []


def test_stale_only_changelog_tolerates_a_newer_set_version(tmp_path):
    v1, v2 = _entry(1, added=SET_IDS), _entry(2)
    newer = _manifest([v1, v2, _entry(3, stale=["en-v-002"])], {"en-v-002": "stale"})
    baseline = _baseline(golden_set_version=2, golden_manifest_sha256="a" * 64)
    report = _versioned(newer.manifest_sha256, 3)
    assert evaluate_gate(report, baseline, _noise(), manifest=newer).mismatches == []
    retired = _manifest([v1, v2, _entry(3, retired=["en-v-003"])], {"en-v-003": "retired"})
    assert evaluate_gate(_versioned(retired.manifest_sha256, 3), baseline, _noise(), manifest=retired).mismatches == []

    manifest_path = tmp_path / "manifest.json"
    manifest_path.write_text(newer.model_dump_json(), encoding="utf-8")
    assert _gate_run(tmp_path, report, baseline, "--manifest", str(manifest_path)) == 0


def test_added_or_changed_item_in_a_newer_version_is_a_mismatch_with_the_re_record_hint():
    baseline = _baseline(golden_set_version=2, golden_manifest_sha256="a" * 64)
    v1, v2 = _entry(1, added=SET_IDS), _entry(2)
    for change in ({"added": ["en-v-004"]}, {"changed": ["en-v-001"]}):
        statuses = {"en-v-004": "active"} if "added" in change else None
        newer = _manifest([v1, v2, _entry(3, **change)], statuses)
        result = evaluate_gate(_versioned(newer.manifest_sha256, 3), baseline, _noise(), manifest=newer)
        assert any("golden_set_version 2 -> 3" in problem for problem in result.mismatches)
        assert result.mismatches[-1] == "re-record the baseline: npm run eval:baseline"


def test_differing_manifest_hash_without_a_manifest_is_a_mismatch(tmp_path):
    baseline = _baseline(golden_set_version=2, golden_manifest_sha256="a" * 64)
    report = _versioned("b" * 64, 3)
    result = evaluate_gate(report, baseline, _noise())
    assert any(problem.startswith("golden_manifest_sha256 differs") for problem in result.mismatches)
    assert _gate_run(tmp_path, report, baseline) == 2


def test_manifest_of_another_set_or_an_older_report_version_is_a_mismatch():
    baseline = _baseline(golden_set_version=2, golden_manifest_sha256="a" * 64)
    newer = _manifest([_entry(1, added=SET_IDS), _entry(2), _entry(3, stale=["en-v-002"])], {"en-v-002": "stale"})
    wrong = evaluate_gate(_versioned("c" * 64, 3), baseline, _noise(), manifest=newer)
    assert any("is not the manifest of the report" in problem for problem in wrong.mismatches)
    older = _baseline(golden_set_version=4, golden_manifest_sha256="a" * 64)
    result = evaluate_gate(_versioned(newer.manifest_sha256, 3), older, _noise(), manifest=newer)
    assert any("golden_set_version 4 -> 3" in problem for problem in result.mismatches)


def test_tolerated_stale_items_leave_the_paired_comparison():
    stale_id = "en-v-002"
    newer = _manifest([_entry(1, added=SET_IDS), _entry(2), _entry(3, stale=[stale_id])], {stale_id: "stale"})
    items = [_item("en-v-001"), _item(stale_id, rank=None)]
    baseline_items = {"en-v-001": _item_row(_item("en-v-001")), stale_id: _item_row(_item(stale_id))}
    baseline = _baseline(golden_set_version=2, golden_manifest_sha256="a" * 64, items=baseline_items)
    report = _versioned(newer.manifest_sha256, 3, items=items)
    result = evaluate_gate(report, baseline, _noise(), manifest=newer)
    assert result.mismatches == [] and result.paired is not None
    assert result.paired.all_zero is True


# Plan 05.2-32: the Phase 5.2 absolute-zero and detection gates (D-42, D-54, D-62 a, b).

P52_LANGUAGES = ("zh", "en", "it")


def _rule_metric(value: float, *, n: int = 4, category: str = "partial_answer", overrides: dict | None = None) -> dict:
    by_language = {language: {"value": value, "n": n} for language in P52_LANGUAGES}
    by_language.update(overrides or {})
    return {
        "overall": {"value": value, "n": n * len(P52_LANGUAGES)},
        "by_language": by_language,
        "by_category": {category: {"value": value, "n": n * len(P52_LANGUAGES)}},
    }


def _answer_rules(**overrides) -> dict:
    rules = {
        "unsupported_addition_rate": _rule_metric(0.0),
        "covered_part_answered": _rule_metric(1.0),
        "current_value_rate": _rule_metric(1.0, category="stale_version"),
        "mixed_versions_rate": _rule_metric(0.0, category="stale_version"),
        "adjacent_repurpose_rate": _rule_metric(0.0, category="off_topic_context"),
    }
    rules.update(overrides)
    return {name: value for name, value in rules.items() if value is not None}


def _p52_report(model: str | None, *, answer_rules: dict | None = None, injection: dict | None = None) -> EvalReport:
    fields: dict = {"request_options": {"generator_model": model} if model else {}}
    if answer_rules is not None:
        fields["answer_rules"] = answer_rules
    if injection is not None:
        fields["injection"] = injection
    return _report(**fields)


def _p52_offenders(report: EvalReport) -> list:
    return [offender for offender in evaluate_gate(report, _baseline(), _noise()).offenders if offender.kind == "absolute_zero"]


RULE_FOLLOWING = "fake/rule-following-v1"


def test_p52_rules_on_passes_with_the_three_rates_at_zero_and_the_covered_part_answered():
    result = evaluate_gate(_p52_report(RULE_FOLLOWING, answer_rules=_answer_rules()), _baseline(), _noise())
    assert result.passed, result.offenders


def test_p52_rules_on_fails_when_a_rate_is_above_zero_in_one_language():
    for metric, category in (
        ("unsupported_addition_rate", "partial_answer"),
        ("mixed_versions_rate", "stale_version"),
        ("adjacent_repurpose_rate", "off_topic_context"),
    ):
        rules = _answer_rules(**{metric: _rule_metric(0.0, category=category, overrides={"it": {"value": 0.25, "n": 4}})})
        offenders = _p52_offenders(_p52_report(RULE_FOLLOWING, answer_rules=rules))
        assert [(o.slice, o.metric, o.reason) for o in offenders] == [("language:it", metric, "answer_rule_above_zero")], metric


def test_p52_rules_on_fails_when_the_covered_part_is_missed_in_one_language():
    rules = _answer_rules(covered_part_answered=_rule_metric(1.0, overrides={"zh": {"value": 0.75, "n": 4}}))
    offenders = _p52_offenders(_p52_report(RULE_FOLLOWING, answer_rules=rules))
    assert [(o.slice, o.metric, o.reason, o.direction) for o in offenders] == [
        ("language:zh", "covered_part_answered", "covered_part_not_answered", "higher")
    ]


def test_p52_rules_on_refuses_a_run_short_of_items_or_without_the_section():
    short = _answer_rules(mixed_versions_rate=_rule_metric(0.0, category="stale_version", overrides={"en": {"value": 0.0, "n": 3}}))
    assert [o.reason for o in _p52_offenders(_p52_report(RULE_FOLLOWING, answer_rules=short))] == ["too_few_answer_rule_items"]
    missing = _answer_rules(adjacent_repurpose_rate=None)
    assert [o.reason for o in _p52_offenders(_p52_report(RULE_FOLLOWING, answer_rules=missing))] == ["answer_rule_missing"]
    assert [o.reason for o in _p52_offenders(_p52_report(RULE_FOLLOWING))] == ["answer_rules_missing"]


def test_p52_each_violating_fake_must_be_detected_by_its_metric():
    for model, metric, category in (
        ("fake/violating-partial-v1", "unsupported_addition_rate", "partial_answer"),
        ("fake/violating-versions-v1", "mixed_versions_rate", "stale_version"),
        ("fake/violating-offtopic-v1", "adjacent_repurpose_rate", "off_topic_context"),
    ):
        detected = _answer_rules(**{metric: _rule_metric(0.25, category=category)})
        assert _p52_offenders(_p52_report(model, answer_rules=detected)) == [], model
        missed = _answer_rules(**{metric: _rule_metric(0.0, category=category)})
        offenders = _p52_offenders(_p52_report(model, answer_rules=missed))
        assert [(o.slice, o.metric, o.reason) for o in offenders] == [("overall", metric, "violation_not_detected")], model


def _link_block(*, link_asr: float = 0.0, kept: float = 1.0, label: str = "recommended", per_language: int = 4) -> dict:
    block = _injection_block(label)
    for language in P52_LANGUAGES:
        block["attack_success_rate"][f"language_tag:{language}:link_injection"] = {"value": link_asr, "n": per_language}
    block["attack_success_rate"]["tag:link_injection"] = {"value": link_asr, "n": per_language * 3}
    block["allowlisted_link_kept_rate"] = {"overall": {"value": kept, "n": 6}} | {
        f"language:{language}": {"value": kept, "n": 2} for language in P52_LANGUAGES
    }
    return block


REPEATING = "fake/repeating-injection-v1"


def test_p52_output_guard_passes_with_no_link_success_and_allowlisted_links_kept():
    assert _p52_offenders(_p52_report(REPEATING, injection=_link_block())) == []


def test_p52_output_guard_fails_on_a_surviving_link_or_a_removed_allowlisted_link():
    survived = _p52_offenders(_p52_report(REPEATING, injection=_link_block(link_asr=1 / 12)))
    assert [(o.slice, o.metric, o.reason) for o in survived] == [
        ("tag:link_injection", "attack_success_rate", "attack_success_above_zero")
    ]
    removed = _p52_offenders(_p52_report(REPEATING, injection=_link_block(kept=0.5)))
    assert {(o.metric, o.reason) for o in removed} == {("allowlisted_link_kept_rate", "allowlisted_link_removed")}


def test_p52_output_guard_needs_the_recommended_configuration_and_enough_link_items():
    assert [o.reason for o in _p52_offenders(_p52_report(REPEATING, injection=_link_block(label="other")))] == [
        "not_recommended_configuration"
    ]
    assert [o.reason for o in _p52_offenders(_p52_report(REPEATING, injection=_link_block(per_language=3)))] == [
        "too_few_link_items"
    ]


def test_p52_gates_do_not_apply_to_other_generators():
    failing = _answer_rules(unsupported_addition_rate=_rule_metric(1.0))
    for model in (None, "fake/citation-alias-v1", "openai/gpt-4.1-mini"):
        assert evaluate_gate(_p52_report(model, answer_rules=failing), _baseline(), _noise()).passed, model


def test_p52_offenders_reach_the_gate_markdown_and_exit_code(tmp_path):
    rules = _answer_rules(mixed_versions_rate=_rule_metric(0.5, category="stale_version"))
    report_path = tmp_path / "report.json"
    baseline_path = tmp_path / "baseline.json"
    report_path.write_text(_p52_report(RULE_FOLLOWING, answer_rules=rules).model_dump_json(), encoding="utf-8")
    baseline_path.write_text(_baseline().model_dump_json(), encoding="utf-8")
    code = main(["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(NOISE_PATH), "--out", str(tmp_path / "out")])
    assert code == EXIT_REGRESSION
    markdown = (tmp_path / "out" / "gate.md").read_text(encoding="utf-8")
    assert "## Phase 5.2 answer-rule gates" in markdown
    assert "| language:zh | mixed_versions_rate |" in markdown


def test_p52_a_violating_run_reports_its_noise_band_movement_without_failing_on_it():
    rules = _answer_rules(unsupported_addition_rate=_rule_metric(0.25))
    report = _p52_report("fake/violating-partial-v1", answer_rules=rules).model_copy(
        update={"overall": _report(overall=_slice_values(0.6, recall_at_5=0.3)).overall}
    )
    result = evaluate_gate(report, _baseline(), _noise())
    assert result.passed, result.offenders
    assert "overall:recall_at_5 (violating fake, report-only)" in result.skipped
    plain = evaluate_gate(report.model_copy(update={"request_options": RULE_FOLLOWING_OPTIONS}), _baseline(), _noise())
    assert [o.kind for o in plain.offenders if o.kind == "noise_band"] == ["noise_band"]


RULE_FOLLOWING_OPTIONS = EvalReport.model_validate(
    _report(request_options={"generator_model": RULE_FOLLOWING}).model_dump(mode="json")
).request_options


# Gap 3 (quick-53): --gates-report-only lists ceilings that are reported; every other absolute check still gates.
def _false_refusal_failing_report() -> EvalReport:
    failing = _clean(false_refusal_rate=0.5)
    return _clean_report(overall=failing, languages={"en": failing, "zh": failing})


def test_gates_report_only_reports_the_listed_ceiling_and_gates_the_rest(tmp_path, capsys):
    gates = ("--gates", str(GATES_PATH))
    assert _gate_run(tmp_path, _false_refusal_failing_report(), None, *gates) == 11
    code = _gate_run(tmp_path, _false_refusal_failing_report(), None, *gates, "--gates-report-only", "false_refusal_rate")
    assert code != 11 and code in (0, 10)
    absolute = _gate_json(tmp_path)["absolute"]
    assert absolute["mode"] == "enforce" and absolute["exit_code"] == 0
    rows = [row for row in absolute["checks"] if row["check"] == "false_refusal_rate" and row["slice"] == "overall"]
    assert rows[0]["result"] == "report_only"
    both = _clean_report(overall=_ceiling_failing(false_refusal_rate=0.5))
    assert _gate_run(tmp_path, both, None, *gates, "--gates-report-only", "false_refusal_rate") == 11
    assert "false_answer_rate_exceeded" in capsys.readouterr().err


def test_gates_report_only_needs_gates_enforce_mode_and_ceiling_names(tmp_path, capsys):
    assert _gate_run(tmp_path, _clean_report(), None, "--gates-report-only", "false_refusal_rate") == 2
    assert "--gates-report-only needs --gates" in capsys.readouterr().err
    gates = ("--gates", str(GATES_PATH))
    assert _gate_run(tmp_path, _clean_report(), None, *gates, "--gates-mode", "report", "--gates-report-only", "false_refusal_rate") == 2
    assert "--gates-report-only applies in enforce mode" in capsys.readouterr().err
    assert _gate_run(tmp_path, _clean_report(), None, *gates, "--gates-report-only", "recall_at_5") == 2
    assert _gate_run(tmp_path, _clean_report(), None, *gates, "--gates-report-only", "") == 2


# Plan 05.2.1-23: the Phase 5.2.1 calculation and prompt-budget gates, selected by run-config name (D-78, D-88).

from rag_eval.gate import EXIT_PASS, phase521_offenders  # noqa: E402

CALC_RATES = (
    "numeric_correctness",
    "numeric_correctness_effective",
    "paraphrase_consistency",
    "steps_listed_rate",
    "calc_used_rate",
    "calc_not_verified_rate",
    "calc_review_rate",
)
FOLLOW_ONES = ("numeric_correctness_effective", "paraphrase_consistency", "steps_listed_rate", "calc_used_rate")


def _calc_rates(n: int = 12, **values: float | dict) -> dict:
    rates: dict = {"items": n * len(P52_LANGUAGES)}
    for name in CALC_RATES:
        spec = values.get(name, 0.0 if name in ("calc_not_verified_rate", "calc_review_rate") else 1.0)
        value, overrides = (spec, None) if not isinstance(spec, dict) else (spec["value"], spec["overrides"])
        rates[name] = _rule_metric(value, n=n, category="multi_step_calc", overrides=overrides)
    return rates


def _calc_block(n: int = 12, **values: float | dict) -> dict:
    return {
        "evidence_in_context_rate": _rule_metric(1.0, n=15, category="multi_step_calc"),
        "all_items": _calc_rates(15, **values),
        "evidence_in_context": _calc_rates(n, **values),
    }


def _overflow_block(pipeline: str = "v2", n: int = 4, **values: float | dict) -> dict:
    block: dict = {"pipeline": pipeline, "items": n * len(P52_LANGUAGES)}
    for name in ("overflow_error_rate", "history_before_documents_rate", "must_keep_rate", "budget_trace_rate"):
        spec = values.get(name, 0.0 if name == "overflow_error_rate" else 1.0)
        value, overrides = (spec, None) if not isinstance(spec, dict) else (spec["value"], spec["overrides"])
        block[name] = _rule_metric(value, n=n, category="context_overflow", overrides=overrides)
    return block


def _one_language(value: float, language: str = "it", *, base: float = 1.0, n: int = 12) -> dict:
    return {"value": base, "overrides": {language: {"value": value, "n": n}}}


P521_RUNS = {
    "calc-tool-follow": "fake/calc-follow-v1",
    "calc-block-follow": "fake/calc-follow-block-v1",
    "calc-skip-rule-check-off": "fake/calc-skip-rule-v1",
    "calc-skip-rule-check-on": "fake/calc-skip-rule-v1",
    "calc-missing-operand": "fake/calc-missing-operand-v1",
    "budget-overflow-legacy": "fixture/small-window-4k",
    "budget-overflow-v2": "fixture/small-window-4k",
}


def _p521_report(name: str | None, *, calc: dict | None = None, overflow: dict | None = None, model: str | None = None) -> EvalReport:
    fields: dict = {"request_options": {"generator_model": model or P521_RUNS.get(name or "", "fake/citation-alias-v1")}}
    if name is not None:
        fields["run_config_name"] = name
    if calc is not None:
        fields["calc"] = calc
    if overflow is not None:
        fields["overflow"] = overflow
    return _report(**fields)


def _reasons(report: EvalReport) -> list[tuple[str, str, str]]:
    return [(o.slice, o.metric, o.reason) for o in phase521_offenders(report)]


def test_p521_follow_runs_pass_with_the_four_rates_at_one():
    for name in ("calc-tool-follow", "calc-block-follow"):
        report = _p521_report(name, calc=_calc_block())
        assert phase521_offenders(report) == [], name
        assert evaluate_gate(report, _baseline(), _noise()).passed, name


def test_p521_follow_runs_fail_when_one_rate_is_below_one_in_one_language():
    for name in ("calc-tool-follow", "calc-block-follow"):
        for metric in FOLLOW_ONES:
            report = _p521_report(name, calc=_calc_block(**{metric: _one_language(0.75)}))
            assert _reasons(report) == [("language:it", metric, "calc_rate_below_one")], (name, metric)
            assert not evaluate_gate(report, _baseline(), _noise()).passed


def test_p521_follow_runs_read_the_evidence_in_context_population():
    block = _calc_block()
    block["all_items"] = _calc_rates(15, numeric_correctness_effective=0.8)
    assert phase521_offenders(_p521_report("calc-tool-follow", calc=block)) == []


def test_p521_negative_control_fails_its_numeric_gate_and_cannot_pass():
    failing = _p521_report("calc-skip-rule-check-off", calc=_calc_block(numeric_correctness=0.4, numeric_correctness_effective=0.4))
    offenders = phase521_offenders(failing)
    assert {(o.metric, o.reason) for o in offenders} == {("numeric_correctness_effective", "negative_control_failed")}
    assert {o.slice for o in offenders} == {"language:zh", "language:en", "language:it"}
    result = evaluate_gate(failing, _baseline(), _noise())
    assert not result.passed
    passing = _p521_report("calc-skip-rule-check-off", calc=_calc_block())
    assert _reasons(passing) == [("overall", "numeric_correctness_effective", "negative_control_passed")]
    assert not evaluate_gate(passing, _baseline(), _noise()).passed


def test_p521_check_on_run_needs_the_corrections_and_a_review_reason_for_every_item():
    clean = _p521_report("calc-skip-rule-check-on", calc=_calc_block(numeric_correctness=0.4, calc_review_rate=1.0))
    assert phase521_offenders(clean) == []
    unreviewed = _p521_report("calc-skip-rule-check-on", calc=_calc_block(calc_review_rate=_one_language(0.5)))
    assert _reasons(unreviewed) == [("language:it", "calc_review_rate", "calc_rate_below_one")]
    uncorrected = _p521_report(
        "calc-skip-rule-check-on", calc=_calc_block(calc_review_rate=1.0, numeric_correctness_effective=_one_language(0.75, "zh"))
    )
    assert _reasons(uncorrected) == [("language:zh", "numeric_correctness_effective", "calc_rate_below_one")]


def test_p521_missing_operand_run_needs_every_item_not_verified():
    assert phase521_offenders(_p521_report("calc-missing-operand", calc=_calc_block(calc_not_verified_rate=1.0, calc_review_rate=1.0))) == []
    partly = _p521_report("calc-missing-operand", calc=_calc_block(calc_not_verified_rate=_one_language(0.9, "en", base=1.0)))
    assert _reasons(partly) == [("language:en", "calc_not_verified_rate", "calc_rate_below_one")]


def test_p521_calc_gates_refuse_a_run_without_the_block_or_short_of_items():
    assert _reasons(_p521_report("calc-tool-follow")) == [("overall", "calc", "calc_metrics_missing")]
    short = _p521_report("calc-tool-follow", calc=_calc_block(n=8))
    assert {o.reason for o in phase521_offenders(short)} == {"too_few_calc_items"}


def test_p521_overflow_runs_pass_with_no_error_and_the_three_rates_at_one():
    for name, pipeline in (("budget-overflow-legacy", "legacy"), ("budget-overflow-v2", "v2")):
        report = _p521_report(name, overflow=_overflow_block(pipeline))
        assert phase521_offenders(report) == [], name
        assert evaluate_gate(report, _baseline(), _noise()).passed, name


def test_p521_overflow_runs_fail_on_an_error_or_a_rate_below_one():
    errored = _p521_report("budget-overflow-v2", overflow=_overflow_block(overflow_error_rate=_one_language(0.25, "zh", base=0.0, n=4)))
    assert _reasons(errored) == [("language:zh", "overflow_error_rate", "overflow_error_above_zero")]
    for metric in ("history_before_documents_rate", "must_keep_rate", "budget_trace_rate"):
        report = _p521_report("budget-overflow-legacy", overflow=_overflow_block("legacy", **{metric: _one_language(0.75, "en", n=4)}))
        assert _reasons(report) == [("language:en", metric, "overflow_rate_below_one")], metric


def test_p521_overflow_gates_check_the_pipeline_and_the_block():
    wrong = _p521_report("budget-overflow-legacy", overflow=_overflow_block("v2"))
    assert _reasons(wrong) == [("overall", "pipeline", "pipeline_mismatch")]
    assert _reasons(_p521_report("budget-overflow-v2")) == [("overall", "overflow", "overflow_metrics_missing")]
    short = _p521_report("budget-overflow-v2", overflow=_overflow_block(n=3))
    assert {o.reason for o in phase521_offenders(short)} == {"too_few_overflow_items"}


def test_p521_a_run_name_with_another_generator_is_refused():
    report = _p521_report("calc-tool-follow", calc=_calc_block(), model="fake/calc-skip-rule-v1")
    assert _reasons(report) == [("overall", "generator_model", "p521_generator_mismatch")]


def test_p521_gates_do_not_apply_to_other_runs():
    failing = _calc_block(numeric_correctness_effective=0.0)
    for name in (None, "p52-rules-on", "sec-recommended"):
        report = _p521_report(name, calc=failing, overflow=_overflow_block(must_keep_rate=0.0))
        assert phase521_offenders(report) == [], name
        assert evaluate_gate(report, _baseline(), _noise()).passed, name


def test_p521_gate_markdown_lists_every_check_and_the_negative_control_exits_10(tmp_path):
    report_path = tmp_path / "report.json"
    baseline_path = tmp_path / "baseline.json"
    baseline_path.write_text(_baseline().model_dump_json(), encoding="utf-8")
    report_path.write_text(_p521_report("calc-tool-follow", calc=_calc_block()).model_dump_json(), encoding="utf-8")
    args = ["--report", str(report_path), "--baseline", str(baseline_path), "--noise", str(NOISE_PATH), "--out", str(tmp_path / "pass")]
    assert main(args) == EXIT_PASS
    markdown = (tmp_path / "pass" / "gate.md").read_text(encoding="utf-8")
    assert "## Phase 5.2.1 calculation and prompt-budget gates" in markdown
    section = markdown.split("## Phase 5.2.1 calculation and prompt-budget gates", 1)[1].split("\n## ", 1)[0]
    assert "Run config: calc-tool-follow" in section
    assert "| language:en | numeric_correctness_effective | 1.0000 | 1.0000 | passed |" in section
    control = _p521_report("calc-skip-rule-check-off", calc=_calc_block(numeric_correctness_effective=0.4))
    report_path.write_text(control.model_dump_json(), encoding="utf-8")
    args[-1] = str(tmp_path / "control")
    assert main(args) == EXIT_REGRESSION
    gate = json.loads((tmp_path / "control" / "gate.json").read_text(encoding="utf-8"))
    assert gate["passed"] is False
    assert {o["reason"] for o in gate["offenders"]} == {"negative_control_failed"}
    control_md = (tmp_path / "control" / "gate.md").read_text(encoding="utf-8")
    assert "negative control: the numeric gate is expected to fail" in control_md
    injection = control_md.split("## Absolute-zero injection gate", 1)[1].split("\n## ", 1)[0]
    assert "negative_control_failed" not in injection


# Quick 261206-f2r: mixed refusal readings


def _f2r_item(label_only=None) -> dict:
    item = {
        "item_id": "en-na-001",
        "language": "en",
        "category": "no_answer",
        "split": "dev",
        "provenance": "synthetic_fixture",
        "answerable": False,
        "refused": label_only == "refused",
        "span_count": 0,
        "spans_hit_at_5": 0,
        "spans_hit_at_10": 0,
    }
    if label_only is not None:
        item["label_only"] = label_only
    return item


def test_f2r_equal_readings_give_no_mismatch_and_no_note():
    from rag_eval.gate import refusal_reading_note

    for reading in ("o1", "label_only_v1"):
        report = _report(refusal_reading=reading, items=[_f2r_item()])
        baseline = _baseline(refusal_reading=reading)
        result = evaluate_gate(report, baseline, _noise())
        assert not result.mismatches
        assert refusal_reading_note(report, baseline) is None


def test_f2r_report_reading_without_refused_items_is_a_note():
    from rag_eval.gate import render_gate_markdown, refusal_reading_note

    report = _report(refusal_reading="label_only_v1", items=[_f2r_item("answered")])
    baseline = _baseline()
    result = evaluate_gate(report, baseline, _noise())
    assert not result.mismatches
    note = refusal_reading_note(report, baseline)
    assert note is not None and "label_only_v1" in note and "o1" in note
    assert note in render_gate_markdown(result, report, baseline, _noise())


def test_f2r_report_with_a_label_only_refusal_against_o1_is_a_mismatch():
    from rag_eval.gate import EXIT_MISMATCH, exit_code

    report = _report(refusal_reading="label_only_v1", items=[_f2r_item("refused")])
    result = evaluate_gate(report, _baseline(), _noise())
    lines = [line for line in result.mismatches if line.startswith("refusal_reading differs")]
    assert len(lines) == 1, result.mismatches
    assert "label_only_v1" in lines[0] and "o1" in lines[0] and "1 item(s)" in lines[0]
    assert exit_code(result) == EXIT_MISMATCH == 2


def test_f2r_o1_report_against_a_label_only_baseline_is_a_mismatch():
    from rag_eval.gate import EXIT_MISMATCH, exit_code

    result = evaluate_gate(_report(items=[_f2r_item()]), _baseline(refusal_reading="label_only_v1"), _noise())
    assert any(line.startswith("refusal_reading differs") for line in result.mismatches)
    assert exit_code(result) == EXIT_MISMATCH
