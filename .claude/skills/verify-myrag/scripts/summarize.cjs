#!/usr/bin/env node
// Merge <OUT>/*.json into <OUT>/matrix.md (feature, check, pass/fail, note).
const fs = require('node:fs'); const path = require('node:path'); const { OUT } = require('./lib.cjs');
const rows = [];
for (const f of fs.readdirSync(OUT).filter((f) => f.endsWith('.json')).sort()) {
  for (const r of JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8'))) rows.push(`| ${f.replace('.json', '')} | ${r.id} | ${r.status.toUpperCase()} | ${String(r.note).replace(/\|/g, '/')} |`);
}
fs.writeFileSync(path.join(OUT, 'matrix.md'), ['| suite | check | result | note |', '|---|---|---|---|', ...rows].join('\n') + '\n');
console.log(`matrix: ${rows.length} rows -> ${path.join(OUT, 'matrix.md')}`);
