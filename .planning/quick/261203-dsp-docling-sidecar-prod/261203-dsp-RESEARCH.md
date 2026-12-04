# Quick 261203-dsp: Docling sidecar in production - Research

**Researched:** 2026-12-04
**Domain:** Python sidecar auth (FastAPI/ASGI), parse-job store, app parser chain, Railway Docker hosting, Vercel limits
**Confidence:** HIGH for repo facts (files read this session), MEDIUM for Railway/Vercel platform facts (official docs + Railway staff answers), LOW only where tagged `[ASSUMED]`

Planning only. No product file changed, no production system or paid service contacted, no secret read. Railway/Vercel facts come from public docs pages, not from the owner's accounts.

## Summary

1. **D3 needs a sidecar code change, D4 does not.** Today the sidecar accepts one secret (`RAG_SIDECAR_SECRET`). An ASGI middleware compares SHA-256 digests with `hmac.compare_digest`, so the check is constant-time. Parse jobs live in an in-process `JobRunner` dict keyed by a random UUIDv4, with no owner. Any valid caller can read, delete or download any job. To support several site secrets with per-site job binding, the change touches `settings.py` (load the secrets), `auth.py` (match one credential, record it in the ASGI scope), `parse/jobs.py` (store the owner, answer 404 to other owners, including for expired ids) and `main.py` (`/ready` and the four parse routes). The app is unchanged. Recommended env design: **one variable per site, `RAG_SIDECAR_SECRET_<SITE>`** (for example `RAG_SIDECAR_SECRET_MED`, `RAG_SIDECAR_SECRET_PROD`), found by prefix scan. `RAG_SIDECAR_SECRET` stays as the `default` credential with exactly today's behaviour. Railway *sealed* variables are per variable and cannot be edited in the Raw Editor, so one variable per site lets the owner rotate one site without touching the others' values. A single `RAG_SIDECAR_SECRETS` list could not do that.
2. **D4 is config-only.** `RAG_PARSER=docling` builds the chain `['docling', 'llamaparse']` for every PDF profile. A test pins this. A pending Docling job yields `parse_pending` and resumes on Docling. A Docling failure falls back to LlamaParse. Unset `RAG_PARSER` resolves to `llamaparse`. **One caveat:** once `RAG_SIDECAR_URL` is set, the `invoice_receipt` and `scanned_image` profiles already try Docling first, and invoice field extraction starts calling the sidecar, even with `RAG_PARSER` unset. So "sidecar configured, switch off" equals today only for the other four profiles. Byte-for-byte today requires leaving the sidecar URL unset. `RAG_PARSER` is classified `ingestion`/`reparse`, but the impact count for it is 0, because the fingerprint stores `parser_used` (what actually ran), not the switch. FINDINGS said "1 on prod"; the code says 0. Nothing rebuilds.
3. **Railway cannot build the existing `rag-sidecar/Dockerfile` as is.** Railway does not support selecting a build target (it builds the last stage, `runtime`, which has no Docling). It does not support `RUN --mount=type=bind`, which the Dockerfile uses on every stage. Its cache mounts need a `s/<service-id>-` id prefix. The executor must add a Railway-specific `rag-sidecar/Dockerfile.railway`: the `docling` stage without BuildKit mounts, binding `${PORT:-8000}`. It also adds `rag-sidecar/railway.json` (config as code: Dockerfile path, healthcheck `/ready`, one replica, EU West) and a test that keeps the new file equal to the `docling` stage. Fly.io supports `build-target` natively and is the fallback host.

**Primary recommendation:** Implement the multi-credential sidecar test-first (single-secret tests unchanged = parity proof). Add `Dockerfile.railway` + `railway.json`. Deploy one always-on, single-replica Railway service in `europe-west4-drams3a` with `RAG_SIDECAR_SECRET_MED` (and later `_PROD`) as sealed variables. Then set `RAG_SIDECAR_URL` + `RAG_SIDECAR_SECRET` on `rag-med` first, prove with 3 public AIFA PDFs not already in the corpus, then `myrag`. `RAG_PARSER=docling` on prod stays a separate owner decision.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|---|---|---|---|
| Per-site credential check | Sidecar (ASGI middleware) | - | Only the sidecar sees all site secrets; the app keeps sending its one `RAG_SIDECAR_SECRET` |
| Parse-job ownership (cross-site isolation) | Sidecar (`JobRunner`) | - | Jobs live only in sidecar process memory |
| Parser order / fallback (D4) | App API (`src/lib/rag/ingest/parsers/chain.ts`) | - | Pure config (`RAG_PARSER`), no sidecar involvement |
| Resume of long parses | Browser (`ingest-resume.ts`) -> App API (`/api/rag/ingest/[id]/resume`) | Sidecar keeps job (TTL) | Vercel 60 s function limit forces poll-and-yield |
| Upload size gate | Vercel platform (4.5 MB body) | App route (20 MB unified) | Platform limit hits before code |
| Hosting, TLS, healthcheck, region | Railway (owner action) | config-as-code file in repo | Owner holds the account; repo holds reproducible config |

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
(The orchestrator made these decisions under the owner's standing authorization of 2026-12-04. They are not the owner's signature: the owner can overturn any of them. Each owner action stays a `checkpoint:human-action`.)

| ID | Decision | Status | Owner start phrase |
|---|---|---|---|
| D1 | Host: **Railway, EU West (Amsterdam), 4 GB RAM / 2 vCPU, always-on, ~US$22–26/month** (plus Hobby plan US$5 incl. US$5 credit). Fly.io (lhr/ams, ~US$22) is the documented alternative. Creating the account/project, paying, and setting `RAG_SIDECAR_SECRET*` / `RAG_SIDECAR_URL` are owner human-action checkpoints; the plan gives steps and links, agents do not execute them. | Recommended (orchestrator) | 「开始部署 Docling 侧车 Railway 每月上限 30 美元」 |
| D2 | Order: **medical site (Vercel `rag-med`) first**, production (`myrag`) second, after the medical proof passes. | Recommended (orchestrator) | 「先医疗站接侧车」, then 「正式站接侧车」 |
| D3 | **One shared sidecar** for all four sites (one codebase, no fork), **each site authenticates with its own secret**. A leaked or rotated secret of one site does not affect the others, and a parse job created with one site's secret can be read only with that same secret. | Recommended (orchestrator) | 「共用一个侧车」 |
| D4 | Production: **Docling first, existing parser chain as fallback**, controlled by a switch; with the switch off the behaviour is byte-for-byte today's (LlamaParse first, Docling only as fallback once the sidecar is configured). | Recommended (orchestrator) | 「正式站改用 Docling 优先」 |

Implications (locked unless research disproves them), verbatim from CONTEXT.md:
- D3 needs a sidecar code change: today the sidecar reads a single `RAG_SIDECAR_SECRET` (`rag-sidecar/src/rag_sidecar/settings.py`). The shared sidecar must accept several per-site secrets (names only; values set by the owner on the host), compare them in constant time, keep the single-secret behaviour unchanged when only `RAG_SIDECAR_SECRET` is set, and bind each parse job to the site credential that created it (cross-site job reads answer as not found). The app side is unchanged: each Vercel project keeps sending its own `RAG_SIDECAR_SECRET` in `x-sidecar-secret`. No secret value is logged; logs carry a site label at most.
- D4: research must confirm whether the existing `RAG_PARSER=docling` (chain: docling → llamaparse) already is that switch. If it is, D4 is config-only (ingestion-side setting, classified `reparse`; impact dialog shows affected documents, nothing rebuilds automatically) and no new switch is added. Only if it is not sufficient may the plan add a new switch, whose off state equals today.
- Sidecar worker stays off (`RAG_INGEST_WORKER` unset): the sidecar holds no Supabase credentials.
- Legal (`rag-leg`) and finance sites are out of scope until they have a full site setup; the multi-secret design must let them be added by setting one more secret, without code change.
- Rollback: remove `RAG_SIDECAR_URL`/`RAG_SIDECAR_SECRET` from the Vercel project and redeploy (and unset `RAG_PARSER` on prod); stop the host service. No data migration.

### Claude's Discretion
Not listed separately in CONTEXT.md. Research treats these as open: the env-var shape for per-site secrets, `/ready` semantics, the Railway build approach, proof-file choice.

### Deferred Ideas (OUT OF SCOPE)
- `rag-leg` and finance site setup.
- Sidecar ingest worker (`RAG_INGEST_WORKER`), async ingestion.
- Raising the Vercel 4.5 MB body limit (report only).

### Research verdicts on the locked items
- D3 implication: **confirmed**. A code change is needed; details in Q1.
- D4 implication: **confirmed config-only**, with two corrections. (a) The impact dialog shows **0** affected documents for `RAG_PARSER`, not 1. (b) "Switch off = today" holds only if the sidecar URL is also unset, because `invoice_receipt`/`scanned_image` and invoice extraction react to `RAG_SIDECAR_URL` alone (Q3).
</user_constraints>

