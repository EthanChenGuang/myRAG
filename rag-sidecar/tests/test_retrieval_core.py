"""Phase 8 stage 1: the retrieval core over a stubbed PostgREST wire (no socket, no environment)."""

from __future__ import annotations

import asyncio
import json
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

import httpx
import pytest

import rag_sidecar.retrieval.core as core_module
from rag_sidecar.retrieval.core import run_core
from rag_sidecar.retrieval.eval_app import create_eval_app
from rag_sidecar.retrieval.models import CoreRequest, StageRecord
from rag_sidecar.retrieval.rpc_client import NonLoopbackUrlError, RetrievalRpcClient, RetrievalRpcError
from rag_sidecar.retrieval.stages import SKIPPED, StageFailed, run_stage

EDGE_URL = "http://127.0.0.1:54321"
CHUNK_A = "00000000-0000-4000-8000-00000000000a"
CHUNK_B = "00000000-0000-4000-8000-00000000000b"
DOCUMENT = "00000000-0000-4000-8000-0000000000d1"


def _row(chunk_id: str, rank: int, similarity: float) -> dict[str, Any]:
    return {
        "leg": "dense",
        "rank": rank,
        "chunk_id": chunk_id,
        "document_id": DOCUMENT,
        "content": f"fixture content {rank}",
        "metadata": {"page": rank},
        "chunk_index": rank - 1,
        "similarity": similarity,
        "lexical_score": None,
        "doc_type": None,
        "language": "en",
        "parent_id": None,
        "section_path": None,
        "chunk_kind": None,
        "document_filename": "fixture.md",
        "document_created_at": "2026-01-01T00:00:00+00:00",
        "document_metadata": None,
        "document_content_preview": None,
        "dense_mode": "exact",
        "dup_cluster_id": None,
        "is_current": None,
        "document_version": None,
    }


def core_request_body() -> dict[str, Any]:
    return {
        "tenant_key": "s:default",
        "access": {"mode": "off", "keys": []},
        "scan": {"iterative_scan": "off", "exact_scan_cutoff": 0},
        "params": {
            "rrf_k": 60,
            "leg_weight_dense": 1.0,
            "leg_weight_lexical": 1.0,
            "rerank_input_cap": 75,
            "dedupe_by_parent": False,
        },
        "timeouts_ms": {"search": 5000, "fuse": 1000, "dedupe": 1000},
        "variants": [
            {
                "index": 0,
                "embedding_profile_id": "openai-3-small-1536",
                "dense_vector": [0.25, -0.5, 0.125],
                "lexical_tokens": [],
                "lexical_languages": None,
                "dense_limit": 75,
                "lexical_limit": 75,
                "filters": {"current_only": True},
            }
        ],
    }


def stubbed_client() -> tuple[RetrievalRpcClient, list[httpx.Request]]:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json=[_row(CHUNK_A, 1, 0.91), _row(CHUNK_B, 2, 0.42)])

    http = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    return RetrievalRpcClient(base_url=EDGE_URL, service_key="fixture", client=http), seen


def test_retrieval_core_runs_search_fuse_dedupe_over_a_stubbed_wire():
    request = CoreRequest.model_validate(core_request_body())
    client, seen = stubbed_client()

    async def run():
        try:
            return await run_core(request, client)
        finally:
            await client._client.aclose()

    result = asyncio.run(run())

    assert len(seen) == 1
    assert seen[0].method == "POST"
    assert seen[0].url.path == "/rest/v1/rpc/hybrid_search_chunks"
    body = json.loads(seen[0].content)
    assert next(iter(body)) == "p_tenant_key"
    assert body["p_tenant_key"] == "s:default"
    assert result.fused_hits[0].hit.chunk_id == CHUNK_A
    assert [hit.hit.chunk_id for hit in result.fused_hits] == [CHUNK_A, CHUNK_B]
    assert [stage.name for stage in result.stages] == ["search", "fuse", "dedupe"]
    assert all(stage.status == "ok" for stage in result.stages)
    assert result.rpc_calls == 1


