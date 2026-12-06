#!/usr/bin/env node
// Embed checks: /embed/window (the iframe) and the /embed/chat.js widget on /embed/demo. /api/embed/chat is stubbed.
const path = require('node:path');
const { BASE, OUT, launch, runSuite, assert, SSE_HEADERS, sseBody } = require('./lib.cjs');

function contrast(fg, bg) {
  const lum = (c) => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

async function withEmbed(fn, { id, scheme = 'light', answers = ['Embed answer.'] } = {}) {
  const s = await launch();
  const reqs = [];
  try {
    await s.page.emulateMedia({ colorScheme: scheme });
    await s.page.route('**/api/embed/chat', async (route) => {
      reqs.push(route.request().postDataJSON());
      const a = answers[Math.min(reqs.length - 1, answers.length - 1)];
      await route.fulfill({ status: 200, headers: SSE_HEADERS, body: sseBody(a).parts.join('') });
    });
    await s.page.goto(BASE + '/embed/window', { waitUntil: 'domcontentloaded' });
    const input = s.page.locator('input[placeholder^="Type your message"]');
    await input.waitFor({ timeout: 20000 });
    return await fn({ ...s, input, reqs });
  } catch (e) {
    await s.page.screenshot({ path: path.join(OUT, `fail-${id}.png`) }).catch(() => {});
    throw e;
  } finally { await s.browser.close(); }
}

const bubbleContrast = (page, text) => page.evaluate((t) => {
  const el = [...document.querySelectorAll('div')].find((d) => d.children.length === 0 && d.textContent.trim() === t)
    || [...document.querySelectorAll('div')].find((d) => d.textContent.trim() === t && d.querySelector('*') && d.innerText.trim() === t);
  if (!el) return null;
  let bgEl = el; while (bgEl && getComputedStyle(bgEl).backgroundColor === 'rgba(0, 0, 0, 0)') bgEl = bgEl.parentElement;
  return { fg: getComputedStyle(el).color, bg: bgEl ? getComputedStyle(bgEl).backgroundColor : 'rgb(255,255,255)' };
}, text);

const checks = {};
for (const scheme of ['light', 'dark']) {
  checks[`window-greeting-contrast@${scheme}`] = (id) => withEmbed(async ({ page }) => {
    const greeting = (await page.locator('.text-sm').first().innerText()).trim();
    const c = await bubbleContrast(page, greeting);
    assert(c, 'greeting bubble not found');
    const ratio = contrast(c.fg, c.bg);
    assert(ratio >= 4.5, `greeting contrast ${ratio.toFixed(2)}:1 (${c.fg} on ${c.bg})`);
    const ic = await page.locator('input[placeholder^="Type your message"]').evaluate((e) => ({ fg: getComputedStyle(e).color, bg: getComputedStyle(e).backgroundColor }));
    const ir = contrast(ic.fg, ic.bg);
    assert(ir >= 4.5, `input text contrast ${ir.toFixed(2)}:1 (${ic.fg} on ${ic.bg})`);
    return `greeting ${ratio.toFixed(1)}:1, input ${ir.toFixed(1)}:1`;
  }, { id, scheme });
}

checks['window-send-and-answer'] = (id) => withEmbed(async ({ page, input, reqs }) => {
  await input.fill('Embed question');
  await page.getByRole('button', { name: 'Send' }).click();
  await page.getByText('Embed answer.').waitFor({ timeout: 10000 });
  assert(reqs.length === 1, `${reqs.length} requests`);
  const c = await bubbleContrast(page, 'Embed answer.');
  const ratio = c ? contrast(c.fg, c.bg) : 0;
  assert(ratio >= 4.5, `answer contrast ${ratio.toFixed(2)}:1`);
  assert((await input.inputValue()) === '', 'input not cleared');
}, { id });

checks['window-enter-sends'] = (id) => withEmbed(async ({ page, input, reqs }) => {
  await input.fill('Embed enter');
  await input.press('Enter');
  await page.getByText('Embed answer.').waitFor({ timeout: 10000 });
  assert(reqs.length === 1, `${reqs.length} requests`);
}, { id });

checks['window-send-disabled-empty'] = (id) => withEmbed(async ({ page }) => {
  assert(await page.getByRole('button', { name: 'Send' }).isDisabled(), 'Send enabled with an empty input');
}, { id });

checks['widget-script-on-demo'] = async (id) => {
  const s = await launch();
  try {
    await s.page.goto(BASE + '/embed/demo', { waitUntil: 'networkidle' });
    await s.page.waitForTimeout(1500);
    const launcher = s.page.locator('#myrag-chat-button, [id^="myrag"] button, button[aria-label*="chat" i]').first();
    const n = await launcher.count();
    await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
    assert(n > 0, 'no chat launcher injected by /embed/chat.js on the demo page');
    assert(s.errors.length === 0, s.errors[0] || '');
    return 'launcher present';
  } finally { await s.browser.close(); }
};

const only = process.argv.slice(2);
runSuite('embed', checks, only.length ? only : null).then((f) => process.exit(f ? 1 : 0));
