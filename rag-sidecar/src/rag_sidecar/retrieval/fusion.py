"""Leg split, RRF and dedupe, mirroring splitLegs/mapRow (backend/pgvector.ts), listsFromLegs (v2/port.ts), rrf (fusion/rrf.ts)
and dedupeAndCap/sliceCap (fusion/dedupe.ts, v2/stages/search.ts). Scores are plain float arithmetic in the TS order; nothing
is rounded."""

from __future__ import annotations

from dataclasses import dataclass, field

from rag_sidecar.retrieval.models import (
    CoreParams,
    DedupeCounts,
    DenseMode,
    Hit,
    HitDocument,
    HybridRow,
)


@dataclass(frozen=True)
class RankedList:
    id: str
    weight: float
    hits: list[Hit]


@dataclass
class FusedHit:
    hit: Hit
    score: float
    ranks: dict[str, int] = field(default_factory=dict)


@dataclass(frozen=True)
class Legs:
    dense: list[Hit]
    lexical: list[Hit]
    dense_mode: DenseMode | None


@dataclass(frozen=True)
class DedupeResult:
    hits: list[FusedHit]
    counts: DedupeCounts


def map_row(row: HybridRow) -> Hit:
    optional: dict[str, object] = {}
    if isinstance(row.dup_cluster_id, str) and len(row.dup_cluster_id) > 0:
        optional["dup_cluster_id"] = row.dup_cluster_id
    if isinstance(row.is_current, bool):
        optional["is_current"] = row.is_current
    if isinstance(row.document_version, (int, float)) and not isinstance(row.document_version, bool):
        optional["document_version"] = row.document_version
    return Hit(
        rank=row.rank,
        chunk_id=str(row.chunk_id),
        document_id=str(row.document_id),
        parent_id=str(row.parent_id) if row.parent_id else None,
        content=row.content,
        metadata=row.metadata if row.metadata is not None else {},
        chunk_index=row.chunk_index,
        section_path=row.section_path if row.section_path is not None else [],
        chunk_kind=row.chunk_kind,
        similarity=row.similarity,
        lexical_score=row.lexical_score,
        doc_type=row.doc_type,
        language=row.language,
        document=HitDocument(
            filename=row.document_filename if row.document_filename is not None else "",
            created_at=row.document_created_at,
            metadata=row.document_metadata if row.document_metadata is not None else {},
            content_preview=row.document_content_preview if row.document_content_preview is not None else "",
        ),
        **optional,
    )


def split_legs(rows: list[HybridRow]) -> Legs:
    """Row order is kept; a leg other than dense or lexical is dropped; the last exact/ann dense_mode of a dense row wins."""
    dense: list[Hit] = []
    lexical: list[Hit] = []
    dense_mode: DenseMode | None = None
    for row in rows:
        hit = map_row(row)
        if row.leg == "dense":
            dense.append(hit)
            if row.dense_mode in ("exact", "ann"):
                dense_mode = row.dense_mode  # type: ignore[assignment]
        elif row.leg == "lexical":
            lexical.append(hit)
    return Legs(dense=dense, lexical=lexical, dense_mode=dense_mode)


def lists_from_legs(index: int, dense: list[Hit], lexical: list[Hit], params: CoreParams, dense_factor: float = 1.0) -> list[RankedList]:
    lists: list[RankedList] = []
    if len(dense) > 0:
        lists.append(RankedList(id=f"dense:{index}", weight=params.leg_weight_dense * dense_factor, hits=dense))
    if len(lexical) > 0:
        lists.append(RankedList(id=f"lexical:{index}", weight=params.leg_weight_lexical, hits=lexical))
    return lists


def rrf(lists: list[RankedList], k: int = 60) -> list[FusedHit]:
    ordered = sorted(lists, key=lambda item: item.id)
    acc: dict[str, FusedHit] = {}
    for ranked in ordered:
        if ranked.weight <= 0 or len(ranked.hits) == 0:
            continue
        for hit in ranked.hits:
            existing = acc.get(hit.chunk_id)
            if existing is not None:
                existing.score += ranked.weight / (k + hit.rank)
                existing.ranks[ranked.id] = hit.rank
            else:
                acc[hit.chunk_id] = FusedHit(hit=hit, score=ranked.weight / (k + hit.rank), ranks={ranked.id: hit.rank})
    # Chunk ids are ASCII UUID strings, for which Python code-point order equals the TS UTF-16 order of the tie break.
    return sorted(acc.values(), key=lambda row: (-row.score, row.hit.chunk_id))


def dedupe_and_cap(fused: list[FusedHit], *, by_parent: bool, cap: int) -> DedupeResult:
    seen_chunks: set[str] = set()
    seen_parents: set[str] = set()
    kept: list[FusedHit] = []
    removed = 0
    for row in fused:
        chunk_id = row.hit.chunk_id
        parent_id = row.hit.parent_id
        if chunk_id in seen_chunks:
            removed += 1
            continue
        if by_parent and parent_id is not None and parent_id in seen_parents:
            removed += 1
            continue
        seen_chunks.add(chunk_id)
        if by_parent and parent_id is not None:
            seen_parents.add(parent_id)
        kept.append(row)
    hits = kept[:cap]
    return DedupeResult(
        hits=hits,
        counts=DedupeCounts(candidates_in=len(fused), deduped=removed, rerank_input=len(hits), capped_from=len(kept)),
    )


def slice_cap(fused: list[FusedHit], cap: int) -> DedupeResult:
    hits = fused[:cap]
    return DedupeResult(
        hits=hits,
        counts=DedupeCounts(candidates_in=len(fused), deduped=0, rerank_input=len(hits), capped_from=len(fused)),
    )
