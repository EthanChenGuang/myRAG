"""Budgeted judging of one judge's packets, one request per attempt (the router judge and plain Anthropic requests).

The judge's limit is cumulative over the run directory: before anything is sent, the recorded cost of every record of
that judge key (both rounds, every attempt, valid or not) is charged to the budget. Pending packets (no valid record,
fewer than `max_attempts` attempts) run through `BudgetedCalls`: each call's estimate is reserved before it starts and the
first one that does not fit stops the run (exit 3). An attempt's record is appended as it arrives and its cost charged at
once; a retryable failure (429, 5xx, a dropped connection) is tried again after the shared back-off while attempts are
left and the money spent and reserved stays within the limit. `policy_unavailable` stops the run at once (exit 4); so
does an answer no item can change (401, 402, 403), whose record is not written, so it counts as no attempt.
"""

import random
import threading
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from pydantic import BaseModel, ConfigDict
from rag_sidecar.contracts.golden_review import JudgeRecord, ReviewJudge, ReviewPacket

from rag_eval.finetune.budget import Budget, BudgetStop, cost_usd
from rag_eval.finetune.concurrency import BudgetedCalls
from rag_eval.finetune.llm import Usage
from rag_eval.golden_review.errors import JudgeUnavailable
from rag_eval.golden_review.judges import (
    checked_record,
    load_records,
    matching_records,
    verdict_path,
)
from rag_eval.golden_review.store import append_jsonl

ROUTER_COST_SUFFIX = ".router-cost.jsonl"


def recorded_cost(run_dir: Path, judge: ReviewJudge) -> float:
    """Money the judge's records in the run directory cost: the recorded figure, else its usage at the configured price."""
    total = 0.0
    for round_ in ("first", "fix"):
        for record in load_records(run_dir, judge.key, round_):
            if record.cost_usd is not None:
                total += record.cost_usd
            else:
                usage = Usage(record.usage.input_tokens, record.usage.output_tokens)
                total += cost_usd(usage, judge.price) or 0.0
    return total


class DollarBudget(Budget):
    """A Budget that also reserves and charges amounts in dollars (batch prices and cache tokens do not fit a Usage)."""

    def reserve_usd(self, amount: float) -> bool:
        with self._lock:
            if self.cumulative_usd + self.reserved_usd + amount > self.limit_usd:
                return False
            self.reserved_usd += amount
            return True

    def release_usd(self, amount: float) -> None:
        with self._lock:
            self.reserved_usd = max(0.0, self.reserved_usd - amount)
            if self.reserved_usd < 1e-12:
                self.reserved_usd = 0.0

    def charge_usd(self, amount: float) -> None:
        with self._lock:
            self.spent_usd += max(0.0, amount)


def judge_budget(run_dir: Path, judge: ReviewJudge, limit_usd: float, *, open_reserved_usd: float = 0.0) -> DollarBudget:
    """The judge's budget, first charged with what its records in the run directory cost and with the reservations of
    its batches that are still open."""
    budget = DollarBudget(limit_usd, judge.price)
    budget.prior_usd = recorded_cost(run_dir, judge) + open_reserved_usd
    return budget


def pending_packets(
    packets: Sequence[ReviewPacket],
    run_dir: Path,
    judge_key: str,
    prompt_sha256: str,
    max_attempts: int,
    *,
    in_flight: frozenset[tuple[str, str]] = frozenset(),
) -> list[tuple[ReviewPacket, int]]:
    """Packets still to send with the attempts already recorded for each; (round, packet hash) pairs of an open batch
    are not pending."""
    by_round: dict[str, list[JudgeRecord]] = {}
    out: list[tuple[ReviewPacket, int]] = []
    for packet in packets:
        if packet.round not in by_round:
            by_round[packet.round] = load_records(run_dir, judge_key, packet.round)
        if (packet.round, packet.packet_sha256) in in_flight:
            continue
        existing = matching_records(by_round[packet.round], packet, judge_key, prompt_sha256)
        if any(record.verdict is not None for record in existing) or len(existing) >= max_attempts:
            continue
        out.append((packet, len(existing)))
    return out


