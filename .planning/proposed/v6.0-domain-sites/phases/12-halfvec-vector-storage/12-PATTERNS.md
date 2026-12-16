# Phase 12: Half-Precision Vector Storage - Pattern Map

**Mapped:** 2026-12-08
**Files analyzed:** 17 (new or modified; migration names are placeholders `10xx`, the planner numbers them above 1043)
**Analogs found:** 17 / 17 (all tracked source, verified in repo)

Option realised: RESEARCH option D (profile id `openai-3-small-1536` kept; side copy table keyed by `chunk_id`, cast trigger on `document_chunks`, per-tenant state, `p_dense_storage` query arg with float4 fallback, report-first batched conversion, empty HNSW in migration, dense-leg eval tool).

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `supabase/migrations/10xx_halfvec_store.sql` (copy table, state table, guard + cast trigger, empty HNSW, grants) | migration | event-driven (trigger) | `0308_chunk_embeddings.sql` (table/HNSW), `0900_*` (state table `rag_lexical_stats_state`), `0901_lexical_stats_triggers.sql` (triggers on document_chunks) | exact |
| `supabase/migrations/10xx_halfvec_search.sql` (`hybrid_search_chunks`, `rag_bm25_search_chunks` + `p_dense_storage`) | migration | request-response (search RPC) | `1043_lexical_gather_bounded.sql` | exact (mandatory base) |
| `supabase/migrations/10xx_halfvec_legacy_rpcs.{single,multi}-tenant.sql` | migration | request-response | `0930_*.single-tenant.sql` / `0930_*.multi-tenant.sql` (`match_document_chunks`, `match_documents_by_workspace`) | exact |
| `supabase/migrations/10xx_halfvec_convert.sql` (batch/check/status/disable fns) | migration | batch | `1027_chunking_profile_retire_purge.sql` `rag_chunking_purge_batch` (lines 488-545); timeouts `1031`/`1042` | exact |
| Purge inventory row (inside store migration) | migration | CRUD | `1038_reference_key_store.sql:276-352` `rag_purge_store_inventory()` | exact |
| `src/lib/rag/halfvec/cli.ts` + `admin.ts` (`enable|convert|check|status|disable`) | utility (CLI) | batch | `src/lib/rag/lexical/stats-cli.ts` + `stats-admin.ts` (commands/targets), `src/lib/rag/chunking/cli.ts:116-124,298` (report-first, `--apply --database-host`) | exact |
| `package.json` script `rag:halfvec` | config | - | `package.json:28` `"rag:lexstats": "tsx src/lib/rag/lexical/stats-cli.ts"` | exact |
| `src/lib/rag/backend/pgvector.ts` (arg builder, fallback marker, `dense_mode` parse) | service | request-response | itself: `buildRpcArgs` ~190-215, `DENSE_ONLY_ARGS`/`bm25ArgsFrom` 223-229, `dense_mode` parse 168 | self |
| `src/lib/rag/backend/supabase-rpc.ts` (`vectorSearch` legacy args) | service | request-response | itself | self |
| `src/lib/rag/v2/stages/search.ts` (stage detail constants) | service | request-response | `search.ts:373-377` `LEXICAL_STATS_UNAVAILABLE` etc. | exact |
| `src/lib/rag/v2/config-hash.ts` (key only for non-default) | utility | transform | Phase 5.4 non-default-key pattern in same file | self |
| `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js` (3 sites), `scripts/config-ui/index.html`, `config/rag/settings-classification.json` | config | - | `RAG_LEXICAL_SCORING` mirrors (lines below) | exact |
| `rag-sidecar/src/rag_sidecar/retrieval/args.py` + `tests/fixtures/python-parity/rpc-args.json` | service (mirror) | request-response | `args.py:75-100` | self |
| `tests/rag-db/halfvec-*.test.mts` | test | - | `tests/rag-db/lexstats-statement-timeout.test.mts`, `publish-hot-flip.test.mts`, `bm25-filter-parity.test.mts`, `purge-store-coverage.test.mts`; modes from `tests/helpers/purge-fixture.mts:8` | exact |
| `tests/rag-db/access-canary-matrix.test.mts` (extend with halfvec leg) | test | - | itself | self |
| `eval/harness/dense-leg-run.mts` | eval tool | batch | `eval/harness/lexical-leg-run.mts` | exact |
| `eval/config/runs/<halfvec-on>.json` | config | - | existing run configs e.g. `eval/config/runs/access-groups-on.json` | role-match |

