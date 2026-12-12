/**
 * Plan 08.1-34 (G34-5): the query mix of the common-term cutoff bench, drawn from the bench database's own lexical statistics, and the
 * cut token arrays the product's selectCommonTermDrops makes from them (never a second implementation). Synthetic neutral tokens only.
 *
 *   npx tsx scripts/rag/bench/lexical-scale-cutoff-mix.mts --check-config <bench.json>
 *   npx tsx scripts/rag/bench/lexical-scale-cutoff-mix.mts --config <bench.json> --stats <stats.json> --out <mix.json>
 *
 * <stats.json> is `lexical-scale-bench.sh dfdump` output: { "chunks": N, "df": { "<lexeme>": df, ... } } for the bench tenant.
 */
import fs from 'node:fs';
import { selectCommonTermDrops, type CommonTermStats } from '../../../src/lib/rag/lexical/common-terms';

interface BenchConfig {
  corpus: { sizes: number[] };
  queries: {
    count: number;
    seed: number;
    head: { tokens: number; share_above: number };
    middle: { tokens: number; share_from: number; share_to: number };
    tail: { tokens: number; share_below: number };
  };
  cutoff: { main_share: string; grid_shares: string[]; keep: number; min_chunks: number };
  labels: string[];
}

const LABELS = ['B35-TSR-G0', 'B35-TSR-G50K', 'B35-BM25-G0', 'B35-BM25-G50K', 'B63-TSR-G0', 'B63-TSR-G50K', 'B63-BM25-G0', 'B63-BM25-G50K'];

function fail(message: string): never {
  console.error(`[Cutoff Bench] ${message}`);
  process.exit(2);
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function checkBenchConfig(raw: unknown): BenchConfig {
  const c = raw as BenchConfig;
  const q = c?.queries;
  const ok =
    Array.isArray(c?.corpus?.sizes) &&
    c.corpus.sizes.length > 0 &&
    c.corpus.sizes.every((n) => Number.isInteger(n) && n > 0) &&
    Number.isInteger(q?.count) &&
    q.count > 0 &&
    Number.isInteger(q?.seed) &&
    Number.isInteger(q?.head?.tokens) &&
    isNumber(q?.head?.share_above) &&
    Number.isInteger(q?.middle?.tokens) &&
    isNumber(q?.middle?.share_from) &&
    isNumber(q?.middle?.share_to) &&
    q.middle.share_from < q.middle.share_to &&
    Number.isInteger(q?.tail?.tokens) &&
    isNumber(q?.tail?.share_below) &&
    q.tail.share_below < q.middle.share_from &&
    q.middle.share_to < q.head.share_above &&
    typeof c?.cutoff?.main_share === 'string' &&
    Array.isArray(c.cutoff.grid_shares) &&
    [c.cutoff.main_share, ...c.cutoff.grid_shares].every((s) => /^0\.\d{2}$/.test(s) && Number(s) >= 0.01 && Number(s) <= 0.9) &&
    Number.isInteger(c.cutoff.keep) &&
    c.cutoff.keep >= 1 &&
    c.cutoff.keep <= 64 &&
    Number.isInteger(c.cutoff.min_chunks) &&
    c.cutoff.min_chunks >= 0 &&
    JSON.stringify(c.labels) === JSON.stringify(LABELS);
  if (!ok) fail('the bench file does not hold the registered shape');
  return c;
}

/** The integer LCG of tests/helpers/neutral-lexical-corpus.ts, so a seed draws the same mix on every platform. */
function lcg(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function pick(pool: readonly string[], n: number, random: () => number): string[] {
  if (pool.length < n) fail(`a band holds ${pool.length} lexemes, fewer than the ${n} a query needs`);
  const left = [...pool];
  const out: string[] = [];
  while (out.length < n) out.push(left.splice(Math.floor(random() * left.length), 1)[0]!);
  return out;
}

export function buildMix(config: BenchConfig, stats: { chunks: number; df: Record<string, number> }) {
  const share = (lexeme: string) => stats.df[lexeme]! / stats.chunks;
  const lexemes = Object.keys(stats.df).filter((lexeme) => /^\p{L}+$/u.test(lexeme)).sort();
  const q = config.queries;
  const head = lexemes.filter((l) => share(l) > q.head.share_above);
  const middle = lexemes.filter((l) => share(l) >= q.middle.share_from && share(l) <= q.middle.share_to);
  const tail = lexemes.filter((l) => share(l) < q.tail.share_below);
  const random = lcg(q.seed);
  const product: CommonTermStats = { status: 'ready', chunks: stats.chunks, df: new Map(Object.entries(stats.df)) };
  const shares = [config.cutoff.main_share, ...config.cutoff.grid_shares];
  const queries = Array.from({ length: q.count }, (_unused, qid) => {
    const tokens = [...pick(head, q.head.tokens, random), ...pick(middle, q.middle.tokens, random), ...pick(tail, q.tail.tokens, random)];
    const cut = Object.fromEntries(
      shares.map((s) => [s, selectCommonTermDrops(tokens, product, { share: Number(s), keep: config.cutoff.keep, minChunks: config.cutoff.min_chunks }, new Set()).tokens]),
    );
    return { qid, tokens, cut };
  });
  return { chunks: stats.chunks, bands: { head: head.length, middle: middle.length, tail: tail.length }, queries };
}

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function main(): void {
  const check = arg('--check-config');
  if (check) {
    checkBenchConfig(JSON.parse(fs.readFileSync(check, 'utf8')));
    console.log('[Cutoff Bench] bench file ok');
    return;
  }
  const configPath = arg('--config');
  const statsPath = arg('--stats');
  const out = arg('--out');
  if (!configPath || !statsPath || !out) fail('usage: --check-config <file> | --config <file> --stats <file> --out <file>');
  const config = checkBenchConfig(JSON.parse(fs.readFileSync(configPath, 'utf8')));
  const mix = buildMix(config, JSON.parse(fs.readFileSync(statsPath, 'utf8')));
  fs.writeFileSync(out, JSON.stringify(mix) + '\n');
  console.log(`[Cutoff Bench] ${mix.queries.length} queries; bands head=${mix.bands.head} middle=${mix.bands.middle} tail=${mix.bands.tail}`);
}

main();
