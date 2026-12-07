// Plan 09-25 R9-P: prints two integers, P and F, using the product's own date parser (read-only).
import { readFileSync } from 'node:fs';
import { findDateSpans } from '/home/user/myRAG/src/lib/rag/ingest/extractors/dates.ts';
const items = readFileSync(process.argv[2], 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
let P = 0, F = 0, pit = 0, other = 0;
for (const it of items) {
  if (it.split !== 'dev') throw new Error('refused: only dev items');
  const dates = new Set(findDateSpans(it.question).map((s) => s.iso));
  const vd = (it.tags.find((t: string) => t.startsWith('version_date:')) ?? '').slice('version_date:'.length);
  const isPit = it.tags.includes('type:point_in_time');
  if (isPit) { pit++; if (dates.size === 1 && dates.has(vd)) P++; }
  else { other++; if (dates.size === 1) F++; }
}
if (pit !== 26 || other !== 267) throw new Error(`unexpected item counts ${pit} ${other}`);
console.log(P, F);
