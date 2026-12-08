"""Pure port of the TS rerank adapters' text, request bodies and reply reading (plan 08-22b, D-23; owner answer rerank-client-module).

TS sources: the rerank adapters' text.ts (rerankText), cohere.ts and voyage.ts (request bodies, zod reply schemas), scores.ts
(completeScores), and sortedByScore in the v2 rank stage. Shared vectors: tests/fixtures/python-parity/rank.json.

JavaScript semantics this module reproduces on purpose:
- the legacy-prefix regex runs with the `iu` flags: `\\s` is JavaScript's whitespace set (it excludes \\x1c-\\x1f and \\x85, which
  Python's `\\s` includes), `\\d` is ASCII, `.` excludes the four line terminators;
- `JSON.stringify` writes non-ASCII text as is and escapes a lone surrogate as a lowercase `\\uXXXX`;
- `Response.json` drops a UTF-8 BOM and replaces invalid bytes; `JSON.parse` has no NaN or Infinity token;
- zod's `z.number().int()` accepts an integral float and never a boolean; an optional member that is present must not be null.

Accepted differences (owner, 2026-12-06): a non-finite span score or usage value fails here where TS would keep it.
No HTTP import, no environment read and no log line here; rerank_client.py sends the bytes.
"""

from __future__ import annotations

import json
import math
import re
from typing import Any

_JS_WHITESPACE = "[\\t\\n\\x0b\\x0c\\r \\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000\\ufeff]"
_JS_DOT = "[^\\n\\r\\u2028\\u2029]"
LEGACY_PREFIX = re.compile(
    f"Document:{_JS_WHITESPACE}*({_JS_DOT}+?)\\.{_JS_WHITESPACE}*Chunk{_JS_WHITESPACE}+[0-9]+{_JS_WHITESPACE}+of"
    f"{_JS_WHITESPACE}+[0-9]+\\.{_JS_WHITESPACE}*Content:{_JS_WHITESPACE}*",
    re.IGNORECASE,
)
_LONE_SURROGATE = re.compile("[\\ud800-\\udfff]")


