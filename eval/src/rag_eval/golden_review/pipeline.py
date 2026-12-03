"""The run directory and its commands. A run directory (private) holds `packets.jsonl`, `prepare.json`,
`verdicts/<judge key>.jsonl`, `consensus.jsonl`, `queue.json`, `audit-second.json`, `owner-queue.html`,
`decisions/decisions-<n>-<hash>.json`,
`fixes/packets.jsonl`, `fixes/verdicts/<judge key>.jsonl`, `ledger.jsonl`, `report.json` and the reviewed file. Every
command is idempotent: a packet with a valid record of a judge is never sent to that judge again."""

import hashlib
import re
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.golden_review import (
    ConsensusRecord,
    GoldenReviewConfig,
    JudgeRecord,
    OwnerDecision,
    OwnerDecisionFile,
    PrepareReport,
    QueueCorrection,
    ReviewLedgerEntry,
    ReviewPacket,
    ReviewQueue,
    ReviewReport,
)

from rag_eval.golden_io import write_private_atomic
from rag_eval.golden_review.config import judge_prompt_sha256
from rag_eval.golden_review.consensus import build_queue, classify, verdicts_digest
from rag_eval.golden_review.judges import (
    ReviewJudgeClient,
    judge_packets,
    load_records,
    matching_records,
    select_record,
)
from rag_eval.golden_review.ledger import (
    DecisionsRefused,
    FixRefused,
    FixResult,
    apply_fix,
    build_report,
    fix_kept,
    golden_line,
    import_decisions,
    keep_audit,
    settle,
    with_line_hash,
)
from rag_eval.golden_review.packets import build_fix_packet, prepare
from rag_eval.golden_review.queue_page import (
    PAGE_NAME,
    render_page,
    translations_for_page,
    write_page,
)
from rag_eval.golden_review.store import (
    InputError,
    read_json,
    read_jsonl,
    write_json,
    write_jsonl,
)

PACKETS = "packets.jsonl"
PREPARE = "prepare.json"
CONSENSUS = "consensus.jsonl"
QUEUE = "queue.json"
QUEUE_VERSIONS = "queues"
DECISIONS_DIR = "decisions"
STORED_DECISIONS = re.compile(r"^decisions-(\d{4,})-[0-9a-f]{12}\.json$")
FIX_PACKETS = Path("fixes") / "packets.jsonl"
LEDGER = "ledger.jsonl"
REPORT = "report.json"
REVIEWED = "reviewed.jsonl"
SECOND_SAMPLE = "audit-second.json"


def ensure_run_dir(run_dir: Path) -> Path:
    run_dir = Path(run_dir)
    run_dir.mkdir(mode=0o700, parents=True, exist_ok=True)
    return run_dir


def packets_path(run_dir: Path, round_: str = "first") -> Path:
    return Path(run_dir) / (FIX_PACKETS if round_ == "fix" else PACKETS)


def load_packets(run_dir: Path, round_: str = "first", *, missing_ok: bool = False) -> list[ReviewPacket]:
    return read_jsonl(packets_path(run_dir, round_), ReviewPacket, missing_ok=missing_ok)


def run_prepare(
    run_dir: Path,
    golden: Path,
    chunks: Path,
    lists: Sequence[tuple[str, Path]],
    lexical: Path | None,
    config: GoldenReviewConfig,
    *,
    near_dup_against: Iterable[Path] = (),
) -> PrepareReport:
    prepared = prepare(golden, chunks, lists, lexical, config, near_dup_against=near_dup_against)
    ensure_run_dir(run_dir)
    write_jsonl(Path(run_dir) / PACKETS, prepared.packets)
    write_json(Path(run_dir) / PREPARE, prepared.report)
    return prepared.report


def records_by_judge(run_dir: Path, config: GoldenReviewConfig, round_: str = "first") -> dict[str, list[JudgeRecord]]:
    return {judge.key: load_records(run_dir, judge.key, round_) for judge in config.judges}


def selected_records(
    packets: Sequence[ReviewPacket], records: Mapping[str, Sequence[JudgeRecord]], prompt_sha256: str
) -> dict[str, dict[str, JudgeRecord | None]]:
    return {
        packet.item_id: {
            key: select_record(matching_records(rows, packet, key, prompt_sha256)) for key, rows in records.items()
        }
        for packet in packets
    }


