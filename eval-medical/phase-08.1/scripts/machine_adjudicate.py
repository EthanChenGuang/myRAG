"""Plan 08.1-27 task 3, XREV-A step 7 (run=adjudicate), and the queue of plan 08.1-28: the machine adjudicator of
gates amendment paragraphs 53 (part B) and 54 (owner decision D-59).

The owner's choices on the mixed items of a review queue (entries without an audit kind) are made by
`claude-fable-5-2` through Message Batches on `api.anthropic.com` (egress row E11), effort `medium`, `max_tokens` 800,
structured output, no temperature, no fallback. A request that gave no choice for a technical reason (cut at the bound,
a result that did not succeed, a reply that fails its schema) is sent once more with `max_tokens` 2000; a refusal is
not sent again and a request with a choice is never sent again; an item still without a choice reads `skip`. Audit
items are never sent. Owner decisions (files of the same queue) count first, item by item: the machine is asked only
about mixed items without an owner choice other than `skip`. The script writes one merged `OwnerDecisionFile` of the
queue (its `queue_sha256`, one decision per queue entry, no `decided_at`) that `rag_eval.golden_review decide` imports
unchanged. The upload of that file to the bucket is the session's step (R0-11 upload row), not this script's.

Run from the repository root inside the eval environment, with the key variables of other routes removed:

  env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY \\
    uv run --directory eval python -I ../eval-medical/phase-08.1/scripts/machine_adjudicate.py <command> ...

Commands:
  hashes                         print this file's sha256 and the instruction's and schema's sha256
  credential-check               the free model-list call of GM-2 (organization tail and model count only)
  run --run DIR --config FILE --record FILE --out DIR [--owner-decisions DIR] [--limit USD] [--expect-mixed N]
      [--queue-sha256 HEX] [--dry-run | --fake FILE]

`--dry-run` builds every request, prints counts and the estimate and writes nothing; no client is built. `--fake FILE`
answers every request from a JSON table ({item id: {"first": reply, "second": reply}}, a reply being
{"choice": ..., "fix_judge": ..., "fix_index": ...} or one of "refusal", "truncated", "errored", "invalid"); no network
call is made. Live runs read the key only from MYRAG_EVAL_ANTHROPIC_KEY (through `build_client`) and refuse when
ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN or FT_ANTHROPIC_API_KEY is set (presence only), in every mode. No key, key
part, length or hash is printed, logged or written; no item text is printed or written outside the private out dir,
which holds choices, ids, counts and usage only.

Pin (paragraph 54): the script refuses to run unless the record's last `gates commit:` line names PINNED_GATES_COMMIT,
the gates commit that holds paragraph 54. A later gates paragraph that changes a rule of this script is a new script
commit that updates the constant, named on the record before the step it governs.

Limit (paragraph 53, B4): step 7 has its own limit, USD 5.00 at most (`--limit` may lower it). A batch is refused
(exit 3) when its estimate added to the step's settled cost is above the limit. Estimate basis: 1.3 times J-A's
measured USD 0.0340 a packet per request; a request's reservation is the larger of that basis and the request's own
ceiling (its input at the batch price plus its whole output bound).
"""

import argparse
import hashlib
import json
import math
import os
import re
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError
from rag_sidecar.contracts.finetune import TokenPrice
from rag_sidecar.contracts.golden_review import (
    FixReference,
    JudgeRecord,
    JudgeUsage,
    OwnerDecision,
    OwnerDecisionFile,
    ReviewPacket,
    ReviewQueue,
    ReviewQueueEntry,
)

from rag_eval.golden_review import anthropic_client as ac
from rag_eval.golden_review import pipeline
from rag_eval.golden_review.budget import prices_known
from rag_eval.golden_review.config import judge_prompt_sha256, load_config
from rag_eval.golden_review.credentials import REFUSED_VARIABLES, set_refused_variables
from rag_eval.golden_review.ledger import import_decisions
from rag_eval.golden_review.store import read_json

PREFIX = "[Machine Adjudication]"

