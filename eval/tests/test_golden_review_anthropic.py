"""The Anthropic batch judge, the translator and the credential check (plan 08.1-26 task 2), on a fake SDK client only.

The fake client records every request it is given and serves canned batches; no network call is made and no real key
is read (`MYRAG_EVAL_ANTHROPIC_KEY` holds a test value). Every client the commands build goes through
`cli.ANTHROPIC_CLIENT_FACTORY`, which records its arguments.
"""

import json
import os
import subprocess
import sys
from datetime import UTC, datetime
from pathlib import Path
from types import SimpleNamespace

import pytest
from rag_sidecar.contracts.golden_review import JudgeRecord
from rag_sidecar.contracts.languages import LANGUAGE_CODES

from rag_eval.golden_review import cli, credentials, translate
from rag_eval.golden_review import fixture as review_fixture
from rag_eval.golden_review.judges import fake_verdict
from rag_eval.paths import REPO_ROOT

FIXTURE_DIR = REPO_ROOT / "eval" / "tests" / "fixtures" / "golden_review"
FORBIDDEN_KEYS = ("temperature", "top_p", "top_k", "thinking", "tool_choice", "fallbacks")
REAL_LOOKING = "sk-ant-api03-" + "Zq7" * 20 + "-test-only-value"
TEST_KEY = "sk-ant-api03-" + "Kv9" * 20 + "-eval-key-test-only"


class FakeAnthropic:
    """Records requests; answers batch results and plain messages from `behaviour(params) -> result spec`."""

    def __init__(self, behaviour=None, *, polls: int = 1, list_script=None, headers=None):
        self.behaviour = behaviour or (lambda params: "ok")
        self.polls = polls
        self.batches_created: list[list[dict]] = []
        self.plain: list[dict] = []
        self.retrieves = 0
        self.list_script = list(list_script or [])
        self.list_calls = 0
        self.headers = {} if headers is None else headers
        self.messages = SimpleNamespace(
            batches=SimpleNamespace(create=self._create, retrieve=self._retrieve, results=self._results),
            create=self._plain,
        )
        self.models = SimpleNamespace(with_raw_response=SimpleNamespace(list=self._list))

    def _create(self, *, requests):
        self.batches_created.append([dict(request) for request in requests])
        return SimpleNamespace(id=f"msgbatch_fake{len(self.batches_created)}", processing_status="in_progress")

    def _retrieve(self, batch_id):
        self.retrieves += 1
        return SimpleNamespace(id=batch_id, processing_status="ended" if self.retrieves >= self.polls else "in_progress")

    def _results(self, batch_id):
        number = int(batch_id.removeprefix("msgbatch_fake"))
        lines = []
        for request in self.batches_created[number - 1]:
            lines.append(SimpleNamespace(custom_id=request["custom_id"], result=result_for(self.behaviour(request["params"]), request["params"])))
        return list(reversed(lines))

    def _plain(self, **params):
        self.plain.append(params)
        result = result_for(self.behaviour(params), params)
        if result.type != "succeeded":
            raise RuntimeError("plain request failed")
        return result.message

    def _list(self):
        self.list_calls += 1
        action = self.list_script.pop(0) if self.list_script else "ok"
        if action != "ok":
            raise StatusError(int(action))
        return SimpleNamespace(headers=self.headers, parse=lambda: SimpleNamespace(data=[object(), object(), object()]))


class StatusError(Exception):
    def __init__(self, status: int):
        super().__init__(status)
        self.status_code = status


USAGE = {"input_tokens": 1000, "output_tokens": 200, "cache_read_input_tokens": 600, "cache_creation_input_tokens": 0}


def message(text: str, *, model: str, stop: str = "end_turn") -> SimpleNamespace:
    return SimpleNamespace(
        model=model,
        stop_reason=stop,
        content=[SimpleNamespace(type="thinking", thinking=""), SimpleNamespace(type="text", text=text)],
        usage=SimpleNamespace(**USAGE),
    )


def _reply_text(params: dict) -> str:
    content = json.loads(params["messages"][0]["content"])
    if "segments" in content:
        return json.dumps({"segments": [{"id": s["id"], "text": "translated " + s["id"]} for s in content["segments"]]})
    return fake_verdict(content["kind"], "accept").model_dump_json()


def result_for(spec: str, params: dict) -> SimpleNamespace:
    model = params["model"] + "-20261201"
    if spec == "ok":
        return SimpleNamespace(type="succeeded", message=message(_reply_text(params), model=model))
    if spec == "refusal":
        return SimpleNamespace(type="succeeded", message=message("", model=model, stop="refusal"))
    if spec == "max_tokens":
        return SimpleNamespace(type="succeeded", message=message("{", model=model, stop="max_tokens"))
    if spec == "mismatch":
        return SimpleNamespace(type="succeeded", message=message(_reply_text(params), model="other-model"))
    if spec == "badjson":
        return SimpleNamespace(type="succeeded", message=message("{not json", model=model))
    if spec == "badids":
        return SimpleNamespace(type="succeeded", message=message(json.dumps({"segments": [{"id": "question", "text": "x"}]}), model=model))
    if spec in ("errored", "canceled", "expired"):
        return SimpleNamespace(type=spec)
    raise AssertionError(spec)


