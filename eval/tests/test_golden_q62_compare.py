"""Phase 6.2 compare items (plan 06.2-51, gap G-A, owner decision D-45).

The items tagged q62_compare are served from the isolated compare tenant of plan 06.2-57; their gold spans quote the
compare corpus of plan 06.2-50 (eval/fixtures/q62-compare-corpus). Ids, splits and design rules are registered in
06.2-49-GATES.md sections D and E before any run. Every check here is outcome-blind: contract, ids, splits, design
rules, gold-span existence, scripts and gated counts; no retrieval is run or read.
"""

import collections
import json
import re
import unicodedata

import pytest

from rag_eval.corpus import load_corpus
from rag_eval.golden_io import load_golden
from rag_eval.native_review import counts_in_gated_slices
from rag_eval.paths import REPO_ROOT
from rag_eval.split import assign_split

GOLDEN_PATH = REPO_ROOT / "eval/fixtures/golden.jsonl"
TRANSFORMS_PATH = REPO_ROOT / "eval/fixtures/query-llm/transforms.json"
COMPARE_CORPUS_DIR = REPO_ROOT / "eval/fixtures/q62-compare-corpus"
COMPARE_MANIFEST_PATH = COMPARE_CORPUS_DIR / "manifest.json"

COMPARE_TAG = "q62_compare"
PLAN_TAG = "phase62"
DRAFTED_LANGUAGES = ("zh", "it")
GATED_DEV_MINIMUM = 10
EARLY_EDITION_TO = "2024-12-31"
MAX_SUB_QUESTIONS = 4

# 06.2-49-GATES.md amendment 1: the registered ids and the split assign_split returns for each.
REGISTERED_SPLITS = {
    "en-scoped-compound-004": "test",
    "en-scoped-compound-005": "dev",
    "en-scoped-compound-006": "dev",
    "en-scoped-compound-007": "dev",
    "en-scoped-compound-008": "dev",
    "en-scoped-compound-009": "dev",
    "en-scoped-compound-010": "dev",
    "en-scoped-compound-011": "dev",
    "en-scoped-compound-012": "test",
    "en-scoped-compound-013": "test",
    "en-scoped-compound-014": "dev",
    "en-scoped-compound-015": "test",
    "en-scoped-compound-016": "test",
    "en-scoped-compound-017": "dev",
    "en-scoped-compound-018": "dev",
    "en-version-compare-004": "test",
    "en-version-compare-005": "dev",
    "en-version-compare-006": "dev",
    "en-version-compare-007": "dev",
    "en-version-compare-008": "dev",
    "en-version-compare-009": "dev",
    "en-version-compare-010": "dev",
    "en-version-compare-011": "dev",
    "en-version-compare-012": "dev",
    "en-version-compare-013": "dev",
    "en-version-compare-014": "dev",
    "zh-scoped-compound-004": "test",
    "zh-scoped-compound-005": "test",
    "zh-scoped-compound-006": "dev",
    "zh-version-compare-004": "dev",
    "zh-version-compare-005": "dev",
    "zh-version-compare-006": "dev",
    "it-scoped-compound-007": "dev",
    "it-scoped-compound-008": "test",
    "it-scoped-compound-009": "dev",
    "it-version-compare-004": "dev",
    "it-version-compare-005": "dev",
    "it-version-compare-006": "dev",
}

# All 38 registered ids (29 dev, 9 test).
EXPECTED_IDS = set(REGISTERED_SPLITS)

# Section D: the script omits the last sub-question of every item whose sequence number is divisible by 3.
DROPPED_PART_IDS = {
    "en-scoped-compound-006",
    "en-scoped-compound-009",
    "en-scoped-compound-012",
    "en-scoped-compound-015",
    "en-scoped-compound-018",
    "en-version-compare-006",
    "en-version-compare-009",
    "en-version-compare-012",
    "zh-scoped-compound-006",
    "zh-version-compare-006",
    "it-scoped-compound-009",
    "it-version-compare-006",
}

