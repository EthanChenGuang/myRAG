"""Phase 12 dense-leg reading of 12-GATES.md (VEC-06, D-17): half-precision against float4 storage.

Reads the output directory of eval/harness/dense-leg-run.mts (four arms per item: F-ANN, H-ANN, F-EXACT, H-EXACT) and computes the
rules this module carries. Fixture mode: G12-FIX-2 (the cosine bound N12-4) and G12-FIX-6 (overlap, report only). The report holds
metric values, counts, item ids, hashes and verdict words, never a question, chunk text or tenant key, and is written to a git-ignored
directory unless --allow-committed-out.

Usage:
  python -m rag_eval.dense_compare --dense-leg-dir <dir> --fixture --out <dir> [--golden <file>] [--allow-committed-out]
"""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import sys
from collections.abc import Sequence
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from rag_eval.paths import REPO_ROOT, repo_relative, resolve_cli_path

# ---------- registered numbers (12-GATES.md, N12)

#: N12-4: fixture cosine bound, max abs(delta cos).
FIXTURE_COS_MAX = 0.002
#: Floating representation tolerance for a comparison against a registered bound (similarities are differences of doubles).
EPS = 1e-12

ARMS = ("F-ANN", "H-ANN", "F-EXACT", "H-EXACT")
OVERLAP_KS = (10, 50)
LEGS_FILE = "dense-legs.jsonl"
LEGS_MANIFEST = "manifest.json"
JSON_NAME = "dense-compare.json"
MARKDOWN_NAME = "dense-compare.md"

EXIT_OK = 0
EXIT_USAGE = 2

RuleStatus = Literal["PASS", "FAIL", "NOT_READ", "REPORT"]


class CompareError(ValueError):
    pass


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


# ---------- leg outputs


class LegHit(_Model):
    rank: int
    chunk_id: str
    document_id: str
    document_name: str | None
    content: str
    similarity: float


class ArmLeg(_Model):
    ms: float
    dense_mode: Literal["ann", "exact"] | None
    hits: list[LegHit]


class LegRecord(_Model):
    item_id: str
    language: str
    arms: dict[str, ArmLeg]


class LegRun:
    def __init__(self, manifest: dict, records: list[LegRecord]) -> None:
        self.manifest = manifest
        self.records = records
        self.by_item = {record.item_id: record for record in records}


def load_legs(directory: Path) -> LegRun:
    directory = Path(directory)
    manifest_path = directory / LEGS_MANIFEST
    legs_path = directory / LEGS_FILE
    if not manifest_path.is_file() or not legs_path.is_file():
        raise CompareError(f"{repo_relative(directory)} holds no dense-leg run ({LEGS_FILE}, {LEGS_MANIFEST})")
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise CompareError(f"{repo_relative(manifest_path)} is not JSON") from exc
    names = [arm.get("name") for arm in manifest.get("arms") or []]
    if names != list(ARMS):
        raise CompareError(f"{repo_relative(manifest_path)} does not name the four arms {', '.join(ARMS)} in order")
    records: list[LegRecord] = []
    seen: set[str] = set()
    for number, line in enumerate(legs_path.read_text(encoding="utf-8").splitlines(), start=1):
        if not line.strip():
            continue
        try:
            record = LegRecord.model_validate_json(line)
        except ValidationError as exc:
            raise CompareError(f"{repo_relative(legs_path)} line {number} is not a dense-leg record") from exc
        missing = [arm for arm in ARMS if arm not in record.arms]
        if missing:
            raise CompareError(f"{repo_relative(legs_path)} item {record.item_id} has no arm {', '.join(missing)}")
        if record.item_id in seen:
            raise CompareError(f"{repo_relative(legs_path)} repeats item {record.item_id}")
        seen.add(record.item_id)
        records.append(record)
    if not records:
        raise CompareError(f"{repo_relative(legs_path)} holds no item")
    return LegRun(manifest, records)


# ---------- cosine


def percentile_nearest_rank(values: Sequence[float], q: float) -> float | None:
    """The nearest-rank percentile of eval/harness/query-llm-stats.mts (percentileNearestRank)."""
    if not values:
        return None
    ordered = sorted(values)
    index = min(len(ordered) - 1, max(0, math.ceil(q * len(ordered) / 100) - 1))
    return ordered[index]


