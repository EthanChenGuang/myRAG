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


# --- Task 3: the tenant reference file (CAP-06, D-39, D-26) and the trace reference block (CAP-08, D-40)

from rag_sidecar.contracts.eval_run import RagTrace, TraceReference  # noqa: E402
from rag_sidecar.contracts.references import (  # noqa: E402
    ReferenceAlias,
    ReferencePattern,
    ReferenceRuleSet,
    TenantReferenceFile,
)

REFERENCE_PATTERN = r"(?<doc>[a-z]+-[a-z]+)\s+part\s+(?<part>\d+)(?:\s+item\s+(?<item>\d+))?"
RULE_SET = {
    "key_template": "{doc}/{part}/{item}",
    "document_key_attribute": "alpha_code",
    "reference_patterns": [{"name": "part item", "pattern": REFERENCE_PATTERN, "flags": "iu"}],
    "unit_patterns": [
        {"name": "part heading", "pattern": r"^part\s+(?<part>\d+)"},
        {"name": "item heading", "pattern": r"^item\s+(?<item>\d+)"},
    ],
}
ALIASES = [
    {"alias": "the ledger", "document_key": "alpha-ledger"},
    {"alias": "ledger one", "document_key": "alpha-ledger"},
]


def _rule_set(**update: object) -> dict:
    return {**RULE_SET, **update}


def _rejects_rule_set(**update: object) -> None:
    with pytest.raises(ValidationError):
        ReferenceRuleSet.model_validate(_rule_set(**update))


def test_empty_tenant_reference_file_validates() -> None:
    empty = TenantReferenceFile()
    assert empty.schema_version == 1
    assert empty.rule_set is None
    assert empty.aliases == []
    assert empty.model_dump(mode="json") == {"schema_version": 1, "aliases": []}


def test_full_tenant_reference_file_round_trips() -> None:
    full = TenantReferenceFile.model_validate({"schema_version": 1, "rule_set": RULE_SET, "aliases": ALIASES})
    dumped = full.model_dump(mode="json")
    assert TenantReferenceFile.model_validate(dumped) == full
    assert dumped["rule_set"]["unit_patterns"][0]["flags"] == "u"
    assert len(dumped["aliases"]) == 2


def test_no_reference_file_field_names_a_tenant() -> None:
    for model in (TenantReferenceFile, ReferenceRuleSet, ReferenceAlias, ReferencePattern):
        assert not [name for name in model.model_fields if "tenant" in name.lower()], model.__name__


@pytest.mark.parametrize(
    "template",
    [
        "{part}/{doc}/{item}",
        "part/{doc}/{part}",
        "{doc}",
        "{doc}/{l1}/{l2}/{l3}/{l4}/{l5}/{l6}/{l7}/{l8}/{l9}",
        "{doc}/{part}/{part}",
        "{doc}/{Part}",
        "{doc}/{1st}",
        "{doc}/{doc}",
        "{doc}/{part}/{" + "a" * 30 + "}",
        "{doc}/{part}}",
        "{doc}/{part}/{}",
        "",
    ],
)
def test_rule_set_refuses_a_malformed_template(template: str) -> None:
    _rejects_rule_set(key_template=template)


def test_rule_set_accepts_eight_levels_and_separators() -> None:
    template = "{doc}/{l1}-{l2}.{l3} {l4}:{l5}({l6}){l7}#{l8}"
    patterns = [{"name": "levels", "pattern": r"(?<l1>\d+)"}]
    ReferenceRuleSet.model_validate(_rule_set(key_template=template, reference_patterns=patterns,
                                              unit_patterns=[{"name": "one", "pattern": r"^(?<l1>\d+)"}]))


@pytest.mark.parametrize(
    "pattern",
    [
        r"(?<doc>\w+)\s+(?<other>\d+)",
        r"(?<doc>\w+)\s+\d+",
        r"part\s+\d+",
        r"(?<part>\d+)\s+\1",
        r"(?<part>\d+)\s+\k<part>",
        r"(?<part>\d+)" + "x" * 200,
    ],
)
def test_rule_set_refuses_a_bad_reference_pattern(pattern: str) -> None:
    _rejects_rule_set(reference_patterns=[{"name": "bad", "pattern": pattern}])