@pytest.fixture(autouse=True)
def _clean_env(monkeypatch):
    for name in (*credentials.REFUSED_VARIABLES, credentials.BASE_URL_VARIABLE):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv(credentials.KEY_VARIABLE, TEST_KEY)
    monkeypatch.setattr(cli, "SLEEP", lambda seconds: None)


class Factory:
    def __init__(self, client: FakeAnthropic):
        self.client = client
        self.calls: list[dict] = []

    def __call__(self, **kwargs):
        self.calls.append(kwargs)
        return self.client


def _install(monkeypatch, client: FakeAnthropic) -> Factory:
    factory = Factory(client)
    monkeypatch.setattr(cli, "ANTHROPIC_CLIENT_FACTORY", factory)
    return factory


def _config(tmp_path: Path, judges: dict | None = None, translator: dict | None = None) -> Path:
    config = json.loads((FIXTURE_DIR / "config.json").read_text(encoding="utf-8"))
    for judge in config["judges"]:
        if judge["route"] == "anthropic_direct":
            judge.update({"price": {"input_usd_per_mtok": 1.0, "output_usd_per_mtok": 2.0}, "budget_usd": 10.0, "batch": True})
        judge.update((judges or {}).get(judge["key"], {}))
    config["translator"].update(translator or {})
    path = tmp_path / f"config-{len(list(tmp_path.glob('config-*.json')))}.json"
    path.write_text(json.dumps(config), encoding="utf-8")
    return path


def _run_dir(private_runs_root: Path, name: str, keys=("J-A",)) -> Path:
    run_dir = private_runs_root / "review" / name
    assert review_fixture.run_fixture(run_dir).exit_code == 0
    for key in keys:
        for path in (run_dir / "verdicts" / f"{key}.jsonl", run_dir / "fixes" / "verdicts" / f"{key}.jsonl"):
            path.unlink()
    return run_dir


def _packet_count(run_dir: Path) -> int:
    return len([line for line in (run_dir / "packets.jsonl").read_text().splitlines() if line])


def _records(run_dir: Path, key: str = "J-A") -> list[JudgeRecord]:
    path = run_dir / "verdicts" / f"{key}.jsonl"
    return [JudgeRecord.model_validate_json(line) for line in path.read_text().splitlines() if line] if path.exists() else []


def _judge(run_dir: Path, config: Path, key: str = "J-A", *extra: str) -> int:
    return cli.main(["judge", "--run", str(run_dir), "--config", str(config), "--judge", key, *extra])


def _only_eval_key(factory: Factory) -> None:
    assert factory.calls, "no client was built"
    for call in factory.calls:
        assert call == {"api_key": TEST_KEY, "base_url": "https://api.anthropic.com"}


# --- the batch judge ---------------------------------------------------------------------------------------------


def test_one_batch_request_per_pending_packet_with_the_registered_settings_and_nothing_forbidden(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "anthropic-body")
    client = FakeAnthropic()
    factory = _install(monkeypatch, client)
    assert _judge(run_dir, _config(tmp_path)) == 0
    assert len(client.batches_created) == 1
    requests = client.batches_created[0]
    assert len(requests) == _packet_count(run_dir)
    assert len({request["custom_id"] for request in requests}) == len(requests)
    for request in requests:
        assert "-a1-" in request["custom_id"]
        params = request["params"]
        assert params["model"] == "fixture-judge-a"
        assert params["max_tokens"] == 4000
        assert params["system"][0]["cache_control"] == {"type": "ephemeral", "ttl": "1h"}
        assert params["output_config"]["effort"] == "high"
        assert params["output_config"]["format"]["type"] == "json_schema"
        assert params["output_config"]["format"]["schema"]["type"] == "object"
        for key in FORBIDDEN_KEYS:
            assert key not in params
    _only_eval_key(factory)
    states = list((run_dir / "batches" / "J-A").glob("*.json"))
    assert [path.stem for path in states] == ["msgbatch_fake1"]
    records = _records(run_dir)
    assert len(records) == len(requests)
    assert all(record.verdict is not None for record in records)


def test_no_wait_leaves_the_batch_open_and_collect_reads_results_in_any_order(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "anthropic-collect")
    client = FakeAnthropic(polls=2)
    _install(monkeypatch, client)
    config = _config(tmp_path)
    assert _judge(run_dir, config, "J-A", "--no-wait") == 0
    assert _records(run_dir) == []
    argv = ["collect", "--run", str(run_dir), "--config", str(config), "--judge", "J-A"]
    assert cli.main(argv) == 0  # first retrieve: still in progress
    assert _records(run_dir) == []
    assert _judge(run_dir, config) == 0  # the open batch's items are not sent again
    assert len(client.batches_created) == 1
    assert cli.main(argv) == 0
    records = _records(run_dir)
    assert len(records) == _packet_count(run_dir)
    assert cli.main(argv) == 0
    assert len(_records(run_dir)) == len(records)


