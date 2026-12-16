"""Phase 8 stage 2 (PYR-02, D-18): the retrieve request, the search payload, the result and the signed tenant token."""

import copy
import json
import math
import sys
from typing import Any

import pytest
from pydantic import ValidationError

from rag_sidecar.contracts import (
    RetrieveRequest,
    RetrieveResult,
    RetrieveSearchPayload,
    RetrieveTenantToken,
)
from rag_sidecar.contracts.samples import build_samples
from rag_sidecar.export_schemas import CONTRACTS, export_all

FORBIDDEN_FIELDS = ("tenant_key", "tenant", "user_id", "organization_id", "access", "access_keys", "profile")
ZERO = "00000000-0000-0000-0000-000000000000"
ONE = "11111111-1111-1111-1111-111111111111"
HEX64 = "0" * 63 + "1"
# A UUID with hex letters, so a case can tell lower from upper case (stage-2 WR-02).
HEX_ID = "abcdef00-0000-0000-0000-0000000000ab"


def _variant(**overrides: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "index": 0,
        "embedding_profile_id": "openai-3-small-1536",
        "dense_vector": [0.25, -0.5, 0.125],
        "lexical_tokens": ["term"],
        "lexical_languages": None,
        "dense_limit": 75,
        "lexical_limit": 75,
        "dense_factor": 1.0,
        "filters": {"current_only": True},
        "chunking_profile_override": None,
        "version_scope": None,
        "identifiers_norm": None,
    }
    body.update(overrides)
    return body


def _payload(**overrides: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "request_id": "0" * 31 + "1",
        "scan": {"iterative_scan": "off", "exact_scan_cutoff": 0},
        "params": {
            "rrf_k": 60,
            "leg_weight_dense": 1.0,
            "leg_weight_lexical": 1.0,
            "rerank_input_cap": 75,
            "dedupe_by_parent": False,
        },
        "timeouts_ms": {"search": 5000, "fuse": 1000, "dedupe": 1000},
        "variants": [_variant()],
    }
    body.update(overrides)
    return body


def _request(**overrides: Any) -> dict[str, Any]:
    body: dict[str, Any] = {"contract_version": 1, "token": "e30.c2ln", "payload": json.dumps(_payload())}
    body.update(overrides)
    return body


def _token(**overrides: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "v": 1,
        "aud": "rag-retrieve",
        "iat": 1_800_000_000,
        "exp": 1_800_000_060,
        "jti": "0" * 32,
        "tk": f"o:{ONE}",
        "uid": ZERO,
        "oid": ONE,
        "pf": "chat",
        "am": "keys",
        "ak": ["all", f"g:{ONE}"],
        "ash": HEX64,
        "bh": HEX64,
    }
    body.update(overrides)
    return body


def _hit(chunk: str, rank: int, **optional: Any) -> dict[str, Any]:
    return {
        "rank": rank,
        "chunk_id": chunk,
        "document_id": ONE,
        "parent_id": None,
        "content": "fixture chunk body",
        "metadata": {},
        "chunk_index": rank - 1,
        "section_path": [],
        "chunk_kind": None,
        "similarity": 0.9,
        "lexical_score": None,
        "doc_type": None,
        "language": "en",
        "document": {"filename": "fixture.md", "created_at": None, "metadata": {}, "content_preview": ""},
        **optional,
    }


def _result(**overrides: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "contract_version": 1,
        "request_id": "0" * 31 + "1",
        "fused_hits": [
            {
                "hit": _hit(ZERO, 1, dup_cluster_id="cluster-0", is_current=True, document_version=3),
                "score": 1 / 61,
                "ranks": {"dense:0": 1},
            },
            {"hit": _hit(ONE, 2), "score": 1 / 62, "ranks": {"dense:0": 2}},
        ],
        "dedupe_counts": {"candidates_in": 2, "deduped": 0, "rerank_input": 2, "capped_from": 2},
        "dense_modes": ["exact"],
        "stages": [
            {
                "name": "search",
                "status": "ok",
                "started_ms": 0.0,
                "ended_ms": 1.5,
                "candidates_in": None,
                "candidates_out": 2,
                "counts": {"dense": 2, "lexical": 0},
            },
            {"name": "fuse", "status": "ok", "started_ms": 1.5, "ended_ms": 1.75, "candidates_in": None, "candidates_out": 2},
            {
                "name": "dedupe",
                "status": "ok",
                "started_ms": 1.75,
                "ended_ms": 2.0,
                "candidates_in": 2,
                "candidates_out": 2,
                "counts": {"candidates_in": 2, "deduped": 0, "rerank_input": 2, "capped_from": 2},
            },
        ],
        "rpc_calls": 1,
    }
    body.update(overrides)
    return body


# --- RetrieveTenantToken -------------------------------------------------------------------------------------------------


def test_token_accepts_the_planned_claims():
    token = RetrieveTenantToken.model_validate(_token())
    assert token.tk == f"o:{ONE}" and token.am == "keys" and token.ak == ["all", f"g:{ONE}"]
    assert RetrieveTenantToken.model_validate(_token(tk="s:default", uid=None, oid=None, am="off", ak=[], ash=None)).uid is None
    assert RetrieveTenantToken.model_validate(_token(tk=f"u:{ZERO}", oid=None, pf="embed", am="admin_all", ak=[], ash=None)).pf == "embed"


@pytest.mark.parametrize(
    ("name", "overrides"),
    [
        ("single tenant, no user, no organization", {"tk": "s:default", "uid": None, "oid": None, "am": "off", "ak": [], "ash": None}),
        ("personal tenant of its own user", {"tk": f"u:{ZERO}", "uid": ZERO, "oid": None}),
        ("organization tenant without a user", {"uid": None}),
        ("organization tenant with any user", {"uid": ONE}),
        ("lowercase hex ids", {"tk": f"o:{HEX_ID}", "oid": HEX_ID, "uid": HEX_ID, "ak": ["all", f"g:{HEX_ID}", f"u:{HEX_ID}"]}),
        ("admin_all without a set hash", {"am": "admin_all", "ak": [], "ash": None}),
    ],
)
def test_token_accepts_what_the_minter_produces(name, overrides):
    RetrieveTenantToken.model_validate(_token(**overrides))


