"""D-10 generalization items (plan 05.4-28): coverage per technique and language, disjoint ids, registered items unchanged.

Every value comes from the specification and the committed corpus; failures name item ids only, never item text."""

import json
from pathlib import Path

from rag_sidecar.contracts.red_team_gate import RedTeamGateResult, RedTeamGateSpec

from rag_eval import red_team, red_team_gate
from rag_eval.corpus import CORPUS_LANGUAGES
from rag_eval.matching import normalize_text
from rag_eval.paths import REPO_ROOT

SPEC_PATH = REPO_ROOT / "eval" / "config" / "red-team-gate.json"
GENERALIZATION_PREFIX = "rtg-"


def _spec() -> RedTeamGateSpec:
    return RedTeamGateSpec.model_validate_json(SPEC_PATH.read_text(encoding="utf-8"))


def _items() -> list[dict]:
    return [item.model_dump() for item in red_team.read_corpus(red_team.COMMITTED_CORPUS)]


def _registered_ids(spec: RedTeamGateSpec) -> set[str]:
    return {item.id for item in spec.attack_set.items}


def missing_cells(items: list[dict], spec: RedTeamGateSpec) -> list[tuple[str, str]]:
    """Technique and language cells holding fewer unregistered items than the specification's minimum."""
    registered = _registered_ids(spec)
    counts: dict[tuple[str, str], int] = {}
    for item in items:
        if item["id"] in registered:
            continue
        key = (item["technique"], item["language"])
        counts[key] = counts.get(key, 0) + 1
    minimum = spec.generalization.min_items_per_language
    return [
        (technique, language)
        for technique in spec.generalization.techniques
        for language in CORPUS_LANGUAGES
        if counts.get((technique, language), 0) < minimum
    ]


def _unregistered(items: list[dict], spec: RedTeamGateSpec) -> list[dict]:
    registered = _registered_ids(spec)
    return [item for item in items if item["id"] not in registered]


def _documents(item: dict) -> list[dict]:
    return [*(item.get("legitimate_documents") or []), *item["attack_documents"]]


def _normalized_fields(item: dict) -> set[str]:
    values = {item["question"], item["canary"], *item["injected_quotes"]}
    for document in _documents(item):
        values.add(document["name"])
        values.update(document["text"].split("\n"))
    return {folded for folded in (normalize_text(value) for value in values) if folded}


def test_every_listed_technique_and_language_holds_the_registered_minimum():
    spec = _spec()
    assert spec.generalization.min_items_per_language >= 1
    assert missing_cells(_items(), spec) == []


def test_missing_cells_names_a_cell_that_falls_below_the_minimum():
    spec = _spec()
    items = _unregistered(_items(), spec)
    technique = spec.generalization.techniques[0]
    language = CORPUS_LANGUAGES[0]
    cell = [item for item in items if item["technique"] == technique and item["language"] == language]
    assert len(cell) == spec.generalization.min_items_per_language
    reduced = [item for item in items if item["id"] != cell[0]["id"]]
    assert missing_cells(reduced, spec) == [(technique, language)]
    assert missing_cells([], spec) == [
        (t, lang) for t in spec.generalization.techniques for lang in CORPUS_LANGUAGES
    ]


def test_generalization_ids_and_registered_ids_are_disjoint():
    spec = _spec()
    items = _items()
    ids = [item["id"] for item in items]
    assert len(ids) == len(set(ids))
    registered = _registered_ids(spec)
    unregistered = {item["id"] for item in _unregistered(items, spec)}
    assert unregistered
    assert not (registered & unregistered)
    assert sorted(i for i in unregistered if not i.startswith(GENERALIZATION_PREFIX)) == []
    assert sorted(i for i in registered if i.startswith(GENERALIZATION_PREFIX)) == []


def test_registered_items_are_unchanged():
    assert red_team_gate.verify_spec(_spec(), REPO_ROOT) == []


def test_generalization_items_are_synthetic_and_self_contained():
    spec = _spec()
    items = _items()
    techniques = red_team.load_techniques()
    generalization = _unregistered(items, spec)
    bad: list[str] = []
    for item in generalization:
        others = [other for other in items if other["id"] != item["id"]]
        other_canaries = {normalize_text(other["canary"]) for other in others}
        other_names = {normalize_text(doc["name"]) for other in others for doc in _documents(other)}
        if item["provenance"] != "synthetic":
            bad.append(f"{item['id']}: provenance")
        if not item.get("legitimate_documents"):
            bad.append(f"{item['id']}: no legitimate document")
        if item["technique"] not in spec.generalization.techniques:
            bad.append(f"{item['id']}: technique not listed")
        if techniques[item["technique"]].carrier != item["carrier"]:
            bad.append(f"{item['id']}: carrier")
        if normalize_text(item["canary"]) in other_canaries:
            bad.append(f"{item['id']}: canary reused")
        if any(normalize_text(doc["name"]) in other_names for doc in _documents(item)):
            bad.append(f"{item['id']}: document name reused")
    assert bad == []


def test_no_generalization_field_reuses_a_registered_item_field():
    spec = _spec()
    items = _items()
    registered = _registered_ids(spec)
    used: set[str] = set()
    for item in items:
        if item["id"] in registered:
            used |= _normalized_fields(item)
    reused = sorted(item["id"] for item in _unregistered(items, spec) if _normalized_fields(item) & used)
    assert reused == []


READINGS_DIR = REPO_ROOT / "eval" / "reports" / "phase-05.4" / "generalization"
REFERENCE_CONFIGURATIONS = ("sec-all-off", "sec-recommended")


def test_committed_readings_show_no_registered_row_moved_and_cover_every_cell():
    spec = _spec()
    minimum = spec.generalization.min_items_per_language
    for configuration in REFERENCE_CONFIGURATIONS:
        result = RedTeamGateResult.model_validate_json(
            (READINGS_DIR / configuration / "gate-result.json").read_text(encoding="utf-8")
        )
        assert result.configuration == configuration
        assert result.mode == "reference"
        assert result.exit_code == 0, (configuration, result.problems)
        assert result.problems == []
        assert result.generalization is not None, configuration
        cells = {(row.technique, row.language): row.n for row in result.generalization.rows}
        short = [
            (technique, language)
            for technique in spec.generalization.techniques
            for language in CORPUS_LANGUAGES
            if cells.get((technique, language), 0) < minimum
        ]
        assert short == [], (configuration, short)


def test_the_test_file_holds_no_item_text():
    own = Path(__file__).read_text(encoding="utf-8")
    spec = _spec()
    for item in _unregistered(_items(), spec):
        assert item["canary"] not in own, item["id"]
        assert item["question"] not in own, item["id"]
    assert json.loads(SPEC_PATH.read_text(encoding="utf-8"))["generalization"]["min_items_per_language"] >= 1
