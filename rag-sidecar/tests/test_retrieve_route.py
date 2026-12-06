"""PYR-04 (plan 08-20): POST /v1/retrieve behind the shared secret and the signed tenant token (D-02, D-10 to D-12).

The tenant key and the access arguments reach hybrid_search_chunks from the verified claims only. Async cases are sync tests over
asyncio.run with httpx.ASGITransport and httpx.MockTransport, no plugin, no socket. Tokens are signed here with placeholder secrets
the way mintRetrieveToken signs them (base64url JSON claims, HMAC-SHA256 over the first part).
"""

from __future__ import annotations

import asyncio
import base64
import copy
import hashlib
import hmac
import json
from typing import Any

import httpx
import pytest
from fastapi import APIRouter, FastAPI
from pydantic import SecretStr

from rag_sidecar.auth import SharedSecretMiddleware
from rag_sidecar.main import create_app
from rag_sidecar.retrieval.models import CoreResult
from rag_sidecar.retrieval.router import RetrieveRpcClients, build_retrieve_router
from rag_sidecar.retrieval.rpc_client import RetrievalRpcClient
from rag_sidecar.settings import SidecarSettings

EDGE_URL = "http://127.0.0.1:54321"
CHUNK_A = "00000000-0000-4000-8000-00000000000a"
CHUNK_B = "00000000-0000-4000-8000-00000000000b"
DOCUMENT = "00000000-0000-4000-8000-0000000000d1"
SERVICE_KEY = "fixture-service-key-0123456789-abcdef"
SIDECAR_SECRET = "w" * 32
TOKEN_SECRET = "test-only-retrieve-secret-0123456789abcdef"
NOW = 1_800_000_000
PATH = "/v1/retrieve"
REQUEST_ID = "0123456789abcdef0123456789abcdef"
MESSAGE_TEXT = "relation fixture_private_table does not exist near secret fixture words"
AUTH = {"x-sidecar-secret": SIDECAR_SECRET}


def _row(chunk_id: str, rank: int, similarity: float) -> dict[str, Any]:
    return {
        "leg": "dense",
        "rank": rank,
        "chunk_id": chunk_id,
        "document_id": DOCUMENT,
        "content": f"fixture content {rank}",
        "metadata": {},
        "chunk_index": rank - 1,
        "similarity": similarity,
        "document_filename": "fixture.md",
        "document_created_at": "2026-01-01T00:00:00+00:00",
        "dense_mode": "exact",
    }


