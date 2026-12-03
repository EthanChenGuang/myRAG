"""Phase 8 stage 1: the retrieval wire. Loopback guard (D-13), error mapping, worker authentication and request bounds (T-08-07,
T-08-08, T-08-68). Async cases are sync tests over asyncio.run with httpx.MockTransport or httpx.ASGITransport, no plugin."""

from __future__ import annotations

import asyncio
import copy
from typing import Any

import httpx
import pytest
from pydantic import SecretStr

from rag_sidecar.ingest.supabase_url import assert_supabase_api_url
from rag_sidecar.retrieval.eval_app import create_eval_app
from rag_sidecar.retrieval.models import CoreResult
from rag_sidecar.retrieval.rpc_client import (
    NonLoopbackUrlError,
    RetrievalRpcClient,
    RetrievalRpcError,
    RetrievalRpcTransient,
    assert_loopback_url,
)
from rag_sidecar.retrieval.transform.group import NativeQueryTransformer
from rag_sidecar.retrieval.transform.llm import FakeQueryLlm, FakeQueryLlmTable
from rag_sidecar.retrieval.transform.protocol import CondenseInput
from rag_sidecar.settings import SidecarSettings

EDGE_URL = "http://127.0.0.1:54321"
CHUNK_A = "00000000-0000-4000-8000-00000000000a"
CHUNK_B = "00000000-0000-4000-8000-00000000000b"
DOCUMENT = "00000000-0000-4000-8000-0000000000d1"
SERVICE_KEY = "fixture-service-key-0123456789-abcdef"
SECRET = "w" * 32
PATH = "/v1/eval/retrieve-core"
MESSAGE_TEXT = "relation fixture_private_table does not exist near secret fixture words"


def _row(chunk_id: str, rank: int, similarity: float) -> dict[str, Any]:
    return {
        "leg": "dense",
        "rank": rank,
        "chunk_id": chunk_id,
        "document_id": DOCUMENT,
        "content": f"fixture content {rank}",
        "metadata": {},
        "chunk_index": rank - 1,
        "similarity": similarity,
        "document_filename": "fixture.md",
        "document_created_at": "2026-01-01T00:00:00+00:00",
        "dense_mode": "exact",
    }


def core_request_body() -> dict[str, Any]:
    return {
        "tenant_key": "s:default",
        "access": {"mode": "off", "keys": []},
        "scan": {"iterative_scan": "off", "exact_scan_cutoff": 0},
        "params": {
            "rrf_k": 60,
            "leg_weight_dense": 1.0,
            "leg_weight_lexical": 1.0,
            "rerank_input_cap": 75,
            "dedupe_by_parent": False,
        },
        "timeouts_ms": {"search": 5000, "fuse": 1000, "dedupe": 1000},
        "variants": [
            {
                "index": 0,
                "embedding_profile_id": "openai-3-small-1536",
                "dense_vector": [0.25, -0.5, 0.125],
                "lexical_tokens": [],
                "lexical_languages": None,
                "dense_limit": 75,
                "lexical_limit": 75,
                "filters": {"current_only": True},
            }
        ],
    }


def _mock_client(handler) -> RetrievalRpcClient:
    return RetrievalRpcClient(
        base_url=EDGE_URL, service_key=SERVICE_KEY, client=httpx.AsyncClient(transport=httpx.MockTransport(handler))
    )


def _call_rpc(client: RetrievalRpcClient, fn: str = "hybrid_search_chunks", args: dict[str, Any] | None = None):
    async def run():
        try:
            return await client.rpc(fn, args if args is not None else {"p_tenant_key": "s:default"})
        finally:
            await client._client.aclose()

    return asyncio.run(run())


# --- loopback guard (D-13, T-08-68) ---


@pytest.mark.parametrize("url", ["https://abcdefgh.supabase.co", "http://10.0.0.5:54321", "https://example.com"])
def test_retrieval_client_refuses_non_loopback_hosts(url: str):
    with pytest.raises(NonLoopbackUrlError):
        RetrievalRpcClient(base_url=url, service_key=SERVICE_KEY)
    with pytest.raises(NonLoopbackUrlError):
        assert_loopback_url(url)


