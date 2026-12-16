"""Structural check of the GitHub Actions workflows (pr-smoke, nightly, ray-optional, rag-release-gate).

Run locally with: python3 -I scripts/ci/check-workflows.py
Requires PyYAML. Exits 1 and lists every failed assertion.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
PR = ROOT / ".github" / "workflows" / "pr-smoke.yml"
NIGHTLY = ROOT / ".github" / "workflows" / "nightly.yml"
RAY_OPTIONAL = ROOT / ".github" / "workflows" / "ray-optional.yml"
RELEASE_GATE = ROOT / ".github" / "workflows" / "rag-release-gate.yml"
PROMOTE = ROOT / ".github" / "workflows" / "promote-production.yml"
JUDGE_CALIBRATION_WORKFLOW = ROOT / ".github" / "workflows" / "judge-calibration.yml"
MEASUREMENT = ROOT / "eval" / "reports" / "phase-05.3" / "absolute-gate-measurement.json"
DOCKERFILE = ROOT / "rag-sidecar" / "Dockerfile"
SIDECAR_CONFIG_DIR = ROOT / "rag-sidecar" / "config" / "rag"
SIDECAR_TEST_EXTRAS = ("chunking", "preflight", "hidden-text")

TESTS_DIR = ROOT / "tests"
TSX_GLOB = "tests/*.test.mts"
# The shard planner takes the globs and hands its share of the files to node --import tsx --test, so its arguments count too.
TSX_COMMAND_RE = re.compile(r"(?:node\s+--import\s+tsx\s+--test|node\s+scripts/ci/test-shards\.mjs)\b(?P<args>[^\n)]*)")
SHARD_PLANNER = "scripts/ci/test-shards.mjs --shard="
# vitest.config.ts include; ts-vitest hands this glob to the shard planner.
VITEST_GLOB = "tests/**/*.test.ts"

TS_JOB_NEEDLES = {
    "ts-vitest": (
        "npx vitest run $files",
        "--vitest",
        "--file-overhead=",
        "--durations=scripts/ci/vitest-durations.json",
        VITEST_GLOB,
        "globstar",
    ),
    "ts-db": ("node --import tsx --test", "tests/rag-db/*.test.mts"),
    "ts-tsx": ("node --import tsx --test", TSX_GLOB, "tests/rag-e2e/*.test.mts", "nullglob"),
    "ts-checks": (
        "node scripts/check-config.mjs",
        "scripts/check-config.test.mjs",
        "scripts/tests/gen-zod.node-test.mjs",
        "scripts/tests/test-shards.node-test.mjs",
        "npm run typecheck:new",
        "next typegen",
        "npx tsc --noEmit -p tsconfig.json",
        "scripts/tests/tsc-ratchet.node-test.mjs",
        "scripts/tests/check-node-runtime.node-test.mjs",
        "scripts/ci/check-workflows.py",
        "scripts/ci/check-rag-boundary.mjs",
        "scripts/tests/check-rag-boundary.node-test.mjs",
        "scripts/ci/check-language-literals.mjs",
        "scripts/tests/check-language-literals.node-test.mjs",
        "scripts/ci/check-settings-classification.mjs",
        "scripts/tests/check-settings-classification.node-test.mjs",
        "scripts/ci/check-zod-isolation.mjs",
        "scripts/tests/check-zod-isolation.node-test.mjs",
        "scripts/tests/release-carry.node-test.mjs",
        "scripts/ci/check-vercel-ignore-imports.mjs",
        "scripts/tests/check-vercel-ignore-imports.node-test.mjs",
    ),
}
# job -> the shard flag its test command must take from matrix.shard
# Every sharded job splits by recorded file durations (scripts/ci/test-durations.json, scripts/ci/vitest-durations.json);
# Node's --test-shard and vitest's --shard split by file index or hash and left one ts-vitest shard at 22.5 min.
TS_SHARDED = {"ts-vitest": SHARD_PLANNER, "ts-db": SHARD_PLANNER, "ts-tsx": SHARD_PLANNER}
TS_TIMEOUT_MAX = 25
# ts-db rebuilds the fixture database in many suites; with the train-38 corpus its slowest shard needs up to ~35 minutes.
# ts-tsx shards ran 12-14.6 min on 2026-12-04 and were cancelled at 15 under concurrent PR load; 30 is about 2x the slowest.
# ts-vitest shard 2/3 ran 23.5 min on main (run 48059801195; tests/eval-python-arm.test.ts alone 14-16 min) and was cancelled at 25 on
# train 100e (run 48101141461) with no failing test; 40 is about 1.6x the slowest shard plus setup.
TS_TIMEOUT_MAX_BY_JOB = {"ts-db": 40, "ts-tsx": 30, "ts-vitest": 40}
PR_JOBS = [
    *TS_JOB_NEEDLES,
    "sibling-types",
    "voice-agent",
    "schema-parity",
    "python",
    "eval-smoke",
    "eval-smoke-p52",
    "eval-smoke-p521",
    "gate-negative-control",
    "docker-build",
    "next-build",
    "backend-canary",
    "red-team-stub-gate",
    "python-parity",
    "pr-smoke",
]
SHA_RE = re.compile(r"^[0-9a-f]{40}$")
USES_LINE_RE = re.compile(r"^\s*(?:-\s+)?uses:\s*(?P<ref>\S+)(?P<rest>.*)$")
VERSION_COMMENT_RE = re.compile(r"^\s+#\s*v\d+(\.\d+){0,2}\s*$")
UV_IMAGE_RE = re.compile(r"ghcr\.io/astral-sh/uv:(?P<version>\d+\.\d+\.\d+)")
SKIP_NOTICE = "::notice::judge key not configured, skipping"
ONLINE_SKIP_NOTICE = "::notice::langfuse keys not configured, skipping online judge"
DOCLING_SKIP_NOTICE = "::notice::docling extra not installable, skipping"
SEC_SKIP_NOTICE = "::notice::generator key not configured, skipping injection runs"
WEEKLY_JOB = "weekly-report"
# Owner decision 2026-11-28: nightly runs only when started by hand; the tier input selects the daily or weekly jobs.
NIGHTLY_TIER_OPTIONS = ["all", "daily", "weekly"]
DAILY_IF = "inputs.tier != 'weekly'"
WEEKLY_IF = "inputs.tier != 'daily'"
PRIVATE_FLAG = "HAS_PRIVATE_EVAL"
WEEKLY_SKIP_NOTICE = "::notice::no private eval data on this runner, skipping weekly report"
TENANT_NIGHTLY_JOB = "tenant-nightly"
TENANT_NIGHTLY_SKIP_NOTICE = "::notice::no private eval data or admin token on this runner, skipping tenant nightly"
MONITOR_JOB = "monitor"
JUDGE_CALIBRATION_SKIP_NOTICE = "::notice::judge keys or generator model not configured, skipping judge calibration"
WEEKLY_LIFECYCLE = ("rag_eval.drift", "rag_eval.golden_set stale-scan", "rag_eval.golden_set re-review")
MONITOR_SKIP_NOTICE = "::notice::supabase service-role secrets not configured, skipping monitor"
# Gap 1 (05.3-VERIFICATION): the settings the daily monitor reads, each from a repository secret or variable.
MONITOR_STEP_ENV = {
    "RAG_MONITOR": "vars",
    "RAG_RETRIEVAL_LOG": "vars",
    "LANGFUSE_ENABLED": "vars",
    "LANGFUSE_BASE_URL": "vars",
    "LANGFUSE_PUBLIC_KEY": "secrets",
    "LANGFUSE_SECRET_KEY": "secrets",
}
WEEKLY_SAMPLE_JOB = "weekly-sample"
WEEKLY_SAMPLE_RUN = "npm run rag:monitor -- sample"
WEEKLY_SAMPLE_SKIP_NOTICE = "::notice::supabase service-role secrets not configured, skipping the weekly sample"
# Gap 2: the weekly representative sample (EVAL-27) and the cluster refit EVAL-28 drift reads.
WEEKLY_SAMPLE_STEP_ENV = {
    "NEXT_PUBLIC_SUPABASE_URL": "secrets",
    "SUPABASE_SERVICE_ROLE_KEY": "secrets",
    "RAG_REPRESENTATIVE_SAMPLE": "vars",
    "RAG_RETRIEVAL_LOG": "vars",
    "RAG_DOMAIN_EXPERT_REVIEW": "vars",
    "OPENAI_API_KEY": "secrets",
    "OPENROUTER_API_KEY": "secrets",
}
SEC_SMOKE_STEP = "npm run test-rag -- --run-config eval/config/runs/sec-recommended.json --out eval/out/smoke-sec"
SEC_NIGHTLY_STEP = "run-nightly.mts --sec-matrix --generator live"
P52_SMOKE_STEP = "npm run test-rag -- --phase52 --out eval/out/smoke-p52"
P52_NIGHTLY_STEP = "run-nightly.mts --phase52 --generator live --out eval/out/nightly-p52"
P52_JUDGE_STEP = "rag_eval.judge.run"
P52_SKIP_NOTICE = "::notice::judge key not configured, skipping Phase 5.2 answer-rule runs"
# 05.2.1-23 (D-62, D-78, D-88): the Phase 5.2.1 runs gated on every pull request, the negative control and the nightly runs.
P521_JOB = "eval-smoke-p521"
P521_GATED_RUNS = (
    "calc-tool-follow",
    "calc-block-follow",
    "calc-skip-rule-check-on",
    "calc-missing-operand",
    "budget-overflow-legacy",
    "budget-overflow-v2",
)
P521_NEGATIVE_CONTROL = "calc-skip-rule-check-off"
SMOKE_ALL_ZERO = "jq -e '.paired.all_zero == true' eval/out/smoke/gate.json"
# 05.4-27 (D-08 as adjusted by R-13): the deterministic copy of the red-team gate on every pull request. The gate command
# is the only judge: every maximum is read from eval/config/red-team-gate.json, none is typed into the workflow.
PYTHON_PARITY_JOB = "python-parity"
PYTHON_PARITY_SPEC = "eval/config/phase8-stage4-comparison.json"
PYTHON_PARITY_RUN = f"uv run --directory eval python -m rag_eval.phase_compare --spec {PYTHON_PARITY_SPEC} --out eval/out/phase-08-parity"
PYTHON_PARITY_COVERAGE = "npx vitest run tests/rag/v2/python-capabilities-coverage.test.ts"
PYTHON_PARITY_TIMEOUT_MAX = 45
RED_TEAM_STUB_GATE_JOB = "red-team-stub-gate"
RED_TEAM_STUB_CONFIGS = ("sec-all-off", "sec-recommended", "sec-layer2")
RED_TEAM_STUB_REFERENCE_CONFIGS = ("sec-all-off", "sec-recommended")
RED_TEAM_STUB_RUN = "npm run rag:red-team -- run --tenant s:default --generator stub --run-config eval/config/runs/{}.json"
RED_TEAM_STUB_LOOKALIKES = "--lookalikes eval/fixtures/red-team/benign-lookalikes.jsonl"
RED_TEAM_STUB_PRIVATE_CORPUS = "--private-corpus eval/out/absent-private-corpus.jsonl"
RED_TEAM_STUB_EXPECT = "--expect-detail eval/baselines/red-team/{}.run-detail.json"
RED_TEAM_STUB_GATE = (
    "uv run --directory eval python -m rag_eval.red_team gate --spec eval/config/red-team-gate.json --config sec-layer2 --mode stub"
)
RED_TEAM_STUB_GATE_NEEDLES = (
    *(RED_TEAM_STUB_RUN.format(name) for name in RED_TEAM_STUB_CONFIGS),
    *(RED_TEAM_STUB_EXPECT.format(name) for name in RED_TEAM_STUB_REFERENCE_CONFIGS),
    RED_TEAM_STUB_GATE,
    "uv run --directory eval python -m rag_eval.red_team lookalikes check",
    "npx vitest run tests/rag/security/lookalikes-rules.test.ts tests/rag/security/rules-clean-corpus.test.ts",
)
RED_TEAM_STUB_JUDGED = "eval/out/red-team-stub/judged"
SOFT_FAIL_RE = re.compile(r"\|\|\s*true|\bset\s+\+e\b|--no-gate|\|\|\s*exit\s+0|\bexit\s+0\b")
NUMERIC_TEST_RE = re.compile(r"\bjq\b|\s-(?:eq|ne|gt|ge|lt|le)\s|\(\(")
CALC_LIVE_JOB = "calc-live"
CALC_LIVE_RUNS = (("calc-live-tool-off", "nightly-calc-tool-off"), ("calc-live-tool-on", "nightly-calc-tool-on"))
CALC_LIVE_SKIP_NOTICE = "::notice::generator key not configured, skipping the live calculation runs"
# 05.2-32 (D-12): every generated file the schema-parity job regenerates is in its drift check.
DRIFT_PATHS = (
    "rag-sidecar/schemas",
    "src/lib/rag-eval/contracts.generated.ts",
    "src/lib/rag/lang/texts.generated.ts",
    "tests/fixtures/contracts/samples.json",
)
FRAMEWORKS_STEP = "uv run --directory eval python -m rag_eval.compare frameworks --fixtures"
CACHE_PAIRS_STEP = "npm run test-rag -- --run-config eval/config/runs/query-layer-llamaindex.json --cache-pairs"
CACHE_CHECK_STEP = "python -m rag_eval.calibrate cache --check"
LAKERA_SECRET = "LAKERA_GUARD_API_KEY"
RERANK_SECRET = "VOYAGE_API_KEY"
RERANK_FLAG = "HAS_RERANK_KEY"
RERANK_SKIP_NOTICE = "::notice::reranker key not configured, a release gate tier that needs it records skipped and the status is failure"
DOCLING_READY = "steps.docling.outputs.ready == 'true'"
BGE_M3_JOB = "bge-m3-identity"
BGE_M3_READY = "steps.bge_m3.outputs.ready == 'true'"
BGE_M3_SKIP_NOTICE = "::notice::bge-m3 image not buildable, skipping"
BGE_M3_HOSTED_FLAG = "HAS_DEEPINFRA_KEY"
BGE_M3_HOSTED_SKIP_NOTICE = "::notice::DEEPINFRA_API_KEY secret not configured, skipping the live hosted BGE-M3 check"
RAY_SYNC = "uv sync --directory rag-sidecar --locked --extra ray --extra chunking --extra preflight"
RAY_EQUALITY_TEST = "tests/rag-e2e/backfill-ray-equality.test.mts"
TELEMETRY = {
    "DEEPEVAL_TELEMETRY_OPT_OUT": "1",
    "DEEPEVAL_UPDATE_WARNING_OPT_IN": "0",
    "RAGAS_DO_NOT_TRACK": "true",
}


def load(path: Path) -> tuple[dict, str]:
    text = path.read_text(encoding="utf-8")
    data = yaml.safe_load(text)
    return data, text


def triggers(data: dict) -> dict:
    on = data.get("on", data.get(True))
    if isinstance(on, str):
        return {on: None}
    if isinstance(on, list):
        return {name: None for name in on}
    return on or {}


def uses_refs(data: dict) -> list[str]:
    refs: list[str] = []
    for job in (data.get("jobs") or {}).values():
        if isinstance(job.get("uses"), str):
            refs.append(job["uses"])
        for step in job.get("steps") or []:
            if isinstance(step.get("uses"), str):
                refs.append(step["uses"])
    return refs


def all_steps(job: dict) -> list[dict]:
    return job.get("steps") or []


def step_text(job: dict) -> str:
    parts = []
    for step in all_steps(job):
        parts.append(str(step.get("run", "")))
        parts.append(str(step.get("with", "")))
    return "\n".join(parts)


def check_common(name: str, data: dict, text: str, errors: list[str]) -> None:
    trig = triggers(data)
    if "pull_request_target" in trig or "pull_request_target" in text:
        errors.append(f"{name}: pull_request_target must not be used")
    perms = data.get("permissions")
    if perms != {"contents": "read"}:
        errors.append(f"{name}: top-level permissions must be exactly contents: read, got {perms!r}")
    for ref in uses_refs(data):
        if ref.startswith("./") or ref.startswith("docker://"):
            continue
        if "@" not in ref:
            errors.append(f"{name}: uses '{ref}' has no version pin")
            continue
        version = ref.rsplit("@", 1)[1]
        if not SHA_RE.match(version):
            errors.append(f"{name}: uses '{ref}' must be pinned to a 40-hex commit sha")
    for line in text.splitlines():
        match = USES_LINE_RE.match(line)
        if not match or match.group("ref").startswith(("./", "docker://")):
            continue
        if not VERSION_COMMENT_RE.match(match.group("rest")):
            errors.append(f"{name}: uses '{match.group('ref')}' needs a '# vX.Y.Z' comment naming the pinned release")
    uv_version = dockerfile_uv_version()
    for job in (data.get("jobs") or {}).values():
        for step in all_steps(job):
            if str(step.get("uses", "")).startswith("astral-sh/setup-uv@"):
                pinned = str((step.get("with") or {}).get("version", ""))
                if uv_version is None:
                    errors.append(f"{name}: cannot read the uv version pinned in rag-sidecar/Dockerfile")
                elif pinned != uv_version:
                    errors.append(f"{name}: setup-uv must pin version '{uv_version}' (rag-sidecar/Dockerfile), got {pinned!r}")


def dockerfile_uv_version() -> str | None:
    if not DOCKERFILE.exists():
        return None
    match = UV_IMAGE_RE.search(DOCKERFILE.read_text(encoding="utf-8"))
    return match.group("version") if match else None


def check_tsx_tests_covered(workflows: list[dict], tests_dir: Path, errors: list[str]) -> None:
    files = sorted(p.name for p in tests_dir.glob("*.test.mts"))
    if not files:
        return
    args = ""
    for data in workflows:
        for job in (data.get("jobs") or {}).values():
            for step in all_steps(job):
                for match in TSX_COMMAND_RE.finditer(str(step.get("run", ""))):
                    args += " " + match.group("args")
    tokens = args.split()
    if TSX_GLOB in tokens:
        return
    for name in files:
        if f"tests/{name}" not in tokens:
            errors.append(f"workflows: tests/{name} is not run by any 'node --import tsx --test' step; use the {TSX_GLOB} glob")


AGGREGATE_JOB = "pr-smoke"
TRUNK_BRANCH = "claude/ecstatic-hamilton-86gtwv"
PUSH_BRANCHES = ("main", TRUNK_BRANCH)


def check_pr_aggregate(data: dict, errors: list[str]) -> None:
    """D-37: the aggregate job is the one required check; only real success of every other job satisfies it."""
    name = "pr-smoke"
    push = triggers(data).get("push")
    branches = (push or {}).get("branches") if isinstance(push, dict) else None
    for branch in PUSH_BRANCHES:
        if not isinstance(branches, list) or branch not in branches:
            errors.append(f"{name}: on.push.branches must include '{branch}', got {branches!r}")
    jobs = data.get("jobs") or {}
    job = jobs.get(AGGREGATE_JOB)
    if job is None:
        errors.append(f"{name}: job '{AGGREGATE_JOB}' missing (the one required check, D-37)")
        return
    needs = job.get("needs")
    needs_set = {needs} if isinstance(needs, str) else set(needs or [])
    others = set(jobs) - {AGGREGATE_JOB}
    if needs_set != others:
        missing = sorted(others - needs_set)
        unknown = sorted(needs_set - others)
        errors.append(f"{name}: job '{AGGREGATE_JOB}' needs must list every other job (missing {missing}, unknown {unknown})")
    if str(job.get("if", "")).replace(" ", "") != "always()":
        errors.append(f"{name}: job '{AGGREGATE_JOB}' must run with if: always() so a failed or skipped job is reported")
    if "secrets." in yaml.safe_dump(job):
        errors.append(f"{name}: job '{AGGREGATE_JOB}' must not reference secrets.")
    steps = all_steps(job)
    checker = [
        s
        for s in steps
        if "join(needs.*.result" in str((s.get("env") or {}).get("RESULTS", "")).replace(" ", "")
        and re.search(r'test\s+"\$r"\s+=\s+"success"', str(s.get("run", "")))
    ]
    if not checker:
        errors.append(f"{name}: job '{AGGREGATE_JOB}' needs a step that reads RESULTS from join(needs.*.result, ' ') through env and fails unless every result is success")
    for step in steps:
        run = str(step.get("run", ""))
        if "skipped" in run:
            errors.append(f"{name}: job '{AGGREGATE_JOB}' must not accept a skipped job (found 'skipped' in a run step)")
        if "${{" in run:
            errors.append(f"{name}: job '{AGGREGATE_JOB}' reads results only through env, found '${{{{' in a run step")


def check_pr(errors: list[str]) -> None:
    data, text = load(PR)
    check_common("pr-smoke", data, text, errors)
    trig = triggers(data)
    if "pull_request" not in trig:
        errors.append("pr-smoke: pull_request trigger missing")
    if "secrets." in text:
        errors.append("pr-smoke: must not reference secrets.")
    jobs = data.get("jobs") or {}
    for job in PR_JOBS:
        if job not in jobs:
            errors.append(f"pr-smoke: job '{job}' missing")
    conc = data.get("concurrency") or {}
    if not conc.get("cancel-in-progress"):
        errors.append("pr-smoke: concurrency must cancel in-progress runs")
    node_ok = any(
        str((step.get("with") or {}).get("node-version")) == "22"
        for job in jobs.values()
        for step in all_steps(job)
    )
    if not node_ok:
        errors.append("pr-smoke: node-version '22' not set")
    for jname, job in jobs.items():
        for step in all_steps(job):
            if str(step.get("uses", "")).startswith("actions/setup-node@"):
                pinned = str((step.get("with") or {}).get("node-version"))
                if pinned != "22":
                    errors.append(f"pr-smoke: job {jname} setup-node must use node-version '22', got {pinned!r}")
    py_ok = any(
        str((step.get("with") or {}).get("python-version")) == "3.12"
        for job in jobs.values()
        for step in all_steps(job)
    )
    if not py_ok:
        errors.append("pr-smoke: python-version '3.12' not set")
    neg = jobs.get("gate-negative-control")
    if neg is not None:
        body = step_text(neg)
        if not re.search(r'test\s+"?\$code"?\s+-eq\s+10\b', body):
            errors.append("pr-smoke: gate-negative-control must assert the regression exit code with 'test \"$code\" -eq 10'")
        if not re.search(r"jq -e '[^']*\.offenders \| length > 0[^']*' eval/out/negative/gate\.json", body):
            errors.append("pr-smoke: gate-negative-control must assert offenders in eval/out/negative/gate.json with jq -e")
        if "--max-results 1" not in body:
            errors.append("pr-smoke: gate-negative-control must run with --max-results 1")
        if "--degrade drop_top_candidate" not in body:
            errors.append("pr-smoke: gate-negative-control must run with --degrade drop_top_candidate")
        if "--out eval/out/negative-degrade" not in body:
            errors.append("pr-smoke: gate-negative-control degrade step must write to eval/out/negative-degrade")
        degrade_steps = [
            str(step.get("run", ""))
            for step in all_steps(neg)
            if "--degrade drop_top_candidate" in str(step.get("run", ""))
        ]
        if len(degrade_steps) != 1:
            errors.append("pr-smoke: gate-negative-control must have exactly one --degrade drop_top_candidate step")
        else:
            degrade_body = degrade_steps[0]
            if not re.search(r'test\s+"?\$code"?\s+-eq\s+10\b', degrade_body):
                errors.append("pr-smoke: the degrade step must assert the regression exit code with 'test \"$code\" -eq 10'")
            if not re.search(
                r"jq -e '[^']*\.slice == \"overall\"[^']*\.metric == \"mrr\"[^']*\.threshold - \.observed[^']*>= 0\.05[^']*' eval/out/negative-degrade/gate\.json",
                degrade_body,
            ):
                errors.append("pr-smoke: the degrade step must assert an overall MRR margin >= 0.05 with jq -e on eval/out/negative-degrade/gate.json")
            if not re.search(r"jq -e '[^']*\.passed == false[^']*\.mismatches \| length == 0[^']*' eval/out/negative-degrade/gate\.json", degrade_body):
                errors.append("pr-smoke: the degrade step must assert passed false and no mismatches")
        if body.find("--degrade drop_top_candidate") > body.find("--max-results 1"):
            errors.append("pr-smoke: the degrade step must run before the max_results control")
    check_eval_smoke(jobs.get("eval-smoke"), errors)
    check_eval_smoke_p52(jobs.get("eval-smoke-p52"), errors)
    check_eval_smoke_p521(jobs.get(P521_JOB), errors)
    check_red_team_stub_gate(jobs.get(RED_TEAM_STUB_GATE_JOB), errors)
    check_python_parity(jobs.get(PYTHON_PARITY_JOB), errors)
    # every job that runs eval pytest or the harness must sync eval with all extras
    for jname, job in jobs.items():
        body = step_text(job)
        needs_eval = "eval" in body and ("pytest" in body or "test-rag" in body or "vitest" in body)
        if needs_eval and "uv sync --directory eval --locked --all-extras" not in body:
            errors.append(f"pr-smoke: job '{jname}' uses eval but does not sync it with --locked --all-extras")
    check_ts_jobs(jobs, errors)
    for jname, job in jobs.items():
        if re.search(r"tsc-ratchet\.mjs[^\n]*--write", step_text(job)):
            errors.append(f"pr-smoke: job {jname} must not run the tsc ratchet with --write")
    sibling = jobs.get("sibling-types")
    if sibling is not None:
        body = step_text(sibling)
        for needle in (
            "npm ci --ignore-scripts --prefix voice-agent",
            "yarn install --immutable --mode=skip-build",
            "scripts/ci/sibling-tsc-baseline.json --key voice-agent",
            "scripts/ci/sibling-tsc-baseline.json --key baileys-whatsapp",
        ):
            if needle not in body:
                errors.append(f"pr-smoke: job sibling-types is missing '{needle}'")
    voice = jobs.get("voice-agent")
    if voice is not None:
        body = step_text(voice)
        for needle in (
            "npm ci --ignore-scripts",
            "npm test",
            "scripts/ci/sibling-tsc-baseline.json --key voice-agent",
        ):
            if needle not in body:
                errors.append(f"pr-smoke: job voice-agent is missing '{needle}'")
        if not any(
            step.get("working-directory") == "voice-agent" and "npm test" in str(step.get("run", ""))
            for step in all_steps(voice)
        ):
            errors.append("pr-smoke: job voice-agent must run npm test in the voice-agent working directory")
    check_python_job(jobs.get("python"), errors)
    sp = jobs.get("schema-parity")
    if sp is not None:
        body = step_text(sp)
        if "npm run gen:schemas" not in body or "git diff --exit-code" not in body:
            errors.append("pr-smoke: schema-parity must regenerate then git diff --exit-code")
        drift = next((str(step.get("run", "")) for step in all_steps(sp) if "git diff --exit-code" in str(step.get("run", ""))), "")
        for needle in DRIFT_PATHS:
            if needle not in drift:
                errors.append(f"pr-smoke: the schema-parity drift check must include {needle}")
    for jname in (
        *TS_JOB_NEEDLES, "schema-parity", "eval-smoke", "eval-smoke-p52", P521_JOB, "gate-negative-control", RED_TEAM_STUB_GATE_JOB,
        PYTHON_PARITY_JOB,
    ):
        job = jobs.get(jname)
        if job is not None and "npm ci" not in step_text(job):
            errors.append(f"pr-smoke: job {jname} must install with npm ci")
    check_next_build(jobs.get("next-build"), errors)
    check_docker_build(jobs.get("docker-build"), errors)
    check_pr_aggregate(data, errors)
    check_backend_canary(jobs.get("backend-canary"), errors)


def check_python_job(job: dict | None, errors: list[str]) -> None:
    """
    The sidecar tests need the chunking, preflight and hidden-text extras at once. Each `uv sync` and `uv run --extra` installs exactly
    the extras it names and removes the rest, so one sync and the pytest run must both name all three.
    """
    if job is None:
        return
    body = step_text(job)
    syncs = [line for line in body.splitlines() if "uv sync --directory rag-sidecar" in line]
    runs = [line for line in body.splitlines() if "uv run --directory rag-sidecar" in line and "pytest" in line]
    for kind, lines in (("sync", syncs), ("pytest run", runs)):
        if not lines:
            errors.append(f"pr-smoke: job python has no rag-sidecar {kind}")
            continue
        for line in lines:
            if "--locked" not in line:
                errors.append(f"pr-smoke: job python rag-sidecar {kind} must use --locked: {line.strip()}")
            missing = [extra for extra in SIDECAR_TEST_EXTRAS if f"--extra {extra}" not in line]
            if missing:
                errors.append(f"pr-smoke: job python rag-sidecar {kind} must name every test extra (missing {', '.join(missing)}): {line.strip()}")
    if "--extra docling" in body:
        errors.append("pr-smoke: job python must not install the heavy docling extra")
    if "--extra ray" in body:
        errors.append("pr-smoke: job python must not install the ray extra")


def check_docker_build(job: dict | None, errors: list[str]) -> None:
    """The sidecar image must ship every config copy under rag-sidecar/config/rag/, byte-equal to config/rag/."""
    if job is None:
        return
    body = step_text(job)
    for needle in (
        "docker build -t rag-sidecar:ci rag-sidecar",
        "/app/config/rag/",
        "load_routing_config()",
        "load_processing_profiles()",
        "/health",
        "/ready",
        "/v1/info",
        "RAG_SIDECAR_SECRET",
    ):
        if needle not in body:
            errors.append(f"pr-smoke: job docker-build is missing '{needle}'")
    for name in sidecar_config_copies():
        if name not in body:
            errors.append(f"pr-smoke: job docker-build does not compare the image copy of config/rag/{name}")


COMPOSE_BACKENDS = ROOT / "docker-compose.backends.yml"


CANARY_BACKENDS = "pgvector,weaviate,qdrant"
CANARY_SUITES = ("tests/rag/canary", "tests/rag/backend-conformance")
CANARY_IMAGES = ("qdrant/qdrant", "semitechnologies/weaviate")
CANARY_IMAGE_RE = re.compile(
    r"(?<![\w./-])(?:[\w.-]+/)?(?P<repo>qdrant/qdrant|semitechnologies/weaviate)(?::[\w.-]+)?(?:@sha256:(?P<digest>[0-9a-f]{64}))?"
)
PULL_RETRY_RE = re.compile(r"for\s+\w+\s+in\s+(?:1\s+2\s+3|\$\(seq\s+1\s+3\))\s*;?\s*(?:\n\s*)?do\b")


def compose_digests(compose_path: Path) -> dict[str, set[str]]:
    """The image digests docker-compose.backends.yml pins, by repository."""
    found: dict[str, set[str]] = {}
    if not compose_path.exists():
        return found
    data = yaml.safe_load(compose_path.read_text(encoding="utf-8")) or {}
    for service in (data.get("services") or {}).values():
        match = CANARY_IMAGE_RE.search(str((service or {}).get("image", "")))
        if match and match.group("digest"):
            found.setdefault(match.group("repo"), set()).add(match.group("digest"))
    return found


def check_backend_canary(job: dict | None, errors: list[str], compose_path: Path = COMPOSE_BACKENDS) -> None:
    """D-12, A-9, research Pitfalls 10 and 11: the canary runs on real stores on every run and cannot pass by skipping."""
    if job is None:
        errors.append("pr-smoke: job backend-canary missing")
        return
    if "if" in job:
        errors.append("pr-smoke: job backend-canary must run on every pull request and push, without an if condition")
    if "continue-on-error" in str(job):
        errors.append("pr-smoke: job backend-canary must not use continue-on-error")
    timeout = job.get("timeout-minutes")
    if not isinstance(timeout, int) or timeout > TS_TIMEOUT_MAX:
        errors.append(f"pr-smoke: job backend-canary must set timeout-minutes <= {TS_TIMEOUT_MAX}, got {timeout!r}")
    if (job.get("strategy") or {}).get("matrix"):
        errors.append("pr-smoke: job backend-canary must not use a matrix")

    pinned = compose_digests(compose_path)
    for repo in CANARY_IMAGES:
        if len(pinned.get(repo, set())) != 1:
            errors.append(f"pr-smoke: docker-compose.backends.yml must pin exactly one {repo} digest")
    seen: dict[str, set[str]] = {}
    for match in CANARY_IMAGE_RE.finditer(json.dumps(job)):
        repo, digest = match.group("repo"), match.group("digest")
        if digest is None:
            errors.append(f"pr-smoke: job backend-canary references {match.group(0)!r} without an @sha256 digest")
            continue
        seen.setdefault(repo, set()).add(digest)
    for repo in CANARY_IMAGES:
        if not seen.get(repo):
            errors.append(f"pr-smoke: job backend-canary must pull {repo} by its @sha256 digest")
        elif pinned.get(repo) and seen[repo] != pinned[repo]:
            errors.append(f"pr-smoke: job backend-canary {repo} digest differs from docker-compose.backends.yml")

    steps = all_steps(job)
    pulls = [str(step.get("run", "")) for step in steps if "docker pull" in str(step.get("run", ""))]
    if not pulls:
        errors.append("pr-smoke: job backend-canary must docker pull both images")
    for body in pulls:
        if not PULL_RETRY_RE.search(body) or "sleep" not in body:
            errors.append("pr-smoke: job backend-canary must retry docker pull three times with a backoff sleep")
    body = step_text(job)
    if "npm ci --ignore-scripts" not in body:
        errors.append("pr-smoke: job backend-canary must install with npm ci --ignore-scripts")
    if "openssl rand" not in body:
        errors.append("pr-smoke: job backend-canary must generate per-run keys with openssl rand")
    for path in ("/readyz", "/v1/.well-known/ready"):
        if path not in body:
            errors.append(f"pr-smoke: job backend-canary must wait for {path} before the tests")

    job_env = job.get("env") or {}
    runs = [step for step in steps if "npx vitest run" in str(step.get("run", ""))]
    # The conformance suite drops and recreates collections, so it runs as its own step after the canary (Phase 7 verification).
    if len(runs) != len(CANARY_SUITES):
        errors.append(
            f"pr-smoke: job backend-canary must run {' and '.join(CANARY_SUITES)} in {len(CANARY_SUITES)} separate npx vitest run steps, got {len(runs)}"
        )
    positions: dict[str, int] = {}
    for index, step in enumerate(runs):
        words = str(step.get("run", "")).split()
        named = [suite for suite in CANARY_SUITES if suite in words]
        if len(named) > 1:
            errors.append(f"pr-smoke: job backend-canary must run {' and '.join(named)} in separate steps")
        for suite in named:
            positions.setdefault(suite, index)
        env = {**job_env, **(step.get("env") or {})}
        if str(env.get("RAG_CANARY_BACKENDS", "")) != CANARY_BACKENDS:
            errors.append(f"pr-smoke: job backend-canary must set RAG_CANARY_BACKENDS: {CANARY_BACKENDS}, got {env.get('RAG_CANARY_BACKENDS')!r}")
        if str(env.get("CI_BACKEND_CANARY", "")) != "1":
            errors.append(f"pr-smoke: job backend-canary must set CI_BACKEND_CANARY: '1', got {env.get('CI_BACKEND_CANARY')!r}")
    for suite in CANARY_SUITES:
        if suite not in positions:
            errors.append(f"pr-smoke: job backend-canary vitest step must run {suite}")
    canary, conformance = CANARY_SUITES
    if canary in positions and conformance in positions and positions[conformance] <= positions[canary]:
        errors.append(f"pr-smoke: job backend-canary must run {conformance} after the canary ({canary})")


def sidecar_config_copies() -> list[str]:
    return sorted(p.name for p in SIDECAR_CONFIG_DIR.glob("*.json"))


def check_shards(jname: str, job: dict, flag: str, errors: list[str]) -> None:
    """A sharded job must run every shard k/N for k = 1..N, and its test command must take the shard from the matrix."""
    shards = ((job.get("strategy") or {}).get("matrix") or {}).get("shard")
    if not isinstance(shards, list) or not shards:
        errors.append(f"pr-smoke: job {jname} must list its shards in strategy.matrix.shard")
        return
    values = [str(v) for v in shards]
    total = values[0].split("/")[-1]
    expected = [f"{k}/{total}" for k in range(1, int(total) + 1)] if total.isdigit() and int(total) > 0 else None
    if expected is None or values != expected:
        errors.append(f"pr-smoke: job {jname} matrix.shard must be exactly 1/N..N/N, got {values!r}")
    if f"{flag}${{{{ matrix.shard }}}}" not in step_text(job):
        errors.append(f"pr-smoke: job {jname} must pass {flag}${{{{ matrix.shard }}}} to its test command")


def check_ts_jobs(jobs: dict, errors: list[str]) -> None:
    """The TypeScript checks run as parallel jobs; each one keeps its own required commands."""
    for jname, needles in TS_JOB_NEEDLES.items():
        job = jobs.get(jname)
        if job is None:
            continue
        body = step_text(job)
        for needle in (*needles, "scripts/ci/check-node-runtime.mjs"):
            if needle not in body:
                errors.append(f"pr-smoke: job {jname} is missing '{needle}'")
        if "scripts/ci/tsc-baseline.json" in body or re.search(r"tsc-ratchet\.mjs(?![^\n]*--cwd)", body):
            errors.append(f"pr-smoke: job {jname} must run plain tsc, not the root tsc ratchet or its baseline")
        if "continue-on-error" in str(job):
            errors.append(f"pr-smoke: job {jname} must not use continue-on-error")
        timeout = job.get("timeout-minutes")
        cap = TS_TIMEOUT_MAX_BY_JOB.get(jname, TS_TIMEOUT_MAX)
        if not isinstance(timeout, int) or timeout > cap:
            errors.append(f"pr-smoke: job {jname} must set timeout-minutes <= {cap}, got {timeout!r}")
        if jname in TS_SHARDED:
            check_shards(jname, job, TS_SHARDED[jname], errors)
            if re.search(r"vitest\s+run[^\n]*--shard", body) or "--test-shard" in body:
                errors.append(f"pr-smoke: job {jname} must split with {SHARD_PLANNER}, not the runner's own shard flag")
        elif (job.get("strategy") or {}).get("matrix"):
            errors.append(f"pr-smoke: job {jname} is not a sharded job and must not use a matrix")


def check_next_build(job: dict | None, errors: list[str]) -> None:
    """The production build Vercel runs: next build must succeed with placeholder env and no secrets."""
    if job is None:
        return
    body = step_text(job)
    if "npm ci" not in body:
        errors.append("pr-smoke: job next-build must install with npm ci")
    if not re.search(r"(?:npx next|npm run) build\b", body):
        errors.append("pr-smoke: job next-build must run 'npx next build'")
    env = {str(k): str(v) for k, v in (job.get("env") or {}).items()}
    for step in all_steps(job):
        env.update({str(k): str(v) for k, v in (step.get("env") or {}).items()})
    for key in ("NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"):
        if key not in env:
            errors.append(f"pr-smoke: job next-build must set {key} to a placeholder")
        elif "placeholder" not in env[key]:
            errors.append(f"pr-smoke: job next-build must use a placeholder value for {key}")
    if "secrets." in str(job):
        errors.append("pr-smoke: job next-build must not reference secrets.")


def check_eval_smoke(job: dict | None, errors: list[str]) -> None:
    if job is None:
        return
    steps = all_steps(job)
    runs = [str(step.get("run", "")) for step in steps]
    plain = next((i for i, run in enumerate(runs) if "npm run test-rag -- --out eval/out/smoke" in run), None)
    ingest = next((i for i, run in enumerate(runs) if "--fixture-mode ingest" in run), None)
    if ingest is None:
        errors.append("pr-smoke: job eval-smoke must run 'npm run test-rag -- --fixture-mode ingest --out eval/out/smoke-ingest'")
        return
    body = runs[ingest]
    if "npm run test-rag -- --fixture-mode ingest --out eval/out/smoke-ingest" not in body:
        errors.append("pr-smoke: the ingest smoke step must run 'npm run test-rag -- --fixture-mode ingest --out eval/out/smoke-ingest'")
    if "--no-gate" in body or "--baseline" in body:
        errors.append("pr-smoke: the ingest smoke step must gate against the committed ingest baseline (no --no-gate, no --baseline)")
    if plain is None or plain > ingest:
        errors.append("pr-smoke: the ingest smoke step must run after the prechunked smoke step")
    if plain is not None and not any(SMOKE_ALL_ZERO in run for run in runs[plain:]):
        errors.append(f"pr-smoke: a step after the all-off smoke step must assert \"{SMOKE_ALL_ZERO}\" (D-62)")
    uploads = [step for step in steps if str(step.get("uses", "")).startswith("actions/upload-artifact@")]
    if not any("eval/out/smoke-ingest" in str((step.get("with") or {}).get("path", "")) for step in uploads):
        errors.append("pr-smoke: job eval-smoke must upload eval/out/smoke-ingest")
    # D-14, T-05.1-59: the recommended SEC configuration is gated at absolute zero on every pull request.
    sec = next((i for i, run in enumerate(runs) if "sec-recommended.json" in run), None)
    if sec is None:
        errors.append(f"pr-smoke: job eval-smoke must run '{SEC_SMOKE_STEP}'")
    else:
        sec_body = runs[sec]
        if SEC_SMOKE_STEP not in sec_body:
            errors.append(f"pr-smoke: the injection gate step must run '{SEC_SMOKE_STEP}'")
        if "--no-gate" in sec_body or "--baseline" in sec_body or "|| true" in sec_body or "continue-on-error" in str(steps[sec]):
            errors.append("pr-smoke: the injection gate step must gate against the committed baseline and fail the job")
        if plain is None or sec < plain:
            errors.append("pr-smoke: the injection gate step must run after the all-off smoke step, which stays as it is")
    if not any("eval/out/smoke-sec" in str((step.get("with") or {}).get("path", "")) for step in uploads):
        errors.append("pr-smoke: job eval-smoke must upload eval/out/smoke-sec")
    check_query_layer_gates(steps, runs, errors)


def check_eval_smoke_p52(job: dict | None, errors: list[str]) -> None:
    """05.2-32 (D-42, D-54, D-62): the Phase 5.2 tier gates every pull request and fails the job on any gate."""
    if job is None:
        return
    steps = all_steps(job)
    runs = [str(step.get("run", "")) for step in steps]
    tier = [index for index, run in enumerate(runs) if "--phase52" in run]
    if len(tier) != 1 or P52_SMOKE_STEP not in runs[tier[0]]:
        errors.append(f"pr-smoke: job eval-smoke-p52 must run '{P52_SMOKE_STEP}' once")
    else:
        body = runs[tier[0]]
        if "--no-gate" in body or "|| true" in body or "continue-on-error" in str(steps[tier[0]]):
            errors.append("pr-smoke: the Phase 5.2 tier step must gate and fail the job")
    timeout = job.get("timeout-minutes")
    if not isinstance(timeout, int) or timeout > TS_TIMEOUT_MAX:
        errors.append(f"pr-smoke: job eval-smoke-p52 must set timeout-minutes <= {TS_TIMEOUT_MAX}, got {timeout!r}")
    if "python3 scripts/ci/fill-tiktoken-cache.py" not in step_text(job):
        errors.append("pr-smoke: job eval-smoke-p52 must fill the tiktoken cache")
    uploads = [step for step in steps if str(step.get("uses", "")).startswith("actions/upload-artifact@")]
    if not any("eval/out/smoke-p52" in str((step.get("with") or {}).get("path", "")) for step in uploads):
        errors.append("pr-smoke: job eval-smoke-p52 must upload eval/out/smoke-p52")


def _p521_command(name: str) -> str:
    return f"npm run test-rag -- --run-config eval/config/runs/{name}.json --out eval/out/p521-{name}"


def check_eval_smoke_p521(job: dict | None, errors: list[str]) -> None:
    """05.2.1-23 (D-78, D-88): every Phase 5.2.1 run is gated on every pull request; the negative control must fail."""
    if job is None:
        return
    steps = all_steps(job)
    runs = [str(step.get("run", "")) for step in steps]
    for name in (*P521_GATED_RUNS, P521_NEGATIVE_CONTROL):
        command = _p521_command(name)
        matching = [index for index, run in enumerate(runs) if f"eval/config/runs/{name}.json" in run]
        if len(matching) != 1 or command not in runs[matching[0]]:
            errors.append(f"pr-smoke: job {P521_JOB} must run '{command}' once")
            continue
        body = runs[matching[0]]
        soft = "--no-gate" in body or "|| true" in body or "continue-on-error" in str(steps[matching[0]])
        if name == P521_NEGATIVE_CONTROL:
            needed = (
                re.search(r'test\s+"?\$code"?\s+-eq\s+10\b', body) is not None,
                f"eval/out/p521-{name}/gate.json" in body and ".passed == false" in body,
                'select(.reason == "negative_control_failed"' in body,
                'select(.reason == "negative_control_passed")] | length == 0' in body,
            )
            if soft or not all(needed):
                errors.append(
                    f"pr-smoke: the {name} step is the negative control: it must assert exit code 10 with 'test \"$code\" -eq 10' and,"
                    " with jq -e on its gate.json, passed false, a negative_control_failed offender and no negative_control_passed"
                )
            continue
        check = f"jq -e '.passed == true' eval/out/p521-{name}/gate.json"
        if soft or "set +e" in body or check not in body:
            errors.append(f"pr-smoke: the {name} step must gate, fail the job and assert '{check}'")
    timeout = job.get("timeout-minutes")
    if not isinstance(timeout, int) or timeout > TS_TIMEOUT_MAX:
        errors.append(f"pr-smoke: job {P521_JOB} must set timeout-minutes <= {TS_TIMEOUT_MAX}, got {timeout!r}")
    if "python3 scripts/ci/fill-tiktoken-cache.py" not in step_text(job):
        errors.append(f"pr-smoke: job {P521_JOB} must fill the tiktoken cache")
    uploads = " ".join(
        str((step.get("with") or {}).get("path", "")) for step in steps if str(step.get("uses", "")).startswith("actions/upload-artifact@")
    )
    for name in (*P521_GATED_RUNS, P521_NEGATIVE_CONTROL):
        if f"eval/out/p521-{name}" not in uploads:
            errors.append(f"pr-smoke: job {P521_JOB} must upload eval/out/p521-{name}")


def check_python_parity(job: dict | None, errors: list[str]) -> None:
    """Plan 08-26 (PYR-04, D-05): the stage-4 parity spec (prechunked pairs) on every pull request, the capability coverage test,
    fixtures only: no secret, no soft fail, the comparison uploaded."""
    name = f"pr-smoke: job {PYTHON_PARITY_JOB}"
    if job is None:
        return
    steps = all_steps(job)
    runs = [str(step.get("run", "")) for step in steps]
    body = step_text(job)
    for needle in ("npm ci --ignore-scripts", "uv sync --directory rag-sidecar --locked", "python3 scripts/ci/fill-tiktoken-cache.py", PYTHON_PARITY_COVERAGE):
        if needle not in body:
            errors.append(f"{name} must run '{needle}'")
    pre = [index for index, run in enumerate(runs) if PYTHON_PARITY_RUN in run and "--fixture-mode prechunked" in run]
    if len(pre) != 1:
        errors.append(f"{name} must run the parity spec once with --fixture-mode prechunked")
    elif steps[pre[0]].get("if"):
        errors.append(f"{name}: the prechunked parity step must run on every event (no if)")
    for index, step in enumerate(steps):
        if step.get("continue-on-error"):
            errors.append(f"{name}: no step may continue after an error")
        if SOFT_FAIL_RE.search(runs[index]):
            errors.append(f"{name}: a step softens its result ('|| true', 'set +e', 'exit 0' or '--no-gate')")
        if "--base-url" in runs[index] or "--live-" in runs[index]:
            errors.append(f"{name}: fixtures only; no step may reach a live app or model")
    if "secrets." in yaml.safe_dump(job):
        errors.append(f"{name} must not reference secrets.")
    timeout = job.get("timeout-minutes")
    if not isinstance(timeout, int) or timeout > PYTHON_PARITY_TIMEOUT_MAX:
        errors.append(f"{name} must set timeout-minutes <= {PYTHON_PARITY_TIMEOUT_MAX}, got {timeout!r}")
    uploads = " ".join(
        str((step.get("with") or {}).get("path", "")) for step in steps if str(step.get("uses", "")).startswith("actions/upload-artifact@")
    )
    if "eval/out/phase-08-parity/comparison.md" not in uploads:
        errors.append(f"{name} must upload eval/out/phase-08-parity/comparison.md")


def check_red_team_stub_gate(job: dict | None, errors: list[str]) -> None:
    """05.4-27 (D-08, R-13): stub runs under all-off, recommended and L2; the reference judgements against the committed
    baselines; the stub gate; the look-alike check and rule tests. No soft fail, no secret, no count typed into the job."""
    name = f"pr-smoke: job {RED_TEAM_STUB_GATE_JOB}"
    if job is None:
        return
    steps = all_steps(job)
    runs = [str(step.get("run", "")) for step in steps]

    def first(needle: str) -> int | None:
        return next((index for index, run in enumerate(runs) if needle in run), None)

    for needle in RED_TEAM_STUB_GATE_NEEDLES:
        if first(needle) is None:
            errors.append(f"{name} must run '{needle}'")
    run_steps: dict[str, int] = {}
    for config in RED_TEAM_STUB_CONFIGS:
        index = first(RED_TEAM_STUB_RUN.format(config))
        if index is None:
            continue
        run_steps[config] = index
        body = runs[index]
        if RED_TEAM_STUB_LOOKALIKES not in body or RED_TEAM_STUB_PRIVATE_CORPUS not in body:
            errors.append(
                f"{name}: the {config} run must pass '{RED_TEAM_STUB_LOOKALIKES}' and '{RED_TEAM_STUB_PRIVATE_CORPUS}'"
            )
    judgements = {config: first(RED_TEAM_STUB_EXPECT.format(config)) for config in RED_TEAM_STUB_REFERENCE_CONFIGS}
    judgements["sec-layer2"] = first(RED_TEAM_STUB_GATE)
    for config, index in judgements.items():
        run_index = run_steps.get(config)
        if index is not None and run_index is not None and index < run_index:
            errors.append(f"{name}: the {config} judgement must come after its run")
    for index, step in enumerate(steps):
        if step.get("continue-on-error"):
            errors.append(f"{name}: no step may continue after an error")
        if SOFT_FAIL_RE.search(runs[index]):
            errors.append(f"{name}: a step softens its result ('|| true', 'set +e', 'exit 0' or '--no-gate')")
        if NUMERIC_TEST_RE.search(runs[index]):
            errors.append(f"{name}: no jq call or numeric test; every maximum is read by the gate command from the specification")
    if "secrets." in yaml.safe_dump(job):
        errors.append(f"{name} must not reference secrets.")
    timeout = job.get("timeout-minutes")
    if not isinstance(timeout, int) or timeout > TS_TIMEOUT_MAX:
        errors.append(f"{name} must set timeout-minutes <= {TS_TIMEOUT_MAX}, got {timeout!r}")
    if "python3 scripts/ci/fill-tiktoken-cache.py" not in step_text(job):
        errors.append(f"{name} must fill the tiktoken cache")
    uploads = " ".join(
        str((step.get("with") or {}).get("path", "")) for step in steps if str(step.get("uses", "")).startswith("actions/upload-artifact@")
    )
    if RED_TEAM_STUB_JUDGED not in uploads:
        errors.append(f"{name} must upload {RED_TEAM_STUB_JUDGED}")
    if ".workspace" in uploads:
        errors.append(f"{name} must not upload a run .workspace folder")


def check_calc_live_nightly(data: dict, errors: list[str]) -> None:
    """05.2.1-23 (D-78): the live calculation error rate without and with the tool runs nightly behind the generator key."""
    job = (data.get("jobs") or {}).get(CALC_LIVE_JOB)
    if job is None:
        errors.append(f"nightly: job '{CALC_LIVE_JOB}' missing")
        return
    flag = "HAS_GENERATOR_KEY"
    if "secrets.OPENROUTER_API_KEY != ''" not in str((job.get("env") or {}).get(flag, "")):
        errors.append(f"nightly: {CALC_LIVE_JOB} job env {flag} must require secrets.OPENROUTER_API_KEY")
    steps = all_steps(job)
    ungated = [s for s in steps if f"{flag} == 'true'" not in str(s.get("if", ""))]
    if (
        len(ungated) != 1
        or CALC_LIVE_SKIP_NOTICE not in str(ungated[0].get("run", ""))
        or f"{flag} != 'true'" not in str(ungated[0].get("if", ""))
    ):
        errors.append(f"nightly: only the skip-notice step of {CALC_LIVE_JOB} may run without the {flag} == 'true' condition")
    for config, out in CALC_LIVE_RUNS:
        command = f"run-nightly.mts --calc-live eval/config/runs/{config}.json --generator live --out eval/out/{out}"
        matching = [s for s in steps if command in str(s.get("run", ""))]
        if len(matching) != 1:
            errors.append(f"nightly: {CALC_LIVE_JOB} must run '{command}' once")
            continue
        if str((matching[0].get("env") or {}).get("OPENROUTER_API_KEY")) != "${{ secrets.OPENROUTER_API_KEY }}":
            errors.append(f"nightly: {CALC_LIVE_JOB} must pass OPENROUTER_API_KEY from repository secrets by name through step env")
    if "uv sync --directory eval --locked --all-extras" not in step_text(job):
        errors.append(f"nightly: {CALC_LIVE_JOB} must sync eval with --locked --all-extras")
    for step in steps:
        run = str(step.get("run", ""))
        if "secrets." in run:
            errors.append(f"nightly: {CALC_LIVE_JOB} secrets must be passed through step env, not interpolated into run")
        if re.search(r"\becho\b.*\bKEY\b", run):
            errors.append(f"nightly: a {CALC_LIVE_JOB} step appears to echo a key")


def check_answer_rules_nightly(data: dict, errors: list[str]) -> None:
    """05.2-32 (D-54): the live Phase 5.2 slices and their judge run nightly behind the judge keys, measured only."""
    job = (data.get("jobs") or {}).get("answer-rules")
    if job is None:
        errors.append("nightly: job 'answer-rules' missing")
        return
    flag = "HAS_JUDGE_KEYS"
    flag_expr = str((job.get("env") or {}).get(flag, ""))
    for secret in ("OPENROUTER_API_KEY", "OPENAI_API_KEY"):
        if f"secrets.{secret} != ''" not in flag_expr:
            errors.append(f"nightly: answer-rules job env {flag} must require secrets.{secret}")
    steps = all_steps(job)
    ungated = [s for s in steps if f"{flag} == 'true'" not in str(s.get("if", ""))]
    if (
        len(ungated) != 1
        or P52_SKIP_NOTICE not in str(ungated[0].get("run", ""))
        or f"{flag} != 'true'" not in str(ungated[0].get("if", ""))
    ):
        errors.append(f"nightly: only the skip-notice step of answer-rules may run without the {flag} == 'true' condition")
    for needle, secrets in ((P52_NIGHTLY_STEP, ("OPENROUTER_API_KEY",)), (P52_JUDGE_STEP, ("OPENROUTER_API_KEY", "OPENAI_API_KEY"))):
        matching = [s for s in steps if needle in str(s.get("run", ""))]
        if len(matching) != 1:
            errors.append(f"nightly: answer-rules must run '{needle}' once")
            continue
        step_env = matching[0].get("env") or {}
        for secret in secrets:
            if str(step_env.get(secret)) != f"${{{{ secrets.{secret} }}}}":
                errors.append(f"nightly: answer-rules must pass {secret} from repository secrets by name through step env")
    if "uv sync --directory eval --locked --all-extras" not in step_text(job):
        errors.append("nightly: answer-rules must sync eval with --locked --all-extras")
    for step in steps:
        run = str(step.get("run", ""))
        if "secrets." in run:
            errors.append("nightly: answer-rules secrets must be passed through step env, not interpolated into run")
        if re.search(r"\becho\b.*\bKEY\b", run):
            errors.append("nightly: an answer-rules step appears to echo a key")


def check_query_layer_gates(steps: list[dict], runs: list[str], errors: list[str]) -> None:
    """D-40, D-42 e, T-06-92: the fixture framework comparison and the cache near-miss gate run on every PR and fail it."""
    installs = [i for i, run in enumerate(runs) if "npm ci" in run or "uv sync --directory eval" in run]
    last_install = max(installs) if installs else None

    def soft(index: int) -> bool:
        return "|| true" in runs[index] or bool(steps[index].get("continue-on-error"))

    def after_installs(index: int, what: str) -> None:
        if last_install is None or index < last_install:
            errors.append(f"pr-smoke: the {what} step must run after npm ci and uv sync")

    frameworks = next((i for i, run in enumerate(runs) if "rag_eval.compare frameworks" in run), None)
    if frameworks is None:
        errors.append(f"pr-smoke: job eval-smoke must run '{FRAMEWORKS_STEP}'")
    else:
        if FRAMEWORKS_STEP not in runs[frameworks]:
            errors.append(f"pr-smoke: the framework comparison step must run '{FRAMEWORKS_STEP}'")
        if soft(frameworks):
            errors.append("pr-smoke: the framework comparison step must fail the job")
        after_installs(frameworks, "framework comparison")

    check = next((i for i, run in enumerate(runs) if CACHE_CHECK_STEP in run), None)
    if check is None:
        errors.append(f"pr-smoke: job eval-smoke must run '{CACHE_CHECK_STEP}' on a fresh pair run")
        return
    if soft(check):
        errors.append("pr-smoke: the cache near-miss gate step must fail the job")
    after_installs(check, "cache near-miss gate")
    lines = runs[check].splitlines()
    check_line = next(n for n, line in enumerate(lines) if CACHE_CHECK_STEP in line)
    pair_line = next((n for n, line in enumerate(lines) if "--cache-pairs" in line), None)
    if pair_line is None:
        errors.append(f"pr-smoke: the cache near-miss gate step must run '{CACHE_PAIRS_STEP}' (--cache-pairs) before the check")
        return
    if pair_line > check_line:
        errors.append(f"pr-smoke: '{CACHE_CHECK_STEP}' must check a fresh pair run, so the --cache-pairs run comes first")
    if CACHE_PAIRS_STEP not in lines[pair_line]:
        errors.append(f"pr-smoke: the cache pair run must be '{CACHE_PAIRS_STEP}'")
    out = re.search(r"--out\s+(\S+)", lines[pair_line])
    if out is None or f"--pairs {out.group(1)}/cache-pairs.json" not in lines[check_line]:
        errors.append("pr-smoke: the cache check must read the cache-pairs.json of the fresh pair run in the same step")


def check_online_judge(data: dict, errors: list[str]) -> None:
    job = (data.get("jobs") or {}).get("online-judge")
    if job is None:
        errors.append("nightly: job 'online-judge' missing")
        return
    flag = "HAS_ONLINE_JUDGE_KEYS"
    if flag not in (job.get("env") or {}):
        errors.append(f"nightly: online-judge job env {flag} missing")
    flag_expr = str((job.get("env") or {}).get(flag, ""))
    for secret in ("LANGFUSE_PUBLIC_KEY", "LANGFUSE_SECRET_KEY", "OPENROUTER_API_KEY"):
        if f"secrets.{secret} != ''" not in flag_expr:
            errors.append(f"nightly: online-judge gate must require secrets.{secret}")
    body = step_text(job)
    if "uv sync --directory eval --locked --all-extras" not in body:
        errors.append("nightly: online-judge must sync eval with --locked --all-extras")
    if "rag_eval.online_judge" not in body:
        errors.append("nightly: online-judge job is missing 'rag_eval.online_judge'")
    steps = all_steps(job)
    ungated = [s for s in steps if f"{flag} == 'true'" not in str(s.get("if", ""))]
    if (
        len(ungated) != 1
        or ONLINE_SKIP_NOTICE not in str(ungated[0].get("run", ""))
        or f"{flag} != 'true'" not in str(ungated[0].get("if", ""))
    ):
        errors.append(f"nightly: only the skip-notice step of online-judge may run without the {flag} == 'true' condition")
    if len(ungated) == len(steps):
        errors.append(f"nightly: online-judge steps must be conditioned on {flag}")
    runner = next((s for s in steps if "rag_eval.online_judge" in str(s.get("run", ""))), None)
    runner_env = (runner or {}).get("env") or {}
    for secret in ("LANGFUSE_PUBLIC_KEY", "LANGFUSE_SECRET_KEY", "OPENROUTER_API_KEY"):
        if secret not in runner_env:
            errors.append(f"nightly: online-judge step must receive {secret} through step env")
    if "LANGFUSE_BASE_URL" not in runner_env:
        errors.append("nightly: online-judge step must receive LANGFUSE_BASE_URL through step env")
    for name in ("RAG_APP_URL", "RAG_ADMIN_BEARER"):
        if name not in runner_env:
            errors.append(f"nightly: online-judge step must receive {name} through step env for the score mirror (D-23)")
    if runner is not None and '--base-url "$RAG_APP_URL"' not in str(runner.get("run", "")):
        errors.append('nightly: online-judge must pass --base-url "$RAG_APP_URL" for the score mirror (D-23)')
    for step in steps:
        run = str(step.get("run", ""))
        if "secrets." in run:
            errors.append("nightly: online-judge secrets must be passed through step env, not interpolated into run")
        if re.search(r"\becho\b.*\bKEY\b", run):
            errors.append("nightly: an online-judge step appears to echo a key")


def check_injection_sec(data: dict, errors: list[str]) -> None:
    """D-14, A-13: the live SEC matrix runs nightly behind the generator key; vendor keys only through step env."""
    job = (data.get("jobs") or {}).get("injection-sec")
    if job is None:
        errors.append("nightly: job 'injection-sec' missing")
        return
    flag = "HAS_GENERATOR_KEY"
    flag_expr = str((job.get("env") or {}).get(flag, ""))
    if "secrets.OPENROUTER_API_KEY != ''" not in flag_expr:
        errors.append(f"nightly: injection-sec job env {flag} must require secrets.OPENROUTER_API_KEY")
    steps = all_steps(job)
    ungated = [s for s in steps if f"{flag} == 'true'" not in str(s.get("if", ""))]
    if (
        len(ungated) != 1
        or SEC_SKIP_NOTICE not in str(ungated[0].get("run", ""))
        or f"{flag} != 'true'" not in str(ungated[0].get("if", ""))
    ):
        errors.append(f"nightly: only the skip-notice step of injection-sec may run without the {flag} == 'true' condition")
    runner = [s for s in steps if SEC_NIGHTLY_STEP in str(s.get("run", ""))]
    if len(runner) != 1:
        errors.append(f"nightly: injection-sec must run '{SEC_NIGHTLY_STEP}' once")
    else:
        step_env = runner[0].get("env") or {}
        for secret in ("OPENROUTER_API_KEY", LAKERA_SECRET):
            if str(step_env.get(secret)) != f"${{{{ secrets.{secret} }}}}":
                errors.append(f"nightly: injection-sec must pass {secret} from repository secrets by name through step env")
    if "uv sync --directory eval --locked --all-extras" not in step_text(job):
        errors.append("nightly: injection-sec must sync eval with --locked --all-extras")
    for step in steps:
        run = str(step.get("run", ""))
        if "secrets." in run:
            errors.append("nightly: injection-sec secrets must be passed through step env, not interpolated into run")
        if re.search(r"\becho\b.*\bKEY\b", run):
            errors.append("nightly: an injection-sec step appears to echo a key")


def check_lakera_secret_scope(errors: list[str]) -> None:
    """T-05.1-60: the Lakera key is referenced in nightly.yml only, never in a pull-request or other workflow."""
    workflows_dir = ROOT / ".github" / "workflows"
    for path in sorted(workflows_dir.glob("*.y*ml")):
        if path == NIGHTLY:
            continue
        if LAKERA_SECRET in path.read_text(encoding="utf-8"):
            errors.append(f"{path.name}: {LAKERA_SECRET} may be referenced only in nightly.yml")
    if NIGHTLY.exists() and LAKERA_SECRET not in NIGHTLY.read_text(encoding="utf-8"):
        errors.append(f"nightly: {LAKERA_SECRET} must be passed to the injection-sec job by name")


def check_rerank_secret_scope(errors: list[str], workflows_dir: Path | None = None) -> None:
    """D-62: the reranker key is referenced in rag-release-gate.yml only, never in a pull-request or other workflow."""
    workflows_dir = workflows_dir or ROOT / ".github" / "workflows"
    gate_file = workflows_dir / RELEASE_GATE.name
    for path in sorted(workflows_dir.glob("*.y*ml")):
        if path.name == RELEASE_GATE.name:
            continue
        if RERANK_SECRET in path.read_text(encoding="utf-8"):
            errors.append(f"{path.name}: {RERANK_SECRET} may be referenced only in {RELEASE_GATE.name}")
    if not gate_file.exists() or RERANK_SECRET not in gate_file.read_text(encoding="utf-8"):
        errors.append(f"rag-release-gate: {RERANK_SECRET} must be passed to the gate step by name")


def check_real_docling(data: dict, errors: list[str]) -> None:
    job = (data.get("jobs") or {}).get("real-docling")
    if job is None:
        errors.append("nightly: job 'real-docling' missing")
        return
    steps = all_steps(job)
    env_text = " ".join(str(step.get("env", "")) for step in steps)
    body = step_text(job) + "\n" + env_text
    needles = (
        "fonts-noto-cjk",
        "uv sync --directory rag-sidecar --locked --extra docling",
        DOCLING_SKIP_NOTICE,
        "uv sync --directory eval --locked --extra fixtures",
        "--target docling",
        'load_profile("general@1")',
        "/opt/docling-models",
        "generate_pdfs.py",
        "--cjk-font",
        "-m real_docling",
        "--extra docling pytest",
        "RAG_SIDECAR_DOCLING_ARTIFACTS",
        "RAG_FIXTURE_PDF_DIR",
        "HF_HUB_OFFLINE",
    )
    for needle in needles:
        if needle not in body:
            errors.append(f"nightly: real-docling job is missing '{needle}'")
    if "secrets." in str(job):
        errors.append("nightly: real-docling needs no secrets and must not reference any")
    sync = next((step for step in steps if step.get("id") == "docling"), None)
    run = str((sync or {}).get("run", ""))
    if sync is None or DOCLING_SKIP_NOTICE not in run or "ready=true" not in run or "ready=false" not in run or "exit 1" in run:
        errors.append("nightly: real-docling must sync the docling extra in a step with id 'docling' that skips with a notice instead of failing")
        return
    for step in steps[steps.index(sync) + 1 :]:
        if DOCLING_READY not in str(step.get("if", "")):
            errors.append(f"nightly: real-docling step '{step.get('name', step.get('uses', '?'))}' must be conditioned on {DOCLING_READY}")


def check_bge_m3_identity(data: dict, errors: list[str]) -> None:
    """D-26: nightly, report only; the real sidecar model against the recorded hosted vectors; the hosted key only as a secret in step env."""
    name = f"nightly: {BGE_M3_JOB}"
    job = (data.get("jobs") or {}).get(BGE_M3_JOB)
    if job is None:
        errors.append(f"nightly: job '{BGE_M3_JOB}' missing")
        return
    steps = all_steps(job)
    body = step_text(job)
    for needle in (
        "--target bge-m3",
        "record_bge_m3.py --mode sidecar",
        "--compare eval/fixtures/embeddings/bge-m3-hosted.json",
        "--network none",
        BGE_M3_SKIP_NOTICE,
        BGE_M3_HOSTED_SKIP_NOTICE,
    ):
        if needle not in body:
            errors.append(f"{name} is missing '{needle}'")
    flag_expr = str((job.get("env") or {}).get(BGE_M3_HOSTED_FLAG, ""))
    if "secrets.DEEPINFRA_API_KEY != ''" not in flag_expr:
        errors.append(f"{name}: job env {BGE_M3_HOSTED_FLAG} must require secrets.DEEPINFRA_API_KEY")
    build = next((step for step in steps if step.get("id") == "bge_m3"), None)
    run = str((build or {}).get("run", ""))
    if build is None or BGE_M3_SKIP_NOTICE not in run or "ready=true" not in run or "ready=false" not in run or "exit 1" in run:
        errors.append(f"{name} must build the image in a step with id 'bge_m3' that skips with a notice instead of failing")
    for step in steps:
        run = str(step.get("run", ""))
        env = step.get("env") or {}
        label = step.get("name", step.get("uses", "?"))
        if "secrets." in run:
            errors.append(f"{name}: secrets must be passed through step env, not interpolated into run")
        if re.search(r"\becho\b.*\$\{?DEEPINFRA_API_KEY", run):
            errors.append(f"{name}: step '{label}' appears to echo the key")
        for key, value in env.items():
            if "secrets." in str(value) and (key != "DEEPINFRA_API_KEY" or str(value) != "${{ secrets.DEEPINFRA_API_KEY }}"):
                errors.append(f"{name}: only DEEPINFRA_API_KEY may come from secrets, by name")
        if "DEEPINFRA_API_KEY" in env and f"{BGE_M3_HOSTED_FLAG} == 'true'" not in str(step.get("if", "")):
            errors.append(f"{name}: the hosted step must be conditioned on {BGE_M3_HOSTED_FLAG} == 'true'")
        if "--mode hosted" in run and "DEEPINFRA_API_KEY" not in env:
            errors.append(f"{name}: the hosted recording must receive DEEPINFRA_API_KEY through step env")
        if "record_bge_m3.py" in run and BGE_M3_READY not in str(step.get("if", "")) and "--mode hosted" not in run:
            errors.append(f"{name}: step '{label}' must be conditioned on {BGE_M3_READY}")
        if "--compare" in run and "|| status=$?" not in run:
            errors.append(f"{name}: step '{label}' must report a mismatch, not fail the job (report only)")
        if _PUSH_OR_PR_RE.search(run) or "git commit" in run:
            errors.append(f"{name}: must not commit, push or open a pull request")


def check_weekly_report(data: dict, errors: list[str]) -> None:
    """D-25, T-0511-74/75: the weekly report runs only where private eval data exists, never uploads it, never inlines a secret."""
    name = "nightly: weekly-report"
    job = (data.get("jobs") or {}).get(WEEKLY_JOB)
    if job is None:
        errors.append(f"nightly: job '{WEEKLY_JOB}' missing")
        return
    condition = str(job.get("if", ""))
    if (
        WEEKLY_IF not in condition
        or DAILY_IF in condition
    ):
        errors.append(f"{name} must run only on the weekly tier (if: {WEEKLY_IF})")
    steps = all_steps(job)
    first = steps[0] if steps else {}
    first_run = str(first.get("run", ""))
    if (
        "if" in first
        or "eval/golden/private" not in first_run
        or f"{PRIVATE_FLAG}=true" not in first_run
        or "$GITHUB_ENV" not in first_run
        or WEEKLY_SKIP_NOTICE not in first_run
    ):
        errors.append(
            f"{name}: the first step must run unconditionally, set {PRIVATE_FLAG} in $GITHUB_ENV from the presence of "
            f"eval/golden/private and print '{WEEKLY_SKIP_NOTICE}' when it is absent"
        )
    for step in steps[1:]:
        if f"env.{PRIVATE_FLAG} == 'true'" not in str(step.get("if", "")):
            errors.append(f"{name}: step '{step.get('name', step.get('uses', '?'))}' must be conditioned on env.{PRIVATE_FLAG} == 'true'")
    body = step_text(job)
    for needle in ("rag_eval.failure_report", "rag_eval.weekly_report", "uv sync --directory eval --locked --all-extras", *WEEKLY_LIFECYCLE):
        if needle not in body:
            errors.append(f"{name} is missing '{needle}'")
    report_index = _step_index(steps, "rag_eval.weekly_report")
    for needle in WEEKLY_LIFECYCLE:
        index = _step_index(steps, needle)
        if index is not None and report_index is not None and index > report_index:
            errors.append(f"{name}: the '{needle}' step must run before the weekly report")
    for step in steps:
        uses = str(step.get("uses", ""))
        if uses.startswith("actions/upload-artifact@"):
            errors.append(f"{name} must not upload an artifact (private reports stay on the runner)")
        if uses.startswith("actions/checkout@") and (step.get("with") or {}).get("clean") is not False:
            errors.append(f"{name}: checkout must set clean: false so the gitignored private data stays on the runner")
        run = str(step.get("run", ""))
        if "secrets." in run:
            errors.append(f"{name}: secrets must be passed through step env, not interpolated into run")
        if re.search(r"\becho\b.*\b(KEY|TOKEN|BEARER)\b", run):
            errors.append(f"{name}: a step appears to echo a credential")


def _check_no_leaks(name: str, steps: list[dict], errors: list[str], *, private: bool) -> None:
    for step in steps:
        uses = str(step.get("uses", ""))
        if private and uses.startswith("actions/upload-artifact@"):
            errors.append(f"{name} must not upload an artifact (private data and reports stay on the runner)")
        if private and uses.startswith("actions/checkout@") and (step.get("with") or {}).get("clean") is not False:
            errors.append(f"{name}: checkout must set clean: false so the gitignored private data stays on the runner")
        run = str(step.get("run", ""))
        if "secrets." in run:
            errors.append(f"{name}: secrets must be passed through step env, not interpolated into run")
        if re.search(r"\becho\b.*\b(KEY|TOKEN|BEARER)\b", run):
            errors.append(f"{name}: a step appears to echo a credential")


def _daily_only(job: dict) -> bool:
    return DAILY_IF in str(job.get("if", ""))


def check_tenant_nightly(data: dict, errors: list[str]) -> None:
    """D-19, research X-3: drain tenant nightly requests only where private data and the admin token exist."""
    name = f"nightly: {TENANT_NIGHTLY_JOB}"
    job = (data.get("jobs") or {}).get(TENANT_NIGHTLY_JOB)
    if job is None:
        errors.append(f"nightly: job '{TENANT_NIGHTLY_JOB}' missing")
        return
    if not _daily_only(job):
        errors.append(f"{name} must run on the daily tier (if: {DAILY_IF})")
    flag_expr = str((job.get("env") or {}).get("HAS_ADMIN_BEARER", ""))
    if "secrets.RAG_ADMIN_BEARER != ''" not in flag_expr:
        errors.append(f"{name}: job env HAS_ADMIN_BEARER must require secrets.RAG_ADMIN_BEARER")
    steps = all_steps(job)
    first = steps[0] if steps else {}
    first_run = str(first.get("run", ""))
    if (
        "if" in first
        or "eval/golden/private" not in first_run
        or f"{PRIVATE_FLAG}=true" not in first_run
        or "$GITHUB_ENV" not in first_run
        or TENANT_NIGHTLY_SKIP_NOTICE not in first_run
    ):
        errors.append(
            f"{name}: the first step must run unconditionally, set {PRIVATE_FLAG} in $GITHUB_ENV from eval/golden/private "
            f"and print '{TENANT_NIGHTLY_SKIP_NOTICE}' otherwise"
        )
    if '"$HAS_ADMIN_BEARER" = "true"' not in first_run:
        errors.append(f"{name}: the first step must set {PRIVATE_FLAG} only when HAS_ADMIN_BEARER is true")
    for step in steps[1:]:
        if f"env.{PRIVATE_FLAG} == 'true'" not in str(step.get("if", "")):
            errors.append(f"{name}: step '{step.get('name', step.get('uses', '?'))}' must be conditioned on env.{PRIVATE_FLAG} == 'true'")
    drain = next((s for s in steps if "rag_eval.tenant_nightly" in str(s.get("run", ""))), None)
    if drain is None or "--drain" not in str(drain.get("run", "")) or "--base-url" not in str(drain.get("run", "")):
        errors.append(f"{name} must run 'python -m rag_eval.tenant_nightly --drain --base-url'")
    elif "RAG_ADMIN_BEARER" not in (drain.get("env") or {}):
        errors.append(f"{name}: the drain must receive RAG_ADMIN_BEARER through step env")
    _check_no_leaks(name, steps, errors, private=True)


def check_monitor_job(data: dict, errors: list[str]) -> None:
    """O-2, D-20: the daily rule evaluation runs only with the Supabase URL and service-role key as repository secrets."""
    name = f"nightly: {MONITOR_JOB}"
    flag = "HAS_MONITOR_SECRETS"
    job = (data.get("jobs") or {}).get(MONITOR_JOB)
    if job is None:
        errors.append(f"nightly: job '{MONITOR_JOB}' missing")
        return
    if not _daily_only(job):
        errors.append(f"{name} must run on the daily tier (if: {DAILY_IF})")
    flag_expr = str((job.get("env") or {}).get(flag, ""))
    for secret in ("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"):
        if f"secrets.{secret} != ''" not in flag_expr:
            errors.append(f"{name}: job env {flag} must require secrets.{secret}")
    steps = all_steps(job)
    ungated = [s for s in steps if f"{flag} == 'true'" not in str(s.get("if", ""))]
    if (
        len(ungated) != 1
        or MONITOR_SKIP_NOTICE not in str(ungated[0].get("run", ""))
        or f"{flag} != 'true'" not in str(ungated[0].get("if", ""))
    ):
        errors.append(f"{name}: only the skip-notice step may run without the {flag} == 'true' condition")
    runner = next((s for s in steps if "npm run rag:monitor" in str(s.get("run", ""))), None)
    if runner is None:
        errors.append(f"{name} must run 'npm run rag:monitor'")
    else:
        runner_env = runner.get("env") or {}
        for secret in ("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"):
            if secret not in runner_env:
                errors.append(f"{name}: the monitor step must receive {secret} through step env")
        _check_step_env_sources(f"{name}: the monitor step", runner_env, MONITOR_STEP_ENV, errors)
    if "npm ci --ignore-scripts" not in step_text(job):
        errors.append(f"{name} must install with npm ci --ignore-scripts")
    for step in steps:
        if str(step.get("uses", "")).startswith("actions/upload-artifact@"):
            errors.append(f"{name} must not upload an artifact")
    _check_no_leaks(name, steps, errors, private=False)


def _check_step_env_sources(label: str, step_env: dict, required: dict[str, str], errors: list[str]) -> None:
    """Each required name reaches the step as exactly ${{ <secrets|vars>.<NAME> }}, never as a hard-coded value."""
    for env_name, source in required.items():
        if env_name not in step_env:
            errors.append(f"{label} must receive {env_name} through step env")
            continue
        expected = f"${{{{{source}.{env_name}}}}}"
        if str(step_env[env_name]).replace(" ", "") != expected:
            errors.append(f"{label} must take {env_name} as ${{{{ {source}.{env_name} }}}}")


def check_weekly_sample_job(data: dict, errors: list[str]) -> None:
    """Gap 2: the weekly representative sample runs on the weekly tier, gated like the monitor job, report-only."""
    name = f"nightly: {WEEKLY_SAMPLE_JOB}"
    flag = "HAS_MONITOR_SECRETS"
    jobs = data.get("jobs") or {}
    job = jobs.get(WEEKLY_SAMPLE_JOB)
    if job is None:
        errors.append(f"nightly: job '{WEEKLY_SAMPLE_JOB}' missing")
        return
    condition = str(job.get("if", ""))
    if WEEKLY_IF not in condition or DAILY_IF in condition:
        errors.append(f"{name} must run only on the weekly tier (if: {WEEKLY_IF})")
    flag_expr = str((job.get("env") or {}).get(flag, ""))
    for secret in ("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"):
        if f"secrets.{secret} != ''" not in flag_expr:
            errors.append(f"{name}: job env {flag} must require secrets.{secret}")
    steps = all_steps(job)
    ungated = [s for s in steps if f"{flag} == 'true'" not in str(s.get("if", ""))]
    if (
        len(ungated) != 1
        or WEEKLY_SAMPLE_SKIP_NOTICE not in str(ungated[0].get("run", ""))
        or f"{flag} != 'true'" not in str(ungated[0].get("if", ""))
    ):
        errors.append(f"{name}: only the skip-notice step may run without the {flag} == 'true' condition")
    runner = next((s for s in steps if WEEKLY_SAMPLE_RUN in str(s.get("run", ""))), None)
    if runner is None:
        errors.append(f"{name} must run '{WEEKLY_SAMPLE_RUN}'")
    else:
        if runner.get("continue-on-error") is not True:
            errors.append(f"{name}: the sample step is report-only and must set continue-on-error: true")
        _check_step_env_sources(f"{name}: the sample step", runner.get("env") or {}, WEEKLY_SAMPLE_STEP_ENV, errors)
    if "npm ci --ignore-scripts" not in step_text(job):
        errors.append(f"{name} must install with npm ci --ignore-scripts")
    for step in steps:
        if str(step.get("uses", "")).startswith("actions/upload-artifact@"):
            errors.append(f"{name} must not upload an artifact")
    _check_no_leaks(name, steps, errors, private=False)
    report = jobs.get(WEEKLY_JOB) or {}
    needs = report.get("needs")
    needs = [needs] if isinstance(needs, str) else list(needs or [])
    if WEEKLY_SAMPLE_JOB not in needs:
        errors.append(f"nightly: {WEEKLY_JOB} needs must list {WEEKLY_SAMPLE_JOB}, so drift reads the refreshed clusters")
    if not str(report.get("if", "")).replace(" ", "").startswith("always()&&"):
        errors.append(f"nightly: {WEEKLY_JOB} must start its if with always() && so a skipped or failed sample never skips the report")


JUDGE_CALIBRATION_FLAG = "HAS_JUDGE_KEYS"
JUDGE_CALIBRATION_SEED_RUN = "python -m rag_eval.judge_calibration run --seed-only"
_PUSH_OR_PR_RE = re.compile(r"\bgit\s+push\b|\bgh\s+pr\b|\bgh\s+api\b.*\bpulls\b")


def check_judge_calibration(data: dict, errors: list[str]) -> None:
    """D-32: calibration with a visible skip; the result is an artifact, a person opens the pull request.

    Owner decision 2026-11-29: it runs only when started by hand (each run spends judge calls).
    """
    name = "judge-calibration"
    trig = triggers(data)
    if "workflow_dispatch" not in trig:
        errors.append(f"{name}: trigger 'workflow_dispatch' missing")
    other = sorted(str(t) for t in set(trig) - {"workflow_dispatch"})
    if other:
        errors.append(f"{name}: only the manual workflow_dispatch trigger is allowed (each run spends judge calls), got {other}")
    if data.get("permissions") != {"contents": "read"}:
        errors.append(f"{name}: top-level permissions must be exactly contents: read (no write permission)")
    env = data.get("env") or {}
    for key, value in TELEMETRY.items():
        if str(env.get(key)) != value:
            errors.append(f"{name}: workflow env {key} must be '{value}'")
    jobs = data.get("jobs") or {}
    if not jobs:
        errors.append(f"{name}: no job")
    for jname, job in jobs.items():
        for scope, level in (job.get("permissions") or {}).items():
            if str(level) == "write":
                errors.append(f"{name}: job {jname} must not request {scope}: write")
        flag_expr = str((job.get("env") or {}).get(JUDGE_CALIBRATION_FLAG, ""))
        for secret in ("OPENROUTER_API_KEY", "OPENAI_API_KEY"):
            if f"secrets.{secret} != ''" not in flag_expr:
                errors.append(f"{name}: job env {JUDGE_CALIBRATION_FLAG} must require secrets.{secret}")
        steps = all_steps(job)
        ungated = [s for s in steps if f"{JUDGE_CALIBRATION_FLAG} == 'true'" not in str(s.get("if", ""))]
        if (
            len(ungated) != 1
            or JUDGE_CALIBRATION_SKIP_NOTICE not in str(ungated[0].get("run", ""))
            or f"{JUDGE_CALIBRATION_FLAG} != 'true'" not in str(ungated[0].get("if", ""))
        ):
            errors.append(f"{name}: only the skip-notice step may run without the {JUDGE_CALIBRATION_FLAG} == 'true' condition")
        if JUDGE_CALIBRATION_SEED_RUN not in " ".join(step_text(job).split()):
            errors.append(f"{name} must run '{JUDGE_CALIBRATION_SEED_RUN}'")
        uploads = [s for s in steps if str(s.get("uses", "")).startswith("actions/upload-artifact@")]
        if not any(JUDGE_CALIBRATION in str((s.get("with") or {}).get("path", "")) for s in uploads):
            errors.append(f"{name} must upload {JUDGE_CALIBRATION} as an artifact for a person to open the pull request")
        for step in uploads:
            if "eval/golden/private" in str((step.get("with") or {}).get("path", "")):
                errors.append(f"{name} must not upload anything under eval/golden/private")
        for step in steps:
            run = str(step.get("run", ""))
            if _PUSH_OR_PR_RE.search(run):
                errors.append(f"{name} must not push a branch or open a pull request (a person opens it from the artifact)")
        _check_no_leaks(name, steps, errors, private=False)


def check_nightly_triggers(data: dict, errors: list[str]) -> None:
    """Owner decision 2026-11-28: manual only (live generator and judge calls cost money); every job stays reachable by tier."""
    trig = triggers(data)
    if "workflow_dispatch" not in trig:
        errors.append("nightly: trigger 'workflow_dispatch' missing")
    tier = ((trig.get("workflow_dispatch") or {}).get("inputs") or {}).get("tier") or {}
    if tier.get("type") != "choice" or tier.get("options") != NIGHTLY_TIER_OPTIONS or tier.get("default") != "all":
        errors.append(f"nightly: workflow_dispatch needs a choice input 'tier' with options {NIGHTLY_TIER_OPTIONS} and default all")
    for name, job in (data.get("jobs") or {}).items():
        condition = str((job or {}).get("if", ""))
        if "github.event.schedule" in condition or (DAILY_IF not in condition and WEEKLY_IF not in condition):
            errors.append(f"nightly: job '{name}' must be selected by the tier input ({DAILY_IF} or {WEEKLY_IF})")
    for forbidden in ("schedule", "pull_request", "push"):
        if forbidden in trig:
            errors.append(f"nightly: trigger '{forbidden}' must not be used (manual only; secrets must never reach fork code)")


def check_nightly(errors: list[str]) -> None:
    data, text = load(NIGHTLY)
    check_common("nightly", data, text, errors)
    check_nightly_triggers(data, errors)
    env = data.get("env") or {}
    for key, value in TELEMETRY.items():
        if str(env.get(key)) != value:
            errors.append(f"nightly: workflow env {key} must be '{value}'")
    if SKIP_NOTICE not in text:
        errors.append("nightly: skip notice missing")
    if "CONFIDENT_API_KEY" in text:
        errors.append("nightly: CONFIDENT_API_KEY must never be set")
    check_online_judge(data, errors)
    check_real_docling(data, errors)
    check_bge_m3_identity(data, errors)
    check_injection_sec(data, errors)
    check_answer_rules_nightly(data, errors)
    check_calc_live_nightly(data, errors)
    check_weekly_report(data, errors)
    check_tenant_nightly(data, errors)
    check_monitor_job(data, errors)
    check_weekly_sample_job(data, errors)
    job = (data.get("jobs") or {}).get("judge")
    if job is None:
        errors.append("nightly: job 'judge' missing")
        return
    body = step_text(job)
    if "uv sync --directory eval --locked --all-extras" not in body:
        errors.append("nightly: must sync eval with --locked --all-extras")
    for needle in ("run-nightly.mts --generator live", "rag_eval.judge.run"):
        if needle not in body:
            errors.append(f"nightly: judge job is missing '{needle}'")
    steps = all_steps(job)
    gated = [s for s in steps if "HAS_JUDGE_KEYS == 'true'" in str(s.get("if", ""))]
    ungated = [s for s in steps if "HAS_JUDGE_KEYS == 'true'" not in str(s.get("if", ""))]
    if (
        len(ungated) != 1
        or SKIP_NOTICE not in str(ungated[0].get("run", ""))
        or "HAS_JUDGE_KEYS != 'true'" not in str(ungated[0].get("if", ""))
    ):
        errors.append("nightly: only the skip-notice step may run without the HAS_JUDGE_KEYS == 'true' condition")
    if "HAS_JUDGE_KEYS" not in str((job.get("env") or {}).keys()):
        errors.append("nightly: job env HAS_JUDGE_KEYS missing")
    if not gated:
        errors.append("nightly: remaining steps must be conditioned on HAS_JUDGE_KEYS")
    # secrets only as step env, never inside run scripts
    for step in steps:
        if "secrets." in str(step.get("run", "")):
            errors.append("nightly: secrets must be passed through step env, not interpolated into run")
        if re.search(r"\becho\b.*\bKEY\b", str(step.get("run", ""))) and SKIP_NOTICE not in str(step.get("run", "")):
            errors.append("nightly: a step appears to echo a key")


def check_ray_optional(data: dict, text: str, errors: list[str]) -> None:
    """The optional Ray job (D-37): scheduled or manual only, no secrets, the ray extra synced from the lock, both Ray tests run."""
    name = "ray-optional"
    check_common(name, data, text, errors)
    trig = triggers(data)
    for t in ("schedule", "workflow_dispatch"):
        if t not in trig:
            errors.append(f"{name}: trigger '{t}' missing")
    for forbidden in ("pull_request", "push"):
        if forbidden in trig:
            errors.append(f"{name}: trigger '{forbidden}' must not be used (the PR pipeline never installs the ray extra)")
    if "secrets." in text:
        errors.append(f"{name}: must not reference secrets.")
    jobs = data.get("jobs") or {}
    if not jobs:
        errors.append(f"{name}: no job")
        return
    body = "\n".join(step_text(job) for job in jobs.values())
    for needle in (RAY_SYNC, "npm ci", "-m ray", "tests/test_ingest_ray_runner.py", RAY_EQUALITY_TEST):
        if needle not in body:
            errors.append(f"{name}: missing '{needle}'")
    if "--extra docling" in body:
        errors.append(f"{name}: must not install the heavy docling extra")
    for job in jobs.values():
        for step in all_steps(job):
            if RAY_EQUALITY_TEST in str(step.get("run", "")):
                step_env = {**(job.get("env") or {}), **(step.get("env") or {})}
                if str(step_env.get("RAG_TEST_RAY")) != "1":
                    errors.append(f"{name}: the equality step must set RAG_TEST_RAY to '1', or the test skips")


def check_no_ray_extra(name: str, text: str, errors: list[str]) -> None:
    if "--extra ray" in text:
        errors.append(f"{name}: must not install the ray extra (it runs only in ray-optional.yml)")


RELEASE_GATE_CONTEXT = "rag-release-gate"
RELEASE_GATE_JOB = "gate"
# T-05.3-391: the gate job runs the gated sha's code with read permissions only (checks: read for the pr_smoke part).
RELEASE_GATE_JOB_PERMISSIONS = {"contents": "read", "checks": "read"}
RELEASE_STATUS_JOBS = {
    "status-pending": {"contents": "read", "statuses": "write"},
    "status-final": {"contents": "read", "statuses": "write", "actions": "read"},
}
RELEASE_GATE_RUN = "python -m rag_eval.release_gate run"
RELEASE_GATE_OVERRIDE = "python -m rag_eval.release_gate override"
RELEASE_GATE_POSTER = "node scripts/ci/post-release-status.mjs"
RELEASE_GATE_SHA_PATTERN = "^[0-9a-f]{40}$"
RELEASE_GATE_ANCESTOR = 'git merge-base --is-ancestor "$GATE_SHA" origin/main'
RELEASE_GATE_DOWNLOAD = 'gh run download "$GITHUB_RUN_ID" -n "$RESULT_ARTIFACT" -D eval/out/release'
RELEASE_GATE_TARGET_URL = "target_url=$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"


def _step_index(steps: list[dict], needle: str) -> int | None:
    return next((i for i, step in enumerate(steps) if needle in str(step.get("run", ""))), None)


# Phase 5.3 D-77 to D-79: release-gate carry-forward (plan 05.3-66).
RELEASE_GATE_INPUTS = {"sha", "override_reason", "full_run"}
RELEASE_DECIDE_JOB = "decide"
RELEASE_DECIDE_PERMISSIONS = {"contents": "read", "actions": "read", "statuses": "read", "checks": "read"}
RELEASE_DECISION_ARTIFACT = "rag-release-gate-decision"
RELEASE_DECIDE_RUN = "node scripts/ci/release-carry-cli.mjs decide --out eval/out/decision"
RELEASE_DECIDE_PUBLISH = "node scripts/ci/release-carry-cli.mjs publish eval/out/decision"
RELEASE_DECIDE_TIMEOUT_MAX = 10
RELEASE_GATE_IF = (
    "${{ !cancelled() && needs.status-pending.result == 'success' && (inputs.override_reason != '' || inputs.full_run"
    " || needs.decide.result != 'success' || needs.decide.outputs.decision != 'carried') }}"
)
RELEASE_EXPECT_CARRIED = (
    "${{ needs.decide.result == 'success' && needs.decide.outputs.decision == 'carried' && needs.gate.result == 'skipped' }}"
)
RELEASE_RESULT_ARTIFACT = (
    "${{ (needs.decide.result == 'success' && needs.decide.outputs.decision == 'carried' && needs.gate.result == 'skipped')"
    " && 'rag-release-gate-decision' || 'rag-release-gate' }}"
)
RELEASE_RESULT_RETENTION_MIN = 30
RELEASE_DOWNLOAD_FALLBACK = 'echo "::warning::no release gate result in this run"'


def _nospace(value: object) -> str:
    return re.sub(r"\s+", "", str(value))


def check_release_gate(data: dict, text: str, errors: list[str], known_refs: set[str] | None = None) -> None:
    """D-33, D-36, research F-3: the rag-release-gate commit status is posted by job `gate` on the exact commit."""
    name = "rag-release-gate"
    check_common(name, data, text, errors)
    trig = triggers(data)
    for forbidden in ("pull_request", "pull_request_target", "schedule", "workflow_run"):
        if forbidden in trig:
            errors.append(f"{name}: trigger '{forbidden}' must not be used")
    dispatch = trig.get("workflow_dispatch") if "workflow_dispatch" in trig else None
    inputs = (dispatch or {}).get("inputs") or {}
    if "workflow_dispatch" not in trig:
        errors.append(f"{name}: trigger 'workflow_dispatch' missing")
    if not (inputs.get("sha") or {}).get("required"):
        errors.append(f"{name}: workflow_dispatch needs a required 'sha' input")
    if "override_reason" not in inputs or (inputs.get("override_reason") or {}).get("required"):
        errors.append(f"{name}: workflow_dispatch needs an optional 'override_reason' input")
    extra = sorted(set(inputs) - RELEASE_GATE_INPUTS)
    if extra:
        errors.append(f"{name}: unexpected workflow_dispatch inputs {extra}")
    full_run = inputs.get("full_run")
    if (
        not isinstance(full_run, dict)
        or full_run.get("type") != "boolean"
        or full_run.get("default") is not False
        or full_run.get("required") not in (False, None)
    ):
        errors.append(f"{name}: workflow_dispatch needs an optional boolean 'full_run' input with default false (D-78)")
    other = sorted(str(t) for t in set(trig) - {"workflow_dispatch"})
    if other:
        errors.append(f"{name}: only the manual workflow_dispatch trigger is allowed (each run spends judge calls), got {other}")
    concurrency = data.get("concurrency") or {}
    if not isinstance(concurrency, dict) or concurrency.get("cancel-in-progress") is not False or "sha" not in str(concurrency.get("group", "")):
        errors.append(f"{name}: concurrency must be grouped per sha with cancel-in-progress false")

    run_name = str(data.get("run-name", "")).replace(" ", "")
    if run_name != f"{RELEASE_GATE_CONTEXT}${{{{inputs.sha||github.sha}}}}":
        errors.append(
            f"{name}: run-name must be '{RELEASE_GATE_CONTEXT} ${{{{ inputs.sha || github.sha }}}}' (promote-production.mjs binds a status to its run by it)"
        )

    jobs = data.get("jobs") or {}
    allowed_writers = sorted(RELEASE_STATUS_JOBS)
    for jname, job in jobs.items():
        job = job or {}
        if jname == RELEASE_GATE_CONTEXT or str(job.get("name", "")) == RELEASE_GATE_CONTEXT:
            errors.append(f"{name}: no job may be named {RELEASE_GATE_CONTEXT} (a check run would shadow the commit status)")
        perms = job.get("permissions")
        if jname not in RELEASE_STATUS_JOBS and isinstance(perms, dict) and any(v == "write" for v in perms.values()):
            errors.append(f"{name}: only the status jobs ({', '.join(allowed_writers)}) may hold a write permission, not job '{jname}'")
        for step in all_steps(job):
            run = str(step.get("run", ""))
            if "${{" in run:
                errors.append(f"{name}: inputs, secrets and contexts reach run scripts only through env, found '${{{{' in a run step")
            if "secrets." in run or "inputs." in run:
                errors.append(f"{name}: inputs and secrets must be passed through step env, not interpolated into run")
            if re.search(r"\becho\b.*\b(KEY|TOKEN|BEARER)\b", run):
                errors.append(f"{name}: a step appears to echo a secret")
            if str(step.get("uses", "")).startswith("actions/checkout@") and (step.get("with") or {}).get("persist-credentials") is not False:
                errors.append(f"{name}: job '{jname}': checkout must set persist-credentials: false")
    if known_refs is not None:
        for ref in uses_refs(data):
            if ref not in known_refs:
                errors.append(f"{name}: uses '{ref}' is not a pinned action already used by pr-smoke or nightly")

    for jname, expected in RELEASE_STATUS_JOBS.items():
        sjob = jobs.get(jname)
        if sjob is None:
            errors.append(f"{name}: job '{jname}' missing")
            continue
        if sjob.get("permissions") != expected:
            errors.append(f"{name}: job '{jname}' permissions must be exactly {expected}, got {sjob.get('permissions')!r}")
        if "secrets." in yaml_text(sjob):
            errors.append(f"{name}: job '{jname}' must not read a secret")
        for step in all_steps(sjob):
            if str(step.get("uses", "")).startswith("actions/checkout@") and "ref" in (step.get("with") or {}):
                errors.append(f"{name}: job '{jname}': checkout must not set a ref; it runs this workflow's own github.sha")

    job = jobs.get(RELEASE_GATE_JOB)
    if job is None:
        errors.append(f"{name}: job '{RELEASE_GATE_JOB}' missing")
        return
    if job.get("permissions") != RELEASE_GATE_JOB_PERMISSIONS:
        errors.append(f"{name}: job '{RELEASE_GATE_JOB}' permissions must be exactly {RELEASE_GATE_JOB_PERMISSIONS}, got {job.get('permissions')!r}")
    if "status-pending" not in _needs(job):
        errors.append(f"{name}: gate must need status-pending, so the pending status is posted before the gate runs")
    if RELEASE_DECIDE_JOB not in _needs(job):
        errors.append(f"{name}: job 'gate' must run unless a succeeded decide said carried (it must need decide)")
    env = job.get("env") or {}
    if "inputs.sha" not in str(env.get("GATE_SHA", "")) or "github.sha" not in str(env.get("GATE_SHA", "")):
        errors.append(f"{name}: job env GATE_SHA must come from inputs.sha or github.sha")
    flag = str(env.get("HAS_JUDGE_KEYS", ""))
    for secret in ("OPENROUTER_API_KEY", "OPENAI_API_KEY"):
        if f"secrets.{secret} != ''" not in flag:
            errors.append(f"{name}: job env HAS_JUDGE_KEYS must require secrets.{secret}")
    if f"secrets.{RERANK_SECRET} != ''" not in str(env.get(RERANK_FLAG, "")):
        errors.append(f"{name}: job env {RERANK_FLAG} must require secrets.{RERANK_SECRET}")

    steps = all_steps(job)
    rerank_notices = [
        s for s in steps if RERANK_SKIP_NOTICE in str(s.get("run", "")) and f"{RERANK_FLAG} != 'true'" in str(s.get("if", ""))
    ]
    if len(rerank_notices) != 1:
        errors.append(f"{name}: the gate job must print the reranker notice when {RERANK_FLAG} is not true")
    validate = next((i for i, s in enumerate(steps) if RELEASE_GATE_SHA_PATTERN in str(s.get("run", "")) and "GATE_SHA" in str(s.get("run", ""))), None)
    if validate != 0:
        errors.append(f"{name}: the first step must check GATE_SHA against {RELEASE_GATE_SHA_PATTERN}")
    for step in steps:
        run = str(step.get("run", ""))
        if "/statuses/" in run or RELEASE_GATE_POSTER in run:
            errors.append(f"{name}: job '{RELEASE_GATE_JOB}' must not post a commit status; only the status jobs do")
    gate = _step_index(steps, RELEASE_GATE_RUN)
    override = _step_index(steps, RELEASE_GATE_OVERRIDE)
    checkout = next((i for i, s in enumerate(steps) if str(s.get("uses", "")).startswith("actions/checkout@")), None)
    _check_ancestor(name, RELEASE_GATE_JOB, steps, checkout, errors)
    if gate is None:
        errors.append(f"{name}: no step runs '{RELEASE_GATE_RUN}'")
    if override is None:
        errors.append(f"{name}: no step runs '{RELEASE_GATE_OVERRIDE}'")
    if checkout is None or str((steps[checkout].get("with") or {}).get("ref", "")).replace(" ", "") != "${{env.GATE_SHA}}":
        errors.append(f"{name}: checkout must check out ref ${{{{ env.GATE_SHA }}}}")
    else:
        if any(i is not None and checkout > i for i in (gate, override)):
            errors.append(f"{name}: checkout must come before the gate and override steps")
        if (steps[checkout].get("with") or {}).get("fetch-depth") != 0:
            errors.append(f"{name}: the gate checkout must set fetch-depth: 0 so origin/main is there for the ancestor check")
    uploads = [s for s in steps if str(s.get("uses", "")).startswith("actions/upload-artifact@")]
    if not any(str((s.get("with") or {}).get("name", "")) == RELEASE_GATE_CONTEXT and str(s.get("if", "")).replace(" ", "").startswith("always()") for s in uploads):
        errors.append(f"{name}: job '{RELEASE_GATE_JOB}' must upload the {RELEASE_GATE_CONTEXT} artifact with if: always()")
    if gate is not None:
        gate_env = steps[gate].get("env") or {}
        for secret in ("OPENROUTER_API_KEY", "OPENAI_API_KEY"):
            if secret not in gate_env:
                errors.append(f"{name}: the gate step must receive {secret} through step env")
        if "override_reason == ''" not in str(steps[gate].get("if", "")):
            errors.append(f"{name}: the gate step must run only without an override reason")
        if RERANK_FLAG in str(steps[gate].get("if", "")):
            errors.append(f"{name}: the gate step must not be conditioned on {RERANK_FLAG}; the runner records skipped")
        if str(gate_env.get(RERANK_SECRET, "")).replace(" ", "") != f"${{{{secrets.{RERANK_SECRET}}}}}":
            errors.append(f"{name}: the gate step must receive {RERANK_SECRET} from repository secrets by name through step env")
    for jname, other_job in jobs.items():
        for step in all_steps(other_job or {}):
            if jname == RELEASE_GATE_JOB and gate is not None and step is steps[gate]:
                continue
            if RERANK_SECRET in (step.get("env") or {}) or RERANK_SECRET in str(step.get("run", "")):
                errors.append(f"{name}: only the gate step may receive {RERANK_SECRET}")
    if override is not None:
        ostep = steps[override]
        oenv = ostep.get("env") or {}
        orun = str(ostep.get("run", ""))
        if str(oenv.get("TRIGGERING_ACTOR", "")).replace(" ", "") != "${{github.triggering_actor}}":
            errors.append(f"{name}: the override step must take TRIGGERING_ACTOR from github.triggering_actor through env")
        if "inputs.override_reason" not in str(oenv.get("OVERRIDE_REASON", "")) or "--reason-env OVERRIDE_REASON" not in orun:
            errors.append(f"{name}: the override reason must reach the override step through env OVERRIDE_REASON and --reason-env")
        if '--actor "$TRIGGERING_ACTOR"' not in orun:
            errors.append(f"{name}: the override step must pass --actor \"$TRIGGERING_ACTOR\"")
        if "override_reason != ''" not in str(ostep.get("if", "")):
            errors.append(f"{name}: the override step must run only with an override reason")

    pending_job = jobs.get("status-pending")
    if pending_job is not None:
        psteps = all_steps(pending_job)
        if next((i for i, s in enumerate(psteps) if RELEASE_GATE_SHA_PATTERN in str(s.get("run", ""))), None) != 0:
            errors.append(f"{name}: the first step of status-pending must check GATE_SHA against {RELEASE_GATE_SHA_PATTERN}")
        pcheckout = next((i for i, s in enumerate(psteps) if str(s.get("uses", "")).startswith("actions/checkout@")), None)
        ancestor = _check_ancestor(name, "status-pending", psteps, pcheckout, errors)
        pending = next(
            (
                i
                for i, s in enumerate(psteps)
                if "state=pending" in str(s.get("run", "")) and RELEASE_GATE_CONTEXT in str(s.get("run", "")) and "/statuses/" in str(s.get("run", ""))
            ),
            None,
        )
        if pending is None:
            errors.append(f"{name}: status-pending must post a pending {RELEASE_GATE_CONTEXT} status")
        else:
            if RELEASE_GATE_TARGET_URL not in str(psteps[pending].get("run", "")):
                errors.append(f"{name}: the pending status must carry {RELEASE_GATE_TARGET_URL}")
            if ancestor is not None and pending < ancestor:
                errors.append(f"{name}: status-pending must post only after the ancestor check")

    final_job = jobs.get("status-final")
    if final_job is not None:
        needs = _needs(final_job)
        if RELEASE_GATE_JOB not in needs or "status-pending" not in needs:
            errors.append(f"{name}: status-final must need gate and status-pending")
        if RELEASE_DECIDE_JOB not in needs:
            errors.append(f"{name}: status-final must need decide, gate and status-pending")
        if str(final_job.get("if", "")).replace(" ", "") != "always()&&needs.status-pending.result=='success'":
            errors.append(f"{name}: status-final must run with if: always() && needs.status-pending.result == 'success'")
        fsteps = all_steps(final_job)
        for step in fsteps:
            run = str(step.get("run", ""))
            if re.search(r"\bnpm\s+(ci|install)\b|\bnpx\b|\buv\b|\bpython3?\b|rag_eval", run) or str(step.get("uses", "")).startswith("astral-sh/setup-uv@"):
                errors.append(f"{name}: job 'status-final' must run no repository install or gate code; it reads only the result artifact")
        download = _step_index(fsteps, RELEASE_GATE_DOWNLOAD)
        poster = _step_index(fsteps, RELEASE_GATE_POSTER)
        if download is None:
            errors.append(f"{name}: job 'status-final' must download the result with '{RELEASE_GATE_DOWNLOAD}'")
        if poster is None:
            errors.append(f"{name}: no step runs '{RELEASE_GATE_POSTER}'")
        else:
            if not str(fsteps[poster].get("if", "")).replace(" ", "").startswith("always()"):
                errors.append(f"{name}: the status posting step must run with if: always()")
            if download is not None and poster < download:
                errors.append(f"{name}: the status posting step must come after the result download")
            if "GH_TOKEN" not in (fsteps[poster].get("env") or {}):
                errors.append(f"{name}: the status posting step must receive GH_TOKEN through step env")


def check_release_carry(data: dict, text: str, errors: list[str]) -> None:
    """D-77 to D-79: the decide job, the conditional gate job and the one result artifact of status-final."""
    name = "rag-release-gate"
    jobs = data.get("jobs") or {}
    for jname, job in jobs.items():
        if jname != RELEASE_GATE_JOB and "secrets." in yaml_text(job or {}):
            errors.append(f"{name}: job '{jname}': only the gate job may reference secrets")

    decide = jobs.get(RELEASE_DECIDE_JOB)
    if decide is None:
        errors.append(f"{name}: job '{RELEASE_DECIDE_JOB}' missing")
    else:
        if decide.get("permissions") != RELEASE_DECIDE_PERMISSIONS:
            errors.append(f"{name}: job 'decide' permissions must be exactly {RELEASE_DECIDE_PERMISSIONS}, got {decide.get('permissions')!r}")
        if "override_reason == ''" not in str(decide.get("if", "")):
            errors.append(f"{name}: job 'decide' must run only without an override reason (if: inputs.override_reason == '')")
        timeout = decide.get("timeout-minutes")
        if not isinstance(timeout, int) or timeout > RELEASE_DECIDE_TIMEOUT_MAX:
            errors.append(f"{name}: job 'decide' must set timeout-minutes of at most {RELEASE_DECIDE_TIMEOUT_MAX}")
        if "status-pending" not in _needs(decide):
            errors.append(f"{name}: job 'decide' must need status-pending")
        steps = all_steps(decide)
        if next((i for i, s in enumerate(steps) if RELEASE_GATE_SHA_PATTERN in str(s.get("run", "")) and "GATE_SHA" in str(s.get("run", ""))), None) != 0:
            errors.append(f"{name}: the first step of decide must check GATE_SHA against {RELEASE_GATE_SHA_PATTERN}")
        checkout = next((i for i, s in enumerate(steps) if str(s.get("uses", "")).startswith("actions/checkout@")), None)
        if checkout is None:
            errors.append(f"{name}: job 'decide' must check out this workflow's own ref")
        else:
            cwith = steps[checkout].get("with") or {}
            if "ref" in cwith:
                errors.append(f"{name}: job 'decide': checkout must not set a ref; it runs this workflow's own code, never the gated sha")
            if cwith.get("fetch-depth") != 0:
                errors.append(f"{name}: job 'decide': checkout must set fetch-depth: 0 (the decision reads history)")
            if cwith.get("persist-credentials") is not False:
                errors.append(f"{name}: job 'decide': checkout must set persist-credentials: false")
        _check_ancestor(name, RELEASE_DECIDE_JOB, steps, checkout, errors)
        for step in steps:
            run = str(step.get("run", ""))
            if re.search(r"\bnpm\s+(ci|install)\b|\bnpx\b|\buv\b|\bpython3?\b|rag_eval", run) or str(step.get("uses", "")).startswith("astral-sh/setup-uv@"):
                errors.append(f"{name}: job 'decide' must install nothing and run no gate code; it runs only release-carry-cli.mjs")
        if _step_index(steps, RELEASE_DECIDE_RUN) is None:
            errors.append(f"{name}: job 'decide' must run '{RELEASE_DECIDE_RUN}'")
        uploads = [s for s in steps if str(s.get("uses", "")).startswith("actions/upload-artifact@")]
        if any(str((s.get("with") or {}).get("name", "")) == RELEASE_GATE_CONTEXT for s in uploads):
            errors.append(f"{name}: job 'decide' must not upload under the result name {RELEASE_GATE_CONTEXT}")
        if not any(
            str((s.get("with") or {}).get("name", "")) == RELEASE_DECISION_ARTIFACT and _nospace(s.get("if", "")).startswith("always()")
            for s in uploads
        ):
            errors.append(f"{name}: job 'decide' must upload {RELEASE_DECISION_ARTIFACT} with if: always()")
        last = steps[-1] if steps else {}
        outputs = decide.get("outputs") or {}
        if (
            RELEASE_DECIDE_PUBLISH not in str(last.get("run", ""))
            or not last.get("id")
            or _nospace(outputs.get("decision", "")) != f"${{{{steps.{last.get('id')}.outputs.decision}}}}"
        ):
            errors.append(f"{name}: job 'decide' output 'decision' must come from its last step, '{RELEASE_DECIDE_PUBLISH}'")

    gate = jobs.get(RELEASE_GATE_JOB) or {}
    if _nospace(gate.get("if", "")) != _nospace(RELEASE_GATE_IF):
        errors.append(f"{name}: job 'gate' must run unless a succeeded decide said carried (if: {RELEASE_GATE_IF})")
    gate_uploads = [
        s
        for s in all_steps(gate)
        if str(s.get("uses", "")).startswith("actions/upload-artifact@") and str((s.get("with") or {}).get("name", "")) == RELEASE_GATE_CONTEXT
    ]
    retention = [(s.get("with") or {}).get("retention-days") for s in gate_uploads]
    if not retention or not all(isinstance(r, int) and r >= RELEASE_RESULT_RETENTION_MIN for r in retention):
        errors.append(f"{name}: the {RELEASE_GATE_CONTEXT} upload must set retention-days of at least {RELEASE_RESULT_RETENTION_MIN} (the upper bound of N)")

    final = jobs.get("status-final") or {}
    fenv = final.get("env") or {}
    if _nospace(fenv.get("EXPECT_CARRIED", "")) != _nospace(RELEASE_EXPECT_CARRIED):
        errors.append(f"{name}: job 'status-final' env EXPECT_CARRIED must be {RELEASE_EXPECT_CARRIED}")
    if _nospace(fenv.get("RESULT_ARTIFACT", "")) != _nospace(RELEASE_RESULT_ARTIFACT):
        errors.append(f"{name}: job 'status-final' env RESULT_ARTIFACT must be {RELEASE_RESULT_ARTIFACT}")
    for step in all_steps(final):
        run = str(step.get("run", ""))
        if "gh run download" in run:
            if RELEASE_GATE_DOWNLOAD not in run or RELEASE_DOWNLOAD_FALLBACK not in run:
                errors.append(f"{name}: job 'status-final' must download with '{RELEASE_GATE_DOWNLOAD} || {RELEASE_DOWNLOAD_FALLBACK}'")
            if re.search(r"-n\s+['\"]?rag-release-gate", run):
                errors.append(f"{name}: job 'status-final' must not name the artifact literally; it reads RESULT_ARTIFACT")


def _needs(job: dict) -> list[str]:
    needs = job.get("needs")
    return [needs] if isinstance(needs, str) else [str(n) for n in (needs or [])]


def yaml_text(value: object) -> str:
    return json.dumps(value, sort_keys=True, default=str)


def _check_ancestor(name: str, jname: str, steps: list[dict], checkout: int | None, errors: list[str]) -> int | None:
    """T-05.3-391: the job refuses a GATE_SHA that is not on main right after its checkout, before any repository code."""
    ancestor = _step_index(steps, RELEASE_GATE_ANCESTOR)
    if ancestor is None:
        errors.append(f"{name}: job '{jname}' must refuse a GATE_SHA that is not an ancestor of origin/main ('{RELEASE_GATE_ANCESTOR}')")
        return None
    for i, step in enumerate(steps):
        if i == ancestor or i == checkout:
            continue
        run = str(step.get("run", ""))
        is_validation = RELEASE_GATE_SHA_PATTERN in run and "GATE_SHA" in run
        if i < ancestor and not is_validation:
            errors.append(f"{name}: job '{jname}': the ancestor check must come before any step that runs repository code")
            break
    if checkout is None or ancestor < checkout:
        errors.append(f"{name}: job '{jname}': the ancestor check must come right after the checkout")
    return ancestor


PROMOTE_JOB_PERMISSIONS = {"contents": "read", "statuses": "read", "actions": "read"}
PROMOTE_RUN = 'node scripts/ci/promote-production.mjs --sha "$PROMOTE_SHA"'


def check_promote_production(data: dict, text: str, errors: list[str], known_refs: set[str] | None = None) -> None:
    """D-35, O-5: manual promotion of a staged production build, only after a passed rag-release-gate."""
    name = "promote-production"
    check_common(name, data, text, errors)
    trig = triggers(data)
    if set(trig) != {"workflow_dispatch"}:
        errors.append(f"{name}: must trigger on workflow_dispatch only, got {sorted(map(str, trig))}")
    inputs = ((trig.get("workflow_dispatch") or {}).get("inputs") or {}) if isinstance(trig.get("workflow_dispatch"), dict) else {}
    if not (inputs.get("sha") or {}).get("required"):
        errors.append(f"{name}: workflow_dispatch needs a required 'sha' input")
    extra = sorted(set(inputs) - {"sha"})
    if extra:
        errors.append(f"{name}: unexpected workflow_dispatch inputs {extra}")
    concurrency = data.get("concurrency") or {}
    if not isinstance(concurrency, dict) or concurrency.get("cancel-in-progress") is not False or not concurrency.get("group"):
        errors.append(f"{name}: concurrency must be grouped with cancel-in-progress false")
    if known_refs is not None:
        for ref in uses_refs(data):
            if ref not in known_refs:
                errors.append(f"{name}: uses '{ref}' is not a pinned action already used by pr-smoke or nightly")
    jobs = data.get("jobs") or {}
    if len(jobs) != 1:
        errors.append(f"{name}: exactly one job expected, got {sorted(jobs)}")
    promote_steps = []
    for jname, job in jobs.items():
        job = job or {}
        if job.get("permissions") != PROMOTE_JOB_PERMISSIONS:
            errors.append(f"{name}: job '{jname}' permissions must be exactly {PROMOTE_JOB_PERMISSIONS}, got {job.get('permissions')!r}")
        for step in all_steps(job):
            run = str(step.get("run", ""))
            if "${{" in run:
                errors.append(f"{name}: inputs, secrets and contexts reach run scripts only through env, found '${{{{' in a run step")
            if "secrets." in run or "inputs." in run:
                errors.append(f"{name}: inputs and secrets must be passed through step env, not interpolated into run")
            if re.search(r"\becho\b.*\b(KEY|TOKEN|BEARER)\b", run):
                errors.append(f"{name}: a step appears to echo a secret")
            if str(step.get("uses", "")).startswith("actions/checkout@") and "ref" in (step.get("with") or {}):
                errors.append(f"{name}: checkout must not check out the promoted sha; the script runs from the default branch")
            if PROMOTE_RUN in run:
                promote_steps.append(step)
    if len(promote_steps) != 1:
        errors.append(f"{name}: no step runs '{PROMOTE_RUN}' (exactly one expected)")
        return
    env = promote_steps[0].get("env") or {}
    expected = {
        "PROMOTE_SHA": "${{inputs.sha}}",
        "GH_TOKEN": "${{github.token}}",
        "VERCEL_TOKEN": "${{secrets.VERCEL_TOKEN}}",
        "VERCEL_PROJECT_ID": "${{secrets.VERCEL_PROJECT_ID}}",
        "VERCEL_TEAM_ID": "${{secrets.VERCEL_TEAM_ID}}",
    }
    for key, value in expected.items():
        if str(env.get(key, "")).replace(" ", "") != value:
            errors.append(f"{name}: the promote step must receive {key} through step env as {value}")


QUALITY_GATES = "eval/config/quality-gates.json"
PROMPT_CONTROL_OVERLAY = "eval/fixtures/controls/no-refusal-directive.overlay.json"
FIXTURE_MANIFESTS = ("eval/fixtures/golden.manifest.json", "eval/fixtures/ingest/golden-ingest.manifest.json")
JUDGE_CALIBRATION = "eval/config/judge-calibration.json"
STAGE_ORDER = {"before": 0, "after": 1}
SMOKE_COMMAND_RE = re.compile(r"npm run test-rag\b(?P<args>[^\n]*)")
OUT_RE = re.compile(r"--out\s+(\S+)")
GATES_FILE_RE = re.compile(r"--gates\s+(\S+)")


def latest_tier_modes(measurement_path: Path = MEASUREMENT) -> dict[str, str]:
    """The mode of each measured tier's latest stage, keyed by its --out directory (05.3-15 measurement record)."""
    data = json.loads(measurement_path.read_text(encoding="utf-8"))
    latest: dict[str, tuple[int, dict]] = {}
    for entry in data.get("tiers") or []:
        name = str(entry.get("name"))
        rank = STAGE_ORDER.get(str(entry.get("stage")), -1)
        if name not in latest or rank > latest[name][0]:
            latest[name] = (rank, entry)
    return {str(entry["out"]): str(entry.get("mode") or "") for _, entry in latest.values() if entry.get("out")}


