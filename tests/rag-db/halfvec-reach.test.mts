import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, prepareFixtureHalfvec, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// Phase 12 plan 12-10 (VEC-08, rule G12-X-4): every SQL function that reads or writes document_chunks.embedding (a catalog scan of prosrc
// on the full fixture database, plus the trigger functions of document_chunks that name the column) and every TypeScript or script file
// under src/ and scripts/ that names document_chunks and the embedding column is either COVERED (the four search functions read the copy
// under the switch; every writer is covered by the trigger rag_chunk_halfvec_sync) or UNAFFECTED with its reason. A name the scan finds
// and the lists do not name fails; a listed name the scan does not find is reported. The lists are the record of D-09's readers (the
// inventory of 12-RESEARCH.md, "Reader and Writer Inventory"). Then: with an enabled tenant a chunk write enqueues the same vector-sync
// outbox rows as without it (external stores stay copies of float4; the switch applies to pgvector only).

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];

/** The step-2 note of the inventory: the reader needs float4 values, so clearing them (deferred step 2) waits until it reads the copy. */
const BLOCKS_STEP2 = 'reads float4, unaffected while float4 exists; blocks step 2';
const WRITER = 'writer of document_chunks.embedding; covered by the trigger rag_chunk_halfvec_sync (1047), which keeps the copy equal to the cast';
const SEARCH = 'search function: reads rag_chunk_halfvec under p_dense_storage = halfvec for a ready tenant (1048/1049)';
const CONVERSION = 'phase 12 conversion (1050): reads float4 to fill, check and report the copy; it is the copy\'s source, operator CLI only';
const UNUSED_LEGACY = `legacy dense search no pipeline calls (no caller in src, scripts or eval); ${BLOCKS_STEP2}`;

type Entry = Record<string, string>;

const COVERED_COMMON: Entry = {
  hybrid_search_chunks: SEARCH,
  rag_bm25_search_chunks: `${SEARCH}; the lexical-hit similarity reads the copy (owner decision Q2-A)`,
  rag_halfvec_copy_sync: 'the copy trigger itself: AFTER INSERT OR UPDATE OF embedding, tenant_key ON document_chunks, so every writer below is covered',
  rag_write_chunks: WRITER,
  rag_write_profile_chunks: WRITER,
  rag_write_deferred_vectors: WRITER,
  rag_recaption_write_chunk: WRITER,
  rag_recaption_rollback_run: `${WRITER}; restores saved float4 vectors (${BLOCKS_STEP2})`,
  rag_rebuild_rollback: `${WRITER}; restores saved float4 vectors (${BLOCKS_STEP2})`,
  rag_rollout_rebuild_restore_tenant: `${WRITER}; restores saved float4 vectors (${BLOCKS_STEP2})`,
  rag_publish_document_version: `${WRITER}; the D-58 demotion sets the superseded version's float4 value to NULL, which removes its copy`,
  rag_soft_delete_document: `${WRITER}; clears float4 values, which removes their copies`,
  rag_reject_upload: `${WRITER}; clears float4 values, which removes their copies`,
  rag_halfvec_convert_batch: CONVERSION,
  rag_halfvec_orphan_batch: CONVERSION,
  rag_halfvec_check: CONVERSION,
  rag_halfvec_removal_report: CONVERSION,
};

