"""The router judge and the `judge` command (plan 08.1-26 task 1), on `httpx.MockTransport` only: no network call."""

import json
from pathlib import Path

import httpx
import pytest
from rag_sidecar.contracts.golden_review import JudgeRecord, JudgeVerdict, ReviewPacket

from rag_eval.golden_review import cli, openrouter_client
from rag_eval.golden_review import fixture as review_fixture
from rag_eval.golden_review.judges import fake_verdict
from rag_eval.paths import REPO_ROOT

FIXTURE_DIR = REPO_ROOT / "eval" / "tests" / "fixtures" / "golden_review"
TEST_KEY = "router-test-key-not-a-secret-0000"
ROUTER_JUDGE = "J-G"
PINNED = "vendor-g/fixture-judge-g"
PROMPTS = REPO_ROOT / "eval" / "src" / "rag_eval" / "golden_review" / "prompts"


@pytest.fixture(autouse=True)
def _no_network(monkeypatch):
    def refuse(self, request):
        raise AssertionError(f"a test tried to open a network connection to {request.url.host}")

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", refuse)
    monkeypatch.setattr(cli, "SLEEP", lambda seconds: None)


class Router:
    """A fake router: records each request and answers from a per-call script (default: a valid verdict)."""

    def __init__(self, script=None):
        self.requests: list[httpx.Request] = []
        self.script = list(script or [])

    @property
    def bodies(self) -> list[dict]:
        return [json.loads(request.content) for request in self.requests]

    def packets(self) -> list[dict]:
        return [json.loads(body["messages"][1]["content"]) for body in self.bodies]

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        packet = json.loads(json.loads(request.content)["messages"][1]["content"])
        action = self.script.pop(0) if self.script else "ok"
        if callable(action):
            return action(packet)
        return answer(packet, action)


def answer(packet: dict, action: str = "ok", *, model: str = PINNED + "-20261101") -> httpx.Response:
    verdict = fake_verdict(packet["kind"], "accept").model_dump_json()
    choice = {"finish_reason": "stop", "message": {"role": "assistant", "content": verdict}}
    body = {"id": "gen-1", "model": model, "choices": [choice], "usage": {"prompt_tokens": 1000, "completion_tokens": 200, "cost": 0.0042}}
    if action == "ok":
        return httpx.Response(200, json=body)
    if action == "mismatch":
        body["model"] = "vendor-x/other-model"
        return httpx.Response(200, json=body)
    if action == "badjson":
        choice["message"]["content"] = "{not json"
        return httpx.Response(200, json=body)
    if action == "contract":
        broken = json.loads(verdict)
        broken["overall"] = "reject"
        choice["message"]["content"] = json.dumps(broken)
        return httpx.Response(200, json=body)
    if action == "length":
        choice["finish_reason"] = "length"
        choice["message"]["content"] = verdict[:20]
        return httpx.Response(200, json=body)
    if action == "429":
        return httpx.Response(429, headers={"retry-after": "3"}, json={"error": {"code": 429, "message": "rate limited"}})
    if action == "500":
        return httpx.Response(500, json={"error": {"code": 500, "message": "upstream error"}})
    if action == "400-policy":
        return httpx.Response(400, json={"error": {"code": 400, "message": "No endpoints found that can handle the requested parameters"}})
    if action in ("401", "402", "403"):
        return httpx.Response(int(action), json={"error": {"code": int(action), "message": "refused"}})
    if action == "400":
        return httpx.Response(400, json={"error": {"code": 400, "message": "bad request"}})
    if action == "404":
        return httpx.Response(404, json={"error": {"code": 404, "message": "No endpoints found matching your data policy"}})
    raise AssertionError(action)


