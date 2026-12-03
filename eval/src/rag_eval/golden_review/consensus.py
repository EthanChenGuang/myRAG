"""Consensus classes, the audit draw and the queue order (gates G27-4 to G27-8). Pure functions: no clock, no network,
no file. An item is never kept without the accept of a judge whose vendor is not the drafter's."""

import math
import random
from collections.abc import Mapping, Sequence
from itertools import combinations
from typing import Any

from rag_sidecar.contracts.golden_review import (
    AuditResult,
    AuditStrata,
    ConsensusConfig,
    ConsensusRecord,
    DropAuditResult,
    JudgeOutcome,
    JudgeRecord,
    PairAgreement,
    QueueCorrection,
    ReviewJudge,
    ReviewQueue,
    ReviewQueueEntry,
    canonical_sha256,
    queue_digest,
)

from rag_eval.stats import cohen_kappa

STRATA = ("no_answer", "multi_span", "other")


def independent_keys(judges: Sequence[ReviewJudge], consensus: ConsensusConfig) -> set[str]:
    return {judge.key for judge in judges if judge.vendor != consensus.drafter_vendor}


def classify(
    verdicts: Mapping[str, JudgeRecord | None],
    judges: Sequence[ReviewJudge],
    consensus: ConsensusConfig,
    *,
    item_id: str,
    packet_sha256: str,
) -> ConsensusRecord:
    """The consensus class of one item from the selected record of each judge (None: no record)."""
    independent = independent_keys(judges, consensus)
    outcomes: list[JudgeOutcome] = []
    gap = None
    accepts = rejects = independent_accepts = 0
    for judge in judges:
        record = verdicts.get(judge.key)
        if record is None or record.verdict is None:
            kind = "missing" if record is None else record.error
            gap = gap or kind
            outcomes.append(JudgeOutcome(judge=judge.key, outcome=kind))
            continue
        overall = record.verdict.overall
        outcomes.append(JudgeOutcome(judge=judge.key, outcome=overall))
        if overall == "accept":
            accepts += 1
            independent_accepts += judge.key in independent
        else:
            rejects += 1
    valid = accepts + rejects
    if valid < consensus.min_valid_verdicts or gap is not None:
        klass = "owner_queue"
    elif consensus.rule == "unanimous":
        if accepts == valid and independent_accepts >= consensus.min_independent_accepts:
            klass = "consensus_keep"
        elif rejects == valid:
            klass = "consensus_drop"
        else:
            klass = "owner_queue"
    else:
        if accepts >= 2 and independent_accepts >= consensus.min_independent_accepts:
            klass = "consensus_keep"
        elif rejects >= 2:
            klass = "consensus_drop"
        else:
            klass = "owner_queue"
    return ConsensusRecord(
        item_id=item_id,
        consensus_class=klass,
        rule=consensus.rule,
        packet_sha256=packet_sha256,
        outcomes=outcomes,
        accepts=accepts,
        rejects=rejects,
        valid=valid,
        independent_accepts=independent_accepts,
        gap=gap,
    )


def _seeded_order(ids: Sequence[str], seed: int, salt: str) -> list[str]:
    ordered = sorted(ids)
    random.Random(f"{seed}:{salt}").shuffle(ordered)
    return ordered


def draw_audit(keep_ids: Mapping[str, str], sizes: AuditStrata, seed: int) -> list[str]:
    """A seeded, stratified sample of kept items: `keep_ids` maps each consensus-keep item to its stratum
    (no_answer, multi_span or other); a stratum smaller than its size is taken whole. Sorted by item id."""
    drawn: list[str] = []
    for stratum in STRATA:
        members = [item_id for item_id, name in keep_ids.items() if name == stratum]
        drawn.extend(_seeded_order(members, seed, f"audit:{stratum}")[: getattr(sizes, stratum)])
    return sorted(drawn)


def draw_drop_audit(drop_ids: Sequence[str], size: int, seed: int) -> list[str]:
    return sorted(_seeded_order(list(drop_ids), seed, "drop-audit")[:size])


