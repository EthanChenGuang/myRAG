# Phase 9, plan 09-01: chunking profile retire and purge - Pattern Map

**Mapped:** 2026-12-04
**Files analyzed:** 14 (7 new, 7 modified)
**Analogs found:** 13 / 14
**Checkout read:** `plan/chunking-cleanup`; trunk-only files read with `git show origin/main:<path>`. Every analog below is git-tracked (`git ls-files` checked).

Line numbers are of this checkout. The executor works from trunk; in product paths trunk differs only by migration 1026 and five `tests/rag-db/` files, so the numbers hold for every analog except the two trunk-only ones, which are marked `origin/main:`.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `supabase/migrations/1027_chunking_profile_retire_purge.sql` (new) | migration | batch, CRUD | `supabase/migrations/0413_chunking_activation.sql` (registry functions, grants), `1014_lexstats_compact_tenant_guard.sql` (header, precheck, tenant guard, bounded delete), `1022_finetune_export_keyset.sql` (cursor, limit) | exact (composed of three) |
| `src/lib/rag/chunking/cli.ts` (mod) | CLI entry | request-response | itself; `src/lib/rag/ingest/rules/cli.ts` (boolean flags, report first) | exact |
| `src/lib/rag/chunking/profile-ops.ts` (mod) | service (RPC wrapper) | CRUD | itself (`activateChunkingProfile`, `call`) | exact |
| `src/lib/rag/chunking/purge-ops.ts` (new) | service (RPC wrapper, loop) | batch | `profile-ops.ts` (`call`), `src/lib/rag/lexical/stats-cli.ts` and `stats-admin.ts` (per-tenant loop, hashed keys) | role-match |
| `src/lib/rag/chunking/report.ts` (mod, see note) | utility | transform | none for report lines; see "No Analog Found" | none |
| `tests/rag-db/chunking-retire.test.mts` (new) | test | CRUD | `tests/rag-db/chunking-activation.test.mts` | exact |
| `tests/rag-db/chunking-purge.test.mts` (new) | test | batch | `chunking-activation.test.mts` (mode loop, helpers), `origin/main:tests/rag-db/live-profile-filter.test.mts` (bulk seed) | exact |
| `tests/rag-db/chunking-stale-purge.test.mts` (new) | test | batch | same two | exact |
| `tests/rag-db/chunking-retire-cli.test.mts` (new) | test | request-response | `tests/rag-db/chunking-cli.test.mts` | exact |
| `tests/rag/chunking/cli-args.test.ts` (new) | test (vitest) | transform | `tests/rag/lexical-stats-cli.test.ts` | exact |
| `tests/helpers/chunking-profile-fixture.mts` (mod) | test helper | CRUD | itself; `tests/helpers/purge-fixture.mts` (`MODES`, `asRole`, `rows`, `count`, `sqlState`) | exact |
| `AGENTS.md` (mod) | docs | - | line 147 (Commands), line 457 (section 16 row) | exact |
| `README_RAG_PIPELINE.md` (mod) | docs | - | sections "Rollouts", "Red-team run" plus Contents list (lines 7-19) | exact |
| `tests/rag/rag-pipeline-doc.test.ts` (mod, optional) | test | - | itself, lines 176-193 | exact |

## Pattern Assignments

### `supabase/migrations/1027_chunking_profile_retire_purge.sql` (migration)

**Header comment** - copy the shape of `0906_lexical_rerank_stats.sql` lines 1-8 (a file that redefines nothing) and the closing sentence of `1014` line 11. State: what it adds, security, "no table, trigger or existing function changes", "Both deployment modes, not folded, idempotent", no re-run rule.

**Transaction and precheck** (`1014_lexstats_compact_tenant_guard.sql` lines 13-25):
```sql
BEGIN;

DO $lexstats_compact_guard_precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_lexstats_compact_tenant(text, integer)') IS NULL
     OR pg_catalog.to_regclass('public.rag_lexical_cluster_dirty') IS NULL THEN
    RAISE EXCEPTION '1014: apply migrations 0425 and 0900 to 0905 first' USING ERRCODE = '55000';
  END IF;
END
$lexstats_compact_guard_precheck$;
```
Use a uniquely named dollar tag, `to_regprocedure` for functions, `to_regclass` for tables, message `'1027: apply ... first'`, SQLSTATE 55000. Objects to test are listed in RESEARCH.md F.22.

