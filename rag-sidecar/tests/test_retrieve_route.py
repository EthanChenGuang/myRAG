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
from rag_sidecar.retrieval.capabilities import (
    CAPABILITY_VERSION_HEADER,
    runtime_capabilities,
)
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
# Plan 08-24: every retrieve request names the declared capability version; the helpers below send it unless a test overrides it.
CAPABILITY = {CAPABILITY_VERSION_HEADER: str(runtime_capabilities().version)}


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


def post(app: FastAPI, body: Any, headers: dict[str, str] | None = None, *, content: str | bytes | None = None) -> httpx.Response:
    async def run():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://sidecar") as http:
            if content is not None:
                return await http.post(
                    PATH, content=content, headers={**CAPABILITY, **(headers or {}), "content-type": "application/json"}
                )
            return await http.post(PATH, json=body, headers={**CAPABILITY, **(headers or {})})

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


# --- Task 2 (plan 08-20): token secret, shared vectors, forbidden fields, profile claim, two-tenant canary, log hygiene ---------

import logging  # noqa: E402
import re  # noqa: E402
from pathlib import Path  # noqa: E402

from rag_sidecar.contracts.retrieve import RetrieveTenantToken  # noqa: E402

REPO_ROOT = Path(__file__).resolve().parents[2]
VECTOR_FILE = REPO_ROOT / "tests" / "fixtures" / "python-parity" / "retrieve-token.json"
LONE_SURROGATE_MARKER = re.compile(r"\{\{lone-surrogate:([0-9a-f]{4})\}\}")
# The RetrieveRequest bounds (token and payload 1 to the contract maximum, valid JSON text) refuse these vectors with 422 before
# the verifier runs, as the handler order prescribes; every other vector reaches verify_retrieve_token.
ENVELOPE_REFUSED = {
    "token_empty",
    "token_16385_chars",
    "token_too_long_before_shape",
    "payload_empty",
    "payload_lone_surrogate_differs",
}
NON_BMP = "\U0001f600"


def _decode_markers(value: Any) -> Any:
    if isinstance(value, str):
        return LONE_SURROGATE_MARKER.sub(lambda match: chr(int(match.group(1), 16)), value)
    if isinstance(value, list):
        return [_decode_markers(item) for item in value]
    if isinstance(value, dict):
        return {key: _decode_markers(item) for key, item in value.items()}
    return value


VECTORS = _decode_markers(json.loads(VECTOR_FILE.read_text(encoding="utf-8")))["cases"]
NEGATIVE = [case for case in VECTORS if not case["expected"]["ok"]]
VALID = [case for case in VECTORS if case["expected"]["ok"]]


def vector_app(case: dict[str, Any]) -> FastAPI:
    source = case["input"]
    secret = source["secret"]
    resolved = SidecarSettings(
        secret=SecretStr(SIDECAR_SECRET),
        retrieve_token_secret=SecretStr(secret) if isinstance(secret, str) and secret else None,
    )
    app = FastAPI()
    app.add_middleware(SharedSecretMiddleware, settings=resolved)
    v1 = APIRouter(prefix="/v1")
    v1.include_router(build_retrieve_router(resolved, lambda: None, clock=lambda: float(source["now"])))
    app.include_router(v1)
    return app


def post_vector(case: dict[str, Any]) -> httpx.Response:
    source = case["input"]
    text = json.dumps({"contract_version": 1, "token": source["token"], "payload": source["payload"]})
    # json.dumps escapes every non-ASCII character, so a lone surrogate travels as its \u escape, as JSON.stringify sends it.
    return post(vector_app(case), None, AUTH, content=text.encode("ascii"))


@pytest.mark.parametrize("secret", [None, "", "s" * 31, NON_BMP * 15 + "s"])
def test_token_secret_unset_or_short_is_503_before_any_work(secret: str | None):
    calls: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return httpx.Response(200, json=[])

    resolved = settings(token_secret=secret)
    response = post(route_app(resolved, mock_client(handler)), envelope(), AUTH)
    assert response.status_code == 503
    assert response.json() == {"error": "secret_not_configured"}
    assert calls == []


def test_settings_count_the_token_secret_in_utf16_units_as_both_verifiers_do():
    # 16 characters outside the BMP are 32 UTF-16 code units: usable for mintRetrieveToken and verify_retrieve_token alike.
    assert settings(token_secret=NON_BMP * 16).retrieve_token_secret_configured is True
    assert settings(token_secret=NON_BMP * 15 + "s").retrieve_token_secret_configured is False
    assert settings(token_secret="s" * 32).retrieve_token_secret_configured is True
    assert settings(token_secret="s" * 31).retrieve_token_secret_configured is False


def test_the_envelope_refused_list_names_only_negative_vectors():
    names = {case["name"] for case in NEGATIVE}
    assert ENVELOPE_REFUSED <= names


