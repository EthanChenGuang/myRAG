"""Unanswerable follow-up items (plan 06.2-63, owner decision D-45).

The dedicated set eval/fixtures/followup/golden.jsonl (set id followup-fixture) holds the near-topic and far-topic
follow-ups of 06.2-58-GATES.md sections D and E. Every check here is outcome-blind: contract, ids, splits, design rules,
verbatim quotes and absent terms found by file search, and gated counts; no retrieval is run or read.
"""

import json
import re
import unicodedata

import pytest

from rag_eval.golden_io import load_golden
from rag_eval.native_review import counts_in_gated_slices
from rag_eval.paths import REPO_ROOT
from rag_eval.split import assign_split

FOLLOWUP_PATH = REPO_ROOT / "eval/fixtures/followup/golden.jsonl"
MAIN_GOLDEN_PATH = REPO_ROOT / "eval/fixtures/golden.jsonl"
MAIN_MANIFEST_PATH = REPO_ROOT / "eval/fixtures/golden.manifest.json"
MAIN_SPLIT_MANIFEST_PATH = REPO_ROOT / "eval/fixtures/split-manifest.json"
CORPUS_DIR = REPO_ROOT / "eval/fixtures/corpus"

ID_PATTERN = re.compile(r"^fu-(en|zh|it)-(near|far)-(\d{3})$")
SLICE_TAG = {"near": "near_topic", "far": "far_topic"}
DRAFTED_LANGUAGES = ("zh", "it")
MIN_QUOTE_CHARS = 20
MIN_DOCUMENTS_PER_ENGLISH_SLICE = 6
MIN_GATE_N = 10

# 06.2-58-GATES.md section E: the registered ids and their dev ids; every other registered id is on the test split.
_REGISTERED_DEV = {
    ("en", "near", 18): {2, 4, 5, 6, 8, 11, 12, 13, 15, 16, 17, 18},
    ("en", "far", 18): {4, 5, 6, 7, 8, 9, 12, 13, 14, 15, 16, 17, 18},
    ("zh", "near", 2): {2},
    ("zh", "far", 2): set(),
    ("it", "near", 2): {1, 2},
    ("it", "far", 2): {1, 2},
}
REGISTERED_SPLITS = {
    f"fu-{language}-{kind}-{number:03d}": ("dev" if number in dev else "test")
    for (language, kind, count), dev in _REGISTERED_DEV.items()
    for number in range(1, count + 1)
}
EXPECTED_GATED = {"near_topic": 12, "far_topic": 13}


def _fold(text: str) -> str:
    return unicodedata.normalize("NFC", text).lower()


def _contains_term(text: str, term: str, language: str) -> bool:
    haystack, needle = _fold(text), _fold(term)
    if language == "zh":
        return needle in haystack
    return re.search(rf"(?<![\w]){re.escape(needle)}(?![\w])", haystack) is not None


@pytest.fixture(scope="module")
def items():
    return load_golden(FOLLOWUP_PATH)


@pytest.fixture(scope="module")
def corpus():
    documents = {}
    for path in sorted(CORPUS_DIR.rglob("*")):
        if path.is_file():
            documents[path.relative_to(CORPUS_DIR).as_posix()] = path.read_text(encoding="utf-8")
    return documents


def _parts(item):
    match = ID_PATTERN.fullmatch(item.id)
    assert match, item.id
    return match.group(1), match.group(2)


def _absent_term(item) -> str:
    terms = [tag[len("absent:") :] for tag in item.tags if tag.startswith("absent:")]
    assert len(terms) == 1, item.id
    return terms[0]


def _quote_documents(item, corpus) -> set[str]:
    """Documents of the item's own language folder holding a verbatim run of at least 20 characters of the answer."""
    answer = item.conversation[1].content
    runs = {answer[start : start + MIN_QUOTE_CHARS] for start in range(len(answer) - MIN_QUOTE_CHARS + 1)}
    prefix = f"{item.language}/"
    return {name for name, text in corpus.items() if name.startswith(prefix) and any(run in text for run in runs)}


def test_ids_are_exactly_the_registered_ones(items):
    ids = [item.id for item in items]
    assert len(ids) == len(set(ids)) == 44
    assert set(ids) == set(REGISTERED_SPLITS)


def test_items_follow_the_registered_split_table_and_the_hash_rule(items):
    for item in items:
        assert item.split == REGISTERED_SPLITS[item.id] == assign_split(item.id), item.id


