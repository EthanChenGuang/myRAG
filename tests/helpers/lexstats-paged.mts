import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';

/**
 * Shared fixture helpers for the paged lexical statistics runs of migration 1057 (plan 04-54). Neutral generated words only (D-41). The
 * helper shapes follow tests/rag-db/lexical-cluster-df.test.mts.
 */
export const SECOND_USER_ID = '00000000-0000-4000-8000-0000000000c2';
export const RUN_TABLES = [
  'rag_lexical_stats_runs',
  'rag_lexical_stats_run_df',
  'rag_lexical_stats_run_corpus',
  'rag_lexical_stats_run_units',
  'rag_lexical_stats_run_queue',
];
export const MEMBER = `c.tenant_key = $1 AND c.is_current AND c.status IN ('ready', 'variant') AND c.lexical_tsv IS NOT NULL AND c.lexical_tsv <> ''::tsvector`;

export type Row = Record<string, unknown>;

export interface ChunkSpec {
  text: string | null;
  language?: string | null;
  status?: string;
  isCurrent?: boolean;
  profile?: string;
  cluster?: string | null;
}

export interface PageResult {
  outcome: 'waiting' | 'more' | 'final' | 'gone';
  run_id?: string;
  phase?: string;
  pages?: number;
  chunks_scanned?: number;
  members?: number;
  queue_left?: number;
}

export function words(seed: number, n: number): string {
  return Array.from({ length: n }, (_, i) => `w${(seed * 7 + i * 3) % 29}`).join(' ');
}

/** n random uuids in ascending database order (uuid order is byte order, which is the order of the lowercase hex text). */
export function sortedIds(n: number): string[] {
  return Array.from({ length: n }, () => crypto.randomUUID()).sort();
}

/** A random uuid strictly above (ahead) or at most (behind) the cursor. */
export function idBeside(cursor: string, side: 'behind' | 'ahead'): string {
  for (let i = 0; i < 10000; i++) {
    const id = crypto.randomUUID();
    if (side === 'behind' ? id <= cursor : id > cursor) return id;
  }
  throw new Error('no id on that side of the cursor');
}

export async function createDocument(db: PGlite, userId: string): Promise<string> {
  const id = crypto.randomUUID();
  await db.query("INSERT INTO public.documents (id, filename, content, metadata, user_id) VALUES ($1, $2, 'neutral sample', '{}'::jsonb, $3::uuid)", [
    id,
    `paged-${id}.txt`,
    userId,
  ]);
  return id;
}

export async function insertChunks(db: PGlite, docId: string, specs: ChunkSpec[], ids: string[] = specs.map(() => crypto.randomUUID())): Promise<string[]> {
  await db.query(
    `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, status, is_current,
       chunking_profile_id, dup_cluster_id)
     SELECT u.id, $1::uuid, 'neutral sample', '{}'::jsonb, u.ord::int - 1, u.txt, u.lang, u.status, u.cur, u.profile, u.cluster
       FROM unnest($2::uuid[], $3::text[], $4::text[], $5::text[], $6::boolean[], $7::text[], $8::uuid[])
            WITH ORDINALITY AS u(id, txt, lang, status, cur, profile, cluster, ord)`,
    [
      docId,
      ids,
      specs.map((s) => s.text),
      specs.map((s) => (s.language === undefined ? 'en' : s.language)),
      specs.map((s) => s.status ?? 'ready'),
      specs.map((s) => s.isCurrent ?? true),
      specs.map((s) => s.profile ?? 'legacy'),
      specs.map((s) => s.cluster ?? null),
    ],
  );
  return ids;
}

export async function newCluster(db: PGlite, tenantKey: string, id: string = crypto.randomUUID()): Promise<string> {
  return (
    await db.query<{ id: string }>(
      "INSERT INTO public.rag_dup_clusters (id, tenant_key, embedding_profile_id) VALUES ($2::uuid, $1, 'openai-3-small-1536') RETURNING id",
      [tenantKey, id],
    )
  ).rows[0]!.id;
}

