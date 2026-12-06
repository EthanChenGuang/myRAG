# Phase 8: Python Retrieval Service - Pattern Map

**Mapped:** 2026-12-02
**Files analyzed:** 41 new or modified files (stage 1: 24, stage 2: 9, stages 3 to 5: 8 groups)
**Analogs found:** 38 / 41

Line numbers are those read on 2026-12-02 and drift. Re-read by symbol at execution (CONTEXT.md rule). Every analog path below was checked with `git ls-files` and is tracked source.

Names marked *(proposed)* come from RESEARCH.md assumption A2 and may be renamed by the planner.

## File Classification

### Stage 1 (PYR-01)

| New/Modified File | New/Mod | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|---|
| `rag-sidecar/src/rag_sidecar/retrieval/__init__.py` | new | config | — | `rag-sidecar/src/rag_sidecar/ingest/__init__.py` (lazy-import rule, `rag-sidecar/tests/test_ingest_package_lazy.py`) | role-match |
| `rag-sidecar/src/rag_sidecar/retrieval/models.py` | new | model | transform | `rag-sidecar/src/rag_sidecar/contracts/eval_run.py` (`_Contract`, `TraceCandidate`) | exact |
| `rag-sidecar/src/rag_sidecar/retrieval/rpc_client.py` | new | service | request-response | `rag-sidecar/src/rag_sidecar/ingest/ledger_client.py` (`LedgerClient._rpc`) | exact |
| `rag-sidecar/src/rag_sidecar/retrieval/args.py` | new | utility | transform | `src/lib/rag/backend/pgvector.ts` (`buildRpcArgs`, `scopeArgs`, `versionAndIdentifierArgs`, `nullIfEmpty`) | exact (cross-language mirror) |
| `rag-sidecar/src/rag_sidecar/retrieval/fusion.py` | new | utility | transform | `src/lib/rag/fusion/rrf.ts` (`rrf`), `src/lib/rag/fusion/dedupe.ts` (`dedupeAndCap`), `splitLegs` and `mapRow` in `pgvector.ts` | exact (cross-language mirror) |
| `rag-sidecar/src/rag_sidecar/retrieval/stages.py` | new | utility | event-driven | `runStage` in `src/lib/rag/pipeline.ts`; call shape in `src/lib/rag/v2/stages/search.ts` | role-match (cross-language) |
| `rag-sidecar/src/rag_sidecar/retrieval/core.py` | new | service | request-response | `runSearchStages` tail in `src/lib/rag/v2/stages/search.ts` (search, fuse, dedupe) | role-match |
| `rag-sidecar/src/rag_sidecar/retrieval/jsnum.py` | new | utility | transform | none (RESEARCH.md "JS-compatible fixed formatting") | no analog |
| `rag-sidecar/src/rag_sidecar/retrieval/eval_app.py` | new | controller | request-response | `create_app` in `rag-sidecar/src/rag_sidecar/main.py` + `SharedSecretMiddleware` in `rag-sidecar/src/rag_sidecar/auth.py` | role-match |
| `rag-sidecar/tests/test_retrieval_args.py` | new | test | transform | `rag-sidecar/tests/test_contract_export.py` (`REPO_ROOT` reader of `tests/fixtures/`) | role-match |
| `rag-sidecar/tests/test_retrieval_fusion.py` | new | test | transform | same, plus `tests/rag/fusion/rrf.test.ts` for the cases | role-match |
| `rag-sidecar/tests/test_retrieval_core.py` | new | test | request-response | `rag-sidecar/tests/test_ingest_ledger_rows.py` (`httpx.MockTransport`), `rag-sidecar/tests/test_auth.py` (`asyncio.run`) | exact |
| `rag-sidecar/tests/test_ingest_boundary.py` | mod | test | batch | itself (`LEDGER_RPC_CLIENT` becomes an allow-list of two) | exact |
| `tests/fixtures/python-parity/*.json` | new | config (test data) | transform | `tests/fixtures/contracts/samples.json`, `tests/fixtures/rag-settings-hash-vector.json` | role-match |
| `tests/rag/v2/python-parity-args.test.ts` *(proposed)* | new | test | transform | `tests/rag/backend/pgvector-adapter.test.ts` (`recordingClient`, `baseRequest`, `config`) | exact |
| `tests/rag/v2/python-parity-fusion.test.ts` *(proposed)* | new | test | transform | `tests/rag/fusion/rrf.test.ts`, `tests/rag/fusion/dedupe.test.ts`, `tests/rag/fusion/helpers.ts` | exact |
| `src/lib/rag/deps.ts` | mod | provider | — | itself (`queryLlm`, `profileBatchEmbedder?` optional member, `setRagDepsForTests`) | exact |
| `src/lib/rag/v2/python-core.ts` *(proposed; TS side of the seam)* | new | service | request-response | `searchDelegate` handling in `src/lib/rag/v2/stages/search.ts` (`SearchDelegate`, `delegateFailureDetail`, `SearchStagesOutput`) | role-match |
| `src/lib/rag/v2/pipeline.ts` | mod | service | request-response | itself (`runV2PipelineBody`, the `runSearchStages` call) | exact |
| `eval/harness/python-retrieval.mts` | new | service | request-response | `eval/harness/sidecar-worker.mts` (`spawnSidecarModule`), `eval/harness/ingest-app-server.mts` (loopback handle shape) | role-match |
| `eval/harness/run-smoke.mts` | mod | config (CLI) | — | itself (`citations`, `groundedness` options) | exact |
| `eval/harness/run-eval.mts` | mod | service | — | itself (`RunEvalOptions.citations`, fake query LLM install and restore in `prepareInProcessEval`) | exact |
| `eval/src/rag_eval/phase_compare.py` | mod | service | batch | itself (`EqualRunsSpec`, `equal_runs_check`, `LatencyBudgetSpec`, `latency_budget_check`, `HarnessFlag`) | exact |
| `eval/tests/test_phase_compare.py` | mod | test | batch | itself (`_output`, `_with_latency`, the `equal_runs` and `latency_budget` tests) | exact |
| `eval/config/phase8-stage1-comparison.json` | new | config | batch | `eval/config/phase6-comparison.json` (runs `v2-all-off` and `query-layer-off`) | exact |
| `tests/eval-python-arm.test.ts` *(proposed)* | new | test | request-response | `tests/eval-harness.test.ts`, `tests/fixture-edge.test.mts` (`edge.calls`) | role-match |
| `eval/reports/phase-08/stage-1/comparison.{json,md}` | new | generated evidence | — | `eval/reports/phase-06/` | exact (tool-written, never hand-edited) |

### Stage 2 (PYR-02)

