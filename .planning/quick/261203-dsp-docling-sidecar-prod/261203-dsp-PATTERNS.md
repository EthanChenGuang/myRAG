# Quick 261203-dsp: Docling sidecar prod - Pattern Map

**Mapped:** 2026-12-04 · All paths are tracked source under `rag-sidecar/` (no mirrors). CONTEXT "Adjustments after research" A1–A4 apply.

## File Classification

| File | Role | Data flow | Analog | Match |
|---|---|---|---|---|
| `src/rag_sidecar/settings.py` (mod: `RAG_SIDECAR_SECRET_<SITE>` prefix scan) | config | env read | same file, `secret` / `load_settings` (L8, L44-81, L161-199) | exact |
| `src/rag_sidecar/auth.py` (mod: multi-credential, digest on scope) | middleware | request-response | same file `SharedSecretMiddleware` (L13-60) | exact |
| `src/rag_sidecar/parse/jobs.py` (mod: bind job + expired record to credential digest) | service/store | CRUD | same file `JobRunner.state/delete/artifact/_sweep_locked` (L114, 161-207, 273-284) | exact |
| `src/rag_sidecar/main.py` (mod: parse routes pass digest; `/ready` new reason) | route | request-response | same file `/ready` L187-205, parse routes L217-280 | exact |
| `src/rag_sidecar/ingest/worker_env.py` | (untouched) | - | guard: `tests/test_ingest_worker_env.py` must stay green unchanged | - |
| `tests/test_auth.py` (add per-site cases) | test | - | same file L1-60 | exact |
| `tests/test_parse_jobs.py` (cross-site 404, expired 404 for other site) | test | - | same file L210-233, L395-437 | exact |
| `tests/test_health.py` (ready reason for invalid site entries) | test | - | same file L30-86 | exact |
| `tests/test_parse_jobs.py` settings section (env parsing) | test | - | L308-360 (`test_settings_read_the_parse_variables_from_the_environment`, monkeypatch) | exact |
| `Dockerfile.railway` (new) | config | build | `Dockerfile` docling stage L5-47 | exact |
| `railway.json` (new) | config | deploy | none in repo | no analog |
| `tests/test_dockerfile_railway.py` (new equality test) | test | file compare | `tests/test_image_config.py` L120-127 | role-match |
| `.env.example` (mod, optional) | config | - | `rag-sidecar/.env.example` (tracked) | exact |

## Pattern Assignments

### settings.py
Secret is `SecretStr | None`, length checked by property, not by validation (lenient, so /ready reports):
```python
SECRET_ENV_VAR = "RAG_SIDECAR_SECRET"                       # L8
secret: SecretStr | None = None                             # L47
min_secret_length: int = 32                                 # L48
@property
def secret_configured(self) -> bool:                        # L80-81
    return self.secret is not None and len(self.secret.get_secret_value()) >= self.min_secret_length
```
`load_settings()` (L161-199): read `os.environ.get(...)`, `.strip()`, wrap in `SecretStr` only when non-empty; model is `frozen=True` (L45), so add e.g. `site_secrets: dict[str, SecretStr]` + `site_secret_errors: tuple[str, ...]` fields and compute in `load_settings` (scan `os.environ` keys with prefix `RAG_SIDECAR_SECRET_`; reject empty suffix, `DEFAULT`, <32 chars, duplicate values). Never put values in errors (codes/site names only). Unusable ints fall back silently via `_usable_int` (L133) — the precedent for leniency.

### auth.py
Compare sha256 digests with `hmac.compare_digest` (L13-14, L44-46); probes `/health`, `/ready` bypass (L9, L31-33); 503 `sidecar secret not configured` when nothing valid; 401 `unauthorized` otherwise. For multi-site: build `{digest: site}` at init, loop compare_digest over all (constant work), then set `scope["state"]["credential_digest"]` / site so routes can read `request.state`.

### parse/jobs.py + main.py routes
Routes map `None`/False to 404 `job_not_found` (main.py L254-269), artifact → 404 `artifact_not_found` (L271-280). Runner keeps `_expired: OrderedDict[str, None]` (L114, L282-284) and `state()` returns `ParseJobState(status="expired")` only if in `_expired` (L168). Change: store owner digest in `_Job` and in `_expired` (dict value instead of `None`); `state/delete/artifact(job_id, owner)` return None/False when owner differs → route 404 (identical body to unknown id, no existence leak).

