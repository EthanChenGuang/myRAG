"""Phase 8 stage 4 (PYR-04, plan 08-22): the rank stages of the Python core, the rerank record and the refusal stage after dedupe.

Every case goes through POST /v1/retrieve with a stubbed PostgREST wire (no socket, no environment). TS resolves the rank plan; the
core writes the rerank record it was handed and decides the refusal from the floors and gate state in that plan.
"""

from __future__ import annotations

import copy
import json
import logging
from typing import Any

import httpx
import pytest
from test_retrieval_core import (
    CHUNK_A,
    CHUNK_B,
    _lexical_row,
    _row,
    _similarity_rows,
    _variant_of,
)
from test_retrieve_route import (
    AUTH,
    envelope,
    mock_client,
    post,
    route_app,
    search_payload,
)

import rag_sidecar.retrieval.core as core_module

STAGES = ["search", "fuse", "dedupe", "rerank", "refusal"]
GATE_LANGUAGES = ["zh", "en", "it"]


def refusal_plan(**overrides: Any) -> dict[str, Any]:
    plan: dict[str, Any] = {
        "timeout_ms": 1000,
        "threshold_enabled": False,
        "fixture_cells_allowed": True,
        "query_language": "en",
        "gate_languages": list(GATE_LANGUAGES),
        "rag_mode": None,
        "lexical_version": 2,
        "rerank_text_version": 1,
        "cells": [],
        "floor_text": 0.65,
        "floor_image": 0.5,
        "floor_standalone": False,
        "floor_translated": False,
    }
    plan.update(overrides)
    return plan


def record(status: str = "disabled", reason: str = "disabled", detail: str | None = None, reranker: Any = None) -> dict[str, Any]:
    return {"action": "record", "status": status, "reason": reason, "detail": detail, "reranker": reranker}


def rank_plan(rerank: dict[str, Any] | None = None, **refusal: Any) -> dict[str, Any]:
    return {"rerank": rerank if rerank is not None else record(), "refusal": refusal_plan(**refusal)}


def payload_with(rank: dict[str, Any] | None, **overrides: Any) -> dict[str, Any]:
    body = search_payload()
    if rank is not None:
        body["rank"] = rank
    body.update(overrides)
    return body


def rows_of(*rows: dict[str, Any]):
    calls: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return httpx.Response(200, json=list(rows))

    return handler, calls


def served(body: dict[str, Any], *rows: dict[str, Any]) -> dict[str, Any]:
    handler, _calls = rows_of(*rows)
    response = post(route_app(client=mock_client(handler)), envelope(body), AUTH)
    assert response.status_code == 200, response.text
    return response.json()


def stage(result: dict[str, Any], name: str) -> dict[str, Any]:
    return next(entry for entry in result["stages"] if entry["name"] == name)


def untimed(entry: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in entry.items() if key not in ("started_ms", "ended_ms")}


TWO_ROWS = (_row(CHUNK_A, 1, 0.91), _row(CHUNK_B, 2, 0.42))


# --- the rerank record ------------------------------------------------------------------------------------------------------


def test_a_record_plan_adds_the_rerank_and_refusal_stages_after_dedupe():
    result = served(payload_with(rank_plan()), *TWO_ROWS)
    assert [entry["name"] for entry in result["stages"]] == STAGES
    rerank = stage(result, "rerank")
    assert untimed(rerank) == {"name": "rerank", "status": "disabled", "reason": "disabled", "candidates_in": 2, "candidates_out": None}
    assert rerank["started_ms"] == rerank["ended_ms"]
    assert result["rank"]["rerank"] == {"status": "disabled"}


def test_a_disabled_record_with_the_auto_none_detail_keeps_it():
    result = served(payload_with(rank_plan(record(detail="auto:none"))), *TWO_ROWS)
    rerank = stage(result, "rerank")
    assert untimed(rerank) == {
        "name": "rerank",
        "status": "disabled",
        "reason": "disabled",
        "candidates_in": 2,
        "candidates_out": None,
        "detail": "auto:none",
    }


@pytest.mark.parametrize(("threshold_enabled", "reason"), [(True, "reranker_unavailable"), (False, "switch_off")])
def test_a_skipped_record_is_written_as_record_skipped_writes_it(threshold_enabled, reason):
    plan = rank_plan(
        record("skipped", "failed", "missing_key", {"id": "cohere", "model": "rerank-v5.0-pro"}), threshold_enabled=threshold_enabled
    )
    result = served(payload_with(plan), *TWO_ROWS)
    assert untimed(stage(result, "rerank")) == {
        "name": "rerank",
        "status": "skipped",
        "reason": "failed",
        "candidates_in": 2,
        "candidates_out": None,
        "detail": "missing_key",
    }
    assert result["rank"]["rerank"] == {"status": "skipped"}
    gate = result["rank"]["refusal"]["gate"]
    assert gate == {"decision": "not_applied", "basis": "none", "reason": reason, "top_score": None, "threshold": None, "cell_key": None}
    assert result["rank"]["refusal"]["decision"]["decision"] == "answer"


