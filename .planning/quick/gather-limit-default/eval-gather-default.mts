// Pre-registered no-regression check for 1044 (EVAL-PLAN.md). Run from the repository root:
//   node --import tsx .planning/quick/gather-limit-default/eval-gather-default.mts [--bm25-addendum] [--out <file.json>]
import fs from 'node:fs';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createFixtureDatabase, type DeploymentMode } from '../../../eval/harness/pglite-supabase.mts';
import { queryLexicalTokens } from '../../../src/lib/rag/lexical/tokenize.ts';

const REPO_ROOT = process.cwd();
const CORPUS = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const GOLDEN = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');
const LEGACY = 'openai-3-small-1536';
const H = '50000';
const LIMIT = 20;
const CAP = 500;

interface Golden {
  id: string;
  question: string;
  answerable: boolean;
  gold_evidence: { document: string; quote: string }[];
}
interface Row {
  id: string;
  rank: number;
  score: number;
  filename: string;
  content: string;
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

async function lexical(db: PGlite, tenant: string, tokens: string[], leg: 'hybrid' | 'bm25'): Promise<Row[]> {
  const sql =
    leg === 'hybrid'
      ? `SELECT chunk_id::text AS id, rank, lexical_score AS score, document_filename AS filename, content FROM public.hybrid_search_chunks(
           p_tenant_key => $1, p_profile_id => $2, p_query_embedding => NULL, p_lexical_tokens => $3::text[], p_dense_limit => 0,
           p_lexical_limit => ${LIMIT}) WHERE leg = 'lexical' ORDER BY rank`
      : `SELECT chunk_id::text AS id, rank, lexical_score AS score, document_filename AS filename, content FROM public.rag_bm25_search_chunks(
           p_tenant_key => $1, p_profile_id => $2, p_query_embedding => NULL, p_lexical_tokens => $3::text[], p_lexical_limit => ${LIMIT},
           p_k1 => 1.2, p_b => 0.75, p_candidate_limit => ${CAP}) ORDER BY rank`;
  return (await db.query<Row>(sql, [tenant, LEGACY, tokens])).rows;
}

async function sigma(db: PGlite, tenant: string, tokens: string[]): Promise<number> {
  const r = await db.query<{ n: number }>(
    `SELECT COALESCE(sum((SELECT count(*) FROM public.document_chunks c WHERE c.tenant_key = $1 AND c.is_current
       AND c.status IN ('ready', 'variant') AND c.lexical_tsv @@ quote_literal(t.tok)::tsquery)), 0)::int AS n
     FROM (SELECT DISTINCT u AS tok FROM unnest($2::text[]) AS u) AS t`,
    [tenant, tokens],
  );
  return r.rows[0]!.n;
}

function hitRank(rows: Row[], item: Golden): number | null {
  for (const r of rows) {
    for (const ev of item.gold_evidence) {
      if (r.filename === ev.document && norm(r.content).includes(norm(ev.quote).slice(0, 60))) return r.rank;
    }
  }
  return null;
}

async function setRow(db: PGlite, value: string | null): Promise<void> {
  await db.query(`DELETE FROM public.rag_runtime_settings WHERE key = 'lexical_gather_limit'`);
  if (value !== null) await db.query(`INSERT INTO public.rag_runtime_settings (key, value) VALUES ('lexical_gather_limit', $1)`, [value]);
}

async function setRows(db: PGlite, rows: Record<string, string>): Promise<void> {
  await db.query(`DELETE FROM public.rag_runtime_settings`);
  for (const [key, value] of Object.entries(rows)) await db.query('INSERT INTO public.rag_runtime_settings (key, value) VALUES ($1, $2)', [key, value]);
}

async function setGucs(db: PGlite, gucs: Record<string, string | null>): Promise<void> {
  for (const [name, value] of Object.entries(gucs)) {
    if (value === null) await db.exec(`RESET ${name}`);
    else await db.query('SELECT set_config($1, $2, false)', [name, value]);
  }
}

/** Addendum 1 (EVAL-PLAN.md): BM25 leg, C no rows/no session, D rows fp=1 + gather 50000, E session settings of D. */
async function addendum(): Promise<void> {
  const outIdx = process.argv.indexOf('--out');
  const out = outIdx > 0 ? process.argv[outIdx + 1] : null;
  const items = fs.readFileSync(GOLDEN, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Golden);
  const arms = {
    C: { rows: {}, gucs: { 'rag.bm25_first_pass_limit': null, 'rag.lexical_gather_limit': null } },
    D: { rows: { bm25_first_pass_limit: '1', lexical_gather_limit: H }, gucs: { 'rag.bm25_first_pass_limit': null, 'rag.lexical_gather_limit': null } },
    E: { rows: {}, gucs: { 'rag.bm25_first_pass_limit': '1', 'rag.lexical_gather_limit': H } },
  } as const;
  const report: Record<string, unknown> = { plan: 'EVAL-PLAN.md addendum 1', items: items.length, modes: {} };
  let total = 0;
  for (const mode of ['single-tenant', 'multi-tenant'] as DeploymentMode[]) {
    const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';
    const { db } = await createFixtureDatabase({ deploymentMode: mode, corpusDir: CORPUS, fixtureMode: 'prechunked' });
    try {
      await db.query('SELECT public.rag_lexstats_enable($1)', [tenant]);
      await db.query('SELECT public.rag_lexstats_rebuild($1)', [tenant]);
      const m: Record<string, { r10: number; mrr: number; ans: number; unRows: number; un: number }> = {};
      for (const k of Object.keys(arms)) m[k] = { r10: 0, mrr: 0, ans: 0, unRows: 0, un: 0 };
      let calls = 0;
      let dVsE = 0;
      let dVsC = 0;
      const key = (rows: Row[]) => JSON.stringify(rows.map((r) => [r.id, r.rank, r.score]));
      for (const item of items) {
        const tokens = queryLexicalTokens(item.question);
        if (tokens.length === 0) continue;
        const res: Record<string, Row[]> = {};
        for (const [name, arm] of Object.entries(arms)) {
          await setRows(db, arm.rows);
          await setGucs(db, arm.gucs);
          res[name] = await lexical(db, tenant, tokens, 'bm25');
          const x = m[name]!;
          if (item.answerable) {
            x.ans += 1;
            const rank = hitRank(res[name]!, item);
            if (rank !== null && rank <= 10) x.r10 += 1;
            if (rank !== null) x.mrr += 1 / rank;
          } else {
            x.un += 1;
            if (res[name]!.length > 0) x.unRows += 1;
          }
        }
        calls += 1;
        if (key(res.D!) !== key(res.E!)) dVsE += 1;
        if (key(res.D!) !== key(res.C!)) dVsC += 1;
      }
      await setRows(db, {});
      await setGucs(db, arms.C.gucs);
      total += dVsE + dVsC;
      const metrics = Object.fromEntries(
        Object.entries(m).map(([k, x]) => [k, {
          recall_at_10: Number((x.r10 / x.ans).toFixed(4)),
          mrr_at_20: Number((x.mrr / x.ans).toFixed(4)),
          answerable: x.ans,
          unanswerable: x.un,
          unanswerable_with_lexical_rows: x.unRows,
        }]),
      );
      (report.modes as Record<string, unknown>)[mode] = { calls, d_vs_e_differing: dVsE, d_vs_c_differing: dVsC, metrics };
    } finally {
      await db.close();
    }
  }
  report.verdict = total === 0 ? 'PASS' : 'FAIL';
  const text = JSON.stringify(report, null, 2);
  if (out) fs.writeFileSync(out, `${text}\n`);
  console.log(text);
  process.exitCode = total === 0 ? 0 : 1;
}

async function main(): Promise<void> {
  if (process.argv.includes('--bm25-addendum')) return addendum();
  const outIdx = process.argv.indexOf('--out');
  const out = outIdx > 0 ? process.argv[outIdx + 1] : null;
  const items = fs.readFileSync(GOLDEN, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Golden);
  const report: Record<string, unknown> = { plan: 'EVAL-PLAN.md', h: Number(H), items: items.length, modes: {} };
  let totalDiffs = 0;
  for (const mode of ['single-tenant', 'multi-tenant'] as DeploymentMode[]) {
    const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';
    const { db } = await createFixtureDatabase({ deploymentMode: mode, corpusDir: CORPUS, fixtureMode: 'prechunked' });
    try {
      await db.query('SELECT public.rag_lexstats_enable($1)', [tenant]);
      await db.query('SELECT public.rag_lexstats_rebuild($1)', [tenant]);
      await db.query(`SELECT set_config('rag.bm25_first_pass_limit', '1', false)`);
      const chunks = (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM public.document_chunks WHERE tenant_key = $1', [tenant])).rows[0]!.n;
      let diffs = 0;
      let calls = 0;
      let maxSigma = 0;
      const metric: Record<string, { recall10: number; mrr: number; answerable: number; unansweredWithRows: number; unanswerable: number }> = {};
      for (const arm of ['A', 'B'] as const) {
        for (const leg of ['hybrid', 'bm25'] as const) metric[`${arm}:${leg}`] = { recall10: 0, mrr: 0, answerable: 0, unansweredWithRows: 0, unanswerable: 0 };
      }
      for (const item of items) {
        const tokens = queryLexicalTokens(item.question);
        if (tokens.length === 0) continue;
        maxSigma = Math.max(maxSigma, await sigma(db, tenant, tokens));
        for (const leg of ['hybrid', 'bm25'] as const) {
          const results: Record<string, Row[]> = {};
          for (const arm of ['A', 'B'] as const) {
            await setRow(db, arm === 'B' ? H : null);
            results[arm] = await lexical(db, tenant, tokens, leg);
            const m = metric[`${arm}:${leg}`]!;
            if (item.answerable) {
              m.answerable += 1;
              const rank = hitRank(results[arm]!, item);
              if (rank !== null && rank <= 10) m.recall10 += 1;
              if (rank !== null) m.mrr += 1 / rank;
            } else {
              m.unanswerable += 1;
              if (results[arm]!.length > 0) m.unansweredWithRows += 1;
            }
          }
          calls += 1;
          const key = (rows: Row[]) => JSON.stringify(rows.map((r) => [r.id, r.rank, r.score]));
          if (key(results.A!) !== key(results.B!)) diffs += 1;
        }
      }
      await setRow(db, null);
      totalDiffs += diffs;
      const summary = Object.fromEntries(
        Object.entries(metric).map(([k, m]) => [
          k,
          {
            recall_at_10: m.answerable ? Number((m.recall10 / m.answerable).toFixed(4)) : null,
            mrr_at_20: m.answerable ? Number((m.mrr / m.answerable).toFixed(4)) : null,
            answerable: m.answerable,
            unanswerable: m.unanswerable,
            unanswerable_with_lexical_rows: m.unansweredWithRows,
          },
        ]),
      );
      (report.modes as Record<string, unknown>)[mode] = { chunks, calls, differing_calls: diffs, max_sigma: maxSigma, metrics: summary };
    } finally {
      await db.close();
    }
  }
  report.verdict = totalDiffs === 0 ? 'PASS' : 'FAIL';
  const text = JSON.stringify(report, null, 2);
  if (out) fs.writeFileSync(out, `${text}\n`);
  console.log(text);
  process.exitCode = totalDiffs === 0 ? 0 : 1;
}

void main();