def run_judges(
    run_dir: Path, config: GoldenReviewConfig, clients: Sequence[ReviewJudgeClient], round_: str = "first"
) -> int:
    packets = load_packets(run_dir, round_, missing_ok=round_ == "fix")
    prompt = judge_prompt_sha256(config)
    return sum(judge_packets(packets, client, run_dir, prompt, config.consensus.max_attempts) for client in clients)


def run_consensus(run_dir: Path, config: GoldenReviewConfig) -> list[ConsensusRecord]:
    packets = load_packets(run_dir)
    report = read_json(Path(run_dir) / PREPARE, PrepareReport)
    selected = selected_records(packets, records_by_judge(run_dir, config), judge_prompt_sha256(config))
    rows = [
        classify(
            selected[packet.item_id], config.judges, config.consensus, item_id=packet.item_id, packet_sha256=packet.packet_sha256
        )
        for packet in packets
    ]
    rows = sorted([*rows, *report.mechanical], key=lambda row: row.item_id)
    write_jsonl(Path(run_dir) / CONSENSUS, rows)
    return rows


def stratum(packet: ReviewPacket) -> str:
    if packet.kind == "no_answer":
        return "no_answer"
    return "multi_span" if len(packet.evidence) > 1 else "other"


class SecondSample(BaseModel):
    """The second keep sample once drawn: every later queue of the run shows the same items."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    schema_version: Literal[1] = 1
    item_ids: list[str]


def second_sample_ids(run_dir: Path) -> list[str] | None:
    path = Path(run_dir) / SECOND_SAMPLE
    return read_json(path, SecondSample).item_ids if path.exists() else None


def run_queue(run_dir: Path, config: GoldenReviewConfig, *, second_sample: bool = False) -> ReviewQueue:
    """Writes the queue and the page. The second keep sample is drawn only with `second_sample` and only while the
    first sample's outcome on the current queue is `second_sample`; it is then recorded in `audit-second.json` and every
    later queue of the run shows it, with or without the flag."""
    packets = {packet.item_id: packet for packet in load_packets(run_dir)}
    rows = read_jsonl(Path(run_dir) / CONSENSUS, ConsensusRecord)
    selected = selected_records(list(packets.values()), records_by_judge(run_dir, config), judge_prompt_sha256(config))
    recorded = second_sample_ids(run_dir)
    draw = second_sample and recorded is None
    if draw:
        queue_file = Path(run_dir) / QUEUE
        if not queue_file.exists():
            raise InputError("--second-sample: no queue yet; the first keep sample is decided on a queue first")
        current = read_json(queue_file, ReviewQueue)
        outcome = keep_audit(current, merged_decisions(run_dir, current, selected), config.consensus, first_only=True).outcome
        if outcome != "second_sample":
            raise InputError(f"--second-sample: the first keep audit reads {outcome}, not second_sample")
    corrections: dict[str, list[QueueCorrection]] = {}
    for item_id, per_judge in selected.items():
        found = [
            QueueCorrection(judge=key, index=index, kind=correction.kind)
            for key, record in per_judge.items()
            if record is not None and record.verdict is not None
            for index, correction in enumerate(record.verdict.proposed_corrections)
        ]
        if found:
            corrections[item_id] = found
    strata = {item_id: stratum(packet) for item_id, packet in packets.items()}
    digests = {item_id: verdicts_digest(per_judge) for item_id, per_judge in selected.items()}
    queue = build_queue(
        rows, strata, corrections, config.consensus, second_sample=draw, second_ids=recorded, verdicts=digests
    )
    if draw:
        drawn = [entry.item_id for entry in queue.entries if entry.second_sample]
        write_json(Path(run_dir) / SECOND_SAMPLE, SecondSample(item_ids=drawn))
    write_json(Path(run_dir) / QUEUE, queue)
    write_json(Path(run_dir) / QUEUE_VERSIONS / f"{queue.queue_sha256}.json", queue)
    from rag_eval.golden_review.translate import (
        latest_translations,
        segments_for,
        source_sha256,
    )

    sources = {
        entry.item_id: source_sha256(segments_for(packets[entry.item_id], selected.get(entry.item_id, {})))
        for entry in queue.entries
        if entry.item_id in packets
    }
    translations = translations_for_page(latest_translations(run_dir, config.translator.target_languages, sources))
    write_page(Path(run_dir) / PAGE_NAME, render_page(queue, packets, selected, translations))
    return queue


def _golden_source(golden: Path, run_dir: Path) -> tuple[list[str], dict[str, bytes], dict[str, GoldenItem]]:
    report = read_json(Path(run_dir) / PREPARE, PrepareReport)
    raw = Path(golden).read_bytes()
    if hashlib.sha256(raw).hexdigest() != report.golden_sha256:
        raise InputError("the golden file is not the one prepare read")
    order: list[str] = []
    lines: dict[str, bytes] = {}
    items: dict[str, GoldenItem] = {}
    for line in raw.split(b"\n"):
        if not line.strip():
            continue
        item = GoldenItem.model_validate_json(line)
        order.append(item.id)
        lines[item.id] = line
        items[item.id] = item
    return order, lines, items


def _corrections_count(selected: Mapping[str, Mapping[str, JudgeRecord | None]]) -> dict[str, dict[str, int]]:
    return {
        item_id: {
            key: len(record.verdict.proposed_corrections)
            for key, record in per_judge.items()
            if record is not None and record.verdict is not None
        }
        for item_id, per_judge in selected.items()
    }


def queue_version(run_dir: Path, queue_sha256: str) -> ReviewQueue:
    """A queue this run wrote (each `queue` run keeps its version); a decisions file of another queue is refused."""
    path = Path(run_dir) / QUEUE_VERSIONS / f"{queue_sha256}.json"
    if not path.is_file():
        raise DecisionsRefused("the decisions file belongs to a queue this run did not write")
    return read_json(path, ReviewQueue)


def stored_decisions(run_dir: Path) -> list[Path]:
    """The decisions files `decide` stored, in import order (`decisions-<sequence>-<hash12>.json`); any other file in
    the directory is not the tool's and is not read."""
    directory = Path(run_dir) / DECISIONS_DIR
    if not directory.is_dir():
        return []
    found = [(int(match.group(1)), path) for path in directory.iterdir() if (match := STORED_DECISIONS.fullmatch(path.name))]
    return [path for _, path in sorted(found)]