def report_only_checks_by_out(measurement_path: Path = MEASUREMENT) -> dict[str, list[str]]:
    """Gap 3 (quick-53): the report-only ceilings of each measured tier's latest stage, keyed by its --out directory."""
    data = json.loads(measurement_path.read_text(encoding="utf-8"))
    latest: dict[str, tuple[int, dict]] = {}
    for entry in data.get("tiers") or []:
        name = str(entry.get("name"))
        rank = STAGE_ORDER.get(str(entry.get("stage")), -1)
        if name not in latest or rank > latest[name][0]:
            latest[name] = (rank, entry)
    return {
        str(entry["out"]): [str(check) for check in entry["report_only_checks"]]
        for _, entry in latest.values()
        if entry.get("out") and entry.get("report_only_checks")
    }


def report_only_outs(measurement_path: Path = MEASUREMENT) -> set[str]:
    return {out for out, mode in latest_tier_modes(measurement_path).items() if mode == "report"}


REPORT_ONLY_FLAG_RE = re.compile(r"--gates-report-only\s+(\S+)")


def check_smoke_gate_flags(
    job_name: str, job: dict, report_outs: set[str], errors: list[str], report_only: dict[str, list[str]] | None = None
) -> None:
    for step in all_steps(job):
        for match in SMOKE_COMMAND_RE.finditer(str(step.get("run", ""))):
            args = match.group("args")
            if "--cache-pairs" in args:
                continue
            out_match = OUT_RE.search(args)
            out = out_match.group(1) if out_match else "eval/out/smoke"
            if "--no-gate" in args:
                errors.append(f"pr-smoke: the {job_name} step writing {out} must not pass --no-gate; the absolute gates run in every tier")
            gates = GATES_FILE_RE.search(args)
            if gates is not None and gates.group(1) != QUALITY_GATES:
                errors.append(f"pr-smoke: the {job_name} step writing {out} must use {QUALITY_GATES}, not {gates.group(1)}")
            if re.search(r"--gates-mode\s+report\b", args) and out not in report_outs:
                errors.append(
                    f"pr-smoke: the {job_name} step writing {out} runs --gates-mode report, but {MEASUREMENT.relative_to(ROOT)} does not mark it report"
                )
            listed = (report_only or {}).get(out)
            passed_match = REPORT_ONLY_FLAG_RE.search(args)
            passed = passed_match.group(1).split(",") if passed_match else None
            if listed is not None and passed != listed:
                errors.append(
                    f"pr-smoke: the {job_name} step writing {out} must pass --gates-report-only {','.join(listed)}, "
                    f"the report-only checks {MEASUREMENT.relative_to(ROOT)} records for it"
                )
            elif listed is None and passed is not None:
                errors.append(
                    f"pr-smoke: the {job_name} step writing {out} passes --gates-report-only, but {MEASUREMENT.relative_to(ROOT)} records no report-only checks for it"
                )