def _config(tmp_path: Path, *, budget: float = 10.0, price=(1.0, 2.0), **judge_fields) -> Path:
    config = json.loads((FIXTURE_DIR / "config.json").read_text(encoding="utf-8"))
    for judge in config["judges"]:
        if judge["key"] == ROUTER_JUDGE:
            judge["price"] = {"input_usd_per_mtok": price[0], "output_usd_per_mtok": price[1]}
            judge["budget_usd"] = budget
            judge.update(judge_fields)
    path = tmp_path / f"config-{len(list(tmp_path.glob('config-*.json')))}.json"
    path.write_text(json.dumps(config), encoding="utf-8")
    return path


def _run_dir(private_runs_root: Path, name: str) -> Path:
    """The fixture run, then the router judge's records removed so that every packet is pending for it."""
    run_dir = private_runs_root / "review" / name
    assert review_fixture.run_fixture(run_dir).exit_code == 0
    for path in (run_dir / "verdicts" / f"{ROUTER_JUDGE}.jsonl", run_dir / "fixes" / "verdicts" / f"{ROUTER_JUDGE}.jsonl"):
        path.unlink()
    return run_dir


def _packets(run_dir: Path, name: str = "packets.jsonl") -> list[ReviewPacket]:
    return [ReviewPacket.model_validate_json(line) for line in (run_dir / name).read_text(encoding="utf-8").splitlines() if line]


def _records(run_dir: Path, round_dir: str = "") -> list[JudgeRecord]:
    path = run_dir / round_dir / "verdicts" / f"{ROUTER_JUDGE}.jsonl"
    if not path.exists():
        return []
    return [JudgeRecord.model_validate_json(line) for line in path.read_text(encoding="utf-8").splitlines() if line]


def _judge(monkeypatch, router: Router, run_dir: Path, config: Path, *extra: str) -> int:
    monkeypatch.setenv(openrouter_client.KEY_ENV, TEST_KEY)
    monkeypatch.setattr(cli, "ROUTER_TRANSPORT", httpx.MockTransport(router))
    return cli.main(["judge", "--run", str(run_dir), "--config", str(config), "--judge", ROUTER_JUDGE, *extra])


# --- the request ---------------------------------------------------------------------------------------------------


def test_request_carries_the_pinned_model_the_schema_and_exactly_the_provider_policy(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "router-body")
    router = Router()
    assert _judge(monkeypatch, router, run_dir, _config(tmp_path)) == 0
    packets = _packets(run_dir)
    assert len(router.requests) == len(packets)
    request = router.requests[0]
    assert request.method == "POST"
    assert str(request.url) == "https://openrouter.ai/api/v1/chat/completions"
    assert request.headers["authorization"] == f"Bearer {TEST_KEY}"
    body = router.bodies[0]
    assert body["model"] == PINNED
    assert body["provider"] == {"order": ["vendor-g"], "allow_fallbacks": False, "data_collection": "deny", "require_parameters": True}
    assert body["response_format"]["type"] == "json_schema"
    assert body["response_format"]["json_schema"]["strict"] is True
    assert body["response_format"]["json_schema"]["schema"] == JudgeVerdict.model_json_schema()
    assert body["reasoning"] == {"effort": "high"}
    assert body["max_tokens"] == 4000
    assert "temperature" not in body and "seed" not in body
    system, user = body["messages"]
    assert system["role"] == "system"
    for name in ("judge_system.txt", "rubric.txt"):
        assert (PROMPTS / name).read_text(encoding="utf-8").strip() in system["content"]
    assert user["role"] == "user"
    assert {packet["question"] for packet in router.packets()} == {packet.question for packet in packets}


def test_temperature_seed_and_zdr_are_sent_only_when_configured(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "router-optional")
    router = Router()
    config = _config(tmp_path, temperature=0.0, seed=11, zdr=True, reasoning_effort="low")
    assert _judge(monkeypatch, router, run_dir, config) == 0
    body = router.bodies[0]
    assert body["temperature"] == 0.0
    assert body["seed"] == 11
    assert body["provider"]["zdr"] is True
    assert body["reasoning"] == {"effort": "low"}


# --- the answer ----------------------------------------------------------------------------------------------------