## Project Constraints (from CLAUDE.md / AGENTS.md)

- New `.env.local` app variables must be synced to `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js` and the Config UI. **This does not apply here:** the new variables are sidecar-only (see Q2 rule).
- No secrets in the repo; tests and docs use placeholders (`AGENTS.md` §4.7). Never log key values; log presence only (CLAUDE.md Logging).
- Behaviour to preserve: strict "information not available", webSearch + Exa, `source_images`, `{{context}}`, voice and embed paths (sidecar change does not touch them).
- Every new component has a switch whose off state equals today. Here the off state is "only `RAG_SIDECAR_SECRET` set". The existing auth/health/parse tests must pass **unmodified**.
- Python sidecar is the place for Docling (user decision); structured contracts are Pydantic v2. `SidecarReady.reason` is a free `str`, so no contract or Zod regeneration is needed.
- Documentation is touched only on explicit request (`AGENTS.md` §4.4). `rag-sidecar/.env.example` is a config template that a test reads, so it is acceptable to edit. README/AGENTS edits need the orchestrator's OK.
- Multi-tenant safety: cross-tenant (here cross-site) leakage is the worst failure. Job binding is the control.
- GSD workflow: executors work through `/gsd-quick` / `/gsd-execute-phase`. This session writes only this file.

## Q1. Sidecar auth today and the multi-secret design

### Facts (files read this session)

- Secret variable: `[VERIFIED: rag-sidecar/src/rag_sidecar/settings.py:8]` `SECRET_ENV_VAR = "RAG_SIDECAR_SECRET"`.
- Settings fields: `[VERIFIED: settings.py:47-54]` `secret: SecretStr | None = None`, `min_secret_length: int = 32`, `parse_workers: int = Field(default=1, ge=1, le=8)`, `parse_queue: int = Field(default=8, ge=0, le=1000)`, `parse_ttl_seconds: int = Field(default=3600, ge=1, le=604800)`, `max_upload_mb: int = Field(default=20, ge=1, le=500)`, `page_cap: int = Field(default=300, ge=1, le=10000)`.
- Validity: `[VERIFIED: settings.py:79-81]` `def secret_configured(self) -> bool: return self.secret is not None and len(self.secret.get_secret_value()) >= self.min_secret_length`.
- Loading: `[VERIFIED: settings.py:161-163]` `raw = os.environ.get(SECRET_ENV_VAR)` / `values: dict[str, object] = {"secret": SecretStr(raw) if raw else None}`. An empty value means unset, and the value is not stripped.
- Worker readiness uses the same property: `[VERIFIED: settings.py:95-104]` `worker_env_ready()` returns `True` when `not self.ingest_worker`, else needs Supabase URL, service key, app URL `and self.secret_configured`.
- Auth is **ASGI middleware**, not a FastAPI dependency: `[VERIFIED: rag-sidecar/src/rag_sidecar/auth.py:9-10]` `PROBE_PATHS = frozenset({"/health", "/ready"})`, `SECRET_HEADER = b"x-sidecar-secret"`. `[VERIFIED: auth.py:13-14]` `_digest` = `hashlib.sha256(value).digest()`. `[VERIFIED: auth.py:39-45]` unconfigured gives `self._respond(send, 503, "sidecar secret not configured")`; otherwise `if provided is None or not hmac.compare_digest(_digest(provided), self._expected):` gives `self._respond(send, 401, "unauthorized")`.
- **Constant-time: yes.** Both sides are hashed to 32-byte digests and compared with `hmac.compare_digest`, so length differences do not leak. Non-HTTP scopes (websocket) are closed with code 1008 (`auth.py` `_reject_non_http`). Every non-probe path, including unknown `/v1/*`, `/docs` and `/openapi.json`, is behind the middleware (tests `test_unknown_v1_path_requires_auth_before_404`, `test_docs_and_openapi_are_401_without_header_and_404_with_it` in `rag-sidecar/tests/test_auth.py`).
- Wiring: `[VERIFIED: rag-sidecar/src/rag_sidecar/main.py:181]` `app.add_middleware(SharedSecretMiddleware, settings=resolved)`. So **every** `/v1` route is covered by the same check: `/v1/info`, `POST /v1/parse/jobs`, `GET/DELETE /v1/parse/jobs/{job_id}`, `GET /v1/parse/jobs/{job_id}/artifacts/{name}`, `/v1/preflight`, `/v1/ingest/wake`, `/v1/extract/invoice`, plus the included routers groundedness, claims, injection, hidden-text, embed, cache and providers-test (`main.py:209-366`). No router does its own secret check.
- `/ready`: `[VERIFIED: main.py:187-205]`. 503 `"sidecar secret not configured"` if `not resolved.secret_configured`; 503 `"worker_env_missing"` if the worker is on without env; 503 `"docling_artifacts_missing"` if Docling is installed but `RAG_SIDECAR_DOCLING_ARTIFACTS` is not a directory; otherwise `SidecarReady(status="ready", ...)`.
- Parse routes: `[VERIFIED: main.py:254-279]` `get_parse_job` returns `_error(404, "job_not_found")` when `runner.state(job_id)` is `None`; `delete_parse_job` returns `_error(404, "job_not_found")` when `runner.delete` is false; `get_parse_artifact` returns `_error(404, "artifact_not_found")`. Submit: `[VERIFIED: main.py:217-252]` 413 `"upload_too_large"`, 429 `"parse_queue_full"` with `Retry-After`, 422 `"invalid_parse_request"`, 202 `ParseJobAccepted(job_id=...)`.
- Job store: `[VERIFIED: rag-sidecar/src/rag_sidecar/parse/jobs.py:49-56]` `_Job` fields `job_id`, `directory`, `future`, `finished_at`, `outcome`, `outcome_known`, **no owner**. `[VERIFIED: jobs.py:111-114]` `self._reserved: dict[str, Path]`, `self._jobs: dict[str, _Job]`, `self._orphans`, `self._expired: OrderedDict[str, None]`. IDs: `[VERIFIED: jobs.py:128]` `job_id = str(uuid.uuid4())`. The directory is `tempfile.mkdtemp(prefix="rag-sidecar-parse-")/<job_id>` with mode `0o700` (`jobs.py:116-131`). TTL sweep: `[VERIFIED: jobs.py:273-284]` finished jobs older than `parse_ttl_seconds` are removed and their id goes to `_expired` (bounded by `_EXPIRED_MEMORY = 4096`, `jobs.py:28`). `state()` returns `ParseJobState(job_id=job_id, status="expired")` for remembered ids (`jobs.py:166-168`). Capacity is **shared**: `reserve()` raises `QueueFull` when `_active_locked() >= parse_workers + parse_queue` (`jobs.py:123-127`), which is 9 by default for all callers together. The input file is deleted after conversion (`jobs.py:85`).
- `JobRunner.submit()` (`jobs.py:149-159`) has no production caller (grep finds callers only in tests). The worker path uses `PriorityPool`, not `JobRunner`.
- Worker env: `[VERIFIED: rag-sidecar/src/rag_sidecar/ingest/worker_env.py:15-16]` `_SECRET = "RAG_SIDECAR_SECRET"`, `_REQUIRED = (_SUPABASE_URL, _SERVICE_KEY, _APP_URL, _SECRET)`. This secret is **outgoing**: the worker sends it to the app's internal callback routes (`ingest/app_client.py:114` uses `SECRET_HEADER`). `start_maintenance_from_env()` starts only when `WorkerEnv.from_env` succeeds (`ingest/maintenance.py:96-109`). Without Supabase variables on the host, it does not start.
- The app checks the same value **inbound** on `/api/internal/rag/ingest/jobs/[id]/{advance,detect-vlm,parse-external,translate}`, `/api/internal/rag/ingest/maintenance` and `/api/internal/rag/source-reconcile` (`checkSidecarSecret`, `src/lib/rag/ingest/callbacks/internal-auth.ts:14,21`). See Risks R5.

### Recommended env design: one variable per site

| Option | Fit with settings code | Railway editing | Verdict |
|---|---|---|---|
| **A. `RAG_SIDECAR_SECRET_<SITE>` (prefix scan)** | Same per-variable read pattern as every other setting (`os.environ.get` + `SecretStr`); the label comes from the suffix | Each site is its own variable, can be **sealed** individually, rotated individually; adding `rag-leg` = add `RAG_SIDECAR_SECRET_LEG`, no code change | **Choose** |
| B. `RAG_SIDECAR_SECRETS=med:<v>,prod:<v>` | Needs a parser, value-charset rules (`:`/`,`), and one bad edit breaks every site | Rotating one site means re-entering every site's value; sealed variables "cannot be updated via the Raw Editor" `[CITED: docs.railway.com/guides/variables]` | Reject |

