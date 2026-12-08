/**
 * Retrieval capacity test (quick task retrieval-capacity): does retrieval get slower as the knowledge base grows?
 *
 * Local only, no network, no paid call, no live database. It builds an on-disk PGlite database (the engine tests/rag-db uses, with
 * pgvector 0.8.x) from the multi-tenant setup file and every migration, fills it with synthetic chunks shaped like the medical table
 * (live legacy rows, variant rows of six inactive chunking profiles, stale failed rows, a second tenant), and times the legs of today's
 * search functions (hybrid_search_chunks and rag_bm25_search_chunks, untouched).
 *
 *   node --import tsx scripts/rag/capacity-test.mts run --size 1x --live 35000 [--vectors no] [--variant-ratio 8.5] [--stale-ratio 2.2]
 *       [--other-tenant-ratio 0.3] [--hnsw-mem 1GB] [--repeats 3] [--legs dense_off,bm25,...] [--skip-explain]
 *   node --import tsx scripts/rag/capacity-test.mts report --sizes 1x,10x [--out <file.md>]
 *
 * Each run builds the database in memory, measures it and writes eval/out/capacity/<size>/measure.json (git-ignored); nothing persists. Text is generated from invented syllables only (no domain strings).
 * Absolute times depend on the host and on PGlite (single-process WASM Postgres, no parallel workers, 128 MB shared_buffers);
 * read the growth ratios between sizes, not the absolute numbers.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { btree_gin } from '@electric-sql/pglite/contrib/btree_gin';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { auto_explain } from '@electric-sql/pglite/contrib/auto_explain';
import { vector } from '@electric-sql/pglite-pgvector';
import { SUPABASE_GRANTS_SQL, SUPABASE_SHIM_SQL } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrations } from '../../eval/harness/migrations.mts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_ROOT = path.join(REPO_ROOT, 'eval/out/capacity');
const TARGET_USER = '00000000-0000-4000-8000-00000000ca01';
const OTHER_USER = '00000000-0000-4000-8000-00000000ca02';
const TARGET_TENANT = `u:${TARGET_USER}`;
const PROFILE = 'openai-3-small-1536';
const DIMS = 1536;
const VARIANT_PROFILES = ['cap-v1', 'cap-v2', 'cap-v3', 'cap-v4', 'cap-v5', 'cap-v6'];
const VOCAB = 30000;
const TOPICS = 256;
const NOISE = 1024;
const POOL = 75; // eval/config/retrieval-params.json candidate_pool_size
const BM25_CANDIDATES = Math.min(2000, Math.max(500, 5 * POOL)); // bm25CandidateLimit
const SEED = 20261206;

/** Medical-table shape (debug medical-lexical-latency): per live row about 8.5 variant rows and 2.2 stale rows; 34k of 45k live rows in the big tenant. */
const DEFAULTS = { livePerDoc: 30, variantRatio: 8.5, staleRatio: 2.2, otherTenantRatio: 0.3 };

type Args = Record<string, string>;

function parseArgs(argv: string[]): { cmd: string; args: Args } {
  const [cmd = '', ...rest] = argv;
  const args: Args = {};
  for (let i = 0; i < rest.length; i += 1) {
    const key = rest[i]!;
    if (!key.startsWith('--')) throw new Error(`[Capacity] unexpected argument ${key}`);
    const next = rest[i + 1];
    if (next === undefined || next.startsWith('--')) args[key.slice(2)] = 'true';
    else {
      args[key.slice(2)] = next;
      i += 1;
    }
  }
  return { cmd, args };
}

function num(args: Args, key: string, fallback: number): number {
  const raw = args[key];
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) throw new Error(`[Capacity] --${key} must be a non-negative number`);
  return value;
}

function sizeDir(size: string): string {
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(size)) throw new Error('[Capacity] --size must be a simple name such as 1x');
  return path.join(OUT_ROOT, size);
}

