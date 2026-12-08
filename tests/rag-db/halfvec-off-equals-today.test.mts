import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrationFiles, migrationFiles } from '../../eval/harness/migrations.mts';

// Phase 12 plan 12-04, rule G12-OFF-3: with p_dense_storage absent or float4, hybrid_search_chunks and rag_bm25_search_chunks of 1048
// answer exactly as the functions of the database before 1048 (the 1043 bodies with the 1044 lines and the 1046 timeout): every column of
// every row, in order, in both deployment modes. Two databases per mode are seeded identically (deterministic ids, seeded unit vectors,
// neutral generated tokens); the halfvec copy of 1047 is left disabled, as it is on every site today.

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const LEGACY = 'openai-3-small-1536';
const DIMS = 1536;
const TOKENS = ['woa', 'wob', 'woc'];
const GROUP = 'g:00000000-0000-4000-8000-000000124901';
const BASE_BEFORE = '1048';

type Row = Record<string, unknown>;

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

function stableUuid(label: string): string {
  const h = crypto.createHash('sha256').update(`halfvec-off:${label}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** The same documents and chunks in any database: ids, texts, vectors and labels are functions of the indexes only. */
async function seed(db: PGlite, userId: string): Promise<void> {
  for (let d = 0; d < 8; d += 1) {
    const docId = stableUuid(`doc-${d}`);
    await db.query(
      `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version, created_at,
         access_groups)
       VALUES ($1, $2, 'neutral sample', '{}'::jsonb, $3::uuid, $4, 'en', $5, 'ready', true, 1, $6::timestamptz, $7::text[])`,
      [docId, `off-${d}.txt`, userId, d === 6 ? 'contract_legal' : 'general', d % 2 === 0 ? 'chat_upload' : 'nango',
        `2024-0${(d % 6) + 1}-10T00:00:00Z`, d === 7 ? [GROUP] : ['all']],
    );
    for (let i = 0; i < 4; i += 1) {
      const n = d * 4 + i;
      const words = [TOKENS[n % 3]!, `w${(n * 7) % 13}`, `w${(n * 5) % 11}`, ...(n % 4 === 0 ? [TOKENS[(n + 1) % 3]!] : [])].join(' ');
      await db.query(
        `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, doc_date,
           chunking_profile_id, chunk_kind, status, is_current, provisional, embedding, access_groups)
         VALUES ($1, $2, $3, '{}'::jsonb, $4, $3, 'en', $5, $6::date, 'legacy', 'text', 'ready', true, false, $7::public.vector, $8::text[])`,
        [stableUuid(`chunk-${n}`), docId, words, i, d === 6 ? 'contract_legal' : 'general', i === 3 ? null : `2024-0${(d % 6) + 1}-1${i}`,
          vectorText(unitVector(5000 + n)), d === 7 ? [GROUP] : ['all']],
      );
    }
  }
}

async function rebuildStats(db: PGlite, tenant: string): Promise<void> {
  const member = `c.tenant_key = $1 AND c.is_current AND c.status IN ('ready', 'variant') AND c.lexical_tsv IS NOT NULL AND c.lexical_tsv <> ''::tsvector`;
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

async function prepare(mode: DeploymentMode, full: boolean): Promise<PGlite> {
  let db: PGlite;
  if (full) {
    db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
  } else {
    db = (await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false })).db;
    const files = migrationFiles(mode).filter((f) => path.basename(f).slice(0, 4) < BASE_BEFORE);
    assert.ok(files.some((f) => path.basename(f).startsWith('1047_')), 'base applies 1047');
    await applyMigrationFiles(db, files);
  }
  if (mode === 'single-tenant') {
    await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'fixture-user@example.invalid') ON CONFLICT DO NOTHING", [FIXTURE_USER_ID]);
  }
  await seed(db, FIXTURE_USER_ID);
  return db;
}

interface Call {
  name: string;
  fn: 'hybrid' | 'bm25';
  args: Record<string, unknown>;
  settings?: Record<string, string>;
}

const CASTS: Record<string, string> = {
  p_query_embedding: 'public.vector',
  p_lexical_tokens: 'text[]',
  p_dense_limit: 'integer',
  p_lexical_limit: 'integer',
  p_candidate_limit: 'integer',
  p_doc_types: 'text[]',
  p_sources: 'text[]',
  p_date_from: 'date',
  p_include_undated: 'boolean',
  p_access_keys: 'text[]',
  p_access_all: 'boolean',
  p_exact_scan_cutoff: 'integer',
  p_iterative_scan: 'text',
  p_dense_storage: 'text',
};

async function run(db: PGlite, tenant: string, call: Call, extra: Record<string, unknown> = {}): Promise<Row[]> {
  const args = { ...call.args, ...extra };
  const params: unknown[] = [tenant, LEGACY];
  const parts: string[] = [];
  for (const [name, value] of Object.entries(args)) {
    params.push(value);
    parts.push(`${name} => $${params.length}::${CASTS[name]}`);
  }
  const fn = call.fn === 'hybrid' ? 'hybrid_search_chunks' : 'rag_bm25_search_chunks';
  for (const [k, v] of Object.entries(call.settings ?? {})) await db.query('SELECT set_config($1, $2, false)', [k, v]);
  try {
    return (await db.query<Row>(`SELECT * FROM public.${fn}(p_tenant_key => $1, p_profile_id => $2, ${parts.join(', ')}) ORDER BY leg, rank`, params)).rows;
  } finally {
    for (const k of Object.keys(call.settings ?? {})) await db.exec(`RESET ${k}`);
  }
}

const QUERY = vectorText(unitVector(5003));

function calls(): Call[] {
  const dense = { p_query_embedding: QUERY, p_lexical_tokens: TOKENS, p_dense_limit: 10, p_lexical_limit: 0 };
  const lexical = { p_query_embedding: QUERY, p_lexical_tokens: TOKENS, p_dense_limit: 0, p_lexical_limit: 12 };
  const lexicalNoVector = { p_query_embedding: null, p_lexical_tokens: TOKENS, p_dense_limit: 0, p_lexical_limit: 12 };
  const both = { p_query_embedding: QUERY, p_lexical_tokens: TOKENS, p_dense_limit: 10, p_lexical_limit: 12 };
  const bm = { p_query_embedding: QUERY, p_lexical_tokens: TOKENS, p_lexical_limit: 12, p_candidate_limit: 500 };
  const access: Array<[string, Record<string, unknown>]> = [
    ['no keys', {}],
    ['keys all', { p_access_keys: ['all'] }],
    ['keys all and group', { p_access_keys: ['all', GROUP] }],
    ['admin', { p_access_keys: ['all'], p_access_all: true }],
  ];
  const out: Call[] = [];
  for (const [label, a] of access) {
    out.push({ name: `dense ${label}`, fn: 'hybrid', args: { ...dense, ...a } });
    out.push({ name: `lexical ${label}`, fn: 'hybrid', args: { ...lexical, ...a } });
    out.push({ name: `hybrid ${label}`, fn: 'hybrid', args: { ...both, ...a } });
    out.push({ name: `bm25 ${label}`, fn: 'bm25', args: { ...bm, ...a } });
  }
  out.push(
    { name: 'dense exact scan', fn: 'hybrid', args: { ...dense, p_exact_scan_cutoff: 1000 } },
    { name: 'dense iterative scan', fn: 'hybrid', args: { ...dense, p_iterative_scan: 'relaxed_order' } },
    { name: 'hybrid filters', fn: 'hybrid', args: { ...both, p_doc_types: ['general'], p_sources: ['nango'], p_date_from: '2024-02-01', p_include_undated: true } },
    { name: 'lexical without a vector', fn: 'hybrid', args: lexicalNoVector },
    { name: 'lexical uncapped', fn: 'hybrid', args: lexical, settings: { 'rag.lexical_candidate_limit': '0' } },
    { name: 'lexical gathered, complete', fn: 'hybrid', args: lexical, settings: { 'rag.lexical_gather_limit': '1000000' } },
    { name: 'lexical gathered, cut', fn: 'hybrid', args: { ...lexical, p_lexical_limit: 2 }, settings: { 'rag.lexical_candidate_limit': '2', 'rag.lexical_gather_limit': '3' } },
    { name: 'bm25 bounded', fn: 'bm25', args: bm, settings: { 'rag.bm25_first_pass_limit': '100000' } },
    { name: 'bm25 gathered', fn: 'bm25', args: bm, settings: { 'rag.bm25_first_pass_limit': '100000', 'rag.lexical_gather_limit': '1000000' } },
    { name: 'bm25 without a vector', fn: 'bm25', args: { ...bm, p_query_embedding: null } },
  );
  return out;
}

for (const mode of MODES) {
  const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';

  describe(`1048 off equals today (${mode})`, () => {
    let base: PGlite;
    let full: PGlite;

    before(async () => {
      [base, full] = await Promise.all([prepare(mode, false), prepare(mode, true)]);
      await rebuildStats(base, tenant);
      await rebuildStats(full, tenant);
    });

    after(async () => {
      await base?.close();
      await full?.close();
    });

    test(`the base database has the functions before 1048 and the full one has p_dense_storage [${mode}]`, async () => {
      const args = async (db: PGlite): Promise<string> =>
        String((await db.query<Row>("SELECT pg_get_function_identity_arguments(oid) AS a FROM pg_proc WHERE proname = 'hybrid_search_chunks'")).rows[0]!.a);
      assert.doesNotMatch(await args(base), /p_dense_storage/);
      assert.match(await args(full), /p_dense_storage text$/);
    });

    test(`without p_dense_storage, and with float4, every call returns the base rows column for column [${mode}]`, async () => {
      for (const call of calls()) {
        const expected = await run(base, tenant, call);
        assert.ok(expected.length > 0, `${call.name}: some rows`);
        assert.deepEqual(await run(full, tenant, call), expected, `${call.name}: argument absent`);
        assert.deepEqual(await run(full, tenant, call, { p_dense_storage: 'float4' }), expected, `${call.name}: float4`);
      }
    });

    test(`dense rows carry the float4 similarity and lexical rows a similarity when a vector is given [${mode}]`, async () => {
      const r = await run(full, tenant, calls().find((c) => c.name === 'hybrid no keys')!);
      assert.ok(r.some((x) => x.leg === 'dense') && r.some((x) => x.leg === 'lexical'));
      assert.ok(r.every((x) => x.similarity !== null));
    });
  });
}
