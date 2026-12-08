"""Plan 08-24 (PYR-04, D-35): the capability declaration's sidecar copy, the version route and the 409 on a version mismatch."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path

import httpx
import pytest
from test_retrieve_route import AUTH, envelope, mock_client, route_app, rows_handler

from rag_sidecar.config_files import config_dir_candidates
from rag_sidecar.retrieval.capabilities import (
    CAPABILITIES_FILE,
    CAPABILITY_VERSION_HEADER,
    load_capabilities,
    runtime_capabilities,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
REPO_COPY = REPO_ROOT / "config" / "rag" / CAPABILITIES_FILE
SIDECAR_COPY = REPO_ROOT / "rag-sidecar" / "config" / "rag" / CAPABILITIES_FILE


def test_the_sidecar_copy_is_byte_equal_to_the_repository_file():
    assert SIDECAR_COPY.read_bytes() == REPO_COPY.read_bytes()


def test_both_locations_resolve_and_validate():
    assert [directory / CAPABILITIES_FILE for directory in config_dir_candidates()] == [
        REPO_COPY,
        SIDECAR_COPY,
    ]
    assert (
        load_capabilities(SIDECAR_COPY)
        == load_capabilities(REPO_COPY)
        == runtime_capabilities()
    )
    assert runtime_capabilities().version >= 1


def test_a_code_listed_twice_is_refused(tmp_path: Path):
    raw = json.loads(REPO_COPY.read_text(encoding="utf-8"))
    raw["unsupported"].append(raw["supported"][0])
    bad = tmp_path / CAPABILITIES_FILE
    bad.write_text(json.dumps(raw), encoding="utf-8")
    with pytest.raises(ValueError):
        load_capabilities(bad)


def send(
    method: str, path: str, headers: dict[str, str], body: object | None = None
) -> httpx.Response:
    app = route_app(client=mock_client(rows_handler))

    async def run() -> httpx.Response:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://sidecar"
        ) as http:
            if method == "GET":
                return await http.get(path, headers=headers)
            return await http.post(path, json=body, headers=headers)

    return asyncio.run(run())


def test_the_capabilities_route_returns_the_version_and_the_supported_codes():
    response = send("GET", "/v1/retrieve/capabilities", AUTH)
    assert response.status_code == 200
    declared = runtime_capabilities()
    assert response.json() == {
        "version": declared.version,
        "supported": [entry.code for entry in declared.supported],
    }


@pytest.mark.parametrize("headers", [{}, {"x-sidecar-secret": "x" * 32}])
def test_the_capabilities_route_needs_the_shared_secret(headers: dict[str, str]):
    assert send("GET", "/v1/retrieve/capabilities", headers).status_code == 401


@pytest.mark.parametrize("version", [None, "", "0", "1.0", "999"])
def test_a_missing_or_different_version_is_409_before_the_token_and_the_body(
    version: str | None,
):
    headers = dict(AUTH)
    if version is not None:
        headers[CAPABILITY_VERSION_HEADER] = version
    # A body that is not even a RetrieveRequest: the 409 comes before it is read, so no 422 or 401.
    response = send("POST", "/v1/retrieve", headers, {"not": "a request"})
    assert response.status_code == 409
    assert response.json() == {"error": "capability_mismatch"}


def test_the_declared_version_reaches_the_core():
    headers = {**AUTH, CAPABILITY_VERSION_HEADER: str(runtime_capabilities().version)}
    response = send("POST", "/v1/retrieve", headers, envelope())
    assert response.status_code == 200
