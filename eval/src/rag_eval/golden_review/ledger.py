"""The owner's decisions, the fix round, the ledger and the report (gates G27-6 to G27-9). Pure functions over the
objects passed in. No code path sets review_status or provenance: a kept item's line is copied from the source file as
bytes, and a fixed item changes only the corrected field."""

import hashlib
import json
from collections.abc import Mapping, Sequence
from dataclasses import dataclass

from pydantic import ValidationError
from rag_sidecar.contracts.golden import GoldenItem, GoldSpan
from rag_sidecar.contracts.golden_review import (
    EVIDENCE_CORRECTIONS,
    AgreementCounts,
    AuditResult,
    ConsensusConfig,
    ConsensusRecord,
    GoldenReviewConfig,
    JudgeRecord,
    JudgeSummary,
    OwnerDecision,
    OwnerDecisionFile,
    PacketPassage,
    ProposedCorrection,
    ReviewJudge,
    ReviewLedgerEntry,
    ReviewPacket,
    ReviewQueue,
    ReviewQueueEntry,
    ReviewReport,
    StatusCounts,
)

from rag_eval.golden_review.consensus import (
    audit_outcome,
    drop_audit_outcome,
    independent_keys,
    pair_agreement,
)
from rag_eval.matching import chunk_matches_span

REJECTING_CHOICES = frozenset({"drop", "fix"})
DECIDED_CHOICES = frozenset({"accept", "drop", "fix"})


class DecisionsRefused(ValueError):
    """The decisions file does not belong to the queue or names something the queue does not hold."""


class FixRefused(ValueError):
    """The chosen correction cannot be applied mechanically to the item."""


def corrections_of(records: Mapping[str, JudgeRecord | None]) -> dict[str, list[ProposedCorrection]]:
    """The proposed corrections of each judge's selected first-round record."""
    return {
        key: list(record.verdict.proposed_corrections)
        for key, record in records.items()
        if record is not None and record.verdict is not None
    }


def import_decisions(
    queue: ReviewQueue,
    file: OwnerDecisionFile | bytes | str,
    corrections: Mapping[str, Mapping[str, int]],
) -> list[OwnerDecision]:
    """Validates a decisions file against its queue: the queue hash, the ids, one decision per id and the index of a
    chosen correction (`corrections` maps item id to judge key to the number of corrections that judge proposed)."""
    if not isinstance(file, OwnerDecisionFile):
        try:
            file = OwnerDecisionFile.model_validate_json(file)
        except ValidationError:
            raise DecisionsRefused("the decisions file is not a valid OwnerDecisionFile") from None
    if file.queue_sha256 != queue.queue_sha256:
        raise DecisionsRefused("the decisions file belongs to another queue")
    in_queue = {entry.item_id for entry in queue.entries}
    seen: set[str] = set()
    for decision in file.decisions:
        if decision.item_id not in in_queue:
            raise DecisionsRefused("the decisions file names an item that is not in the queue")
        if decision.item_id in seen:
            raise DecisionsRefused("the decisions file decides one item twice")
        seen.add(decision.item_id)
        if decision.fix is not None:
            count = corrections.get(decision.item_id, {}).get(decision.fix.judge, 0)
            if decision.fix.index >= count:
                raise DecisionsRefused("a fix decision names a correction that does not exist")
    return list(file.decisions)


@dataclass(frozen=True)
class AppliedFix:
    item: GoldenItem
    evidence: list[PacketPassage]
    pools: list[str]


def apply_fix(item: GoldenItem, correction: ProposedCorrection, packet: ReviewPacket) -> AppliedFix:
    """Applies one proposed correction mechanically; the item id, the split, the provenance and the review status are
    kept. An evidence correction applies only when its quote is found in the named candidate chunk."""
    fields = item.model_dump(mode="json")
    evidence = list(packet.evidence)
    pools: list[str] = []
    if correction.kind in EVIDENCE_CORRECTIONS:
        if not item.answerable:
            raise FixRefused("an evidence correction needs an answerable item")
        candidate = next((passage for passage in packet.candidates if passage.label == correction.candidate), None)
        if candidate is None:
            raise FixRefused("the correction names no candidate of the packet")
        span = GoldSpan(document=candidate.document, section=candidate.section, quote=correction.quote)
        if not chunk_matches_span(candidate.document, candidate.text, span):
            raise FixRefused("the quote is not in the named candidate")
        new_passage = PacketPassage(
            label="E1",
            chunk_id=candidate.chunk_id,
            document=candidate.document,
            section=candidate.section,
            text=candidate.text,
            quote=span.quote,
        )
        spans = list(fields["gold_evidence"])
        if correction.kind == "evidence_add":
            spans.append(span.model_dump(mode="json"))
            evidence.append(new_passage)
        else:
            index = next((n for n, passage in enumerate(evidence) if passage.label == correction.replaces), None)
            if index is None:
                raise FixRefused("the correction replaces no evidence passage of the packet")
            spans[index] = span.model_dump(mode="json")
            evidence[index] = new_passage
        fields["gold_evidence"] = spans
        pools = list(candidate.pools)
    elif correction.kind == "expected_answer":
        if not item.answerable:
            raise FixRefused("a no-answer item has no expected answer")
        fields["expected_answer"] = correction.text
    else:
        fields["question"] = correction.text
    try:
        fixed = GoldenItem.model_validate(fields)
    except ValidationError:
        raise FixRefused("the corrected item does not validate") from None
    relabelled = [passage.model_copy(update={"label": f"E{number}"}) for number, passage in enumerate(evidence, start=1)]
    return AppliedFix(item=fixed, evidence=relabelled, pools=pools)