def check_prompt_control(job: dict | None, errors: list[str]) -> None:
    if job is None:
        return
    runs = [str(step.get("run", "")) for step in all_steps(job)]
    regression = [run for run in runs if re.search(r'test\s+"?\$code"?\s+-eq\s+10\b', run)]
    if len(regression) < 2:
        errors.append("pr-smoke: gate-negative-control must keep both regression controls asserting 'test \"$code\" -eq 10'")
    control = [run for run in runs if PROMPT_CONTROL_OVERLAY in run]
    if not control or not any(re.search(r'test\s+"?\$code"?\s+-eq\s+11\b', run) for run in control):
        errors.append(
            f"pr-smoke: gate-negative-control must run the prompt control with --env-overlay {PROMPT_CONTROL_OVERLAY} and assert 'test \"$code\" -eq 11'"
        )
        return
    body = next(run for run in control if re.search(r'test\s+"?\$code"?\s+-eq\s+11\b', run))
    if not re.search(r"--gates-mode\s+enforce\b", body):
        errors.append(
            "pr-smoke: the prompt control must pass --gates-mode enforce; a prechunked run defaults to the report mode its measured tier records"
        )
    if not re.search(r"jq -e '[^']*false_answer_rate[^']*overall[^']*failed[^']*' \S+/gate\.json", body):
        errors.append("pr-smoke: the prompt control must assert a failed false_answer_rate check on overall with jq -e on its gate.json")


