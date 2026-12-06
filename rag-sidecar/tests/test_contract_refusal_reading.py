"""Quick 261206-f2r: refusal reading fields on reports, items and baselines."""

import copy

import pytest
from pydantic import ValidationError

from rag_sidecar.contracts.baseline import Baseline
from rag_sidecar.contracts.report import EvalReport, ItemResult
from rag_sidecar.contracts.samples import build_samples

SAMPLES = build_samples()["samples"]


def _report_payload():
    return copy.deepcopy(SAMPLES["EvalReport"])


def _item_payload():
    payload = _report_payload()
    assert payload["items"], "EvalReport sample must hold an item"
    return copy.deepcopy(payload["items"][0])


def test_item_label_only_absent_at_default():
    item = ItemResult.model_validate(_item_payload())
    assert item.label_only is None
    assert "label_only" not in item.model_dump(mode="json")


@pytest.mark.parametrize("value", ["refused", "answered"])
def test_item_label_only_round_trips(value):
    item = ItemResult.model_validate({**_item_payload(), "label_only": value})
    dumped = item.model_dump(mode="json")
    assert dumped["label_only"] == value
    assert ItemResult.model_validate(dumped).label_only == value


def test_item_label_only_rejects_unknown_value():
    with pytest.raises(ValidationError):
        ItemResult.model_validate({**_item_payload(), "label_only": "sentinel"})


@pytest.mark.parametrize("model,payload", [(EvalReport, "report"), (Baseline, "baseline")])
def test_refusal_reading_absent_at_default(model, payload):
    data = _report_payload() if payload == "report" else copy.deepcopy(SAMPLES["Baseline"])
    data.pop("refusal_reading", None)
    parsed = model.model_validate(data)
    assert parsed.refusal_reading == "o1"
    assert "refusal_reading" not in parsed.model_dump(mode="json")


@pytest.mark.parametrize("model,payload", [(EvalReport, "report"), (Baseline, "baseline")])
def test_refusal_reading_round_trips(model, payload):
    data = _report_payload() if payload == "report" else copy.deepcopy(SAMPLES["Baseline"])
    parsed = model.model_validate({**data, "refusal_reading": "label_only_v1"})
    dumped = parsed.model_dump(mode="json")
    assert dumped["refusal_reading"] == "label_only_v1"
    assert model.model_validate(dumped).refusal_reading == "label_only_v1"
    explicit = model.model_validate({**data, "refusal_reading": "o1"})
    assert "refusal_reading" not in explicit.model_dump(mode="json")


@pytest.mark.parametrize("model,payload", [(EvalReport, "report"), (Baseline, "baseline")])
def test_refusal_reading_rejects_unknown_value(model, payload):
    data = _report_payload() if payload == "report" else copy.deepcopy(SAMPLES["Baseline"])
    with pytest.raises(ValidationError):
        model.model_validate({**data, "refusal_reading": "label_only_v2"})