def test_retrieval_rpc_client_refuses_a_non_loopback_url():
    with pytest.raises(NonLoopbackUrlError):
        RetrievalRpcClient(base_url="https://abcdefgh.supabase.co", service_key="fixture")
    client = RetrievalRpcClient(base_url=EDGE_URL, service_key="fixture")
    asyncio.run(client.aclose())


SRC = Path(__file__).resolve().parent.parent / "src"


def test_retrieval_core_eval_app_imports_and_builds_without_environment():
    result = subprocess.run(
        [
            sys.executable,
            "-I",
            "-c",
            "from rag_sidecar.retrieval.eval_app import create_eval_app\ncreate_eval_app()\nprint('ok')",
        ],
        capture_output=True,
        text=True,
        env={"PYTHONPATH": str(SRC)},
        check=False,
    )
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == "ok"


def test_retrieval_core_parent_eof_calls_on_eof_once_the_stream_ends():
    import io

    from rag_sidecar.retrieval.eval_app import wait_for_parent_eof

    ended: list[bool] = []
    wait_for_parent_eof(io.BytesIO(b""), lambda: ended.append(True))
    assert ended == [True]


def test_retrieval_core_parent_watched_app_exits_when_the_harness_pipe_closes():
    # WR-02: the harness holds stdin open and never writes; its end (exit, crash, SIGKILL) must end the worker.
    script = (
        "import time\n"
        "from rag_sidecar.retrieval.eval_app import create_parent_watched_eval_app\n"
        "create_parent_watched_eval_app()\n"
        "print('ready', flush=True)\n"
        "time.sleep(60)\n"
        "print('outlived', flush=True)\n"
    )
    child = subprocess.Popen(
        [sys.executable, "-I", "-c", script],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        env={"PYTHONPATH": str(SRC)},
    )
    try:
        assert child.stdout is not None and child.stdin is not None
        assert child.stdout.readline().strip() == "ready"
        assert child.poll() is None
        child.stdin.close()
        assert child.wait(timeout=15) == 0
        assert child.stdout.read() == ""
    finally:
        if child.poll() is None:
            child.kill()
            child.wait()


def test_retrieval_core_parent_watched_app_refuses_to_start_without_stdin():
    script = (
        "import sys\n"
        "sys.stdin = None\n"
        "from rag_sidecar.retrieval.eval_app import create_parent_watched_eval_app\n"
        "create_parent_watched_eval_app()\n"
    )
    result = subprocess.run(
        [sys.executable, "-I", "-c", script], capture_output=True, text=True, env={"PYTHONPATH": str(SRC)}, check=False, timeout=60
    )
    assert result.returncode != 0
    assert "harness pipe" in result.stderr


# --- Plan 08-03: stage semantics of the core (runStage vocabulary, timeouts, dedupe skip, concurrency order) ---

CHUNK_C = "00000000-0000-4000-8000-00000000000c"


def _request(**overrides: Any) -> CoreRequest:
    body = core_request_body()
    for key, value in overrides.items():
        body[key] = value
    return CoreRequest.model_validate(body)


def _variant(index: int, vector: list[float]) -> dict[str, Any]:
    variant = dict(core_request_body()["variants"][0])
    variant["index"] = index
    variant["dense_vector"] = vector
    return variant


def _client_for(handler) -> RetrievalRpcClient:
    http = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    return RetrievalRpcClient(base_url=EDGE_URL, service_key="fixture", client=http)


def _run_core(request: CoreRequest, client: RetrievalRpcClient):
    async def run():
        try:
            return await run_core(request, client)
        finally:
            await client._client.aclose()

    return asyncio.run(run())


def _run_core_failure(request: CoreRequest, client: RetrievalRpcClient) -> StageFailed:
    with pytest.raises(StageFailed) as caught:
        _run_core(request, client)
    return caught.value


