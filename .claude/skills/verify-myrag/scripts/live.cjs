#!/usr/bin/env node
// Read-only, signed-out checks for a deployed site (VERIFY_BASE_URL). No sign-in, no submit, no chat message, no
// write of any kind: only GET page loads, typing into fields without submitting, and computed-style reads.
// Usage: VERIFY_BASE_URL=https://<host> VERIFY_DEVICE=desktop|pixel7|iphone15 node live.cjs [checkId ...]
const path = require('node:path');
const { BASE, OUT, DEVICE, act, launch, runSuite, assert } = require('./lib.cjs');
if (!/^https:\/\//.test(BASE)) { console.error('live.cjs is for a deployed https site; set VERIFY_BASE_URL'); process.exit(2); }

function contrast(fg, bg) {
  const lum = (c) => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

/** Fail closed on any non-GET request the page makes, so a check can never write. */
async function readOnlyPage(opts = {}) {
  const s = await launch(opts);
  s.writes = [];
  s.consoleErrors = [];
  s.page.on('console', (m) => { if (m.type() === 'error') s.consoleErrors.push(m.text().slice(0, 200)); });
  await s.page.route('**/*', (route) => {
    const req = route.request();
    const m = req.method();
    // Supabase auth token refresh and analytics beacons are POSTs; none is needed signed out, so all are refused.
    if (m !== 'GET' && m !== 'HEAD' && m !== 'OPTIONS') { s.writes.push(`${m} ${new URL(req.url()).pathname}`); return route.abort(); }
    return route.continue();
  });
  return s;
}

async function visit(id, route, fn, { stays = false } = {}) {
  const s = await readOnlyPage();
  try {
    const resp = await s.page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await s.page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await s.page.waitForTimeout(1200);
    const out = fn ? await fn(s, resp) : '';
    if (stays) {
      const final = new URL(s.page.url()).pathname;
      assert(final === route, `signed-out visitor to ${route} was sent to ${final}`);
    }
    const overflow = await s.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
    assert(s.errors.length === 0, s.errors[0] || '');
    assert(overflow <= 1, `horizontal overflow ${overflow}px`);
    const notes = [];
    if (out) notes.push(out);
    if (s.consoleErrors.length) notes.push(`console errors: ${s.consoleErrors.length} (first: ${s.consoleErrors[0]})`);
    if (s.writes.length) notes.push(`blocked non-GET: ${[...new Set(s.writes)].join(', ')}`);
    return notes.join('; ');
  } finally { await s.browser.close(); }
}

const checks = {
  'signed-out-root-redirects-to-auth': (id) => visit(id, '/', async (s) => {
    await s.page.waitForURL(/\/auth/, { timeout: 15000 }).catch(() => {});
    const p = new URL(s.page.url()).pathname;
    assert(p.startsWith('/auth'), `signed-out / ended on ${p}`);
    return `-> ${p}`;
  }),
  'auth-page-renders-and-accepts-typing': (id) => visit(id, '/auth', async (s) => {
    const email = s.page.locator('#email'); const pw = s.page.locator('#password');
    await email.waitFor({ timeout: 20000 }); await pw.waitFor();
    await act(email); await email.pressSequentially('reader@example.invalid', { delay: 5 });
    await act(pw); await pw.pressSequentially('not-submitted', { delay: 5 });
    assert((await email.inputValue()) === 'reader@example.invalid', 'email field lost typing');
    const submit = await s.page.locator('form button[type="submit"]').first().boundingBox();
    assert(submit && submit.height >= 32, 'sign-in button missing or tiny');
    return `submit ${Math.round(submit.width)}x${Math.round(submit.height)} (not pressed)`;
  }),
  'auth-paste-into-email': (id) => visit(id, '/auth', async (s) => {
    const email = s.page.locator('#email'); await email.waitFor({ timeout: 20000 });
    await act(email);
    await s.page.evaluate(() => navigator.clipboard.writeText('pasted@example.invalid')).catch(() => {});
    await s.page.keyboard.press('Control+V');
    await s.page.waitForTimeout(300);
    const v = await email.inputValue();
    assert(v === 'pasted@example.invalid', `after paste the email field holds ${JSON.stringify(v)}`);
  }),
  'auth-ime-enter-does-not-submit': (id) => visit(id, '/auth', async (s) => {
    const pw = s.page.locator('#password'); await pw.waitFor({ timeout: 20000 });
    await s.page.locator('#email').fill('reader@example.invalid');
    await pw.fill('x');
    await pw.evaluate((el) => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, isComposing: true, bubbles: true, cancelable: true })));
    await s.page.waitForTimeout(800);
    assert(s.writes.length === 0, `IME Enter triggered ${s.writes.join(', ')}`);
  }),
  'signup-renders': (id) => visit(id, '/auth/signup', async (s) => { await s.page.locator('#email').waitFor({ timeout: 20000 }); }),
  'verify-email-renders': (id) => visit(id, '/auth/verify-email'),
  'pricing-renders': (id) => visit(id, '/pricing', null, { stays: true }),
  'pricing-stripe-renders': (id) => visit(id, '/pricing-stripe', null, { stays: true }),
  'source-unavailable-renders': (id) => visit(id, '/source-unavailable', null, { stays: true }),
  'embed-window-stays': (id) => visit(id, '/embed/window', null, { stays: true }),
  'embed-demo-stays': (id) => visit(id, '/embed/demo', null, { stays: true }),
  'shared-unknown-friendly': (id) => visit(id, '/shared/00000000-0000-4000-8000-000000000000', async (s) => {
    const text = await s.page.locator('body').innerText();
    assert(!/Application error|Unhandled Runtime Error/i.test(text), 'raw error page for an unknown share link');
  }, { stays: true }),
  'no-debug-text': (id) => visit(id, '/auth', async (s) => {
    // Debug UI must not reach customers: no 'NotificationSound: Ready' badge, no 'Debug Info' disclosure (read by
    // screen readers even when visually hidden, so check textContent, not visibility).
    const text = await s.page.evaluate(() => {
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let out = ''; let n;
      while ((n = w.nextNode())) if (!['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(n.parentElement.tagName)) out += n.data + '\n';
      return out;
    });
    const hit = ['NotificationSound', 'Debug Info'].filter((t) => text.includes(t));
    assert(hit.length === 0, `debug text in the page: ${hit.join(', ')}`);
  }),
  'not-found-404': (id) => visit(id, '/this-page-does-not-exist', async (s, resp) => {
    assert(resp && resp.status() === 404, `HTTP ${resp && resp.status()}`);
  }),
  'theme-first-visit-light-os': async (id) => {
    const s = await readOnlyPage();
    try {
      await s.page.emulateMedia({ colorScheme: 'light' });
      await s.page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.__first = document.documentElement.classList.contains('dark') ? 'dark' : 'light'; }));
      await s.page.goto(BASE + '/auth', { waitUntil: 'domcontentloaded' });
      await s.page.waitForTimeout(1500);
      const r = await s.page.evaluate(() => ({ first: window.__first, settled: document.documentElement.classList.contains('dark') ? 'dark' : 'light', stored: localStorage.getItem('ui-theme') }));
      assert(r.first === 'light', `light OS first visit painted ${r.first} (stored ${r.stored})`);
      return JSON.stringify(r);
    } finally { await s.browser.close(); }
  },
  'embed-window-readable-and-typable': (id) => visit(id, '/embed/window', async (s) => {
    const input = s.page.locator('input[placeholder^="Type your message"]');
    const ok = await input.waitFor({ timeout: 20000 }).then(() => true).catch(() => false);
    if (!ok) {
      const text = (await s.page.locator('body').innerText()).slice(0, 300);
      assert(!/NEXT_PUBLIC_/.test(text), 'embed error screen shows setting names to visitors');
      const final = new URL(s.page.url()).pathname;
      const script = await s.page.request.get(BASE + '/embed/chat.js');
      assert(script.status() === 403 || final === '/embed/window', `embed is enabled but /embed/window sent the visitor to ${final}`);
      return `not applicable: embed disabled (/embed/chat.js ${script.status()}); window shows ${final}`;
    }
    const greeting = s.page.locator('.text-sm').first();
    const c = await greeting.evaluate((el) => { let b = el; while (b && getComputedStyle(b).backgroundColor === 'rgba(0, 0, 0, 0)') b = b.parentElement; return { fg: getComputedStyle(el).color, bg: b ? getComputedStyle(b).backgroundColor : 'rgb(255,255,255)' }; });
    const ratio = contrast(c.fg, c.bg);
    await act(input); await input.pressSequentially('typed, not sent', { delay: 5 });
    assert((await input.inputValue()) === 'typed, not sent', 'embed input lost typing');
    assert(ratio >= 4.5, `greeting contrast ${ratio.toFixed(2)}:1 (${c.fg} on ${c.bg})`);
    return `greeting ${ratio.toFixed(1)}:1; typed without sending`;
  }),
  'embed-script-injects-launcher': async (id) => {
    const s = await readOnlyPage();
    const probe = await s.page.request.get(BASE + '/embed/chat.js');
    if (probe.status() === 403) { await s.browser.close(); return 'not applicable: embed disabled on this deployment (/embed/chat.js 403)'; }
    try {
      await s.page.goto(BASE + '/source-unavailable', { waitUntil: 'domcontentloaded' });
      await s.page.evaluate((src) => { const el = document.createElement('script'); el.src = src; el.async = true; document.body.appendChild(el); }, BASE + '/embed/chat.js');
      const present = await s.page.locator('#myrag-widget-container').waitFor({ state: 'attached', timeout: 15000 }).then(() => true).catch(() => false);
      await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
      assert(present, 'no widget container injected by /embed/chat.js');
      assert(s.errors.length === 0, s.errors[0] || '');
      return `launcher buttons=${await s.page.locator('#myrag-widget-container button').count()}`;
    } finally { await s.browser.close(); }
  },
  'embed-live-config-has-no-debug': async () => {
    const s = await readOnlyPage();
    try {
      const r = await s.page.request.get(BASE + '/api/config/embed/live');
      const j = await r.json().catch(() => ({}));
      assert(!('debug' in j), `live config response carries a debug block: keys ${Object.keys(j.debug || {}).join(',')}`);
      return `HTTP ${r.status()}`;
    } finally { await s.browser.close(); }
  },
};

const only = process.argv.slice(2);
runSuite('live', checks, only.length ? only : null).then((f) => process.exit(f ? 1 : 0));