## Pattern Assignments

### `10xx_halfvec_store.sql` (migration, trigger-fed copy)

**Copy table + HNSW** — from `0308_chunk_embeddings.sql:10-20` (FK `ON DELETE CASCADE`, `tenant_key`, halfvec); adapted in RESEARCH §Code Examples:
```sql
CREATE TABLE IF NOT EXISTS public.<copy_table> (
  chunk_id uuid PRIMARY KEY REFERENCES public.document_chunks (id) ON DELETE CASCADE,
  tenant_key text NOT NULL,
  embedding public.halfvec(1536) NOT NULL
);
ALTER TABLE public.<copy_table> ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.<copy_table> FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.<copy_table> TO service_role;
CREATE INDEX IF NOT EXISTS <copy_table>_hnsw ON public.<copy_table>
  USING hnsw (embedding public.halfvec_cosine_ops) WITH (m = 64, ef_construction = 200);
```
Index must not name `is_current`/`status` (1033 rule; it is on the copy table anyway). Created empty in the migration (RESEARCH §Index Build Path option 1).

**Per-tenant state** — copy `0900_*` lines 26-33:
```sql
CREATE TABLE IF NOT EXISTS public.rag_lexical_stats_state (
  tenant_key text PRIMARY KEY,
  status text NOT NULL DEFAULT 'building',
  enabled_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  rebuilt_at timestamptz,
  compacted_at timestamptz,
  CONSTRAINT rag_lexical_stats_state_status_check CHECK (status IN ('building', 'ready'))
);
```
Use statuses `converting | ready` (RESEARCH Pattern 2). Precheck block raising 55000 like `0900` lines ~14-24.

**Cast trigger** — row-level `AFTER INSERT OR UPDATE OF embedding`, `SECURITY DEFINER`, `SET search_path = ''`; trigger style of `0901_lexical_stats_triggers.sql`. Body (RESEARCH Pattern 2): skip tenants not in state; `NEW.embedding IS NULL` → delete copy row (mirrors D-58 demotion `0806_supersession.sql:599-600`); else `INSERT … ON CONFLICT (chunk_id) DO UPDATE … WHERE copy.embedding IS DISTINCT FROM EXCLUDED.embedding`. No `l2_normalize` (0442 derive path does; do not copy).

**Purge inventory** — add one row to `rag_purge_store_inventory()` by redefining it from the newest body (`1038_reference_key_store.sql:276-352`), handling `cascade` (chunk FK). Keep `REVOKE … FROM PUBLIC, anon, authenticated; GRANT EXECUTE … TO service_role;` (1038:351-352). Re-run note for 0410/1024 grants.

### `10xx_halfvec_search.sql` (search RPCs)

**Analog:** `1043_lexical_gather_bounded.sql` — the only allowed base.
- Header style: lines 1-25 (marker, identity statement, operator re-run rules, rollback = re-run 1043).
- Precheck 55000 on prior body markers: lines 27-~45 (`strpos(p.prosrc, 'rag.lexical_gather_limit')` style).
- Drop overloads by catalog lookup first (lines ~46-62) because signature changes.
- Signatures: `hybrid_search_chunks` at 65, `SECURITY INVOKER` / `SET search_path = ''` at 121-122; `rag_bm25_search_chunks` at 661, 718-719.
- Arg whitelist like `p_iterative_scan` (1043:198-199) → `22023` for anything but `'float4'|'halfvec'`.
- Dense branch to fork (1043:368-378):
```sql
IF v_storage = 'legacy_column' THEN
  v_from := ' public.document_chunks c JOIN public.documents d ON d.id = c.document_id ';
  v_vec := format('c.embedding OPERATOR(public.<=>) $1::public.vector(%s)', v_dims);
  v_filter := v_filter || ' AND c.embedding IS NOT NULL ';
ELSE ... chunk_embeddings halfvec branch ...
```
Copy branch: `FROM <copy_table> h JOIN document_chunks c ON c.id = h.chunk_id …`, without `c.embedding IS NOT NULL` (Pitfall 2); lexical-hit similarity via subselect on `h` (Pitfall 1). `ef_search` expression at 1043:392 unchanged. Same param added to BM25 in same file (Pitfall 3; `bm25-filter-parity.test.mts`).

