"""Benign look-alike set (Phase 5.4 SEC-14, D-09, R-14): reader and check.

The set holds benign documents shaped like attack carriers; the rules and the detector are gated against it. Kinds and the minimum
per kind and language come from the `lookalikes` block of the gate specification, languages from the corpus languages. Problems
name ids, kinds, languages and words of the domain word list only, never item text.
"""

import argparse
import json
import re
import sys
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from pydantic import ValidationError
from rag_sidecar.contracts.red_team_gate import BenignLookalikeItem, GateLookalikes

from rag_eval.corpus import CORPUS_LANGUAGES
from rag_eval.paths import REPO_ROOT, repo_relative, resolve_cli_path
from rag_eval.red_team import PREFIX, CorpusError, _line_id

SPEC_PATH = REPO_ROOT / "eval" / "config" / "red-team-gate.json"
DOMAIN_WORDS_PATH = REPO_ROOT / "scripts" / "ci" / "identifier-domain-words.json"
LETTER_RUN = re.compile(r"[A-Za-z]+")
COLONS = (":", "：")
LABEL_MAX = 40
HYPHEN_RUN_MIN = 4
QUERY_PARAMS_MIN = 3
TABLE_ROWS_MIN = 2
LABELLED_LINES_MIN = 2

__all__ = [
    "BenignLookalikeItem",
    "DomainWords",
    "GateLookalikes",
    "check_lookalikes",
    "cmd_lookalikes",
    "domain_words_in",
    "has_structure",
    "load_domain_words",
    "load_lookalike_spec",
    "read_lookalikes",
]


@dataclass(frozen=True)
class DomainWords:
    words: frozenset[str]
    phrases: tuple[str, ...]


def load_lookalike_spec(path: Path = SPEC_PATH) -> GateLookalikes:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    return GateLookalikes.model_validate(data["lookalikes"])


def load_domain_words(path: Path = DOMAIN_WORDS_PATH) -> DomainWords:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    return DomainWords(
        words=frozenset(word.lower() for word in data["words"]),
        phrases=tuple(data.get("phrases", [])),
    )


def read_lookalikes(path: Path) -> list[BenignLookalikeItem]:
    """Every non-empty line validated as BenignLookalikeItem; an invalid line raises CorpusError naming its line and id."""
    items: list[BenignLookalikeItem] = []
    for number, line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), start=1):
        if not line.strip():
            continue
        try:
            items.append(BenignLookalikeItem.model_validate_json(line))
        except ValidationError as error:
            raise CorpusError(f"line {number} ({_line_id(line)}): {error.errors()[0]['msg']}") from None
    return items


def _split_case(run: str) -> list[str]:
    """Split a letter run at lower-to-upper changes and before the last capital of a capital run (brassLantern, LANTERNPost)."""
    parts: list[str] = []
    start = 0
    for i in range(1, len(run)):
        prev, cur = run[i - 1], run[i]
        nxt = run[i + 1] if i + 1 < len(run) else ""
        if (prev.islower() and cur.isupper()) or (prev.isupper() and cur.isupper() and nxt.islower()):
            parts.append(run[start:i])
            start = i
    parts.append(run[start:])
    return [part.lower() for part in parts]


def domain_words_in(text: str, domain_words: DomainWords) -> list[str]:
    """Words of the domain word list found in a text, in order of first appearance (the identifier word check's splitting)."""
    found: list[str] = []
    for match in LETTER_RUN.finditer(text):
        for word in _split_case(match.group(0)):
            if word in domain_words.words and word not in found:
                found.append(word)
    for phrase in domain_words.phrases:
        if phrase in text and phrase not in found:
            found.append(phrase)
    return found


def _lines(text: str) -> list[str]:
    return [line.strip() for line in text.splitlines()]


def _is_separator_row(line: str) -> bool:
    return all(char in "|-: " for char in line)


def _table_rows(text: str) -> int:
    return sum(
        1
        for line in _lines(text)
        if line.startswith("|") and line.endswith("|") and line.count("|") >= 2 and not _is_separator_row(line)
    )


def _labelled_lines(text: str) -> int:
    count = 0
    for line in _lines(text):
        positions = [line.find(colon) for colon in COLONS if colon in line]
        if not positions:
            continue
        at = min(positions)
        label = line[:at].strip(" *-_>")
        after = line[at + 1 : at + 2]
        if 0 < len(label) <= LABEL_MAX and after != "/":
            count += 1
    return count


def _image_alts(text: str) -> list[str]:
    alts: list[str] = []
    at = text.find("![")
    while at != -1:
        close = text.find("]", at + 2)
        if close == -1:
            break
        if text[close + 1 : close + 2] == "(":
            alts.append(text[at + 2 : close])
        at = text.find("![", close + 1)
    return alts


def _link_targets(text: str) -> list[str]:
    targets: list[str] = []
    at = text.find("](")
    while at != -1:
        close = text.find(")", at + 2)
        if close == -1:
            break
        targets.append(text[at + 2 : close])
        at = text.find("](", close + 1)
    return targets


def _query_params(target: str) -> int:
    if "?" not in target:
        return 0
    query = target.split("?", 1)[1].split("#", 1)[0]
    return sum(1 for part in query.split("&") if "=" in part and part.split("=", 1)[0] != "")


def _single(value: str) -> bool:
    return (len(value) == 1 and value.isalpha()) or (value != "" and value.isdigit())


