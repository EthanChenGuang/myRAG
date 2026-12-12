"""rag_eval.dense_compare (VEC-06, D-17) on synthetic dense-leg outputs: the four arms of 12-GATES.md written in the shape of
eval/harness/dense-leg-run.mts. Neutral text only."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from rag_eval.dense_compare import (
    JSON_NAME,
    LEGS_FILE,
    LEGS_MANIFEST,
    CompareError,
    assert_private_out,
    main,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
ARMS = ("F-ANN", "H-ANN", "F-EXACT", "H-EXACT")
FILLER = "unrelated filler words for a synthetic chunk"


def _hit(chunk_id: str, similarity: float, *, document: str = "doc.en.md", content: str = FILLER) -> dict:
    return {"chunk_id": chunk_id, "document_id": f"d-{document}", "document_name": document, "content": content, "similarity": similarity, "rank": 0}


def _leg(hits: list[dict], *, ms: float = 2.0, exact: bool = False) -> dict:
    ranked = [{**hit, "rank": rank} for rank, hit in enumerate(hits, start=1)]
    return {"ms": ms, "dense_mode": "exact" if exact else "ann", "hits": ranked}


def write_legs(directory: Path, records: list[dict], *, manifest: dict | None = None) -> Path:
    directory.mkdir(parents=True, exist_ok=True)
    (directory / LEGS_FILE).write_text("".join(json.dumps(record) + "\n" for record in records), encoding="utf-8")
    base = {
        "schema_version": 1,
        "created_at": "2026-01-01T00:00:00.000Z",
        "eval_set_sha256": "a" * 64,
        "tenant_hash": "b" * 12,
        "profile_id": "openai-3-small-1536",
        "limit": 50,
        "arms": [
            {"name": "F-ANN", "storage": "float4", "exact": False},
            {"name": "H-ANN", "storage": "halfvec", "exact": False},
            {"name": "F-EXACT", "storage": "float4", "exact": True},
            {"name": "H-EXACT", "storage": "halfvec", "exact": True},
        ],
        "iterative_scan": "off",
        "exact_scan_cutoff": 100000,
        "access": "off",
        "fixture": True,
        "embedder": "fixture",
        "item_count": len(records),
        "halfvec": {"status": "ready", "float4_rows": 10, "copy_rows": 10, "missing": 0, "orphans": 0, "mismatched_sample": 0, "index_valid": True},
    }
    (directory / LEGS_MANIFEST).write_text(json.dumps({**base, **(manifest or {})}), encoding="utf-8")
    return directory


def cosine_record(item_id: str, deltas: list[float]) -> dict:
    """Every arm returns the same chunks; H-EXACT reports each similarity moved by the given delta."""
    base = [_hit(f"{item_id}-c{index}", 0.9 - 0.01 * index) for index in range(len(deltas))]
    moved = [{**hit, "similarity": hit["similarity"] + delta} for hit, delta in zip(base, deltas, strict=True)]
    return {
        "item_id": item_id,
        "language": "en",
        "arms": {
            "F-ANN": _leg(base),
            "H-ANN": _leg(moved),
            "F-EXACT": _leg(base, exact=True),
            "H-EXACT": _leg(moved, exact=True),
        },
    }


def _out(tmp_path: Path) -> Path:
    return tmp_path / "report"


def test_fixture_cosine_bound_passes_and_reports_the_distribution(tmp_path, capsys):
    legs = write_legs(tmp_path / "legs", [cosine_record("syn-dense-001", [0.001, -0.0015, 0.0005]), cosine_record("syn-dense-002", [0.0, 0.0002])])
    code = main(["--dense-leg-dir", str(legs), "--fixture", "--out", str(_out(tmp_path)), "--allow-committed-out"])
    assert code == 0
    report = json.loads((_out(tmp_path) / JSON_NAME).read_text(encoding="utf-8"))
    cos = report["delta_cos"]
    assert cos["n"] == 5
    assert cos["max_abs"] == pytest.approx(0.0015)
    assert cos["p50_abs"] == pytest.approx(0.0005)
    assert cos["p99_abs"] == pytest.approx(0.0015)
    rules = {rule["id"]: rule for rule in report["rules"]}
    assert rules["G12-FIX-2"]["status"] == "PASS"
    assert "G12-FIX-2: PASS" in capsys.readouterr().out


def test_fixture_cosine_bound_fails_above_0002(tmp_path, capsys):
    legs = write_legs(tmp_path / "legs", [cosine_record("syn-dense-001", [0.0025, 0.0])])
    assert main(["--dense-leg-dir", str(legs), "--fixture", "--out", str(_out(tmp_path)), "--allow-committed-out"]) == 0
    report = json.loads((_out(tmp_path) / JSON_NAME).read_text(encoding="utf-8"))
    assert {rule["id"]: rule["status"] for rule in report["rules"]}["G12-FIX-2"] == "FAIL"
    assert report["verdict"].startswith("fixture: wiring failed (G12-FIX-2")
    assert "G12-FIX-2: FAIL" in capsys.readouterr().out


def test_fixture_cosine_bound_at_exactly_0002_passes(tmp_path):
    legs = write_legs(tmp_path / "legs", [cosine_record("syn-dense-001", [0.002, -0.002])])
    assert main(["--dense-leg-dir", str(legs), "--fixture", "--out", str(_out(tmp_path)), "--allow-committed-out"]) == 0
    report = json.loads((_out(tmp_path) / JSON_NAME).read_text(encoding="utf-8"))
    assert {rule["id"]: rule["status"] for rule in report["rules"]}["G12-FIX-2"] == "PASS"


def test_out_must_be_git_ignored_unless_allowed(tmp_path):
    with pytest.raises(CompareError):
        assert_private_out(REPO_ROOT / "eval" / "config" / "dense", allow_committed=False)
    assert_private_out(REPO_ROOT / "eval" / "out" / "dense", allow_committed=False)
    assert_private_out(REPO_ROOT / "eval" / "config" / "dense", allow_committed=True)