def draw_second_audit(keep_ids: Sequence[str], first: Sequence[str], size: int, seed: int) -> list[str]:
    """The second sample of the keep audit: same seed, drawn from the kept items the first sample did not show."""
    shown = set(first)
    rest = [item_id for item_id in keep_ids if item_id not in shown]
    return sorted(_seeded_order(rest, seed, "audit:second")[:size])


def queue_order(entries: Sequence[ReviewQueueEntry]) -> list[ReviewQueueEntry]:
    """Audit items first (by item id), then queue items by the number of accepts, most first, ties by item id."""
    audit = sorted((entry for entry in entries if entry.audit is not None), key=lambda entry: entry.item_id)
    queue = sorted(
        (entry for entry in entries if entry.audit is None), key=lambda entry: (-entry.accepts, entry.item_id)
    )
    return [*audit, *queue]


def verdicts_digest(records: Mapping[str, JudgeRecord | None]) -> str:
    """The canonical SHA-256 of what the page shows of each judge: its selected verdict, or its error kind."""
    shown: dict[str, Any] = {}
    for key, record in sorted(records.items()):
        if record is None:
            shown[key] = None
        elif record.verdict is not None:
            shown[key] = record.verdict.model_dump(mode="json")
        else:
            shown[key] = {"error": record.error}
    return canonical_sha256(shown)


EMPTY_VERDICTS_SHA256 = canonical_sha256({})


def build_queue(
    consensus_rows: Sequence[ConsensusRecord],
    strata: Mapping[str, str],
    corrections: Mapping[str, list[QueueCorrection]],
    config: ConsensusConfig,
    *,
    second_sample: bool = False,
    second_ids: Sequence[str] | None = None,
    verdicts: Mapping[str, str] | None = None,
) -> ReviewQueue:
    """The owner's queue: the keep audit, the drop audit and every owner-queue item, in queue order. Each entry carries
    its packet hash and `verdicts` (item id to `verdicts_digest`), so the queue hash changes with the page's content.
    The second keep sample is `second_ids` when given (the sample drawn earlier), else drawn when `second_sample`."""
    verdicts = verdicts or {}
    keep = {row.item_id: strata[row.item_id] for row in consensus_rows if row.consensus_class == "consensus_keep"}
    drops = [row.item_id for row in consensus_rows if row.consensus_class == "consensus_drop"]
    rows = {row.item_id: row for row in consensus_rows}
    first = draw_audit(keep, config.audit_strata, config.audit_seed)
    if second_ids is not None:
        second = sorted(item_id for item_id in set(second_ids) if item_id in keep and item_id not in first)
    elif second_sample:
        second = draw_second_audit(sorted(keep), first, config.audit_second_size, config.audit_seed)
    else:
        second = []
    drop_audit = draw_drop_audit(drops, config.drop_audit_size, config.audit_seed)

    def entry(item_id: str, **fields: Any) -> ReviewQueueEntry:
        row = rows[item_id]
        return ReviewQueueEntry(
            item_id=item_id,
            accepts=row.accepts,
            packet_sha256=row.packet_sha256,
            verdicts_sha256=verdicts.get(item_id, EMPTY_VERDICTS_SHA256),
            corrections=corrections.get(item_id, []),
            **fields,
        )

    entries: list[ReviewQueueEntry] = []
    entries.extend(entry(item_id, audit="keep") for item_id in first)
    entries.extend(entry(item_id, audit="keep", second_sample=True) for item_id in second)
    entries.extend(entry(item_id, audit="drop") for item_id in drop_audit)
    entries.extend(entry(row.item_id) for row in consensus_rows if row.consensus_class == "owner_queue")
    ordered = queue_order(entries)
    return ReviewQueue(
        queue_sha256=queue_digest([entry.model_dump(mode="json") for entry in ordered]), entries=ordered
    )


# --- agreement and audits ----------------------------------------------------------------------------------------

Z95 = 1.959963984540054
_EPSILON = 1e-9