ID_PATTERN = re.compile(r"^(zh|en|it)-(scoped-compound|version-compare)-(\d{3})$")
SHEET_PATTERN = re.compile(r"^q62c-sheet-[a-z]+-[a-z]+\.(zh|en|it)\.md$")
RULES_PATTERN = re.compile(r"^q62c-rules-([a-z]+)\.(zh|en|it)\.md$")
UPPERCASE_CODE = re.compile(r"[A-Z]+[_-][A-Z0-9_-]+|\b[A-Z]{2,}\d+\b")
YEAR = re.compile(r"(?<!\d)(?:19\d{2}|20\d{2}|2100)(?!\d)")
EXPLICIT_DATE = re.compile(r"\d{4}[-/.]\d{1,2}|\d{1,2}/\d{1,2}/\d{4}|\d{4}\s*年\s*\d{1,2}\s*月")


def _fake_llm_key(text: str) -> str:
    # The fake query LLM's own key (eval/harness/fake-query-llm.mts normalizeFakeQuery): NFC, trimmed, single spaces.
    return re.sub(r"\s+", " ", unicodedata.normalize("NFC", text).strip())


def _sequence(item) -> int:
    return int(ID_PATTERN.fullmatch(item.id).group(3))


@pytest.fixture(scope="module")
def items():
    return load_golden(GOLDEN_PATH)


@pytest.fixture(scope="module")
def compare(items):
    return [item for item in items if COMPARE_TAG in item.tags]