const UNAFFECTED_COMMON: Entry = {
  match_chunks_by_profile: 'reads chunk_embeddings (profile vectors) only, never document_chunks.embedding',
  hybrid_search_translations: 'reads chunk_translation_embeddings (halfvec already) only, never document_chunks.embedding',
  rag_write_chunk_translations: 'writes chunk_translation_embeddings only; names embedding for the translation vectors',
  rag_chunk_embeddings_guard: 'trigger of chunk_embeddings: checks the dimensions of a profile vector, never document_chunks.embedding',
  rag_reembed_write_batch: 'refuses the legacy storage (reembed_refused: legacy_storage) and writes chunk_embeddings only (12-02 deviation 1)',
  rag_reembed_derive_batch: 'derives profile vectors into chunk_embeddings from saved source vectors; writes no document_chunks.embedding',
  rag_dup_assign: 'names embedding only in its no-active-embedding-profile refusal; reads no vector',
  rag_dup_write_hashes: 'names embedding only in its no-active-embedding-profile refusal; reads no vector',
  rag_dup_candidates: `duplicate candidates: x.embedding <=> y.embedding on the legacy column; ${BLOCKS_STEP2}`,
  rag_validate_chunks: `external-backend re-validation: c.embedding IS NOT NULL means "has a vector"; ${BLOCKS_STEP2}`,
  rag_validate_chunks_for_groups: `external-backend re-validation with access groups: c.embedding IS NOT NULL means "has a vector"; ${BLOCKS_STEP2}`,
  rag_vector_sync_chunk_row: `vector sync: pushes c.embedding::real[] to Weaviate and Qdrant, which stay copies of float4 (the switch applies to pgvector only); ${BLOCKS_STEP2}`,
  rag_vector_sync_document_rows: `vector sync: pushes float4 values to the external stores; ${BLOCKS_STEP2}`,
  rag_vector_sync_bucket_rows: `vector sync reconcile buckets over float4 values; ${BLOCKS_STEP2}`,
  rag_vector_sync_reconcile_summary: `vector sync reconcile summary over float4 values; ${BLOCKS_STEP2}`,
  rag_vector_sync_embeddings_update: 'vector sync trigger of chunk_embeddings: compares profile vectors (o.embedding::text) to enqueue; never document_chunks.embedding',
  rag_vector_sync_chunks_update: `vector sync trigger of document_chunks: enqueues a chunk whose float4 value changed (o.embedding::text); outbox unchanged by the switch (asserted below); ${BLOCKS_STEP2}`,
  rag_finetune_export_vectors: `fine-tune export of float4 values (1022) and the keyset index predicate embedding IS NOT NULL (1033); ${BLOCKS_STEP2}`,
  rag_scope_centroids_rebuild: `scope centroids: casts c.embedding::halfvec, the same values as the copy; ${BLOCKS_STEP2}`,
  rag_scope_centroids_on_chunks_update: `scope centroid trigger of document_chunks: casts the float4 value; ${BLOCKS_STEP2}`,
  rag_vectors_complete: `deferred embed: c.embedding IS NULL means "still needs a vector" (clearing float4 would re-embed, paid); ${BLOCKS_STEP2}`,
  rag_deferred_embed_chunks: `deferred embed: c.embedding IS NULL means "still needs a vector" (clearing float4 would re-embed, paid); ${BLOCKS_STEP2}`,
  rag_fingerprint_backfill_page: `fingerprint backfill: "has a legacy vector" is c.embedding IS NOT NULL; ${BLOCKS_STEP2}`,
  rag_activate_embedding_profile: `profile activation counts legacy coverage from c.embedding; ${BLOCKS_STEP2}`,
  rag_rollback_embedding_profile: `profile rollback to legacy counts legacy coverage from c.embedding; ${BLOCKS_STEP2}`,
  rag_chunking_usage_page: 'chunking usage report counts chunks with a float4 vector; the counts change after step 2, nothing breaks',
  rag_chunking_purge_batch: 'chunking purge report counts chunks with a float4 vector; deletes chunks (the copy cascades); counts change after step 2',
  rag_rebuild_activate: `rebuild save: copies float4 values into rag_rebuild_saved_vectors before the swap; ${BLOCKS_STEP2}`,
  rag_rollout_rebuild_publish_tenant: `rollout rebuild save: copies float4 values into rag_rebuild_saved_vectors; ${BLOCKS_STEP2}`,
  rag_recaption_candidates: `recaption save: selects chunks with a float4 value and keeps it for rollback; ${BLOCKS_STEP2}`,
  rag_dense_profile_indexes: 'dense profile scope (1051): names embedding only in the CREATE INDEX text it returns for the owner and the index predicate; reads no vector',
  rag_dense_tenant_index: 'dense tenant index (1051): names embedding only in the CREATE INDEX text it returns for the owner; reads no vector',
};

