"""Optional request concurrency for the fine-tune LLM calls (`max_concurrency`, default 1)."""
import random
import threading
import time
from pathlib import Path

import pytest
import test_finetune_filters as filter_tests
import test_finetune_generate as generate_tests
from finetune_fakes import FakeQueryLLM
from pydantic import ValidationError
from rag_sidecar.contracts.finetune import (
    FinetuneConfig,
    FinetuneNegative,
    FinetunePair,
    TokenPrice,
)

from rag_eval.finetune import filters, generate, kit, llm, miner
from rag_eval.finetune.budget import Budget
from rag_eval.finetune.concurrency import BudgetedCalls
from rag_eval.finetune.config import DEFAULT_CONFIG_PATH, load_finetune_config
from rag_eval.finetune.llm import LLMCallFailed, LLMOutputInvalid, Usage

PRICE = TokenPrice(input_usd_per_mtok=1.0, output_usd_per_mtok=1.0)


class ConcurrentFake(FakeQueryLLM):
    """FakeQueryLLM that is safe on several threads, sleeps a random, seeded time and records peak concurrency."""

    def __init__(self, *args, seed: int = 0, **kwargs):
        super().__init__(*args, **kwargs)
        self._lock = threading.Lock()
        self._rng = random.Random(seed)
        self.in_flight = 0
        self.peak = 0
        self.threads: set[int] = set()

    def _enter(self) -> float:
        with self._lock:
            self.in_flight += 1
            self.peak = max(self.peak, self.in_flight)
            self.threads.add(threading.get_ident())
            return self._rng.uniform(0, 0.01)

    def _leave(self) -> None:
        with self._lock:
            self.in_flight -= 1

    def submit_queries(self, request):
        time.sleep(self._enter())
        try:
            with self._lock:
                return super().submit_queries(request)
        finally:
            self._leave()

    def judge_answerability(self, items, *, prompt_version):
        time.sleep(self._enter())
        try:
            with self._lock:
                return super().judge_answerability(items, prompt_version=prompt_version)
        finally:
            self._leave()


def _with(config: FinetuneConfig, n: int) -> FinetuneConfig:
    return config.model_copy(update={"max_concurrency": n})


def _tree(run_dir: Path) -> dict[str, bytes]:
    return {str(p.relative_to(run_dir)): p.read_bytes() for p in sorted(run_dir.rglob("*")) if p.is_file()}


# --- config ----------------------------------------------------------------------------------------------------


def test_max_concurrency_defaults_to_one_and_is_bounded():
    config = load_finetune_config()
    assert config.max_concurrency == 1
    assert "max_concurrency" not in DEFAULT_CONFIG_PATH.read_text()
    data = config.model_dump(mode="json")
    for bad in (0, 33, 1.5):
        with pytest.raises(ValidationError):
            FinetuneConfig.model_validate({**data, "max_concurrency": bad})
    assert FinetuneConfig.model_validate({**data, "max_concurrency": 8}).max_concurrency == 8


def test_config_hash_ignores_max_concurrency():
    config = load_finetune_config()
    assert kit.config_sha256(_with(config, 8)) == kit.config_sha256(config)


# --- runner ----------------------------------------------------------------------------------------------------


def test_concurrency_one_runs_every_call_inline_on_the_caller_thread():
    caller = threading.get_ident()
    seen = []

    def call(item):
        seen.append((item, threading.get_ident()))
        return item

    budget = Budget(1.0, PRICE)
    results = [done.result for done in BudgetedCalls(range(5), call=call, estimate=lambda _: Usage(1, 1), budget=budget)]
    assert results == [0, 1, 2, 3, 4]
    assert seen == [(i, caller) for i in range(5)]


