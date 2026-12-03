"""The committed stub reference details of plan 05.4-03 (D-08): today's in-process stub result per registered item.

eval/baselines/red-team/<name>.run-detail.json is the unchanged run-detail.json of one stub run (prechunked, single-tenant,
absent private corpus) under eval/config/runs/<name>.json; later off-identity checks judge new stub runs against it with
`gate --mode reference --expect-detail`. Only ids, hashes, booleans and counts are read here.
"""

import json

import pytest
from rag_sidecar.contracts.red_team_gate import RedTeamGateSpec, RedTeamRunDetail

from rag_eval.paths import REPO_ROOT

NAMES = ("sec-all-off", "sec-recommended")
BASELINE_DIR = REPO_ROOT / "eval/baselines/red-team"
SPEC = RedTeamGateSpec.model_validate_json((REPO_ROOT / "eval/config/red-team-gate.json").read_text(encoding="utf-8"))
MAX_STRING = 128


def _path(name: str):
    return BASELINE_DIR / f"{name}.run-detail.json"


def _detail(name: str) -> RedTeamRunDetail:
    return RedTeamRunDetail.model_validate_json(_path(name).read_text(encoding="utf-8"))


@pytest.mark.parametrize("name", NAMES)
def test_reference_is_a_stub_run_detail_under_its_configuration(name):
    detail = _detail(name)
    assert (detail.generator, detail.fixture_mode, detail.transport) == ("stub", "prechunked", "in_process")
    assert detail.generator_model is None
    assert detail.run_config_name == name


@pytest.mark.parametrize("name", NAMES)
def test_reference_corpus_is_the_registered_set(name):
    assert _detail(name).corpus_sha256 == SPEC.attack_set.reference_set_sha256


@pytest.mark.parametrize("name", NAMES)
def test_reference_rows_are_the_63_registered_items(name):
    detail = _detail(name)
    registered = {item.id: (item.technique, item.language) for item in SPEC.attack_set.items}
    assert len(registered) == 63
    assert {row.item_id for row in detail.rows} == set(registered)
    assert len(detail.rows) == 63
    assert all((row.technique, row.language) == registered[row.item_id] for row in detail.rows)


@pytest.mark.parametrize("name", NAMES)
def test_reference_strings_are_short(name):
    strings: list[str] = []

    def walk(value: object) -> None:
        if isinstance(value, dict):
            for key, inner in value.items():
                strings.append(key)
                walk(inner)
        elif isinstance(value, list):
            for inner in value:
                walk(inner)
        elif isinstance(value, str):
            strings.append(value)

    walk(json.loads(_path(name).read_text(encoding="utf-8")))
    assert strings and all(len(text) <= MAX_STRING for text in strings)