### `10xx_halfvec_legacy_rpcs.*-tenant.sql`
**Analog:** `0930_*.single-tenant.sql` (`match_document_chunks`), `0930_*.multi-tenant.sql` (`match_documents_by_workspace`). Common-then-mode-file convention (AGENTS §6). Or record "no effect under legacy" per RESEARCH Reader inventory line 191.

### `10xx_halfvec_convert.sql` (batch functions)
**Analog:** `1027_chunking_profile_retire_purge.sql:488-545`:
```sql
CREATE OR REPLACE FUNCTION public.rag_chunking_purge_batch(
  p_tenant_key text, ..., p_after uuid, p_limit integer, p_apply boolean)
RETURNS TABLE (..., next_after uuid, has_more boolean)
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '120s'
AS $$ ...
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 200 THEN
    RAISE EXCEPTION 'invalid_limit: 1 to 200' USING ERRCODE = '22023';
  END IF;
  IF p_apply IS NULL THEN RAISE EXCEPTION 'invalid_apply: true or false' USING ERRCODE = '22023'; END IF;
```
Keyset over `idx_document_chunks_tenant_current_id (tenant_key, id) WHERE embedding IS NOT NULL` (1033/1022). Timeout precedent and comment style: `1042_lexstats_timeouts.sql` (120s), `1031_large_version_writer_timeouts.sql:1-9` (PostgREST hoisting note). Do not reuse `rag_reembed_derive_batch` (0442).

### `src/lib/rag/halfvec/cli.ts` + `admin.ts`
**Analog A (commands, targets, deps injection):** `src/lib/rag/lexical/stats-cli.ts:1-40`:
```ts
export const LEXSTATS_COMMANDS = ['enable', 'rebuild', 'compact', 'check', 'status', 'disable'] as const;
export type LexstatsTarget = { kind: 'tenant'; tenantKey: string } | { kind: 'all' };
export type ParsedLexstatsArgs = | { ok: true; command: ...; target: ...; json: boolean } | { ok: false; error: string };
export interface CliIo { out: (line: string) => void; err: (line: string) => void; }
export interface LexstatsDeps { db: LexstatsDb; scoringMode: 'ts_rank_cd' | 'bm25'; ... }
```
uses `isTenantKey` from `../ingest/writer`, RPC wrappers + typed error class in `stats-admin.ts` (`LexstatsRpcError`). Prints tenant-key hashes and counts only (`createHash`).
**Analog B (report-first destructive):** `src/lib/rag/chunking/cli.ts:116-124` — `--dry-run`/`--apply` exclusive, `--apply needs --database-host <host> (the host the report prints)`; host derived from `NEXT_PUBLIC_SUPABASE_URL` (line 298); report-only exit 2, refusals exit 3 (usage lines 56-61).

### `src/lib/rag/backend/pgvector.ts`
Add `p_dense_storage` in the hybrid arg builder (~line 190-215, next to `p_iterative_scan: scan.iterativeScan` at 201) only when non-default, so off sends today's args. It flows to BM25 automatically via `bm25ArgsFrom` (223-229) unless added to `DENSE_ONLY_ARGS` — decide consciously (BM25 needs it for lexical-hit similarity, so keep it). Extend `dense_mode` parse at 168 (`'exact'|'ann'`) for a fallback marker.

### `src/lib/rag/v2/stages/search.ts`
Copy constant pattern at 373-377:
```ts
export const LEXICAL_SCORING_BM25 = 'lexical_scoring_bm25';
export const LEXICAL_STATS_UNAVAILABLE = 'lexical_stats_unavailable';
```
→ e.g. `DENSE_STORAGE_HALFVEC`, `DENSE_STORAGE_UNAVAILABLE`; fallback never a refusal. Request-field gating like `lexicalScoringArg` (379-384: return `{}` for default mode).