const COVERED: Record<DeploymentMode, Entry> = {
  'single-tenant': { ...COVERED_COMMON, match_document_chunks: `${SEARCH}; the legacy dense function of single-tenant mode` },
  'multi-tenant': { ...COVERED_COMMON, match_documents_by_workspace: `${SEARCH}; the legacy dense function of multi-tenant mode` },
};

const UNAFFECTED: Record<DeploymentMode, Entry> = {
  'single-tenant': { ...UNAFFECTED_COMMON, match_documents: UNUSED_LEGACY, match_document_chunks_optimized: UNUSED_LEGACY },
  'multi-tenant': {
    ...UNAFFECTED_COMMON,
    match_document_chunks: UNUSED_LEGACY,
    match_document_chunks_by_org: UNUSED_LEGACY,
    match_documents_by_organization: UNUSED_LEGACY,
  },
};

/** The search functions of each mode (they must take p_dense_storage and read the copy). */
const SEARCH_FUNCTIONS: Record<DeploymentMode, string[]> = {
  'single-tenant': ['hybrid_search_chunks', 'rag_bm25_search_chunks', 'match_document_chunks'],
  'multi-tenant': ['hybrid_search_chunks', 'rag_bm25_search_chunks', 'match_documents_by_workspace'],
};

const WORD = '(^|[^a-z0-9_])';
const END = '([^a-z0-9_]|$)';

const CATALOG_SQL = `
  SELECT DISTINCT p.proname AS name FROM pg_proc p
   WHERE p.pronamespace = 'public'::regnamespace
     AND p.prosrc ~ '${WORD}document_chunks${END}' AND p.prosrc ~ '${WORD}embedding${END}'
  UNION
  SELECT DISTINCT p.proname FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
   WHERE t.tgrelid = 'public.document_chunks'::regclass AND NOT t.tgisinternal AND p.prosrc ~ '${WORD}embedding${END}'
  ORDER BY 1`;

/**
 * Files under src/ and scripts/ that name document_chunks and the embedding column (comment lines removed). The two RPC callers that name
 * no table (supabase-rpc.ts, orchestrate.ts) are listed from the inventory and reported as not found by the scan.
 */
const COVERED_FILES: Entry = {
  'src/lib/supabase.ts': 'inserts chunks with embedding (legacy ingestion); covered by the trigger',
  'src/app/api/process-document/route.ts': 'inserts chunks with embedding (legacy process-document route); covered by the trigger',
  'src/app/api/ai-to-rag/route.ts': 'inserts chunks with embedding (legacy ai-to-rag route); covered by the trigger',
  'scripts/rag/reprocess-documents.js': 'rewrites chunks with embedding (legacy reprocess script); covered by the trigger',
  'scripts/rag/access-live-canary.mts': 'inserts chunks with embedding (operator live canary, plan 04.3-54); covered by the trigger',
  'src/lib/rag/backend/supabase-rpc.ts':
    'legacy dense RPC caller: sends p_dense_storage halfvec to the covered legacy function for a ready tenant (plan 12-08); names no table itself',
  'src/lib/rag/ingest/backfill/orchestrate.ts': 'writes deferred vectors through rag_write_deferred_vectors (a covered SQL writer); names no table itself',
};

const UNAFFECTED_FILES: Entry = {
  'src/lib/rag/ingest/stages/embed-write.ts': 'embedding stage: computes vectors and writes them through the covered SQL writers; names no column',
  'src/lib/rag/ingest/fingerprint.ts': 'imports the embedding-text module for the fingerprint; reads no vector',
  'src/lib/rag/voice/keyword-fallback.ts': 'an optional query embedding field of the voice keyword fallback; reads no stored vector',
  'scripts/rag/bench-lexical-bm25.mts': 'benchmark: inserts synthetic chunks into a local PGlite database; never a deployment',
  'scripts/rag/capacity-test.mts': 'capacity test: inserts synthetic chunks and counts vectors in a local PGlite database; never a deployment',
  'scripts/tests/check-rag-boundary.node-test.mjs': 'test of the boundary checker: names embedding in a test title',
};

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.mts', '.cts']);