def test_a_disabled_record_with_the_threshold_on_reads_reranker_disabled():
    result = served(payload_with(rank_plan(threshold_enabled=True)), *TWO_ROWS)
    assert result["rank"]["refusal"]["gate"]["reason"] == "reranker_disabled"


# --- the refusal stage ------------------------------------------------------------------------------------------------------


def test_the_similarity_floor_answers_above_the_text_floor():
    result = served(payload_with(rank_plan()), *TWO_ROWS)
    refusal = result["rank"]["refusal"]
    assert refusal["decision"] == {
        "decision": "answer",
        "basis": "none",
        "reason": "above_similarity_floor",
        "top_score": 0.91,
        "threshold": 0.65,
        "cell_key": None,
    }
    assert refusal["gate"]["reason"] == "switch_off"
    assert untimed(stage(result, "refusal")) == {
        "name": "refusal",
        "status": "ok",
        "candidates_in": 2,
        "candidates_out": None,
        "counts": {"answered": 1},
        "detail": "above_similarity_floor",
    }


@pytest.mark.parametrize("floor", [0.91, 0.95])
def test_the_similarity_floor_refuses_at_or_below_the_text_floor(floor):
    result = served(payload_with(rank_plan(floor_text=floor)), *TWO_ROWS)
    decision = result["rank"]["refusal"]["decision"]
    assert decision == {
        "decision": "refuse",
        "basis": "similarity_floor",
        "reason": "below_similarity_floor",
        "top_score": 0.91,
        "threshold": floor,
        "cell_key": None,
    }
    refusal = stage(result, "refusal")
    assert refusal["counts"] == {"refused": 1}
    assert refusal["detail"] == "similarity_floor"


@pytest.mark.parametrize(("image_url", "floor_image", "decision"), [("x", 0.5, "answer"), ("x", 0.6, "refuse"), ("", 0.5, "refuse")])
def test_an_image_hit_above_the_image_floor_rescues_the_answer(image_url, floor_image, decision):
    image = _row(CHUNK_A, 1, 0.6)
    image["metadata"] = {"image_url": image_url}
    result = served(payload_with(rank_plan(floor_text=0.95, floor_image=floor_image)), image)
    assert result["rank"]["refusal"]["decision"]["decision"] == decision
    assert result["rank"]["refusal"]["decision"]["top_score"] == 0.6


def test_an_image_filename_counts_as_an_image():
    image = _row(CHUNK_A, 1, 0.6)
    image["document_filename"] = "Figure.PNG"
    result = served(payload_with(rank_plan(floor_text=0.95)), image)
    assert result["rank"]["refusal"]["decision"]["decision"] == "answer"


def test_zero_hits_read_no_candidates():
    result = served(payload_with(rank_plan()))
    assert result["fused_hits"] == []
    decision = result["rank"]["refusal"]["decision"]
    assert decision["decision"] == "not_applied" and decision["reason"] == "no_candidates"
    refusal = stage(result, "refusal")
    assert refusal["counts"] == {"not_applied": 1}
    assert refusal["detail"] == "no_candidates"
    assert refusal["candidates_in"] == 0


def test_lexical_only_hits_read_no_dense_similarity():
    body = payload_with(rank_plan())
    body["variants"][0]["lexical_tokens"] = ["alpha"]
    result = served(body, _lexical_row(CHUNK_A, 1, 0.5))
    assert result["rank"]["refusal"]["decision"]["reason"] == "no_dense_similarity"


def _tracked_body(*, standalone: bool, translated: bool, tracking: bool = True, floor_text: float = 0.65) -> dict[str, Any]:
    body = payload_with(rank_plan(floor_standalone=standalone, floor_translated=translated, floor_text=floor_text))
    base = body["variants"][0]
    body["variants"] = [{**base, "index": index, "dense_vector": [float(index), 1.0, 0.0]} for index in (0, 2)]
    if tracking:
        body["tracking"] = {"standalone_index": 0, "translated_indexes": [2] if translated else []}
    return body


def _tracked(body: dict[str, Any]) -> dict[str, Any]:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=_similarity_rows(_variant_of(json.loads(request.content))))

    response = post(route_app(client=mock_client(handler)), envelope(body), AUTH)
    assert response.status_code == 200, response.text
    return response.json()


def test_the_standalone_floor_reads_the_standalone_similarity():
    # standalone (variant 0): B 0.81, A 0.72; variant 2: A 0.66, C 0.93 (read only through the translated floor)
    result = _tracked(_tracked_body(standalone=True, translated=False, floor_text=0.8))
    decision = result["rank"]["refusal"]["decision"]
    assert decision["decision"] == "answer" and decision["top_score"] == 0.81
    assert "floor_translated_candidates" not in stage(result, "refusal")["counts"]


def test_the_standalone_floor_reads_zero_without_a_standalone_similarity():
    result = _tracked(_tracked_body(standalone=True, translated=False, tracking=False))
    decision = result["rank"]["refusal"]["decision"]
    assert decision["decision"] == "refuse" and decision["top_score"] == 0.0


def test_the_translated_floor_reads_the_larger_translated_similarity_and_counts_it():
    result = _tracked(_tracked_body(standalone=True, translated=True, floor_text=0.92))
    decision = result["rank"]["refusal"]["decision"]
    assert decision["decision"] == "answer" and decision["top_score"] == 0.93
    assert stage(result, "refusal")["counts"] == {"answered": 1, "floor_translated_candidates": 1}