**Idempotent DDL** (`1022_finetune_export_keyset.sql` lines 34-35): `CREATE INDEX IF NOT EXISTS ... WHERE ...`. Columns use `ALTER TABLE public.chunking_profiles ADD COLUMN IF NOT EXISTS`. Functions use `CREATE OR REPLACE FUNCTION` with fixed signatures. No data change in the file (the schema-equality test applies every migration twice).

**Registry function: actor check, doc-type resolution, row lock, no-op return, refusal** (`0413_chunking_activation.sql` lines 410-459):
```sql
CREATE OR REPLACE FUNCTION public.rag_activate_chunking_profile(p_profile_id text, p_actor text, p_doc_type text DEFAULT NULL)
RETURNS TABLE (activated_profile text, previous_profile text, doc_type text, changed boolean)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '120s'
AS $$
#variable_conflict use_column
DECLARE ...
BEGIN
  IF p_actor IS NOT NULL AND p_actor !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'invalid_actor: the actor must be a uuid' USING ERRCODE = '22023';
  END IF;
  v_actor := COALESCE(p_actor, 'cli');

  IF p_profile_id IS NULL THEN
    RAISE EXCEPTION 'chunking_activation_refused:unknown_profile' USING ERRCODE = '55000';
  END IF;
  IF p_doc_type IS NOT NULL THEN
    v_doc_type := p_doc_type;
  ELSE
    SELECT count(*)::integer, min(cp.doc_type) INTO v_count, v_doc_type FROM public.chunking_profiles cp WHERE cp.id = p_profile_id;
    IF v_count = 0 THEN RAISE EXCEPTION 'chunking_activation_refused:unknown_profile' USING ERRCODE = '55000'; END IF;
    IF v_count > 1 THEN
      RAISE EXCEPTION 'chunking_activation_refused:ambiguous_profile (the id exists for % doc types; name the doc type)', v_count USING ERRCODE = '55000';
    END IF;
  END IF;

  PERFORM 1 FROM public.chunking_profiles cp WHERE cp.doc_type = v_doc_type ORDER BY cp.id FOR UPDATE;

  SELECT * INTO v_target FROM public.chunking_profiles cp WHERE cp.id = p_profile_id AND cp.doc_type = v_doc_type;
  IF NOT FOUND THEN RAISE EXCEPTION 'chunking_activation_refused:unknown_profile' USING ERRCODE = '55000'; END IF;

  IF v_target.status = 'active' THEN
    RETURN QUERY SELECT v_target.id, v_target.previous_active_id, v_doc_type, false;
    RETURN;
  END IF;
```
Copy for `rag_retire_chunking_profile`: same actor regex and `'cli'` default, same resolution, the same `FOR UPDATE ... ORDER BY cp.id` lock (so retire cannot interleave with activate or rollback), `changed = false` for an already retired row, refusals as `'<prefix>:<code> (detail with counts only)'` with 55000. The refusal prefix must be a lower-case `[a-z_]+` code right after the colon: the app regex reads exactly that (see profile-ops below). The registry UPDATE shape is lines 509-512.