/**
 * In memory: an on-disk PGlite data directory (NODEFS) made the schema load and every batch far too slow to be usable (measured:
 * 10 documents in more than six minutes), so each size is built and measured in one process.
 */
async function open(): Promise<PGlite> {
  const db = new PGlite({ extensions: { vector, pg_trgm, btree_gin, auto_explain } });
  await db.waitReady;
  return db;
}

async function state(db: PGlite, key: string): Promise<Record<string, unknown> | null> {
  const exists = await db.query<{ ok: boolean }>("SELECT to_regclass('public.cap_state') IS NOT NULL AS ok");
  if (!exists.rows[0]?.ok) return null;
  const row = await db.query<{ value: Record<string, unknown> }>('SELECT value FROM public.cap_state WHERE key = $1', [key]);
  return row.rows[0]?.value ?? null;
}

async function setState(db: PGlite, key: string, value: Record<string, unknown>): Promise<void> {
  await db.query(
    'INSERT INTO public.cap_state (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
    [key, JSON.stringify(value)],
  );
}

// ---------------------------------------------------------------------------------------------------------------- build

/** Invented syllables per pseudo-language; overlapping sets so some tokens are shared across languages. */
const SYLLABLES: string[][] = [
  ['ka', 'lo', 'mi', 'ne', 'ru', 'ta', 'vo', 'zi', 'an', 'el', 'is', 'or'],
  ['da', 'le', 'mo', 'ni', 'pa', 're', 'so', 'tu', 'an', 'er', 'ig', 'ol'],
  ['ba', 'ce', 'fi', 'go', 'hu', 'ja', 'ke', 'ly', 'qa', 'wi', 'xo', 'yu'],
];

async function buildSchema(db: PGlite, plan: Record<string, unknown>): Promise<void> {
  const t0 = Date.now();
  await db.exec(SUPABASE_SHIM_SQL);
  await db.exec(SUPABASE_GRANTS_SQL);
  await db.exec(fs.readFileSync(path.join(REPO_ROOT, 'supabase/multi-tenant-setup.sql'), 'utf8'));
  await applyMigrations(db, 'multi-tenant');
  await db.exec('CREATE TABLE public.cap_state (key text PRIMARY KEY, value jsonb NOT NULL)');
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2), ($3, $4)', [
    TARGET_USER, 'capacity-a@example.invalid', OTHER_USER, 'capacity-b@example.invalid',
  ]);
  for (const id of VARIANT_PROFILES) {
    await db.query(
      `INSERT INTO public.chunking_profiles (id, doc_type, child_tokens, parent_mode, parent_tokens, status, preset)
       VALUES ($1, 'general', 256, 'none', NULL, 'building', 'custom')`,
      [id],
    );
  }
  // Deterministic generators: vocabulary arrays per pseudo-language, topic centroids and two noise tables (pre-scaled).
  await db.exec(`
    CREATE TABLE public.cap_vocab (lang int PRIMARY KEY, words text[] NOT NULL);
    CREATE TABLE public.cap_topic (i int PRIMARY KEY, v public.vector(${DIMS}) NOT NULL);
    CREATE TABLE public.cap_noise_a (i int PRIMARY KEY, v public.vector(${DIMS}) NOT NULL);
    CREATE TABLE public.cap_noise_b (i int PRIMARY KEY, v public.vector(${DIMS}) NOT NULL);
  `);
  for (let lang = 0; lang < SYLLABLES.length; lang += 1) {
    const syl = SYLLABLES[lang]!;
    const words: string[] = [];
    for (let rank = 1; rank <= VOCAB; rank += 1) {
      let r = rank;
      let w = '';
      while (r > 0) {
        w += syl[r % syl.length];
        r = Math.floor(r / syl.length);
      }
      words.push(w.length < 3 ? `${w}${syl[lang]}` : w);
    }
    await db.query('INSERT INTO public.cap_vocab (lang, words) VALUES ($1, $2)', [lang, words]);
  }
  await db.exec(`
    SELECT setseed(${(SEED % 1000) / 1000});
    INSERT INTO public.cap_topic SELECT i, (SELECT array_agg((random() - 0.5)::real) FROM generate_series(1, ${DIMS}) WHERE i >= 0)::public.vector
      FROM generate_series(0, ${TOPICS - 1}) i;
    INSERT INTO public.cap_noise_a SELECT i, (SELECT array_agg(((random() - 0.5) * 0.7)::real) FROM generate_series(1, ${DIMS}) WHERE i >= 0)::public.vector
      FROM generate_series(0, ${NOISE - 1}) i;
    INSERT INTO public.cap_noise_b SELECT i, (SELECT array_agg(((random() - 0.5) * 0.12)::real) FROM generate_series(1, ${DIMS}) WHERE i >= 0)::public.vector
      FROM generate_series(0, ${NOISE - 1}) i;
  `);
  await setState(db, 'plan', plan);
  await setState(db, 'progress', { docs: 0, schema_ms: Date.now() - t0 });
}