def fix_kept(
    records: Mapping[str, JudgeRecord | None],
    proposer: str,
    judges: Sequence[ReviewJudge],
    consensus: ConsensusConfig,
) -> bool:
    """After the second judging: every counted judge accepts, and at least `min_independent_accepts` independent judges
    accept. The proposer is not counted while `uncounted_proposer_on_fix` is true; an independent proposer still has to
    reach the independent count."""
    independent = independent_keys(judges, consensus)

    def accepts(key: str) -> bool:
        record = records.get(key)
        return record is not None and record.verdict is not None and record.verdict.overall == "accept"

    counted = [judge.key for judge in judges if not (consensus.uncounted_proposer_on_fix and judge.key == proposer)]
    if not all(accepts(key) for key in counted):
        return False
    return sum(1 for key in independent if accepts(key)) >= consensus.min_independent_accepts


def golden_line(item: GoldenItem) -> bytes:
    """One line as `rag_eval.golden_io.write_golden` writes it."""
    return json.dumps(item.model_dump(mode="json"), ensure_ascii=False, sort_keys=True).encode("utf-8")


@dataclass(frozen=True)
class FixResult:
    correction: ProposedCorrection
    applied: AppliedFix | None
    kept: bool


def settle(
    item_order: Sequence[str],
    consensus_rows: Mapping[str, ConsensusRecord],
    queue: ReviewQueue | None,
    decisions: Mapping[str, OwnerDecision],
    fixes: Mapping[str, FixResult],
) -> list[ReviewLedgerEntry]:
    """The ledger in source order. Statuses: a consensus keep stays kept unless the owner dropped or fixed it as an
    audit item; a consensus drop stays dropped (the drop audit moves nothing); a queue item follows the owner's choice;
    an item without a decision is undecided. `line_sha256` is filled by `assemble`."""
    audit = {entry.item_id: entry.audit for entry in queue.entries} if queue is not None else {}
    entries: list[ReviewLedgerEntry] = []
    for item_id in item_order:
        row = consensus_rows.get(item_id)
        if row is None:
            continue
        decision = decisions.get(item_id)
        choice = decision.choice if decision is not None else None
        extra: dict = {}
        if row.consensus_class == "mechanical_drop":
            status = "mechanical_drop"
            extra["mechanical_reason"] = row.mechanical_reason
        elif row.consensus_class == "consensus_drop":
            status = "dropped_consensus"
        elif row.consensus_class == "consensus_keep" and choice not in ("drop", "fix"):
            status = "kept_consensus"
        elif choice == "accept":
            status = "kept_owner"
        elif choice == "drop":
            status = "dropped_owner"
        elif choice == "fix":
            result = fixes[item_id]
            status = "kept_fixed" if result.kept else "dropped_fix_failed"
            extra["correction_judge"] = decision.fix.judge
            extra["correction_kind"] = result.correction.kind
            if result.applied is not None and result.correction.kind in EVIDENCE_CORRECTIONS:
                extra["correction_pools"] = result.applied.pools
        else:
            status = "undecided"
        entries.append(
            ReviewLedgerEntry(
                item_id=item_id,
                status=status,
                consensus_class=row.consensus_class,
                audit=audit.get(item_id),
                decision=choice,
                line_sha256=("0" * 64) if status.startswith("kept_") else None,
                **extra,
            )
        )
    return entries


def with_line_hash(entry: ReviewLedgerEntry, line: bytes) -> ReviewLedgerEntry:
    return entry.model_copy(update={"line_sha256": hashlib.sha256(line).hexdigest()})


# --- report ------------------------------------------------------------------------------------------------------