**Tenant guard as first statement, clamped limit, VOLATILE writer, bounded delete** (`1014` lines 27-35, 49, 55-64):
```sql
CREATE OR REPLACE FUNCTION public.rag_lexstats_compact_tenant(p_tenant_key text, p_max_rows integer DEFAULT 5000)
RETURNS bigint
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_max integer := LEAST(GREATEST(COALESCE(p_max_rows, 5000), 1), 50000);
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  ...
  WITH taken AS (
    DELETE FROM public.rag_lexical_stats_pending p
     WHERE p.tenant_key = p_tenant_key
       AND p.id IN (SELECT q.id FROM public.rag_lexical_stats_pending q
                     WHERE q.tenant_key = p_tenant_key ORDER BY q.id LIMIT v_max)
    RETURNING ...
  )
  SELECT (SELECT pg_catalog.count(*) FROM taken) ... INTO v_folded ...;
```
Copy for `rag_chunking_purge_batch`: guard first, limit clamped in the declaration (or refused with 22023 as 1022 line 55-57 does), every table and builtin schema-qualified (`public.`, `pg_catalog.`), every statement filtered by `tenant_key = p_tenant_key`, counts taken from `DELETE ... RETURNING` CTEs. A writer must be `VOLATILE` (PostgREST runs STABLE read-only). Line 53 shows the per-tenant advisory lock (`pg_advisory_xact_lock(hashtextextended('rag_lexstats:' || p_tenant_key, 0))`) if two purge runs of one tenant must not overlap.

**Paged read with a strict cursor** (`1022` lines 51-57, 76-82):
```sql
DECLARE
  v_after uuid := COALESCE(p_after, '00000000-0000-0000-0000-000000000000'::uuid);
BEGIN
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 1000 THEN
    RAISE EXCEPTION 'export_refused: invalid_limit (1 to 1000)' USING ERRCODE = '22023';
  END IF;
  ...
      WHERE c.tenant_key = p_tenant_key AND ... AND c.id > v_after
      ORDER BY c.id
      LIMIT p_limit;
```
Copy for `rag_chunking_purge_count`: never `(p_after IS NULL OR id > p_after)` (1022 header lines 1-8 explain why: a generic plan cannot bound the scan). The count function and the batch function share one scope predicate.

**Grants and footer** (`0413` lines 650-665) - one REVOKE and one GRANT per full signature, then:
```sql
REVOKE ALL ON FUNCTION public.rag_activate_chunking_profile(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_activate_chunking_profile(text, text, text) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
```
SECURITY INVOKER functions with their own REVOKE and GRANT need no entry in `0410_security_definer_rpc_grants.sql`. Name every function `rag_*` so `tests/helpers/rag-client-grants.ts` covers it.

**Trunk precedent for the newest file** - `origin/main:supabase/migrations/1026_*.sql` lines 22-43: same `BEGIN; DO $..._precheck$ ... RAISE EXCEPTION '1026: apply 0936 and 0938 first' USING ERRCODE = '55000'`, then `CREATE INDEX IF NOT EXISTS`. 1027 must sort after it and must not touch its index or functions.

---

### `src/lib/rag/chunking/cli.ts` (CLI entry)

**Tagged-union parse result** (lines 13-19): add one member per new subcommand (`usage`, `retire`, `purge`, and `hold`/`release` if accepted) to `ParsedChunkingArgs`; keep `{ ok: false; error: string }`.

**Validation constants** (lines 21-24): reuse `PROFILE_ID`, `DOC_TYPE`, `UUID`, `POSITIVE_INT`. A tenant-key regex is new here; the SQL form is `^(s:default|[uo]:[0-9a-f]{8}-...-[0-9a-f]{12})$` (0425 mode files), and `isTenantKey` already exists in `src/lib/rag/lexical/stats-admin.ts` (used at line 190).

**USAGE block** (lines 32-40): one line per subcommand, last line the exit codes. Extend both.