def test_without_the_translated_floor_the_translated_similarity_is_not_read():
    body = _tracked_body(standalone=True, translated=False, floor_text=0.92)
    body["tracking"] = {"standalone_index": 0, "translated_indexes": [2]}
    result = _tracked(body)
    assert result["rank"]["refusal"]["decision"]["decision"] == "refuse"


# --- a request without a rank plan --------------------------------------------------------------------------------------------


def test_a_request_without_rank_returns_no_rank_and_three_stages():
    result = served(payload_with(None), *TWO_ROWS)
    assert "rank" not in result
    assert [entry["name"] for entry in result["stages"]] == ["search", "fuse", "dedupe"]


# --- cross-field rules, refused before any call ---------------------------------------------------------------------------------


CELL = {
    "key": "cohere|rerank-v5.0-pro|en|same",
    "status": "calibrated",
    "threshold": 0.25,
    "source": "fixture",
    "tokenizer_version": 2,
    "rerank_text_version": 1,
}


@pytest.mark.parametrize(
    ("name", "rank", "code"),
    [
        ("disabled with a failure reason", rank_plan(record("disabled", "failed")), "rank_record_inconsistent"),
        ("disabled with a reranker", rank_plan(record(reranker={"id": "cohere", "model": "m"})), "rank_record_inconsistent"),
        ("skipped with reason disabled", rank_plan(record("skipped", "disabled", "missing_key", {"id": "cohere", "model": "m"})), "rank_record_inconsistent"),
        ("skipped without a reranker", rank_plan(record("skipped", "failed", "missing_key")), "rank_record_inconsistent"),
        ("two cells with one key", rank_plan(cells=[CELL, dict(CELL)]), "rank_cell_duplicate"),
    ],
)
def test_inconsistent_rank_plans_are_refused_before_any_call(name, rank, code):
    handler, calls = rows_of(*TWO_ROWS)
    response = post(route_app(client=mock_client(handler)), envelope(payload_with(rank)), AUTH)
    assert response.status_code == 422, name
    assert response.json() == {"error": "unsupported_argument", "code": code}
    assert calls == []


def test_run_rank_is_exported_for_the_vector_runner():
    assert callable(getattr(core_module, "run_rank", None))


# --- logging (T-08-46): the rank stages log nothing -------------------------------------------------------------------------------


def test_the_rank_stages_log_nothing(caplog):
    caplog.set_level(logging.DEBUG)
    for body in (
        payload_with(rank_plan()),
        payload_with(rank_plan(record(detail="auto:none"))),
        payload_with(rank_plan(record("skipped", "failed", "missing_key", {"id": "cohere", "model": "m"}), threshold_enabled=True)),
        payload_with(rank_plan(floor_text=0.95)),
    ):
        served(copy.deepcopy(body), *TWO_ROWS)
    own = [entry for entry in caplog.records if entry.name.startswith("rag_sidecar")]
    assert own == []


# --- shared vectors (plan 08-22 Task 2): tests/fixtures/python-parity/rank.json, recorded by TS ----------------------------------

import asyncio
import math
import re
from pathlib import Path

from rag_sidecar.retrieval.jsnum import to_fixed
from rag_sidecar.retrieval.models import FusedHitOut, RankPlan
from rag_sidecar.retrieval.refusal import (
    Cell,
    FloorCandidate,
    Floors,
    GateCandidate,
    RefusalRecord,
    RerankerDescriptor,
    decide_refusal,
    floor_similarity,
    has_image,
    similarity_floor,
    translated_floor_count,
)

RANK_VECTOR_FILE = Path(__file__).resolve().parents[2] / "tests" / "fixtures" / "python-parity" / "rank.json"
RANK_VECTORS: dict[str, list[dict[str, Any]]] = json.loads(RANK_VECTOR_FILE.read_text(encoding="utf-8"))
RETRIEVAL_DIR = Path(core_module.__file__).resolve().parent


def _cases(section: str):
    return [pytest.param(case, id=case["name"]) for case in RANK_VECTORS[section]]


def _wire(record: RefusalRecord) -> dict[str, Any]:
    return {
        "decision": record.decision,
        "basis": record.basis,
        "reason": record.reason,
        "top_score": record.top_score,
        "threshold": record.threshold,
        "cell_key": record.cell_key,
    }


def _wire_hit(spec: dict[str, Any], index: int) -> dict[str, Any]:
    """The wire fused hit a spec stands for; python-parity-rank.test.ts builds the same object."""
    row: dict[str, Any] = {
        "hit": {
            "rank": index + 1,
            "chunk_id": spec["chunk_id"],
            "document_id": f"d{index}",
            "parent_id": None,
            "content": f"body {index}",
            "metadata": spec.get("metadata", {}),
            "chunk_index": 0,
            "section_path": [],
            "chunk_kind": None,
            "similarity": spec["similarity"],
            "lexical_score": None,
            "doc_type": None,
            "language": spec.get("language"),
            "document": {"filename": spec.get("filename", "fixture.md"), "created_at": None, "metadata": {}, "content_preview": ""},
        },
        "score": 1 / (60 + index + 1),
        "ranks": {"dense:0": index + 1},
    }
    if spec.get("standalone_similarity") is not None:
        row["standalone_similarity"] = spec["standalone_similarity"]
    if "translated_similarity" in spec:
        row["translated_similarity"] = spec["translated_similarity"]
    return row