@dataclass
class Merged:
    decisions: dict[str, OwnerDecision]
    stale: list[str]


def _merge(run_dir: Path, queue: ReviewQueue, selected, files: Sequence[OwnerDecisionFile]) -> Merged:
    """Decisions files in import order, each checked against the queue version it was made on; only items of the current
    queue count, and only while their entry (packet, verdicts, corrections) is the one the decision was made on: a
    decision on an entry that changed since is stale and not applied. A `skip` never overrides an earlier decision, a
    later decision replaces an earlier `skip`, and a different choice for an item already decided is refused, so an
    item is never fixed twice."""
    merged: dict[str, OwnerDecision] = {}
    stale: list[str] = []
    counts = _corrections_count(selected)
    current = {entry.item_id: entry for entry in queue.entries}
    for file in files:
        version = queue_version(run_dir, file.queue_sha256)
        shown = {entry.item_id: entry for entry in version.entries}
        for decision in import_decisions(version, file, counts):
            if decision.item_id not in current:
                continue
            if shown[decision.item_id].content() != current[decision.item_id].content():
                stale.append(decision.item_id)
                continue
            earlier = merged.get(decision.item_id)
            if decision.choice == "skip":
                merged.setdefault(decision.item_id, decision)
                continue
            if earlier is not None and earlier.choice != "skip" and (earlier.choice, earlier.fix) != (decision.choice, decision.fix):
                raise DecisionsRefused("two decisions files decide one item differently")
            if earlier is None or earlier.choice == "skip":
                merged[decision.item_id] = decision
    return Merged(decisions=merged, stale=sorted(set(stale) - set(merged)))


def merged_state(run_dir: Path, queue: ReviewQueue, selected) -> Merged:
    """Every decisions file `decide` stored, merged in import order (see `_merge`)."""
    return _merge(run_dir, queue, selected, [read_json(path, OwnerDecisionFile) for path in stored_decisions(run_dir)])


def merged_decisions(run_dir: Path, queue: ReviewQueue, selected) -> dict[str, OwnerDecision]:
    return merged_state(run_dir, queue, selected).decisions