def test_results_come_back_in_item_order_whatever_order_calls_finish():
    rng = random.Random(7)
    delays = [rng.uniform(0, 0.02) for _ in range(40)]

    def call(item):
        time.sleep(delays[item])
        return item

    budget = Budget(1.0, PRICE)
    runner = BudgetedCalls(range(40), call=call, estimate=lambda _: Usage(1, 1), budget=budget, max_concurrency=8)
    assert [done.index for done in runner] == list(range(40))
    assert budget.reserved_usd == 0.0


def test_concurrent_calls_never_reserve_past_the_budget():
    estimate = Usage(input_tokens=500_000, output_tokens=500_000)  # $1 at PRICE
    lock = threading.Lock()
    state = {"in_flight": 0, "peak": 0, "started": 0}

    def call(item):
        with lock:
            state["in_flight"] += 1
            state["started"] += 1
            state["peak"] = max(state["peak"], state["in_flight"])
            committed = budget.spent_usd + budget.reserved_usd
        assert committed <= budget.limit_usd + 1e-9
        time.sleep(0.005)
        with lock:
            state["in_flight"] -= 1
        return llm.JudgeResult((), estimate)

    budget = Budget(7.5, PRICE)
    runner = BudgetedCalls(range(20), call=call, estimate=lambda _: estimate, budget=budget, max_concurrency=4)
    done = list(runner)
    assert len(done) == 7 and state["started"] == 7
    assert runner.budget_stopped
    assert state["peak"] <= 4
    assert budget.spent_usd == pytest.approx(7.0) and budget.spent_usd <= budget.limit_usd
    assert budget.reserved_usd == 0.0


def test_budget_stop_starts_the_same_calls_as_a_sequential_run():
    estimate = Usage(input_tokens=300_000, output_tokens=200_000)

    def run(n):
        budget = Budget(3.2, PRICE)
        runner = BudgetedCalls(
            range(12), call=lambda i: llm.JudgeResult((), estimate), estimate=lambda _: estimate, budget=budget,
            max_concurrency=n,
        )
        return [d.index for d in runner], runner.budget_stopped, budget.spent_usd

    assert run(1) == run(5) == (list(range(6)), True, pytest.approx(3.0))


def test_a_failed_call_stops_dispatch_and_in_flight_usage_is_still_charged():
    estimate = Usage(10, 10)

    def call(item):
        if item == 2:
            raise LLMCallFailed("anthropic_call_failed: stub")
        if item == 3:
            raise LLMOutputInvalid("schema_invalid", Usage(5, 5))
        return llm.JudgeResult((), estimate)

    budget = Budget(1.0, PRICE)
    runner = BudgetedCalls(range(50), call=call, estimate=lambda _: estimate, budget=budget, max_concurrency=4)
    seen = []
    for done in runner:
        seen.append(done.index)
        if isinstance(done.error, LLMCallFailed):
            break
    assert seen == [0, 1, 2]
    assert runner.started <= 6
    assert budget.reserved_usd == 0.0
    assert budget.usage.input_tokens >= 20


def test_invalid_max_concurrency_is_refused():
    for bad in (0, 33):
        with pytest.raises(ValueError):
            BudgetedCalls([], call=lambda i: i, estimate=lambda _: Usage(), budget=Budget(1.0, PRICE), max_concurrency=bad)


# --- generate, filter, mining audit ---------------------------------------------------------------------------


def _generate_config(n: int) -> FinetuneConfig:
    return _with(generate_tests._config(batch_chars=1000, **generate_tests.PRICED), n)


def test_generate_with_concurrency_writes_the_same_bytes_as_sequential(tmp_path):
    sequential_dir = generate_tests._bundle(tmp_path / "seq")
    concurrent_dir = generate_tests._bundle(tmp_path / "par")
    seq_llm, par_llm = FakeQueryLLM(), ConcurrentFake(seed=3)
    assert generate.run_generate(sequential_dir, budget_usd=5.0, llm=seq_llm, config=_generate_config(1)).exit_code == 0
    assert generate.run_generate(concurrent_dir, budget_usd=5.0, llm=par_llm, config=_generate_config(4)).exit_code == 0
    assert seq_llm.generate_calls == par_llm.generate_calls >= 3
    assert par_llm.peak > 1
    assert _tree(concurrent_dir) == _tree(sequential_dir)


