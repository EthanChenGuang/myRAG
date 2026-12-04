import asyncio
import contextlib
import os
import time
import uuid

import httpx
import pytest
from fastapi.testclient import TestClient

from rag_sidecar import auth as auth_module
from rag_sidecar.contracts import DoclingOptions, ParseJobRequest, SidecarError, SidecarReady
from rag_sidecar.main import create_app
from rag_sidecar.parse.converter import StubConverter
from rag_sidecar.settings import load_settings

HEADER = "x-sidecar-secret"
ALPHA = "a" * 48
BETA = "b" * 48
GAMMA = "c" * 48
DEFAULT = "k" * 48
WRONG = "x" * 48
PDF_BYTES = b"%PDF-1.4 stub"
WAIT_SECONDS = float(os.environ.get("PARSE_TEST_WAIT_SECONDS", "30"))


@pytest.fixture(autouse=True)
def clean_env(monkeypatch):
    for name in list(os.environ):
        if name.startswith("RAG_SIDECAR_SECRET"):
            monkeypatch.delenv(name, raising=False)
    for name in ("REDIS_URL", "RAG_INGEST_WORKER"):
        monkeypatch.delenv(name, raising=False)


@pytest.fixture
def make_client():
    stack = contextlib.ExitStack()

    def build(converter=None, **kwargs) -> TestClient:
        app = create_app(load_settings(), converter=converter if converter is not None else StubConverter(), **kwargs)
        return stack.enter_context(TestClient(app))

    yield build
    stack.close()


def site_env(monkeypatch, **sites):
    for suffix, value in sites.items():
        monkeypatch.setenv(f"RAG_SIDECAR_SECRET_{suffix}", value)


def make_request() -> str:
    return ParseJobRequest(
        profile_id="general@1",
        profile_version=1,
        docling=DoclingOptions(
            ocr=False,
            force_full_page_ocr=False,
            table_mode="fast",
            heading_hierarchy=True,
            generate_picture_images=False,
        ),
        ocr_languages=["en"],
        max_tokens=512,
        repeat_table_header=True,
    ).model_dump_json()


def post_job(client, secret):
    response = client.post(
        "/v1/parse/jobs",
        files={"file": ("report.pdf", PDF_BYTES, "application/pdf")},
        data={"request": make_request()},
        headers={HEADER: secret},
    )
    assert response.status_code == 202, response.text
    return response.json()["job_id"]


def wait_until(predicate, timeout: float = WAIT_SECONDS):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        value = predicate()
        if value:
            return value
        time.sleep(0.02)
    raise AssertionError("condition not met in time")


def poll(client, job_id, secret, wanted):
    def read():
        body = client.get(f"/v1/parse/jobs/{job_id}", headers={HEADER: secret}).json()
        return body if body.get("status") in wanted else None

    return wait_until(read)


def info(client, secret=None):
    return client.get("/v1/info", headers={HEADER: secret} if secret is not None else {})


def ready_reason(client):
    response = client.get("/ready")
    return response.status_code, SidecarReady.model_validate(response.json())


# Task 1: per-site credentials and job binding


def test_one_site_secret_alone_authenticates(monkeypatch, make_client):
    site_env(monkeypatch, ALPHA=ALPHA)
    client = make_client()

    status, body = ready_reason(client)
    assert status == 200 and body.status == "ready"
    assert info(client, ALPHA).status_code == 200
    missing = info(client)
    assert missing.status_code == 401
    assert SidecarError.model_validate(missing.json()).error == "unauthorized"
    assert info(client, WRONG).status_code == 401


def test_each_site_variable_is_one_more_credential(monkeypatch, make_client):
    site_env(monkeypatch, ALPHA=ALPHA, BETA=BETA, GAMMA=GAMMA)
    client = make_client()

    for value in (ALPHA, BETA, GAMMA):
        assert info(client, value).status_code == 200


def test_a_job_is_readable_only_with_the_credential_that_created_it(monkeypatch, make_client):
    site_env(monkeypatch, ALPHA=ALPHA, BETA=BETA)
    client = make_client(StubConverter(artifacts={"picture-1.png": b"png-bytes"}))
    job_id = post_job(client, ALPHA)
    assert poll(client, job_id, ALPHA, ("succeeded", "failed"))["status"] == "succeeded"

    foreign = client.get(f"/v1/parse/jobs/{job_id}", headers={HEADER: BETA})
    unknown = client.get(f"/v1/parse/jobs/{uuid.uuid4()}", headers={HEADER: BETA})
    assert foreign.status_code == 404
    assert foreign.json() == unknown.json()
    artifact = client.get(f"/v1/parse/jobs/{job_id}/artifacts/picture-1.png", headers={HEADER: BETA})
    assert artifact.status_code == 404
    assert SidecarError.model_validate(artifact.json()).error == "artifact_not_found"
    deleted = client.delete(f"/v1/parse/jobs/{job_id}", headers={HEADER: BETA})
    assert deleted.status_code == 404
    assert SidecarError.model_validate(deleted.json()).error == "job_not_found"

    assert client.get(f"/v1/parse/jobs/{job_id}", headers={HEADER: ALPHA}).json()["status"] == "succeeded"
    own_artifact = client.get(f"/v1/parse/jobs/{job_id}/artifacts/picture-1.png", headers={HEADER: ALPHA})
    assert own_artifact.status_code == 200 and own_artifact.content == b"png-bytes"
    assert client.delete(f"/v1/parse/jobs/{job_id}", headers={HEADER: ALPHA}).status_code == 204


