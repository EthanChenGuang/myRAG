"""PYR-02 (D-10, D-11, owner choice body-hash at plan 08-07): verifies the signed tenant token of a Python retrieval.

The twin of verifyRetrieveToken in src/lib/rag/tenant/retrieve-token.ts; both run tests/fixtures/python-parity/retrieve-token.json.
The tenant key (`tk`), the access mode and keys (`am`, `ak`) and the profile (`pf`) of a retrieval come from the returned claims
and from nowhere else. Text is measured and encoded as JavaScript does: lengths in UTF-16 code units, JSON numbers as doubles.
Nothing here logs, and an error carries its reason code only.
"""

from __future__ import annotations

import base64
import binascii
import hashlib
import hmac
import json
import math
import re

from pydantic import ValidationError

from rag_sidecar.contracts.retrieve import RetrieveTenantToken

__all__ = [
    "MAX_RETRIEVE_TOKEN_LENGTH",
    "MIN_RETRIEVE_SECRET_LENGTH",
    "RETRIEVE_TOKEN_AUDIENCE",
    "RETRIEVE_TOKEN_TTL_SECONDS",
    "RetrieveTokenError",
    "verify_retrieve_token",
]

RETRIEVE_TOKEN_AUDIENCE = "rag-retrieve"
MIN_RETRIEVE_SECRET_LENGTH = 32
RETRIEVE_TOKEN_TTL_SECONDS = 60
MAX_RETRIEVE_TOKEN_LENGTH = 16384
CLOCK_SKEW_SECONDS = 30

_BASE64URL = re.compile(r"[A-Za-z0-9_-]+")
_SURROGATE = re.compile("[\ud800-\udfff]")


class RetrieveTokenError(Exception):
    """A refused token: `reason` is one of the shared reason codes, `status` 503 for an unusable secret and 401 otherwise."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason
        self.status = 503 if reason == "secret_not_configured" else 401


def _utf16_length(text: str) -> int:
    return len(text.encode("utf-16-le", "surrogatepass")) // 2


def _js_text(text: str) -> str | None:
    """The text as JavaScript holds it (a surrogate pair is one character); None while a lone surrogate remains."""
    joined = text.encode("utf-16-le", "surrogatepass").decode("utf-16-le", "surrogatepass")
    return None if _SURROGATE.search(joined) else joined


def _js_number(literal: str) -> int | float:
    """A JSON number as JSON.parse reads it: a double, kept as int when it is a finite whole number."""
    value = float(literal)
    return int(value) if math.isfinite(value) and value.is_integer() else value


def _no_constant(_name: str) -> object:
    raise ValueError("not JSON")


def _secret_key(secret: object) -> bytes:
    if not isinstance(secret, str) or _utf16_length(secret) < MIN_RETRIEVE_SECRET_LENGTH:
        raise RetrieveTokenError("secret_not_configured")
    text = _js_text(secret)
    if text is None:
        raise RetrieveTokenError("secret_not_configured")
    return text.encode("utf-8")


def _claims_object(part0: str) -> object:
    try:
        raw = base64.urlsafe_b64decode(part0 + "=" * (-len(part0) % 4))
    except (binascii.Error, ValueError):
        raise RetrieveTokenError("malformed") from None
    if base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii") != part0:
        raise RetrieveTokenError("malformed")
    try:
        return json.loads(raw.decode("utf-8"), parse_int=_js_number, parse_float=_js_number, parse_constant=_no_constant)
    except (ValueError, RecursionError):
        raise RetrieveTokenError("malformed") from None


def verify_retrieve_token(token: str, *, secret: str, now: int, payload: str) -> RetrieveTenantToken:
    """Return the validated claims or raise RetrieveTokenError; `now` is epoch seconds.

    Order: usable secret, string and length, two non-empty base64url parts, signature (constant time, on the received text, before
    any JSON is parsed), typed `v` and `aud`, version, audience, the claims model, lifetime (0 < exp - iat <= 60, `malformed`),
    expiry, issued-in-future, payload hash.
    """
    key = _secret_key(secret)
    if not isinstance(token, str) or token == "":
        raise RetrieveTokenError("malformed")
    if _utf16_length(token) > MAX_RETRIEVE_TOKEN_LENGTH:
        raise RetrieveTokenError("too_long")
    parts = token.split(".")
    if len(parts) != 2:
        raise RetrieveTokenError("malformed")
    part0, signature = parts
    if _BASE64URL.fullmatch(part0) is None or _BASE64URL.fullmatch(signature) is None:
        raise RetrieveTokenError("malformed")

    expected = base64.urlsafe_b64encode(hmac.new(key, part0.encode("ascii"), hashlib.sha256).digest()).rstrip(b"=")
    if not hmac.compare_digest(signature.encode("ascii"), expected):
        raise RetrieveTokenError("bad_signature")

    parsed = _claims_object(part0)
    if not isinstance(parsed, dict):
        raise RetrieveTokenError("malformed")
    version = parsed.get("v")
    audience = parsed.get("aud")
    if type(version) not in (int, float) or not isinstance(audience, str):
        raise RetrieveTokenError("malformed")
    if version != 1:
        raise RetrieveTokenError("bad_version")
    if audience != RETRIEVE_TOKEN_AUDIENCE:
        raise RetrieveTokenError("bad_audience")
    try:
        claims = RetrieveTenantToken.model_validate(parsed, strict=True)
    except ValidationError:
        raise RetrieveTokenError("malformed") from None
    # WR-01: the verifier holds the 60-second lifetime itself, so a token minted with a distant exp (or exp in milliseconds) is refused.
    if claims.exp <= claims.iat or claims.exp - claims.iat > RETRIEVE_TOKEN_TTL_SECONDS:
        raise RetrieveTokenError("malformed")

    now_seconds = math.floor(now)
    if claims.exp <= now_seconds:
        raise RetrieveTokenError("expired")
    if claims.iat > now_seconds + CLOCK_SKEW_SECONDS:
        raise RetrieveTokenError("issued_in_future")

    text = _js_text(payload) if isinstance(payload, str) else None
    if text is None or not hmac.compare_digest(hashlib.sha256(text.encode("utf-8")).hexdigest(), claims.bh):
        raise RetrieveTokenError("payload_mismatch")
    return claims
