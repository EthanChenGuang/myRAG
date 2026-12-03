"""Eval-only loopback worker for the Phase 8 stage-1 retrieval core (D-14, D-31) and the stage-3 query transforms (PYR-03, plan
08-15). main.py does not import it.

Building the app builds no RPC client and validates no URL: the client is built on the first retrieve-core request from the
existing settings fields, or injected by the caller (who then owns and closes it).

The transform routes reach a model only through the fake query LLM (D-29): built on the first transform request from the fixture
table the harness also reads (eval/fixtures/query-llm/transforms.json), or injected by the caller. No HTTP model client exists here.

Every error reply is a fixed body of codes (T-08-08): no handler echoes the request, a vector, tokens, chunk text or the key.
"""

from __future__ import annotations

import os
import sys
import threading
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from typing import BinaryIO

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from rag_sidecar.auth import SharedSecretMiddleware
from rag_sidecar.contracts import SidecarHealth
from rag_sidecar.retrieval.args import UnsupportedArgumentError
from rag_sidecar.retrieval.core import run_core
from rag_sidecar.retrieval.models import CoreRequest
from rag_sidecar.retrieval.rpc_client import (
    RetrievalRpcClient,
    RetrievalRpcError,
    RetrievalRpcTransient,
)
from rag_sidecar.retrieval.stages import StageFailed
from rag_sidecar.retrieval.transform.group import NativeQueryTransformer
from rag_sidecar.retrieval.transform.llm import FakeQueryLlm, QueryLlm
from rag_sidecar.retrieval.transform.protocol import CondenseInput
from rag_sidecar.retrieval.transform.wire import (
    TransformGroupCall,
    run_condense_call,
    run_group_call,
)
from rag_sidecar.settings import SidecarSettings, load_settings

RPC_NOT_CONFIGURED = {"error": "rpc_not_configured"}
INVALID_REQUEST = {"error": "invalid_request"}


def _rpc_failed(error: RetrievalRpcError) -> JSONResponse:
    return JSONResponse(status_code=502, content={"error": "rpc_failed", "code": error.code, "status": error.status})


def _rpc_unavailable() -> JSONResponse:
    return JSONResponse(status_code=504, content={"error": "rpc_unavailable"})


async def _on_validation_error(_request: Request, _error: Exception) -> JSONResponse:
    # FastAPI's default 422 body echoes the offending input (a vector, tokens); this one names nothing.
    return JSONResponse(status_code=422, content=INVALID_REQUEST)


async def _on_unsupported_argument(_request: Request, error: Exception) -> JSONResponse:
    assert isinstance(error, UnsupportedArgumentError)
    return JSONResponse(status_code=422, content={"error": "unsupported_argument", "code": error.code})


async def _on_rpc_error(_request: Request, error: Exception) -> JSONResponse:
    assert isinstance(error, RetrievalRpcError)
    return _rpc_failed(error)


async def _on_rpc_transient(_request: Request, _error: Exception) -> JSONResponse:
    return _rpc_unavailable()


async def _on_stage_failed(_request: Request, error: Exception) -> JSONResponse:
    assert isinstance(error, StageFailed)
    # An RPC failure inside the search stage keeps the codes plan 08-01 gave it; any other stage failure is stage_failed.
    cause = error.__cause__
    if error.reason == "failed" and isinstance(cause, RetrievalRpcError):
        return _rpc_failed(cause)
    if error.reason == "failed" and isinstance(cause, RetrievalRpcTransient):
        return _rpc_unavailable()
    return JSONResponse(status_code=500, content={"error": "stage_failed", "stage": error.name, "reason": error.reason})


def create_eval_app(
    settings: SidecarSettings | None = None, *, rpc_client: RetrievalRpcClient | None = None, query_llm: QueryLlm | None = None
) -> FastAPI:
    resolved = settings or load_settings()
    built: list[RetrievalRpcClient] = []
    transformers: list[NativeQueryTransformer] = []

    def transformer() -> NativeQueryTransformer:
        if not transformers:
            transformers.append(NativeQueryTransformer(query_llm if query_llm is not None else FakeQueryLlm()))
        return transformers[0]

    def client_or_none() -> RetrievalRpcClient | None:
        if rpc_client is not None:
            return rpc_client
        if built:
            return built[0]
        url = (resolved.supabase_url or "").strip()
        key = resolved.service_role_key.get_secret_value() if resolved.service_role_key is not None else ""
        if not url or not key.strip():
            return None
        try:
            client = RetrievalRpcClient(base_url=url, service_key=key)
        except ValueError:
            return None
        built.append(client)
        return client

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        try:
            yield
        finally:
            for client in built:
                await client.aclose()
            built.clear()

    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
    app.add_middleware(SharedSecretMiddleware, settings=resolved)
    app.add_exception_handler(RequestValidationError, _on_validation_error)
    app.add_exception_handler(UnsupportedArgumentError, _on_unsupported_argument)
    app.add_exception_handler(StageFailed, _on_stage_failed)
    app.add_exception_handler(RetrievalRpcError, _on_rpc_error)
    app.add_exception_handler(RetrievalRpcTransient, _on_rpc_transient)

    @app.get("/health", response_model=SidecarHealth)
    def health() -> SidecarHealth:
        return SidecarHealth(status="ok")

    @app.post("/v1/eval/retrieve-core")
    async def retrieve_core(body: CoreRequest) -> JSONResponse:
        client = client_or_none()
        if client is None:
            return JSONResponse(status_code=503, content=RPC_NOT_CONFIGURED)
        result = await run_core(body, client)
        return JSONResponse(status_code=200, content=result.model_dump(mode="json"))

    @app.post("/v1/eval/query/condense")
    async def query_condense(body: CondenseInput) -> JSONResponse:
        reply = await run_condense_call(body, transformer())
        return JSONResponse(status_code=200, content=reply.model_dump(mode="json"))

    @app.post("/v1/eval/query/group")
    async def query_group(body: TransformGroupCall) -> JSONResponse:
        reply = await run_group_call(body, transformer())
        return JSONResponse(status_code=200, content=reply.to_wire())

    return app


def wait_for_parent_eof(stream: BinaryIO, on_eof: Callable[[], None]) -> None:
    """Blocks until the stream ends (the harness that holds its write end is gone), then calls on_eof. Nothing is ever written."""
    try:
        while stream.read(4096):
            pass
    except (OSError, ValueError):
        pass
    on_eof()


def create_parent_watched_eval_app() -> FastAPI:
    """The harness launch (uvicorn --factory, WR-02): stdin is a pipe the harness holds open and never writes. Its end means the harness
    exited, crashed or was killed, so the worker exits too instead of serving on as an orphan."""
    if sys.stdin is None:
        raise RuntimeError("the parent-watched eval app needs the harness pipe on stdin")
    watcher = threading.Thread(
        target=wait_for_parent_eof, args=(sys.stdin.buffer, lambda: os._exit(0)), name="eval-app-parent-watch", daemon=True
    )
    watcher.start()
    return create_eval_app()


app = create_eval_app()