**Flag parser to extend** (lines 42-53) - today it accepts `--flag value` pairs only:
```ts
function parseFlags(rest: string[], allowed: readonly string[]): { ok: true; values: Map<string, string> } | { ok: false; error: string } {
  const values = new Map<string, string>();
  for (let i = 0; i < rest.length; i += 1) {
    const flag = rest[i] as string;
    if (!allowed.includes(flag)) return { ok: false, error: `unknown option: ${flag}` };
    const value = rest[(i += 1)];
    if (value === undefined || value.startsWith('--')) return { ok: false, error: `${flag} needs a value` };
    if (values.has(flag)) return { ok: false, error: `${flag} was given twice` };
    values.set(flag, value);
  }
  return { ok: true, values };
}
```
**Boolean flags and the mutual exclusion** - copy from `src/lib/rag/ingest/rules/cli.ts` lines 38-54:
```ts
  const values = new Map<string, string>();
  const flags = new Set<string>();
  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    if (FLAGS[command].has(arg)) {
      if (flags.has(arg)) return { ok: false, error: `${arg} was given twice` };
      flags.add(arg);
    } else if (WITH_VALUE[command].has(arg)) {
      const value = argv[(i += 1)];
      if (value === undefined || value.startsWith('--')) return { ok: false, error: `${arg} needs a value` };
      if (values.has(arg)) return { ok: false, error: `${arg} was given twice` };
      values.set(arg, value);
    } else {
      return { ok: false, error: `unknown option for ${command}: ${arg}` };
    }
  }
  if (flags.has('--dry-run') && flags.has('--apply')) return { ok: false, error: '--dry-run and --apply exclude each other' };
```
The parsed value carries `apply: flags.has('--apply')` (rules/cli.ts line 63): `--dry-run` and no flag both mean report only. Give `parseFlags` a second list of value-less flags without changing its behaviour for the five existing subcommands.

**Subcommand parse shape** (lines 121-131, `activate`): positional id checked with `PROFILE_ID`, then `parseFlags(rest.slice(1), [...])`, `--doc-type` checked with `DOC_TYPE`, `parseActor(flags.values)`. `retire <id>` copies this exactly. `purge` has no positional id (`--profile <id>` or `--stale`).

**Report first, stop with exit 2** - wording from `rules/cli.ts` lines 17 and 19, mechanics from `src/lib/rag/sync/cli.ts` lines 230-237:
```ts
  if (!confirm) {
    for (const row of plan) io.out(line(row, false));
    io.out(`[Vector Sync] rebuild-lexical ${target}: ${rebuilds.length} to rebuild, ...; dry run, nothing written`);
    return 2;
  }
```
The report is printed in both branches; only the apply branch goes on. That CLI already uses 2 for both wrong arguments and report-only, which is the precedent for keeping the chunking CLI's code table.

**main(): guard, lazy import, signal** (lines 157-169): keep the `SUPABASE_SERVICE_ROLE_KEY` check (exit 1), `const ops = await import('./profile-ops')`, `const options = signal ? { signal } : {}`. Load `./purge-ops` lazily the same way. Tests call `main(argv, io)` and read the returned code; nothing calls `process.exit` outside the script footer (lines 277-288).

**Output lines** (lines 188, 195-197, 245-249): `io.out('[RAG Chunking] ...')` with `key=value` fields; results on `out`, errors and refusals on `err`.

**Error mapping** (lines 258-274):
```ts
  } catch (error) {
    if (error instanceof ops.ChunkingActivationRefused) {
      io.err(`[RAG Chunking] refused: ${error.reason}`);
      if (error.detail !== `chunking_activation_refused:${error.reason}`) io.err(`[RAG Chunking] detail: ${error.detail}`);
      return 3;
    }
    ...
    if (error instanceof RetrievalBackendError) {
      io.err(`[RAG Chunking] database error: ${error.rpc}${error.code ? ` (${error.code})` : ''}`);
      return error.code === '22023' ? 2 : 1;
    }
    throw error;
  }
```
Retire and purge refusals reuse exit 3 and the `refused: <code>` line; SQLSTATE 22023 (a refused tenant key) stays exit 2. The detail comparison on line 261 hard-codes the activation prefix: generalise it when a second prefix is added.

**Interrupt between batches**: the `AbortController` wired to SIGINT (lines 279-280) reaches `main` as `signal`; the batch loop checks `signal?.throwIfAborted()` between calls, as `call()` does after each RPC (profile-ops line 98).

---

### `src/lib/rag/chunking/profile-ops.ts` (service, CRUD)