def test_reference_pattern_lookbehind_is_not_a_named_group() -> None:
    pattern = r"(?<=see\s)(?<part>\d+)(?<!x)"
    ReferenceRuleSet.model_validate(_rule_set(reference_patterns=[{"name": "look", "pattern": pattern}]))


def test_escaped_and_class_parens_are_not_named_groups() -> None:
    pattern = r"\(?<other>(?<part>\d+)[(?<x>]"
    ReferenceRuleSet.model_validate(_rule_set(reference_patterns=[{"name": "escaped", "pattern": pattern}]))


@pytest.mark.parametrize(
    "pattern",
    [
        r"part\s+(?<part>\d+)",
        r"^(?<part>\d+)\.(?<item>\d+)",
        r"^(?<doc>\w+)",
        r"^part\s+\d+",
        r"^(?<other>\d+)",
        r"^(?<part>\d+)\1",
    ],
)
def test_rule_set_refuses_a_bad_unit_pattern(pattern: str) -> None:
    _rejects_rule_set(unit_patterns=[{"name": "bad", "pattern": pattern}])


def test_rule_set_pattern_count_name_and_flag_limits() -> None:
    many = [{"name": f"p{index}", "pattern": r"(?<part>\d+)"} for index in range(21)]
    _rejects_rule_set(reference_patterns=many)
    _rejects_rule_set(unit_patterns=[{"name": f"u{index}", "pattern": r"^(?<part>\d+)"} for index in range(21)])
    _rejects_rule_set(reference_patterns=[])
    _rejects_rule_set(unit_patterns=[])
    twins = [{"name": "same", "pattern": r"(?<part>\d+)"}, {"name": "same", "pattern": r"(?<item>\d+)"}]
    _rejects_rule_set(reference_patterns=twins)
    _rejects_rule_set(unit_patterns=[{"name": "same", "pattern": r"^(?<part>\d+)"}, {"name": "same", "pattern": r"^(?<item>\d+)"}])
    _rejects_rule_set(reference_patterns=[{"name": "", "pattern": r"(?<part>\d+)"}])
    _rejects_rule_set(reference_patterns=[{"name": "n" * 81, "pattern": r"(?<part>\d+)"}])
    _rejects_rule_set(reference_patterns=[{"name": "flags", "pattern": r"(?<part>\d+)", "flags": "g"}])
    _rejects_rule_set(reference_patterns=[{"name": "empty", "pattern": ""}])
    twenty = [{"name": f"p{index}", "pattern": r"(?<part>\d+)"} for index in range(20)]
    ReferenceRuleSet.model_validate(_rule_set(reference_patterns=twenty))


@pytest.mark.parametrize("attribute", ["Alpha Code", "1code", "", "a" * 41])
def test_rule_set_refuses_a_bad_document_key_attribute(attribute: str) -> None:
    _rejects_rule_set(document_key_attribute=attribute)


@pytest.mark.parametrize(
    "row",
    [
        {"alias": "", "document_key": "alpha-ledger"},
        {"alias": "   ", "document_key": "alpha-ledger"},
        {"alias": "the ledger", "document_key": " "},
        {"alias": "a" * 201, "document_key": "alpha-ledger"},
        {"alias": "the ledger", "document_key": "k" * 201},
    ],
)
def test_reference_alias_limits(row: dict) -> None:
    with pytest.raises(ValidationError):
        ReferenceAlias.model_validate(row)