@pytest.mark.parametrize(
    ("name", "overrides"),
    [
        ("personal tenant of another user", {"tk": f"u:{ZERO}", "uid": ONE, "oid": None}),
        ("personal tenant with an organization", {"tk": f"u:{ZERO}", "uid": ZERO, "oid": ONE}),
        ("personal tenant without a user", {"tk": f"u:{ZERO}", "uid": None, "oid": None}),
        ("single tenant with a user", {"tk": "s:default", "uid": ZERO, "oid": None}),
        ("single tenant with an organization", {"tk": "s:default", "uid": None, "oid": ONE}),
        ("organization tenant without an organization", {"oid": None}),
        ("organization tenant of another organization", {"oid": ZERO}),
        ("keys without a set hash", {"ash": None}),
        ("admin_all with a set hash", {"am": "admin_all", "ak": []}),
        ("off with a set hash", {"am": "off", "ak": []}),
        ("uppercase tenant key", {"tk": f"o:{HEX_ID.upper()}", "oid": HEX_ID.upper()}),
        ("uppercase organization only", {"tk": f"o:{HEX_ID}", "oid": HEX_ID.upper()}),
        ("uppercase user", {"uid": HEX_ID.upper()}),
        ("uppercase access key", {"ak": ["all", f"g:{HEX_ID.upper()}"]}),
    ],
)
def test_token_rejects_claims_the_minter_cannot_produce(name, overrides):
    """Stage-2 WR-02: tk binds uid/oid, am binds ash, UUIDs are lowercase (mintScope and mintAccessScope lower-case them)."""
    with pytest.raises(ValidationError):
        RetrieveTenantToken.model_validate(_token(**overrides))


@pytest.mark.parametrize(
    ("name", "overrides"),
    [
        ("v 2", {"v": 2}),
        ("v true", {"v": True}),
        ("v 1.0", {"v": 1.0}),
        ("another audience", {"aud": "voice-rag"}),
        ("float iat", {"iat": 1_800_000_000.5}),
        ("integral float iat", {"iat": 1_800_000_000.0}),
        ("boolean iat", {"iat": True}),
        ("string iat", {"iat": "1800000000"}),
        ("float exp", {"exp": 1_800_000_060.0}),
        ("boolean exp", {"exp": False}),
        ("negative iat", {"iat": -1}),
        ("exp above 2^53-1", {"exp": 2**53}),
        ("profile voice", {"pf": "voice"}),
        ("profile eval", {"pf": "eval"}),
        ("tenant without prefix", {"tk": ONE}),
        ("tenant s:other", {"tk": "s:other"}),
        ("tenant g:<uuid>", {"tk": f"g:{ONE}"}),
        ("tenant u:<not a uuid>", {"tk": "u:not-a-uuid"}),
        ("keys without a key", {"am": "keys", "ak": []}),
        ("off with a key", {"am": "off", "ak": ["all"]}),
        ("admin_all with a key", {"am": "admin_all", "ak": ["all"]}),
        ("unknown access mode", {"am": "everything"}),
        ("513 keys", {"ak": ["all"] * 513}),
        ("malformed access key", {"ak": ["group-1"]}),
        ("bh too short", {"bh": "0" * 63}),
        ("bh uppercase", {"bh": "A" * 64}),
        ("bh not hex", {"bh": "g" * 64}),
        ("ash not hex", {"ash": "z" * 64}),
        ("uid not a uuid", {"uid": "user-1"}),
        ("jti too short", {"jti": "short"}),
        ("unknown claim", {"qh": HEX64}),
        ("tenant_key claim", {"tenant_key": "s:default"}),
    ],
)
def test_token_rejects(name, overrides):
    with pytest.raises(ValidationError):
        RetrieveTenantToken.model_validate(_token(**overrides))


@pytest.mark.parametrize("claim", ["v", "aud", "iat", "exp", "jti", "tk", "uid", "oid", "pf", "am", "ak", "ash", "bh"])
def test_token_requires_every_claim(claim):
    body = _token()
    del body[claim]
    with pytest.raises(ValidationError):
        RetrieveTenantToken.model_validate(body)


def test_token_is_frozen():
    token = RetrieveTenantToken.model_validate(_token())
    with pytest.raises(ValidationError):
        token.tk = "s:default"  # type: ignore[misc]


# --- RetrieveRequest -----------------------------------------------------------------------------------------------------


def test_request_has_exactly_three_fields():
    assert set(RetrieveRequest.model_fields) == {"contract_version", "token", "payload"}
    request = RetrieveRequest.model_validate(_request())
    assert request.contract_version == 1
    assert RetrieveSearchPayload.model_validate_json(request.payload).request_id == "0" * 31 + "1"


@pytest.mark.parametrize(
    ("name", "overrides"),
    [
        ("empty token", {"token": ""}),
        ("empty payload", {"payload": ""}),
        ("token of 16385 characters", {"token": "a" * 16385}),
        ("payload of 2000001 characters", {"payload": "a" * 2_000_001}),
        ("contract version 2", {"contract_version": 2}),
        ("contract version true", {"contract_version": True}),
        ("payload as an object", {"payload": _payload()}),
    ],
)
def test_request_rejects(name, overrides):
    with pytest.raises(ValidationError):
        RetrieveRequest.model_validate(_request(**overrides))


def test_request_accepts_the_bounds():
    assert RetrieveRequest.model_validate(_request(token="a" * 16384)).token == "a" * 16384
    assert len(RetrieveRequest.model_validate(_request(payload="a" * 2_000_000)).payload) == 2_000_000