| New/Modified File | New/Mod | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|---|
| `rag-sidecar/src/rag_sidecar/contracts/retrieve.py` *(proposed name)* | new | model | request-response | `rag-sidecar/src/rag_sidecar/contracts/eval_run.py`, `contracts/retrieval.py` | exact |
| `rag-sidecar/src/rag_sidecar/contracts/__init__.py`, `export_schemas.py`, `contracts/samples.py` | mod | config | batch | themselves | exact |
| `rag-sidecar/schemas/Retrieve*.schema.json`, `src/lib/rag-eval/contracts.generated.ts`, `tests/fixtures/contracts/samples.json` | generated | — | — | written by `npm run gen:schemas` only | exact |
| `src/lib/rag/tenant/retrieve-token.ts` *(proposed)* | new | utility (auth) | transform | `src/lib/rag/tenant/voice-token.ts` | exact |
| `rag-sidecar/src/rag_sidecar/retrieval/token.py` *(proposed)* | new | utility (auth) | transform | `verifyVoiceToken` in `voice-token.ts`; digest-compare idiom in `rag_sidecar/auth.py` | role-match (cross-language) |
| `tests/rag/tenant/retrieve-token.test.ts`, `rag-sidecar/tests/test_retrieve_token.py` | new | test | transform | shared-vector pair as in stage 1; `rag-sidecar/tests/test_auth.py` for the negative cases | role-match |
| `scripts/ci/check-rag-boundary.mjs` | mod | utility (CI) | batch | itself (`RULES`, the `mint-scope` rule) | exact |
| `scripts/tests/check-rag-boundary.node-test.mjs` | mod | test | batch | itself (`makeRoot`, `rulesFor`, the `mint-scope` tests) | exact |
| `rag-sidecar/tests/test_retrieval_boundary.py` | new | test | batch | `rag-sidecar/tests/test_ingest_boundary.py` | exact |

### Stages 3 to 5 (brief)

| File group | Stage | Role | Closest Analog | Match |
|---|---|---|---|---|
| `rag-sidecar/src/rag_sidecar/retrieval/transform/*.py` (transformer protocol, group runner, fake LLM) | 3 | service, event-driven | `src/lib/rag/query/llamaindex/*.ts`, `runQueryLayer` in `src/lib/rag/query/run-layer.ts`, `eval/harness/fake-query-llm.mts`, output models in `rag_sidecar/contracts/query.py` | role-match (cross-language) |
| `rag-sidecar/config/rag/` copies of prompts and lexicon + equality test | 3 | config | existing sidecar copies of `config/rag/*.json` and their "copy must equal" test (`rag-sidecar/tests/test_parse_routing_file.py`) | exact |
| BM25 ladder, per-variant search, hosted rerank, refusal in `rag_sidecar/retrieval/` | 4 | service | `searchWithBm25`, `bm25Served`, `bm25Rows`, `bm25ArgsFrom`, `bm25CandidateLimit` in `pgvector.ts`; `src/lib/rag/rerank/`; `src/lib/rag/refusal/gate.ts`, `floor.ts` | exact (mirror) |
| `/v1/retrieve` router in `main.py` | 4 | controller | the `build_*_router` + `v1.include_router(...)` pattern in `create_app` | exact |
| TS client for `/v1/retrieve` under `src/lib/rag/` | 4 | service | `src/lib/rag/security/prompt-guard-client.ts` (sidecar client using `deps.fetch`, `not_configured` without URL and secret) | role-match |
| `RAG_RETRIEVAL_RUNTIME`, `RAG_RETRIEVE_TOKEN_SECRET` env sync | 4 | config | any Phase 6.2 switch through `RagEnvInput`, `loadRagConfig`, `readRagEnvInput` (`src/lib/rag/deps.ts`), plus the table in RESEARCH.md section B | exact |
| `config/rag/python-runtime-capabilities.json` + sidecar copy | 4 | config | `config/rag/parse-routing.json` and its sidecar copy | role-match |
| Live latency report script | 5 | utility, batch | `compute_latency` in `eval/src/rag_eval/report.py`, `rag_eval.weekly_report` | role-match |

---

## Pattern Assignments: Stage 1

### `rag-sidecar/src/rag_sidecar/retrieval/rpc_client.py` (service, request-response)

**Analog:** `rag-sidecar/src/rag_sidecar/ingest/ledger_client.py`

**Imports and timeouts** (lines 3-19):
```python
from __future__ import annotations

import logging
from datetime import datetime
from typing import Any

import httpx
from pydantic import BaseModel, ConfigDict, Field

from rag_sidecar.contracts.queue import IngestionJob
from rag_sidecar.ingest.supabase_headers import supabase_headers
from rag_sidecar.ingest.supabase_url import assert_supabase_api_url

logger = logging.getLogger(__name__)

_DEFAULT_CONNECT_TIMEOUT = 10.0
_DEFAULT_READ_TIMEOUT = 30.0
```

**Constructor, owned client, async context manager** (lines 98-128):
```python
class LedgerClient:
    def __init__(
        self,
        *,
        base_url: str,
        service_key: str,
        client: httpx.AsyncClient | None = None,
        connect_timeout: float = _DEFAULT_CONNECT_TIMEOUT,
        read_timeout: float = _DEFAULT_READ_TIMEOUT,
    ) -> None:
        api = assert_supabase_api_url(base_url, label="NEXT_PUBLIC_SUPABASE_URL")
        self._base_url = api.rstrip("/")
        self._service_key = service_key
        self._owns_client = client is None
        timeout = httpx.Timeout(connect=connect_timeout, read=read_timeout, write=read_timeout, pool=connect_timeout)
        self._client = client or httpx.AsyncClient(timeout=timeout)

    def __repr__(self) -> str:
        return f"LedgerClient(base_url={self._base_url!r})"

    async def aclose(self) -> None:
        if self._owns_client:
            await self._client.aclose()
```
The injected `client` parameter is what lets `test_retrieval_core.py` pass an `httpx.AsyncClient(transport=httpx.MockTransport(...))`. `__repr__` never shows the key; keep that.

**Core RPC call and error mapping** (lines 130-151):
```python
    async def _rpc(self, fn: str, body: dict[str, Any]) -> Any:
        if "tenant" in body or "tenant_key" in body:
            raise ValueError("ledger rpc bodies must not carry tenant fields")
        url = f"{self._base_url}/rest/v1/rpc/{fn}"
        headers = supabase_headers(self._service_key)
        try:
            response = await self._client.post(url, json=body, headers=headers)
        except httpx.TimeoutException as exc:
            raise Transient("ledger rpc timeout") from exc
        except httpx.HTTPError as exc:
            raise Transient("ledger rpc transport error") from exc

        if response.status_code < 400:
            if response.status_code == 204 or not response.content:
                return None
            return response.json()

        try:
            payload: Any = response.json()
        except ValueError:
            payload = {"message": response.reason_phrase or "error"}
        raise _map_error(response.status_code, payload)
```
Differences the retrieval client needs:
- It does send `p_tenant_key`. Do not copy the `"tenant" in body` guard; it does not match the `p_` key anyway.
- Error classes follow the `LedgerError` / `Transient` shape (lines 22-35, 86-95), with retrieval names. PostgREST error bodies carry `code` and `message`; map by `code` as `_map_error` does.
- `response.json()` uses Python's float parser, which is what the number-parity table in RESEARCH.md A1 requires. Never round, never pass through `Decimal` or float32.