def test_tenant_reference_file_alias_rules() -> None:
    with pytest.raises(ValidationError):
        TenantReferenceFile.model_validate({"aliases": [ALIASES[0], dict(ALIASES[0])]})
    two_keys = [{"alias": "the ledger", "document_key": "alpha-ledger"}, {"alias": "the ledger", "document_key": "beta-ledger"}]
    TenantReferenceFile.model_validate({"aliases": two_keys})
    rows = [{"alias": f"alias {index}", "document_key": "alpha-ledger"} for index in range(5000)]
    TenantReferenceFile.model_validate({"aliases": rows})
    with pytest.raises(ValidationError):
        TenantReferenceFile.model_validate({"aliases": [*rows, {"alias": "alias extra", "document_key": "alpha-ledger"}]})


RESOLVE = {"matched": 2, "resolved": 1, "unresolved": 1, "ambiguous": 0, "doc_only": 0, "capped": 0}


def _trace(**update: object) -> dict:
    return {**_sample("RagTrace"), **update}


def test_trace_without_reference_dumps_without_the_key() -> None:
    assert "reference" not in RagTrace.model_validate(_trace()).model_dump(mode="json")


def test_trace_with_a_resolve_block_only_validates_and_leaves_timed_out_out() -> None:
    dumped = RagTrace.model_validate(_trace(reference={"resolve": RESOLVE})).model_dump(mode="json")
    assert dumped["reference"] == {"resolve": RESOLVE}
    timed = RagTrace.model_validate(_trace(reference={"resolve": {**RESOLVE, "timed_out": True}})).model_dump(mode="json")
    assert timed["reference"]["resolve"]["timed_out"] is True


def test_trace_reference_full_block_round_trips() -> None:
    block = {
        "resolve": RESOLVE,
        "leg": {"chunk_ids": ["chunk-1", "chunk-2"], "leg_only": 1, "reserved": 1, "stood_down": "narrowing_filter"},
        "expansion": {"appended_chunk_ids": ["chunk-3"], "appended_tokens": 120, "budget_tokens": 600},
    }
    reference = TraceReference.model_validate(block)
    assert reference.model_dump(mode="json") == block
    leg_without_code = {**block, "leg": {"chunk_ids": [], "leg_only": 0, "reserved": 0}}
    assert "stood_down" not in TraceReference.model_validate(leg_without_code).model_dump(mode="json")["leg"]


@pytest.mark.parametrize(
    "block",
    [
        {"resolve": RESOLVE, "text": "a spelling"},
        {"resolve": {**RESOLVE, "spelling": "part two"}},
        {"resolve": {**RESOLVE, "matched": -1}},
        {"resolve": RESOLVE, "leg": {"chunk_ids": [], "leg_only": 0, "reserved": 0, "stood_down": "Not A Code"}},
        {"resolve": RESOLVE, "leg": {"chunk_ids": [], "leg_only": 0, "reserved": 0, "stood_down": "x" * 65}},
        {"resolve": RESOLVE, "leg": {"chunk_ids": [f"chunk-{index}" for index in range(51)], "leg_only": 0, "reserved": 0}},
        {"resolve": RESOLVE, "leg": {"chunk_ids": [""], "leg_only": 0, "reserved": 0}},
        {
            "resolve": RESOLVE,
            "expansion": {"appended_chunk_ids": [f"chunk-{index}" for index in range(11)], "appended_tokens": 0, "budget_tokens": 0},
        },
        {"resolve": RESOLVE, "expansion": {"appended_chunk_ids": [], "appended_tokens": -1, "budget_tokens": 0}},
    ],
)
def test_trace_reference_refuses_text_and_out_of_limit_values(block: dict) -> None:
    with pytest.raises(ValidationError):
        TraceReference.model_validate(block)
    with pytest.raises(ValidationError):
        RagTrace.model_validate(_trace(reference=block))


def test_trace_reference_limits_accept_the_bounds() -> None:
    TraceReference.model_validate(
        {
            "resolve": RESOLVE,
            "leg": {"chunk_ids": [f"chunk-{index}" for index in range(50)], "leg_only": 0, "reserved": 0},
            "expansion": {"appended_chunk_ids": [f"chunk-{index}" for index in range(10)], "appended_tokens": 0, "budget_tokens": 0},
        }
    )