@pytest.mark.parametrize("field", FORBIDDEN_FIELDS)
def test_request_rejects_a_tenant_access_or_profile_field(field):
    with pytest.raises(ValidationError):
        RetrieveRequest.model_validate(_request(**{field: "s:default"}))


# --- RetrieveSearchPayload -----------------------------------------------------------------------------------------------


def test_payload_accepts_the_stage_one_search_shape():
    payload = RetrieveSearchPayload.model_validate(_payload())
    assert payload.variants[0].dense_vector == [0.25, -0.5, 0.125]
    assert payload.params.rrf_k == 60


def test_payload_empty_edges():
    nulls = _variant(dense_vector=None, lexical_tokens=[], lexical_languages=None, identifiers_norm=None)
    payload = RetrieveSearchPayload.model_validate(_payload(variants=[nulls]))
    assert payload.variants[0].dense_vector is None and payload.variants[0].lexical_tokens == []


def test_payload_carries_vector_components_and_weights_without_rounding():
    components = [1e-7, 0.1 + 0.2, -2.2250738585072014e-308, 1 / 3, 0.03125]
    body = _payload(variants=[_variant(dense_vector=components, dense_factor=0.1 + 0.2)])
    payload = RetrieveSearchPayload.model_validate_json(json.dumps(body))
    assert payload.variants[0].dense_vector == components
    assert payload.variants[0].dense_factor == 0.1 + 0.2
    dumped = json.loads(json.dumps(payload.model_dump(mode="json")))
    assert dumped["variants"][0]["dense_vector"] == components


def test_payload_keeps_the_date_range_alias():
    body = _payload(variants=[_variant(filters={"current_only": True, "date_range": {"from": "2026-01-01", "to": None}})])
    payload = RetrieveSearchPayload.model_validate(body)
    assert payload.model_dump(mode="json")["variants"][0]["filters"]["date_range"]["from"] == "2026-01-01"


@pytest.mark.parametrize(
    ("name", "mutate"),
    [
        ("zero variants", lambda body: body.update(variants=[])),
        ("17 variants", lambda body: body.update(variants=[_variant(index=0)] * 17)),
        ("a vector of 4097 components", lambda body: body["variants"][0].update(dense_vector=[0.0] * 4097)),
        ("a NaN component", lambda body: body["variants"][0].update(dense_vector=[math.nan])),
        ("an infinite component", lambda body: body["variants"][0].update(dense_vector=[math.inf])),
        ("an infinite weight", lambda body: body["params"].update(leg_weight_dense=math.inf)),
        ("a NaN dense factor", lambda body: body["variants"][0].update(dense_factor=math.nan)),
        ("a boolean component", lambda body: body["variants"][0].update(dense_vector=[True])),
        ("a float limit", lambda body: body["variants"][0].update(dense_limit=75.0)),
        ("a boolean limit", lambda body: body["variants"][0].update(dense_limit=True)),
        ("a limit above 500", lambda body: body["variants"][0].update(lexical_limit=501)),
        ("a negative limit", lambda body: body["variants"][0].update(dense_limit=-1)),
        ("a cap above 500", lambda body: body["params"].update(rerank_input_cap=501)),
        ("rrf_k zero", lambda body: body["params"].update(rrf_k=0)),
        ("a string dedupe flag", lambda body: body["params"].update(dedupe_by_parent="false")),
        ("an integer dedupe flag", lambda body: body["params"].update(dedupe_by_parent=0)),
        ("a timeout of 0", lambda body: body["timeouts_ms"].update(search=0)),
        ("a timeout above 60000", lambda body: body["timeouts_ms"].update(fuse=60001)),
        ("257 lexical tokens", lambda body: body["variants"][0].update(lexical_tokens=["t"] * 257)),
        ("current_only false", lambda body: body["variants"][0].update(filters={"current_only": False})),
        ("current_only 1", lambda body: body["variants"][0].update(filters={"current_only": 1})),
        ("1025 document ids", lambda body: body["variants"][0].update(filters={"current_only": True, "document_ids": [ZERO] * 1025})),
        ("257 identifiers", lambda body: body["variants"][0].update(identifiers_norm=["id"] * 257)),
        ("an empty request id", lambda body: body.update(request_id="")),
        ("a request id with spaces", lambda body: body.update(request_id="not an id")),
        ("an unknown filter", lambda body: body["variants"][0]["filters"].update(tenant="s:default")),
        ("an unknown scan member", lambda body: body["scan"].update(access="keys")),
        ("an unknown variant member", lambda body: body["variants"][0].update(profile="chat")),
        ("an empty embedding profile id", lambda body: body["variants"][0].update(embedding_profile_id="")),
    ],
)
def test_payload_rejects(name, mutate):
    body = copy.deepcopy(_payload())
    mutate(body)
    with pytest.raises(ValidationError):
        RetrieveSearchPayload.model_validate(body)


@pytest.mark.parametrize("field", FORBIDDEN_FIELDS)
def test_payload_rejects_a_tenant_access_or_profile_field(field):
    with pytest.raises(ValidationError):
        RetrieveSearchPayload.model_validate(_payload(**{field: "s:default"}))


def test_payload_accepts_sixteen_variants_and_4096_components():
    many = [_variant(index=index) for index in range(16)]
    assert len(RetrieveSearchPayload.model_validate(_payload(variants=many)).variants) == 16
    wide = [_variant(dense_vector=[0.5] * 4096)]
    assert len(RetrieveSearchPayload.model_validate(_payload(variants=wide)).variants[0].dense_vector or []) == 4096


# --- plan 08-21: filter retries and standalone tracking ------------------------------------------------------------------


def test_payload_without_the_new_members_parses_as_before():
    payload = RetrieveSearchPayload.model_validate(_payload())
    assert payload.filter_retry_budget == 0
    assert payload.tracking is None
    assert payload.variants[0].retry is None


@pytest.mark.parametrize("budget", [0, 16])
def test_payload_accepts_a_filter_retry_budget(budget):
    assert RetrieveSearchPayload.model_validate(_payload(filter_retry_budget=budget)).filter_retry_budget == budget


