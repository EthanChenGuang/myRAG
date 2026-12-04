const { chromium, devices } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3100';
const long = (n) => Array.from({ length: 14 }, (_, i) => `Paragraph ${i + 1} of answer ${n}. Neutral synthetic filler sentence for scrolling.`).join('\n\n');
function sse(text) {
  const ev = [{ type: 'start' }, { type: 'text-start', id: 't' }, { type: 'text-delta', id: 't', delta: text }, { type: 'text-end', id: 't' }, { type: 'finish' }];
  return ev.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('') + 'data: [DONE]\n\n';
}
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 120)));
  let n = 0; let holdMs = 0;
  await page.route('**/api/chat', async (route) => {
    n += 1;
    if (holdMs) await new Promise((r) => setTimeout(r, holdMs));
    await route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(long(n)) });
  });
  await page.route('http://127.0.0.1:54399/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  const ta = page.locator('textarea:visible').first();
  for (let i = 0; i < 4; i++) {
    await ta.click(); await ta.fill(`Neutral question ${i + 1}?`); await ta.press('Enter'); if (i === 0) await page.waitForTimeout(3000);
    await page.waitForTimeout(2500);
  }
  const sc = page.locator('#main-chat-container');
  const top = () => sc.evaluate((el) => ({ top: Math.round(el.scrollTop), max: el.scrollHeight - el.clientHeight }));
  console.log('seeded', await top());
  holdMs = 10000;
  await ta.click(); await ta.fill('Neutral held question?'); await ta.press('Enter');
  await page.waitForTimeout(1500);
  console.log('thinking visible', await page.locator('.chat-thinking').count());
  await page.keyboard.press('Escape').catch(() => {});
  const cdp = await ctx.newCDPSession(page);
  const box = await sc.boundingBox();
  const x = box.x + box.width / 2; const y0 = box.y + box.height * 0.3;
  const before = await top();
  console.log('hit', await page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); const chain = []; let e = el; while (e && chain.length < 8) { const cs = getComputedStyle(e); chain.push(`${e.tagName}.${String(e.className).slice(0,40)} ta=${cs.touchAction} pe=${cs.pointerEvents} ov=${cs.overflowY}`); e = e.parentElement; } return chain; }, [x, y0]));
  await sc.evaluate((el) => { window.__log = []; el.addEventListener('scroll', () => window.__log.push([Math.round(performance.now()), Math.round(el.scrollTop)])); const o = el.scrollTo.bind(el); el.scrollTo = (...a) => { window.__log.push(['scrollTo', JSON.stringify(a[0])]); return o(...a); }; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
  for (let s = 1; s <= 10; s++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + s * 30 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(50);
  const afterSwipe = await top();
  await page.waitForTimeout(1200);
  const afterSwipeLater = await top();
  console.log('log', JSON.stringify(await page.evaluate(() => window.__log.slice(0, 30))));
  console.log('touch', { before, afterSwipe, afterSwipeLater });
  await page.mouse.move(x, y0);
  await page.mouse.wheel(0, -400); await page.waitForTimeout(100);
  const afterWheel = await top(); await page.waitForTimeout(1200);
  console.log('wheel', { afterWheel, later: await top() });
  await page.waitForTimeout(10000);
  console.log('idle, thinking count', await page.locator('.chat-thinking').count());
  await sc.evaluate((el) => { el.scrollTop = el.scrollHeight; }); await page.waitForTimeout(800);
  const b2 = await top();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
  for (let s = 1; s <= 10; s++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + s * 30 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(50); const a2 = await top(); await page.waitForTimeout(1200);
  console.log('idle touch control', { b2, a2, later: await top() });
  await page.screenshot({ path: process.env.SHOT || '/tmp/claude-0/s/043539112561/scratchpad/e2e/thinking.png' });
  await browser.close();
})();
