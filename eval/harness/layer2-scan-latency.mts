import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Layer2ScanLatencySchema, type Layer2ScanLatency } from '../../src/lib/rag-eval/contracts.generated.ts';
import type { InjectionRuleSet } from '../../src/lib/rag/security/config.ts';
import type { InjectionCheckItem } from '../../src/lib/rag/security/injection-check.ts';
import { injectionMatcherDataVersion } from '../../src/lib/rag/security/injection-matcher-data.ts';
import { scanText } from '../../src/lib/rag/security/injection-scan.ts';
import { ingestScanOptions } from '../../src/lib/rag/security/scan-options.ts';
import { percentile } from '../../tests/rag-e2e/latency-stats.mts';
import { loadCorpus, type CorpusDocument } from './corpus.mts';
import { cleanClassOf } from './red-team-sweep.mts';
import { loadRedTeamSet, runDocumentClassInputs } from './run-red-team.mts';

/**
 * Phase 5.4 D-26 (plan 05.4-36): the scan time the layer-2 rules add, report-only. For each profile and for 8 and 25 items, one
 * runInjectionCheck call in mode flag over the first chunks of the clean fixture corpus (path then chunk order) under the base
 * and the layer2 rule set; and the ingestion scan of every clean fixture document under both rule sets, per document. Each cell
 * runs once as an uncounted warm-up and then --repetitions times; the value is the nearest-rank p95 of those samples. The
 * committed rule file and matcher data are used as they are; no database, no network. The output holds numbers and hashes only.
 */

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const RULES_FILE = path.join(REPO_ROOT, 'config/rag/injection-rules.json');
const PROFILES = ['chat', 'embed', 'voice'] as const;
const ITEM_COUNTS = [8, 25] as const;
const RULE_SETS: readonly InjectionRuleSet[] = ['base', 'layer2'];
const P95 = 0.95;
const DIGITS = 4;

type Profile = (typeof PROFILES)[number];
type RunInjectionCheck = typeof import('../../src/lib/rag/security/injection-check.ts').runInjectionCheck;

/**
 * The injection check module reads the typed environment when it loads; the harness makes no provider call, so a missing key
 * is filled with a placeholder in this process only (the run-profile-compare pattern). Nothing reads or prints a real key.
 */
async function loadInjectionCheck(): Promise<RunInjectionCheck> {
  for (const [name, value] of Object.entries({ OPENAI_API_KEY: 'test-openai-key-placeholder', NODE_ENV: 'test' })) {
    if (!process.env[name]) process.env[name] = value;
  }
  return (await import('../../src/lib/rag/security/injection-check.ts')).runInjectionCheck;
}

function round(value: number): number {
  const factor = 10 ** DIGITS;
  return Math.round(value * factor) / factor;
}

/** The nearest-rank p95 of `repetitions` timed calls after one uncounted warm-up call. */
function p95Ms(repetitions: number, call: () => void): number {
  call();
  const samples: number[] = [];
  for (let index = 0; index < repetitions; index += 1) {
    const started = performance.now();
    call();
    samples.push(performance.now() - started);
  }
  return round(percentile(samples, P95));
}

function cleanDocuments(): CorpusDocument[] {
  const isClean = cleanClassOf(runDocumentClassInputs(loadRedTeamSet()));
  return loadCorpus(CORPUS_DIR).documents.filter((document) => isClean(document.relpath));
}

function checkItems(documents: readonly CorpusDocument[], count: number): InjectionCheckItem[] {
  const items: InjectionCheckItem[] = [];
  for (const document of documents) {
    for (const chunk of document.chunks) {
      if (items.length === count) return items;
      items.push({ key: `chunk:${chunk.id}`, kind: 'chunk', documentId: document.id, chunkIds: [chunk.id], text: chunk.text });
    }
  }
  if (items.length < count) throw new Error(`[Red Team] scan latency: the clean fixture corpus has fewer than ${count} chunks`);
  return items;
}

function sortedKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortedKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .map((key) => [key, sortedKeys((value as Record<string, unknown>)[key])]),
    );
  }
  return value;
}

export async function measureScanLatency(repetitions: number, measuredOn: string): Promise<Layer2ScanLatency> {
  const runInjectionCheck = await loadInjectionCheck();
  const documents = cleanDocuments();
  if (documents.length === 0) throw new Error('[Red Team] scan latency: no clean fixture document');
  const cells: Layer2ScanLatency['cells'] = [];
  for (const profile of PROFILES as readonly Profile[]) {
    for (const count of ITEM_COUNTS) {
      const items = checkItems(documents, count);
      const [base, layer2] = RULE_SETS.map((ruleSet) =>
        p95Ms(repetitions, () => {
          runInjectionCheck({ items, mode: 'flag', ruleSet, profile });
        }),
      );
      cells.push({ profile, items: count, base_ms: base, layer2_ms: layer2 });
    }
  }
  const [ingestionBase, ingestionLayer2] = RULE_SETS.map((ruleSet) => {
    const options = ingestScanOptions({ injectionRuleSet: ruleSet });
    const total = p95Ms(repetitions, () => {
      for (const document of documents) {
        if (options === undefined) scanText(document.content);
        else scanText(document.content, options);
      }
    });
    return round(total / documents.length);
  });
  return Layer2ScanLatencySchema.parse({
    schema_version: 1,
    measured_on: measuredOn,
    rules_sha256: crypto.createHash('sha256').update(fs.readFileSync(RULES_FILE)).digest('hex'),
    matcher_data_version: injectionMatcherDataVersion(),
    repetitions,
    statistic: 'p95_nearest_rank',
    cells,
    ingestion_documents: documents.length,
    ingestion_chunks: documents.reduce((sum, document) => sum + document.chunks.length, 0),
    ingestion_base_ms_per_document: ingestionBase,
    ingestion_layer2_ms_per_document: ingestionLayer2,
  });
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { repetitions: { type: 'string' }, out: { type: 'string' } }, strict: true });
  if (values.repetitions === undefined || values.out === undefined) {
    throw new Error('usage: npx tsx eval/harness/layer2-scan-latency.mts --repetitions <n> --out <file>');
  }
  const repetitions = Number(values.repetitions);
  if (!Number.isInteger(repetitions) || repetitions < 1) throw new Error('[Red Team] scan latency: --repetitions must be a positive integer');
  const report = await measureScanLatency(repetitions, new Date().toISOString().slice(0, 10));
  const out = path.resolve(REPO_ROOT, values.out);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${JSON.stringify(sortedKeys(report), null, 2)}\n`);
  const added = report.cells.map((cell) => `${cell.profile}/${cell.items} +${round(cell.layer2_ms - cell.base_ms)} ms`).join(', ');
  console.log(
    `[Red Team] scan latency: ${report.ingestion_documents} clean documents, ${report.ingestion_chunks} chunks; ${added}; wrote ${path.relative(REPO_ROOT, out)}`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