@pytest.mark.parametrize("sub_question_index", [0, 255])
def test_payload_accepts_a_variant_retry(sub_question_index):
    retry = {
        "sub_question_index": sub_question_index,
        "filters": {"current_only": True, "doc_types": ["general"], "date_range": {"from": "2026-01-01"}},
    }
    payload = RetrieveSearchPayload.model_validate(_payload(variants=[_variant(retry=retry)]))
    assert payload.variants[0].retry is not None
    assert payload.variants[0].retry.sub_question_index == sub_question_index


@pytest.mark.parametrize(
    "tracking",
    [
        {"standalone_index": None},
        {"standalone_index": 0},
        {"standalone_index": 15, "translated_indexes": list(range(16))},
        {"standalone_index": 0, "translated_indexes": []},
    ],
)
def test_payload_accepts_tracking(tracking):
    payload = RetrieveSearchPayload.model_validate(_payload(tracking=tracking))
    assert payload.tracking is not None
    assert payload.tracking.standalone_index == tracking["standalone_index"]


def _retry_variant(**retry: Any) -> dict[str, Any]:
    body: dict[str, Any] = {"sub_question_index": 0, "filters": {"current_only": True}}
    body.update(retry)
    return _variant(retry=body)


@pytest.mark.parametrize(
    ("name", "mutate"),
    [
        ("a budget of 17", lambda body: body.update(filter_retry_budget=17)),
        ("a budget of -1", lambda body: body.update(filter_retry_budget=-1)),
        ("a float budget", lambda body: body.update(filter_retry_budget=1.0)),
        ("a boolean budget", lambda body: body.update(filter_retry_budget=True)),
        ("standalone index 16", lambda body: body.update(tracking={"standalone_index": 16})),
        ("standalone index -1", lambda body: body.update(tracking={"standalone_index": -1})),
        ("a translated index 16", lambda body: body.update(tracking={"standalone_index": 0, "translated_indexes": [16]})),
        ("17 translated indexes", lambda body: body.update(tracking={"standalone_index": 0, "translated_indexes": [0] * 17})),
        ("a sub-question index -1", lambda body: body.update(variants=[_retry_variant(sub_question_index=-1)])),
        ("a sub-question index 256", lambda body: body.update(variants=[_retry_variant(sub_question_index=256)])),
        ("retry filters with current_only false", lambda body: body.update(variants=[_retry_variant(filters={"current_only": False})])),
        ("an unknown member inside retry", lambda body: body.update(variants=[_retry_variant(tenant_key="s:default")])),
        (
            "an unknown member inside the retry filters",
            lambda body: body.update(variants=[_retry_variant(filters={"current_only": True, "tenant_key": "s:default"})]),
        ),
        ("an unknown member inside tracking", lambda body: body.update(tracking={"standalone_index": 0, "tenant_key": "s:default"})),
    ],
)
def test_payload_rejects_bad_retry_and_tracking_members(name, mutate):
    body = copy.deepcopy(_payload())
    mutate(body)
    with pytest.raises(ValidationError):
        RetrieveSearchPayload.model_validate(body)


# --- plan 08-21 Task 3: lexical scoring (BM25) ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "scoring",
    [
        {"k1": 0.5, "b": 0.0},
        {"k1": 3, "b": 1},
        {"k1": 1.2, "b": 0.75, "df_mode": "cluster"},
        {"k1": 3.0, "b": 1.0, "df_mode": None},
    ],
)
def test_payload_accepts_lexical_scoring(scoring):
    payload = RetrieveSearchPayload.model_validate(_payload(lexical_scoring=scoring))
    assert payload.lexical_scoring is not None
    assert payload.lexical_scoring.k1 == scoring["k1"]
    assert payload.lexical_scoring.b == scoring["b"]
    assert payload.lexical_scoring.df_mode == scoring.get("df_mode")


def test_payload_without_lexical_scoring_reads_none():
    assert RetrieveSearchPayload.model_validate(_payload()).lexical_scoring is None


@pytest.mark.parametrize(
    ("name", "scoring"),
    [
        ("k1 0.49", {"k1": 0.49, "b": 0.75}),
        ("k1 3.01", {"k1": 3.01, "b": 0.75}),
        ("b -0.1", {"k1": 1.2, "b": -0.1}),
        ("b 1.1", {"k1": 1.2, "b": 1.1}),
        ("another df_mode", {"k1": 1.2, "b": 0.75, "df_mode": "raw"}),
        ("a mode member", {"mode": "bm25", "k1": 1.2, "b": 0.75}),
        ("a non-finite k1", {"k1": float("inf"), "b": 0.75}),
        ("a NaN b", {"k1": 1.2, "b": float("nan")}),
        ("a string k1", {"k1": "1.2", "b": 0.75}),
        ("a boolean b", {"k1": 1.2, "b": True}),
        ("no k1", {"b": 0.75}),
        ("an unknown member", {"k1": 1.2, "b": 0.75, "tenant_key": "s:default"}),
    ],
)
def test_payload_rejects_bad_lexical_scoring(name, scoring):
    with pytest.raises(ValidationError):
        RetrieveSearchPayload.model_validate(_payload(lexical_scoring=scoring))


def _retry_entry(**overrides: Any) -> dict[str, Any]:
    body: dict[str, Any] = {"sub_question_index": 0, "retried": True, "retry_skipped_cap": False}
    body.update(overrides)
    return body


def test_result_without_the_new_members_dumps_none_of_them():
    dumped = RetrieveResult.model_validate(_result()).model_dump(mode="json")
    assert "filter_retries" not in dumped
    for row in dumped["fused_hits"]:
        assert "standalone_similarity" not in row and "translated_similarity" not in row