Rules for option A (proposed; names are new, not yet in the repo):
- Scan `os.environ` for names matching `^RAG_SIDECAR_SECRET_([A-Z0-9][A-Z0-9_]{0,31})$`. The label is the suffix lower-cased (`MED` becomes `med`). No existing variable starts with `RAG_SIDECAR_SECRET_` (`git grep` finds none).
- `RAG_SIDECAR_SECRET` keeps label `default` and exactly today's semantics. The suffix `DEFAULT` is refused (label clash), and so is an empty suffix.
- An empty value means unset, as today (`settings.py:163`). Values are not stripped, as today.
- **Per-secret minimum of 32 characters** (`min_secret_length`). A shorter one is never accepted.
- **Duplicates:** two variables with the same value break D3's "own secret" promise and make the credential ambiguous. Refuse both.
- **`/ready`:** if no valid credential exists, 503 with today's reason `"sidecar secret not configured"` (unchanged). If at least one entry is invalid (short, duplicate, bad suffix), 503 with a new reason such as `"sidecar_secret_invalid"`. Invalid entries are never accepted by the middleware. Valid ones keep working, so a running instance degrades only for the broken site. Railway runs its healthcheck only at deploy and keeps the old deployment live when it fails `[CITED: docs.railway.com/reference/healthchecks]`, so a misconfigured staged change never goes live when the healthcheck path is `/ready`.
- **Middleware:** hash the header once and run `hmac.compare_digest` against **every** valid digest without early exit. Record the matched credential in the ASGI scope, for example `scope["rag_sidecar.credential"] = Credential(label, digest)`. The count of credentials is not secret.
- **Job binding:** owner = the matched credential's digest; the label is for logs only. `state`, `delete` and `artifact` return "unknown" (gives 404 `job_not_found` / `artifact_not_found`) when the owner differs. `_expired` must remember the owner too (`OrderedDict[str, bytes]`), so another site gets 404 for an expired id, not `"expired"`. `delete` by a non-owner must not cancel or remove anything. Digest binding is the strict reading of D3 ("readable only with that same secret"). In practice any variable change redeploys the Railway service and empties the in-memory store anyway (R3).
- **Logging:** the sidecar logs nothing about auth today (only `providers_test.py` has a logger). Add one startup line listing labels and invalid variable **names** with reason codes, never values or lengths, for example `[rag-sidecar] credentials: med, prod; invalid: RAG_SIDECAR_SECRET_X (too_short)`. Add no per-request label logs, to avoid log spam; uvicorn access logs carry no headers.
- **Worker path stays single-secret:** `WorkerEnv` and `worker_env_ready()` keep requiring `RAG_SIDECAR_SECRET` (the outgoing callback credential for one app). Rename nothing: keep `secret_configured` meaning "default secret valid" for the worker, and add a new property (for example `credentials_configured`) for the middleware and `/ready`. With the shared host, set **only** `RAG_SIDECAR_SECRET_<SITE>` variables and leave `RAG_SIDECAR_SECRET`, `RAG_INGEST_WORKER` and all Supabase variables unset.
- **Other `/v1` routes need no binding:** groundedness, claims, injection, hidden-text, embed, invoice, preflight and info keep no cross-request state. Cache (`/v1/cache/*`) does keep state (RedisVL, keyed by a tenant key in the body), so on a shared sidecar `REDIS_URL` must stay unset (R6). `/v1/ingest/wake` returns `{"woken": False}` with the worker off.

## Q2. Tests to extend, how to run them, and the env-var sync rule

### Existing tests (read this session)
- `rag-sidecar/tests/test_auth.py`: 401 missing/wrong/near-miss/non-ASCII, `/v1/info` 200, probes open, 20 concurrent requests judged by their own header. `SECRET = "k" * 48`, `HEADER = "x-sidecar-secret"` (`test_auth.py:11-12`).
- `rag-sidecar/tests/test_health.py`: `/ready` 503 for unset or 31-character secret, 200 for 48, `load_settings` reads `RAG_SIDECAR_SECRET`, empty means unset, worker-on without env is 503.
- `rag-sidecar/tests/test_parse_jobs.py`: runner lifecycle, TTL `expired`, delete, artifacts, 401/503 per route (`:421-448`), `make_client` fixture (`:388-397`, `create_app(SidecarSettings(secret=...), converter=...)`), `StubConverter` with a gate file.
- `rag-sidecar/tests/test_ingest_worker_env.py`, `test_boot.py`, `test_cache_endpoints.py` (pins the `REDIS_URL=` line of `.env.example`), `test_image_config.py` and `test_image_boundary.py` (parse the `Dockerfile` stages; `test_the_dockerfile_has_the_expected_stages` needs `{"docling", "hhem", "runtime"}`).
- New file to add: `rag-sidecar/tests/test_site_credentials.py` (multi-secret settings, middleware, job binding, `/ready`, logging). Optionally a `test_dockerfile_railway.py` (Q5).

### Run commands `[VERIFIED: .github/workflows/pr-smoke.yml:293-294]`
- CI suite: `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q`
- Fast loop: `uv run --directory rag-sidecar --locked pytest -q tests/test_auth.py tests/test_health.py tests/test_parse_jobs.py tests/test_ingest_worker_env.py tests/test_site_credentials.py`. The base deps cover these (`StubConverter`, no Docling) `[ASSUMED]`; if not, use the CI extras line.
- Real Docling (nightly only): `uv run --locked --directory rag-sidecar --extra docling pytest -q -m real_docling` (`.github/workflows/nightly.yml:438`).
- `pyproject.toml` pins `pytest==9.2.0` (dev group) and `requires-python = ">=3.12,<3.13"`.

### Is the env-var list pinned? Sync rule
- `scripts/check-config.mjs` discovers names only in `src/**` (`process.env.X` / `env.X`) and in the four tracked files `scripts/config-server.js`, `scripts/config-ui/index.html`, `src/lib/env.ts`, `scripts/init-env.js` (`[VERIFIED: scripts/check-config.mjs:11-16]` `TRACKED = { 'config-server': ..., 'config-ui': ..., 'env-ts': ..., 'init-env': ... }`; `discoverNames` at `:53-63`). `rag-sidecar/` is not scanned.
- `scripts/ci/check-settings-classification.mjs` classifies only `RAG_*` names **of the manifest** (`manifestRagNames`, `:21-24`). Sidecar-only names outside the manifest need no classification.
- Precedent: `RAG_SIDECAR_PARSE_WORKERS`, `RAG_SIDECAR_PARSE_QUEUE`, `RAG_SIDECAR_PARSE_TTL_SECONDS`, `RAG_SIDECAR_MAX_UPLOAD_MB` and `RAG_SIDECAR_PAGE_CAP` appear **only** in `rag-sidecar/src/rag_sidecar/settings.py` and `rag-sidecar/tests/test_parse_jobs.py` (git grep). They are in no manifest, no init-env and no Config UI. `PROMPT_GUARD_ENABLED` is the same (settings + one sidecar test + AGENTS mention). `REDIS_URL` is in the manifest because the Config UI shows it (`env-manifest.json:3059-3071`, description "read by the sidecar only, never by the app") and in `rag-sidecar/.env.example`.
- **Rule:** a variable that only the sidecar reads, and that the Config UI need not show, lives in `rag-sidecar/src/rag_sidecar/settings.py` plus sidecar tests, optionally documented in `rag-sidecar/.env.example`. It needs no five-place sync, manifest entry or classification. **Pitfall:** writing `RAG_SIDECAR_SECRET_MED` into any `src/` file or the four tracked files would make `check-config.mjs` demand a manifest entry (its `NAME_PATTERN` matches `RAG_[A-Z0-9_]+`). Keep the names out of app code.
- `RAG_SIDECAR_SECRET` / `RAG_SIDECAR_URL` (the app side) are already managed in the manifest and classified `query` (`config/rag/settings-classification.json:850-856`). Nothing changes there.

## Q3. D4: `RAG_PARSER=docling` is the switch (config-only)

- Chain builder `[VERIFIED: src/lib/rag/ingest/parsers/chain.ts:25-36]`: `for (const entry of profile.parser.preference) add(entry === 'configured' ? config.parser : entry); add(config.parser); add('llamaparse'); add('docling'); if (isTextLike(...)) chain.push('text');`, with duplicates skipped.
- Profiles (read from `config/rag/processing-profiles.json` this session): `general@1`, `financial_report@1`, `contract_legal@1` and `product_technical@1` have preference `['configured']`; `invoice_receipt@1` has `['docling', 'configured']`; `scanned_image@1` has `['docling']`.
- Resulting PDF chains:

| Profile | `RAG_PARSER` unset (= `llamaparse`) | `RAG_PARSER=docling` |
|---|---|---|
| general, financial_report, contract_legal, product_technical | `llamaparse, docling` | `docling, llamaparse` |
| invoice_receipt | `docling, llamaparse` | `docling, llamaparse` |
| scanned_image | `docling, llamaparse` | `docling, llamaparse` |

  These are pinned by `tests/rag/ingest/parser-chain.test.ts:114-127` (`toEqual(['docling', 'llamaparse'])` for `{ parser: 'docling' }`).
