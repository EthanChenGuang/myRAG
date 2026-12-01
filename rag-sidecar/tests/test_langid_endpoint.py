"""POST /v1/langid (Phase 6.2 D-17, D-18): auth, candidate constraint, schema caps, 503 when unavailable."""

import hashlib
import logging
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from rag_sidecar.contracts import LangidResponse
from rag_sidecar.contracts.languages import LANGUAGE_CODES
from rag_sidecar.langid import bake as bake_module
from rag_sidecar.langid.service import LABEL_PREFIX, MODEL_NAME, LangidService, LangidUnavailable, choose_candidate
from rag_sidecar.main import create_app
from rag_sidecar.settings import SidecarSettings

SECRET = "l" * 48
HEADER = {"x-sidecar-secret": SECRET}
TEXT = "a short question about part alpha"
PINNED_SHA256 = "8f3472cfe8738a7b6099e8e999c3cbfae0dcd15696aac7d7738a8039db603e83"
DOCKERFILE = Path(__file__).resolve().parent.parent / "Dockerfile"

assert len(LANGUAGE_CODES) >= 3, "the registry ships at least three languages"
FIRST, SECOND, THIRD = LANGUAGE_CODES[:3]


def _label(code: str) -> str:
    return f"{LABEL_PREFIX}{code}"


class _FakePredictor:
    def __init__(self, predictions):
        self.predictions = predictions
        self.calls: list[str] = []

    def __call__(self, text):
        self.calls.append(text)
        return self.predictions


def _settings(secret: str | None = SECRET, **overrides) -> SidecarSettings:
    return SidecarSettings(secret=SecretStr(secret) if secret is not None else None, **overrides)


def _client(service: LangidService | None = None, settings: SidecarSettings | None = None) -> TestClient:
    app = create_app(
        settings if settings is not None else _settings(),
        scorers={},
        langid_service=service if service is not None else LangidService(None),
    )
    return TestClient(app)


def _post(client: TestClient, body: dict, headers: dict | None = HEADER):
    return client.post("/v1/langid", json=body, headers=headers or {})


def test_missing_or_wrong_secret_is_401():
    client = _client(LangidService(None, predictor=_FakePredictor([(_label(FIRST), 0.9)])))
    body = {"text": TEXT, "candidates": [FIRST]}
    assert _post(client, body, headers=None).status_code == 401
    assert _post(client, body, headers={"x-sidecar-secret": "x" * 48}).status_code == 401


def test_unset_secret_fails_closed():
    predictor = _FakePredictor([(_label(FIRST), 0.9)])
    client = _client(LangidService(None, predictor=predictor), settings=_settings(secret=None))
    response = _post(client, {"text": TEXT, "candidates": [FIRST]})
    assert response.status_code == 503
    assert predictor.calls == []


def test_best_label_among_candidates_wins_and_outside_top_label_is_skipped():
    predictor = _FakePredictor([("__label__xx", 0.95), (_label(SECOND), 0.03), (_label(FIRST), 0.01)])
    client = _client(LangidService(None, predictor=predictor))
    response = _post(client, {"text": TEXT, "candidates": [FIRST, SECOND]})
    assert response.status_code == 200
    body = LangidResponse.model_validate(response.json())
    assert body.language == SECOND
    assert body.confidence == pytest.approx(0.03)
    assert body.model == MODEL_NAME


def test_label_outside_candidates_only_yields_null():
    predictor = _FakePredictor([(_label(THIRD), 0.99)])
    client = _client(LangidService(None, predictor=predictor))
    response = _post(client, {"text": TEXT, "candidates": [FIRST, SECOND]})
    assert response.status_code == 200
    body = LangidResponse.model_validate(response.json())
    assert body.language is None
    assert body.confidence == 0.0


def test_newlines_are_flattened_before_prediction():
    predictor = _FakePredictor([(_label(FIRST), 0.8)])
    client = _client(LangidService(None, predictor=predictor))
    _post(client, {"text": "one\ntwo\r\nthree", "candidates": [FIRST]})
    assert predictor.calls == ["one two three"]