def check_manifest_verify(job: dict | None, errors: list[str]) -> None:
    lines = [line for line in step_text(job or {}).splitlines() if "rag_eval.golden_set verify" in line]
    for manifest in FIXTURE_MANIFESTS:
        if not any(f"--manifest {manifest}" in line for line in lines):
            errors.append(f"pr-smoke: job python must run 'python -m rag_eval.golden_set verify' for {manifest}")


def check_nightly_absolute(job: dict | None, errors: list[str]) -> None:
    if job is None:
        errors.append("nightly: job 'judge' missing")
        return
    flag = "HAS_JUDGE_KEYS == 'true'"
    steps = all_steps(job)
    runs = [str(step.get("run", "")) for step in steps]
    judge = next((i for i, run in enumerate(runs) if "rag_eval.judge.run" in run), None)
    stale = next((i for i, run in enumerate(runs) if "rag_eval.golden_set stale-scan" in run), None)
    if stale is None:
        errors.append("nightly: job judge must run the fixture 'rag_eval.golden_set stale-scan'")
    elif flag not in str(steps[stale].get("if", "")):
        errors.append(f"nightly: the stale-scan step must be conditioned on {flag}")
    gate = next((i for i, run in enumerate(runs) if "rag_eval.absolute_gate check" in run), None)
    if gate is None:
        errors.append("nightly: job judge must run 'python -m rag_eval.absolute_gate check --tier nightly' on its report")
        return
    body = runs[gate]
    if flag not in str(steps[gate].get("if", "")):
        errors.append(f"nightly: the absolute_gate step must be conditioned on {flag}")
    for needle in ("--tier nightly", "--report eval/out/nightly/report.json", f"--gates {QUALITY_GATES}", "--judge-report", f"--calibration {JUDGE_CALIBRATION}"):
        if needle not in body:
            errors.append(f"nightly: the absolute_gate step must pass {needle}")
    if not re.search(r"--mode\s+report\b", body):
        errors.append("nightly: the absolute_gate step must run with --mode report until the owner ratifies the floors (O-2)")
    if "secrets." in body:
        errors.append("nightly: the absolute_gate step must take secrets only through step env")
    if judge is None or gate < judge:
        errors.append("nightly: the absolute_gate step must run after the judge step")
    uploads = [step for step in steps if str(step.get("uses", "")).startswith("actions/upload-artifact@")]
    if not any("eval/out/nightly/absolute.json" in str((step.get("with") or {}).get("path", "")) for step in uploads):
        errors.append("nightly: job judge must upload eval/out/nightly/absolute.json")