### /ready (main.py L187-205)
```python
if not resolved.secret_configured:
    not_ready = SidecarReady(status="not_ready", reason="sidecar secret not configured")
    return JSONResponse(status_code=503, content=not_ready.model_dump(mode="json"))
if resolved.ingest_worker and not resolved.worker_env_ready():
    not_ready = SidecarReady(status="not_ready", reason="worker_env_missing")
```
Add the new snake_case reason (e.g. `site_secret_invalid`) in the same shape, after the secret check.

## Test Patterns

- **Auth** (`tests/test_auth.py` L1-60): `SECRET = "k" * 48`, `HEADER = "x-sidecar-secret"`, `create_app(SidecarSettings(secret=SecretStr(SECRET)))`, `TestClient(app).get("/v1/info", headers={HEADER: ...})`, assert status and `SidecarError.model_validate(r.json()).error == "unauthorized"`. Near-miss and non-ASCII cases (L30-40) to replicate per site.
- **Parse jobs** (`tests/test_parse_jobs.py`): fixtures `make_runner` (with `FakeClock`, `parse_ttl_seconds=60`) and `make_client(converter, secret=SECRET, **settings)` (L395-404); helpers `post_job`, `poll_state` (L407-417); `StubConverter()` fake jobs. Expired: L210-225 (advance `clock.now`, assert `"expired"`, dir gone). Unknown → `None`/`False`: L227-232. 401 parametrized over all four routes: L420-437 — copy for "site B gets 404 on site A's job (GET/DELETE/artifact, also after expiry)".
- **Settings from env**: L308-360 use `monkeypatch.setenv` then `load_settings()`; parametrize bad values (L340).
- **Ready**: `tests/test_health.py` L30-45 (`_client(SECRET_31)` → 503 `not_ready`), L76-80 asserts `SidecarReady.model_validate(r.json()).reason == "worker_env_missing"` — copy for the new reason; also assert valid credentials still 200 on `/v1/info` (lenient).
- **Copy equality** (`tests/test_image_config.py` L120-127):
```python
assert shipped.read_bytes() == (REPO_ROOT / "config" / "rag" / name).read_bytes(), (
    f"rag-sidecar/config/rag/{name} differs from config/rag/{name}; copy the repo file over it")
```
`REPO_ROOT = Path(__file__).resolve().parents[2]` (test_parse_routing_file.py L14). For Dockerfile.railway: extract the `AS docling` stage from `Dockerfile` (L5 to the next `FROM`), normalize only the documented differences (drop `--mount=...` lines / bind mounts, `--port 8000` vs `${PORT:-8000}` shell-form CMD), and assert the remaining lines equal, with an actionable message.

## Dockerfile.railway source (Dockerfile L5-47)
Copy verbatim except: L20-23 (`RUN --mount=type=cache ... --mount=type=bind ... uv sync --no-install-project`) → `COPY pyproject.toml uv.lock ./` first, then plain `RUN uv sync --locked --no-install-project --no-dev --extra docling --extra hidden-text`; L29 drop cache mount; L44-47 healthcheck/CMD → `sh -c "exec /app/.venv/bin/uvicorn rag_sidecar.main:app --host 0.0.0.0 --port ${PORT:-8000}"`. Keep pinned base digest and uv 0.11.32.

## No Analog
`railway.json` — no Railway config in repo; use RESEARCH.md (healthcheckPath `/ready`, `numReplicas: 1`, region EU West, `dockerfilePath: Dockerfile.railway`).

## Commands
- CI form: `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q` (`.github/workflows/pr-smoke.yml` L294).
- Targeted: same with `pytest -q tests/test_auth.py tests/test_health.py tests/test_parse_jobs.py tests/test_ingest_worker_env.py tests/test_dockerfile_railway.py`.
- Real Docling (optional): `uv run --locked --directory rag-sidecar --extra docling pytest -q -m real_docling` (nightly.yml L438).
