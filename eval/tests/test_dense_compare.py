"""rag_eval.dense_compare (VEC-06, D-17) on synthetic dense-leg outputs: the four arms of 12-GATES.md written in the shape of
eval/harness/dense-leg-run.mts. Neutral text only."""

from __future__ import annotations

import hashlib
import json
import math
import sys
from pathlib import Path

import pytest
from rag_sidecar.contracts.eval_run import RagTrace, TraceRefusal
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.report import EvalReport, ItemResult

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_report_runner import _trace

from rag_eval.dense_compare import (
    JSON_NAME,
    LEGS_FILE,
    LEGS_MANIFEST,
    RESAMPLES,
    SEED,
    CompareError,
    LegHit,
    assert_private_out,
    item_metrics,
    main,
    overlap_at,
    overlap_rule,
)
from rag_eval.golden_io import write_golden
from rag_eval.metrics import aggregate
from rag_eval.split import assign_split

REPO_ROOT = Path(__file__).resolve().parents[2]
ARMS = ("F-ANN", "H-ANN", "F-EXACT", "H-EXACT")
FILLER = "unrelated filler words for a synthetic chunk"


def _hit(
    chunk_id: str,
    similarity: float,
    *,
    document: str = "doc.en.md",
    content: str = FILLER,
) -> dict:
    return {
        "chunk_id": chunk_id,
        "document_id": f"d-{document}",
        "document_name": document,
        "content": content,
        "similarity": similarity,
        "rank": 0,
    }


def _leg(hits: list[dict], *, ms: float = 2.0, exact: bool = False) -> dict:
    ranked = [{**hit, "rank": rank} for rank, hit in enumerate(hits, start=1)]
    return {"ms": ms, "dense_mode": "exact" if exact else "ann", "hits": ranked}


def write_legs(
    directory: Path, records: list[dict], *, manifest: dict | None = None
) -> Path:
    directory.mkdir(parents=True, exist_ok=True)
    (directory / LEGS_FILE).write_text(
        "".join(json.dumps(record) + "\n" for record in records), encoding="utf-8"
    )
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
        "halfvec": {
            "status": "ready",
            "float4_rows": 10,
            "copy_rows": 10,
            "missing": 0,
            "orphans": 0,
            "mismatched_sample": 0,
            "index_valid": True,
        },
    }
    (directory / LEGS_MANIFEST).write_text(
        json.dumps({**base, **(manifest or {})}), encoding="utf-8"
    )
    return directory


def cosine_record(item_id: str, deltas: list[float]) -> dict:
    """Every arm returns the same chunks; H-EXACT reports each similarity moved by the given delta."""
    base = [
        _hit(f"{item_id}-c{index}", 0.9 - 0.01 * index) for index in range(len(deltas))
    ]
    moved = [
        {**hit, "similarity": hit["similarity"] + delta}
        for hit, delta in zip(base, deltas, strict=True)
    ]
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
    legs = write_legs(
        tmp_path / "legs",
        [
            cosine_record("syn-dense-001", [0.001, -0.0015, 0.0005]),
            cosine_record("syn-dense-002", [0.0, 0.0002]),
        ],
    )
    code = main(
        [
            "--dense-leg-dir",
            str(legs),
            "--fixture",
            "--out",
            str(_out(tmp_path)),
            "--allow-committed-out",
        ]
    )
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
    legs = write_legs(
        tmp_path / "legs", [cosine_record("syn-dense-001", [0.0025, 0.0])]
    )
    assert (
        main(
            [
                "--dense-leg-dir",
                str(legs),
                "--fixture",
                "--out",
                str(_out(tmp_path)),
                "--allow-committed-out",
            ]
        )
        == 0
    )
    report = json.loads((_out(tmp_path) / JSON_NAME).read_text(encoding="utf-8"))
    assert {rule["id"]: rule["status"] for rule in report["rules"]}[
        "G12-FIX-2"
    ] == "FAIL"
    assert report["verdict"].startswith("fixture: wiring failed (G12-FIX-2")
    assert "G12-FIX-2: FAIL" in capsys.readouterr().out


