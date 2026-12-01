"""Budget meter and token projection for the fine-tune LLM calls (Phase 6.1 D-06, D-26).

Token estimates come from character counts: DEFAULT_CHARS_PER_TOKEN for alphabetic scripts and
DENSE_SCRIPT_CHARS_PER_TOKEN for scripts written without spaces (Han, kana, Hangul), chosen from the language pack's
script in the registry. Prices come from the price table in eval/config/finetune.json (USD per million tokens); a missing
price makes the cost unknown, and a Budget cannot be enforced without both prices. Reused by `generate`, `filter` (judge)
and the false-negative audit of `mine`. Spend is kept per bundle and command in <bundle>/cache/spend.jsonl, so
--budget-usd caps the cumulative spend across resumed runs, billed but unusable calls included.
"""
import json
import math
import os
from dataclasses import dataclass
from pathlib import Path

from rag_sidecar.contracts.finetune import TokenPrice
from rag_sidecar.contracts.languages import get_language_pack

from rag_eval.finetune.llm import Usage

DEFAULT_CHARS_PER_TOKEN = 4.0
DENSE_SCRIPT_CHARS_PER_TOKEN = 1.5
DENSE_SCRIPTS = frozenset({"Hani", "Hans", "Hant", "Hira", "Kana", "Jpan", "Hang", "Kore"})
TOKENS_PER_MILLION = 1_000_000
SPEND_LEDGER = Path("cache") / "spend.jsonl"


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

    def append(self, cost: float, usage: Usage) -> None:
        for directory in (self.path.parent.parent, self.path.parent):
            directory.mkdir(mode=0o700, exist_ok=True)
        os.chmod(self.path.parent, 0o700)
        line = json.dumps(
            {
                "command": self.command,
                "cost_usd": cost,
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
    `spent_usd` is this run's spend and `cumulative_usd` adds the earlier runs.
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
        self.usage = Usage()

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
        return self.cumulative_usd + (cost_usd(estimate, self.price) or 0.0) > self.limit_usd

    def charge(self, usage: Usage) -> float:
        cost = cost_usd(usage, self.price) or 0.0
        self.spent_usd += cost
        self.usage = self.usage + usage
        if self.ledger is not None:
            self.ledger.append(cost, usage)
        return cost