/** Deterministic PRNG (mulberry32). */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let vocabCache: Map<number, string[]> | null = null;
async function vocabulary(db: PGlite): Promise<Map<number, string[]>> {
  if (!vocabCache) {
    const rows = await db.query<{ lang: number; words: string[] }>('SELECT lang, words FROM public.cap_vocab');
    vocabCache = new Map(rows.rows.map((r) => [r.lang, r.words]));
  }
  return vocabCache;
}

/**
 * 120-239 tokens: 85% drawn log-uniformly over the vocabulary ranks (P(rank) about 1/rank, a Zipf-like head of common words), 15% from a
 * 40-word band tied to the document's topic. Pseudo-language by document: 60% / 30% / 10%.
 */
function chunkText(vocab: Map<number, string[]>, g: number, i: number, salt: number): string {
  const words = vocab.get(g % 10 < 6 ? 0 : g % 10 < 9 ? 1 : 2)!;
  const rnd = prng(SEED ^ Math.imul(g + 1, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35));
  const topic = Number((BigInt(g) * 2654435761n) % BigInt(TOPICS));
  const n = 120 + ((g * 13 + i * 7 + salt) % 120);
  const out: string[] = [];
  for (let k = 0; k < n; k += 1) {
    if (rnd() < 0.15) out.push(words[(topic * 97 + Math.floor(rnd() * 40)) % VOCAB]!);
    else out.push(words[Math.min(VOCAB, Math.floor(Math.exp(rnd() * Math.log(VOCAB)))) - 1]!);
  }
  return out.join(' ');
}