@pytest.mark.parametrize("case", _cases("refusal_gate"))
def test_vector_refusal_gate(case):
    i = case["input"]
    reranker = i["reranker"]
    record = decide_refusal(
        enabled=i["enabled"],
        fixture_cells_allowed=i["profile"] == "eval",
        reranker=RerankerDescriptor(reranker["id"], reranker["model"], reranker["score_semantics"]) if reranker else None,
        rerank_status=i["rerank_status"],
        reranked=[GateCandidate(c["score"], c["language"]) for c in i["reranked"]],
        query_language=i["query_language"],
        cells={
            c["key"]: Cell(c["key"], c["status"], c["threshold"], c["source"], c["tokenizer_version"], c["rerank_text_version"])
            for c in i["cells"]
        },
        lexical_version=i["versions"]["lexical"],
        rerank_text_version=i["versions"]["rerank_text"],
        rag_mode=i["rag_mode"],
    )
    assert _wire(record) == case["expected"]


@pytest.mark.parametrize("case", _cases("similarity_floor"))
def test_vector_similarity_floor(case):
    i = case["input"]
    record = similarity_floor(
        [FloorCandidate(c["similarity"], c["has_image"]) for c in i["candidates"]],
        Floors(text=i["floors"]["text"], image=i["floors"]["image"]),
    )
    assert _wire(record) == case["expected"]


@pytest.mark.parametrize("case", _cases("floor_similarity"))
def test_vector_floor_similarity(case):
    i = case["input"]
    if i["op"] == "count":
        rows = [(row.get("standalone_similarity"), row.get("translated_similarity")) for row in i["rows"]]
        assert {"value": translated_floor_count(rows)} == case["expected"]
        return
    value = floor_similarity(
        i.get("similarity"),
        i.get("standalone_similarity"),
        i.get("translated_similarity"),
        standalone=i.get("standalone") is True,
        translated=i.get("translated") is True,
    )
    assert {"value": value} == case["expected"]


@pytest.mark.parametrize("case", _cases("has_image"))
def test_vector_has_image(case):
    i = case["input"]
    assert has_image(i["metadata"], i["filename"]) is case["expected"]


@pytest.mark.parametrize("case", _cases("to_fixed"))
def test_vector_to_fixed(case):
    i = case["input"]
    assert to_fixed(i["value"], i["digits"]) == case["expected"]


def _untimed(record: Any) -> dict[str, Any]:
    return {
        "name": record.name,
        "status": record.status,
        "reason": record.reason,
        "candidates_in": record.candidates_in,
        "candidates_out": record.candidates_out,
        "detail": record.detail,
        "counts": record.counts,
    }


def _is_call_case(case: dict[str, Any]) -> bool:
    decision = case["expected"]["decision"]
    return "vendor" in case["input"] or (decision["kind"] == "python" and decision["plan"]["rerank"]["action"] == "call")


@pytest.mark.parametrize(
    "case",
    [c for c in _cases("rank_stage") if c.values[0]["expected"]["decision"]["kind"] == "python" and not _is_call_case(c.values[0])],
)
def test_vector_rank_stage(case):
    expected = case["expected"]
    plan = RankPlan.model_validate(expected["decision"]["plan"])
    hits = [FusedHitOut.model_validate(_wire_hit(spec, index)) for index, spec in enumerate(case["input"]["hits"])]
    records: list[Any] = []
    result = asyncio.run(core_module.run_rank(plan, hits, capped_from=len(hits), records=records, started_at=0.0))
    assert result.refusal.decision.model_dump() == expected["refusal"]["decision"]
    assert result.refusal.gate.model_dump() == expected["refusal"]["gate"]
    assert result.rerank.status == expected["decision"]["plan"]["rerank"]["status"]
    assert [_untimed(r) for r in records] == expected["stages"]


def test_vector_rank_stage_covers_served_and_declined_cases():
    kinds = {case["expected"]["decision"]["kind"] for case in RANK_VECTORS["rank_stage"]}
    assert kinds == {"python", "ts"}


@pytest.mark.parametrize("value, expected", [(math.nan, "NaN"), (math.inf, "Infinity"), (-math.inf, "-Infinity")])
def test_to_fixed_non_finite(value, expected):
    assert to_fixed(value, 4) == expected


@pytest.mark.parametrize("digits", [-1, 101])
def test_to_fixed_digits_out_of_range(digits):
    with pytest.raises(ValueError):
        to_fixed(0.5, digits)


ROUND_CALL = re.compile(r"(?<![\w.])round\(")
FIXED_SPEC = re.compile(r"""(['"])[^'"\n]*\.\d+[fFeEgG%][^'"\n]*\1""")