function walk(dir: string, out: string[]): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (SOURCE_EXTENSIONS.has(path.extname(entry.name))) out.push(full);
  }
}

function sourceScan(): string[] {
  const files: string[] = [];
  for (const root of ['src', 'scripts']) walk(path.join(REPO_ROOT, root), files);
  const found: string[] = [];
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    if (!/(^|[^A-Za-z0-9_])document_chunks([^A-Za-z0-9_]|$)/.test(text)) continue;
    const code = text
      .split('\n')
      .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
      .join('\n');
    if (/(^|[^A-Za-z0-9_])embedding([^A-Za-z0-9_]|$)/.test(code)) found.push(path.relative(REPO_ROOT, file).split(path.sep).join('/'));
  }
  return found.sort();
}

function compare(found: string[], covered: Entry, unaffected: Entry): { unlisted: string[]; unseen: string[] } {
  const listed = new Set([...Object.keys(covered), ...Object.keys(unaffected)]);
  const seen = new Set(found);
  return { unlisted: found.filter((name) => !listed.has(name)), unseen: [...listed].filter((name) => !seen.has(name)).sort() };
}

describe('halfvec reach: the lists themselves', () => {
  test('COVERED and UNAFFECTED are disjoint, and every entry carries a reason', () => {
    for (const mode of MODES) {
      for (const name of Object.keys(COVERED[mode])) assert.equal(UNAFFECTED[mode][name], undefined, `${name} is in both lists (${mode})`);
      for (const [name, reason] of [...Object.entries(COVERED[mode]), ...Object.entries(UNAFFECTED[mode])]) {
        assert.ok(typeof reason === 'string' && reason.trim().length > 20, `${name}: no reason (${mode})`);
      }
    }
    for (const name of Object.keys(COVERED_FILES)) assert.equal(UNAFFECTED_FILES[name], undefined, `${name} is in both file lists`);
    for (const [name, reason] of [...Object.entries(COVERED_FILES), ...Object.entries(UNAFFECTED_FILES)]) {
      assert.ok(reason.trim().length > 20, `${name}: no reason`);
    }
  });

  test('every inventory reader that blocks step 2 says so', () => {
    for (const name of [
      'rag_validate_chunks',
      'rag_validate_chunks_for_groups',
      'rag_vector_sync_chunk_row',
      'rag_finetune_export_vectors',
      'rag_scope_centroids_rebuild',
      'rag_dup_candidates',
      'rag_vectors_complete',
      'rag_deferred_embed_chunks',
      'rag_fingerprint_backfill_page',
      'rag_rebuild_activate',
      'rag_recaption_candidates',
    ]) {
      assert.ok(UNAFFECTED_COMMON[name]?.includes(BLOCKS_STEP2), `${name} lacks the step-2 note`);
    }
  });

  test('every TypeScript or script file that names document_chunks and the embedding column is listed', (t) => {
    const found = sourceScan();
    assert.ok(found.length >= 5, `the source scan found only ${found.length} files`);
    const { unlisted, unseen } = compare(found, COVERED_FILES, UNAFFECTED_FILES);
    if (unseen.length > 0) t.diagnostic(`listed and not found by the source scan: ${unseen.join(', ')}`);
    assert.deepEqual(unlisted, [], 'name each file above in COVERED_FILES or UNAFFECTED_FILES of tests/rag-db/halfvec-reach.test.mts with a reason');
  });

  test('the source scan catches an unlisted writer (self-check)', () => {
    const { unlisted } = compare([...sourceScan(), 'src/lib/rag/new-writer.ts'], COVERED_FILES, UNAFFECTED_FILES);
    assert.deepEqual(unlisted, ['src/lib/rag/new-writer.ts']);
  });
});