def test_a_foreign_delete_neither_cancels_nor_removes_a_running_job(monkeypatch, make_client, tmp_path):
    gate = tmp_path / "gate"
    site_env(monkeypatch, ALPHA=ALPHA, BETA=BETA)
    client = make_client(StubConverter(gate_path=str(gate)))
    try:
        job_id = post_job(client, ALPHA)
        poll(client, job_id, ALPHA, ("running",))

        assert client.delete(f"/v1/parse/jobs/{job_id}", headers={HEADER: BETA}).status_code == 404
        assert client.get(f"/v1/parse/jobs/{job_id}", headers={HEADER: ALPHA}).json()["status"] == "running"
        gate.touch()
        assert poll(client, job_id, ALPHA, ("succeeded", "failed"))["status"] == "succeeded"
    finally:
        gate.touch()


def test_an_expired_job_reads_expired_only_for_its_creator(monkeypatch, make_client):
    site_env(monkeypatch, ALPHA=ALPHA, BETA=BETA)
    monkeypatch.setenv("RAG_SIDECAR_PARSE_TTL_SECONDS", "1")
    client = make_client()
    job_id = post_job(client, ALPHA)
    poll(client, job_id, ALPHA, ("succeeded",))
    poll(client, job_id, ALPHA, ("expired",))

    foreign = client.get(f"/v1/parse/jobs/{job_id}", headers={HEADER: BETA})
    assert foreign.status_code == 404
    assert SidecarError.model_validate(foreign.json()).error == "job_not_found"


def test_default_and_site_credentials_do_not_share_jobs(monkeypatch, make_client):
    monkeypatch.setenv("RAG_SIDECAR_SECRET", DEFAULT)
    site_env(monkeypatch, ALPHA=ALPHA)
    client = make_client()

    from_default = post_job(client, DEFAULT)
    from_alpha = post_job(client, ALPHA)
    poll(client, from_default, DEFAULT, ("succeeded",))
    poll(client, from_alpha, ALPHA, ("succeeded",))

    assert client.get(f"/v1/parse/jobs/{from_default}", headers={HEADER: ALPHA}).status_code == 404
    assert client.get(f"/v1/parse/jobs/{from_alpha}", headers={HEADER: DEFAULT}).status_code == 404


def test_every_credential_is_compared_with_no_early_exit(monkeypatch, make_client):
    monkeypatch.setenv("RAG_SIDECAR_SECRET", DEFAULT)
    site_env(monkeypatch, ALPHA=ALPHA, BETA=BETA)
    client = make_client()
    original = auth_module.hmac.compare_digest
    calls: list[int] = []

    def spy(a, b):
        calls.append(1)
        return original(a, b)

    monkeypatch.setattr(auth_module.hmac, "compare_digest", spy)
    for value in (DEFAULT, ALPHA, BETA, WRONG):
        calls.clear()
        info(client, value)
        assert len(calls) == 3, value[:1]


def test_a_value_shared_by_two_sites_is_never_accepted(monkeypatch, make_client):
    site_env(monkeypatch, ALPHA=ALPHA, BETA=ALPHA, GAMMA=GAMMA)
    client = make_client()

    assert info(client, ALPHA).status_code == 401
    assert info(client, GAMMA).status_code == 200


def test_twenty_concurrent_requests_are_judged_by_their_own_site_header(monkeypatch):
    site_env(monkeypatch, ALPHA=ALPHA, BETA=BETA)
    app = create_app(load_settings(), converter=StubConverter())
    choices = [(ALPHA, 200), (BETA, 200), (WRONG, 401)]
    plan = [choices[index % 3] for index in range(20)]

    async def run() -> list[int]:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://sidecar") as client:
            responses = await asyncio.gather(*(client.get("/v1/info", headers={HEADER: value}) for value, _ in plan))
        return [response.status_code for response in responses]

    assert asyncio.run(run()) == [expected for _, expected in plan]
