// Composer paste repro: iPhone profile, local `next dev` on BASE with placeholder env and a stubbed /api/chat.
const { chromium, devices } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3100';
const PASTE = 'First neutral sentence for the paste check.\nSecond neutral sentence follows here.\nThird line ends it.';
function sse(text) {
  const ev = [{ type: 'start' }, { type: 'text-start', id: 't' }, { type: 'text-delta', id: 't', delta: text }, { type: 'text-end', id: 't' }, { type: 'finish' }];
  return ev.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('') + 'data: [DONE]\n\n';
}
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 120)));
  let holdMs = 0;
  await page.route('**/api/chat', async (route) => {
    if (holdMs) await new Promise((r) => setTimeout(r, holdMs));
    await route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse('Neutral answer text.') });
  });
  await page.route('http://127.0.0.1:54399/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  const ta = page.locator('textarea:visible').first();

  // Instrument: record preventDefault on touch/pointer/paste/beforeinput events that reach the textarea.
  await page.evaluate(() => {
    window.__pd = [];
    for (const type of ['touchstart', 'touchend', 'pointerdown', 'pointerup', 'mousedown', 'contextmenu', 'paste', 'beforeinput', 'selectstart']) {
      window.addEventListener(type, (e) => { if (e.defaultPrevented) window.__pd.push(type); }, false);
      document.addEventListener(type, (e) => {
        const orig = e.preventDefault.bind(e);
        e.preventDefault = () => { window.__pd.push(`${type}:${(e.target && e.target.tagName) || ''}`); orig(); };
      }, { capture: true });
    }
  });

  const state = () => ta.evaluate((el) => ({ value: el.value, disabled: el.disabled, focused: document.activeElement === el,
    send: (() => { const b = el.closest('form')?.querySelector('button[type=submit]'); return b ? { disabled: b.disabled, label: b.getAttribute('aria-label') } : null; })() }));

  async function nativePaste(text, html) {
    // Dispatch a trusted-like paste: CDP insertText is what the browser does after a paste is not prevented.
    const prevented = await ta.evaluate((el, [t, h]) => {
      const dt = new DataTransfer();
      dt.setData('text/plain', t);
      if (h) dt.setData('text/html', h);
      const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      return !el.dispatchEvent(ev);
    }, [text, html]);
    if (!prevented) await page.keyboard.insertText(text);
    return prevented;
  }

  const results = [];
  const check = async (name, expectSuffix) => {
    await page.waitForTimeout(300);
    const s = await state();
    results.push({ name, ok: s.value.endsWith(expectSuffix), ...s, value: s.value.slice(-40) });
  };

  // 1. plain paste into empty composer
  await ta.tap(); await page.waitForTimeout(600);
  await nativePaste(PASTE); await check('plain empty', PASTE);
  // 2. html paste into composer with text
  await ta.fill('Prefix '); await nativePaste(PASTE, `<p>${PASTE}</p>`); await check('html with text', PASTE);
  // 3. insertText (beforeinput insertFromPaste path)
  await ta.fill(''); await page.keyboard.insertText(PASTE); await check('insertText', PASTE);
  // 4. paste within 500 ms of focus (re-measure window)
  await ta.fill(''); await ta.evaluate((el) => el.blur()); await page.waitForTimeout(300);
  await ta.tap(); await page.waitForTimeout(80); await nativePaste(PASTE); await check('paste 80ms after focus', PASTE);
  await page.waitForTimeout(500); await check('after re-measure', PASTE);
  // 5. paste while a response is pending/streaming
  await ta.fill('Neutral question?'); await ta.press('Enter');
  holdMs = 0;
  await page.waitForTimeout(2500);
  holdMs = 8000;
  await ta.tap().catch(() => {}); await ta.fill('Another neutral question?').catch(() => {}); await ta.press('Enter').catch(() => {});
  await page.waitForTimeout(1200);
  const during = await state();
  console.log('during pending response', during);
  await ta.tap({ timeout: 2000 }).catch((e) => console.log('tap during pending failed:', e.message.split('\n')[0]));
  await nativePaste(PASTE).catch(() => {});
  await check('paste while response pending', PASTE);

  // 6. long-press touch sequence: was preventDefault called on touch/pointer/contextmenu?
  await ta.press('Enter'); await page.waitForTimeout(200);
  await check('Enter during stream does not send', PASTE);
  await page.waitForTimeout(9000);
  await check('pasted text survives the end of the response', PASTE);
  await ta.fill('');
  const box = await ta.boundingBox();
  const cdp = await ctx.newCDPSession(page);
  await page.evaluate(() => { window.__pd = []; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + 20, y: box.y + box.height / 2 }] });
  await page.waitForTimeout(700);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(600);
  results.push({ name: 'long-press preventDefault calls', ok: (await page.evaluate(() => window.__pd)).length === 0, pd: await page.evaluate(() => window.__pd) });

  for (const r of results) console.log(JSON.stringify(r));
  await browser.close();
})();
