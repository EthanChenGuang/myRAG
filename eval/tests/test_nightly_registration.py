"""05.3-57 (D-61, D-63): the committed nightly tier run config equals the one registered in 05.3-57-GATES.md."""

from __future__ import annotations

import hashlib
import json
import re

import pytest

from rag_eval import nightly_evidence, release_gate
from rag_eval.paths import REPO_ROOT

GATES = (
    REPO_ROOT
    / ".planning/phases/05.3-evaluation-gates-and-online-monitoring/05.3-57-GATES.md"
)
RUN_CONFIG = REPO_ROOT / "eval/config/runs/nightly-prod.json"
EVAL_PIN = REPO_ROOT / "eval/config/rag-eval-env.json"
RECORDED_NAMES = (
    "RAG_PIPELINE",
    "RAG_LEXICAL_SEARCH",
    "RAG_RERANKER",
    "RAG_SUPPORTED_LANGUAGES",
    "RAG_PRIMARY_LANGUAGE",
    "RAG_CONTEXT_TAGGING",
    "RAG_INJECTION_CHECK",
)
HEADINGS = (
    "## What the tier cannot claim about PROD",
    "## Validity rules",
    "### Inputs no registered hash covers",
    "## Reading rule",
    "### Dispatch rule",
    "## Results",
)
_RECORDED = re.compile(
    r"^recorded_setting: ([A-Z0-9_]+)=(\S*); tier=(run_config|eval_pin|not_carried)\s*$",
    re.MULTILINE,
)
_UNKNOWN = re.compile(r"^unknown_prod_value: `?([A-Za-z0-9_]+)`?", re.MULTILINE)
_DIFFERS = re.compile(r"^differs_from_prod: `?([A-Za-z0-9_]+)`?", re.MULTILINE)


@pytest.fixture(scope="module")
def text() -> str:
    assert GATES.is_file(), GATES
    return GATES.read_text(encoding="utf-8")


@pytest.fixture(scope="module")
def config() -> dict:
    return json.loads(RUN_CONFIG.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def pin() -> dict:
    return json.loads(EVAL_PIN.read_text(encoding="utf-8"))


def test_branch_start_line_names_a_commit(text):
    assert re.search(r"^branch_start: `?[0-9a-f]{7,40}`?\s*$", text, re.MULTILINE)


def test_the_reader_parses_the_ten_fixed_values(text):
    registration = nightly_evidence.parse_registration(text, str(GATES))
    assert registration.sets >= 1
    assert registration.d66_item == "zh-off-topic-context-002"
    for value in (
        registration.items_expected,
        registration.valid_runs_required,
        registration.distinct_commits_required,
    ):
        assert isinstance(value, int) and value > 0


def test_the_committed_run_config_has_the_registered_hash(text):
    registration = nightly_evidence.parse_registration(text, str(GATES))
    assert (
        hashlib.sha256(RUN_CONFIG.read_bytes()).hexdigest()
        == registration.run_config_sha256
    )


def test_required_headings_are_present(text):
    lines = text.splitlines()
    for heading in HEADINGS:
        assert heading in lines, heading


def test_validity_codes_of_the_reader_are_all_registered(text):
    for code in nightly_evidence.VALIDITY_CODES:
        assert f"`{code}`" in text, code


def test_unknown_values_are_listed_one_way_only(text):
    listed = bool(_UNKNOWN.search(text))
    none = bool(re.search(r"^unknown_prod_values: none\s*$", text, re.MULTILINE))
    assert listed != none


def test_no_unknown_value_is_a_key_of_the_run_config(text, config):
    for name in _UNKNOWN.findall(text):
        assert name not in config.get("env", {}), name
        assert name not in config, name


def test_each_recorded_setting_has_exactly_one_line(text):
    names = [match[0] for match in _RECORDED.findall(text)]
    assert sorted(names) == sorted(RECORDED_NAMES)
    assert len(re.findall(r"^recorded_setting: ", text, re.MULTILINE)) == len(
        RECORDED_NAMES
    )


def test_recorded_run_config_settings_are_in_the_run_config(text, config):
    rows = [row for row in _RECORDED.findall(text) if row[2] == "run_config"]
    assert rows
    for name, value, _tier in rows:
        assert config["env"].get(name) == value, name


def test_recorded_eval_pin_settings_equal_the_eval_pin(text, pin):
    rows = [row for row in _RECORDED.findall(text) if row[2] == "eval_pin"]
    for name, value, _tier in rows:
        if name == "RAG_SUPPORTED_LANGUAGES":
            assert set(pin[name].split(",")) == set(value.split(",")), name
        else:
            assert pin.get(name) == value, name


def test_recorded_not_carried_settings_are_named_as_a_difference(text):
    named = set(_DIFFERS.findall(text)) | set(_UNKNOWN.findall(text))
    for name, _value, tier in _RECORDED.findall(text):
        if tier == "not_carried":
            assert name in named, name


def test_the_release_gate_constant_names_the_registered_config():
    if release_gate.NIGHTLY_RUN_CONFIG is not None:
        assert release_gate.NIGHTLY_RUN_CONFIG.resolve() == RUN_CONFIG.resolve()