def store_decisions(run_dir: Path, decisions_path: Path, selected) -> Path:
    """Validates a decisions file and stores it after the ones already imported. The merge with them is checked before
    anything is written, so a refused file leaves the run directory as it was; a file already stored is not stored
    twice."""
    raw = Path(decisions_path).read_bytes()
    try:
        file = OwnerDecisionFile.model_validate_json(raw)
    except ValueError:
        raise DecisionsRefused("the decisions file is not a valid OwnerDecisionFile") from None
    import_decisions(queue_version(run_dir, file.queue_sha256), file, _corrections_count(selected))
    digest = hashlib.sha256(raw).hexdigest()
    stored = stored_decisions(run_dir)
    earlier: list[OwnerDecisionFile] = []
    for path in stored:
        data = path.read_bytes()
        if hashlib.sha256(data).hexdigest() == digest:
            return path
        earlier.append(OwnerDecisionFile.model_validate_json(data))
    queue_file = Path(run_dir) / QUEUE
    if queue_file.exists():
        _merge(run_dir, read_json(queue_file, ReviewQueue), selected, [*earlier, file])
    sequence = int(STORED_DECISIONS.fullmatch(stored[-1].name).group(1)) + 1 if stored else 1
    target = Path(run_dir) / DECISIONS_DIR / f"decisions-{sequence:04d}-{digest[:12]}.json"
    write_private_atomic(target, raw)
    return target


@dataclass
class FixPlan:
    results: dict[str, FixResult]
    packets: list[ReviewPacket]
    stale: int = 0


def plan_fixes(
    queue: ReviewQueue,
    decisions: Mapping[str, OwnerDecision],
    items: Mapping[str, GoldenItem],
    packets: Mapping[str, ReviewPacket],
    selected: Mapping[str, Mapping[str, JudgeRecord | None]],
) -> FixPlan:
    """Applies each chosen correction once; a drop-audit item's choice moves nothing, so it is never fixed."""
    audit = {entry.item_id: entry.audit for entry in queue.entries}
    results: dict[str, FixResult] = {}
    fix_packets: list[ReviewPacket] = []
    for item_id in sorted(decisions):
        decision = decisions[item_id]
        if decision.fix is None or audit.get(item_id) == "drop":
            continue
        record = selected[item_id][decision.fix.judge]
        correction = record.verdict.proposed_corrections[decision.fix.index]
        try:
            applied = apply_fix(items[item_id], correction, packets[item_id])
        except FixRefused:
            results[item_id] = FixResult(correction=correction, applied=None, kept=False)
            continue
        results[item_id] = FixResult(correction=correction, applied=applied, kept=False)
        fix_packets.append(build_fix_packet(applied.item, packets[item_id], decision.fix, applied.evidence))
    return FixPlan(results=results, packets=fix_packets)


def _review_state(run_dir: Path, config: GoldenReviewConfig, golden: Path):
    order, lines, items = _golden_source(golden, run_dir)
    packets = {packet.item_id: packet for packet in load_packets(run_dir)}
    selected = selected_records(list(packets.values()), records_by_judge(run_dir, config), judge_prompt_sha256(config))
    queue_file = Path(run_dir) / QUEUE
    queue = read_json(queue_file, ReviewQueue) if queue_file.exists() else None
    decisions = merged_decisions(run_dir, queue, selected) if queue is not None else {}
    return order, lines, items, packets, selected, queue, decisions


def run_decide(run_dir: Path, config: GoldenReviewConfig, golden: Path, decisions_path: Path) -> FixPlan:
    packets = {packet.item_id: packet for packet in load_packets(run_dir)}
    selected = selected_records(list(packets.values()), records_by_judge(run_dir, config), judge_prompt_sha256(config))
    store_decisions(run_dir, decisions_path, selected)
    _order, _lines, items, packets, selected, queue, decisions = _review_state(run_dir, config, golden)
    plan = plan_fixes(queue, decisions, items, packets, selected)
    if queue is not None:
        plan.stale = len(merged_state(run_dir, queue, selected).stale)
    write_jsonl(packets_path(run_dir, "fix"), plan.packets)
    return plan


