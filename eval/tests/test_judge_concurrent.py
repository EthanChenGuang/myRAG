import asyncio
import threading
import time
from pathlib import Path
from typing import Any

import pytest
from judge_stubs import FAIL_MARKER, StubDeepEvalLLM, StubRagasLLM
from test_judge_offline import _golden, _run, _six, _trace

import rag_eval.judge.run as judge_run
from rag_eval.judge.config import JudgeFatalError
from rag_eval.judge.run import run_libraries, write_judge_report


def _sequential(jobs: Any) -> dict[str, Any]:
    return {name: asyncio.run(factory()) for name, factory in jobs.items()}


def _wide() -> tuple[list[Any], list[Any]]:
    golden, traces = _six()
    for index in range(2, 12):
        answerable = index % 3 != 0
        category, item_id = ("general", f"en-general-{index:03d}") if answerable else ("no_answer", f"en-noanswer-{index:03d}")
        golden.append(_golden(item_id, "en", category, answerable=answerable))
        traces.append(_trace(item_id, answer=f"Refunds are accepted within {index} days."))
    golden.append(_golden("en-general-099", "en", "general", answerable=True, text=FAIL_MARKER))
    traces.append(_trace("en-general-099", answer=f"{FAIL_MARKER} answer", contexts=(f"{FAIL_MARKER} context",)))
    return golden, traces


def test_concurrent_report_is_byte_identical_to_the_sequential_report(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    golden, traces = _wide()
    concurrent = _run(golden, traces)
    concurrent_json, concurrent_md = write_judge_report(concurrent, tmp_path / "concurrent")

    monkeypatch.setattr(judge_run, "run_libraries", _sequential)
    sequential = _run(golden, traces)
    sequential_json, sequential_md = write_judge_report(sequential, tmp_path / "sequential")

    assert concurrent == sequential
    assert concurrent_json.read_bytes() == sequential_json.read_bytes()
    assert concurrent_md.read_bytes() == sequential_md.read_bytes()
    assert [(s.item_id, s.library, s.metric) for s in concurrent.items] == [
        (s.item_id, s.library, s.metric) for s in sequential.items
    ]
    assert any(s.skipped_reason == "judge_error" for s in concurrent.items)


def test_the_two_libraries_score_at_the_same_time() -> None:
    ragas_started = threading.Event()
    overlapped: list[bool] = []

    class WaitingDeepEval(StubDeepEvalLLM):
        async def a_generate(self, prompt: str, schema: Any = None) -> Any:
            if not overlapped:
                overlapped.append(await asyncio.to_thread(ragas_started.wait, 10))
            return self._respond(prompt, schema)

    class SignallingRagas(StubRagasLLM):
        async def agenerate(self, prompt: str, response_model: Any) -> Any:
            ragas_started.set()
            return self._respond(prompt, response_model)

    golden, traces = _six()
    _run(golden, traces, deepeval_llm=WaitingDeepEval(), ragas_llm=SignallingRagas())
    assert overlapped and all(overlapped)


class _BlockingRagas(StubRagasLLM):
    def __init__(self) -> None:
        super().__init__()
        self.cancelled = threading.Event()

    async def agenerate(self, prompt: str, response_model: Any) -> Any:
        try:
            await asyncio.sleep(60)
        except asyncio.CancelledError:
            self.cancelled.set()
            raise
        return self._respond(prompt, response_model)


class _BlockingDeepEval(StubDeepEvalLLM):
    def __init__(self) -> None:
        super().__init__()
        self.cancelled = threading.Event()

    async def a_generate(self, prompt: str, schema: Any = None) -> Any:
        try:
            await asyncio.sleep(60)
        except asyncio.CancelledError:
            self.cancelled.set()
            raise
        return self._respond(prompt, schema)


def test_a_fatal_error_in_deepeval_cancels_ragas_and_is_raised() -> None:
    class RejectingDeepEval(StubDeepEvalLLM):
        async def a_generate(self, prompt: str, schema: Any = None) -> Any:
            await asyncio.sleep(0.05)
            raise JudgeFatalError("provider rejected the credentials (HTTP 401)")

    ragas = _BlockingRagas()
    golden, traces = _six()
    started = time.monotonic()
    with pytest.raises(JudgeFatalError, match="HTTP 401"):
        _run(golden, traces, deepeval_llm=RejectingDeepEval(), ragas_llm=ragas)
    assert time.monotonic() - started < 30
    assert ragas.cancelled.is_set()


def test_a_fatal_error_in_ragas_cancels_deepeval_and_is_raised() -> None:
    class RejectingRagas(StubRagasLLM):
        async def agenerate(self, prompt: str, response_model: Any) -> Any:
            await asyncio.sleep(0.05)
            raise JudgeFatalError("provider rejected the credentials (HTTP 403)")

    deepeval = _BlockingDeepEval()
    golden, traces = _six()
    started = time.monotonic()
    with pytest.raises(JudgeFatalError, match="HTTP 403"):
        _run(golden, traces, deepeval_llm=deepeval, ragas_llm=RejectingRagas())
    assert time.monotonic() - started < 30
    assert deepeval.cancelled.is_set()


def test_per_item_errors_in_one_library_leave_the_other_librarys_scores_unchanged() -> None:
    class FlakyDeepEval(StubDeepEvalLLM):
        async def a_generate(self, prompt: str, schema: Any = None) -> Any:
            if "zh" in prompt or "三十" in prompt:
                raise TimeoutError("judge call timed out")
            return self._respond(prompt, schema)

    golden, traces = _six()
    clean = _run(golden, traces)
    flaky = _run(golden, traces, deepeval_llm=FlakyDeepEval())
    ragas_clean = [s for s in clean.items if s.library == "ragas"]
    ragas_flaky = [s for s in flaky.items if s.library == "ragas"]
    assert ragas_flaky == ragas_clean
    zh_deepeval = [s for s in flaky.items if s.library == "deepeval" and s.item_id == "zh-general-001"]
    assert zh_deepeval and all(s.skipped_reason == "judge_error" for s in zh_deepeval)
    assert flaky.overall["ragas.faithfulness"] == clean.overall["ragas.faithfulness"]


def test_run_libraries_raises_the_first_error_in_jobs_order_when_both_fail() -> None:
    barrier = threading.Barrier(2, timeout=10)

    async def fails(error: Exception) -> Any:
        barrier.wait()
        raise error

    with pytest.raises(JudgeFatalError, match="first"):
        run_libraries({"deepeval": lambda: fails(JudgeFatalError("first")), "ragas": lambda: fails(ValueError("second"))})


def test_run_libraries_returns_every_library_keyed_by_name() -> None:
    async def outcome(name: str, delay: float) -> Any:
        await asyncio.sleep(delay)
        return {(name, "faithfulness"): (1.0, None)}

    result = run_libraries({"deepeval": lambda: outcome("a", 0.05), "ragas": lambda: outcome("b", 0.0)})
    assert list(result) == ["deepeval", "ragas"]
    assert result["deepeval"] == {("a", "faithfulness"): (1.0, None)}