def _formatting_findings(root: Path) -> list[str]:
    findings = []
    for path in sorted(root.rglob("*.py")):
        if path.name == "jsnum.py":
            continue
        text = path.read_text(encoding="utf-8")
        for pattern in (ROUND_CALL, FIXED_SPEC):
            findings.extend(f"{path.name}:{m.group(0)}" for m in pattern.finditer(text))
    return findings


def test_no_module_under_retrieval_rounds_or_formats_a_score():
    assert _formatting_findings(RETRIEVAL_DIR) == []


def test_the_formatting_scan_reports_a_planted_round(tmp_path):
    planted = tmp_path / "core.py"
    planted.write_text((RETRIEVAL_DIR / "core.py").read_text(encoding="utf-8") + "\nx = round(0.5, 2)\ny = f'{x:.4f}'\n", encoding="utf-8")
    findings = _formatting_findings(tmp_path)
    assert any("round(" in f for f in findings)
    assert any(".4f" in f for f in findings)


# --- plan 08-22b Task 4: rerank text, bodies, replies, completion and order (shared vectors) and the client (Python only) ----------

from pydantic import SecretStr

from rag_sidecar.retrieval import rerank as rerank_module
from rag_sidecar.retrieval import rerank_client as rerank_client_module
from rag_sidecar.settings import SidecarSettings, load_settings

LONE_SURROGATE_TOKEN = "<U+D800>"
RERANK_KEY = "rerank-test-placeholder-key"


def _expand(text: str) -> str:
    return text.replace(LONE_SURROGATE_TOKEN, "\ud800")


@pytest.mark.parametrize("case", _cases("rerank_text"))
def test_vector_rerank_text(case):
    i = case["input"]
    text, prefix_length = rerank_module.rerank_text(i["section_path"], i["content"])
    assert {"text": text, "prefix_length": prefix_length} == case["expected"]


@pytest.mark.parametrize("case", _cases("rerank_body"))
def test_vector_rerank_body(case):
    i = case["input"]
    query = _expand(i["query"])
    documents = [_expand(doc) for doc in i["documents"]]
    if i["provider"] == "cohere":
        body = rerank_module.cohere_body(i["model"], query, documents, i["want_spans"])
    else:
        body = rerank_module.voyage_body(i["model"], query, documents)
    expected = case["expected"]
    assert body == expected["body"].encode("utf-8")
    assert expected["path"] == ("/v2/rerank" if i["provider"] == "cohere" else "/v1/rerank")
    assert expected["authorization"] == f"Bearer {RERANK_KEY}"
    assert expected["content_type"] == "application/json"


def _reply(i: dict[str, Any]) -> dict[str, Any]:
    if not 200 <= i["status"] <= 299:
        return {"error": True}
    try:
        value = rerank_module.parse_js_json(i["body"].encode("utf-8"))
        parse = rerank_module.parse_cohere_reply if i["provider"] == "cohere" else rerank_module.parse_voyage_reply
        scores, usage = parse(value, i["n"])
    except rerank_module.RerankReplyError:
        return {"error": True}
    return {"scores": scores, "usage": usage}


@pytest.mark.parametrize("case", _cases("rerank_reply"))
def test_vector_rerank_reply(case):
    assert _reply(case["input"]) == case["expected"]


@pytest.mark.parametrize("case", _cases("complete_scores"))
def test_vector_complete_scores(case):
    i = case["input"]
    try:
        actual: dict[str, Any] = {"scores": rerank_module.complete_scores(i["n"], i["rows"])}
    except rerank_module.RerankReplyError:
        actual = {"error": True}
    assert actual == case["expected"]


@pytest.mark.parametrize("case", _cases("rerank_order"))
def test_vector_rerank_order(case):
    i = case["input"]
    assert {"order": rerank_module.ordered_indexes(i["n"], i["scores"])} == case["expected"]


def test_rerank_module_is_pure():
    text = Path(rerank_module.__file__).read_text(encoding="utf-8")
    assert "httpx" not in text and "os.environ" not in text and "logging" not in text


@pytest.mark.parametrize(
    "provider, configured, expected",
    [
        ("cohere", None, "https://api.cohere.com"),
        ("cohere", "  https://api.cohere.com//  ", "https://api.cohere.com"),
        ("cohere", "http://127.0.0.1:8787/", "http://127.0.0.1:8787"),
        ("cohere", "http://localhost:8787", "http://localhost:8787"),
        ("cohere", "http://rerank.example.com", None),
        ("cohere", "ftp://api.cohere.com", None),
        ("voyage", None, "https://api.voyageai.com/v1"),
        ("voyage", "https://api.voyageai.com/v1/", "https://api.voyageai.com/v1"),
        ("voyage", "https://api.voyageai.com", None),
        ("voyage", "http://127.0.0.1:8787/v1", "http://127.0.0.1:8787/v1"),
    ],
)
def test_base_url_resolution(provider, configured, expected):
    assert rerank_client_module.resolve_base_url(provider, configured) == expected


def _settings(**over: Any) -> SidecarSettings:
    return SidecarSettings(**over)


def test_status_ready_missing_key_unconfigured():
    ready = rerank_client_module.RerankClients(_settings(cohere_api_key=SecretStr(RERANK_KEY)))
    assert ready.status("cohere") == "ready"
    assert ready.status("voyage") == "rerank_key_missing"
    bad = rerank_client_module.RerankClients(
        _settings(cohere_api_key=SecretStr(RERANK_KEY), cohere_base_url="http://rerank.example.com")
    )
    assert bad.status("cohere") == "rerank_unconfigured"


