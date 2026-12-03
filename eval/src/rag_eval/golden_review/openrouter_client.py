"""The router judge: one chat-completions request per packet through OpenRouter, under the configured provider policy.

The request carries the pinned model, the judge prompt and rubric as the system message, the packet as the user message,
`response_format` with the JudgeVerdict JSON Schema (strict), and a `provider` block built only from contract fields whose
allowed values are deny, false and true (order, allow_fallbacks false, data_collection deny, require_parameters true, zdr
when the configuration sets it). Router fields as read on https://openrouter.ai/docs (provider routing, chat completions,
structured outputs, reasoning tokens) at build time, 2026-12-03. The router answers 404 when no endpoint satisfies the
preferences; any 404 of the chat endpoint is therefore `policy_unavailable` and the run stops (fail closed). The key is
read from OPENROUTER_API_KEY by the command and sent only in the Authorization header; no record, log line or error text
holds it. httpx is imported when a client is built.
"""

import json
import math
import re
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from pydantic import ValidationError
from rag_sidecar.contracts.finetune import LLM_MODEL_ID_PATTERN
from rag_sidecar.contracts.golden_review import (
    JudgeRecord,
    JudgeUsage,
    JudgeVerdict,
    ReviewJudge,
    ReviewPacket,
)

from rag_eval.finetune.llm import (
    BACKOFF_BASE_SECONDS,
    MAX_BACKOFF_SECONDS,
    Usage,
    retry_delay_seconds,
)
from rag_eval.golden_review.budget import cost_usd
from rag_eval.golden_review.errors import STOP_RUN_STATUSES
from rag_eval.golden_review.packets import render_packet
from rag_eval.judge.openai_route import OPENROUTER_BASE_URL

KEY_ENV = "OPENROUTER_API_KEY"
CHAT_PATH = "/chat/completions"
SCHEMA_NAME = "judge_verdict"
TIMEOUT_SECONDS = 600.0
_POLICY_HINTS = ("no endpoints", "data policy")
_MODEL_ID = re.compile(LLM_MODEL_ID_PATTERN)


@dataclass(frozen=True)
class Attempt:
    """One request: its record, whether another attempt can succeed and the seconds to wait before it, whether a failed
    request may have been billed (its estimate is then charged), and the router's own cost figure when it gave one. An
    unusable answer is tried again at once while attempts are left; an http error only when it is a 429, a 5xx or a
    dropped connection. `stop_run` names an answer no item can change (401, 402, 403): the run stops before the next
    request and the record is not written, so no attempt is counted."""

    record: JudgeRecord
    retryable: bool = True
    retry_after: float = 0.0
    billed_unknown: bool = False
    router_cost_usd: float | None = None
    stop_run: str | None = None


def provider_block(judge: ReviewJudge) -> dict[str, Any]:
    block: dict[str, Any] = {
        "order": list(judge.provider_order),
        "allow_fallbacks": judge.allow_fallbacks,
        "data_collection": judge.data_collection,
        "require_parameters": judge.require_parameters,
    }
    if judge.zdr:
        block["zdr"] = True
    return block


def request_body(judge: ReviewJudge, packet: ReviewPacket, system_prompt: str) -> dict[str, Any]:
    if judge.route != "openrouter":
        raise ValueError("the router judge serves route openrouter only")
    body: dict[str, Any] = {
        "model": judge.model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": render_packet(packet)},
        ],
        "response_format": {
            "type": "json_schema",
            "json_schema": {"name": SCHEMA_NAME, "strict": True, "schema": JudgeVerdict.model_json_schema()},
        },
        "provider": provider_block(judge),
        "max_tokens": judge.max_output_tokens,
        "reasoning": {"effort": judge.reasoning_effort},
    }
    if judge.temperature is not None:
        body["temperature"] = judge.temperature
    if judge.seed is not None:
        body["seed"] = judge.seed
    return body


class _Status(Exception):
    def __init__(self, response: Any):
        super().__init__(response.status_code)
        self.status_code = response.status_code
        self.response = response


def _retry_delay(response: Any, attempt: int) -> float | None:
    """The shared back-off of finetune/llm.py for a 429 (its retry-after headers); exponential for a 5xx."""
    status = response.status_code
    delay = retry_delay_seconds(_Status(response), attempt)
    if delay is not None:
        return delay
    if status >= 500:
        return min(BACKOFF_BASE_SECONDS * (2**attempt), MAX_BACKOFF_SECONDS)
    return None


def _error_message(response: Any) -> str:
    try:
        payload = response.json()
    except ValueError:
        return ""
    error = payload.get("error") if isinstance(payload, Mapping) else None
    message = error.get("message") if isinstance(error, Mapping) else None
    return message.lower() if isinstance(message, str) else ""


def _number(value: Any) -> int:
    return int(value) if isinstance(value, (int, float)) and not isinstance(value, bool) and value >= 0 else 0