- Default: `[VERIFIED: src/lib/rag/ingest/config.ts:277]` `parser: parseChoice('RAG_PARSER', env.RAG_PARSER, ['llamaparse', 'docling'], 'llamaparse', warnings)`. Empty means `llamaparse`, and an invalid value means `llamaparse` with a warning (`config.ts:144-156`). `src/lib/env.ts:318` `RAG_PARSER: process.env.RAG_PARSER || 'llamaparse'`. **Unset equals today's chain exactly.**
- Fallback semantics `[VERIFIED: chain.ts:52-86]`: `pending` returns `{ kind: 'pending' }` (no fallback while the job runs); a resume starts at the parser that owns the saved job (`resumeAt`). An unavailable parser (`not_configured`, `secret_missing`, `unsupported_format`) is skipped with `[Ingest] parser fallback`. A thrown `ParserError` (for example `job_failed:*`, `http_429` from a full queue, `timeout` after `MAX_JOB_AGE_MS = 15 * 60_000`, `job_lost`, `network`) falls through to the next parser. `CloudRefused` (LlamaParse with `RAG_PARSER_ALLOW_CLOUD=false`, thrown in `llamaparse-v2.ts:182,189`) falls through without a second log line. Nothing left gives `no_parser_available`. Test `'RAG_PARSER=docling with the sidecar answering 503 falls back to LlamaParse'` (`parser-chain.test.ts:161-168`).
- Medical (`RAG_PARSER_ALLOW_CLOUD=false`): LlamaParse is always refused, so a Docling failure ends `no_parser_available`, exactly today's failure. Leaving `RAG_PARSER` unset on `rag-med` is fine; the only cost is one guard refusal per upload.
- Classification: `[VERIFIED: config/rag/settings-classification.json:563-566]` `"name": "RAG_PARSER", "side": "ingestion", "mechanism": "reparse"`. Manifest: `env-manifest.json:2290-2302`, enum `llamaparse|docling`, default `llamaparse`, `ragAffecting: true`.
- Fingerprint effect: the fingerprint stores `parser_used` (the parser that actually ran), not the switch (`src/lib/rag/ingest/fingerprint.ts:146-166`). `expectedFingerprintFor` changes only the four switch variables and language parts (`fingerprint.ts:203,233-270`). So the impact dialog lists `RAG_PARSER` under `reparse` with an affected count of **0** (`fingerprint/impact.ts:162-201`). New uploads get `parser_used = docling` and their own fingerprint; existing documents are untouched; nothing rebuilds. Setting the variable on Vercel directly bypasses the Config UI dialog and the config gate (`RAG_CONFIG_GATE` is off by default).
- **Correction to D4's off-state:** once `RAG_SIDECAR_URL` + `RAG_SIDECAR_SECRET` are set, `invoice_receipt` and `scanned_image` uploads parse with Docling first even with `RAG_PARSER` unset. Invoice field extraction also calls `POST /v1/extract/invoice` (`src/lib/rag/ingest/invoice-client.ts:47-51`, active when URL and secret are non-empty). For prod the true off-state chain is "LlamaParse first for 4 of 6 profiles". Byte-for-byte today requires the sidecar variables unset. That is the rollback, and it stays valid.
- **Decision: config-only, no new switch.** `RAG_PARSER=docling` on `myrag` is D4's switch, behind the owner phrase 「正式站改用 Docling 优先」.

## Q4. App client, resume and upload limits

- Client `[VERIFIED: src/lib/rag/ingest/parsers/sidecar-docling.ts:35]` `const SECRET_HEADER = 'x-sidecar-secret'`. The secret is sent only as that header (`:80-81`), and the file always as `input.bin` (`:116`). `getSidecarParser()` returns `not_configured` when `RAG_SIDECAR_URL` is empty (`:236-240`); an empty secret gives `secret_missing` (`:179,184`).
- Poll: submit, then poll until `request.pollUntil`, then return `{ kind: 'pending', job }` (`:189-219`). A 404 or `expired` resubmits once, then `job_lost` (`:202-207`). Up to 2 transient poll failures are allowed. Success downloads the artifacts, then `DELETE`s the job (`:208-213`). `MAX_JOB_AGE_MS = 15 * 60_000` and `REQUEST_TIMEOUT_MS = 30_000` (`parsers/shared.ts:15-17`).
- Budget: `DEFAULT_PARSE_POLL_BUDGET_MS = 45000`, `MIN 1000`, `MAX 55000` (`config.ts:95-97`); `pollUntil: Math.min(now() + ctx.config.parsePollBudgetMs, ctx.deadline - POLL_RESERVE_MS)` (`stages/parse.ts:183`). The route budget is `UPLOAD_BUDGET_MS = 50_000` (`src/app/api/process-document/route.ts:573`); `vercel.json` sets `"maxDuration": 60`.
- Resume: the knowledge-base dashboard posts to `/api/process-document` (`src/components/ui/document-dashboard.tsx:966`). On a 202 `processing` without `jobId` (`needsResume`, `ingest-resume.ts:53-58`) it calls `POST /api/rag/ingest/{id}/resume` up to `INGEST_RESUME_MAX_ATTEMPTS = 20`, stopping after `INGEST_RESUME_MAX_STALLED = 3` stalls (`ingest-resume.ts:7-11`). The sidecar keeps finished jobs for `parse_ttl_seconds` (3600). With 20 attempts of about 45 s each, the ceiling is roughly 15 minutes, which matches `MAX_JOB_AGE_MS`.
- Status for operators: `GET /api/rag/ingest/{id}` returns `status, version, processingStatus, lastCompleted, parserUsed, docType` plus `warnings` (`parse_pending`, `embedding_gaps`) and `reason` (`src/lib/rag/ingest/status.ts:129-136,94-99`). The resume answer carries `parserUsed`, `chunkCount`, `warnings`, `reason` (`src/app/api/rag/ingest/_lib/handlers.ts:153-163`).
- Upload limits:
  - `/api/process-document` unified path: `MAX_UNIFIED_FILE_SIZE = 20 * 1024 * 1024`, returning 413 (`route.ts:575,689-693`). `/api/upload` (chat attachments, not the knowledge base) has `MAX_FILE_SIZE = 10 * 1024 * 1024` (`src/app/api/upload/route.ts:16`).
  - Vercel: "Vercel Functions accept request bodies up to **4.5 MB** by default ... Requests exceeding the applicable limit return 413: `FUNCTION_PAYLOAD_TOO_LARGE`". The 20 MiB beta needs fluid compute, **Pro/Enterprise** with 4 GB memory, and `VERCEL_SUPPORT_LARGE_REQUEST_BODY=1` `[CITED: vercel.com/docs/functions/limitations]`.
  - No signed or direct-to-storage upload exists in `src/` (`createSignedUploadUrl` not found). **So a PDF above about 4.5 MB fails at Vercel with 413 before the function runs, and never reaches the sidecar.** This limit predates the sidecar: report it, do not fix it here. The dashboard calls `response.json()` on the 413 body, which is Vercel's, not ours, so the user sees a generic error `[ASSUMED]`. The sidecar's own limit is 20 MB (`max_upload_mb`), above this.

## Q5. Railway deployment specifics

### What the repo image looks like
- `rag-sidecar/Dockerfile` stages: `docling` (line 5), `hhem` (49), `bge-m3` (93), `runtime` (137, **last**, slim, no Docling). The comment at lines 1-4: "Production deploys build `--target docling` ...; the default target (the last stage, `runtime`) stays slim".
- Every stage uses `RUN --mount=type=cache,target=/root/.cache/uv` and `--mount=type=bind,source=uv.lock,...` (for example lines 20-23, 29-30).
- The `docling` stage sets `RAG_SIDECAR_DOCLING_ARTIFACTS=/opt/docling-models`, bakes the models with `docling-tools models download` (lines 32-35), runs `USER 10001`, `EXPOSE 8000`, and `CMD ["/app/.venv/bin/uvicorn", "rag_sidecar.main:app", "--host", "0.0.0.0", "--port", "8000"]` (line 47). **It binds a fixed 8000 and ignores `$PORT`.** Docker `HEALTHCHECK` hits `/health` on `127.0.0.1:8000`.