@pytest.mark.parametrize("case", NEGATIVE, ids=[case["name"] for case in NEGATIVE])
def test_each_negative_vector_is_refused_with_its_reason(case: dict[str, Any]):
    response = post_vector(case)
    reason = case["expected"]["reason"]
    if case["name"] in ENVELOPE_REFUSED:
        assert (response.status_code, response.json()) == (422, {"error": "invalid_request"})
    elif reason == "secret_not_configured":
        assert (response.status_code, response.json()) == (503, {"error": "secret_not_configured"})
    else:
        assert (response.status_code, response.json()) == (401, {"error": reason})


@pytest.mark.parametrize("case", VALID, ids=[case["name"] for case in VALID])
def test_each_valid_vector_passes_verification_and_reaches_the_payload_parse(case: dict[str, Any]):
    # The vectors' payloads are not search payloads, so a verified token ends at the payload parse, before any RPC client.
    response = post_vector(case)
    assert (response.status_code, response.json()) == (422, {"error": "invalid_payload"})


def test_a_valid_token_for_another_payload_string_is_payload_mismatch():
    signed = envelope()
    other = search_payload()
    other["variants"][0]["dense_limit"] = 74
    signed["payload"] = json.dumps(other)
    response = post(route_app(client=mock_client(rows_handler)), signed, AUTH)
    assert (response.status_code, response.json()) == (401, {"error": "payload_mismatch"})


def test_the_same_payload_reformatted_is_payload_mismatch():
    signed = envelope()
    signed["payload"] = json.dumps(json.loads(signed["payload"]), indent=1)
    response = post(route_app(client=mock_client(rows_handler)), signed, AUTH)
    assert (response.status_code, response.json()) == (401, {"error": "payload_mismatch"})


FORBIDDEN_FIELDS = ["tenant_key", "access", "access_keys", "profile", "user_id"]


@pytest.mark.parametrize("field", FORBIDDEN_FIELDS)
def test_a_body_naming_a_tenant_access_or_profile_field_is_422(field: str):
    body = envelope()
    body[field] = "o:00000000-0000-4000-8000-0000000000b2"
    response = post(route_app(client=mock_client(rows_handler)), body, AUTH)
    assert (response.status_code, response.json()) == (422, {"error": "invalid_request"})


@pytest.mark.parametrize("field", FORBIDDEN_FIELDS)
def test_a_signed_payload_naming_a_tenant_access_or_profile_field_is_422(field: str):
    calls: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return httpx.Response(200, json=[])

    payload = {**search_payload(), field: "o:00000000-0000-4000-8000-0000000000b2"}
    response = post(route_app(client=mock_client(handler)), envelope(payload), AUTH)
    assert (response.status_code, response.json()) == (422, {"error": "invalid_payload"})
    assert calls == []


@pytest.mark.parametrize("profile", ["voice", "media", "legacy", "eval", "Chat", ""])
def test_a_token_profile_other_than_chat_or_embed_is_refused(profile: str):
    payload = json.dumps(search_payload())
    claims = claims_for(payload, pf=profile)
    with pytest.raises(ValueError):
        RetrieveTenantToken.model_validate(claims, strict=True)
    body = {"contract_version": 1, "token": sign(claims), "payload": payload}
    response = post(route_app(client=mock_client(rows_handler)), body, AUTH)
    assert (response.status_code, response.json()) == (401, {"error": "malformed"})


@pytest.mark.parametrize("profile", ["chat", "embed"])
def test_the_chat_and_embed_profiles_are_served(profile: str):
    response = post(route_app(client=mock_client(rows_handler)), envelope(pf=profile), AUTH)
    assert response.status_code == 200


# --- two-tenant canary (T-08-44): the stub answers per p_tenant_key and records what each call carried ---

ORG_A = "00000000-0000-4000-8000-0000000000a1"
ORG_B = "00000000-0000-4000-8000-0000000000b2"
GROUP_A = "g:00000000-0000-4000-8000-0000000000a9"
CHUNK_OF = {f"o:{ORG_A}": CHUNK_A, f"o:{ORG_B}": CHUNK_B}
SET_HASH = "ab" * 32


def tenant_claims(org: str, access_keys: list[str]) -> dict[str, Any]:
    return {"tk": f"o:{org}", "uid": None, "oid": org, "am": "keys", "ak": access_keys, "ash": SET_HASH}


class TenantStub:
    def __init__(self) -> None:
        self.calls: list[dict[str, Any]] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        args = json.loads(request.content)
        self.calls.append(args)
        chunk = CHUNK_OF.get(args.get("p_tenant_key"))
        return httpx.Response(200, json=[_row(chunk, 1, 0.9)] if chunk else [])


def canary(body: dict[str, Any], headers: dict[str, str] | None = None, path: str = PATH) -> tuple[httpx.Response, TenantStub]:
    stub = TenantStub()
    app = route_app(client=mock_client(stub))

    async def run():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://sidecar") as http:
            return await http.post(path, json=body, headers={**CAPABILITY, **AUTH, **(headers or {})})

    return asyncio.run(run()), stub