# Gates commit f694c327 (note under paragraph 51 after the merge of paragraphs 52-54). Update together with a new gates paragraph that changes a rule of
# this script; the record names the script commit before the step it governs.
PINNED_GATES_COMMIT = "f694c327aa750b1f118217f548e5732d0b9e2dd0"

MODEL = "claude-fable-5-2"
EFFORT = "medium"
FIRST_MAX_TOKENS = 800
SECOND_MAX_TOKENS = 2000
STEP_LIMIT_USD = 5.00
UNIT_USD = 0.0340
ESTIMATE_FACTOR = 1.3
BASIS_USD = UNIT_USD * ESTIMATE_FACTOR
CHARS_PER_TOKEN = 2.0
BATCH_OWNER = "adjudicator"
RESULTS = "adjudication.jsonl"
MERGED_DIR = "merged"
MERGED_NAME = "decisions-machine-{sha8}-{digest12}.json"
GATES_LINE = re.compile(r"^\s*gates commit:\s*([0-9a-f]{7,40})\s*$")

EXIT_OK, EXIT_USAGE, EXIT_LIMIT, EXIT_PROVIDER, EXIT_PIN = 0, 2, 3, 4, 5

INSTRUCTION = """You settle one disagreement among three reviewers of a test item for a retrieval question-answering \
evaluation set. Each item has a question, an expected answer (absent for an item whose correct outcome is that the \
documents do not answer), the evidence passages that should support that answer, and sometimes candidate passages \
from the same collection. Three reviewers judged the item against four criteria: the evidence supports the expected \
answer; the evidence is complete; no candidate passage answers a no-answer item; the question reads as a natural \
question. They did not agree. Some of them proposed corrections, each identified by reviewer and index.

Read the item and the reviewers' verdicts, reasons and proposed corrections, check them against the passages shown, \
and choose exactly one:
- "accept": the item is correct as written and should be kept unchanged;
- "drop": the item is wrong and no proposed correction makes it right;
- "fix": one proposed correction, applied as written, makes the item correct; name it by reviewer and index.

Judge only from the text shown. Do not translate. Do not write any explanation: reply with the JSON object only, with \
fix_judge and fix_index set exactly when the choice is "fix"."""


class Choice(BaseModel):
    """The adjudicator's closed reply; no free text."""

    model_config = ConfigDict(extra="forbid")

    choice: Literal["accept", "drop", "fix"]
    fix_judge: str | None = Field(default=None, max_length=8)
    fix_index: int | None = Field(default=None, ge=0, le=9)


class ResultRow(BaseModel):
    """One line of the private results file: ids, the pass, the outcome, the choice and usage; never text."""

    model_config = ConfigDict(extra="forbid")

    item_id: str
    entry_sha256: str
    attempt: Literal[1, 2]
    outcome: Literal["choice", "refusal", "truncated", "invalid_output", "errored", "model_mismatch"]
    choice: Literal["accept", "drop", "fix"] | None = None
    fix_judge: str | None = None
    fix_index: int | None = None
    usage: JudgeUsage = Field(default_factory=JudgeUsage)
    cost_usd: float = 0.0


TECHNICAL = frozenset({"truncated", "invalid_output", "errored", "model_mismatch"})


class Refused(Exception):
    def __init__(self, code: int, message: str):
        super().__init__(message)
        self.code = code


def say(line: str) -> None:
    print(f"{PREFIX} {line}", flush=True)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def instruction_sha256() -> str:
    return sha256_bytes(INSTRUCTION.encode("utf-8"))


def schema() -> dict[str, Any]:
    return ac.output_schema(Choice)


def schema_sha256() -> str:
    return sha256_bytes(json.dumps(schema(), sort_keys=True, separators=(",", ":")).encode("utf-8"))


# --- guards ----------------------------------------------------------------------------------------------------------


def refuse_other_keys(environ=None) -> None:
    found = set_refused_variables(environ)
    if found:
        raise Refused(EXIT_USAGE, f"{found[0]} is set: run under env -u " + " -u ".join(REFUSED_VARIABLES))


