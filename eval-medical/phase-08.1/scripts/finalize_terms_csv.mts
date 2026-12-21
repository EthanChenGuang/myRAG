// Plan 08.1-12 (G12-1, gates paragraph 81): turn names.json of build_terms_csv.py --names-json into the import CSV with the
// import's own term normalisation (termKey of src/lib/rag/terminology/matcher.ts), so the dry run reports no issue. Rules, in
// order and each counted: substances that differ only in letter case are merged; per substance, names whose key equals the substance's key or repeats are dropped; a name key under two
// substances is dropped from both; a name key equal to another substance's key is dropped; one row per substance with at most 16
// names (the rest dropped and counted); a substance left without names is dropped. Prints counts only.
//   npx tsx eval-medical/phase-08.1/scripts/finalize_terms_csv.mts <names.json> <out dir>
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { termKey } from '../../../src/lib/rag/terminology/matcher.ts';

const [namesPath, outDir] = process.argv.slice(2);
const src = JSON.parse(readFileSync(namesPath, 'utf8')) as { canonicals: Record<string, string[]>; dropped_ambiguous: number; dropped_long: number };
// The import keys a row by the lower-cased substance: substances that differ only in case are one row (first spelling kept).
let mergedCase = 0;
const byLower = new Map<string, string>();
for (const c of Object.keys(src.canonicals).sort()) {
  const first = byLower.get(c.toLowerCase());
  if (first === undefined) { byLower.set(c.toLowerCase(), c); continue; }
  src.canonicals[first] = [...src.canonicals[first]!, ...src.canonicals[c]!];
  delete src.canonicals[c];
  mergedCase += 1;
}
const canon = Object.keys(src.canonicals).sort();
const canonKey = new Map(canon.map((c) => [c, termKey(c)]));
const keyToCanons = new Map<string, Set<string>>();
for (const c of canon) keyToCanons.set(canonKey.get(c)!, (keyToCanons.get(canonKey.get(c)!) ?? new Set()).add(c));
let sameOrRepeat = 0;
const perCanon = new Map<string, { name: string; key: string }[]>();
const nameKeyOwners = new Map<string, Set<string>>();
for (const c of canon) {
  const seen = new Set<string>();
  const kept: { name: string; key: string }[] = [];
  for (const name of src.canonicals[c]!) {
    const key = termKey(name);
    if (key === '' || key === canonKey.get(c) || seen.has(key)) { sameOrRepeat += 1; continue; }
    seen.add(key);
    kept.push({ name, key });
    nameKeyOwners.set(key, (nameKeyOwners.get(key) ?? new Set()).add(c));
  }
  perCanon.set(c, kept);
}
let twoSubstances = 0, chain = 0, capped = 0, emptied = 0;
const rows: string[][] = [];
for (const c of canon) {
  let kept = perCanon.get(c)!;
  kept = kept.filter((v) => { if ((nameKeyOwners.get(v.key)?.size ?? 0) > 1) { twoSubstances += 1; return false; } return true; });
  kept = kept.filter((v) => { const owners = keyToCanons.get(v.key); if (owners && [...owners].some((o) => o !== c)) { chain += 1; return false; } return true; });
  if (kept.length > 16) { capped += kept.length - 16; kept = kept.slice(0, 16); }
  if (kept.length === 0) { emptied += 1; continue; }
  rows.push([c, kept.map((v) => v.name).join('|'), 'it', 'alias', 'one_way', 'true', '', '', '']);
}
const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const header = 'canonical,variants,language,kind,mode,enabled,note,source_language,target_language';
const text = [header, ...rows.map((r) => r.map(esc).join(','))].join('\n') + '\n';
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/batch-00.csv`, text);
const variants = rows.reduce((n, r) => n + r[1]!.split('|').length, 0);
console.log(`dictionary build: entries=${rows.length} variants=${variants} dropped ambiguous=${src.dropped_ambiguous + twoSubstances} dropped long=${src.dropped_long} batches=1`);
console.log(`dictionary csv sha256: ${createHash('sha256').update(text).digest('hex')}`);
console.log(`(prose) substances merged by case=${mergedCase} dropped equal-or-repeated=${sameOrRepeat} two substances after normalisation=${twoSubstances} chain=${chain} over 16=${capped} substances left empty=${emptied} bytes=${Buffer.byteLength(text)}`);
