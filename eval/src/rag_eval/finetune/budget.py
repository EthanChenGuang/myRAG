"""Budget meter and token projection for the fine-tune LLM calls (Phase 6.1 D-06, D-26).

Token estimates come from character counts: DEFAULT_CHARS_PER_TOKEN for alphabetic scripts and
DENSE_SCRIPT_CHARS_PER_TOKEN for scripts written without spaces (Han, kana, Hangul), chosen from the language pack's
script in the registry. Prices come from the price table in eval/config/finetune.json (USD per million tokens); a missing
price makes the cost unknown, and a Budget cannot be enforced without both prices. Reused by `generate`, `filter` (judge)
and the false-negative audit of `mine`. Spend is kept per bundle and command in <bundle>/cache/spend.jsonl, so
--budget-usd caps the cumulative spend across resumed runs, billed but unusable calls included. A failed call that may have
been billed is charged its estimate; retries are made here, not by the SDK, each one checked and charged (charged_call).
A command that spends or writes outputs holds the bundle lock (<bundle>/cache/.lock), so two runs never share a bundle.
"""
import contextlib
import fcntl
import json
import math
import os
import threading
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

from rag_sidecar.contracts.finetune import TokenPrice
from rag_sidecar.contracts.languages import get_language_pack

from rag_eval.finetune.llm import LLMCallFailed, LLMOutputInvalid, Usage

DEFAULT_CHARS_PER_TOKEN = 4.0
DENSE_SCRIPT_CHARS_PER_TOKEN = 1.5
DENSE_SCRIPTS = frozenset({"Hani", "Hans", "Hant", "Hira", "Kana", "Jpan", "Hang", "Kore"})
TOKENS_PER_MILLION = 1_000_000
SPEND_LEDGER = Path("cache") / "spend.jsonl"
BUNDLE_LOCK = Path("cache") / ".lock"
MAX_CALL_ATTEMPTS = 3


class BudgetUnenforceable(ValueError):
    """A budget was requested but the price table cannot turn usage into money."""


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


@dataclass(frozen=True)
class Projection:
    input_tokens: int
    output_tokens: int
    cost_usd: float | None


def project(usage: Usage, price: TokenPrice) -> Projection:
    return Projection(usage.input_tokens, usage.output_tokens, cost_usd(usage, price))


class SpendLedger:
    """Append-only spend record of one command in one bundle; each charged call is one line (amounts and counts only)."""

    def __init__(self, run_dir: Path, command: str):
        self.path = Path(run_dir) / SPEND_LEDGER
        self.command = command

    def total_usd(self) -> float:
        try:
            lines = self.path.read_text(encoding="utf-8").splitlines()
        except FileNotFoundError:
            return 0.0
        total = 0.0
        for line in lines:
            try:
                row = json.loads(line)
            except ValueError:
                continue
            if isinstance(row, dict) and row.get("command") == self.command:
                cost = row.get("cost_usd")
                if isinstance(cost, (int, float)) and math.isfinite(cost) and cost > 0:
                    total += float(cost)
        return total

    def append(self, cost: float, usage: Usage, kind: str = "call") -> None:
        for directory in (self.path.parent.parent, self.path.parent):
            directory.mkdir(mode=0o700, exist_ok=True)
        os.chmod(self.path.parent, 0o700)
        line = json.dumps(
            {
                "command": self.command,
                "cost_usd": cost,
                "kind": kind,
                "input_tokens": usage.input_tokens,
                "output_tokens": usage.output_tokens,
            },
            sort_keys=True,
        )
        fd = os.open(self.path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
        try:
            os.write(fd, (line + "\n").encode("utf-8"))
            os.fsync(fd)
        finally:
            os.close(fd)
        os.chmod(self.path, 0o600)


class Budget:
    """Charges actual usage; would_exceed(estimate) is checked before each call so no call starts past the limit.

    With a ledger, the limit applies to the cumulative spend of every earlier run of the same command on the bundle;
    `spent_usd` is this run's spend and `cumulative_usd` adds the earlier runs. Concurrent callers reserve a call's
    estimate with try_reserve before it starts and settle it (release the reservation, charge the actual usage) when it
    ends; every method takes the same lock. Without reservations it behaves exactly as the sequential meter.
    """

    def __init__(self, limit_usd: float, price: TokenPrice, ledger: SpendLedger | None = None):
        if limit_usd is None or not math.isfinite(limit_usd) or limit_usd < 0:
            raise ValueError("budget limit must be a finite, non-negative USD amount")
        if not prices_known(price):
            raise BudgetUnenforceable("prices_unknown: set input and output prices in finetune.json")
        self.limit_usd = float(limit_usd)
        self.price = price
        self.ledger = ledger
        self.prior_usd = ledger.total_usd() if ledger is not None else 0.0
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

    def settle(self, estimate: Usage, usage: Usage, kind: str = "call") -> float:
        with self._lock:
            self.release(estimate)
            return self.charge(usage, kind)

    def charge(self, usage: Usage, kind: str = "call") -> float:
        with self._lock:
            cost = cost_usd(usage, self.price) or 0.0
            self.spent_usd += cost
            self.usage = self.usage + usage
            if self.ledger is not None:
                self.ledger.append(cost, usage, kind)
            return cost


class BudgetStop(Exception):
    """The next attempt could cross the budget; nothing was called."""


class _Charged(Protocol):
    usage: Usage


def charged_call[T: _Charged](
    meter: Budget, estimate: Usage, call: Callable[[], T], *, attempts: int = MAX_CALL_ATTEMPTS
) -> T:
    """Runs `call` at most `attempts` times. Before each attempt the estimate is checked against the budget (BudgetStop);
    a result or an unusable output is charged its usage; a failure that may have been billed is charged the estimate
    (kind failed_call). Only a retryable failure is tried again; the last failure is re-raised."""
    for attempt in range(1, attempts + 1):
        if meter.would_exceed(estimate):
            raise BudgetStop()
        try:
            result = call()
        except LLMOutputInvalid as exc:
            meter.charge(exc.usage, "invalid_output")
            raise
        except LLMCallFailed as exc:
            if exc.billed:
                meter.charge(estimate, "failed_call")
            if not exc.retryable or attempt == attempts:
                raise
            continue
        meter.charge(result.usage)
        return result
    raise AssertionError("unreachable")


class BundleLocked(Exception):
    """Another run holds the bundle."""


@contextlib.contextmanager
def bundle_lock(run_dir: Path) -> Iterator[None]:
    """Exclusive, non-blocking lock on <bundle>/cache/.lock for the life of the block; released when the process ends,
    also on SIGKILL. A missing bundle directory takes no lock (the command refuses it on its own)."""
    run_dir = Path(run_dir)
    if not run_dir.is_dir():
        yield
        return
    path = run_dir / BUNDLE_LOCK
    path.parent.mkdir(mode=0o700, exist_ok=True)
    fd = os.open(path, os.O_RDWR | os.O_CREAT, 0o600)
    try:
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise BundleLocked() from None
        try:
            yield
        finally:
            fcntl.flock(fd, fcntl.LOCK_UN)
    finally:
        os.close(fd)