def check_pin(record: Path, pinned: str = PINNED_GATES_COMMIT) -> str:
    try:
        lines = Path(record).read_text(encoding="utf-8").splitlines()
    except OSError:
        raise Refused(EXIT_PIN, "record not readable") from None
    named = [m.group(1) for line in lines if (m := GATES_LINE.match(line))]
    if not named:
        raise Refused(EXIT_PIN, "the record has no gates commit line")
    last = named[-1]
    if len(last) != 40 or last != pinned:
        raise Refused(EXIT_PIN, f"the record's last gates commit is {last[:12]}, this script pins {pinned[:12]}")
    return last


def check_limit(limit: float) -> float:
    if not (limit > 0) or limit > STEP_LIMIT_USD + 1e-9 or not math.isfinite(limit):
        raise Refused(EXIT_USAGE, f"--limit must be above 0 and at most {STEP_LIMIT_USD:.2f}")
    return limit


# --- the queue, the owner's files and the selection ------------------------------------------------------------------


@dataclass
class State:
    queue: ReviewQueue
    packets: dict[str, ReviewPacket]
    selected: dict[str, dict[str, JudgeRecord | None]]
    corrections: dict[str, dict[str, int]]
    price: TokenPrice


def load_state(run_dir: Path, config_path: Path, queue_sha256: str | None) -> State:
    config = load_config(config_path)
    judge = next((j for j in config.judges if j.model == MODEL and j.route == "anthropic_direct"), None)
    if judge is None:
        raise Refused(EXIT_USAGE, f"the configuration has no {MODEL} judge on route anthropic_direct (its price is needed)")
    if not prices_known(judge.price):
        raise Refused(EXIT_USAGE, f"the configuration names no price for {MODEL}: the spend cannot be counted")
    queue = read_json(Path(run_dir) / pipeline.QUEUE, ReviewQueue)
    if queue_sha256 is not None and queue.queue_sha256 != queue_sha256:
        raise Refused(EXIT_USAGE, f"the run's queue is {queue.queue_sha256[:8]}, not {queue_sha256[:8]}")
    packets = {packet.item_id: packet for packet in pipeline.load_packets(run_dir)}
    selected = pipeline.selected_records(
        [packets[e.item_id] for e in queue.entries if e.item_id in packets],
        pipeline.records_by_judge(run_dir, config),
        judge_prompt_sha256(config),
    )
    missing = [e.item_id for e in queue.entries if e.item_id not in packets]
    if missing:
        raise Refused(EXIT_USAGE, f"{len(missing)} queue entries have no packet in the run")
    return State(queue, packets, selected, pipeline._corrections_count(selected), judge.price)


def mixed_entries(queue: ReviewQueue) -> list[ReviewQueueEntry]:
    """The entries whose status depends on a choice: every entry without an audit kind (mixed and incomplete)."""
    return [entry for entry in queue.entries if entry.audit is None]


def owner_choices(state: State, directory: Path | None) -> tuple[dict[str, OwnerDecision], int, int]:
    """Owner choices other than `skip` from every decisions file of this queue in the directory; files of another
    queue are not read. Two owner files that decide one item differently are refused."""
    chosen: dict[str, OwnerDecision] = {}
    read = other = 0
    if directory is None:
        return chosen, read, other
    for path in sorted(Path(directory).glob("*.json")):
        raw = path.read_bytes()
        try:
            file = OwnerDecisionFile.model_validate_json(raw)
        except ValidationError:
            raise Refused(EXIT_USAGE, f"{path.name} is not a valid OwnerDecisionFile") from None
        if file.queue_sha256 != state.queue.queue_sha256:
            other += 1
            continue
        read += 1
        for decision in import_decisions(state.queue, file, state.corrections):
            if decision.choice == "skip":
                continue
            earlier = chosen.get(decision.item_id)
            if earlier is not None and (earlier.choice, earlier.fix) != (decision.choice, decision.fix):
                raise Refused(EXIT_USAGE, "two owner decisions files decide one item differently")
            chosen[decision.item_id] = OwnerDecision(item_id=decision.item_id, choice=decision.choice, fix=decision.fix)
    return chosen, read, other


