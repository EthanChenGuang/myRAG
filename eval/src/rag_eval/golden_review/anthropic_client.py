"""The Anthropic judge (Message Batches or plain requests), the batch translator's requests and the credential check.

The proxy of the environment injects the credential for the provider's host. The session never holds it. A request
without injection fails with 401.

Every client is built by `build_client` with `PROXY_PLACEHOLDER_KEY` and the provider's base address given explicitly,
after `assert_proxy_route()`; this module reads no environment variable. SDK names follow the claude-api skill (Python
batches and structured outputs, prompt caching, model migration) and were checked in the installed `anthropic==2.12.0`:
`client.messages.batches.create(requests=[{custom_id, params}])`, `.retrieve(id).processing_status`, `.results(id)`
keyed by `custom_id`; `output_config` with `effort` and `format` (`json_schema`, the schema passed through
`anthropic.transform_schema`, which moves constraints the API does not take into descriptions; the reply is validated
against the full contract here); a system text block with `cache_control` ttl `1h`; `stop_reason` `refusal` and
`max_tokens`. A request sends no temperature, top_p, top_k, thinking, tool_choice or fallbacks (a batch may not set
fallbacks). Costs: the configured price per million tokens, cache writes at 2x and cache reads at 0.1x the input price
(the highest documented read share), and half of that in a batch. The anthropic package is imported only to build a
client or transform a schema.
"""

import hashlib
import re
from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError
from rag_sidecar.contracts.finetune import TokenPrice
from rag_sidecar.contracts.golden_review import (
    JudgeRecord,
    JudgeUsage,
    JudgeVerdict,
    ReviewJudge,
    ReviewPacket,
)

from rag_eval.finetune.budget import TOKENS_PER_MILLION, prices_known
from rag_eval.finetune.llm import (
    BACKOFF_BASE_SECONDS,
    MAX_BACKOFF_SECONDS,
    retry_delay_seconds,
)
from rag_eval.golden_review.credentials import (
    PROVIDER_BASE_URL,
    PROXY_PLACEHOLDER_KEY,
    assert_proxy_route,
)
from rag_eval.golden_review.errors import STOP_RUN_STATUSES, JudgeUnavailable
from rag_eval.golden_review.openrouter_client import Attempt
from rag_eval.golden_review.packets import render_packet
from rag_eval.golden_review.store import InputError, read_json, write_json

BATCH_PRICE_SHARE = 0.5
CACHE_WRITE_1H_MULTIPLIER = 2.0
CACHE_READ_MULTIPLIER = 0.1
CACHE_TTL = "1h"
ANTHROPIC_EFFORTS = frozenset({"low", "medium", "high", "xhigh", "max"})
ORGANIZATION_HEADER = "anthropic-organization-id"
BATCHES_DIR = "batches"
POLL_SECONDS = 60.0
CREDENTIAL_WAIT_SECONDS = 180.0
CREDENTIAL_RETRY_SECONDS = 15.0
_BATCH_ID = re.compile(r"^[A-Za-z0-9_-]{1,128}$")
_UNSAFE = re.compile(r"[^a-z0-9_-]")


class CredentialCheckFailed(JudgeUnavailable):
    """The credential check got no answer it can report (exit 4)."""


class ProviderUnavailable(JudgeUnavailable):
    """A batch call failed on the provider's side, on the credential or billing (401, 402, 403), at the rate limit or in
    the connection (exit 4). The message holds the call, the error class and the status code only."""


class ProviderRequestRefused(InputError):
    """The provider refused a batch call as a bad request (another 4xx; exit 2). Class and status code only."""


def provider_call(what: str, call: Callable[[], Any]) -> Any:
    """Runs one SDK call of the batch path and maps an `anthropic.APIError` to a tool error that carries the class name
    and the status code only (never the response body, which can echo request text)."""
    import anthropic

    try:
        return call()
    except anthropic.APIError as exc:
        status = getattr(exc, "status_code", None)
        status = status if isinstance(status, int) else None
        text = f"{what}: {type(exc).__name__}" + (f" {status}" if status is not None else "")
        if status is not None and 400 <= status < 500 and status != 429 and status not in STOP_RUN_STATUSES:
            raise ProviderRequestRefused(text) from None
        raise ProviderUnavailable(text) from None