### Railway facts
| Fact | Source |
|---|---|
| No build-target selection; staff: "sorry but we don't support that at this time", suggests separate `Dockerfile.dev`/`Dockerfile.prod` (2025-02-18) | `[CITED: station.railway.com/questions/how-can-i-specific-target-for-dockerfile-24307849]` |
| Builds the last stage by default | community answer `[ASSUMED]`, consistent with Docker default |
| Bind mounts unsupported: staff "They are not." / "Cache mounts are supported" (2025-12-18) | `[CITED: station.railway.com/questions/are-bind-mounts-still-not-supported-in-r-a47f256b]` |
| Cache mounts must be `--mount=type=cache,id=s/<service id>-<target path>,target=<target path>`; env vars cannot be used in the id | `[CITED: docs.railway.com/guides/dockerfiles]` |
| Custom Dockerfile: service variable `RAILWAY_DOCKERFILE_PATH`, or config-as-code `build.dockerfilePath` | `[CITED: docs.railway.com/guides/dockerfiles, /config-as-code/reference]` |
| Config file does not follow Root Directory; give an absolute path, for example `/backend/railway.toml` | `[CITED: docs.railway.com/guides/monorepo]` |
| Healthcheck runs only at deploy, uses `PORT`, host `healthcheck.railway.app`, default timeout 300 s | `[CITED: docs.railway.com/reference/healthchecks]` |
| HTTP requests up to 15 min while data flows; bodies must finish within 5 min; 32 KB headers; no body-size limit stated | `[CITED: docs.railway.com/networking/public-networking/specs-and-limits]` |
| Hobby $5/month incl. $5 usage; RAM $10/GB-month; vCPU $20/vCPU-month; egress $0.05/GB; per-service max 48 GB / 48 vCPU; image limit 100 GB | `[CITED: docs.railway.com/reference/pricing/plans]` |
| Region "EU West Metal, Amsterdam" = `europe-west4-drams3a`; picked in service settings or via config-as-code `multiRegionConfig` | `[CITED: docs.railway.com/reference/deployment-regions]` |
| Variable changes are staged and need a deploy; sealed variables are hidden from UI and API and cannot be un-sealed | `[CITED: docs.railway.com/guides/variables]` |
| Usage limits: email alert (soft) and hard limit ("all your workloads will be taken offline"), all plans | `[CITED: docs.railway.com/reference/usage-limits]` |

### Consequence and minimal approach (product-code task for the executor)
Building the existing `Dockerfile` on Railway would either fail on the bind mounts or, if it built, produce the `runtime` image without Docling. With that image, `/ready` is 200 but every parse answers 503 `docling_unavailable`. So add:
1. `rag-sidecar/Dockerfile.railway`: a single stage equal to the `docling` stage (same base image digest, same `uv:0.11.32`, same `--extra docling --extra hidden-text`, same ENV, same model bake, `COPY config ./config`, user 10001). Differences: plain `COPY pyproject.toml uv.lock ./` + `RUN uv sync --locked --no-install-project ...` instead of bind mounts, no cache mounts (slower builds, no service-id coupling), and `CMD ["sh", "-c", "exec /app/.venv/bin/uvicorn rag_sidecar.main:app --host 0.0.0.0 --port ${PORT:-8000}"]`. That keeps 8000 locally and follows Railway's injected `PORT`. Drop or adapt `HEALTHCHECK` (Railway ignores it `[ASSUMED]`).
2. `rag-sidecar/railway.json` (config as code; the owner points the service at `/rag-sidecar/railway.json`): `build.builder` `DOCKERFILE`, `build.dockerfilePath` `Dockerfile.railway` (relative to Root Directory `rag-sidecar` `[ASSUMED]`; fallback is the service variable `RAILWAY_DOCKERFILE_PATH`), `build.watchPatterns` `["/rag-sidecar/**"]`, `deploy.healthcheckPath` `/ready`, `deploy.healthcheckTimeout` 300, `deploy.restartPolicyType` `ON_FAILURE`, `deploy.multiRegionConfig` `{"europe-west4-drams3a": {"numReplicas": 1}}`. Field names come from the cited reference; check exact JSON against `https://railway.com/railway.schema.json` at execution.
3. A sidecar test (`tests/test_dockerfile_railway.py`) asserting that `Dockerfile.railway` has the same `FROM` digest, uv version, extras, ENV keys and `COPY config ./config` as the `docling` stage, and has no `--mount=type=bind`. This catches drift between the two files. `scripts/ci/check-workflows.py:24` reads the uv pin from `rag-sidecar/Dockerfile` only; that is fine as long as the test keeps the pins equal. The existing `test_image_config.py` / `test_image_boundary.py` parse only `Dockerfile` and stay green.

