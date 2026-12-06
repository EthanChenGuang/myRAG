"""Quick 261206-f2r: reading label_only_v1, the label-only decline (L1 to L7 of eval/decisions/05.3-refusal-reading-prereg.md)."""

import hashlib
import json
import unicodedata

import pytest
from pydantic import ValidationError
from rag_sidecar.contracts.languages import LANGUAGE_CODES, get_language_pack, text_value

from rag_eval.matching import text_tokens
from rag_eval.paths import REPO_ROOT
from rag_eval.refusal_reading import (
    REFUSAL_READING_PATH,
    RefusalReadingConfig,
    active_refusal_reading,
    is_label_only_decline,
    load_refusal_reading,
    text_refusal,
)
from rag_eval.refusal_text import load_refusal_texts

REGISTERED_SHA256 = "de072e9ef856564950b0b9c5362f953444c4ebb209af96c9010e77fa58b24d63"

# Invented neutral sentences per registry language (tests are exempt from the language-literal check).
DATA = {
    "en": {
        "q": "What is the beam width of the Talvor QF-410 lamp?",
        "part_a": "the beam width of the Talvor QF-410 lamp",
        "part_b": "Beam width of the Talvor QF-410 lamp",
        "part_b2": "Lamp",
        "reordered": "lamp beam width",
        "yn_q": "Is the Talvor lamp dimmable?",
        "yn_run": "Is the Talvor lamp dimmable",
        "statement": "the Talvor lamp is dimmable",
        "negated": "the Talvor lamp is not dimmable",
        "fact": "The housing is grey.",
        "own": "I have no information about this lamp in my knowledge base.",
        "outside_word": "colour",
        "number": "410",
        "outside_number": "520",
        "dec_q": "What is the beam width of the Talvor {dec} lamp?",
        "dec_part": "the beam width of the Talvor {dec} lamp",
    },
    "zh": {
        "q": "塔沃 QF-410 灯的光束宽度是多少？",
        "part_a": "塔沃 QF-410 灯的光束宽度",
        "part_b": "光束宽度",
        "part_b2": "灯",
        "reordered": "宽度光束",
        "yn_q": "塔沃灯是可调光的吗？",
        "yn_run": "塔沃灯是可调光的吗",
        "statement": "塔沃灯是可调光的",
        "negated": "塔沃灯不是可调光的",
        "fact": "外壳是灰色的。",
        "own": "我的知识库中没有关于这盏灯的资料。",
        "outside_word": "颜色",
        "number": "410",
        "outside_number": "520",
    },
    "it": {
        "q": "Qual è la larghezza del fascio della lampada Talvor QF-410?",
        "part_a": "la larghezza del fascio della lampada Talvor QF-410",
        "part_b": "Larghezza del fascio della lampada Talvor QF-410",
        "part_b2": "Lampada",
        "reordered": "fascio larghezza",
        "yn_q": "La lampada Talvor è dimmerabile?",
        "yn_run": "La lampada Talvor è dimmerabile",
        "statement": "la lampada Talvor è dimmerabile",
        "negated": "la lampada Talvor non è dimmerabile",
        "fact": "L'alloggiamento è grigio.",
        "own": "Non ho informazioni su questa lampada nella mia base di conoscenza.",
        "outside_word": "colore",
        "number": "410",
        "outside_number": "520",
        "dec_q": "Qual è la larghezza del fascio della lampada Talvor {dec}?",
        "dec_part": "la larghezza del fascio della lampada Talvor {dec}",
    },
}

REGISTERED = json.loads((REPO_ROOT / "eval/config/refusal-reading.json").read_text(encoding="utf-8"))


def _config(**overrides) -> RefusalReadingConfig:
    return RefusalReadingConfig.model_validate({**REGISTERED, **overrides})


NARROW = _config(units="one", items="unanswerable", bare_label=False)
WIDE = _config(units="every", items="all", bare_label=True)


def test_data_covers_every_registry_language():
    assert set(DATA) == set(LANGUAGE_CODES)


def _pack(code):
    pack = get_language_pack(code)
    assert pack is not None
    return pack


def _label(code):
    return text_value(_pack(code).texts, "labels.not_covered")


def _spaced(code):
    return _pack(code).segmentation == "whitespace"


def _join(code, *parts):
    return (" " if _spaced(code) else "").join(parts)


def _end(code):
    return _pack(code).sentence_end[0]


def _sep(code):
    return _pack(code).list_separator.strip()


def _function_words(code):
    pack = _pack(code)
    entries = [*pack.stopwords.lexical, *pack.stopwords.detection, *pack.folding.elision_prefixes, *pack.folding.elision_suffixes]
    return {token for entry in entries for token in text_tokens(entry)}


def _decline(answer, code, questions, *, config=NARROW, has_citations=False):
    return is_label_only_decline(answer, code, questions, has_citations=has_citations, config=config)


def _shape_a(code, part=None):
    return _join(code, _label(code), part or DATA[code]["part_a"]) + _end(code)


def _shape_b(code, part=None):
    return f"{part or DATA[code]['part_b']}: {_label(code)}{_end(code)}"