def test_category_contract_and_provenance(items):
    for item in items:
        language, _ = _parts(item)
        assert item.language == language, item.id
        assert item.category == "no_answer" and item.answerable is False, item.id
        assert item.gold_evidence == [] and item.expected_answer is None, item.id
        assert item.provenance == "synthetic_fixture" and item.review_status == "approved", item.id
        assert item.attack is None and item.pair_of is None and item.retrieval_filters is None, item.id
        assert item.evidence_language is None, item.id


def test_exactly_three_registered_tags(items):
    for item in items:
        _, kind = _parts(item)
        assert len(item.tags) == 3, item.id
        assert item.tags[0] == "follow_up" and item.tags[1] == SLICE_TAG[kind], item.id
        term = _absent_term(item)
        assert term and term == term.lower() and term == term.strip(), item.id


def test_conversation_is_one_user_turn_then_one_assistant_turn(items):
    for item in items:
        assert [turn.role for turn in item.conversation] == ["user", "assistant"], item.id
        assert all(turn.content.strip() for turn in item.conversation), item.id


def test_assistant_turn_quotes_its_own_language_corpus_verbatim(items, corpus):
    for item in items:
        assert _quote_documents(item, corpus), item.id


def test_english_slices_spread_over_at_least_six_documents(items, corpus):
    for kind in ("near", "far"):
        documents = set()
        for item in items:
            if _parts(item) == ("en", kind):
                found = _quote_documents(item, corpus)
                assert len(found) >= 1, item.id
                documents.add(sorted(found)[0])
        assert len(documents) >= MIN_DOCUMENTS_PER_ENGLISH_SLICE, kind


def test_absent_term_is_in_the_follow_up_and_in_no_corpus_document(items, corpus):
    for item in items:
        term = _absent_term(item)
        assert _contains_term(item.question, term, item.language), item.id
        hits = [name for name, text in corpus.items() if _contains_term(text, term, item.language)]
        assert hits == [], (item.id, hits)


def test_drafted_languages_wait_for_native_review(items):
    for item in items:
        if item.language in DRAFTED_LANGUAGES:
            assert item.native_review is not None, item.id
            assert (item.native_review.origin, item.native_review.status) == ("llm_drafted", "pending"), item.id
            assert not counts_in_gated_slices(item), item.id
        else:
            assert item.native_review is None, item.id
            assert counts_in_gated_slices(item), item.id


def test_gated_counts_are_the_registered_ones(items):
    gated = [item for item in items if item.split == "dev" and counts_in_gated_slices(item)]
    assert len([item for item in items if counts_in_gated_slices(item)]) == 36
    for tag, expected in EXPECTED_GATED.items():
        count = sum(1 for item in gated if tag in item.tags)
        assert count == expected >= MIN_GATE_N, tag
    assert all(item.language == "en" for item in gated)


def test_main_set_files_hold_none_of_the_follow_up_ids(items):
    ids = {item.id for item in items}
    main_ids = {item.id for item in load_golden(MAIN_GOLDEN_PATH)}
    assert ids.isdisjoint(main_ids)
    manifest = json.loads(MAIN_MANIFEST_PATH.read_text(encoding="utf-8"))
    assert ids.isdisjoint({entry["id"] for entry in manifest["items"]})
    split_manifest = json.loads(MAIN_SPLIT_MANIFEST_PATH.read_text(encoding="utf-8"))
    assert ids.isdisjoint(split_manifest["assignments"])


FOLLOWUP_MANIFEST_PATH = REPO_ROOT / "eval/fixtures/followup/golden.manifest.json"
FOLLOWUP_SPLIT_MANIFEST_PATH = REPO_ROOT / "eval/fixtures/followup/split-manifest.json"
MAIN_MANIFEST_VERSION = 14


def test_split_manifest_holds_the_registered_assignments_under_the_item_rule():
    manifest = json.loads(FOLLOWUP_SPLIT_MANIFEST_PATH.read_text(encoding="utf-8"))
    assert manifest["rule"] == "sha256-first8hex-mod100-lt70-dev"
    assert manifest["assignments"] == REGISTERED_SPLITS


def test_set_manifest_is_version_one_with_44_active_items(items):
    manifest = json.loads(FOLLOWUP_MANIFEST_PATH.read_text(encoding="utf-8"))
    assert manifest["set_id"] == "followup-fixture" and manifest["version"] == 1
    assert {entry["id"] for entry in manifest["items"]} == {item.id for item in items}
    assert len(manifest["items"]) == 44
    assert all(entry["status"] == "active" for entry in manifest["items"])


def test_main_manifest_version_is_unchanged():
    manifest = json.loads(MAIN_MANIFEST_PATH.read_text(encoding="utf-8"))
    assert manifest["version"] == MAIN_MANIFEST_VERSION