/** One document batch [from, to): documents rows, then live, variant and stale chunk rows (SQL-side generation, seeded per batch). */
async function loadBatch(db: PGlite, plan: Record<string, number>, from: number, to: number, targetDocs: number): Promise<void> {
  const { livePerDoc, variantRatio, staleRatio } = plan as Record<string, number>;
  const variantPerProfile = Math.max(0, Math.round((livePerDoc * variantRatio) / VARIANT_PROFILES.length));
  const stalePerDoc = Math.max(0, Math.round(livePerDoc * staleRatio));
  // Documents: the first targetDocs belong to the measured tenant, the rest to the second tenant. Language mix 60/30/10.
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version)
     SELECT ('00000000-0000-4000-9000-' || lpad(g::text, 12, '0'))::uuid, 'cap-' || g || '.txt', 'synthetic', '{}'::jsonb,
       CASE WHEN g < $3 THEN $4::uuid ELSE $5::uuid END, 'general', CASE WHEN g % 10 < 6 THEN 'en' WHEN g % 10 < 9 THEN 'it' ELSE 'zh' END,
       'chat_upload', 'ready', true, 1
     FROM generate_series($1::int, $2::int - 1) AS g`,
    [from, to, targetDocs, TARGET_USER, OTHER_USER],
  );
  const vocab = await vocabulary(db);
  // Text is generated here, not in SQL: subscripting a 30,000-element text[] in SQL detoasts it on every access (about 50 ms per row).
  const rows = (profile: string, perDoc: number, status: string, current: boolean, withVector: boolean, salt: number) => {
    if (perDoc <= 0) return Promise.resolve();
    const gs: number[] = [];
    const is: number[] = [];
    const texts: string[] = [];
    for (let g = from; g < to; g += 1) {
      for (let i = 0; i < perDoc; i += 1) {
        gs.push(g);
        is.push(i);
        texts.push(chunkText(vocab, g, i, salt));
      }
    }
    return db.query(
      `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type,
         chunking_profile_id, chunk_kind, status, is_current, provisional, embedding)
       SELECT gen_random_uuid(), ('00000000-0000-4000-9000-' || lpad(p.g::text, 12, '0'))::uuid, p.txt, '{}'::jsonb, p.i, p.txt,
         CASE WHEN p.g % 10 < 6 THEN 'en' WHEN p.g % 10 < 9 THEN 'it' ELSE 'zh' END, 'general', $4, 'text', $5, $6, false,
         CASE WHEN $7 THEN public.l2_normalize(tp.v + na.v + nb.v) END
       FROM unnest($1::int[], $2::int[], $3::text[]) AS p(g, i, txt)
       JOIN public.cap_topic tp ON tp.i = (p.g::bigint * 2654435761 % ${TOPICS})::int
       JOIN public.cap_noise_a na ON na.i = ((p.g * 31 + p.i) % ${NOISE})::int
       JOIN public.cap_noise_b nb ON nb.i = ((p.g * 7 + p.i * 13 + $8) % ${NOISE})::int`,
      [gs, is, texts, profile, status, current, withVector, salt],
    );
  };
  const vec = plan.vectors === 1;
  await rows('legacy', livePerDoc, 'ready', true, vec, 0);
  for (let k = 0; k < VARIANT_PROFILES.length; k += 1) await rows(VARIANT_PROFILES[k]!, variantPerProfile, 'ready', true, vec, k + 1);
  await rows('legacy', stalePerDoc, 'failed', false, false, 9);
}

/**
 * Builds one size in memory. The HNSW and GIN indexes are dropped before the load and built once at the end: inserting a 1536-dim
 * vector into an existing HNSW index cost about 100 ms per row in PGlite (500 ms per 1,000 rows without it). Every trigger stays on.
 */
async function build(db: PGlite, args: Args): Promise<Record<string, number>> {
  const live = num(args, 'live', 0);
  if (live <= 0) throw new Error('[Capacity] run needs --live');
  const batchDocs = num(args, 'batch-docs', 100);
  const livePerDoc = num(args, 'live-per-doc', DEFAULTS.livePerDoc);
  const otherTenantRatio = num(args, 'other-tenant-ratio', DEFAULTS.otherTenantRatio);
  const targetDocs = Math.ceil(live / livePerDoc);
  const plan: Record<string, number> = {
    live,
    livePerDoc,
    variantRatio: num(args, 'variant-ratio', DEFAULTS.variantRatio),
    staleRatio: num(args, 'stale-ratio', DEFAULTS.staleRatio),
    otherTenantRatio,
    targetDocs,
    totalDocs: targetDocs + Math.round(targetDocs * otherTenantRatio),
    vectors: args.vectors === 'no' ? 0 : 1,
  };
  const timings: Record<string, number> = {};
  let t = Date.now();
  console.log('[Capacity] schema and migrations', plan);
  await buildSchema(db, plan);
  timings.schema_ms = Date.now() - t;
  await db.exec('DROP INDEX IF EXISTS public.idx_document_chunks_embedding; DROP INDEX IF EXISTS public.idx_document_chunks_lexical_tsv;');
  t = Date.now();
  for (let docs = 0; docs < plan.totalDocs; docs += batchDocs) {
    const to = Math.min(plan.totalDocs, docs + batchDocs);
    await db.exec('BEGIN');
    await loadBatch(db, plan, docs, to, plan.targetDocs);
    await db.exec('COMMIT');
    if (Math.floor(to / batchDocs) % 10 === 0 || to === plan.totalDocs) {
      console.log(`[Capacity] docs ${to}/${plan.totalDocs} (${Math.round((Date.now() - t) / 1000)} s)`);
    }
  }
  timings.load_ms = Date.now() - t;
  t = Date.now();
  await db.exec("SET maintenance_work_mem = '1GB'; CREATE INDEX idx_document_chunks_lexical_tsv ON public.document_chunks USING gin (lexical_tsv);");
  timings.gin_ms = Date.now() - t;
  if (plan.vectors) {
    t = Date.now();
    // The setup file's definition (pgvector defaults m = 16, ef_construction = 64).
    // --hnsw-mem lowers maintenance_work_mem for the build when the whole database and the graph do not fit in RAM together.
    const mem = args['hnsw-mem'] ?? '1GB';
    if (!/^[0-9]+(MB|GB)$/.test(mem)) throw new Error('[Capacity] --hnsw-mem must look like 512MB or 1GB');
    await db.exec(`SET maintenance_work_mem = '${mem}'`);
    await db.exec('CREATE INDEX idx_document_chunks_embedding ON public.document_chunks USING hnsw (embedding public.vector_cosine_ops)');
    timings.hnsw_ms = Date.now() - t;
    console.log(`[Capacity] HNSW built in ${Math.round(timings.hnsw_ms / 1000)} s`);
  }
  t = Date.now();
  await db.query('SELECT public.rag_lexstats_enable($1)', [TARGET_TENANT]);
  await db.query('SELECT public.rag_lexstats_rebuild($1)', [TARGET_TENANT]);
  timings.lexstats_ms = Date.now() - t;
  t = Date.now();
  await db.exec('VACUUM ANALYZE public.document_chunks');
  await db.exec('VACUUM ANALYZE public.documents');
  await db.exec('ANALYZE');
  timings.vacuum_ms = Date.now() - t;
  const counts = await db.query<Record<string, string>>(
    `SELECT count(*) FILTER (WHERE tenant_key = $1 AND is_current AND status = 'ready' AND chunking_profile_id = 'legacy')::text AS live,
            count(*) FILTER (WHERE tenant_key = $1 AND is_current AND chunking_profile_id <> 'legacy')::text AS variant,
            count(*) FILTER (WHERE tenant_key = $1 AND NOT is_current)::text AS stale,
            count(*) FILTER (WHERE tenant_key <> $1)::text AS other_tenant,
            count(*)::text AS total,
            count(*) FILTER (WHERE embedding IS NOT NULL)::text AS with_vector,
            pg_size_pretty(pg_total_relation_size('public.document_chunks')) AS table_size,
            pg_size_pretty(coalesce(pg_relation_size(to_regclass('public.idx_document_chunks_embedding')), 0)) AS hnsw_size,
            pg_size_pretty(pg_relation_size('public.idx_document_chunks_lexical_tsv')) AS gin_size
     FROM public.document_chunks`,
    [TARGET_TENANT],
  );
  await setState(db, 'counts', { ...counts.rows[0]!, ...plan, ...timings });
  console.log('[Capacity] built', counts.rows[0], timings);
  return plan;
}

// -------------------------------------------------------------------------------------------------------------- measure

interface Question {
  id: string;
  kind: 'short' | 'long';
  tokens: string[];
  topic: number;
}

/** Fixed question set: 8 short (5 tokens) and 8 long (14 tokens) per run, common-word heavy (ranks 1-200), a few mid-rank tokens. */
function questionSet(vocab: Map<number, string[]>): Question[] {
  let s = SEED;
  const rnd = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  const out: Question[] = [];
  for (const kind of ['short', 'long'] as const) {
    for (let q = 0; q < 8; q += 1) {
      const lang = q % 4 === 3 ? 1 : q % 8 === 7 ? 2 : 0;
      const words = vocab.get(lang)!;
      const n = kind === 'short' ? 5 : 14;
      const tokens: string[] = [];
      while (tokens.length < n) {
        const rank = rnd() < 0.75 ? 1 + Math.floor(rnd() * 200) : 200 + Math.floor(rnd() * 5000);
        const w = words[rank - 1]!;
        if (!tokens.includes(w)) tokens.push(w);
      }
      out.push({ id: `${kind}-${q}`, kind, tokens, topic: Math.floor(rnd() * TOPICS) });
    }
  }
  return out;
}

/** Drops the statement text and parameters and shortens vector literals, keeping the plan tree. */
function cleanPlan(notice: string): string {
  return notice
    .split('\n')
    .filter((l) => !l.startsWith('Query Text') && !l.startsWith('Query Parameters'))
    .join('\n')
    .replace(/'\[-?[0-9.e-]+(,-?[0-9.e-]+){8,}\]'/g, "'[<1536-dim vector>]'");
}

function pct(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)); // nearest rank
  return Math.round(sorted[idx]! * 10) / 10;
}

type Leg = 'dense_off' | 'dense_relaxed' | 'lexical_ts_rank_cd' | 'bm25' | 'hybrid_off' | 'hybrid_relaxed';
const LEGS: Leg[] = ['dense_off', 'dense_relaxed', 'lexical_ts_rank_cd', 'bm25', 'hybrid_off', 'hybrid_relaxed'];

function legSql(leg: Leg): string {
  const hybrid = (dense: number, lexical: number, iterative: string) =>
    `SELECT leg FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => '${PROFILE}', p_query_embedding => $2::public.vector,
       p_lexical_tokens => $3::text[], p_dense_limit => ${dense}, p_lexical_limit => ${lexical}, p_iterative_scan => '${iterative}')`;
  switch (leg) {
    case 'dense_off':
      return hybrid(POOL, 0, 'off');
    case 'dense_relaxed':
      return hybrid(POOL, 0, 'relaxed_order');
    case 'lexical_ts_rank_cd':
      return hybrid(0, POOL, 'off');
    case 'hybrid_off':
      return hybrid(POOL, POOL, 'off');
    case 'hybrid_relaxed':
      return hybrid(POOL, POOL, 'relaxed_order');
    case 'bm25':
      return `SELECT 'lexical'::text AS leg FROM public.rag_bm25_search_chunks(p_tenant_key => $1, p_profile_id => '${PROFILE}',
        p_query_embedding => $2::public.vector, p_lexical_tokens => $3::text[], p_lexical_limit => ${POOL},
        p_candidate_limit => ${BM25_CANDIDATES})`;
  }
}

async function measure(db: PGlite, args: Args, size: string, vectors: boolean): Promise<void> {
  const repeats = num(args, 'repeats', 3);
  const only = args.legs ? (args.legs.split(',') as Leg[]) : vectors ? LEGS : (['lexical_ts_rank_cd', 'bm25'] as Leg[]);
  {
    const counts = await state(db, 'counts');
    if (!counts) throw new Error('[Capacity] build is not finished for this size');
    // The medical database's planner and memory settings (shared_buffers is fixed at PGlite's 128 MB).
    await db.exec("SET random_page_cost = 1.1; SET work_mem = '7MB';");
    const settings = await db.query<Record<string, string>>(
      "SELECT current_setting('shared_buffers') AS shared_buffers, current_setting('work_mem') AS work_mem, " +
        "current_setting('random_page_cost') AS random_page_cost, (SELECT extversion FROM pg_extension WHERE extname = 'vector') AS pgvector, " +
        'version() AS version',
    );
    const vocabRows = await db.query<{ lang: number; words: string[] }>('SELECT lang, words FROM public.cap_vocab');
    const vocab = new Map(vocabRows.rows.map((r) => [r.lang, r.words]));
    const questions = questionSet(vocab);
    const vectors = new Map<string, string>();
    for (const q of questions) {
      const v = await db.query<{ v: string }>(
        'SELECT public.l2_normalize(t.v + a.v)::text AS v FROM public.cap_topic t, public.cap_noise_a a WHERE t.i = $1 AND a.i = $2',
        [q.topic, (q.topic * 17 + 5) % NOISE],
      );
      vectors.set(q.id, v.rows[0]!.v);
    }
    const result: Record<string, unknown> = { size, counts, settings: settings.rows[0], repeats, pool: POOL, bm25_candidates: BM25_CANDIDATES };
    const legs: Record<string, unknown> = {};
    for (const leg of only) {
      const sql = legSql(leg);
      const run = async (q: Question) => {
        const t = performance.now();
        const rows = await db.query<{ leg: string }>(sql, [TARGET_TENANT, vectors.get(q.id), q.tokens]);
        return { ms: performance.now() - t, dense: rows.rows.filter((r) => r.leg === 'dense').length, lexical: rows.rows.filter((r) => r.leg === 'lexical').length };
      };
      const first: number[] = [];
      const firstRuns = new Map<string, { ms: number; dense: number; lexical: number }>();
      for (const q of questions) {
        const m = await run(q); // first touch of this leg (warms the cache)
        first.push(m.ms);
        firstRuns.set(q.id, m);
      }
      const byKind: Record<string, number[]> = { short: [], long: [], all: [] };
      const returned: Record<string, number[]> = { dense: [], lexical: [] };
      // --repeats 0 (the largest sizes, to stay inside the run's time limit): the first pass is the only sample.
      for (let r = 0; r < Math.max(repeats, 1); r += 1) {
        for (const q of questions) {
          const m = repeats === 0 ? firstRuns.get(q.id)! : await run(q);
          byKind[q.kind]!.push(m.ms);
          byKind.all!.push(m.ms);
          returned.dense!.push(m.dense);
          returned.lexical!.push(m.lexical);
        }
      }
      const summary = (v: number[]) => ({ p50_ms: pct(v, 50), p95_ms: pct(v, 95), n: v.length });
      legs[leg] = {
        first_touch: summary(first),
        warm: summary(byKind.all!),
        warm_short: summary(byKind.short!),
        warm_long: summary(byKind.long!),
        returned_dense_min: Math.min(...returned.dense!),
        returned_dense_median: pct(returned.dense!, 50),
        returned_lexical_median: pct(returned.lexical!, 50),
      };
      console.log(`[Capacity] ${size} ${leg}`, JSON.stringify(legs[leg]));
    }
    result.legs = legs;
    // EXPLAIN (ANALYZE, BUFFERS) of the statements the functions run, for one long question (auto_explain, nested statements).
    const long = questions.find((q) => q.kind === 'long')!;
    const plans: Record<string, string[]> = {};
    if (args['skip-explain'] !== 'true') {
      for (const leg of (['dense_off', 'dense_relaxed', 'lexical_ts_rank_cd', 'bm25'] as Leg[]).filter((l) => only.includes(l))) {
        const notices: string[] = [];
        await db.exec(`LOAD 'auto_explain'; SET auto_explain.log_min_duration = 0; SET auto_explain.log_analyze = on;
          SET auto_explain.log_buffers = on; SET auto_explain.log_nested_statements = on; SET auto_explain.log_level = notice;
          SET auto_explain.log_timing = on;`);
        await db.query(legSql(leg), [TARGET_TENANT, vectors.get(long.id), long.tokens], {
          onNotice: (n) => notices.push(String(n.message ?? '')),
        });
        await db.exec('SET auto_explain.log_min_duration = -1;');
        // Keep the plans of the inner search statements; drop the outer function scan and small helper statements.
        plans[leg] = notices
          .filter((m) => /document_chunks/.test(m) && !/Function Scan on (hybrid_search_chunks|rag_bm25_search_chunks)/.test(m.split('\n').slice(0, 4).join('\n')))
          .map(cleanPlan);
      }
    }
    result.explain_question = { id: long.id, tokens: long.tokens.length };
    result.explain = plans;
    fs.mkdirSync(sizeDir(size), { recursive: true });
    const outFile = path.join(sizeDir(size), 'measure.json');
    fs.writeFileSync(outFile, `${JSON.stringify(result, null, 2)}\n`);
    console.log(`[Capacity] wrote ${path.relative(REPO_ROOT, outFile)}`);
  }
}

async function run(args: Args): Promise<void> {
  const size = args.size ?? '';
  sizeDir(size);
  const db = await open();
  try {
    const plan = await build(db, args);
    await measure(db, args, size, plan.vectors === 1);
  } finally {
    await db.close();
  }
}

// --------------------------------------------------------------------------------------------------------------- report

function report(args: Args): void {
  const sizes = (args.sizes ?? '').split(',').filter(Boolean);
  if (sizes.length === 0) throw new Error('[Capacity] report needs --sizes');
  const budgets = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'eval/config/latency-budgets.json'), 'utf8'));
  const searchBudget = budgets.profiles.chat.stages.search as number;
  const preGen = budgets.pre_generation.chat.p95_ms as number;
  const data = sizes.map((s) => JSON.parse(fs.readFileSync(path.join(sizeDir(s), 'measure.json'), 'utf8')));
  const lines: string[] = [];
  lines.push(`Budgets: chat search stage ${searchBudget} ms, chat pre-generation p95 ${preGen} ms (eval/config/latency-budgets.json).`, '');
  lines.push('| size | live | variant | stale | other tenant | table | HNSW | GIN |', '|---|---|---|---|---|---|---|---|');
  for (const d of data) {
    const c = d.counts;
    lines.push(`| ${d.size} | ${c.live} | ${c.variant} | ${c.stale} | ${c.other_tenant} | ${c.table_size} | ${c.hnsw_size} | ${c.gin_size} |`);
  }
  lines.push('', '| leg | ' + sizes.map((s) => `${s} p50 / p95 ms`).join(' | ') + ' | p95 growth (last / first) | dense returned (median, min) |');
  lines.push('|---|' + sizes.map(() => '---|').join('') + '---|---|');
  for (const leg of LEGS) {
    const cells = data.map((d) => {
      const w = d.legs?.[leg]?.warm;
      if (!w) return 'n/a';
      const flag = w.p95_ms > searchBudget ? ' ⚠' : '';
      return `${w.p50_ms} / ${w.p95_ms}${flag}`;
    });
    const first = data[0]?.legs?.[leg]?.warm?.p95_ms;
    const last = data[data.length - 1]?.legs?.[leg]?.warm?.p95_ms;
    const growth = first && last ? `${(last / first).toFixed(1)}x` : 'n/a';
    const ret = data.map((d) => (d.legs?.[leg] ? `${d.legs[leg].returned_dense_median}/${d.legs[leg].returned_dense_min}` : 'n/a')).join(', ');
    lines.push(`| ${leg} | ${cells.join(' | ')} | ${growth} | ${ret} |`);
  }
  const text = lines.join('\n');
  if (args.out) fs.writeFileSync(path.resolve(args.out), `${text}\n`);
  console.log(text);
}

const { cmd, args } = parseArgs(process.argv.slice(2));
if (cmd === 'run') await run(args);
else if (cmd === 'report') report(args);
else {
  console.error('usage: capacity-test.mts run|report (see the header comment)');
  process.exit(2);
}