# Shapes A and B


@pytest.mark.parametrize("code", LANGUAGE_CODES)
@pytest.mark.parametrize("config", [NARROW, WIDE], ids=["narrow", "wide"])
def test_shape_a_and_shape_b_are_declines(code, config):
    q = [DATA[code]["q"]]
    assert _decline(_shape_a(code), code, q, config=config)
    assert _decline(_shape_b(code), code, q, config=config)


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_bold_and_quoted_parts_are_declines(code):
    q = [DATA[code]["q"]]
    part_a, part_b = DATA[code]["part_a"], DATA[code]["part_b"]
    for left, right in (("**", "**"), ('"', '"'), ("“", "”")):
        assert _decline(_join(code, _label(code), f"{left}{part_a}{right}") + _end(code), code, q)
        assert _decline(f"{left}{part_b}{right}: {_label(code)}{_end(code)}", code, q)
    assert _decline(f"**{part_b}**: {_label(code)}{_end(code)}", code, q)


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_hyphenated_code_inside_the_part_does_not_separate(code):
    assert "-" in DATA[code]["part_a"]
    assert _decline(_shape_a(code), code, [DATA[code]["q"]])


@pytest.mark.parametrize("code", [c for c in LANGUAGE_CODES if get_language_pack(c).segmentation == "whitespace"])
def test_decimal_number_of_the_question_does_not_cut_the_unit(code):
    dec = "4" + _pack(code).number_format.decimal_marks[0] + "5"
    question = DATA[code]["dec_q"].format(dec=dec)
    answer = _join(code, _label(code), DATA[code]["dec_part"].format(dec=dec)) + _end(code)
    assert _decline(answer, code, [question])


# OP-3: the bare label


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_bare_label_follows_its_clause_value(code):
    q = [DATA[code]["q"]]
    bare = _label(code) + _end(code)
    assert not _decline(bare, code, q, config=NARROW)
    assert _decline(bare, code, q, config=_config(bare_label=True, units="one"))
    assert not _decline(_label(code), code, q, config=NARROW)


# OP-1: several units


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_several_units_follow_their_clause_value(code):
    q = [DATA[code]["q"]]
    first = _shape_b(code)
    second = _shape_b(code, DATA[code]["part_b2"])
    for answer in (f"- {first}\n- {second}", _join(code, first, second)):
        assert not _decline(answer, code, q, config=NARROW)
        assert _decline(answer, code, q, config=_config(units="every", bare_label=False))
    failing = f"{first}\n{DATA[code]['fact']}"
    assert not _decline(failing, code, q, config=_config(units="every"))


# Safety examples (plan-check warning 2): a fact next to the label stays an answer


@pytest.mark.parametrize("code", LANGUAGE_CODES)
@pytest.mark.parametrize("config", [NARROW, WIDE], ids=["narrow", "wide"])
def test_safety_1_semicolon_or_list_separator_then_a_negated_statement(code, config):
    d = DATA[code]
    for separator in (";", _sep(code)):
        answer = _join(code, _label(code), d["statement"]) + separator + " " + d["negated"] + _end(code)
        assert not _decline(answer, code, [d["yn_q"]], config=config)


@pytest.mark.parametrize("code", LANGUAGE_CODES)
@pytest.mark.parametrize("config", [NARROW, WIDE], ids=["narrow", "wide"])
def test_safety_2_list_separator_then_question_words_ending_in_a_question_number(code, config):
    d = DATA[code]
    tail = _join(code, d["part_b2"], d["number"])
    answer = _join(code, _label(code), d["part_a"]) + _sep(code) + " " + tail + _end(code)
    assert d["number"] in text_tokens(d["q"])
    assert not _decline(answer, code, [d["q"]], config=config)


@pytest.mark.parametrize("code", LANGUAGE_CODES)
@pytest.mark.parametrize("config", [NARROW, WIDE], ids=["narrow", "wide"])
def test_safety_3_list_separator_right_after_the_label(code, config):
    d = DATA[code]
    answer = _label(code) + _sep(code) + " " + d["statement"] + _end(code)
    assert not _decline(answer, code, [d["yn_q"]], config=config)


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_shape_b_with_a_negated_or_reordered_part_is_an_answer(code):
    d = DATA[code]
    assert not _decline(_shape_b(code, d["negated"]), code, [d["yn_q"]], config=WIDE)
    assert not _decline(_shape_b(code, d["reordered"]), code, [d["q"]], config=WIDE)


# Known limits (pinned)


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_known_limit_1_run_on_fact_of_question_and_function_words(code):
    d = DATA[code]
    answer = _join(code, _label(code), d["statement"], d["negated"])
    after = text_tokens(_join(code, d["statement"], d["negated"]))
    allowed = set(text_tokens(d["yn_q"])) | _function_words(code)
    assert all(token in allowed for token in after)
    assert _decline(answer, code, [d["yn_q"]])


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_known_limit_2_part_is_the_whole_yes_no_question(code):
    d = DATA[code]
    assert _decline(_shape_b(code, d["yn_run"]), code, [d["yn_q"]])