def test_retrieval_core_records_offsets_and_counts_of_each_stage():
    client, _seen = stubbed_client()
    result = _run_core(_request(), client)

    search, fuse, dedupe = result.stages
    assert [stage.name for stage in result.stages] == ["search", "fuse", "dedupe"]
    assert all(stage.status == "ok" and stage.reason is None for stage in result.stages)
    previous_end = 0.0
    for stage in result.stages:
        assert stage.started_ms >= previous_end
        assert stage.ended_ms >= stage.started_ms
        previous_end = stage.ended_ms
    assert search.candidates_in is None
    assert search.candidates_out == 2
    assert search.counts == {"dense": 2, "lexical": 0}
    assert fuse.candidates_in is None
    assert fuse.candidates_out == 2
    assert fuse.counts is None
    assert dedupe.candidates_in == 2
    assert dedupe.candidates_out == 2
    assert dedupe.counts == {"candidates_in": 2, "deduped": 0, "rerank_input": 2, "capped_from": 2}
    assert result.dedupe_counts.model_dump() == dedupe.counts


def test_retrieval_core_search_timeout_fails_the_request():
    async def slow(_request: httpx.Request) -> httpx.Response:
        await asyncio.sleep(1.0)
        return httpx.Response(200, json=[])

    request = _request(timeouts_ms={"search": 20, "fuse": 1000, "dedupe": 1000})
    failure = _run_core_failure(request, _client_for(slow))

    assert (failure.name, failure.reason) == ("search", "timeout")
    assert [(record.name, record.status, record.reason) for record in failure.records] == [("search", "timeout", "timeout")]
    assert failure.records[0].ended_ms >= failure.records[0].started_ms