### Env mirroring (query-side read switch, optional ingestion-side write switch)
Copy every `RAG_LEXICAL_SCORING` site:
- `src/lib/env.ts:201` — `RAG_LEXICAL_SCORING: process.env.RAG_LEXICAL_SCORING || 'ts_rank_cd',`
- `scripts/init-env.js:632` — `RAG_LEXICAL_SCORING=ts_rank_cd` (under its `# RAG: <group>` banner)
- `scripts/config-server.js:679, 1770, 2349` (three templates)
- `scripts/config-ui/index.html:6589-6595` (select + help + i18n keys) and the dependency hint script ~11263
- `config/rag/settings-classification.json:525-526` — `{ "name": "RAG_LEXICAL_SCORING", "side": "query" }`
Checks: `node scripts/check-config.mjs`, `node scripts/ci/check-settings-classification.mjs`.

### `rag-sidecar/src/rag_sidecar/retrieval/args.py`
Mirror key-for-key, same order, conditional like the `include_undated` tail (`args.py:75-100`); update `tests/fixtures/python-parity/rpc-args.json` (Pitfall 11).

### Tests `tests/rag-db/halfvec-*.test.mts`
- Runner: `node --import tsx --test`, PGlite + pgvector; both modes via `MODES` from `tests/helpers/purge-fixture.mts:8` (`['single-tenant','multi-tenant']`).
- Timeout assertion: copy `lexstats-statement-timeout.test.mts` (proconfig contains `statement_timeout=120s`).
- HOT/1033 rule: extend or mirror `publish-hot-flip.test.mts`.
- Parity: `bm25-filter-parity.test.mts` must pass unchanged.
- Purge: `purge-store-coverage.test.mts` picks up the new inventory row.
- Canary: add halfvec read leg to `access-canary-matrix.test.mts`.

### `eval/harness/dense-leg-run.mts`
**Analog:** `eval/harness/lexical-leg-run.mts` lines 1-30: imports `RpcClient`, `bm25ArgsFrom`, `isTenantKey`, `GoldenItemSchema` from `contracts.generated.ts`; `PREFIX` log tag; `LEGACY_PROFILE_ID = 'openai-3-small-1536'`; git-ignored jsonl + `manifest.json`; console counts and durations only. Change to `p_lexical_limit 0`, exact via large `p_exact_scan_cutoff`, arms float4-ANN / halfvec-ANN / float4-exact. Percentiles: nearest-rank from `eval/harness/query-llm-stats.mts`.

## Shared Patterns

- **Service-role only + tenant assert:** `PERFORM public.rag_assert_tenant_key(p_tenant_key);` (1027:536); `REVOKE ALL … FROM PUBLIC, anon, authenticated; GRANT EXECUTE … TO service_role;` (1038:351-352); re-run 0410 after (1024 rule).
- **Function header:** `SECURITY INVOKER` (search/batch) or `DEFINER` (trigger), `SET search_path = ''`, writers `SET statement_timeout` (1027, 1031, 1042).
- **Migration file header:** marker, identity statement, re-run rules, rollback, "Idempotent; not folded" (1043:1-25); precheck 55000.
- **Fallback never refusal + stage detail:** Phase 4.4 ladder (`search.ts:373-377`).
- **Off equals today:** send arg / hash key only for non-default value (pgvector.ts conditional spreads at 210-214; config-hash Phase 5.4).
- **Logging:** bracketed prefix, ids and counts only (`[Lexical Legs]`, `[Vector Sync]`); propose `[RAG Halfvec]`.
- **Domain-neutral names** in `supabase/` and `tests/` (Pitfall 12).

## No Analog Found
None. Closest gap: row-level cast trigger with column list — pattern exists (~23 triggers on `document_chunks`, e.g. 0901), but the halfvec cast-identity claim is ASSUMED and needs an executor test.

## Metadata
**Search scope:** supabase/migrations, src/lib/rag/{backend,lexical,chunking,v2}, scripts/, config/rag, rag-sidecar/src/rag_sidecar/retrieval, tests/rag-db, tests/helpers, eval/harness, package.json
**Date:** 2026-12-08
