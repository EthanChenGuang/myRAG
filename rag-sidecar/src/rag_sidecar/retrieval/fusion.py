"""Leg split, RRF and dedupe, mirroring splitLegs/mapRow (backend/pgvector.ts), listsFromLegs (v2/port.ts), rrf (fusion/rrf.ts)
and dedupeAndCap/sliceCap (fusion/dedupe.ts, v2/stages/search.ts). Scores are plain float arithmetic in the TS order; nothing
is rounded. Since plan 08-21 also the fuse stage's standalone anchoring and similarity tracking (anchorToStandalone in
fusion/anchor.ts, standaloneAnchorOrder, withStandaloneSimilarity and withTranslatedSimilarity in v2/stages/search.ts)."""

from __future__ import annotations

from dataclasses import dataclass, field, replace

from rag_sidecar.retrieval.models import (
    CoreParams,
    DedupeCounts,
    DenseMode,
    Hit,
    HitDocument,
    HybridRow,
    Tracking,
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
    standalone_similarity: float | None = None
    translated_similarity: float | None = None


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


def anchor_to_standalone(fused: list[FusedHit], anchor_order: list[str]) -> list[FusedHit]:
    """anchorToStandalone: the standalone order interleaved ahead of the fused order, anchor first; rows keep score and ranks."""
    if len(anchor_order) == 0 or len(fused) < 2:
        return fused
    by_id = {row.hit.chunk_id: row for row in fused}
    first_index: dict[str, int] = {}
    for index, chunk_id in enumerate(anchor_order):
        first_index.setdefault(chunk_id, index)
    anchor = [chunk_id for index, chunk_id in enumerate(anchor_order) if chunk_id in by_id and first_index[chunk_id] == index]
    out: list[FusedHit] = []
    placed: set[str] = set()
    a = 0
    f = 0
    while len(out) < len(fused):
        while a < len(anchor) and anchor[a] in placed:
            a += 1
        if a < len(anchor):
            placed.add(anchor[a])
            out.append(by_id[anchor[a]])
            a += 1
        while f < len(fused) and fused[f].hit.chunk_id in placed:
            f += 1
        if f < len(fused):
            chunk_id = fused[f].hit.chunk_id
            placed.add(chunk_id)
            out.append(by_id[chunk_id])
            f += 1
    return out


def with_standalone_similarity(fused: list[FusedHit], standalone_dense: list[Hit]) -> list[FusedHit]:
    """The first dense hit of the standalone variant per chunk decides; a missing chunk or a hit without similarity reads 0.0."""
    similarity: dict[str, float] = {}
    for hit in standalone_dense:
        if hit.chunk_id not in similarity:
            similarity[hit.chunk_id] = hit.similarity if hit.similarity is not None else 0.0
    return [replace(row, standalone_similarity=similarity.get(row.hit.chunk_id, 0.0)) for row in fused]


def with_translated_similarity(fused: list[FusedHit], translated_dense: list[list[Hit]]) -> list[FusedHit]:
    """The largest similarity over the translated variants' dense legs; rows none of them found are returned unchanged."""
    best: dict[str, float] = {}
    for dense in translated_dense:
        for hit in dense:
            if hit.similarity is None:
                continue
            known = best.get(hit.chunk_id)
            if known is None or hit.similarity > known:
                best[hit.chunk_id] = hit.similarity
    if len(best) == 0:
        return fused
    return [row if row.hit.chunk_id not in best else replace(row, translated_similarity=best[row.hit.chunk_id]) for row in fused]


def fuse_round(searched: list[tuple[int, Legs, float]], params: CoreParams, tracking: Tracking | None) -> list[FusedHit]:
    """The fuse stage of runSearchStages: RRF over every variant's lists; with tracking (trackStandalone) the order is anchored to
    the standalone variant's own RRF order (dense factor 1, only with two or more variants) and every row carries its standalone
    similarity, then its translated similarity when translated variants are named. `searched` is in variant-index order."""
    lists: list[RankedList] = []
    for index, legs, dense_factor in searched:
        lists.extend(lists_from_legs(index, legs.dense, legs.lexical, params, dense_factor))
    fused = rrf(lists, params.rrf_k)
    if tracking is None:
        return fused
    by_index = {index: legs for index, legs, _factor in searched}
    standalone = by_index.get(tracking.standalone_index) if tracking.standalone_index is not None else None
    if standalone is not None and tracking.standalone_index is not None and len(searched) >= 2:
        own = rrf(lists_from_legs(tracking.standalone_index, standalone.dense, standalone.lexical, params), params.rrf_k)
        fused = anchor_to_standalone(fused, [row.hit.chunk_id for row in own])
    rows = with_standalone_similarity(fused, standalone.dense if standalone is not None else [])
    if len(tracking.translated_indexes) > 0:
        translated = [by_index[index].dense for index in sorted(set(tracking.translated_indexes)) if index in by_index]
        rows = with_translated_similarity(rows, translated)
    return rows