@pytest.mark.parametrize(
    ("spec", "error"),
    [
        ("refusal", "refusal"),
        ("max_tokens", "truncated"),
        ("errored", "http"),
        ("canceled", "http"),
        ("expired", "http"),
        ("mismatch", "model_mismatch"),
        ("badjson", "invalid_output"),
    ],
)
def test_each_batch_result_kind_is_one_error_of_its_item(spec, error, private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, f"anthropic-{spec}")
    _install(monkeypatch, FakeAnthropic(lambda params: spec))
    assert _judge(run_dir, _config(tmp_path)) == 0
    records = _records(run_dir)
    assert {record.error for record in records} == {error}
    assert all(record.verdict is None for record in records)


def test_a_result_is_charged_at_the_batch_price_with_cache_reads_and_writes(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "anthropic-cost")
    _install(monkeypatch, FakeAnthropic())
    assert _judge(run_dir, _config(tmp_path)) == 0
    record = _records(run_dir)[0]
    assert (record.usage.input_tokens, record.usage.output_tokens, record.usage.cache_read_tokens) == (1000, 200, 600)
    expected = 0.5 * (1000 * 1.0 + 600 * 1.0 * 0.1 + 200 * 2.0) / 1_000_000
    assert record.cost_usd == pytest.approx(expected)


def test_a_batch_that_does_not_fit_is_cut_to_the_items_that_fit_and_exits_3(private_runs_root, tmp_path, monkeypatch, capsys):
    run_dir = _run_dir(private_runs_root, "anthropic-cut")
    from rag_eval.golden_review import pipeline
    from rag_eval.golden_review.config import load_config

    config_path = _config(tmp_path)
    judge = load_config(config_path).judge("J-A")
    packets = pipeline.load_packets(run_dir)
    two = sum(cli._batch_estimate(judge, packet) for packet in packets[:2])
    client = FakeAnthropic()
    _install(monkeypatch, client)
    assert _judge(run_dir, _config(tmp_path, {"J-A": {"budget_usd": two + 1e-9}})) == 3
    assert len(client.batches_created) == 1 and len(client.batches_created[0]) == 2
    captured = capsys.readouterr()
    assert f"left={len(packets) - 2}" in captured.out + captured.err


def test_the_limit_is_cumulative_over_records_and_open_batches(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "anthropic-cumulative")
    client = FakeAnthropic(polls=10**6)
    _install(monkeypatch, client)
    assert _judge(run_dir, _config(tmp_path), "J-A", "--limit", "2", "--order-seed", "4", "--no-wait") == 0
    reserved = json.loads(next((run_dir / "batches" / "J-A").glob("*.json")).read_text())["items"]
    held = sum(item["reserved_usd"] for item in reserved)
    # a limit that the open batch's reservation already fills sends nothing more
    assert _judge(run_dir, _config(tmp_path, {"J-A": {"budget_usd": held + 1e-9}})) == 3
    assert len(client.batches_created) == 1
    assert _judge(run_dir, _config(tmp_path), "J-A", "--budget-usd", "11") == 2


def test_batch_false_sends_plain_requests_with_the_same_body(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "anthropic-plain")
    client = FakeAnthropic()
    factory = _install(monkeypatch, client)
    assert _judge(run_dir, _config(tmp_path, {"J-A": {"batch": False}})) == 0
    assert client.batches_created == []
    assert len(client.plain) == _packet_count(run_dir)
    params = client.plain[0]
    assert params["system"][0]["cache_control"] == {"type": "ephemeral", "ttl": "1h"}
    assert params["output_config"]["effort"] == "high"
    for key in FORBIDDEN_KEYS:
        assert key not in params
    assert all(record.verdict is not None for record in _records(run_dir))
    record = _records(run_dir)[0]
    assert record.cost_usd == pytest.approx((1000 * 1.0 + 600 * 0.1 + 200 * 2.0) / 1_000_000)
    _only_eval_key(factory)


@pytest.mark.parametrize("status", [401, 402, 403])
def test_plain_requests_stop_on_an_auth_or_billing_answer_without_counting_an_attempt(status, private_runs_root, tmp_path, monkeypatch, capsys):
    run_dir = _run_dir(private_runs_root, f"anthropic-plain-{status}")
    client = FakeAnthropic()

    def refuse(**params):
        client.plain.append(params)
        raise StatusError(status)

    client.messages.create = refuse
    _install(monkeypatch, client)
    config = _config(tmp_path, {"J-A": {"batch": False}})
    for _ in range(4):
        assert _judge(run_dir, config) == 4
    assert len(client.plain) == 4
    assert _records(run_dir) == []
    assert str(status) in capsys.readouterr().err


def test_two_anthropic_judges_have_their_own_batches_files_custom_ids_and_budgets(private_runs_root, tmp_path, monkeypatch):
    run_dir = _run_dir(private_runs_root, "anthropic-two", keys=("J-A", "J-B"))
    client = FakeAnthropic()
    _install(monkeypatch, client)
    expensive = {"J-A": {"price": {"input_usd_per_mtok": 50.0, "output_usd_per_mtok": 500.0}, "budget_usd": 100.0}}
    assert _judge(run_dir, _config(tmp_path, expensive), "J-A") == 0
    spent_a = sum(record.cost_usd for record in _records(run_dir, "J-A"))
    from rag_eval.golden_review import pipeline
    from rag_eval.golden_review.config import load_config

    config_b = _config(tmp_path, {**expensive, "J-B": {"reasoning_effort": "xhigh"}})
    judge_b = load_config(config_b).judge("J-B")
    need_b = sum(cli._batch_estimate(judge_b, packet) for packet in pipeline.load_packets(run_dir))
    assert spent_a > need_b
    tight_b = _config(tmp_path, {**expensive, "J-B": {"reasoning_effort": "xhigh", "budget_usd": need_b + 1e-9}})
    assert _judge(run_dir, tight_b, "J-B") == 0
    first, second = client.batches_created
    assert {request["params"]["model"] for request in first} == {"fixture-judge-a"}
    assert {request["params"]["model"] for request in second} == {"fixture-judge-b"}
    assert {request["params"]["output_config"]["effort"] for request in second} == {"xhigh"}
    assert len(_records(run_dir, "J-B")) == _packet_count(run_dir)
    assert {path.parent.name for path in (run_dir / "batches").glob("*/*.json")} == {"J-A", "J-B"}


