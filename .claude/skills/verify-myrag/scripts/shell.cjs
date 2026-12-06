#!/usr/bin/env node
// App shell checks (chat page chrome): sidebar, new chat, theme, incognito, account menu and settings, language,
// web search toggle, upload menu, image mode, voice entry. /api/chat is stubbed; no data is written.
const path = require('node:path');
const { OUT, launch, openChat, stubChat, stubSideCalls, sendButton, composer, runSuite, assert } = require('./lib.cjs');

async function withPage(fn, { id, answers = ['Shell answer.'] } = {}) {
  const s = await launch();
  try {
    await stubSideCalls(s.page);
    const reqs = await stubChat(s.page, answers);
    const box = await openChat(s.page);
    const out = await fn({ ...s, box, reqs });
    assert(s.errors.length === 0, s.errors[0] || '');
    return out;
  } catch (e) {
    await s.page.screenshot({ path: path.join(OUT, `fail-${id}.png`) }).catch(() => {});
    throw e;
  } finally { await s.browser.close(); }
}

const openSettings = async (page) => {
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page.getByText('Settings', { exact: true }).last().click();
  await page.getByText('Select language').first().waitFor({ timeout: 8000 });
};

const checks = {
  'sidebar-open-close': (id) => withPage(async ({ page }) => {
    await page.getByRole('button', { name: 'Open sidebar' }).click();
    await page.getByRole('button', { name: 'Close sidebar' }).first().waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: 'New folder' }).first().waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: 'Close sidebar' }).first().click();
    await page.getByRole('button', { name: 'Open sidebar' }).waitFor({ timeout: 5000 });
  }, { id }),

  'new-chat-resets': (id) => withPage(async ({ page, box }) => {
    await box.fill('Q1'); await box.press('Enter');
    await page.getByText('Shell answer.').first().waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: 'New chat' }).first().click();
    await page.getByText('What can I help with?').waitFor({ timeout: 8000 });
    assert((await page.getByText('Shell answer.').count()) === 0, 'old answer still shown after New chat');
  }, { id }),

  'theme-toggle': (id) => withPage(async ({ page }) => {
    const cls = () => page.evaluate(() => document.documentElement.classList.contains('dark') ? 'dark' : 'light');
    const before = await cls();
    await page.getByRole('button', { name: 'Toggle theme' }).click();
    await page.waitForTimeout(500);
    const after = await cls();
    assert(after !== before, `theme stayed ${after}`);
    return `${before} -> ${after}`;
  }, { id }),

  'incognito-toggle': (id) => withPage(async ({ page }) => {
    await page.getByRole('button', { name: /incognito/i }).first().click();
    await page.getByText(/Incognito Chat Active/i).first().waitFor({ timeout: 5000 });
    const pressed = await page.getByRole('button', { name: /incognito/i }).first().getAttribute('aria-pressed');
    return `banner shown; aria-pressed=${pressed} (a11y: state not exposed when null)`;
  }, { id }),

  'settings-open-close': (id) => withPage(async ({ page }) => {
    await openSettings(page);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    assert(!(await page.getByText('Select language').first().isVisible().catch(() => false)), 'settings did not close on Escape');
  }, { id }),

  'settings-escape-after-select': (id) => withPage(async ({ page }) => {
    await openSettings(page);
    await page.getByRole('combobox').first().click();
    await page.getByRole('option').first().waitFor({ timeout: 5000 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    assert(await page.getByText('Select language').first().isVisible(), 'first Escape closed Settings instead of the open select');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(800);
    assert(!(await page.getByText('Select language').first().isVisible().catch(() => false)), 'second Escape did not close Settings');
  }, { id }),

  'account-menu-keyboard': (id) => withPage(async ({ page }) => {
    const trigger = page.getByRole('button', { name: 'Settings' }).first();
    await trigger.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    const items = await page.getByRole('menuitem').count();
    assert(items > 0, 'account menu has no menuitem: Settings / Log out are not reachable by keyboard or screen reader');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.getByText('Select language').first().waitFor({ timeout: 5000 });
  }, { id }),

  'language-switch-zh': (id) => withPage(async ({ page }) => {
    await openSettings(page);
    const combo = page.getByRole('combobox').first();
    await combo.click();
    const zh = page.getByRole('option', { name: /中文|Chinese/ }).first();
    await zh.click();
    await page.waitForTimeout(800);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    const ph = await page.locator('textarea:visible').first().getAttribute('placeholder');
    assert(ph && ph !== 'Ask anything', `placeholder still ${ph} after switching to Chinese`);
    return `placeholder=${ph}`;
  }, { id }),

  'web-search-toggle-in-request': (id) => withPage(async ({ page, box, reqs }) => {
    const ws = page.getByRole('button', { name: /^Search$|web search/i }).last();
    await ws.click();
    await page.waitForTimeout(400);
    await box.fill('Search question'); await box.press('Enter');
    const t = Date.now(); while (!reqs.length && Date.now() - t < 8000) await page.waitForTimeout(100);
    const body = JSON.stringify(reqs[0] || {});
    assert(/"webSearch":true|"useWebSearch":true|"web_search":true|"isWebSearch":true/.test(body), `request does not carry web search on: ${body.slice(0, 300)}`);
  }, { id }),

  'upload-menu': (id) => withPage(async ({ page }) => {
    await page.getByRole('button', { name: 'Upload file(s)' }).first().click();
    await page.waitForTimeout(500);
    const inputs = await page.locator('input[type=file]').count();
    assert(inputs > 0, 'no file input after opening the upload menu');
    const menuText = await page.locator('[role=menu], [data-radix-popper-content-wrapper]').first().innerText().catch(() => '');
    return `file inputs=${inputs}; menu=${menuText.replace(/\s+/g, ' ').slice(0, 120)}`;
  }, { id }),

  'image-mode-toggle': (id) => withPage(async ({ page }) => {
    const before = await composer(page).getAttribute('placeholder');
    await page.getByRole('button', { name: 'Generate Image' }).first().click();
    await page.waitForTimeout(700);
    const visible = await page.locator('textarea:visible').first().getAttribute('placeholder');
    const pressed = await page.getByRole('button', { name: /Generate Image|image/i }).first().getAttribute('aria-pressed');
    return `placeholder ${before} -> ${visible}; aria-pressed=${pressed}`;
  }, { id }),

  'voice-entry-no-crash': (id) => withPage(async ({ page }) => {
    await page.route('**/api/livekit/**', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"voice unavailable (stub)"}' }));
    await page.getByRole('button', { name: 'Use voice mode' }).first().click();
    await page.waitForTimeout(2500);
    const text = await page.locator('body').innerText();
    await page.screenshot({ path: path.join(OUT, `${id}.png`) });
    return /unavailable|error|could not|failed|无法/i.test(text) ? 'shows an unavailable/error message' : 'no visible message (check screenshot)';
  }, { id }),
};

const only = process.argv.slice(2);
runSuite('shell', checks, only.length ? only : null).then((f) => process.exit(f ? 1 : 0));