def search_payload() -> dict[str, Any]:
    return {
        "request_id": REQUEST_ID,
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


def _b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def claims_for(payload: str, **overrides: Any) -> dict[str, Any]:
    claims: dict[str, Any] = {
        "v": 1,
        "aud": "rag-retrieve",
        "iat": NOW,
        "exp": NOW + 60,
        "jti": "EBESExQVFhcYGRobHB0eHw",
        "tk": "s:default",
        "uid": None,
        "oid": None,
        "pf": "chat",
        "am": "off",
        "ak": [],
        "ash": None,
        "bh": hashlib.sha256(payload.encode("utf-8")).hexdigest(),
    }
    claims.update(overrides)
    return claims


def sign(claims: dict[str, Any], secret: str = TOKEN_SECRET) -> str:
    part0 = _b64url(json.dumps(claims, separators=(",", ":")).encode("utf-8"))
    signature = _b64url(hmac.new(secret.encode("utf-8"), part0.encode("ascii"), hashlib.sha256).digest())
    return f"{part0}.{signature}"


def envelope(payload: dict[str, Any] | str | None = None, **claim_overrides: Any) -> dict[str, Any]:
    text = payload if isinstance(payload, str) else json.dumps(payload if payload is not None else search_payload())
    return {"contract_version": 1, "token": sign(claims_for(text, **claim_overrides)), "payload": text}


def settings(sidecar_secret: str | None = SIDECAR_SECRET, token_secret: str | None = TOKEN_SECRET) -> SidecarSettings:
    return SidecarSettings(
        secret=SecretStr(sidecar_secret) if sidecar_secret is not None else None,
        retrieve_token_secret=SecretStr(token_secret) if token_secret is not None else None,
    )


def mock_client(handler) -> RetrievalRpcClient:
    return RetrievalRpcClient(
        base_url=EDGE_URL, service_key=SERVICE_KEY, client=httpx.AsyncClient(transport=httpx.MockTransport(handler))
    )


def route_app(resolved: SidecarSettings | None = None, client: RetrievalRpcClient | None = None) -> FastAPI:
    """The router mounted as main.create_app mounts it, with the secret middleware, an injected client and the vectors' clock."""
    resolved = resolved if resolved is not None else settings()
    app = FastAPI()
    app.add_middleware(SharedSecretMiddleware, settings=resolved)
    v1 = APIRouter(prefix="/v1")
    v1.include_router(build_retrieve_router(resolved, lambda: client, clock=lambda: float(NOW)))
    app.include_router(v1)
    return app


def post(app: FastAPI, body: Any, headers: dict[str, str] | None = None, *, content: str | None = None) -> httpx.Response:
    async def run():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://sidecar") as http:
            if content is not None:
                return await http.post(PATH, content=content, headers={**(headers or {}), "content-type": "application/json"})
            return await http.post(PATH, json=body, headers=headers or {})

    return asyncio.run(run())


def rows_handler(_request: httpx.Request) -> httpx.Response:
    return httpx.Response(200, json=[_row(CHUNK_A, 1, 0.91), _row(CHUNK_B, 2, 0.42)])


# --- the production app mounts the route (moved from the stage-1 worker cases of test_retrieval_core.py) ---


def test_the_production_app_serves_the_route_behind_the_secret():
    app = create_app(settings())
    assert post(app, envelope()).status_code == 401
    response = post(app, envelope(), AUTH)
    # A valid secret reaches the route; the vectors' iat lies in the future of the real clock, so the token is refused there.
    assert response.status_code == 401
    assert response.json() == {"error": "issued_in_future"}


def test_the_production_app_answers_503_without_a_database_configured():
    import time

    payload = json.dumps(search_payload())
    now = int(time.time())
    body = {"contract_version": 1, "token": sign(claims_for(payload, iat=now, exp=now + 60)), "payload": payload}
    response = post(create_app(settings()), body, AUTH)
    assert response.status_code == 503
    assert response.json() == {"error": "rpc_not_configured"}


def test_the_production_app_health_needs_no_secret():
    async def run():
        transport = httpx.ASGITransport(app=create_app(settings()))
        async with httpx.AsyncClient(transport=transport, base_url="http://sidecar") as http:
            return await http.get("/health")

    response = asyncio.run(run())
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


# --- authentication (moved from the stage-1 worker cases of test_retrieval_wire.py) ---


def test_401_without_the_secret_header():
    assert post(route_app(), envelope()).status_code == 401


def test_401_with_a_wrong_secret():
    assert post(route_app(), envelope(), {"x-sidecar-secret": "x" * 32}).status_code == 401


@pytest.mark.parametrize("secret", [None, "s" * 31])
def test_503_when_the_sidecar_secret_is_unset_or_short(secret: str | None):
    response = post(route_app(settings(sidecar_secret=secret)), envelope(), {"x-sidecar-secret": secret or ""})
    assert response.status_code == 503


def test_a_valid_token_reaches_the_core_and_the_reply_is_a_core_result():
    response = post(route_app(client=mock_client(rows_handler)), envelope(), AUTH)
    assert response.status_code == 200
    result = CoreResult.model_validate(response.json())
    assert result.request_id == REQUEST_ID
    assert [hit.hit.chunk_id for hit in result.fused_hits] == [CHUNK_A, CHUNK_B]


def test_an_unknown_body_field_is_refused_without_echo():
    body = envelope()
    body["unexpected_field"] = "fixture-echo-probe"
    response = post(route_app(), body, AUTH)
    assert response.status_code == 422
    assert response.json() == {"error": "invalid_request"}
    assert "fixture-echo-probe" not in response.text


# --- payload bounds, checked after the token (moved from test_retrieval_wire.py) ---


def _oversized(kind: str) -> dict[str, Any]:
    body = copy.deepcopy(search_payload())
    variant = body["variants"][0]
    if kind == "variants":
        body["variants"] = [dict(variant, index=index) for index in range(17)]
    elif kind == "vector":
        variant["dense_vector"] = [0.001] * 4097
    elif kind == "tokens":
        variant["lexical_tokens"] = ["token"] * 257
    elif kind == "dense_limit":
        variant["dense_limit"] = 501
    elif kind == "lexical_limit":
        variant["lexical_limit"] = -1
    elif kind == "rerank_cap":
        body["params"]["rerank_input_cap"] = 501
    elif kind == "timeout_zero":
        body["timeouts_ms"]["search"] = 0
    elif kind == "timeout_high":
        body["timeouts_ms"]["dedupe"] = 60001
    return body


@pytest.mark.parametrize(
    "kind", ["variants", "vector", "tokens", "dense_limit", "lexical_limit", "rerank_cap", "timeout_zero", "timeout_high"]
)
def test_out_of_range_payload_sizes_are_422(kind: str):
    response = post(route_app(client=mock_client(rows_handler)), envelope(_oversized(kind)), AUTH)
    assert response.status_code == 422
    assert response.json() == {"error": "invalid_payload"}


def test_a_non_finite_vector_component_is_422():
    text = json.dumps(search_payload()).replace("0.25", "NaN", 1)
    response = post(route_app(client=mock_client(rows_handler)), envelope(text), AUTH)
    assert response.status_code == 422
    assert response.json() == {"error": "invalid_payload"}


def test_requests_at_the_bounds_are_served():
    body = copy.deepcopy(search_payload())
    body["variants"] = [dict(body["variants"][0], index=index) for index in range(16)]
    body["variants"][0]["dense_vector"] = [0.001] * 4096
    body["variants"][0]["lexical_tokens"] = ["token"] * 256
    body["variants"][0]["dense_limit"] = 500
    body["params"]["rerank_input_cap"] = 500
    body["timeouts_ms"] = {"search": 60000, "fuse": 1, "dedupe": 60000}
    calls: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return httpx.Response(200, json=[])

    response = post(route_app(client=mock_client(handler)), envelope(body), AUTH)
    assert response.status_code == 200
    assert len(calls) == 16


# --- failures of the core map to code-only bodies (moved from test_retrieval_wire.py) ---


def test_a_stage_failure_maps_to_500_with_three_keys_only():
    async def slow(_request: httpx.Request) -> httpx.Response:
        await asyncio.sleep(1.0)
        return httpx.Response(200, json=[])

    body = search_payload()
    body["timeouts_ms"]["search"] = 20
    response = post(route_app(client=mock_client(slow)), envelope(body), AUTH)
    assert response.status_code == 500
    assert response.json() == {"error": "stage_failed", "stage": "search", "reason": "timeout"}


def test_an_rpc_error_maps_to_502_with_the_code_only():
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(400, json={"code": "P0001", "message": MESSAGE_TEXT})

    response = post(route_app(client=mock_client(handler)), envelope(), AUTH)
    assert response.status_code == 502
    assert response.json() == {"error": "rpc_failed", "code": "P0001", "status": 400}
    assert MESSAGE_TEXT not in response.text
    assert SERVICE_KEY not in response.text


def test_an_rpc_transport_failure_maps_to_504():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("fixture", request=request)

    response = post(route_app(client=mock_client(handler)), envelope(), AUTH)
    assert response.status_code == 504
    assert response.json() == {"error": "rpc_unavailable"}


def test_a_failure_reply_never_carries_the_vector_or_tokens():
    body = search_payload()
    body["variants"][0]["lexical_tokens"] = ["fixtureprobetoken"]

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(400, json={"code": "P0001", "message": "fixtureprobetoken"})

    response = post(route_app(client=mock_client(handler)), envelope(body), AUTH)
    assert "fixtureprobetoken" not in response.text
    assert "0.125" not in response.text


# --- the shared client of an app instance ---


def test_the_app_client_is_built_once_with_the_remote_opt_in_and_closed_with_the_app():
    holder = RetrieveRpcClients(
        SidecarSettings(supabase_url="https://abcdefgh.supabase.co", service_role_key=SecretStr(SERVICE_KEY))
    )
    first = holder.get()
    assert first is not None and holder.get() is first
    assert SERVICE_KEY not in repr(first)
    asyncio.run(holder.aclose())


def test_the_app_client_is_absent_without_url_or_key():
    assert RetrieveRpcClients(SidecarSettings()).get() is None
    assert RetrieveRpcClients(SidecarSettings(supabase_url="https://abcdefgh.supabase.co")).get() is None
    assert RetrieveRpcClients(SidecarSettings(supabase_url="postgres://db", service_role_key=SecretStr(SERVICE_KEY))).get() is None
