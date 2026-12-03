"""The judge client protocol, the fixture judge and the idempotent judging loop.

A `ReviewJudgeClient` takes one packet and returns one `JudgeRecord` (a verdict or one error kind, with usage). The loop
sends a packet only while no valid record exists for (item id, judge key, prompt hash, packet hash) and fewer than
`max_attempts` attempts are recorded; every record is appended to the judge's verdict file as it arrives. The provider
clients are plan 08.1-26; this module holds no network code.
"""

from collections.abc import Iterable, Mapping, Sequence
from pathlib import Path
from typing import Any, Protocol

from rag_sidecar.contracts.golden_review import (
    CriterionJudgement,
    JudgeRecord,
    JudgeUsage,
    JudgeVerdict,
    ProposedCorrection,
    ReviewJudge,
    ReviewPacket,
)

from rag_eval.finetune.llm import Usage
from rag_eval.golden_review.budget import cost_usd, estimate_tokens
from rag_eval.golden_review.packets import render_packet
from rag_eval.golden_review.store import append_jsonl, read_jsonl


class ReviewJudgeClient(Protocol):
    judge: ReviewJudge

    def judge_packet(self, packet: ReviewPacket, *, attempt: int, prompt_sha256: str) -> JudgeRecord: ...


def verdict_fits_packet(verdict: JudgeVerdict, packet: ReviewPacket) -> bool:
    """The verdict judges the packet's kind and names only passages of the packet."""
    if verdict.applies_to() != packet.kind:
        return False
    candidates = {passage.label for passage in packet.candidates}
    evidence = {passage.label for passage in packet.evidence}
    if not set(verdict.also_answers) <= candidates or not set(verdict.conflicts) <= candidates:
        return False
    for correction in verdict.proposed_corrections:
        if correction.candidate is not None and correction.candidate not in candidates:
            return False
        if correction.replaces is not None and correction.replaces not in evidence:
            return False
        if packet.kind == "no_answer" and correction.kind != "question_wording":
            return False
    return True


def checked_record(record: JudgeRecord, packet: ReviewPacket) -> JudgeRecord:
    """A verdict that does not fit its packet is kept as an `invalid_output` record with the same usage."""
    if record.verdict is not None and not verdict_fits_packet(record.verdict, packet):
        return record.model_copy(update={"verdict": None, "error": "invalid_output"})
    return record


def matching_records(
    records: Iterable[JudgeRecord], packet: ReviewPacket, judge_key: str, prompt_sha256: str
) -> list[JudgeRecord]:
    """The records of this judge on this packet, each checked against it (`checked_record`): a verdict stored while its
    packet was not at hand is checked when it is matched."""
    return [
        checked_record(record, packet)
        for record in records
        if record.item_id == packet.item_id
        and record.judge_key == judge_key
        and record.round == packet.round
        and record.prompt_sha256 == prompt_sha256
        and record.packet_sha256 == packet.packet_sha256
    ]


def select_record(records: Sequence[JudgeRecord]) -> JudgeRecord | None:
    """The latest valid verdict, else the latest error, else None."""
    valid = [record for record in records if record.verdict is not None]
    pool = valid or list(records)
    return max(pool, key=lambda record: record.attempt) if pool else None


def verdict_path(run_dir: Path, judge_key: str, round_: str = "first") -> Path:
    base = Path(run_dir) / ("fixes" if round_ == "fix" else "")
    return base / "verdicts" / f"{judge_key}.jsonl"


def load_records(run_dir: Path, judge_key: str, round_: str = "first") -> list[JudgeRecord]:
    return read_jsonl(verdict_path(run_dir, judge_key, round_), JudgeRecord, missing_ok=True)


def judge_packets(
    packets: Sequence[ReviewPacket],
    client: ReviewJudgeClient,
    run_dir: Path,
    prompt_sha256: str,
    max_attempts: int,
) -> int:
    """Sends each pending packet until a valid record exists or the attempts are used up; returns the calls made."""
    key = client.judge.key
    calls = 0
    for packet in packets:
        path = verdict_path(run_dir, key, packet.round)
        existing = matching_records(read_jsonl(path, JudgeRecord, missing_ok=True), packet, key, prompt_sha256)
        attempts = len(existing)
        if any(record.verdict is not None for record in existing):
            continue
        while attempts < max_attempts:
            attempts += 1
            record = checked_record(client.judge_packet(packet, attempt=attempts, prompt_sha256=prompt_sha256), packet)
            calls += 1
            append_jsonl(path, record)
            if record.verdict is not None:
                break
    return calls


# --- the fixture judge -------------------------------------------------------------------------------------------

FIXTURE_REASON = "fixture reason"


def _criterion(value: str) -> CriterionJudgement:
    return CriterionJudgement(value=value, reason=FIXTURE_REASON)


def fake_verdict(kind: str, spec: Any) -> JudgeVerdict:
    """A verdict from a fixture table entry: "accept", "reject", or {"overall", "corrections", "also_answers"}."""
    if isinstance(spec, str):
        spec = {"overall": spec}
    accept = spec["overall"] == "accept"
    first = "yes" if accept else "no"
    corrections = [ProposedCorrection.model_validate(entry) for entry in spec.get("corrections", [])]
    if kind == "answerable":
        criteria = {"evidence_supports": first, "evidence_complete": "yes", "no_candidate_answers": "not_applicable"}
    else:
        criteria = {"evidence_supports": "not_applicable", "evidence_complete": "not_applicable", "no_candidate_answers": first}
    return JudgeVerdict(
        **{name: _criterion(value) for name, value in criteria.items()},
        natural_question=_criterion("yes"),
        also_answers=list(spec.get("also_answers", [])),
        overall=spec["overall"],
        proposed_corrections=corrections,
    )


class FakeJudge:
    """Answers from a fixture table {round: {item id: {judge key: spec}}} and counts its calls; a missing entry is an
    `http` error. Usage is a character estimate; the cost follows the configured price."""

    def __init__(self, judge: ReviewJudge, table: Mapping[str, Mapping[str, Mapping[str, Any]]]):
        self.judge = judge
        self.table = table
        self.calls = 0

    def judge_packet(self, packet: ReviewPacket, *, attempt: int, prompt_sha256: str) -> JudgeRecord:
        self.calls += 1
        spec = self.table.get(packet.round, {}).get(packet.item_id, {}).get(self.judge.key)
        usage = Usage(input_tokens=estimate_tokens(render_packet(packet), packet.language), output_tokens=0)
        base = {
            "item_id": packet.item_id,
            "judge_key": self.judge.key,
            "round": packet.round,
            "prompt_sha256": prompt_sha256,
            "packet_sha256": packet.packet_sha256,
            "attempt": attempt,
        }
        if spec is None:
            return JudgeRecord(**base, error="http", usage=JudgeUsage(input_tokens=usage.input_tokens), cost_usd=0.0)
        verdict = fake_verdict(packet.kind, spec)
        usage = Usage(usage.input_tokens, estimate_tokens(verdict.model_dump_json(), packet.language))
        return JudgeRecord(
            **base,
            model=self.judge.model,
            verdict=verdict,
            usage=JudgeUsage(input_tokens=usage.input_tokens, output_tokens=usage.output_tokens),
            cost_usd=cost_usd(usage, self.judge.price),
        )
