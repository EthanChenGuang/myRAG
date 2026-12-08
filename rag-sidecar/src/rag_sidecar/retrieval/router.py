"""POST /v1/retrieve (PYR-04, D-02, D-10 to D-12, D-34 retrieve-only): the retrieval core behind the shared secret and the signed token.

Order inside the handler: the capability header names the declared version (else 409 capability_mismatch, plan 08-24), the token
secret is configured (else 503), the body is a RetrieveRequest (else 422), the token verifies for the exact payload string (else 401,
or 503 for an unusable secret), and only then is the payload parsed. The tenant key and the
access arguments come from the verified claims and from nowhere else: neither the request nor the payload has a field for them.

The one module that builds the retrieval RPC client with the allow_remote opt-in (T-08-45), one shared client per app instance
(D-04, D-12). Nothing here logs, and every error body is a fixed set of codes: no reply echoes the token, the payload, a vector,
chunk text or the service key (T-08-46).
"""

from __future__ import annotations

import time
from collections.abc import Callable

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from rag_sidecar.contracts.retrieve import (
    MAX_PAYLOAD_LENGTH,
    MAX_TOKEN_LENGTH,
    RetrieveRequest,
    RetrieveSearchPayload,
)
from rag_sidecar.retrieval.args import UnsupportedArgumentError
from rag_sidecar.retrieval.capabilities import (
    RuntimeCapabilities,
    build_capabilities_route,
    capability_mismatch,
    runtime_capabilities,
)
from rag_sidecar.retrieval.core import run_core
from rag_sidecar.retrieval.models import AccessFilter, CoreRequest
from rag_sidecar.retrieval.rerank_client import RerankClients
from rag_sidecar.retrieval.rpc_client import (
    RetrievalRpcClient,
    RetrievalRpcError,
    RetrievalRpcTransient,
)
from rag_sidecar.retrieval.stages import StageFailed
from rag_sidecar.retrieval.token import RetrieveTokenError, verify_retrieve_token
from rag_sidecar.settings import SidecarSettings

RETRIEVE_PATH = "/retrieve"
# A JSON string escapes at most six bytes per character (\uXXXX); the envelope adds the token and a few keys.
MAX_BODY_BYTES = 6 * MAX_PAYLOAD_LENGTH + MAX_TOKEN_LENGTH + 1024

RpcClientFactory = Callable[[], RetrievalRpcClient | None]


def _error(http_status: int, error: str, **codes: str | int) -> JSONResponse:
    return JSONResponse(status_code=http_status, content={"error": error, **codes})


class RetrieveRpcClients:
    """The app's one retrieval RPC client, built on the first verified request from SidecarSettings and closed with the app."""

    def __init__(self, settings: SidecarSettings) -> None:
        self._settings = settings
        self._client: RetrievalRpcClient | None = None
        self._rerank: RerankClients | None = None

    def rerank(self) -> RerankClients:
        """Plan 08-22c: the hosted rerank clients, keys and base URLs from settings only; built once, closed by aclose."""
        if self._rerank is None:
            self._rerank = RerankClients(self._settings)
        return self._rerank

    def get(self) -> RetrievalRpcClient | None:
        if self._client is not None:
            return self._client
        url = (self._settings.supabase_url or "").strip()
        key = self._settings.service_role_key.get_secret_value() if self._settings.service_role_key is not None else ""
        if not url or not key.strip():
            return None
        try:
            self._client = RetrievalRpcClient(base_url=url, service_key=key, allow_remote=True)
        except ValueError:
            return None
        return self._client

    async def aclose(self) -> None:
        client, self._client = self._client, None
        rerank, self._rerank = self._rerank, None
        if client is not None:
            await client.aclose()
        if rerank is not None:
            await rerank.aclose()


async def _read_body(request: Request) -> bytes | None:
    """The body, or None once it is larger than MAX_BODY_BYTES (declared or streamed)."""
    declared = request.headers.get("content-length", "")
    if declared.isdigit() and int(declared) > MAX_BODY_BYTES:
        return None
    body = bytearray()
    async for chunk in request.stream():
        body += chunk
        if len(body) > MAX_BODY_BYTES:
            return None
    return bytes(body)


def _stage_failed(error: StageFailed) -> JSONResponse:
    # An RPC failure inside the search stage keeps the codes of the stage-1 worker; any other stage failure is stage_failed.
    cause = error.__cause__
    if error.reason == "failed" and isinstance(cause, RetrievalRpcError):
        return _error(502, "rpc_failed", code=cause.code, status=cause.status)
    if error.reason == "failed" and isinstance(cause, RetrievalRpcTransient):
        return _error(504, "rpc_unavailable")
    return _error(500, "stage_failed", stage=error.name, reason=error.reason)


def build_retrieve_router(
    settings: SidecarSettings,
    client_factory: RpcClientFactory,
    *,
    clock: Callable[[], float] = time.time,
    rerank_factory: Callable[[], RerankClients | None] | None = None,
    capabilities: RuntimeCapabilities | None = None,
) -> APIRouter:
    """`clock` gives epoch seconds for the token's expiry check (tests pin it to the shared vectors' time). `rerank_factory` gives
    the hosted rerank clients (plan 08-22c); without it a call action is answered `unserved: rerank_unconfigured`. `capabilities`
    (plan 08-24) defaults to the committed declaration; a request whose capability header differs is answered 409 first."""
    router = APIRouter()
    declared = capabilities if capabilities is not None else runtime_capabilities()
    build_capabilities_route(router, declared)

    @router.post(RETRIEVE_PATH)
    async def retrieve(request: Request) -> JSONResponse:
        mismatch = capability_mismatch(request, declared.version)
        if mismatch is not None:
            return mismatch
        if not settings.retrieve_token_secret_configured or settings.retrieve_token_secret is None:
            return _error(503, "secret_not_configured")
        body = await _read_body(request)
        if body is None:
            return _error(413, "request_too_large")
        try:
            envelope = RetrieveRequest.model_validate_json(body)
        except ValidationError:
            return _error(422, "invalid_request")
        try:
            claims = verify_retrieve_token(
                envelope.token,
                secret=settings.retrieve_token_secret.get_secret_value(),
                now=int(clock()),
                payload=envelope.payload,
            )
        except RetrieveTokenError as refused:
            return _error(refused.status, refused.reason)
        try:
            payload = RetrieveSearchPayload.model_validate_json(envelope.payload)
        except ValidationError:
            return _error(422, "invalid_payload")

        core_request = CoreRequest.model_validate(
            {
                **{name: getattr(payload, name) for name in RetrieveSearchPayload.model_fields},
                "tenant_key": claims.tk,
                "access": AccessFilter(mode=claims.am, keys=list(claims.ak)),
            }
        )
        client = client_factory()
        if client is None:
            return _error(503, "rpc_not_configured")
        try:
            result = await run_core(core_request, client, rerank_factory() if rerank_factory is not None else None)
        except UnsupportedArgumentError as unsupported:
            return _error(422, "unsupported_argument", code=unsupported.code)
        except StageFailed as failed:
            return _stage_failed(failed)
        except RetrievalRpcError as rpc_error:
            return _error(502, "rpc_failed", code=rpc_error.code, status=rpc_error.status)
        except RetrievalRpcTransient:
            return _error(504, "rpc_unavailable")
        return JSONResponse(status_code=200, content=result.model_dump(mode="json"))

    return router