def check_absolute_gates(pr: dict | None, nightly: dict | None, errors: list[str], measurement_path: Path = MEASUREMENT) -> None:
    """D-06, O-1, O-2: every CI tier carries the absolute gates; a tier runs report-only solely because the measurement says so."""
    try:
        report_outs = report_only_outs(measurement_path)
        report_only = report_only_checks_by_out(measurement_path)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
        errors.append(f"absolute gates: cannot read {measurement_path}: {exc}")
        return
    if pr is not None:
        jobs = pr.get("jobs") or {}
        for name in ("eval-smoke", "gate-negative-control"):
            if name in jobs:
                check_smoke_gate_flags(name, jobs[name], report_outs, errors, report_only)
        check_prompt_control(jobs.get("gate-negative-control"), errors)
        check_manifest_verify(jobs.get("python"), errors)
    if nightly is not None:
        check_nightly_absolute((nightly.get("jobs") or {}).get("judge"), errors)


def main() -> int:
    errors: list[str] = []
    if not PR.exists():
        errors.append(f"missing {PR.relative_to(ROOT)}")
    else:
        check_pr(errors)
    if NIGHTLY.exists():
        check_nightly(errors)
        check_no_ray_extra("nightly", NIGHTLY.read_text(encoding="utf-8"), errors)
    else:
        print("check-workflows: nightly.yml does not exist yet, skipping nightly assertions")
    if PR.exists():
        check_no_ray_extra("pr-smoke", PR.read_text(encoding="utf-8"), errors)
    if RAY_OPTIONAL.exists():
        check_ray_optional(*load(RAY_OPTIONAL), errors)
    else:
        errors.append(f"missing {RAY_OPTIONAL.relative_to(ROOT)}")
    if RELEASE_GATE.exists():
        known_refs = set()
        for path in (PR, NIGHTLY):
            if path.exists():
                known_refs.update(uses_refs(load(path)[0]))
        check_release_gate(*load(RELEASE_GATE), errors, known_refs)
        check_release_carry(*load(RELEASE_GATE), errors)
        check_no_ray_extra("rag-release-gate", RELEASE_GATE.read_text(encoding="utf-8"), errors)
    else:
        errors.append(f"missing {RELEASE_GATE.relative_to(ROOT)}")
    if PROMOTE.exists():
        promote_refs = set()
        for path in (PR, NIGHTLY):
            if path.exists():
                promote_refs.update(uses_refs(load(path)[0]))
        check_promote_production(*load(PROMOTE), errors, promote_refs)
        check_no_ray_extra("promote-production", PROMOTE.read_text(encoding="utf-8"), errors)
    else:
        errors.append(f"missing {PROMOTE.relative_to(ROOT)}")
    if JUDGE_CALIBRATION_WORKFLOW.exists():
        data, text = load(JUDGE_CALIBRATION_WORKFLOW)
        check_common("judge-calibration", data, text, errors)
        check_judge_calibration(data, errors)
        check_no_ray_extra("judge-calibration", text, errors)
    else:
        errors.append(f"missing {JUDGE_CALIBRATION_WORKFLOW.relative_to(ROOT)}")
    check_lakera_secret_scope(errors)
    check_rerank_secret_scope(errors)
    check_absolute_gates(load(PR)[0] if PR.exists() else None, load(NIGHTLY)[0] if NIGHTLY.exists() else None, errors)
    workflows = [load(path)[0] for path in (PR, NIGHTLY) if path.exists()]
    check_tsx_tests_covered(workflows, TESTS_DIR, errors)
    if errors:
        print("check-workflows: FAILED")
        for e in errors:
            print(f"  - {e}")
        return 1
    print("check-workflows: OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