def delta_cos(run: LegRun) -> list[float]:
    """For every chunk that F-EXACT and H-EXACT both return for an item: the halfvec similarity minus the float4 similarity."""
    deltas: list[float] = []
    for record in run.records:
        halfvec = {hit.chunk_id: hit.similarity for hit in record.arms["H-EXACT"].hits}
        for hit in record.arms["F-EXACT"].hits:
            if hit.chunk_id in halfvec:
                deltas.append(halfvec[hit.chunk_id] - hit.similarity)
    return deltas


class CosineDistribution(_Model):
    n: int
    mean: float | None
    p50_abs: float | None
    p99_abs: float | None
    max_abs: float | None


def cosine_distribution(deltas: Sequence[float]) -> CosineDistribution:
    absolute = [abs(d) for d in deltas]
    return CosineDistribution(
        n=len(deltas),
        mean=math.fsum(deltas) / len(deltas) if deltas else None,
        p50_abs=percentile_nearest_rank(absolute, 50),
        p99_abs=percentile_nearest_rank(absolute, 99),
        max_abs=max(absolute) if absolute else None,
    )


# ---------- overlap


def overlap_at(arm_ids: Sequence[str], reference_ids: Sequence[str], k: int) -> float:
    """|first k ids of the arm and first k ids of the reference| / k."""
    return len(set(arm_ids[:k]) & set(reference_ids[:k])) / k


def mean_overlaps(run: LegRun) -> dict[str, dict[str, float]]:
    """Mean overlap@10 and overlap@50 of every arm against F-EXACT, over every item (no gold needed)."""
    out: dict[str, dict[str, float]] = {}
    for arm in ARMS:
        if arm == "F-EXACT":
            continue
        values: dict[str, float] = {}
        for k in OVERLAP_KS:
            per_item = [
                overlap_at([h.chunk_id for h in r.arms[arm].hits], [h.chunk_id for h in r.arms["F-EXACT"].hits], k) for r in run.records
            ]
            values[f"overlap_at_{k}"] = math.fsum(per_item) / len(per_item)
        out[arm] = values
    return out


# ---------- report


class RuleResult(_Model):
    id: str
    status: RuleStatus
    detail: list[str] = Field(default_factory=list)
    measures: dict[str, float | None] = Field(default_factory=dict)


class DenseComparison(_Model):
    schema_version: Literal[1] = 1
    mode: Literal["fixture", "site"]
    site: str | None = None
    eval_set_sha256: str
    tenant_hash: str
    iterative_scan: str
    exact_scan_cutoff: int
    limit: int
    item_count: int
    registered: dict[str, float]
    delta_cos: CosineDistribution
    overlap: dict[str, dict[str, float]]
    rules: list[RuleResult]
    verdict: str
    notes: list[str] = Field(default_factory=list)


def _registered() -> dict[str, float]:
    return {"fixture_cos_max": FIXTURE_COS_MAX}


def fixture_cosine_rule(distribution: CosineDistribution) -> RuleResult:
    measures = {"n": float(distribution.n), "p50_abs": distribution.p50_abs, "p99_abs": distribution.p99_abs, "max_abs": distribution.max_abs}
    if distribution.n == 0 or distribution.max_abs is None:
        return RuleResult(id="G12-FIX-2", status="FAIL", detail=["F-EXACT and H-EXACT share no chunk"], measures=measures)
    passed = distribution.max_abs <= FIXTURE_COS_MAX + EPS
    detail = [] if passed else [f"max abs(delta cos) {distribution.max_abs:.6f} above {FIXTURE_COS_MAX}"]
    return RuleResult(id="G12-FIX-2", status="PASS" if passed else "FAIL", detail=detail, measures=measures)


def fixture_overlap_rule(overlap: dict[str, dict[str, float]]) -> RuleResult:
    measures = {f"{arm}:{metric}": value for arm, values in overlap.items() for metric, value in values.items()}
    return RuleResult(id="G12-FIX-6", status="REPORT", detail=["report only on the fixture"], measures=measures)


def fixture_verdict(rules: Sequence[RuleResult]) -> str:
    failed = [rule.id for rule in rules if rule.status == "FAIL"]
    if failed:
        return f"fixture: wiring failed ({', '.join(failed)})"
    return "fixture: wiring proven"


