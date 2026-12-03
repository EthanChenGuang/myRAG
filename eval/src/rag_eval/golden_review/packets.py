"""Packets and candidate passages (gates definitions "Packet" and "Candidate passages", G27-2).

`prepare` resolves every evidence quote of an answerable item to the chunks of the export that hold it (document keys
matched without case and quotes after normalisation, as `rag_eval.matching.chunk_matches_span` does); an item with a
quote in no chunk is a mechanical drop and gets no packet. Candidates are the union of the first k ids of each run file
in the order given, then the lexical ids, without the item's evidence chunks and without repeats, cut at the cap. With
`near_dup_against`, an item whose question matches (character 3-gram Jaccard at the configured threshold) a question of
the earlier files, or of an item of this file that got a packet before it, is a mechanical drop: the first one is kept.

Chunk export rows: `id` (or `chunk_id`), `document_id`, `text`, and optionally `document` (the file key) and
`section_path`. Run file rows: `{"item": <id>, "ids": [<chunk ids, best first>]}`. Nothing here prints a text.

A joined section path longer than the contract's limit (`DOCUMENT_KEY_MAX`) is cut to it by `fit_section`: the leading
parts are dropped and replaced by an ellipsis, so the most specific heading stays; a last part that is longer than the
limit on its own keeps its end. The cut is deterministic and changes no match: quotes are found in chunk texts only.
"""

import hashlib
import json
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from pathlib import Path

from rag_sidecar.contracts.golden import GoldenItem, GoldSpan
from rag_sidecar.contracts.golden_review import (
    DOCUMENT_KEY_MAX,
    ConsensusRecord,
    FixReference,
    GoldenReviewConfig,
    PacketPassage,
    PrepareReport,
    ReviewPacket,
    packet_digest,
)

from rag_eval.golden_io import load_golden
from rag_eval.golden_review.store import InputError, read_raw_jsonl
from rag_eval.matching import chunk_matches_span
from rag_eval.near_dup import jaccard

LEXICAL_POOL = "lexical"
SECTION_JOIN = " > "
SECTION_ELLIPSIS = "\u2026"


def fit_section(parts: Sequence[str], limit: int = DOCUMENT_KEY_MAX) -> str:
    """The section path joined with ` > `, cut to `limit` characters by dropping leading parts (most specific kept)."""
    joined = SECTION_JOIN.join(parts)
    if len(joined) <= limit:
        return joined
    for start in range(1, len(parts)):
        tail = SECTION_ELLIPSIS + SECTION_JOIN + SECTION_JOIN.join(parts[start:])
        if len(tail) <= limit:
            return tail
    return SECTION_ELLIPSIS + parts[-1][-(limit - len(SECTION_ELLIPSIS)) :]


@dataclass(frozen=True)
class ExportChunk:
    id: str
    document_id: str
    text: str
    document: str | None = None
    section: str = ""


@dataclass
class ChunkIndex:
    chunks: list[ExportChunk]
    by_id: dict[str, ExportChunk] = field(init=False)
    by_document_id: dict[str, list[ExportChunk]] = field(init=False)
    by_document_key: dict[str, list[ExportChunk]] = field(init=False)
    position: dict[str, int] = field(init=False)

    def __post_init__(self) -> None:
        self.by_id = {}
        self.position = {}
        self.by_document_id = {}
        self.by_document_key = {}
        for chunk in self.chunks:
            if chunk.id in self.by_id:
                raise InputError("chunk export repeats a chunk id")
            self.by_id[chunk.id] = chunk
            self.position[chunk.id] = len(self.position)
            self.by_document_id.setdefault(chunk.document_id, []).append(chunk)
            if chunk.document:
                self.by_document_key.setdefault(chunk.document.casefold(), []).append(chunk)


def load_chunks(path: Path) -> ChunkIndex:
    chunks: list[ExportChunk] = []
    for number, row in enumerate(read_raw_jsonl(path), start=1):
        chunk_id = row.get("id", row.get("chunk_id"))
        document_id, text = row.get("document_id"), row.get("text")
        if not isinstance(chunk_id, str) or not isinstance(document_id, str) or not isinstance(text, str):
            raise InputError(f"{Path(path).name}: row {number} needs id, document_id and text")
        document = row.get("document")
        section_path = row.get("section_path") or []
        section = fit_section([str(part) for part in section_path]) if isinstance(section_path, list) else ""
        chunks.append(
            ExportChunk(
                id=chunk_id,
                document_id=document_id,
                text=text,
                document=document if isinstance(document, str) and document else None,
                section=section,
            )
        )
    return ChunkIndex(chunks)


