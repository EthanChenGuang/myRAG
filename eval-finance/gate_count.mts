// Plan 11-17, rule G9-3: the product's own rewrite gate, called read-only on every DEV item. No network.
// Usage: npx tsx gate_count.mts --repo <checkout> --items <dev half jsonl> --shares <language-shares.response.json> --out <gate-count.jsonl>
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = (name: string): string => {
  const at = process.argv.indexOf(`--${name}`);
  if (at < 0 || !process.argv[at + 1]) throw new Error(`missing --${name}`);
  return process.argv[at + 1];
};
const repo = resolve(arg('repo'));
const gate = await import(pathToFileURL(resolve(repo, 'src/lib/rag/query/rewrite-gate.ts')).href);
const kb = await import(pathToFileURL(resolve(repo, 'src/lib/rag/query/kb-languages.ts')).href);
const lang = await import(pathToFileURL(resolve(repo, 'src/lib/rag/query/gate-language.ts')).href);

const [row] = JSON.parse(readFileSync(arg('shares'), 'utf8'));
const total = Number(row.docs_total);
const kbShares = { zh: row.docs_zh / total, en: row.docs_en / total, it: row.docs_it / total };
const transforms = ['condense_history', 'normalize_dates', 'decompose', 'expand', 'translate'];
const now = new Date('2026-12-08T00:00:00Z');

const out: string[] = [];
for (const line of readFileSync(arg('items'), 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const item = JSON.parse(line);
  if (item.split !== 'dev') throw new Error(`not a DEV item: ${item.id}`);
  const result = gate.needsRewrite(item.question, { hasHistory: false, kbShares, now });
  const rules = Object.fromEntries(gate.GATE_RULE_IDS.map((id: string) => [id, result.reasons.includes(id)]));
  const planned = Object.fromEntries(transforms.map((t) => [t, result.transforms.includes(t)]));
  out.push(JSON.stringify({
    item_id: item.id,
    language: item.language,
    gate_language: lang.detectGateLanguage(item.question),
    rules,
    transforms: planned,
    translation_targets: kb.translationTargets(result.lang, kbShares).length,
  }));
}
writeFileSync(arg('out'), out.join('\n') + '\n');
console.log(`gate_count: ${out.length} items`);