**The one RPC helper** (lines 74, 92-105):
```ts
const REFUSAL = /^chunking_activation_refused:([a-z_]+)/;

async function call(fn: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<Row[]> {
  const admin = getRagDeps().adminClient();
  if (!admin) throw new RetrievalBackendError(fn, 'admin_unavailable');
  let request = (admin as unknown as RpcClient).rpc(fn, args);
  if (signal) request = request.abortSignal(signal);
  const response = await request;
  signal?.throwIfAborted();
  if (response.error) {
    const refusal = REFUSAL.exec(response.error.message);
    if (refusal) throw new ChunkingActivationRefused(refusal[1] as string, response.error.message);
    throw new RetrievalBackendError(fn, response.error.code ?? null);
  }
  return rpcRows(response.data).map(asRow).filter((row): row is Row => row !== null);
}
```
`call` is module-private. Either widen `REFUSAL` to the two new prefixes and export `call` for `purge-ops.ts`, or add a refusal class per prefix next to `ChunkingActivationRefused` (lines 50-61: `reason` is the code, `detail` the raised message with counts only). Row readers `text`, `count`, `firstRow` (lines 82-90, 107-111) are the mapping helpers.

**Write op shape** (lines 197-213, `activateChunkingProfile`): named `p_*` arguments, `firstRow`, `malformed_response` when a required column is missing, then `await refreshActiveChunkingProfiles()` and a last `throwIfAborted()`. `retireChunkingProfile` copies this; keep the refresh, since the dual-write list reads the cached registry.

**Read op shape** (lines 133-143, `getChunkingCoverage`): `call(fn, {}, options.signal)` then map snake_case columns to a camelCase interface declared at the top of the file (lines 25-39). Use it for the retire check, usage and storage reads.

---

### `src/lib/rag/chunking/purge-ops.ts` (service, batch) - new

**Imports**: same as `profile-ops.ts` lines 2-3 (`RetrievalBackendError`, `rpcRows`, `RpcClient` from `../backend/supabase-rpc`; `getRagDeps` from `../deps`).

**Per-tenant loop with failures collected, hashed keys** (`src/lib/rag/lexical/stats-cli.ts` lines 326-356):
```ts
  let failed = false;
  const one = async (tenantKey: string) => {
    try {
      if (!(await runTenant(parsed, tenantKey, io, deps))) failed = true;
    } catch (error) {
      failed = true;
      if (error instanceof LexstatsRpcError) io.err(`${PREFIX} ${tenantHash(tenantKey)} ${error.rpc} failed (${error.code})`);
      else io.err(`${PREFIX} ${tenantHash(tenantKey)} failed (${error instanceof Error ? error.name : 'unknown'})`);
    }
  };
  if (parsed.target.kind === 'tenant') { await one(parsed.target.tenantKey); return failed ? 1 : 0; }
  for await (const tenantKey of listStatsTenants(deps.db, source)) { tenants += 1; await one(tenantKey); }
```
`tenantHash` (stats-cli.ts lines 111-114) is `sha256(tenantKey)`, first 12 hex characters; import it, do not write a second one. A raw key is printed only when `--tenant` named it (doc comment lines 313-317).

**Batch loop**: no stored cursor. Call the batch function until it returns `remaining = false`; print one line per call with counts and wall time; after the tenant's last batch call `rag_purge_hook_lexical_stats(p_tenant_key, NULL, '{}')` until it returns 0. The loop-until-empty idea is the caller side of `rag_lexstats_compact_tenant` above; `listStatsTenants` (stats-admin.ts lines 172-194) shows a keyset walk from TypeScript if the tenant listing is paged.

---

### `tests/rag-db/chunking-retire.test.mts`, `chunking-purge.test.mts`, `chunking-stale-purge.test.mts` (tests, both modes)