def test_a_valid_answer_is_a_record_with_usage_cost_and_the_routers_own_cost_beside_it(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "router-valid")
    assert _judge(monkeypatch, Router(), run_dir, _config(tmp_path)) == 0
    records = _records(run_dir)
    assert len(records) == len(_packets(run_dir))
    record = records[0]
    assert record.verdict is not None and record.error is None
    assert record.model == PINNED + "-20261101"
    assert (record.usage.input_tokens, record.usage.output_tokens) == (1000, 200)
    assert record.cost_usd == pytest.approx((1000 * 1.0 + 200 * 2.0) / 1_000_000)
    beside = [json.loads(line) for line in (run_dir / "verdicts" / f"{ROUTER_JUDGE}.router-cost.jsonl").read_text().splitlines()]
    assert beside[0] == {"attempt": 1, "item_id": record.item_id, "round": "first", "router_cost_usd": 0.0042}


@pytest.mark.parametrize(
    ("action", "error"),
    [("mismatch", "model_mismatch"), ("badjson", "invalid_output"), ("contract", "invalid_output"), ("length", "truncated")],
)
def test_an_unusable_answer_is_one_error_kind(action, error, private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, f"router-{action}")
    count = len(_packets(run_dir))
    router = Router([action, "ok"] * count)
    assert _judge(monkeypatch, router, run_dir, _config(tmp_path)) == 0
    first = [record for record in _records(run_dir) if record.attempt == 1]
    assert {record.error for record in first} == {error}
    assert all(record.verdict is None for record in first)
    second = [record for record in _records(run_dir) if record.attempt == 2]
    assert len(second) == len(first) == count
    assert all(record.verdict is not None for record in second)


def test_a_429_and_a_5xx_are_retried_after_the_shared_back_off(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "router-retry")
    waits: list[float] = []
    monkeypatch.setenv(openrouter_client.KEY_ENV, TEST_KEY)
    router = Router(["429", "500"])
    monkeypatch.setattr(cli, "ROUTER_TRANSPORT", httpx.MockTransport(router))
    monkeypatch.setattr(cli, "SLEEP", waits.append)
    assert cli.main(["judge", "--run", str(run_dir), "--config", str(_config(tmp_path)), "--judge", ROUTER_JUDGE]) == 0
    first_item = _packets(run_dir)[0].item_id
    attempts = [record for record in _records(run_dir) if record.item_id == first_item]
    assert [(record.attempt, record.error) for record in attempts] == [(1, "http"), (2, "http"), (3, None)]
    assert waits[0] == 3.0
    assert len(waits) == 2


def test_an_item_is_attempted_at_most_max_attempts_times_across_runs(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "router-attempts")
    config = _config(tmp_path)
    count = len(_packets(run_dir))
    failing = Router(["500"] * 3)
    assert _judge(monkeypatch, failing, run_dir, config, "--limit", "1", "--order-seed", "3") == 4
    assert len(failing.requests) == 3
    item = _records(run_dir)[0].item_id
    assert [(record.attempt, record.error) for record in _records(run_dir)] == [(1, "http"), (2, "http"), (3, "http")]
    later = Router()
    assert _judge(monkeypatch, later, run_dir, config) == 0
    assert len(later.requests) == count - 1
    mine = [record for record in _records(run_dir) if record.item_id == item]
    assert len(mine) == 3 and mine[-1].error == "http"
    again = Router()
    assert _judge(monkeypatch, again, run_dir, config) == 0
    assert again.requests == []


def test_no_endpoint_under_the_policy_stops_at_once_with_exit_4(private_runs_root, tmp_path, monkeypatch, capsys):
    run_dir = _run_dir(private_runs_root, "router-policy")
    router = Router(["404"])
    assert _judge(monkeypatch, router, run_dir, _config(tmp_path)) == 4
    assert len(router.requests) == 1
    records = _records(run_dir)
    assert [record.error for record in records] == ["policy_unavailable"]
    assert "policy" in capsys.readouterr().err