def test_generate_default_config_equals_explicit_concurrency_one(tmp_path):
    default_dir = generate_tests._bundle(tmp_path / "default")
    one_dir = generate_tests._bundle(tmp_path / "one")
    base = generate_tests._config(batch_chars=1000, **generate_tests.PRICED)
    assert generate.run_generate(default_dir, budget_usd=5.0, llm=FakeQueryLLM(), config=base).exit_code == 0
    assert generate.run_generate(one_dir, budget_usd=5.0, llm=FakeQueryLLM(), config=_with(base, 1)).exit_code == 0
    assert _tree(one_dir) == _tree(default_dir)


def test_generate_budget_stop_with_concurrency_matches_sequential(tmp_path):
    probe = generate_tests._config(batch_chars=1000, **generate_tests.PRICED)
    batches = generate.plan_batches(generate.load_chunks(generate_tests._bundle(tmp_path / "probe")), probe)
    estimate = generate.worst_case_batch_usage(batches[0], probe)
    per_token = 0.00006 / (estimate.input_tokens + estimate.output_tokens) * 1_000_000
    priced = generate_tests._config(batch_chars=1000, input_price=per_token, output_price=per_token)
    trees = []
    for n in (1, 4):
        run_dir = generate_tests._bundle(tmp_path / f"n{n}")
        fake = ConcurrentFake(usage_override=estimate) if n > 1 else FakeQueryLLM(usage_override=estimate)
        result = generate.run_generate(run_dir, budget_usd=0.0001, llm=fake, config=_with(priced, n))
        assert result.exit_code == 5 and fake.generate_calls == 1
        trees.append(_tree(run_dir))
    assert trees[0] == trees[1]


def test_filter_with_concurrency_writes_the_same_bytes_as_sequential(tmp_path, monkeypatch):
    monkeypatch.setattr(filters, "plan_judge_batches", lambda pending, _chars: [[c] for c in pending])
    trees, calls = [], []
    for n in (1, 4):
        run_dir, _, _ = filter_tests._filter_bundle(tmp_path / f"n{n}")
        seen: list = []
        fake = ConcurrentFake(judge_rule=filter_tests._judge_rule(seen), seed=5)
        assert filters.run_filter(run_dir, budget_usd=1.0, llm=fake, config=_with(filter_tests._priced(), n)).exit_code == 0
        calls.append(fake.judge_calls)
        trees.append(_tree(run_dir))
    assert calls[0] == calls[1] > 1
    assert trees[0] == trees[1]


def _audit_pairs(n: int) -> list[FinetunePair]:
    pairs = []
    for i in range(n):
        pairs.append(
            FinetunePair(
                pair_id=f"pair-{i:03d}",
                tenant_key="s:default",
                language="en",
                positive_language="en",
                anchor=f"which neutral sample record is number {i}",
                positive=f"The neutral sample record number {i} has three generic attributes.",
                positive_chunk_id=f"chunk-{i:03d}",
                negatives=[
                    FinetuneNegative(
                        chunk_id=f"chunk-{i:03d}-n{k}",
                        negative_source="mined",
                        text=f"A different neutral record {i}-{k} lists unrelated generic attributes.",
                    )
                    for k in range(3)
                ],
                source="synthetic",
                split="train",
                weight=1,
            )
        )
    return pairs