ClientFactory = Callable[..., Any]


def sdk_client_factory(*, api_key: str, base_url: str) -> Any:
    import anthropic

    return anthropic.Anthropic(api_key=api_key, base_url=base_url, max_retries=0)


def build_client(factory: ClientFactory | None = None) -> Any:
    """The one way a client is built: the route check first, then the placeholder key and the provider's address."""
    assert_proxy_route()
    return (factory or sdk_client_factory)(api_key=PROXY_PLACEHOLDER_KEY, base_url=PROVIDER_BASE_URL)


def output_schema(model: type[BaseModel]) -> dict[str, Any]:
    import anthropic

    return anthropic.transform_schema(model)


# --- money -----------------------------------------------------------------------------------------------------------


def usage_cost(usage: JudgeUsage, price: TokenPrice, *, batch: bool) -> float | None:
    if not prices_known(price):
        return None
    input_price = price.input_usd_per_mtok
    total = (
        usage.input_tokens * input_price
        + usage.cache_write_tokens * input_price * CACHE_WRITE_1H_MULTIPLIER
        + usage.cache_read_tokens * input_price * CACHE_READ_MULTIPLIER
        + usage.output_tokens * price.output_usd_per_mtok
    ) / TOKENS_PER_MILLION
    return total * (BATCH_PRICE_SHARE if batch else 1.0)


def estimate_cost(system_tokens: int, user_tokens: int, output_tokens: int, price: TokenPrice, *, batch: bool) -> float:
    """A request's reservation: the system prompt as a cache write (the dearest case), the user message at the input
    price and the whole output ceiling."""
    usage = JudgeUsage(input_tokens=user_tokens, cache_write_tokens=system_tokens, output_tokens=output_tokens)
    return usage_cost(usage, price, batch=batch) or 0.0


def judge_usage(message: Any) -> JudgeUsage:
    usage = getattr(message, "usage", None)

    def count(name: str) -> int:
        value = getattr(usage, name, None)
        return int(value) if isinstance(value, int) and value >= 0 else 0

    return JudgeUsage(
        input_tokens=count("input_tokens"),
        output_tokens=count("output_tokens"),
        cache_read_tokens=count("cache_read_input_tokens"),
        cache_write_tokens=count("cache_creation_input_tokens"),
    )


# --- requests --------------------------------------------------------------------------------------------------------


def cached_system(text: str) -> list[dict[str, Any]]:
    return [{"type": "text", "text": text, "cache_control": {"type": "ephemeral", "ttl": CACHE_TTL}}]


def check_anthropic_judge(judge: ReviewJudge) -> None:
    if judge.route != "anthropic_direct":
        raise ValueError("the Anthropic judge serves route anthropic_direct only")
    if judge.reasoning_effort not in ANTHROPIC_EFFORTS:
        raise InputError(f"judge {judge.key}: effort {judge.reasoning_effort} is not an Anthropic effort level")
    if judge.temperature is not None or judge.seed is not None:
        raise InputError(f"judge {judge.key}: temperature and seed are not sent on route anthropic_direct; remove them")


def judge_params(judge: ReviewJudge, packet: ReviewPacket, system_prompt: str) -> dict[str, Any]:
    """One judge request: no temperature, top_p, top_k, thinking, tool_choice or fallbacks; the effort is explicit."""
    check_anthropic_judge(judge)
    return {
        "model": judge.model,
        "max_tokens": judge.max_output_tokens,
        "system": cached_system(system_prompt),
        "messages": [{"role": "user", "content": render_packet(packet)}],
        "output_config": {
            "effort": judge.reasoning_effort,
            "format": {"type": "json_schema", "schema": output_schema(JudgeVerdict)},
        },
    }


def _text_of(message: Any) -> str | None:
    for block in getattr(message, "content", None) or []:
        if getattr(block, "type", None) == "text" and isinstance(getattr(block, "text", None), str):
            return block.text
    return None