def test_loopback_guard_refuses_a_project_url_the_supabase_check_accepts():
    url = "https://abcdefgh.supabase.co"
    assert assert_supabase_api_url(url) == url
    with pytest.raises(NonLoopbackUrlError):
        assert_loopback_url(url)


@pytest.mark.parametrize(
    "url",
    ["http://127.0.0.1@abcdefgh.supabase.co", "http://localhost.example.com:54321", "http://127.0.0.2:54321", ""],
)
def test_loopback_guard_refuses_look_alike_hosts(url: str):
    with pytest.raises(NonLoopbackUrlError):
        assert_loopback_url(url)


@pytest.mark.parametrize("url", ["http://127.0.0.1:54321", "http://localhost:54321"])
def test_retrieval_client_accepts_loopback_hosts(url: str):
    assert assert_loopback_url(url) == url
    client = RetrievalRpcClient(base_url=url, service_key=SERVICE_KEY)
    assert repr(client) == f"RetrievalRpcClient(base_url={url!r})"
    asyncio.run(client.aclose())


# --- allow-list ---


def test_retrieval_client_refuses_a_function_outside_the_allow_list_before_sending():
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json=[])

    client = _mock_client(handler)
    with pytest.raises(ValueError, match="not allowed"):
        _call_rpc(client, "rag_bm25_search_chunks", {})
    assert seen == []
    assert client.calls == 0


# --- error mapping (T-08-08) ---


def test_postgrest_error_body_becomes_status_and_code_only():
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(400, json={"code": "P0001", "message": MESSAGE_TEXT, "details": MESSAGE_TEXT, "hint": None})

    with pytest.raises(RetrievalRpcError) as caught:
        _call_rpc(_mock_client(handler))

    assert (caught.value.status, caught.value.code) == (400, "P0001")
    assert MESSAGE_TEXT not in str(caught.value)
    assert "fixture_private_table" not in repr(caught.value)


def test_non_json_error_body_gives_code_unknown():
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(502, text=f"<html>{MESSAGE_TEXT}</html>")

    with pytest.raises(RetrievalRpcError) as caught:
        _call_rpc(_mock_client(handler))

    assert (caught.value.status, caught.value.code) == (502, "unknown")
    assert MESSAGE_TEXT not in str(caught.value)


def test_an_overlong_or_non_identifier_code_reads_unknown():
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(400, json={"code": MESSAGE_TEXT, "message": "x"})

    with pytest.raises(RetrievalRpcError) as caught:
        _call_rpc(_mock_client(handler))

    assert caught.value.code == "unknown"


def test_transport_timeout_raises_transient():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("fixture timeout", request=request)

    with pytest.raises(RetrievalRpcTransient):
        _call_rpc(_mock_client(handler))


