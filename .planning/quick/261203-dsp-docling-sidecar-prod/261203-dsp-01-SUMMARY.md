---
phase: quick-261203-dsp
plan: "01"
subsystem: infra
tags: [rag-sidecar, auth, docling, railway, multi-tenant]
requires: []
provides:
  - per-site sidecar credentials RAG_SIDECAR_SECRET_<SITE> next to the unchanged RAG_SIDECAR_SECRET
  - parse jobs (and expired job records) bound to the creating credential
  - /ready reasons sidecar_secret_invalid and shared_cache_not_isolated; cache routes refuse while site secrets and REDIS_URL are both set
  - rag-sidecar/Dockerfile.railway, rag-sidecar/railway.json and the equality test
affects: [261203-dsp-02]
actuals:
  tasks: 4
  commits: 8
tech-stack:
  added: []
  patterns: [credential stored in the ASGI scope under rag_sidecar.credential, owner digest on JobRunner records]
key-files:
  created:
    - rag-sidecar/tests/test_site_credentials.py
    - rag-sidecar/tests/test_dockerfile_railway.py
    - rag-sidecar/Dockerfile.railway
    - rag-sidecar/railway.json
  modified:
    - rag-sidecar/src/rag_sidecar/settings.py
    - rag-sidecar/src/rag_sidecar/auth.py
    - rag-sidecar/src/rag_sidecar/parse/jobs.py
    - rag-sidecar/src/rag_sidecar/main.py
    - rag-sidecar/src/rag_sidecar/cache/router.py
    - rag-sidecar/.env.example
key-decisions:
  - "A2 guard: refuse, not warn (planner decision, implemented as written)"
  - "Task 1 Test 8 adds a valid third site so the 401 for a duplicated value is observable (see Deviations)"
requirements-completed: [D1, D3, A1, A2, A4, A6]
duration: ~1h
completed: 2026-12-04
---

# Quick 261203-dsp plan 01: per-site sidecar secrets and Railway build files

One sidecar process can now serve several sites, each with its own secret, with no cross-site job read and no cross-site cache path. With only `RAG_SIDECAR_SECRET` set it behaves exactly as before. The sidecar also has Railway build files that a test keeps equal to the `docling` stage.

## Commits

| Task | Commit | Message |
|---|---|---|
| setup | 6b7e88bc | docs(261203-dsp): add plan files from plan/docling-sidecar-prod |
| 1 RED | ee0710ce | test: failing tests for per-site sidecar secrets and job binding |
| 1 GREEN | a7c58879 | feat: per-site sidecar secrets with parse jobs bound to their creator |
| 2 RED | e0b4d6c1 | test: failing tests for invalid site secrets, shared-cache guard and labels-only logging |
| 2 GREEN | d09da04b | feat: refuse invalid site secrets and the shared semantic cache, labels-only startup line |
| 3 RED | a908b023 | test: failing tests for the Railway Dockerfile, railway.json and env template |
| 3 GREEN | d1304fff | feat: Railway Dockerfile and config as code for the docling sidecar |
| 4 | (this commit) | docs: summary |

## RED runs (all exit 1, assertion failures only, no collection errors)

- Task 1: `pytest -q tests/test_site_credentials.py` gave `9 failed`: test_one_site_secret_alone_authenticates, test_each_site_variable_is_one_more_credential, test_a_job_is_readable_only_with_the_credential_that_created_it, test_a_foreign_delete_neither_cancels_nor_removes_a_running_job, test_an_expired_job_reads_expired_only_for_its_creator, test_default_and_site_credentials_do_not_share_jobs, test_every_credential_is_compared_with_no_early_exit, test_a_value_shared_by_two_sites_is_never_accepted, test_twenty_concurrent_requests_are_judged_by_their_own_site_header. Every failure was an `AssertionError` (503 "sidecar secret not configured" where 200/401 was expected; 1 comparison instead of 3).
- Task 2: `11 failed, 15 passed`: test_a_short_site_secret_makes_ready_invalid_while_valid_sites_keep_working, test_a_malformed_site_variable_is_never_accepted (5 parameters), test_duplicate_site_values_are_refused_on_both_sides, test_a_short_default_next_to_a_valid_site_is_invalid, test_site_secrets_with_redis_refuse_the_shared_cache, test_the_startup_line_names_labels_and_codes_only, test_the_startup_line_is_info_when_nothing_is_wrong (`assert 200 == 503`, `assert 0 == 1` records). The off-state guards (only duplicates, short default alone, empty variable, single secret with Redis, single-secret no log, worker) passed at RED as the plan allows.
- Task 3: `7 failed, 26 passed`: the six tests in test_dockerfile_railway.py ("Dockerfile.railway is missing", "railway.json is missing") and test_env_example_documents_site_secrets_by_name_only.

## Behaviour changes