def _mock(handler):
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


@pytest.mark.parametrize("provider, path", [("cohere", "/v2/rerank"), ("voyage", "/v1/rerank")])
def test_post_sends_exactly_the_body_and_two_headers(provider, path, caplog):
    caplog.set_level(logging.DEBUG)
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, content=b'{"ok":true}')

    settings = _settings(cohere_api_key=SecretStr(RERANK_KEY), voyage_api_key=SecretStr(RERANK_KEY))
    clients = rerank_client_module.RerankClients(settings, client=_mock(handler))
    body = rerank_module.cohere_body("m", "q", ["d"], False) if provider == "cohere" else rerank_module.voyage_body("m", "q", ["d"])
    status, content = asyncio.run(clients.post(provider, body))
    assert (status, content) == (200, b'{"ok":true}')
    assert len(seen) == 1 and seen[0].url.path == path and seen[0].content == body
    assert seen[0].headers["authorization"] == f"Bearer {RERANK_KEY}"
    assert seen[0].headers["content-type"] == "application/json"
    assert [r for r in caplog.records if r.name.startswith("rag_sidecar")] == []


def test_post_does_not_follow_a_redirect():
    calls: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return httpx.Response(302, headers={"location": "https://elsewhere.example/steal"})

    clients = rerank_client_module.RerankClients(_settings(cohere_api_key=SecretStr(RERANK_KEY)), client=_mock(handler))
    status, _ = asyncio.run(clients.post("cohere", b"{}"))
    assert status == 302 and len(calls) == 1


def test_transport_errors_map_to_one_class_without_text():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connection refused to secret-host", request=request)

    clients = rerank_client_module.RerankClients(_settings(cohere_api_key=SecretStr(RERANK_KEY)), client=_mock(handler))
    with pytest.raises(rerank_client_module.RerankTransportError) as info:
        asyncio.run(clients.post("cohere", b"{}"))
    assert "secret-host" not in str(info.value) and str(info.value) == ""


def test_reprs_show_no_key():
    settings = _settings(cohere_api_key=SecretStr(RERANK_KEY), voyage_api_key=SecretStr(RERANK_KEY))
    assert RERANK_KEY not in repr(rerank_client_module.RerankClients(settings))
    assert RERANK_KEY not in repr(settings)


def test_load_settings_reads_the_four_variables(monkeypatch):
    monkeypatch.setenv("COHERE_API_KEY", RERANK_KEY)
    monkeypatch.setenv("VOYAGE_API_KEY", "")
    monkeypatch.setenv("COHERE_BASE_URL", " https://api.cohere.com ")
    monkeypatch.setenv("VOYAGE_BASE_URL", "")
    settings = load_settings()
    assert settings.cohere_api_key is not None and settings.cohere_api_key.get_secret_value() == RERANK_KEY
    assert settings.voyage_api_key is None
    assert settings.cohere_base_url == "https://api.cohere.com"
    assert settings.voyage_base_url is None


# --- plan 08-22c (Task 5): hosted rerank served by the sidecar --------------------------------------------------------------------

from fastapi import APIRouter, FastAPI
from test_retrieve_route import NOW, settings

from rag_sidecar.auth import SharedSecretMiddleware
from rag_sidecar.retrieval.rerank_client import RerankClients
from rag_sidecar.retrieval.router import build_retrieve_router

RERANK_BASE = "http://127.0.0.1:9"
COHERE_FIXTURE_KEY = "cohere-fixture-placeholder-key-00000000"


def call(provider: str = "cohere", **overrides: Any) -> dict[str, Any]:
    action: dict[str, Any] = {
        "action": "call",
        "provider": provider,
        "model": "fake-quality-v1",
        "query": "neutral sample question",
        "want_spans": False,
        "timeout_ms": 1000,
        "detail": f"auto:{provider}",
    }
    action.update(overrides)
    return action


def rerank_clients(handler, *, cohere_key: str | None = COHERE_FIXTURE_KEY, cohere_base: str | None = RERANK_BASE) -> RerankClients:
    resolved = settings().model_copy(
        update={
            "cohere_api_key": SecretStr(cohere_key) if cohere_key is not None else None,
            "cohere_base_url": cohere_base,
            "voyage_api_key": SecretStr("voyage-fixture-placeholder-key-00000000"),
            "voyage_base_url": f"{RERANK_BASE}/v1",
        }
    )
    return RerankClients(resolved, client=httpx.AsyncClient(transport=httpx.MockTransport(handler)))


def rank_route_app(client, rerank: RerankClients | None) -> FastAPI:
    resolved = settings()
    app = FastAPI()
    app.add_middleware(SharedSecretMiddleware, settings=resolved)
    v1 = APIRouter(prefix="/v1")
    v1.include_router(build_retrieve_router(resolved, lambda: client, clock=lambda: float(NOW), rerank_factory=lambda: rerank))
    app.include_router(v1)
    return app


