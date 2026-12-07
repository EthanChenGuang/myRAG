"""The one retrieval module that reaches PostgREST RPCs (D-12).

Every construction is loopback-only (D-13) unless the caller opts in with allow_remote; only the /v1/retrieve router does, after the
signed token is verified (PYR-04, T-08-45). With the opt-in the URL must still be a Supabase project API URL over https.
"""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import urlparse

import httpx

from rag_sidecar.ingest.supabase_headers import supabase_headers
from rag_sidecar.ingest.supabase_url import assert_supabase_api_url

_DEFAULT_CONNECT_TIMEOUT = 10.0
_DEFAULT_READ_TIMEOUT = 30.0
_LOOPBACK_HOSTS = frozenset({"127.0.0.1", "localhost"})

ALLOWED_FUNCTIONS = frozenset({"hybrid_search_chunks", "rag_bm25_search_chunks", "rag_lexstats_status"})

# Plan 08-21 (T-08-77): the two refusals of rag_bm25_search_chunks that the BM25 ladder tells apart, as bm25Rows does by the
# PostgREST message text. The text is examined here only and reduced to one of these names; the cluster one is checked first.
LEXICAL_CLUSTER_STATS_NOT_READY = "lexical_cluster_stats_not_ready"
LEXICAL_STATS_NOT_READY = "lexical_stats_not_ready"
ERROR_MARKERS: tuple[str, ...] = (LEXICAL_CLUSTER_STATS_NOT_READY, LEXICAL_STATS_NOT_READY)

UNKNOWN_CODE = "unknown"
_CODE_PATTERN = re.compile(r"^[A-Za-z0-9_]{1,32}$")


class NonLoopbackUrlError(ValueError):
    """D-13: the RPC base URL is not on 127.0.0.1 or localhost, and the caller did not opt in with allow_remote."""


class RetrievalRpcError(Exception):
    """PostgREST answered 400 or above; carries the status, the PostgREST code and at most one marker name of ERROR_MARKERS
    (never the message, hint or details)."""

    def __init__(self, status: int, code: str, marker: str | None = None) -> None:
        super().__init__(f"retrieval rpc failed: status={status} code={code}")
        self.status = status
        self.code = code
        self.marker = marker


class RetrievalRpcTransient(Exception):
    """A timeout or transport failure before PostgREST answered."""


def _error_code(payload: Any) -> str:
    """The PostgREST `code` when it is a short identifier (SQLSTATE or PGRST); anything else reads `unknown`."""
    if isinstance(payload, dict):
        code = payload.get("code")
        if isinstance(code, str) and _CODE_PATTERN.match(code):
            return code
    return UNKNOWN_CODE


def _error_marker(payload: Any) -> str | None:
    """The first marker of ERROR_MARKERS found in a string `message`; None for anything else. The message is not kept."""
    message = payload.get("message") if isinstance(payload, dict) else None
    if not isinstance(message, str):
        return None
    for marker in ERROR_MARKERS:
        if marker in message:
            return marker
    return None


def assert_loopback_url(url: str) -> str:
    """D-13: without the allow_remote opt-in the client reaches 127.0.0.1 or localhost only."""
    trimmed = (url or "").strip()
    parsed = urlparse(trimmed if "://" in trimmed else f"http://{trimmed}")
    try:
        host = parsed.hostname
    except ValueError:
        host = None
    if host not in _LOOPBACK_HOSTS:
        raise NonLoopbackUrlError("retrieval rpc base URL must be a loopback host")
    return trimmed


class RetrievalRpcClient:
    def __init__(
        self,
        *,
        base_url: str,
        service_key: str,
        client: httpx.AsyncClient | None = None,
        connect_timeout: float = _DEFAULT_CONNECT_TIMEOUT,
        read_timeout: float = _DEFAULT_READ_TIMEOUT,
        allow_remote: bool = False,
    ) -> None:
        if allow_remote:
            api = assert_supabase_api_url(base_url, label="NEXT_PUBLIC_SUPABASE_URL")
        else:
            # The loopback guard runs on the raw URL first, so every non-loopback host reads NonLoopbackUrlError, and again on
            # the URL assert_supabase_api_url normalised (it accepts *.supabase.co, which only the opt-in may reach).
            assert_loopback_url(base_url)
            api = assert_loopback_url(assert_supabase_api_url(base_url, label="NEXT_PUBLIC_SUPABASE_URL"))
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
        """A set-returning function: a JSON list of rows; 204, an empty body or null read as no rows; any other value is refused."""
        status, data = await self._post(fn, args)
        if data is None:
            return []
        if not isinstance(data, list):
            raise RetrievalRpcError(status, "unexpected_shape")
        return data

    async def rpc_json(self, fn: str, args: dict[str, Any]) -> Any:
        """Any function: the parsed JSON value as it is (an object, a list, a scalar), None for 204 or an empty body."""
        _status, data = await self._post(fn, args)
        return data

    async def _post(self, fn: str, args: dict[str, Any]) -> tuple[int, Any]:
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
            raise RetrievalRpcError(response.status_code, _error_code(payload), _error_marker(payload))
        if response.status_code == 204 or not response.content:
            return response.status_code, None
        try:
            return response.status_code, response.json()
        except ValueError:
            raise RetrievalRpcError(response.status_code, "unexpected_shape") from None
