"""`estimate`: what judging and translating the run directory's packets would cost, from files alone; it sends nothing.

Per judge: the packets of both rounds, the ones still to send (no valid record and attempts left, the rule of the
judging loop), their input tokens (the two judge prompt files and the rendered packet, counted with `estimate_tokens`),
an output-token assumption per call and the dollars at the configured price. The assumption is the judge's
`max_output_tokens` until the run directory holds records of that judge with a verdict; then it is their mean output
tokens, rounded up. The translator is counted once per queue item (every packet while no queue exists) and target
language still without a valid translation, with its measured mean output tokens or else its `max_output_tokens` per call. A null price gives tokens and no dollars.
"""

import math
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from rag_sidecar.contracts.golden_review import (
    GoldenReviewConfig,
    JudgeRecord,
    ReviewPacket,
    ReviewQueue,
)

from rag_eval.finetune.llm import Usage
from rag_eval.golden_review import pipeline
from rag_eval.golden_review.budget import (
    DEFAULT_CHARS_PER_TOKEN,
    cost_usd,
    estimate_tokens,
)
from rag_eval.golden_review.config import PROMPT_FILES, judge_prompt_sha256, read_prompt
from rag_eval.golden_review.judges import load_records, matching_records
from rag_eval.golden_review.packets import render_packet
from rag_eval.golden_review.store import read_json

TRANSLATOR = "translator"
JUDGE_PROMPTS = ("judge_system_sha256", "rubric_sha256")
TRANSLATE_PROMPT = "translate_system_sha256"


@dataclass(frozen=True)
class EstimateLine:
    name: str
    kind: Literal["judge", "translator"]
    model: str
    batch: bool
    items: int
    pending: int
    calls: int
    input_tokens: int
    output_tokens_per_item: int
    output_source: Literal["config", "measured"]
    measured_records: int
    output_tokens: int
    cost_usd: float | None
    spent_usd: float | None


def prompt_tokens(names: tuple[str, ...]) -> int:
    """Prompt files are counted at the default ratio; the item's language reaches the model as data only."""
    return sum(math.ceil(len(read_prompt(PROMPT_FILES[name])) / DEFAULT_CHARS_PER_TOKEN) for name in names)


def packet_tokens(packet: ReviewPacket) -> int:
    return estimate_tokens(render_packet(packet), packet.language)


def _spent(records: list[JudgeRecord]) -> float | None:
    costs = [record.cost_usd for record in records]
    if any(cost is None for cost in costs):
        return None
    return float(sum(costs))


def _pending(packets: list[ReviewPacket], records: list[JudgeRecord], key: str, prompt: str, max_attempts: int) -> list[ReviewPacket]:
    pending = []
    for packet in packets:
        existing = matching_records(records, packet, key, prompt)
        if any(record.verdict is not None for record in existing) or len(existing) >= max_attempts:
            continue
        pending.append(packet)
    return pending


def judge_lines(run_dir: Path, config: GoldenReviewConfig) -> list[EstimateLine]:
    packets = [*pipeline.load_packets(run_dir), *pipeline.load_packets(run_dir, "fix", missing_ok=True)]
    prompt = judge_prompt_sha256(config)
    system = prompt_tokens(JUDGE_PROMPTS)
    lines: list[EstimateLine] = []
    for judge in config.judges:
        records = [*load_records(run_dir, judge.key), *load_records(run_dir, judge.key, "fix")]
        pending = _pending(packets, records, judge.key, prompt, config.consensus.max_attempts)
        measured = [record.usage.output_tokens for record in records if record.verdict is not None]
        per_item = math.ceil(sum(measured) / len(measured)) if measured else judge.max_output_tokens
        input_tokens = sum(system + packet_tokens(packet) for packet in pending)
        output_tokens = per_item * len(pending)
        lines.append(
            EstimateLine(
                name=judge.key,
                kind="judge",
                model=judge.model,
                batch=judge.batch,
                items=len(packets),
                pending=len(pending),
                calls=len(pending),
                input_tokens=input_tokens,
                output_tokens_per_item=per_item,
                output_source="measured" if measured else "config",
                measured_records=len(measured),
                output_tokens=output_tokens,
                cost_usd=cost_usd(Usage(input_tokens, output_tokens), judge.price),
                spent_usd=_spent(records),
            )
        )
    return lines


