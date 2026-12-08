#!/usr/bin/env node
// Signed-in checks against a DEPLOYED site with one throwaway test account (VERIFY_EMAIL / VERIFY_PASSWORD; values are
// never printed). /api/chat and title generation are stubbed in the browser, so no model is called; chats, folders and
// shares go through the app's own routes and are the test account's own rows. Counts are read through the app's own GET
// routes with the session cookie (never SQL, never a service key). Cleanup: `cleanup-own` deletes every chat and folder
// of the test account through the sidebar UI and proves the counts.
// Usage: VERIFY_BASE_URL=https://<host> VERIFY_STATE_DIR=<dir outside repo> VERIFY_DEVICE=desktop|pixel7|iphone15 \
//        node live-signed-in.cjs [checkId ...]
const path = require('node:path');
const { BASE, OUT, DEVICE, STATE_DIR, statePath, act: rawAct, launch, stubChat, stubSideCalls, sendButton, runSuite, assert, submitComposer } = require('./lib.cjs');

if (!/^https:\/\//.test(BASE)) { console.error('live-signed-in.cjs is for a deployed https site'); process.exit(2); }
if (!STATE_DIR) { console.error('set VERIFY_STATE_DIR (outside the repository)'); process.exit(2); }
if (!process.env.VERIFY_EMAIL || !process.env.VERIFY_PASSWORD) { console.error('VERIFY_EMAIL / VERIFY_PASSWORD not set'); process.exit(2); }
const phone = DEVICE !== 'desktop';
// The last harness action, named in the note when the page asks for a voice token (voice must never start here).
let lastAct = 'none';
const act = (loc) => { lastAct = String(loc).slice(0, 120); return rawAct(loc); };
const uniq = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const composer = (page) => page.locator('textarea[placeholder]:visible').first();
const ACCOUNT = /@/;

/** Errors and failed requests of a page, for the per-check note. */
function watch(page) {
  const w = { cons: [], failed: [] };
  page.on('console', (m) => { if (m.type() === 'error') w.cons.push(m.text().slice(0, 140)); });
  page.on('request', (r) => { if (r.url().includes('/api/livekit/')) w.failed.push(`VOICE TOKEN REQUESTED after ${lastAct}`); });
  page.on('response', (r) => { if (r.status() >= 400) { const u = new URL(r.url()); w.failed.push(`${r.status()} ${r.request().method()} ${u.host === new URL(BASE).host ? '' : u.host}${u.pathname}`); } });
  return w;
}
const watchNote = (w) => [w.failed.length ? `failed requests: ${[...new Set(w.failed)].join(', ')}` : '', w.cons.length ? `console errors: ${w.cons.length}` : ''].filter(Boolean).join('; ');

async function signInForm(page, password = process.env.VERIFY_PASSWORD) {
  await page.context().clearCookies();
  await page.goto(BASE + '/auth', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(BASE + '/auth', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('#email').fill(process.env.VERIFY_EMAIL);
  await page.locator('#password').fill(password);
  await act(page.locator('form button[type="submit"]').first());
}

/** A page signed in from the saved state; /api/chat and titles stubbed. */
async function withUser(fn, { id, answers = ['Signed-in stub answer.'], stub = true } = {}) {
  const s = await launch();
  const w = watch(s.page);
  try {
    if (stub) { await stubSideCalls(s.page); s.reqs = await stubChat(s.page, answers); }
    await s.page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    if (new URL(s.page.url()).pathname.startsWith('/auth')) throw new Error('saved session is not signed in; run sign-in first');
    await composer(s.page).waitFor({ timeout: 30000 });
    await s.page.waitForTimeout(1500);
    const out = await fn(s);
    assert(s.errors.length === 0, s.errors[0] || '');
    return [out, watchNote(w)].filter(Boolean).join('; ');
  } catch (e) {
    await s.page.screenshot({ path: path.join(OUT, `fail-${id}.png`) }).catch(() => {});
    throw e;
  } finally { await s.browser.close(); }
}

const api = async (page, p) => { const r = await page.request.get(BASE + p); assert(r.ok(), `GET ${p} -> ${r.status()}`); return r.json(); };
// Chats and folders are listed per workspace: organization_id of the current workspace (null = personal).
const currentOrg = (page) => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('organization-storage') || '{}').state?.currentOrganization?.id || null; } catch { return null; } });
const orgQ = async (page) => `organization_id=${(await currentOrg(page)) || 'null'}`;
const chatList = async (page) => api(page, `/api/chats?limit=100&${await orgQ(page)}`);
const chatCount = async (page) => (await chatList(page)).pagination.total;
const chatTitles = async (page) => (await chatList(page)).chats.map((c) => c.title || '');
const folderList = async (page) => (await api(page, `/api/folders?${await orgQ(page)}`)).folders;
const folderNames = async (page) => (await folderList(page)).map((f) => f.name);