# --- requests --------------------------------------------------------------------------------------------------------


def entry_sha256(entry: ReviewQueueEntry) -> str:
    return sha256_bytes(json.dumps(entry.model_dump(mode="json"), sort_keys=True).encode("utf-8"))


def render_item(entry: ReviewQueueEntry, packet: ReviewPacket, records: dict[str, JudgeRecord | None]) -> str:
    """What the page shows after a first choice (G27-7): question, expected answer, evidence, each judge's verdict and
    reasons, the proposed corrections with judge and index, and the candidates a judge named. No translation."""
    out: list[str] = [f"Item kind: {packet.kind}", "", "Question:", packet.question, ""]
    if packet.expected_answer is not None:
        out += ["Expected answer:", packet.expected_answer, ""]
    if packet.evidence:
        out.append("Evidence passages:")
        for passage in packet.evidence:
            out += [f"[{passage.label}] {passage.document}", passage.text]
            if passage.quote:
                out += [f"[{passage.label} quote] {passage.quote}"]
            out.append("")
    named: list[str] = []
    offered = {(c.judge, c.index) for c in entry.corrections}
    out.append("Reviewers:")
    for key, record in records.items():
        if record is None or record.verdict is None:
            out += [f"Reviewer {key}: no verdict ({record.error if record is not None else 'missing'})", ""]
            continue
        verdict = record.verdict
        out.append(f"Reviewer {key}: {verdict.overall}")
        for name in ("evidence_supports", "evidence_complete", "no_candidate_answers", "natural_question"):
            criterion = getattr(verdict, name)
            out.append(f"- {name}: {criterion.value}. {criterion.reason}")
        for label in [*verdict.also_answers, *verdict.conflicts]:
            if label not in named:
                named.append(label)
        if verdict.also_answers:
            out.append("- also answers: " + ", ".join(verdict.also_answers))
        if verdict.conflicts:
            out.append("- conflicts: " + ", ".join(verdict.conflicts))
        for index, correction in enumerate(verdict.proposed_corrections):
            if (key, index) not in offered:
                continue
            target = correction.candidate or ""
            if correction.replaces:
                target += f" replaces {correction.replaces}"
            if correction.candidate and correction.candidate not in named:
                named.append(correction.candidate)
            out.append(f"- correction judge={key} index={index}: {correction.kind} {target}".rstrip())
            out.append("  " + (correction.text or correction.quote or ""))
        out.append("")
    candidates = {passage.label: passage for passage in packet.candidates}
    shown = [candidates[label] for label in named if label in candidates]
    if shown:
        out.append("Candidates a reviewer named:")
        for passage in shown:
            out += [f"[{passage.label}] {passage.document}", passage.text, ""]
    if entry.corrections:
        out.append("Corrections you may name: " + ", ".join(f"judge={c.judge} index={c.index}" for c in entry.corrections))
    else:
        out.append("No correction was proposed, so \"fix\" is not available.")
    return "\n".join(out).rstrip() + "\n"


def params(user_text: str, max_tokens: int) -> dict[str, Any]:
    """One request: no temperature, top_p, top_k, thinking, tool_choice or fallbacks; the effort is explicit."""
    return {
        "model": MODEL,
        "max_tokens": max_tokens,
        "system": ac.cached_system(INSTRUCTION),
        "messages": [{"role": "user", "content": user_text}],
        "output_config": {"effort": EFFORT, "format": {"type": "json_schema", "schema": schema()}},
    }


def reservation(user_text: str, max_tokens: int, price: TokenPrice) -> float:
    ceiling = ac.estimate_cost(
        math.ceil(len(INSTRUCTION) / CHARS_PER_TOKEN),
        math.ceil(len(user_text) / CHARS_PER_TOKEN),
        max_tokens,
        price,
        batch=True,
    )
    return max(BASIS_USD, ceiling)


