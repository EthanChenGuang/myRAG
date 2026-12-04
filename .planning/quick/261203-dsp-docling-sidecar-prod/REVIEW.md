---
phase: quick-261203-dsp
plan: "01"
reviewed: 2026-12-04
diff: origin/main...origin/exec/261203-dsp-01 (head c3a03e0c)
depth: standard
status: issues_found
findings:
  critical: 0
  high: 0
  medium: 0
  low: 3
  info: 6
---

# Code review: 261203-dsp-01 (per-site sidecar secrets, job binding, Railway files)

Scope: `rag-sidecar/src/rag_sidecar/{settings,auth,main}.py`, `parse/jobs.py`, `cache/router.py`, `.env.example`, `Dockerfile.railway`, `railway.json`, `tests/test_site_credentials.py`, `tests/test_dockerfile_railway.py`. The planning files were read for intent only. Review only; the code fixer was not run.

Tests run here (`uv run --locked --extra chunking --extra preflight --extra hidden-text pytest -q`): test_site_credentials.py, test_dockerfile_railway.py, test_auth.py, test_health.py, test_parse_jobs.py, test_ingest_worker_env.py, test_cache_endpoints.py gave **149 passed**. The existing auth, health, parse-job, worker-env and cache tests have no diff against origin/main.

## Verdict on each focus area

| Area | Result |
|---|---|
| Per-site secret parsing | Correct. Each site name must match `[A-Z0-9][A-Z0-9_]{0,31}`; `DEFAULT` gives `reserved_name`; a value under 32 characters gives `too_short`; a value shared with any other entry, the default included, gives `duplicate` and both sides are refused; an empty value counts as unset. With only `RAG_SIDECAR_SECRET` set, `_assessed()` accepts exactly what `secret_configured` accepted before (`len >= min_secret_length`). It produces no duplicate, no log line and the same `/ready` text, and the worker still uses `secret`/`worker_env_ready()`. No other variable in the repo starts with the `RAG_SIDECAR_SECRET_` prefix, so the scan picks up nothing by accident. |
| Constant-time comparison | Correct. The header is SHA-256 digested once (a missing header is digested as `b""`), and `hmac.compare_digest` runs against every accepted digest in a loop with no `break` or `return` (`auth.py:66-71`). A fixed 32-byte digest removes any length oracle. The test counts exactly one comparison per credential for a default, site and wrong value. |
| Job ownership | Correct, fails closed. `owner` is the 32-byte credential digest and is stored on the slot, the job and the `_expired` entry. `state`/`delete`/`artifact` compare it with `compare_digest`, and a foreign caller gets the same 404 as an unknown id. A foreign DELETE neither cancels nor removes the job. After expiry, `expired` is returned only to the creator; anyone else gets 404, and after the 4096-entry eviction everyone gets 404. Job ids are uuid4. |
| `LOCAL_OWNER` sentinel | No bypass. HTTP routes get the owner only from `_caller_owner`, which returns a non-empty digest or `None`, and `None` means 401 on submit and 404 on the three job routes. No digest can equal `b"local"`. No in-process caller in `src/` uses the default today. See L1 for the remaining risk in the API shape. |
| `/ready` order and cache guard | Correct. The order is: no accepted credential, then `sidecar_secret_invalid`, then `shared_cache_not_isolated`, then the existing worker and artifact checks. The cache guard sits at the top of `resolve()`, before the not-configured check, and also applies with an injected cache service (tested). Single-secret mode with Redis is unchanged (tested). |
| Logs | Labels only. One startup line, and only when a site variable is present: accepted labels, then variable names with their codes, then the refusal. It holds no value, digest or length, and the test checks that no record contains any of the values. There is no per-request auth log, and no other log line mentions an owner or digest. |
| Dockerfile.railway vs docling stage | Matches. Same pinned base digest, uv 0.11.32, ENV block, extras, model download, chmod, non-root user 10001 and EXPOSE. The documented differences are manifests copied before the first sync, no mounts, `--no-cache`, and `${PORT:-8000}` in the HEALTHCHECK and in an `sh -c exec` CMD (exec keeps uvicorn as PID 1, so it receives the signals). The equality test reports the first instruction that differs. It has no ARG/ENV secret. |
| railway.json | Matches the plan. It uses the DOCKERFILE builder with `Dockerfile.railway`, healthcheck `/ready` with a 300 s timeout, ON_FAILURE restart with 10 retries, sleeping off, and 1 replica in `europe-west4-drams3a`, with no startCommand. Plan 02 step 4 sets the absolute config path `/rag-sidecar/railway.json` (the config file does not follow the Root Directory) and names `RAILWAY_DOCKERFILE_PATH` as the fallback. Without that path Railway would build the last stage, `runtime`, which has no Docling, and the plan's build-log check catches that. |
| T1 Test 8 deviation | Justified. As written, the plan's version (ALPHA = BETA and nothing else, expecting 401) contradicts Task 2 Test 3 (only duplicates means today's 503 "sidecar secret not configured"). Adding a valid GAMMA keeps the intent: the shared value gets 401 and GAMMA gets 200. The duplicates-only case is covered separately in `test_only_duplicates_read_as_not_configured`. The RED commit failed on assertions either way. |

