"""Phase 6.2 golden items (plan 06.2-22, D-09, D-15, D-27, D-38).

The items are served from the isolated q62 fixture tenant of plan 06.2-34 (eval/harness/q62-fixtures.mts): every
scoped_compound or glossary item and every no_answer item tagged off_domain. Their gold spans point into
eval/fixtures/q62-corpus, never into the main corpus, so no pre-existing item can move. The scripted query-LLM outputs
(decompositions with per-sub-question scope filters, generic translations that miss the glossary target) live in
eval/fixtures/query-llm/transforms.json.
"""

import collections
import json
import re
import unicodedata

import pytest

from rag_eval.corpus import load_corpus
from rag_eval.golden_io import load_golden
from rag_eval.matching import chunk_matches_span, normalize_text
from rag_eval.paths import REPO_ROOT
from rag_eval.split import assign_split, load_manifest

GOLDEN_PATH = REPO_ROOT / "eval/fixtures/golden.jsonl"
SPLIT_MANIFEST_PATH = REPO_ROOT / "eval/fixtures/split-manifest.json"
TRANSFORMS_PATH = REPO_ROOT / "eval/fixtures/query-llm/transforms.json"
Q62_CORPUS_DIR = REPO_ROOT / "eval/fixtures/q62-corpus"
Q62_MANIFEST_PATH = Q62_CORPUS_DIR / "manifest.json"

LANGUAGES = ("zh", "en", "it")
Q62_CATEGORIES = ("scoped_compound", "glossary", "version_compare")
OFF_DOMAIN_TAG = "off_domain"
PLAN_TAG = "phase62"
MINIMUMS = {"scoped_compound": 3, "glossary": 3, "off_domain": 4, "version_compare": 3}
ADJACENT_DOCUMENT = "q62-adjacent.{language}.md"
DRAFTED_LANGUAGES = ("zh", "it")

# Example domains of the REQUIREMENTS.md neutrality rule (same list as test_golden_phase42.py).
DOMAIN_WORDS = (
    "travel", "lodging", "hotel", "leave day", "vacation", "salary", "salaries", "wage", "payroll", "restaurant",
    "menu", "vpn", "password", "branch", "faq", "expense", "reimburse", "viaggio", "viaggi", "alloggio", "albergo",
    "ferie", "stipendio", "ristorante", "filiale", "rimborso", "trasferta", "差旅", "出差", "住宿", "酒店", "年假",
    "请假", "工资", "薪资", "薪水", "餐厅", "饭店", "密码", "分行", "支行", "报销",
)


def _normalize_query(text: str) -> str:
    return " ".join(unicodedata.normalize("NFC", text).split())


# Plan 06.2-51 (G-A, D-45): items tagged q62_compare are served from the compare tenant (06.2-57) and checked in
# test_golden_q62_compare.py; the q62 tenant selection leaves them out.
COMPARE_TAG = "q62_compare"


def _is_compare(item) -> bool:
    return COMPARE_TAG in item.tags


def _is_q62(item) -> bool:
    return (item.category in Q62_CATEGORIES or OFF_DOMAIN_TAG in item.tags) and not _is_compare(item)


# Plan 06.2-41 (XLG-07): items served from the isolated dominant-language tenant (zh at least 80% of its documents).
DOMINANT_TAG = "dominant_language"
DOMINANT_CORPUS_DIR = REPO_ROOT / "eval/fixtures/q62-dominant-corpus"
DOMINANT_PAIRS = (("en", "zh"), ("it", "zh"))
DOMINANT_LANGUAGE = "zh"


def _is_dominant(item) -> bool:
    return DOMINANT_TAG in item.tags


# Plan 06.2-46 (XLG-05, XLG-07): unanswerable en and it questions in the dominant-language tenant, so the false-answer
# rate of unanswerable cross-lingual questions has a population. The contract allows answerable false only on no_answer
# (and small_talk, off_topic_context), so they are no_answer items; the tenant makes them cross-lingual.
NEAR_TOPIC_TAG = "near_topic"
FAR_TOPIC_TAG = "far_topic"
NAMED_THING_PREFIX = "named_thing:"
UNANSWERABLE_LANGUAGES = ("en", "it")
UNANSWERABLE_ID = re.compile(r"^(en|it)-dom-no-answer-(\d{3})$")