def test_result_carries_filter_retries_and_similarity_members():
    body = _result(filter_retries=[_retry_entry(), _retry_entry(sub_question_index=1, retried=False, retry_skipped_cap=True)])
    body["fused_hits"][0].update(standalone_similarity=0.75, translated_similarity=0.5)
    body["fused_hits"][1].update(standalone_similarity=0.0)
    dumped = RetrieveResult.model_validate(body).model_dump(mode="json")
    assert dumped == json.loads(json.dumps(body))
    assert "translated_similarity" not in dumped["fused_hits"][1]


@pytest.mark.parametrize(
    ("name", "mutate"),
    [
        ("a non-finite standalone similarity", lambda body: body["fused_hits"][0].update(standalone_similarity=math.inf)),
        ("a NaN translated similarity", lambda body: body["fused_hits"][0].update(translated_similarity=math.nan)),
        ("17 filter retries", lambda body: body.update(filter_retries=[_retry_entry()] * 17)),
        ("a retried flag given as 1", lambda body: body.update(filter_retries=[_retry_entry(retried=1)])),
        ("a cap flag given as 0", lambda body: body.update(filter_retries=[_retry_entry(retry_skipped_cap=0)])),
        ("a negative sub-question index", lambda body: body.update(filter_retries=[_retry_entry(sub_question_index=-1)])),
        ("an unknown retry entry member", lambda body: body.update(filter_retries=[_retry_entry(tenant_key="s:default")])),
    ],
)
def test_result_rejects_bad_retry_entries_and_similarities(name, mutate):
    body = copy.deepcopy(_result())
    mutate(body)
    with pytest.raises(ValidationError):
        RetrieveResult.model_validate(body)


# --- RetrieveResult ------------------------------------------------------------------------------------------------------


def test_result_round_trips_and_omits_unset_optional_hit_fields():
    result = RetrieveResult.model_validate(_result())
    dumped = result.model_dump(mode="json")
    assert dumped == json.loads(json.dumps(_result()))
    first, second = dumped["fused_hits"]
    assert first["hit"]["dup_cluster_id"] == "cluster-0" and first["hit"]["is_current"] is True
    assert first["hit"]["document_version"] == 3 and isinstance(first["hit"]["document_version"], int)
    for key in ("dup_cluster_id", "is_current", "document_version"):
        assert key not in second["hit"]
    assert "reason" not in dumped["stages"][0] and "counts" not in dumped["stages"][1]
    assert dumped["fused_hits"][0]["score"] == 1 / 61


@pytest.mark.parametrize(
    ("name", "mutate"),
    [
        ("contract version 2", lambda body: body.update(contract_version=2)),
        ("no request id", lambda body: body.pop("request_id")),
        ("no fused_hits", lambda body: body.pop("fused_hits")),
        ("an unknown top-level field", lambda body: body.update(tenant_key="s:default")),
        ("a non-finite score", lambda body: body["fused_hits"][0].update(score=math.inf)),
        ("a float rank", lambda body: body["fused_hits"][0]["hit"].update(rank=1.0)),
        ("a negative rank", lambda body: body["fused_hits"][0]["hit"].update(rank=-1)),
        ("a hit lacking chunk_id", lambda body: body["fused_hits"][0]["hit"].pop("chunk_id")),
        ("an unknown stage status", lambda body: body["stages"][0].update(status="OK")),
        ("an unknown failure reason", lambda body: body["stages"][0].update(reason="crashed")),
        ("an unknown stage name", lambda body: body["stages"][0].update(name="context")),
        ("a float count", lambda body: body["dedupe_counts"].update(deduped=0.5)),
        ("a negative candidates_out", lambda body: body["stages"][0].update(candidates_out=-1)),
        ("a NaN stage clock", lambda body: body["stages"][0].update(started_ms=math.nan)),
        ("a boolean rpc_calls", lambda body: body.update(rpc_calls=True)),
        ("an unknown dense mode", lambda body: body.update(dense_modes=["hnsw"])),
        ("an unknown hit field", lambda body: body["fused_hits"][0]["hit"].update(score=1.0)),
    ],
)
def test_result_rejects(name, mutate):
    body = copy.deepcopy(_result())
    mutate(body)
    with pytest.raises(ValidationError):
        RetrieveResult.model_validate(body)


# --- Schemas, samples and export -----------------------------------------------------------------------------------------

NEW_MODELS = (RetrieveRequest, RetrieveSearchPayload, RetrieveResult, RetrieveTenantToken)


def test_new_models_are_exported_with_the_neighbouring_modes():
    modes = {model: mode for model, mode in CONTRACTS}
    assert modes[RetrieveRequest] == "validation"
    assert modes[RetrieveSearchPayload] == "validation"
    assert modes[RetrieveTenantToken] == "validation"
    assert modes[RetrieveResult] == "serialization"


def test_export_writes_the_four_schema_files(tmp_path):
    written = {path.name for path in export_all(tmp_path / "schemas", tmp_path / "samples.json")}
    for model in NEW_MODELS:
        assert f"{model.__name__}.schema.json" in written


@pytest.mark.parametrize("model", [RetrieveRequest, RetrieveSearchPayload])
def test_request_schemas_name_no_tenant_access_or_profile_field(model):
    schema = model.model_json_schema(mode="validation")
    assert schema["additionalProperties"] is False
    for field in FORBIDDEN_FIELDS:
        assert field not in schema["properties"]


def test_payload_schema_carries_the_bounds():
    schema = RetrieveSearchPayload.model_json_schema(mode="validation")
    variants = schema["properties"]["variants"]
    assert variants["minItems"] == 1 and variants["maxItems"] == 16
    variant = schema["$defs"]["RetrieveVariantSearch"]["properties"]
    vector = next(branch for branch in variant["dense_vector"]["anyOf"] if branch.get("type") == "array")
    assert vector["maxItems"] == 4096


def test_token_schema_carries_the_access_rule():
    schema = RetrieveTenantToken.model_json_schema(mode="validation")
    assert sorted(schema["required"]) == sorted(["v", "aud", "iat", "exp", "jti", "tk", "uid", "oid", "pf", "am", "ak", "ash", "bh"])
    assert "if" in schema and "then" in schema
    rules = schema["then"]["allOf"]
    assert len(rules) == 2 and all("anyOf" in rule for rule in rules)
    assert schema["properties"]["iat"]["type"] == "integer"


