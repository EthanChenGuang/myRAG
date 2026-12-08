import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';

import { nearestRank, probe } from '../rag/latency-probe.mjs';
import { createProbeServer } from '../rag/latency-probe-server.mjs';

const SECRET = 'a'.repeat(40);

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return `http://127.0.0.1:${server.address().port}`;
}

async function targetServer(status = 200) {
  let connections = 0;
  let requests = 0;
  const server = http.createServer((req, res) => {
    requests += 1;
    res.writeHead(status, { 'content-type': 'text/plain', 'x-target-secret': 'target-header-value' });
    res.end('target-body-text');
  });
  server.on('connection', () => {
    connections += 1;
  });
  const url = await listen(server);
  return {
    url,
    server,
    stats: () => ({ connections, requests }),
    close: () => new Promise((r) => server.close(r)),
  };
}

async function closedPort() {
  const server = http.createServer();
  const url = await listen(server);
  await new Promise((r) => server.close(r));
  return url;
}

async function withProbeServer(opts, fn) {
  const server = createProbeServer(opts);
  const base = await listen(server);
  try {
    return await fn(base);
  } finally {
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  }
}

test('nearestRank matches the rag_eval compute_latency rule; empty list gives null', () => {
  const values = [12, 3, 7, 50, 1, 9, 30, 4, 18, 22];
  assert.equal(nearestRank(values, 0.5), 9);
  assert.equal(nearestRank(values, 0.95), 50);
  assert.equal(nearestRank([5], 0.95), 5);
  assert.equal(nearestRank([1, 2, 3], 0.5), 2);
  assert.equal(nearestRank([], 0.5), null);
});

test('probe makes n sequential requests on one connection with reuse on', async () => {
  const t = await targetServer();
  try {
    const out = await probe({ target: t.url, n: 5, reuse: true, allowLoopbackHttp: true });
    assert.equal(out.n, 5);
    assert.equal(out.errors, 0);
    assert.equal(typeof out.p50_ms, 'number');
    assert.equal(typeof out.p95_ms, 'number');
    assert.deepEqual(t.stats(), { connections: 1, requests: 5 });
  } finally {
    await t.close();
  }
});

test('probe opens n connections with reuse off', async () => {
  const t = await targetServer();
  try {
    const out = await probe({ target: t.url, n: 4, reuse: false, allowLoopbackHttp: true });
    assert.equal(out.errors, 0);
    assert.deepEqual(t.stats(), { connections: 4, requests: 4 });
  } finally {
    await t.close();
  }
});

test('a 401 answer is a completed round trip; a refused connection counts as an error', async () => {
  const t = await targetServer(401);
  try {
    const ok = await probe({ target: t.url, n: 3, reuse: true, allowLoopbackHttp: true });
    assert.equal(ok.errors, 0);
    assert.deepEqual(ok.statuses, { 401: 3 });
    assert.equal(typeof ok.p50_ms, 'number');
  } finally {
    await t.close();
  }
  const dead = await closedPort();
  const bad = await probe({ target: dead, n: 2, reuse: false, allowLoopbackHttp: true });
  assert.equal(bad.errors, 2);
  assert.equal(bad.p50_ms, null);
});

test('probe follows no redirect and refuses non-https targets unless loopback http is allowed', async () => {
  let hits = 0;
  const redirector = http.createServer((req, res) => {
    hits += 1;
    res.writeHead(302, { location: 'http://127.0.0.1:1/elsewhere' });
    res.end();
  });
  const url = await listen(redirector);
  try {
    const out = await probe({ target: url, n: 2, reuse: true, allowLoopbackHttp: true });
    assert.deepEqual(out.statuses, { 302: 2 });
    assert.equal(hits, 2);
  } finally {
    await new Promise((r) => redirector.close(r));
  }
  await assert.rejects(probe({ target: url, n: 1, reuse: true }), /https/);
  await assert.rejects(probe({ target: 'http://example.invalid', n: 1, reuse: true, allowLoopbackHttp: true }), /https/);
  await assert.rejects(probe({ target: 'ftp://127.0.0.1/', n: 1, reuse: true, allowLoopbackHttp: true }), /https/);
});