def test_retrieval_core_rpc_error_fails_the_search_stage():
    def broken(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(500, json={"code": "XX000", "message": "fixture failure"})

    failure = _run_core_failure(_request(), _client_for(broken))

    assert (failure.name, failure.reason) == ("search", "failed")
    assert [(record.name, record.status, record.reason) for record in failure.records] == [("search", "error", "failed")]
    assert isinstance(failure.__cause__, RetrievalRpcError)


def test_retrieval_core_dedupe_failure_is_skipped_and_falls_back_to_a_plain_cap(monkeypatch):
    def failing_dedupe(*_args: Any, **_kwargs: Any):
        raise RuntimeError("injected")

    monkeypatch.setattr(core_module, "dedupe_and_cap", failing_dedupe)
    params = dict(core_request_body()["params"], rerank_input_cap=1)
    client, _seen = stubbed_client()
    result = _run_core(_request(params=params), client)

    search, fuse, dedupe = result.stages
    assert (search.status, fuse.status) == ("ok", "ok")
    assert (dedupe.name, dedupe.status, dedupe.reason) == ("dedupe", "skipped", "failed")
    assert dedupe.candidates_in == 2
    assert dedupe.candidates_out is None
    assert dedupe.counts is None
    assert [hit.hit.chunk_id for hit in result.fused_hits] == [CHUNK_A]
    assert result.dedupe_counts.model_dump() == {"candidates_in": 2, "deduped": 0, "rerank_input": 1, "capped_from": 2}


def test_retrieval_core_variants_run_concurrently_and_keep_index_order():
    events: list[tuple[str, int, float]] = []

    async def reverse(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        index = 0 if body["p_query_embedding"][0] == 0.0 else 1
        events.append(("start", index, time.perf_counter()))
        await asyncio.sleep(0.15 if index == 0 else 0.0)
        events.append(("end", index, time.perf_counter()))
        chunk = CHUNK_A if index == 0 else CHUNK_C
        return httpx.Response(200, json=[_row(chunk, 1, 0.8)])

    variants = [_variant(1, [1.0, 0.0, 0.0]), _variant(0, [0.0, 1.0, 0.0])]
    result = _run_core(_request(variants=variants), _client_for(reverse))

    ends = [index for kind, index, _at in events if kind == "end"]
    assert ends == [1, 0]
    start_1 = next(at for kind, index, at in events if kind == "start" and index == 1)
    end_0 = next(at for kind, index, at in events if kind == "end" and index == 0)
    assert start_1 < end_0
    ranks = {hit.hit.chunk_id: hit.ranks for hit in result.fused_hits}
    assert ranks == {CHUNK_A: {"dense:0": 1}, CHUNK_C: {"dense:1": 1}}
    assert result.rpc_calls == 2


def test_retrieval_core_zero_rows_give_empty_hits_and_ok_records():
    def empty(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=[])

    result = _run_core(_request(), _client_for(empty))

    assert result.fused_hits == []
    assert result.dedupe_counts.model_dump() == {"candidates_in": 0, "deduped": 0, "rerank_input": 0, "capped_from": 0}
    assert [(stage.name, stage.status) for stage in result.stages] == [("search", "ok"), ("fuse", "ok"), ("dedupe", "ok")]
    search, fuse, dedupe = result.stages
    assert search.counts == {"dense": 0, "lexical": 0}
    assert search.candidates_out == 0
    assert fuse.candidates_out == 0
    assert dedupe.candidates_in == 0
    assert dedupe.candidates_out == 0


def test_retrieval_core_rpc_calls_equal_the_number_of_variants():
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json=[])

    variants = [_variant(index, [float(index), 1.0, 0.0]) for index in range(3)]
    result = _run_core(_request(variants=variants), _client_for(handler))

    assert result.rpc_calls == 3
    assert len(seen) == 3
    assert result.dense_modes == [None, None, None]


def test_run_stage_skip_stage_timeout_returns_skipped_with_reason_timeout():
    records: list[StageRecord] = []

    async def slow() -> int:
        await asyncio.sleep(1.0)
        return 1

    async def run():
        return await run_stage("dedupe", 10, slow, records, on_fail="skip", started_at=time.perf_counter(), candidates_in=4)

    value = asyncio.run(run())

    assert value is SKIPPED
    assert [(record.name, record.status, record.reason, record.candidates_in) for record in records] == [
        ("dedupe", "skipped", "timeout", 4)
    ]


def test_run_stage_throw_stage_error_records_one_error_and_raises():
    records: list[StageRecord] = []

    async def broken() -> int:
        raise TimeoutError("an error of the timeout type, not the stage's own deadline")

    async def run():
        return await run_stage("fuse", 1000, broken, records, on_fail="throw", started_at=time.perf_counter())

    with pytest.raises(StageFailed) as caught:
        asyncio.run(run())

    assert (caught.value.name, caught.value.reason) == ("fuse", "failed")
    assert [(record.status, record.reason) for record in records] == [("error", "failed")]


def test_run_stage_does_not_swallow_cancellation():
    records: list[StageRecord] = []

    async def blocked() -> int:
        await asyncio.sleep(10)
        return 1

    async def run():
        task = asyncio.create_task(run_stage("search", 60000, blocked, records, on_fail="skip", started_at=time.perf_counter()))
        await asyncio.sleep(0.01)
        task.cancel()
        await task

    with pytest.raises(asyncio.CancelledError):
        asyncio.run(run())
    assert records == []


# --- plan 08-21 Task 1: the lexical ts_rank_cd leg (characterisation; the core needed no change) -----------------------------


def _lexical_row(chunk_id: str, rank: int, score: float) -> dict[str, Any]:
    row = _row(chunk_id, rank, 0.0)
    row.update({"leg": "lexical", "similarity": None, "lexical_score": score, "dense_mode": None})
    return row


def _lexical_variant(tokens: list[str], lexical_limit: int = 75) -> dict[str, Any]:
    variant = _variant(0, [0.25, -0.5, 0.125])
    variant["lexical_tokens"] = tokens
    variant["lexical_limit"] = lexical_limit
    return variant


def test_retrieval_core_lexical_rows_give_a_weighted_lexical_list_beside_the_dense_list():
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(
            200,
            json=[_row(CHUNK_A, 1, 0.9), _row(CHUNK_B, 2, 0.7), _lexical_row(CHUNK_A, 1, 0.5), _lexical_row(CHUNK_C, 2, 0.25)],
        )

    params = dict(core_request_body()["params"], leg_weight_dense=1.0, leg_weight_lexical=0.5)
    request = _request(params=params, variants=[_lexical_variant(["alpha", "beta"])])
    result = _run_core(request, _client_for(handler))

    assert len(seen) == 1
    rows = {hit.hit.chunk_id: hit for hit in result.fused_hits}
    assert rows[CHUNK_A].ranks == {"dense:0": 1, "lexical:0": 1}
    assert rows[CHUNK_A].score == 1.0 / 61 + 0.5 / 61
    assert rows[CHUNK_B].ranks == {"dense:0": 2}
    assert rows[CHUNK_B].score == 1.0 / 62
    assert rows[CHUNK_C].ranks == {"lexical:0": 2}
    assert rows[CHUNK_C].score == 0.5 / 62
    assert [hit.hit.chunk_id for hit in result.fused_hits] == [CHUNK_A, CHUNK_B, CHUNK_C]
    search = result.stages[0]
    assert search.counts == {"dense": 2, "lexical": 2}
    assert search.candidates_out == 4


def test_retrieval_core_sends_the_lexical_tokens_and_limit_as_received():
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json=[])

    tokens = ["zeta", "alpha", "样本", "alpha"]
    _run_core(_request(variants=[_lexical_variant(tokens, lexical_limit=42)]), _client_for(handler))

    body = json.loads(seen[0].content)
    assert body["p_lexical_tokens"] == tokens
    assert body["p_lexical_limit"] == 42