def test_service_key_is_absent_from_repr_and_every_error_text():
    def failing(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(401, json={"code": "PGRST301", "message": f"bad key {SERVICE_KEY}"})

    def timing_out(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectTimeout("fixture", request=request)

    client = _mock_client(failing)
    assert SERVICE_KEY not in repr(client)
    texts: list[str] = []
    with pytest.raises(RetrievalRpcError) as rpc_error:
        _call_rpc(client)
    texts += [str(rpc_error.value), repr(rpc_error.value)]
    with pytest.raises(RetrievalRpcTransient) as transient:
        _call_rpc(_mock_client(timing_out))
    texts += [str(transient.value), repr(transient.value)]
    with pytest.raises(NonLoopbackUrlError) as refused:
        RetrievalRpcClient(base_url="https://abcdefgh.supabase.co", service_key=SERVICE_KEY)
    texts += [str(refused.value), repr(refused.value)]
    assert all(SERVICE_KEY not in text for text in texts)


# --- worker authentication and request bounds ---


def _settings(secret: str | None = SECRET) -> SidecarSettings:
    return SidecarSettings(secret=SecretStr(secret) if secret is not None else None)


def _post(app, body: Any, headers: dict[str, str] | None = None, path: str = PATH) -> httpx.Response:
    async def run():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://worker") as http:
            return await http.post(path, json=body, headers=headers or {})

    return asyncio.run(run())


def _get(app, path: str) -> httpx.Response:
    async def run():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://worker") as http:
            return await http.get(path)

    return asyncio.run(run())


AUTH = {"x-sidecar-secret": SECRET}


def test_worker_answers_401_without_the_secret_header():
    response = _post(create_eval_app(_settings()), core_request_body())
    assert response.status_code == 401


def test_worker_answers_401_with_a_wrong_secret():
    response = _post(create_eval_app(_settings()), core_request_body(), {"x-sidecar-secret": "x" * 32})
    assert response.status_code == 401


@pytest.mark.parametrize("secret", [None, "s" * 31])
def test_worker_answers_503_when_the_secret_is_unset_or_short(secret: str | None):
    app = create_eval_app(_settings(secret))
    response = _post(app, core_request_body(), {"x-sidecar-secret": secret or ""})
    assert response.status_code == 503


def test_worker_health_needs_no_secret():
    response = _get(create_eval_app(_settings()), "/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_worker_accepts_a_32_character_secret():
    # No client configured: authentication passes and the route answers rpc_not_configured, building no client.
    response = _post(create_eval_app(_settings()), core_request_body(), AUTH)
    assert response.status_code == 503
    assert response.json() == {"error": "rpc_not_configured"}


def test_worker_refuses_an_unknown_body_field_without_echoing_it():
    body = core_request_body()
    body["unexpected_field"] = "fixture-echo-probe"
    response = _post(create_eval_app(_settings()), body, AUTH)
    assert response.status_code == 422
    assert response.json() == {"error": "invalid_request"}
    assert "fixture-echo-probe" not in response.text


def _oversized(kind: str) -> dict[str, Any]:
    body = copy.deepcopy(core_request_body())
    variant = body["variants"][0]
    if kind == "variants":
        body["variants"] = [dict(variant, index=index) for index in range(17)]
    elif kind == "vector":
        variant["dense_vector"] = [0.001] * 4097
    elif kind == "tokens":
        variant["lexical_tokens"] = ["token"] * 257
    elif kind == "dense_limit":
        variant["dense_limit"] = 501
    elif kind == "lexical_limit":
        variant["lexical_limit"] = -1
    elif kind == "rerank_cap":
        body["params"]["rerank_input_cap"] = 501
    elif kind == "timeout_zero":
        body["timeouts_ms"]["search"] = 0
    elif kind == "timeout_high":
        body["timeouts_ms"]["dedupe"] = 60001
    return body


@pytest.mark.parametrize(
    "kind", ["variants", "vector", "tokens", "dense_limit", "lexical_limit", "rerank_cap", "timeout_zero", "timeout_high"]
)
def test_worker_refuses_out_of_range_sizes_with_422(kind: str):
    response = _post(create_eval_app(_settings()), _oversized(kind), AUTH)
    assert response.status_code == 422
    assert response.json() == {"error": "invalid_request"}


def test_worker_refuses_a_non_finite_vector_component():
    body = core_request_body()
    content = httpx.Request("POST", "http://worker", json=body).content.decode().replace("0.25", "NaN", 1)

    async def run():
        transport = httpx.ASGITransport(app=create_eval_app(_settings()))
        async with httpx.AsyncClient(transport=transport, base_url="http://worker") as http:
            return await http.post(PATH, content=content, headers={**AUTH, "content-type": "application/json"})

    response = asyncio.run(run())
    assert response.status_code == 422
    assert response.json() == {"error": "invalid_request"}


def test_worker_accepts_requests_at_the_bounds():
    body = copy.deepcopy(core_request_body())
    body["variants"] = [dict(body["variants"][0], index=index) for index in range(16)]
    body["variants"][0]["dense_vector"] = [0.001] * 4096
    body["variants"][0]["lexical_tokens"] = ["token"] * 256
    body["variants"][0]["dense_limit"] = 500
    body["params"]["rerank_input_cap"] = 500
    body["timeouts_ms"] = {"search": 60000, "fuse": 1, "dedupe": 60000}
    calls: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return httpx.Response(200, json=[])

    response = _post(create_eval_app(_settings(), rpc_client=_mock_client(handler)), body, AUTH)
    assert response.status_code == 200
    assert len(calls) == 16


# --- worker cases that reach the core (injected client, no lifespan) ---


def test_worker_serves_a_core_result_with_an_injected_client():
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=[_row(CHUNK_A, 1, 0.91), _row(CHUNK_B, 2, 0.42)])

    response = _post(create_eval_app(_settings(), rpc_client=_mock_client(handler)), core_request_body(), AUTH)
    assert response.status_code == 200
    result = CoreResult.model_validate(response.json())
    assert [hit.hit.chunk_id for hit in result.fused_hits] == [CHUNK_A, CHUNK_B]


def test_worker_maps_stage_failed_to_500_with_three_keys_only():
    async def slow(_request: httpx.Request) -> httpx.Response:
        await asyncio.sleep(1.0)
        return httpx.Response(200, json=[])

    body = core_request_body()
    body["timeouts_ms"]["search"] = 20
    response = _post(create_eval_app(_settings(), rpc_client=_mock_client(slow)), body, AUTH)
    assert response.status_code == 500
    assert response.json() == {"error": "stage_failed", "stage": "search", "reason": "timeout"}


def test_worker_maps_an_rpc_error_to_502_with_the_code_only():
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(400, json={"code": "P0001", "message": MESSAGE_TEXT})

    response = _post(create_eval_app(_settings(), rpc_client=_mock_client(handler)), core_request_body(), AUTH)
    assert response.status_code == 502
    assert response.json() == {"error": "rpc_failed", "code": "P0001", "status": 400}
    assert MESSAGE_TEXT not in response.text
    assert SERVICE_KEY not in response.text


def test_worker_maps_an_rpc_transport_failure_to_504():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("fixture", request=request)

    response = _post(create_eval_app(_settings(), rpc_client=_mock_client(handler)), core_request_body(), AUTH)
    assert response.status_code == 504
    assert response.json() == {"error": "rpc_unavailable"}


def test_worker_reply_never_carries_the_vector_or_tokens():
    body = core_request_body()
    body["variants"][0]["lexical_tokens"] = ["fixtureprobetoken"]

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(400, json={"code": "P0001", "message": "fixtureprobetoken"})

    response = _post(create_eval_app(_settings(), rpc_client=_mock_client(handler)), body, AUTH)
    assert "fixtureprobetoken" not in response.text
    assert "0.125" not in response.text


# --- stage 3: the transform routes (plan 08-15), fake query LLM only ---

CONDENSE_PATH = "/v1/eval/query/condense"
GROUP_PATH = "/v1/eval/query/group"
FIXTURE_FOLLOW_UP = "What accuracy does it have?"
FIXTURE_STANDALONE = "What accuracy does the XR-5100 reference thermometer have?"
FIXTURE_HISTORY = [
    {"role": "user", "content": "Tell me about the XR-5100 reference thermometer."},
    {"role": "assistant", "content": "The XR-5100 is a reference thermometer."},
]


def _fake(entries: list[dict[str, Any]]) -> FakeQueryLlm:
    return FakeQueryLlm(FakeQueryLlmTable.model_validate({"version": 1, "entries": entries}))


def _base(query: str = "probe question about refunds") -> dict[str, Any]:
    return {"query": query, "language": "en", "protected_tokens": []}


class _InFlight:
    """A QueryLlm wrapper that counts calls running at the same time (D-04: the group runs its transforms concurrently)."""

    def __init__(self, inner: FakeQueryLlm) -> None:
        self._inner = inner
        self.running = 0
        self.peak = 0

    @property
    def model(self) -> str:
        return self._inner.model

    async def generate(self, request, output, timeout_s):
        self.running += 1
        self.peak = max(self.peak, self.running)
        try:
            await asyncio.sleep(0.05)
            return await self._inner.generate(request, output, timeout_s)
        finally:
            self.running -= 1


def test_condense_route_answers_the_default_fixture_table_without_any_setting():
    # No injected model and no env: the worker builds the fake from the fixture table the harness reads.
    body = {**_base(FIXTURE_FOLLOW_UP), "history": FIXTURE_HISTORY}
    response = _post(create_eval_app(_settings()), body, AUTH, CONDENSE_PATH)
    assert response.status_code == 200
    reply = response.json()
    assert reply["condense"]["outcome"] == "result"
    assert reply["condense"]["result"]["standalone"] == FIXTURE_STANDALONE
    assert reply["condense"]["result"]["pass_through"] is False


def test_condense_route_equals_the_direct_python_condense():
    body = {**_base(FIXTURE_FOLLOW_UP), "history": FIXTURE_HISTORY}
    direct = asyncio.run(NativeQueryTransformer(FakeQueryLlm()).condense(CondenseInput.model_validate(body)))
    response = _post(create_eval_app(_settings(), query_llm=FakeQueryLlm()), body, AUTH, CONDENSE_PATH)
    assert response.json() == {"condense": {"outcome": "result", "result": direct.model_dump(mode="json")}}


@pytest.mark.parametrize(("fail", "kind"), [("error", "error"), ("invalid", "invalid_output")])
def test_condense_route_answers_the_llm_error_kind_and_no_text(fail: str, kind: str):
    query = "fixture probe condense failure"
    llm = _fake([{"transform": "condense", "query": query, "fail": fail}])
    body = {**_base(query), "history": FIXTURE_HISTORY}
    response = _post(create_eval_app(_settings(), query_llm=llm), body, AUTH, CONDENSE_PATH)
    assert response.status_code == 200
    assert response.json() == {"condense": {"outcome": "error", "error": {"transform": "condense", "kind": kind}}}
    assert query not in response.text


def test_group_route_runs_its_transforms_concurrently_and_answers_each_one():
    query = "fixture probe group question"
    llm = _InFlight(
        _fake(
            [
                {"transform": "expand", "query": query, "output": {"queries": ["fixture probe variant one"]}},
                {"transform": "decompose", "query": query, "output": {"questions": []}},
            ]
        )
    )
    body = {
        "expand": {**_base(query), "max_items": 1},
        "hyde": _base(query),
        "decompose": _base(query),
        "translate": {**_base(query), "targets": ["it"]},
    }
    response = _post(create_eval_app(_settings(), query_llm=llm), body, AUTH, GROUP_PATH)
    assert response.status_code == 200
    reply = response.json()
    assert set(reply) == {"expand", "hyde", "decompose", "translate"}
    assert all(outcome["outcome"] == "result" for outcome in reply.values())
    assert [variant["text"] for variant in reply["expand"]["result"]["variants"]] == ["fixture probe variant one"]
    assert llm.peak == 4


def test_group_route_answers_only_the_transforms_the_call_carried():
    query = "fixture probe single transform"
    response = _post(create_eval_app(_settings(), query_llm=_fake([])), {"hyde": _base(query)}, AUTH, GROUP_PATH)
    assert response.status_code == 200
    reply = response.json()
    assert set(reply) == {"hyde"}
    assert reply["hyde"]["result"]["variant"]["text"] == query


def test_group_route_reports_an_unsupported_input_per_transform_and_serves_the_others():
    query = "fixture probe unsupported inputs"
    body = {
        "expand": {**_base(query), "max_items": 1},
        "decompose": {**_base(query), "subq_filter_addendum": "fixture addendum"},
        "translate": {**_base(query), "targets": ["it"], "glossary_lines": ["fixture => fixture"]},
    }
    response = _post(create_eval_app(_settings(), query_llm=_fake([])), body, AUTH, GROUP_PATH)
    assert response.status_code == 200
    reply = response.json()
    assert reply["expand"]["outcome"] == "result"
    assert reply["decompose"] == {"outcome": "error", "error": {"transform": "decompose", "kind": "unsupported"}}
    assert reply["translate"] == {"outcome": "error", "error": {"transform": "translate", "kind": "unsupported"}}


def test_group_route_maps_a_timed_out_call_to_aborted():
    query = "fixture probe slow expand"
    llm = _fake([{"transform": "expand", "query": query, "delay_ms": 2000}])
    body = {"expand": {**_base(query), "max_items": 1, "budget_ms": 20}}
    response = _post(create_eval_app(_settings(), query_llm=llm), body, AUTH, GROUP_PATH)
    assert response.json() == {"expand": {"outcome": "error", "error": {"transform": "expand", "kind": "aborted"}}}


ZERO_SUB_QUESTION_LIMITS = {"variant_max_chars": 500, "variant_max_ratio": 4, "max_sub_questions": 0}


def test_transform_routes_accept_max_sub_questions_zero_as_the_query_params_contract_does():
    # Stage-3 WR-02: QueryParams allows max_sub_questions 0 (ge=0); the TS adapter sends the limits on every transform input.
    app = create_eval_app(_settings(), query_llm=FakeQueryLlm())
    condense = {**_base(FIXTURE_FOLLOW_UP), "history": FIXTURE_HISTORY, "limits": ZERO_SUB_QUESTION_LIMITS}
    response = _post(app, condense, AUTH, CONDENSE_PATH)
    assert response.status_code == 200
    assert response.json()["condense"]["result"]["standalone"] == FIXTURE_STANDALONE

    query = "fixture probe zero sub-questions"
    llm = _fake([{"transform": "decompose", "query": query, "output": {"questions": ["fixture part one", "fixture part two"]}}])
    group = {
        "expand": {**_base(query), "max_items": 1, "limits": ZERO_SUB_QUESTION_LIMITS},
        "decompose": {**_base(query), "limits": ZERO_SUB_QUESTION_LIMITS},
    }
    response = _post(create_eval_app(_settings(), query_llm=llm), group, AUTH, GROUP_PATH)
    assert response.status_code == 200
    reply = response.json()
    assert reply["expand"]["outcome"] == "result"
    # Native TS caps the sub-questions to none: no variant, one cap skip counting both.
    assert reply["decompose"]["result"]["variants"] == []
    assert reply["decompose"]["result"]["skipped"] == [{"kind": "decompose", "reason": "cap", "index": None, "count": 2}]


def test_transform_limits_still_refuse_a_negative_max_sub_questions():
    body = {**_base(), "limits": {**ZERO_SUB_QUESTION_LIMITS, "max_sub_questions": -1}}
    response = _post(create_eval_app(_settings(), query_llm=_fake([])), {"hyde": body}, AUTH, GROUP_PATH)
    assert response.status_code == 422


def test_group_route_refuses_an_empty_call_and_unknown_fields_without_echoing_them():
    app = create_eval_app(_settings(), query_llm=_fake([]))
    assert _post(app, {}, AUTH, GROUP_PATH).json() == {"error": "invalid_request"}
    probe = {"hyde": {**_base(), "fixture_echo_probe": "fixture-echo-probe"}}
    response = _post(app, probe, AUTH, GROUP_PATH)
    assert response.status_code == 422
    assert response.json() == {"error": "invalid_request"}
    assert "fixture-echo-probe" not in response.text


@pytest.mark.parametrize("path", [CONDENSE_PATH, GROUP_PATH])
def test_transform_routes_need_the_secret(path: str):
    response = _post(create_eval_app(_settings(), query_llm=_fake([])), {"hyde": _base()}, None, path)
    assert response.status_code == 401