def pair_agreement(
    records: Mapping[str, Mapping[str, str | None]], judges: Sequence[ReviewJudge], margin: float
) -> tuple[list[PairAgreement], bool | None]:
    """Agreement and Cohen's kappa of the overall verdicts of each judge pair, on the items where every judge has a valid
    verdict (`records` maps item id to judge key to "accept", "reject" or None). The flag is True exactly when the kappa
    of a same-vendor pair exceeds the lower kappa of the cross-vendor pairs by more than `margin`; None when there is
    no same-vendor pair or a kappa it needs is undefined."""
    complete = [row for row in records.values() if all(row.get(judge.key) in ("accept", "reject") for judge in judges)]
    pairs: list[PairAgreement] = []
    for left, right in combinations(judges, 2):
        votes = [(row[left.key] == "accept", row[right.key] == "accept") for row in complete]
        pairs.append(
            PairAgreement(
                a=left.key,
                b=right.key,
                same_vendor=left.vendor == right.vendor,
                items=len(votes),
                agreement=(sum(1 for a, b in votes if a == b) / len(votes)) if votes else None,
                kappa=cohen_kappa(votes),
            )
        )
    same = [pair.kappa for pair in pairs if pair.same_vendor]
    cross = [pair.kappa for pair in pairs if not pair.same_vendor]
    if not same or not cross or any(kappa is None for kappa in same + cross):
        return pairs, None
    return pairs, any(kappa > min(cross) + margin + _EPSILON for kappa in same)


def wilson_interval(successes: int, trials: int, z: float = Z95) -> tuple[float | None, float | None]:
    if trials <= 0:
        return None, None
    p = successes / trials
    denominator = 1 + z * z / trials
    centre = (p + z * z / (2 * trials)) / denominator
    half = z * math.sqrt(p * (1 - p) / trials + z * z / (4 * trials * trials)) / denominator
    return max(0.0, centre - half), min(1.0, centre + half)


def _at_most(count: int, share: float, total: int) -> bool:
    return count <= share * total + _EPSILON


def audit_outcome(
    rejected: int,
    decided: int,
    shown: int,
    consensus: ConsensusConfig,
    second: tuple[int, int, int] | None = None,
) -> AuditResult:
    """The keep audit on decided items only. `second` is (rejected, decided, shown) of the second sample, once drawn."""
    if shown == 0:
        return AuditResult(outcome="empty", rejected=0, decided=0, shown=0, needed=0)
    needed = min(consensus.audit_needed, shown)
    total_rejected, total_decided, total_shown = rejected, decided, shown
    if decided == 0 or decided < needed:
        outcome = "incomplete"
    elif _at_most(rejected, consensus.audit_pass_share, decided):
        outcome = "pass"
    elif not _at_most(rejected, consensus.audit_second_share, decided):
        outcome = "fail"
    elif second is None:
        outcome = "second_sample"
    else:
        total_rejected, total_decided, total_shown = rejected + second[0], decided + second[1], shown + second[2]
        needed = min(consensus.audit_second_needed, total_shown)
        if total_decided < needed:
            outcome = "incomplete"
        elif _at_most(total_rejected, consensus.audit_second_pass_share, total_decided):
            outcome = "pass"
        else:
            outcome = "fail"
    low, high = wilson_interval(total_rejected, total_decided)
    return AuditResult(
        outcome=outcome,
        rejected=total_rejected,
        decided=total_decided,
        shown=total_shown,
        needed=needed,
        wilson_low=low,
        wilson_high=high,
    )


def drop_audit_outcome(accepted: int, decided: int, shown: int, consensus: ConsensusConfig) -> DropAuditResult:
    """The audit of consensus drops: an accepted item is reported and moves nothing; too many accepted fails it."""
    if shown == 0:
        return DropAuditResult(outcome="empty", accepted=0, decided=0, shown=0, needed=0)
    needed = min(consensus.drop_audit_needed, shown)
    if decided == 0 or decided < needed:
        outcome = "incomplete"
    elif _at_most(accepted, consensus.drop_audit_fail_share, decided):
        outcome = "pass"
    else:
        outcome = "fail"
    return DropAuditResult(outcome=outcome, accepted=accepted, decided=decided, shown=shown, needed=needed)