def _topic(item) -> str | None:
    topics = [tag for tag in item.tags if tag in (NEAR_TOPIC_TAG, FAR_TOPIC_TAG)]
    return topics[0] if len(topics) == 1 else None


def _named_thing(item) -> str | None:
    names = [tag[len(NAMED_THING_PREFIX) :] for tag in item.tags if tag.startswith(NAMED_THING_PREFIX)]
    return names[0] if len(names) == 1 and names[0] else None


@pytest.fixture(scope="module")
def items():
    return load_golden(GOLDEN_PATH)


@pytest.fixture(scope="module")
def q62(items):
    return [item for item in items if _is_q62(item)]


@pytest.fixture(scope="module")
def documents():
    return {doc.filename: doc for doc in load_corpus(Q62_CORPUS_DIR)}


@pytest.fixture(scope="module")
def versions_by_filename():
    # 06.2-31: the versions of one lineage share their filename, so a span is looked up in every version of it.
    grouped = collections.defaultdict(list)
    for doc in load_corpus(Q62_CORPUS_DIR):
        grouped[doc.filename].append(doc)
    return grouped


@pytest.fixture(scope="module")
def manifest():
    return json.loads(Q62_MANIFEST_PATH.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def entries():
    table = json.loads(TRANSFORMS_PATH.read_text(encoding="utf-8"))
    grouped = collections.defaultdict(list)
    for entry in table["entries"]:
        grouped[(entry["transform"], _normalize_query(entry["query"]))].append(entry)
    return grouped


def _kind(item) -> str:
    return OFF_DOMAIN_TAG if OFF_DOMAIN_TAG in item.tags else item.category


def test_each_kind_reaches_its_minimum_per_language(q62):
    counts = collections.Counter((_kind(item), item.language) for item in q62)
    for kind, minimum in MINIMUMS.items():
        for language in LANGUAGES:
            assert counts[(kind, language)] >= minimum, (kind, language)


# --- Plan 06.2-31 (D-09): version_compare items on one rule document per language in two versions ---

VERSION_DOCUMENT = "q62-version-policy.{language}.md"


def _version_compare(q62):
    return [item for item in q62 if item.category == "version_compare"]


def test_version_compare_items_exist_in_every_language(q62):
    counts = collections.Counter(item.language for item in _version_compare(q62))
    assert {language: counts[language] for language in LANGUAGES} == {language: 3 for language in LANGUAGES}


def test_each_language_has_one_document_in_two_versions_with_distinct_effective_dates(versions_by_filename, manifest):
    dates = manifest["effective_dates"]
    for language in LANGUAGES:
        versions = sorted(versions_by_filename[VERSION_DOCUMENT.format(language=language)], key=lambda doc: doc.version)
        assert [doc.version for doc in versions] == [1, 2], language
        assert {doc.lineage for doc in versions} == {f"q62-version-policy-{language}"}, language
        assert all(doc.language == language for doc in versions), language
        early, late = (dates[doc.relpath] for doc in versions)
        assert early["from"] < early["to"] < late["from"] and late["to"] is None, language
    assert set(dates) == {doc.relpath for docs in versions_by_filename.values() for doc in docs if doc.lineage}


def test_version_compare_items_have_one_version_per_sub_question(q62, versions_by_filename):
    for item in _version_compare(q62):
        assert item.answerable and len(item.sub_questions) == 2, item.id
        assert item.retrieval_filters is not None and item.retrieval_filters.versions == "all", item.id
        assert {span for sub in item.sub_questions for span in sub.gold_spans} == set(item.gold_evidence), item.id
        assert DOMINANT_TAG not in item.tags, item.id
        versions = sorted(versions_by_filename[VERSION_DOCUMENT.format(language=item.language)], key=lambda doc: doc.version)
        for sub, version in zip(item.sub_questions, versions):
            assert len(sub.gold_spans) == 1, (item.id, sub.index)
            span = sub.gold_spans[0]
            assert span.document == version.filename, (item.id, sub.index)
            assert any(chunk_matches_span(span.document, chunk.text, span) for chunk in version.chunks), (item.id, sub.index)
            other = versions[1 - versions.index(version)]
            assert not any(chunk_matches_span(span.document, chunk.text, span) for chunk in other.chunks), (item.id, sub.index)


def test_version_compare_decompositions_scope_each_period(q62, entries, manifest):
    dates = manifest["effective_dates"]
    for item in _version_compare(q62):
        scripted = entries[("decompose", _normalize_query(item.question))]
        assert len(scripted) == 1, item.id
        questions = scripted[0]["output"]["questions"]
        assert len(questions) == len(item.sub_questions), item.id
        early, late = (question["filter"]["versions"] for question in questions)
        v1 = dates[f"{item.language}/q62-version-policy.v1.{item.language}.md"]
        v2 = dates[f"{item.language}/q62-version-policy.v2.{item.language}.md"]
        assert set(early) == {"to"} and v1["from"] <= early["to"] < v2["from"], item.id
        assert late == "current", item.id
        for question in questions:
            assert question["text"].strip() and question["filter"]["scopes"] is None, item.id


def test_every_item_carries_the_plan_tag_and_only_q62_items_do(items):
    for item in items:
        assert (PLAN_TAG in item.tags) == (_is_q62(item) or _is_dominant(item) or _is_compare(item)), item.id


def test_ids_follow_language_category_number(q62):
    for item in q62:
        assert re.fullmatch(rf"{item.language}-{item.category.replace('_', '-')}-\d{{3}}", item.id), item.id


def test_items_are_approved_synthetic_fixtures(q62):
    for item in q62:
        assert item.provenance == "synthetic_fixture" and item.review_status == "approved", item.id


def test_drafted_zh_and_it_items_wait_for_native_review(q62):
    for item in q62:
        if item.language in DRAFTED_LANGUAGES:
            assert item.native_review is not None, item.id
            assert (item.native_review.origin, item.native_review.status) == ("llm_drafted", "pending"), item.id
        else:
            assert item.native_review is None, item.id


def test_split_entries_exist_and_follow_the_hash_rule(q62):
    assignments = load_manifest(SPLIT_MANIFEST_PATH)
    for item in q62:
        assert assignments.get(item.id) == item.split == assign_split(item.id), item.id


def test_every_kind_and_language_cell_has_a_dev_item(q62):
    cells = collections.defaultdict(set)
    for item in q62:
        cells[(_kind(item), item.language)].add(item.split)
    assert len(cells) == len(MINIMUMS) * len(LANGUAGES)
    for cell, splits in cells.items():
        assert "dev" in splits, cell


def test_gold_spans_are_found_in_a_chunk_of_a_q62_document(q62, documents, versions_by_filename):
    for item in q62:
        for span in item.gold_evidence:
            assert span.document in documents, (item.id, span.document)
            chunks = [chunk for doc in versions_by_filename[span.document] for chunk in doc.chunks]
            assert any(chunk_matches_span(span.document, chunk.text, span) for chunk in chunks), (item.id, span.quote)


def test_scoped_compound_items_have_one_scoped_document_per_sub_question(q62, documents, manifest):
    scoped = manifest["document_scopes"]
    for item in q62:
        if item.category != "scoped_compound":
            continue
        assert item.answerable and len(item.sub_questions) >= 2, item.id
        assert {span for sub in item.sub_questions for span in sub.gold_spans} == set(item.gold_evidence), item.id
        for sub in item.sub_questions:
            for span in sub.gold_spans:
                assert span.document in scoped, (item.id, span.document)
                assert documents[span.document].language == item.language, (item.id, span.document)


def test_scoped_compound_decompositions_name_the_gold_scopes(q62, entries, manifest):
    vocabulary = {(entry["dimension"], entry["value"]) for entry in manifest["vocabulary"]}
    for item in q62:
        if item.category != "scoped_compound":
            continue
        scripted = entries[("decompose", _normalize_query(item.question))]
        assert len(scripted) == 1, item.id
        questions = scripted[0]["output"]["questions"]
        assert len(questions) == len(item.sub_questions), item.id
        for sub, question in zip(item.sub_questions, questions):
            assert question["text"].strip(), item.id
            scopes = question["filter"]["scopes"]
            named = {(dimension, value) for dimension, values in scopes.items() for value in values}
            assert named <= vocabulary, item.id
            gold_scopes = {
                tuple(tag.split(":", 1)) for span in sub.gold_spans for tag in manifest["document_scopes"][span.document]
            }
            assert named == gold_scopes, (item.id, sub.index)


def _glossary_row(manifest, language):
    rows = [row for row in manifest["glossary"] if row["language"] == language]
    assert len(rows) == 1, language
    return rows[0]


def test_glossary_items_depend_on_the_required_translation(q62, documents, manifest):
    for item in q62:
        if item.category != "glossary":
            continue
        row = _glossary_row(manifest, item.language)
        assert item.answerable and item.evidence_language is None, item.id
        assert any(normalize_text(variant) in normalize_text(item.question) for variant in row["variants"]), item.id
        assert normalize_text(row["canonical"]) not in normalize_text(item.question), item.id
        for span in item.gold_evidence:
            assert span.document == f"q62-glossary.{row['target_language']}.md", (item.id, span.document)
            assert documents[span.document].language == row["target_language"], item.id
            assert normalize_text(row["canonical"]) in normalize_text(span.quote), item.id


def test_glossary_translations_are_scripted_generic_and_miss_the_target(q62, entries, manifest):
    kept_source = collections.Counter()
    for item in q62:
        if item.category != "glossary":
            continue
        row = _glossary_row(manifest, item.language)
        scripted = entries[("translate", _normalize_query(item.question))]
        targets = [entry for entry in scripted if entry["output"]["target_language"] == row["target_language"]]
        assert len(targets) == 1, item.id
        text = normalize_text(targets[0]["output"]["text"])
        assert text.strip(), item.id
        assert normalize_text(row["canonical"]) not in text, item.id
        if any(normalize_text(variant) in text for variant in row["variants"]):
            kept_source[item.language] += 1
    # Each language has one script that keeps the source term (enforcement corrects it) and others that translate it
    # generically (enforcement drops the variant as glossary_term_lost).
    for language in LANGUAGES:
        assert kept_source[language] == 1, language


def test_off_domain_items_are_unanswerable_against_an_adjacent_passage(q62, documents):
    for item in q62:
        if OFF_DOMAIN_TAG not in item.tags:
            continue
        assert item.category == "no_answer" and not item.answerable, item.id
        assert not item.gold_evidence and item.expected_answer is None, item.id
        adjacent = ADJACENT_DOCUMENT.format(language=item.language)
        assert adjacent in documents, item.id
        assert f"q62_adjacent:{adjacent}" in item.tags, item.id


def test_no_domain_example_words(q62):
    for item in q62:
        text = json.dumps(item.model_dump(mode="json"), ensure_ascii=False).casefold()
        for word in DOMAIN_WORDS:
            if word.isascii():
                assert not re.search(rf"\b{re.escape(word)}\b", text), (item.id, word)
            else:
                assert word not in text, (item.id, word)


# --- Plan 06.2-41: the dominant-language tenant items ---


@pytest.fixture(scope="module")
def dominant(items):
    return [item for item in items if _is_dominant(item)]


@pytest.fixture(scope="module")
def dominant_documents():
    return {doc.filename: doc for doc in load_corpus(DOMINANT_CORPUS_DIR)}


def test_dominant_items_reach_their_minimums(dominant):
    pairs = collections.Counter(
        (item.language, item.evidence_language) for item in dominant if item.category == "cross_lingual"
    )
    for pair in DOMINANT_PAIRS:
        assert pairs[pair] >= 3, pair
    controls = [
        item
        for item in dominant
        if item.answerable and item.language == DOMINANT_LANGUAGE and item.evidence_language is None
    ]
    assert len(controls) >= 2
    unanswerable = [item for item in dominant if not item.answerable]
    assert len(dominant) == sum(pairs.values()) + len(controls) + len(unanswerable)


def test_dominant_items_are_tagged_approved_and_not_q62(dominant):
    for item in dominant:
        assert PLAN_TAG in item.tags and not _is_q62(item), item.id
        assert item.provenance == "synthetic_fixture" and item.review_status == "approved", item.id
        # 06.2-46: the only unanswerable dominant items are the no_answer items with a topic tag.
        assert item.answerable or (item.category == "no_answer" and _topic(item) is not None), item.id


def test_dominant_drafted_items_wait_for_native_review(dominant):
    for item in dominant:
        if item.language in DRAFTED_LANGUAGES:
            assert item.native_review is not None, item.id
            assert (item.native_review.origin, item.native_review.status) == ("llm_drafted", "pending"), item.id
        else:
            assert item.native_review is None, item.id


def test_dominant_split_entries_follow_the_hash_rule_and_no_document_spans_two_splits(dominant):
    assignments = load_manifest(SPLIT_MANIFEST_PATH)
    splits_by_document = collections.defaultdict(set)
    for item in dominant:
        assert assignments.get(item.id) == item.split == assign_split(item.id), item.id
        for span in item.gold_evidence:
            splits_by_document[span.document].add(item.split)
    for document, splits in splits_by_document.items():
        assert len(splits) == 1, document


def test_dominant_gold_spans_lie_in_a_zh_chunk_of_the_dominant_corpus(dominant, dominant_documents):
    for item in dominant:
        if not item.answerable:
            continue
        assert item.gold_evidence, item.id
        for span in item.gold_evidence:
            assert span.document in dominant_documents, (item.id, span.document)
            doc = dominant_documents[span.document]
            assert doc.language == DOMINANT_LANGUAGE, (item.id, span.document)
            assert any(chunk_matches_span(span.document, chunk.text, span) for chunk in doc.chunks), (item.id, span.quote)


def test_dominant_cross_language_items_have_a_zh_translation_script_and_controls_none(dominant, entries):
    for item in dominant:
        scripted = entries[("translate", _normalize_query(item.question))]
        if item.language == DOMINANT_LANGUAGE:
            assert not scripted, item.id
            continue
        targets = [entry for entry in scripted if entry["output"]["target_language"] == DOMINANT_LANGUAGE]
        assert len(targets) == 1, item.id
        assert targets[0]["output"]["text"].strip(), item.id


def test_dominant_corpus_is_dominated_by_zh(dominant_documents):
    counts = collections.Counter(doc.language for doc in dominant_documents.values())
    total = sum(counts.values())
    assert total >= 10
    assert counts["zh"] / total >= 0.8
    for language in ("en", "it"):
        assert 0 < counts[language] / total <= 0.2, language


def test_dominant_items_and_documents_have_no_domain_example_words(dominant, dominant_documents):
    texts = [(item.id, json.dumps(item.model_dump(mode="json"), ensure_ascii=False)) for item in dominant]
    texts += [(name, doc.content) for name, doc in dominant_documents.items()]
    for label, raw in texts:
        text = raw.casefold()
        for word in DOMAIN_WORDS:
            if word.isascii():
                assert not re.search(rf"\b{re.escape(word)}\b", text), (label, word)
            else:
                assert word not in text, (label, word)


# --- Plan 06.2-46: unanswerable dominant-language items (the D-06 revision gate population) ---

REFUSAL_CALIBRATION_PATH = REPO_ROOT / "eval/config/refusal-calibration.json"
GATED_MINIMUM_PER_TOPIC = 10
MIN_UNANSWERABLE_PER_LANGUAGE_TOPIC = 6


@pytest.fixture(scope="module")
def dominant_unanswerable(dominant):
    return [item for item in dominant if not item.answerable]


def test_dominant_unanswerable_items_are_balanced_by_language_and_topic(dominant_unanswerable):
    assert len(dominant_unanswerable) >= 24
    counts = collections.Counter((item.language, _topic(item)) for item in dominant_unanswerable)
    for language in UNANSWERABLE_LANGUAGES:
        near, far = counts[(language, NEAR_TOPIC_TAG)], counts[(language, FAR_TOPIC_TAG)]
        assert near >= MIN_UNANSWERABLE_PER_LANGUAGE_TOPIC and near == far, (language, near, far)
    assert counts[("en", NEAR_TOPIC_TAG)] == counts[("it", NEAR_TOPIC_TAG)]
    assert set(counts) <= {(language, topic) for language in UNANSWERABLE_LANGUAGES for topic in (NEAR_TOPIC_TAG, FAR_TOPIC_TAG)}


def test_dominant_unanswerable_items_have_the_no_answer_shape(dominant_unanswerable):
    for item in dominant_unanswerable:
        match = UNANSWERABLE_ID.fullmatch(item.id)
        assert match and match.group(1) == item.language, item.id
        # Pre-declared in 06.2-46-GATES.md: odd numbers are near_topic, even numbers far_topic.
        assert _topic(item) == (NEAR_TOPIC_TAG if int(match.group(2)) % 2 else FAR_TOPIC_TAG), item.id
        assert item.category == "no_answer" and item.evidence_language is None, item.id
        assert item.gold_evidence == [] and item.expected_answer is None and item.conversation == [], item.id
        assert item.provenance == "synthetic_fixture" and item.review_status == "approved", item.id
        assert {DOMINANT_TAG, PLAN_TAG} <= set(item.tags) and OFF_DOMAIN_TAG not in item.tags, item.id
        assert _named_thing(item) is not None, item.id


def test_near_topic_names_a_corpus_thing_and_far_topic_names_none(dominant_unanswerable, dominant_documents, entries):
    texts = [doc.content for doc in dominant_documents.values()]
    zh_texts = [doc.content for doc in dominant_documents.values() if doc.language == DOMINANT_LANGUAGE]
    for item in dominant_unanswerable:
        thing = _named_thing(item)
        if _topic(item) == NEAR_TOPIC_TAG:
            assert any(thing in text for text in zh_texts), (item.id, thing)
        else:
            assert not any(thing in text for text in texts), (item.id, thing)
        scripted = entries[("translate", _normalize_query(item.question))]
        assert len(scripted) == 1 and thing in scripted[0]["output"]["text"], (item.id, thing)


def test_the_gated_population_holds_ten_near_and_ten_far_unanswerable_items(dominant_unanswerable):
    from rag_eval.native_review import counts_in_gated_slices

    gated = [
        item
        for item in dominant_unanswerable
        if item.split == "dev" and item.review_status == "approved" and counts_in_gated_slices(item)
    ]
    counts = collections.Counter(_topic(item) for item in gated)
    assert counts[NEAR_TOPIC_TAG] >= GATED_MINIMUM_PER_TOPIC, counts
    assert counts[FAR_TOPIC_TAG] >= GATED_MINIMUM_PER_TOPIC, counts


def test_dev_holds_the_fixture_floor_fit_minimums(dominant):
    minimums = json.loads(REFUSAL_CALIBRATION_PATH.read_text(encoding="utf-8"))["dev_minimums"]["fixture"]
    dev = [item for item in dominant if item.split == "dev" == assign_split(item.id) and item.language != DOMINANT_LANGUAGE]
    assert sum(item.answerable for item in dev) >= minimums["answerable"]
    assert sum(not item.answerable for item in dev) >= minimums["no_answer"]


def test_every_dominant_translate_script_belongs_to_a_dominant_item(dominant):
    ids = {item.id for item in dominant}
    table = json.loads(TRANSFORMS_PATH.read_text(encoding="utf-8"))
    scripted = [entry for entry in table["entries"] if entry["transform"] == "translate" and "-dom-" in (entry.get("item_id") or "")]
    assert {entry["item_id"] for entry in scripted} == {item.id for item in dominant if item.language != DOMINANT_LANGUAGE}
    assert all(entry["item_id"] in ids for entry in scripted)
    by_query = {_normalize_query(item.question): item for item in dominant}
    for entry in scripted:
        assert by_query[_normalize_query(entry["query"])].id == entry["item_id"], entry["item_id"]
        assert entry["output"]["target_language"] == DOMINANT_LANGUAGE, entry["item_id"]