# --- the credential route ----------------------------------------------------------------------------------------


def _child_env(**extra: str) -> dict[str, str]:
    """The parent's environment without any Anthropic variable (the session's own key never reaches a child)."""
    dropped = {*credentials.REFUSED_VARIABLES, credentials.BASE_URL_VARIABLE, credentials.KEY_VARIABLE}
    return {**{key: value for key, value in os.environ.items() if key not in dropped}, **extra}


def _child_credential_check(env: dict[str, str]) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, "-m", "rag_eval.golden_review", "credential-check"],
        env=env,
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )


def test_the_key_comes_only_from_the_eval_variable():
    assert credentials.resolve_anthropic_key({credentials.KEY_VARIABLE: TEST_KEY}) == TEST_KEY
    for base in ("https://api.anthropic.com", "https://api.anthropic.com/"):
        env = {credentials.KEY_VARIABLE: TEST_KEY, credentials.BASE_URL_VARIABLE: base}
        assert credentials.resolve_anthropic_key(env) == TEST_KEY
    with pytest.raises(credentials.CredentialRouteError):
        credentials.resolve_anthropic_key({"ANTHROPIC_API_KEY": TEST_KEY})


@pytest.mark.parametrize("value", [None, "", "   "])
def test_a_missing_or_empty_eval_key_refuses_naming_the_variable(value):
    env = {} if value is None else {credentials.KEY_VARIABLE: value}
    with pytest.raises(credentials.CredentialRouteError, match=credentials.KEY_VARIABLE):
        credentials.resolve_anthropic_key(env)


@pytest.mark.parametrize("value", [TEST_KEY + "\n", " " + TEST_KEY, TEST_KEY[:20] + " " + TEST_KEY[20:], TEST_KEY + "é"])
def test_a_key_a_header_cannot_carry_is_refused_without_its_value(value):
    with pytest.raises(credentials.CredentialRouteError) as caught:
        credentials.resolve_anthropic_key({credentials.KEY_VARIABLE: value})
    assert credentials.KEY_VARIABLE in str(caught.value)
    assert TEST_KEY[13:40] not in str(caught.value) + repr(caught.value)


@pytest.mark.parametrize(
    "base",
    [
        "",
        "http://api.anthropic.com",
        "https://api.anthropic.com//",
        "https://api.anthropic.com.example",
        "https://proxy.example/v1",
        "https://API.anthropic.com",
        " https://api.anthropic.com",
    ],
)
def test_another_base_url_is_refused_without_printing_it(base):
    env = {credentials.KEY_VARIABLE: TEST_KEY, credentials.BASE_URL_VARIABLE: base}
    with pytest.raises(credentials.CredentialRouteError) as caught:
        credentials.resolve_anthropic_key(env)
    text = str(caught.value)
    assert credentials.BASE_URL_VARIABLE in text
    assert TEST_KEY not in text
    assert text.count("anthropic") == 1  # only the accepted address the message names, never the value it got


@pytest.mark.parametrize("name", credentials.REFUSED_VARIABLES)
def test_a_set_key_variable_stops_the_judge_before_any_client_exists(name, private_runs_root, tmp_path, monkeypatch, capsys):
    run_dir = _run_dir(private_runs_root, f"anthropic-env-{name.lower()}")
    factory = _install(monkeypatch, FakeAnthropic())
    monkeypatch.setenv(name, REAL_LOOKING)
    assert _judge(run_dir, _config(tmp_path)) == 2
    assert factory.calls == []
    captured = capsys.readouterr()
    assert name in captured.err
    assert REAL_LOOKING not in captured.out + captured.err
    assert TEST_KEY not in captured.out + captured.err


@pytest.mark.parametrize("command", ["judge", "collect", "translate", "credential-check"])
@pytest.mark.parametrize("value", [None, ""])
def test_a_missing_eval_key_stops_every_anthropic_command_before_any_client_exists(
    command, value, private_runs_root, tmp_path, monkeypatch, capsys
):
    run_dir = _run_dir(private_runs_root, f"anthropic-nokey-{command}-{value is None}")
    factory = _install(monkeypatch, FakeAnthropic())
    if value is None:
        monkeypatch.delenv(credentials.KEY_VARIABLE)
    else:
        monkeypatch.setenv(credentials.KEY_VARIABLE, value)
    config = str(_translate_config(tmp_path))
    argv = {
        "judge": ["judge", "--run", str(run_dir), "--config", config, "--judge", "J-A"],
        "collect": ["collect", "--run", str(run_dir), "--config", config, "--judge", "J-A"],
        "translate": ["translate", "--run", str(run_dir), "--config", config],
        "credential-check": ["credential-check"],
    }[command]
    assert cli.main(argv) == 2
    assert factory.calls == []
    assert credentials.KEY_VARIABLE in capsys.readouterr().err