**URL guard to reuse and tighten** (`rag-sidecar/src/rag_sidecar/ingest/supabase_url.py`, lines 13-30): `assert_supabase_api_url` accepts `http` only for `localhost` and `127.0.0.1`, but it also accepts any `*.supabase.co` host. Stage 1 must add its own check on top (D-13, RESEARCH.md A4 item 4): after the call, refuse when the parsed host is not `127.0.0.1` or `localhost`. That extra check is removed or gated on the token in stage 2.

**Headers** (`rag-sidecar/src/rag_sidecar/ingest/supabase_headers.py`, whole file): `supabase_headers(key)` returns `apikey` plus `Authorization: Bearer` only for JWT-shaped keys. Reuse it unchanged.

**Import cost (RESEARCH.md Pitfall 13):** `rag-sidecar/tests/test_ingest_package_lazy.py` has `test_importing_the_ledger_client_does_not_load_docling_core`. The first task adds the same kind of assertion for `rag_sidecar.retrieval.rpc_client` before deciding whether the two helper modules stay under `ingest/`.

---

### `rag-sidecar/src/rag_sidecar/retrieval/models.py` (model, transform)

**Analog:** `rag-sidecar/src/rag_sidecar/contracts/eval_run.py`

**Base class** (lines 31-32):
```python
class _Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
```

**Field style** (`TraceCandidate`, lines 159-174):
```python
class TraceCandidate(_Contract):
    rank: int = Field(ge=1)
    chunk_id: str
    document_id: str
    document_name: str | None = None
    content: str
    similarity: float
    ...
    legs: dict[str, int] = Field(default_factory=dict)
    floor_similarity: float | None = Field(default=None, exclude_if=_omit_none, json_schema_extra=omit_none_schema)
```
Optional fields that must be absent when unset use `exclude_if=_omit_none` with `json_schema_extra=omit_none_schema` (from `rag_sidecar.contracts.omit`). This is how `dupClusterId`, `isCurrent` and `documentVersion` of `mapRow` stay absent.

**Row shape to model** (`HybridRow` in `src/lib/rag/backend/pgvector.ts`, lines 36-59): `leg`, `rank`, `chunk_id`, `document_id`, `content`, `metadata`, `chunk_index`, `similarity`, `lexical_score`, `doc_type`, `language`, `parent_id`, `section_path`, `chunk_kind`, `document_filename`, `document_created_at`, `document_metadata`, `document_content_preview`, `dense_mode`, optional `dup_cluster_id`, `is_current`, `document_version`.

