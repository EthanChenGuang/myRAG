"""Eval-only loopback worker of Phase 8: the production sidecar app plus the stage-3 query transform routes (PYR-03, plan 08-15).
main.py does not import it.

Since plan 08-20 (PYR-04) retrieval goes through the production route only: the worker is `rag_sidecar.main.create_app()`, so the
harness reaches the core through the shared secret, the signed token and POST /v1/retrieve, as the app does. The stage-1 route that
took a plain tenant key is gone. This module adds only the transform routes, which production does not serve (D-34 retrieve-only).

The transform routes reach a model only through the fake query LLM (D-29): built on the first transform request from the fixture
table the harness also reads (eval/fixtures/query-llm/transforms.json), or injected by the caller. No HTTP model client exists here.

Every error reply of these routes is a fixed body of codes (T-08-08): no handler echoes the request, tokens or the query text.
"""

from __future__ import annotations

import os
import sys
import threading
from collections.abc import Callable
from typing import BinaryIO

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from rag_sidecar.retrieval.transform.group import NativeQueryTransformer
from rag_sidecar.retrieval.transform.llm import FakeQueryLlm, QueryLlm
from rag_sidecar.retrieval.transform.protocol import CondenseInput
from rag_sidecar.retrieval.transform.wire import (
    TransformGroupCall,
    run_condense_call,
    run_group_call,
)
from rag_sidecar.settings import SidecarSettings, load_settings

INVALID_REQUEST = {"error": "invalid_request"}


async def _on_validation_error(_request: Request, _error: Exception) -> JSONResponse:
    # FastAPI's default 422 body echoes the offending input (tokens, the query); this one names nothing.
    return JSONResponse(status_code=422, content=INVALID_REQUEST)


def build_eval_query_router(query_llm: QueryLlm | None = None) -> APIRouter:
    transformers: list[NativeQueryTransformer] = []

    def transformer() -> NativeQueryTransformer:
        if not transformers:
            transformers.append(NativeQueryTransformer(query_llm if query_llm is not None else FakeQueryLlm()))
        return transformers[0]

    router = APIRouter(prefix="/v1/eval/query")

    @router.post("/condense")
    async def query_condense(body: CondenseInput) -> JSONResponse:
        reply = await run_condense_call(body, transformer())
        return JSONResponse(status_code=200, content=reply.model_dump(mode="json"))

    @router.post("/group")
    async def query_group(body: TransformGroupCall) -> JSONResponse:
        reply = await run_group_call(body, transformer())
        return JSONResponse(status_code=200, content=reply.to_wire())

    return router


def create_eval_app(settings: SidecarSettings | None = None, *, query_llm: QueryLlm | None = None) -> FastAPI:
    """The production app built from these settings (SharedSecretMiddleware, /health, POST /v1/retrieve) plus the eval query routes."""
    from rag_sidecar.main import create_app

    resolved = settings or load_settings()
    app = create_app(resolved)
    app.add_exception_handler(RequestValidationError, _on_validation_error)
    app.include_router(build_eval_query_router(query_llm))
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