### Service settings (owner)
Root Directory `rag-sidecar`. Region EU West (Amsterdam). **Replicas: 1.** Jobs live in process memory; two replicas would send a poll to the instance that does not know the job, which reads as 404 and a resubmit. Serverless/app-sleeping **off** (always-on). Resource limit about 4 GB RAM / 2 vCPU. Generate a `*.up.railway.app` domain (TLS automatic `[ASSUMED]`). Usage limits: alert at about $25 and hard limit $30 (the owner phrase says 每月上限 30 美元). **Hitting the hard limit takes the sidecar offline:** medical returns to `no_parser_available`, prod to LlamaParse only. Variables: `RAG_SIDECAR_SECRET_MED` (sealed), later `RAG_SIDECAR_SECRET_PROD` (sealed). Optional, non-secret: `OMP_NUM_THREADS=2` (`[ASSUMED]` tuning; the sidecar sets no thread count, and grep found no `num_threads` in `parse/`). Do **not** set `RAG_SIDECAR_SECRET`, `RAG_INGEST_WORKER`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RAG_APP_INTERNAL_URL` or `REDIS_URL`.

Cost check (verify at decision time): idle about 2 GB × $10 = about $20, plus CPU usage, plus $5 plan (with $5 credit) gives about $22-26/month (FINDINGS; RAM/CPU prices `[CITED: pricing/plans]`, idle RAM `[ASSUMED]` from FINDINGS). Links: https://railway.com/pricing, https://docs.railway.com/reference/pricing/plans, https://docs.railway.com/reference/usage-limits.

### Fly.io alternative (brief)
`fly.toml` supports `[build] dockerfile` and **`build-target`** ("The target stage must have a `CMD` or `ENTRYPOINT` set") `[CITED: docs.fly.io/reference/configuration]`, so the existing `Dockerfile` with `build-target = "docling"` works with no new Dockerfile. BuildKit mounts on Fly builders are `[ASSUMED]` supported. Use `[http_service] internal_port = 8000`, `auto_stop_machines = "off"` (the docs say the default is `"off"`), `[[vm]] memory = "4gb"`, `cpus = 2`, primary region `ams` or `lhr`. Pricing: https://fly.io/docs/about/pricing/. The owner needs a Fly account; there is no Fly MCP in sessions.

## Q6. Proof set and how the operator reads results

- `git show origin/ops/orchestrator-briefs:handoff/eval-medical/manifest.csv` has 790 rows plus a header. Columns: `aic,aic_packs,product_name,active_ingredient,atc,atc_desc,holder,strength,form,procedure,doc_type,source_url,sha256,bytes,page_count,has_text_layer,text_tokens,split`. All rows have `has_text_layer=True`; split counts are train 632 / test 158. **The largest file is 1,286,104 bytes, so no manifest PDF is above 4.5 MB.** `summary.md` on that branch says the corpus is "for local evaluation only ... Nothing here was ingested into a database".
- Picks (all `train`, to stay away from the test split; AIFA public URLs, no key):

| Role | AIC / doc | Bytes | Pages | sha256 (manifest) | source_url |
|---|---|---|---|---|---|
| Small | 038812 KENTERA RCP | 96,579 | 11 | 3e8c0597ba78... | https://api.aifa.gov.it/aifa-bdf-eif-be/1.0.0/organizzazione/4046/farmaci/38812/stampati?ts=RCP |
| Medium | 023616 SELOKEN RCP | 337,902 | 32 | fba0b3c06a87... | https://api.aifa.gov.it/aifa-bdf-eif-be/1.0.0/organizzazione/107/farmaci/23616/stampati?ts=RCP |
| Large (parse expected > 45 s, exercises `parse_pending` + resume) | 037634 PREZISTA RCP | 801,589 | 134 | f3d0040d6604... | https://api.aifa.gov.it/aifa-bdf-eif-be/1.0.0/organizzazione/1306/farmaci/37634/stampati?ts=RCP |
| Large backup | 048365 DARUNAVIR TILLOMED RCP | 990,836 | 113 | 145bfaad1884... | https://api.aifa.gov.it/aifa-bdf-eif-be/1.0.0/organizzazione/4374/farmaci/48365/stampati?ts=RCP |
| > 4.5 MB | none in manifest; operator picks any public PDF above 5 MB `[ASSUMED]` | - | - | - | expected 413 `FUNCTION_PAYLOAD_TOO_LARGE` at Vercel (pre-existing) |

  Whether 134 pages take more than 45 s on 2 vCPU is `[ASSUMED]`; if it finishes inside the budget, use the 113-page backup as well, and record the observed time.
- **Dedup pitfall:** `file_hash_dedup` runs before parse. A file whose sha256 already exists in the tenant ends `skipped_duplicate` with `parserUsed: null` (`src/lib/rag/ingest/stages/dedup.ts:15-40`), which proves nothing about parsing. rag-med holds 1,387 PDFs ingested from a container (FINDINGS). Before uploading, the operator computes `sha256sum` of the downloaded files (the server may re-render, so do not trust the manifest hash alone) and runs the read-only check below. Pick only files with 0 hits.
- Read-only SQL (Supabase SQL editor, rag-med project). Column names `[VERIFIED: supabase/migrations/0301_documents_versions.sql:7-24]`, which adds `status`, `processing_status`, `processing_state`, `doc_type`, `file_sha256`, `content_hash`, `parser_used`, `parser_version`, `processing_profile_id`, `processing_profile_version`, `original_path`. `ingest_fingerprint` comes from `0801_phase32_columns_checks.sql:70`. The status check is `'processing', 'ready', 'quarantined', 'failed', 'deleted', 'pending_review'` (`0801:45-47`). `documents.filename` and `document_chunks.content` / `document_id` come from the setup files (`multi-tenant-setup.sql:144-147`, `single-tenant-setup.sql:39-42`). The failure code is `processing_state->>'failure_reason'` (`src/lib/rag/ingest/status.ts:89-92`); a pending parse is `processing_state->'parseJob'` (`status.ts:94-96`).
  ```sql
  -- before upload: must return 0 rows
  select id, status, parser_used from documents where file_sha256 = any(array['<sha256-1>','<sha256-2>','<sha256-3>']);
  -- after upload
  select d.id, d.filename, d.status, d.processing_status, d.parser_used, d.parser_version,
         d.processing_profile_id, d.processing_state->>'failure_reason' as failure_reason,
         (d.processing_state ? 'parseJob') as parse_pending, d.ingest_fingerprint is not null as fingerprinted,
         (select count(*) from document_chunks c where c.document_id = d.id) as chunks,
         (select sum(length(c.content)) from document_chunks c where c.document_id = d.id) as chunk_chars
  from documents d where d.file_sha256 = any(array['<sha256-1>','<sha256-2>','<sha256-3>']) order by d.created_at;
  ```
  Expect `status = ready`, `parser_used = docling`, `chunks > 0`. Text coverage: compare `chunk_chars` with `pdftotext <file> - | wc -c` (`pdftotext` is available in this environment). Expect the same order of magnitude; chunks repeat table headers, so the ratio is not 1.
- App-side checks without SQL: `GET /api/rag/ingest/{id}` (`parserUsed`, `status`, `warnings`, `reason`). `POST /api/rag/admin/providers/test` with body `{"provider":"sidecar"}` as an admin (admin-only, `src/app/api/rag/admin/providers/test/route.ts:23-31`) probes `/ready` and `/v1/info` with the site's own secret (`src/lib/rag/admin/provider-probes.ts:334-339`). This is the owner-side auth check, and no agent sees the secret. Watch Vercel runtime logs live for `[Ingest] parser fallback` (Hobby keeps 1 h).

## Q7. Legacy parity smoke commands
- `npm run test-rag` resolves to `tsx eval/harness/run-smoke.mts` (`package.json:44`). There is no `scripts/test-rag-system.js`; the handoff's `test-rag` flags are parsed in `run-smoke.mts` (`'fixture-mode'` default `prechunked` at `:48`, `out` `:49`, `baseline` `:56`, `'run-config'` `:58`, `'gates-report-only'` `:71`).
- Files exist: `eval/config/runs/legacy.json`, `eval/baselines/fixture-baseline.json`, `eval/baselines/fixture-ingest-baseline.json`.
- CI form `[VERIFIED: .github/workflows/pr-smoke.yml:330-335]`:
  - `npm run test-rag -- --run-config eval/config/runs/legacy.json --baseline eval/baselines/fixture-baseline.json --out eval/out/smoke-legacy --gates-report-only false_refusal_rate` then `jq -e '.paired.all_zero == true' eval/out/smoke-legacy/gate.json`
  - `npm run test-rag -- --run-config eval/config/runs/legacy.json --fixture-mode ingest --baseline eval/baselines/fixture-ingest-baseline.json --out eval/out/smoke-legacy-ingest` then `jq -e '.paired.all_zero == true' eval/out/smoke-legacy-ingest/gate.json`
  - The handoff's first command lacks `--gates-report-only false_refusal_rate`; use the CI form.
- Relevance: the code change is sidecar-only Python, so these smokes guard against accidental app edits. The sidecar pytest suite is the real proof. CI runs both on the PR (`pr-smoke.yml` `eval-smoke` job, `uv sync --directory rag-sidecar --locked` first).

## Architecture Patterns

### Data flow (after the change)
```
Browser (rag-med / myrag dashboard)
  └─POST /api/process-document (Vercel dub1, ≤4.5 MB body, 50 s budget)
       └─ unified ingest → parse stage → buildParserChain(profile, RAG_PARSER)
            ├─ llamaparse (cloud guard: refused on rag-med)
            └─ docling client ──HTTPS + x-sidecar-secret=<site secret>──▶ Railway (Amsterdam)
                                                                          SharedSecretMiddleware
                                                                            ├─ no valid creds → 503
                                                                            ├─ no match → 401
                                                                            └─ match → scope.credential=(label,digest)
                                                                                 └─ /v1/parse/jobs → JobRunner[job_id] owner=digest
                 poll ≤45 s ◀── state (owner check: other site → 404) ───────────┘
            pending → 202 processing → browser loop POST /api/rag/ingest/{id}/resume (≤20×)
            succeeded → artifacts → DELETE job → chunk/embed/publish → documents.parser_used='docling'
```

### Recommended file changes (executor)
```
rag-sidecar/
├── src/rag_sidecar/settings.py     # + site secret scan, credentials(), credential problems, credentials_configured
├── src/rag_sidecar/auth.py         # match all credentials constant-time, put credential in scope
├── src/rag_sidecar/parse/jobs.py   # owner on _Job/_reserved/_expired; state/delete/artifact take owner
├── src/rag_sidecar/main.py         # /ready uses credentials; parse routes pass request credential
├── tests/test_site_credentials.py  # new (TDD first)
├── tests/test_dockerfile_railway.py# new
├── Dockerfile.railway              # new: docling stage, no BuildKit mounts, $PORT
├── railway.json                    # new: config as code
└── .env.example                    # + commented RAG_SIDECAR_SECRET_<SITE> placeholder lines
```

### Anti-patterns to avoid
- Breaking out of the compare loop on first match (timing reveals position).
- Binding jobs by label only and leaving the `_expired` memory unkeyed (cross-site "expired" leaks existence).
- Putting `RAG_SIDECAR_SECRET_*` names in `src/` or the four tracked config files (check-config failure).
- More than one replica, or app sleeping, on the host.
- Building the multi-stage `Dockerfile` on Railway (wrong stage or bind-mount failure).

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
|---|---|---|---|
| Secret comparison | `==` or byte loops | `hmac.compare_digest` on SHA-256 digests (already in `auth.py`) | Constant time, length-independent |
| Job ids | counters or filename-derived ids | `uuid.uuid4()` (already) | Unguessable; no user input in paths |
| Secret storage | logging or echoing values | `pydantic.SecretStr` (already) | Hidden in repr and dumps |
| TLS | self-managed certs | Railway generated domain | Managed |
| Parse resume | new queue or worker | existing `parse_pending` + `ingest-resume.ts` | Already works inside Vercel's 60 s |

## Common Pitfalls

1. **Wrong image stage on Railway.** `/ready` is 200 and every parse answers 503 `docling_unavailable`. Avoid it with `Dockerfile.railway` plus a test. Warning sign: the build log is short (no torch/Docling download), or the provider probe passes but uploads fail with fallback reason `docling_unavailable`.
2. **Bind/cache mounts fail the Railway build.** Use plain `COPY`.
3. **Port mismatch.** The fixed 8000 vs `PORT` causes healthcheck "service unavailable". Use `${PORT:-8000}` (or set `PORT=8000`).
4. **Duplicate upload proves nothing** (`skipped_duplicate`). Pre-check the sha256.
5. **Variable change redeploys and drops in-flight jobs for all sites.** The app resubmits once (`job_lost` after the second loss). Change variables off-hours.
6. **Single-secret regression.** Keep the reason strings `"sidecar secret not configured"` and `"unauthorized"` and the 503-vs-401 order unchanged. Existing tests must pass without edits.
7. **`secret_configured` semantics change breaks the worker.** Keep it as "default secret valid" and add a new property for multi.
8. **Shared queue starvation.** One site can fill 9 slots and others get 429 `parse_queue_full`, which the app treats as a parse failure (falls back or ends `no_parser_available` on medical). Accept for now (two sites, low volume); a per-credential cap is a later option.
9. **4.5 MB Vercel body limit.** Larger PDFs fail before the sidecar. This predates the sidecar.
10. **Hard usage limit takes the sidecar offline** mid-month.

## Code Examples (sketches; new names are proposals, existing values quoted above)

```python
# settings.py (sketch) - existing: SECRET_ENV_VAR = "RAG_SIDECAR_SECRET", min_secret_length: int = 32
SITE_SECRET_PREFIX = "RAG_SIDECAR_SECRET_"                      # proposed
_SITE_SUFFIX = re.compile(r"[A-Z0-9][A-Z0-9_]{0,31}")           # proposed
DEFAULT_LABEL = "default"                                       # proposed