@dataclass(frozen=True)
class Outcome:
    """What a finished message means: `error` set, or `text` holding the structured reply."""

    usage: JudgeUsage
    model: str | None
    error: Literal["refusal", "truncated", "model_mismatch", "invalid_output"] | None = None
    text: str | None = None


def read_message(message: Any, pinned_model: str) -> Outcome:
    usage = judge_usage(message)
    model = getattr(message, "model", None)
    model = model if isinstance(model, str) else None
    stop = getattr(message, "stop_reason", None)
    if stop == "refusal":
        return Outcome(usage, model, "refusal")
    if stop == "max_tokens":
        return Outcome(usage, model, "truncated")
    if model is None or not model.startswith(pinned_model):
        return Outcome(usage, model, "model_mismatch")
    text = _text_of(message)
    if text is None:
        return Outcome(usage, model, "invalid_output")
    return Outcome(usage, model, text=text)


@dataclass(frozen=True)
class Target:
    """What a record names of its packet: the item, the round and the packet hash (also when the packet is gone)."""

    item_id: str
    round: str
    packet_sha256: str


def judge_record(
    message: Any, *, judge: ReviewJudge, packet: ReviewPacket | Target, attempt: int, prompt_sha256: str, batch: bool
) -> JudgeRecord:
    outcome = read_message(message, judge.model)
    fields: dict[str, Any] = {
        "item_id": packet.item_id,
        "judge_key": judge.key,
        "round": packet.round,
        "prompt_sha256": prompt_sha256,
        "packet_sha256": packet.packet_sha256,
        "attempt": attempt,
        "model": outcome.model if outcome.model and len(outcome.model) <= 128 else None,
        "usage": outcome.usage,
        "cost_usd": usage_cost(outcome.usage, judge.price, batch=batch),
    }
    if outcome.error is not None:
        return JudgeRecord(**fields, error=outcome.error)
    try:
        verdict = JudgeVerdict.model_validate_json(outcome.text or "")
    except ValidationError:
        return JudgeRecord(**fields, error="invalid_output")
    try:
        return JudgeRecord(**fields, verdict=verdict)
    except ValidationError:
        return JudgeRecord(**{**fields, "model": None}, verdict=verdict)


def error_record(judge_key: str, packet: ReviewPacket | Target, attempt: int, prompt_sha256: str, cost: float = 0.0) -> JudgeRecord:
    return JudgeRecord(
        item_id=packet.item_id,
        judge_key=judge_key,
        round=packet.round,
        prompt_sha256=prompt_sha256,
        packet_sha256=packet.packet_sha256,
        attempt=attempt,
        error="http",
        cost_usd=cost,
    )


# --- plain requests (batch false) --------------------------------------------------------------------------------------


class AnthropicJudge:
    """One plain Messages request per packet with the same body as a batch request; used when `batch` is false."""

    def __init__(self, judge: ReviewJudge, *, client: Any, system_prompt: str):
        check_anthropic_judge(judge)
        self.judge = judge
        self.client = client
        self.system_prompt = system_prompt

    def send(self, packet: ReviewPacket, *, attempt: int, prompt_sha256: str) -> Attempt:
        params = judge_params(self.judge, packet, self.system_prompt)
        try:
            message = self.client.messages.create(**params)
        except Exception as exc:  # noqa: BLE001 - every provider failure becomes an http record; no text is kept
            status = getattr(exc, "status_code", None)
            record = error_record(self.judge.key, packet, attempt, prompt_sha256)
            if status in STOP_RUN_STATUSES:
                return Attempt(record, retryable=False, stop_run=f"the provider refused the request ({status})")
            if not isinstance(status, int):
                delay = min(BACKOFF_BASE_SECONDS * (2**attempt), MAX_BACKOFF_SECONDS)
                return Attempt(record, retry_after=delay, billed_unknown=True)
            delay = retry_delay_seconds(exc, attempt)
            if delay is None and status >= 500:
                delay = min(BACKOFF_BASE_SECONDS * (2**attempt), MAX_BACKOFF_SECONDS)
            return Attempt(record, retryable=delay is not None, retry_after=delay or 0.0, billed_unknown=status >= 500)
        return Attempt(judge_record(message, judge=self.judge, packet=packet, attempt=attempt, prompt_sha256=prompt_sha256, batch=False))

    def judge_packet(self, packet: ReviewPacket, *, attempt: int, prompt_sha256: str) -> JudgeRecord:
        return self.send(packet, attempt=attempt, prompt_sha256=prompt_sha256).record


