import sys
import types

import pytest

from rag_eval.finetune import evaluate
from rag_eval.finetune.config import load_finetune_config


class _Recorder:
    def __init__(self):
        self.hub_devices = []
        self.finetuned_devices = []


@pytest.fixture
def rec(monkeypatch):
    r = _Recorder()

    def fake_hub(spec, device):
        r.hub_devices.append(device)
        return object()

    class FakeSTEncoder:
        def __init__(self, model, *, query_prompt="", document_prompt="", batch_size=32, device="cpu"):
            r.finetuned_devices.append(device)

    def fake_zero_shot(bundle_dir, *, encoder_factory, profile, config):
        for spec in config.base_models:
            encoder_factory(spec)
        return evaluate.EvaluateResult(0)

    def fake_evaluate(bundle_dir, **kwargs):
        return evaluate.EvaluateResult(0)

    monkeypatch.setattr(evaluate, "_load_hub_encoder", fake_hub)
    monkeypatch.setattr(evaluate, "SentenceTransformerEncoder", FakeSTEncoder)
    monkeypatch.setattr(evaluate, "run_zero_shot", fake_zero_shot)
    monkeypatch.setattr(evaluate, "run_evaluate", fake_evaluate)
    return r


def _host(monkeypatch, device):
    monkeypatch.setattr(evaluate, "detect_device", lambda: (device, False))


def test_device_reaches_hub_load_in_zero_shot(tmp_path, monkeypatch, rec):
    _host(monkeypatch, "cuda")
    code = evaluate.main(["--bundle", str(tmp_path), "--zero-shot", "--device", "cuda"], config=load_finetune_config())
    assert code == 0
    assert rec.hub_devices and set(rec.hub_devices) == {"cuda"}


def test_device_reaches_finetuned_and_base_encoders(tmp_path, monkeypatch, rec):
    _host(monkeypatch, "cuda")
    model_dir = tmp_path / "model"
    model_dir.mkdir()
    code = evaluate.main(
        ["--bundle", str(tmp_path), "--finetuned", str(model_dir), "--device", "cuda"], config=load_finetune_config()
    )
    assert code == 0
    assert rec.finetuned_devices == ["cuda"]
    assert rec.hub_devices == ["cuda"]


@pytest.mark.parametrize("detected", ["cpu", "cuda", "mps"])
def test_default_device_is_detected_like_train(tmp_path, monkeypatch, rec, detected):
    _host(monkeypatch, detected)
    model_dir = tmp_path / "model"
    model_dir.mkdir()
    assert evaluate.main(["--bundle", str(tmp_path), "--zero-shot"], config=load_finetune_config()) == 0
    assert set(rec.hub_devices) == {detected}
    assert evaluate.main(["--bundle", str(tmp_path), "--finetuned", str(model_dir)], config=load_finetune_config()) == 0
    assert rec.finetuned_devices == [detected]


def test_explicit_cpu_on_a_cuda_host(tmp_path, monkeypatch, rec):
    _host(monkeypatch, "cuda")
    assert evaluate.main(["--bundle", str(tmp_path), "--zero-shot", "--device", "cpu"], config=load_finetune_config()) == 0
    assert set(rec.hub_devices) == {"cpu"}


@pytest.mark.parametrize("requested", ["cuda", "mps"])
def test_unavailable_accelerator_is_refused(tmp_path, monkeypatch, rec, capsys, requested):
    _host(monkeypatch, "cpu")
    code = evaluate.main(["--bundle", str(tmp_path), "--zero-shot", "--device", requested], config=load_finetune_config())
    assert code == 2
    assert f"device_unavailable: {requested}" in capsys.readouterr().err
    assert rec.hub_devices == []


def test_unknown_device_is_a_usage_error(tmp_path, monkeypatch, rec):
    _host(monkeypatch, "cpu")
    assert evaluate.main(["--bundle", str(tmp_path), "--zero-shot", "--device", "tpu"], config=load_finetune_config()) == 2


def test_load_hub_encoder_passes_device_to_sentence_transformer(monkeypatch):
    seen = {}

    class FakeST:
        def __init__(self, model_id, *, revision=None, device=None):
            seen.update(model_id=model_id, revision=revision, device=device)

    monkeypatch.setitem(sys.modules, "sentence_transformers", types.SimpleNamespace(SentenceTransformer=FakeST))
    spec = load_finetune_config().base_models[0]
    encoder = evaluate._load_hub_encoder(spec, "cuda")
    assert seen == {"model_id": spec.id, "revision": spec.revision, "device": "cuda"}
    assert encoder.device == "cuda"
