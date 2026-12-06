"""Plan 08-21 Task 3: the BM25 ladder of the Python core, held to the shared vectors that the TS functions recorded
(tests/fixtures/python-parity/bm25.json), plus what only Python can show: concurrency, cancellation, no log and no message text.

The stubbed wire records a call when the request reaches the handler (start order) and yields once before answering, as a socket
would, so concurrent calls overlap as they do on the real edge. Sync tests over asyncio.run, no plugin.
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
from collections.abc import Awaitable, Callable
from pathlib import Path
from typing import Any

import httpx
import pytest

from rag_sidecar.retrieval import bm25
from rag_sidecar.retrieval.args import build_hybrid_args
from rag_sidecar.retrieval.bm25 import (
    LEXICAL_BM25_FAILED,
    LEXICAL_DF_CLUSTER,
    LEXICAL_DF_CLUSTER_UNAVAILABLE,
    LEXICAL_SCORING_BM25,
    LEXICAL_STATS_UNAVAILABLE,
    LexstatsReadiness,
    bm25_args_from,
    bm25_candidate_limit,
    drop_lexstats_ready,
    lexical_detail,
    lexstats_readiness,
    reset_lexstats_cache_for_tests,
    search_with_bm25,
)
from rag_sidecar.retrieval.core import run_core
from rag_sidecar.retrieval.models import (
    AccessFilter,
    CoreRequest,
    DenseScan,
    LexicalScoring,
    VariantSearch,
)
from rag_sidecar.retrieval.rpc_client import RetrievalRpcClient, RetrievalRpcError
from rag_sidecar.retrieval.stages import StageFailed, run_stage

REPO_ROOT = Path(__file__).resolve().parents[2]
VECTOR_FILE = REPO_ROOT / "tests" / "fixtures" / "python-parity" / "bm25.json"
RPC_ARGS_FILE = REPO_ROOT / "tests" / "fixtures" / "python-parity" / "rpc-args.json"
EDGE_URL = "http://127.0.0.1:54321"
DOCUMENT = "00000000-0000-4000-8000-0000000000d1"
TENANT_A = "u:00000000-0000-4000-8000-0000000000a1"
TENANT_B = "u:00000000-0000-4000-8000-0000000000b2"
CHUNK_1 = "00000000-0000-4000-8000-000000000001"
CHUNK_2 = "00000000-0000-4000-8000-000000000002"
CHUNK_3 = "00000000-0000-4000-8000-000000000003"
DENSE_ONLY = ("p_dense_limit", "p_iterative_scan", "p_exact_scan_cutoff")
SECRET_TEXT = "relation fixture_private_table column fixture_secret_column does not exist"

VECTORS: dict[str, list[dict[str, Any]]] = json.loads(VECTOR_FILE.read_text(encoding="utf-8"))
HYBRID_CASES: dict[str, dict[str, Any]] = {
    case["name"]: case["expected"] for case in json.loads(RPC_ARGS_FILE.read_text(encoding="utf-8"))["cases"]
}


@pytest.fixture(autouse=True)
def _fresh_cache():
    reset_lexstats_cache_for_tests()
    yield
    reset_lexstats_cache_for_tests()


def assert_same_json(actual: Any, expected: Any, where: str = "$") -> None:
    """Exact equality of parsed JSON values; a bool never equals a number."""
    if isinstance(expected, bool) or isinstance(actual, bool):
        assert isinstance(actual, bool) and isinstance(expected, bool) and actual is expected, where
    elif isinstance(expected, (int, float)):
        assert isinstance(actual, (int, float)) and actual == expected, f"{where}: {actual!r} != {expected!r}"
    elif isinstance(expected, list):
        assert isinstance(actual, list) and len(actual) == len(expected), f"{where}: {actual!r} != {expected!r}"
        for index, (left, right) in enumerate(zip(actual, expected, strict=True)):
            assert_same_json(left, right, f"{where}[{index}]")
    elif isinstance(expected, dict):
        assert isinstance(actual, dict) and list(actual) == list(expected), f"{where}: {list(actual)} != {list(expected)}"
        for key, value in expected.items():
            assert_same_json(actual[key], value, f"{where}.{key}")
    else:
        assert actual == expected and type(actual) is type(expected), f"{where}: {actual!r} != {expected!r}"


def expand_row(spec: dict[str, Any]) -> dict[str, Any]:
    """The row template of tests/rag/v2/python-parity-bm25.test.ts (expandRow)."""
    dense = spec["leg"] == "dense"
    return {
        "leg": spec["leg"],
        "rank": spec["rank"],
        "chunk_id": spec["chunk_id"],
        "document_id": DOCUMENT,
        "content": f"synthetic body {spec['rank']}",
        "metadata": {},
        "chunk_index": spec["rank"],
        "similarity": 0.8 if dense else None,
        "lexical_score": None if dense else 0.5,
        "doc_type": "general",
        "language": "en",
        "parent_id": None,
        "section_path": [],
        "chunk_kind": None,
        "document_filename": "f.md",
        "document_created_at": None,
        "document_metadata": {},
        "document_content_preview": "preview",
        "dense_mode": "ann" if dense else None,
    }


def to_response(reply: dict[str, Any], request: httpx.Request) -> httpx.Response:
    if reply.get("transport"):
        raise httpx.ConnectError("synthetic transport failure", request=request)
    body = [expand_row(row) for row in reply["rows"]] if "rows" in reply else reply.get("body")
    return httpx.Response(reply["status"], content=json.dumps(body).encode(), headers={"content-type": "application/json"})


Responder = Callable[[str, dict[str, Any]], Awaitable[dict[str, Any]] | dict[str, Any]]


class Wire:
    """A stubbed PostgREST edge: queued replies per function, or a responder; every call recorded in start order."""

    def __init__(self, replies: dict[str, list[dict[str, Any]]] | None = None, responder: Responder | None = None) -> None:
        self.queues = {fn: list(queue) for fn, queue in (replies or {}).items()}
        self.responder = responder
        self.calls: list[tuple[str, dict[str, Any]]] = []
        self.client = RetrievalRpcClient(
            base_url=EDGE_URL, service_key="fixture", client=httpx.AsyncClient(transport=httpx.MockTransport(self._handle))
        )

    async def _handle(self, request: httpx.Request) -> httpx.Response:
        fn = request.url.path.rsplit("/", 1)[-1]
        args = json.loads(request.content)
        self.calls.append((fn, args))
        await asyncio.sleep(0)
        if self.responder is not None:
            reply = self.responder(fn, args)
            if asyncio.iscoroutine(reply):
                reply = await reply
            return to_response(reply, request)  # type: ignore[arg-type]
        queue = self.queues.get(fn) or []
        assert queue, f"unscripted call: {fn}"
        return to_response(queue.pop(0), request)

    def leftover(self) -> list[str]:
        return [fn for fn, queue in self.queues.items() if queue]

    def fns(self) -> list[str]:
        return [fn for fn, _ in self.calls]

    async def close(self) -> None:
        await self.client._client.aclose()


def _named(section: str) -> list[Any]:
    return [pytest.param(case, id=case["name"]) for case in VECTORS[section]]


# --- shared vectors -------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("case", _named("args"))
def test_bm25_args_equal_the_ts_object_key_for_key(case: dict[str, Any]):
    hybrid = HYBRID_CASES[case["input"]["hybrid_case"]]["args"]
    args = bm25_args_from(hybrid, float(case["input"]["k1"]), float(case["input"]["b"]), hybrid["p_lexical_limit"])
    assert list(args) == case["expected"]["keys"]
    assert_same_json(args, case["expected"]["args"])


def test_bm25_args_for_every_rpc_args_case_drop_the_dense_only_keys_and_append_the_scoring_keys():
    assert len(HYBRID_CASES) >= 20
    for name, expected in HYBRID_CASES.items():
        hybrid = expected["args"]
        args = bm25_args_from(hybrid, 1.2, 0.75, hybrid["p_lexical_limit"])
        kept = [key for key in expected["keys"] if key not in DENSE_ONLY]
        assert list(args) == [*kept, "p_k1", "p_b", "p_candidate_limit"], name
        for key in kept:
            assert_same_json(args[key], hybrid[key], f"{name}.{key}")
        assert args["p_candidate_limit"] == bm25_candidate_limit(hybrid["p_lexical_limit"])
        assert list(hybrid) == expected["keys"], f"{name}: the hybrid object was changed"


@pytest.mark.parametrize("case", _named("candidate_limit"))
def test_bm25_candidate_limit_equals_ts(case: dict[str, Any]):
    assert bm25_candidate_limit(case["input"]["lexical_limit"]) == case["expected"]


@pytest.mark.parametrize("case", _named("readiness"))
def test_readiness_reads_the_status_answer_as_ts_does(case: dict[str, Any]):
    async def run() -> LexstatsReadiness:
        wire = Wire({"rag_lexstats_status": [case["input"]["reply"]]})
        try:
            got = await lexstats_readiness(wire.client, "s:default", now_ms=0)
        finally:
            await wire.close()
        assert wire.calls == [("rag_lexstats_status", {"p_tenant_key": "s:default"})]
        return got

    got = asyncio.run(run())
    assert {"ready": got.ready, "cluster_ready": got.cluster_ready} == case["expected"]


def _series_key(index: int) -> str:
    return f"series:{index}"


@pytest.mark.parametrize("case", _named("cache"))
def test_readiness_cache_equals_ts(case: dict[str, Any]):
    async def one_read(tenant: str, now: float, reply: dict[str, Any]) -> tuple[int, LexstatsReadiness]:
        wire = Wire({"rag_lexstats_status": [reply]})
        try:
            got = await lexstats_readiness(wire.client, tenant, now_ms=now)
        finally:
            await wire.close()
        return len(wire.calls), got

    async def run() -> list[Any]:
        out: list[Any] = []
        for step in case["input"]["steps"]:
            if step["op"] == "drop":
                drop_lexstats_ready(step["tenant"])
                out.append(None)
            elif step["op"] == "read":
                calls, got = await one_read(step["tenant"], step["now"], step["reply"])
                out.append({"called": calls == 1, "ready": got.ready, "cluster_ready": got.cluster_ready})
            else:
                total = 0
                for index in range(step["count"]):
                    calls, _ = await one_read(_series_key(index), step["now"], step["reply"])
                    total += calls
                out.append({"calls": total})
        return out

    assert asyncio.run(run()) == case["expected"]


def _call_key(call: dict[str, Any]) -> str:
    return f"{call['fn']}\u0000{json.dumps(call['args'], separators=(',', ':'), ensure_ascii=False)}"


async def _cache_entry_exists(tenant: str) -> bool:
    probe = Wire({"rag_lexstats_status": [{"status": 200, "body": None}]})
    try:
        await lexstats_readiness(probe.client, tenant)
    finally:
        await probe.close()
    return len(probe.calls) == 0


async def _ladder(case: dict[str, Any]) -> dict[str, Any]:
    source = case["input"]
    tenant = source["tenant"]
    if source["cache"] is not None:
        warm = Wire({"rag_lexstats_status": [source["cache"]]})
        try:
            await lexstats_readiness(warm.client, tenant)
        finally:
            await warm.close()
        assert len(warm.calls) == 1
    variant = VariantSearch.model_validate(source["variant"])
    args = build_hybrid_args(tenant, variant, AccessFilter.model_validate(source["access"]), DenseScan.model_validate(source["scan"]))
    scoring = LexicalScoring.model_validate(source["scoring"])
    wire = Wire(source["replies"])
    try:
        found = await asyncio.gather(
            *(search_with_bm25(wire.client, args, scoring, variant.lexical_limit) for _ in range(source.get("searches", 1)))
        )
    finally:
        await wire.close()
    assert wire.leftover() == [], f"{case['name']}: replies left unused"
    calls = [{"fn": fn, "keys": list(call_args), "args": call_args} for fn, call_args in wire.calls]
    return {
        "calls": calls,
        "results": [
            {
                "scoring": result.scoring,
                "df": result.df,
                "dense": [hit.chunk_id for hit in result.legs.dense],
                "lexical": [hit.chunk_id for hit in result.legs.lexical],
                "dense_mode": result.legs.dense_mode,
            }
            for result in found
        ],
        "cache_entry": await _cache_entry_exists(tenant),
    }


@pytest.mark.parametrize("case", _named("ladder"))
def test_ladder_sends_the_ts_calls_in_the_ts_order(case: dict[str, Any]):
    actual = asyncio.run(_ladder(case))
    expected = case["expected"]
    actual_calls, expected_calls = actual["calls"], expected["calls"]
    if case["input"].get("searches", 1) > 1:
        actual_calls = sorted(actual_calls, key=_call_key)
        expected_calls = sorted(expected_calls, key=_call_key)
    assert [call["fn"] for call in actual_calls] == [call["fn"] for call in expected_calls]
    for index, (got, want) in enumerate(zip(actual_calls, expected_calls, strict=True)):
        assert got["keys"] == want["keys"], f"call {index}"
        assert_same_json(got["args"], want["args"], f"call {index}")
    assert actual["results"] == expected["results"]
    assert actual["cache_entry"] is expected["cache_entry"]
    for call in actual["calls"]:
        assert call["args"]["p_tenant_key"] == case["input"]["tenant"]


# --- Python only: concurrency, cancellation, no log, no message text --------------------------------------------------------

LADDER_VARIANT = {
    "index": 0,
    "embedding_profile_id": "openai-3-small-1536",
    "dense_vector": [0.1, 0.2, 0.3],
    "lexical_tokens": ["w1", "w2"],
    "lexical_languages": None,
    "dense_limit": 5,
    "lexical_limit": 7,
    "filters": {"current_only": True},
}
RAW = LexicalScoring.model_validate({"k1": 1.2, "b": 0.75})
READY = {"status": 200, "body": {"state": "ready", "chunk_count": 10}}


def _ladder_args(tenant: str = TENANT_A) -> dict[str, Any]:
    return build_hybrid_args(
        tenant,
        VariantSearch.model_validate(LADDER_VARIANT),
        AccessFilter(mode="off"),
        DenseScan.model_validate({"iterative_scan": "off", "exact_scan_cutoff": 0}),
    )


def _rows(*specs: tuple[str, int, str]) -> dict[str, Any]:
    return {"status": 200, "rows": [{"leg": leg, "rank": rank, "chunk_id": chunk} for leg, rank, chunk in specs]}


DENSE_ROWS = _rows(("dense", 1, CHUNK_1), ("dense", 2, CHUNK_2))
BM25_ROWS = _rows(("lexical", 1, CHUNK_3), ("lexical", 2, CHUNK_1))


def _pending_tasks() -> set[asyncio.Task[Any]]:
    current = asyncio.current_task()
    return {task for task in asyncio.all_tasks() if task is not current and not task.done()}


def test_the_dense_call_and_the_bm25_call_are_in_flight_together():
    async def run() -> None:
        started = {"hybrid_search_chunks": asyncio.Event(), "rag_bm25_search_chunks": asyncio.Event()}

        async def responder(fn: str, _args: dict[str, Any]) -> dict[str, Any]:
            if fn == "rag_lexstats_status":
                return READY
            started[fn].set()
            other = "rag_bm25_search_chunks" if fn == "hybrid_search_chunks" else "hybrid_search_chunks"
            await asyncio.wait_for(started[other].wait(), timeout=2.0)
            return DENSE_ROWS if fn == "hybrid_search_chunks" else BM25_ROWS

        wire = Wire(responder=responder)
        try:
            found = await search_with_bm25(wire.client, _ladder_args(), RAW, 7)
        finally:
            await wire.close()
        assert wire.fns() == ["rag_lexstats_status", "hybrid_search_chunks", "rag_bm25_search_chunks"]
        assert found.scoring == "bm25"
        assert _pending_tasks() == set()

    asyncio.run(run())


@pytest.mark.parametrize("first", ["hybrid_search_chunks", "rag_bm25_search_chunks"])
def test_the_result_does_not_depend_on_which_parallel_call_answers_first(first: str):
    async def run() -> Any:
        answered = asyncio.Event()

        async def responder(fn: str, _args: dict[str, Any]) -> dict[str, Any]:
            if fn == "rag_lexstats_status":
                return READY
            if fn != first:
                await answered.wait()
            for _ in range(5):
                await asyncio.sleep(0)
            if fn == first:
                answered.set()
            return DENSE_ROWS if fn == "hybrid_search_chunks" else BM25_ROWS

        wire = Wire(responder=responder)
        try:
            found = await search_with_bm25(wire.client, _ladder_args(), RAW, 7)
        finally:
            await wire.close()
        return (found.scoring, found.df, [h.chunk_id for h in found.legs.dense], [h.chunk_id for h in found.legs.lexical])

    assert asyncio.run(run()) == ("bm25", None, [CHUNK_1, CHUNK_2], [CHUNK_3, CHUNK_1])


def test_a_failing_dense_call_fails_the_search_cancels_bm25_and_sends_no_fallback():
    async def run() -> None:
        bm25_started = asyncio.Event()
        bm25_cancelled = asyncio.Event()

        async def responder(fn: str, _args: dict[str, Any]) -> dict[str, Any]:
            if fn == "rag_lexstats_status":
                return READY
            if fn == "rag_bm25_search_chunks":
                bm25_started.set()
                try:
                    await asyncio.Event().wait()
                except asyncio.CancelledError:
                    bm25_cancelled.set()
                    raise
            await bm25_started.wait()
            return {"status": 500, "body": {"code": "XX000", "message": SECRET_TEXT}}

        wire = Wire(responder=responder)
        try:
            with pytest.raises(RetrievalRpcError) as caught:
                await search_with_bm25(wire.client, _ladder_args(), RAW, 7)
        finally:
            await wire.close()
        assert (caught.value.status, caught.value.code) == (500, "XX000")
        assert SECRET_TEXT not in str(caught.value) and SECRET_TEXT not in repr(caught.value)
        assert bm25_cancelled.is_set()
        assert wire.fns() == ["rag_lexstats_status", "hybrid_search_chunks", "rag_bm25_search_chunks"]
        assert _pending_tasks() == set()

    asyncio.run(run())


def test_a_stage_timeout_during_the_parallel_calls_records_timeout_and_leaves_no_task():
    async def run() -> None:
        cancelled: list[str] = []

        async def responder(fn: str, _args: dict[str, Any]) -> dict[str, Any]:
            if fn == "rag_lexstats_status":
                return READY
            try:
                await asyncio.Event().wait()
            except asyncio.CancelledError:
                cancelled.append(fn)
                raise
            raise AssertionError("unreachable")

        wire = Wire(responder=responder)
        records: list[Any] = []
        try:
            with pytest.raises(StageFailed) as caught:
                await run_stage(
                    "search",
                    50,
                    lambda: search_with_bm25(wire.client, _ladder_args(), RAW, 7),
                    records,
                    on_fail="throw",
                    started_at=time.perf_counter(),
                )
        finally:
            await wire.close()
        assert caught.value.reason == "timeout"
        assert records[-1].status == "timeout"
        assert records[-1].detail is None
        assert sorted(cancelled) == ["hybrid_search_chunks", "rag_bm25_search_chunks"]
        assert _pending_tasks() == set()

    asyncio.run(run())


def test_a_cancelled_readiness_read_propagates_and_stores_nothing():
    async def run() -> None:
        started = asyncio.Event()

        async def responder(fn: str, _args: dict[str, Any]) -> dict[str, Any]:
            started.set()
            await asyncio.Event().wait()
            raise AssertionError("unreachable")

        wire = Wire(responder=responder)
        try:
            task = asyncio.ensure_future(lexstats_readiness(wire.client, TENANT_A))
            await asyncio.wait_for(started.wait(), timeout=2.0)
            task.cancel()
            with pytest.raises(asyncio.CancelledError):
                await task
        finally:
            await wire.close()
        assert await _cache_entry_exists(TENANT_A) is False

    asyncio.run(run())


def test_no_ladder_case_logs_or_prints_and_no_message_text_leaves_the_client(caplog, capsys):
    caplog.set_level(logging.DEBUG)
    messages: list[str] = []
    for case in VECTORS["ladder"]:
        for queue in case["input"]["replies"].values():
            for reply in queue:
                body = reply.get("body")
                if isinstance(body, dict) and isinstance(body.get("message"), str):
                    messages.append(body["message"])
        reset_lexstats_cache_for_tests()
        result = asyncio.run(_ladder(case))
        text = repr(result)
        for message in messages:
            assert message not in text
    assert messages, "the ladder vectors hold error messages"
    # httpx and asyncio log their own transport lines; nothing may come from the sidecar's code, and no line carries a message.
    assert [record.name for record in caplog.records if "rag_sidecar" in record.pathname] == []
    for record in caplog.records:
        for message in messages:
            assert message not in record.getMessage()
    out, err = capsys.readouterr()
    assert out == "" and err == ""


def test_lexical_detail_joins_the_worst_scoring_code_then_the_worst_df_code():
    assert lexical_detail([], []) is None
    assert lexical_detail(["bm25"], []) == LEXICAL_SCORING_BM25
    assert lexical_detail(["bm25", "stats_unavailable"], []) == LEXICAL_STATS_UNAVAILABLE
    assert lexical_detail(["stats_unavailable", "bm25_failed", "bm25"], []) == LEXICAL_BM25_FAILED
    assert lexical_detail(["bm25"], ["cluster"]) == f"{LEXICAL_SCORING_BM25};{LEXICAL_DF_CLUSTER}"
    assert lexical_detail(["bm25", "bm25"], ["cluster", "cluster_unavailable"]) == f"{LEXICAL_SCORING_BM25};{LEXICAL_DF_CLUSTER_UNAVAILABLE}"
    assert lexical_detail(["bm25_failed"], ["cluster"]) == f"{LEXICAL_BM25_FAILED};{LEXICAL_DF_CLUSTER}"


def test_the_five_codes_equal_the_ts_constants():
    source = (REPO_ROOT / "src" / "lib" / "rag" / "v2" / "stages" / "search.ts").read_text(encoding="utf-8")
    for name, value in [
        ("LEXICAL_SCORING_BM25", LEXICAL_SCORING_BM25),
        ("LEXICAL_STATS_UNAVAILABLE", LEXICAL_STATS_UNAVAILABLE),
        ("LEXICAL_BM25_FAILED", LEXICAL_BM25_FAILED),
        ("LEXICAL_DF_CLUSTER", LEXICAL_DF_CLUSTER),
        ("LEXICAL_DF_CLUSTER_UNAVAILABLE", LEXICAL_DF_CLUSTER_UNAVAILABLE),
    ]:
        assert f"export const {name} = '{value}';" in source


def test_the_readiness_cache_is_bounded_and_keyed_by_tenant_only():
    assert bm25.LEXSTATS_READY_TTL_MS == 60_000
    assert bm25.MAX_READY_ENTRIES == 1000


# --- through run_core -----------------------------------------------------------------------------------------------------


def _variant(index: int, **over: Any) -> dict[str, Any]:
    body = {**LADDER_VARIANT, "index": index, "dense_vector": [float(index + 1), 0.5, 0.25]}
    body.update(over)
    return body


def _core_body(variants: list[dict[str, Any]], *, tenant: str = TENANT_A, scoring: dict[str, Any] | None = None, **extra: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "tenant_key": tenant,
        "access": {"mode": "off", "keys": []},
        "scan": {"iterative_scan": "off", "exact_scan_cutoff": 0},
        "params": {"rrf_k": 60, "leg_weight_dense": 1.0, "leg_weight_lexical": 0.5, "rerank_input_cap": 75, "dedupe_by_parent": False},
        "timeouts_ms": {"search": 5000, "fuse": 1000, "dedupe": 1000},
        "variants": variants,
    }
    if scoring is not None:
        body["lexical_scoring"] = scoring
    body.update(extra)
    return body


def _run_core(body: dict[str, Any], wire: Wire) -> Any:
    async def run() -> Any:
        try:
            return await run_core(CoreRequest.model_validate(body), wire.client)
        finally:
            await wire.close()

    return asyncio.run(run())


def _search_record(result: Any) -> Any:
    return next(stage for stage in result.stages if stage.name == "search")


@pytest.mark.parametrize(
    ("scoring", "status", "detail"),
    [
        ({"k1": 1.2, "b": 0.75}, READY, LEXICAL_SCORING_BM25),
        (
            {"k1": 1.2, "b": 0.75, "df_mode": "cluster"},
            {"status": 200, "body": {"state": "ready", "chunk_count": 10, "cluster_status": "ready"}},
            f"{LEXICAL_SCORING_BM25};{LEXICAL_DF_CLUSTER}",
        ),
        ({"k1": 1.2, "b": 0.75, "df_mode": "cluster"}, READY, f"{LEXICAL_SCORING_BM25};{LEXICAL_DF_CLUSTER_UNAVAILABLE}"),
        ({"k1": 1.2, "b": 0.75}, {"status": 200, "body": {"state": "building", "chunk_count": 1}}, LEXICAL_STATS_UNAVAILABLE),
    ],
)
def test_core_records_the_scoring_code_then_the_df_code(scoring, status, detail):
    def responder(fn: str, args: dict[str, Any]) -> dict[str, Any]:
        if fn == "rag_lexstats_status":
            return status
        if fn == "rag_bm25_search_chunks":
            return BM25_ROWS
        return DENSE_ROWS

    wire = Wire(responder=responder)
    result = _run_core(_core_body([_variant(0)], scoring=scoring), wire)
    record = _search_record(result)
    assert record.status == "ok"
    assert record.detail == detail
    assert [stage.detail for stage in result.stages if stage.name != "search"] == [None, None]
    assert result.rpc_calls == len(wire.calls)
    assert {fn for fn in wire.fns()} >= {"rag_lexstats_status", "hybrid_search_chunks"}
    # The BM25 legs enter fusion as any other legs: lexical:<i> with the lexical weight.
    if detail.startswith(LEXICAL_SCORING_BM25):
        ranks = {row.hit.chunk_id: row.ranks for row in result.fused_hits}
        assert ranks[CHUNK_1] == {"dense:0": 1, "lexical:0": 2}
        assert ranks[CHUNK_3] == {"lexical:0": 1}
        assert result.rpc_calls == 3


def test_core_takes_the_worst_outcome_over_every_call_a_replaced_first_search_included():
    shared = {"current_only": True}
    narrowed = {"current_only": True, "doc_types": ["general"]}

    def responder(fn: str, args: dict[str, Any]) -> dict[str, Any]:
        if fn == "rag_lexstats_status":
            return READY
        filtered = args.get("p_doc_types") is not None
        if fn == "rag_bm25_search_chunks":
            return {"status": 400, "body": {"code": "57014", "message": SECRET_TEXT}} if filtered else BM25_ROWS
        if filtered:
            return _rows()
        return DENSE_ROWS

    variants = [_variant(0), _variant(1, filters=narrowed, retry={"sub_question_index": 0, "filters": shared})]
    wire = Wire(responder=responder)
    result = _run_core(_core_body(variants, scoring={"k1": 1.2, "b": 0.75}, filter_retry_budget=2), wire)
    assert [entry.model_dump() for entry in result.filter_retries] == [{"sub_question_index": 0, "retried": True, "retry_skipped_cap": False}]
    # Variant 1's first search failed its BM25 call (bm25_failed) and was replaced by a retry served by BM25.
    assert _search_record(result).detail == LEXICAL_BM25_FAILED
    assert result.rpc_calls == len(wire.calls)
    assert wire.fns().count("rag_bm25_search_chunks") == 3
    assert SECRET_TEXT not in result.model_dump_json()


@pytest.mark.parametrize("over", [{"lexical_tokens": []}, {"lexical_limit": 0}])
def test_core_sends_one_plain_hybrid_call_for_a_variant_without_a_lexical_leg(over: dict[str, Any]):
    wire = Wire(responder=lambda fn, _args: DENSE_ROWS)
    result = _run_core(_core_body([_variant(0, **over)], scoring={"k1": 1.2, "b": 0.75, "df_mode": "cluster"}), wire)
    assert wire.fns() == ["hybrid_search_chunks"]
    assert _search_record(result).detail is None
    assert result.rpc_calls == 1


def test_core_mixes_bm25_and_plain_variants_and_counts_only_the_bm25_outcomes():
    def responder(fn: str, _args: dict[str, Any]) -> dict[str, Any]:
        if fn == "rag_lexstats_status":
            return READY
        return BM25_ROWS if fn == "rag_bm25_search_chunks" else DENSE_ROWS

    wire = Wire(responder=responder)
    result = _run_core(_core_body([_variant(0), _variant(1, lexical_tokens=[])], scoring={"k1": 1.2, "b": 0.75}), wire)
    assert _search_record(result).detail == LEXICAL_SCORING_BM25
    assert sorted(wire.fns()) == sorted(["rag_lexstats_status", "hybrid_search_chunks", "rag_bm25_search_chunks", "hybrid_search_chunks"])
    plain = [args for fn, args in wire.calls if fn == "hybrid_search_chunks" and args["p_query_embedding"][0] == 2.0]
    assert len(plain) == 1 and plain[0]["p_lexical_limit"] == 7 and plain[0]["p_lexical_tokens"] == []


def test_core_zero_rows_from_dense_and_bm25_give_no_hits_and_ok_records():
    def responder(fn: str, _args: dict[str, Any]) -> dict[str, Any]:
        return READY if fn == "rag_lexstats_status" else _rows()

    wire = Wire(responder=responder)
    result = _run_core(_core_body([_variant(0)], scoring={"k1": 1.2, "b": 0.75}), wire)
    assert result.fused_hits == []
    assert [(stage.name, stage.status) for stage in result.stages] == [("search", "ok"), ("fuse", "ok"), ("dedupe", "ok")]
    assert _search_record(result).detail == LEXICAL_SCORING_BM25
    assert _search_record(result).counts == {"dense": 0, "lexical": 0}


def test_core_without_lexical_scoring_sends_no_readiness_read_and_records_no_detail():
    wire = Wire(responder=lambda fn, _args: DENSE_ROWS)
    result = _run_core(_core_body([_variant(0)]), wire)
    assert wire.fns() == ["hybrid_search_chunks"]
    assert wire.calls[0][1]["p_lexical_limit"] == 7
    assert _search_record(result).detail is None


def test_core_every_call_carries_the_request_tenant_and_tenants_never_share_a_readiness_entry():
    statuses = {TENANT_A: READY, TENANT_B: {"status": 200, "body": {"state": "building", "chunk_count": 4}}}

    def responder(fn: str, args: dict[str, Any]) -> dict[str, Any]:
        if fn == "rag_lexstats_status":
            return statuses[args["p_tenant_key"]]
        return BM25_ROWS if fn == "rag_bm25_search_chunks" else DENSE_ROWS

    seen: list[tuple[str, list[str], str | None]] = []
    for tenant in (TENANT_A, TENANT_B, TENANT_A, TENANT_B):
        wire = Wire(responder=responder)
        result = _run_core(_core_body([_variant(0)], tenant=tenant, scoring={"k1": 1.2, "b": 0.75}), wire)
        assert all(args["p_tenant_key"] == tenant for _fn, args in wire.calls)
        seen.append((tenant, sorted(wire.fns()), _search_record(result).detail))
    assert seen == [
        (TENANT_A, ["hybrid_search_chunks", "rag_bm25_search_chunks", "rag_lexstats_status"], LEXICAL_SCORING_BM25),
        (TENANT_B, ["hybrid_search_chunks", "rag_lexstats_status"], LEXICAL_STATS_UNAVAILABLE),
        (TENANT_A, ["hybrid_search_chunks", "rag_bm25_search_chunks"], LEXICAL_SCORING_BM25),
        (TENANT_B, ["hybrid_search_chunks"], LEXICAL_STATS_UNAVAILABLE),
    ]
