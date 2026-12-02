"""The one retrieval module that reaches PostgREST RPCs (D-12). Stage 1 accepts loopback hosts only (D-13)."""

from __future__ import annotations

from typing import Any
from urllib.parse import urlparse

import httpx

from rag_sidecar.ingest.supabase_headers import supabase_headers
from rag_sidecar.ingest.supabase_url import assert_supabase_api_url

_DEFAULT_CONNECT_TIMEOUT = 10.0
_DEFAULT_READ_TIMEOUT = 30.0
_LOOPBACK_HOSTS = frozenset({"127.0.0.1", "localhost"})

ALLOWED_FUNCTIONS = frozenset({"hybrid_search_chunks"})


class NonLoopbackUrlError(ValueError):
    """Stage 1 (D-13): the RPC base URL is not on 127.0.0.1 or localhost."""


class RetrievalRpcError(Exception):
    """PostgREST answered 400 or above; carries the status and the PostgREST code only."""

    def __init__(self, status: int, code: str | None) -> None:
        super().__init__(f"retrieval rpc failed: status={status} code={code}")
        self.status = status
        self.code = code


class RetrievalRpcTransient(Exception):
    """A timeout or transport failure before PostgREST answered."""


def _error_code(payload: Any) -> str | None:
    if isinstance(payload, dict):
        code = payload.get("code")
        if isinstance(code, str):
            return code
    return None


class RetrievalRpcClient:
    def __init__(
        self,
        *,
        base_url: str,
        service_key: str,
        client: httpx.AsyncClient | None = None,
        connect_timeout: float = _DEFAULT_CONNECT_TIMEOUT,
        read_timeout: float = _DEFAULT_READ_TIMEOUT,
    ) -> None:
        api = assert_supabase_api_url(base_url, label="NEXT_PUBLIC_SUPABASE_URL")
        if urlparse(api).hostname not in _LOOPBACK_HOSTS:
            raise NonLoopbackUrlError("retrieval rpc base URL must be a loopback host in stage 1")
        if not service_key or not service_key.strip():
            raise ValueError("service key must not be empty")
        self._base_url = api.rstrip("/")
        self._service_key = service_key
        self._owns_client = client is None
        timeout = httpx.Timeout(connect=connect_timeout, read=read_timeout, write=read_timeout, pool=connect_timeout)
        self._client = client or httpx.AsyncClient(timeout=timeout)
        self.calls = 0

    def __repr__(self) -> str:
        return f"RetrievalRpcClient(base_url={self._base_url!r})"

    async def aclose(self) -> None:
        if self._owns_client:
            await self._client.aclose()

    async def rpc(self, fn: str, args: dict[str, Any]) -> list[dict[str, Any]]:
        if fn not in ALLOWED_FUNCTIONS:
            raise ValueError(f"retrieval rpc function not allowed: {fn}")
        url = f"{self._base_url}/rest/v1/rpc/{fn}"
        headers = supabase_headers(self._service_key)
        self.calls += 1
        try:
            response = await self._client.post(url, json=args, headers=headers)
        except httpx.TimeoutException as exc:
            raise RetrievalRpcTransient("retrieval rpc timeout") from exc
        except httpx.HTTPError as exc:
            raise RetrievalRpcTransient("retrieval rpc transport error") from exc

        if response.status_code >= 400:
            try:
                payload: Any = response.json()
            except ValueError:
                payload = None
            raise RetrievalRpcError(response.status_code, _error_code(payload))
        if response.status_code == 204 or not response.content:
            return []
        data = response.json()
        if data is None:
            return []
        if not isinstance(data, list):
            raise RetrievalRpcError(response.status_code, "unexpected_shape")
        return data
