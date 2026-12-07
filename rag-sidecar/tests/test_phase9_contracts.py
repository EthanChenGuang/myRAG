"""Phase 9 contracts (plan 09-03): as_of, the import validity fields, the tenant reference file and the trace reference block."""

import pytest
from pydantic import ValidationError

from rag_sidecar.contracts.eval_run import RagRunRequest
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.retrieval import RetrievalFilters
from rag_sidecar.contracts.samples import build_samples


def _sample(name: str) -> dict:
    return dict(build_samples()["samples"][name])


# --- Task 1: RetrievalFilters.as_of (D-36, D-35)


def test_retrieval_filters_accept_as_of() -> None:
    filters = RetrievalFilters.model_validate({"as_of": "2025-06-30"})
    assert filters.model_dump(mode="json")["as_of"] == "2025-06-30"


def test_retrieval_filters_without_as_of_dump_without_the_key() -> None:
    assert "as_of" not in RetrievalFilters().model_dump(mode="json")
    assert "as_of" not in RetrievalFilters(sources=["manual"]).model_dump(mode="json")


@pytest.mark.parametrize("versions", ["all", "current", {"from": "2024-01-01", "to": "2024-12-31"}])
def test_as_of_with_versions_is_refused(versions: object) -> None:
    with pytest.raises(ValidationError) as caught:
        RetrievalFilters.model_validate({"as_of": "2025-06-30", "versions": versions})
    message = str(caught.value)
    assert "as_of" in message and "versions" in message


@pytest.mark.parametrize("value", ["2025-02-30", "30/06/2025", "2025-6-30", "tomorrow"])
def test_as_of_must_be_a_calendar_date(value: str) -> None:
    with pytest.raises(ValidationError):
        RetrievalFilters.model_validate({"as_of": value})


def test_as_of_json_schema_is_optional_without_default() -> None:
    schema = RetrievalFilters.model_json_schema(mode="validation")
    assert "as_of" not in schema.get("required", [])
    field = schema["properties"]["as_of"]
    assert "default" not in field
    assert field.get("type") == "string" and field.get("format") == "date"


def test_golden_item_and_run_request_carry_as_of() -> None:
    item = _sample("GoldenItem")
    item["retrieval_filters"] = {"as_of": "2025-06-30"}
    validated = GoldenItem.model_validate(item)
    assert validated.retrieval_filters is not None
    assert validated.model_dump(mode="json")["retrieval_filters"]["as_of"] == "2025-06-30"

    request = RagRunRequest.model_validate(
        {"query": "What does the neutral probe say?", "options": {"retrieval_filters": {"as_of": "2025-06-30"}}}
    )
    assert request.options.retrieval_filters is not None
    assert str(request.options.retrieval_filters.as_of) == "2025-06-30"


def test_as_of_variant_sample_is_present() -> None:
    variant = build_samples()["variants"]["RetrievalFilters:as_of"]
    assert variant["model"] == "RetrievalFilters"
    assert variant["value"]["as_of"] == "2025-06-30"