**File frame** (`tests/rag-db/chunking-activation.test.mts` lines 1-39):
```ts
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { DeploymentMode, FixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { ACTOR, LEGACY_EMBEDDING, createFixture, decision, helpers, vector, type Tenant } from '../helpers/chunking-profile-fixture.mts';

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];

for (const mode of MODES) {
  describe(`chunking activation gates and rollback (${mode})`, () => {
    let fixture: FixtureDatabase;
    let a: Tenant;
    let b: Tenant | null;
    let h: ReturnType<typeof helpers>;

    before(async () => {
      ({ fixture, a, b } = await createFixture(mode));
      h = helpers(fixture, mode);
      ...
    });
    after(async () => { await fixture?.db.close(); });
```
`b` is null in single-tenant; cross-tenant assertions are wrapped in `if (b)`.

**Grant and security test, one per new function list** (same file, lines 41-78): the `FUNCTIONS` array of full signatures (lines 8-15), then
```ts
        const rows = await h.query(
          `SELECT has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
                  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated,
                  has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role,
                  COALESCE((SELECT bool_or(g.grantee = 0) FROM aclexplode(p.proacl) g WHERE g.privilege_type = 'EXECUTE'), true) AS public_exec,
                  p.prosecdef AS definer,
                  COALESCE((SELECT c FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%'), '') AS search_path
           FROM pg_proc p WHERE p.oid = to_regprocedure($1)`, [signature]);
        assert.deepEqual({ ...rows[0], search_path: String(rows[0]?.search_path).replace(/\s/g, '') },
          { anon: false, authenticated: false, service_role: true, public_exec: false, definer: false, search_path: 'search_path=""' }, signature);
```
and the `SET ROLE anon|authenticated` loop that expects `42501` for each call, with `RESET ROLE` in `finally`.

**Refusal and "wrote nothing" assertions** (lines 88-103, 128-130): count rows before, run each bad input through `h.errorOf(sql, params)`, assert `error?.code` (`'22023'` or `'55000'`) and the message prefix, assert the count is unchanged. Use this for the refusal order of retire, for a malformed tenant key and for a key of the other deployment mode.

**Fixture helper** (`tests/helpers/chunking-profile-fixture.mts`):
- `createFixture(mode)` lines 62-71: one tenant `s:default` in single-tenant, two `u:<uuid>` tenants in multi-tenant.
- `helpers(fixture, label)` lines 73-165 returns `query`, `errorOf`, `seed`, `fill`, `create`, `insertProfile`, `record`, `activate`, `activateError`, `rollback`, `profileRow`.
- `seed(tenant, name, docType, { publish, sourceKey, extraLegacy })` lines 91-133 writes a version through `rag_begin_document_version`, `rag_write_chunks`, `rag_publish_document_version`; `publish: false` leaves a not-current version; a second `seed` with the same `sourceKey` supersedes the first.
- `fill(documentId, tenant, profileId, name)` lines 135-142 writes one parent and two children through `rag_write_profile_chunks`.
- Add the new helpers inside `helpers()` and to its return object (line 164): retire, purge-count, purge-batch wrappers in the style of `activate` / `activateError` (lines 156-158), and seeders for a failed version, a held version, table rows, saved vectors, an enabled sync target and lexical statistics. Follow the existing rule that writes go through the product functions where one exists.

**Bulk seed by direct INSERT, neutral tokens** (`origin/main:tests/rag-db/live-profile-filter.test.mts` lines 12-56): constants for a generated token and profile ids of the form `p-<tag>-a`, documents from `generate_series`, and
```ts
  const insert = (profile: string, perDoc: number, status: string, current: boolean, where = 'true') =>
    db.query(
      `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
         chunk_kind, status, is_current, provisional)
       SELECT gen_random_uuid(), ${doc}, ${text}, '{}'::jsonb, i, ${text}, 'en', 'general', $1, 'text', $2, $3, false
       FROM generate_series(1, ${DOCS}) AS g CROSS JOIN generate_series(0, ${perDoc - 1}) AS i WHERE ${where}`,
      [profile, status, current]);
```
Use it where a test needs many rows (resumability with `p_limit = 1`, retrieval-unchanged). That file uses `createEmptyFixtureDatabase({ deploymentMode })` directly; lines 58-70 show how it seeds lexical statistics rows for a tenant. Its header states the neutral-fixture rule; fixtures here use doc types `general` and `product_technical` only.

**Shared SQL helpers** (`tests/helpers/purge-fixture.mts`): `MODES` (line 8), `rows` and `count` (lines 62-70), `sqlState` (line 72), `asRole` (line 76). Import these, do not redefine them.

**Inventory walk** (`tests/rag-db/purge-store-coverage.test.mts` line 58, lines 116-122): `SELECT * FROM public.rag_purge_store_inventory()` returns rows with `relation` and `handling` (`purge_step | cascade | exempt`). The purge test keeps a handled-relations list and fails when the inventory has a `purge_step` or `cascade` relation that is not in it.

---

### `tests/rag-db/chunking-retire-cli.test.mts` (test, CLI against PGlite)

**Analog:** `tests/rag-db/chunking-cli.test.mts`.

**Setup** (lines 109-142): `createTwoTenantDatabase`, `startFakeEdge({ db: fixture.db })`, `Object.assign(process.env, fixtureProcessEnv(edge.url))`, deployment-mode env vars, a `fetch` wrapper that records every URL outside the fake edge into `outbound`, then dynamic imports of `@/lib/rag/chunking/cli` and friends. This file is multi-tenant only; the both-modes requirement (D-07) is carried by the three SQL files.

**CLI call helper** (lines 175-179):
```ts
  const cli = async (argv: string[]) => {
    const lines: string[] = [];
    const code = await cliModule.main(argv, { out: (line) => lines.push(line), err: (line) => lines.push(line) });
    return { code, text: lines.join('\n') };
  };
```
Assert `code` (2 after a report, 3 on a refusal, 0 after `--apply` with nothing left) and that `text` contains no raw tenant key of the tenant that was not named, and no chunk text. `spawnCli` (line 181 on) runs the real script when the exit code of the process itself matters. The `beforeEach` reset (lines 160-169) shows how the file restores the registry between tests.

---

### `tests/rag/chunking/cli-args.test.ts` (vitest, parser only)

**Analog:** `tests/rag/lexical-stats-cli.test.ts` lines 1-40.
```ts
import { describe, expect, it } from 'vitest';
import { parseLexstatsArgs, runLexstatsCli, USAGE, type LexstatsDeps } from '@/lib/rag/lexical/stats-cli';

function io() {
  const out: string[] = [];
  const err: string[] = [];
  return { io: { out: (l: string) => out.push(l), err: (l: string) => err.push(l) }, out, err };
}

  it.each([
    [[], 'missing sub-command'],
    [['status', '--tenant', TENANT_A, '--all'], 'both targets'],
    [['status', '--tenant'], 'tenant without value'],
    [['status', '--tenant', 'not-a-key'], 'bad tenant key'],
  ])(...)
```
Import `parseChunkingArgs` and `USAGE` from `@/lib/rag/chunking/cli`; accepted shapes with `toMatchObject`, rejected ones in one `it.each` table (unknown flag, flag twice, `--dry-run` with `--apply`, `retire --tenant`, `purge` without a target, `--profile` with `--stale`, batch size out of range). Tenant keys in tests are placeholder uuids of the form shown in that file.

---

### `AGENTS.md` and `README_RAG_PIPELINE.md` (docs)

- `AGENTS.md` line 147, section 6 "Hybrid retrieval (Phase 4)", bullet starting `- Commands:`: it reads `` `npm run rag:chunking` (status, activate, rollback) ``. Extend the parenthesis with the new subcommands and add one bullet after line 149 (the "Chunking profiles:" bullet) for retire and purge: report first and exit 2, the refusal codes, migration 1027 (service role only, not folded, redefines nothing, no re-run rule), and the follow-up commands. Model the migration sentence on the 0906 sentence of the Phase 4.4 section ("migration 0906, not folded, service role only; it redefines nothing, so it needs no re-run").
- `AGENTS.md` section 16 table: no `rag:chunking` row exists. Add one next to line 457 (`| `npm run rag:lexstats` | ... |`), same two-column form, subcommands listed after a colon as the `rag:vector-sync` row does.
- `README_RAG_PIPELINE.md`: Contents list at lines 7-19 (numbered links), top-level sections from line 355 on. Add a hand-written section (operator order: retire, purge, REINDEX CONCURRENTLY, VACUUM, with the lock of each step) outside the generated region (`<!-- generated:switches:start -->` line 45 to `<!-- generated:switches:end -->` line 353) and add its Contents entry. Section style: "Rollouts" (line 490) and "Red-team run" (line 507).
- `tests/rag/rag-pipeline-doc.test.ts` lines 176-193: `test.each([...])('mentions %s')` fragment list, the "sit outside the generated region" list, and the Contents title list `['Per-language monitoring', 'Rollouts', 'Language addition and removal', 'Red-team run']`. Add the new section title and one or two fragments. `tests/rag/agents-guide.test.ts` checks existing fragments and switch defaults; leave existing lines intact.

## Shared Patterns

### Service-role-only SQL function
**Source:** `supabase/migrations/0413_chunking_activation.sql` lines 410-416, 650-661
**Apply to:** every function of 1027
`SECURITY INVOKER`, `SET search_path = ''`, schema-qualified names, `#variable_conflict use_column` when a `RETURNS TABLE` column shares a name with a table column, REVOKE from `PUBLIC, anon, authenticated` and GRANT to `service_role` per signature.

### Tenant guard
**Source:** `supabase/migrations/1014_lexstats_compact_tenant_guard.sql` line 49
**Apply to:** every function that takes `p_tenant_key`
```sql
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
```
First statement, before any read. It is defined per mode in the 0425 mode files, so a common-file caller needs no mode file. It raises 22023, which the CLI maps to exit 2.

### Refusal contract (SQL to CLI)
**Source:** `0413` line 434 (raise), `profile-ops.ts` lines 74 and 99-101 (parse), `cli.ts` lines 259-263 (print, exit 3)
**Apply to:** retire and purge refusals
`RAISE EXCEPTION '<prefix>:<code> (...)' USING ERRCODE = '55000'` becomes a typed error with `reason` and `detail`, printed as `[RAG Chunking] refused: <code>`.

### Log and output hygiene
**Source:** `cli.ts` lines 152-156 (doc comment), `stats-cli.ts` lines 111-114 and 313-317
**Apply to:** `cli.ts`, `purge-ops.ts`, all report lines
Prefix `[RAG Chunking]`; profile ids, doc types, statuses, counts, class names, refusal codes and tenant-key hashes only. Unknown errors print the error name, never the message (`cli.ts` line 284).

### Exit codes
**Source:** `cli.ts` line 39; `rules/cli.ts` lines 17-19; `sync/cli.ts` lines 230-237, 253
0 done, 1 database error or missing key (and rows left after `--apply`), 2 wrong arguments or report only, 3 refused.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `src/lib/rag/chunking/report.ts` | utility | transform | RESEARCH.md lists it as the home of the report lines, but the existing file (38 lines) is the loader of the committed chunking sweep report and decisions index (`getChunkingSweepReport`, `getChunkingDecisions`), imported into the server bundle. It has nothing to do with CLI output. Planner: put the retire and purge report formatting in `cli.ts` (as `status` does at lines 186-203) or in a new module such as `purge-report.ts`, and leave `report.ts` unmodified. |

Partial gaps inside matched files: no existing SQL function deletes chunk rows by profile (the lineage purge works on whole lineages and must not be called), and no existing CLI in `src/lib/rag/chunking/` takes a tenant; the bounded-delete and per-tenant-loop patterns above come from the lexical statistics code.

## Metadata

**Analog search scope:** `supabase/migrations/` (0413, 0906, 1014, 1022; trunk 1026), `src/lib/rag/chunking/`, `src/lib/rag/ingest/rules/`, `src/lib/rag/sync/`, `src/lib/rag/lexical/`, `tests/rag-db/`, `tests/rag/`, `tests/helpers/`, `AGENTS.md`, `README_RAG_PIPELINE.md`
**Files read:** 17
**Pattern extraction date:** 2026-12-04
