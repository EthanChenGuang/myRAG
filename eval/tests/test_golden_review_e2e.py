"""End-to-end fixture review (plan 08.1-25 task 1): `run --fixture <private dir>` through every layer, no network call."""

import json
from collections import Counter
from pathlib import Path

import pytest
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.golden_review import (
    GoldenReviewConfig,
    ReviewLedgerEntry,
    ReviewReport,
)

from rag_eval.golden_review import cli
from rag_eval.golden_review import config as review_config
from rag_eval.golden_review import fixture as review_fixture
from rag_eval.paths import REPO_ROOT

FIXTURE_DIR = REPO_ROOT / "eval" / "tests" / "fixtures" / "golden_review"


def _snapshot(root: Path) -> dict[str, bytes]:
    return {path.relative_to(root).as_posix(): path.read_bytes() for path in sorted(root.rglob("*")) if path.is_file()}


def _ledger(run_dir: Path) -> list[ReviewLedgerEntry]:
    return [
        ReviewLedgerEntry.model_validate_json(line)
        for line in (run_dir / "ledger.jsonl").read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]


def _lines(path: Path) -> dict[str, bytes]:
    out: dict[str, bytes] = {}
    for line in path.read_bytes().split(b"\n"):
        if line.strip():
            out[json.loads(line)["id"]] = line
    return out


def test_fixture_run_reviews_six_items_end_to_end(private_runs_root):
    run_dir = private_runs_root / "review" / "fixture-run"
    assert cli.main(["run", "--fixture", str(run_dir)]) == 0

    statuses = Counter(entry.status for entry in _ledger(run_dir))
    assert statuses["kept_consensus"] == 2
    assert statuses["dropped_consensus"] == 1
    assert statuses["kept_owner"] == 1
    assert statuses["kept_fixed"] + statuses["dropped_fix_failed"] == 1
    assert statuses["mechanical_drop"] == 1
    assert sum(statuses.values()) == 6

    source = _lines(run_dir / "source.jsonl")
    reviewed = _lines(run_dir / "reviewed.jsonl")
    by_id = {entry.item_id: entry for entry in _ledger(run_dir)}
    kept = {item_id for item_id, entry in by_id.items() if entry.status.startswith("kept_")}
    assert set(reviewed) == kept
    for item_id, line in reviewed.items():
        original = json.loads(source[item_id])
        written = json.loads(line)
        assert written["provenance"] == original["provenance"]
        assert written["review_status"] == original["review_status"]
        if by_id[item_id].status in ("kept_consensus", "kept_owner"):
            assert line == source[item_id]
        if by_id[item_id].status == "kept_fixed":
            original = GoldenItem.model_validate(original).model_dump(mode="json")
            written = GoldenItem.model_validate(written).model_dump(mode="json")
            changed = {key for key in set(original) | set(written) if original.get(key) != written.get(key)}
            assert changed == {"gold_evidence"}
            assert by_id[item_id].correction_kind == "evidence_add"
            assert by_id[item_id].correction_pools == ["pool-a", "pool-b"]

    report = ReviewReport.model_validate_json((run_dir / "report.json").read_bytes())
    assert report.counts.kept_consensus == 2
    assert report.counts.mechanical_drop == 1


def test_fixture_run_twice_sends_no_second_call_and_writes_the_same_files(private_runs_root):
    run_dir = private_runs_root / "review" / "fixture-twice"
    first = review_fixture.run_fixture(run_dir)
    assert first.exit_code == 0
    assert first.judge_calls > 0
    before = _snapshot(run_dir)
    second = review_fixture.run_fixture(run_dir)
    assert second.exit_code == 0
    assert second.judge_calls == 0
    assert _snapshot(run_dir) == before


def test_non_private_output_is_refused_with_exit_6_before_anything_is_written(private_runs_root):
    outside = private_runs_root.parent.parent / "tracked-review"
    assert cli.main(["run", "--fixture", str(outside)]) == 6
    assert not outside.exists()


def test_prompt_hash_difference_is_exit_5(private_runs_root, tmp_path):
    config = json.loads((FIXTURE_DIR / "config.json").read_text(encoding="utf-8"))
    config["prompts"]["rubric_sha256"] = "0" * 64
    path = tmp_path / "config.json"
    path.write_text(json.dumps(config), encoding="utf-8")
    run_dir = private_runs_root / "review" / "fixture-prompt"
    assert cli.main(["run", "--fixture", str(run_dir), "--config", str(path)]) == 5
    assert not run_dir.exists()


@pytest.mark.parametrize("rel", ["eval/config/golden-review.json", "eval/tests/fixtures/golden_review/config.json"])
def test_committed_configs_validate_and_pin_the_prompt_files(rel):
    config = GoldenReviewConfig.model_validate_json((REPO_ROOT / rel).read_bytes())
    assert review_config.prompt_mismatches(config) == []


def test_repository_default_config_cannot_send():
    config = GoldenReviewConfig.model_validate_json((REPO_ROOT / "eval/config/golden-review.json").read_bytes())
    assert len(config.judges) == 3
    for judge in config.judges:
        assert judge.budget_usd == 0
        assert judge.price.input_usd_per_mtok is None and judge.price.output_usd_per_mtok is None
    assert config.translator.budget_usd == 0