def test_fixture_cosine_bound_at_exactly_0002_passes(tmp_path):
    legs = write_legs(
        tmp_path / "legs", [cosine_record("syn-dense-001", [0.002, -0.002])]
    )
    assert (
        main(
            [
                "--dense-leg-dir",
                str(legs),
                "--fixture",
                "--out",
                str(_out(tmp_path)),
                "--allow-committed-out",
            ]
        )
        == 0
    )
    report = json.loads((_out(tmp_path) / JSON_NAME).read_text(encoding="utf-8"))
    assert {rule["id"]: rule["status"] for rule in report["rules"]}[
        "G12-FIX-2"
    ] == "PASS"


def test_out_must_be_git_ignored_unless_allowed(tmp_path):
    with pytest.raises(CompareError):
        assert_private_out(
            REPO_ROOT / "eval" / "config" / "dense", allow_committed=False
        )
    assert_private_out(REPO_ROOT / "eval" / "out" / "dense", allow_committed=False)
    assert_private_out(REPO_ROOT / "eval" / "config" / "dense", allow_committed=True)


# ---------- metrics, overlap, paired intervals, eval-route rules and verdict words

QUOTE = "the plain sample line states a first neutral fact"
QUOTE_B = "a second neutral sample states another plain fact"
GOLD_DOC = "doc.en.md"
SECRET_TENANT = "s:default"


def _dev_ids(count: int, prefix: str = "en-general") -> list[str]:
    ids: list[str] = []
    number = 1
    while len(ids) < count:
        candidate = f"{prefix}-{number:03d}"
        if assign_split(candidate) == "dev":
            ids.append(candidate)
        number += 1
    return ids


def _golden_item(
    item_id: str, *, answerable: bool = True, quotes: tuple[str, ...] = (QUOTE,)
) -> GoldenItem:
    return GoldenItem(
        id=item_id,
        question=f"synthetic dense question {item_id}",
        language="en",
        category="general" if answerable else "no_answer",
        answerable=answerable,
        expected_answer="answer" if answerable else None,
        gold_evidence=[
            {"document": GOLD_DOC, "section": "s", "quote": quote} for quote in quotes
        ]
        if answerable
        else [],
        review_status="approved",
        provenance="synthetic_fixture",
        split="dev",
    )


def _ranked(
    gold_at: int | None, *, total: int = 20, content: str = QUOTE
) -> list[LegHit]:
    hits = []
    for rank in range(1, total + 1):
        gold = rank == gold_at
        hits.append(
            LegHit(
                rank=rank,
                chunk_id=f"c{rank}",
                document_id="d1",
                document_name=GOLD_DOC if gold else "other.en.md",
                content=f"prefix {content} suffix" if gold else FILLER,
                similarity=0.9 - rank * 0.001,
            )
        )
    return hits


def test_item_metrics_match_hand_computed_values():
    item = _golden_item("en-general-001")
    at3 = item_metrics(_ranked(3), item)
    assert (
        at3["recall_at_5"] == 1.0
        and at3["recall_at_10"] == 1.0
        and at3["recall_at_20"] == 1.0
    )
    assert at3["mrr_at_10"] == pytest.approx(1 / 3)
    assert at3["ndcg_at_10"] == pytest.approx(1 / math.log2(4))
    at11 = item_metrics(_ranked(11), item)
    assert (at11["recall_at_5"], at11["recall_at_10"], at11["recall_at_20"]) == (
        0.0,
        0.0,
        1.0,
    )
    assert at11["mrr_at_10"] == 0.0
    assert at11["ndcg_at_10"] == 0.0
    none = item_metrics(_ranked(None), item)
    assert none == {
        "recall_at_5": 0.0,
        "recall_at_10": 0.0,
        "recall_at_20": 0.0,
        "mrr_at_10": 0.0,
        "ndcg_at_10": 0.0,
    }