def test_another_base_url_stops_the_judge_before_any_client_exists(private_runs_root, tmp_path, monkeypatch, capsys):
    run_dir = _run_dir(private_runs_root, "anthropic-env-base-url")
    factory = _install(monkeypatch, FakeAnthropic())
    monkeypatch.setenv(credentials.BASE_URL_VARIABLE, "https://proxy.example")
    assert _judge(run_dir, _config(tmp_path)) == 2
    assert factory.calls == []
    captured = capsys.readouterr()
    assert credentials.BASE_URL_VARIABLE in captured.err
    assert "proxy.example" not in captured.out + captured.err


@pytest.mark.parametrize("base", [None, "https://api.anthropic.com", "https://api.anthropic.com/"])
def test_the_client_is_built_with_the_provider_address_whatever_the_accepted_base_url(base, monkeypatch):
    if base is not None:
        monkeypatch.setenv(credentials.BASE_URL_VARIABLE, base)
    factory = _install(monkeypatch, FakeAnthropic())
    assert cli.main(["credential-check"]) == 0
    _only_eval_key(factory)


@pytest.mark.parametrize("name", credentials.REFUSED_VARIABLES)
def test_credential_check_in_a_child_process_refuses_each_set_name_without_printing_its_value(name):
    done = _child_credential_check(_child_env(**{name: REAL_LOOKING, credentials.KEY_VARIABLE: TEST_KEY}))
    assert done.returncode == 2
    assert name in done.stderr
    assert REAL_LOOKING not in done.stdout + done.stderr
    assert TEST_KEY not in done.stdout + done.stderr


@pytest.mark.parametrize("value", [None, ""])
def test_credential_check_in_a_child_process_refuses_a_missing_or_empty_eval_key(value):
    extra = {} if value is None else {credentials.KEY_VARIABLE: value}
    done = _child_credential_check(_child_env(**extra))
    assert done.returncode == 2
    assert credentials.KEY_VARIABLE in done.stderr
    assert "Traceback" not in done.stderr


def test_credential_check_in_a_child_process_refuses_another_base_url_without_printing_it_or_the_key():
    done = _child_credential_check(
        _child_env(**{credentials.KEY_VARIABLE: TEST_KEY, credentials.BASE_URL_VARIABLE: "https://proxy.example"})
    )
    assert done.returncode == 2
    assert credentials.BASE_URL_VARIABLE in done.stderr
    assert "proxy.example" not in done.stdout + done.stderr
    assert TEST_KEY not in done.stdout + done.stderr


def test_the_client_module_reads_no_environment_variable():
    text = (REPO_ROOT / "eval" / "src" / "rag_eval" / "golden_review" / "anthropic_client.py").read_text(encoding="utf-8")
    for needle in ("os.environ", "getenv(", "import os"):
        assert needle not in text


def _files_text(root: Path) -> str:
    return "\n".join(path.read_bytes().decode("utf-8", "replace") for path in sorted(root.rglob("*")) if path.is_file())


def _error_echoing_the_key():
    import anthropic
    import httpx

    request = httpx.Request("POST", "https://api.anthropic.com/v1/messages")
    body = {"error": {"message": f"echo {TEST_KEY}"}}
    response = httpx.Response(500, request=request, json=body)
    return anthropic.InternalServerError(f"echo {TEST_KEY}", response=response, body=body)


def test_the_key_value_never_reaches_stdout_stderr_logs_records_or_errors(private_runs_root, tmp_path, monkeypatch, capfd, caplog):
    """Judge (batch and plain), collect, translate and credential-check on a fake client, also with errors whose text
    holds the key: the key reaches the client constructor and nothing else."""
    caplog.set_level("DEBUG")
    run_dir = _run_dir(private_runs_root, "anthropic-key-hygiene", keys=("J-A", "J-B"))
    factory = _install(monkeypatch, FakeAnthropic(polls=2, headers={"anthropic-organization-id": "org-0000-hygiene-a1b2c3"}))
    config = _translate_config(tmp_path)
    outputs: list[str] = []

    def run(argv: list[str]) -> int:
        code = cli.main(argv)
        captured = capfd.readouterr()
        outputs.extend([captured.out, captured.err])
        return code

    assert run(["judge", "--run", str(run_dir), "--config", str(config), "--judge", "J-A", "--no-wait"]) == 0
    assert run(["collect", "--run", str(run_dir), "--config", str(config), "--judge", "J-A"]) == 0
    plain = _config(tmp_path, {"J-B": {"batch": False}})
    assert run(["judge", "--run", str(run_dir), "--config", str(plain), "--judge", "J-B"]) == 0
    assert run(["translate", "--run", str(run_dir), "--config", str(config)]) == 0
    assert run(["credential-check"]) == 0
    built = list(factory.calls)

    leaking = FakeAnthropic()
    leaking.messages.batches.create = _raising(_error_echoing_the_key())
    leaking.messages.create = _raising(_error_echoing_the_key())
    leaking.models.with_raw_response.list = _raising(_error_echoing_the_key())
    leaking_factory = _install(monkeypatch, leaking)
    other = _run_dir(private_runs_root, "anthropic-key-hygiene-errors", keys=("J-A", "J-B"))
    assert run(["judge", "--run", str(other), "--config", str(config), "--judge", "J-A"]) == 4
    assert run(["judge", "--run", str(other), "--config", str(plain), "--judge", "J-B"]) == 4
    assert run(["credential-check"]) == 4

    assert built and leaking_factory.calls
    assert all(call == {"api_key": TEST_KEY, "base_url": "https://api.anthropic.com"} for call in built + leaking_factory.calls)
    everything = "\n".join([*outputs, caplog.text, _files_text(run_dir), _files_text(other)])
    assert TEST_KEY not in everything
    assert TEST_KEY[13:45] not in everything


