"""PYR-03, D-04: `checkDecompositionCompleteness` of src/lib/rag/query/completeness.ts, the repair after decompose.

The required terms arrive computed by TS (`collectRequiredTerms`, D-34); Python only checks and repairs. String handling
follows JavaScript: `normalizeLexical` (NFKC, apostrophes, lower case, combining marks removed) for folding, UTF-16 code
units for `indexOf`, `str[i]` and `slice`, and `\\p{L}\\p{N}` / `\\p{Script=Han}` for word and Han characters. The Han
ranges are the `\\p{Script=Han}` set of the Node runtime that recorded the vectors; the TS recorder asserts they still match.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from typing import Literal

from rag_sidecar.contracts.query import CompletenessResult

from .finish import JS_WHITESPACE_CLASS, js_trim, nfc, normalize_for_compare
from .protocol import RequiredTerm

# `\p{Script=Han}` (Unicode 17, Node 22); pinned against the recording runtime by tests/rag/query/python-parity-transform.test.ts.
HAN_RANGES: tuple[tuple[int, int], ...] = (
    (0x2E80, 0x2E99),
    (0x2E9B, 0x2EF3),
    (0x2F00, 0x2FD5),
    (0x3005, 0x3005),
    (0x3007, 0x3007),
    (0x3021, 0x3029),
    (0x3038, 0x303B),
    (0x3400, 0x4DBF),
    (0x4E00, 0x9FFF),
    (0xF900, 0xFA6D),
    (0xFA70, 0xFAD9),
    (0x16FE2, 0x16FE3),
    (0x16FF0, 0x16FF6),
    (0x20000, 0x2A6DF),
    (0x2A700, 0x2B81D),
    (0x2B820, 0x2CEAD),
    (0x2CEB0, 0x2EBE0),
    (0x2EBF0, 0x2EE5D),
    (0x2F800, 0x2FA1D),
    (0x30000, 0x3134A),
    (0x31350, 0x33479),
)

_APOSTROPHES = str.maketrans({"‘": "'", "’": "'", "‛": "'"})
_APOSTROPHE_SPACE = re.compile(f"'[{JS_WHITESPACE_CLASS}]+")
_WHITESPACE_RUN = re.compile(f"[{JS_WHITESPACE_CLASS}]+")


def is_han(char: str) -> bool:
    if len(char) != 1:
        return False
    code = ord(char)
    return any(low <= code <= high for low, high in HAN_RANGES)


def is_word_char(char: str) -> bool:
    """`/[\\p{L}\\p{N}]/u` on one character; a lone surrogate (category Cs) is not one."""
    return len(char) == 1 and unicodedata.category(char)[0] in "LN"


def normalize_lexical(text: str) -> str:
    """`normalizeLexical`: NFKC, typographic apostrophes, lower case, then NFD without combining marks, then NFC."""
    lowered = unicodedata.normalize("NFKC", text).translate(_APOSTROPHES).lower()
    stripped = "".join(char for char in unicodedata.normalize("NFD", lowered) if not unicodedata.category(char).startswith("M"))
    return unicodedata.normalize("NFC", stripped)


def fold_term(text: str) -> str:
    return js_trim(_WHITESPACE_RUN.sub(" ", _APOSTROPHE_SPACE.sub("'", normalize_lexical(text))))


def utf16(text: str) -> str:
    """The text as UTF-16 code units, one Python character per unit (surrogates kept), so indexes match JavaScript."""
    data = text.encode("utf-16-le", "surrogatepass")
    return "".join(chr(data[i] | (data[i + 1] << 8)) for i in range(0, len(data), 2))


def from_utf16(units: str) -> str:
    return "".join(units).encode("utf-16-le", "surrogatepass").decode("utf-16-le", "surrogatepass")


def _unit(units: str, index: int) -> str:
    return units[index] if 0 <= index < len(units) else ""


def _contains_form(folded: str, form: str) -> bool:
    if form == "":
        return False
    text = utf16(folded)
    needle = utf16(form)
    start = 0
    while start <= len(text):
        index = text.find(needle, start)
        if index < 0:
            return False
        before = _unit(text, index - 1)
        after = _unit(text, index + len(needle))
        edge_start = is_word_char(needle[0]) and not is_han(needle[0])
        edge_end = is_word_char(needle[-1]) and not is_han(needle[-1])
        ok_before = not edge_start or before == "" or not is_word_char(before) or is_han(before)
        ok_after = not edge_end or after == "" or not is_word_char(after) or is_han(after)
        if ok_before and ok_after:
            return True
        start = index + 1
    return False


def _keeps(text: str, token: str) -> bool:
    return nfc(token) in nfc(text)


def contains_term(text: str, term: RequiredTerm) -> bool:
    if term.verbatim:
        return _keeps(text, term.surface)
    folded = fold_term(text)
    return any(_contains_form(folded, form) for form in term.forms)


@dataclass(frozen=True)
class _Span:
    """A span in UTF-16 code units of the text it was found in."""

    start: int
    end: int


def _locate(text: str, term: RequiredTerm) -> _Span | None:
    if term.verbatim:
        haystack = utf16(nfc(text))
        needle = utf16(nfc(term.surface))
        index = haystack.find(needle)
        return None if index < 0 else _Span(index, index + len(needle))
    chars = list(text)
    offsets: list[int] = []
    offset = 0
    for char in chars:
        offsets.append(offset)
        offset += 2 if ord(char) > 0xFFFF else 1
    offsets.append(offset)

    def word(i: int) -> bool:
        return 0 <= i < len(chars) and is_word_char(chars[i])

    def han(i: int) -> bool:
        return 0 <= i < len(chars) and is_han(chars[i])

    starts = [i for i in range(len(chars)) if word(i) and (han(i) or not word(i - 1) or han(i - 1))]
    ends = [i + 1 for i in range(len(chars)) if word(i) and (han(i) or not word(i + 1) or han(i + 1))]
    longest = max((len(form) for form in term.forms), default=float("-inf"))
    for start in starts:
        for end in ends:
            if end <= start:
                continue
            if end - start > 2 * longest + 4:
                break
            if fold_term("".join(chars[start:end])) in term.forms:
                return _Span(offsets[start], offsets[end])
    return None


@dataclass(frozen=True)
class CompletenessOutcome:
    sub_questions: list[str]
    completeness: CompletenessResult


def check_decomposition_completeness(
    original: str, sub_questions: list[str], required: list[RequiredTerm], max_sub_questions: int
) -> CompletenessOutcome:
    """D-04: clone a sibling sub-question with the missing term, else add the original, else discard over the cap."""
    items = list(sub_questions)
    missing = [term for term in required if not any(contains_term(question, term) for question in items)]

    def record(action: Literal["ok", "added", "discarded"]) -> CompletenessResult:
        return CompletenessResult(required_count=len(required), missing_count=len(missing), action=action)

    if not missing:
        return CompletenessOutcome(items, record("ok"))
    original_count = len(sub_questions)
    for term in missing:
        if any(contains_term(question, term) for question in items):
            continue
        repaired: str | None = None
        for question in items:
            sibling = next((other for other in required if other is not term and other.cls == term.cls and contains_term(question, other)), None)
            if sibling is None:
                continue
            span = _locate(question, sibling)
            if span is None:
                continue
            units = utf16(question)
            clone = from_utf16(units[: span.start]) + term.surface + from_utf16(units[span.end :])
            if not contains_term(clone, term) or any(normalize_for_compare(existing) == normalize_for_compare(clone) for existing in items):
                continue
            repaired = clone
            break
        if repaired is None:
            if any(normalize_for_compare(existing) == normalize_for_compare(original) for existing in items):
                continue
            repaired = original
        items.append(repaired)
    if len(items) > max_sub_questions and len(items) > original_count:
        return CompletenessOutcome([], record("discarded"))
    return CompletenessOutcome(items, record("added"))
