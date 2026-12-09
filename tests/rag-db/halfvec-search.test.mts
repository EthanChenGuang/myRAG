import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { lcg } from '../helpers/neutral-lexical-corpus.ts';

// Phase 12 plan 12-04 (migration 1048, role M2): hybrid_search_chunks and rag_bm25_search_chunks take p_dense_storage (float4 | halfvec).
// Under halfvec, for a tenant whose copy is ready, the dense leg reads rag_chunk_halfvec (1047) under every float4 predicate plus the
// copy's own tenant key, and a lexical hit's similarity comes from the copy (owner decision Q2-A); a tenant that is not ready, or an
// invalid copy index, is refused with halfvec_not_ready (55000); any other value is invalid_dense_storage (22023). Each definition keeps
// the 15 s statement timeout of 1046. Neutral generated tokens, synthetic values and seeded unit vectors only.

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const LEGACY = 'openai-3-small-1536';
const HALF_PROFILE = 'bge-m3-1024';
const DIMS = 1536;
const TOKEN = 'whv';
const LANG_A = 'en';
const LANG_B = 'it';
const GROUP = 'g:00000000-0000-4000-8000-000000124801';
const OTHER_GROUP = 'g:00000000-0000-4000-8000-000000124802';
const OTHER_USER = '00000000-0000-4000-8000-0000000124b2';
const SIM_TOLERANCE = 0.002;

type Row = Record<string, unknown>;

interface Tenant {
  key: string;
  userId: string;
}

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

async function one(db: PGlite, sql: string, params: unknown[] = []): Promise<Row> {
  const result = await rows(db, sql, params);
  assert.ok(result[0], `no row: ${sql.slice(0, 80)}`);
  return result[0];
}

async function errorOf(db: PGlite, sql: string, params: unknown[] = []): Promise<{ code: string; message: string } | null> {
  try {
    await db.query(sql, params);
    return null;
  } catch (error) {
    const e = error as { code?: string; message?: string };
    return { code: String(e.code ?? ''), message: String(e.message ?? error) };
  }
}

/** A seeded pseudo-random unit vector (mulberry32), rounded to 6 decimals. */
function unitVector(seed: number, dims = DIMS): number[] {
  let state = seed >>> 0 || 1;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5;
  };
  const raw = Array.from({ length: dims }, next);
  const norm = Math.sqrt(raw.reduce((sum, x) => sum + x * x, 0));
  return raw.map((x) => Number((x / norm).toFixed(6)));
}

/** A unit vector leaning on the given seeds with falling weights, so the first ranks are far apart (no near-ties). */
function blend(seeds: number[]): number[] {
  const parts = seeds.map((s) => unitVector(s));
  const raw = Array.from({ length: DIMS }, (_, i) => parts.reduce((sum, v, k) => sum + v[i]! * (1 - k * 0.2), 0));
  const norm = Math.sqrt(raw.reduce((sum, x) => sum + x * x, 0));
  return raw.map((x) => Number((x / norm).toFixed(6)));
}

const vectorText = (v: number[]): string => JSON.stringify(v);

interface DocSpec {
  docType?: string;
  language?: string;
  source?: string;
  accessGroups?: string[];
  createdAt?: string;
}

interface ChunkSpec {
  docDate?: string | null;
  scopes?: string[];
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  identifiers?: string[] | null;
  language?: string;
}

const random = lcg(29);
const filler = (): string[] => Array.from({ length: 3 + Math.floor(random() * 5) }, () => `w${Math.floor(random() * 40)}`);
let vectorSeed = 1000;

