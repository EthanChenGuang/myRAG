"""Phase 8: the retrieval wire. Loopback guard (D-13), error mapping (T-08-08, T-08-68) and the eval worker's stage-3 transform routes;
the authenticated retrieve route and its request bounds are in test_retrieve_route.py (plan 08-20). Async cases are sync tests over asyncio.run with httpx.MockTransport or httpx.ASGITransport, no plugin."""

from __future__ import annotations

import asyncio
import json
from typing import Any

import httpx
import pytest
from pydantic import SecretStr

from rag_sidecar.ingest.supabase_url import assert_supabase_api_url
from rag_sidecar.retrieval.eval_app import create_eval_app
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
SERVICE_KEY = "fixture-service-key-0123456789-abcdef"
SECRET = "w" * 32
MESSAGE_TEXT = "relation fixture_private_table does not exist near secret fixture words"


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
        _call_rpc(client, "hybrid_search_translations", {})
    assert seen == []
    assert client.calls == 0


def test_the_allow_list_is_exactly_the_three_search_functions():
    from rag_sidecar.retrieval import rpc_client

    assert rpc_client.ALLOWED_FUNCTIONS == frozenset({"hybrid_search_chunks", "rag_bm25_search_chunks", "rag_lexstats_status"})


def test_rpc_json_checks_the_allow_list_before_sending():
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={})

    client = _mock_client(handler)

    async def run():
        try:
            return await client.rpc_json("hybrid_search_translations", {})
        finally:
            await client._client.aclose()

    with pytest.raises(ValueError, match="not allowed"):
        asyncio.run(run())
    assert seen == []
    assert client.calls == 0


def _call_rpc_json(client: RetrievalRpcClient, fn: str = "rag_lexstats_status"):
    async def run():
        try:
            return await client.rpc_json(fn, {"p_tenant_key": "s:default"})
        finally:
            await client._client.aclose()

    return asyncio.run(run())


@pytest.mark.parametrize(
    "body",
    [{"state": "ready", "chunk_count": 3}, [{"rag_lexstats_status": {"state": "ready"}}], "ready", 7, 2.5, True, None],
)
def test_rpc_json_returns_the_parsed_value_as_it_is(body: Any):
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, content=json.dumps(body).encode(), headers={"content-type": "application/json"})

    client = _mock_client(handler)
    assert _call_rpc_json(client) == body
    assert client.calls == 1


@pytest.mark.parametrize("status", [200, 204])
def test_rpc_json_reads_an_empty_body_as_none(status: int):
    client = _mock_client(lambda _request: httpx.Response(status))
    assert _call_rpc_json(client) is None


def test_rpc_still_refuses_a_non_list_and_counts_the_call():
    client = _mock_client(lambda _request: httpx.Response(200, json={"state": "ready"}))
    with pytest.raises(RetrievalRpcError) as caught:
        _call_rpc(client, "rag_bm25_search_chunks", {"p_tenant_key": "s:default"})
    assert caught.value.code == "unexpected_shape"
    assert caught.value.marker is None
    assert client.calls == 1


def test_rpc_returns_an_empty_list_for_a_null_body():
    client = _mock_client(lambda _request: httpx.Response(200, content=b"null", headers={"content-type": "application/json"}))
    assert _call_rpc(client) == []


@pytest.mark.parametrize(
    ("message", "marker"),
    [
        ("lexical_stats_not_ready: " + MESSAGE_TEXT, "lexical_stats_not_ready"),
        (MESSAGE_TEXT + " lexical_cluster_stats_not_ready", "lexical_cluster_stats_not_ready"),
        ("lexical_stats_not_ready and lexical_cluster_stats_not_ready", "lexical_cluster_stats_not_ready"),
        ("lexical_cluster_stats_not_ready, lexical_stats_not_ready", "lexical_cluster_stats_not_ready"),
        (MESSAGE_TEXT, None),
        ("", None),
    ],
)
def test_an_error_answer_carries_a_marker_from_the_closed_set_and_never_its_text(message: str, marker: str | None):
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(400, json={"code": "P0001", "message": message, "details": MESSAGE_TEXT, "hint": MESSAGE_TEXT})

    with pytest.raises(RetrievalRpcError) as caught:
        _call_rpc(_mock_client(handler), "rag_bm25_search_chunks", {"p_tenant_key": "s:default"})
    assert caught.value.marker == marker
    assert (caught.value.status, caught.value.code) == (400, "P0001")
    for text in (str(caught.value), repr(caught.value), repr(vars(caught.value))):
        assert MESSAGE_TEXT not in text
        assert "fixture_private_table" not in text


@pytest.mark.parametrize(
    "body",
    [
        {"code": "P0001", "message": ["lexical_stats_not_ready"]},
        {"code": "P0001", "details": "lexical_stats_not_ready"},
        {"code": "P0001", "hint": "lexical_cluster_stats_not_ready"},
        ["lexical_stats_not_ready"],
    ],
)
def test_the_marker_is_read_from_a_string_message_only(body: Any):
    client = _mock_client(lambda _request: httpx.Response(400, json=body))
    with pytest.raises(RetrievalRpcError) as caught:
        _call_rpc(client)
    assert caught.value.marker is None


def test_a_non_json_error_body_has_no_marker():
    client = _mock_client(lambda _request: httpx.Response(400, text="lexical_stats_not_ready"))
    with pytest.raises(RetrievalRpcError) as caught:
        _call_rpc(client)
    assert caught.value.marker is None
    assert caught.value.code == "unknown"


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


# --- the eval worker (stage-3 transform routes); the retrieve route moved to test_retrieve_route.py (plan 08-20) ---


def _settings(secret: str | None = SECRET) -> SidecarSettings:
    return SidecarSettings(secret=SecretStr(secret) if secret is not None else None)


def _post(app, body: Any, headers: dict[str, str] | None, path: str) -> httpx.Response:
    async def run():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://worker") as http:
            return await http.post(path, json=body, headers=headers or {})

    return asyncio.run(run())


AUTH = {"x-sidecar-secret": SECRET}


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
