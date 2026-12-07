#!/usr/bin/env node
// App shell checks (chat page chrome): sidebar, new chat, theme, incognito, account menu and settings, language,
// web search toggle, upload menu, image mode, voice entry. /api/chat is stubbed; no data is written.
const path = require('node:path');
const { signInIfAsked, BASE, act, DEVICE, OUT, launch, openChat, stubChat, stubSideCalls, sendButton, composer, runSuite, assert } = require('./lib.cjs');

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


const phone = DEVICE !== 'desktop';
/** Phones keep theme and incognito in the "Open toolbar" sheet. */
const openPhoneToolbar = async (page) => { await act(page.getByRole('button', { name: 'Open toolbar' })); await page.waitForTimeout(400); };
/** Phones keep web search and generation in the composer's "MCP Tools" sheet, shown once the composer is focused. */
const openPhoneTools = async (page) => {
  await act(page.locator('textarea[placeholder="Ask anything"]:visible').first());
  await act(page.getByRole('button', { name: 'MCP Tools' }));
  await page.waitForTimeout(500);
};

// Signed-in builds name the account button by the user's email; the no-auth build calls it "Settings".
const ACCOUNT = process.env.VERIFY_SIGNIN_EMAIL || 'Settings';
// Features the site under test turns off (VERIFY_EXPECT_OFF=web-search,image): the entry must be absent, then N/A.
const OFF = new Set((process.env.VERIFY_EXPECT_OFF || '').split(',').filter(Boolean));
async function expectAbsent(page, re) {
  await page.waitForTimeout(1500);
  const n = await page.getByRole('button', { name: re }).locator('visible=true').count();
  assert(n === 0, `feature is off on this site but ${n} visible button(s) match ${re}`);
  return 'not applicable: off on this site (entry absent as expected)';
}

const openSettings = async (page) => {
  await act(page.getByRole('button', { name: ACCOUNT }).first());
  await act(page.getByText('Settings', { exact: true }).last());
  await page.getByText('Select language').first().waitFor({ timeout: 8000 });
};