def audit_tally(
    selection: Sequence[ReviewQueueEntry], decisions: Mapping[str, OwnerDecision], counted_choices
) -> tuple[int, int, int]:
    """(counted, decided, shown) of audit entries: `accept`, `drop` and `fix` are decided; skip and none are not."""
    chosen = [decisions[entry.item_id].choice for entry in selection if entry.item_id in decisions]
    decided = [choice for choice in chosen if choice in DECIDED_CHOICES]
    return sum(1 for choice in decided if choice in counted_choices), len(decided), len(selection)


def keep_audit(
    queue: ReviewQueue | None,
    decisions: Mapping[str, OwnerDecision],
    consensus: ConsensusConfig,
    *,
    first_only: bool = False,
    second_requested: bool = False,
) -> AuditResult:
    """The keep audit; with `first_only` the first sample alone (what decides whether a second sample is drawn). Once a
    second sample was drawn (`second_requested`) it is read, also when it is empty because the first sample already
    showed every kept item, so the outcome resolves instead of staying `second_sample`."""
    entries = queue.entries if queue is not None else []
    first = [entry for entry in entries if entry.audit == "keep" and not entry.second_sample]
    second = [entry for entry in entries if entry.audit == "keep" and entry.second_sample]
    read_second = (bool(second) or second_requested) and not first_only
    second_tally = audit_tally(second, decisions, REJECTING_CHOICES) if read_second else None
    return audit_outcome(*audit_tally(first, decisions, REJECTING_CHOICES), consensus, second_tally)


def build_report(
    config: GoldenReviewConfig,
    ledger: Sequence[ReviewLedgerEntry],
    consensus_rows: Sequence[ConsensusRecord],
    selected: Mapping[str, Mapping[str, JudgeRecord | None]],
    all_records: Mapping[str, Sequence[JudgeRecord]],
    queue: ReviewQueue | None,
    decisions: Mapping[str, OwnerDecision],
    reviewed_sha256: str | None,
    *,
    second_requested: bool = False,
) -> ReviewReport:
    counts = StatusCounts(**{status: sum(1 for entry in ledger if entry.status == status) for status in StatusCounts.model_fields})
    judged = [row for row in consensus_rows if row.consensus_class != "mechanical_drop"]
    agreement = AgreementCounts(
        all_accept=sum(1 for row in judged if row.gap is None and row.accepts == len(config.judges)),
        all_reject=sum(1 for row in judged if row.gap is None and row.rejects == len(config.judges)),
        mixed=sum(1 for row in judged if row.gap is None and 0 < row.accepts < len(config.judges)),
        incomplete=sum(1 for row in judged if row.gap is not None),
    )
    overall: dict[str, dict[str, str | None]] = {}
    for item_id, per_judge in selected.items():
        overall[item_id] = {
            key: (record.verdict.overall if record is not None and record.verdict is not None else None)
            for key, record in per_judge.items()
        }
    rates: dict[str, float | None] = {}
    summaries_input: dict[str, tuple[int, int]] = {}
    for judge in config.judges:
        votes = [row.get(judge.key) for row in overall.values()]
        valid = [vote for vote in votes if vote is not None]
        rates[judge.key] = (sum(1 for vote in valid if vote == "accept") / len(valid)) if valid else None
        summaries_input[judge.key] = (len(valid), len(votes) - len(valid))
    judges: list[JudgeSummary] = []
    for judge in config.judges:
        others = [rates[other.key] for other in config.judges if other.key != judge.key and rates[other.key] is not None]
        records = all_records.get(judge.key, [])
        costs = [record.cost_usd for record in records]
        judges.append(
            JudgeSummary(
                key=judge.key,
                vendor=judge.vendor,
                model=judge.model,
                valid=summaries_input[judge.key][0],
                errors=summaries_input[judge.key][1],
                accept_rate=rates[judge.key],
                others_accept_rate_mean=(sum(others) / len(others)) if others else None,
                input_tokens=sum(record.usage.input_tokens for record in records),
                output_tokens=sum(record.usage.output_tokens for record in records),
                cost_usd=None if any(cost is None for cost in costs) else sum(costs),
            )
        )
    pairs, correlated = pair_agreement(overall, config.judges, config.consensus.correlation_kappa_margin)
    entries = queue.entries if queue is not None else []
    drops = [entry for entry in entries if entry.audit == "drop"]
    audit = keep_audit(queue, decisions, config.consensus, second_requested=second_requested)
    drop_audit = drop_audit_outcome(*audit_tally(drops, decisions, {"accept"}), config.consensus)
    return ReviewReport(
        items=len(ledger),
        counts=counts,
        agreement=agreement,
        judges=judges,
        pairs=pairs,
        same_vendor_correlated=correlated,
        audit=audit,
        drop_audit=drop_audit,
        reviewed_items=sum(1 for entry in ledger if entry.status.startswith("kept_")),
        reviewed_sha256=reviewed_sha256,
    )

