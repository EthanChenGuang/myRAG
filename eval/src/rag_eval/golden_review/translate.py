"""`translate`: the texts of each queue item in every configured target language, for an owner who does not read the
item's language.

For each queue item the translator receives numbered segments (the question, the expected answer, the evidence passages
and their quotes, the proposed corrections and every judge's reasons) as data and returns one structured translation per
target language, validated here (the same segment ids, nothing more). Records go to `translations/<language>.jsonl`; an
(item, language) with a valid record for the same source text is never sent again, and at most `max_attempts` attempts
are made across runs. The translator has its own budget, cumulative over the run directory like a judge's; a batch's whole
estimate is reserved before it is created and a batch that does not fit is cut to the items that fit (exit 3).
"""

import hashlib
import json
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError
from rag_sidecar.contracts.golden_review import (
    GoldenReviewConfig,
    JudgeRecord,
    JudgeUsage,
    ReviewPacket,
    ReviewQueue,
    TranslatorConfig,
)
from rag_sidecar.contracts.languages import Language

from rag_eval.finetune.llm import Usage, language_name
from rag_eval.golden_review import anthropic_client as ac
from rag_eval.golden_review import pipeline
from rag_eval.golden_review.budget import cost_usd, estimate_tokens
from rag_eval.golden_review.config import judge_prompt_sha256, read_prompt
from rag_eval.golden_review.estimate import TRANSLATE_PROMPT, prompt_tokens
from rag_eval.golden_review.store import InputError, append_jsonl, read_json, read_jsonl

TRANSLATIONS_DIR = "translations"
OWNER = "translator"
TRANSLATOR_EFFORT = "medium"
SEGMENT_ID_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$"
CRITERIA = ("evidence_supports", "evidence_complete", "no_candidate_answers", "natural_question")