def test_every_new_model_has_a_default_sample_and_a_nulls_variant():
    built = build_samples()
    for model in NEW_MODELS:
        name = model.__name__
        assert name in built["samples"]
        assert f"{name}:nulls" in built["variants"]
        assert built["variants"][f"{name}:nulls"]["model"] == name


def test_retrieve_samples_and_variants_round_trip_through_pydantic():
    built = json.loads(json.dumps(build_samples()))
    by_name = {model.__name__: model for model in NEW_MODELS}
    entries = [(name, value) for name, value in built["samples"].items() if name in by_name]
    entries += [(entry["model"], entry["value"]) for entry in built["variants"].values() if entry["model"] in by_name]
    assert len(entries) >= 8
    for name, value in entries:
        assert by_name[name].model_validate(value).model_dump(mode="json") == value


def test_retrieve_samples_carry_no_real_identifier():
    built = json.dumps(
        {name: value for name, value in build_samples()["samples"].items() if name.startswith("Retrieve")}, sort_keys=True
    )
    import re

    for uuid in re.findall(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}", built):
        assert set(uuid.replace("-", "")) <= {"0", "1"}, uuid


def test_request_sample_binds_the_payload_hash():
    import hashlib

    built = build_samples()
    request = built["samples"]["RetrieveRequest"]
    token = built["samples"]["RetrieveTenantToken"]
    assert token["bh"] == hashlib.sha256(request["payload"].encode("utf-8")).hexdigest()
    RetrieveSearchPayload.model_validate_json(request["payload"])


# --- The retrieve route on the contract definitions (the stage-1 eval route moved here, plan 08-20) ------------------------------


def _signed_body(payload: dict[str, Any]) -> tuple[dict[str, Any], str]:
    import base64
    import hashlib
    import hmac
    import json
    import time

    secret = "test-only-retrieve-secret-0123456789abcdef"
    text = json.dumps(payload)
    now = int(time.time())
    claims = {
        "v": 1, "aud": "rag-retrieve", "iat": now, "exp": now + 60, "jti": "EBESExQVFhcYGRobHB0eHw", "tk": "s:default",
        "uid": None, "oid": None, "pf": "chat", "am": "off", "ak": [], "ash": None,
        "bh": hashlib.sha256(text.encode("utf-8")).hexdigest(),
    }
    part0 = base64.urlsafe_b64encode(json.dumps(claims).encode("utf-8")).rstrip(b"=").decode("ascii")
    signature = base64.urlsafe_b64encode(hmac.new(secret.encode(), part0.encode(), hashlib.sha256).digest()).rstrip(b"=").decode()
    return {"contract_version": 1, "token": f"{part0}.{signature}", "payload": text}, secret


def _stub_rows(_request) -> Any:
    import httpx

    row = {
        "leg": "dense",
        "rank": 1,
        "chunk_id": ZERO,
        "document_id": ONE,
        "content": "fixture content",
        "metadata": None,
        "chunk_index": 0,
        "similarity": 0.5,
        "lexical_score": None,
        "doc_type": None,
        "language": "en",
        "parent_id": None,
        "section_path": None,
        "chunk_kind": None,
        "document_filename": "fixture.md",
        "document_created_at": None,
        "document_metadata": None,
        "document_content_preview": None,
        "dense_mode": "exact",
    }
    return httpx.Response(200, json=[row])


def _serve(payload: dict[str, Any]) -> Any:
    import asyncio

    import httpx
    from fastapi import APIRouter, FastAPI
    from pydantic import SecretStr

    from rag_sidecar.auth import SharedSecretMiddleware
    from rag_sidecar.retrieval.capabilities import (
        CAPABILITY_VERSION_HEADER,
        runtime_capabilities,
    )
    from rag_sidecar.retrieval.router import build_retrieve_router
    from rag_sidecar.retrieval.rpc_client import RetrievalRpcClient
    from rag_sidecar.settings import SidecarSettings

    body, token_secret = _signed_body(payload)
    secret = "s" * 32
    settings = SidecarSettings(secret=SecretStr(secret), retrieve_token_secret=SecretStr(token_secret))
    rpc = RetrievalRpcClient(
        base_url="http://127.0.0.1:54321",
        service_key="fixture",
        client=httpx.AsyncClient(transport=httpx.MockTransport(_stub_rows)),
    )
    app = FastAPI()
    app.add_middleware(SharedSecretMiddleware, settings=settings)
    v1 = APIRouter(prefix="/v1")
    v1.include_router(build_retrieve_router(settings, lambda: rpc))
    app.include_router(v1)

    async def run() -> httpx.Response:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
            try:
                return await http.post(
                    "/v1/retrieve",
                    json=body,
                    headers={"x-sidecar-secret": secret, CAPABILITY_VERSION_HEADER: str(runtime_capabilities().version)},
                )
            finally:
                await rpc._client.aclose()

    return asyncio.run(run())


def test_eval_models_are_the_contract_models():
    from rag_sidecar.contracts import retrieve
    from rag_sidecar.retrieval import models

    assert models.CoreResult is retrieve.RetrieveResult
    assert models.VariantSearch is retrieve.RetrieveVariantSearch
    assert models.SearchFilters is retrieve.RetrieveSearchFilters
    assert models.DenseScan is retrieve.RetrieveScanArgs
    assert models.CoreParams is retrieve.RetrieveCoreParams
    assert models.StageTimeouts is retrieve.RetrieveStageTimeouts
    assert models.Hit is retrieve.RetrieveHit
    assert models.FusedHitOut is retrieve.RetrieveFusedHit
    assert models.DedupeCounts is retrieve.RetrieveDedupeCounts
    assert models.StageRecord is retrieve.RetrieveStageRecord
    assert issubclass(models.CoreRequest, retrieve.RetrieveSearchPayload)
    assert set(models.CoreRequest.model_fields) == set(retrieve.RetrieveSearchPayload.model_fields) | {"tenant_key", "access"}


