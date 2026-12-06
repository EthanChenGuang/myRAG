#!/usr/bin/env node
// Probe server for a candidate sidecar host (Phase 8, plan 08-18). Node built-ins only.
// Env: PROBE_SECRET (32+ chars), PROBE_TARGETS (comma-separated allowed https URLs), PORT.
// Replies carry timings and status counts only, never a target's body or headers.
import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { parseTarget, probe } from './latency-probe.mjs';

const MIN_SECRET_LENGTH = 32;
const MAX_N = 200;

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

function secretMatches(expected, given) {
  if (typeof given !== 'string') return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createProbeServer({ secret = '', targets = [], allowLoopbackHttp = false } = {}) {
  const allowed = new Set();
  for (const t of targets) {
    try {
      allowed.add(parseTarget(t, { allowLoopbackHttp }).href);
    } catch {
      // A target that is not https (or loopback http when allowed) is never served.
    }
  }
  const secretOk = typeof secret === 'string' && secret.length >= MIN_SECRET_LENGTH;

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://probe.local');
      if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true });
      if (req.method !== 'GET' || url.pathname !== '/probe') return send(res, 404, { error: 'not_found' });
      if (!secretOk) return send(res, 503, { error: 'not_configured' });
      if (!secretMatches(secret, req.headers['x-probe-secret'])) return send(res, 401, { error: 'unauthorized' });

      let target;
      try {
        target = parseTarget(url.searchParams.get('target') ?? '', { allowLoopbackHttp }).href;
      } catch {
        return send(res, 400, { error: 'target_not_allowed' });
      }
      if (!allowed.has(target)) return send(res, 400, { error: 'target_not_allowed' });
      const nRaw = url.searchParams.get('n') ?? '';
      const n = /^\d+$/.test(nRaw) ? Number(nRaw) : NaN;
      if (!Number.isInteger(n) || n < 1 || n > MAX_N) return send(res, 400, { error: 'invalid_n' });
      const reuseRaw = url.searchParams.get('reuse');
      if (reuseRaw !== 'on' && reuseRaw !== 'off') return send(res, 400, { error: 'invalid_reuse' });

      const out = await probe({ target, n, reuse: reuseRaw === 'on', allowLoopbackHttp });
      return send(res, 200, {
        n: out.n,
        reuse: reuseRaw === 'on',
        p50_ms: out.p50_ms,
        p95_ms: out.p95_ms,
        errors: out.errors,
        statuses: out.statuses,
      });
    } catch {
      return send(res, 500, { error: 'probe_failed' });
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const server = createProbeServer({
    secret: process.env.PROBE_SECRET ?? '',
    targets: (process.env.PROBE_TARGETS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  });
  const port = Number(process.env.PORT ?? 8080);
  server.listen(port, () => {
    process.stdout.write(`[Latency Probe] listening on ${port}\n`);
  });
}
