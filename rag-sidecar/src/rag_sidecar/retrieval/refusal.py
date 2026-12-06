"""The refusal gate and the similarity floor of the v2 rank stages (PYR-04, plan 08-22), ported from src/lib/rag/refusal/gate.ts,
src/lib/rag/refusal/floor.ts and the floor helpers of src/lib/rag/v2/stages/rank.ts.

TS resolves, Python executes: the switch, the threshold cells, the floors, the versions and the gate languages arrive in the rank
plan; this module reads no environment, no thresholds file and holds no language code. It imports no HTTP client and logs nothing.
Scores, similarities, floors and thresholds are compared as parsed doubles and never rounded; both sides are held to
tests/fixtures/python-parity/rank.json.
"""

from __future__ import annotations

import math
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from typing import Any, Literal

Decision = Literal["refuse", "answer", "not_applied"]
Basis = Literal["rerank_threshold", "similarity_floor", "none"]
ScoreSemantics = Literal["calibrated", "relative"]

CELL_MODES = frozenset({"strict", "balanced", "flexible"})
IMAGE_EXTENSIONS = (".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".svg")


@dataclass(frozen=True)
class RefusalRecord:
    decision: Decision
    basis: Basis
    reason: str
    top_score: float | None
    threshold: float | None
    cell_key: str | None


@dataclass(frozen=True)
class RerankerDescriptor:
    id: str
    model: str
    score_semantics: ScoreSemantics


@dataclass(frozen=True)
class GateCandidate:
    score: float | None
    language: str | None


@dataclass(frozen=True)
class Cell:
    key: str
    status: str
    threshold: float | None
    source: str
    tokenizer_version: int
    rerank_text_version: int


@dataclass(frozen=True)
class FloorCandidate:
    similarity: float | None
    has_image: bool = False


@dataclass(frozen=True)
class Floors:
    text: float
    image: float


def _finite(value: float | None) -> bool:
    return value is not None and not isinstance(value, bool) and math.isfinite(value)


def _not_applied(reason: str, *, top_score: float | None = None, threshold: float | None = None, cell_key: str | None = None) -> RefusalRecord:
    return RefusalRecord("not_applied", "none", reason, top_score, threshold, cell_key)


def cell_key(provider: str, model: str, query_language: str, pairing: str, mode: str | None = None) -> str:
    base = f"{provider}|{model}|{query_language}|{pairing}"
    return f"{base}|{mode}" if mode else base


def lookup_cell(cells: Mapping[str, Cell], key: str, rag_mode: str | None) -> Cell | None:
    """The mode cell (`key|mode`) first for strict, balanced and flexible; else, and when it is missing, the shared cell."""
    if rag_mode is not None and rag_mode in CELL_MODES:
        mode_cell = cells.get(f"{key}|{rag_mode}")
        if mode_cell is not None:
            return mode_cell
    return cells.get(key)


def decide_refusal(
    *,
    enabled: bool,
    fixture_cells_allowed: bool,
    reranker: RerankerDescriptor | None,
    rerank_status: str,
    reranked: Sequence[GateCandidate],
    query_language: str | None,
    cells: Mapping[str, Cell],
    lexical_version: int,
    rerank_text_version: int,
    rag_mode: str | None,
) -> RefusalRecord:
    """decideRefusal: the same checks in the same order, with the same reasons; `score < threshold` refuses."""
    if not enabled:
        return _not_applied("switch_off")
    if reranker is None:
        return _not_applied("reranker_disabled")
    if rerank_status != "ok":
        return _not_applied("reranker_unavailable")
    if reranker.score_semantics != "calibrated":
        return _not_applied("relative_scores")
    if len(reranked) == 0:
        return _not_applied("no_candidates")

    top = reranked[0]
    if not _finite(top.score):
        return _not_applied("invalid_score")
    score = float(top.score)  # type: ignore[arg-type]

    if query_language is None:
        return _not_applied("unknown_language")

    pairing = "cross" if top.language is not None and top.language != query_language else "same"
    key = cell_key(reranker.id, reranker.model, query_language, pairing)
    cell = lookup_cell(cells, key, rag_mode)

    if cell is None or cell.status != "calibrated":
        reason = f"cell_{cell.status}" if cell is not None else "cell_uncalibrated"
        return _not_applied(
            reason,
            top_score=score,
            threshold=cell.threshold if cell is not None else None,
            cell_key=cell.key if cell is not None else None,
        )

    if cell.tokenizer_version != lexical_version or cell.rerank_text_version != rerank_text_version:
        return _not_applied("cell_stale", top_score=score, threshold=cell.threshold, cell_key=cell.key)

    if cell.source == "fixture" and not fixture_cells_allowed:
        return _not_applied("cell_fixture_only", top_score=score, threshold=cell.threshold, cell_key=cell.key)

    threshold = cell.threshold
    if not _finite(threshold):
        return _not_applied("cell_uncalibrated", top_score=score, threshold=None, cell_key=cell.key)
    limit = float(threshold)  # type: ignore[arg-type]

    if score < limit:
        return RefusalRecord("refuse", "rerank_threshold", "below_threshold", score, limit, cell.key)
    return RefusalRecord("answer", "none", "above_threshold", score, limit, cell.key)


def similarity_floor(candidates: Sequence[FloorCandidate], floors: Floors) -> RefusalRecord:
    """similarityFloor: skip null and non-finite similarities; strictly greater passes the text floor and the image rescue."""
    if len(candidates) == 0:
        return _not_applied("no_candidates")

    has_dense = False
    best_text: float | None = None
    image_rescue = False
    for candidate in candidates:
        similarity = candidate.similarity
        if not _finite(similarity):
            continue
        value = float(similarity)  # type: ignore[arg-type]
        has_dense = True
        if best_text is None or value > best_text:
            best_text = value
        if candidate.has_image and value > floors.image:
            image_rescue = True

    if not has_dense:
        return _not_applied("no_dense_similarity")

    text_pass = best_text is not None and best_text > floors.text
    if text_pass or image_rescue:
        return RefusalRecord("answer", "none", "above_similarity_floor", best_text, floors.text, None)
    return RefusalRecord("refuse", "similarity_floor", "below_similarity_floor", best_text, floors.text, None)


def _from_translated_variant(translated_similarity: float | None, base: float) -> bool:
    return translated_similarity is not None and translated_similarity > base


def floor_similarity(
    similarity: float | None,
    standalone_similarity: float | None,
    translated_similarity: float | None,
    *,
    standalone: bool,
    translated: bool,
) -> float | None:
    """floorSimilarity: the hit's similarity; under the layer the standalone similarity (absent reads 0), and while the translated
    floor is effective the translated similarity when it is larger."""
    if not standalone:
        return similarity
    base = standalone_similarity if standalone_similarity is not None else 0.0
    if translated and _from_translated_variant(translated_similarity, base):
        return translated_similarity
    return base


def translated_floor_count(rows: Iterable[tuple[float | None, float | None]]) -> int:
    """translatedFloorCount over (standalone_similarity, translated_similarity) pairs."""
    return sum(
        1
        for standalone_similarity, translated_similarity in rows
        if _from_translated_variant(translated_similarity, standalone_similarity if standalone_similarity is not None else 0.0)
    )


def js_truthy(value: Any) -> bool:
    """JavaScript truthiness of a parsed JSON value: an empty list or object is truthy; "", 0, -0, NaN, false and null are falsy."""
    if value is None or value is False:
        return False
    if isinstance(value, bool):
        return True
    if isinstance(value, (int, float)):
        return not math.isnan(value) and value != 0
    if isinstance(value, str):
        return value != ""
    return True


def has_image(metadata: Mapping[str, Any] | None, filename: str) -> bool:
    """hitHasImage: a truthy metadata.image_url, or a filename ending with an image extension (lowercase compare)."""
    if metadata is not None and js_truthy(metadata.get("image_url")):
        return True
    name = filename.lower()
    return any(name.endswith(extension) for extension in IMAGE_EXTENSIONS)


def gate_language(language: str | None, gate_languages: Sequence[str]) -> str | None:
    return language if language is not None and language in gate_languages else None


def refusal_detail(record: RefusalRecord) -> str:
    """The refusal stage detail on the similarity floor: the basis when there is one, else the reason."""
    return record.basis if record.basis != "none" else record.reason


def refusal_counts(record: RefusalRecord, floor_translated_candidates: int | None = None) -> dict[str, int]:
    key = {"refuse": "refused", "answer": "answered"}.get(record.decision, "not_applied")
    counts = {key: 1}
    if floor_translated_candidates is not None:
        counts["floor_translated_candidates"] = floor_translated_candidates
    return counts
