"""PYR-03: the D-15 post-checks of src/lib/rag/query/post-checks.ts for condense, and `finishCondense` of llamaindex/condense.ts.

Text rules follow JavaScript exactly: NFC, `String.prototype.trim` and the `\\s` class of a JS regex (which differ from Python's
`str.strip` and `\\s`), lengths in code points (`Array.from(text).length`), and a case-sensitive substring test for protected tokens.
"""

from __future__ import annotations

import re
import unicodedata

from rag_sidecar.contracts.query import CondensedQuery

from .protocol import (
    DEFAULT_POST_CHECK_LIMITS,
    CheckedKind,
    CondenseInput,
    CondenseResult,
    PostCheckLimits,
    PostCheckSkip,
    PostCheckSkipReason,
)

# The characters JavaScript's `\s` and `trim()` treat as white space (WhiteSpace plus LineTerminator).
JS_WHITESPACE = "\t\n\v\f\r                  　﻿"
JS_WHITESPACE_CLASS = "".join(f"\\u{ord(char):04x}" for char in JS_WHITESPACE)
_JS_WHITESPACE_RUN = re.compile(f"[{JS_WHITESPACE_CLASS}]+")


def js_trim(text: str) -> str:
    return text.strip(JS_WHITESPACE)


def nfc(text: str) -> str:
    return unicodedata.normalize("NFC", text)


def normalize_for_compare(text: str) -> str:
    return _JS_WHITESPACE_RUN.sub(" ", js_trim(nfc(text))).lower()


def keeps_protected_tokens(text: str, tokens: list[str]) -> bool:
    """Every token appears verbatim: NFC-normalized, case-sensitive, no width folding. An empty list checks nothing."""
    haystack = nfc(text)
    return all(nfc(token) in haystack for token in tokens)


def _failure(
    kind: CheckedKind,
    text: str,
    source: str,
    protected_tokens: list[str],
    limits: PostCheckLimits,
    glossary_protected: list[str],
) -> PostCheckSkipReason | None:
    if len(js_trim(text)) == 0:
        return "empty"
    length = len(text)
    if length > limits.variant_max_chars:
        return "length"
    if kind == "hyde":
        return None
    if length > limits.variant_max_ratio * len(source):
        return "length"
    if not keeps_protected_tokens(text, protected_tokens):
        return "protected_token_lost"
    if not keeps_protected_tokens(text, glossary_protected):
        return "protected_token_lost"
    return None


def finish_condense(input: CondenseInput, output: CondensedQuery) -> CondenseResult:
    """`finishCondense` then `checkCondensed`: pass-through keeps the original; a failed check falls back to it with a skip."""
    text = input.query if output.unchanged else output.standalone
    limits = input.limits or DEFAULT_POST_CHECK_LIMITS
    if normalize_for_compare(text) == normalize_for_compare(input.query):
        return CondenseResult(standalone=input.query, pass_through=True, skip=None, reported_language=output.language)
    reason = _failure("condense", text, input.query, input.protected_tokens, limits, input.glossary_protected)
    if reason is not None:
        return CondenseResult(
            standalone=input.query,
            pass_through=False,
            skip=PostCheckSkip(kind="condense", reason=reason),
            reported_language=output.language,
        )
    return CondenseResult(standalone=text, pass_through=False, skip=None, reported_language=output.language)
