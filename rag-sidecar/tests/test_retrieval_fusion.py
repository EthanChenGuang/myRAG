"""D-33: leg split, RRF, dedupe and cap held to the shared vectors that the TS functions (the oracle) recorded; exact float equality."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from rag_sidecar.retrieval.fusion import (
    DedupeResult,
    FusedHit,
    Legs,
    RankedList,
    anchor_to_standalone,
    dedupe_and_cap,
    fuse_round,
    lists_from_legs,
    rrf,
    slice_cap,
    split_legs,
    with_translated_similarity,
)
from rag_sidecar.retrieval.models import CoreParams, Hit, HitDocument, HybridRow, Tracking

REPO_ROOT = Path(__file__).resolve().parents[2]
VECTOR_DIR = REPO_ROOT / "tests" / "fixtures" / "python-parity"


def _cases(file: str) -> list[dict[str, Any]]:
    return json.loads((VECTOR_DIR / file).read_text(encoding="utf-8"))["cases"]


def assert_same_json(actual: Any, expected: Any, where: str = "$") -> None:
    """Exact equality of parsed JSON values; a bool never equals a number and nothing is rounded."""
    if isinstance(expected, bool) or isinstance(actual, bool):
        assert isinstance(actual, bool) and isinstance(expected, bool) and actual is expected, where
    elif isinstance(expected, (int, float)):
        assert isinstance(actual, (int, float)) and actual == expected, f"{where}: {actual!r} != {expected!r}"
    elif isinstance(expected, list):
        assert isinstance(actual, list) and len(actual) == len(expected), where
        for index, (left, right) in enumerate(zip(actual, expected, strict=True)):
            assert_same_json(left, right, f"{where}[{index}]")
    elif isinstance(expected, dict):
        assert isinstance(actual, dict) and set(actual) == set(expected), f"{where}: {sorted(actual)} != {sorted(expected)}"
        for key, value in expected.items():
            assert_same_json(actual[key], value, f"{where}.{key}")
    else:
        assert actual == expected and type(actual) is type(expected), f"{where}: {actual!r} != {expected!r}"


def _hit(source: dict[str, Any]) -> Hit:
    return Hit(
        rank=source["rank"],
        chunk_id=source["chunk_id"],
        document_id=source["document_id"],
        parent_id=source["parent_id"],
        content=source.get("content", ""),
        metadata={},
        chunk_index=None,
        section_path=[],
        chunk_kind=None,
        similarity=source.get("similarity"),
        lexical_score=None,
        doc_type=None,
        language=None,
        document=HitDocument(filename="", created_at=None, metadata={}, content_preview=""),
    )


def _params(source: dict[str, Any]) -> CoreParams:
    return CoreParams(
        rrf_k=60,
        leg_weight_dense=source["leg_weight_dense"],
        leg_weight_lexical=source["leg_weight_lexical"],
        rerank_input_cap=0,
        dedupe_by_parent=False,
    )


def _fused_row(row: FusedHit) -> dict[str, Any]:
    return {"chunk_id": row.hit.chunk_id, "rank": row.hit.rank, "content": row.hit.content, "score": row.score, "ranks": dict(row.ranks)}


def _list_row(ranked: RankedList) -> dict[str, Any]:
    return {"id": ranked.id, "weight": ranked.weight, "chunk_ids": [hit.chunk_id for hit in ranked.hits]}


def _dedupe_row(result: DedupeResult) -> dict[str, Any]:
    return {
        "hits": [
            {"chunk_id": row.hit.chunk_id, "parent_id": row.hit.parent_id, "rank": row.hit.rank, "score": row.score}
            for row in result.hits
        ],
        "counts": result.counts.model_dump(),
    }


def _run_rrf_case(source: dict[str, Any]) -> Any:
    if source["op"] == "rrf":
        lists = [RankedList(id=item["id"], weight=item["weight"], hits=[_hit(hit) for hit in item["hits"]]) for item in source["lists"]]
        fused = rrf(lists) if "k" not in source else rrf(lists, source["k"])
        return [_fused_row(row) for row in fused]
    if source["op"] == "lists_from_legs":
        lists = lists_from_legs(
            source["index"],
            [_hit(hit) for hit in source["dense"]],
            [_hit(hit) for hit in source["lexical"]],
            _params(source["params"]),
            source.get("dense_factor", 1.0),
        )
        return [_list_row(item) for item in lists]
    assert source["op"] == "fuse_variants"
    lists = [
        ranked
        for variant in source["variants"]
        for ranked in lists_from_legs(
            variant["index"],
            [_hit(hit) for hit in variant["dense"]],
            [_hit(hit) for hit in variant["lexical"]],
            _params(source["params"]),
            variant["dense_factor"],
        )
    ]
    return [_fused_row(row) for row in rrf(lists, source["k"])]


def _run_dedupe_case(source: dict[str, Any]) -> Any:
    fused = [FusedHit(hit=_hit(row), score=row["score"], ranks={}) for row in source["fused"]]
    if source["op"] == "slice_cap":
        return _dedupe_row(slice_cap(fused, source["cap"]))
    assert source["op"] == "dedupe_and_cap"
    return _dedupe_row(dedupe_and_cap(fused, by_parent=source["by_parent"], cap=source["cap"]))


def _run_legs_case(source: dict[str, Any]) -> Any:
    legs = split_legs([HybridRow.model_validate(row) for row in source["rows"]])
    return {
        "dense": [hit.model_dump(mode="json") for hit in legs.dense],
        "lexical": [hit.model_dump(mode="json") for hit in legs.lexical],
        "dense_mode": legs.dense_mode,
    }


def _tracked_row(row: FusedHit) -> dict[str, Any]:
    out: dict[str, Any] = {"chunk_id": row.hit.chunk_id, "score": row.score, "ranks": dict(row.ranks)}
    if row.standalone_similarity is not None:
        out["standalone_similarity"] = row.standalone_similarity
    if row.translated_similarity is not None:
        out["translated_similarity"] = row.translated_similarity
    return out


def _fused_from(rows: list[dict[str, Any]]) -> list[FusedHit]:
    return [FusedHit(hit=_hit(row), score=row["score"], ranks=dict(row["ranks"])) for row in rows]


def _run_tracking_case(source: dict[str, Any]) -> Any:
    if source["op"] == "anchor":
        return [_tracked_row(row) for row in anchor_to_standalone(_fused_from(source["fused"]), source["anchor_order"])]
    if source["op"] == "translated_similarity":
        translated = [[_hit(hit) for hit in variant["dense"]] for variant in source["variants"] if variant["kind"] == "translated"]
        return [_tracked_row(row) for row in with_translated_similarity(_fused_from(source["fused"]), translated)]
    assert source["op"] == "fuse_tracked"
    params = CoreParams(
        rrf_k=source["k"],
        leg_weight_dense=source["params"]["leg_weight_dense"],
        leg_weight_lexical=source["params"]["leg_weight_lexical"],
        rerank_input_cap=500,
        dedupe_by_parent=False,
    )
    searched = [
        (index, Legs(dense=[_hit(hit) for hit in variant["dense"]], lexical=[_hit(hit) for hit in variant["lexical"]], dense_mode=None), 1.0)
        for index, variant in enumerate(source["variants"])
    ]
    fused = fuse_round(searched, params, Tracking.model_validate(source["tracking"]))
    return [_tracked_row(row) for row in dedupe_and_cap(fused, by_parent=False, cap=500).hits]


RUNNERS = {
    "rrf.json": _run_rrf_case,
    "dedupe.json": _run_dedupe_case,
    "legs.json": _run_legs_case,
    "tracking.json": _run_tracking_case,
}
CASES = [(file, case) for file in RUNNERS for case in _cases(file)]


@pytest.mark.parametrize("file", list(RUNNERS))
def test_the_vector_file_holds_recorded_cases(file: str) -> None:
    cases = _cases(file)
    assert len(cases) > 0
    assert len({case["name"] for case in cases}) == len(cases)
    for case in cases:
        assert case["expected"] is not None, f"{file}: {case['name']} has no expected value; record it with the TS runner"


@pytest.mark.parametrize(("file", "case"), CASES, ids=[f"{file}:{case['name']}" for file, case in CASES])
def test_fusion_equals_the_ts_functions(file: str, case: dict[str, Any]) -> None:
    actual = json.loads(json.dumps(RUNNERS[file](case["input"])))
    assert_same_json(actual, case["expected"])


def test_the_rank_4_tie_vector_merges_one_chunk_at_0_03125() -> None:
    case = next(case for case in _cases("rrf.json") if case["name"] == "two_lists_tie_rank_4")
    fused = _run_rrf_case(case["input"])
    merged = [row for row in fused if len(row["ranks"]) == 2]
    assert len(merged) == 1
    assert merged[0]["score"] == 0.03125
    assert merged[0]["content"] == "dense copy"


def test_zero_rows_give_empty_legs_and_an_empty_fusion() -> None:
    legs = split_legs([])
    assert legs.dense == [] and legs.lexical == [] and legs.dense_mode is None
    assert rrf(lists_from_legs(0, legs.dense, legs.lexical, _params({"leg_weight_dense": 1, "leg_weight_lexical": 1}))) == []
    result = dedupe_and_cap([], by_parent=True, cap=5)
    assert result.hits == []
    assert result.counts.model_dump() == {"candidates_in": 0, "deduped": 0, "rerank_input": 0, "capped_from": 0}


def test_fuse_round_without_tracking_is_plain_rrf_with_no_similarity_member() -> None:
    case = next(case for case in _cases("tracking.json") if case["name"] == "fuse_three_variants_anchor_with_lexical_and_weights")
    source = case["input"]
    params = CoreParams(rrf_k=60, leg_weight_dense=1.3, leg_weight_lexical=0.7, rerank_input_cap=500, dedupe_by_parent=False)
    searched = [
        (index, Legs(dense=[_hit(hit) for hit in variant["dense"]], lexical=[_hit(hit) for hit in variant["lexical"]], dense_mode=None), 1.0)
        for index, variant in enumerate(source["variants"])
    ]
    plain = fuse_round(searched, params, None)
    lists = [ranked for index, legs, factor in searched for ranked in lists_from_legs(index, legs.dense, legs.lexical, params, factor)]
    assert [row.hit.chunk_id for row in plain] == [row.hit.chunk_id for row in rrf(lists, 60)]
    assert all(row.standalone_similarity is None and row.translated_similarity is None for row in plain)