## Findings

### Critical
None.

### High
None.

### Medium
None.

### Low

**L1. `owner` defaults to `LOCAL_OWNER` on the public `JobRunner` methods.** `rag-sidecar/src/rag_sidecar/parse/jobs.py:127,155,167,192,206`
Today this fails closed: HTTP jobs carry digests, so a call without `owner` sees no site's job. The risk is that a future HTTP route that forgets `owner=` would silently act as the in-process identity and share one namespace with every other forgetful route, and no type check would flag it. Suggestion: make `owner` a required keyword (the existing in-process tests pass `owner=LOCAL_OWNER` explicitly), or add a test that enumerates the `/v1/parse/jobs*` routes and checks that each one passes an owner.

**L2. `/ready` is unauthenticated and now discloses two more configuration states.** `rag-sidecar/src/rag_sidecar/main.py:199-208`
On the public Railway domain, anyone can learn that a site secret is malformed or that Redis is set alongside site secrets. No value or name leaks, and it matches the existing "sidecar secret not configured" reason, so this is accepted as a probe contract. Note it in the operator docs, or put the host behind a private domain later.

**L3. Railway listening port vs the domain target port.** `rag-sidecar/Dockerfile.railway:44`, plan 02 step "generated domain on port 8000"
The server binds `${PORT:-8000}`. If Railway injects a `PORT` other than 8000 and the owner generates the domain with target port 8000 as plan 02 says, the domain points at a port nothing listens on. The healthcheck still passes because Railway probes `$PORT`. Suggestion for plan 02: set the service variable `PORT=8000` explicitly, or create the domain on the port Railway detects.

### Info

- **I1.** When every present site entry is invalid (for example one `too_short` site and nothing else), `/ready` reads "sidecar secret not configured" rather than `sidecar_secret_invalid`. This is intended (today's reason comes first). The WARNING startup line still names the variable and the code.
- **I2.** The startup line prints the raw names of malformed variables (`bad_name`), as the plan specifies. Names are not secret, and their length is bounded only by the environment.
- **I3.** The comparison loop's length depends on how many credentials are accepted, so with a precise timer the number of sites is in principle observable. It reveals no secret material and is negligible.
- **I4.** `credentials()` and `credential_problems()` each re-run `_assessed()`, which digests every secret again, on every `/ready` probe. The cost is negligible, and caching the result on the frozen model would remove it.
- **I5.** `/v1/providers/test` can be called with any site credential and probes Vectara with the operator's key. Vectara is not configured on the shared host, which falls under the accepted T-261203-dsp-18.
- **I6.** One site can fill the 9 shared parse slots, and the others then get 429 `parse_queue_full` (T-261203-dsp-08, accepted and deferred).

## Recommendation

No blocking issue. The branch can go to the merge train. Fold L3 into plan 02's Railway steps. L1 is a small hardening follow-up.
