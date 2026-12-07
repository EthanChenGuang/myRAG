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


# --- Task 2: the manifest validity fields, ImportValidity and the snapshot field (D-38, CAP-04)

from rag_sidecar.contracts.parse_eval import BackfillManifestEntry, ImportValidity  # noqa: E402
from rag_sidecar.contracts.queue import JobSettingsSnapshot  # noqa: E402

PLAIN_ROW = {"source_key": "kb/doc-1", "path": "/data/doc-1.pdf"}
VALIDITY = {"effective_from": "2024-01-01", "effective_to": "2024-12-31", "version_label": "edition two"}


def test_manifest_entry_without_validity_dumps_as_today() -> None:
    assert BackfillManifestEntry.model_validate(PLAIN_ROW).model_dump(mode="json") == {
        "source_key": "kb/doc-1",
        "path": "/data/doc-1.pdf",
        "url": None,
        "doc_type": None,
    }


def test_manifest_entry_with_validity_validates() -> None:
    dumped = BackfillManifestEntry.model_validate({**PLAIN_ROW, **VALIDITY}).model_dump(mode="json")
    assert {key: dumped[key] for key in VALIDITY} == VALIDITY


@pytest.mark.parametrize(
    "update",
    [
        {"effective_from": "2024-12-31", "effective_to": "2024-01-01"},
        {"version_label": "x" * 41},
        {"version_label": "   "},
        {"version_label": ""},
        {"version_label": "edition\ttwo"},
        {"version_label": "edition\u0007two"},
        {"effective_from": "2024-02-30"},
        {"effective_to": "31/12/2024"},
    ],
)
def test_manifest_entry_validity_limits(update: dict) -> None:
    with pytest.raises(ValidationError):
        BackfillManifestEntry.model_validate({**PLAIN_ROW, **update})


def test_manifest_entry_label_of_forty_characters_and_same_day_window_are_accepted() -> None:
    BackfillManifestEntry.model_validate({**PLAIN_ROW, "version_label": "x" * 40})
    BackfillManifestEntry.model_validate({**PLAIN_ROW, "effective_from": "2024-06-01", "effective_to": "2024-06-01"})


def test_import_validity_needs_one_field_and_follows_the_same_rules() -> None:
    with pytest.raises(ValidationError):
        ImportValidity()
    with pytest.raises(ValidationError):
        ImportValidity.model_validate({"effective_from": "2024-12-31", "effective_to": "2024-01-01"})
    with pytest.raises(ValidationError):
        ImportValidity.model_validate({"version_label": "x" * 41})
    with pytest.raises(ValidationError):
        ImportValidity.model_validate({"version_label": " "})
    with pytest.raises(ValidationError):
        ImportValidity.model_validate({"version_label": "edition\ntwo"})
    assert ImportValidity.model_validate({"version_label": "edition two"}).model_dump(mode="json") == {
        "version_label": "edition two"
    }
    assert ImportValidity.model_validate(VALIDITY).model_dump(mode="json") == VALIDITY


def test_snapshot_without_import_validity_dumps_without_the_key() -> None:
    snapshot = JobSettingsSnapshot.model_validate(_sample("JobSettingsSnapshot"))
    assert "import_validity" not in snapshot.model_dump(mode="json")
    assert "import_validity" not in _sample("JobSettingsSnapshot")


def test_snapshot_with_import_validity_round_trips() -> None:
    payload = {**_sample("JobSettingsSnapshot"), "import_validity": VALIDITY}
    snapshot = JobSettingsSnapshot.model_validate(payload)
    dumped = snapshot.model_dump(mode="json")
    assert dumped["import_validity"] == VALIDITY
    assert JobSettingsSnapshot.model_validate(dumped) == snapshot


def test_snapshot_import_validity_schema_is_optional_without_default() -> None:
    schema = JobSettingsSnapshot.model_json_schema(mode="validation")
    assert "import_validity" not in schema.get("required", [])
    field = schema["properties"]["import_validity"]
    assert "default" not in field
    assert "anyOf" not in field
    assert field.get("$ref", "").endswith("/ImportValidity")