def build_fixture_comparison(run: LegRun) -> DenseComparison:
    distribution = cosine_distribution(delta_cos(run))
    overlap = mean_overlaps(run)
    rules = [fixture_cosine_rule(distribution), fixture_overlap_rule(overlap)]
    m = run.manifest
    return DenseComparison(
        mode="fixture",
        eval_set_sha256=str(m.get("eval_set_sha256", "")),
        tenant_hash=str(m.get("tenant_hash", "")),
        iterative_scan=str(m.get("iterative_scan", "")),
        exact_scan_cutoff=int(m.get("exact_scan_cutoff", 0)),
        limit=int(m.get("limit", 0)),
        item_count=len(run.records),
        registered=_registered(),
        delta_cos=distribution,
        overlap=overlap,
        rules=rules,
        verdict=fixture_verdict(rules),
        notes=["A fixture result proves wiring only and allows no site's switch (12-GATES.md, D-08)."],
    )


def _fmt(value: float | None, digits: int = 6) -> str:
    return "-" if value is None else f"{value:.{digits}f}"


def rule_lines(report: DenseComparison) -> list[str]:
    return [f"{rule.id}: {rule.status}{' (' + '; '.join(rule.detail) + ')' if rule.detail and rule.status == 'FAIL' else ''}" for rule in report.rules]


def render_markdown(report: DenseComparison) -> str:
    cos = report.delta_cos
    lines = [
        "# Dense-leg reading (Phase 12, 12-GATES.md)",
        "",
        f"Mode {report.mode}{' ' + report.site if report.site else ''}; eval set `{report.eval_set_sha256[:12]}`, {report.item_count} item(s), "
        f"iterative scan {report.iterative_scan}, exact cutoff {report.exact_scan_cutoff}, limit {report.limit}.",
        "",
        f"delta cos: n {cos.n}, p50 abs {_fmt(cos.p50_abs)}, p99 abs {_fmt(cos.p99_abs)}, max abs {_fmt(cos.max_abs)}",
        "",
        "| Rule | Status |",
        "| --- | --- |",
        *(f"| {rule.id} | {rule.status} |" for rule in report.rules),
        "",
        f"**{report.verdict}**",
        "",
        *(f"> {note}" for note in report.notes),
        "",
    ]
    return "\n".join(lines)


# ---------- output guard


def assert_private_out(out: Path, *, allow_committed: bool, repo_root: Path = REPO_ROOT) -> None:
    """The report must land in a git-ignored directory (eval/out/, eval/reports/<run>/private/, ...) unless --allow-committed-out."""
    if allow_committed:
        return
    try:
        relative = Path(out).resolve().relative_to(repo_root.resolve())
    except ValueError:
        return
    probe = relative / JSON_NAME
    result = subprocess.run(["git", "check-ignore", "-q", "--no-index", str(probe)], cwd=repo_root, capture_output=True, check=False)
    if result.returncode != 0:
        raise CompareError(f"--out {repo_relative(out)} is not git-ignored; write under eval/out/ or eval/reports/<run>/private/, or pass --allow-committed-out")


def write_report(report: DenseComparison, out: Path) -> None:
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    (out / JSON_NAME).write_text(json.dumps(report.model_dump(mode="json"), sort_keys=True, indent=2) + "\n", encoding="utf-8")
    (out / MARKDOWN_NAME).write_text(render_markdown(report), encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="rag_eval.dense_compare", description="halfvec against float4 dense legs (Phase 12, 12-GATES.md)")
    parser.add_argument("--dense-leg-dir", required=True, type=Path, help="output of eval/harness/dense-leg-run.mts")
    parser.add_argument("--fixture", action="store_true", help="the fixture reading (G12-FIX-2, G12-FIX-6)")
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--allow-committed-out", action="store_true", help="write the report outside a git-ignored directory")
    args = parser.parse_args(argv)
    try:
        if not args.fixture:
            raise CompareError("name --fixture")
        out = resolve_cli_path(args.out)
        assert_private_out(out, allow_committed=args.allow_committed_out)
        report = build_fixture_comparison(load_legs(resolve_cli_path(args.dense_leg_dir)))
    except (CompareError, OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_USAGE
    write_report(report, out)
    for line in rule_lines(report):
        print(line)
    print(report.verdict)
    print(f"[Dense Compare] {report.item_count} item(s): {repo_relative(out)}/{JSON_NAME}")
    return EXIT_OK


if __name__ == "__main__":
    raise SystemExit(main())