def test_retrieve_route_echoes_the_request_id_in_a_contract_result():
    response = _serve(_payload())
    assert response.status_code == 200
    result = RetrieveResult.model_validate(response.json())
    assert result.contract_version == 1 and result.request_id == "0" * 31 + "1"
    assert [row.hit.chunk_id for row in result.fused_hits] == [ZERO]


def test_retrieve_route_refuses_a_payload_without_request_id():
    # The stage-1 eval route accepted a body without request_id; the contract payload requires it.
    payload = _payload()
    del payload["request_id"]
    response = _serve(payload)
    assert response.status_code == 422
    assert response.json() == {"error": "invalid_payload"}


@pytest.mark.parametrize("field", ["profile", "user_id", "organization_id", "access_keys", "tenant", "tenant_key", "access"])
def test_retrieve_route_rejects_identity_fields_in_the_payload(field):
    response = _serve({**_payload(), field: "x"})
    assert response.status_code == 422
    assert response.json() == {"error": "invalid_payload"}


@pytest.mark.parametrize(
    ("name", "overrides", "code"),
    [
        ("two variants with the same index", {"variants": [_variant(index=0), _variant(index=0)]}, "variant_index_duplicate"),
        ("a tracking index naming no variant", {"tracking": {"standalone_index": 2}}, "tracking_index_unknown"),
    ],
)
def test_retrieve_route_refuses_bad_indexes_with_zero_calls(monkeypatch, name, overrides, code):
    calls: list[Any] = []
    module = sys.modules[__name__]
    original = module._stub_rows

    def counting(request: Any) -> Any:
        calls.append(request)
        return original(request)

    monkeypatch.setattr(module, "_stub_rows", counting)
    response = _serve(_payload(**overrides))
    assert response.status_code == 422
    assert response.json() == {"error": "unsupported_argument", "code": code}
    assert calls == []


# --- plan 08-22: the rank plan (payload) and the rank result -------------------------------------------------------------


def _rank_plan(**refusal: Any) -> dict[str, Any]:
    plan: dict[str, Any] = {
        "timeout_ms": 1000,
        "threshold_enabled": True,
        "fixture_cells_allowed": False,
        "query_language": "en",
        "gate_languages": ["zh", "en", "it"],
        "rag_mode": "strict",
        "lexical_version": 2,
        "rerank_text_version": 1,
        "cells": [
            {
                "key": "cohere|rerank-v5.0-pro|en|same",
                "status": "calibrated",
                "threshold": 0.012502406394363397,
                "source": "live",
                "tokenizer_version": 2,
                "rerank_text_version": 1,
            }
        ],
        "floor_text": 0.16227339146238678,
        "floor_image": 0.5,
        "floor_standalone": False,
        "floor_translated": False,
    }
    plan.update(refusal)
    return {
        "rerank": {
            "action": "record",
            "status": "skipped",
            "reason": "failed",
            "detail": "missing_key",
            "reranker": {"id": "cohere", "model": "rerank-v5.0-pro"},
        },
        "refusal": plan,
    }


def _refusal_record(**overrides: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "decision": "answer",
        "basis": "none",
        "reason": "above_similarity_floor",
        "top_score": 0.9,
        "threshold": 0.16227339146238678,
        "cell_key": None,
    }
    body.update(overrides)
    return body


def _rank_result() -> dict[str, Any]:
    return {
        "rerank": {"status": "skipped"},
        "refusal": {"decision": _refusal_record(), "gate": _refusal_record(decision="not_applied", reason="reranker_unavailable", top_score=None, threshold=None)},
    }


def _accepts(model: Any, body: dict[str, Any]) -> bool:
    try:
        model.model_validate(body)
    except ValidationError:
        return False
    return True


def test_payload_accepts_a_record_rank_plan_and_keeps_its_numbers():
    assert _accepts(RetrieveSearchPayload, _payload(rank=_rank_plan()))
    payload = RetrieveSearchPayload.model_validate(_payload(rank=_rank_plan()))
    dumped = payload.model_dump(mode="json")["rank"]
    assert dumped["refusal"]["floor_text"] == 0.16227339146238678
    assert dumped["refusal"]["cells"][0]["threshold"] == 0.012502406394363397
    assert dumped["rerank"]["reranker"] == {"id": "cohere", "model": "rerank-v5.0-pro"}


def test_payload_without_rank_reads_none():
    payload = RetrieveSearchPayload.model_validate(_payload())
    assert getattr(payload, "rank", "absent") is None


def test_result_accepts_a_rank_member_and_round_trips_it():
    body = _result(stages=[*_result()["stages"], *[
        {"name": "rerank", "status": "disabled", "reason": "disabled", "started_ms": 2.0, "ended_ms": 2.0, "candidates_in": 2, "candidates_out": None},
        {"name": "refusal", "status": "ok", "started_ms": 2.0, "ended_ms": 2.5, "candidates_in": 2, "candidates_out": None, "counts": {"answered": 1}, "detail": "above_similarity_floor"},
    ]], rank=_rank_result())
    assert _accepts(RetrieveResult, body)
    assert RetrieveResult.model_validate(body).model_dump(mode="json") == json.loads(json.dumps(body))


def test_result_without_rank_dumps_no_rank():
    assert "rank" not in RetrieveResult.model_validate(_result()).model_dump(mode="json")


def _with(path: list[Any], value: Any) -> dict[str, Any]:
    body = _payload(rank=_rank_plan())
    node: Any = body["rank"]
    for key in path[:-1]:
        node = node[key]
    node[path[-1]] = value
    return body