def load_run_file(path: Path) -> dict[str, list[str]]:
    rows: dict[str, list[str]] = {}
    for number, row in enumerate(read_raw_jsonl(path), start=1):
        item_id, ids = row.get("item"), row.get("ids")
        if not isinstance(item_id, str) or not isinstance(ids, list) or not all(isinstance(value, str) for value in ids):
            raise InputError(f"{Path(path).name}: row {number} needs item and a list of ids")
        if item_id in rows:
            raise InputError(f"{Path(path).name}: row {number} repeats an item")
        rows[item_id] = list(ids)
    return rows


def span_chunks(span: GoldSpan, index: ChunkIndex) -> list[ExportChunk]:
    """Chunks of the span's document that hold its quote, in export order."""
    found: list[ExportChunk] = []
    seen: set[str] = set()
    pools: list[tuple[str, list[ExportChunk]]] = []
    if span.document_id is not None:
        pools.append((span.document, index.by_document_id.get(span.document_id, [])))
    keyed = index.by_document_key.get(span.document.casefold(), [])
    pools.append((span.document, keyed))
    for document_name, chunks in pools:
        for chunk in chunks:
            if chunk.id in seen:
                continue
            if chunk_matches_span(document_name, chunk.text, span):
                found.append(chunk)
                seen.add(chunk.id)
    return sorted(found, key=lambda chunk: index.position[chunk.id])


def make_packet(**fields) -> ReviewPacket:
    payload = ReviewPacket.model_construct(packet_sha256="0" * 64, **fields).model_dump(mode="json")
    return ReviewPacket.model_validate({**payload, "packet_sha256": packet_digest(payload)})


def _document_key(chunk: ExportChunk, fallback: str) -> str:
    return chunk.document or fallback


def candidate_passages(
    item_id: str,
    pools: Sequence[tuple[str, dict[str, list[str]]]],
    lexical: dict[str, list[str]] | None,
    excluded: set[str],
    index: ChunkIndex,
    config: GoldenReviewConfig,
) -> tuple[list[PacketPassage], list[str]]:
    rule = config.candidates
    order: list[str] = []
    held_by: dict[str, list[str]] = {}
    served: list[str] = []
    legs: list[tuple[str, list[str], int]] = [(label, rows[item_id], rule.pool_top_k) for label, rows in pools if item_id in rows]
    if lexical is not None and item_id in lexical:
        legs.append((LEXICAL_POOL, lexical[item_id], rule.lexical_top_k))
    for label, ids, top_k in legs:
        served.append(label)
        for chunk_id in ids[:top_k]:
            if chunk_id not in index.by_id:
                raise InputError(f"run file {label} names a chunk that is not in the export")
            if chunk_id in excluded:
                continue
            if chunk_id not in held_by:
                held_by[chunk_id] = []
                order.append(chunk_id)
            if label not in held_by[chunk_id]:
                held_by[chunk_id].append(label)
    passages = []
    for number, chunk_id in enumerate(order[: rule.cap], start=1):
        chunk = index.by_id[chunk_id]
        passages.append(
            PacketPassage(
                label=f"C{number}",
                chunk_id=chunk.id,
                document=_document_key(chunk, chunk.document_id),
                section=chunk.section,
                text=chunk.text,
                pools=held_by[chunk_id],
            )
        )
    return passages, served


def mechanical(item_id: str, reason: str, rule: str) -> ConsensusRecord:
    return ConsensusRecord(item_id=item_id, consensus_class="mechanical_drop", rule=rule, mechanical_reason=reason)


def build_packet(
    item: GoldenItem,
    index: ChunkIndex,
    pools: Sequence[tuple[str, dict[str, list[str]]]],
    lexical: dict[str, list[str]] | None,
    config: GoldenReviewConfig,
) -> ReviewPacket | ConsensusRecord:
    evidence: list[PacketPassage] = []
    excluded: set[str] = set()
    for number, span in enumerate(item.gold_evidence, start=1):
        holders = span_chunks(span, index)
        if not holders:
            return mechanical(item.id, "quote_not_found", config.consensus.rule)
        excluded.update(chunk.id for chunk in holders)
        first = holders[0]
        evidence.append(
            PacketPassage(
                label=f"E{number}",
                chunk_id=first.id,
                document=_document_key(first, span.document),
                section=span.section,
                text=first.text,
                quote=span.quote,
            )
        )
    candidates, served = candidate_passages(item.id, pools, lexical, excluded, index, config)
    return make_packet(
        item_id=item.id,
        kind="answerable" if item.answerable else "no_answer",
        language=item.language,
        question=item.question,
        expected_answer=item.expected_answer if item.answerable else None,
        evidence=evidence,
        candidates=candidates,
        pools_served=served,
    )