def read_choice(message: Any, entry: ReviewQueueEntry) -> tuple[str, Choice | None]:
    outcome = ac.read_message(message, MODEL)
    if outcome.error is not None:
        return outcome.error, None
    try:
        choice = Choice.model_validate_json(outcome.text or "")
    except ValidationError:
        return "invalid_output", None
    offered = {(c.judge, c.index) for c in entry.corrections}
    if choice.choice == "fix":
        if (choice.fix_judge, choice.fix_index) not in offered:
            return "invalid_output", None
    elif choice.fix_judge is not None or choice.fix_index is not None:
        return "invalid_output", None
    return "choice", choice


# --- fake client (no network) ----------------------------------------------------------------------------------------


@dataclass
class _Usage:
    input_tokens: int = 1000
    output_tokens: int = 100
    cache_read_input_tokens: int = 0
    cache_creation_input_tokens: int = 0


@dataclass
class _Block:
    text: str
    type: str = "text"


@dataclass
class _Message:
    content: list
    stop_reason: str = "end_turn"
    model: str = MODEL
    usage: _Usage = field(default_factory=_Usage)


@dataclass
class _Result:
    type: str
    message: Any = None


@dataclass
class _Line:
    custom_id: str
    result: _Result


class FakeBatches:
    """Mimics `client.messages.batches` from a table; counts batch creations; makes no network call."""

    def __init__(self, table: dict[str, dict[str, Any]]):
        self.table = table
        self.created: dict[str, list[dict[str, Any]]] = {}
        self.ids: dict[str, tuple[str, int]] = {}

    def create(self, requests):
        batch_id = f"msgbatch_fake{len(self.created) + 1:04d}"
        self.created[batch_id] = list(requests)
        return type("Batch", (), {"id": batch_id})()

    def retrieve(self, batch_id):
        return type("Batch", (), {"processing_status": "ended"})()

    def results(self, batch_id):
        for request in self.created[batch_id]:
            item_id, attempt = self.ids[request["custom_id"]]
            reply = self.table.get(item_id, {}).get("first" if attempt == 1 else "second", "errored")
            yield _Line(request["custom_id"], self._result(reply))

    @staticmethod
    def _result(reply: Any) -> _Result:
        if reply == "errored":
            return _Result("errored")
        if reply == "refusal":
            return _Result("succeeded", _Message([], stop_reason="refusal"))
        if reply == "truncated":
            return _Result("succeeded", _Message([_Block("{")], stop_reason="max_tokens"))
        if reply == "invalid":
            return _Result("succeeded", _Message([_Block("not json")]))
        return _Result("succeeded", _Message([_Block(json.dumps(reply))]))


class FakeClient:
    def __init__(self, table: dict[str, dict[str, Any]]):
        self.messages = type("Messages", (), {})()
        self.messages.batches = FakeBatches(table)


# --- the run ---------------------------------------------------------------------------------------------------------


