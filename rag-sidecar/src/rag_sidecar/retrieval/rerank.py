"""Placeholder (plan 08-22b Task 4 RED): names only."""

from __future__ import annotations

from typing import Any


class RerankReplyError(Exception):
    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


def rerank_text(section_path: list[str], content: str) -> tuple[str, int]:
    return "", -1


def json_stringify(value: Any) -> str:
    return ""


def cohere_body(model: str, query: str, documents: list[str], want_spans: bool) -> bytes:
    return b""


def voyage_body(model: str, query: str, documents: list[str]) -> bytes:
    return b""


def parse_js_json(content: bytes) -> Any:
    return None


def parse_cohere_reply(value: Any, n: int) -> tuple[list[dict[str, Any]], dict[str, float] | None]:
    raise RerankReplyError("not_implemented")


def parse_voyage_reply(value: Any, n: int) -> tuple[list[dict[str, Any]], dict[str, float] | None]:
    raise RerankReplyError("not_implemented")


def complete_scores(n: int, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return []


def ordered_indexes(n: int, scores: list[dict[str, Any]]) -> list[int]:
    return []
