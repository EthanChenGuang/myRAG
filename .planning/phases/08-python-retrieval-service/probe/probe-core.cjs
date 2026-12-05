// Latency probe core (CommonJS copy of scripts/rag/latency-probe.mjs for Lambda and Azure). Node built-ins only.
const http = require('node:http');
const https = require('node:https');
const { performance } = require('node:perf_hooks');
const { timingSafeEqual } = require('node:crypto');

function nearestRank(values, q) {
  if (!values.length) return null;
  const o = [...values].sort((a, b) => a - b);
  return o[Math.max(1, Math.ceil(q * o.length)) - 1];
}

function roundTrip(url, agent) {
  return new Promise((resolve) => {
    const start = performance.now();
    const req = https.request(url, { method: 'GET', agent, headers: { 'user-agent': 'latency-probe', accept: '*/*' } }, (res) => {
      res.on('data', () => {});
      res.on('end', () => resolve({ ok: true, status: res.statusCode, ms: performance.now() - start }));
      res.on('error', () => resolve({ ok: false }));
    });
    req.setTimeout(10000, () => req.destroy(new Error('timeout')));
    req.on('error', () => resolve({ ok: false }));
    req.end();
  });
}

async function probe(target, n, reuse) {
  const url = new URL(target);
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('https only');
  const shared = reuse ? new https.Agent({ keepAlive: true, maxSockets: 1 }) : null;
  const times = [];
  const statuses = {};
  let errors = 0;
  for (let i = 0; i < n; i += 1) {
    const agent = shared || new https.Agent({ keepAlive: false });
    const r = await roundTrip(url, agent);
    if (!shared) agent.destroy();
    if (r.ok) { times.push(r.ms); statuses[r.status] = (statuses[r.status] || 0) + 1; } else errors += 1;
  }
  if (shared) shared.destroy();
  const rd = (v) => (v === null ? null : Math.round(v * 100) / 100);
  return { n, p50_ms: rd(nearestRank(times, 0.5)), p95_ms: rd(nearestRank(times, 0.95)), errors, statuses };
}

async function runAll() {
  const targets = (process.env.PROBE_TARGETS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const rows = [];
  for (let i = 0; i < targets.length; i += 1) {
    for (const reuse of [true, false]) {
      try { rows.push({ target_index: i, reuse, ...(await probe(targets[i], 100, reuse)) }); }
      catch { rows.push({ target_index: i, reuse, error: 'probe_failed' }); }
    }
  }
  return { at: new Date().toISOString(), rows };
}

function secretOk(given) {
  const s = process.env.PROBE_SECRET || '';
  if (s.length < 32 || typeof given !== 'string') return false;
  const a = Buffer.from(s); const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

module.exports = { nearestRank, probe, runAll, secretOk, http };