export async function reset(db: PGlite): Promise<void> {
  await db.exec(`
    RESET ROLE;
    DELETE FROM public.rag_lexical_stats_runs;
    DELETE FROM public.rag_lexical_cluster_dirty;
    DELETE FROM public.rag_lexical_cluster_units;
    DELETE FROM public.rag_lexical_stats_pending;
    DELETE FROM public.rag_lexical_stats_state;
    DELETE FROM public.rag_lexical_df;
    DELETE FROM public.rag_lexical_corpus;
    UPDATE public.document_chunks SET dup_cluster_id = NULL WHERE dup_cluster_id IS NOT NULL;
    DELETE FROM public.rag_dup_clusters;
    DELETE FROM public.document_chunks;
    DELETE FROM public.documents;
  `);
}

export async function rpc<T>(db: PGlite, sql: string, params: unknown[] = []): Promise<T> {
  await db.exec('SET ROLE service_role');
  try {
    return (await db.query<{ v: T }>(`SELECT ${sql} AS v`, params)).rows[0]!.v;
  } finally {
    await db.exec('RESET ROLE');
  }
}

export async function sqlError(promise: Promise<unknown>): Promise<{ code?: string; message?: string }> {
  try {
    await promise;
  } catch (error) {
    return error as { code?: string; message?: string };
  }
  assert.fail('expected an error');
}

export async function compactUntilZero(db: PGlite, tenantKey: string, maxRows = 5000): Promise<number> {
  let total = 0;
  for (let i = 0; i < 1000; i++) {
    const n = Number(await rpc<number>(db, 'public.rag_lexstats_compact($1, $2)', [tenantKey, maxRows]));
    if (n === 0) return total;
    total += n;
  }
  throw new Error('compaction did not converge');
}