def build_fix_packet(fixed: GoldenItem, packet: ReviewPacket, fix: FixReference, evidence: list[PacketPassage]) -> ReviewPacket:
    """The packet of the fix round: the corrected item, its evidence, and the first packet's other candidates."""
    evidence_chunks = {passage.chunk_id for passage in evidence}
    candidates = [
        passage.model_copy(update={"label": f"C{number}"})
        for number, passage in enumerate(
            (passage for passage in packet.candidates if passage.chunk_id not in evidence_chunks), start=1
        )
    ]
    return make_packet(
        item_id=fixed.id,
        round="fix",
        kind=packet.kind,
        language=fixed.language,
        question=fixed.question,
        expected_answer=fixed.expected_answer if fixed.answerable else None,
        evidence=evidence,
        candidates=candidates,
        pools_served=list(packet.pools_served),
        fix=fix,
    )


def render_packet(packet: ReviewPacket) -> str:
    """The user message a judge receives: the packet as JSON without its hash, round and fix reference."""
    payload = packet.model_dump(mode="json", exclude={"packet_sha256", "round", "fix", "schema_version", "pools_served"})
    for passage in payload["evidence"] + payload["candidates"]:
        passage.pop("pools", None)
        passage.pop("chunk_id", None)
    return json.dumps(payload, ensure_ascii=False, sort_keys=True)


def file_sha256(path: Path) -> str:
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def earlier_questions(paths: Iterable[Path]) -> list[str]:
    """The questions of the earlier golden files `--near-dup-against` names, in the order given."""
    questions: list[str] = []
    for path in paths:
        try:
            questions.extend(item.question for item in load_golden(path))
        except ValueError:
            raise InputError(f"{Path(path).name} is not a valid golden file") from None
    return questions


def is_near_duplicate(question: str, earlier: Sequence[str], threshold: float) -> bool:
    return any(jaccard(question, other) >= threshold for other in earlier)


@dataclass
class Prepared:
    packets: list[ReviewPacket]
    report: PrepareReport


def prepare(
    golden_path: Path,
    chunks_path: Path,
    lists: Sequence[tuple[str, Path]],
    lexical_path: Path | None,
    config: GoldenReviewConfig,
    *,
    near_dup_against: Iterable[Path] = (),
) -> Prepared:
    try:
        items = load_golden(golden_path)
    except ValueError:
        raise InputError(f"{Path(golden_path).name} is not a valid golden file") from None
    index = load_chunks(chunks_path)
    labels = [label for label, _ in lists]
    if len(set(labels)) != len(labels) or LEXICAL_POOL in labels:
        raise InputError("pool labels must be distinct and must not be the lexical label")
    pools = [(label, load_run_file(path)) for label, path in lists]
    lexical = load_run_file(lexical_path) if lexical_path is not None else None
    against = list(near_dup_against)
    earlier = earlier_questions(against)
    only = config.consensus.only_split
    scoped = [item for item in items if only is None or item.split == only]
    packets: list[ReviewPacket] = []
    mechanical_rows: list[ConsensusRecord] = []
    for item in scoped:
        built = build_packet(item, index, pools, lexical, config)
        if isinstance(built, ReviewPacket) and against:
            if is_near_duplicate(item.question, earlier, config.near_duplicate_threshold):
                built = mechanical(item.id, "near_duplicate", config.consensus.rule)
            else:
                earlier.append(item.question)
        if isinstance(built, ReviewPacket):
            packets.append(built)
        else:
            mechanical_rows.append(built)
    report = PrepareReport(
        golden_sha256=file_sha256(golden_path),
        chunks_sha256=file_sha256(chunks_path),
        only_split=only,
        items=len(scoped),
        other_split=len(items) - len(scoped),
        packets=len(packets),
        quote_not_found=sum(1 for row in mechanical_rows if row.mechanical_reason == "quote_not_found"),
        near_duplicate=sum(1 for row in mechanical_rows if row.mechanical_reason == "near_duplicate"),
        pools=[*labels, *([LEXICAL_POOL] if lexical is not None else [])],
        mechanical=mechanical_rows,
    )
    return Prepared(packets=packets, report=report)