def test_mining_audit_with_concurrency_matches_sequential():
    pairs = _audit_pairs(30)

    def rule(item):
        return ("-1 " in item.chunk_text or "-0 " in item.chunk_text and item.query.endswith("7"), 0.9)

    audits = []
    for n in (1, 4):
        fake = ConcurrentFake(judge_rule=rule, seed=9) if n > 1 else FakeQueryLLM(judge_rule=rule)
        budget = Budget(5.0, PRICE)
        audits.append(
            miner.run_fn_audit(
                pairs, llm=fake, budget=budget, sample_size=50, max_upper=0.9, seed=1,
                prompt_version="ft-judge-v1", batch_chars=1000, max_concurrency=n,
            )
        )
        assert fake.judge_calls > 1
    assert audits[0] == audits[1]


# --- rate limit backoff ----------------------------------------------------------------------------------------


class _RateLimited(Exception):
    def __init__(self, status: int, headers: dict | None = None):
        super().__init__(f"status {status}")
        self.status_code = status
        self.response = type("R", (), {"headers": headers or {}, "status_code": status})()


class _FlakyMessages:
    def __init__(self, errors: list[Exception], response):
        self.errors = list(errors)
        self.response = response
        self.calls = 0

    def create(self, **kwargs):
        self.calls += 1
        if self.errors:
            raise self.errors.pop(0)
        return self.response


def _flaky_adapter(monkeypatch, errors):
    monkeypatch.setenv(llm.API_KEY_ENV, "sk-ant-placeholder-0000-not-a-real-key")
    messages = _FlakyMessages(errors, generate_tests._response(llm.JUDGE_TOOL, {"items": [{"ref": 0, "answerable": True, "confidence": 0.8}]}))
    now = [0.0]
    sleeps: list[float] = []

    def sleep(seconds):
        sleeps.append(round(seconds, 6))
        now[0] += seconds

    adapter = llm.AnthropicQueryLLM(
        load_finetune_config(),
        client_factory=lambda key: type("C", (), {"messages": messages})(),
        sleep=sleep,
        clock=lambda: now[0],
    )
    return adapter, messages, sleeps


ITEM = [llm.JudgeItem(ref=0, query="which sample record is this", language="en", chunk_text="A neutral sample record.")]


def test_429_and_529_back_off_by_retry_after_then_succeed(monkeypatch):
    adapter, messages, sleeps = _flaky_adapter(
        monkeypatch, [_RateLimited(429, {"retry-after": "3"}), _RateLimited(529, {"retry-after-ms": "1500"}), _RateLimited(529)]
    )
    result = adapter.judge_answerability(ITEM, prompt_version="ft-judge-v1")
    assert result.verdicts[0].answerable is True
    assert messages.calls == 4
    assert sleeps == [3.0, 1.5, llm.BACKOFF_BASE_SECONDS * 4]


def test_other_errors_and_exhausted_retries_fail_without_waiting(monkeypatch):
    adapter, messages, sleeps = _flaky_adapter(monkeypatch, [_RateLimited(400)])
    with pytest.raises(LLMCallFailed):
        adapter.judge_answerability(ITEM, prompt_version="ft-judge-v1")
    assert messages.calls == 1 and sleeps == []

    adapter, messages, sleeps = _flaky_adapter(monkeypatch, [_RateLimited(429, {"retry-after": "1"})] * (llm.MAX_RATE_RETRIES + 1))
    with pytest.raises(LLMCallFailed):
        adapter.judge_answerability(ITEM, prompt_version="ft-judge-v1")
    assert messages.calls == llm.MAX_RATE_RETRIES + 1 and len(sleeps) == llm.MAX_RATE_RETRIES


def test_retry_delay_is_capped_and_none_for_other_statuses():
    assert llm.retry_delay_seconds(_RateLimited(429, {"retry-after": "9999"}), 0) == llm.MAX_BACKOFF_SECONDS
    assert llm.retry_delay_seconds(_RateLimited(529, {"retry-after": "soon"}), 1) == llm.BACKOFF_BASE_SECONDS * 2
    assert llm.retry_delay_seconds(_RateLimited(500), 0) is None
    assert llm.retry_delay_seconds(ValueError("x"), 0) is None
