const { chromium } = require('playwright');
const out = process.argv[2] || '.';
const tag = process.argv[3] || 'before';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await page.goto('http://localhost:3100/', { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForSelector('form[data-chat-input-form]', { timeout: 120000 });
  await page.waitForTimeout(1500);
  const probe = () => page.evaluate(() => {
    const forms = [...document.querySelectorAll('form[data-chat-input-form]')].filter(f => f.offsetParent);
    const f = forms[0];
    const cs = getComputedStyle(f);
    const a = document.activeElement;
    return {
      active: a ? a.tagName + (a.getAttribute('placeholder') ? `[${a.getAttribute('placeholder')}]` : '') : null,
      focusWithin: f.matches(':focus-within'),
      textareaFocusVisible: !!f.querySelector('textarea:focus-visible'),
      border: `${cs.borderTopWidth} ${cs.borderTopStyle} ${cs.borderTopColor}`,
      outline: `${cs.outlineWidth} ${cs.outlineStyle} ${cs.outlineColor}`,
      boxShadow: cs.boxShadow,
    };
  });
  const first = await probe();
  await page.screenshot({ path: `${out}/chat-input-red-border-${tag}-first-load.png` });
  await page.mouse.click(50, 450);
  await page.waitForTimeout(300);
  const after = await probe();
  await page.screenshot({ path: `${out}/chat-input-red-border-${tag}-after-click.png` });
  await page.keyboard.press('Tab');
  console.log(JSON.stringify({ first, afterClick: after }, null, 2));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
