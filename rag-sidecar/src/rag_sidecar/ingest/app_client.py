"""Internal app callback client for the ingestion worker (D-07)."""

from __future__ import annotations

import asyncio
import logging
import math
import os
import time
from collections.abc import Mapping
from typing import Any, Protocol

import httpx
from pydantic import SecretStr

from rag_sidecar.auth import SECRET_HEADER
from rag_sidecar.contracts.queue import (
    AdvanceRequest,
    AdvanceResponse,
    DetectVlmRequest,
    DetectVlmResponse,
    ParseExternalRequest,
    ParseExternalResponse,
    TranslateCallbackRequest,
    TranslateCallbackResponse,
)

logger = logging.getLogger(__name__)

_DEFAULT_CONNECT_TIMEOUT = 10.0
_DEFAULT_READ_TIMEOUT = 40.0
_MAX_CALLBACK_RETRIES = 3
# The advance and parse-external routes run a slice of up to 40 s (ADVANCE_SLICE_MS, PARSE_SLICE_MS) and then finish the step in flight;
# since migration 1031 that step can be one whole-version writer of up to 60 s (publish of a large version took 44 to 55 s live). The wait
# covers one slice plus that writer plus a margin, and stays above the routes' 60 s limit: where the platform cuts a request at 60 s the
# sidecar sees the platform's answer instead of aborting first. A read timeout below the slice plus its writer aborted the request while
# the publish still committed, and the job was dead-lettered next to a ready version. A translate slice uses the same wait.
_SLICE_READ_TIMEOUT = 110.0
# RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS overrides both waits (advance, parse-external and translate); unset keeps 110 s.
CALLBACK_READ_TIMEOUT_ENV = "RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS"
_MAX_CALLBACK_READ_TIMEOUT = 3600.0


def callback_read_timeout(environ: Mapping[str, str] | None = None) -> float:
    """The read timeout of the slice callbacks: the environment's value in (0, 3600] seconds, else the 110 s default."""
    raw = (os.environ if environ is None else environ).get(CALLBACK_READ_TIMEOUT_ENV, "").strip()
    if raw == "":
        return _SLICE_READ_TIMEOUT
    try:
        value = float(raw)
    except ValueError:
        value = math.nan
    if not math.isfinite(value) or value <= 0 or value > _MAX_CALLBACK_READ_TIMEOUT:
        logger.warning("%s is not a number of seconds in (0, %d]; using %d", CALLBACK_READ_TIMEOUT_ENV, int(_MAX_CALLBACK_READ_TIMEOUT), int(_SLICE_READ_TIMEOUT))
        return _SLICE_READ_TIMEOUT
    return value


def _callback_read_timeout_from_env() -> float:
    return callback_read_timeout()


class AppAuthError(Exception):
    """Callback rejected the sidecar secret."""


class AppTransientError(Exception):
    """Exhausted retries for a transient callback failure."""


class AppRefusedError(Exception):
    """The app answered 409 writer_refused: a writer check refused the slice; the same call cannot pass on a later attempt."""

    error_class = "writer_refused"


def _raise_if_writer_refused(response: httpx.Response) -> None:
    """Only a 409 whose body names writer_refused is permanent; every other 4xx keeps the transient handling."""
    if response.status_code != 409:
        return
    try:
        body = response.json()
    except ValueError:
        return
    if isinstance(body, dict) and body.get("error") == AppRefusedError.error_class:
        raise AppRefusedError(AppRefusedError.error_class)


class Clock(Protocol):
    def __call__(self) -> float: ...


class TokenBucket:
    """Process-local token bucket with an injectable clock (Pitfall 15)."""

    def __init__(self, rate_per_second: float, clock: Clock | None = None) -> None:
        if rate_per_second <= 0:
            raise ValueError("rate_per_second must be positive")
        self._rate = float(rate_per_second)
        self._clock = clock or time.monotonic
        self._tokens = self._rate
        self._last_refill = self._clock()

    def _refill(self) -> None:
        now = self._clock()
        elapsed = max(0.0, now - self._last_refill)
        if elapsed <= 0:
            return
        self._tokens = min(self._rate, self._tokens + elapsed * self._rate)
        self._last_refill = now

    def try_acquire(self) -> bool:
        self._refill()
        if self._tokens >= 1.0:
            self._tokens -= 1.0
            return True
        return False

    async def acquire(self) -> None:
        while not self.try_acquire():
            await asyncio.sleep(0.001)