- `RAG_SIDECAR_SECRET_<SITE>`: each valid variable is one more accepted credential (label = lower-cased suffix). The middleware digests the header once (the empty string when the header is missing) and runs `hmac.compare_digest` against every accepted digest with no early exit (Test 7 counts exactly one comparison per credential).
- Parse jobs carry the creator's digest (`JobSlot.owner`, `_Job.owner`, values of `_expired`). Another credential gets the same 404 as an unknown id on GET, DELETE and artifact routes, also after expiry; a foreign DELETE cancels and removes nothing. In-process callers (the ingest worker) use the `LOCAL_OWNER` sentinel, so their calls are unchanged.
- `/ready` order: `sidecar secret not configured` (no accepted credential, today's text), `sidecar_secret_invalid` (any problem: `too_short`, `duplicate`, `bad_name`, `reserved_name`), `shared_cache_not_isolated`, then the existing `worker_env_missing`, `docling_artifacts_missing` and worker checks. At request time valid credentials keep working.
- `/v1/cache/check|store|invalidate` answer 503 `shared_cache_not_isolated` while any site variable and `REDIS_URL` are both set; single-secret mode is unchanged.
- One startup line on logger `rag_sidecar.auth` (`[Sidecar Auth] credentials accepted=... invalid=NAME:code refused=shared_cache_not_isolated`), only when a site variable is present; WARNING on a problem or conflict, INFO otherwise. No value, digest or length is logged. Single-secret mode logs nothing new.

## Gates run

| Gate | Result |
|---|---|
| Full sidecar suite, CI form: `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q` | 3443 passed, 13 skipped, exit 0 |
| Task verify commands (Tasks 1-3) | 125 passed; 153 passed, 1 skipped; 92 passed |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | exit 0, 0 errors |
| `node scripts/ci/check-rag-boundary.mjs` | exit 0 |
| `node scripts/check-config.mjs` | exit 0 |
| `node scripts/ci/check-language-literals.mjs` | exit 0 |
| `node scripts/ci/check-settings-classification.mjs` | exit 0 |
| Scope guard (only rag-sidecar/ and this folder changed against merge base) | holds |
| Parity guard: test_auth.py, test_health.py, test_parse_jobs.py, test_ingest_worker_env.py, test_cache_endpoints.py, ingest/worker_env.py, Dockerfile unchanged | `git diff --exit-code` exit 0 |
| Vitest | not applicable: no TypeScript file changed |
| Docker build of Dockerfile.railway | not run: Docker is unavailable here; the owner's first Railway build in plan 02 is the build proof |
| Sidecar config-copy tests (test_image_config.py, language-pack and rule copies) | in the full suite, passed |

Not run on purpose: the legacy parity smokes (`npm run test-rag`) run in plan 02 Task 1 on the merged commit and in the PR's eval-smoke job.

## Sidecar env reference (names and rules only)

- `RAG_SIDECAR_SECRET`: the `default` credential, exactly today's behaviour; also the worker's outgoing credential. At least 32 characters.
- `RAG_SIDECAR_SECRET_<SITE>`: one per site. Suffix `[A-Z0-9][A-Z0-9_]{0,31}`, not `DEFAULT`; value at least 32 characters and different from every other secret (a duplicate refuses both sides); label = lower-cased suffix; empty means unset. A new site needs one variable, no code change.
- A parse job (and its expired record) is readable, deletable and downloadable only with the credential that created it.
- `/ready` reasons in order: `sidecar secret not configured`, `sidecar_secret_invalid`, `shared_cache_not_isolated`, `worker_env_missing`, `docling_artifacts_missing`.
- `REDIS_URL` must stay unset on a shared host (A2); `RAG_INGEST_WORKER` stays off; site secrets never satisfy the worker (it remains single-secret).
- Any variable change on the host restarts the process and drops the in-flight jobs of every site (the app resubmits once).
- These names are sidecar-only (like `RAG_SIDECAR_PARSE_*`): no five-place app sync, no env-manifest entry.

## Railway files

- `Dockerfile.railway` is the `docling` stage with: a header comment; `COPY pyproject.toml uv.lock ./` before the first `uv sync`; both `uv sync` lines without mounts and with `--no-cache` (no cache mount, so keep the uv cache out of the layers); HEALTHCHECK in shell form on `http://127.0.0.1:${PORT:-8000}/health`; `CMD ["sh", "-c", "exec /app/.venv/bin/uvicorn rag_sidecar.main:app --host 0.0.0.0 --port ${PORT:-8000}"]`. Pinned base digest, uv 0.11.32, ENV block, model bake, non-root user 10001 and `EXPOSE 8000` are kept. `tests/test_dockerfile_railway.py` fails with the first differing instruction when the docling stage changes.
- `railway.json`: builder DOCKERFILE, `dockerfilePath` Dockerfile.railway, `watchPatterns` `["/rag-sidecar/**"]`, healthcheck `/ready` with timeout 300, restart ON_FAILURE (max 10 retries), `sleepApplication` false, one replica in `europe-west4-drams3a`. No `startCommand` (the image CMD starts the server) and no `limitOverride` (owner sets 4 GB / 2 vCPU in the dashboard).
- Open assumption: `build.dockerfilePath` is read relative to the Root Directory `rag-sidecar`. Fallback: service variable `RAILWAY_DOCKERFILE_PATH=Dockerfile.railway`.

## A2 decision

Refuse, not warn: with site secrets and `REDIS_URL` both set, `/ready` answers 503 `shared_cache_not_isolated` (Railway's deploy healthcheck keeps the bad configuration from going live) and the cache routes answer 503 with the same code at request time (the app reads it as a cache miss). A startup warning would leave the cross-site cache path open.

## Deviations

1. Task 1 Test 8 (duplicate value): the plan's version set only ALPHA and BETA to the same value and expected 401. With no other credential nothing is accepted, so the middleware keeps today's 503 "sidecar secret not configured", which Task 2 Test 3 requires. The GREEN commit adds a valid GAMMA to that test, so the duplicate's 401 is observable, and asserts GAMMA gets 200. The RED commit failed on assertions either way.
Otherwise the plan ran as written. Note: variable names of malformed entries appear in the startup line (as the plan specifies); values never do.

## Deferred

- Per-credential queue share: one site can fill the 9 shared slots and the others get 429 `parse_queue_full`; accepted for two low-volume sites (T-261203-dsp-08).
- README_RAG_PIPELINE.md and AGENTS.md mention of the per-site variables, which needs the orchestrator's documentation OK (A6).

## Operator actions

None in this plan. Plan 02 (Railway host, site connections, proofs) starts after this branch is merged into main.

## Design skills

n/a: no UI file changed.
