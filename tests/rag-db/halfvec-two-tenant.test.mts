import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, prepareFixtureHalfvec, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// Phase 12 plan 12-10 (VEC-08, D-10, rule G12-X-1): two ready tenants that hold identical vectors and identical texts. Every half-precision
// arm called with one tenant's key (the dense leg, ANN and exact, the dense leg with the iterative scan, the lexical leg with its similarity
// from the copy, rag_bm25_search_chunks and the legacy function of the mode) returns only that tenant's chunks; a copy row written under
// another tenant's key is stored under its chunk's key; every function of the phase is refused to anon and authenticated; a key of the
// other deployment mode is refused with 22023. Second-tenant assertions run in multi-tenant mode (organization workspaces), and the
// key-mode refusal is their single-tenant counterpart. Neutral generated tokens and seeded synthetic vectors only.

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const LEGACY = 'openai-3-small-1536';
const DIMS = 1536;
const TOKEN = 'whvtwo';
const CHUNKS_PER_TENANT = 6;

const uuid = (n: number): string => `00000000-0000-4000-8000-${String(12100000 + n).padStart(12, '0')}`;
const IDS = { owner: uuid(1), orgA: uuid(2), orgB: uuid(3) };

type Row = Record<string, unknown>;

interface Tenant {
  label: 'A' | 'B';
  key: string;
  orgId: string | null;
}

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

async function one(db: PGlite, sql: string, params: unknown[] = []): Promise<Row> {
  const result = await rows(db, sql, params);
  assert.ok(result[0], `no row: ${sql.slice(0, 80)}`);
  return result[0];
}

async function errorOf(run: () => Promise<unknown>): Promise<{ code: string; message: string } | null> {
  try {
    await run();
    return null;
  } catch (error) {
    const e = error as { code?: string; message?: string };
    return { code: String(e.code ?? ''), message: String(e.message ?? error) };
  }
}

async function asRole<T>(db: PGlite, role: string, run: () => Promise<T>): Promise<T> {
  await db.exec(`SET ROLE ${role}`);
  try {
    return await run();
  } finally {
    await db.exec('RESET ROLE');
  }
}

/** A seeded unit vector (mulberry32), rounded to 6 decimals. Both tenants receive the same seeds, so their vectors are identical. */
function unitVector(seed: number): number[] {
  let state = seed >>> 0 || 1;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5;
  };
  const raw = Array.from({ length: DIMS }, next);
  const norm = Math.sqrt(raw.reduce((sum, x) => sum + x * x, 0));
  return raw.map((x) => Number((x / norm).toFixed(6)));
}

const vectorText = (v: number[]): string => JSON.stringify(v);
const SEEDS = Array.from({ length: CHUNKS_PER_TENANT }, (_, i) => 52000 + i);
const TEXTS = SEEDS.map((_, i) => `${TOKEN} neutral synthetic sentence w${i} w${i + 1} w${(i * 3) % 7}`);