class AppClient:
    def __init__(
        self,
        *,
        app_base_url: str,
        secret: SecretStr,
        client: httpx.AsyncClient | None = None,
        token_bucket: TokenBucket | None = None,
        rate_per_second: float = 10.0,
        connect_timeout: float = _DEFAULT_CONNECT_TIMEOUT,
        read_timeout: float = _DEFAULT_READ_TIMEOUT,
        clock: Clock | None = None,
        callback_read_timeout: float | None = None,
    ) -> None:
        if not app_base_url.strip():
            raise ValueError("app_base_url must not be empty")
        self._base_url = app_base_url.rstrip("/")
        self._secret = secret.get_secret_value()
        self._owns_client = client is None
        timeout = httpx.Timeout(connect=connect_timeout, read=read_timeout, write=read_timeout, pool=connect_timeout)
        self._client = client or httpx.AsyncClient(timeout=timeout)
        self._bucket = token_bucket or TokenBucket(rate_per_second, clock=clock)
        self._slice_read_timeout = callback_read_timeout if callback_read_timeout is not None else _callback_read_timeout_from_env()

    def __repr__(self) -> str:
        return f"AppClient(base_url={self._base_url!r})"

    async def aclose(self) -> None:
        if self._owns_client:
            await self._client.aclose()

    def _headers(self) -> dict[str, str]:
        return {
            "Content-Type": "application/json",
            SECRET_HEADER.decode("ascii"): self._secret,
        }

    async def _post_json(self, path: str, body: dict[str, Any], read_timeout: float | None = None) -> httpx.Response:
        url = f"{self._base_url}{path}"
        if read_timeout is None:
            return await self._client.post(url, json=body, headers=self._headers())
        timeout = httpx.Timeout(connect=_DEFAULT_CONNECT_TIMEOUT, read=read_timeout, write=read_timeout, pool=_DEFAULT_CONNECT_TIMEOUT)
        return await self._client.post(url, json=body, headers=self._headers(), timeout=timeout)

    async def _call_with_retries(self, path: str, body: dict[str, Any], read_timeout: float | None = None) -> httpx.Response:
        last_error: Exception | None = None
        for attempt in range(_MAX_CALLBACK_RETRIES):
            try:
                response = await self._post_json(path, body, read_timeout)
            except httpx.TimeoutException as exc:
                last_error = exc
                if attempt + 1 >= _MAX_CALLBACK_RETRIES:
                    raise AppTransientError("callback timeout") from exc
                continue
            except httpx.HTTPError as exc:
                last_error = exc
                if attempt + 1 >= _MAX_CALLBACK_RETRIES:
                    raise AppTransientError("callback transport error") from exc
                continue

            if response.status_code == 401:
                raise AppAuthError("callback unauthorized")
            if response.status_code >= 500 or response.status_code == 504:
                if attempt + 1 >= _MAX_CALLBACK_RETRIES:
                    raise AppTransientError(f"callback returned {response.status_code}")
                continue
            return response

        raise AppTransientError("callback failed") from last_error

    async def detect_vlm(self, job_id: str, request: DetectVlmRequest) -> DetectVlmResponse:
        await self._bucket.acquire()
        body = request.model_dump(mode="json")
        response = await self._call_with_retries(
            f"/api/internal/rag/ingest/jobs/{job_id}/detect-vlm",
            body,
        )
        _raise_if_writer_refused(response)
        if response.status_code >= 400:
            raise AppTransientError(f"detect-vlm returned {response.status_code}")
        return DetectVlmResponse.model_validate(response.json())

    async def parse_external(self, job_id: str, request: ParseExternalRequest) -> ParseExternalResponse:
        await self._bucket.acquire()
        body = request.model_dump(mode="json")
        response = await self._call_with_retries(
            f"/api/internal/rag/ingest/jobs/{job_id}/parse-external",
            body,
            read_timeout=self._slice_read_timeout,
        )
        _raise_if_writer_refused(response)
        if response.status_code >= 400 and response.status_code != 401:
            if response.status_code < 500:
                raise AppTransientError(f"parse-external returned {response.status_code}")
        if response.status_code == 401:
            raise AppAuthError("callback unauthorized")
        return ParseExternalResponse.model_validate(response.json())

    async def advance(self, job_id: str, request: AdvanceRequest) -> AdvanceResponse:
        await self._bucket.acquire()
        body = request.model_dump(mode="json")
        response = await self._call_with_retries(
            f"/api/internal/rag/ingest/jobs/{job_id}/advance",
            body,
            read_timeout=self._slice_read_timeout,
        )
        if response.status_code == 401:
            raise AppAuthError("callback unauthorized")
        _raise_if_writer_refused(response)
        if response.status_code >= 400:
            raise AppTransientError(f"advance returned {response.status_code}")
        return AdvanceResponse.model_validate(response.json())
    async def translate(self, job_id: str, request: TranslateCallbackRequest) -> TranslateCallbackResponse:
        """D-29: runs one slice of a translate job in the app; the tenant, document and language are the job row's."""
        await self._bucket.acquire()
        body = request.model_dump(mode="json")
        response = await self._call_with_retries(
            f"/api/internal/rag/ingest/jobs/{job_id}/translate",
            body,
            read_timeout=self._slice_read_timeout,
        )
        if response.status_code == 401:
            raise AppAuthError("callback unauthorized")
        _raise_if_writer_refused(response)
        if response.status_code >= 400:
            raise AppTransientError(f"translate returned {response.status_code}")
        return TranslateCallbackResponse.model_validate(response.json())
