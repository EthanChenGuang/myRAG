// Shared helpers for the verify-myrag checks. Plain Playwright (preinstalled Chromium), no test runner.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.env.VERIFY_BASE_URL || 'http://127.0.0.1:3100';
const OUT = process.env.VERIFY_OUT || path.resolve(__dirname, '../../../../artifacts/verify-myrag');
fs.mkdirSync(OUT, { recursive: true });

// A canned AI SDK v6 UI-message stream; no model is called.
function sseBody(text, { delayMs = 0 } = {}) {
  const parts = [
    { type: 'start', messageId: 'verify-msg' },
    { type: 'start-step' },
    { type: 'text-start', id: 't1' },
    ...text.match(/.{1,12}/gs).map((d) => ({ type: 'text-delta', id: 't1', delta: d })),
    { type: 'text-end', id: 't1' },
    { type: 'finish-step' },
    { type: 'finish' },
  ];
  return { parts: parts.map((p) => `data: ${JSON.stringify(p)}\n\n`).concat('data: [DONE]\n\n'), delayMs };
}

const SSE_HEADERS = {
  'content-type': 'text/event-stream',
  'cache-control': 'no-cache',
  'x-vercel-ai-ui-message-stream': 'v1',
};

/** Stub /api/chat. `answers` is consumed in order; the last one repeats. Records every request body. */
async function stubChat(page, answers, opts = {}) {
  const requests = [];
  let i = 0;
  await page.route('**/api/chat', async (route) => {
    const req = route.request();
    if (req.method() !== 'POST') return route.continue();
    let body = null;
    try { body = req.postDataJSON(); } catch { body = req.postData(); }
    requests.push(body);
    const answer = answers[Math.min(i, answers.length - 1)];
    i += 1;
    if (answer && answer.status) {
      return route.fulfill({ status: answer.status, contentType: 'application/json', body: JSON.stringify({ error: answer.error || 'stub error' }) });
    }
    const { parts } = sseBody(answer.text || answer, opts);
    if (opts.slowMs) {
      // Fulfil with the first parts only after a pause, so the UI sits in "responding" long enough to press Stop.
      await new Promise((r) => setTimeout(r, opts.slowMs));
    }
    return route.fulfill({ status: 200, headers: SSE_HEADERS, body: parts.join('') });
  });
  return requests;
}

/** Fail-soft API stubs for calls a signed-in chat page makes that the stub Supabase cannot answer usefully. */
async function stubSideCalls(page) {
  await page.route('**/api/chat/title', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"title":"Verify chat"}' }));
  await page.route('**/api/chat/followups**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"followups":[]}' }));
}

async function launch({ mobile = false, locale = 'en-US' } = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext(
    mobile
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale, deviceScaleFactor: 1 }
      : { viewport: { width: 1280, height: 800 }, locale, deviceScaleFactor: 1 },
  );
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e).slice(0, 300)}`));
  return { browser, context, page, errors };
}

async function openChat(page) {
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  const box = composer(page);
  await box.waitFor({ state: 'visible', timeout: 30000 });
  return box;
}

/** The visible chat textarea (layouts keep a hidden twin in the DOM). */
const composer = (page) => page.locator('textarea[placeholder="Ask anything"]:visible').first();
const sendButton = (page) => page.getByRole('button', { name: 'Send prompt' });
const stopButton = (page) => page.getByRole('button', { name: 'Stop generating' });

/** Tiny runner: each check returns or throws; results go to <OUT>/<suite>.json. */
async function runSuite(suite, checks, only) {
  const results = [];
  for (const [id, fn] of Object.entries(checks)) {
    if (only && !only.includes(id)) continue;
    const t0 = Date.now();
    try {
      const note = await fn(id);
      results.push({ id, status: 'pass', ms: Date.now() - t0, note: note || '' });
      console.log(`PASS ${id}${note ? ' - ' + note : ''}`);
    } catch (e) {
      results.push({ id, status: 'fail', ms: Date.now() - t0, note: String(e && e.message ? e.message : e).split('\n')[0].slice(0, 400) });
      console.log(`FAIL ${id} - ${results.at(-1).note}`);
    }
  }
  fs.writeFileSync(path.join(OUT, `${suite}.json`), JSON.stringify(results, null, 2));
  const failed = results.filter((r) => r.status === 'fail').length;
  console.log(`${suite}: ${results.length - failed} pass, ${failed} fail -> ${path.join(OUT, suite + '.json')}`);
  return failed;
}

function assert(cond, msg) { if (!cond) throw new Error(msg); }

module.exports = { composer, BASE, OUT, launch, openChat, stubChat, stubSideCalls, sendButton, stopButton, runSuite, assert, SSE_HEADERS, sseBody };
