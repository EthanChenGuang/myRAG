"""Placeholder (plan 08-22b Task 4 RED): names only."""

from __future__ import annotations

from typing import Any


class RerankTransportError(Exception):
    pass


def resolve_base_url(provider: str, configured: str | None) -> str | None:
    return None


class RerankClients:
    def __init__(self, settings: Any, client: Any = None) -> None:
        self._settings = settings

    def status(self, provider: str) -> str:
        return ""

    async def post(self, provider: str, body: bytes) -> tuple[int, bytes]:
        raise RerankTransportError()

    async def aclose(self) -> None:
        return None