# --- the credential check ----------------------------------------------------------------------------------------


def test_credential_check_prints_the_last_six_characters_of_the_organization_id(monkeypatch, capsys):
    factory = _install(monkeypatch, FakeAnthropic(headers={"anthropic-organization-id": "org-0000-placeholder-a1b2c3"}))
    assert cli.main(["credential-check"]) == 0
    out = capsys.readouterr().out
    assert "organization ends a1b2c3" in out
    assert "models=3" in out
    assert TEST_KEY not in out
    _only_eval_key(factory)


def test_credential_check_without_the_header_prints_the_time_of_the_call(monkeypatch, capsys):
    _install(monkeypatch, FakeAnthropic())
    before = datetime.now(UTC).strftime("%Y-%m-%dT%H")
    assert cli.main(["credential-check"]) == 0
    out = capsys.readouterr().out
    assert "organization: not named by the response (call at " in out
    assert before in out


def test_credential_check_waits_out_a_401_or_403_minute_then_succeeds(monkeypatch, capsys):
    waits: list[float] = []
    now = [0.0]

    def sleep(seconds: float) -> None:
        waits.append(seconds)
        now[0] += seconds

    monkeypatch.setattr(cli, "SLEEP", sleep)
    monkeypatch.setattr(cli, "CLOCK", lambda: now[0])
    client = FakeAnthropic(list_script=["401", "403", "401", "ok"], headers={"anthropic-organization-id": "org-zzzzzz"})
    _install(monkeypatch, client)
    assert cli.main(["credential-check"]) == 0
    assert client.list_calls == 4 and len(waits) == 3
    assert "organization ends zzzzzz" in capsys.readouterr().out


def test_credential_check_gives_up_after_three_minutes_with_exit_4(monkeypatch):
    now = [0.0]

    def sleep(seconds: float) -> None:
        now[0] += seconds

    monkeypatch.setattr(cli, "SLEEP", sleep)
    monkeypatch.setattr(cli, "CLOCK", lambda: now[0])
    client = FakeAnthropic(list_script=["401"] * 100)
    _install(monkeypatch, client)
    assert cli.main(["credential-check"]) == 4
    assert now[0] <= 180


# --- the translator ----------------------------------------------------------------------------------------------


def _targets() -> list[str]:
    source = review_fixture.fixture_language()
    return [code for code in LANGUAGE_CODES if code != source][:2]


def _translate_config(tmp_path: Path, **translator) -> Path:
    base = {"price": {"input_usd_per_mtok": 1.0, "output_usd_per_mtok": 2.0}, "budget_usd": 10.0, "target_languages": _targets()}
    return _config(tmp_path, translator={**base, **translator})


def _queue_items(run_dir: Path) -> int:
    return len(json.loads((run_dir / "queue.json").read_text())["entries"])


def test_translate_stores_one_structured_translation_per_item_and_target_language(private_runs_root, tmp_path, monkeypatch):
    run_dir = private_runs_root / "review" / "translate"
    assert review_fixture.run_fixture(run_dir).exit_code == 0
    client = FakeAnthropic()
    factory = _install(monkeypatch, client)
    config = _translate_config(tmp_path)
    assert cli.main(["translate", "--run", str(run_dir), "--config", str(config)]) == 0
    items = _queue_items(run_dir)
    assert items > 0
    (requests,) = client.batches_created
    assert len(requests) == items * len(_targets())
    for request in requests:
        params = request["params"]
        assert params["model"] == "fixture-translator"
        assert params["system"][0]["cache_control"] == {"type": "ephemeral", "ttl": "1h"}
        assert params["output_config"]["effort"] == translate.TRANSLATOR_EFFORT
        for key in FORBIDDEN_KEYS:
            assert key not in params
    for language in _targets():
        records = translate.load_translations(run_dir, language)
        assert len(records) == items
        assert all(record.segments for record in records)
        ids = {segment.id for segment in records[0].segments}
        assert "question" in ids
    _only_eval_key(factory)
    assert cli.main(["translate", "--run", str(run_dir), "--config", str(config)]) == 0
    assert len(client.batches_created) == 1