def test_canary_each_token_reads_its_own_tenant_with_its_own_access_keys():
    for org, keys, chunk in [(ORG_A, ["all", GROUP_A], CHUNK_A), (ORG_B, ["all"], CHUNK_B)]:
        response, stub = canary(envelope(**tenant_claims(org, keys)))
        assert response.status_code == 200
        assert [call["p_tenant_key"] for call in stub.calls] == [f"o:{org}"]
        assert stub.calls[0]["p_access_keys"] == keys and stub.calls[0]["p_access_all"] is False
        assert [row["hit"]["chunk_id"] for row in response.json()["fused_hits"]] == [chunk]


def test_canary_no_request_field_moves_a_tenant_a_token_to_tenant_b():
    payload = search_payload()
    payload["variants"][0]["filters"]["document_ids"] = [DOCUMENT]
    payload["variants"][0]["filters"]["sources"] = [f"o:{ORG_B}"]
    attempts = [
        (envelope(payload, **tenant_claims(ORG_A, ["all"])), {}, PATH),
        (envelope(**tenant_claims(ORG_A, ["all"])), {"x-tenant-key": f"o:{ORG_B}", "x-access-keys": "all"}, PATH),
        (envelope(**tenant_claims(ORG_A, ["all"])), {}, f"{PATH}?tenant_key=o:{ORG_B}&p_tenant_key=o:{ORG_B}&profile=voice"),
    ]
    for body, headers, path in attempts:
        response, stub = canary(body, headers, path)
        assert response.status_code == 200
        assert [call["p_tenant_key"] for call in stub.calls] == [f"o:{ORG_A}"]
        assert [row["hit"]["chunk_id"] for row in response.json()["fused_hits"]] == [CHUNK_A]


def test_canary_a_tenant_b_field_in_the_body_or_payload_sends_nothing():
    body = envelope(**tenant_claims(ORG_A, ["all"]))
    response, stub = canary({**body, "tenant_key": f"o:{ORG_B}"})
    assert response.status_code == 422 and stub.calls == []
    forged = {**search_payload(), "tenant_key": f"o:{ORG_B}", "access": {"mode": "admin_all", "keys": []}}
    response, stub = canary(envelope(forged, **tenant_claims(ORG_A, ["all"])))
    assert response.status_code == 422 and stub.calls == []


def test_canary_a_tenant_a_token_replayed_with_a_tenant_b_payload_is_refused():
    signed_a = envelope(**tenant_claims(ORG_A, ["all"]))
    signed_b = envelope({**search_payload(), "request_id": "f" * 32}, **tenant_claims(ORG_B, ["all"]))
    response, stub = canary({**signed_a, "payload": signed_b["payload"]})
    assert (response.status_code, response.json()) == (401, {"error": "payload_mismatch"})
    assert stub.calls == []


# --- log hygiene (T-08-46): no case writes the token, the payload, a vector component or the service key anywhere ---

PROBE_TOKEN = "fixtureprobelexicaltoken"
PROBE_COMPONENT = 0.7182818284


def test_no_case_logs_or_echoes_the_token_payload_vector_or_service_key(caplog, capfd):
    payload = search_payload()
    payload["variants"][0]["lexical_tokens"] = [PROBE_TOKEN]
    payload["variants"][0]["dense_vector"] = [PROBE_COMPONENT, -0.5, 0.125]

    def failing(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(400, json={"code": "P0001", "message": f"{PROBE_TOKEN} {SERVICE_KEY}"})

    def transport_error(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError(f"{PROBE_TOKEN} {SERVICE_KEY}", request=request)

    good = envelope(payload)
    other_payload = {**payload, "request_id": "e" * 32}
    cases: list[tuple[FastAPI, dict[str, Any], dict[str, str]]] = [
        (route_app(client=mock_client(rows_handler)), good, AUTH),
        (route_app(client=mock_client(failing)), good, AUTH),
        (route_app(client=mock_client(transport_error)), good, AUTH),
        (route_app(client=mock_client(rows_handler)), {**good, "payload": json.dumps(other_payload)}, AUTH),
        (route_app(client=mock_client(rows_handler)), {**good, "token": good["token"][:-2] + "AA"}, AUTH),
        (route_app(client=mock_client(rows_handler)), envelope(payload, exp=NOW - 1, iat=NOW - 61), AUTH),
        (route_app(client=mock_client(rows_handler)), {**good, "tenant_key": "s:default"}, AUTH),
        (route_app(client=mock_client(rows_handler)), envelope({**payload, "profile": "chat"}), AUTH),
        (route_app(client=mock_client(rows_handler)), good, {}),
        (route_app(settings(token_secret=None), mock_client(rows_handler)), good, AUTH),
    ]
    caplog.set_level(logging.DEBUG)
    replies: list[str] = []
    for app, body, headers in cases:
        replies.append(post(app, body, headers).text)
    captured = capfd.readouterr()
    written = "\n".join([caplog.text, captured.out, captured.err])
    error_replies = [reply for reply in replies if '"fused_hits"' not in reply]
    assert len(error_replies) == len(cases) - 1
    markers = [good["token"], good["token"].split(".")[1], good["payload"], PROBE_TOKEN, str(PROBE_COMPONENT), SERVICE_KEY, TOKEN_SECRET]
    for marker in markers:
        assert marker not in written, marker[:24]
        for reply in error_replies:
            assert marker not in reply, marker[:24]