def test_two_gold_spans_matched_by_one_chunk_count_once_in_ndcg():
    item = _golden_item("en-general-002", quotes=(QUOTE, QUOTE_B))
    hits = _ranked(2, content=f"{QUOTE} and {QUOTE_B}")
    scores = item_metrics(hits, item)
    assert scores["recall_at_5"] == 1.0
    assert scores["mrr_at_10"] == pytest.approx(0.5)
    assert scores["ndcg_at_10"] == pytest.approx(
        (1 / math.log2(3)) / (1 + 1 / math.log2(3))
    )


def test_overlap_at_k_and_the_overlap_margin_rule():
    reference = [f"c{i}" for i in range(1, 51)]
    arm = (
        [f"c{i}" for i in range(1, 9)] + ["x1", "x2"] + [f"c{i}" for i in range(11, 51)]
    )
    assert overlap_at(arm, reference, 10) == pytest.approx(0.8)
    assert overlap_at(arm, reference, 50) == pytest.approx(48 / 50)
    base = {
        "F-ANN": {"overlap_at_10": 0.95, "overlap_at_50": 0.95},
        "H-EXACT": {"overlap_at_10": 1.0, "overlap_at_50": 1.0},
    }
    failing = overlap_rule(
        {**base, "H-ANN": {"overlap_at_10": 0.939, "overlap_at_50": 0.95}}
    )
    passing = overlap_rule(
        {**base, "H-ANN": {"overlap_at_10": 0.94, "overlap_at_50": 0.94}}
    )
    assert failing.id == "G12-SITE-2" and failing.status == "FAIL"
    assert passing.status == "PASS"


def _site_records(
    ids: list[str],
    *,
    h_gold_at: dict[str, int | None] | None = None,
    unanswerable: tuple[str, ...] = (),
) -> list[dict]:
    records = []
    for item_id in ids:
        base_hits = [
            _hit(
                f"{item_id}-c{rank}",
                0.9 - rank * 0.001,
                document=GOLD_DOC if rank == 1 else "other.en.md",
                content=f"{QUOTE}" if rank == 1 else FILLER,
            )
            for rank in range(1, 51)
        ]
        h_hits = base_hits
        if h_gold_at and item_id in h_gold_at:
            moved = [hit for hit in base_hits[1:]]
            position = h_gold_at[item_id]
            if position is not None:
                moved.insert(position - 1, base_hits[0])
            h_hits = moved[:50]
        records.append(
            {
                "item_id": item_id,
                "language": "en",
                "arms": {
                    "F-ANN": _leg(base_hits),
                    "H-ANN": _leg(h_hits),
                    "F-EXACT": _leg(base_hits, exact=True),
                    "H-EXACT": _leg(
                        [
                            {**hit, "similarity": hit["similarity"] + 0.00001}
                            for hit in base_hits
                        ],
                        exact=True,
                    ),
                },
            }
        )
    return records


def _write_site(
    tmp_path: Path, ids: list[str], *, unanswerable: tuple[str, ...] = (), **kwargs
) -> tuple[Path, Path]:
    golden_path = tmp_path / "golden.jsonl"
    write_golden(
        golden_path,
        [
            _golden_item(item_id, answerable=item_id not in unanswerable)
            for item_id in ids
        ],
    )
    digest = hashlib.sha256(golden_path.read_bytes()).hexdigest()
    legs = write_legs(
        tmp_path / "legs",
        _site_records(ids, **kwargs),
        manifest={"fixture": False, "embedder": "app", "eval_set_sha256": digest},
    )
    return legs, golden_path


def _item_result(
    item_id: str, *, refused: bool = False, hit: bool = True
) -> ItemResult:
    return ItemResult(
        item_id=item_id,
        language="en",
        category="general",
        split="dev",
        provenance="synthetic_fixture",
        answerable=True,
        refused=refused,
        span_count=1,
        spans_hit_at_5=1 if hit else 0,
        spans_hit_at_10=1 if hit else 0,
        first_hit_rank=1 if hit else None,
    )