Rules from RESEARCH.md that override habit: `document_created_at` is `str | None`, never `datetime` (the ledger client's `datetime` fields are the wrong model here); `metadata` and `document_metadata` are untouched `dict[str, Any]`; the working `FusedHit` used inside `rrf` is mutable (a dataclass), while wire models stay frozen. The row model uses `extra="ignore"` like `ParseCacheEntry` (`ledger_client.py` lines 38-39) so a new SQL return column does not break Python; the request model uses `extra="forbid"`.

**Stage record vocabulary** (`src/lib/rag/types.ts`): `StageRunStatus = 'ok' | 'skipped' | 'disabled' | 'degraded' | 'error' | 'timeout' | 'aborted'`. The stage record model is `{name, status, reason?, started_ms, ended_ms, candidates_in, candidates_out, counts, detail?}` (RESEARCH.md Pattern 4).

---

### `rag-sidecar/src/rag_sidecar/retrieval/args.py` (utility, transform)

**Analog (mirror, key order matters):** `buildRpcArgs` in `src/lib/rag/backend/pgvector.ts` (lines 186-215)

```typescript
function buildRpcArgs(req: BackendSearchRequest, config: RagConfig, scan: DenseScanArgs): Record<string, unknown> {
  const filters = req.filters;
  return {
    p_tenant_key: scopeKey(req.scope),
    p_profile_id: req.embeddingProfileId,
    p_query_embedding: req.denseVector,
    p_lexical_tokens: req.lexicalTokens,
    p_dense_limit: req.denseVector && req.denseVector.length > 0 ? req.denseLimit : 0,
    p_lexical_limit: req.lexicalLimit,
    p_date_from: filters.dateRange?.from ?? null,
    p_date_to: filters.dateRange?.to ?? null,
    p_sources: nullIfEmpty(filters.sources),
    p_document_ids: nullIfEmpty(filters.documentIds),
    p_doc_types: nullIfEmpty(filters.docTypes),
    p_languages: nullIfEmpty(filters.languages),
    p_iterative_scan: scan.iterativeScan,
    p_exact_scan_cutoff: scan.exactScanCutoff,
    p_lexical_languages: nullIfEmpty(req.lexicalLanguages ?? undefined),
    p_supplier: filters.invoice?.supplier ?? null,
    p_amount_min: filters.invoice?.amountMin ?? null,
    p_amount_max: filters.invoice?.amountMax ?? null,
    p_currency: filters.invoice?.currency ?? null,
    p_chunking_override: req.chunkingProfileOverride ?? null,
    ...(filters.dateRange?.includeUndated === true ? { p_include_undated: true } : {}),
    ...scopeArgs(filters),
    ...(filters.effectiveOn ? { p_effective_on: filters.effectiveOn } : {}),
    ...versionAndIdentifierArgs(req.versionScope, req.identifiersNorm),
    ...accessRpcArgs(req.access),
  };
}
```

**Helpers to mirror exactly:**
- `nullIfEmpty` (lines 92-95): `None` for missing or empty lists.
- `scopeArgs` (lines 178-184): keys added only for a non-empty scopes filter; `p_scopes_include_untagged` only when `true`.
- `versionScopeArg` and `versionAndIdentifierArgs` (lines 68-81): `current` or unset adds nothing; `all` gives `{mode: 'all'}`; a range gives `{mode: 'range', from?, to?}`.
- `accessRpcArgs` in `src/lib/rag/tenant/access-filter.ts`: `off` adds nothing; `admin_all` gives `p_access_keys: ['all'], p_access_all: true`; `keys` gives the keys and `false`.

**Not mirrored:** `denseScanArgs` (lines 149-158). TS sends the resolved `iterativeScan` and `exactScanCutoff` in the request; Python forwards them (RESEARCH.md A1, Pattern 1). `buildRpcArgs` is not exported today; the TS vector runner reaches it through `createPgvectorBackend(...).search` with a recording client (see the vitest assignment below), so no export is needed.

---

### `rag-sidecar/src/rag_sidecar/retrieval/fusion.py` (utility, transform)

**Analog 1:** `rrf` in `src/lib/rag/fusion/rrf.ts` (lines 24-59)
```typescript
export function rrf(lists: RankedList[], k = 60): FusedHit[] {
  const orderedLists = [...lists].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const acc = new Map<string, { score: number; ranks: Record<string, number>; hit: RankedHit }>();

  for (const list of orderedLists) {
    if (list.weight <= 0 || list.hits.length === 0) {
      continue;
    }
    for (const hit of list.hits) {
      const existing = acc.get(hit.chunkId);
      if (existing) {
        existing.score += list.weight / (k + hit.rank);
        existing.ranks[list.id] = hit.rank;
      } else {
        acc.set(hit.chunkId, { score: list.weight / (k + hit.rank), ranks: { [list.id]: hit.rank }, hit });
      }
    }
  }

  return [...acc.values()]
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.hit.chunkId < b.hit.chunkId ? -1 : a.hit.chunkId > b.hit.chunkId ? 1 : 0;
    })
    .map((entry) => ({ hit: entry.hit, score: entry.score, ranks: entry.ranks }));
}
```
The Python body is given in RESEARCH.md "Code Examples" (`sorted(lists, key=lambda item: item.id)`, plain float division, `sorted(..., key=lambda row: (-row.score, row.hit.chunk_id))`). First hit object wins; summation follows sorted list-id order.

**Analog 2:** `dedupeAndCap` in `src/lib/rag/fusion/dedupe.ts` (lines 17-57). Counts keys are `candidates_in`, `deduped` (the number removed), `rerank_input`, `capped_from` (length before the slice). `byParent` skips a repeated non-null parent.

**Analog 3:** `splitLegs` and `mapRow` in `pgvector.ts` (lines 97-122, 160-175): row order is kept, never re-sorted; `leg` other than `dense` or `lexical` is dropped; `dense_mode` of `exact` or `ann` sets the leg meta.

**List ids and weights** (`listsFromLegs`, called at `search.ts` line 1260): `dense:<variantIndex>` and `lexical:<variantIndex>`, weights `leg_weights.dense * denseFactor` and `leg_weights.lexical`. Read `listsFromLegs` by symbol when writing `lists_from_legs`.

---

### `rag-sidecar/src/rag_sidecar/retrieval/stages.py` and `core.py` (utility and service)

**Analog (the three stage calls to reproduce):** tail of `runSearchStages` in `src/lib/rag/v2/stages/search.ts`

Search record (lines 1094-1104), all-off path:
```typescript
      const searched = requireValue(
        await runStage<SearchResult>(
          searchSpec,
          signal,
          (stageSignal) => runBackendSearch(stageSignal),
          collector,
          {
            candidatesOut: (value) => value.denseTotal + value.lexicalTotal,
            counts: searchCounts,
            attributes: () => backendAttributes(selection()),
```

Fuse and dedupe (lines 1250-1300):
```typescript
  const fused = requireValue(
    await runStage(
      spec('fuse', 'throw'),
      signal,
      () => { ... fusedHits = rrf(lists, params.rrf_k); ... },
      collector,
      { candidatesOut: (value) => value.length, ... },
    ),
    'fuse',
  );
  ...
  const deduped = await runStage(
    spec('dedupe', 'skip'),
    signal,
    () => reserve(dedupeAndCap(fused, { byParent: config.v2.parentChild, cap: params.rerank_input_cap })),
    collector,
    {
      candidatesIn: fused.length,
      candidatesOut: (value) => value.hits.length,
      counts: (value) => ({ ...value.counts }),
    },
  );

  const capped = deduped.skipped ? reserve(sliceCap(fused, params.rerank_input_cap)) : deduped.value;
```
What `core.py` must carry over: `search` and `fuse` fail the request (`'throw'`); `dedupe` is `'skip'` and falls back to a plain cap of the fused list (`sliceCap`); the record fields per stage are those above (`candidatesOut` for search is dense plus lexical; `candidatesIn` and the four counts for dedupe). `run_stage` itself follows the RESEARCH.md example (`asyncio.timeout`, `TimeoutError` to `timeout` or `skipped`, other exceptions to `error` or `skipped`, `time.perf_counter`). Read `runStage` in `src/lib/rag/pipeline.ts` by symbol for the exact status and reason pairs.

Span attributes (`backendAttributes`, lines 364-371) and detail codes stay on the TS side of the seam (RESEARCH.md Pattern 4).

---

### `rag-sidecar/src/rag_sidecar/retrieval/eval_app.py` (controller, request-response)

**Analog:** `create_app` in `rag-sidecar/src/rag_sidecar/main.py` and `rag-sidecar/src/rag_sidecar/auth.py`

App construction (`main.py` lines 183-191):
```python
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)

    app.add_middleware(SharedSecretMiddleware, settings=resolved)

    @app.get("/health", response_model=SidecarHealth)
    def health() -> SidecarHealth:
```

Middleware facts to rely on (`auth.py` lines 9-10, 39-46): `PROBE_PATHS = frozenset({"/health", "/ready"})` pass without the header; every other path needs `x-sidecar-secret`; an unconfigured secret answers 503; `SidecarSettings.secret_configured` requires 32 or more characters (`settings.py` lines 48-49, 82-83). So the harness's random per-run secret must be at least 32 characters, and the health wait must poll `/health`.

Constraints from D-14: `eval_app.py` is not imported by `main.py`, adds no route to the production app, and reads only the edge URL, the fixture service-key placeholder and the worker secret from its environment. The request body model is `extra="forbid"`; the reply is a Pydantic model dumped with `model_dump(mode="json")`.

---

### `rag-sidecar/tests/test_retrieval_core.py` (test, request-response)

**Analog:** `rag-sidecar/tests/test_ingest_ledger_rows.py` (header, lines 1-9) and `rag-sidecar/tests/test_auth.py` (lines 98-104)

```python
from __future__ import annotations

import asyncio

import httpx

from rag_sidecar.ingest.ledger_client import LedgerClient
```
```python
    async def run() -> list[int]:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://sidecar") as client:
            responses = await asyncio.gather(*(client.get("/v1/info", headers=h) for h in headers))
        return [r.status_code for r in responses]

    assert asyncio.run(run()) == expected
```
Convention: plain sync `def test_...` functions that call `asyncio.run(...)`; no pytest-asyncio. `httpx.MockTransport(handler)` stubs the RPC wire; `httpx.ASGITransport(app=...)` drives `eval_app` without a socket. Cases named by RESEARCH.md: stage records, timeout to status, the loopback-only guard, a PostgREST-shaped error body.

---

### `rag-sidecar/tests/test_retrieval_args.py`, `test_retrieval_fusion.py` and `tests/fixtures/python-parity/*.json`

**Analog for the Python reader:** `rag-sidecar/tests/test_contract_export.py` (lines 12, 93)
```python
REPO_ROOT = Path(__file__).resolve().parents[2]
...
REPO_ROOT / "tests" / "fixtures" / "contracts" / "samples.json"
```
**Analog for the TS reader:** `tests/contracts.test.ts` (lines 1-11)
```typescript
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..');
const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'contracts', 'samples.json'), 'utf8')) as { ... };
```
`tests/fixtures/rag-settings-hash-vector.json` (read by `tests/lib/rag-settings-hash.test.ts` and `scripts/tests/rag-settings-hash.node-test.mjs`) is the precedent for one vector file with two runners.

File shape (planner's choice, suggested): `{ "cases": [ { "name", "input", "expected" } ] }`, one file per function (`rpc-args.json`, `rrf.json`, `dedupe.json`). Required cases from RESEARCH.md Pitfall 3: a two-list tie at `0.03125`, a `1e-7` vector component, a multi-list sum, weight 0 and empty lists, every conditional argument key present and absent. Compare parsed values, not request text.

---

### `tests/rag/v2/python-parity-args.test.ts` (test, transform)

**Analog:** `tests/rag/backend/pgvector-adapter.test.ts`

Recording client (lines 19-64), request builder and config (lines 66-86):
```typescript
function baseRequest(over: Partial<BackendSearchRequest> = {}): BackendSearchRequest {
  const scope = mintScope('personal', USER_A, null);
  return {
    scope,
    embeddingProfileId: PROFILE,
    denseVector: [0.1, 0.2, 0.3],
    lexicalTokens: ['term'],
    lexicalLanguages: null,
    access: { mode: 'off' },
    filters: { currentOnly: true },
    denseLimit: 5,
    lexicalLimit: 5,
    signal: new AbortController().signal,
    ...over,
  };
}

function config(over: Record<string, string> = {}): RagConfig {
  resetRagConfigForTests();
  return loadRagConfig({ RAG_PIPELINE: 'v2', ...over });
}
```
Each vector case builds a `BackendSearchRequest` from the JSON input, runs `createPgvectorBackend({ adminClient: () => client, getConfig: () => config() }).search(...)`, and compares `calls[0].args` with `expected` (deep equality and key order). Tests may import `mintScope` (the `tests/` allow-list). Reset hooks in `beforeEach`/`afterEach` follow lines 88-99.

### `tests/rag/v2/python-parity-fusion.test.ts` (test, transform)

**Analog:** `tests/rag/fusion/rrf.test.ts` with `hit` and `rankedList` from `tests/rag/fusion/helpers.ts` (whole file, 34 lines). Existing tests use `toBeCloseTo(..., 12)`; the parity runner uses exact `toEqual` on scores, because D-16 forbids a tolerance.

---

### `src/lib/rag/deps.ts` (provider) — the eval-only seam

**Analog:** itself. Optional member precedent (lines 34-38):
```typescript
  /** Optional: embeds several queries in one provider call. Null means the provider offers none and the caller embeds them in parallel. */
  profileBatchEmbedder?: (
    texts: string[],
    opts: { signal: AbortSignal; profile: EmbeddingProfile },
  ) => Promise<ProfileQueryEmbedding[] | null>;
```
Override mechanism (lines 242-255):
```typescript
let overrides: Partial<RagDeps> = {};

export function getRagDeps(): RagDeps {
  return { ...defaults, ...overrides };
}

export function setRagDepsForTests(partial: Partial<RagDeps>): void {
  overrides = { ...overrides, ...partial };
}

export function resetRagDepsForTests(): void {
  overrides = {};
  defaultQueryLlm = null;
}
```
Add `retrievalCore?: RetrievalCoreDelegate` *(proposed)* to `RagDeps` with a doc comment in the style of `queryLlm` (line 48: "tests and eval inject ..."). Do not add it to `defaults` (line 202): absent is the inert state D-31 requires. Do not add anything to `readRagEnvInput`: the seam is not an env switch.

A second "eval harness only" precedent is `setEvalScoreCalibration` in `src/lib/rag/refusal/floor.ts` (lines 95-102), a module-level value with a `reset...` twin.

### `src/lib/rag/v2/pipeline.ts` (service) — the call site

**Analog:** itself, `runV2PipelineBody`. `const deps = getRagDeps();` is already at line 135. The call to replace conditionally is at lines 431-474:
```typescript
    const search = await runSearchStages({
      input,
      scope,
      config,
      profile,
      params,
      embedding,
      signal,
      collector,
      stageOverrides: input.stageOverrides,
      variants: query.variants,
      variantEmbeddings,
      ...
      access,
      ...
    });
    searchesCounted = search.searchesCounted;
    sourceRecheck = search.sourceRecheck;
```
followed by `runRankStages({ ..., fusedHits: search.fusedHits, ... })` at line 484. The seam returns the same `SearchStagesOutput` (`search.ts` lines 307-322: `fusedHits`, `dedupeCounts`, `versionScope` required), so nothing after the call changes. Guard: `deps.retrievalCore && profile === 'eval'` (the file already uses `profile === 'eval'` at lines 355, 407, 470, 622). The spread style for optional inputs (`...(cond ? { key } : {})`) is the file's convention.

### `src/lib/rag/v2/python-core.ts` *(proposed)* (service) — TS side of the seam

**Analog:** the existing delegate in `src/lib/rag/v2/stages/search.ts` and `src/lib/rag/query/port-types.ts` (lines 42-51):
```typescript
export interface SearchDelegateContext {
  readonly signal: AbortSignal;
  readonly rrfK: number;
  readonly legWeights: { readonly dense: number; readonly lexical: number };
}

export type SearchDelegate = (port: RetrievalPort, context?: SearchDelegateContext) => Promise<string[]>;
```
Failure marking for a delegate (lines 300-302, 1053-1066): a typed error class, a fixed detail code, a `collector.record({ name, status, reason, startedAt, endedAt, detail })` and a `StageError`. Manual stage records use `collector.now()` for both ends (lines 1051, 1075-1092), which is how Python's offsets are mapped onto the TS clock.

What this module does (RESEARCH.md A4 item 3): refuse (throw) when the effective request needs anything outside the stage-1 capability set; build the request from values the pipeline already has (`scopeKey(scope)`, profile id, variant vectors, `buildFilters` output, `params`, the resolved scan args, stage timeouts); call the delegate; validate the reply; record `search`, `fuse`, `dedupe` and `python_runtime`; return `SearchStagesOutput`. No fallback to `runSearchStages` in stage 1 (Pitfall 1). The file lives under `src/lib/rag/`, so the boundary checker's `outsideRag` rules do not apply to it.

---

### `eval/harness/python-retrieval.mts` (service, request-response)

**Analog:** `eval/harness/sidecar-worker.mts`

Explicit child env (lines 54-61):
```typescript
function buildChildEnv(explicit: Record<string, string>): SidecarChildEnv {
  const env: SidecarChildEnv = { TIKTOKEN_CACHE_DIR: tiktokenCacheDir(), ...explicit, NODE_ENV: 'test' };
  env.RAG_SIDECAR_ENV = 'test';
  if (process.env.PATH) env.PATH = process.env.PATH;
  if (process.env.HOME) env.HOME = process.env.HOME;
  if (process.env.HOMEPATH) env.HOMEPATH = process.env.HOMEPATH;
  return env;
}
```
Launch resolution (lines 63-74): `uv run --project <rag-sidecar> python`, falling back to `python3` with `PYTHONPATH`.

Async spawn and tree kill (lines 76-88, 102-107):
```typescript
  const child = spawn(launch.command, [...launch.argsPrefix, '-m', moduleName, ...args], {
    cwd: launch.cwd,
    env: childEnv as NodeJS.ProcessEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
```
```typescript
function killTree(child: ChildProcess): void {
  const pid = child.pid;
  if (pid === undefined) return;
  try {
    process.kill(-pid, 'SIGKILL');
  } catch { ... child.kill('SIGKILL') ... }
}
```
Points the planner must settle, because `spawnSidecarModule` does not fit a long-lived worker as it stands:
- `buildChildEnv`, `resolvePythonLaunch` and `killTree` are module-private. Either export them from `sidecar-worker.mts` or add a long-lived variant in that file; do not copy them into a second file.
- `spawnSidecarModule` kills the child after `timeoutMs` (default 60 s, line 120) and resolves only on exit. The worker needs a handle that stays up until `close()`.
- It calls `assertTiktokenCache` (line 97); the retrieval worker does not count tokens, so the long-lived variant can skip that check.
- `resolvePythonLaunch` uses one `spawnSync` for `command -v uv` (line 64). That runs before the worker exists and is harmless; everything after it must be async (`spawn`, `fetch`), or the fake edge on the same event loop cannot answer Python (Pitfall 2).

Handle shape and loopback binding follow `eval/harness/ingest-app-server.mts` (lines 10-13, 69-81): `{ url, close(): Promise<void> }`, `listen(0, '127.0.0.1')`. The module name passed to `-m` is `uvicorn` with `rag_sidecar.retrieval.eval_app:app --host 127.0.0.1 --port <free port>`.

### `eval/harness/run-smoke.mts` and `eval/harness/run-eval.mts` (flag and install)

**Analog:** the `citations` flag, end to end.

`run-smoke.mts` option (line 64) and pass-through (lines 328-329); `parseArgs` is `strict: true` (line 82), so an undeclared flag fails:
```typescript
      citations: { type: 'boolean', default: false },
      groundedness: { type: 'boolean', default: false },
```
```typescript
    ...(values.citations ? { citations: true } : {}),
    ...(values.groundedness ? { groundedness: true } : {}),
```
`run-eval.mts` option with doc comment (`RunEvalOptions`, lines 216-219):
```typescript
  /** Sets options.citations on every request; implies includeAnswer. */
  citations?: boolean;
```
Install and restore of a harness dependency in `prepareInProcessEval` (lines 748-767), the model for installing `retrievalCore`:
```typescript
  let fakeQueryLlm: import('./fake-query-llm.mts').FakeQueryLlm | undefined;
  let restoreQueryLlm: (() => void) | undefined;
  if (shouldInstallFakeQueryLlm(process.env, { queryLayer: options.queryLayer })) {
    const depsModule = await import('../../src/lib/rag/deps.ts');
    ...
    const previous = depsModule.getRagDeps().queryLlm;
    ...
    depsModule.setRagDepsForTests({ queryLlm: () => fake });
    restoreQueryLlm = () => {
      depsModule.setRagDepsForTests({ queryLlm: previous });
      ...
    };
  }
```
Handle exposure and teardown (`InProcessEval`, lines 141-178; returned object and `close`, lines 785-826): add an optional member in the style of `fakeQueryLlm?` (line 172, returned with `...(fakeQueryLlm ? { fakeQueryLlm } : {})` at line 808) and call the restore and the worker's `close()` inside `close: async () => { ... }` next to `restoreQueryLlm?.()` (line 813), before the edge closes (line 817). The edge URL the worker needs is `startedEdge.url` (`edge: startedEdge`, line 788). The post-loop assertion "worker calls == items sent" belongs next to the existing `inProcess.edge.errors` check in `runEval` (around line 1398).

---

### `eval/src/rag_eval/phase_compare.py` (three additions)

**1. Harness flag** (line 1442):
```python
HarnessFlag = Literal["--citations", "--groundedness"]
```
Add `"--python-retrieval"`. The flag reaches the harness through `RunRequest.harness_flags` (line 399) and `*request.harness_flags` in `_spawn_harness` (line 1032); nothing else changes there.

**2. New check spec** — copy `EqualRunsSpec` (lines 1576-1584):
```python
class EqualRunsSpec(_Model):
    """D-42 a, e: item by item, this run's outputs equal those of an earlier item run on the same data."""

    kind: Literal["equal_runs"]
    reference: str

    @property
    def name(self) -> str:
        return f"equal_runs:{self.reference}"
```
Registration points, all four needed: `ITEM_CHECK_SPECS`-style tuple (lines 1644-1653), the `AnyCheckSpec` union (lines 1655-1666, discriminated on `kind`), the reference validation in `SwitchComparisonSpec._references` (line 1763: `isinstance(check, (EqualRunsSpec, SliceHoldSpec, RefusalsUnchangedSpec))` requires an earlier item run of the same fixture mode), and the dispatch chain in the runner (lines 2423-2425):
```python
            if isinstance(check, EqualRunsSpec):
                checks.append(equal_runs_check(output, item_outputs[check.reference], reference=check.reference))
```

**New check function** — copy the frame of `equal_runs_check` (lines 2179-2226): the `EQUAL_DATA_FIELDS` precheck (lines 2134-2143), `_traces_by_item` with the repeated-trace failure, the item-set comparison, then a per-item signature compare that names `first differing item <id>: <fields>` and reports `items_differing` in `measures`. Only the signature differs. Today's signature (lines 2156-2164) is:
```python
def _item_signature(item: ItemResult, trace: RagTrace | None) -> dict[str, Any]:
    signature: dict[str, Any] = {"result": item.model_dump(mode="json")}
    if trace is not None:
        signature["kept"] = [(chunk.rank, chunk.chunk_id, chunk.document_id, chunk.kept_by) for chunk in trace.kept]
        signature["refused"] = trace.refused
        signature["refusal_reason"] = trace.refusal_reason
        signature["refusal"] = trace.refusal.model_dump(mode="json") if trace.refusal is not None else None
        signature["answer"] = trace.answer
    return signature
```
The new signature (RESEARCH.md A3) holds per candidate `(rank, chunk_id, document_id, similarity, fused_score, final_score, match_reason, legs, language, rerank_score)` from `TraceCandidate` (`eval_run.py` lines 159-174), plus `context`, `used_documents`, `retrieval_config_hash`, `retrieval_strategy`, `query_language`, and `stage_status` and `stage_counts` without the names in `ignore_stages`. Exact `==`, no tolerance. A missing trace on either side must fail, not pass (the existing function tolerates `trace is None`; the new one should not). For Pitfall 1 the check can also require the `python_runtime` stage in every trace of the arm.

**3. `allow_extra_stages` on the latency check** — `LatencyBudgetSpec` (lines 1554-1566) gains `allow_extra_stages: list[str] = Field(default_factory=list)`; the rule to relax is in `latency_budget_check` (lines 2028-2031):
```python
            for stage in sorted(set(before) | set(latency)):
                if stage not in latency or stage not in before:
                    detail.append(f"{stage} is measured in only one of this run and {check.against}")
                    continue
```
Skip the message only for a stage in `allow_extra_stages` that is present in this run and absent in the reference; the stage still counts in `retrieval_total` and still appears in `measures`.

### `eval/tests/test_phase_compare.py`

**Analog:** itself.
- Output builder `_output(...)` (lines 118-154) and `_candidate` (lines 112-115); a score difference is made with the `dense={item_id: value}` argument, a rank change with `rank2=(...)`.
- `equal_runs` tests to mirror (lines 1425-1450): identical passes; first differing item is named and `measures["items_differing"]` is set; other data fails; differing item sets fail.
- Latency helper and test (lines 1111-1116, 1183-1193): `_with_latency(output, {stage: p95})` and the band test; add a case with an extra `python_runtime` stage with and without `allow_extra_stages`.
- Flag acceptance: `test_switch_spec_rejects_unknown_checks_secrets_and_unknown_flags` (lines 790-802) and `test_default_runner_passes_switches_and_harness_flags` (lines 861-885) show how a flag is asserted in `argv`.
- Committed-spec test: `test_committed_spec_validates` (line 635) and the Phase 6 spec assertions (lines 1599-1603) are the model for a test that loads `eval/config/phase8-stage1-comparison.json`.

### `eval/config/phase8-stage1-comparison.json`

**Analog:** `eval/config/phase6-comparison.json` head (lines 1-12) and its `v2-all-off` / `query-layer-off` pair:
```json
{
  "schema_version": 2,
  "phase": "06",
  "noise": "eval/config/noise.json",
  "no_slice_drop_rule": { "version": 2, "min_gate_n": 10 },
  "baselines": {
    "prechunked": "eval/baselines/fixture-baseline.json",
    "ingest": "eval/baselines/fixture-ingest-baseline.json"
  },
  "runs": [ ... ]
}
```
Base run config: `eval/config/runs/v2-all-off.json` (`{"name": "v2-all-off", "env": {"RAG_PIPELINE": "v2"}, "overrides": null}`). The full stage-1 skeleton is in RESEARCH.md A3. Constraints from `SwitchRun` (lines 1682-1719): run names match `^[a-z0-9][a-z0-9._-]{0,63}$`; check names are unique per run; `report_only` must be the only check of its run; a referenced run must come earlier and share the fixture mode. `phase` must be `"08"`. The Python arm is selected by `harness_flags`, not by `switches` (the harness deletes every `RAG_*` process variable before the route loads).

### `tests/eval-python-arm.test.ts` *(proposed)* (same calls, same order; D-06)

**Analog:** `tests/eval-harness.test.ts` (lines 1-50: single-item golden file written to a temp directory, `InProcessEval` import, `NextRequest` to `/api/internal/rag/run`) and `tests/fixture-edge.test.mts` (line 629: "every supported read is recorded ... in edge.calls"; line 869: `hybrid_search_chunks` routing).

`FakeEdge.calls` entries for RPCs are `{ method: 'POST', path: '/rest/v1/rpc/<fn>' }` (`fake-edge.mts` lines 654, 673). They do not hold argument bodies, so "compare the parsed argument bodies" needs either a body field added to `FakeEdgeCall` (an `eval/harness/fake-edge.mts` change the plan must list) or a comparison done on the worker side. Note the file extension: tests that import `.mts` harness modules and need the worker are `.test.mts` under `node:test` or `.test.ts` under vitest depending on what they import; follow whichever the nearest existing harness test uses.

---

## Pattern Assignments: Stage 2

### `src/lib/rag/tenant/retrieve-token.ts` and `rag_sidecar/retrieval/token.py`

**Analog:** `src/lib/rag/tenant/voice-token.ts` (whole file, 145 lines)

Constants (lines 5-9), result unions (lines 23-29), usable-secret rule (lines 46-48), HMAC (lines 54-56):
```typescript
function hmac(secret: string, payloadB64: string): string {
  return crypto.createHmac('sha256', secret).update(payloadB64, 'utf8').digest('base64url');
}
```
Mint (lines 64-81):
```typescript
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return { ok: true, token: `${payloadB64}.${hmac(input.secret, payloadB64)}`, payload };
```
Verify order (lines 91-131): usable secret (503 `secret_not_configured`), string and length, two non-empty parts, signature through `crypto.timingSafeEqual(sha256(signature), sha256(expected))` (`bad_signature`), JSON object with typed claims (`malformed`), `v === 1` (`bad_version`), audience (`bad_audience`), `exp <= now` (`expired`), `iat > now + 30` (`issued_in_future`). The returned payload is rebuilt field by field, never spread from the parsed object.

Changes for the retrieve token: own audience `rag-retrieve`, own secret, TTL 60 s, own maximum length (the token travels in the body), claims per RESEARCH.md section B. The file sits under `src/lib/rag/tenant/`, so `scopeKey` and `scopeAccessFilter` are in reach and the existing `outsideTenant` predicate fits the single-minter rule. The Python verifier is the RESEARCH.md example; the digest-then-`hmac.compare_digest` idiom already exists in `rag_sidecar/auth.py` (lines 13-14, 44).

### `scripts/ci/check-rag-boundary.mjs` and its node test

**Analog:** the `mint-scope` rule (lines 575-590):
```javascript
  {
    id: 'mint-scope',
    description: 'mintScope used outside src/lib/rag/tenant/',
    appliesTo: outsideTenant,
    find: (text) => {
      const out = importMatches(text, ({ spec, clause, kind }) => {
        if (kind !== 'from') return null;
        if (clauseNames(clause).includes('mintScope')) return `mintScope from ${spec}`;
        if (/\*/.test(clause) && /(?:^|\/)tenant\/scope$/.test(specBase(spec))) return `namespace import of ${spec}`;
        return null;
      });
      const requireRe = /\{[^}]*\bmintScope\b[^}]*\}\s*=\s*(?:await\s+)?(?:require|import)\s*\(/g;
      out.push(...regexMatches(requireRe, text).map((m) => ({ index: m.index, message: 'mintScope via require' })));
      return out;
    },
  },
```
A literal-string rule follows `retrieval-rpc` (lines 501-506, `regexMatches(/.../g, text)`); a single-file exemption follows `outsideLakeraAdapter` (lines 113-114: `const X = 'src/lib/rag/...'; const outsideX = (rel) => rel !== X;`). Scan facts (lines 7-16): `SCAN_ROOTS = ['src', 'scripts', 'voice-agent/src', 'tests', 'eval/harness']`, JS and TS extensions only, `ALLOWLIST` exempts `tests/`, `scripts/tests/`, `eval/harness/`; a rule that must also hold in allow-listed paths sets `enforcedOnAllowlisted` (line 739). The Python-tree rule needs its own root and extension for that rule only.

Node test pattern (`scripts/tests/check-rag-boundary.node-test.mjs` lines 15-28, 264-283): `rulesFor({ 'src/lib/rag/context/x.ts': "...source..." })` returns `file:rule` strings; each new rule gets one positive and one negative fixture, and its id joins the list in the first test (lines 41-56).

### `rag-sidecar/tests/test_retrieval_boundary.py` and the `test_ingest_boundary.py` change

**Analog:** `rag-sidecar/tests/test_ingest_boundary.py` (whole file). The line that fails once `rpc_client.py` exists (lines 35-36):
```python
        if RPC_PATH in text and rel != LEDGER_RPC_CLIENT:
            violations.append(f"{rel}: {RPC_PATH} only allowed in {LEDGER_RPC_CLIENT}")
```
This change belongs to stage 1, in the same plan that creates `rpc_client.py` (F-9): `LEDGER_RPC_CLIENT` becomes a set of the two client paths. Keep the three-test structure: real tree passes, a synthetic violation in a copied temp tree is detected (lines 45-52), the allow-list is asserted.

### Contracts (`RetrieveRequest`, `RetrieveResult`, `RetrieveTenantToken`)

**Analog:** `rag_sidecar/contracts/eval_run.py` for conventions (above); the flow is models in `contracts/*.py`, import into `contracts/__init__.py`, list in `export_schemas.py` (`REPO_ROOT`, `SAMPLES_PATH` at lines 266-268), a sample in `contracts/samples.py`, then `npm run gen:schemas`. Generated files are never hand-edited. Tests: `rag-sidecar/tests/test_retrieval_contracts.py` and `test_contract_export.py` are the Python analogs; `tests/contracts.test.ts` asserts one sample per committed schema (line 28-30), so a model without a sample fails there.

---

## Shared Patterns

### Tenant input
**Source:** `scopeKey` in `src/lib/rag/tenant/scope.ts`; `p_tenant_key: scopeKey(req.scope)` in `buildRpcArgs`
**Apply to:** the TS seam (stage 1), the token (stage 2), `/v1/retrieve` (stage 4)
Stage 1 sends the scope key as a plain loopback field (D-11 allows it for the fixture tenant only); from stage 2 on the only source of `p_tenant_key` and `p_access_*` is the verified token, and request models are `extra="forbid"` with no tenant or access field.

### Service-to-service authentication
**Source:** `rag-sidecar/src/rag_sidecar/auth.py` (`SharedSecretMiddleware`, `SECRET_HEADER = b"x-sidecar-secret"`, `PROBE_PATHS`)
**Apply to:** `eval_app.py` (stage 1), `/v1/retrieve` (stage 4)

### Pydantic model conventions
**Source:** `rag-sidecar/src/rag_sidecar/contracts/eval_run.py` (`_Contract`, `_omit_none`, `omit_none_schema`)
**Apply to:** every Python model in this phase
```python
class _Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
```

### Python async tests without a plugin
**Source:** `rag-sidecar/tests/test_auth.py` (lines 98-104), `rag-sidecar/tests/test_ingest_ledger_rows.py`
**Apply to:** every new pytest file that awaits
Sync test functions, `asyncio.run(run())`, `httpx.MockTransport` or `httpx.ASGITransport`.

### Eval-only seams are inert by default and restored on close
**Source:** `setRagDepsForTests` in `src/lib/rag/deps.ts`; `restoreQueryLlm` in `prepareInProcessEval` (`eval/harness/run-eval.mts` lines 748-767, 813); `setEvalScoreCalibration` / `resetEvalScoreCalibration` in `src/lib/rag/refusal/floor.ts`
**Apply to:** `retrievalCore`, the worker handle
Capture the previous value, install, restore in `close()`. Never add the seam to `defaults`, never read it from env.

### Stage records and status vocabulary
**Source:** `runStage` in `src/lib/rag/pipeline.ts`; manual `collector.record({...})` in `search.ts` (lines 1057-1064, 1075-1092)
**Apply to:** `stages.py`, the TS seam, later the `python_runtime` record
One collector (TS). Python returns records; TS writes them.

### Logging
**Source:** project rule (AGENTS.md, `.claude/CLAUDE.md` Logging)
**Apply to:** all new code
Bracketed prefix, counts, ids and codes only. Never the tenant token, the service key, query text or chunk text. `LedgerClient.__repr__` shows the base URL only; keep that for the new client.

### No blocking calls in the harness
**Source:** `spawnSidecarModule` in `eval/harness/sidecar-worker.mts` (async `spawn`, `detached: true`, `killTree`)
**Apply to:** `python-retrieval.mts`, the delegate
`fetch` with a timeout; never `spawnSync` or a synchronous wait once the fake edge is serving.

---

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `rag-sidecar/src/rag_sidecar/retrieval/jsnum.py` | utility | transform | No JS-number formatting helper exists in Python code here. Use the `to_fixed` example in RESEARCH.md ("JS-compatible fixed formatting"). Stage 1 does not call it (TS builds `match_reason`); it may be deferred to stage 4 |
| Long-lived worker handle in `eval/harness/python-retrieval.mts` | service | request-response | Spawn, env and kill have analogs; a process kept alive across items with a health wait does not. `spawnSidecarModule` is one-shot with a kill timer |
| `config/rag/python-runtime-capabilities.json` and `pythonRuntimeSupports` (stage 4) | config, utility | — | No capability-declaration file exists; closest are the sidecar config copies with an equality test. Use RESEARCH.md section D |

## Findings the planner should act on

1. `buildChildEnv`, `resolvePythonLaunch` and `killTree` in `eval/harness/sidecar-worker.mts` are not exported, and `spawnSidecarModule` kills its child after a timeout. The stage-1 plan must list `sidecar-worker.mts` in `files_modified` (export or a long-lived variant), not only the new file.
2. `FakeEdgeCall` records method and path only. The D-06 test ("same calls, same order, same argument bodies") needs a body field on the edge's call record or another capture point; either way `eval/harness/fake-edge.mts` or the worker is touched.
3. `assert_supabase_api_url` accepts `*.supabase.co`. The stage-1 loopback-only guard is a separate check in `rpc_client.py`, with its own test.
4. `rag-sidecar/tests/test_ingest_boundary.py` fails as soon as `rpc_client.py` contains the RPC path. Its allow-list change must be in the same plan as the client.
5. `equal_runs_check` passes an item whose trace is missing on both sides. The new exact-retrieval check should fail on a missing trace.
6. `buildRpcArgs` is module-private. The TS vector runner goes through `createPgvectorBackend(...).search` with a recording client, so no production export is needed.

## Metadata

**Analog search scope:** `rag-sidecar/src/rag_sidecar/` (`ingest/`, `contracts/`, `auth.py`, `main.py`, `settings.py`), `rag-sidecar/tests/`, `src/lib/rag/` (`deps.ts`, `v2/`, `backend/`, `fusion/`, `tenant/`, `refusal/`, `query/port-types.ts`), `eval/harness/`, `eval/src/rag_eval/phase_compare.py`, `eval/tests/`, `eval/config/`, `scripts/ci/`, `scripts/tests/`, `tests/rag/`, `tests/fixtures/`
**Files read:** 30 (full or targeted ranges)
**Tracked-source check:** `git ls-files` on every analog path named above; all tracked, no mirror paths
**Pattern extraction date:** 2026-12-02