for (const mode of MODES) {
  describe(`halfvec reach (${mode})`, () => {
    let db: PGlite;
    const tenantKey = mode === 'multi-tenant' ? 'u:00000000-0000-4000-8000-000012100a01' : 's:default';
    const userId = '00000000-0000-4000-8000-000012100a01';

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'halfvec-reach@example.invalid') ON CONFLICT DO NOTHING", [userId]);
    });

    after(async () => {
      await db?.close();
    });

    async function catalog(): Promise<string[]> {
      return (await db.query<{ name: string }>(CATALOG_SQL)).rows.map((row) => row.name);
    }

    test(`every SQL function that reads or writes document_chunks.embedding is COVERED or UNAFFECTED with its reason [${mode}]`, async (t) => {
      const found = await catalog();
      assert.ok(found.length > 30, `the catalog scan found only ${found.length} functions`);
      const { unlisted, unseen } = compare(found, COVERED[mode], UNAFFECTED[mode]);
      if (unseen.length > 0) t.diagnostic(`listed and not found in the catalog (${mode}): ${unseen.join(', ')}`);
      assert.deepEqual(unlisted, [], `name each function above in COVERED or UNAFFECTED of tests/rag-db/halfvec-reach.test.mts with a reason (${mode})`);
      for (const name of SEARCH_FUNCTIONS[mode]) assert.ok(found.includes(name), `${name} was not found by the scan`);
    });

    test(`the catalog scan catches an unlisted reader and an unlisted trigger reader (self-check) [${mode}]`, async () => {
      await db.exec('BEGIN');
      try {
        await db.exec(`CREATE FUNCTION public.rag_reach_self_check(p_tenant_key text) RETURNS SETOF text LANGUAGE sql STABLE SET search_path = ''
          AS 'SELECT c.embedding::text FROM public.document_chunks c WHERE c.tenant_key = p_tenant_key'`);
        await db.exec(`CREATE FUNCTION public.rag_reach_trigger_check() RETURNS trigger LANGUAGE plpgsql SET search_path = ''
          AS 'BEGIN IF NEW.embedding IS NULL THEN RETURN NEW; END IF; RETURN NEW; END'`);
        await db.exec('CREATE TRIGGER rag_reach_trigger_check BEFORE UPDATE ON public.document_chunks FOR EACH ROW EXECUTE FUNCTION public.rag_reach_trigger_check()');
        assert.deepEqual(compare(await catalog(), COVERED[mode], UNAFFECTED[mode]).unlisted, ['rag_reach_self_check', 'rag_reach_trigger_check']);
      } finally {
        await db.exec('ROLLBACK');
      }
      assert.deepEqual(compare(await catalog(), COVERED[mode], UNAFFECTED[mode]).unlisted, []);
    });

    test(`each covered search function takes p_dense_storage and reads rag_chunk_halfvec [${mode}]`, async () => {
      for (const name of SEARCH_FUNCTIONS[mode]) {
        const r = await db.query<{ args: string; src: string }>(
          `SELECT pg_get_function_identity_arguments(p.oid) AS args, p.prosrc AS src FROM pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace AND p.proname = $1`,
          [name],
        );
        assert.equal(r.rows.length, 1, `${name}: one overload`);
        assert.match(r.rows[0]!.args, /p_dense_storage text$/, name);
        assert.match(r.rows[0]!.src, /public\.rag_chunk_halfvec h/, name);
      }
    });

    test(`every covered writer is reached by the copy trigger: AFTER INSERT OR UPDATE OF embedding, tenant_key, for each row, enabled [${mode}]`, async () => {
      const r = await db.query<{ def: string; enabled: string; fn: string }>(
        `SELECT pg_get_triggerdef(t.oid) AS def, t.tgenabled AS enabled, p.proname AS fn FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
          WHERE t.tgrelid = 'public.document_chunks'::regclass AND t.tgname = 'rag_chunk_halfvec_sync'`,
      );
      assert.equal(r.rows.length, 1);
      assert.equal(r.rows[0]!.fn, 'rag_halfvec_copy_sync');
      assert.equal(r.rows[0]!.enabled, 'O');
      assert.match(r.rows[0]!.def, /AFTER INSERT OR UPDATE OF embedding, tenant_key ON public\.document_chunks FOR EACH ROW/);
      const writers = Object.entries(COVERED[mode]).filter(([, reason]) => reason.startsWith(WRITER)).map(([name]) => name);
      assert.ok(writers.length >= 9, `writers: ${writers.join(', ')}`);
      for (const name of writers) {
        const src = (await db.query<{ src: string }>(`SELECT string_agg(prosrc, ' ') AS src FROM pg_proc WHERE proname = $1`, [name])).rows[0]?.src ?? '';
        assert.match(src, /(INSERT INTO|UPDATE)\s+public\.document_chunks/, `${name} writes document_chunks`);
      }
    });

    test(`with an enabled tenant a chunk write enqueues the same vector-sync outbox rows as without it [${mode}]`, async () => {
      const docId = '00000000-0000-4000-8000-000012100d01';
      const chunkIds = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00001210${String(n).padStart(4, '0')}`);
      const vector = (seed: number): string => `[${Array.from({ length: 1536 }, (_, i) => (((i * 31 + seed) % 97) / 97 - 0.5).toFixed(4)).join(',')}]`;
      await db.query('UPDATE public.rag_vector_sync_targets SET enabled = true');

      async function scenario(): Promise<{ outbox: unknown[]; copies: number }> {
        await db.exec('DELETE FROM public.vector_sync_outbox');
        await db.query(
          `INSERT INTO public.documents (id, filename, content, metadata${mode === 'multi-tenant' ? ', user_id' : ''})
           VALUES ($1, 'reach.txt', 'neutral sample', '{}'::jsonb${mode === 'multi-tenant' ? ', $2::uuid' : ''})`,
          mode === 'multi-tenant' ? [docId, userId] : [docId],
        );
        for (const [i, id] of chunkIds.entries()) {
          await db.query(
            `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, embedding) VALUES ($1, $2, $3, '{}'::jsonb, $4, $5::public.vector)`,
            [id, docId, `neutral synthetic sentence ${i}`, i, vector(i)],
          );
        }
        await db.query('UPDATE public.document_chunks SET embedding = $1::public.vector WHERE id = $2', [vector(40), chunkIds[0]]);
        await db.query('UPDATE public.document_chunks SET embedding = NULL WHERE id = $1', [chunkIds[1]]);
        const copies = Number(
          (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM public.rag_chunk_halfvec WHERE chunk_id = ANY($1::uuid[])', [chunkIds])).rows[0]?.n,
        );
        await db.query('DELETE FROM public.document_chunks WHERE id = $1', [chunkIds[2]]);
        const outbox = (
          await db.query(
            `SELECT target, entity, entity_id, tenant_key, profile_id, status, attempts, cursor FROM public.vector_sync_outbox
              ORDER BY target, entity, entity_id, tenant_key, profile_id`,
          )
        ).rows;
        await db.query('DELETE FROM public.document_chunks WHERE document_id = $1', [docId]);
        await db.query('DELETE FROM public.documents WHERE id = $1', [docId]);
        await db.exec('DELETE FROM public.vector_sync_outbox');
        return { outbox, copies };
      }

      try {
        assert.equal((await db.query('SELECT 1 FROM public.rag_halfvec_state WHERE tenant_key = $1', [tenantKey])).rows.length, 0);
        const plain = await scenario();
        assert.equal(plain.copies, 0, 'no copy without an enabled tenant');
        assert.ok(plain.outbox.length > 0, 'the chunk writes enqueue outbox rows');
        await prepareFixtureHalfvec(db, [tenantKey], 'ready');
        const enabled = await scenario();
        assert.equal(enabled.copies, 2, 'the enabled tenant has a copy of each chunk with a float4 value');
        assert.deepEqual(enabled.outbox, plain.outbox, 'the switch changes no vector-sync outbox row');
        const copyRows = await db.query("SELECT 1 FROM public.vector_sync_outbox WHERE entity NOT IN ('chunk', 'document', 'profile', 'tenant')");
        assert.equal(copyRows.rows.length, 0);
      } finally {
        await db.query('UPDATE public.rag_vector_sync_targets SET enabled = false');
        await db.query('DELETE FROM public.rag_halfvec_state WHERE tenant_key = $1', [tenantKey]);
      }
    });
  });
}