def _eval_report(items: list[ItemResult], run_id: str) -> EvalReport:
    agg = aggregate(items, gate_split="dev")
    return EvalReport.model_validate(
        {
            "run_id": run_id,
            "tier": "smoke",
            "run_config_hash": "r" * 64,
            "corpus_sha256": "c" * 64,
            "golden_sha256": "a" * 64,
            "golden_filter": {"review_statuses": ["approved"], "gate_split": "dev"},
            "embedder_id": "fixture-embedder",
            "embedder_version": 3,
            "deployment_mode": "single-tenant",
            "request_options": {},
            "k_values": [5, 10],
            "overall": agg["overall"],
            "by_language": agg["by_language"],
            "by_category": agg["by_category"],
            "by_language_category": agg["by_language_category"],
            "by_language_pair": agg["by_language_pair"],
            "by_doc_type": agg["by_doc_type"],
            "by_split": agg["by_split"],
            "items": items,
        }
    )


def _write_eval_run(
    directory: Path,
    ids: list[str],
    *,
    refused: set[str] = frozenset(),
    misses: set[str] = frozenset(),
    refusal: dict[str, tuple[float, float]] | None = None,
) -> Path:
    directory.mkdir(parents=True, exist_ok=True)
    items = [
        _item_result(item_id, refused=item_id in refused, hit=item_id not in misses)
        for item_id in ids
    ]
    (directory / "report.json").write_text(
        _eval_report(items, directory.name).model_dump_json(), encoding="utf-8"
    )
    lines = []
    for item_id in ids:
        trace: RagTrace = _trace(
            item_id, [(GOLD_DOC, QUOTE)], refused=item_id in refused
        )
        if refusal and item_id in refusal:
            top, threshold = refusal[item_id]
            decision = "refuse" if item_id in refused else "answer"
            trace = trace.model_copy(
                update={
                    "refusal": TraceRefusal(
                        decision=decision,
                        basis="similarity_floor",
                        reason="r",
                        top_score=top,
                        threshold=threshold,
                    )
                }
            )
        lines.append(trace.model_dump_json())
    (directory / "traces.jsonl").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return directory


def _site_main(tmp_path: Path, legs: Path, golden: Path, *extra: str) -> dict:
    out = tmp_path / "report"
    code = main(
        [
            "--dense-leg-dir",
            str(legs),
            "--golden",
            str(golden),
            "--site",
            "medical",
            "--out",
            str(out),
            "--allow-committed-out",
            *extra,
        ]
    )
    assert code == 0
    return json.loads((out / JSON_NAME).read_text(encoding="utf-8"))


def test_site_reading_equivalent_with_registered_parameters_and_no_text(tmp_path):
    ids = _dev_ids(40)
    legs, golden = _write_site(tmp_path, ids)
    f4 = _write_eval_run(tmp_path / "float4", ids)
    hv = _write_eval_run(tmp_path / "halfvec", ids)
    report = _site_main(tmp_path, legs, golden, "--eval-reports", str(f4), str(hv))
    assert report["seed"] == SEED == 20261128
    assert report["resamples"] == RESAMPLES == 10000
    assert report["registered"]["band"] == 0.02
    statuses = {rule["id"]: rule["status"] for rule in report["rules"]}
    assert statuses == {f"G12-SITE-{n}": "PASS" for n in range(6)}
    assert report["verdict"] == "site medical: halfvec equivalent"
    assert report["metrics"]["F-ANN"]["recall_at_5"] == 1.0
    assert report["paired"]["recall_at_5"]["n"] == 40
    text = (tmp_path / "report" / JSON_NAME).read_text(encoding="utf-8") + (
        tmp_path / "report" / "dense-compare.md"
    ).read_text(encoding="utf-8")
    for forbidden in (QUOTE, FILLER, "synthetic dense question", SECRET_TENANT):
        assert forbidden not in text


