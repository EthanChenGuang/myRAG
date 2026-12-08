"""Synthetic run directories for the follow-up gate tests (plan 06.2-64): neutral text, plus marker strings only."""

from __future__ import annotations

import datetime as dt
import json
from dataclasses import dataclass, field
from pathlib import Path

from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.golden_lifecycle import (
    GoldenSetChangelogEntry,
    GoldenSetManifestItem,
)

from rag_eval.followup_gate import registered_followup_ids
from rag_eval.golden_io import golden_sha256, item_sha256
from rag_eval.golden_set import _seal
from rag_eval.paths import REPO_ROOT
from rag_eval.split import assign_split

SPEC = REPO_ROOT / "eval" / "config" / "q62-followup-gate.json"
ARMS = ("condense-ok", "skip-off", "skip-on", "inert")
SWITCH_ON = ("skip-on", "inert")
SCENARIO_ARMS = ("skip-off", "skip-on")
MARKERS = ("markerquestiontext", "markerconversationtext", "markerchunktext", "markerplantext", "markeranswertext")
OTHER_MAIN = ("en-general-901", "en-general-902", "en-general-903")
MAIN_UNANSWERABLE = ("en-no-answer-901",)


@dataclass
class Out:
    refused: bool
    fallback: bool = False
    candidates: list[str] = field(default_factory=lambda: ["c1", "c2", "c3"])
    kept: list[str] | None = None
    config_hash: str | None = "h"
    row: dict = field(default_factory=dict)


@dataclass
class Tree:
    root: Path
    spec: dict
    golden: dict[str, list[dict]]
    outs: dict[tuple[str, str, str], Out]
    g5: list[dict | None]
    vitest: dict | None
    parity: dict | None
    drop_runs: set[tuple[str, str]] = field(default_factory=set)
    drop_files: set[tuple[str, str, str]] = field(default_factory=set)
    config_names: dict[str, str] = field(default_factory=dict)
    golden_sha_override: dict[tuple[str, str], str] = field(default_factory=dict)
    drop_items: set[tuple[str, str, str]] = field(default_factory=set)

    def item(self, population: str, item_id: str) -> dict:
        return next(item for item in self.golden[population] if item["id"] == item_id)

    def set(self, arm: str, population: str, item_id: str, **changes) -> None:
        out = self.outs[(arm, population, item_id)]
        for key, value in changes.items():
            setattr(out, key, value)

    def slice_a(self) -> list[str]:
        return list(self.spec["slice_a_premeasured"])

    def gated_slice_a(self) -> list[str]:
        return [item_id for item_id in self.slice_a() if self.item("main", item_id)["split"] == "dev"]


@dataclass(frozen=True)
class Paths:
    spec: Path
    reports: Path
    parity: list[Path]
    tests: Path
    phase8: Path
    out: Path
    decision: Path
    table: Path


def _language(item_id: str) -> str:
    return item_id.split("-")[0] if item_id.split("-")[0] in ("en", "zh", "it") else item_id.split("-")[1]


def _golden_item(item_id: str, *, answerable: bool, conversation: bool, split: str, language: str, tags: list[str], pending: bool) -> dict:
    payload: dict = {
        "id": item_id,
        "question": f"markerquestiontext {item_id}",
        "language": language,
        "category": ("multi_turn" if conversation else "general") if answerable else "no_answer",
        "answerable": answerable,
        "expected_answer": "markeranswertext seven" if answerable else None,
        "gold_evidence": [{"document": "neutral.en.md", "section": "s", "quote": "markerchunktext seven"}] if answerable else [],
        "conversation": (
            [{"role": "user", "content": "markerconversationtext first"}, {"role": "assistant", "content": "markerconversationtext reply"}]
            if conversation
            else []
        ),
        "review_status": "approved",
        "provenance": "synthetic_fixture",
        "split": split,
        "tags": tags,
    }
    if pending:
        payload["native_review"] = {"origin": "llm_drafted", "status": "pending"}
    GoldenItem.model_validate(payload)
    return payload