def seeded_order(packets: Sequence[ReviewPacket], seed: int | None) -> list[ReviewPacket]:
    ordered = list(packets)
    if seed is not None:
        random.Random(seed).shuffle(ordered)
    return ordered


@dataclass
class JudgeRun:
    sent: int = 0
    verdicts: int = 0
    errors: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    cost_usd: float = 0.0
    left: int = 0
    budget_stopped: bool = False


@dataclass(frozen=True)
class _Done:
    usage: Usage


def _send(client: Any, packet: ReviewPacket, attempt: int, prompt_sha256: str) -> Any:
    send = getattr(client, "send", None)
    if send is not None:
        return send(packet, attempt=attempt, prompt_sha256=prompt_sha256)
    from rag_eval.golden_review.openrouter_client import Attempt

    return Attempt(client.judge_packet(packet, attempt=attempt, prompt_sha256=prompt_sha256))


def run_judge(
    packets: Sequence[ReviewPacket],
    client: Any,
    run_dir: Path,
    prompt_sha256: str,
    *,
    max_attempts: int,
    budget: DollarBudget,
    estimate: Callable[[ReviewPacket], Usage],
    max_concurrency: int = 1,
    limit: int | None = None,
    sleep: Callable[[float], None],
) -> JudgeRun:
    key = client.judge.key
    pending = pending_packets(packets, run_dir, key, prompt_sha256, max_attempts)
    if limit is not None:
        pending = pending[: max(0, limit)]
    attempts_before = {packet.packet_sha256: count for packet, count in pending}
    result = JudgeRun()
    lock = threading.Lock()
    stop = threading.Event()

    def call(packet: ReviewPacket) -> _Done:
        path = verdict_path(run_dir, key, packet.round)
        delay: float | None = None
        for attempt in range(attempts_before[packet.packet_sha256] + 1, max_attempts + 1):
            if stop.is_set():
                raise JudgeUnavailable("stopped: another request of this run stopped it")
            if delay is not None:
                if budget.overcommitted():
                    raise BudgetStop()
                if delay > 0:
                    sleep(delay)
            sent = _send(client, packet, attempt, prompt_sha256)
            if getattr(sent, "stop_run", None):
                stop.set()
                raise JudgeUnavailable(f"judge {key}: {sent.stop_run}; the run stopped and no attempt was counted")
            record = checked_record(sent.record, packet)
            if sent.billed_unknown:
                record = record.model_copy(update={"cost_usd": cost_usd(estimate(packet), budget.price)})
            with lock:
                append_jsonl(path, record)
                if sent.router_cost_usd is not None:
                    _append_router_cost(path, record, sent.router_cost_usd)
                result.sent += 1
                result.input_tokens += record.usage.input_tokens
                result.output_tokens += record.usage.output_tokens
                result.cost_usd += record.cost_usd or 0.0
                if record.verdict is not None:
                    result.verdicts += 1
                else:
                    result.errors += 1
            budget.charge_usd(record.cost_usd or 0.0)
            if record.error == "policy_unavailable":
                stop.set()
                raise JudgeUnavailable(f"judge {key}: no endpoint under the provider policy; nothing was sent another way")
            if record.verdict is not None or not sent.retryable:
                break
            delay = sent.retry_after
        return _Done(Usage())

    calls = BudgetedCalls(
        [packet for packet, _ in pending], call=call, estimate=estimate, budget=budget, max_concurrency=max_concurrency
    )
    for _ in calls:
        pass
    result.budget_stopped = calls.budget_stopped
    result.left = len(pending_packets(packets, run_dir, key, prompt_sha256, max_attempts))
    return result


class RouterCost(BaseModel):
    """The router's own cost figure for one attempt, kept beside the verdict file (the record's cost uses the price)."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    item_id: str
    round: str
    attempt: int
    router_cost_usd: float


def router_cost_path(path: Path) -> Path:
    return path.with_name(path.name.removesuffix(".jsonl") + ROUTER_COST_SUFFIX)


def _append_router_cost(path: Path, record: JudgeRecord, router_cost: float) -> None:
    row = RouterCost(item_id=record.item_id, round=record.round, attempt=record.attempt, router_cost_usd=router_cost)
    append_jsonl(router_cost_path(path), row)
