#!/usr/bin/env node
// A signed-out visitor must not call the signed-in data APIs (/api/chats, /api/folders): each answers 401 and logs a
// console error on every public page. Read-only (non-GET requests are aborted), so it also runs against a deployed URL.
// Usage: [VERIFY_BASE_URL=https://<host>] VERIFY_DEVICE=desktop|pixel7|iphone15 node signed-out-requests.cjs
const path = require('node:path');
const { OUT, BASE, launch, runSuite, assert } = require('./lib.cjs');

async function check(id, route) {
  const s = await launch();
  try {
    const hits = [];
    await s.page.route('**/*', (r) => (['GET', 'HEAD', 'OPTIONS'].includes(r.request().method()) ? r.continue() : r.abort()));
    s.page.on('request', (r) => { const p = new URL(r.url()).pathname; if (/^\/api\/(chats|folders)(\/|$)/.test(p)) hits.push(p); });
    await s.page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await s.page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await s.page.waitForTimeout(2000);
    await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
    assert(hits.length === 0, `signed-out ${route} called ${[...new Set(hits)].join(', ')}`);
    return `final ${new URL(s.page.url()).pathname}`;
  } finally { await s.browser.close(); }
}

const checks = {
  'signed-out-auth-no-private-api': (id) => check(id, '/auth'),
  'signed-out-pricing-no-private-api': (id) => check(id, '/pricing'),
};
const only = process.argv.slice(2);
runSuite('signed-out-requests', checks, only.length ? only : null).then((f) => process.exit(f ? 1 : 0));
