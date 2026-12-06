"""run_stage: the project's own stage runner with the TS runStage vocabulary (D-01, D-04).

A throw stage records `timeout` or `error` and raises StageFailed; a skip stage records `skipped` with reason `timeout` or
`failed` and returns SKIPPED. Every call appends exactly one StageRecord. asyncio.CancelledError is never swallowed. Since plan
08-21 a completed stage can carry a detail (the `detail` callable); a failed stage records none.

gather_cancelling runs awaitables concurrently like asyncio.gather, but when one raises, the others are cancelled and awaited before
the error leaves: on the chosen host (D-22, AWS Lambda) no call may outlive its request.
"""

from __future__ import annotations

import asyncio
import time
from collections.abc import Awaitable, Callable, Sequence
from typing import Any, Literal, TypeVar

from rag_sidecar.retrieval.models import (
    CoreStageName,
    StageFailureReason,
    StageRecord,
    StageRunStatus,
)

T = TypeVar("T")

OnFail = Literal["throw", "skip"]
FailureReason = Literal["timeout", "failed"]


class StageFailed(Exception):
    """A throw stage failed; carries the stage name, the reason and the records written so far (never request content)."""

    def __init__(self, name: CoreStageName, reason: FailureReason, records: list[StageRecord] | None = None) -> None:
        super().__init__(f"stage failed: {name} ({reason})")
        self.name = name
        self.reason = reason
        self.records: tuple[StageRecord, ...] = tuple(records or ())


class _Skipped:
    __slots__ = ()

    def __repr__(self) -> str:
        return "SKIPPED"


SKIPPED = _Skipped()


def offset_ms(started_at: float) -> float:
    return (time.perf_counter() - started_at) * 1000.0


async def run_stage(
    name: CoreStageName,
    timeout_ms: int,
    fn: Callable[[], Awaitable[T]],
    records: list[StageRecord],
    *,
    on_fail: OnFail,
    started_at: float,
    candidates_in: int | None = None,
    candidates_out: Callable[[T], int] | None = None,
    counts: Callable[[T], dict[str, int]] | None = None,
    detail: Callable[[T], str | None] | None = None,
) -> T | _Skipped:
    stage_started = offset_ms(started_at)
    deadline = asyncio.timeout(timeout_ms / 1000.0)
    try:
        async with deadline:
            value = await fn()
        record = StageRecord(
            name=name,
            status="ok",
            started_ms=stage_started,
            ended_ms=offset_ms(started_at),
            candidates_in=candidates_in,
            candidates_out=candidates_out(value) if candidates_out is not None else None,
            counts=counts(value) if counts is not None else None,
            detail=detail(value) if detail is not None else None,
        )
    except asyncio.CancelledError:
        raise
    except Exception as error:
        # As runStage tells a timeout from a failure by its own timer signal, not by the error type.
        reason: FailureReason = "timeout" if deadline.expired() else "failed"
        ended = offset_ms(started_at)
        if on_fail == "throw":
            records.append(
                StageRecord(
                    name=name,
                    status="timeout" if reason == "timeout" else "error",
                    reason=reason,
                    started_ms=stage_started,
                    ended_ms=ended,
                    candidates_in=candidates_in,
                )
            )
            raise StageFailed(name, reason, records) from error
        records.append(
            StageRecord(
                name=name,
                status="skipped",
                reason=reason,
                started_ms=stage_started,
                ended_ms=ended,
                candidates_in=candidates_in,
            )
        )
        return SKIPPED

    records.append(record)
    return value


def record_not_run(
    name: CoreStageName,
    records: list[StageRecord],
    *,
    started_at: float,
    status: StageRunStatus,
    reason: StageFailureReason,
    candidates_in: int | None,
    detail: str | None = None,
) -> StageRecord:
    """A stage that did not run (TS records it with startedAt = endedAt at the current time): one record at the current offset."""
    at = offset_ms(started_at)
    record = StageRecord(
        name=name, status=status, reason=reason, started_ms=at, ended_ms=at, candidates_in=candidates_in, detail=detail
    )
    records.append(record)
    return record


async def gather_cancelling(awaitables: Sequence[Awaitable[Any]]) -> list[Any]:
    """Results in input order. The first error wins: every other awaitable still running is cancelled and awaited, then it is raised.
    A cancellation of the caller cancels and awaits them all the same."""
    tasks = [asyncio.ensure_future(awaitable) for awaitable in awaitables]
    try:
        return list(await asyncio.gather(*tasks))
    except BaseException:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        raise