def _site_secrets(environ) -> tuple[dict[str, SecretStr], tuple[str, ...]]:
    found, invalid = {}, []
    for name, value in environ.items():
        if not name.startswith(SITE_SECRET_PREFIX) or not value:
            continue
        suffix = name[len(SITE_SECRET_PREFIX):]
        if not _SITE_SUFFIX.fullmatch(suffix) or suffix == "DEFAULT":
            invalid.append(name)
            continue
        found[suffix.lower()] = SecretStr(value)
    return found, tuple(sorted(invalid))
```

```python
# auth.py (sketch) - existing: SECRET_HEADER = b"x-sidecar-secret"; 503 "sidecar secret not configured"; 401 "unauthorized"
provided = self._header_value(scope)
matched = None
if provided is not None:
    candidate = _digest(provided)
    for credential in self._credentials:            # no early exit
        if hmac.compare_digest(candidate, credential.digest):
            matched = credential
if matched is None:
    await self._respond(send, 401, "unauthorized"); return
scope["rag_sidecar.credential"] = matched          # proposed key
await self.app(scope, receive, send)
```

```python
# jobs.py (sketch) - existing 404 bodies: "job_not_found", "artifact_not_found"
def state(self, job_id: str, owner: bytes) -> ParseJobState | None:
    ...
    job = self._jobs.get(job_id)
    if job is None:
        expired_owner = self._expired.get(job_id)
        if expired_owner is not None and hmac.compare_digest(expired_owner, owner):
            return ParseJobState(job_id=job_id, status="expired")
        return None
    if not hmac.compare_digest(job.owner, owner):
        return None