const inViewport = async (page, loc) => {
  const b = await loc.boundingBox().catch(() => null); const vp = page.viewportSize();
  return !!b && b.width > 0 && b.x + b.width > 1 && b.x < vp.width - 1 && b.y + b.height > 1 && b.y < vp.height - 1;
};
async function openSidebar(page) {
  const closes = page.getByRole('button', { name: 'Close sidebar' });
  for (let i = 0; i < await closes.count(); i++) if (await inViewport(page, closes.nth(i))) return;
  // A phone may restore the drawer open after a reload; its header has a back arrow, not "Close sidebar".
  const folderBtns = page.getByRole('button', { name: 'New folder' });
  for (let i = 0; i < await folderBtns.count(); i++) if (await inViewport(page, folderBtns.nth(i))) return;
  const open = page.getByRole('button', { name: 'Open sidebar' });
  if (await open.isVisible().catch(() => false)) { await act(open); await page.waitForTimeout(600); }
}
async function closeSidebarOnPhone(page) {
  if (!phone) return;
  const c = page.getByRole('button', { name: 'Close sidebar' });
  for (let i = 0; i < await c.count(); i++) if (await inViewport(page, c.nth(i))) { await act(c.nth(i)); await page.waitForTimeout(400); return; }
}
async function newChat(page) {
  await openSidebar(page);
  await act(page.getByRole('button', { name: 'New chat' }).locator('visible=true').first());
  await page.waitForTimeout(800);
  await closeSidebarOnPhone(page);
}
async function sendStub(s, text, answer = 'Signed-in stub answer.') {
  const box = composer(s.page);
  await act(box); await box.fill(text); await submitComposer(s.page, box);
  await s.page.getByText(answer).first().waitFor({ timeout: 20000 });
  await s.page.waitForTimeout(3000); // the client saves the turn after the stream ends
}
/** The menu trigger of a sidebar row: the last button of the row's NEAREST .group ancestor (an outer .group on phones
 *  ends with the composer's "Use voice mode" button). */