test('server refuses a request without the secret header (401)', async () => {
  const t = await targetServer();
  try {
    await withProbeServer({ secret: SECRET, targets: [t.url], allowLoopbackHttp: true }, async (base) => {
      const q = `/probe?target=${encodeURIComponent(t.url)}&n=2&reuse=on`;
      assert.equal((await fetch(base + q)).status, 401);
      assert.equal((await fetch(base + q, { headers: { 'x-probe-secret': 'b'.repeat(40) } })).status, 401);
      assert.equal(t.stats().requests, 0);
    });
  } finally {
    await t.close();
  }
});

test('server answers 503 when the configured secret is shorter than 32 characters', async () => {
  const short = 'c'.repeat(31);
  await withProbeServer({ secret: short, targets: ['https://example.com'] }, async (base) => {
    const res = await fetch(`${base}/probe?target=${encodeURIComponent('https://example.com')}&n=1&reuse=on`, {
      headers: { 'x-probe-secret': short },
    });
    assert.equal(res.status, 503);
  });
  await withProbeServer({ secret: '', targets: [] }, async (base) => {
    assert.equal((await fetch(`${base}/probe?target=x&n=1&reuse=on`)).status, 503);
  });
});

test('server answers 400 for a target outside the allow-list or bad n/reuse', async () => {
  const t = await targetServer();
  try {
    await withProbeServer({ secret: SECRET, targets: [t.url], allowLoopbackHttp: true }, async (base) => {
      const h = { headers: { 'x-probe-secret': SECRET } };
      const other = 'https://other.example.com';
      assert.equal((await fetch(`${base}/probe?target=${encodeURIComponent(other)}&n=1&reuse=on`, h)).status, 400);
      assert.equal((await fetch(`${base}/probe?target=${encodeURIComponent(t.url)}&n=0&reuse=on`, h)).status, 400);
      assert.equal((await fetch(`${base}/probe?target=${encodeURIComponent(t.url)}&n=201&reuse=on`, h)).status, 400);
      assert.equal((await fetch(`${base}/probe?target=${encodeURIComponent(t.url)}&n=2&reuse=maybe`, h)).status, 400);
      assert.equal(t.stats().requests, 0);
    });
  } finally {
    await t.close();
  }
});

test('server returns timings and status counts only, never the target body or headers', async () => {
  const t = await targetServer();
  try {
    await withProbeServer({ secret: SECRET, targets: [t.url], allowLoopbackHttp: true }, async (base) => {
      const res = await fetch(`${base}/probe?target=${encodeURIComponent(t.url)}&n=3&reuse=off`, {
        headers: { 'x-probe-secret': SECRET },
      });
      assert.equal(res.status, 200);
      const text = await res.text();
      assert.ok(!text.includes('target-body-text'));
      assert.ok(!text.includes('target-header-value'));
      assert.equal(res.headers.get('x-target-secret'), null);
      const body = JSON.parse(text);
      assert.deepEqual(Object.keys(body).sort(), ['errors', 'n', 'p50_ms', 'p95_ms', 'reuse', 'statuses']);
      assert.equal(body.n, 3);
      assert.deepEqual(body.statuses, { 200: 3 });
      assert.equal(t.stats().connections, 3);
      const health = await fetch(`${base}/health`);
      assert.equal(health.status, 200);
    });
  } finally {
    await t.close();
  }
});

test('server never accepts a loopback http target unless explicitly allowed', async () => {
  const t = await targetServer();
  try {
    await withProbeServer({ secret: SECRET, targets: [t.url] }, async (base) => {
      const res = await fetch(`${base}/probe?target=${encodeURIComponent(t.url)}&n=1&reuse=on`, {
        headers: { 'x-probe-secret': SECRET },
      });
      assert.equal(res.status, 400);
      assert.equal(t.stats().requests, 0);
    });
  } finally {
    await t.close();
  }
});