class Segment(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    id: str = Field(pattern=SEGMENT_ID_PATTERN)
    text: str


class TranslationOutput(BaseModel):
    """The translator's structured reply: every segment it was given, by id, translated."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    segments: list[Segment]


class TranslationRecord(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    schema_version: Literal[1] = 1
    item_id: str
    language: Language
    source_sha256: str
    attempt: int = Field(ge=1)
    model: str | None = None
    segments: list[Segment] | None = None
    error: Literal["http", "refusal", "truncated", "invalid_output", "model_mismatch"] | None = None
    usage: JudgeUsage = Field(default_factory=JudgeUsage)
    cost_usd: float | None = None


def segments_for(packet: ReviewPacket, records: Mapping[str, JudgeRecord | None]) -> list[Segment]:
    out = [Segment(id="question", text=packet.question)]
    if packet.expected_answer:
        out.append(Segment(id="expected_answer", text=packet.expected_answer))
    for passage in packet.evidence:
        out.append(Segment(id=passage.label, text=passage.text))
        if passage.quote:
            out.append(Segment(id=f"{passage.label}.quote", text=passage.quote))
    for key, record in records.items():
        if record is None or record.verdict is None:
            continue
        verdict = record.verdict
        for name in CRITERIA:
            out.append(Segment(id=f"{key}.{name}", text=getattr(verdict, name).reason))
        for index, correction in enumerate(verdict.proposed_corrections):
            text = correction.text or correction.quote
            if text:
                out.append(Segment(id=f"{key}.fix{index}", text=text))
    return out


def source_sha256(segments: Sequence[Segment]) -> str:
    payload = json.dumps([segment.model_dump() for segment in segments], ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def translation_path(run_dir: Path, language: str) -> Path:
    return Path(run_dir) / TRANSLATIONS_DIR / f"{language}.jsonl"


def load_translations(run_dir: Path, language: str) -> list[TranslationRecord]:
    return read_jsonl(translation_path(run_dir, language), TranslationRecord, missing_ok=True)


def latest_translations(
    run_dir: Path, languages: Sequence[str], current: Mapping[str, str] | None = None
) -> dict[str, dict[str, TranslationRecord]]:
    """{language: {item id: the latest valid record}}. With `current` (item id to the `source_sha256` of the segments
    the page shows now) only a record of that source text counts; an item without one is untranslated."""
    out: dict[str, dict[str, TranslationRecord]] = {}
    for language in languages:
        best: dict[str, TranslationRecord] = {}
        for record in load_translations(run_dir, language):
            if record.segments is None:
                continue
            if current is not None and current.get(record.item_id) != record.source_sha256:
                continue
            if record.item_id not in best or record.attempt >= best[record.item_id].attempt:
                best[record.item_id] = record
        out[language] = best
    return out


def recorded_cost(run_dir: Path, translator: TranslatorConfig) -> float:
    """Money every translation record of the run directory cost, whatever languages are configured now: spend on a
    language removed from `target_languages` stays in the translator's cumulative limit."""
    total = 0.0
    directory = Path(run_dir) / TRANSLATIONS_DIR
    files = sorted(directory.glob("*.jsonl")) if directory.is_dir() else []
    for path in files:
        for record in read_jsonl(path, TranslationRecord):
            if record.cost_usd is not None:
                total += record.cost_usd
            else:
                total += cost_usd(Usage(record.usage.input_tokens, record.usage.output_tokens), translator.price) or 0.0
    return total


def user_message(segments: Sequence[Segment], language: str) -> str:
    return json.dumps(
        {"target_language": language_name(language), "segments": [segment.model_dump() for segment in segments]},
        ensure_ascii=False,
        sort_keys=True,
    )


def translation_params(translator: TranslatorConfig, system_prompt: str, segments: Sequence[Segment], language: str) -> dict[str, Any]:
    return {
        "model": translator.model,
        "max_tokens": translator.max_output_tokens,
        "system": ac.cached_system(system_prompt),
        "messages": [{"role": "user", "content": user_message(segments, language)}],
        "output_config": {
            "effort": TRANSLATOR_EFFORT,
            "format": {"type": "json_schema", "schema": ac.output_schema(TranslationOutput)},
        },
    }


def translation_record(
    message: Any, *, translator: TranslatorConfig, item: ac.BatchItem, expected_ids: Sequence[str]
) -> TranslationRecord:
    outcome = ac.read_message(message, translator.model)
    base: dict[str, Any] = {
        "item_id": item.item_id,
        "language": item.language,
        "source_sha256": item.source_sha256,
        "attempt": item.attempt,
        "model": outcome.model,
        "usage": outcome.usage,
        "cost_usd": ac.usage_cost(outcome.usage, translator.price, batch=True),
    }
    if outcome.error is not None:
        return TranslationRecord(**base, error=outcome.error)
    try:
        output = TranslationOutput.model_validate_json(outcome.text or "")
    except ValidationError:
        return TranslationRecord(**base, error="invalid_output")
    ids = [segment.id for segment in output.segments]
    if sorted(ids) != sorted(expected_ids) or len(set(ids)) != len(ids):
        return TranslationRecord(**base, error="invalid_output")
    return TranslationRecord(**base, segments=list(output.segments))


@dataclass
class TranslateRun:
    collected: int = 0
    translated: int = 0
    errors: int = 0
    submitted: int = 0
    open_batches: int = 0
    left: int = 0
    budget_stopped: bool = False
    batch_ids: list[str] = field(default_factory=list)


def _queue_work(run_dir: Path, config: GoldenReviewConfig) -> list[tuple[str, list[Segment]]]:
    queue_file = Path(run_dir) / pipeline.QUEUE
    if not queue_file.exists():
        raise InputError("no queue in the run directory: run queue first")
    queue = read_json(queue_file, ReviewQueue)
    packets = {packet.item_id: packet for packet in pipeline.load_packets(run_dir)}
    selected = pipeline.selected_records(
        list(packets.values()), pipeline.records_by_judge(run_dir, config), judge_prompt_sha256(config)
    )
    return [
        (entry.item_id, segments_for(packets[entry.item_id], selected.get(entry.item_id, {})))
        for entry in queue.entries
        if entry.item_id in packets
    ]


def _pending(
    run_dir: Path, config: GoldenReviewConfig, work: Sequence[tuple[str, list[Segment]]], in_flight: set[tuple[str, str]]
) -> list[tuple[str, str, list[Segment], str, int]]:
    out = []
    for language in config.translator.target_languages:
        records = load_translations(run_dir, language)
        for item_id, segments in work:
            sha = source_sha256(segments)
            if (item_id, language) in in_flight:
                continue
            mine = [r for r in records if r.item_id == item_id and r.source_sha256 == sha]
            if any(r.segments is not None for r in mine) or len(mine) >= config.consensus.max_attempts:
                continue
            out.append((item_id, language, segments, sha, len(mine) + 1))
    return out


def collect(run_dir: Path, config: GoldenReviewConfig, client: Any, run: TranslateRun) -> None:
    work = dict(_queue_work(run_dir, config))
    for state in ac.open_batches(run_dir, OWNER):
        if not ac.batch_ended(client, state.batch_id):
            run.open_batches += 1
            continue
        results = ac.batch_results(client, state)
        for item in state.items:
            path = translation_path(run_dir, item.language or "")
            existing = {(r.item_id, r.source_sha256, r.attempt) for r in load_translations(run_dir, item.language or "")}
            if (item.item_id, item.source_sha256, item.attempt) in existing:
                continue
            message = ac.succeeded_message(results.get(item.custom_id))
            segments = work.get(item.item_id, [])
            if message is None:
                record = TranslationRecord(
                    item_id=item.item_id,
                    language=item.language,
                    source_sha256=item.source_sha256,
                    attempt=item.attempt,
                    error="http",
                    cost_usd=0.0,
                )
            else:
                record = translation_record(message, translator=config.translator, item=item, expected_ids=[s.id for s in segments])
            append_jsonl(path, record)
            run.collected += 1
            if record.segments is not None:
                run.translated += 1
            else:
                run.errors += 1
        ac.mark_collected(run_dir, state)


def run_translate(
    run_dir: Path,
    config: GoldenReviewConfig,
    *,
    limit_usd: float,
    client_factory: Callable[[], Any],
    no_wait: bool,
    sleep: Callable[[float], None],
) -> tuple[TranslateRun, Any]:
    from rag_eval.golden_review.dispatch import DollarBudget

    translator = config.translator
    if translator.route != "anthropic_direct":
        raise InputError("translate: only route anthropic_direct is available for the translator in this build")
    budget = DollarBudget(limit_usd, translator.price)
    run = TranslateRun()
    client = None
    if ac.open_batches(run_dir, OWNER):
        client = client_factory()
        collect(run_dir, config, client, run)
    open_states = ac.open_batches(run_dir, OWNER)
    budget.prior_usd = recorded_cost(run_dir, translator) + sum(state.reserved_usd for state in open_states)
    in_flight = {(item.item_id, item.language or "") for state in open_states for item in state.items}
    pending = _pending(run_dir, config, _queue_work(run_dir, config), in_flight)
    system = read_prompt("translate_system.txt").strip()
    system_tokens = prompt_tokens((TRANSLATE_PROMPT,))
    entries = []
    for item_id, language, segments, sha, attempt in pending:
        user_tokens = estimate_tokens("\n".join(segment.text for segment in segments), language) + 8 * len(segments)
        reserved = ac.estimate_cost(system_tokens, user_tokens, translator.max_output_tokens, translator.price, batch=True)
        if not budget.reserve_usd(reserved):
            run.budget_stopped = True
            break
        item = ac.BatchItem(
            custom_id=ac.custom_id(item_id, attempt, language + sha),
            item_id=item_id,
            language=language,
            source_sha256=sha,
            attempt=attempt,
            reserved_usd=reserved,
        )
        entries.append((item, translation_params(translator, system, segments, language)))
    run.left = len(pending) - len(entries)
    if entries:
        client = client or client_factory()
        state = ac.submit_batch(client, run_dir, owner=OWNER, kind="translator", prompt_sha256=_translate_prompt(config), entries=entries)
        run.submitted = len(entries)
        run.batch_ids.append(state.batch_id)
        if not no_wait:
            ac.wait_for_batch(client, state.batch_id, sleep=sleep)
            collect(run_dir, config, client, run)
    run.open_batches = len(ac.open_batches(run_dir, OWNER))
    return run, budget


def _translate_prompt(config: GoldenReviewConfig) -> str:
    return hashlib.sha256(f"{config.prompts.version}\n{config.prompts.translate_system_sha256}".encode()).hexdigest()
