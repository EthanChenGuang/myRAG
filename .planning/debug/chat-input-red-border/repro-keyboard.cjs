const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await p.goto('http://localhost:3100/', { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForSelector('form[data-chat-input-form]'); await p.waitForTimeout(1500);
  const border = () => p.evaluate(() => { const f=[...document.querySelectorAll('form[data-chat-input-form]')].find(f=>f.offsetParent); return { active: document.activeElement.tagName, attr: f.hasAttribute('data-autofocused'), border: getComputedStyle(f).borderTopColor }; });
  const first = await border();
  await p.keyboard.type('h'); await p.waitForTimeout(300);
  const afterKey = await border();
  await p.screenshot({ path: process.argv[2] + '/chat-input-red-border-after-keyboard.png' });
  console.log(JSON.stringify({ first, afterKey }));
  await b.close();
})();
