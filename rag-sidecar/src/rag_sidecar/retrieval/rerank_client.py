"""The rerank vendors' HTTP client (plan 08-22b, owner answer rerank-client-module, 2026-12-06).

One of exactly two modules under retrieval/ that import an HTTP client (the other is the database client module). It reaches the
rerank vendors only: it names no database client, header or URL, and both boundary checkers enforce that. Base URLs come only from
sidecar settings, are https (http only for a loopback fake edge), and redirects are never followed (an SSRF guard; an accepted
difference from TS fetch). Keys are platform secrets: never logged, never echoed by repr. Transport failures raise one error class
that carries no text. rerank.py builds the bytes and reads the replies; this module only sends them.
"""

from __future__ import annotations

from typing import Literal
from urllib.parse import urlsplit

import httpx

from rag_sidecar.settings import SidecarSettings

Provider = Literal["cohere", "voyage"]
Status = Literal["ready", "rerank_key_missing", "rerank_unconfigured"]

DEFAULT_BASE_URLS: dict[str, str] = {"cohere": "https://api.cohere.com", "voyage": "https://api.voyageai.com/v1"}
_PATHS: dict[str, str] = {"cohere": "/v2/rerank", "voyage": "/rerank"}
_LOOPBACK_HOSTS = frozenset({"127.0.0.1", "localhost"})
_TIMEOUT = httpx.Timeout(connect=10.0, read=30.0, write=30.0, pool=10.0)


class RerankTransportError(Exception):
    """The vendor could not be reached (connect, read, write or pool failure). Carries no text."""

    def __init__(self) -> None:
        super().__init__()


def resolve_base_url(provider: str, configured: str | None) -> str | None:
    """The base URL as cohere.ts and voyage.ts resolve it (trim, trailing slashes dropped, default when empty), or None when it is
    not https (http only for a loopback host), carries credentials, or (Voyage) does not end with /v1."""
    trimmed = (configured or "").strip()
    base = trimmed.rstrip("/") if trimmed else DEFAULT_BASE_URLS[provider]
    try:
        parts = urlsplit(base)
    except ValueError:
        return None
    if parts.username is not None or parts.password is not None or not parts.hostname:
        return None
    if parts.scheme != "https" and not (parts.scheme == "http" and parts.hostname in _LOOPBACK_HOSTS):
        return None
    if provider == "voyage" and not base.endswith("/v1"):
        return None
    return base


class RerankClients:
    """Both providers' base URL and key, resolved once from settings; one lazily created AsyncClient for the request lifetime."""

    def __init__(self, settings: SidecarSettings, client: httpx.AsyncClient | None = None) -> None:
        self._base: dict[str, str | None] = {
            "cohere": resolve_base_url("cohere", settings.cohere_base_url),
            "voyage": resolve_base_url("voyage", settings.voyage_base_url),
        }
        keys = {"cohere": settings.cohere_api_key, "voyage": settings.voyage_api_key}
        self._keys: dict[str, str | None] = {
            provider: (key.get_secret_value() if key is not None and key.get_secret_value() else None) for provider, key in keys.items()
        }
        self._client = client

    def status(self, provider: Provider) -> Status:
        if self._base[provider] is None:
            return "rerank_unconfigured"
        if self._keys[provider] is None:
            return "rerank_key_missing"
        return "ready"

    def _http(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(follow_redirects=False, timeout=_TIMEOUT)
        return self._client

    async def post(self, provider: Provider, body: bytes) -> tuple[int, bytes]:
        """POST the body as is to the provider's rerank path; returns the status and the raw content. Never follows a redirect."""
        if self.status(provider) != "ready":
            raise RerankTransportError()
        url = f"{self._base[provider]}{_PATHS[provider]}"
        headers = {"authorization": f"Bearer {self._keys[provider]}", "content-type": "application/json"}
        try:
            response = await self._http().post(url, content=body, headers=headers, follow_redirects=False)
            content = await response.aread()
        except httpx.HTTPError:
            raise RerankTransportError() from None
        return response.status_code, content

    async def aclose(self) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None

    def __repr__(self) -> str:
        return f"RerankClients(cohere={self.status('cohere')}, voyage={self.status('voyage')})"