# --- batches ---------------------------------------------------------------------------------------------------------


class BatchItem(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    custom_id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,64}$")
    item_id: str
    round: Literal["first", "fix"] = "first"
    packet_sha256: str | None = None
    language: str | None = None
    source_sha256: str | None = None
    attempt: int = Field(ge=1)
    reserved_usd: float = Field(ge=0)


class BatchState(BaseModel):
    """A submitted batch: kept under `batches/<owner>/<batch id>.json` until its results are collected."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    batch_id: str = Field(pattern=_BATCH_ID.pattern)
    owner: str
    kind: Literal["judge", "translator"]
    prompt_sha256: str
    created_at: str
    items: list[BatchItem]
    collected: bool = False

    @property
    def reserved_usd(self) -> float:
        return sum(item.reserved_usd for item in self.items)


def custom_id(item_id: str, attempt: int, salt: str = "") -> str:
    """The item id (made safe and cut), the attempt, and a short hash that keeps ids of one batch distinct."""
    safe = _UNSAFE.sub("_", item_id)[:44]
    digest = hashlib.sha256(f"{salt}\n{item_id}".encode()).hexdigest()[:8]
    return f"{safe}-a{attempt}-{digest}"


def batch_dir(run_dir: Path, owner: str) -> Path:
    return Path(run_dir) / BATCHES_DIR / owner


def batch_states(run_dir: Path, owner: str) -> list[BatchState]:
    directory = batch_dir(run_dir, owner)
    if not directory.is_dir():
        return []
    return [read_json(path, BatchState) for path in sorted(directory.glob("*.json"))]


def open_batches(run_dir: Path, owner: str) -> list[BatchState]:
    return [state for state in batch_states(run_dir, owner) if not state.collected]


def submit_batch(
    client: Any,
    run_dir: Path,
    *,
    owner: str,
    kind: Literal["judge", "translator"],
    prompt_sha256: str,
    entries: Sequence[tuple[BatchItem, Mapping[str, Any]]],
) -> BatchState:
    requests = [{"custom_id": item.custom_id, "params": dict(params)} for item, params in entries]
    batch = provider_call("batch create", lambda: client.messages.batches.create(requests=requests))
    batch_id = getattr(batch, "id", None)
    if not isinstance(batch_id, str) or not _BATCH_ID.fullmatch(batch_id):
        raise InputError("the provider returned a batch id this tool cannot store")
    state = BatchState(
        batch_id=batch_id,
        owner=owner,
        kind=kind,
        prompt_sha256=prompt_sha256,
        created_at=datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        items=[item for item, _ in entries],
    )
    write_json(batch_dir(run_dir, owner) / f"{batch_id}.json", state)
    return state


def mark_collected(run_dir: Path, state: BatchState) -> None:
    write_json(batch_dir(run_dir, state.owner) / f"{state.batch_id}.json", state.model_copy(update={"collected": True}))


def batch_ended(client: Any, batch_id: str) -> bool:
    batch = provider_call("batch retrieve", lambda: client.messages.batches.retrieve(batch_id))
    return getattr(batch, "processing_status", None) == "ended"


def wait_for_batch(client: Any, batch_id: str, *, sleep: Callable[[float], None], poll_seconds: float = POLL_SECONDS) -> None:
    while not batch_ended(client, batch_id):
        sleep(poll_seconds)


def batch_results(client: Any, state: BatchState) -> dict[str, Any]:
    """Results by custom id (they come in any order); ids this batch did not submit are ignored."""
    known = {item.custom_id for item in state.items}

    def read() -> dict[str, Any]:
        out: dict[str, Any] = {}
        for line in client.messages.batches.results(state.batch_id):
            cid = getattr(line, "custom_id", None)
            if cid in known:
                out[cid] = getattr(line, "result", None)
        return out

    return provider_call("batch results", read)


def succeeded_message(result: Any) -> Any | None:
    if getattr(result, "type", None) == "succeeded":
        return getattr(result, "message", None)
    return None


def judge_batch_entries(
    judge: ReviewJudge,
    pending: Iterable[tuple[ReviewPacket, int, float]],
    system_prompt: str,
) -> list[tuple[BatchItem, dict[str, Any]]]:
    entries = []
    for packet, attempt, reserved in pending:
        item = BatchItem(
            custom_id=custom_id(packet.item_id, attempt, packet.round + packet.packet_sha256),
            item_id=packet.item_id,
            round=packet.round,
            packet_sha256=packet.packet_sha256,
            attempt=attempt,
            reserved_usd=reserved,
        )
        entries.append((item, judge_params(judge, packet, system_prompt)))
    return entries


def collect_judge_batch(
    client: Any, state: BatchState, judge: ReviewJudge, packets: Mapping[tuple[str, str], ReviewPacket]
) -> list[JudgeRecord]:
    """One record per submitted item: a verdict, or refusal, truncated, model_mismatch, invalid_output, or http for an
    errored, canceled, expired or missing result; each charged at the batch price from its usage. An item whose packet
    is no longer among the run's packets (prepare ran again while the batch was open) is recorded all the same, under
    the packet hash it was sent with, so its cost stays in the judge's cumulative spend."""
    results = batch_results(client, state)
    records: list[JudgeRecord] = []
    for item in state.items:
        packet: ReviewPacket | Target | None = packets.get((item.round, item.packet_sha256 or ""))
        if packet is None:
            if item.packet_sha256 is None:
                raise InputError("a judge batch item names no packet hash")
            packet = Target(item_id=item.item_id, round=item.round, packet_sha256=item.packet_sha256)
        message = succeeded_message(results.get(item.custom_id))
        if message is None:
            records.append(error_record(judge.key, packet, item.attempt, state.prompt_sha256))
            continue
        records.append(
            judge_record(message, judge=judge, packet=packet, attempt=item.attempt, prompt_sha256=state.prompt_sha256, batch=True)
        )
    return records


