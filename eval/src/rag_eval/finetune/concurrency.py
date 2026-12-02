"""Bounded, ordered, budgeted dispatch of the fine-tune LLM calls (`max_concurrency` in eval/config/finetune.json).

`BudgetedCalls` runs `call(item)` for each item with at most `max_concurrency` calls in flight on a thread pool, one
process only. Before a call starts, its estimated cost is reserved on the Budget under the Budget's lock; the first item
whose estimate does not fit next to the money already spent and still reserved is not started, and nothing after it is
started either (`budget_stopped`). Results are handed back strictly in item order, and the actual usage is charged and
the reservation released in that same order, so counters, cache writes and the spent total are the same as a sequential
run. A failed attempt that may have been billed is charged its estimate (kind failed_call) and a retryable failure is
tried again, at most MAX_CALL_ATTEMPTS times, while the money spent and still reserved stays within the budget (the
reservation covers the next attempt); otherwise the item ends `budget_stopped`. With `max_concurrency` 1 every call runs inline on the caller's thread, one after the other, which is the
sequential behaviour exactly. If the consumer stops early (an exception or a break), the calls still in flight finish
and their usage is charged before the iteration ends.
"""
import contextlib
import functools
from collections import deque
from collections.abc import Callable, Iterator, Sequence
from concurrent.futures import Future, ThreadPoolExecutor
from dataclasses import dataclass

from rag_eval.finetune.budget import MAX_CALL_ATTEMPTS, Budget, BudgetStop
from rag_eval.finetune.llm import LLMCallFailed, LLMOutputInvalid, Usage

MAX_CONCURRENCY = 32


@dataclass(frozen=True)
class Done[T, R]:
    index: int
    item: T
    result: R | None = None
    error: LLMOutputInvalid | LLMCallFailed | None = None
    budget_stopped: bool = False


def _usage_of(result: object) -> Usage:
    usage = getattr(result, "usage", None)
    return usage if isinstance(usage, Usage) else Usage()


class _Immediate(Future):
    def __init__(self, fn: Callable, arg: object):
        super().__init__()
        try:
            self.set_result(fn(arg))
        except BaseException as exc:  # noqa: BLE001 - re-raised by result() like a pool future
            self.set_exception(exc)


class BudgetedCalls[T, R]:
    def __init__(
        self,
        items: Sequence[T],
        *,
        call: Callable[[T], R],
        estimate: Callable[[T], Usage],
        budget: Budget,
        max_concurrency: int = 1,
    ):
        if not isinstance(max_concurrency, int) or not 1 <= max_concurrency <= MAX_CONCURRENCY:
            raise ValueError(f"max_concurrency must be an integer from 1 to {MAX_CONCURRENCY}")
        self.items = list(items)
        self.call = call
        self.estimate = estimate
        self.budget = budget
        self.max_concurrency = max_concurrency
        self.budget_stopped = False
        self.started = 0

    def __iter__(self) -> Iterator[Done[T, R]]:
        pool = ThreadPoolExecutor(max_workers=self.max_concurrency) if self.max_concurrency > 1 else None
        in_flight: deque[tuple[int, Usage, Future]] = deque()
        next_index = 0
        stop = False
        try:
            while True:
                while not stop and len(in_flight) < self.max_concurrency and next_index < len(self.items):
                    item = self.items[next_index]
                    est = self.estimate(item)
                    if not self.budget.try_reserve(est):
                        self.budget_stopped = True
                        stop = True
                        break
                    self.started += 1
                    attempt = functools.partial(self._attempts, est=est)
                    future = pool.submit(attempt, item) if pool is not None else _Immediate(attempt, item)
                    in_flight.append((next_index, est, future))
                    next_index += 1
                if not in_flight:
                    return
                index, est, future = in_flight.popleft()
                done = self._collect(index, est, future)
                if done.budget_stopped:
                    stop = True
                    continue
                if isinstance(done.error, LLMCallFailed):
                    stop = True
                yield done
        finally:
            while in_flight:
                index, est, future = in_flight.popleft()
                with contextlib.suppress(BaseException):  # the consumer already stopped; only the charge matters
                    self._collect(index, est, future)
            if pool is not None:
                pool.shutdown(wait=True)

    def _attempts(self, item: T, *, est: Usage) -> R:
        for attempt in range(1, MAX_CALL_ATTEMPTS + 1):
            try:
                return self.call(item)
            except LLMCallFailed as exc:
                if exc.billed:
                    self.budget.charge(est, "failed_call")
                if not exc.retryable or attempt == MAX_CALL_ATTEMPTS:
                    raise
                if self.budget.overcommitted():
                    raise BudgetStop() from None
        raise AssertionError("unreachable")

    def _collect(self, index: int, est: Usage, future: Future) -> Done[T, R]:
        item = self.items[index]
        try:
            result = future.result()
        except LLMOutputInvalid as exc:
            self.budget.settle(est, exc.usage, "invalid_output")
            return Done(index, item, error=exc)
        except LLMCallFailed as exc:
            self.budget.release(est)
            return Done(index, item, error=exc)
        except BudgetStop:
            self.budget.release(est)
            self.budget_stopped = True
            return Done(index, item, error=None, budget_stopped=True)
        except BaseException:
            self.budget.release(est)
            raise
        self.budget.settle(est, _usage_of(result))
        return Done(index, item, result=result)
