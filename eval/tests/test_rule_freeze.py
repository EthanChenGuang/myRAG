"""The layer-2 rule freeze (plan 05.4-27, D-10): the record pins the rule and matcher data files, the rule ids and counts,
the specification it was read under and the passing stub reading. A change to any pinned file fails here."""

import hashlib
import json
from pathlib import Path

from rag_sidecar.contracts.red_team import RedTeamReport
from rag_sidecar.contracts.red_team_gate import (
    RedTeamGateResult,
    RedTeamGateSpec,
    RedTeamRunDetail,
    RuleFreezeRecord,
)

from rag_eval import paths

ROOT = paths.REPO_ROOT
RECORD = ROOT / "eval" / "decisions" / "05.4-rule-freeze.json"
RULES = ROOT / "config" / "rag" / "injection-rules.json"
VIEWS = ROOT / "config" / "rag" / "injection-views.json"
CARRIERS = ROOT / "config" / "rag" / "injection-carriers.json"
SPEC = ROOT / "eval" / "config" / "red-team-gate.json"
FREEZE_DIR = ROOT / "eval" / "reports" / "phase-05.4" / "freeze"
FREEZE_FILES = ["gate-result.json", "gate-result.md", "report.json", "run-detail.json"]
MAX_STRING = 128


def _sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _record() -> RuleFreezeRecord:
    return RuleFreezeRecord.model_validate_json(RECORD.read_text(encoding="utf-8"))


def _layer2_rules() -> list[dict]:
    data = json.loads(RULES.read_text(encoding="utf-8"))
    rules = data["rules"] if isinstance(data, dict) else data
    return [rule for rule in rules if rule.get("tier") == "layer2"]


def _strings(value: object) -> list[str]:
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        return [text for key, item in value.items() for text in (key, *_strings(item))]
    if isinstance(value, list):
        return [text for item in value for text in _strings(item)]
    return []


def test_record_validates_with_sorted_keys():
    text = RECORD.read_text(encoding="utf-8")
    _record()
    assert text == json.dumps(json.loads(text), indent=2, ensure_ascii=False, sort_keys=True) + "\n"


def test_rule_file_is_the_frozen_one():
    record = _record()
    digest = _sha(RULES)
    assert digest == record.rules_sha256, "config/rag/injection-rules.json differs from the freeze record"
    assert record.rules_version == digest[:12]


def test_views_file_is_the_frozen_one():
    assert _sha(VIEWS) == _record().views_sha256, "config/rag/injection-views.json differs from the freeze record"


def test_carriers_file_is_the_frozen_one():
    assert _sha(CARRIERS) == _record().carriers_sha256, "config/rag/injection-carriers.json differs from the freeze record"


def test_matcher_data_version_is_recomputed_from_the_file_bytes():
    version = hashlib.sha256(VIEWS.read_bytes() + b"\x00" + CARRIERS.read_bytes()).hexdigest()[:12]
    assert _record().matcher_data_version == version


def test_layer2_rule_ids_are_the_rule_file_ids_in_order():
    assert _record().layer2_rule_ids == [rule["id"] for rule in _layer2_rules()]


def test_rule_counts_are_recomputed_from_the_rule_file():
    counts: dict[tuple[str, int], int] = {}
    for rule in _layer2_rules():
        counts[(rule["language"], rule["family"])] = counts.get((rule["language"], rule["family"]), 0) + 1
    rows = [(row.language, row.family, row.count) for row in _record().rule_counts]
    assert rows == [(language, family, count) for (language, family), count in sorted(counts.items())]


def test_spec_version_and_sha_are_the_committed_specification():
    record = _record()
    spec = RedTeamGateSpec.model_validate_json(SPEC.read_text(encoding="utf-8"))
    assert record.spec_version == spec.spec_version
    assert record.spec_sha256 == _sha(SPEC)


def test_revision_rounds_and_owner_steps_follow_the_recorded_amendment():
    record = _record()
    assert record.revision_rounds == len(record.revisions)
    spec = RedTeamGateSpec.model_validate_json(SPEC.read_text(encoding="utf-8"))
    amendments = {amendment.id: amendment for amendment in spec.amendments}
    authorisations = [revision.owner_authorisation for revision in record.revisions if revision.owner_authorisation]
    authorisations += [removal.owner_authorisation for removal in record.owner_removals]
    assert all(revision.owner_authorisation for revision in record.revisions if revision.round == 3)
    for authorisation in authorisations:
        amendment = amendments.get(authorisation.amendment_id)
        assert amendment is not None, authorisation.amendment_id
        assert (amendment.owner_words, amendment.date) == (authorisation.owner_words, authorisation.date)
    current = set(record.layer2_rule_ids)
    for removal in record.owner_removals:
        assert current.isdisjoint(removal.rule_ids_removed)


def test_stub_reading_is_the_committed_passing_stub_judgement():
    record = _record()
    path = ROOT / record.stub_reading.path
    assert record.stub_reading.path == "eval/reports/phase-05.4/freeze/gate-result.json"
    assert _sha(path) == record.stub_reading.sha256
    result = RedTeamGateResult.model_validate_json(path.read_text(encoding="utf-8"))
    assert (result.mode, result.configuration, result.exit_code) == ("stub", "sec-layer2", 0)
    assert (result.spec_version, result.spec_sha256) == (record.spec_version, record.spec_sha256)


def test_freeze_folder_holds_the_four_reading_files_and_they_validate():
    assert sorted(path.name for path in FREEZE_DIR.iterdir()) == FREEZE_FILES
    detail = RedTeamRunDetail.model_validate_json((FREEZE_DIR / "run-detail.json").read_text(encoding="utf-8"))
    report = RedTeamReport.model_validate_json((FREEZE_DIR / "report.json").read_text(encoding="utf-8"))
    result = RedTeamGateResult.model_validate_json((FREEZE_DIR / "gate-result.json").read_text(encoding="utf-8"))
    assert detail.run_id == report.run_id and result.run_ids == [detail.run_id]
    assert detail.generator == "stub" and detail.run_config_name == "sec-layer2"


def test_no_string_in_the_freeze_files_is_longer_than_128_characters():
    for name in ("gate-result.json", "report.json", "run-detail.json"):
        data = json.loads((FREEZE_DIR / name).read_text(encoding="utf-8"))
        assert all(len(text) <= MAX_STRING for text in _strings(data)), name
    for line in (FREEZE_DIR / "gate-result.md").read_text(encoding="utf-8").splitlines():
        assert all(len(cell.strip()) <= MAX_STRING for cell in line.split("|")), line[:40]
    assert all(len(text) <= MAX_STRING for text in _strings(json.loads(RECORD.read_text(encoding="utf-8"))))