# --- the credential check --------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class CredentialCheck:
    organization_tail: str | None
    models: int
    called_at: str


def credential_check(
    client: Any,
    *,
    sleep: Callable[[float], None],
    clock: Callable[[], float],
    now: Callable[[], datetime] = lambda: datetime.now(UTC),
    wait_seconds: float = CREDENTIAL_WAIT_SECONDS,
    retry_seconds: float = CREDENTIAL_RETRY_SECONDS,
) -> CredentialCheck:
    """One free model-list call through the client; a 401 or 403 is tried again for up to `wait_seconds` (the proxy
    may need about a minute after the credential is saved)."""
    started = clock()
    while True:
        called_at = now().strftime("%Y-%m-%dT%H:%M:%SZ")
        try:
            raw = client.models.with_raw_response.list()
        except Exception as exc:  # noqa: BLE001 - reported by class and status only
            status = getattr(exc, "status_code", None)
            if status in (401, 403):
                if clock() - started + retry_seconds > wait_seconds:
                    raise CredentialCheckFailed(f"credential not accepted ({status}) after {int(wait_seconds)} seconds") from None
                sleep(retry_seconds)
                continue
            raise CredentialCheckFailed(f"model list failed: {type(exc).__name__} {status or ''}".strip()) from None
        organization = raw.headers.get(ORGANIZATION_HEADER)
        page = raw.parse()
        count = len(list(getattr(page, "data", None) or []))
        tail = organization[-6:] if isinstance(organization, str) and organization else None
        return CredentialCheck(organization_tail=tail, models=count, called_at=called_at)


def credential_lines(check: CredentialCheck) -> list[str]:
    head = (
        f"organization ends {check.organization_tail}"
        if check.organization_tail is not None
        else f"organization: not named by the response (call at {check.called_at} UTC)"
    )
    return [f"credential-check: {head}", f"credential-check: models={check.models}"]