def test_text_above_the_cap_is_rejected_by_the_schema():
    predictor = _FakePredictor([(_label(FIRST), 0.9)])
    client = _client(LangidService(None, predictor=predictor))
    response = _post(client, {"text": "a" * 1001, "candidates": [FIRST]})
    assert response.status_code == 422
    assert response.json() == {"error": "invalid_langid_request"}
    assert predictor.calls == []


def test_unknown_candidate_is_rejected_by_the_schema():
    client = _client(LangidService(None, predictor=_FakePredictor([])))
    assert _post(client, {"text": TEXT, "candidates": ["not-a-code"]}).status_code == 422


def test_without_model_file_answers_503_and_other_endpoints_are_unaffected(tmp_path):
    client = _client(LangidService(str(tmp_path / "missing.ftz")))
    response = _post(client, {"text": TEXT, "candidates": [FIRST]})
    assert response.status_code == 503
    assert response.json() == {"error": "langid_unavailable"}
    assert client.get("/v1/info", headers=HEADER).status_code == 200
    assert client.get("/health").status_code == 200


def test_without_the_extra_answers_503(tmp_path):
    model = tmp_path / "lid.176.ftz"
    model.write_bytes(b"fake")

    def loader(_path):
        raise LangidUnavailable("langid_extra_missing")

    client = _client(LangidService(str(model), loader=loader))
    first = _post(client, {"text": TEXT, "candidates": [FIRST]})
    second = _post(client, {"text": TEXT, "candidates": [FIRST]})
    assert first.status_code == second.status_code == 503
    assert second.json() == {"error": "langid_unavailable"}


def test_predictor_failure_answers_503():
    def broken(_text):
        raise RuntimeError("boom")

    client = _client(LangidService(None, predictor=broken))
    assert _post(client, {"text": TEXT, "candidates": [FIRST]}).status_code == 503


def test_default_settings_leave_the_endpoint_unavailable(monkeypatch):
    monkeypatch.delenv("LANGID_MODEL_PATH", raising=False)
    app = create_app(_settings(), scorers={})
    response = TestClient(app).post("/v1/langid", json={"text": TEXT, "candidates": [FIRST]}, headers=HEADER)
    assert response.status_code == 503


def test_the_text_is_never_logged(caplog):
    secret_text = "unique-marker-text-zq"
    client = _client(LangidService(None, predictor=_FakePredictor([(_label(FIRST), 0.9)])))
    with caplog.at_level(logging.DEBUG):
        _post(client, {"text": secret_text, "candidates": [FIRST]})
    for record in caplog.records:
        assert secret_text not in record.getMessage()
        assert secret_text not in repr(record.__dict__)


def test_choose_candidate_clamps_scores():
    assert choose_candidate([(_label(FIRST), 1.0002)], [FIRST]) == (FIRST, 1.0)


def test_dockerfile_pins_the_model_digest_once():
    text = DOCKERFILE.read_text(encoding="utf-8")
    assert text.count(PINNED_SHA256) == 1
    assert "AS langid" in text
    assert "rag_sidecar.langid.bake" in text
    assert text.rstrip().splitlines()[-1].startswith("CMD")
    last_stage = [line for line in text.splitlines() if line.startswith("FROM ")][-1]
    assert last_stage.endswith("AS runtime")


def test_bake_accepts_the_pinned_digest(tmp_path):
    payload = b"fake model bytes"
    digest = hashlib.sha256(payload).hexdigest()

    def fetch(_url, dest):
        dest.write_bytes(payload)

    out = bake_module.bake(tmp_path / "m" / "lid.176.ftz", digest, fetch=fetch)
    assert out.read_bytes() == payload
    assert not (tmp_path / "m" / "lid.176.ftz.part").exists()


def test_bake_fails_on_a_digest_mismatch(tmp_path):
    def fetch(_url, dest):
        dest.write_bytes(b"tampered")

    with pytest.raises(bake_module.BakeError):
        bake_module.bake(tmp_path / "lid.176.ftz", PINNED_SHA256, fetch=fetch)
    assert not (tmp_path / "lid.176.ftz").exists()
    assert not (tmp_path / "lid.176.ftz.part").exists()


def test_bake_rejects_a_malformed_digest(tmp_path):
    with pytest.raises(bake_module.BakeError):
        bake_module.bake(tmp_path / "lid.176.ftz", "abc", fetch=lambda *_: None)