def test_retrieval_core_without_tokens_sends_one_call_and_builds_no_lexical_list():
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json=[_row(CHUNK_A, 1, 0.9)])

    result = _run_core(_request(variants=[_lexical_variant([])]), _client_for(handler))

    assert len(seen) == 1
    assert json.loads(seen[0].content)["p_lexical_tokens"] == []
    assert all(not any(key.startswith("lexical:") for key in hit.ranks) for hit in result.fused_hits)
    assert result.stages[0].counts == {"dense": 1, "lexical": 0}


# --- plan 08-21 Task 2: per-variant search, filter retries and standalone tracking -----------------------------------------

from rag_sidecar.retrieval.args import UnsupportedArgumentError  # noqa: E402

CHUNK_D = "00000000-0000-4000-8000-00000000000d"
NARROWED = {"current_only": True, "doc_types": ["general"]}
SHARED = {"current_only": True}


def _filtered_variant(index: int, vector: list[float], sub_question_index: int) -> dict[str, Any]:
    variant = _variant(index, vector)
    variant["filters"] = dict(NARROWED)
    variant["retry"] = {"sub_question_index": sub_question_index, "filters": dict(SHARED)}
    return variant


def _variant_of(body: dict[str, Any]) -> int:
    return int(body["p_query_embedding"][0])


def _is_retry(body: dict[str, Any]) -> bool:
    # Variant 0 is the unfiltered one in these tests; a filtered variant's retry is the only other call without p_doc_types.
    return _variant_of(body) != 0 and body["p_doc_types"] is None


def test_retrieval_core_three_variants_run_concurrently_and_fuse_by_list_id():
    started: list[int] = []

    async def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        index = _variant_of(body)
        started.append(index)
        await asyncio.sleep({0: 0.12, 1: 0.06, 2: 0.0}[index])
        chunk = {0: CHUNK_A, 1: CHUNK_B, 2: CHUNK_C}[index]
        return httpx.Response(200, json=[_row(chunk, 1, 0.8), _row(CHUNK_D, 2, 0.5)])

    variants = [_variant(index, [float(index), 1.0, 0.0]) for index in (2, 0, 1)]
    result = _run_core(_request(variants=variants), _client_for(handler))

    assert sorted(started) == [0, 1, 2]
    ranks = {row.hit.chunk_id: row.ranks for row in result.fused_hits}
    assert ranks[CHUNK_D] == {"dense:0": 2, "dense:1": 2, "dense:2": 2}
    assert [row.hit.chunk_id for row in result.fused_hits] == [CHUNK_D, CHUNK_A, CHUNK_B, CHUNK_C]
    assert result.rpc_calls == 3
    assert result.filter_retries is None