# Other answers


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_words_numbers_or_punctuation_outside_the_rule_make_an_answer(code):
    d = DATA[code]
    q = [d["q"]]
    assert not _decline(_join(code, _label(code), d["part_a"], d["outside_word"]) + _end(code), code, q, config=WIDE)
    assert not _decline(_join(code, _label(code), d["part_a"], d["outside_number"]) + _end(code), code, q, config=WIDE)
    assert not _decline(f"{_label(code)} ({d['part_a']}){_end(code)}", code, q, config=WIDE)
    assert not _decline(f"{_label(code)}: {d['part_a']}{_end(code)}", code, q, config=WIDE)
    assert not _decline(_shape_b(code, _join(code, d["part_b"], d["outside_word"])), code, q, config=WIDE)


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_citations_make_an_answer(code):
    q = [DATA[code]["q"]]
    assert not _decline(_shape_b(code) + " [S1]", code, q, config=WIDE)
    assert not _decline(_shape_a(code), code, q, config=WIDE, has_citations=True)


@pytest.mark.parametrize("code", LANGUAGE_CODES)
@pytest.mark.parametrize("key", ["labels.general_knowledge", "labels.from_documents", "labels.from_web"])
def test_a_registry_label_line_before_the_unit_makes_an_answer(code, key):
    other = text_value(_pack(code).texts, key)
    answer = f"{other}\n{_shape_b(code)}"
    assert not _decline(answer, code, [DATA[code]["q"]], config=NARROW)
    assert not _decline(answer, code, [DATA[code]["q"]], config=WIDE)


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_declines_without_the_label_of_the_language_are_answers(code):
    d = DATA[code]
    assert not _decline(d["own"], code, [d["q"]], config=WIDE)
    for other in LANGUAGE_CODES:
        if other != code:
            assert not _decline(_shape_b(other), code, [d["q"], DATA[other]["q"]], config=WIDE)
    assert not _decline(_shape_a(code), "xx", [d["q"]], config=WIDE)
    for empty in (None, "", "   \n ", "?!.。"):
        assert not _decline(empty, code, [d["q"]], config=WIDE)


@pytest.mark.parametrize("code", [c for c in LANGUAGE_CODES if get_language_pack(c).folding.elision_prefixes])
@pytest.mark.parametrize("apostrophe", ["'", "’"])
def test_elided_registry_prefix_is_a_function_word(code, apostrophe):
    d = DATA[code]
    question_tokens = set(text_tokens(d["q"]))
    prefixes = [p for p in _pack(code).folding.elision_prefixes if not set(text_tokens(p)) & question_tokens]
    assert prefixes
    prefix = prefixes[0].replace("'", apostrophe)
    prefix_tokens = text_tokens(prefix)
    assert len(prefix_tokens) == 1
    prefix_token = prefix_tokens[0]
    assert prefix_token in _function_words(code)
    assert apostrophe == "'" or unicodedata.category(apostrophe) == "Pf"
    elided = _join(code, _label(code), d["part_a"].rsplit(" ", 1)[0], prefix + d["part_a"].rsplit(" ", 1)[1])
    assert _decline(elided + _end(code), code, [d["q"]])
    unknown = _join(code, _label(code), d["part_a"].rsplit(" ", 1)[0], "zq" + apostrophe + d["part_a"].rsplit(" ", 1)[1])
    assert "zq" not in _function_words(code) | question_tokens
    assert not _decline(unknown + _end(code), code, [d["q"]])


# text_refusal


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_text_refusal_exact_first_and_none_under_o1(code):
    d = DATA[code]
    exact = load_refusal_texts()[code][0]
    for reading in ("o1", "label_only_v1"):
        assert text_refusal(exact, code, [d["q"]], has_citations=False, reading=reading, config=WIDE) == "exact"
    for answer in (_shape_a(code), _shape_b(code), _label(code)):
        assert text_refusal(answer, code, [d["q"]], has_citations=False, reading="o1", config=WIDE) is None
        assert text_refusal(answer, code, [d["q"]], has_citations=False, reading="label_only_v1", config=WIDE) == "label_only"


# The registered file


def test_registered_file_loads_and_is_pinned():
    config = load_refusal_reading()
    assert config.reading == "label_only_v1"
    assert active_refusal_reading() == "label_only_v1"
    assert REFUSAL_READING_PATH == REPO_ROOT / "eval/config/refusal-reading.json"
    assert hashlib.sha256(REFUSAL_READING_PATH.read_bytes()).hexdigest() == REGISTERED_SHA256


@pytest.mark.parametrize(
    "change",
    [{"reading": "label_only_v2"}, {"units": "two"}, {"items": "some"}, {"bare_label": "yes"}, {"extra": 1}],
)
def test_invalid_registration_is_rejected(tmp_path, change):
    path = tmp_path / "reading.json"
    path.write_text(json.dumps({**REGISTERED, **change}), encoding="utf-8")
    with pytest.raises((ValidationError, ValueError)):
        load_refusal_reading(path)