def test_a_400_naming_no_endpoints_is_also_policy_unavailable(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "router-policy-400")
    router = Router(["400-policy"])
    assert _judge(monkeypatch, router, run_dir, _config(tmp_path)) == 4
    assert len(router.requests) == 1


def test_another_4xx_is_an_http_error_not_retried_in_the_run(private_runs_root, tmp_path, monkeypatch, capsys):
    run_dir = _run_dir(private_runs_root, "router-400")
    count = len(_packets(run_dir))
    router = Router(["400"] * count)
    # every request of the run failed and none produced a verdict: the command does not report success
    assert _judge(monkeypatch, router, run_dir, _config(tmp_path)) == 4
    assert len(router.requests) == count
    assert {(record.attempt, record.error) for record in _records(run_dir)} == {(1, "http")}
    assert "no verdict" in capsys.readouterr().err


@pytest.mark.parametrize("status", ["401", "402", "403"])
def test_an_auth_or_billing_answer_stops_the_run_with_exit_4_and_counts_no_attempt(status, private_runs_root, tmp_path, monkeypatch, capsys):
    run_dir = _run_dir(private_runs_root, f"router-{status}")
    count = len(_packets(run_dir))
    config = _config(tmp_path)
    for _ in range(4):
        router = Router([status] * count)
        assert _judge(monkeypatch, router, run_dir, config) == 4
        assert len(router.requests) == 1
    assert _records(run_dir) == []
    err = capsys.readouterr().err
    assert status in err and TEST_KEY not in err
    later = Router()
    assert _judge(monkeypatch, later, run_dir, config) == 0
    assert len(later.requests) == count
    assert {record.attempt for record in _records(run_dir)} == {1}


# --- the budget ----------------------------------------------------------------------------------------------------


def _record_cost() -> float:
    return (1000 * 1.0 + 200 * 2.0) / 1_000_000


def test_earlier_records_of_the_judge_are_charged_first_so_the_limit_is_cumulative(private_runs_root, tmp_path, monkeypatch, capsys):
    run_dir = _run_dir(private_runs_root, "router-cumulative")
    packets = _packets(run_dir)
    # estimate per call: prompt and packet tokens in, 4000 tokens out at 2 USD per million: well under a cent
    pilot = Router()
    assert _judge(monkeypatch, pilot, run_dir, _config(tmp_path, budget=1.0), "--limit", "2", "--order-seed", "5") == 0
    assert len(pilot.requests) == 2
    spent = 2 * _record_cost()
    capsys.readouterr()
    # a limit that the earlier spend leaves room for less than one more call stops before anything is sent
    full = Router()
    assert _judge(monkeypatch, full, run_dir, _config(tmp_path, budget=spent + 0.000001)) == 3
    assert full.requests == []
    err = capsys.readouterr()
    assert f"left={len(packets) - 2}" in err.out + err.err


def test_budget_usd_can_only_lower_the_configured_limit(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "router-lower")
    router = Router()
    assert _judge(monkeypatch, router, run_dir, _config(tmp_path, budget=1.0), "--budget-usd", "2") == 2
    assert router.requests == []
    assert _judge(monkeypatch, router, run_dir, _config(tmp_path, budget=1.0), "--budget-usd", "0") == 3
    assert router.requests == []


def test_a_call_that_does_not_fit_is_not_started_and_the_run_exits_3_with_the_items_left(private_runs_root, tmp_path, monkeypatch, capsys):
    run_dir = _run_dir(private_runs_root, "router-stop")
    packets = _packets(run_dir)
    # input free: each call is estimated at 4000 output tokens (0.008 USD) and costs 200 output tokens (0.0004 USD)
    router = Router()
    assert _judge(monkeypatch, router, run_dir, _config(tmp_path, budget=0.0082, price=(0.0, 2.0))) == 3
    assert len(router.requests) == 1
    out = capsys.readouterr()
    assert f"left={len(packets) - 1}" in out.out + out.err