def cohere_reply(scores: list[float], **extra: Any) -> dict[str, Any]:
    results = sorted(({"index": i, "relevance_score": s} for i, s in enumerate(scores)), key=lambda r: -r["relevance_score"])
    return {"id": "fixture-response-id-placeholder", "results": results, **extra}


def vendor(status: int, payload: Any):
    bodies: list[bytes] = []

    async def handler(request: httpx.Request) -> httpx.Response:
        bodies.append(request.content)
        return httpx.Response(status, json=payload)

    return handler, bodies


def served_with(body: dict[str, Any], rerank: RerankClients | None, *rows: dict[str, Any]) -> tuple[httpx.Response, list]:
    handler, calls = rows_of(*rows)
    response = post(rank_route_app(mock_client(handler), rerank), envelope(body), AUTH)
    assert response.status_code == 200, response.text
    return response, calls


def test_a_call_is_served_with_scores_order_and_the_refusal_after_rerank():
    handler, bodies = vendor(200, cohere_reply([0.25, 0.75], meta={"billed_units": {"search_units": 1}}))
    response, _ = served_with(payload_with(rank_plan(call())), rerank_clients(handler), *TWO_ROWS)
    assert response.status_code == 200, response.text
    result = response.json()
    assert [entry["name"] for entry in result["stages"]] == STAGES
    assert result["rank"]["rerank"] == {"status": "ok", "scores": [0.25, 0.75], "order": [1, 0], "usage": {"search_units": 1}}
    rerank = untimed(stage(result, "rerank"))
    assert rerank == {
        "name": "rerank",
        "status": "ok",
        "candidates_in": 2,
        "candidates_out": 2,
        "counts": {"rerank_input": 2, "capped_from": 2},
        "detail": "auto:cohere",
    }
    assert len(bodies) == 1
    sent = json.loads(bodies[0])
    assert list(sent) == ["model", "query", "documents"]
    assert sent["query"] == "neutral sample question"


def test_a_call_without_a_key_is_unserved_before_any_rank_stage():
    handler, bodies = vendor(200, cohere_reply([0.5, 0.5]))
    response, calls = served_with(payload_with(rank_plan(call())), rerank_clients(handler, cohere_key=None), *TWO_ROWS)
    assert response.status_code == 200, response.text
    result = response.json()
    assert [entry["name"] for entry in result["stages"]] == ["search", "fuse", "dedupe"]
    assert result["rank"] == {"unserved": "rerank_key_missing"}
    assert bodies == []
    assert len(calls) == 1


def test_a_call_with_an_unusable_base_url_is_unconfigured():
    handler, bodies = vendor(200, cohere_reply([0.5, 0.5]))
    clients = rerank_clients(handler, cohere_base="ftp://127.0.0.1:9")
    response, _ = served_with(payload_with(rank_plan(call())), clients, *TWO_ROWS)
    assert response.json()["rank"] == {"unserved": "rerank_unconfigured"}
    assert bodies == []


def test_a_call_without_rerank_clients_is_unconfigured():
    response, _ = served_with(payload_with(rank_plan(call())), None, *TWO_ROWS)
    assert response.json()["rank"] == {"unserved": "rerank_unconfigured"}


@pytest.mark.parametrize(
    ("status", "payload"),
    [(503, {"message": "fixture rerank failure injected"}), (200, {"results": "malformed"}), (200, {"results": [{"index": 0, "relevance_score": 0.5}]})],
)
def test_a_vendor_failure_skips_the_stage_and_refuses_on_dedupe_order(status, payload):
    handler, bodies = vendor(status, payload)
    response, _ = served_with(payload_with(rank_plan(call(), threshold_enabled=True)), rerank_clients(handler), *TWO_ROWS)
    assert response.status_code == 200, response.text
    result = response.json()
    assert untimed(stage(result, "rerank")) == {"name": "rerank", "status": "skipped", "reason": "failed", "candidates_in": 2, "candidates_out": None}
    assert result["rank"]["rerank"] == {"status": "skipped"}
    assert result["rank"]["refusal"]["gate"]["reason"] == "reranker_unavailable"
    assert len(bodies) == 1


def test_a_slow_vendor_times_the_stage_out():
    async def slow(request: httpx.Request) -> httpx.Response:
        await asyncio.sleep(1.0)
        return httpx.Response(200, json=cohere_reply([0.5, 0.5]))

    response, _ = served_with(payload_with(rank_plan(call(timeout_ms=20))), rerank_clients(slow), *TWO_ROWS)
    result = response.json()
    assert untimed(stage(result, "rerank"))["reason"] == "timeout"
    assert result["rank"]["rerank"] == {"status": "skipped"}


def test_zero_hits_make_no_vendor_call():
    handler, bodies = vendor(200, cohere_reply([]))
    response, _ = served_with(payload_with(rank_plan(call())), rerank_clients(handler))
    result = response.json()
    assert result["rank"]["rerank"] == {"status": "ok", "scores": [], "order": []}
    assert bodies == []