def run_assemble(run_dir: Path, config: GoldenReviewConfig, golden: Path, out: Path) -> ReviewReport:
    order, lines, items, packets, selected, queue, decisions = _review_state(run_dir, config, golden)
    rows = {row.item_id: row for row in read_jsonl(Path(run_dir) / CONSENSUS, ConsensusRecord)}
    plan = plan_fixes(queue, decisions, items, packets, selected) if queue is not None else FixPlan({}, [])
    stored = {packet.item_id: packet for packet in load_packets(run_dir, "fix", missing_ok=True)}
    fix_records = records_by_judge(run_dir, config, "fix")
    prompt = judge_prompt_sha256(config)
    results = dict(plan.results)
    for packet in plan.packets:
        if stored.get(packet.item_id) != packet:
            raise InputError("the fix packets are out of date: run decide again")
        latest = {key: select_record(matching_records(rows_, packet, key, prompt)) for key, rows_ in fix_records.items()}
        if any(record is None for record in latest.values()):
            raise InputError("the fix round is not judged by every judge")
        proposer = decisions[packet.item_id].fix.judge
        result = results[packet.item_id]
        results[packet.item_id] = FixResult(
            correction=result.correction,
            applied=result.applied,
            kept=fix_kept(latest, proposer, config.judges, config.consensus),
        )
    ledger = settle(order, rows, queue, decisions, results)
    output: list[bytes] = []
    final: list[ReviewLedgerEntry] = []
    for entry in ledger:
        if entry.status in ("kept_consensus", "kept_owner"):
            line = lines[entry.item_id]
        elif entry.status == "kept_fixed":
            line = golden_line(results[entry.item_id].applied.item)
        else:
            final.append(entry)
            continue
        output.append(line)
        final.append(with_line_hash(entry, line))
    payload = b"".join(line + b"\n" for line in output)
    write_private_atomic(Path(out), payload)
    write_jsonl(Path(run_dir) / LEDGER, final)
    all_records = {
        key: [*records_by_judge(run_dir, config)[key], *fix_records[key]] for key in (judge.key for judge in config.judges)
    }
    report = build_report(
        config,
        final,
        list(rows.values()),
        selected,
        all_records,
        queue,
        decisions,
        hashlib.sha256(payload).hexdigest(),
        second_requested=second_sample_ids(run_dir) is not None,
    )
    write_json(Path(run_dir) / REPORT, report)
    return report


def report_lines(report: ReviewReport) -> list[str]:
    """Counts, rates, hashes, tokens and dollars only."""
    c = report.counts
    lines = [
        (
            f"reviewed: items={report.items} kept consensus={c.kept_consensus} kept owner={c.kept_owner} "
            f"kept fixed={c.kept_fixed} dropped consensus={c.dropped_consensus} dropped owner={c.dropped_owner} "
            f"dropped fix={c.dropped_fix_failed} undecided={c.undecided} mechanical={c.mechanical_drop}"
        ),
        (
            f"judge agreement: all accept={report.agreement.all_accept} all reject={report.agreement.all_reject} "
            f"mixed={report.agreement.mixed} incomplete={report.agreement.incomplete}"
        ),
    ]
    for judge in report.judges:
        rate = "n/a" if judge.accept_rate is None else f"{judge.accept_rate:.3f}"
        cost = "unknown" if judge.cost_usd is None else f"{judge.cost_usd:.4f}"
        lines.append(
            f"judge {judge.key} accept rate: {rate} errors={judge.errors} tokens in={judge.input_tokens} "
            f"out={judge.output_tokens} usd={cost}"
        )
    pairs = " ".join(
        f"{pair.a}/{pair.b} kappa={'n/a' if pair.kappa is None else f'{pair.kappa:.3f}'}" for pair in report.pairs
    )
    lines.append(f"judge pair agreement: {pairs}")
    flag = {True: "yes", False: "no", None: "not computable"}[report.same_vendor_correlated]
    lines.append(f"same-vendor judges correlated: {flag}")
    audit = report.audit
    wilson = "n/a" if audit.wilson_low is None else f"[{audit.wilson_low:.3f}, {audit.wilson_high:.3f}]"
    lines.append(
        f"cross-review audit: {audit.outcome} rejected={audit.rejected} decided={audit.decided} shown={audit.shown} "
        f"needed={audit.needed} wilson={wilson}"
    )
    drop = report.drop_audit
    lines.append(
        f"consensus drop audit: {drop.outcome} accepted={drop.accepted} decided={drop.decided} shown={drop.shown} needed={drop.needed}"
    )
    lines.append(f"reviewed file: items={report.reviewed_items} sha256 {report.reviewed_sha256}")
    return lines