def test_translate_refuses_a_reply_with_other_segments_and_retries_later(private_runs_root, tmp_path, monkeypatch):
    run_dir = private_runs_root / "review" / "translate-bad"
    assert review_fixture.run_fixture(run_dir).exit_code == 0
    client = FakeAnthropic(lambda params: "badids")
    _install(monkeypatch, client)
    config = _translate_config(tmp_path)
    assert cli.main(["translate", "--run", str(run_dir), "--config", str(config)]) == 0
    records = translate.load_translations(run_dir, _targets()[0])
    assert {record.error for record in records} == {"invalid_output"}
    client.behaviour = lambda params: "ok"
    assert cli.main(["translate", "--run", str(run_dir), "--config", str(config)]) == 0
    assert len(client.batches_created) == 2
    assert all(request["custom_id"].count("-a2-") == 1 for request in client.batches_created[1])


def test_translate_has_its_own_cumulative_budget(private_runs_root, tmp_path, monkeypatch, capsys):
    run_dir = private_runs_root / "review" / "translate-budget"
    assert review_fixture.run_fixture(run_dir).exit_code == 0
    client = FakeAnthropic()
    _install(monkeypatch, client)
    assert cli.main(["translate", "--run", str(run_dir), "--config", str(_translate_config(tmp_path, budget_usd=0.0))]) == 3
    assert client.batches_created == []
    assert cli.main(["translate", "--run", str(run_dir), "--config", str(_translate_config(tmp_path)), "--budget-usd", "20"]) == 2


# --- WR-03: SDK errors on the batch, collect and translate paths are mapped, sanitised exit codes --------------------

BODY_TEXT = "provider-body-text-that-must-not-be-printed"


def _sdk_error(status: int | None):
    import anthropic
    import httpx

    request = httpx.Request("POST", "https://api.anthropic.com/v1/messages/batches")
    if status is None:
        return anthropic.APIConnectionError(request=request)
    response = httpx.Response(status, request=request, json={"error": {"message": BODY_TEXT}})
    cls = {400: anthropic.BadRequestError, 401: anthropic.AuthenticationError, 403: anthropic.PermissionDeniedError,
           429: anthropic.RateLimitError, 500: anthropic.InternalServerError}[status]
    return cls(BODY_TEXT, response=response, body={"error": {"message": BODY_TEXT}})


def _raising(error):
    def call(*args, **kwargs):
        raise error

    return call


@pytest.mark.parametrize(("status", "code"), [(401, 4), (403, 4), (429, 4), (500, 4), (None, 4), (400, 2)])
def test_a_batch_create_error_is_mapped_to_a_sanitised_exit_code(status, code, private_runs_root, tmp_path, monkeypatch, capsys):
    run_dir = _run_dir(private_runs_root, f"anthropic-sdk-create-{status}")
    client = FakeAnthropic()
    client.messages.batches.create = _raising(_sdk_error(status))
    _install(monkeypatch, client)
    assert _judge(run_dir, _config(tmp_path)) == code
    err = capsys.readouterr().err
    assert BODY_TEXT not in err and "Traceback" not in err
    assert ("APIConnectionError" if status is None else str(status)) in err
    assert not (run_dir / "batches" / "J-A").exists() or not list((run_dir / "batches" / "J-A").glob("*.json"))
    assert _records(run_dir) == []


def test_collect_and_translate_map_retrieve_and_results_errors(private_runs_root, tmp_path, monkeypatch, capsys):
    run_dir = _run_dir(private_runs_root, "anthropic-sdk-collect")
    client = FakeAnthropic(polls=10**6)
    _install(monkeypatch, client)
    config = _config(tmp_path)
    assert _judge(run_dir, config, "J-A", "--no-wait") == 0
    client.messages.batches.retrieve = _raising(_sdk_error(None))
    assert cli.main(["collect", "--run", str(run_dir), "--config", str(config), "--judge", "J-A"]) == 4
    client.messages.batches.retrieve = lambda batch_id: SimpleNamespace(id=batch_id, processing_status="ended")
    client.messages.batches.results = _raising(_sdk_error(401))
    assert cli.main(["collect", "--run", str(run_dir), "--config", str(config), "--judge", "J-A"]) == 4
    translate_run = private_runs_root / "review" / "anthropic-sdk-translate"
    assert review_fixture.run_fixture(translate_run).exit_code == 0
    client.messages.batches.create = _raising(_sdk_error(400))
    assert cli.main(["translate", "--run", str(translate_run), "--config", str(_translate_config(tmp_path))]) == 2
    err = capsys.readouterr().err
    assert BODY_TEXT not in err and "Traceback" not in err


# --- WR-04: a billed batch result is recorded even when its packet is gone at collect time ---------------------------


def test_collect_records_and_charges_a_result_whose_packet_is_gone(private_runs_root, tmp_path, monkeypatch):
    from rag_eval.golden_review import dispatch
    from rag_eval.golden_review.config import load_config

    run_dir = _run_dir(private_runs_root, "anthropic-packet-gone")
    client = FakeAnthropic(polls=10**6)
    _install(monkeypatch, client)
    config = _config(tmp_path)
    assert _judge(run_dir, config, "J-A", "--no-wait") == 0
    submitted = _packet_count(run_dir)
    lines = [line for line in (run_dir / "packets.jsonl").read_text().splitlines() if line]
    gone = json.loads(lines[0])["item_id"]
    (run_dir / "packets.jsonl").write_text("".join(line + "\n" for line in lines[1:]))
    client.polls = 0
    assert cli.main(["collect", "--run", str(run_dir), "--config", str(config), "--judge", "J-A"]) == 0
    records = _records(run_dir)
    assert len(records) == submitted
    assert any(record.item_id == gone for record in records)
    judge = load_config(config).judge("J-A")
    assert dispatch.recorded_cost(run_dir, judge) == pytest.approx(sum(record.cost_usd for record in records))
    assert all(record.cost_usd > 0 for record in records)