def test_site_reading_paired_interval_below_the_band_is_not_equivalent(tmp_path):
    ids = _dev_ids(40)
    legs, golden = _write_site(
        tmp_path, ids, h_gold_at={item_id: None for item_id in ids[:10]}
    )
    f4 = _write_eval_run(tmp_path / "float4", ids)
    hv = _write_eval_run(tmp_path / "halfvec", ids)
    report = _site_main(tmp_path, legs, golden, "--eval-reports", str(f4), str(hv))
    assert {rule["id"]: rule["status"] for rule in report["rules"]}[
        "G12-SITE-1"
    ] == "FAIL"
    assert report["verdict"].startswith(
        "site medical: halfvec not equivalent (G12-SITE-1"
    )


def test_site_reading_below_30_answerable_items_is_not_read(tmp_path):
    ids = _dev_ids(32)
    legs, golden = _write_site(tmp_path, ids, unanswerable=tuple(ids[:3]))
    f4 = _write_eval_run(tmp_path / "float4", ids)
    hv = _write_eval_run(tmp_path / "halfvec", ids)
    report = _site_main(tmp_path, legs, golden, "--eval-reports", str(f4), str(hv))
    assert report["verdict"] == "site medical: halfvec not read (golden set too small)"
    assert {rule["id"]: rule["status"] for rule in report["rules"]}[
        "G12-SITE-0"
    ] == "FAIL"


def test_site_reading_without_eval_reports_is_not_read(tmp_path):
    ids = _dev_ids(40)
    legs, golden = _write_site(tmp_path, ids)
    report = _site_main(tmp_path, legs, golden)
    statuses = {rule["id"]: rule["status"] for rule in report["rules"]}
    assert statuses["G12-SITE-4"] == "NOT_READ" and statuses["G12-SITE-5"] == "NOT_READ"
    assert (
        report["verdict"] == "site medical: halfvec not read (eval-route runs missing)"
    )


def test_site_reading_of_a_tenant_not_ready_is_not_read(tmp_path):
    ids = _dev_ids(40)
    golden_path = tmp_path / "golden.jsonl"
    write_golden(golden_path, [_golden_item(item_id) for item_id in ids])
    digest = hashlib.sha256(golden_path.read_bytes()).hexdigest()
    halfvec = {
        "status": "ready",
        "float4_rows": 10,
        "copy_rows": 9,
        "missing": 1,
        "orphans": 0,
        "mismatched_sample": 0,
        "index_valid": True,
    }
    legs = write_legs(
        tmp_path / "legs",
        _site_records(ids),
        manifest={"fixture": False, "eval_set_sha256": digest, "halfvec": halfvec},
    )
    f4 = _write_eval_run(tmp_path / "float4", ids)
    hv = _write_eval_run(tmp_path / "halfvec", ids)
    report = _site_main(tmp_path, legs, golden_path, "--eval-reports", str(f4), str(hv))
    assert report["verdict"] == "site medical: halfvec not read (tenant not ready)"


def _refusal_case(tmp_path: Path, flips: dict[str, tuple[float, float]]) -> dict:
    ids = _dev_ids(100)
    legs, golden = _write_site(tmp_path, ids)
    f4 = _write_eval_run(tmp_path / "float4", ids, refusal=flips)
    hv = _write_eval_run(tmp_path / "halfvec", ids, refused=set(flips), refusal=flips)
    report = _site_main(tmp_path, legs, golden, "--eval-reports", str(f4), str(hv))
    return {rule["id"]: rule for rule in report["rules"]}["G12-SITE-4"]


def test_refusal_agreement_passes_at_99_percent_with_flips_at_the_floor(tmp_path):
    ids = _dev_ids(100)
    rule = _refusal_case(tmp_path, {ids[0]: (0.6495, 0.65)})
    assert rule["status"] == "PASS"
    assert rule["measures"]["agreement"] == pytest.approx(0.99)


