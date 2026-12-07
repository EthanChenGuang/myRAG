#!/usr/bin/env node
// Page-level checks: every customer route loads, throws no page error, has no horizontal scroll at 390 px,
// and shows its key control. Read-only: no form is submitted to a real backend (auth goes to the stub or, with
// VERIFY_READONLY=1, is not submitted at all).
const path = require('node:path');
const { act, BASE, OUT, launch, runSuite, assert } = require('./lib.cjs');
const READONLY = process.env.VERIFY_READONLY === '1';

async function visit(route, { mobile = false, expect: want, id, status: wantStatus }) {
  const s = await launch({ mobile });
  try {
    const resp = await s.page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 45000 });
    const status = resp ? resp.status() : 0;
    await s.page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await s.page.waitForTimeout(1200);
    const overflow = await s.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await s.page.screenshot({ path: path.join(OUT, `page-${id}.png`), fullPage: false });
    const text = (await s.page.locator('body').innerText()).slice(0, 4000);
    if (want) await want(s.page, text);
    assert(wantStatus ? status === wantStatus : status > 0 && status < 400, `HTTP ${status}`);
    assert(s.errors.length === 0, s.errors[0] || '');
    assert(overflow <= 1, `horizontal overflow ${overflow}px`);
    return `HTTP ${status}, final ${new URL(s.page.url()).pathname}`;
  } finally {
    await s.browser.close();
  }
}

const routes = {
  home: ['/', async (p) => { await p.locator('textarea[placeholder="Ask anything"]:visible, #email').first().waitFor({ timeout: 20000 }); }],
  auth: ['/auth', async (p) => { await p.locator('#email').waitFor({ timeout: 20000 }); await p.locator('#password').waitFor(); }],
  signup: ['/auth/signup', async (p) => { await p.locator('#email').waitFor({ timeout: 20000 }); }],
  'verify-email': ['/auth/verify-email', null],
  pricing: ['/pricing', null],
  'pricing-stripe': ['/pricing-stripe', null],
  'embed-window': ['/embed/window', async (p) => { await p.locator('input[placeholder^="Type your message"]').waitFor({ timeout: 20000 }); }],
  'embed-demo': ['/embed/demo', null],
  'source-unavailable': ['/source-unavailable', null],
  'shared-unknown': ['/shared/00000000-0000-4000-8000-000000000000', async (p, text) => {
    assert(!/Application error|Unhandled Runtime Error/i.test(text), 'raw error page for an unknown share link');
  }],
  'not-found': ['/this-page-does-not-exist', async (p, text) => {
    assert(/not found|404|could not be found/i.test(text), 'unknown URL shows no not-found message');
  }, 404],
};

const checks = {};
for (const [name, [route, want, status]] of Object.entries(routes)) {
  checks[name] = (id) => visit(route, { expect: want, id, status });
}

checks['no-debug-text'] = async (id) => {
  const s = await launch();
  try {
    await s.page.goto(BASE + '/auth', { waitUntil: 'domcontentloaded' });
    await s.page.waitForTimeout(1500);
    const text = await s.page.evaluate(() => {
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let out = ''; let n;
      while ((n = w.nextNode())) if (!['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(n.parentElement.tagName)) out += n.data + '\n';
      return out;
    });
    const hit = ['NotificationSound', 'Debug Info'].filter((t) => text.includes(t));
    assert(hit.length === 0, `debug text in the page: ${hit.join(', ')}`);
  } finally { await s.browser.close(); }
};

checks['auth-wrong-password-shows-error'] = async (id) => {
  if (READONLY) return 'skipped (read-only target)';
  const s = await launch();
  try {
    await s.page.goto(BASE + '/auth', { waitUntil: 'domcontentloaded' });
    await s.page.locator('#email').fill('verify-bot@example.invalid');
    await s.page.locator('#password').fill('not-the-password');
    await act(s.page.locator('form button[type="submit"]').first());
    await s.page.waitForTimeout(2500);
    const text = await s.page.locator('body').innerText();
    await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
    assert(/invalid|incorrect|wrong|error|credentials|错误|无效/i.test(text), 'no error message after a rejected sign-in');
    assert(new URL(s.page.url()).pathname === '/auth', `navigated to ${s.page.url()} after a rejected sign-in`);
  } finally { await s.browser.close(); }
};

checks['auth-empty-submit-blocked'] = async (id) => {
  const s = await launch();
  try {
    await s.page.goto(BASE + '/auth', { waitUntil: 'domcontentloaded' });
    await s.page.locator('#email').waitFor();
    const valid = await s.page.locator('#email').evaluate((el) => el.required || el.getAttribute('aria-required') === 'true');
    assert(valid, 'email field is not required');
  } finally { await s.browser.close(); }
};

const only = process.argv.slice(2);
runSuite(process.env.VERIFY_SUITE || 'pages', checks, only.length ? only : null).then((f) => process.exit(f ? 1 : 0));
