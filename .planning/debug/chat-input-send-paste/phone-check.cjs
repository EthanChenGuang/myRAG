// Phone check for the send lock and paste fixes: Chromium with the iPhone 15 and Pixel 7 device profiles
// (WebKit is not installed in the cloud container). Needs the page from build-harness.sh served at BASE.
// Exits 1 when an expectation fails.
const { chromium, devices } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:3999/index.html';
const failures = [];
const expect = (device, label, ok, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${device}: ${label} ${detail}`); if (!ok) failures.push(`${device}: ${label}`); };
(async () => {
  const browser = await chromium.launch(process.env.HTTPS_PROXY ? { args: ['--no-proxy-server'] } : {});
  for (const name of ['iPhone 15', 'Pixel 7']) {
    const dev = devices[name];
    const ctx = await browser.newContext({ ...dev, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.waitForSelector('textarea');
    await page.waitForTimeout(1500);
    // A finished chat whose answer mentions "generating" and holds a finished generated image (bug 1 trigger).
    await page.evaluate(() => window.__chatStore.setState({
      chats: [{ id: 'c1', title: 't', messages: [
        { role: 'user', content: 'How are vectors made?' },
        { role: 'assistant', content: 'The model is used for generating semantic embeddings.' },
        { role: 'assistant', content: [{ type: 'generated_image', generated_images: ['https://example.invalid/a.png'] }] },
      ] }], currentChatId: 'c1' }));
    await page.waitForTimeout(300);
    const ta = page.locator('textarea');
    const send = page.locator('button.chat-send-button');
    const state = () => ta.evaluate((el) => ({ len: el.value.length, sel: el.selectionStart, h: Math.round(el.getBoundingClientRect().height), st: Math.round(el.scrollTop), focus: document.activeElement === el }));
    const paste = async (text) => { await page.evaluate((t) => navigator.clipboard.writeText(t), text); await page.keyboard.press('Control+V'); await page.waitForTimeout(150); };

    await ta.tap();
    await page.keyboard.type('hello');
    await page.waitForTimeout(150);
    expect(name, 'send enabled after typing', await send.isEnabled(), '');
    await ta.fill('');
    await paste('Neutral pasted question?');
    expect(name, 'send enabled after paste', await send.isEnabled(), JSON.stringify(await state()));

    let long = '';
    for (let i = 0; i < 80; i++) long += `Neutral line ${i} of the sample body.\n`;
    await paste(long);
    const afterLong = await state();
    expect(name, 'long paste lands, grows to the cap and scrolls to the caret', afterLong.len === 24 + long.length && afterLong.h >= 240 && afterLong.st > 0 && afterLong.sel === afterLong.len && afterLong.focus, JSON.stringify(afterLong));

    await ta.evaluate((el) => { el.setSelectionRange(10, 10); el.scrollTop = 0; });
    await paste('INSERTED');
    const at = await ta.evaluate((el) => el.value.indexOf('INSERTED'));
    const mid = await state();
    expect(name, 'mid-draft paste keeps the caret after the pasted text', at === 10 && mid.sel === 18, `at=${at} caret=${mid.sel}`);
    await page.keyboard.type('Z');
    const z = await ta.evaluate((el) => el.value.indexOf('Z'));
    expect(name, 'next character goes to the caret', z === 18, `at=${z}`);

    // On-screen keyboard: the layout viewport shrinks while the textarea keeps focus.
    await page.setViewportSize({ width: dev.viewport.width, height: Math.round(dev.viewport.height * 0.55) });
    await page.waitForTimeout(400);
    const kb = await ta.evaluate((el) => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: window.innerHeight, focus: document.activeElement === el }; });
    expect(name, 'keyboard viewport keeps focus and the caret line on screen', kb.focus && kb.bottom <= kb.vh && kb.bottom > 0, JSON.stringify(kb));

    const len = await ta.evaluate((el) => el.value.length);
    let tapped = true;
    try { await send.tap({ timeout: 3000 }); } catch { tapped = false; }
    await page.waitForTimeout(500);
    const submits = await page.evaluate(() => window.__submits.map((s) => s.length));
    expect(name, 'touch tap on send submits the whole draft', tapped && submits.length === 1 && submits[0] === len, `tapped=${tapped} submits=${JSON.stringify(submits)} draft=${len}`);
    await ctx.close();
  }
  await browser.close();
  if (failures.length) { console.log(`\n${failures.length} failure(s)`); process.exit(1); }
  console.log('\nall phone checks passed');
})();
