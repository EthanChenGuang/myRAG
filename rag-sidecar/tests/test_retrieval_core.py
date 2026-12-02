"""Phase 8 stage 1: the retrieval core over a stubbed PostgREST wire (no socket, no environment)."""

from __future__ import annotations

import asyncio
import json
import subprocess
import sys
from pathlib import Path
from typing import Any

import httpx
import pytest
from pydantic import SecretStr

from rag_sidecar.retrieval.core import run_core
from rag_sidecar.retrieval.eval_app import create_eval_app
from rag_sidecar.retrieval.models import CoreRequest, CoreResult
from rag_sidecar.retrieval.rpc_client import NonLoopbackUrlError, RetrievalRpcClient
from rag_sidecar.settings import SidecarSettings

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


SECRET = "s" * 64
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


def _drive(app, calls):
    async def run():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://worker") as http:
            return [await call(http) for call in calls]

    return asyncio.run(run())


def test_retrieval_core_eval_app_answers_503_without_a_client():
    app = create_eval_app(SidecarSettings(secret=SecretStr(SECRET)))
    health, retrieve = _drive(
        app,
        [
            lambda http: http.get("/health"),
            lambda http: http.post(
                "/v1/eval/retrieve-core", json=core_request_body(), headers={"x-sidecar-secret": SECRET}
            ),
        ],
    )
    assert health.status_code == 200
    assert retrieve.status_code == 503
    assert retrieve.json() == {"error": "rpc_not_configured"}


def test_retrieval_core_eval_app_serves_with_an_injected_client():
    client, seen = stubbed_client()
    app = create_eval_app(SidecarSettings(secret=SecretStr(SECRET)), rpc_client=client)
    (retrieve,) = _drive(
        app,
        [
            lambda http: http.post(
                "/v1/eval/retrieve-core", json=core_request_body(), headers={"x-sidecar-secret": SECRET}
            ),
        ],
    )
    assert retrieve.status_code == 200
    result = CoreResult.model_validate(retrieve.json())
    assert [hit.hit.chunk_id for hit in result.fused_hits] == [CHUNK_A, CHUNK_B]
    assert len(seen) == 1