def test_retrieval_core_an_empty_filtered_variant_is_retried_with_the_shared_filters():
    bodies: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        bodies.append(body)
        if _variant_of(body) == 1 and not _is_retry(body):
            return httpx.Response(200, json=[])
        chunk = CHUNK_C if _variant_of(body) == 1 else CHUNK_A
        return httpx.Response(200, json=[_row(chunk, 1, 0.6)])

    variants = [_variant(0, [0.0, 1.0, 0.0]), _filtered_variant(1, [1.0, 1.0, 0.0], 4)]
    result = _run_core(_request(variants=variants, filter_retry_budget=2), _client_for(handler))

    first = [body for body in bodies if _variant_of(body) == 1 and not _is_retry(body)]
    retry = [body for body in bodies if _variant_of(body) == 1 and _is_retry(body)]
    assert len(first) == 1 and len(retry) == 1
    assert first[0]["p_doc_types"] == ["general"]
    assert list(first[0]) == list(retry[0])
    assert {key for key in first[0] if first[0][key] != retry[0][key]} == {"p_doc_types"}
    assert [entry.model_dump() for entry in result.filter_retries or []] == [
        {"sub_question_index": 4, "retried": True, "retry_skipped_cap": False}
    ]
    ranks = {row.hit.chunk_id: row.ranks for row in result.fused_hits}
    assert ranks[CHUNK_C] == {"dense:1": 1}
    assert result.stages[0].counts == {"dense": 2, "lexical": 0}
    assert result.rpc_calls == 3


def test_retrieval_core_a_filtered_variant_that_found_something_is_not_retried():
    seen: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(json.loads(request.content))
        return httpx.Response(200, json=[_row(CHUNK_A, 1, 0.6)])

    variants = [_variant(0, [0.0, 1.0, 0.0]), _filtered_variant(1, [1.0, 1.0, 0.0], 0)]
    result = _run_core(_request(variants=variants, filter_retry_budget=3), _client_for(handler))

    assert len(seen) == 2
    assert [entry.model_dump() for entry in result.filter_retries or []] == [
        {"sub_question_index": 0, "retried": False, "retry_skipped_cap": False}
    ]
    assert result.rpc_calls == 2


@pytest.mark.parametrize(
    ("budget", "expected"),
    [
        (1, [(5, True, False), (6, False, True)]),
        (0, [(5, False, True), (6, False, True)]),
    ],
)
def test_retrieval_core_the_retry_budget_is_spent_in_variant_order(budget, expected):
    retried: list[int] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        if _is_retry(body):
            retried.append(_variant_of(body))
            return httpx.Response(200, json=[_row(CHUNK_B, 1, 0.4)])
        if _variant_of(body) == 0:
            return httpx.Response(200, json=[_row(CHUNK_A, 1, 0.6)])
        return httpx.Response(200, json=[])

    variants = [_variant(0, [0.0, 1.0, 0.0]), _filtered_variant(1, [1.0, 1.0, 0.0], 5), _filtered_variant(2, [2.0, 1.0, 0.0], 6)]
    result = _run_core(_request(variants=variants, filter_retry_budget=budget), _client_for(handler))

    entries = [(entry.sub_question_index, entry.retried, entry.retry_skipped_cap) for entry in result.filter_retries or []]
    assert entries == expected
    assert retried == ([1] if budget == 1 else [])
    assert result.rpc_calls == 3 + len(retried)


def test_retrieval_core_retries_start_after_every_first_search_and_run_together():
    events: list[tuple[str, str, int]] = []
    in_flight = {"retries": 0, "max": 0}

    async def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        kind = "retry" if _is_retry(body) else "first"
        index = _variant_of(body)
        events.append(("start", kind, index))
        if kind == "retry":
            in_flight["retries"] += 1
            in_flight["max"] = max(in_flight["max"], in_flight["retries"])
            await asyncio.sleep(0.05)
            in_flight["retries"] -= 1
        else:
            await asyncio.sleep(0.08 if index == 0 else 0.0)
        events.append(("end", kind, index))
        if kind == "first" and index != 0:
            return httpx.Response(200, json=[])
        return httpx.Response(200, json=[_row(CHUNK_A, 1, 0.6)])

    variants = [_variant(0, [0.0, 1.0, 0.0]), _filtered_variant(1, [1.0, 1.0, 0.0], 1), _filtered_variant(2, [2.0, 1.0, 0.0], 2)]
    result = _run_core(_request(variants=variants, filter_retry_budget=4), _client_for(handler))

    last_first_end = max(position for position, event in enumerate(events) if event[0] == "end" and event[1] == "first")
    first_retry_start = min(position for position, event in enumerate(events) if event[0] == "start" and event[1] == "retry")
    assert last_first_end < first_retry_start
    assert in_flight["max"] == 2
    assert [entry.retried for entry in result.filter_retries or []] == [True, True]
    assert result.rpc_calls == 5