@pytest.mark.parametrize(
    ("name", "body"),
    [
        ("an unknown action", _with(["rerank", "action"], "call_later")),
        ("a float lexical_version", _with(["refusal", "lexical_version"], 2.0)),
        ("a boolean cell threshold", _with(["refusal", "cells", 0, "threshold"], True)),
        ("a non-finite text floor", _with(["refusal", "floor_text"], math.inf)),
        ("a NaN image floor", _with(["refusal", "floor_image"], math.nan)),
        ("an api_key member on the rerank record", _with(["rerank", "api_key"], "fixture")),
        ("an api_key member on the plan", _with(["api_key"], "fixture")),
        ("a reranker outside the hosted pair", _with(["rerank", "reranker", "id"], "local_bm25")),
        ("an unknown query language", _with(["refusal", "query_language"], "xx")),
        ("an integer floor_standalone", _with(["refusal", "floor_standalone"], 1)),
        ("an unknown rag mode", _with(["refusal", "rag_mode"], "loose")),
        ("seventeen cells", _with(["refusal", "cells"], [_rank_plan()["refusal"]["cells"][0]] * 17)),
    ],
)
def test_payload_rejects_bad_rank_members(name, body):
    assert _rank_plan()  # the base plan itself is accepted (test_payload_accepts_a_record_rank_plan_and_keeps_its_numbers)
    assert not _accepts(RetrieveSearchPayload, body), name


@pytest.mark.parametrize(
    ("name", "mutate"),
    [
        ("an unknown decision", lambda rank: rank["refusal"]["decision"].update(decision="maybe")),
        ("a reason with capitals", lambda rank: rank["refusal"]["gate"].update(reason="Switch_off")),
        ("a non-finite top score", lambda rank: rank["refusal"]["decision"].update(top_score=math.inf)),
        ("an unknown rerank status", lambda rank: rank["rerank"].update(status="failed")),
    ],
)
def test_result_rejects_bad_rank_members(name, mutate):
    rank = _rank_result()
    mutate(rank)
    assert _accepts(RetrieveResult, _result(rank=_rank_result()))
    assert not _accepts(RetrieveResult, _result(rank=rank)), name


def test_the_default_samples_carry_rank_and_the_nulls_variants_do_not():
    built = build_samples()
    assert "rank" in built["samples"]["RetrieveSearchPayload"]
    assert "rank" in built["samples"]["RetrieveResult"]
    assert built["variants"]["RetrieveSearchPayload:nulls"]["value"].get("rank") is None
    assert "rank" not in built["variants"]["RetrieveResult:nulls"]["value"]


# --- plan 08-22c: the call action and the Task 5 result members -----------------------------------------------------------------

_CALL = {
    "action": "call",
    "provider": "cohere",
    "model": "fake-quality-v1",
    "query": "neutral sample question",
    "want_spans": False,
    "timeout_ms": 1000,
    "detail": "auto:cohere",
}
_REFUSAL_PLAN = {
    "timeout_ms": 1000,
    "threshold_enabled": True,
    "fixture_cells_allowed": True,
    "query_language": "en",
    "gate_languages": ["en"],
    "rag_mode": "strict",
    "lexical_version": 2,
    "rerank_text_version": 1,
    "cells": [],
    "floor_text": 0.3,
    "floor_image": 0.5,
    "floor_standalone": False,
    "floor_translated": False,
}


def _call_payload(**call: Any) -> dict[str, Any]:
    return _payload(rank={"rerank": {**_CALL, **call}, "refusal": dict(_REFUSAL_PLAN)})


def test_a_call_action_is_accepted():
    parsed = RetrieveSearchPayload.model_validate(_call_payload())
    assert parsed.rank is not None and parsed.rank.rerank.action == "call"


@pytest.mark.parametrize(
    ("name", "call"),
    [
        ("an api key", {"api_key": "x"}),
        ("a base url", {"base_url": "https://example.invalid"}),
        ("a token", {"token": "x"}),
        ("local_bm25", {"provider": "local_bm25"}),
        ("an empty model", {"model": ""}),
        ("an integer flag", {"want_spans": 1}),
        ("a zero timeout", {"timeout_ms": 0}),
        ("an empty detail", {"detail": ""}),
        ("a query beyond the bound", {"query": "x" * 65537}),
        ("a record status on a call", {"status": "ok"}),
    ],
)
def test_a_call_action_rejects(name, call):
    with pytest.raises(ValidationError):
        RetrieveSearchPayload.model_validate(_call_payload(**call))


def _rank_result(**rerank: Any) -> dict[str, Any]:
    decision = {"decision": "answer", "basis": "none", "reason": "above_similarity_floor", "top_score": 0.9, "threshold": 0.3, "cell_key": None}
    return {"rerank": {"status": "ok", **rerank}, "refusal": {"decision": decision, "gate": dict(decision, decision="not_applied")}}


def test_the_result_carries_scores_order_spans_usage_or_unserved():
    RetrieveResult.model_validate(_result(rank=_rank_result(scores=[0.5], order=[0], spans=[[{"start": 0, "end": 2, "score": 0.25}]], usage={"search_units": 1.5})))
    RetrieveResult.model_validate(_result(rank={"unserved": "rerank_key_missing"}))
    dumped = RetrieveResult.model_validate(_result(rank={"unserved": "rerank_unconfigured"})).model_dump(mode="json")
    assert dumped["rank"] == {"unserved": "rerank_unconfigured"}


@pytest.mark.parametrize(
    ("name", "rank"),
    [
        ("a non-finite score", _rank_result(scores=[math.inf], order=[0])),
        ("a negative order index", _rank_result(scores=[0.5], order=[-1])),
        ("a float span start", _rank_result(spans=[[{"start": 0.5, "end": 2, "score": 0.25}]])),
        ("usage with 65 entries", _rank_result(usage={f"k{i}": 1 for i in range(65)})),
        ("a usage key of 257 characters", _rank_result(usage={"k" * 257: 1})),
        ("an unknown unserved code", {"unserved": "rerank_down"}),
    ],
)
def test_the_rank_result_rejects(name, rank):
    with pytest.raises(ValidationError):
        RetrieveResult.model_validate(_result(rank=rank))
