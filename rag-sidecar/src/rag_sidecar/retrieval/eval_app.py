"""Eval-only loopback worker for the Phase 8 stage-1 retrieval core (D-14, D-31). main.py does not import it.

Building the app builds no RPC client and validates no URL: the client is built on the first retrieve-core request from the
existing settings fields, or injected by the caller (who then owns and closes it).
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.responses import JSONResponse

from rag_sidecar.auth import SharedSecretMiddleware
from rag_sidecar.contracts import SidecarHealth
from rag_sidecar.retrieval.args import UnsupportedArgumentError
from rag_sidecar.retrieval.core import run_core
from rag_sidecar.retrieval.models import CoreRequest
from rag_sidecar.retrieval.rpc_client import RetrievalRpcClient, RetrievalRpcError, RetrievalRpcTransient
from rag_sidecar.settings import SidecarSettings, load_settings

RPC_NOT_CONFIGURED = {"error": "rpc_not_configured"}


def create_eval_app(settings: SidecarSettings | None = None, *, rpc_client: RetrievalRpcClient | None = None) -> FastAPI:
    resolved = settings or load_settings()
    built: list[RetrievalRpcClient] = []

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

    @app.get("/health", response_model=SidecarHealth)
    def health() -> SidecarHealth:
        return SidecarHealth(status="ok")

    @app.post("/v1/eval/retrieve-core")
    async def retrieve_core(body: CoreRequest) -> JSONResponse:
        client = client_or_none()
        if client is None:
            return JSONResponse(status_code=503, content=RPC_NOT_CONFIGURED)
        try:
            result = await run_core(body, client)
        except UnsupportedArgumentError as error:
            return JSONResponse(status_code=422, content={"error": "unsupported_argument", "code": error.code})
        except RetrievalRpcError as error:
            return JSONResponse(status_code=502, content={"error": "rpc_failed", "code": error.code, "status": error.status})
        except RetrievalRpcTransient:
            return JSONResponse(status_code=504, content={"error": "rpc_unavailable"})
        return JSONResponse(status_code=200, content=result.model_dump(mode="json"))

    return app


app = create_eval_app()