def _translation_tokens(packet: ReviewPacket) -> int:
    texts = [packet.question, packet.expected_answer or "", *(passage.text for passage in packet.evidence)]
    return estimate_tokens("\n".join(texts), packet.language)


def translator_line(run_dir: Path, config: GoldenReviewConfig) -> EstimateLine:
    """Calls still to make (queue item and target language without a valid translation); the output assumption is the
    measured mean once translations exist, else `max_output_tokens`."""
    from rag_eval.golden_review import translate

    translator = config.translator
    packets = {packet.item_id: packet for packet in pipeline.load_packets(run_dir)}
    queue_file = Path(run_dir) / pipeline.QUEUE
    if queue_file.exists():
        items = [packets[entry.item_id] for entry in read_json(queue_file, ReviewQueue).entries if entry.item_id in packets]
    else:
        items = list(packets.values())
    done = translate.latest_translations(run_dir, translator.target_languages)
    system = prompt_tokens((TRANSLATE_PROMPT,))
    measured = [
        record.usage.output_tokens
        for language in translator.target_languages
        for record in translate.load_translations(run_dir, language)
        if record.segments is not None
    ]
    per_call = math.ceil(sum(measured) / len(measured)) if measured else translator.max_output_tokens
    pending = [(packet, language) for language in translator.target_languages for packet in items if packet.item_id not in done[language]]
    calls = len(pending)
    input_tokens = sum(system + _translation_tokens(packet) for packet, _ in pending)
    output_tokens = per_call * calls
    return EstimateLine(
        name=TRANSLATOR,
        kind="translator",
        model=translator.model,
        batch=True,
        items=len(items),
        pending=len({packet.item_id for packet, _ in pending}),
        calls=calls,
        input_tokens=input_tokens,
        output_tokens_per_item=per_call,
        output_source="measured" if measured else "config",
        measured_records=len(measured),
        output_tokens=output_tokens,
        cost_usd=cost_usd(Usage(input_tokens, output_tokens), translator.price),
        spent_usd=translate.recorded_cost(run_dir, translator),
    )


def estimate(run_dir: Path, config: GoldenReviewConfig) -> list[EstimateLine]:
    return [*judge_lines(run_dir, config), translator_line(run_dir, config)]


def _usd(value: float | None) -> str:
    return "not priced" if value is None else f"{value:.4f}"


def estimate_lines(lines: list[EstimateLine]) -> list[str]:
    """Counts, tokens and dollars only."""
    out: list[str] = []
    for line in lines:
        head = f"estimate: {line.kind} {line.name}" if line.kind == "judge" else f"estimate: {line.kind}"
        spent = f" spent usd={'unknown' if line.spent_usd is None else f'{line.spent_usd:.4f}'}"
        out.append(
            f"{head} model={line.model} batch={'yes' if line.batch else 'no'} items={line.items} pending={line.pending} "
            f"calls={line.calls} input tokens={line.input_tokens} output tokens={line.output_tokens} "
            f"(per call {line.output_tokens_per_item} from {line.output_source} n={line.measured_records}) "
            f"usd={_usd(line.cost_usd)}{spent}"
        )
    costs = [line.cost_usd for line in lines]
    total = None if any(cost is None for cost in costs) else sum(costs)
    out.append(
        f"estimate: total calls={sum(line.calls for line in lines)} input tokens={sum(line.input_tokens for line in lines)} "
        f"output tokens={sum(line.output_tokens for line in lines)} usd={_usd(total)}"
    )
    return out
