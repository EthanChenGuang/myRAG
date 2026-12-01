"""python -m rag_eval.finetune denoise (plan 08.1-15 route 2): judge the mined negatives of complete rows, then audit."""
import json
import random

import pytest
from finetune_fakes import FakeQueryLLM
from rag_sidecar.contracts.finetune import AnswerabilityVerdict, MiningReport
from test_finetune_miner import _priced_config, _read_pairs, _write_bundle

from rag_eval.finetune import bundle, cli, denoise
from rag_eval.finetune.llm import JudgeResult, LLMCallFailed, LLMOutputInvalid, Usage

N = 5
OUTPUTS = ("train_ntuple.jsonl", "train_pairs.jsonl", "dev.jsonl")


def _config(**overrides):
    config = _priced_config(relative_margin=0.05, num_negatives=N, range_max=20)
    if overrides:
        config = config.model_copy(update=overrides)
    return config


def _small_batches(config):
    return config.model_copy(update={"generation": config.generation.model_copy(update={"batch_chars": 1000})})


def _bundle(tmp_path, name="b", n_queries=30):
    run_dir, chunks = _write_bundle(tmp_path / name, n_chunks=60, n_queries=n_queries)
    return run_dir, chunks


def _clean_llm(**kwargs):
    return FakeQueryLLM(judge_rule=lambda item: (False, 0.95), **kwargs)


def _run(run_dir, llm, *, budget=5.0, config=None, **kwargs):
    return denoise.run_denoise(run_dir, budget_usd=budget, config=config or _config(), llm=llm, **kwargs)


def _complete(pairs):
    return [p for p in pairs if len(p.negatives) >= N]


def _mined_items(pairs):
    return [(p.anchor, n.text) for p in pairs for n in p.negatives if n.negative_source == "mined"]


def _files(run_dir):
    return {name: (run_dir / name).read_bytes() for name in (*OUTPUTS, "mining-report.json")}


def _report(run_dir):
    return json.loads((run_dir / denoise.REPORT_FILE).read_text())


# --- command table -------------------------------------------------------------------------------------------


def test_cli_dispatches_denoise():
    assert cli.COMMANDS["denoise"] == "rag_eval.finetune.denoise:main"


# --- verdict rule and early stop -----------------------------------------------------------------------------


def test_one_answerable_negative_strips_the_row_and_stops_its_calls(tmp_path):
    probe_dir, _ = _bundle(tmp_path, "probe")
    probe = _run(probe_dir, _clean_llm())
    assert probe.exit_code == 0
    complete = _complete(probe.pairs)
    assert len(complete) >= 15
    victim = complete[0]
    first = victim.negatives[0]
    seen = []

    def rule(item):
        seen.append((item.query, item.chunk_text))
        return (item.query == victim.anchor and item.chunk_text == first.text, 0.9)

    run_dir, _ = _bundle(tmp_path)
    result = _run(run_dir, FakeQueryLLM(judge_rule=rule), audit_seed=7)
    assert result.exit_code == 0
    by_id = {p.pair_id: p for p in result.pairs}
    assert by_id[victim.pair_id].negatives == []
    denoise_seen = seen[: len(seen) - result.denoise_report.audit.sampled]
    assert sum(1 for q, _ in denoise_seen if q == victim.anchor) == 1
    other = complete[1]
    assert by_id[other.pair_id].negatives == other.negatives
    report = result.denoise_report
    assert (report.answerable, report.pairs_dead, report.pairs_unresolved) == (1, 1, 0)
    assert report.pairs_clean == len(complete) - 1
    assert report.judged == len(denoise_seen)


def test_not_answerable_below_min_confidence_is_not_clean(tmp_path):
    probe_dir, _ = _bundle(tmp_path, "probe")
    complete = _complete(_run(probe_dir, _clean_llm()).pairs)
    victim = complete[2]
    target = victim.negatives[3].text

    def rule(item):
        if item.query == victim.anchor and item.chunk_text == target:
            return (False, 0.69)
        return (False, 0.95)

    run_dir, _ = _bundle(tmp_path)
    result = _run(run_dir, FakeQueryLLM(judge_rule=rule))
    assert result.exit_code == 0
    assert next(p for p in result.pairs if p.pair_id == victim.pair_id).negatives == []
    assert (result.denoise_report.low_confidence, result.denoise_report.pairs_dead) == (1, 1)


# --- cache ---------------------------------------------------------------------------------------------------


def test_second_run_makes_no_denoise_calls_and_writes_identical_files(tmp_path):
    run_dir, _ = _bundle(tmp_path)
    first = _run(run_dir, _clean_llm())
    assert first.exit_code == 0
    files = _files(run_dir)
    assert list((run_dir / "cache" / "denoise").glob("*.json"))
    assert not (run_dir / "cache" / "judge").exists()
    llm = _clean_llm()
    second = _run(run_dir, llm)
    assert second.exit_code == 0
    assert second.denoise_report.judged == 0
    assert second.denoise_report.cached == first.denoise_report.judged
    assert _files(run_dir) == files