const rowMenuButton = (row) => row.locator('xpath=ancestor::*[contains(concat(" ", normalize-space(@class), " "), " group ")][1]').locator('button').last();
// Sidebar rows only: a chat row carries the MessageSquare icon, a folder row the Folder icon. A bare text match also hits
// the user's own message bubble (titles are the question, title-cased), whose group ends with "Use voice mode".
const rowByTitle = (page, title) => {
  const re = new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  const rows = page.locator('.group').filter({ has: page.locator('svg.lucide-message-square, svg.lucide-folder') }).filter({ has: page.getByText(re) });
  return rows.last().getByText(re).first(); // the innermost matching .group is the row itself
};
async function openRowMenu(page, title) {
  const row = rowByTitle(page, title);
  await row.waitFor({ timeout: 15000 });
  if (!phone) await row.hover();
  const trigger = rowMenuButton(row);
  if (phone) assert((await trigger.evaluate((b) => getComputedStyle(b).opacity)) !== '0', 'row menu trigger invisible on touch');
  if (process.env.VERIFY_DEBUG) { await page.screenshot({ path: path.join(OUT, 'debug-rowmenu.png') }); console.log('trigger', await trigger.evaluate((b) => b.outerHTML.slice(0, 200)), JSON.stringify(await trigger.boundingBox())); }
  await act(trigger);
  await page.waitForTimeout(400);
}
async function renameRow(page, from, to) {
  await openRowMenu(page, from);
  await act(page.getByText('Rename', { exact: true }).locator('visible=true').last());
  const input = page.locator('input[type="text"]:focus');
  await input.waitFor({ timeout: 5000 });
  await input.fill(to); await input.press('Enter');
  await page.waitForTimeout(1500);
}
async function deleteRow(page, title) {
  await openRowMenu(page, title);
  await act(page.getByText('Delete', { exact: true }).locator('visible=true').last());
  await act(page.getByRole('button', { name: 'Delete' }).locator('visible=true').last());
  await page.waitForTimeout(1500);
}
/** Send a stubbed turn in a new chat and give it a unique title through Rename; returns that title. */
async function seedChat(s, tag, answer) {
  await newChat(s.page);
  await sendStub(s, `${tag} ${uniq()}`, answer);
  await openSidebar(s.page);
  const title = `verify-${tag}-${uniq()}`;
  const titles = await chatTitles(s.page);
  await renameRow(s.page, titles[0], title);
  return title;
}