class RerankReplyError(Exception):
    """A vendor reply or score list TS would refuse. Carries a code only, never the reply body."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


def rerank_text(section_path: list[str], content: str) -> tuple[str, int]:
    """rerankText: the section path joined with ' > ' and a newline, then the body with the legacy chunk prefix stripped; the prefix
    length counts code points (Array.from)."""
    match = LEGACY_PREFIX.match(content)
    body = content[match.end() :] if match else content
    if not section_path:
        return body, 0
    prefix = " > ".join(section_path) + "\n"
    return prefix + body, len(prefix)


def json_stringify(value: Any) -> str:
    """JSON.stringify (well-formed): compact, non-ASCII as is, every lone surrogate as a lowercase \\uXXXX escape."""
    text = json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    text = text.encode("utf-16", "surrogatepass").decode("utf-16", "surrogatepass")
    return _LONE_SURROGATE.sub(lambda m: f"\\u{ord(m.group(0)):04x}", text)


def cohere_body(model: str, query: str, documents: list[str], want_spans: bool) -> bytes:
    body: dict[str, Any] = {"model": model, "query": query, "documents": list(documents)}
    if want_spans:
        body["relevant_spans"] = {"mode": "enabled"}
    return json_stringify(body).encode("utf-8")


def voyage_body(model: str, query: str, documents: list[str]) -> bytes:
    body = {"model": model, "query": query, "documents": list(documents), "truncation": True, "return_documents": False}
    return json_stringify(body).encode("utf-8")


def _no_constant(_name: str) -> Any:
    raise RerankReplyError("invalid_json")


def parse_js_json(content: bytes) -> Any:
    """Response.json(): UTF-8 with the BOM dropped and invalid bytes replaced, then JSON.parse (no NaN or Infinity token)."""
    text = content.decode("utf-8-sig", errors="replace")
    try:
        return json.loads(text, parse_constant=_no_constant)
    except (ValueError, RecursionError):
        raise RerankReplyError("invalid_json") from None


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _js_int(value: Any, code: str) -> int:
    if not _is_number(value) or (isinstance(value, float) and not value.is_integer()):
        raise RerankReplyError(code)
    return int(value)


def _js_finite(value: Any, code: str) -> float:
    if not _is_number(value) or not math.isfinite(value):
        raise RerankReplyError(code)
    return float(value)


def _object(value: Any, code: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise RerankReplyError(code)
    return value


def _optional_object(parent: dict[str, Any], key: str, code: str) -> dict[str, Any] | None:
    if key not in parent:
        return None
    return _object(parent[key], code)


def _list(value: Any, code: str) -> list[Any]:
    if not isinstance(value, list):
        raise RerankReplyError(code)
    return value


def _spans(value: Any) -> list[dict[str, Any]]:
    spans = []
    for raw in _list(value, "spans"):
        span = _object(raw, "span")
        spans.append(
            {
                "start": _js_int(span.get("start"), "span_start"),
                "end": _js_int(span.get("end"), "span_end"),
                "score": _js_finite(span.get("score"), "span_score"),
            }
        )
    return spans


def parse_cohere_reply(value: Any, n: int) -> tuple[list[dict[str, Any]], dict[str, float] | None]:
    """The CohereResponse schema of cohere.ts, then completeScores; usage is meta.billed_units when present."""
    reply = _object(value, "reply")
    rows = []
    for raw in _list(reply.get("results"), "results"):
        item = _object(raw, "result")
        index = _js_int(item.get("index"), "index")
        if index < 0:
            raise RerankReplyError("index")
        row: dict[str, Any] = {"index": index, "score": _js_finite(item.get("relevance_score"), "score")}
        if "relevant_spans" in item:
            row["spans"] = _spans(item["relevant_spans"])
        rows.append(row)
    usage: dict[str, float] | None = None
    meta = _optional_object(reply, "meta", "meta")
    if meta is not None and "billed_units" in meta:
        units = _object(meta["billed_units"], "billed_units")
        usage = {key: _js_finite(amount, "billed_units") for key, amount in units.items()}
    return complete_scores(n, rows), usage


def parse_voyage_reply(value: Any, n: int) -> tuple[list[dict[str, Any]], dict[str, float] | None]:
    """The VoyageResponse schema of voyage.ts (the SDK results shape refused), then completeScores; usage is total_tokens."""
    if isinstance(value, dict) and "results" in value and "data" not in value:
        raise RerankReplyError("sdk_shape")
    reply = _object(value, "reply")
    for key in ("object", "model"):
        if key in reply and not isinstance(reply[key], str):
            raise RerankReplyError(key)
    rows = []
    for raw in _list(reply.get("data"), "data"):
        item = _object(raw, "result")
        index = _js_int(item.get("index"), "index")
        if index < 0:
            raise RerankReplyError("index")
        rows.append({"index": index, "score": _js_finite(item.get("relevance_score"), "score")})
    usage: dict[str, float] | None = None
    usage_object = _optional_object(reply, "usage", "usage")
    if usage_object is not None and "total_tokens" in usage_object:
        usage = {"total_tokens": _js_finite(usage_object["total_tokens"], "total_tokens")}
    return complete_scores(n, rows), usage


def complete_scores(n: int, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """completeScores: every index 0..n-1 exactly once with a finite score, sorted by index."""
    if not isinstance(n, int) or isinstance(n, bool) or n < 0:
        raise RerankReplyError("document_count")
    if len(rows) != n:
        raise RerankReplyError("incomplete")
    seen: set[int] = set()
    scores = []
    for row in rows:
        index = row["index"]
        if not _is_number(index) or (isinstance(index, float) and not index.is_integer()) or not 0 <= index < n:
            raise RerankReplyError("index_out_of_range")
        index = int(index)
        if index in seen:
            raise RerankReplyError("duplicate_index")
        seen.add(index)
        entry: dict[str, Any] = {"index": index, "score": _js_finite(row["score"], "non_finite_score")}
        if "spans" in row:
            entry["spans"] = row["spans"]
        scores.append(entry)
    return sorted(scores, key=lambda entry: entry["index"])


def ordered_indexes(n: int, scores: list[dict[str, Any]]) -> list[int]:
    """sortedByScore over n hits: score descending, then index ascending; an index without a score sorts last."""
    by_index: dict[int, float] = {}
    for entry in scores:
        by_index[int(entry["index"])] = float(entry["score"])
    keyed = [(-by_index.get(index, -math.inf), index) for index in range(n)]
    return [index for _key, index in sorted(keyed)]