def test_second_run_audit_calls_are_fresh_even_when_every_item_is_cached(tmp_path):
    run_dir, _ = _bundle(tmp_path)
    assert _run(run_dir, _clean_llm()).exit_code == 0
    seen = []

    def rule(item):
        seen.append(item)
        return (False, 0.95)

    llm = FakeQueryLLM(judge_rule=rule)
    result = _run(run_dir, llm)
    assert result.exit_code == 0
    assert result.denoise_report.judged == 0
    assert len(seen) == 50 and llm.judge_calls >= 1


# --- budget --------------------------------------------------------------------------------------------------


def test_budget_stop_inside_a_block_leaves_the_rest_unresolved_and_still_audits(tmp_path):
    config = _small_batches(_config())
    probe_dir, _ = _bundle(tmp_path, "probe", n_queries=40)
    full = _run(probe_dir, _clean_llm(), config=config, block_pairs=10)
    assert full.exit_code == 0
    run_dir, _ = _bundle(tmp_path, n_queries=40)
    llm = _clean_llm()
    budget = denoise.DEFAULT_AUDIT_RESERVE_USD + full.denoise_report.spent_usd * 0.7
    result = _run(run_dir, llm, budget=budget, config=config, block_pairs=10)
    assert result.exit_code in (0, 6)
    report = result.denoise_report
    assert report.budget_stopped is True
    assert report.pairs_unresolved > 0 and report.pairs_clean >= 10
    assert report.pairs_clean + report.pairs_dead + report.pairs_unresolved == report.complete_before
    assert report.audit.sampled == 50 and not report.audit.skipped
    assert report.spent_usd <= budget
    order = denoise.denoise_order(_complete(full.pairs), seed=config.training.seed)
    clean_ids = {p.pair_id for p in result.pairs if len(p.negatives) >= N}
    positions = [i for i, p in enumerate(order) if p.pair_id in clean_ids]
    assert positions == list(range(len(positions)))
    assert positions and positions[-1] // 10 < (len(order) - 1) // 10


def test_budget_below_the_audit_reserve_is_refused(tmp_path, capsys):
    run_dir, _ = _bundle(tmp_path)
    llm = _clean_llm()
    assert _run(run_dir, llm, budget=0.5).exit_code == 2
    assert llm.judge_calls == 0
    assert "budget_below_reserve" in capsys.readouterr().err


# --- audit ---------------------------------------------------------------------------------------------------


def test_audit_sample_uses_the_audit_seed_not_42(tmp_path):
    run_dir, _ = _bundle(tmp_path)
    seen = []

    def rule(item):
        seen.append((item.query, item.chunk_text))
        return (False, 0.95)

    result = _run(run_dir, FakeQueryLLM(judge_rule=rule))
    assert result.exit_code == 0
    audit_seen = seen[-50:]
    items = _mined_items(result.pairs)
    expected = random.Random("20261201:fn-audit").sample(items, 50)
    old = random.Random("42:fn-audit").sample(items, 50)
    assert sorted(audit_seen) == sorted(expected)
    assert sorted(expected) != sorted(old)
    assert result.denoise_report.audit_seed == 20261201


def test_audit_failed_exits_6_writes_reports_and_no_pair_file(tmp_path, capsys):
    run_dir, _ = _bundle(tmp_path)
    assert _run(run_dir, _clean_llm()).exit_code == 0
    capsys.readouterr()
    llm = FakeQueryLLM(judge_rule=lambda item: (True, 0.9))
    result = _run(run_dir, llm)
    assert result.exit_code == 6
    assert result.denoise_report.judged == 0 and llm.judge_calls >= 1
    for name in OUTPUTS:
        assert not (run_dir / name).exists()
    manifest = bundle.read_manifest(run_dir)
    for name in OUTPUTS:
        assert name not in manifest.files
    for name in ("mining-report.json", denoise.REPORT_FILE):
        assert manifest.files[name] == bundle.sha256_file(run_dir / name)
    mining = MiningReport.model_validate_json((run_dir / "mining-report.json").read_text())
    assert not mining.fn_audit.passed and mining.fn_audit.answerable == 50
    assert _report(run_dir)["audit"]["passed"] is False
    assert "fn_audit=failed" in capsys.readouterr().out.strip().splitlines()[-1]


def test_too_few_negatives_left_exits_7(tmp_path, capsys):
    run_dir, _ = _bundle(tmp_path)
    llm = FakeQueryLLM(judge_rule=lambda item: (True, 0.9))
    result = _run(run_dir, llm)
    assert result.exit_code == 7
    assert result.denoise_report.negatives_after == 0
    assert result.denoise_report.audit.skipped
    for name in OUTPUTS:
        assert not (run_dir / name).exists()
    assert (run_dir / "mining-report.json").is_file() and (run_dir / denoise.REPORT_FILE).is_file()
    assert "too_few_negatives" in capsys.readouterr().err


# --- determinism, dry run, failures, privacy -----------------------------------------------------------------