def test_a_stored_verdict_is_checked_against_the_packet_it_matches(private_runs_root):
    from rag_eval.golden_review import pipeline
    from rag_eval.golden_review.judges import matching_records

    run_dir = private_runs_root / "review" / "anthropic-recheck"
    assert review_fixture.run_fixture(run_dir).exit_code == 0
    packet = next(packet for packet in pipeline.load_packets(run_dir) if packet.kind == "answerable")
    verdict = fake_verdict("no_answer", "accept")
    record = JudgeRecord(
        item_id=packet.item_id, judge_key="J-A", prompt_sha256="a" * 64, packet_sha256=packet.packet_sha256, attempt=9, verdict=verdict
    )
    (matched,) = matching_records([record], packet, "J-A", "a" * 64)
    assert matched.verdict is None and matched.error == "invalid_output"


def test_collect_translate_and_decide_take_their_lock(private_runs_root, tmp_path, monkeypatch, capsys):
    from rag_eval.golden_review.store import run_lock

    run_dir = _run_dir(private_runs_root, "anthropic-locks")
    client = FakeAnthropic(polls=10**6)
    _install(monkeypatch, client)
    config = _config(tmp_path)
    assert _judge(run_dir, config, "J-A", "--no-wait") == 0
    with run_lock(run_dir, "J-A"):
        assert cli.main(["collect", "--run", str(run_dir), "--config", str(config), "--judge", "J-A"]) == 2
        assert _judge(run_dir, config, "J-A") == 2
        assert capsys.readouterr().err.count("J-A lock") == 2
    with run_lock(run_dir, "translator"):
        assert cli.main(["translate", "--run", str(run_dir), "--config", str(_translate_config(tmp_path))]) == 2
    assert len(client.batches_created) == 1
    with run_lock(run_dir, "decisions"):
        argv = ["decide", "--run", str(run_dir), "--config", str(config), "--golden", str(run_dir / "golden.jsonl"), "--decisions", str(run_dir / "x.json")]
        capsys.readouterr()
        assert cli.main(argv) == 2
        assert "decisions lock" in capsys.readouterr().err


# --- WR-06: plain Anthropic requests reserve the cache-write premium they can be charged -----------------------------


def test_plain_requests_reserve_their_worst_case_cost_with_the_cache_write(private_runs_root, tmp_path, monkeypatch):
    from rag_eval.golden_review.budget import cost_usd
    from rag_eval.golden_review import anthropic_client, estimate, pipeline
    from rag_eval.golden_review.config import load_config

    run_dir = _run_dir(private_runs_root, "anthropic-plain-reserve")
    packet = pipeline.load_packets(run_dir)[0]
    system, user = estimate.prompt_tokens(estimate.JUDGE_PROMPTS), estimate.packet_tokens(packet)
    judge = load_config(_config(tmp_path, {"J-A": {"batch": False}})).judge("J-A")
    worst = anthropic_client.estimate_cost(system, user, judge.max_output_tokens, judge.price, batch=False)
    assert cost_usd(cli._call_estimate(judge)(packet), judge.price) >= worst - 1e-12
    # a limit that covers the system prompt at 1x but not at the 2x cache-write price starts no call
    at_one_x = ((system + user) * 1.0 + judge.max_output_tokens * 2.0) / 1_000_000
    client = FakeAnthropic()
    _install(monkeypatch, client)
    tight = _config(tmp_path, {"J-A": {"batch": False, "budget_usd": (at_one_x + worst) / 2}})
    assert _judge(run_dir, tight, "J-A", "--limit", "1") == 3
    assert client.plain == []


# --- WR-11: translator spend on a language no longer configured still counts ----------------------------------------


def test_translator_spend_on_a_language_no_longer_configured_counts_toward_its_limit(private_runs_root, tmp_path, monkeypatch):
    from rag_eval.golden_review.config import load_config
    from rag_eval.golden_review.store import append_jsonl

    run_dir = private_runs_root / "review" / "translate-removed-language"
    assert review_fixture.run_fixture(run_dir).exit_code == 0
    removed, kept = _targets()
    spent = translate.TranslationRecord(item_id="rv-fixture-001", language=removed, source_sha256="f" * 64, attempt=1, error="http", cost_usd=4.0)
    append_jsonl(translate.translation_path(run_dir, removed), spent)
    config = _translate_config(tmp_path, target_languages=[kept], budget_usd=4.0)
    assert translate.recorded_cost(run_dir, load_config(config).translator) == pytest.approx(4.0)
    client = FakeAnthropic()
    _install(monkeypatch, client)
    assert cli.main(["translate", "--run", str(run_dir), "--config", str(config)]) == 3
    assert client.batches_created == []
