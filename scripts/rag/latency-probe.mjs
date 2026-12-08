#!/usr/bin/env node
// Round-trip latency probe (Phase 8, D-30). Node built-ins only; never sends a credential to a target.
import http from 'node:http';
import https from 'node:https';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const REQUEST_TIMEOUT_MS = 10_000;

export function nearestRank(values, quantile) {
  if (!Array.isArray(values) || values.length === 0) return null;
  const ordered = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil(quantile * ordered.length));
  return ordered[rank - 1];
}

export function parseTarget(target, { allowLoopbackHttp = false } = {}) {
  let url;
  try {
    url = new URL(target);
  } catch {
    throw new Error('target must be an https URL');
  }
  if (url.username || url.password) throw new Error('target must be an https URL without credentials');
  if (url.protocol === 'https:') return url;
  if (url.protocol === 'http:' && allowLoopbackHttp && url.hostname === '127.0.0.1') return url;
  throw new Error('target must be an https URL');
}

function roundTrip(url, agent) {
  const mod = url.protocol === 'https:' ? https : http;
  return new Promise((resolve) => {
    const start = performance.now();
    const req = mod.request(
      url,
      { method: 'GET', agent, headers: { 'user-agent': 'latency-probe', accept: '*/*' } },
      (res) => {
        res.on('data', () => {});
        res.on('end', () => resolve({ ok: true, status: res.statusCode, ms: performance.now() - start }));
        res.on('error', () => resolve({ ok: false }));
      },
    );
    req.setTimeout(REQUEST_TIMEOUT_MS, () => req.destroy(new Error('timeout')));
    req.on('error', () => resolve({ ok: false }));
    req.end();
  });
}

export async function probe({ target, n, reuse, allowLoopbackHttp = false }) {
  const url = parseTarget(target, { allowLoopbackHttp });
  const count = Number(n);
  if (!Number.isInteger(count) || count < 1) throw new Error('n must be a positive integer');
  const Agent = url.protocol === 'https:' ? https.Agent : http.Agent;
  const shared = reuse ? new Agent({ keepAlive: true, maxSockets: 1 }) : null;
  const times = [];
  const statuses = {};
  let errors = 0;
  try {
    for (let i = 0; i < count; i += 1) {
      const agent = shared ?? new Agent({ keepAlive: false });
      const r = await roundTrip(url, agent);
      if (!shared) agent.destroy();
      if (r.ok) {
        times.push(r.ms);
        statuses[r.status] = (statuses[r.status] ?? 0) + 1;
      } else {
        errors += 1;
      }
    }
  } finally {
    shared?.destroy();
  }
  const round = (v) => (v === null ? null : Math.round(v * 100) / 100);
  return {
    n: count,
    p50_ms: round(nearestRank(times, 0.5)),
    p95_ms: round(nearestRank(times, 0.95)),
    errors,
    statuses,
  };
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (!key.startsWith('--')) throw new Error(`unexpected argument ${key}`);
    out[key.slice(2)] = argv[i + 1];
    i += 1;
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.target) throw new Error('usage: latency-probe.mjs --target <https url> --n <count> --reuse on|off');
  if (args.reuse !== undefined && args.reuse !== 'on' && args.reuse !== 'off') throw new Error('--reuse must be on or off');
  const result = await probe({ target: args.target, n: Number(args.n ?? 20), reuse: args.reuse !== 'off' });
  process.stdout.write(`${JSON.stringify({ reuse: args.reuse !== 'off', ...result })}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    process.stderr.write(`[Latency Probe] ${err.message}\n`);
    process.exit(2);
  });
}