def test_outputs_are_identical_at_concurrency_1_and_4(tmp_path):
    outputs = []
    for concurrency in (1, 4):
        run_dir, _ = _bundle(tmp_path, f"c{concurrency}")
        config = _small_batches(_config(max_concurrency=concurrency))
        result = _run(run_dir, FakeQueryLLM(judge_rule=_mixed_rule), config=config, block_pairs=7)
        assert result.exit_code in (0, 6)
        report = _report(run_dir)
        report.pop("run_id")
        outputs.append((_files(run_dir), report))
    assert outputs[0] == outputs[1]


def _mixed_rule(item):
    digest = sum(map(ord, item.query + item.chunk_text))
    if digest % 29 == 0:
        return (False, 0.5)
    return (digest % 23 == 0, 0.9)


def test_dry_run_builds_no_client_and_makes_no_call(tmp_path, monkeypatch, capsys):
    from rag_eval.finetune import llm as llm_module

    def boom(*args, **kwargs):
        raise AssertionError("client built")

    monkeypatch.setattr(llm_module, "AnthropicQueryLLM", boom)
    run_dir, _ = _bundle(tmp_path)
    before = sorted(p.name for p in run_dir.rglob("*"))
    assert denoise.run_denoise(run_dir, budget_usd=5.0, config=_config(), dry_run=True).exit_code == 0
    assert sorted(p.name for p in run_dir.rglob("*")) == before
    out = capsys.readouterr().out
    assert "complete_rows=" in out and "round0_items=" in out and "worst_case_usd=" in out


def test_call_failure_exits_1_and_keeps_the_cache(tmp_path):
    class Failing(FakeQueryLLM):
        def judge_answerability(self, items, *, prompt_version):
            if self.judge_calls >= 2:
                self.judge_calls += 1
                raise LLMCallFailed("anthropic_call_failed: Boom")
            return super().judge_answerability(items, prompt_version=prompt_version)

    run_dir, _ = _bundle(tmp_path)
    config = _small_batches(_config())
    llm = Failing(judge_rule=lambda item: (False, 0.95))
    assert _run(run_dir, llm, config=config).exit_code == 1
    assert list((run_dir / "cache" / "denoise").glob("*.json"))
    for name in (*OUTPUTS, "mining-report.json", denoise.REPORT_FILE):
        assert not (run_dir / name).exists()
    resumed = _run(run_dir, _clean_llm(), config=config)
    assert resumed.exit_code == 0 and resumed.denoise_report.cached > 0


def test_invalid_output_is_retried_once_then_unresolved(tmp_path):
    class Invalid(FakeQueryLLM):
        def judge_answerability(self, items, *, prompt_version):
            self.judge_calls += 1
            if self.judge_calls <= 2:
                raise LLMOutputInvalid("judge_refs_mismatch", Usage(input_tokens=10, output_tokens=1))
            return JudgeResult(
                tuple(AnswerabilityVerdict(answerable=False, confidence=0.95) for _ in items),
                Usage(input_tokens=10, output_tokens=1),
            )

    run_dir, _ = _bundle(tmp_path)
    result = _run(run_dir, Invalid(), block_pairs=5)
    report = result.denoise_report
    assert report.invalid_items == 5 and report.pairs_unresolved == 5
    assert result.exit_code == 0


def test_no_query_or_chunk_text_in_output_or_report(tmp_path, capsys):
    run_dir, chunks = _bundle(tmp_path)
    result = _run(run_dir, FakeQueryLLM(judge_rule=_mixed_rule))
    captured = capsys.readouterr()
    text = captured.out + captured.err + (run_dir / denoise.REPORT_FILE).read_text()
    for chunk in chunks:
        assert chunk.text not in text
    for pair in result.pairs:
        assert pair.anchor not in text
    last = captured.out.strip().splitlines()[-1]
    assert last.startswith("[Finetune] denoise run_id=run-1 complete_before=")
    assert " budget_stopped=false " in last and " fn_audit=" in last


def test_refusals_as_in_mine(tmp_path, capsys):
    run_dir, _ = _bundle(tmp_path)
    llm = _clean_llm()
    assert denoise.run_denoise(run_dir, budget_usd=None, config=_config(), llm=llm).exit_code == 2
    from rag_eval.finetune.config import load_finetune_config

    assert denoise.run_denoise(run_dir, budget_usd=5.0, config=load_finetune_config(), llm=llm).exit_code == 2
    assert denoise.run_denoise(run_dir, budget_usd=5.0, config=_priced_config(fn_audit_sample=0), llm=llm).exit_code == 2
    assert denoise.run_denoise(tmp_path / "missing", budget_usd=5.0, config=_config(), llm=llm).exit_code == 2
    assert llm.judge_calls == 0
    err = capsys.readouterr().err
    assert "budget_required" in err and "prices_unknown" in err and "fn_audit_sample_zero" in err


@pytest.mark.parametrize("argv", [["--bundle", "x", "--block-pairs", "0"], ["--bundle", "x", "--audit-reserve-usd", "-1"]])
def test_main_refuses_bad_numbers(argv):
    assert denoise.main(argv) == 2
