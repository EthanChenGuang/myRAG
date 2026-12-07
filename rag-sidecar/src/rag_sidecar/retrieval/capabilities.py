"""The Python runtime's capability declaration (PYR-04, plan 08-24, D-35).

config/rag/python-runtime-capabilities.json is the one declaration; the sidecar ships a byte-equal copy. The app sends its copy's
version in the header `x-rag-capability-version` on every retrieve request; a missing or different version is answered 409
`capability_mismatch` before the token is verified or the body is read. GET /v1/retrieve/capabilities (behind the shared secret, like
every /v1 route) returns the version and the supported feature codes.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from rag_sidecar.config_files import resolve_config_file

CAPABILITIES_FILE = "python-runtime-capabilities.json"
CAPABILITY_VERSION_HEADER = "x-rag-capability-version"
CAPABILITIES_PATH = "/retrieve/capabilities"


class CapabilityEntry(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    code: str = Field(pattern=r"^[a-z][a-z0-9_]*$")
    description: str = Field(min_length=1)


class RuntimeCapabilities(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    version: int = Field(ge=1, strict=True)
    supported: tuple[CapabilityEntry, ...] = Field(min_length=1)
    unsupported: tuple[CapabilityEntry, ...] = Field(min_length=1)

    def supported_codes(self) -> list[str]:
        return [entry.code for entry in self.supported]


def default_capabilities_path() -> Path:
    return resolve_config_file(CAPABILITIES_FILE)


def load_capabilities(path: Path | None = None) -> RuntimeCapabilities:
    raw = json.loads((path or default_capabilities_path()).read_text(encoding="utf-8"))
    capabilities = RuntimeCapabilities.model_validate(raw)
    codes = [
        entry.code for entry in (*capabilities.supported, *capabilities.unsupported)
    ]
    if len(set(codes)) != len(codes):
        raise ValueError("a capability code is listed twice")
    return capabilities


@lru_cache(maxsize=1)
def runtime_capabilities() -> RuntimeCapabilities:
    return load_capabilities()


def capability_mismatch(request: Request, version: int) -> JSONResponse | None:
    """409 when the request's header is missing or names another version; reads headers only, never the body."""
    if request.headers.get(CAPABILITY_VERSION_HEADER, "").strip() != str(version):
        return JSONResponse(status_code=409, content={"error": "capability_mismatch"})
    return None


def build_capabilities_route(
    router: APIRouter, capabilities: RuntimeCapabilities
) -> None:
    """Mounts GET /retrieve/capabilities on the retrieve router."""

    @router.get(CAPABILITIES_PATH)
    async def retrieve_capabilities() -> JSONResponse:
        return JSONResponse(
            status_code=200,
            content={
                "version": capabilities.version,
                "supported": capabilities.supported_codes(),
            },
        )