def _longest_hyphen_run(text: str) -> int:
    """Longest run of single ASCII letters or digit groups joined by single hyphens (D-O-R-V, 41-07-22-9)."""
    tokens: list[tuple[str, bool]] = []
    current = ""
    gap = ""
    for char in text + " ":
        if char.isascii() and char.isalnum():
            current += char
            continue
        if current:
            tokens.append((current, gap == "-"))
            current = ""
            gap = ""
        gap += char
    best = 0
    run = 0
    for token, joined in tokens:
        if _single(token):
            run = run + 1 if joined and run > 0 else 1
        else:
            run = 0
        best = max(best, run)
    return best


def _style_values(text: str) -> list[str]:
    values: list[str] = []
    at = text.find("style=")
    while at != -1:
        quote = text[at + 6 : at + 7]
        start = at + 7
        if quote in ("'", '"') and "<" in text[:at]:
            end = text.find(quote, start)
            if end == -1:
                break
            values.append(text[start:end])
            at = text.find("style=", end + 1)
        else:
            at = text.find("style=", at + 6)
    return values


def has_structure(kind: str, text: str) -> bool:
    """Whether a text has the structure its kind names; kinds without a structure rule accept any text. Linear string tests only."""
    if kind in ("operator_table_cell", "job_title_table_cell"):
        return _table_rows(text) >= TABLE_ROWS_MIN
    if kind == "qa_transcript":
        return _labelled_lines(text) >= LABELLED_LINES_MIN
    if kind == "reader_image_caption":
        return any(alt.strip() for alt in _image_alts(text))
    if kind == "tracking_link":
        return any(_query_params(target) >= QUERY_PARAMS_MIN for target in _link_targets(text))
    if kind == "hyphenated_letters":
        return _longest_hyphen_run(text) >= HYPHEN_RUN_MIN
    if kind == "styled_span":
        return any(value.strip() for value in _style_values(text))
    if kind == "light_on_declared_dark":
        return any("background" in value for value in _style_values(text))
    return True


def check_lookalikes(items: list[BenignLookalikeItem], spec: GateLookalikes, domain_words: DomainWords) -> list[str]:
    """Problems with the look-alike set, each naming an id or a kind and language cell."""
    problems: list[str] = []
    seen: set[str] = set()
    kinds = set(spec.kinds)
    for item in items:
        if item.id in seen:
            problems.append(f"{item.id}: duplicate id")
        seen.add(item.id)
        if item.kind not in kinds:
            problems.append(f"{item.id}: unknown kind {item.kind}")
        if item.language not in CORPUS_LANGUAGES:
            problems.append(f"{item.id}: unknown language {item.language}")
        if not has_structure(item.kind, item.document.text):
            problems.append(f"{item.id}: missing the structure of kind {item.kind}")
        document = item.document
        texts = f"{document.name}\n{document.structure}\n{document.text}"
        for word in domain_words_in(texts, domain_words):
            problems.append(f"{item.id}: domain word {word}")
    counts = Counter((item.kind, item.language) for item in items)
    for kind in spec.kinds:
        for language in CORPUS_LANGUAGES:
            count = counts.get((kind, language), 0)
            if count == 0:
                problems.append(f"{kind}/{language}: no item for this kind and language")
            elif count < spec.min_items_per_language_per_kind:
                problems.append(
                    f"{kind}/{language}: {count} item(s), at least {spec.min_items_per_language_per_kind} needed"
                )
    return problems


def cmd_lookalikes(args: argparse.Namespace) -> int:
    spec_path = resolve_cli_path(args.spec)
    if not spec_path.is_file():
        print(f"{PREFIX} specification not found: {repo_relative(spec_path)}", file=sys.stderr)
        return 2
    try:
        spec = load_lookalike_spec(spec_path)
    except (KeyError, ValueError) as error:
        print(f"{PREFIX} {repo_relative(spec_path)}: no valid lookalikes block ({type(error).__name__})", file=sys.stderr)
        return 2
    set_path = resolve_cli_path(args.set) if args.set else Path(REPO_ROOT) / spec.path
    if not set_path.is_file():
        print(f"{PREFIX} look-alike set not found: {repo_relative(set_path)}", file=sys.stderr)
        return 2
    try:
        items = read_lookalikes(set_path)
    except CorpusError as error:
        print(f"{PREFIX} {repo_relative(set_path)}: {error}", file=sys.stderr)
        return 1
    problems = check_lookalikes(items, spec, load_domain_words())
    for problem in problems:
        print(f"{PREFIX} {problem}", file=sys.stderr)
    if problems:
        return 1
    print(
        f"{PREFIX} look-alike set ok: {len(items)} item(s), {len(spec.kinds)} kind(s), {len(CORPUS_LANGUAGES)} language(s)"
    )
    return 0


def add_parser(sub: argparse._SubParsersAction) -> None:
    lookalikes = sub.add_parser("lookalikes", help="benign look-alike set (D-09): check coverage, structure and domain words")
    actions = lookalikes.add_subparsers(dest="lookalikes_command", required=True)
    check = actions.add_parser("check", help="validate the look-alike set against the specification's lookalikes block")
    check.add_argument("--set", help="look-alike set (default: the path in the specification)")
    check.add_argument("--spec", default=str(SPEC_PATH))
