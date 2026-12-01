import logging
import time

from fastapi import APIRouter, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from rag_sidecar.contracts import LangidRequest, LangidResponse, SidecarError
from rag_sidecar.langid.service import MODEL_NAME, LangidService, LangidUnavailable

logger = logging.getLogger("rag_sidecar.langid")

MAX_BODY_BYTES = 16 * 1024


def _error(status: int, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content=SidecarError(error=message).model_dump(mode="json"))


def build_langid_router(service: LangidService) -> APIRouter:
    router = APIRouter()

    @router.post("/langid", response_model=LangidResponse)
    async def langid(request: Request) -> JSONResponse:
        started = time.monotonic()
        declared = request.headers.get("content-length", "")
        if declared.isdigit() and int(declared) > MAX_BODY_BYTES:
            return _error(413, "langid_request_too_large")
        body = bytearray()
        async for chunk in request.stream():
            body += chunk
            if len(body) > MAX_BODY_BYTES:
                return _error(413, "langid_request_too_large")
        try:
            payload = LangidRequest.model_validate_json(bytes(body))
        except (ValidationError, ValueError):
            return _error(422, "invalid_langid_request")
        if not service.available():
            return _error(503, "langid_unavailable")
        try:
            language, confidence = await run_in_threadpool(service.identify, payload.text, list(payload.candidates))
        except LangidUnavailable as failure:
            logger.warning("[Langid] unavailable", extra={"reason": str(failure)})
            return _error(503, "langid_unavailable")
        result = LangidResponse(language=language, confidence=confidence, model=MODEL_NAME)
        logger.info(
            "[Langid] identified",
            extra={"answered": language is not None, "latency_ms": round((time.monotonic() - started) * 1000, 2)},
        )
        return JSONResponse(content=result.model_dump(mode="json"))

    return router