const checks = {
  'sidebar-open-close': (id) => withPage(async ({ page }) => {
    await act(page.getByRole('button', { name: 'Open sidebar' }));
    await page.getByRole('button', { name: 'Close sidebar' }).first().waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: 'New folder' }).first().waitFor({ timeout: 5000 });
    await act(page.getByRole('button', { name: 'Close sidebar' }).first());
    await page.getByRole('button', { name: 'Open sidebar' }).waitFor({ timeout: 5000 });
  }, { id }),

  'new-chat-resets': (id) => withPage(async ({ page, box }) => {
    await box.fill('Q1'); await box.press('Enter');
    await page.getByText('Shell answer.').first().waitFor({ timeout: 10000 });
    if (phone) { await act(page.getByRole('button', { name: 'Open sidebar' })); await page.waitForTimeout(400); }
    await act(page.getByRole('button', { name: 'New chat' }).locator('visible=true').first());
    await page.getByText('What can I help with?').waitFor({ timeout: 8000 });
    assert((await page.getByText('Shell answer.').count()) === 0, 'old answer still shown after New chat');
  }, { id }),

  'theme-toggle': (id) => withPage(async ({ page }) => {
    const cls = () => page.evaluate(() => document.documentElement.classList.contains('dark') ? 'dark' : 'light');
    const before = await cls();
    if (phone) { await openPhoneToolbar(page); await act(page.getByRole('button', { name: 'Theme' }).first()); }
    else await act(page.getByRole('button', { name: 'Toggle theme' }));
    await page.waitForTimeout(500);
    const after = await cls();
    assert(after !== before, `theme stayed ${after}`);
    return `${before} -> ${after}`;
  }, { id }),

  'incognito-toggle': (id) => withPage(async ({ page }) => {
    if (phone) { await openPhoneToolbar(page); await act(page.getByRole('button', { name: 'Ghost Mode' }).first()); }
    else await act(page.getByRole('button', { name: /incognito/i }).first());
    await page.getByText(/Incognito Chat Active/i).first().waitFor({ timeout: 5000 });
    const pressed = phone ? 'n/a (phone toolbar)' : await page.getByRole('button', { name: /incognito/i }).first().getAttribute('aria-pressed');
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
    await act(page.getByRole('combobox').first());
    await page.getByRole('option').first().waitFor({ timeout: 5000 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    assert(await page.getByText('Select language').first().isVisible(), 'first Escape closed Settings instead of the open select');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(800);
    assert(!(await page.getByText('Select language').first().isVisible().catch(() => false)), 'second Escape did not close Settings');
  }, { id }),

  'account-menu-keyboard': (id) => withPage(async ({ page }) => {
    const trigger = page.getByRole('button', { name: ACCOUNT }).first();
    await trigger.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    const items = await page.getByRole('menuitem').count();
    assert(items > 0, 'account menu has no menuitem: Settings / Log out are not reachable by keyboard or screen reader');
    // Walk to "Settings" by keyboard (signed in, the menu opens with it focused; "Log out" follows it).
    const focusedText = () => page.evaluate(() => (document.activeElement?.textContent || '').trim());
    for (let i = 0; i < items && (await focusedText()) !== 'Settings'; i++) await page.keyboard.press('ArrowDown');
    assert((await focusedText()) === 'Settings', `keyboard focus never reached Settings (on ${JSON.stringify(await focusedText())})`);
    await page.keyboard.press('Enter');
    await page.getByText('Select language').first().waitFor({ timeout: 5000 });
  }, { id }),

  'language-switch-zh': (id) => withPage(async ({ page }) => {
    await openSettings(page);
    const combo = page.getByRole('combobox').first();
    await act(combo);
    const zh = page.getByRole('option', { name: /中文|Chinese/ }).first();
    await act(zh);
    await page.waitForTimeout(800);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    const ph = await page.locator('textarea:visible').first().getAttribute('placeholder');
    assert(ph && ph !== 'Ask anything', `placeholder still ${ph} after switching to Chinese`);
    return `placeholder=${ph}`;
  }, { id }),

  // Sites whose answers are in one language (VERIFY_SITE_LANG=it on the legal site) should offer that UI language.
  'site-language-offered': (id) => withPage(async ({ page }) => {
    const lang = process.env.VERIFY_SITE_LANG;
    if (!lang) return 'not applicable: no VERIFY_SITE_LANG';
    const htmlLang = await page.evaluate(() => document.documentElement.lang);
    await openSettings(page);
    await act(page.getByRole('combobox').first());
    const names = await page.getByRole('option').allInnerTexts();
    await page.keyboard.press('Escape');
    const label = { it: /Italiano|Italian/ }[lang] || new RegExp(lang, 'i');
    assert(names.some((n) => label.test(n)), `UI language ${lang} not offered (html lang=${htmlLang}; ${names.length} options: ${names.join(', ').slice(0, 160)})`);
    return `offered; html lang=${htmlLang}`;
  }, { id }),

  'web-search-toggle-in-request': (id) => withPage(async ({ page, box, reqs }) => {
    if (OFF.has('web-search')) return expectAbsent(page, /^Search$|web search|Search the web/i);
    if (phone) { await openPhoneTools(page); await act(page.getByRole('button', { name: /Search the web/ }).first()); await page.keyboard.press('Escape').catch(() => {}); }
    else await act(page.getByRole('button', { name: /^Search$|web search/i }).last());
    await page.waitForTimeout(400);
    await box.fill('Search question'); await box.press('Enter');
    const t = Date.now(); while (!reqs.length && Date.now() - t < 8000) await page.waitForTimeout(100);
    const body = JSON.stringify(reqs[0] || {});
    assert(/"webSearch":true|"useWebSearch":true|"web_search":true|"isWebSearch":true/.test(body), `request does not carry web search on: ${body.slice(0, 300)}`);
  }, { id }),

  'upload-menu': (id) => withPage(async ({ page }) => {
    await act(page.getByRole('button', { name: 'Upload file(s)' }).first());
    await page.waitForTimeout(500);
    const inputs = await page.locator('input[type=file]').count();
    assert(inputs > 0, 'no file input after opening the upload menu');
    const menuText = await page.locator('[role=menu], [data-radix-popper-content-wrapper]').first().innerText().catch(() => '');
    return `file inputs=${inputs}; menu=${menuText.replace(/\s+/g, ' ').slice(0, 120)}`;
  }, { id }),

  'image-mode-toggle': (id) => withPage(async ({ page }) => {
    if (OFF.has('image')) return expectAbsent(page, /Generate Image|Generate images/);
    const before = await composer(page).getAttribute('placeholder');
    if (phone) { await openPhoneTools(page); await act(page.getByRole('button', { name: /Generate images/ }).first()); }
    else await act(page.getByRole('button', { name: 'Generate Image' }).first());
    await page.waitForTimeout(700);
    const visible = await page.locator('textarea:visible').first().getAttribute('placeholder');
    const pressed = await page.getByRole('button', { name: /Generate Image|image/i }).first().getAttribute('aria-pressed');
    return `placeholder ${before} -> ${visible}; aria-pressed=${pressed}`;
  }, { id }),

  'voice-entry-no-crash': (id) => withPage(async ({ page }) => {
    await page.route('**/api/livekit/**', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"voice unavailable (stub)"}' }));
    await act(page.getByRole('button', { name: 'Use voice mode' }).first());
    await page.waitForTimeout(2500);
    const text = await page.locator('body').innerText();
    await page.screenshot({ path: path.join(OUT, `${id}.png`) });
    return /unavailable|error|could not|failed|无法/i.test(text) ? 'shows an unavailable/error message' : 'no visible message (check screenshot)';
  }, { id }),

  'settings-modal-fits-phone': (id) => withPage(async ({ page }) => {
    if (DEVICE === 'desktop') return 'skipped (desktop)';
    await openSettings(page);
    await page.waitForTimeout(600);
    const box = await page.locator('[role=dialog]').first().boundingBox();
    const vp = page.viewportSize();
    await page.screenshot({ path: path.join(OUT, `${id}.png`) });
    assert(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= vp.width + 1 && box.y + box.height <= vp.height + 1,
      `settings dialog ${JSON.stringify(box)} exceeds the ${vp.width}x${vp.height} viewport`);
    const close = page.locator('[role=dialog] button:has(span.sr-only)').first();
    const cb = await close.boundingBox();
    await act(close);
    await page.waitForTimeout(700);
    assert(!(await page.getByText('Select language').first().isVisible().catch(() => false)), 'tapping X did not close settings');
    return `dialog ${Math.round(box.width)}x${Math.round(box.height)}, close ${Math.round(cb.width)}x${Math.round(cb.height)}px`;
  }, { id }),

  'sidebar-drawer-dismiss': (id) => withPage(async ({ page }) => {
    if (DEVICE === 'desktop') return 'skipped (desktop)';
    await act(page.getByRole('button', { name: 'Open sidebar' }));
    await page.getByRole('button', { name: 'New folder' }).first().waitFor({ timeout: 5000 });
    await page.screenshot({ path: path.join(OUT, `${id}-open.png`) });
    const vp = page.viewportSize();
    // Tap the strip of page the drawer leaves uncovered (right edge), as a phone user does to dismiss it.
    // A closed drawer stays in the DOM translated off-screen, so "open" means its control is inside the viewport.
    const onScreen = async (loc) => { const b = await loc.boundingBox().catch(() => null); return !!b && b.x + b.width > 1 && b.x < vp.width - 1; };
    const folderBtn = page.getByRole('button', { name: 'New folder' }).first();
    await page.touchscreen.tap(vp.width - 8, Math.round(vp.height / 2));
    await page.waitForTimeout(900);
    if (await onScreen(folderBtn)) {
      await act(page.getByRole('button', { name: 'Close sidebar' }).first());
      await page.waitForTimeout(900);
      assert(!(await onScreen(folderBtn)), 'drawer cannot be closed');
      return 'tap outside does not close the drawer; Close sidebar does';
    }
    await page.screenshot({ path: path.join(OUT, `${id}-closed.png`) });
    return 'tap outside closes the drawer';
  }, { id }),
};

// First-visit theme: the class present at DOMContentLoaded (before React hydrates) must already match, so no flash.
async function themeAt(scheme, stored) {
  const s = await launch();
  try {
    await s.page.emulateMedia({ colorScheme: scheme });
    if (stored) await s.context.addInitScript((v) => { try { localStorage.setItem('ui-theme', v); } catch {} }, stored);
    await s.page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => { window.__firstPaintTheme = document.documentElement.classList.contains('dark') ? 'dark' : 'light'; });
    });
    await signInIfAsked(s.page);
    await s.page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await s.page.locator('textarea[placeholder="Ask anything"]:visible').first().waitFor({ timeout: 30000 });
    await s.page.waitForTimeout(800);
    return await s.page.evaluate(() => ({
      first: window.__firstPaintTheme,
      settled: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
      stored: localStorage.getItem('ui-theme'),
    }));
  } finally { await s.browser.close(); }
}
checks['theme-first-visit-light-os'] = async () => {
  const r = await themeAt('light', null);
  assert(r.first === 'light' && r.settled === 'light', `light OS, no choice: first paint ${r.first}, settled ${r.settled}`);
  assert(r.stored === null, `a first visit stored ${r.stored}`);
  return JSON.stringify(r);
};
checks['theme-first-visit-dark-os'] = async () => {
  const r = await themeAt('dark', null);
  assert(r.first === 'dark' && r.settled === 'dark', `dark OS, no choice: first paint ${r.first}, settled ${r.settled}`);
  return JSON.stringify(r);
};
checks['theme-stored-choice-wins'] = async () => {
  const r = await themeAt('dark', 'light');
  assert(r.first === 'light' && r.settled === 'light', `stored light on a dark OS: first paint ${r.first}, settled ${r.settled}`);
  return JSON.stringify(r);
};

const only = process.argv.slice(2);
runSuite('shell', checks, only.length ? only : null).then((f) => process.exit(f ? 1 : 0));