def test_refusal_agreement_fails_below_99_percent(tmp_path):
    ids = _dev_ids(100)
    rule = _refusal_case(tmp_path, {ids[0]: (0.6495, 0.65), ids[1]: (0.6501, 0.65)})
    assert rule["status"] == "FAIL"


def test_refusal_agreement_fails_when_a_flip_is_away_from_its_floor(tmp_path):
    ids = _dev_ids(100)
    rule = _refusal_case(tmp_path, {ids[0]: (0.62, 0.65)})
    assert rule["status"] == "FAIL"
    assert ids[0] in " ".join(rule["detail"])


def test_contract_gate_rule_reports_the_gate_result(tmp_path):
    ids = _dev_ids(40)
    legs, golden = _write_site(tmp_path, ids)
    f4 = _write_eval_run(tmp_path / "float4", ids)
    hv = _write_eval_run(tmp_path / "halfvec", ids, misses=set(ids[:12]))
    report = _site_main(tmp_path, legs, golden, "--eval-reports", str(f4), str(hv))
    rule = {rule["id"]: rule for rule in report["rules"]}["G12-SITE-5"]
    assert rule["status"] == "FAIL"
    assert any("overall:recall_at_5" in line for line in rule["detail"])


def test_fixture_verdict_needs_every_gating_rule(tmp_path):
    legs = write_legs(tmp_path / "legs", [cosine_record("syn-dense-001", [0.0001])])
    out = tmp_path / "report"
    assert (
        main(
            [
                "--dense-leg-dir",
                str(legs),
                "--fixture",
                "--out",
                str(out),
                "--allow-committed-out",
            ]
        )
        == 0
    )
    partial = json.loads((out / JSON_NAME).read_text(encoding="utf-8"))
    assert partial["verdict"].startswith("fixture: wiring failed (not read: G12-OFF-1")
    others = {
        rule: "PASS"
        for rule in [
            *(f"G12-OFF-{n}" for n in range(1, 7)),
            "G12-FIX-1",
            "G12-FIX-3",
            "G12-FIX-4",
            "G12-FIX-5",
            *(f"G12-X-{n}" for n in range(1, 6)),
        ]
    }
    results = tmp_path / "rules.json"
    results.write_text(json.dumps(others), encoding="utf-8")
    assert (
        main(
            [
                "--dense-leg-dir",
                str(legs),
                "--fixture",
                "--rule-results",
                str(results),
                "--out",
                str(out),
                "--allow-committed-out",
            ]
        )
        == 0
    )
    assert (
        json.loads((out / JSON_NAME).read_text(encoding="utf-8"))["verdict"]
        == "fixture: wiring proven"
    )
    results.write_text(json.dumps({**others, "G12-X-3": "FAIL"}), encoding="utf-8")
    assert (
        main(
            [
                "--dense-leg-dir",
                str(legs),
                "--fixture",
                "--rule-results",
                str(results),
                "--out",
                str(out),
                "--allow-committed-out",
            ]
        )
        == 0
    )
    assert (
        json.loads((out / JSON_NAME).read_text(encoding="utf-8"))["verdict"]
        == "fixture: wiring failed (G12-X-3)"
    )


def test_a_fixture_leg_run_is_never_read_as_a_site(tmp_path):
    ids = _dev_ids(40)
    golden_path = tmp_path / "golden.jsonl"
    write_golden(golden_path, [_golden_item(item_id) for item_id in ids])
    digest = hashlib.sha256(golden_path.read_bytes()).hexdigest()
    legs = write_legs(
        tmp_path / "legs",
        _site_records(ids),
        manifest={"fixture": True, "eval_set_sha256": digest},
    )
    code = main(
        [
            "--dense-leg-dir",
            str(legs),
            "--golden",
            str(golden_path),
            "--site",
            "medical",
            "--out",
            str(tmp_path / "r"),
            "--allow-committed-out",
        ]
    )
    assert code == 2