def read_rows(out: Path) -> list[ResultRow]:
    path = Path(out) / RESULTS
    if not path.is_file():
        return []
    return [ResultRow.model_validate_json(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def append_rows(out: Path, rows: list[ResultRow]) -> None:
    path = Path(out) / RESULTS
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as handle:
        for row in rows:
            handle.write(row.model_dump_json() + "\n")
    os.chmod(path, 0o600)


def settled_usd(out: Path) -> float:
    return sum(row.cost_usd for row in read_rows(out)) + sum(s.reserved_usd for s in ac.open_batches(out, BATCH_OWNER))


@dataclass
class Pending:
    entry: ReviewQueueEntry
    text: str
    attempt: int
    reserved: float


def plan_pass(state: State, todo: list[ReviewQueueEntry], attempt: int) -> list[Pending]:
    max_tokens = FIRST_MAX_TOKENS if attempt == 1 else SECOND_MAX_TOKENS
    out = []
    for entry in todo:
        text = render_item(entry, state.packets[entry.item_id], state.selected.get(entry.item_id, {}))
        out.append(Pending(entry, text, attempt, reservation(text, max_tokens, state.price)))
    return out


def run_pass(client: Any, out: Path, state: State, pending: list[Pending], limit: float, sleep) -> list[ResultRow]:
    if not pending:
        return []
    estimate = sum(p.reserved for p in pending)
    settled = settled_usd(out)
    if settled + estimate > limit + 1e-9:
        raise Refused(
            EXIT_LIMIT,
            f"refused: pass {pending[0].attempt} estimate ${estimate:.2f} plus settled ${settled:.2f} is above the limit ${limit:.2f}",
        )
    max_tokens = FIRST_MAX_TOKENS if pending[0].attempt == 1 else SECOND_MAX_TOKENS
    entries = []
    ids: dict[str, tuple[str, int]] = {}
    by_cid: dict[str, Pending] = {}
    for p in pending:
        cid = ac.custom_id(p.entry.item_id, p.attempt, "adjudicate" + entry_sha256(p.entry))
        ids[cid] = (p.entry.item_id, p.attempt)
        by_cid[cid] = p
        item = ac.BatchItem(custom_id=cid, item_id=p.entry.item_id, attempt=p.attempt, reserved_usd=p.reserved)
        entries.append((item, params(p.text, max_tokens)))
    if isinstance(client, FakeClient):
        client.messages.batches.ids.update(ids)
    state_file = ac.submit_batch(
        client, out, owner=BATCH_OWNER, kind="judge", prompt_sha256=instruction_sha256(), entries=entries
    )
    say(f"pass {pending[0].attempt}: batch submitted, requests={len(entries)} estimate ${estimate:.2f}")
    ac.wait_for_batch(client, state_file.batch_id, sleep=sleep)
    return collect(client, out, state_file, by_cid, state.price)


def collect(client: Any, out: Path, batch: ac.BatchState, by_cid: dict[str, Pending], price: TokenPrice) -> list[ResultRow]:
    results = ac.batch_results(client, batch)
    rows: list[ResultRow] = []
    for item in batch.items:
        pending = by_cid[item.custom_id]
        message = ac.succeeded_message(results.get(item.custom_id))
        base = {"item_id": item.item_id, "entry_sha256": entry_sha256(pending.entry), "attempt": item.attempt}
        if message is None:
            rows.append(ResultRow(**base, outcome="errored"))
            continue
        usage = ac.judge_usage(message)
        cost = ac.usage_cost(usage, price, batch=True) or 0.0
        outcome, choice = read_choice(message, pending.entry)
        row = ResultRow(**base, outcome=outcome, usage=usage, cost_usd=cost)
        if choice is not None:
            row = row.model_copy(update={"choice": choice.choice, "fix_judge": choice.fix_judge, "fix_index": choice.fix_index})
        rows.append(row)
    append_rows(out, rows)
    ac.mark_collected(out, batch)
    return rows



def machine_choices(out: Path, entries: dict[str, ReviewQueueEntry]) -> dict[str, ResultRow]:
    """The last row with a choice per item, only while the entry is the one it was made on."""
    found: dict[str, ResultRow] = {}
    for row in read_rows(out):
        entry = entries.get(row.item_id)
        if entry is None or row.entry_sha256 != entry_sha256(entry):
            continue
        if row.outcome == "choice":
            found[row.item_id] = row
    return found


def attempts_of(out: Path, entries: dict[str, ReviewQueueEntry]) -> dict[str, list[ResultRow]]:
    found: dict[str, list[ResultRow]] = {}
    for row in read_rows(out):
        entry = entries.get(row.item_id)
        if entry is not None and row.entry_sha256 == entry_sha256(entry):
            found.setdefault(row.item_id, []).append(row)
    return found


def merge(state: State, owner: dict[str, OwnerDecision], machine: dict[str, ResultRow]) -> tuple[OwnerDecisionFile, dict[str, int]]:
    """One decision per queue entry, in queue order: the owner's choice, else the machine's (mixed items only), else
    `skip`. No `decided_at`."""
    decisions: list[OwnerDecision] = []
    counts = {"owner": 0, "machine": 0, "skip": 0}
    for entry in state.queue.entries:
        if entry.item_id in owner:
            decisions.append(owner[entry.item_id])
            counts["owner"] += 1
            continue
        row = machine.get(entry.item_id) if entry.audit is None else None
        if row is not None and row.choice is not None:
            fix = FixReference(judge=row.fix_judge, index=row.fix_index) if row.choice == "fix" else None
            decisions.append(OwnerDecision(item_id=entry.item_id, choice=row.choice, fix=fix))
            counts["machine"] += 1
            continue
        decisions.append(OwnerDecision(item_id=entry.item_id, choice="skip"))
        counts["skip"] += 1
    file = OwnerDecisionFile(queue_sha256=state.queue.queue_sha256, decisions=decisions)
    import_decisions(state.queue, file, state.corrections)
    return file, counts


def write_merged(out: Path, file: OwnerDecisionFile) -> Path:
    raw = (file.model_dump_json(exclude_none=True, indent=2) + "\n").encode("utf-8")
    digest = sha256_bytes(raw)
    target = Path(out) / MERGED_DIR / MERGED_NAME.format(sha8=file.queue_sha256[:8], digest12=digest[:12])
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(raw)
    os.chmod(target, 0o600)
    return target


def run(args: argparse.Namespace, *, client_factory=None, sleep=time.sleep) -> int:
    refuse_other_keys()
    limit = check_limit(args.limit)
    check_pin(Path(args.record))
    state = load_state(Path(args.run), Path(args.config), args.queue_sha256)
    out = Path(args.out)
    mixed = mixed_entries(state.queue)
    if args.expect_mixed is not None and len(mixed) != args.expect_mixed:
        raise Refused(EXIT_USAGE, f"the queue holds {len(mixed)} mixed items, not {args.expect_mixed}")
    owner, read, other = owner_choices(state, Path(args.owner_decisions) if args.owner_decisions else None)
    by_id = {entry.item_id: entry for entry in mixed}
    say(
        f"queue {state.queue.queue_sha256[:8]}: entries={len(state.queue.entries)} "
        f"audit={len(state.queue.entries) - len(mixed)} mixed={len(mixed)}"
    )
    say(f"owner decisions files: read={read} other queue={other} owner choices={len(owner)}")
    say(f"pin: gates commit {PINNED_GATES_COMMIT[:12]}; instruction sha256 {instruction_sha256()}")
    todo = [e for e in mixed if e.item_id not in owner]
    if not todo:
        file, counts = merge(state, owner, {})
        say("adjudication: owner only")
        return finish(args, out, file, counts)
    done = machine_choices(out, by_id) if not args.dry_run else {}
    tried = attempts_of(out, by_id) if not args.dry_run else {}
    first = [e for e in todo if e.item_id not in done and not tried.get(e.item_id)]
    first_plan = plan_pass(state, first, 1)
    estimate = sum(p.reserved for p in first_plan)
    say(
        f"XREV-A step 7 estimate: ${math.ceil(len(todo) * BASIS_USD * 100) / 100:.2f} "
        f"(model call; e11; items={len(todo)}; certain; no site change; run=adjudicate)"
    )
    say(f"first pass: requests={len(first_plan)} reservation ${estimate:.2f} limit ${limit:.2f}")
    if args.dry_run:
        settled = 0.0
        if estimate > limit + 1e-9:
            raise Refused(EXIT_LIMIT, f"refused: estimate ${estimate:.2f} is above the limit ${limit:.2f}")
        say(f"dry run: no client built, nothing written (settled ${settled:.2f})")
        return EXIT_OK
    if args.fake is not None:
        client = FakeClient(json.loads(Path(args.fake).read_text(encoding="utf-8")))
    else:
        client = (client_factory or ac.build_client)()
    for open_batch in ac.open_batches(out, BATCH_OWNER):
        pend = {}
        for item in open_batch.items:
            entry = by_id.get(item.item_id)
            if entry is None:
                raise Refused(EXIT_USAGE, "an open batch names an item that is no longer a mixed item of this queue")
            pend[item.custom_id] = Pending(entry, "", item.attempt, item.reserved_usd)
        ac.wait_for_batch(client, open_batch.batch_id, sleep=sleep)
        collect(client, out, open_batch, pend, state.price)
        say(f"open batch collected: requests={len(open_batch.items)}")
    done = machine_choices(out, by_id)
    tried = attempts_of(out, by_id)
    first = [e for e in todo if e.item_id not in done and not tried.get(e.item_id)]
    run_pass(client, out, state, plan_pass(state, first, 1), limit, sleep)
    tried = attempts_of(out, by_id)
    second = [
        e
        for e in todo
        if e.item_id not in machine_choices(out, by_id)
        and len(tried.get(e.item_id, [])) == 1
        and tried[e.item_id][0].outcome in TECHNICAL
    ]
    run_pass(client, out, state, plan_pass(state, second, 2), limit, sleep)
    machine = machine_choices(out, by_id)
    actual = sum(row.cost_usd for row in read_rows(out))
    say(f"XREV-A step 7 actual: ${math.ceil(actual * 100 - 1e-9) / 100:.2f}")
    file, counts = merge(state, owner, machine)
    say("adjudication: machine (claude-fable-5-2; Message Batches; mixed items only; owner decisions first; no human review; owner decision D-59)")
    return finish(args, out, file, counts)


def finish(args, out: Path, file: OwnerDecisionFile, counts: dict[str, int]) -> int:
    say(f"decisions by source: owner={counts['owner']} machine={counts['machine']} skip={counts['skip']}")
    if args.dry_run:
        return EXIT_OK
    path = write_merged(out, file)
    tally = {c: sum(1 for d in file.decisions if d.choice == c) for c in ("accept", "fix", "drop", "skip")}
    say(f"merged file: {path.name} sha256 {sha256_bytes(path.read_bytes())} decisions={len(file.decisions)} "
        + " ".join(f"{k}={v}" for k, v in tally.items()))
    return EXIT_OK


def credential_check_cmd() -> int:
    refuse_other_keys()
    check = ac.credential_check(ac.build_client(), sleep=time.sleep, clock=time.monotonic)
    for line in ac.credential_lines(check):
        say(line)
    return EXIT_OK


def hashes_cmd() -> int:
    say(f"machine adjudication script sha256: {sha256_bytes(Path(__file__).read_bytes())}")
    say(f"instruction sha256: {instruction_sha256()}")
    say(f"schema sha256: {schema_sha256()}")
    say(f"pinned gates commit: {PINNED_GATES_COMMIT}")
    return EXIT_OK


def parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="machine_adjudicate.py")
    sub = p.add_subparsers(dest="command", required=True)
    sub.add_parser("hashes")
    sub.add_parser("credential-check")
    r = sub.add_parser("run")
    r.add_argument("--run", required=True)
    r.add_argument("--config", required=True)
    r.add_argument("--record", required=True)
    r.add_argument("--out", required=True)
    r.add_argument("--owner-decisions")
    r.add_argument("--limit", type=float, default=STEP_LIMIT_USD)
    r.add_argument("--expect-mixed", type=int)
    r.add_argument("--queue-sha256")
    mode = r.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true")
    mode.add_argument("--fake")
    return p


def main(argv: list[str] | None = None, **kwargs) -> int:
    args = parser().parse_args(argv)
    try:
        if args.command == "hashes":
            return hashes_cmd()
        if args.command == "credential-check":
            return credential_check_cmd()
        return run(args, **kwargs)
    except Refused as exc:
        say(str(exc))
        return exc.code
    except (ac.ProviderUnavailable, ac.CredentialCheckFailed) as exc:
        say(str(exc))
        return EXIT_PROVIDER
    except Exception as exc:  # noqa: BLE001 - class name only: a message could echo request text
        say(f"stopped: {type(exc).__name__}")
        return EXIT_USAGE


if __name__ == "__main__":
    sys.exit(main())
