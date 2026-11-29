// Orchestrator-side structural check of the Phase 05.4 plans. Reads frontmatter only.
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const files = fs.readdirSync(dir).filter(f => /^05\.4-\d+-PLAN\.md$/.test(f)).sort();
const plans = {};
const problems = [];
function fm(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  return m ? m[1] : null;
}
function listField(block, key) {
  // inline [a, b] or block list
  const inline = block.match(new RegExp('^' + key + ':\\s*\\[(.*)\\]\\s*$', 'm'));
  if (inline) return inline[1].split(',').map(s => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  const lines = block.split('\n');
  const i = lines.findIndex(l => l.startsWith(key + ':'));
  if (i < 0) return null;
  const out = [];
  for (let j = i + 1; j < lines.length; j++) {
    const l = lines[j];
    const mm = l.match(/^\s+-\s+(.*)$/);
    if (mm) out.push(mm[1].trim().replace(/^["']|["']$/g, ''));
    else if (/^\S/.test(l)) break;
  }
  return out;
}
for (const f of files) {
  const text = fs.readFileSync(path.join(dir, f), 'utf8');
  const block = fm(text);
  const id = f.replace('-PLAN.md', '');
  if (!block) { problems.push(`${id}: no frontmatter`); continue; }
  const wave = Number((block.match(/^wave:\s*(\d+)/m) || [])[1]);
  const autonomous = (block.match(/^autonomous:\s*(\w+)/m) || [])[1];
  const deps = listField(block, 'depends_on') || [];
  const filesMod = listField(block, 'files_modified') || [];
  const reqs = listField(block, 'requirements') || [];
  const tasks = (text.match(/<task\b/g) || []).length;
  const closed = (text.match(/<\/task>/g) || []).length;
  const autos = (text.match(/<automated>/g) || []).length;
  const fails = (text.match(/<fails_when>/g) || []).length;
  const readFirst = (text.match(/<read_first>/g) || []).length;
  const acc = (text.match(/<acceptance_criteria>/g) || []).length;
  const autoTasks = (text.match(/<task type="(auto|tracer)"/g) || []).length;
  const blockingHuman = (text.match(/gate="blocking-human"/g) || []).length;
  const checkpoints = (text.match(/<task type="checkpoint:/g) || []).length;
  const threatIds = [...new Set(text.match(/T-05\.4-[0-9A-Z]+/g) || [])];
  plans[id] = { id, wave, autonomous, deps, filesMod, reqs, tasks, closed, autos, fails, readFirst, acc, autoTasks, blockingHuman, checkpoints, threatIds,
    hasThreat: /<threat_model>/.test(text), hasArtifacts: /## Artifacts this phase produces/.test(text), hasOutput: /<output>/.test(text),
    hasObjective: /<objective>/.test(text), hasMust: /^must_haves:/m.test(block), hasTruths: /^\s+truths:/m.test(block), hasProhib: /^\s+prohibitions:/m.test(block),
    emdash: (text.match(/—/g) || []).length, bytes: text.length };
}
const ids = Object.keys(plans);
// structural
for (const p of Object.values(plans)) {
  if (!Number.isInteger(p.wave)) problems.push(`${p.id}: wave missing`);
  if (p.tasks !== p.closed) problems.push(`${p.id}: ${p.tasks} <task> vs ${p.closed} </task>`);
  if (p.tasks > 3) problems.push(`${p.id}: ${p.tasks} tasks (${p.checkpoints} checkpoints)`);
  if (p.autos !== p.fails) problems.push(`${p.id}: ${p.autos} <automated> vs ${p.fails} <fails_when>`);
  if (p.readFirst < p.autoTasks) problems.push(`${p.id}: read_first ${p.readFirst} < auto tasks ${p.autoTasks}`);
  if (p.acc < p.autoTasks) problems.push(`${p.id}: acceptance_criteria ${p.acc} < auto tasks ${p.autoTasks}`);
  for (const k of ['hasThreat', 'hasArtifacts', 'hasOutput', 'hasObjective', 'hasMust', 'hasTruths']) if (!p[k]) problems.push(`${p.id}: ${k} false`);
  if (p.autonomous === 'false' && p.blockingHuman === 0) problems.push(`${p.id}: autonomous false but no blocking-human gate`);
  if (p.autonomous === 'true' && p.checkpoints > 0) problems.push(`${p.id}: autonomous true but has ${p.checkpoints} checkpoint task(s)`);
  if (p.checkpoints !== p.blockingHuman && p.checkpoints > 0) problems.push(`${p.id}: ${p.checkpoints} checkpoints vs ${p.blockingHuman} blocking-human gates`);
  if (!p.reqs.length) problems.push(`${p.id}: no requirements`);
  if (!p.filesMod.length) problems.push(`${p.id}: no files_modified`);
  for (const d of p.deps) {
    if (d.startsWith('05.4-') && !plans[d]) problems.push(`${p.id}: depends on missing ${d}`);
  }
  const inPhase = p.deps.filter(d => plans[d]);
  const expect = inPhase.length ? Math.max(...inPhase.map(d => plans[d].wave)) + 1 : 1;
  if (p.wave !== expect) problems.push(`${p.id}: wave ${p.wave} but highest dependency implies ${expect}`);
  const num = p.id.split('-')[1];
  for (const t of p.threatIds) { if (t === 'T-05.4-SC') continue; if (!t.startsWith('T-05.4-' + num)) problems.push(`${p.id}: threat id ${t} outside own range`); }
}
// cycles + reachability
const reach = {};
function anc(id, seen = new Set()) {
  if (reach[id]) return reach[id];
  const out = new Set();
  for (const d of plans[id].deps.filter(d => plans[d])) {
    if (seen.has(d)) { problems.push(`cycle via ${id} -> ${d}`); continue; }
    out.add(d); seen.add(d);
    for (const a of anc(d, new Set(seen))) out.add(a);
  }
  return (reach[id] = out);
}
ids.forEach(i => anc(i));
// file overlaps
const byFile = {};
for (const p of Object.values(plans)) for (const f of p.filesMod) (byFile[f] ||= []).push(p.id);
for (const [f, ps] of Object.entries(byFile)) {
  if (ps.length < 2) continue;
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const a = ps[i], b = ps[j];
    if (plans[a].wave === plans[b].wave) problems.push(`same wave ${plans[a].wave}: ${a} and ${b} both modify ${f}`);
    else if (!reach[a].has(b) && !reach[b].has(a)) problems.push(`unordered: ${a} (w${plans[a].wave}) and ${b} (w${plans[b].wave}) both modify ${f}`);
  }
}
// threat id duplicates
const tAll = {};
for (const p of Object.values(plans)) for (const t of p.threatIds) if (t !== 'T-05.4-SC') (tAll[t] ||= []).push(p.id);
for (const [t, ps] of Object.entries(tAll)) if (ps.length > 1) problems.push(`threat id ${t} in ${ps.join(', ')}`);
// requirements
const need = ['SEC-14', 'SEC-15', 'SEC-16', 'SEC-17', 'SEC-18'];
for (const r of need) if (!Object.values(plans).some(p => p.reqs.includes(r))) problems.push(`requirement ${r} uncovered`);
const waves = {};
for (const p of Object.values(plans)) (waves[p.wave] ||= []).push(p.id.split('-')[1] + (p.autonomous === 'false' ? '*' : ''));
console.log(`plans: ${ids.length}`);
for (const w of Object.keys(waves).sort((a, b) => a - b)) console.log(`wave ${w}: ${waves[w].join(', ')}`);
if (process.argv.includes('--table')) for (const p of Object.values(plans)) console.log(`${p.id} w${p.wave} auto=${p.autonomous} tasks=${p.tasks} files=${p.filesMod.length} bytes=${p.bytes} deps=[${p.deps.join(',')}] reqs=[${p.reqs.join(',')}] emdash=${p.emdash}`);
console.log(problems.length ? `PROBLEMS (${problems.length}):\n- ` + problems.join('\n- ') : 'no structural problems');