/** One document per tenant with the same texts and the same vectors in the same order; returns the chunk ids in order. */
async function seedTenant(db: PGlite, multi: boolean, tenant: Tenant): Promise<{ docId: string; chunkIds: string[] }> {
  const base = tenant.label === 'A' ? 100 : 200;
  const docId = uuid(base);
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version, created_at,
       access_groups${multi ? ', organization_id' : ''})
     VALUES ($1, $2, 'neutral sample', '{}'::jsonb, $3::uuid, 'general', 'en', 'chat_upload', 'ready', true, 1, '2024-01-10T00:00:00Z',
       '{all}'::text[]${multi ? ', $4::uuid' : ''})`,
    [docId, `two-tenant-${tenant.label}.txt`, IDS.owner, ...(multi ? [tenant.orgId] : [])],
  );
  const chunkIds: string[] = [];
  for (const [i, seed] of SEEDS.entries()) {
    const id = uuid(base + 1 + i);
    chunkIds.push(id);
    await db.query(
      `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
         chunk_kind, status, is_current, provisional, embedding)
       VALUES ($1, $2, $3, '{}'::jsonb, $4, $3, 'en', 'general', 'legacy', 'text', 'ready', true, false, $5::public.vector)`,
      [id, docId, TEXTS[i], i, vectorText(unitVector(seed))],
    );
  }
  return { docId, chunkIds };
}

/** Lexical statistics for the tenant from its member chunks (the halfvec-search form), so rag_bm25_search_chunks serves. */
async function rebuildStats(db: PGlite, tenant: string): Promise<void> {
  const member = `c.tenant_key = $1 AND c.is_current AND c.status IN ('ready', 'variant') AND c.lexical_tsv IS NOT NULL AND c.lexical_tsv <> ''::tsvector`;
  await db.query('DELETE FROM public.rag_lexical_df WHERE tenant_key = $1', [tenant]);
  await db.query('DELETE FROM public.rag_lexical_corpus WHERE tenant_key = $1', [tenant]);
  await db.query(
    `INSERT INTO public.rag_lexical_corpus (tenant_key, corpus, chunking_profile_id, language, chunk_count, total_len)
     SELECT $1, 'chunks', c.chunking_profile_id, COALESCE(c.language, 'und'), count(*), sum(public.rag_lexical_dl(c.lexical_tsv))
     FROM public.document_chunks c WHERE ${member} GROUP BY 3, 4`,
    [tenant],
  );
  await db.query(
    `INSERT INTO public.rag_lexical_df (tenant_key, corpus, lexeme, chunking_profile_id, language, df)
     SELECT $1, 'chunks', x.lexeme, c.chunking_profile_id, COALESCE(c.language, 'und'), count(*)
     FROM public.document_chunks c CROSS JOIN LATERAL unnest(tsvector_to_array(c.lexical_tsv)) AS x(lexeme) WHERE ${member} GROUP BY 3, 4, 5`,
    [tenant],
  );
  await db.query(
    `INSERT INTO public.rag_lexical_stats_state (tenant_key, status, rebuilt_at) VALUES ($1, 'ready', now())
     ON CONFLICT (tenant_key) DO UPDATE SET status = 'ready', rebuilt_at = now()`,
    [tenant],
  );
}

interface Hit {
  leg: string;
  id: string;
  documentId: string;
  similarity: number | null;
}

const HIT_COLUMNS = 'leg, chunk_id::text AS chunk_id, document_id::text AS document_id, similarity';
const toHit = (r: Row): Hit => ({
  leg: String(r.leg ?? 'dense'),
  id: String(r.chunk_id),
  documentId: String(r.document_id),
  similarity: r.similarity === null || r.similarity === undefined ? null : Number(r.similarity),
});

interface Arm {
  name: string;
  /** Whether the arm returns dense rows (so A's nearest chunk must come back). */
  dense: boolean;
  /** Whether every lexical row must carry a similarity (the lexical-hit similarity read from the copy). */
  lexicalSimilarity: boolean;
  call: (db: PGlite, tenant: Tenant, query: number[], storage: 'float4' | 'halfvec') => Promise<Hit[]>;
}

function hybridArm(name: string, dense: number, lexical: number, extra = ''): Arm {
  return {
    name,
    dense: dense > 0,
    lexicalSimilarity: lexical > 0,
    call: async (db, tenant, query, storage) =>
      (
        await asRole(db, 'service_role', () =>
          rows(
            db,
            `SELECT ${HIT_COLUMNS} FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => $3::public.vector,
               p_lexical_tokens => ARRAY['${TOKEN}'], p_dense_limit => $4, p_lexical_limit => $5${extra}, p_dense_storage => $6)`,
            [tenant.key, LEGACY, vectorText(query), dense, lexical, storage],
          ),
        )
      ).map(toHit),
  };
}

const BM25_ARM: Arm = {
  name: 'rag_bm25_search_chunks (lexical-hit similarity)',
  dense: false,
  lexicalSimilarity: true,
  call: async (db, tenant, query, storage) =>
    (
      await asRole(db, 'service_role', () =>
        rows(
          db,
          `SELECT ${HIT_COLUMNS} FROM public.rag_bm25_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => $3::public.vector,
             p_lexical_tokens => ARRAY['${TOKEN}'], p_lexical_limit => 200, p_candidate_limit => 0, p_dense_storage => $4)`,
          [tenant.key, LEGACY, vectorText(query), storage],
        ),
      )
    ).map(toHit),
};

const LEGACY_WORKSPACE_ARM: Arm = {
  name: 'match_documents_by_workspace (legacy function, organization workspace)',
  dense: true,
  lexicalSimilarity: false,
  call: async (db, tenant, query, storage) =>
    (
      await asRole(db, 'service_role', () =>
        rows(
          db,
          `SELECT 'dense' AS leg, id::text AS chunk_id, document_id::text AS document_id, similarity FROM public.match_documents_by_workspace(
             p_query_embedding => $1::public.vector, p_match_count => 100, p_min_similarity => -2, p_org_id => $2::uuid, p_user_id => NULL,
             p_dense_storage => $3)`,
          [vectorText(query), tenant.orgId, storage],
        ),
      )
    ).map(toHit),
};

const LEGACY_SINGLE_ARM: Arm = {
  name: 'match_document_chunks (legacy function, single tenant)',
  dense: true,
  lexicalSimilarity: false,
  call: async (db, _tenant, query, storage) =>
    (
      await asRole(db, 'service_role', () =>
        rows(
          db,
          `SELECT 'dense' AS leg, chunk_id::text AS chunk_id, document_id::text AS document_id, similarity FROM public.match_document_chunks(
             query_embedding => $1::public.vector, similarity_threshold => -2, match_count => 100, p_dense_storage => $2)`,
          [vectorText(query), storage],
        ),
      )
    ).map(toHit),
};

const SEARCH_ARMS: Arm[] = [
  hybridArm('hybrid_search_chunks dense (ANN)', 50, 0),
  hybridArm('hybrid_search_chunks dense (exact scan)', 50, 0, ', p_exact_scan_cutoff => 1000'),
  hybridArm('hybrid_search_chunks dense (iterative scan)', 50, 0, ", p_iterative_scan => 'relaxed_order'"),
  hybridArm('hybrid_search_chunks dense and lexical', 50, 50),
  hybridArm('hybrid_search_chunks lexical with similarity', 0, 50),
  BM25_ARM,
];

/** The tenant-key forms of the other deployment mode (the single-tenant counterpart of a second tenant). */
const otherModeKeys = (multi: boolean): string[] => (multi ? ['s:default'] : [`o:${IDS.orgA}`, `u:${IDS.owner}`]);

/** Each phase function that takes a tenant key, called with that key; the rest of the arguments are valid. */
const KEYED_CALLS: Array<[string, string, (key: string) => unknown[]]> = [
  [
    'hybrid_search_chunks',
    `SELECT * FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => $3::public.vector,
       p_lexical_tokens => ARRAY['${TOKEN}'], p_dense_limit => 5, p_lexical_limit => 5, p_dense_storage => 'halfvec')`,
    (key) => [key, LEGACY, vectorText(unitVector(SEEDS[0]!))],
  ],
  [
    'rag_bm25_search_chunks',
    `SELECT * FROM public.rag_bm25_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => $3::public.vector,
       p_lexical_tokens => ARRAY['${TOKEN}'], p_lexical_limit => 5, p_dense_storage => 'halfvec')`,
    (key) => [key, LEGACY, vectorText(unitVector(SEEDS[0]!))],
  ],
  ['rag_halfvec_enable', 'SELECT * FROM public.rag_halfvec_enable($1)', (key) => [key]],
  ['rag_halfvec_disable', 'SELECT * FROM public.rag_halfvec_disable($1)', (key) => [key]],
  ['rag_halfvec_status', 'SELECT * FROM public.rag_halfvec_status($1)', (key) => [key]],
  ['rag_halfvec_convert_batch', 'SELECT * FROM public.rag_halfvec_convert_batch($1, NULL::uuid, 10, false)', (key) => [key]],
  ['rag_halfvec_orphan_batch', 'SELECT * FROM public.rag_halfvec_orphan_batch($1, NULL::uuid, 10, false)', (key) => [key]],
  ['rag_halfvec_check', 'SELECT * FROM public.rag_halfvec_check($1)', (key) => [key]],
  ['rag_halfvec_mark_ready', 'SELECT * FROM public.rag_halfvec_mark_ready($1)', (key) => [key]],
  ['rag_halfvec_clear_batch', 'SELECT * FROM public.rag_halfvec_clear_batch($1, 10, false)', (key) => [key]],
];

for (const mode of MODES) {
  const multi = mode === 'multi-tenant';
  const A: Tenant = multi ? { label: 'A', key: `o:${IDS.orgA}`, orgId: IDS.orgA } : { label: 'A', key: 's:default', orgId: null };
  const B: Tenant | null = multi ? { label: 'B', key: `o:${IDS.orgB}`, orgId: IDS.orgB } : null;
  const legacyArm = multi ? LEGACY_WORKSPACE_ARM : LEGACY_SINGLE_ARM;
  const arms = [...SEARCH_ARMS, legacyArm];

  describe(`halfvec two-tenant isolation (${mode})`, () => {
    let db: PGlite;
    const chunks: Record<string, string[]> = {};
    const docs: Record<string, string> = {};

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode, supabaseFunctionDefaults: true })).db;
      await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'halfvec-two-tenant@example.invalid') ON CONFLICT DO NOTHING", [IDS.owner]);
      await db.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [IDS.owner]);
      if (multi) {
        for (const [org, slug] of [
          [IDS.orgA, 'halfvec-two-tenant-a'],
          [IDS.orgB, 'halfvec-two-tenant-b'],
        ]) {
          await db.query(
            "INSERT INTO organizations (id, name, slug, owner_id, is_personal) VALUES ($1, 'Workspace', $2, $3, false) ON CONFLICT DO NOTHING",
            [org, slug, IDS.owner],
          );
        }
      }
      for (const tenant of B ? [A, B] : [A]) {
        const seeded = await seedTenant(db, multi, tenant);
        chunks[tenant.label] = seeded.chunkIds;
        docs[tenant.label] = seeded.docId;
        await rebuildStats(db, tenant.key);
      }
      // Enabled, converted and marked ready through the 1050 functions (the calls `npm run rag:halfvec` makes).
      await prepareFixtureHalfvec(db, B ? [A.key, B.key] : [A.key], 'ready');
    });

    after(async () => {
      await db?.close();
    });

    test(`the seed: each tenant is ready with a complete copy under its own key [${mode}]`, async () => {
      for (const tenant of B ? [A, B] : [A]) {
        const keys = await rows(db, 'SELECT DISTINCT tenant_key FROM public.document_chunks WHERE id = ANY($1::uuid[])', [chunks[tenant.label]]);
        assert.deepEqual(keys.map((r) => r.tenant_key), [tenant.key], `${tenant.label}: chunk tenant key`);
        const copies = await rows(db, 'SELECT tenant_key FROM public.rag_chunk_halfvec WHERE chunk_id = ANY($1::uuid[])', [chunks[tenant.label]]);
        assert.equal(copies.length, CHUNKS_PER_TENANT, `${tenant.label}: one copy per chunk`);
        assert.ok(copies.every((r) => r.tenant_key === tenant.key), `${tenant.label}: copy under its own key`);
        const state = await one(db, 'SELECT status FROM public.rag_halfvec_state WHERE tenant_key = $1', [tenant.key]);
        assert.equal(state.status, 'ready');
      }
      if (B) {
        const same = await one(
          db,
          `SELECT count(*)::int AS n FROM public.document_chunks a JOIN public.document_chunks b ON a.chunk_index = b.chunk_index
             WHERE a.id = ANY($1::uuid[]) AND b.id = ANY($2::uuid[]) AND a.embedding::text = b.embedding::text AND a.content = b.content`,
          [chunks.A, chunks.B],
        );
        assert.equal(same.n, CHUNKS_PER_TENANT, 'the two tenants hold identical vectors and texts');
      }
    });

    test(`every half-precision arm called with a tenant's key returns only that tenant's chunks [${mode}]`, async () => {
      const callers = B ? [A, B] : [A];
      for (const tenant of callers) {
        const own = new Set(chunks[tenant.label]);
        const foreign = new Set(callers.filter((t) => t !== tenant).flatMap((t) => chunks[t.label]!));
        for (const [i, seed] of SEEDS.entries()) {
          const query = unitVector(seed);
          for (const arm of arms) {
            const half = await arm.call(db, tenant, query, 'halfvec');
            const label = `${tenant.label} ${arm.name} query ${i}`;
            assert.ok(half.length > 0, `${label}: no rows`);
            for (const hit of half) {
              assert.ok(!foreign.has(hit.id), `${label}: chunk ${hit.id} of another tenant`);
              assert.ok(own.has(hit.id), `${label}: chunk ${hit.id} is not the caller's`);
              assert.equal(hit.documentId, docs[tenant.label], `${label}: document of another tenant`);
            }
            if (arm.dense) {
              assert.equal(half.find((h) => h.leg === 'dense')?.id, chunks[tenant.label]![i], `${label}: own chunk with the same vector first`);
            }
            if (arm.lexicalSimilarity) {
              const lexical = half.filter((h) => h.leg === 'lexical' || arm === BM25_ARM);
              assert.ok(lexical.length > 0, `${label}: lexical rows`);
              assert.ok(lexical.every((h) => h.similarity !== null), `${label}: a lexical hit without a similarity from the copy`);
            }
            const full = await arm.call(db, tenant, query, 'float4');
            assert.deepEqual(half.map((h) => h.id).sort(), full.map((h) => h.id).sort(), `${label}: halfvec and float4 id sets`);
          }
        }
      }
    });

    test(`a copy row written under another tenant's key is stored under its chunk's key [${mode}]`, async () => {
      const forgedKey = B ? B.key : 's:moved';
      const [first, second] = chunks.A!;
      const vector = vectorText(unitVector(SEEDS[0]!));
      await asRole(db, 'service_role', async () => {
        await db.query('DELETE FROM public.rag_chunk_halfvec WHERE chunk_id = $1', [first]);
        await db.query('INSERT INTO public.rag_chunk_halfvec (chunk_id, tenant_key, embedding) VALUES ($1, $2, $3::public.halfvec(1536))', [first, forgedKey, vector]);
        await db.query('UPDATE public.rag_chunk_halfvec SET tenant_key = $1 WHERE chunk_id = $2', [forgedKey, second]);
      });
      const stored = await rows(db, 'SELECT chunk_id::text AS id, tenant_key FROM public.rag_chunk_halfvec WHERE chunk_id = ANY($1::uuid[]) ORDER BY 1', [
        [first, second],
      ]);
      assert.deepEqual(stored.map((r) => r.tenant_key), [A.key, A.key], 'the guard rewrote the forged key from the chunk');
      if (B) {
        for (const arm of arms) {
          const hits = await arm.call(db, B, unitVector(SEEDS[0]!), 'halfvec');
          assert.ok(!hits.some((h) => h.id === first || h.id === second), `${arm.name}: a forged copy row reached tenant B`);
        }
      }
    });

    test(`a key of the other deployment mode is refused with 22023 by every function of the phase that takes a tenant key [${mode}]`, async () => {
      for (const key of otherModeKeys(multi)) {
        for (const [name, sql, params] of KEYED_CALLS) {
          const refused = await errorOf(() => asRole(db, 'service_role', () => rows(db, sql, params(key))));
          assert.equal(refused?.code, '22023', `${name} with ${key.slice(0, 2)}: ${refused?.message ?? 'accepted'}`);
        }
        const state = await errorOf(() =>
          asRole(db, 'service_role', () => rows(db, "INSERT INTO public.rag_halfvec_state (tenant_key, status) VALUES ($1, 'ready')", [key])),
        );
        assert.equal(state?.code, '22023', `rag_halfvec_state with ${key.slice(0, 2)}: ${state?.message ?? 'accepted'}`);
      }
      assert.equal(
        (await one(db, 'SELECT count(*)::int AS n FROM public.rag_halfvec_state WHERE NOT (tenant_key = ANY($1::text[]))', [B ? [A.key, B.key] : [A.key]])).n,
        0,
        'no state row was written under another key',
      );
    });

    test(`anon and authenticated can neither read the copy and state tables nor execute any function of the phase [${mode}]`, async () => {
      const functions = await rows(
        db,
        `SELECT p.oid::regprocedure::text AS signature, p.proname AS name FROM pg_proc p
          WHERE p.pronamespace = 'public'::regnamespace
            AND (p.proname ~ '^rag_halfvec_' OR p.proname IN ('rag_chunk_halfvec_guard', 'hybrid_search_chunks', 'rag_bm25_search_chunks', $1))
          ORDER BY 1`,
        [multi ? 'match_documents_by_workspace' : 'match_document_chunks'],
      );
      const names = new Set(functions.map((r) => String(r.name)));
      for (const expected of [
        'rag_chunk_halfvec_guard',
        'rag_halfvec_copy_sync',
        'rag_halfvec_enable',
        'rag_halfvec_disable',
        'rag_halfvec_status',
        'rag_halfvec_convert_batch',
        'rag_halfvec_orphan_batch',
        'rag_halfvec_check',
        'rag_halfvec_mark_ready',
        'rag_halfvec_clear_batch',
        'rag_halfvec_removal_report',
        'hybrid_search_chunks',
        'rag_bm25_search_chunks',
        multi ? 'match_documents_by_workspace' : 'match_document_chunks',
      ]) {
        assert.ok(names.has(expected), `${expected} was not found in the catalog`);
      }
      for (const fn of functions) {
        const r = await one(
          db,
          `SELECT has_function_privilege('anon', $1::regprocedure, 'EXECUTE') AS anon,
                  has_function_privilege('authenticated', $1::regprocedure, 'EXECUTE') AS authenticated,
                  COALESCE((SELECT bool_or(a.grantee = 0) FROM pg_proc p, aclexplode(p.proacl) a
                             WHERE p.oid = $1::regprocedure AND a.privilege_type = 'EXECUTE'), true) AS public_exec`,
          [fn.signature],
        );
        assert.deepEqual(r, { anon: false, authenticated: false, public_exec: false }, String(fn.signature));
      }
      for (const table of ['rag_chunk_halfvec', 'rag_halfvec_state']) {
        for (const role of ['anon', 'authenticated']) {
          for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
            const r = await one(db, 'SELECT has_table_privilege($1, $2, $3) AS ok', [role, `public.${table}`, privilege]);
            assert.equal(r.ok, false, `${role} ${privilege} on ${table}`);
          }
          const refused = await errorOf(() => asRole(db, role, () => rows(db, `SELECT count(*) FROM public.${table}`)));
          assert.equal(refused?.code, '42501', `${role} read ${table}: ${refused?.message ?? 'accepted'}`);
        }
      }
      for (const role of ['anon', 'authenticated']) {
        for (const [name, sql, params] of KEYED_CALLS) {
          const refused = await errorOf(() => asRole(db, role, () => rows(db, sql, params(A.key))));
          assert.equal(refused?.code, '42501', `${role} executed ${name}: ${refused?.message ?? 'accepted'}`);
        }
        const removal = await errorOf(() => asRole(db, role, () => rows(db, 'SELECT * FROM public.rag_halfvec_removal_report()')));
        assert.equal(removal?.code, '42501', `${role} executed rag_halfvec_removal_report`);
      }
    });
  });
}
