// Composer keyboard-gap repro: local `next dev` on BASE (placeholder env). iOS: visualViewport stubbed (layout viewport
// kept, visual one shrunk). Android: resizes-content, the window itself shrinks. Prints gap = visual bottom - card bottom.
const { chromium, devices } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3100';
const OUT = process.argv[2] || '.';
const TAG = process.argv[3] || 'run';

const stub = () => {
  const real = window.visualViewport;
  const t = new EventTarget();
  const s = { h: null, top: 0 };
  const vv = {
    get height() { return s.h ?? window.innerHeight; },
    get width() { return window.innerWidth; },
    get offsetTop() { return s.top; }, get offsetLeft() { return 0; },
    get pageTop() { return s.top; }, get pageLeft() { return 0; }, get scale() { return 1; },
    addEventListener: t.addEventListener.bind(t), removeEventListener: t.removeEventListener.bind(t), dispatchEvent: t.dispatchEvent.bind(t),
    onresize: null, onscroll: null,
  };
  Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => vv });
  window.__kb = (h, top = 0) => { s.h = h; s.top = top; t.dispatchEvent(new Event('resize')); t.dispatchEvent(new Event('scroll')); };
  void real;
};

async function measure(page) {
  return page.evaluate(() => {
    const forms = [...document.querySelectorAll('form')].filter((f) => f.offsetParent && f.querySelector('textarea'));
    const card = forms[0];
    const r = card.getBoundingClientRect();
    const dock = card.closest('.chat-dock');
    const d = dock ? dock.getBoundingClientRect() : null;
    const vv = window.visualViewport;
    const vvBottom = vv.offsetTop + vv.height;
    const cs = dock ? getComputedStyle(dock) : null;
    return {
      innerHeight: window.innerHeight, vvHeight: vv.height, vvTop: vv.offsetTop,
      cardBottom: Math.round(r.bottom), dockBottom: d && Math.round(d.bottom), dockPadBottom: cs && cs.paddingBottom, dockBottomCss: cs && cs.bottom,
      gap: Math.round(vvBottom - r.bottom),
      kb: document.documentElement.style.getPropertyValue('--chat-kb-inset'), kbState: document.documentElement.dataset.chatKeyboard,
      bodyClass: document.body.className, bodyH: Math.round(document.body.getBoundingClientRect().height), scrollY: window.scrollY,
    };
  });
}

(async () => {
  const browser = await chromium.launch();
  const res = {};
  for (const [name, dev, mode] of [['iPhone', devices['iPhone 13'], 'ios'], ['Pixel', devices['Pixel 7'], 'android']]) {
    const ctx = await browser.newContext({ ...dev, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    if (mode === 'ios') await page.addInitScript(stub);
    const cdp = await ctx.newCDPSession(page);
    // Home indicator (iOS) / gesture-nav bar (Android edge-to-edge, viewport-fit=cover); Android keeps reporting it with the keyboard up.
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: mode === 'ios' ? 34 : 48 } });
    await page.route('http://127.0.0.1:54399/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 240000 });
    await page.locator('textarea:visible').first().waitFor({ timeout: 240000 });
    await page.waitForTimeout(3000);
    const before = await measure(page);
    await page.locator('textarea:visible').first().tap();
    await page.waitForTimeout(300);
    const H = dev.viewport.height;
    const kbH = Math.round(H * 0.45);
    if (mode === 'ios') {
      await page.evaluate((h) => window.__kb(h, 0), H - kbH);
    } else {
      await page.setViewportSize({ width: dev.viewport.width, height: H - kbH });
    }
    await page.waitForTimeout(800);
    const open = await measure(page);
    let panned = null;
    if (mode === 'ios') {
      // Safari pans the visual viewport over most of the keyboard (offsetTop 220 of 299).
      await page.evaluate((h) => window.__kb(h, 220), H - kbH);
      await page.waitForTimeout(800);
      panned = await measure(page);
      await page.evaluate((h) => window.__kb(h, 0), H - kbH);
      await page.waitForTimeout(500);
    }
    let chatPosts = 0;
    page.on('request', (r) => { if (r.url().includes('/api/chat') && r.method() === 'POST') chatPosts++; });
    const ta = page.locator('textarea:visible').first();
    await ta.focus();
    await page.keyboard.type('line one');
    await page.keyboard.press('Enter');
    await page.keyboard.type('line two');
    await page.waitForTimeout(800);
    const enter = { value: await ta.inputValue(), enterKeyHint: await ta.getAttribute('enterkeyhint'), chatPosts,
      coarse: await page.evaluate(() => matchMedia('(pointer: coarse)').matches) };
    await page.screenshot({ path: `${OUT}/${TAG}-${name}-keyboard.png` });
    res[name] = { before, open, panned, enter };
    await ctx.close();
  }
  console.log(JSON.stringify(res, null, 1));
  await browser.close();
})();