def test_spans_are_returned_only_when_asked():
    reply = cohere_reply([0.25, 0.75])
    for row in reply["results"]:
        row["relevant_spans"] = [{"start": 0, "end": 4, "score": 0.5}]
    handler, bodies = vendor(200, reply)
    response, _ = served_with(payload_with(rank_plan(call(want_spans=True))), rerank_clients(handler), *TWO_ROWS)
    result = response.json()["rank"]["rerank"]
    assert result["spans"] == [[{"start": 0, "end": 4, "score": 0.5}], [{"start": 0, "end": 4, "score": 0.5}]]
    assert json.loads(bodies[0])["relevant_spans"] == {"mode": "enabled"}


def test_usage_beyond_the_contract_limits_is_not_carried():
    units = {f"unit_{i}": 1 for i in range(65)}
    handler, _ = vendor(200, cohere_reply([0.25, 0.75], meta={"billed_units": units}))
    response, _ = served_with(payload_with(rank_plan(call())), rerank_clients(handler), *TWO_ROWS)
    assert "usage" not in response.json()["rank"]["rerank"]


@pytest.mark.parametrize("extra", [{"api_key": "x"}, {"token": "x"}, {"base_url": "https://example.invalid"}, {"authorization": "Bearer x"}])
def test_a_credential_or_url_field_in_rank_is_refused(extra):
    handler, bodies = vendor(200, cohere_reply([0.5, 0.5]))
    rows, calls = rows_of(*TWO_ROWS)
    response = post(rank_route_app(mock_client(rows), rerank_clients(handler)), envelope(payload_with(rank_plan(call(**extra)))), AUTH)
    assert response.status_code == 422
    assert response.json() == {"error": "invalid_payload"}
    assert calls == [] and bodies == []


def test_hosted_rerank_logs_and_replies_no_key_query_text_or_url(caplog, capsys):
    caplog.set_level(logging.DEBUG)
    handler, _ = vendor(200, cohere_reply([0.25, 0.75]))
    failing, _ = vendor(503, {"message": "fixture rerank failure injected"})
    texts = []
    for clients in (rerank_clients(handler), rerank_clients(failing), rerank_clients(handler, cohere_key=None)):
        response, _ = served_with(payload_with(rank_plan(call(query="secretive neutral query"))), clients, *TWO_ROWS)
        texts.append(response.text)
    captured = capsys.readouterr()
    own = [entry for entry in caplog.records if entry.name.startswith("rag_sidecar")]
    assert own == []
    for text in [*texts, captured.out, captured.err]:
        for needle in (COHERE_FIXTURE_KEY, "secretive neutral query", RERANK_BASE, "body 0"):
            assert needle not in text


def _usage_counts(usage: dict[str, float] | None) -> dict[str, float]:
    """rerankUsageCounts of rank.ts: usage_<key lowercased, other characters as _>."""
    return {f"usage_{re.sub(r'[^a-z0-9_]', '_', key.lower())}": amount for key, amount in (usage or {}).items()}


@pytest.mark.parametrize("case", [c for c in _cases("rank_stage") if _is_call_case(c.values[0])])
def test_vector_rank_stage_call(case):
    """The call cases (plan 08-22c): the same vendor reply on a MockTransport; body, records, scores, order, spans and refusal. A call
    case without a scripted reply (declined_hosted, recorded with no fetch) is a transport failure on both sides."""
    i = case["input"]
    expected = case["expected"]
    assert expected["decision"]["kind"] == "python", "a call case must be served by Python"
    plan = RankPlan.model_validate(expected["decision"]["plan"])
    hits = [FusedHitOut.model_validate(_wire_hit(spec, index)) for index, spec in enumerate(i["hits"])]
    spec = i.get("vendor")
    bodies: list[str] = []

    async def handler(request: httpx.Request) -> httpx.Response:
        bodies.append(request.content.decode("utf-8"))
        if spec is None:
            raise httpx.ConnectError("no scripted reply")
        if spec.get("delay_ms"):
            await asyncio.sleep(spec["delay_ms"] / 1000)
        return httpx.Response(spec["status"], content=spec["body"].encode("utf-8"), headers={"content-type": "application/json"})

    records: list[Any] = []
    result = asyncio.run(
        core_module.run_rank(plan, hits, capped_from=len(hits), records=records, started_at=0.0, rerank=rerank_clients(handler))
    )
    if spec is not None:
        assert (bodies[0] if bodies else None) == expected["vendor_body"]
    stages = [_untimed(r) for r in records]
    if result.rerank.status == "ok" and result.rerank.usage:
        stages[0]["counts"] = {**(stages[0]["counts"] or {}), **_usage_counts(result.rerank.usage)}
    assert stages == expected["stages"]
    assert result.refusal.decision.model_dump() == expected["refusal"]["decision"]
    assert result.refusal.gate.model_dump() == expected["refusal"]["gate"]
    ids = [row.hit.chunk_id for row in hits]
    if spec is None:
        assert result.rerank.status == "skipped"
        return
    want = expected["rerank"]
    assert result.rerank.status == want["status"]
    assert (result.rerank.scores if result.rerank.status == "ok" else None) == want["scores"]
    order = [ids[index] for index in result.rerank.order] if result.rerank.order is not None else ids
    assert order == want["order"]
    spans = (
        [[span.model_dump() for span in entry] if entry else None for entry in result.rerank.spans]
        if result.rerank.spans is not None
        else None
    )
    assert spans == want["spans"]
