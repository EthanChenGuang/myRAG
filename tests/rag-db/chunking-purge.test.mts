import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { DeploymentMode, FixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { FIXTURE_USER_ID } from '../../eval/harness/pglite-supabase.mts';
import { LEGACY_EMBEDDING, createFixture, helpers, vector, type Tenant } from '../helpers/chunking-profile-fixture.mts';

// Plan 09-01 (CAP-13): purge of a retired chunking profile, one tenant per call, in both deployment modes. Fixtures are neutral generated
// tokens, profile ids p-rp-<x> and the doc types general and product_technical (D-41). Second-tenant assertions are multi-tenant only, each
// with a single-tenant counterpart that runs in both modes.

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const GENERAL = 'general';
const TECH = 'product_technical';
const P_ACTIVE = 'p-rp-a';
const P_RETIRED = 'p-rp-b';
const BATCH = 'SELECT * FROM rag_chunking_purge_batch($1, $2, $3, $4, $5::text[], $6::uuid, $7, $8)';
const TABLES: Array<[string, string]> = [
  ['document_chunks', 'id::text'],
  ['document_parents', 'id::text'],
  ['chunk_embeddings', "chunk_id::text || '/' || profile_id"],
  ['rag_table_rows', 'id::text'],
  ['rag_rebuild_saved_vectors', "run_id::text || '/' || chunk_id::text"],
  ['chunk_translations', 'id::text'],
  ['rag_dup_chunk_bands', "chunk_id::text || '/' || band::text"],
];

/** Why each purge_step or cascade relation of rag_purge_store_inventory() is safe under a profile purge. */
const HANDLED: Record<string, 'deleted_by_command' | 'cascade_from_chunks' | 'trigger_or_fold' | 'document_stays'> = {
  document_chunks: 'deleted_by_command',
  document_parents: 'deleted_by_command',
  rag_table_rows: 'deleted_by_command',
  rag_rebuild_saved_vectors: 'deleted_by_command',
  chunk_embeddings: 'cascade_from_chunks',
  embedding_backfill_gaps: 'cascade_from_chunks',
  chunk_translations: 'cascade_from_chunks',
  chunk_translation_embeddings: 'cascade_from_chunks',
  chunk_translation_gaps: 'cascade_from_chunks',
  rag_recaption_items: 'cascade_from_chunks',
  rag_dup_chunk_bands: 'cascade_from_chunks',
  rag_reference_keys: 'cascade_from_chunks',
  rag_chunk_halfvec: 'cascade_from_chunks',
  rag_dup_clusters: 'trigger_or_fold',
  rag_lexical_stats_pending: 'trigger_or_fold',
  rag_lexical_df: 'trigger_or_fold',
  rag_lexical_corpus: 'trigger_or_fold',
  rag_lexical_cluster_dirty: 'trigger_or_fold',
  rag_lexical_cluster_units: 'trigger_or_fold',
  // 1057: a chunk delete during an open paged run is staged by the run delete trigger and applied by the next page call.
  rag_lexical_stats_run_df: 'trigger_or_fold',
  rag_lexical_stats_run_corpus: 'trigger_or_fold',
  rag_lexical_stats_run_units: 'trigger_or_fold',
  rag_lexical_stats_run_queue: 'trigger_or_fold',
  documents: 'document_stays',
  chats: 'document_stays',
  chunking_build_gaps: 'document_stays',
  embedding_model_versions: 'document_stays',
  ingestion_jobs: 'document_stays',
  ingestion_jobs_archive: 'document_stays',
  nango_sync_records: 'document_stays',
  rag_answer_records: 'document_stays',
  rag_connector_document_access: 'document_stays',
  rag_connector_document_principals: 'document_stays',
  rag_finetune_consent: 'document_stays',
  rag_golden_evidence_index: 'document_stays',
  rag_injection_verdicts: 'document_stays',
  rag_judge_labels: 'document_stays',
  rag_parse_cache: 'document_stays',
  rag_rebuild_items: 'document_stays',
  rag_reference_key_state: 'document_stays',
  rag_review_items: 'document_stays',
  rag_semantic_cache: 'document_stays',
  rag_staged_attributes: 'document_stays',
  rag_supersession_candidates: 'document_stays',
  rag_supersession_links: 'document_stays',
};

interface Seeded {
  g0: string;
  g1: string;
  g2: string;
  tech: string;
  reviewChunk: string;
}

for (const mode of MODES) {
  describe(`chunking profile purge (${mode})`, () => {
    let fixture: FixtureDatabase;
    let a: Tenant;
    let b: Tenant | null;
    let h: ReturnType<typeof helpers>;
    const seeded = new Map<string, Seeded>();
    let nullDocChunk: string | null = null;
    let inScope = new Map<string, Set<string>>();
    let digestBefore = new Map<string, Map<string, string>>();
    let dry: Record<string, unknown> = {};
    let searchBefore: { hybrid: string[]; bm25: string[] } = { hybrid: [], bm25: [] };
    let reviewRows: Record<string, string> = {};
    let target = '';

    const n = async (sql: string, params: unknown[] = []): Promise<number> => Number((await h.query(sql, params))[0]?.n);
    const batch = (tenant: string, over: Partial<{ scope: string | null; profile: string | null; docType: string | null; classes: string[] | null; after: string | null; limit: number | null; apply: boolean | null }> = {}) => {
      const args = { scope: 'profile', profile: P_RETIRED, docType: GENERAL, classes: null, after: null, limit: 200, apply: false, ...over };
      return [tenant, args.scope, args.profile, args.docType, args.classes, args.after, args.limit, args.apply];
    };
    const run = async (tenant: string, apply: boolean, limit = 200): Promise<Record<string, number>> => {
      const totals: Record<string, number> = { documents: 0, chunks: 0, chunks_with_vector: 0, chunk_embeddings: 0, parents: 0, table_rows: 0, saved_vectors: 0, calls: 0 };
      let after: string | null = null;
      for (let guard = 0; guard < 500; guard += 1) {
        const row: Record<string, unknown> | undefined = (await h.query(BATCH, batch(tenant, { apply, limit, after })))[0];
        totals.calls = (totals.calls ?? 0) + 1;
        for (const key of ['documents', 'chunks', 'chunks_with_vector', 'chunk_embeddings', 'parents', 'table_rows', 'saved_vectors']) {
          totals[key] = (totals[key] ?? 0) + Number(row?.[key] ?? 0);
        }
        if (!row?.has_more) return totals;
        after = String(row.next_after);
      }
      return assert.fail('the purge did not end');
    };
    const digests = async (): Promise<Map<string, Map<string, string>>> => {
      const out = new Map<string, Map<string, string>>();
      for (const [table, key] of TABLES) {
        const rows = await h.query(`SELECT ${key} AS k, md5(t::text) AS d FROM public.${table} t`);
        out.set(table, new Map(rows.map((row) => [String(row.k), String(row.d)])));
      }
      return out;
    };
    const hybridIds = async (tenant: string, override: string | null): Promise<Array<{ id: string; profile: string }>> =>
      (
        await h.query(
          `SELECT s.chunk_id::text AS id, c.chunking_profile_id AS profile
             FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => NULL,
               p_lexical_tokens => ARRAY['dolor', 'lorem']::text[], p_dense_limit => 0, p_lexical_limit => 200,
               p_chunking_override => $3::jsonb) s
             JOIN public.document_chunks c ON c.id = s.chunk_id
            WHERE s.leg = 'lexical'
            ORDER BY s.rank, s.chunk_id`,
          [tenant, LEGACY_EMBEDDING, override ? JSON.stringify({ [GENERAL]: override }) : null],
        )
      ).map((row) => ({ id: String(row.id), profile: String(row.profile) }));
    const bm25Ids = async (tenant: string): Promise<string[]> =>
      (
        await h.query(
          `SELECT chunk_id::text AS id FROM public.rag_bm25_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => NULL,
             p_lexical_tokens => ARRAY['dolor', 'lorem']::text[], p_lexical_limit => 200, p_candidate_limit => 0)
           ORDER BY rank, chunk_id`,
          [tenant, LEGACY_EMBEDDING],
        )
      ).map((row) => String(row.id));
    const chunkOf = async (documentId: string, profile: string, index: number): Promise<string> =>
      String((await h.query('SELECT id FROM document_chunks WHERE document_id = $1 AND chunking_profile_id = $2 AND chunk_index = $3', [documentId, profile, index]))[0]?.id);

    async function seedTenant(tenant: Tenant, tag: string): Promise<Seeded> {
      const sourceKey = `${mode}-${tag}-versioned.md`;
      const g0 = await h.seedNeutral(tenant, `${tag}v0`, GENERAL, { sourceKey });
      await h.fillNeutral(g0, tenant, P_ACTIVE, `${tag}v0`);
      await h.fillNeutral(g0, tenant, P_RETIRED, `${tag}v0`);
      const g1 = await h.seedNeutral(tenant, `${tag}v1`, GENERAL, { sourceKey });
      await h.fillNeutral(g1, tenant, P_ACTIVE, `${tag}v1`);
      await h.fillNeutral(g1, tenant, P_RETIRED, `${tag}v1`);
      const g2 = await h.seedNeutral(tenant, `${tag}w2`, GENERAL);
      await h.fillNeutral(g2, tenant, P_RETIRED, `${tag}w2`);
      const tech = await h.seedNeutral(tenant, `${tag}t3`, TECH);
      await h.fillNeutral(tech, tenant, P_RETIRED, `${tag}t3`);
      // The chunk doc type decides (search reads it); no writer stamps a different one, so the fixture sets it directly.
      await fixture.db.query(`UPDATE document_chunks SET doc_type = $2 WHERE id = $1`, [await chunkOf(g1, P_RETIRED, 1), TECH]);
      await fixture.db.query(`UPDATE document_chunks SET doc_type = $2 WHERE id = $1`, [await chunkOf(tech, P_RETIRED, 1), GENERAL]);
      await fixture.db.query(`UPDATE document_chunks SET doc_type = NULL WHERE id = $1`, [await chunkOf(g0, P_RETIRED, 0)]);

      // Satellite stores have no product writer that takes a single fixture row; each row is written directly.
      for (const [doc, profile] of [[g0, P_RETIRED], [g0, 'legacy'], [g1, P_ACTIVE]] as Array<[string, string]>) {
        await h.query(
          `INSERT INTO rag_table_rows (tenant_key, document_id, version, is_current, status, chunking_profile_id, table_key, row_index)
           SELECT $1, d.id, d.version, d.is_current, d.status, $3, 't1', 0 FROM documents d WHERE d.id = $2`,
          [tenant.key, doc, profile],
        );
      }
      const run = (await h.query(
        `INSERT INTO rag_rebuild_runs (mechanism, settings_hash, activation, state) VALUES ('reparse', $1, 'none', 'activated') RETURNING id`,
        [crypto.createHash('sha256').update(`${mode}-${tag}`).digest('hex')],
      ))[0]?.id;
      const g2chunk = await chunkOf(g2, P_RETIRED, 0);
      const legacyChunk = String((await h.query(`SELECT id FROM document_chunks WHERE document_id = $1 AND chunking_profile_id = 'legacy'`, [g2]))[0]?.id);
      for (const chunk of [g2chunk, legacyChunk]) {
        await h.query(`INSERT INTO rag_rebuild_saved_vectors (run_id, chunk_id, document_id, tenant_key) VALUES ($1, $2, $3, $4)`, [run, chunk, g2, tenant.key]);
        await h.query(
          `INSERT INTO chunk_embeddings (chunk_id, profile_id, tenant_key, embedding, embedding_model, dims) VALUES ($1, $2, $3, $4::halfvec, 'm', 1536)`,
          [chunk, LEGACY_EMBEDDING, tenant.key, JSON.stringify(vector(1536, 3))],
        );
        await h.query(
          `INSERT INTO rag_dup_chunk_bands (chunk_id, tenant_key, embedding_profile_id, chunking_profile_id, band, value)
           SELECT c.id, $2, $3, c.chunking_profile_id, 0, 1 FROM document_chunks c WHERE c.id = $1`,
          [chunk, tenant.key, LEGACY_EMBEDDING],
        );
        await h.query(
          `INSERT INTO chunk_translations (chunk_id, document_id, tenant_key, language, content, lexical_text, source_content_hash, model)
           VALUES ($1, $2, $3, 'it', 'tradotto', 'tradotto', 'h', 'm')`,
          [chunk, g2, tenant.key],
        );
      }
      await h.query(
        `INSERT INTO rag_dup_clusters (tenant_key, embedding_profile_id, member_count, representative_chunk_id) VALUES ($1, $2, 1, $3)`,
        [tenant.key, LEGACY_EMBEDDING, g2chunk],
      );
      await h.query(
        `INSERT INTO rag_scope_centroids (tenant_key, embedding_profile_id, group_kind, group_key, centroid, dims, member_count)
         VALUES ($1, $2, 'tenant', 'tenant/all', '[1,0,0]'::halfvec, 3, 1)`,
        [tenant.key, LEGACY_EMBEDDING],
      );
      return { g0, g1, g2, tech, reviewChunk: g2chunk };
    }

    before(async () => {
      ({ fixture, a, b } = await createFixture(mode));
      h = helpers(fixture, mode);
      await h.create(P_ACTIVE, GENERAL);
      await h.create(P_RETIRED, GENERAL);
      await h.create(P_RETIRED, TECH);
      seeded.set(a.key, await seedTenant(a, 'tka'));
      if (b) seeded.set(b.key, await seedTenant(b, 'tkb'));
      if (mode === 'single-tenant') {
        nullDocChunk = crypto.randomUUID();
        await h.query(
          `INSERT INTO document_chunks (id, document_id, content, metadata, chunk_index, doc_type, chunking_profile_id, chunk_kind, status, is_current)
           VALUES ($1, NULL, 'tkn orphan', '{}'::jsonb, 0, 'general', $2, 'text', 'ready', true)`,
          [nullDocChunk, P_RETIRED],
        );
      }
      // Activation needs a full build and evidence; the fixture moves the general pointer to p-rp-a directly.
      await fixture.db.query(`UPDATE chunking_profiles SET status = 'ready' WHERE doc_type = $1 AND id = 'legacy'`, [GENERAL]);
      await fixture.db.query(`UPDATE chunking_profiles SET status = 'active' WHERE doc_type = $1 AND id = $2`, [GENERAL, P_ACTIVE]);
      await fixture.db.query(`UPDATE chunking_profiles SET status = 'ready' WHERE doc_type = $1 AND id = $2`, [TECH, P_RETIRED]);

      const own = seeded.get(a.key) as Seeded;
      const reviewId = String(
        (
          await h.query('SELECT public.rag_enqueue_review_item($1, $2, $3::jsonb, $4::jsonb) AS id', [
            a.key,
            'output_guard',
            JSON.stringify({ chunk_ids: [own.reviewChunk], document_ids: [own.g2] }),
            JSON.stringify({ detector: 'rules' }),
          ])
        )[0]?.id,
      );
      await h.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [FIXTURE_USER_ID, 'fixture-user@example.invalid']);
      const userId = a.userId ?? FIXTURE_USER_ID;
      const answerId = crypto.randomUUID();
      // No product writer takes an answer record outside a chat turn; the row is written directly.
      await h.query(`INSERT INTO rag_answer_records (id, user_id, rag_mode, citations) VALUES ($1, $2, 'strict', $3::jsonb)`, [
        answerId,
        userId,
        JSON.stringify([{ chunk_id: own.reviewChunk, document_id: own.g2, quote: 'tka' }]),
      ]);
      const content = String((await h.query('SELECT content FROM document_chunks WHERE id = $1', [own.reviewChunk]))[0]?.content);
      const hash = crypto.createHash('sha256').update(content, 'utf8').digest('hex');
      // Verdicts are written by the detector after responses; the row is written directly.
      await h.query(
        `INSERT INTO rag_injection_verdicts (tenant_key, text_sha256, detector, detector_version, label) VALUES ($1, $2, 'semantic', 'v1', 'informs_reader')`,
        [a.key, hash],
      );
      reviewRows = {
        rag_review_items: `SELECT md5(t::text) AS d FROM rag_review_items t WHERE id = '${reviewId}'`,
        rag_answer_records: `SELECT md5(t::text) AS d FROM rag_answer_records t WHERE id = '${answerId}'`,
        rag_injection_verdicts: `SELECT md5(t::text) AS d FROM rag_injection_verdicts t WHERE text_sha256 = '${hash}'`,
      };
      await h.query('SELECT public.rag_lexstats_enable($1)', [a.key]);
      await h.query('SELECT public.rag_lexstats_rebuild($1)', [a.key]);
      await h.retire(P_RETIRED, GENERAL);
    });

    after(async () => {
      await fixture?.db.close();
    });

    test('the batch function is an invoker function, service_role only, with an empty search_path and a 120 s statement timeout', async () => {
      const rows = await h.query(
        `SELECT has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
                has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated,
                has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role,
                COALESCE((SELECT bool_or(g.grantee = 0) FROM aclexplode(p.proacl) g WHERE g.privilege_type = 'EXECUTE'), true) AS public_exec,
                p.prosecdef AS definer, p.provolatile AS volatility,
                COALESCE((SELECT c FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%'), '') AS search_path,
                COALESCE((SELECT c FROM unnest(p.proconfig) c WHERE c LIKE 'statement_timeout=%'), '') AS timeout
           FROM pg_proc p WHERE p.oid = to_regprocedure('rag_chunking_purge_batch(text,text,text,text,text[],uuid,integer,boolean)')`,
      );
      assert.deepEqual(
        { ...rows[0], search_path: String(rows[0]?.search_path).replace(/\s/g, '') },
        {
          anon: false,
          authenticated: false,
          service_role: true,
          public_exec: false,
          definer: false,
          volatility: 'v',
          search_path: 'search_path=""',
          timeout: 'statement_timeout=120s',
        },
      );
      for (const role of ['anon', 'authenticated']) {
        await fixture.db.exec(`SET ROLE ${role}`);
        try {
          const error = await h.errorOf(BATCH, batch(a.key));
          assert.equal(error?.code, '42501', `${role}: ${error?.message ?? 'no error'}`);
        } finally {
          await fixture.db.exec('RESET ROLE');
        }
      }
      const index = await h.query(`SELECT to_regclass('public.rag_dup_clusters_representative_chunk_idx') AS i`);
      assert.ok(index[0]?.i, 'the representative index exists');
    });

    test('refusals and bad input delete nothing', async () => {
      const total = await n('SELECT count(*)::int AS n FROM document_chunks');
      for (const [profile, docType, code] of [
        ['legacy', GENERAL, 'legacy'],
        ['p-rp-none', GENERAL, 'unknown_profile'],
        [P_RETIRED, TECH, 'not_retired'],
        [P_ACTIVE, GENERAL, 'not_retired'],
      ] as Array<[string, string, string]>) {
        const error = await h.errorOf(BATCH, batch(a.key, { profile, docType, apply: true }));
        assert.equal(error?.code, '55000', `${profile}: ${error?.message ?? 'no error'}`);
        assert.match(String(error?.message), new RegExp(`chunking_purge_refused:${code}\\b`));
      }
      const otherMode = mode === 'single-tenant' ? `u:${crypto.randomUUID()}` : 's:default';
      for (const args of [
        batch('not-a-key', { apply: true }),
        batch(otherMode, { apply: true }),
        batch(a.key, { scope: 'everything', apply: true }),
        batch(a.key, { scope: null, apply: true }),
        batch(a.key, { limit: 0, apply: true }),
        batch(a.key, { limit: 201, apply: true }),
        batch(a.key, { apply: null }),
        batch(a.key, { classes: ['failed'], apply: true }),
        batch(a.key, { profile: null, apply: true }),
      ]) {
        const error = await h.errorOf(BATCH, args);
        assert.equal(error?.code, '22023', `${JSON.stringify(args)}: ${error?.message ?? 'no error'}`);
      }
      assert.equal(await n('SELECT count(*)::int AS n FROM document_chunks'), total);
    });

    test('a dry call counts and changes nothing; the centroid count is the tenant\'s', async () => {
      const counts = async () => {
        const out: Record<string, number> = {};
        for (const table of ['document_chunks', 'document_parents', 'chunk_embeddings', 'rag_table_rows', 'rag_rebuild_saved_vectors', 'vector_sync_outbox', 'rag_lexical_stats_pending', 'rag_scope_centroids']) {
          out[table] = await n(`SELECT count(*)::int AS n FROM public.${table}`);
        }
        return out;
      };
      const before = await counts();
      const first = (await h.query(BATCH, batch(a.key)))[0] as Record<string, unknown>;
      assert.equal(Number(first.scope_centroids), await n('SELECT count(*)::int AS n FROM rag_scope_centroids WHERE tenant_key = $1', [a.key]));
      assert.ok(Number(first.scope_centroids) > 0);
      dry = await run(a.key, false);
      assert.deepEqual(await counts(), before, 'a dry call changed a table');

      const own = seeded.get(a.key) as Seeded;
      inScope = new Map([
        ['document_chunks', new Set((await h.query(
          `SELECT c.id::text AS k FROM document_chunks c JOIN documents d ON d.id = c.document_id
            WHERE c.tenant_key = $1 AND c.chunking_profile_id = $2 AND COALESCE(c.doc_type, d.doc_type) = $3`, [a.key, P_RETIRED, GENERAL])).map((row) => String(row.k)))],
      ]);
      const chunks = inScope.get('document_chunks') as Set<string>;
      assert.equal(chunks.size, 6, 'g0 two, g1 one, g2 two, tech one');
      const ids = [...chunks];
      inScope.set('document_parents', new Set((await h.query(
        `SELECT dp.id::text AS k FROM document_parents dp WHERE dp.tenant_key = $1 AND dp.chunking_profile_id = $2
           AND dp.document_id = ANY($3::uuid[])`, [a.key, P_RETIRED, [own.g0, own.g2]])).map((row) => String(row.k))));
      inScope.set('chunk_embeddings', new Set((await h.query(`SELECT chunk_id::text || '/' || profile_id AS k FROM chunk_embeddings WHERE chunk_id = ANY($1::uuid[])`, [ids])).map((row) => String(row.k))));
      inScope.set('rag_table_rows', new Set((await h.query(`SELECT id::text AS k FROM rag_table_rows WHERE tenant_key = $1 AND chunking_profile_id = $2`, [a.key, P_RETIRED])).map((row) => String(row.k))));
      inScope.set('rag_rebuild_saved_vectors', new Set((await h.query(`SELECT run_id::text || '/' || chunk_id::text AS k FROM rag_rebuild_saved_vectors WHERE chunk_id = ANY($1::uuid[])`, [ids])).map((row) => String(row.k))));
      inScope.set('chunk_translations', new Set((await h.query(`SELECT id::text AS k FROM chunk_translations WHERE chunk_id = ANY($1::uuid[])`, [ids])).map((row) => String(row.k))));
      inScope.set('rag_dup_chunk_bands', new Set((await h.query(`SELECT chunk_id::text || '/' || band::text AS k FROM rag_dup_chunk_bands WHERE chunk_id = ANY($1::uuid[])`, [ids])).map((row) => String(row.k))));
      assert.deepEqual(
        { chunks: dry.chunks, parents: dry.parents, embeddings: dry.chunk_embeddings, tables: dry.table_rows, saved: dry.saved_vectors },
        {
          chunks: chunks.size,
          parents: inScope.get('document_parents')?.size,
          embeddings: inScope.get('chunk_embeddings')?.size,
          tables: inScope.get('rag_table_rows')?.size,
          saved: inScope.get('rag_rebuild_saved_vectors')?.size,
        },
      );
      for (const table of ['chunk_embeddings', 'rag_table_rows', 'rag_rebuild_saved_vectors', 'chunk_translations', 'rag_dup_chunk_bands', 'document_parents']) {
        assert.ok((inScope.get(table)?.size ?? 0) > 0, `${table} has a row in scope`);
      }
      digestBefore = await digests();
      searchBefore = { hybrid: (await hybridIds(a.key, null)).map((row) => row.id), bm25: await bm25Ids(a.key) };
      const override = await hybridIds(a.key, P_RETIRED);
      assert.ok(override.some((row) => row.profile === P_RETIRED), 'the override reads the retired profile before the purge');
    });

    test('an apply deletes exactly the rows in scope, and only them, with the dry counts', async () => {
      target = String((await h.query('SELECT target FROM rag_vector_sync_targets ORDER BY target LIMIT 1'))[0]?.target);
      await fixture.db.query('DELETE FROM vector_sync_outbox');
      await fixture.db.query('UPDATE rag_vector_sync_targets SET enabled = (target = $1)', [target]);
      const docsBefore = await h.query('SELECT id::text AS k, md5(t::text) AS d FROM documents t ORDER BY 1');
      const profilesBefore = await h.query('SELECT id, doc_type, md5(t::text) AS d FROM chunking_profiles t ORDER BY 1, 2');
      const pendingBefore = await n('SELECT count(*)::int AS n FROM rag_lexical_stats_pending WHERE tenant_key = $1', [a.key]);

      const applied = await run(a.key, true);
      await fixture.db.query('UPDATE rag_vector_sync_targets SET enabled = false');
      for (const key of ['documents', 'chunks', 'chunks_with_vector', 'chunk_embeddings', 'parents', 'table_rows', 'saved_vectors']) {
        assert.equal(applied[key], dry[key], `${key}: applied ${applied[key]}, dry ${dry[key]}`);
      }

      const after = await digests();
      for (const [table] of TABLES) {
        const wanted = inScope.get(table) as Set<string>;
        const beforeRows = digestBefore.get(table) as Map<string, string>;
        const afterRows = after.get(table) as Map<string, string>;
        const missing = [...beforeRows.keys()].filter((key) => !afterRows.has(key));
        assert.deepEqual(new Set(missing), wanted, `${table}: the missing ids equal the in-scope ids`);
        for (const [key, digest] of beforeRows) if (!wanted.has(key)) assert.equal(afterRows.get(key), digest, `${table} ${key} changed`);
      }
      assert.deepEqual(await h.query('SELECT id::text AS k, md5(t::text) AS d FROM documents t ORDER BY 1'), docsBefore, 'a documents row changed');
      assert.deepEqual(await h.query('SELECT id, doc_type, md5(t::text) AS d FROM chunking_profiles t ORDER BY 1, 2'), profilesBefore, 'a registry row changed');

      const own = seeded.get(a.key) as Seeded;
      assert.equal(await n('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1 AND chunking_profile_id = $2', [own.g1, P_RETIRED]), 1, 'the product_technical chunk on a general document survives');
      assert.equal(await n('SELECT count(*)::int AS n FROM document_parents WHERE document_id = $1 AND chunking_profile_id = $2', [own.g1, P_RETIRED]), 1, 'with its parent');
      assert.equal(await n('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1 AND chunking_profile_id = $2', [own.tech, P_RETIRED]), 1, 'the general chunk on a technical document went');
      assert.equal(await n('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1 AND chunking_profile_id = $2', [own.g0, P_RETIRED]), 0, 'the NULL doc type chunk followed its document');
      if (nullDocChunk) assert.equal(await n('SELECT count(*)::int AS n FROM document_chunks WHERE id = $1', [nullDocChunk]), 1, 'a chunk without a document is never in scope');

      const outbox = await h.query(`SELECT DISTINCT entity_id::text AS k FROM vector_sync_outbox WHERE target = $1 AND entity = 'document' AND tenant_key = $2`, [target, a.key]);
      assert.deepEqual(new Set(outbox.map((row) => String(row.k))), new Set([own.g0, own.g1, own.g2, own.tech]), 'one outbox row per purged document');
      assert.equal(await n(`SELECT count(*)::int AS n FROM vector_sync_outbox WHERE target = $1 AND entity = 'document' AND tenant_key = $2`, [target, a.key]), 4);

      assert.ok((await n('SELECT count(*)::int AS n FROM rag_lexical_stats_pending WHERE tenant_key = $1', [a.key])) > pendingBefore, 'the trigger staged the deletes');
      for (let i = 0; i < 50; i += 1) {
        const folded = await n('SELECT public.rag_purge_hook_lexical_stats($1, NULL, ARRAY[]::uuid[])::int AS n', [a.key]);
        if (folded === 0) break;
      }
      const check = (await h.query('SELECT public.rag_lexstats_check($1) AS c', [a.key]))[0]?.c as Record<string, unknown>;
      assert.equal(check?.clean, true, JSON.stringify(check));
      for (const table of ['rag_lexical_df', 'rag_lexical_corpus']) {
        assert.equal(
          await n(`SELECT count(*)::int AS n FROM public.${table} WHERE tenant_key = $1 AND chunking_profile_id = $2 AND NOT EXISTS (
                     SELECT 1 FROM document_chunks c WHERE c.tenant_key = $1 AND c.chunking_profile_id = $2 AND c.is_current)`, [a.key, P_RETIRED]),
          0,
          `${table} rows of the retired profile remain`,
        );
      }
      assert.equal(await n('SELECT count(*)::int AS n FROM rag_dup_clusters WHERE tenant_key = $1 AND representative_chunk_id IS NULL', [a.key]), 1);

      assert.equal(await n('SELECT count(*)::int AS n FROM rag_scope_centroids WHERE tenant_key = $1', [a.key]), 0, 'the chunk delete cleared the centroids');
      const next = (await h.query(BATCH, batch(a.key)))[0] as Record<string, unknown>;
      assert.equal(Number(next.scope_centroids), 0);
      assert.equal(Number(next.chunks), 0, 'nothing is left in scope');
      if (mode === 'multi-tenant') {
        assert.ok(b, 'the multi-tenant fixture has a second tenant');
        assert.equal(await n('SELECT count(*)::int AS n FROM rag_scope_centroids WHERE tenant_key = $1', [b.key]), 1, 'the second tenant keeps its centroids');
        const bChunks = await n('SELECT count(*)::int AS n FROM document_chunks WHERE tenant_key = $1 AND chunking_profile_id = $2', [b.key, P_RETIRED]);
        assert.equal(bChunks, 8, 'the second tenant keeps every row of the profile');
      } else {
        assert.equal(await n('SELECT count(*)::int AS n FROM rag_scope_centroids'), 0, 'the one tenant has no centroid left');
      }
    });

    test('search returns the same rows; the override of the purged profile falls back to legacy rows', async () => {
      assert.deepEqual((await hybridIds(a.key, null)).map((row) => row.id), searchBefore.hybrid);
      assert.deepEqual(await bm25Ids(a.key), searchBefore.bm25);
      assert.ok(searchBefore.hybrid.length > 0 && searchBefore.bm25.length > 0, 'the searches return rows');
      const override = await hybridIds(a.key, P_RETIRED);
      assert.ok(override.length > 0, 'the override returns rows');
      for (const row of override) assert.equal(row.profile, 'legacy', 'the override returned a row that is not legacy');
    });

    test('the stores that keep ids are unchanged', async () => {
      for (const [table, sql] of Object.entries(reviewRows)) {
        const rows = await h.query(sql);
        assert.equal(rows.length, 1, `${table} row is still there`);
      }
      const own = seeded.get(a.key) as Seeded;
      const review = await h.query(`SELECT snapshot::text AS s FROM rag_review_items WHERE tenant_key = $1`, [a.key]);
      assert.ok(review.some((row) => String(row.s).includes(own.reviewChunk)), 'the review item still names the purged chunk');
      const answer = await h.query(`SELECT citations::text AS c FROM rag_answer_records`);
      assert.ok(answer.some((row) => String(row.c).includes(own.reviewChunk)), 'the answer record still names the purged chunk');
    });

    test('a purge is resumable one document at a time, and rows written after it are counted and removed next time', async () => {
      const own = seeded.get(a.key) as Seeded;
      // A writer that read the registry before the retire can still land rows; the fixture writes them directly.
      for (const doc of [own.g2, own.g1, own.tech]) {
        await h.query(
          `INSERT INTO document_chunks (id, document_id, content, metadata, chunk_index, doc_type, chunking_profile_id, chunk_kind, status, is_current)
           SELECT gen_random_uuid(), d.id, 'tka late', '{}'::jsonb, 50 + i, 'general', $2, 'text', 'ready', d.is_current
             FROM documents d CROSS JOIN generate_series(0, 1) AS i WHERE d.id = $1`,
          [doc, P_RETIRED],
        );
      }
      const counted = await run(a.key, false, 1);
      assert.equal(counted.chunks, 6);
      assert.equal(counted.calls, 3, 'one call per document with p_limit = 1');
      const applied = await run(a.key, true, 1);
      assert.equal(applied.chunks, 6);
      const again = await run(a.key, true, 1);
      assert.equal(again.chunks, 0);
      assert.equal(again.documents, 0);
    });

    test('every purge_step and cascade relation of the store inventory has a stated handling', async () => {
      const inventory = await h.query(`SELECT relation FROM public.rag_purge_store_inventory() WHERE handling IN ('purge_step', 'cascade')`);
      const missing = inventory.map((row) => String(row.relation)).filter((relation) => !(relation in HANDLED));
      assert.deepEqual(missing, [], 'a relation of the inventory has no stated handling under a profile purge');
    });
  });
}