def test_retrieval_core_a_failing_retry_fails_the_search_stage():
    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        if _is_retry(body):
            return httpx.Response(500, json={"code": "XX000", "message": "fixture failure"})
        return httpx.Response(200, json=[])

    variants = [_variant(0, [0.0, 1.0, 0.0]), _filtered_variant(1, [1.0, 1.0, 0.0], 1)]
    failure = _run_core_failure(_request(variants=variants, filter_retry_budget=1), _client_for(handler))

    assert (failure.name, failure.reason) == ("search", "failed")
    assert isinstance(failure.__cause__, RetrievalRpcError)


def _similarity_rows(index: int) -> list[dict[str, Any]]:
    # variant 0 (standalone): B then A; variant 1: C, D, A, B with higher similarity for A; variant 2 (translated): A, C.
    plans = {
        0: [(CHUNK_B, 1, 0.81), (CHUNK_A, 2, 0.72)],
        1: [(CHUNK_C, 1, 0.9), (CHUNK_D, 2, 0.88), (CHUNK_A, 3, 0.95), (CHUNK_B, 4, 0.5)],
        2: [(CHUNK_A, 1, 0.66), (CHUNK_C, 2, 0.93)],
    }
    return [_row(chunk, rank, similarity) for chunk, rank, similarity in plans[index]]


def _tracking_client() -> RetrievalRpcClient:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=_similarity_rows(_variant_of(json.loads(request.content))))

    return _client_for(handler)


def test_retrieval_core_tracking_anchors_the_order_and_adds_the_similarity_members():
    variants = [_variant(index, [float(index), 1.0, 0.0]) for index in range(3)]
    tracked = _run_core(
        _request(variants=variants, tracking={"standalone_index": 0, "translated_indexes": [2]}), _tracking_client()
    )
    plain = _run_core(_request(variants=variants), _tracking_client())

    assert [row.hit.chunk_id for row in plain.fused_hits] == [CHUNK_A, CHUNK_C, CHUNK_B, CHUNK_D]
    assert [row.hit.chunk_id for row in tracked.fused_hits] == [CHUNK_B, CHUNK_A, CHUNK_C, CHUNK_D]
    similarity = {row.hit.chunk_id: (row.standalone_similarity, row.translated_similarity) for row in tracked.fused_hits}
    assert similarity == {CHUNK_B: (0.81, None), CHUNK_A: (0.72, 0.66), CHUNK_C: (0.0, 0.93), CHUNK_D: (0.0, None)}

    dumped = plain.model_dump(mode="json")
    assert all("standalone_similarity" not in row and "translated_similarity" not in row for row in dumped["fused_hits"])
    assert "filter_retries" not in dumped
    tracked_dump = tracked.model_dump(mode="json")
    assert all("standalone_similarity" in row for row in tracked_dump["fused_hits"])
    assert "translated_similarity" not in tracked_dump["fused_hits"][3]


def test_retrieval_core_tracking_without_translated_indexes_adds_no_translated_member():
    variants = [_variant(index, [float(index), 1.0, 0.0]) for index in range(3)]
    result = _run_core(_request(variants=variants, tracking={"standalone_index": 0}), _tracking_client())
    assert all(row.translated_similarity is None for row in result.fused_hits)
    assert all(row.standalone_similarity is not None for row in result.fused_hits)


@pytest.mark.parametrize(
    ("name", "overrides", "code"),
    [
        (
            "two variants with the same index",
            {"variants": [_variant(0, [0.0, 1.0, 0.0]), _variant(0, [1.0, 1.0, 0.0])]},
            "variant_index_duplicate",
        ),
        ("a standalone index naming no variant", {"tracking": {"standalone_index": 3}}, "tracking_index_unknown"),
        ("a translated index naming no variant", {"tracking": {"standalone_index": 0, "translated_indexes": [1]}}, "tracking_index_unknown"),
    ],
)
def test_retrieval_core_refuses_bad_indexes_before_any_call(name, overrides, code):
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json=[])

    with pytest.raises(UnsupportedArgumentError) as caught:
        _run_core(_request(**overrides), _client_for(handler))
    assert caught.value.code == code
    assert seen == []


