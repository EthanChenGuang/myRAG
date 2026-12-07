// Shared helpers for the verify-myrag checks. Plain Playwright (preinstalled Chromium), no test runner.
const { chromium, webkit, devices } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.env.VERIFY_BASE_URL || 'http://127.0.0.1:3100';
const DEVICE = process.env.VERIFY_DEVICE || 'desktop';
const OUT_ROOT = process.env.VERIFY_OUT || path.resolve(__dirname, '../../../../artifacts/verify-myrag');
const OUT = path.join(OUT_ROOT, DEVICE);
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
  // Title generation calls a model on the server; never let a verification run reach it.
  await page.route('**/api/title', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"title":"Verify chat"}' }));
  await page.route('**/api/chat/title', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"title":"Verify chat"}' }));
  await page.route('**/api/chat/followups**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"followups":[]}' }));
}

// Devices: desktop (Chromium 1280x800), pixel7 (Chromium, Playwright "Pixel 7"), iphone15 (Playwright "iPhone 15" profile:
// WebKit when installed, else Chromium with the same viewport, UA, touch and isMobile; the result notes which engine ran).
let webkitAvailable = null;
async function engineFor(name) {
  if (name !== 'iphone15') return chromium;
  if (webkitAvailable === null) {
    try { const b = await webkit.launch(); await b.close(); webkitAvailable = true; } catch { webkitAvailable = false; }
  }
  return webkitAvailable ? webkit : chromium;
}
function contextOptions(name, locale) {
  if (name === 'pixel7') return { ...devices['Pixel 7'], locale, deviceScaleFactor: 1 };
  if (name === 'iphone15') { const { defaultBrowserType: _d, ...rest } = devices['iPhone 15']; return { ...rest, locale, deviceScaleFactor: 1 }; }
  return { viewport: { width: 1280, height: 800 }, locale, deviceScaleFactor: 1 };
}

// Live signed-in runs: VERIFY_STATE_DIR holds state-<device>.json written by live-signed-in.cjs `sign-in` (cookies and
// storage of the throwaway test account). It must sit outside the repository so it can never be committed.
const STATE_DIR = process.env.VERIFY_STATE_DIR || '';
const REPO = path.resolve(__dirname, '../../../..');
if (STATE_DIR && !path.relative(REPO, path.resolve(STATE_DIR)).startsWith('..')) { console.error('VERIFY_STATE_DIR must be outside the repository'); process.exit(2); }
const statePath = (name) => (STATE_DIR ? path.join(STATE_DIR, `state-${name}.json`) : '');
function signedInState(name) { const p = statePath(name); return p && fs.existsSync(p) ? { storageState: p } : {}; }

/** `device` overrides VERIFY_DEVICE; legacy `mobile: true` means a phone (pixel7 unless VERIFY_DEVICE is a phone). */
async function launch({ mobile = false, locale = 'en-US', device } = {}) {
  const name = device || (mobile && DEVICE === 'desktop' ? 'pixel7' : DEVICE);
  const engine = await engineFor(name);
  const browser = await engine.launch();
  const context = await browser.newContext({ ...contextOptions(name, locale), ...signedInState(name) });
  if (engine === chromium) await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE }).catch(() => {});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e).slice(0, 300)}`));
  return { browser, context, page, errors, device: name, engine: engine === webkit ? 'webkit' : 'chromium' };
}

const isPhone = (s) => s.device !== 'desktop';
/** Tap or click for the configured VERIFY_DEVICE. */
const act = (locator) => (DEVICE === 'desktop' ? locator.click() : locator.tap());
/** Tap on phones, click on desktop. */
const press = (s, locator) => (isPhone(s) ? locator.tap() : locator.click());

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
      const full = String(e && e.message ? e.message : e);
      results.push({ id, status: 'fail', ms: Date.now() - t0, note: full.split('\n')[0].slice(0, 400), detail: full.slice(0, 1500) });
      console.log(`FAIL ${id} - ${results.at(-1).note}`);
    }
  }
  const file = suite;
  fs.writeFileSync(path.join(OUT, `${file}.json`), JSON.stringify(results, null, 2));
  const failed = results.filter((r) => r.status === 'fail').length;
  console.log(`${file}: ${results.length - failed} pass, ${failed} fail -> ${path.join(OUT, file + '.json')}`);
  return failed;
}

function assert(cond, msg) { if (!cond) throw new Error(msg); }

/** Send what the composer holds the way a user would: Enter on desktop, tap Send on a touch keyboard (Enter = newline there). */
const submitComposer = (page, box) => (DEVICE === 'desktop' ? box.press('Enter') : sendButton(page).tap());
module.exports = { statePath, STATE_DIR, submitComposer, act, OUT_ROOT, DEVICE, isPhone, press, composer, BASE, OUT, launch, openChat, stubChat, stubSideCalls, sendButton, stopButton, runSuite, assert, SSE_HEADERS, sseBody };
