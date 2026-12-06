"""Refusal readings (quick 261206-f2r): `o1` and `label_only_v1`, registered in eval/config/refusal-reading.json."""

import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool

from rag_sidecar.contracts.languages import LANGUAGE_CODES, get_language_pack, text_value

from rag_eval.matching import fold_text, text_tokens, token_spans
from rag_eval.paths import REPO_ROOT
from rag_eval.refusal_text import is_refusal_answer

REFUSAL_READING_PATH = REPO_ROOT / "eval" / "config" / "refusal-reading.json"
RefusalReading = Literal["o1", "label_only_v1"]
TextRefusal = Literal["exact", "label_only"]


class RefusalReadingConfig(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    bare_label: StrictBool
    decided: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    decision: str = Field(min_length=1)
    items: Literal["unanswerable", "all"]
    label_key: str = Field(min_length=1)
    reading: RefusalReading
    schema_version: Literal[1]
    units: Literal["one", "every"]


def load_refusal_reading(path: Path | None = None) -> RefusalReadingConfig:
    source = path or REFUSAL_READING_PATH
    return RefusalReadingConfig.model_validate(json.loads(source.read_text(encoding="utf-8")))


def active_refusal_reading() -> RefusalReading:
    return load_refusal_reading().reading


_LEADING_MARKUP = re.compile(r"^\s*(?:#{1,6}\s+|[-*+]\s+|\d{1,9}[.)]\s+|>\s+)?")
_CITATION_MARKER = re.compile(r"\[[A-Za-z]{1,4}[0-9]{1,4}\]")
_HAN_RANGES = ((0x3400, 0x4DBF), (0x4E00, 0x9FFF), (0xF900, 0xFAFF))
_QUOTES = frozenset({'"', "'"})
_EMPHASIS = frozenset({"*", "_"})


def _is_han(char: str) -> bool:
    code = ord(char)
    return any(low <= code <= high for low, high in _HAN_RANGES)


@lru_cache(maxsize=1)
def _sentence_end() -> tuple[frozenset[str], frozenset[str]]:
    spaced: set[str] = set()
    unspaced: set[str] = set()
    for code in LANGUAGE_CODES:
        pack = get_language_pack(code)
        if pack is None:
            continue
        target = spaced if pack.segmentation == "whitespace" else unspaced
        target.update(pack.sentence_end)
    folded_spaced = spaced | {fold_text(c) for c in spaced}
    folded_unspaced = unspaced | {fold_text(c) for c in unspaced}
    return frozenset(folded_spaced), frozenset(folded_unspaced - folded_spaced)


@lru_cache(maxsize=None)
def _function_words(language: str) -> frozenset[str]:
    pack = get_language_pack(language)
    if pack is None:
        return frozenset()
    entries = [
        *pack.stopwords.lexical,
        *pack.stopwords.detection,
        *pack.folding.elision_prefixes,
        *pack.folding.elision_suffixes,
    ]
    return frozenset(token for entry in entries for token in text_tokens(entry))


@lru_cache(maxsize=None)
def _label_tokens(language: str, label_key: str) -> tuple[str, ...]:
    pack = get_language_pack(language)
    if pack is None:
        return ()
    label = text_value(pack.texts, label_key)
    return tuple(text_tokens(label)) if label else ()


def _units(answer: str) -> list[str]:
    spaced, unspaced = _sentence_end()
    ends = spaced | unspaced
    units: list[str] = []
    for raw_line in answer.splitlines():
        line = _LEADING_MARKUP.sub("", raw_line, count=1)
        start = 0
        index = 0
        while index < len(line):
            if line[index] not in ends:
                index += 1
                continue
            run_end = index
            while run_end < len(line) and line[run_end] in ends:
                run_end += 1
            run = line[index:run_end]
            if any(char in unspaced for char in run) or run_end == len(line) or line[run_end].isspace():
                units.append(line[start:run_end])
                start = run_end
            index = run_end
        units.append(line[start:])
    return [unit for unit in units if text_tokens(unit)]


def _trailing_start(unit: str) -> int:
    spaced, unspaced = _sentence_end()
    index = len(unit)
    while index > 0:
        char = unit[index - 1]
        if char in spaced or char in unspaced or char in _EMPHASIS or _is_quote(char):
            index -= 1
            continue
        break
    return index


def _is_quote(char: str) -> bool:
    return char in _QUOTES or unicodedata.category(char) in ("Pi", "Pf")


def _separating(unit: str, start: int, end: int) -> bool:
    """L3: any separating punctuation in unit[start:end] (unit already folded and stripped)."""
    trailing = _trailing_start(unit)
    for index in range(start, min(end, trailing)):
        char = unit[index]
        if not unicodedata.category(char).startswith("P"):
            continue
        if _is_quote(char) or char in _EMPHASIS:
            continue
        before = unit[index - 1] if index > 0 else ""
        after = unit[index + 1] if index + 1 < len(unit) else ""
        if before.isalnum() and after.isalnum() and not _is_han(before) and not _is_han(after):
            continue
        return True
    return False


def _contains_run(haystack: list[str], needle: list[str]) -> bool:
    size = len(needle)
    return any(haystack[i : i + size] == needle for i in range(len(haystack) - size + 1))


def _names_a_part(
    unit: str,
    label: tuple[str, ...],
    questions: list[list[str]],
    question_tokens: frozenset[str],
    function_words: frozenset[str],
    bare_label: bool,
) -> bool:
    folded = fold_text(unit).strip()
    spans = token_spans(folded)
    tokens = [token for token, _, _ in spans]
    size = len(label)
    starts = [i for i in range(len(tokens) - size + 1) if tuple(tokens[i : i + size]) == label]
    if len(starts) != 1:
        return False
    first = starts[0]
    last = first + size
    if first == 0 and last == len(tokens):
        return bare_label
    if first == 0:
        after = tokens[last:]
        if not all(token in question_tokens or token in function_words for token in after):
            return False
        if not any(token in question_tokens and token not in function_words for token in after):
            return False
        return not _separating(folded, spans[last - 1][2], len(folded))
    if last == len(tokens):
        part = tokens[:first]
        if not any(token not in function_words for token in part):
            return False
        if not any(_contains_run(question, part) for question in questions):
            return False
        return not _separating(folded, spans[0][1], spans[first - 1][2])
    return False


def is_label_only_decline(
    answer: str | None,
    language: str,
    question_texts: list[str],
    *,
    has_citations: bool,
    config: RefusalReadingConfig,
) -> bool:
    """L5: every unit (exactly one under units=one) is a not-covered statement that names a part (L4)."""
    if not answer or has_citations or _CITATION_MARKER.search(answer):
        return False
    label = _label_tokens(language, config.label_key)
    if not label:
        return False
    units = _units(answer)
    if not units or (config.units == "one" and len(units) != 1):
        return False
    questions = [text_tokens(text) for text in question_texts]
    question_tokens = frozenset(token for question in questions for token in question)
    function_words = _function_words(language)
    return all(
        _names_a_part(unit, label, questions, question_tokens, function_words, config.bare_label) for unit in units
    )


def text_refusal(
    answer: str | None,
    language: str,
    question_texts: list[str],
    *,
    has_citations: bool,
    reading: RefusalReading,
    config: RefusalReadingConfig | None,
) -> TextRefusal | None:
    if is_refusal_answer(answer, language):
        return "exact"
    if reading != "label_only_v1":
        return None
    active = config or load_refusal_reading()
    if is_label_only_decline(answer, language, question_texts, has_citations=has_citations, config=active):
        return "label_only"
    return None