async function insertDocument(db: PGlite, tenant: Tenant, doc: DocSpec, chunks: ChunkSpec[]): Promise<{ docId: string; chunkIds: string[]; seeds: number[] }> {
  const docId = crypto.randomUUID();
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version, created_at,
       access_groups)
     VALUES ($1, $2, 'neutral sample', '{}'::jsonb, $3::uuid, $4, $5, $6, 'ready', true, 1, $7::timestamptz, $8::text[])`,
    [docId, `halfvec-${docId.slice(0, 8)}.txt`, tenant.userId, doc.docType ?? 'general', doc.language ?? LANG_A, doc.source ?? 'chat_upload',
      doc.createdAt ?? '2024-01-10T00:00:00Z', doc.accessGroups ?? ['all']],
  );
  const chunkIds: string[] = [];
  const seeds: number[] = [];
  for (const [i, c] of chunks.entries()) {
    const id = crypto.randomUUID();
    const seed = ++vectorSeed;
    chunkIds.push(id);
    seeds.push(seed);
    const text = [TOKEN, ...filler()].join(' ');
    await db.query(
      `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, doc_date, scopes,
         effective_from, effective_to, identifiers_norm, chunking_profile_id, chunk_kind, status, is_current, provisional, embedding)
       VALUES ($1, $2, $3, '{}'::jsonb, $4, $3, $5, $6, $7::date, $8::text[], $9::date, $10::date, $11::text[], 'legacy', 'text', 'ready', true,
         false, $12::public.vector)`,
      [id, docId, text, i, c.language ?? doc.language ?? LANG_A, doc.docType ?? 'general', c.docDate ?? null, c.scopes ?? [],
        c.effectiveFrom ?? null, c.effectiveTo ?? null, c.identifiers ?? null, vectorText(unitVector(seed))],
    );
  }
  return { docId, chunkIds, seeds };
}

/** Lexical statistics for the tenant from its member chunks (the bm25-filter-parity form), so rag_bm25_search_chunks serves. */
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

const CASTS: Record<string, string> = {
  p_date_from: 'date',
  p_date_to: 'date',
  p_sources: 'text[]',
  p_document_ids: 'uuid[]',
  p_doc_types: 'text[]',
  p_languages: 'text[]',
  p_lexical_languages: 'text[]',
  p_include_undated: 'boolean',
  p_scopes: 'text[]',
  p_scopes_include_untagged: 'boolean',
  p_effective_on: 'date',
  p_version_scope: 'jsonb',
  p_identifiers_norm: 'text[]',
  p_access_keys: 'text[]',
  p_access_all: 'boolean',
  p_exact_scan_cutoff: 'integer',
  p_iterative_scan: 'text',
  p_dense_storage: 'text',
};

function namedArgs(args: Record<string, unknown>, offset: number): { sql: string; params: unknown[] } {
  const params: unknown[] = [];
  const parts: string[] = [];
  for (const [name, value] of Object.entries(args)) {
    const cast = CASTS[name];
    assert.ok(cast, `unknown parameter ${name}`);
    params.push(typeof value === 'object' && value !== null && !Array.isArray(value) ? JSON.stringify(value) : value);
    parts.push(`, ${name} => $${offset + params.length}::${cast}`);
  }
  return { sql: parts.join(''), params };
}

interface Hit {
  leg: string;
  rank: number;
  id: string;
  similarity: number | null;
  lexical: number | null;
  mode: string;
}

function toHit(r: Row): Hit {
  return {
    leg: String(r.leg),
    rank: Number(r.rank),
    id: String(r.chunk_id),
    similarity: r.similarity === null ? null : Number(r.similarity),
    lexical: r.lexical_score === null ? null : Number(r.lexical_score),
    mode: String(r.dense_mode),
  };
}

async function hybrid(
  db: PGlite,
  tenant: string,
  query: number[] | null,
  opts: { dense?: number; lexical?: number; profile?: string; queryText?: string } & Record<string, unknown>,
): Promise<Hit[]> {
  const { dense = 0, lexical = 0, profile = LEGACY, queryText, ...rest } = opts;
  const extra = namedArgs(rest, 5);
  return (
    await rows(
      db,
      `SELECT leg, rank, chunk_id::text AS chunk_id, similarity, lexical_score, dense_mode FROM public.hybrid_search_chunks(
         p_tenant_key => $1, p_profile_id => $2, p_query_embedding => $3::public.vector, p_lexical_tokens => ARRAY['${TOKEN}'],
         p_dense_limit => $4, p_lexical_limit => $5${extra.sql}) ORDER BY leg, rank`,
      [tenant, profile, queryText ?? (query ? vectorText(query) : null), dense, lexical, ...extra.params],
    )
  ).map(toHit);
}

async function bm25(db: PGlite, tenant: string, query: number[] | null, args: Record<string, unknown> = {}): Promise<Hit[]> {
  const extra = namedArgs(args, 3);
  return (
    await rows(
      db,
      `SELECT leg, rank, chunk_id::text AS chunk_id, similarity, lexical_score, dense_mode FROM public.rag_bm25_search_chunks(
         p_tenant_key => $1, p_profile_id => $2, p_query_embedding => $3::public.vector, p_lexical_tokens => ARRAY['${TOKEN}'],
         p_lexical_limit => 200, p_candidate_limit => 0${extra.sql}) ORDER BY rank`,
      [tenant, LEGACY, query ? vectorText(query) : null, ...extra.params],
    )
  ).map(toHit);
}

async function withSetting<T>(db: PGlite, settings: Record<string, string>, run: () => Promise<T>): Promise<T> {
  for (const [k, v] of Object.entries(settings)) await db.query('SELECT set_config($1, $2, false)', [k, v]);
  try {
    return await run();
  } finally {
    for (const k of Object.keys(settings)) await db.exec(`RESET ${k}`);
  }
}

const sortedIds = (hits: Hit[]): string[] => hits.map((h) => h.id).sort();

/** Each lexical hit under halfvec has a non-null similarity within the tolerance of its float4 similarity; ids and lexical scores equal. */
function assertLexicalSimilarity(half: Hit[], full: Hit[], label: string): void {
  assert.ok(full.length > 0, `${label}: some lexical hits`);
  assert.deepEqual(half.map((h) => [h.id, h.rank, h.lexical]), full.map((h) => [h.id, h.rank, h.lexical]), `${label}: same lexical rows`);
  half.forEach((h, i) => {
    const f = full[i]!;
    assert.ok(f.similarity !== null, `${label}: float4 similarity present`);
    assert.ok(h.similarity !== null, `${label}: halfvec similarity present for ${h.id}`);
    assert.ok(Math.abs(h.similarity - f.similarity) <= SIM_TOLERANCE, `${label}: similarity ${h.similarity} vs ${f.similarity}`);
  });
}

async function setState(db: PGlite, tenant: string, status: string | null): Promise<void> {
  if (status === null) {
    await db.query('DELETE FROM public.rag_halfvec_state WHERE tenant_key = $1', [tenant]);
    return;
  }
  await db.query(
    `INSERT INTO public.rag_halfvec_state (tenant_key, status) VALUES ($1, $2)
     ON CONFLICT (tenant_key) DO UPDATE SET status = EXCLUDED.status`,
    [tenant, status],
  );
}

for (const mode of MODES) {
  const tenant: Tenant = { key: mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default', userId: FIXTURE_USER_ID };
  const other: Tenant | null = mode === 'multi-tenant' ? { key: `u:${OTHER_USER}`, userId: OTHER_USER } : null;

  describe(`1048 halfvec search (${mode})`, () => {
    let db: PGlite;
    const ids: Record<string, string[]> = {};
    const seeds: Record<string, number[]> = {};
    const allDocs: string[] = [];
    let otherIds: string[] = [];
    let generalDocs: string[] = [];
    let cases: Array<{ name: string; args: Record<string, unknown>; min?: number; exact?: number }> = [];

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      if (mode === 'single-tenant') {
        await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'fixture-user@example.invalid') ON CONFLICT DO NOTHING", [FIXTURE_USER_ID]);
      }
      if (other) await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'halfvec-other@example.invalid') ON CONFLICT DO NOTHING", [OTHER_USER]);
      if ((await one(db, "SELECT to_regprocedure('public.rag_halfvec_enable(text)') IS NOT NULL AS ok")).ok === true) {
        await rows(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [tenant.key]);
        if (other) await rows(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [other.key]);
      }

      const add = async (label: string, doc: DocSpec, chunks: ChunkSpec[]): Promise<string> => {
        const r = await insertDocument(db, tenant, doc, chunks);
        ids[label] = r.chunkIds;
        seeds[label] = r.seeds;
        allDocs.push(r.docId);
        return r.docId;
      };
      generalDocs = [];
      for (let d = 0; d < 6; d += 1) {
        generalDocs.push(
          await add(`general-${d}`, { source: d % 2 === 0 ? 'chat_upload' : 'nango' }, [
            { docDate: `2024-0${d + 1}-15`, scopes: d % 3 === 0 ? ['region:north'] : d % 3 === 1 ? ['region:south'] : [] },
            { docDate: null, effectiveFrom: d % 2 === 0 ? '2024-01-01' : '2024-06-01', effectiveTo: d % 2 === 0 ? '2024-04-30' : null },
            { docDate: `2024-0${d + 1}-20`, identifiers: d < 2 ? ['id-a'] : null },
          ]),
        );
      }
      for (let d = 0; d < 2; d += 1) await add(`lang-b-${d}`, { language: LANG_B }, [{}, { language: 'und' }]);
      await add('contract', { docType: 'contract_legal' }, [{}, {}]);
      await add('restricted', { accessGroups: [GROUP] }, [{}, {}]);
      // The restricted document's chunks take its label through the 0921 trigger; set them directly as well, so the fixture does not
      // depend on that trigger.
      await db.query('UPDATE public.document_chunks SET access_groups = $1::text[] WHERE id = ANY($2::uuid[])', [[GROUP], ids.restricted]);

      if (other) {
        // Another tenant whose vectors equal some of this tenant's: they must never come back to this tenant.
        const r = await insertDocument(db, other, {}, [{}, {}, {}]);
        otherIds = r.chunkIds;
        for (const [i, id] of otherIds.entries()) {
          await db.query('UPDATE public.document_chunks SET embedding = $1::public.vector WHERE id = $2', [vectorText(unitVector(seeds['general-0']![i]!)), id]);
        }
        await rebuildStats(db, other.key);
      }
      await rebuildStats(db, tenant.key);
      if ((await one(db, "SELECT to_regclass('public.rag_halfvec_state') IS NOT NULL AS ok")).ok === true) await setState(db, tenant.key, 'ready');

      cases = [
        { name: 'no filter', args: {}, min: 20 },
        { name: 'date range', args: { p_date_from: '2024-02-01', p_date_to: '2024-05-31' }, min: 4 },
        { name: 'date range with undated', args: { p_date_from: '2024-02-01', p_date_to: '2024-05-31', p_include_undated: true }, min: 10 },
        { name: 'one source', args: { p_sources: ['nango'] }, min: 6 },
        { name: 'empty source list', args: { p_sources: [] }, exact: 0 },
        { name: 'document ids', args: { p_document_ids: generalDocs.slice(0, 2) }, exact: 6 },
        { name: 'doc type', args: { p_doc_types: ['contract_legal'] }, exact: 2 },
        { name: 'languages', args: { p_languages: [LANG_B] }, exact: 4 },
        { name: 'one scope', args: { p_scopes: ['region:north'] }, exact: 2 },
        { name: 'one scope with untagged', args: { p_scopes: ['region:north'], p_scopes_include_untagged: true }, min: 10 },
        { name: 'effective on a date', args: { p_effective_on: '2024-03-01' }, min: 10 },
        { name: 'version scope current', args: { p_version_scope: { mode: 'current' } }, min: 20 },
        { name: 'identifiers', args: { p_identifiers_norm: ['id-a'] }, exact: 6 },
        { name: 'access keys, everyone only', args: { p_access_keys: ['all'] }, min: 20 },
        { name: 'access keys, the group', args: { p_access_keys: [GROUP] }, exact: 2 },
        { name: 'access keys, another group', args: { p_access_keys: [OTHER_GROUP] }, exact: 0 },
        { name: 'access keys, admin', args: { p_access_keys: ['all'], p_access_all: true }, min: 22 },
        { name: 'exact scan', args: { p_exact_scan_cutoff: 1000 }, min: 20 },
        { name: 'iterative scan', args: { p_iterative_scan: 'relaxed_order' }, min: 20 },
      ];
    });

    after(async () => {
      await db?.close();
    });

    // ---- Task 1: tracer ------------------------------------------------------------------------------------------------------------

    test(`both functions end with p_dense_storage text [${mode}]`, async () => {
      for (const name of ['hybrid_search_chunks', 'rag_bm25_search_chunks']) {
        const r = await rows(db, 'SELECT pg_get_function_identity_arguments(p.oid) AS a FROM pg_proc p WHERE p.proname = $1', [name]);
        assert.equal(r.length, 1, `${name}: one overload`);
        assert.match(String(r[0]!.a), /, p_dense_storage text$/, name);
      }
    });

    test(`a ready tenant's dense query is answered from the copy with the float4 ranking [${mode}]`, async () => {
      const query = blend([seeds['general-0']![0]!, seeds['general-1']![1]!, seeds['contract']![0]!, seeds['lang-b-0']![1]!]);
      const full = await hybrid(db, tenant.key, query, { dense: 10 });
      const half = await hybrid(db, tenant.key, query, { dense: 10, p_dense_storage: 'halfvec' });
      assert.equal(full.length, 10);
      assert.deepEqual(half.map((h) => h.id).slice(0, 4), full.map((h) => h.id).slice(0, 4), 'top ranks');
      assert.deepEqual(half.map((h) => h.id).slice(0, 4), [ids['general-0']![0], ids['general-1']![1], ids['contract']![0], ids['lang-b-0']![1]]);
      assert.deepEqual(sortedIds(half), sortedIds(full));
      assert.deepEqual(half.map((h) => h.mode), full.map((h) => h.mode));
      assert.ok(half.every((h) => h.mode === 'ann'));
      half.forEach((h) => {
        const f = full.find((x) => x.id === h.id)!;
        assert.ok(Math.abs(h.similarity! - f.similarity!) <= SIM_TOLERANCE);
      });
      const exact = await hybrid(db, tenant.key, query, { dense: 10, p_dense_storage: 'halfvec', p_exact_scan_cutoff: 1000 });
      assert.ok(exact.every((h) => h.mode === 'exact'));
      assert.deepEqual(exact.map((h) => h.id).slice(0, 4), full.map((h) => h.id).slice(0, 4));
    });

    test(`the copy is what halfvec reads: overwriting one copy row moves only the halfvec similarity [${mode}]`, async () => {
      const target = ids['general-2']![0]!;
      const query = unitVector(seeds['general-2']![0]!);
      const before = await hybrid(db, tenant.key, query, { dense: 5, p_dense_storage: 'halfvec' });
      assert.equal(before[0]?.id, target);
      assert.ok(before[0]!.similarity! > 0.99);
      await db.query('UPDATE public.rag_chunk_halfvec SET embedding = $1::public.halfvec(1536) WHERE chunk_id = $2', [vectorText(unitVector(987654)), target]);
      try {
        const half = (await hybrid(db, tenant.key, query, { dense: 30, p_dense_storage: 'halfvec' })).find((h) => h.id === target);
        const full = (await hybrid(db, tenant.key, query, { dense: 30 })).find((h) => h.id === target);
        assert.ok(full && full.similarity! > 0.99, 'float4 unchanged');
        assert.ok(!half || half.similarity! < 0.5, `halfvec similarity moved (${half?.similarity})`);
        const lexHalf = (await hybrid(db, tenant.key, query, { lexical: 50, p_dense_storage: 'halfvec' })).find((h) => h.id === target);
        const lexFull = (await hybrid(db, tenant.key, query, { lexical: 50 })).find((h) => h.id === target);
        assert.ok(lexFull && lexFull.similarity! > 0.99 && lexHalf && lexHalf.similarity! < 0.5, 'lexical-hit similarity comes from the copy');
      } finally {
        await db.query('UPDATE public.rag_chunk_halfvec h SET embedding = c.embedding::public.halfvec(1536) FROM public.document_chunks c WHERE c.id = h.chunk_id AND h.chunk_id = $1', [target]);
      }
    });

    test(`the copy branch does not require the float4 value (no c.embedding IS NOT NULL) [${mode}]`, async () => {
      const target = ids['general-3']![1]!;
      const original = String((await one(db, 'SELECT embedding::text AS e FROM public.document_chunks WHERE id = $1', [target])).e);
      await db.exec('ALTER TABLE public.document_chunks DISABLE TRIGGER rag_chunk_halfvec_sync');
      await db.query('UPDATE public.document_chunks SET embedding = NULL WHERE id = $1', [target]);
      await db.exec('ALTER TABLE public.document_chunks ENABLE TRIGGER rag_chunk_halfvec_sync');
      try {
        const query = unitVector(seeds['general-3']![1]!);
        assert.equal((await hybrid(db, tenant.key, query, { dense: 5, p_dense_storage: 'halfvec' }))[0]?.id, target);
        assert.ok(!(await hybrid(db, tenant.key, query, { dense: 30 })).some((h) => h.id === target), 'float4 leg skips the NULL row');
      } finally {
        await db.exec('ALTER TABLE public.document_chunks DISABLE TRIGGER rag_chunk_halfvec_sync');
        await db.query('UPDATE public.document_chunks SET embedding = $1::public.vector WHERE id = $2', [original, target]);
        await db.exec('ALTER TABLE public.document_chunks ENABLE TRIGGER rag_chunk_halfvec_sync');
      }
    });

    // ---- Task 2: refusals, filters, access, lexical-hit similarity, BM25 ----------------------------------------------------------

    test(`a tenant that is not ready, or an invalid copy index, is refused with halfvec_not_ready (55000) by both functions [${mode}]`, async () => {
      const query = unitVector(seeds['general-0']![0]!);
      const calls = [
        () => errorOf(db, `SELECT * FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => $3::public.vector,
            p_lexical_tokens => ARRAY['${TOKEN}'], p_dense_limit => 5, p_lexical_limit => 5, p_dense_storage => 'halfvec')`, [tenant.key, LEGACY, vectorText(query)]),
        () => errorOf(db, `SELECT * FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => $3::public.vector,
            p_lexical_tokens => ARRAY['${TOKEN}'], p_dense_limit => 0, p_lexical_limit => 5, p_dense_storage => 'halfvec')`, [tenant.key, LEGACY, vectorText(query)]),
        () => errorOf(db, `SELECT * FROM public.rag_bm25_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => $3::public.vector,
            p_lexical_tokens => ARRAY['${TOKEN}'], p_lexical_limit => 5, p_dense_storage => 'halfvec')`, [tenant.key, LEGACY, vectorText(query)]),
      ];
      try {
        for (const status of ['converting', 'disabled', null]) {
          await setState(db, tenant.key, status);
          for (const call of calls) {
            const e = await call();
            assert.equal(e?.code, '55000', `${status}: ${e?.message}`);
            assert.match(e!.message, /halfvec_not_ready/);
          }
        }
        await setState(db, tenant.key, 'ready');
        await db.exec("UPDATE pg_catalog.pg_index SET indisvalid = false WHERE indexrelid = 'public.rag_chunk_halfvec_hnsw'::regclass");
        try {
          for (const call of calls) assert.equal((await call())?.code, '55000');
        } finally {
          await db.exec("UPDATE pg_catalog.pg_index SET indisvalid = true WHERE indexrelid = 'public.rag_chunk_halfvec_hnsw'::regclass");
        }
        for (const call of calls) assert.equal(await call(), null, 'ready again');
      } finally {
        await setState(db, tenant.key, 'ready');
      }
    });

    test(`without a query vector halfvec reads no copy and refuses nothing [${mode}]`, async () => {
      await setState(db, tenant.key, 'converting');
      try {
        const half = await hybrid(db, tenant.key, null, { lexical: 50, p_dense_storage: 'halfvec' });
        const full = await hybrid(db, tenant.key, null, { lexical: 50 });
        assert.deepEqual(half, full);
        assert.deepEqual(await bm25(db, tenant.key, null, { p_dense_storage: 'halfvec' }), await bm25(db, tenant.key, null));
      } finally {
        await setState(db, tenant.key, 'ready');
      }
    });

    test(`a value other than float4 or halfvec is invalid_dense_storage (22023) for both functions [${mode}]`, async () => {
      const query = vectorText(unitVector(seeds['general-0']![0]!));
      for (const value of ['HALFVEC', 'half', '', null]) {
        const h = await errorOf(db, `SELECT * FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => $3::public.vector,
            p_lexical_tokens => ARRAY['${TOKEN}'], p_dense_limit => 5, p_lexical_limit => 5, p_dense_storage => $4::text)`, [tenant.key, LEGACY, query, value]);
        const b = await errorOf(db, `SELECT * FROM public.rag_bm25_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => $3::public.vector,
            p_lexical_tokens => ARRAY['${TOKEN}'], p_lexical_limit => 5, p_dense_storage => $4::text)`, [tenant.key, LEGACY, query, value]);
        for (const e of [h, b]) {
          assert.equal(e?.code, '22023', `${String(value)}: ${e?.message}`);
          assert.match(e!.message, /invalid_dense_storage/);
        }
      }
    });

    test(`halfvec with a non-legacy profile is ignored: no refusal, the float4 rows [${mode}]`, async () => {
      await setState(db, tenant.key, null);
      try {
        const query = unitVector(77, 1024);
        const half = await hybrid(db, tenant.key, query, { dense: 5, lexical: 5, profile: HALF_PROFILE, p_dense_storage: 'halfvec' });
        const full = await hybrid(db, tenant.key, query, { dense: 5, lexical: 5, profile: HALF_PROFILE });
        assert.deepEqual(half, full);
        assert.ok(full.some((h) => h.leg === 'lexical'), 'lexical rows exist');
      } finally {
        await setState(db, tenant.key, 'ready');
      }
    });

    test(`every filter and access case: the halfvec dense leg returns the float4 id set [${mode}]`, async () => {
      const query = blend([seeds['general-4']![0]!, seeds['restricted']![0]!]);
      for (const c of cases) {
        const full = await hybrid(db, tenant.key, query, { dense: 200, ...c.args });
        const half = await hybrid(db, tenant.key, query, { dense: 200, ...c.args, p_dense_storage: 'halfvec' });
        if (c.exact !== undefined) assert.equal(full.length, c.exact, `${c.name}: float4 count`);
        if (c.min !== undefined) assert.ok(full.length >= c.min, `${c.name}: float4 returned ${full.length}`);
        assert.deepEqual(sortedIds(half), sortedIds(full), `${c.name}: id sets differ`);
        assert.deepEqual(half.map((h) => h.mode).sort(), full.map((h) => h.mode).sort(), `${c.name}: dense_mode`);
        assert.ok(!half.some((h) => otherIds.includes(h.id)), `${c.name}: another tenant's chunk`);
      }
    });

    test(`lexical hits under halfvec take their similarity from the copy (Q2-A), in both lexical branches of both functions [${mode}]`, async () => {
      const query = blend([seeds['general-5']![0]!, seeds['lang-b-1']![0]!]);
      const branches: Array<[string, Record<string, string>]> = [
        ['capped', {}],
        ['uncapped', { 'rag.lexical_candidate_limit': '0' }],
        ['gathered', { 'rag.lexical_gather_limit': '1000000' }],
      ];
      for (const [label, settings] of branches) {
        for (const args of [{}, { p_access_keys: ['all', GROUP] }, { p_doc_types: ['general'] }]) {
          const full = await withSetting(db, settings, () => hybrid(db, tenant.key, query, { lexical: 200, ...args }));
          const half = await withSetting(db, settings, () => hybrid(db, tenant.key, query, { lexical: 200, ...args, p_dense_storage: 'halfvec' }));
          assertLexicalSimilarity(half, full, `hybrid ${label} ${JSON.stringify(args)}`);
        }
      }
      const bm25Branches: Array<[string, Record<string, string>]> = [
        ['unbounded', {}],
        ['bounded', { 'rag.bm25_first_pass_limit': '100000' }],
        ['gathered', { 'rag.bm25_first_pass_limit': '100000', 'rag.lexical_gather_limit': '1000000' }],
      ];
      for (const [label, settings] of bm25Branches) {
        for (const args of [{}, { p_access_keys: ['all', GROUP] }, { p_doc_types: ['general'] }]) {
          const full = await withSetting(db, settings, () => bm25(db, tenant.key, query, args));
          const half = await withSetting(db, settings, () => bm25(db, tenant.key, query, { ...args, p_dense_storage: 'halfvec' }));
          assertLexicalSimilarity(half, full, `bm25 ${label} ${JSON.stringify(args)}`);
        }
      }
    });

    test(`rag_bm25_search_chunks declares p_dense_storage like hybrid_search_chunks [${mode}]`, async () => {
      const decl = async (name: string): Promise<string> => {
        const args = String((await one(db, 'SELECT pg_get_function_arguments(p.oid) AS a FROM pg_proc p WHERE p.proname = $1', [name])).a);
        const m = /p_dense_storage [^,]+$/.exec(args);
        assert.ok(m, `${name}: ${args.slice(-80)}`);
        return m[0];
      };
      assert.equal(await decl('hybrid_search_chunks'), "p_dense_storage text DEFAULT 'float4'::text");
      assert.equal(await decl('rag_bm25_search_chunks'), await decl('hybrid_search_chunks'));
    });

    test(`both definitions carry statement_timeout=15s, security invoker and the empty search path [${mode}]`, async () => {
      for (const name of ['hybrid_search_chunks', 'rag_bm25_search_chunks']) {
        const r = await one(db, 'SELECT p.proconfig, p.prosecdef, p.provolatile FROM pg_proc p WHERE p.proname = $1', [name]);
        const config = [...((r.proconfig as string[] | null) ?? [])].sort();
        assert.ok(config.includes('statement_timeout=15s'), `${name}: ${config.join(' ')}`);
        assert.ok(config.includes('search_path=""'), `${name}: ${config.join(' ')}`);
        assert.equal(r.prosecdef, false);
        assert.equal(r.provolatile, 'v');
      }
    });

    test(`client roles cannot execute either function; service_role can [${mode}]`, async () => {
      for (const name of ['hybrid_search_chunks', 'rag_bm25_search_chunks']) {
        const r = await one(
          db,
          `SELECT has_function_privilege('anon', p.oid, 'EXECUTE') AS anon, has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth,
                  has_function_privilege('service_role', p.oid, 'EXECUTE') AS svc FROM pg_proc p WHERE p.proname = $1`,
          [name],
        );
        assert.deepEqual(r, { anon: false, auth: false, svc: true }, name);
      }
    });

    test(`the copy branch never crosses tenants [${mode}]`, async (t) => {
      if (!other) {
        t.skip('single-tenant mode has one tenant');
        return;
      }
      const query = unitVector(seeds['general-0']![0]!);
      const half = await hybrid(db, tenant.key, query, { dense: 200, lexical: 200, p_dense_storage: 'halfvec' });
      assert.ok(!half.some((h) => otherIds.includes(h.id)), 'another tenant\'s chunk in the halfvec result');
      assert.equal(half.find((h) => h.leg === 'dense')?.id, ids['general-0']![0], 'own chunk with the same vector first');
      // The other tenant's copy exists, but its state is converting: refused for it, served for this tenant.
      const e = await errorOf(db, `SELECT * FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => $3::public.vector,
          p_lexical_tokens => ARRAY['${TOKEN}'], p_dense_limit => 5, p_lexical_limit => 0, p_dense_storage => 'halfvec')`, [other.key, LEGACY, vectorText(query)]);
      assert.equal(e?.code, '55000');
      // A copy row whose own tenant key differs from its chunk's is not read (h.tenant_key = $2).
      const target = ids['general-0']![0]!;
      await db.exec('ALTER TABLE public.rag_chunk_halfvec DISABLE TRIGGER USER');
      try {
        await db.query('UPDATE public.rag_chunk_halfvec SET tenant_key = $1 WHERE chunk_id = $2', [other.key, target]);
        const moved = await hybrid(db, tenant.key, query, { dense: 200, p_dense_storage: 'halfvec' });
        assert.ok(!moved.some((h) => h.id === target), 'a copy row with another tenant key was read');
      } finally {
        await db.query('UPDATE public.rag_chunk_halfvec SET tenant_key = $1 WHERE chunk_id = $2', [tenant.key, target]);
        await db.exec('ALTER TABLE public.rag_chunk_halfvec ENABLE TRIGGER USER');
      }
      assert.ok(allDocs.length > 0);
    });
  });
}