const checks = {
  'wrong-password-shows-error': async (id) => {
    const s = await launch();
    try {
      await signInForm(s.page, `${process.env.VERIFY_PASSWORD}-wrong`);
      await s.page.waitForTimeout(5000);
      const p = new URL(s.page.url()).pathname;
      const err = await s.page.locator('[role=alert], .text-red-500, .text-destructive, [class*="error"]').locator('visible=true').count();
      await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
      assert(p.startsWith('/auth'), `wrong password left /auth for ${p}`);
      assert(err > 0, 'no visible error after a wrong password');
      return `stayed on ${p}; error elements ${err}`;
    } finally { await s.browser.close(); }
  },

  'sign-in': async (id) => {
    const s = await launch();
    const w = watch(s.page);
    try {
      const t0 = Date.now();
      await signInForm(s.page);
      await s.page.waitForURL((u) => !u.pathname.startsWith('/auth'), { timeout: 30000 });
      await composer(s.page).waitFor({ timeout: 30000 });
      const ms = Date.now() - t0;
      await s.page.waitForTimeout(3000);
      await s.context.storageState({ path: statePath(DEVICE) });
      await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
      return [`on ${new URL(s.page.url()).pathname} in ${ms} ms`, watchNote(w)].filter(Boolean).join('; ');
    } catch (e) { await s.page.screenshot({ path: path.join(OUT, `fail-${id}.png`) }).catch(() => {}); throw e; } finally { await s.browser.close(); }
  },

  'session-persists-reload': (id) => withUser(async (s) => {
    await s.page.reload({ waitUntil: 'domcontentloaded' });
    await composer(s.page).waitFor({ timeout: 30000 });
    assert(!new URL(s.page.url()).pathname.startsWith('/auth'), 'reload signed the user out');
    assert(await s.page.getByRole('button', { name: ACCOUNT }).first().isVisible(), 'account button (email) not shown after reload');
    return 'still signed in';
  }, { id }),

  'history-persists-after-reload': (id) => withUser(async (s) => {
    const before = await chatCount(s.page);
    await newChat(s.page);
    await sendStub(s, `History check ${uniq()}`);
    const after = await chatCount(s.page);
    assert(after === before + 1, `own chats ${before} -> ${after} after one conversation`);
    await s.page.reload({ waitUntil: 'domcontentloaded' });
    await composer(s.page).waitFor({ timeout: 30000 });
    await openSidebar(s.page);
    const t = (await chatTitles(s.page))[0];
    await rowByTitle(s.page, t).waitFor({ timeout: 15000 });
    return `chats ${before} -> ${after}; row visible after reload`;
  }, { id }),

  'reopen-chat-and-send': (id) => withUser(async (s) => {
    const title = await seedChat(s, 'reopen');
    await newChat(s.page);
    await openSidebar(s.page);
    await act(rowByTitle(s.page, title));
    await s.page.getByText('Signed-in stub answer.').first().waitFor({ timeout: 15000 });
    await closeSidebarOnPhone(s.page);
    const n = s.reqs.length;
    await sendStub(s, 'Follow-up in a reopened chat', 'Second stub answer.');
    assert(s.reqs.length === n + 1, 'follow-up not sent');
    const msgs = s.reqs.at(-1).messages || [];
    assert(msgs.length >= 3, `follow-up request carries ${msgs.length} messages (history lost)`);
    return `follow-up carried ${msgs.length} messages`;
  }, { id, answers: ['Signed-in stub answer.', 'Second stub answer.'] }),

  'rename-chat-persists': (id) => withUser(async (s) => {
    const title = await seedChat(s, 'rename');
    assert((await chatTitles(s.page)).includes(title), 'renamed title not stored');
    await s.page.reload({ waitUntil: 'domcontentloaded' });
    await composer(s.page).waitFor({ timeout: 30000 });
    await openSidebar(s.page);
    await rowByTitle(s.page, title).waitFor({ timeout: 15000 });
    return 'stored and shown after reload';
  }, { id }),

  'rename-escape-cancels': (id) => withUser(async (s) => {
    const title = await seedChat(s, 'escape');
    await openRowMenu(s.page, title);
    await act(s.page.getByText('Rename', { exact: true }).locator('visible=true').last());
    const input = s.page.locator('input[type="text"]:focus');
    await input.waitFor({ timeout: 5000 });
    await input.fill('should-not-be-saved'); await input.press('Escape');
    await s.page.waitForTimeout(1500);
    const titles = await chatTitles(s.page);
    assert(titles.includes(title) && !titles.includes('should-not-be-saved'), 'Escape saved the rename');
    return 'Escape kept the old title';
  }, { id }),

  'delete-chat-persists': (id) => withUser(async (s) => {
    const title = await seedChat(s, 'delete');
    const before = await chatCount(s.page);
    await deleteRow(s.page, title);
    const after = await chatCount(s.page);
    assert(after === before - 1 && !(await chatTitles(s.page)).includes(title), `own chats ${before} -> ${after} after delete`);
    return `chats ${before} -> ${after}`;
  }, { id }),

  'search-chats': (id) => withUser(async (s) => {
    const title = await seedChat(s, 'search');
    await openSidebar(s.page);
    // Phones: the drawer has its own search field; desktop: the Search icon opens one.
    if (!phone) await act(s.page.getByRole('button', { name: 'Search' }).locator('visible=true').first());
    const input = s.page.locator('input[type=text][placeholder]:visible').last();
    await input.waitFor({ timeout: 5000 });
    await input.fill(title.split('-').slice(0, 2).join('-') + '-' + title.split('-')[2]);
    await s.page.waitForTimeout(1500);
    const hits = await s.page.getByText(new RegExp(title.replace(/[-]/g, '.'), 'i')).locator('visible=true').count();
    await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
    assert(hits > 0, 'search did not show the chat');
    await s.page.keyboard.press('Escape');
    return `hits ${hits}`;
  }, { id }),

  'share-link-opens-signed-out': (id) => withUser(async (s) => {
    const title = await seedChat(s, 'share', 'Shared stub answer.');
    await openSidebar(s.page);
    await act(rowByTitle(s.page, title));
    await s.page.getByText('Shared stub answer.').first().waitFor({ timeout: 15000 });
    await closeSidebarOnPhone(s.page);
    if (phone) { const t = s.page.getByRole('button', { name: 'Open toolbar' }); if (await t.isVisible().catch(() => false)) { await act(t); await s.page.waitForTimeout(500); } }
    const shares = s.page.getByRole('button', { name: /^share( chat)?$/i });
    let btn = null;
    for (let i = 0; i < await shares.count(); i++) if (await inViewport(s.page, shares.nth(i))) { btn = shares.nth(i); break; }
    assert(btn, 'no Share chat button on screen');
    await act(btn);
    await act(s.page.getByRole('button', { name: /generate|share link|create/i }).locator('visible=true').last());
    const urlBox = s.page.locator('input[readonly]').locator('visible=true').first();
    await urlBox.waitFor({ timeout: 15000 });
    const url = await urlBox.inputValue();
    assert(/\/shared\/[\w-]+$/.test(url), 'share dialog did not show a /shared/<id> link');
    await s.page.keyboard.press('Escape');
    const anon = await launch({ device: DEVICE });
    try {
      await anon.context.clearCookies();
      await anon.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await anon.page.waitForTimeout(4000);
      const final = new URL(anon.page.url()).pathname;
      assert(final === new URL(url).pathname, `signed-out viewer was sent to ${final}`);
      assert(await anon.page.getByText('Shared stub answer.').first().isVisible().catch(() => false), 'shared content not visible signed out');
      assert(!(await anon.page.locator('textarea[placeholder]:visible').count()), 'shared page offers a composer to a signed-out viewer');
      await anon.page.screenshot({ path: path.join(OUT, `${id}-anonymous.png`) });
    } finally { await anon.browser.close(); }
    return 'link created; renders read-only signed out (no revoke control in the dialog)';
  }, { id, answers: ['Shared stub answer.'] }),

  'folder-create-rename-move-delete': (id) => withUser(async (s) => {
    const title = await seedChat(s, 'folder');
    const before = (await folderNames(s.page)).length;
    await openSidebar(s.page);
    await act(s.page.getByRole('button', { name: 'New folder' }).locator('visible=true').first());
    const input = s.page.locator('input:focus');
    await input.waitFor({ timeout: 5000 });
    const name = `verify-folder-${uniq()}`;
    await input.fill(name); await input.press('Enter');
    await s.page.waitForTimeout(1500);
    assert((await folderNames(s.page)).includes(name), 'folder not stored');
    // move the chat in
    await openRowMenu(s.page, title);
    await act(s.page.getByText('Move to folder', { exact: true }).locator('visible=true').last());
    await s.page.waitForTimeout(400);
    await act(s.page.getByText(name, { exact: true }).locator('visible=true').last());
    await s.page.waitForTimeout(1500);
    const fid = (await folderList(s.page)).find((f) => f.name === name).id;
    const inFolder = (await chatList(s.page)).chats.find((c) => c.title === title);
    assert(inFolder && inFolder.folder_id === fid, 'chat not moved into the folder');
    // move it out: the folder is collapsed, so expand it first
    const fRow = s.page.getByText(name, { exact: true }).locator('visible=true').first().locator('xpath=ancestor::*[contains(concat(" ", normalize-space(@class), " "), " group ")][1]');
    if (await fRow.locator('svg.lucide-chevron-right').count()) await act(fRow.locator('svg.lucide-chevron-right').first());
    await s.page.waitForTimeout(800);
    await s.page.screenshot({ path: path.join(OUT, `${id}-expanded.png`) });
    await openRowMenu(s.page, title);
    await act(s.page.getByText('Move to folder', { exact: true }).locator('visible=true').last());
    await s.page.waitForTimeout(400);
    await act(s.page.getByText('Remove from folder', { exact: true }).locator('visible=true').last());
    await s.page.waitForTimeout(1500);
    const out = (await chatList(s.page)).chats.find((c) => c.title === title);
    assert(out && !out.folder_id, 'chat not removed from the folder');
    // rename folder: the folder row's own menu
    const folderRow = s.page.getByText(name).locator('visible=true').first();
    await folderRow.waitFor({ timeout: 10000 });
    if (!phone) await folderRow.hover();
    await act(rowMenuButton(folderRow));
    await s.page.waitForTimeout(400);
    let renamed = 'n/a';
    if (await s.page.getByText('Rename', { exact: true }).locator('visible=true').count()) {
      await act(s.page.getByText('Rename', { exact: true }).locator('visible=true').last());
      const fi = s.page.locator('input:focus'); await fi.waitFor({ timeout: 5000 });
      const name2 = `${name}-r`; await fi.fill(name2); await fi.press('Enter'); await s.page.waitForTimeout(1500);
      renamed = (await folderNames(s.page)).includes(name2) ? 'ok' : 'NOT STORED';
      assert(renamed === 'ok', 'folder rename not stored');
      if (!phone) await rowByTitle(s.page, name2).hover();
      await act(rowMenuButton(rowByTitle(s.page, name2)));
      await s.page.waitForTimeout(400);
    }
    await act(s.page.getByText('Delete', { exact: true }).locator('visible=true').last());
    const confirm = s.page.getByRole('button', { name: /^Delete/ }).locator('visible=true');
    if (await confirm.count()) await act(confirm.last());
    await s.page.waitForTimeout(1500);
    const after = (await folderNames(s.page)).length;
    assert(after === before, `folders ${before + 1} -> ${after} after delete`);
    assert((await chatTitles(s.page)).includes(title), 'deleting the empty folder removed the chat');
    return `create, move in/out, rename ${renamed}, delete; folders back to ${after}`;
  }, { id }),

  'incognito-chat-not-saved': (id) => withUser(async (s) => {
    const before = await chatCount(s.page);
    await newChat(s.page);
    if (phone) { await act(s.page.getByRole('button', { name: 'Open toolbar' })); await s.page.waitForTimeout(400); await act(s.page.getByRole('button', { name: 'Ghost Mode' }).first()); }
    else await act(s.page.getByRole('button', { name: /incognito/i }).first());
    await s.page.getByText(/Incognito Chat Active/i).first().waitFor({ timeout: 5000 });
    await sendStub(s, `Incognito ${uniq()}`, 'Incognito stub answer.');
    const after = await chatCount(s.page);
    assert(after === before, `own chats ${before} -> ${after} after an incognito chat`);
    return `chats unchanged (${after})`;
  }, { id, answers: ['Incognito stub answer.'] }),

  'settings-languages-and-tabs': (id) => withUser(async (s) => {
    await act(s.page.getByRole('button', { name: ACCOUNT }).first());
    await act(s.page.getByText('Settings', { exact: true }).locator('visible=true').last());
    await s.page.getByText('Select language').first().waitFor({ timeout: 8000 });
    const tabs = await s.page.locator('[role=dialog] [role=tab], [role=dialog] nav button').locator('visible=true').allInnerTexts();
    await act(s.page.getByRole('combobox').first());
    const opts = await s.page.getByRole('option').allInnerTexts();
    await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
    await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(300);
    await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(500);
    assert(!(await s.page.getByText('Select language').first().isVisible().catch(() => false)), 'settings did not close with Escape');
    assert(opts.length > 1, 'language list empty');
    return `languages offered ${opts.length}; tabs: ${tabs.map((t) => t.trim()).filter(Boolean).join('|').slice(0, 160)}`;
  }, { id }),

  'workspace-switcher-view': (id) => withUser(async (s) => {
    await openSidebar(s.page);
    const sw = s.page.locator('button:has(svg.lucide-building-2), button:has(svg.lucide-building2), button:has(svg.lucide-building)').locator('visible=true').first();
    if (!(await sw.count())) return 'no workspace switcher on screen';
    await act(sw); await s.page.waitForTimeout(600);
    const items = await s.page.locator('[role=menuitem], [role=option], [role=menu] button').locator('visible=true').count();
    await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
    await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(400);
    const still = await s.page.locator('[role=menu]').locator('visible=true').count();
    assert(still === 0, 'workspace menu did not close with Escape');
    return `switcher entries ${items}; closed with Escape (view only, no switch)`;
  }, { id }),

  'keyboard-focus-visible': (id) => withUser(async (s) => {
    const seen = [];
    for (let i = 0; i < 12; i++) {
      await s.page.keyboard.press('Tab');
      const f = await s.page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e); return { name: (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 24), ring: cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px' || /ring|shadow/.test(cs.boxShadow) && cs.boxShadow !== 'none' }; });
      if (f) seen.push(f);
    }
    const noRing = seen.filter((f) => !f.ring).map((f) => f.name);
    assert(seen.length >= 5, `only ${seen.length} focusable stops in 12 Tabs`);
    return `${seen.length} stops; without visible focus: ${noRing.length ? noRing.join('|') : 'none'}`;
  }, { id }),

  'sign-out-and-protected-routes': async (id) => {
    const s = await launch();
    try {
      await s.page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await composer(s.page).waitFor({ timeout: 30000 });
      await act(s.page.getByRole('button', { name: ACCOUNT }).first());
      await act(s.page.getByText(/^Log ?out$|^Sign ?out$/i).locator('visible=true').first());
      await s.page.waitForURL(/\/auth/, { timeout: 20000 });
      const res = [];
      for (const r of ['/', '/pricing']) {
        await s.page.goto(BASE + r, { waitUntil: 'domcontentloaded' });
        await s.page.waitForTimeout(3000);
        res.push(`${r}->${new URL(s.page.url()).pathname}`);
      }
      const chats = await s.page.request.get(BASE + '/api/chats');
      res.push(`/api/chats ${chats.status()}`);
      assert(res[0] === '/->/auth', `signed-out / went to ${res[0]}`);
      assert(chats.status() === 401, `signed-out /api/chats answered ${chats.status()}`);
      return res.join(', ');
    } finally { await s.browser.close(); }
  },

  /** Cleanup: delete every chat and folder of the test account through the sidebar, prove the counts. */
  'cleanup-own': (id) => withUser(async (s) => {
    const chats0 = await chatCount(s.page); const folders0 = (await folderNames(s.page)).length;
    await openSidebar(s.page);
    for (const name of await folderNames(s.page)) {
      const row = rowByTitle(s.page, name);
      await row.waitFor({ timeout: 10000 });
      if (!phone) await row.hover();
      await act(rowMenuButton(row));
      await act(s.page.getByText('Delete', { exact: true }).locator('visible=true').last());
      const c = s.page.getByRole('button', { name: /^Delete/ }).locator('visible=true'); if (await c.count()) await act(c.last());
      await s.page.waitForTimeout(1500);
    }
    for (let guard = 0; guard < 200; guard++) {
      const titles = await chatTitles(s.page);
      if (!titles.length) break;
      await s.page.reload({ waitUntil: 'domcontentloaded' }); await composer(s.page).waitFor({ timeout: 30000 }); await openSidebar(s.page);
      await deleteRow(s.page, titles[0]);
    }
    const chats1 = await chatCount(s.page); const folders1 = (await folderNames(s.page)).length;
    assert(chats1 === 0 && folders1 === 0, `left: chats ${chats1}, folders ${folders1}`);
    return `chats ${chats0} -> ${chats1}, folders ${folders0} -> ${folders1}`;
  }, { id }),
};

const only = process.argv.slice(2);
const order = ['wrong-password-shows-error', 'sign-in'];
runSuite('live-signed-in', checks, only.length ? only : Object.keys(checks).filter((k) => !['cleanup-own', 'sign-out-and-protected-routes'].includes(k) || order.includes(k))).then((f) => process.exit(f ? 1 : 0));