def test_null_prices_cannot_be_enforced(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "router-null-price")
    router = Router()
    assert _judge(monkeypatch, router, run_dir, _config(tmp_path, price=(None, None))) == 2
    assert router.requests == []


# --- order, limit, fixes ---------------------------------------------------------------------------------------------


def test_limit_takes_the_first_items_of_the_seeded_order_and_a_later_run_skips_them(private_runs_root, tmp_path, monkeypatch):
    import random

    run_dir = _run_dir(private_runs_root, "router-limit")
    ids = [packet.item_id for packet in _packets(run_dir)]
    order = list(ids)
    random.Random(7).shuffle(order)
    pilot = Router()
    config = _config(tmp_path)
    assert _judge(monkeypatch, pilot, run_dir, config, "--limit", "2", "--order-seed", "7") == 0
    assert [packet["question"] for packet in pilot.packets()] == [
        next(p.question for p in _packets(run_dir) if p.item_id == item_id) for item_id in order[:2]
    ]
    rest = Router()
    assert _judge(monkeypatch, rest, run_dir, config) == 0
    assert len(rest.requests) == len(ids) - 2
    assert {record.item_id for record in _records(run_dir)} == set(ids)


def test_fixes_judges_the_fix_round_packets(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "router-fixes")
    fixes = _packets(run_dir, "fixes/packets.jsonl")
    assert fixes
    router = Router()
    assert _judge(monkeypatch, router, run_dir, _config(tmp_path), "--fixes") == 0
    assert len(router.requests) == len(fixes)
    assert {record.round for record in _records(run_dir, "fixes")} == {"fix"}
    assert _records(run_dir) == []


# --- the key -------------------------------------------------------------------------------------------------------


def test_the_key_appears_in_no_record_file_or_output(private_runs_root, tmp_path, monkeypatch, capfd):
    run_dir = _run_dir(private_runs_root, "router-key")
    assert _judge(monkeypatch, Router(["500", "404"]), run_dir, _config(tmp_path)) == 4
    captured = capfd.readouterr()
    assert TEST_KEY not in captured.out + captured.err
    for path in run_dir.rglob("*"):
        if path.is_file():
            assert TEST_KEY.encode() not in path.read_bytes()


def test_a_missing_key_stops_before_any_request(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "router-nokey")
    router = Router()
    monkeypatch.delenv(openrouter_client.KEY_ENV, raising=False)
    monkeypatch.setattr(cli, "ROUTER_TRANSPORT", httpx.MockTransport(router))
    argv = ["judge", "--run", str(run_dir), "--config", str(_config(tmp_path)), "--judge", ROUTER_JUDGE]
    assert cli.main(argv) == 2
    assert router.requests == []


def test_an_unknown_judge_key_is_exit_2(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "router-unknown")
    monkeypatch.setenv(openrouter_client.KEY_ENV, TEST_KEY)
    argv = ["judge", "--run", str(run_dir), "--config", str(_config(tmp_path)), "--judge", "J-Z"]
    assert cli.main(argv) == 2


# --- WR-05: one command per judge key and run directory at a time -------------------------------------------------


def test_a_judge_run_holding_the_key_blocks_a_second_one_for_that_key_only(private_runs_root, tmp_path, monkeypatch, capsys):
    from rag_eval.golden_review.store import run_lock

    run_dir = _run_dir(private_runs_root, "router-lock")
    config = _config(tmp_path)
    router = Router()
    with run_lock(run_dir, ROUTER_JUDGE):
        assert _judge(monkeypatch, router, run_dir, config) == 2
        assert router.requests == []
        assert "lock" in capsys.readouterr().err
        with run_lock(run_dir, "J-A"):
            pass
    with run_lock(run_dir, "J-A"):
        assert _judge(monkeypatch, router, run_dir, config) == 0
    assert len(router.requests) == len(_packets(run_dir))