export async function count(db: PGlite, table: string, where = 'true', params: unknown[] = []): Promise<number> {
  return (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM public.${table} WHERE ${where}`, params)).rows[0]!.n;
}

export async function runRow(db: PGlite, tenantKey: string): Promise<Row | null> {
  return (await db.query<Row>('SELECT * FROM public.rag_lexical_stats_runs WHERE tenant_key = $1', [tenantKey])).rows[0] ?? null;
}

export async function cursorOf(db: PGlite, tenantKey: string): Promise<string | null> {
  return ((await runRow(db, tenantKey))?.cursor_id as string | null | undefined) ?? null;
}

export async function startRun(db: PGlite, tenantKey: string, kind: 'rebuild' | 'check', pageSize = 5000, restart = false): Promise<Row> {
  return rpc<Row>(db, 'public.rag_lexstats_run_start($1, $2, $3, $4)', [tenantKey, kind, pageSize, restart]);
}

export async function page(db: PGlite, tenantKey: string, runId: string): Promise<PageResult> {
  return rpc<PageResult>(db, 'public.rag_lexstats_run_page($1, $2::uuid)', [tenantKey, runId]);
}

/**
 * Calls the page function until the run reaches phase final and the queue is empty. onScan runs after every call that left the run in
 * phase scanning with a moved cursor (the hook for interleaved changes).
 */
export async function pageToFinal(
  db: PGlite,
  tenantKey: string,
  runId: string,
  onScan?: (cursor: string) => Promise<void>,
): Promise<PageResult> {
  for (let i = 0; i < 100000; i++) {
    const before = await cursorOf(db, tenantKey);
    const r = await page(db, tenantKey, runId);
    assert.notEqual(r.outcome, 'gone', 'run gone');
    const after = await cursorOf(db, tenantKey);
    if (onScan && r.phase === 'scanning' && after && after !== before) await onScan(after);
    if (r.phase === 'final' && r.queue_left === 0) return r;
  }
  throw new Error('run did not reach final');
}

export async function shadow(db: PGlite, tenantKey: string, corpus: string): Promise<{ df: Row[]; corpus: Row[] }> {
  const df = (
    await db.query<Row>(
      `SELECT lexeme, chunking_profile_id, language, df::int AS df FROM public.rag_lexical_stats_run_df
        WHERE tenant_key = $1 AND corpus = $2 ORDER BY lexeme, chunking_profile_id, language`,
      [tenantKey, corpus],
    )
  ).rows;
  const c = (
    await db.query<Row>(
      `SELECT chunking_profile_id, language, chunk_count::int AS chunk_count, total_len::int AS total_len FROM public.rag_lexical_stats_run_corpus
        WHERE tenant_key = $1 AND corpus = $2 ORDER BY chunking_profile_id, language`,
      [tenantKey, corpus],
    )
  ).rows;
  return { df, corpus: c };
}

export async function liveCounters(db: PGlite, tenantKey: string, corpus: string): Promise<{ df: Row[]; corpus: Row[] }> {
  const df = (
    await db.query<Row>(
      `SELECT lexeme, chunking_profile_id, language, df::int AS df FROM public.rag_lexical_df
        WHERE tenant_key = $1 AND corpus = $2 ORDER BY lexeme, chunking_profile_id, language`,
      [tenantKey, corpus],
    )
  ).rows;
  const c = (
    await db.query<Row>(
      `SELECT chunking_profile_id, language, chunk_count::int AS chunk_count, total_len::int AS total_len FROM public.rag_lexical_corpus
        WHERE tenant_key = $1 AND corpus = $2 ORDER BY chunking_profile_id, language`,
      [tenantKey, corpus],
    )
  ).rows;
  return { df, corpus: c };
}

const DL = `(SELECT sum(cardinality(p.positions)) FROM unnest(x.lexical_tsv) p)`;

/** Independent recompute of corpus 'chunks' over the member chunks. */
export async function recomputeRaw(db: PGlite, tenantKey: string): Promise<{ df: Row[]; corpus: Row[] }> {
  const members = `SELECT c.chunking_profile_id, COALESCE(c.language, 'und') AS language, c.lexical_tsv FROM public.document_chunks c WHERE ${MEMBER}`;
  const df = (
    await db.query<Row>(
      `SELECT u.lexeme, x.chunking_profile_id, x.language, count(*)::int AS df
         FROM (${members}) x CROSS JOIN LATERAL unnest(tsvector_to_array(x.lexical_tsv)) AS u(lexeme)
        GROUP BY 1, 2, 3 ORDER BY 1, 2, 3`,
      [tenantKey],
    )
  ).rows;
  const c = (
    await db.query<Row>(
      `SELECT x.chunking_profile_id, x.language, count(*)::int AS chunk_count, sum(${DL})::int AS total_len
         FROM (${members}) x GROUP BY 1, 2 ORDER BY 1, 2`,
      [tenantKey],
    )
  ).rows;
  return { df, corpus: c };
}

const UNITS = `
  SELECT c.id, c.chunking_profile_id, COALESCE(c.language, 'und') AS language, c.lexical_tsv FROM public.document_chunks c
   WHERE ${MEMBER} AND c.dup_cluster_id IS NULL
  UNION ALL
  SELECT q.id, q.chunking_profile_id, q.language, q.lexical_tsv FROM (
    SELECT c.id, c.chunking_profile_id, COALESCE(c.language, 'und') AS language, c.lexical_tsv,
           row_number() OVER (PARTITION BY c.dup_cluster_id, c.chunking_profile_id, COALESCE(c.language, 'und') ORDER BY c.id) AS rn
      FROM public.document_chunks c WHERE ${MEMBER} AND c.dup_cluster_id IS NOT NULL) q
   WHERE q.rn = 1`;

/** Independent recompute of corpus 'chunks_cluster' (D-46). */
export async function recomputeUnits(db: PGlite, tenantKey: string): Promise<{ df: Row[]; corpus: Row[] }> {
  const df = (
    await db.query<Row>(
      `SELECT u.lexeme, x.chunking_profile_id, x.language, count(*)::int AS df
         FROM (${UNITS}) x CROSS JOIN LATERAL unnest(tsvector_to_array(x.lexical_tsv)) AS u(lexeme)
        GROUP BY 1, 2, 3 ORDER BY 1, 2, 3`,
      [tenantKey],
    )
  ).rows;
  const c = (
    await db.query<Row>(
      `SELECT x.chunking_profile_id, x.language, count(*)::int AS chunk_count, sum(${DL})::int AS total_len
         FROM (${UNITS}) x GROUP BY 1, 2 ORDER BY 1, 2`,
      [tenantKey],
    )
  ).rows;
  return { df, corpus: c };
}

/** The smallest-id member per (cluster, profile, language), lexemes sorted. */
export async function expectedLedger(db: PGlite, tenantKey: string): Promise<Row[]> {
  return (
    await db.query<Row>(
      `SELECT q.dup_cluster_id, q.chunking_profile_id, q.language, q.id AS chunk_id,
              ARRAY(SELECT unnest(tsvector_to_array(q.lexical_tsv)) ORDER BY 1) AS lexemes,
              (SELECT sum(cardinality(p.positions)) FROM unnest(q.lexical_tsv) p)::int AS dl
         FROM (SELECT c.id, c.dup_cluster_id, c.chunking_profile_id, COALESCE(c.language, 'und') AS language, c.lexical_tsv,
                      row_number() OVER (PARTITION BY c.dup_cluster_id, c.chunking_profile_id, COALESCE(c.language, 'und') ORDER BY c.id) AS rn
                 FROM public.document_chunks c WHERE ${MEMBER} AND c.dup_cluster_id IS NOT NULL) q
        WHERE q.rn = 1
        ORDER BY 1, 2, 3`,
      [tenantKey],
    )
  ).rows;
}

export async function ledgerOf(db: PGlite, table: 'rag_lexical_stats_run_units' | 'rag_lexical_cluster_units', tenantKey: string): Promise<Row[]> {
  return (
    await db.query<Row>(
      `SELECT dup_cluster_id, chunking_profile_id, language, chunk_id, ARRAY(SELECT unnest(lexemes) ORDER BY 1) AS lexemes, dl
         FROM public.${table} WHERE tenant_key = $1 ORDER BY 1, 2, 3`,
      [tenantKey],
    )
  ).rows;
}

/** Every live statistics row of the tenant, as JSON text, for byte-equal comparisons. */
export async function dumpLive(db: PGlite, tenantKey: string): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  for (const table of [
    'rag_lexical_stats_state',
    'rag_lexical_stats_pending',
    'rag_lexical_df',
    'rag_lexical_corpus',
    'rag_lexical_cluster_dirty',
    'rag_lexical_cluster_units',
  ]) {
    const rows = await db.query<{ j: string }>(`SELECT to_jsonb(t)::text AS j FROM public.${table} t WHERE t.tenant_key = $1`, [tenantKey]);
    out[table] = rows.rows.map((r) => r.j).sort();
  }
  return out;
}

/** The statistics tables BM25 reads, without timestamps (for comparing a paged rebuild with a one-shot rebuild on another database). */
export async function dumpStats(db: PGlite, tenantKey: string): Promise<Record<string, unknown>> {
  const state = (
    await db.query<Row>('SELECT status, cluster_status FROM public.rag_lexical_stats_state WHERE tenant_key = $1', [tenantKey])
  ).rows[0];
  return {
    state,
    chunks: await liveCounters(db, tenantKey, 'chunks'),
    chunks_cluster: await liveCounters(db, tenantKey, 'chunks_cluster'),
    ledger: await ledgerOf(db, 'rag_lexical_cluster_units', tenantKey),
  };
}

export interface Seeded {
  ids: string[];
  clusters: string[];
}

/**
 * The fixture corpus: n chunks with sorted ids (index order is id order), two chunking profiles, languages en, it and NULL, non-members
 * (superseded, pending_review, empty lexical text) and four clusters; cluster 2 spans two profiles, cluster 3 lives in the last fifth.
 * The same seed gives the same content, so two databases built from it hold the same corpus.
 */
export async function seedCorpus(db: PGlite, tenantKey: string, userId: string, n: number, ids: string[] = sortedIds(n)): Promise<Seeded> {
  const clusters: string[] = [];
  for (let c = 0; c < 4; c++) clusters.push(await newCluster(db, tenantKey));
  const docId = await createDocument(db, userId);
  const specs: ChunkSpec[] = ids.map((_, i) => {
    let cluster: string | null = null;
    if (i % 6 === 1) cluster = clusters[0]!;
    else if (i % 6 === 2) cluster = clusters[1]!;
    else if (i % 9 === 4) cluster = clusters[2]!;
    if (i >= Math.floor(n * 0.8) && i % 5 === 0) cluster = clusters[3]!;
    return {
      text: i % 17 === 8 ? '' : words(i % 13, 3 + (i % 5)),
      language: i % 7 === 0 ? null : i % 3 === 0 ? 'it' : 'en',
      profile: i % 4 === 0 ? 'probe-profile' : 'legacy',
      isCurrent: i % 11 !== 5,
      status: i % 13 === 6 ? 'pending_review' : i % 10 === 3 ? 'variant' : 'ready',
      cluster,
    };
  });
  await insertChunks(db, docId, specs, ids);
  return { ids, clusters };
}

/** Runs fn inside a transaction that is rolled back (a one-shot reference on the same data, leaving nothing behind). */
export async function inRollback<T>(db: PGlite, fn: () => Promise<T>): Promise<T> {
  await db.exec('BEGIN');
  try {
    return await fn();
  } finally {
    await db.exec('RESET ROLE; ROLLBACK');
  }
}

export async function finishRebuild(db: PGlite, tenantKey: string, runId: string): Promise<Row> {
  return rpc<Row>(db, 'public.rag_lexstats_run_finish_rebuild($1, $2::uuid)', [tenantKey, runId]);
}

export async function finishCheck(db: PGlite, tenantKey: string, runId: string): Promise<Row> {
  return rpc<Row>(db, 'public.rag_lexstats_run_finish_check($1, $2::uuid)', [tenantKey, runId]);
}

/** A full paged run of the given kind: start, pages to final, the finish (re-paging on more). Returns the finish result. */
export async function pagedRun(db: PGlite, tenantKey: string, kind: 'rebuild' | 'check', pageSize: number): Promise<Row> {
  const run = await startRun(db, tenantKey, kind, pageSize);
  const runId = run.run_id as string;
  await pageToFinal(db, tenantKey, runId);
  for (let i = 0; i < 20; i++) {
    const r = kind === 'rebuild' ? await finishRebuild(db, tenantKey, runId) : await finishCheck(db, tenantKey, runId);
    if (r.outcome !== 'more') return r;
    await page(db, tenantKey, runId);
  }
  throw new Error('finish did not converge');
}

/** Asserts that the shadow tables equal the recompute over the tenant's current chunks (phase final, everything scanned). */
export async function assertShadowExact(db: PGlite, tenantKey: string, cluster: boolean, label: string): Promise<void> {
  assert.deepEqual(await shadow(db, tenantKey, 'chunks'), await recomputeRaw(db, tenantKey), `${label}: shadow chunks`);
  if (cluster) {
    assert.deepEqual(await shadow(db, tenantKey, 'chunks_cluster'), await recomputeUnits(db, tenantKey), `${label}: shadow chunks_cluster`);
    assert.deepEqual(await ledgerOf(db, 'rag_lexical_stats_run_units', tenantKey), await expectedLedger(db, tenantKey), `${label}: shadow ledger`);
  } else {
    assert.deepEqual(await shadow(db, tenantKey, 'chunks_cluster'), { df: [], corpus: [] }, `${label}: no cluster shadow`);
    assert.equal(await count(db, 'rag_lexical_stats_run_units', 'tenant_key = $1', [tenantKey]), 0, `${label}: no shadow ledger`);
  }
}