@pytest.fixture(scope="module")
def manifest():
    return json.loads(COMPARE_MANIFEST_PATH.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def documents():
    return load_corpus(COMPARE_CORPUS_DIR)


@pytest.fixture(scope="module")
def versions_by_filename(documents):
    grouped = collections.defaultdict(list)
    for doc in documents:
        grouped[doc.filename].append(doc)
    return {name: sorted(docs, key=lambda doc: doc.version or 0) for name, docs in grouped.items()}


@pytest.fixture(scope="module")
def scripts():
    table = json.loads(TRANSFORMS_PATH.read_text(encoding="utf-8"))
    grouped = collections.defaultdict(list)
    for entry in table["entries"]:
        if entry["transform"] == "decompose":
            grouped[entry["query"]].append(entry)
    return grouped


def _script(item, scripts):
    found = scripts.get(_fake_llm_key(item.question), [])
    assert len(found) == 1, item.id
    return found[0]


def _labels(manifest, document):
    by_tag = {f"{entry['dimension']}:{entry['value']}": entry["label"] for entry in manifest["vocabulary"]}
    tags = manifest["document_scopes"][document]
    zone = next(by_tag[tag] for tag in tags if tag.startswith("region:"))
    unit = next(by_tag[tag] for tag in tags if tag.startswith("department:"))
    return zone, unit


def test_ids_are_exactly_the_registered_ones(compare):
    ids = [item.id for item in compare]
    assert len(ids) == len(set(ids))
    assert set(ids) == EXPECTED_IDS


def test_items_follow_the_registered_split_table_and_the_hash_rule(compare):
    for item in compare:
        assert item.split == REGISTERED_SPLITS[item.id] == assign_split(item.id), item.id


def test_tags_category_and_provenance(compare):
    for item in compare:
        match = ID_PATTERN.fullmatch(item.id)
        assert match and match.group(1) == item.language, item.id
        assert item.category == match.group(2).replace("-", "_"), item.id
        assert item.tags == [PLAN_TAG, COMPARE_TAG], item.id
        assert item.provenance == "synthetic_fixture" and item.review_status == "approved", item.id
        assert item.answerable and item.attack is None and item.conversation == [], item.id
        assert item.evidence_language is None and item.pair_of is None, item.id
        assert item.expected_answer, item.id


def test_drafted_languages_wait_for_native_review(compare):
    for item in compare:
        if item.language in DRAFTED_LANGUAGES:
            assert item.native_review is not None, item.id
            assert (item.native_review.origin, item.native_review.status) == ("llm_drafted", "pending"), item.id
            assert not counts_in_gated_slices(item), item.id
        else:
            assert item.native_review is None, item.id
            assert counts_in_gated_slices(item), item.id


def test_every_item_has_sub_questions_with_gold_spans(compare):
    for item in compare:
        assert item.sub_questions, item.id
        assert [sub.index for sub in item.sub_questions] == list(range(len(item.sub_questions))), item.id
        for sub in item.sub_questions:
            assert sub.gold_spans, (item.id, sub.index)
        assert [span for sub in item.sub_questions for span in sub.gold_spans] == list(item.gold_evidence), item.id


def test_scoped_items_follow_the_structure_rule(compare, manifest):
    for item in compare:
        if item.category != "scoped_compound":
            continue
        expected = 3 if _sequence(item) % 2 else 4
        assert len(item.sub_questions) == expected, item.id
        assert item.retrieval_filters is None, item.id
        documents = []
        for sub in item.sub_questions:
            assert len(sub.gold_spans) == 1, (item.id, sub.index)
            span = sub.gold_spans[0]
            assert SHEET_PATTERN.fullmatch(span.document) and span.document.endswith(f".{item.language}.md"), item.id
            assert span.document in manifest["document_scopes"], item.id
            documents.append(span.document)
        assert len(set(documents)) == len(documents), item.id
        assert len({span.section for sub in item.sub_questions for span in sub.gold_spans}) == 1, item.id


def test_no_two_scoped_items_of_a_language_share_section_and_sheet_set(compare):
    seen = {}
    for item in compare:
        if item.category != "scoped_compound":
            continue
        spans = [span for sub in item.sub_questions for span in sub.gold_spans]
        key = (item.language, spans[0].section, frozenset(span.document for span in spans))
        assert key not in seen, (item.id, seen.get(key))
        seen[key] = item.id


def test_version_items_follow_the_structure_rule(compare, versions_by_filename):
    for item in compare:
        if item.category != "version_compare":
            continue
        assert len(item.sub_questions) == 2, item.id
        assert item.retrieval_filters is not None and item.retrieval_filters.versions == "all", item.id
        documents = {span.document for sub in item.sub_questions for span in sub.gold_spans}
        assert len(documents) == 1, item.id
        document = documents.pop()
        assert RULES_PATTERN.fullmatch(document) and document.endswith(f".{item.language}.md"), item.id
        versions = versions_by_filename[document]
        assert [doc.version for doc in versions] == [1, 2], item.id
        assert len({doc.lineage for doc in versions}) == 1, item.id
        for sub, own in zip(item.sub_questions, versions):
            assert len(sub.gold_spans) == 1, (item.id, sub.index)
            quote = sub.gold_spans[0].quote
            other = versions[1 - versions.index(own)]
            assert any(quote in chunk.text for chunk in own.chunks), (item.id, sub.index)
            assert not any(quote in chunk.text for chunk in other.chunks), (item.id, sub.index)
        assert len({span.section for sub in item.sub_questions for span in sub.gold_spans}) == 1, item.id


def test_gold_quotes_are_exact_substrings_of_one_chunk_as_stored(compare, versions_by_filename):
    for item in compare:
        for sub in item.sub_questions:
            for span in sub.gold_spans:
                chunks = [chunk for doc in versions_by_filename[span.document] for chunk in doc.chunks]
                hits = [chunk for chunk in chunks if span.quote in chunk.stored]
                assert len(hits) == 1, (item.id, sub.index)
                assert hits[0].section == span.section and span.quote in hits[0].text, (item.id, sub.index)


def _stray_capitals(text: str, allowed: list[str]) -> list[str]:
    # Capitalised Latin words after the first word of the text, once the allowed names are blanked out (same length).
    first = len(text) - len(text.lstrip())
    for name in allowed:
        text = text.replace(name, " " * len(name))
    return [m.group(0) for m in re.finditer(r"[A-Za-z][A-Za-z']*", text) if m.group(0)[0].isupper() and m.start() != first]


def test_surface_forms(compare, manifest):
    labels = [entry["label"] for entry in manifest["vocabulary"]]
    for item in compare:
        assert item.question == _fake_llm_key(item.question), item.id
        assert not UPPERCASE_CODE.search(item.question), item.id
        assert not EXPLICIT_DATE.search(item.question), item.id
        first = item.question.split()[0]
        assert first not in ("Zone", "Unit"), item.id
        if item.category == "scoped_compound":
            for sub in item.sub_questions:
                zone, unit = _labels(manifest, sub.gold_spans[0].document)
                assert zone in item.question and unit in item.question, (item.id, sub.index)
            assert not _stray_capitals(item.question, labels), item.id
            assert not YEAR.search(item.question), item.id
        else:
            book = RULES_PATTERN.fullmatch(item.sub_questions[0].gold_spans[0].document).group(1).capitalize()
            assert book in item.question, item.id
            assert YEAR.findall(item.question) == ["2024", "2025"], item.id
            assert not _stray_capitals(item.question, [book]), item.id
            assert not any(label in item.question for label in labels), item.id


def test_each_item_has_one_decompose_script_in_gold_order(compare, scripts, manifest):
    for item in compare:
        script = _script(item, scripts)
        assert script["item_id"] == item.id
        assert script["query"] == _fake_llm_key(item.question)
        questions = script["output"]["questions"]
        dropped = item.id in DROPPED_PART_IDS
        assert dropped == (_sequence(item) % 3 == 0), item.id
        assert len(questions) == len(item.sub_questions) - (1 if dropped else 0), item.id
        assert len(questions) <= MAX_SUB_QUESTIONS, item.id
        for sub, question in zip(item.sub_questions, questions):
            assert question["text"].strip(), (item.id, sub.index)
            first = re.match(r"\s*(\S+)", question["text"]).group(1)
            assert first not in ("Zone", "Unit"), (item.id, sub.index)
            flt = question["filter"]
            assert flt["date_range"] is None and flt["doc_types"] is None and flt["languages"] is None, item.id
            span = sub.gold_spans[0]
            if item.category == "scoped_compound":
                assert "versions" not in flt, item.id
                named = sorted(f"{dimension}:{value}" for dimension, values in flt["scopes"].items() for value in values)
                assert named == sorted(manifest["document_scopes"][span.document]), (item.id, sub.index)
                zone, unit = _labels(manifest, span.document)
                assert zone in question["text"] and unit in question["text"], (item.id, sub.index)
                assert question["text"].index(zone) < question["text"].index(unit), (item.id, sub.index)
            else:
                assert flt["scopes"] is None, item.id
                expected = {"to": EARLY_EDITION_TO} if sub.index == 0 else "current"
                assert flt["versions"] == expected, (item.id, sub.index)


def test_dropped_part_items_keep_the_terms_their_repair_needs(compare, scripts, manifest):
    for item in compare:
        if item.id not in DROPPED_PART_IDS:
            continue
        kept = [question["text"] for question in _script(item, scripts)["output"]["questions"]]
        if item.category == "scoped_compound":
            _first_zone, first_unit = _labels(manifest, item.sub_questions[0].gold_spans[0].document)
            omitted_zone, omitted_unit = _labels(manifest, item.sub_questions[-1].gold_spans[0].document)
            assert omitted_unit == first_unit, item.id
            assert not any(omitted_zone in text for text in kept), item.id
        else:
            assert "2024" in kept[0] and "2025" not in kept[0], item.id


def test_gated_english_dev_items_reach_the_minimum_per_category(compare):
    gated = collections.Counter(
        item.category
        for item in compare
        if item.language == "en" and item.split == "dev" and counts_in_gated_slices(item)
    )
    for category in ("scoped_compound", "version_compare"):
        assert gated[category] >= GATED_DEV_MINIMUM, (category, gated[category])
