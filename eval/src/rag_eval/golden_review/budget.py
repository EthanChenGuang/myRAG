"""The review tool's own spend limit: cost from usage and prices, a cumulative Budget, and budgeted concurrent calls.

The tool keeps this module so it does not depend on the version of `rag_eval.finetune.budget` and
`rag_eval.finetune.concurrency` a branch carries. Token estimates come from character counts: DEFAULT_CHARS_PER_TOKEN for
alphabetic scripts, DENSE_SCRIPT_CHARS_PER_TOKEN for scripts written without spaces (Han, kana, Hangul), chosen from the
language pack's script in the registry. A missing price makes the cost unknown, and a Budget cannot be enforced without
both prices.

The limit is cumulative: `prior_usd` is what earlier runs already cost (the caller sets it from its records),
`spent_usd` is this run's spend and `cumulative_usd` adds the two. Concurrent callers reserve a call's estimate before it
starts and settle it (release the reservation, charge the actual usage) when it ends; every method takes the same lock.
`BudgetedCalls` starts no call whose estimate does not fit next to the money already spent and still reserved, and
nothing after it either (`budget_stopped`); a call that raises BudgetStop ends the same way. Results are handed back in
item order and charged in that order. With `max_concurrency` 1 every call runs inline on the caller's thread.
"""

import contextlib
import math
import threading
from collections import deque
from collections.abc import Callable, Iterator, Sequence
from concurrent.futures import Future, ThreadPoolExecutor
from dataclasses import dataclass

from rag_sidecar.contracts.finetune import TokenPrice
from rag_sidecar.contracts.languages import get_language_pack

from rag_eval.finetune.llm import Usage

DEFAULT_CHARS_PER_TOKEN = 4.0
DENSE_SCRIPT_CHARS_PER_TOKEN = 1.5
DENSE_SCRIPTS = frozenset({"Hani", "Hans", "Hant", "Hira", "Kana", "Jpan", "Hang", "Kore"})
TOKENS_PER_MILLION = 1_000_000
MAX_CONCURRENCY = 32


class BudgetUnenforceable(ValueError):
    """A budget was requested but the price table cannot turn usage into money."""


class BudgetStop(Exception):
    """The next attempt could cross the budget; nothing was called."""


def chars_per_token(language: str) -> float:
    pack = get_language_pack(language)
    if pack is not None and pack.script in DENSE_SCRIPTS:
        return DENSE_SCRIPT_CHARS_PER_TOKEN
    return DEFAULT_CHARS_PER_TOKEN


def estimate_tokens(text: str, language: str) -> int:
    if not text:
        return 0
    return math.ceil(len(text) / chars_per_token(language))


def prices_known(price: TokenPrice) -> bool:
    return price.input_usd_per_mtok is not None and price.output_usd_per_mtok is not None


def cost_usd(usage: Usage, price: TokenPrice) -> float | None:
    if not prices_known(price):
        return None
    return (
        usage.input_tokens * price.input_usd_per_mtok + usage.output_tokens * price.output_usd_per_mtok
    ) / TOKENS_PER_MILLION


class Budget:
    """Charges actual usage against a limit that also counts `prior_usd`; no call starts past the limit."""

    def __init__(self, limit_usd: float, price: TokenPrice):
        if limit_usd is None or not math.isfinite(limit_usd) or limit_usd < 0:
            raise ValueError("budget limit must be a finite, non-negative USD amount")
        if not prices_known(price):
            raise BudgetUnenforceable("prices_unknown: set input and output prices in the configuration")
        self.limit_usd = float(limit_usd)
        self.price = price
        self.prior_usd = 0.0
        self.spent_usd = 0.0
        self.reserved_usd = 0.0
        self.usage = Usage()
        self._lock = threading.RLock()

    @property
    def cumulative_usd(self) -> float:
        return self.prior_usd + self.spent_usd

    @property
    def remaining_usd(self) -> float:
        return max(0.0, self.limit_usd - self.cumulative_usd)

    @property
    def exhausted(self) -> bool:
        return self.cumulative_usd >= self.limit_usd

    def would_exceed(self, estimate: Usage) -> bool:
        with self._lock:
            return self.cumulative_usd + self.reserved_usd + (cost_usd(estimate, self.price) or 0.0) > self.limit_usd

    def overcommitted(self) -> bool:
        """True when the money spent and still reserved already passes the limit."""
        with self._lock:
            return self.cumulative_usd + self.reserved_usd > self.limit_usd

    def try_reserve(self, estimate: Usage) -> bool:
        """Reserves the estimate when it fits next to what is spent and reserved; False (nothing reserved) otherwise."""
        with self._lock:
            if self.would_exceed(estimate):
                return False
            self.reserved_usd += cost_usd(estimate, self.price) or 0.0
            return True

    def release(self, estimate: Usage) -> None:
        with self._lock:
            self.reserved_usd = max(0.0, self.reserved_usd - (cost_usd(estimate, self.price) or 0.0))
            if self.reserved_usd < 1e-12:
                self.reserved_usd = 0.0

    def settle(self, estimate: Usage, usage: Usage) -> float:
        with self._lock:
            self.release(estimate)
            return self.charge(usage)

    def charge(self, usage: Usage) -> float:
        with self._lock:
            cost = cost_usd(usage, self.price) or 0.0
            self.spent_usd += cost
            self.usage = self.usage + usage
            return cost


@dataclass(frozen=True)
class Done[T, R]:
    index: int
    item: T
    result: R | None = None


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
                    future = pool.submit(self.call, item) if pool is not None else _Immediate(self.call, item)
                    in_flight.append((next_index, est, future))
                    next_index += 1
                if not in_flight:
                    return
                index, est, future = in_flight.popleft()
                done = self._collect(index, est, future)
                if done is None:
                    stop = True
                    continue
                yield done
        finally:
            while in_flight:
                index, est, future = in_flight.popleft()
                with contextlib.suppress(BaseException):  # the consumer already stopped; only the charge matters
                    self._collect(index, est, future)
            if pool is not None:
                pool.shutdown(wait=True)

    def _collect(self, index: int, est: Usage, future: Future) -> Done[T, R] | None:
        item = self.items[index]
        try:
            result = future.result()
        except BudgetStop:
            self.budget.release(est)
            self.budget_stopped = True
            return None
        except BaseException:
            self.budget.release(est)
            raise
        self.budget.settle(est, _usage_of(result))
        return Done(index, item, result=result)
