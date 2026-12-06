#!/usr/bin/env node
// Merge <VERIFY_OUT>/<device>/*.json into <VERIFY_OUT>/matrix.md (device, suite, check, pass/fail, note).
const fs = require('node:fs'); const path = require('node:path'); const { OUT_ROOT } = require('./lib.cjs');
const rows = [];
for (const device of fs.readdirSync(OUT_ROOT).filter((d) => fs.statSync(path.join(OUT_ROOT, d)).isDirectory()).sort()) {
  const dir = path.join(OUT_ROOT, device);
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    for (const r of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) {
      rows.push(`| ${device} | ${f.replace('.json', '')} | ${r.id} | ${r.status.toUpperCase()} | ${String(r.note).replace(/\|/g, '/')} |`);
    }
  }
}
fs.writeFileSync(path.join(OUT_ROOT, 'matrix.md'), ['| device | suite | check | result | note |', '|---|---|---|---|---|', ...rows].join('\n') + '\n');
const failed = rows.filter((r) => r.includes('| FAIL |')).length;
console.log(`matrix: ${rows.length} rows, ${failed} fail -> ${path.join(OUT_ROOT, 'matrix.md')}`);