def _router_cost(usage: Mapping[str, Any]) -> float | None:
    cost = usage.get("cost")
    if isinstance(cost, (int, float)) and not isinstance(cost, bool) and math.isfinite(cost) and cost >= 0:
        return float(cost)
    return None


class OpenRouterJudge:
    """A ReviewJudgeClient over the router's chat-completions endpoint; `send` also reports retry and billing facts."""

    def __init__(
        self,
        judge: ReviewJudge,
        *,
        api_key: str,
        system_prompt: str,
        transport: Any = None,
        base_url: str = OPENROUTER_BASE_URL,
        timeout: float = TIMEOUT_SECONDS,
    ):
        import httpx

        if judge.route != "openrouter":
            raise ValueError("the router judge serves route openrouter only")
        self.judge = judge
        self.system_prompt = system_prompt
        self._client = httpx.Client(
            base_url=base_url,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            timeout=timeout,
            transport=transport,
            follow_redirects=False,
        )

    def close(self) -> None:
        self._client.close()

    def _record(self, packet: ReviewPacket, attempt: int, prompt_sha256: str, **fields: Any) -> JudgeRecord:
        return JudgeRecord(
            item_id=packet.item_id,
            judge_key=self.judge.key,
            round=packet.round,
            prompt_sha256=prompt_sha256,
            packet_sha256=packet.packet_sha256,
            attempt=attempt,
            **fields,
        )

    def send(self, packet: ReviewPacket, *, attempt: int, prompt_sha256: str) -> Attempt:
        import httpx

        body = request_body(self.judge, packet, self.system_prompt)
        try:
            response = self._client.post(CHAT_PATH, content=json.dumps(body, ensure_ascii=False).encode("utf-8"))
        except httpx.HTTPError:
            record = self._record(packet, attempt, prompt_sha256, error="http", cost_usd=0.0)
            delay = min(BACKOFF_BASE_SECONDS * (2**attempt), MAX_BACKOFF_SECONDS)
            return Attempt(record, retry_after=delay, billed_unknown=True)
        status = response.status_code
        if status == 404 or (400 <= status < 500 and any(hint in _error_message(response) for hint in _POLICY_HINTS)):
            record = self._record(packet, attempt, prompt_sha256, error="policy_unavailable", cost_usd=0.0)
            return Attempt(record, retryable=False)
        if status in STOP_RUN_STATUSES:
            record = self._record(packet, attempt, prompt_sha256, error="http", cost_usd=0.0)
            return Attempt(record, retryable=False, stop_run=f"the router refused the request ({status})")
        if status != 200:
            record = self._record(packet, attempt, prompt_sha256, error="http", cost_usd=0.0)
            delay = _retry_delay(response, attempt)
            return Attempt(record, retryable=delay is not None, retry_after=delay or 0.0)
        return self._parse(packet, attempt, prompt_sha256, response)

    def _parse(self, packet: ReviewPacket, attempt: int, prompt_sha256: str, response: Any) -> Attempt:
        try:
            payload = response.json()
        except ValueError:
            payload = None
        if not isinstance(payload, Mapping) or ("error" in payload and "choices" not in payload):
            record = self._record(packet, attempt, prompt_sha256, error="http", cost_usd=0.0)
            return Attempt(record, retry_after=min(BACKOFF_BASE_SECONDS * (2**attempt), MAX_BACKOFF_SECONDS), billed_unknown=True)
        raw_usage = payload.get("usage") if isinstance(payload.get("usage"), Mapping) else {}
        usage = Usage(_number(raw_usage.get("prompt_tokens")), _number(raw_usage.get("completion_tokens")))
        cost = cost_usd(usage, self.judge.price)
        common = {"usage": JudgeUsage(input_tokens=usage.input_tokens, output_tokens=usage.output_tokens), "cost_usd": cost}
        router_cost = _router_cost(raw_usage)
        model = payload.get("model")
        model = model if isinstance(model, str) else None
        recorded_model = model if model is not None and _MODEL_ID.fullmatch(model) else None

        def outcome(**fields: Any) -> Attempt:
            record = self._record(packet, attempt, prompt_sha256, model=recorded_model, **common, **fields)
            return Attempt(record, router_cost_usd=router_cost)

        choices = payload.get("choices")
        choice = choices[0] if isinstance(choices, list) and choices and isinstance(choices[0], Mapping) else None
        if choice is None:
            return outcome(error="invalid_output")
        if model is None or not model.startswith(self.judge.model):
            return outcome(error="model_mismatch")
        if choice.get("finish_reason") == "length":
            return outcome(error="truncated")
        message = choice.get("message")
        content = message.get("content") if isinstance(message, Mapping) else None
        if not isinstance(content, str):
            return outcome(error="invalid_output")
        try:
            verdict = JudgeVerdict.model_validate_json(content)
        except ValidationError:
            return outcome(error="invalid_output")
        return outcome(verdict=verdict)

    def judge_packet(self, packet: ReviewPacket, *, attempt: int, prompt_sha256: str) -> JudgeRecord:
        return self.send(packet, attempt=attempt, prompt_sha256=prompt_sha256).record
