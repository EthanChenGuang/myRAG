import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FIX = path.join(REPO_ROOT, 'supabase/migrations/1022_finetune_export_keyset.sql');
const OLD_BODY = path.join(REPO_ROOT, 'supabase/migrations/0653_finetune_export.sql');
const MODES: DeploymentMode[] = ['multi-tenant', 'single-tenant'];
const LEGACY = 'openai-3-small-1536';
const SIGNATURE = 'public.rag_finetune_export_vectors(text, text, text, uuid, integer)';
const OTHER_USER = '00000000-0000-4000-8000-0000000000b2';
const TOTAL = 3000;
const QUALIFYING_EVERY = 10;
const PAGE = 50;
const NIL_UUID = '00000000-0000-0000-0000-000000000000';

/**
 * The legacy_column RETURN QUERY of the installed function body, with its PL/pgSQL variables turned into parameters ($1 tenant, $2 cursor,
 * $3 limit; 1022 binds v_after, which is p_after or the nil uuid), so the test explains exactly the statement the function runs. A generic plan is what PL/pgSQL uses once it stops replanning.
 */
async function legacyStatement(db: PGlite): Promise<string> {
  const src = (await db.query<{ src: string }>('SELECT prosrc AS src FROM pg_proc WHERE oid = to_regprocedure($1)', [SIGNATURE])).rows[0]?.src ?? '';
  const match = /RETURN QUERY\s+(SELECT c\.id, \(c\.embedding\)[\s\S]*?LIMIT p_limit)/.exec(src);
  assert.ok(match, 'the legacy_column RETURN QUERY is present in the function body');
  return match[1]
    .replace(/v_profile\.model/g, "'m'::text")
    .replace(/v_profile\.dims/g, '1')
    .replace(/p_tenant_key/g, '$1')
    .replace(/\bv_after\b|\bp_after\b/g, '$2::uuid')
    .replace(/p_limit/g, '$3');
}

interface ChunkScan {
  indexName: string | null;
  indexCond: string | null;
  rowsOut: number;
  removedByFilter: number;
}

function chunkScans(plan: Record<string, unknown>, out: ChunkScan[] = []): ChunkScan[] {
  if (plan['Relation Name'] === 'document_chunks') {
    out.push({
      indexName: (plan['Index Name'] as string | undefined) ?? null,
      indexCond: (plan['Index Cond'] as string | undefined) ?? null,
      rowsOut: Number(plan['Actual Rows'] ?? 0) * Number(plan['Actual Loops'] ?? 1),
      removedByFilter: Number(plan['Rows Removed by Filter'] ?? 0),
    });
  }
  for (const child of (plan.Plans as Record<string, unknown>[] | undefined) ?? []) chunkScans(child, out);
  return out;
}

async function genericPlanScans(db: PGlite, tenant: string, cursor: string | null): Promise<ChunkScan[]> {
  const statement = await legacyStatement(db);
  await db.exec('DEALLOCATE ALL');
  await db.query(`PREPARE export_page(text, uuid, integer) AS ${statement}`);
  await db.exec('SET plan_cache_mode = force_generic_plan');
  try {
    const literal = cursor === null ? 'NULL' : `'${cursor}'`;
    const result = await db.query<{ 'QUERY PLAN': unknown }>(
      `EXPLAIN (ANALYZE, FORMAT JSON, TIMING OFF) EXECUTE export_page('${tenant}', ${literal}, ${PAGE})`,
    );
    const raw = result.rows[0]?.['QUERY PLAN'];
    const doc = (typeof raw === 'string' ? JSON.parse(raw) : raw) as { Plan: Record<string, unknown> }[];
    return chunkScans(doc[0].Plan);
  } finally {
    await db.exec('RESET plan_cache_mode');
    await db.exec('DEALLOCATE ALL');
  }
}

async function exportAll(db: PGlite, tenant: string): Promise<string[]> {
  const ids: string[] = [];
  let cursor: string | null = null;
  for (;;) {
    const page: { rows: { chunk_id: string }[] } = await db.query<{ chunk_id: string }>('SELECT chunk_id FROM public.rag_finetune_export_vectors($1, $2, $3, $4, $5)', [
      tenant, 'private', LEGACY, cursor, PAGE,
    ]);
    ids.push(...page.rows.map((row) => row.chunk_id));
    if (page.rows.length < PAGE) return ids;
    cursor = page.rows[page.rows.length - 1].chunk_id;
  }
}