# --- plan 08-21 Task 3 (D-22): a failing call of a round cancels the other calls of that round -------------------------------


def _round_body(variant_count: int, **extra: Any) -> dict[str, Any]:
    body = core_request_body()
    base = body["variants"][0]
    body["variants"] = [{**base, "index": index, "dense_vector": [float(index + 1), 0.5, 0.25]} for index in range(variant_count)]
    body.update(extra)
    return body


def _blocking_round(fail_when: Any) -> tuple[RetrievalRpcClient, list[str], dict[str, asyncio.Event]]:
    """Calls that fail_when picks answer 500 once another call is in flight; every other call waits until it is cancelled."""
    events = {"started": asyncio.Event(), "cancelled": asyncio.Event()}
    log: list[str] = []

    async def handler(request: httpx.Request) -> httpx.Response:
        args = json.loads(request.content)
        if fail_when(args):
            log.append("fail")
            await asyncio.wait_for(events["started"].wait(), timeout=2.0)
            return httpx.Response(500, json={"code": "XX000", "message": "synthetic failure"})
        log.append("block")
        events["started"].set()
        try:
            await asyncio.Event().wait()
        except asyncio.CancelledError:
            events["cancelled"].set()
            raise
        raise AssertionError("unreachable")

    http = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    return RetrievalRpcClient(base_url=EDGE_URL, service_key="fixture", client=http), log, events


def _pending() -> set[asyncio.Task[Any]]:
    current = asyncio.current_task()
    return {task for task in asyncio.all_tasks() if task is not current and not task.done()}


def test_a_failing_first_search_cancels_the_other_variants_of_the_round():
    async def run() -> None:
        client, log, events = _blocking_round(lambda args: args["p_query_embedding"][0] == 1.0)
        try:
            with pytest.raises(StageFailed) as caught:
                await run_core(CoreRequest.model_validate(_round_body(3)), client)
        finally:
            await client._client.aclose()
        assert isinstance(caught.value.__cause__, RetrievalRpcError)
        assert caught.value.reason == "failed"
        assert sorted(log) == ["block", "block", "fail"]
        assert events["cancelled"].is_set()
        assert _pending() == set()

    asyncio.run(run())


def test_a_failing_retry_cancels_the_other_retries_of_the_round():
    async def run() -> None:
        narrowed = {"current_only": True, "doc_types": ["general"]}
        shared = {"current_only": True}
        body = _round_body(3, filter_retry_budget=2)
        for index in (1, 2):
            body["variants"][index]["filters"] = narrowed
            body["variants"][index]["retry"] = {"sub_question_index": index, "filters": shared}
        retry_phase = {"on": False}

        async def handler(request: httpx.Request) -> httpx.Response:
            args = json.loads(request.content)
            if args["p_doc_types"] is not None or not retry_phase["on"]:
                if args["p_query_embedding"][0] == 1.0:
                    retry_phase["on"] = True
                return httpx.Response(200, json=[])
            return await retry_handler(request)

        client_inner, log, events = _blocking_round(lambda args: args["p_query_embedding"][0] == 2.0)
        retry_handler = client_inner._client._transport.handler  # type: ignore[attr-defined]
        http = httpx.AsyncClient(transport=httpx.MockTransport(handler))
        client = RetrievalRpcClient(base_url=EDGE_URL, service_key="fixture", client=http)
        try:
            with pytest.raises(StageFailed) as caught:
                await run_core(CoreRequest.model_validate(body), client)
        finally:
            await client._client.aclose()
            await client_inner._client.aclose()
        assert isinstance(caught.value.__cause__, RetrievalRpcError)
        assert sorted(log) == ["block", "fail"]
        assert events["cancelled"].is_set()
        assert _pending() == set()

    asyncio.run(run())
