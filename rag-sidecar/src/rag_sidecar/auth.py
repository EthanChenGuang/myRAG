import hashlib
import hmac
import logging

from starlette.types import ASGIApp, Receive, Scope, Send

from rag_sidecar.contracts import SidecarError
from rag_sidecar.settings import Credential, SidecarSettings

PROBE_PATHS = frozenset({"/health", "/ready"})
SECRET_HEADER = b"x-sidecar-secret"
CREDENTIAL_SCOPE_KEY = "rag_sidecar.credential"

logger = logging.getLogger("rag_sidecar.auth")


def log_credential_summary(settings: SidecarSettings) -> None:
    if not settings.site_secrets_present:
        return
    labels = ",".join(credential.label for credential in settings.credentials()) or "none"
    problems = settings.credential_problems()
    parts = [f"accepted={labels}"]
    if problems:
        parts.append("invalid=" + ",".join(f"{name}:{code}" for name, code in problems))
    if settings.shared_cache_conflict:
        parts.append("refused=shared_cache_not_isolated")
    level = logging.WARNING if problems or settings.shared_cache_conflict else logging.INFO
    logger.log(level, "[Sidecar Auth] credentials %s", " ".join(parts))


def _digest(value: bytes) -> bytes:
    return hashlib.sha256(value).digest()


class SharedSecretMiddleware:
    def __init__(self, app: ASGIApp, settings: SidecarSettings) -> None:
        self.app = app
        self._credentials: tuple[Credential, ...] = settings.credentials()
        self._configured = len(self._credentials) > 0

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        scope_type = scope["type"]
        if scope_type == "lifespan":
            await self.app(scope, receive, send)
            return
        if scope_type == "http" and scope["path"] in PROBE_PATHS:
            await self.app(scope, receive, send)
            return
        if scope_type != "http":
            await self._reject_non_http(scope_type, receive, send)
            return

        if not self._configured:
            await self._respond(send, 503, "sidecar secret not configured")
            return

        provided = self._header_value(scope)
        matched = self._match(_digest(provided if provided is not None else b""))
        if provided is None or matched is None:
            await self._respond(send, 401, "unauthorized")
            return

        scope[CREDENTIAL_SCOPE_KEY] = matched
        await self.app(scope, receive, send)

    def _match(self, presented: bytes) -> Credential | None:
        matched: Credential | None = None
        for credential in self._credentials:
            if hmac.compare_digest(presented, credential.digest):
                matched = credential
        return matched

    @staticmethod
    def _header_value(scope: Scope) -> bytes | None:
        for name, value in scope["headers"]:
            if name == SECRET_HEADER:
                return value
        return None

    @staticmethod
    async def _reject_non_http(scope_type: str, receive: Receive, send: Send) -> None:
        if scope_type == "websocket":
            await receive()
            await send({"type": "websocket.close", "code": 1008})

    @staticmethod
    async def _respond(send: Send, status: int, message: str) -> None:
        body = SidecarError(error=message).model_dump_json().encode("utf-8")
        await send(
            {
                "type": "http.response.start",
                "status": status,
                "headers": [
                    (b"content-type", b"application/json"),
                    (b"content-length", str(len(body)).encode("ascii")),
                ],
            }
        )
        await send({"type": "http.response.body", "body": body})