for (const mode of MODES) {
  describe(`1022 fine-tune export pages through an index on a skewed table (${mode})`, () => {
    let db: PGlite;
    let tenant: string;
    let expected: string[];
    let lateCursor: string;

    before(async () => {
      const fixture = await createEmptyFixtureDatabase({ deploymentMode: mode });
      db = fixture.db;
      tenant = mode === 'multi-tenant' ? `u:${fixture.fixtureUserId}` : 's:default';
      const current = crypto.randomUUID();
      const noise = crypto.randomUUID();
      if (mode === 'multi-tenant') {
        // Noise is another tenant's current, ready document: the same partial-index predicate, a different tenant_key.
        await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [OTHER_USER, 'other@example.invalid']);
        await db.query(
          "INSERT INTO public.documents (id, filename, content, metadata, user_id) VALUES ($1, 'keyset-a.md', 'A neutral paragraph.', '{}'::jsonb, $2), ($3, 'keyset-b.md', 'Another neutral paragraph.', '{}'::jsonb, $4)",
          [current, fixture.fixtureUserId, noise, OTHER_USER],
        );
      } else {
        await db.query(
          "INSERT INTO public.documents (id, filename, content, metadata) VALUES ($1, 'keyset-a.md', 'A neutral paragraph.', '{}'::jsonb), ($2, 'keyset-b.md', 'Another neutral paragraph.', '{}'::jsonb)",
          [current, noise],
        );
      }
      await db.query(
        `INSERT INTO public.document_chunks (id, document_id, content, chunk_index, metadata, embedding)
         SELECT gen_random_uuid(), CASE WHEN g % ${QUALIFYING_EVERY} = 0 THEN $1::uuid ELSE $2::uuid END, 'A neutral sentence ' || g, g, '{}'::jsonb,
                array_fill(0.02::float4, ARRAY[1536])::public.vector
         FROM generate_series(1, ${TOTAL}) AS g`,
        [current, noise],
      );
      if (mode === 'single-tenant') {
        // One tenant only: noise is an old version, interleaved by chunk id with the current chunks.
        await db.query('UPDATE public.document_chunks SET is_current = false WHERE document_id = $1', [noise]);
        await db.query('UPDATE public.documents SET is_current = false WHERE id = $1', [noise]);
      }
      await db.exec('ANALYZE public.document_chunks; ANALYZE public.documents;');
      await db.query('SELECT * FROM public.rag_finetune_set_consent($1, $2, $3, $4)', [tenant, 'private', 'TICKET-1', 'op']);
      expected = (await db.query<{ id: string }>('SELECT id FROM public.document_chunks WHERE document_id = $1 ORDER BY id', [current])).rows.map((row) => row.id);
      lateCursor = expected[expected.length - 2 * PAGE];
    });

    after(async () => {
      await db?.close();
    });

    test('the fixture is skewed: nine non-qualifying chunks per qualifying one, interleaved by id', () => {
      assert.equal(expected.length, TOTAL / QUALIFYING_EVERY);
    });

    test('the 0653 body: in a generic plan the cursor is no index bound, so a late page reads far more than its own rows', async () => {
      await db.exec(fs.readFileSync(OLD_BODY, 'utf8'));
      await db.exec('DROP INDEX public.idx_document_chunks_tenant_current_id');
      try {
        const scans = await genericPlanScans(db, tenant, lateCursor);
        const read = scans.reduce((sum, scan) => sum + scan.rowsOut + scan.removedByFilter, 0);
        assert.ok(read > 2 * PAGE, `0653 reads ${read} chunk rows for one late page of ${PAGE}`);
      } finally {
        await db.exec(fs.readFileSync(FIX, 'utf8'));
      }
    });

    test('the 1022 body: a late page in a generic plan reads only its own rows through the partial (tenant_key, id) index', async () => {
      const scans = await genericPlanScans(db, tenant, lateCursor);
      assert.equal(scans.length, 1, JSON.stringify(scans));
      const [scan] = scans;
      assert.equal(scan.indexName, 'idx_document_chunks_tenant_current_id', JSON.stringify(scan));
      assert.match(scan.indexCond ?? '', /tenant_key = \$1/);
      assert.match(scan.indexCond ?? '', /id > \$2/);
      assert.ok(scan.rowsOut + scan.removedByFilter <= 2 * PAGE, JSON.stringify(scan));
    });

    test('the first page (no cursor: the nil uuid) also uses the index and stops at the limit', async () => {
      const [scan] = await genericPlanScans(db, tenant, NIL_UUID);
      assert.equal(scan.indexName, 'idx_document_chunks_tenant_current_id', JSON.stringify(scan));
      assert.equal(scan.rowsOut, PAGE, JSON.stringify(scan));
      assert.equal(scan.removedByFilter, 0, JSON.stringify(scan));
    });

    test('paging returns every qualifying chunk once, in id order, and nothing else', async () => {
      assert.deepEqual(await exportAll(db, tenant), expected);
    });

    test('1022 is idempotent and keeps VOLATILE, SECURITY DEFINER, the empty search_path and service_role-only grants', async () => {
      await db.exec(fs.readFileSync(FIX, 'utf8'));
      await db.exec(fs.readFileSync(FIX, 'utf8'));
      const row = (await db.query<{ v: string; definer: boolean; config: string[] | null; anon: boolean; authed: boolean; service: boolean }>(
        `SELECT p.provolatile AS v, p.prosecdef AS definer, p.proconfig AS config,
                has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
                has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authed,
                has_function_privilege('service_role', p.oid, 'EXECUTE') AS service
         FROM pg_proc p WHERE p.oid = to_regprocedure($1)`,
        [SIGNATURE],
      )).rows[0];
      assert.ok(row);
      assert.equal(row.v, 'v');
      assert.equal(row.definer, true);
      assert.ok((row.config ?? []).includes('search_path=""'), JSON.stringify(row.config));
      assert.equal(row.anon, false);
      assert.equal(row.authed, false);
      assert.equal(row.service, true);
      const index = await db.query('SELECT 1 FROM pg_indexes WHERE schemaname = $1 AND indexname = $2', ['public', 'idx_document_chunks_tenant_current_id']);
      assert.equal(index.rows.length, 1);
      assert.deepEqual(await exportAll(db, tenant), expected);
    });
  });
}