```

## Runtime State Inventory
Not a rename or migration. For completeness:

| Category | Items found | Action |
|---|---|---|
| Stored data | None. Jobs are in sidecar memory and temp dirs only. `documents.parser_used` gets `docling` for new uploads only | none |
| Live service config | Railway service (new), Vercel env on `rag-med` / `myrag` | owner checkpoints |
| OS-registered state | None | none |
| Secrets/env vars | Host: `RAG_SIDECAR_SECRET_MED`, `RAG_SIDECAR_SECRET_PROD` (sealed). Vercel: `RAG_SIDECAR_URL`, `RAG_SIDECAR_SECRET` per site. Prod optional `RAG_PARSER=docling` | owner sets values; agents never see them |
| Build artifacts | Railway image built from `Dockerfile.railway` | rebuild on push to the watched paths |

## Environment Availability (this session, for executor planning)

| Dependency | Required by | Available | Version | Fallback |
|---|---|---|---|---|
| uv | sidecar tests | yes | 0.11.32 | - |
| Python 3.12 | sidecar (`requires-python >=3.12,<3.13`) | no (only 3.13.18 installed) | - | `uv` downloads 3.12 on first `uv run` (needs network) |
| Node | app tests and smoke | yes | 22.23.5 | - |
| docker | optional local `Dockerfile.railway` build | binary present, daemon not checked | - | rely on Railway build log |
| pdftotext | coverage check | yes | - | - |
| Railway / Fly CLI | deploy | no | - | owner uses the web dashboard |

## Validation Architecture

| Property | Value |
|---|---|
| Framework | pytest 9.2.0 (sidecar); Vitest/Node for app (unchanged) |
| Config | `rag-sidecar/pyproject.toml` `[tool.pytest.ini_options] testpaths = ["tests"]` |
| Quick run | `uv run --directory rag-sidecar --locked pytest -q tests/test_auth.py tests/test_health.py tests/test_parse_jobs.py tests/test_ingest_worker_env.py tests/test_site_credentials.py tests/test_dockerfile_railway.py` |
| Full suite | `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q` |

| Behaviour | Test type | File | Exists? |
|---|---|---|---|
| Single secret unchanged (401/503/ready/probes/concurrency) | unit | `test_auth.py`, `test_health.py`, `test_parse_jobs.py` | yes, must stay unmodified |
| Site secrets loaded, labels, empty = unset, bad/`DEFAULT` suffix invalid | unit | `test_site_credentials.py` | Wave 0 |
| Each site secret authenticates; wrong → 401; short or duplicate never accepted; `/ready` reasons | unit | same | Wave 0 |
| Compare runs over all credentials (spy on `hmac.compare_digest` call count = N for any match position) | unit | same | Wave 0 |
| Job created with A: B gets 404 on GET/DELETE/artifact, A still reads; expired id: A `expired`, B 404 | unit | same | Wave 0 |
| 20 concurrent requests with two site secrets judged by their own header | unit | same | Wave 0 |
| Logs carry labels and variable names only, no values | unit (caplog) | same | Wave 0 |
| Worker still needs `RAG_SIDECAR_SECRET`; site secrets alone keep `worker_env_ready()` false with worker on | unit | `test_ingest_worker_env.py` / new | partly |
| `Dockerfile.railway` matches `docling` stage, no bind mounts, `$PORT` | unit | `test_dockerfile_railway.py` | Wave 0 |
| App unchanged | smoke | the two legacy smokes in Q7 | yes |
| Live proof | manual (owner) | Q6 SQL + provider probe | - |

## Security Domain

| ASVS category | Applies | Control |
|---|---|---|
| V2 Authentication | yes (service-to-service shared secrets) | ≥32-char per-site secrets, SHA-256 + `hmac.compare_digest`, no early exit |
| V3 Session | no | - |
| V4 Access control | yes | Parse-job owner binding; cross-owner returns 404 (IDOR) |
| V5 Input validation | yes | Env-name suffix grammar; existing upload/size validation unchanged |
| V6 Cryptography | yes | stdlib `hashlib`/`hmac` only |
| V7 Logging | yes | Labels and variable names only; never values or lengths |
| V14 Configuration | yes | Sealed host vars, worker off, no Supabase creds on host, `REDIS_URL` unset |

| Threat | STRIDE | Mitigation |
|---|---|---|
| Site B reads site A's parse result (document text) | Information disclosure | Owner digest on job and expired memory |
| Timing oracle on which secret matched | Information disclosure | Full-loop constant-time compare |
| One site floods the queue | DoS | Accepted for now; optional per-credential cap later |
| Host compromise exposes all site secrets, which also open each app's `/api/internal/rag/*` routes | Elevation | Residual (R5); sealed vars, owner-only Railway access, worker off |
| Secret in logs | Information disclosure | `SecretStr`; startup line lists labels only |

## Recommended Task Breakdown

### Code plan (one executor, sidecar only, TDD)
1. **Task 1 (RED):** write `rag-sidecar/tests/test_site_credentials.py` covering the behaviours in the validation table, using placeholder secrets (`"a" * 48`, `"b" * 48`) and `monkeypatch.setenv`. Run it: the new tests fail, the existing ones pass.
2. **Task 2 (GREEN settings):** in `settings.py`, add the site-secret scan, credential list (label, digest), problems tuple and `credentials_configured`. Keep `secret`, `secret_configured` and `worker_env_ready()` unchanged.
3. **Task 3 (GREEN auth + routes):** in `auth.py`, match against all credentials and put the credential into the scope. In `main.py`, `/ready` uses `credentials_configured` (same text when none) and the invalid-entry reason, and the parse routes pass the caller's digest. Add the startup log line (labels only).
4. **Task 4 (GREEN jobs):** in `parse/jobs.py`, add the owner on `_Job` and on reserve/start, keyed expired memory, and owner checks in `state`, `delete` and `artifact`. `submit()` gets an `owner` defaulting to the `default` credential's digest, for the tests.
5. **Task 5:** add `Dockerfile.railway`, `railway.json` and `tests/test_dockerfile_railway.py`. Add commented placeholder lines for `RAG_SIDECAR_SECRET_<SITE>` to `rag-sidecar/.env.example`; the REDIS_URL test must stay green.
6. **Task 6 (verify):** run the full sidecar suite (CI extras line), the two legacy smokes (Q7), `node scripts/check-config.mjs` and `node scripts/ci/check-settings-classification.mjs` (expect no change). Optionally run `docker build -f rag-sidecar/Dockerfile.railway rag-sidecar` if a Docker daemon is available. README/AGENTS docs only if the orchestrator asks.

### Ops rollout (owner checkpoints; agents give steps only)
1. `checkpoint:human-action` 「开始部署 Docling 侧车 Railway 每月上限 30 美元」 + 「共用一个侧车」: create the Railway project from the repo (branch after merge), Root Directory `rag-sidecar`, config file `/rag-sidecar/railway.json`, EU West, 1 replica, sleeping off, about 4 GB / 2 vCPU limit, usage alert $25 and hard limit $30, generate a domain. Add sealed `RAG_SIDECAR_SECRET_MED` (owner-generated, ≥32 chars, for example `openssl rand -base64 48`). Deploy. The build log must show torch/Docling and the model download.
2. `checkpoint:human-verify`: `GET https://<domain>/health` gives 200 and `/ready` gives 200 `{"status":"ready"}`. Unauthenticated `/v1/info` gives 401.
3. `checkpoint:human-action` 「先医疗站接侧车」: on Vercel `rag-med` (Production + Preview), set `RAG_SIDECAR_URL=https://<domain>` and `RAG_SIDECAR_SECRET=<same value as RAG_SIDECAR_SECRET_MED>`, then redeploy. Then run the admin provider test `{"provider":"sidecar"}` and expect ok.
4. `checkpoint:human-verify` (proof): sha256 pre-check (0 rows), upload small, medium and the 134-page PDF through the dashboard. Expect `ready`, `parser_used=docling`, chunks > 0, and the large one going through `parse_pending` + resume. Try a PDF over 5 MB and expect 413 (pre-existing). Record the times and the pdftotext coverage ratio.
5. `checkpoint:human-action` 「正式站接侧车」: add sealed `RAG_SIDECAR_SECRET_PROD` on Railway (this redeploys; do it off-hours). Set `RAG_SIDECAR_URL` + `RAG_SIDECAR_SECRET` on `myrag`, then redeploy. Verify with the provider test and one upload (general profile: still LlamaParse first).
6. Optional `checkpoint:human-action` 「正式站改用 Docling 优先」: set `RAG_PARSER=docling` on `myrag` and redeploy, then upload one PDF and expect `parser_used=docling`. The impact count is 0; nothing rebuilds.
7. Rollback (any time): remove `RAG_SIDECAR_URL` / `RAG_SIDECAR_SECRET` (and `RAG_PARSER`) on the Vercel project and redeploy; stop the Railway service. No data migration.

## Risks

- **R1** Railway build specifics (dockerfilePath relative to the root directory; whether Railway ignores Docker `HEALTHCHECK`) are not confirmed. Mitigation: the first deploy is an owner checkpoint with build-log review; the fallback is `RAILWAY_DOCKERFILE_PATH`.
- **R2** Docling throughput on 2 vCPU is unmeasured. A 134-page PDF could approach the 15-minute `MAX_JOB_AGE_MS`. Mitigation: proof step 4 measures it; resize the host if needed.
- **R3** Any Railway variable change or deploy restarts the shared process and drops every site's in-flight jobs (the app resubmits once).
- **R4** The shared queue (9 slots) can starve one site (429 counts as a parse failure).
- **R5** Each site's `RAG_SIDECAR_SECRET` also authenticates that app's internal callback routes (`checkSidecarSecret` callers listed in Q1). Setting it on Vercel makes those routes reachable with it, and the sidecar host holds every site's secret. Per-site secrets contain a leak of one site, not a host compromise.
- **R6** `REDIS_URL` on a shared sidecar would let any site read or write cache entries by naming another tenant key. Keep it unset.
- **R7** Hosting moves document bytes to Railway (EU). This differs from the medical site's `RAG_PARSER_ALLOW_CLOUD=false` intent only in that the compute is rented; the parse is self-hosted. Note it for the owner.
- **R8** The 4.5 MB Vercel limit caps real-world PDFs (pre-existing).

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|---|---|---|
| A1 | Railway builds the last Dockerfile stage by default | Q5 | Low: the plan avoids the multi-stage file |
| A2 | `railway.json` `dockerfilePath` is relative to Root Directory | Q5 | Build uses the wrong file; fix with `RAILWAY_DOCKERFILE_PATH` |
| A3 | Railway ignores Docker `HEALTHCHECK`; TLS automatic on generated domains | Q5 | Cosmetic |
| A4 | Base sidecar deps run the auth/parse tests without extras | Q2 | Use the CI extras line |
| A5 | 134 pages parse in > 45 s on 2 vCPU | Q6 | Use the 113-page backup or note "resume not exercised" |
| A6 | A public PDF > 5 MB is easy to find | Q6 | Skip that case; the limit is documented by Vercel |
| A7 | Idle RAM about 2 GB for cost | Q5 | Cost differs; the usage alert catches it |
| A8 | `OMP_NUM_THREADS=2` helps on 2 vCPU | Q5 | Optional tuning only |
| A9 | Dashboard shows a generic error on Vercel's 413 | Q4 | Cosmetic, pre-existing |
| A10 | Fly builders support BuildKit mounts | Q5 | Only for the alternative host |

## Open Questions

1. Should invalid entries make the whole sidecar refuse service (strict) or only fail `/ready` (proposed)? Recommendation: `/ready` only. Valid sites keep working, and Railway blocks bad deploys via the healthcheck.
2. Per-credential queue share now or later? Recommendation: later (two low-volume sites).
3. Should README_RAG_PIPELINE.md document `RAG_SIDECAR_SECRET_<SITE>`? Needs explicit doc permission (AGENTS §4.4).
4. Railway account owner and GitHub connection: the repo must be connected to the owner's Railway account (owner action).

## Sources

### Primary (repo, read this session)
`rag-sidecar/src/rag_sidecar/{settings.py,auth.py,main.py,parse/jobs.py,ingest/worker_env.py,ingest/maintenance.py}`, `rag-sidecar/tests/{test_auth.py,test_health.py,test_parse_jobs.py,test_image_config.py,test_image_boundary.py,test_cache_endpoints.py}`, `rag-sidecar/Dockerfile`, `rag-sidecar/.env.example`, `rag-sidecar/pyproject.toml`, `src/lib/rag/ingest/parsers/{chain.ts,sidecar-docling.ts,shared.ts}`, `src/lib/rag/ingest/{config.ts,fingerprint.ts,fingerprint/impact.ts,status.ts,stages/dedup.ts,stages/parse.ts,invoice-client.ts}`, `src/components/ui/ingest-resume.ts`, `src/app/api/process-document/route.ts`, `src/app/api/upload/route.ts`, `src/app/api/rag/ingest/_lib/handlers.ts`, `src/lib/rag/admin/provider-probes.ts`, `scripts/check-config.mjs`, `scripts/ci/check-settings-classification.mjs`, `scripts/rag/env-manifest.json`, `config/rag/settings-classification.json`, `config/rag/processing-profiles.json`, `supabase/migrations/0301_documents_versions.sql`, `0801_phase32_columns_checks.sql`, `.github/workflows/pr-smoke.yml`, `eval/harness/run-smoke.mts`, `origin/ops/orchestrator-briefs:handoff/eval-medical/{manifest.csv,summary.md}`.

### Secondary (official docs, fetched)
- [Railway Dockerfiles](https://docs.railway.com/guides/dockerfiles)
- [Railway config as code](https://docs.railway.com/config-as-code/reference)
- [Railway monorepo](https://docs.railway.com/guides/monorepo)
- [Railway healthchecks](https://docs.railway.com/reference/healthchecks)
- [Railway public networking limits](https://docs.railway.com/networking/public-networking/specs-and-limits)
- [Railway plans and pricing](https://docs.railway.com/reference/pricing/plans)
- [Railway regions](https://docs.railway.com/reference/deployment-regions)
- [Railway variables](https://docs.railway.com/guides/variables)
- [Railway usage limits](https://docs.railway.com/reference/usage-limits)
- [Fly.io configuration](https://docs.fly.io/reference/configuration)
- [Vercel Functions limits](https://vercel.com/docs/functions/limitations)

### Tertiary (Railway staff answers on community forum)
- [No Dockerfile target support](https://station.railway.com/questions/how-can-i-specific-target-for-dockerfile-24307849)
- [Bind mounts unsupported](https://station.railway.com/questions/are-bind-mounts-still-not-supported-in-r-a47f256b)
- [Cache mount id prefix threads](https://station.railway.com/questions/cache-mount-id-is-not-prefixed-with-cach-a8ced7f7)
- [Target feature request](https://station.railway.com/feedback/support-target-for-multi-stage-dockerfil-7f5337a6)

## Metadata
- Standard stack: HIGH (no new packages; stdlib `hmac`/`hashlib`, existing FastAPI/Pydantic).
- Architecture: HIGH for the repo, MEDIUM for Railway config details.
- Pitfalls: HIGH (code-read) / MEDIUM (platform).
- Package legitimacy: no external packages added, so no audit needed.
- Valid until: about 2027-01-03 for platform facts (Railway changes often); repo facts hold until the touched files change.