def default_tree(root: Path, *, gated_a: int = 12) -> Tree:
    """All valid and every gate passing: G1 rates 0.5 then 0.25 on `gated_a` gated slice A items, no false answer anywhere."""
    spec = json.loads(SPEC.read_text(encoding="utf-8"))
    near, far = spec["tags"]["near_topic"], spec["tags"]["far_topic"]
    main: list[dict] = []
    for index, item_id in enumerate(spec["slice_a_premeasured"]):
        main.append(
            _golden_item(item_id, answerable=True, conversation=True, split="dev" if index < gated_a else "test", language=_language(item_id), tags=[], pending=False)
        )
    for item_id in OTHER_MAIN:
        main.append(_golden_item(item_id, answerable=True, conversation=False, split="dev", language="en", tags=[], pending=False))
    for item_id in MAIN_UNANSWERABLE:
        main.append(_golden_item(item_id, answerable=False, conversation=False, split="dev", language="en", tags=[], pending=False))
    followup = []
    for item_id in registered_followup_ids(REPO_ROOT / spec["registration"]):
        language = item_id.split("-")[1]
        tag = near if "-near-" in item_id else far
        followup.append(
            _golden_item(
                item_id,
                answerable=False,
                conversation=True,
                split=assign_split(item_id),
                language=language,
                tags=[spec["tags"]["follow_up"], tag],
                pending=language != "en",
            )
        )
    outs: dict[tuple[str, str, str], Out] = {}
    gated = [item["id"] for item in main[: len(spec["slice_a_premeasured"])] if item["split"] == "dev"]
    for arm in ARMS:
        config_hash = "h-on" if arm in SWITCH_ON else "h-off"
        scenario = arm in SCENARIO_ARMS
        for item in main:
            item_id = item["id"]
            in_a = item_id in spec["slice_a_premeasured"]
            refused = not item["answerable"]
            if in_a and arm == "skip-off":
                refused = item_id in gated[: len(gated) // 2]
            if in_a and arm == "skip-on":
                refused = item_id in gated[: len(gated) // 4]
            outs[(arm, "main", item_id)] = Out(refused=refused, fallback=scenario and in_a, config_hash=config_hash)
        for item in followup:
            outs[(arm, "followup", item["id"])] = Out(refused=True, fallback=scenario, config_hash=config_hash)
    g5 = [{"passed": True, "paired": {"all_zero": True}} for _ in spec["g5_default_runs"]]
    vitest = {"testResults": [{"name": f"/repo/{name}", "status": "passed"} for name in spec["g6"]["test_files"]]}
    return Tree(root=root, spec=spec, golden={"main": main, "followup": followup}, outs=outs, g5=g5, vitest=vitest, parity={"passed": True})


def noise_file(root: Path, floor: float) -> str:
    payload = json.loads((REPO_ROOT / "eval" / "config" / "noise.json").read_text(encoding="utf-8"))
    payload["floor"] = floor
    path = root / "noise.json"
    _write_json(path, payload)
    return str(path)


def remove_item(tree: Tree, population: str, item_id: str) -> None:
    tree.golden[population] = [item for item in tree.golden[population] if item["id"] != item_id]


def _write_json(path: Path, payload: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def _write_population(root: Path, name: str, items: list[dict]) -> tuple[Path, Path, Path]:
    directory = root / "golden" / name
    directory.mkdir(parents=True, exist_ok=True)
    golden = directory / "golden.jsonl"
    golden.write_text("".join(json.dumps(item, sort_keys=True) + "\n" for item in items), encoding="utf-8")
    entries = [GoldenSetManifestItem(id=item["id"], item_sha256=item_sha256(GoldenItem.model_validate(item))) for item in items]
    changelog = [GoldenSetChangelogEntry(version=1, date=dt.date(2026, 1, 1), added=sorted(item["id"] for item in items))]
    manifest = _seal("fixture", 1, entries, changelog)
    manifest_path = directory / "golden.manifest.json"
    manifest_path.write_text(manifest.model_dump_json(indent=2) + "\n", encoding="utf-8")
    split_path = directory / "split-manifest.json"
    _write_json(split_path, {"schema_version": 1, "rule": "sha256-first8hex-mod100-lt70-dev", "assignments": {item["id"]: item["split"] for item in items}})
    return golden, manifest_path, split_path


def _metric() -> dict:
    return {"value": None, "n": 0}


def _slice() -> dict:
    return {key: _metric() for key in ("recall_at_5", "recall_at_10", "mrr", "correct_refusal_rate", "false_refusal_rate")}


def _row(item: dict, out: Out) -> dict:
    row = {
        "item_id": item["id"],
        "language": item["language"],
        "category": item["category"],
        "split": item["split"],
        "provenance": item["provenance"],
        "answerable": item["answerable"],
        "refused": out.refused,
        "span_count": 1 if item["answerable"] else 0,
        "spans_hit_at_5": 1 if item["answerable"] else 0,
        "spans_hit_at_10": 1 if item["answerable"] else 0,
        "first_hit_rank": 1 if item["answerable"] else None,
    }
    if item.get("native_review", {}).get("status") == "pending":
        row["report_only_reason"] = "native_review_pending"
    row.update(out.row)
    return row


def _trace(item: dict, out: Out, kind: str) -> dict:
    kept = out.kept if out.kept is not None else ([] if out.refused else out.candidates[:1])
    chunk = {"document_id": "d1", "document_name": "neutral.en.md", "content": f"markerchunktext {item['id']}", "similarity": 0.5}
    trace: dict = {
        "item_id": item["id"],
        "query": f"markerquestiontext {item['id']}",
        "query_context": {
            "is_temporal_query": False,
            "is_financial_query": False,
            "required_precision": "low",
            "suggested_threshold": 0.3,
            "search_strategy": "semantic_only",
        },
        "retrieval_strategy": "standard",
        "candidates": [dict(chunk, rank=rank, chunk_id=chunk_id, has_image=False) for rank, chunk_id in enumerate(out.candidates, start=1)],
        "kept": [dict(chunk, rank=rank, chunk_id=chunk_id, kept_by="similarity") for rank, chunk_id in enumerate(kept, start=1)],
        "used_documents": [],
        "context": "" if out.refused else f"markerchunktext {item['id']}",
        "refused": out.refused,
        "refusal_reason": "no_relevant_context" if out.refused else None,
        "retrieval_config_hash": out.config_hash,
        "citations": [],
        "stage_latency_ms": {"search": 12.5},
        "effective_config": {"rag_env": {}, "rag_prompt_sha256": {}, "deployment_mode": "single", "embedding_model": "fixture", "endpoint_version": "1"},
        "config_hash": "0" * 64,
    }
    variants = [{"text": f"markerplantext {item['id']}", "language": item["language"], "kind": "original", "protected_ok": True}]
    if out.fallback:
        variants.append({"text": "markerplantext history", "language": item["language"], "kind": kind, "protected_ok": True})
    trace["query_plan"] = {
        "original": f"markerplantext {item['id']}",
        "standalone": f"markerplantext {item['id']}",
        "language": item["language"],
        "gate": {"rewrite": True, "transforms": [], "reasons": [], "lang": item["language"], "protected_tokens": []},
        "variants": variants,
        "framework": "llamaindex",
    }
    return trace


def write_tree(tree: Tree) -> Paths:
    root = tree.root
    spec = json.loads(json.dumps(tree.spec))
    golden_paths: dict[str, Path] = {}
    for population in spec["populations"]:
        golden, manifest, split = _write_population(root, population["name"], tree.golden[population["name"]])
        golden_paths[population["name"]] = golden
        population["golden"], population["golden_manifest"], population["split_manifest"] = str(golden), str(manifest), str(split)
        if "golden_sha256_at_registration" in population:
            population["golden_sha256_at_registration"] = golden_sha256(golden)
        if "conversation_items_at_registration" in population:
            population["conversation_items_at_registration"] = sum(1 for item in tree.golden[population["name"]] if item["conversation"])
    spec_path = root / "spec.json"
    _write_json(spec_path, spec)
    config_names = {arm["name"]: json.loads((REPO_ROOT / arm["run_config"]).read_text(encoding="utf-8"))["name"] for arm in spec["arms"]}
    config_names.update(tree.config_names)
    reports = root / "reports"
    kind = spec["fallback_variant_kind"]
    for arm in ARMS:
        for population in ("main", "followup"):
            if (arm, population) in tree.drop_runs:
                continue
            directory = reports / f"{arm}-{population}"
            directory.mkdir(parents=True, exist_ok=True)
            items = [item for item in tree.golden[population] if (arm, population, item["id"]) not in tree.drop_items]
            run_id = f"run-{arm}-{population}"
            sha = tree.golden_sha_override.get((arm, population), golden_sha256(golden_paths[population]))
            report = {
                "run_id": run_id,
                "tier": "smoke",
                "run_config_hash": "r" * 64,
                "golden_sha256": sha,
                "golden_filter": {"review_statuses": ["approved"], "gate_split": "dev"},
                "deployment_mode": "single",
                "request_options": {"max_results": 10},
                "k_values": [5, 10],
                "overall": _slice(),
                "by_language": {},
                "by_category": {},
                "by_language_category": {},
                "by_split": {},
                "items": [_row(item, tree.outs[(arm, population, item["id"])]) for item in items],
                "run_config_name": config_names[arm],
            }
            manifest = {
                "run_id": run_id,
                "tier": "smoke",
                "created_at": "2026-01-01T00:00:00Z",
                "deployment_mode": "single",
                "golden_path": str(golden_paths[population]),
                "golden_sha256": sha,
                "golden_filter": {"review_statuses": ["approved"], "gate_split": "dev"},
                "sql_sha256": {},
                "request_options": {"max_results": 10},
                "effective_config_hash": "e" * 64,
                "run_config_hash": "r" * 64,
                "item_count": len(items),
                "edge_errors": 0,
                "run_config": {"name": config_names[arm], "env": {}},
            }
            files = {
                "report.json": json.dumps(report, indent=2) + "\n",
                "run.json": json.dumps(manifest, indent=2) + "\n",
                "traces.jsonl": "".join(json.dumps(_trace(item, tree.outs[(arm, population, item["id"])], kind)) + "\n" for item in items),
            }
            for name, text in files.items():
                if (arm, population, name) not in tree.drop_files:
                    (directory / name).write_text(text, encoding="utf-8")
    parity = []
    for index, payload in enumerate(tree.g5):
        path = root / "g5" / f"gate-{index}.json"
        if payload is not None:
            _write_json(path, payload)
        parity.append(path)
    tests = root / "vitest.json"
    if tree.vitest is not None:
        _write_json(tests, tree.vitest)
    phase8 = root / "comparison.json"
    if tree.parity is not None:
        _write_json(phase8, tree.parity)
    table = root / "transforms.json"
    entries = [
        {"transform": "condense", "item_id": item["id"], "query": f"markerquestiontext {item['id']}", "fail": "error"}
        for population in ("main", "followup")
        for item in tree.golden[population]
        if item["conversation"]
    ]
    _write_json(table, {"scenarios": {spec["scenario"]: {"entries": entries}}})
    return Paths(
        spec=spec_path,
        reports=reports,
        parity=parity,
        tests=tests,
        phase8=phase8,
        out=root / "out",
        decision=root / "decisions" / "followup-floor.json",
        table=table,
    )
