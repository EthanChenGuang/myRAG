#!/usr/bin/env node
// Signed-in checks against a LOCAL Supabase stack (supabase start + supabase/*-setup.sql + migrations) with throwaway
// users. Never point this at a real project. /api/chat and title generation are stubbed in the browser; chats,
// folders, shares and documents go through the app's real routes into the local database.
// Env: VERIFY_BASE_URL (local build with NEXT_PUBLIC_AUTH_ENABLED=true), VERIFY_DB_URL (local Postgres),
//      VERIFY_USER_EMAIL / VERIFY_USER_PASSWORD (plain user), VERIFY_ADMIN_EMAIL / VERIFY_ADMIN_PASSWORD (admin).
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { BASE, OUT, DEVICE, act, launch, stubChat, stubSideCalls, sendButton, composer, runSuite, assert } = require('./lib.cjs');

const DB = process.env.VERIFY_DB_URL || '';
if (!/^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):/.test(DB)) { console.error('signed-in.cjs needs VERIFY_DB_URL on 127.0.0.1/localhost (local stack only)'); process.exit(2); }
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(BASE)) { console.error('signed-in.cjs only drives a local build'); process.exit(2); }
const USER = { email: process.env.VERIFY_USER_EMAIL, password: process.env.VERIFY_USER_PASSWORD };
const ADMIN = { email: process.env.VERIFY_ADMIN_EMAIL, password: process.env.VERIFY_ADMIN_PASSWORD };
const sql = (q) => execFileSync('psql', [DB, '-Atc', q], { encoding: 'utf8' }).trim();
const uniq = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function signIn(s, who) {
  await s.page.goto(BASE + '/auth', { waitUntil: 'domcontentloaded' });
  await s.page.locator('#email').fill(who.email);
  await s.page.locator('#password').fill(who.password);
  await act(s.page.locator('form button[type="submit"]').first());
  await s.page.waitForURL((u) => !u.pathname.startsWith('/auth'), { timeout: 20000 });
  await composer(s.page).waitFor({ timeout: 30000 });
}

async function withUser(who, fn, { id, answers = ['Signed-in answer.'] } = {}) {
  const s = await launch();
  try {
    await stubSideCalls(s.page);
    s.reqs = await stubChat(s.page, answers);
    await signIn(s, who);
    return await fn(s);
  } catch (e) {
    await s.page.screenshot({ path: path.join(OUT, `fail-${id}.png`) }).catch(() => {});
    throw e;
  } finally { await s.browser.close(); }
}

const userId = (email) => sql(`select id from auth.users where email = '${email.replace(/'/g, "''")}'`);
async function sendAndWait(s, text, answer) {
  const box = composer(s.page);
  await act(box); await box.fill(text); await box.press('Enter');
  await s.page.getByText(answer).first().waitFor({ timeout: 15000 });
  await s.page.waitForTimeout(2500); // the client saves the turn after the stream ends
}
/** Open the menu of the newest chat row: its trigger is the last button inside the row's .group container. */
const newestTitle = (email) => sql(`select title from public.chats where user_id = '${userId(email)}' order by created_at desc limit 1`);
/** The visible sidebar row of the user's newest chat, found by its stored title. */
// The sidebar title-cases titles for display, so match case-insensitively on the whole text.
const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const newestRow = (page, email) => page.getByText(new RegExp(`^${escapeRe(newestTitle(email))}$`, 'i')).locator('visible=true').first();
async function openChatMenu(page, email = USER.email) {
  const title = newestRow(page, email);
  await title.waitFor({ timeout: 15000 });
  if (DEVICE === 'desktop') await title.hover();
  const trigger = page.locator('.group', { has: title }).last().locator('button').last();
  const op = await trigger.evaluate((b) => getComputedStyle(b).opacity);
  if (DEVICE !== 'desktop') assert(op !== '0', 'chat row menu trigger is invisible on a touch screen (opacity 0)');
  await act(trigger);
}
const inViewport = async (page, loc) => {
  const b = await loc.boundingBox().catch(() => null); const vp = page.viewportSize();
  return !!b && b.width > 0 && b.x + b.width > 1 && b.x < vp.width - 1 && b.y + b.height > 1 && b.y < vp.height - 1;
};
async function openSidebar(page) {
  // A phone may restore the drawer already open after a reload; then its Close button covers the header.
  const closes = page.getByRole('button', { name: 'Close sidebar' });
  for (let i = 0; i < await closes.count(); i++) if (await inViewport(page, closes.nth(i))) return;
  const open = page.getByRole('button', { name: 'Open sidebar' });
  if (await open.isVisible().catch(() => false)) { await act(open); await page.waitForTimeout(500); }
}
const chatRowsFor = (email) => sql(`select count(*) from public.chats where user_id = '${userId(email)}'`);

/** Admin mode the way an admin turns it on: account menu -> Settings -> Admin -> Activate Admin Access. */
async function enterAdmin(s, who) {
  await act(s.page.getByRole('button', { name: who.email }).first());
  await act(s.page.getByText('Settings', { exact: true }).last());
  await act(s.page.getByRole('tab', { name: 'Admin' }).or(s.page.getByRole('button', { name: 'Admin', exact: true })).first());
  await act(s.page.getByRole('button', { name: 'Activate Admin Access' }));
  await s.page.getByText(/Admin access successfully activated|Admin Authenticated/).first().waitFor({ timeout: 15000 });
  await s.page.keyboard.press('Escape');
  await s.page.waitForTimeout(800);
}

const checks = {
  'sign-in-lands-on-chat': (id) => withUser(USER, async (s) => `on ${new URL(s.page.url()).pathname}`, { id }),

  'history-persists-after-reload': (id) => withUser(USER, async (s) => {
    const before = Number(chatRowsFor(USER.email));
    const q = `History check ${uniq()}`;
    await sendAndWait(s, q, 'Signed-in answer.');
    const after = Number(chatRowsFor(USER.email));
    assert(after === before + 1, `chats rows ${before} -> ${after} after one new conversation`);
    await s.page.reload({ waitUntil: 'domcontentloaded' });
    await composer(s.page).waitFor({ timeout: 30000 });
    await openSidebar(s.page);
    const stored = sql(`select messages::text from public.chats where user_id = '${userId(USER.email)}' order by created_at desc limit 1`);
    assert(stored.includes(q), 'the question is not in the stored chat');
    assert(stored.includes('Signed-in answer.'), 'the answer is not in the stored chat');
    return `chat row stored with question and answer`;
  }, { id }),

  'reopen-persisted-chat-and-send': (id) => withUser(USER, async (s) => {
    await sendAndWait(s, `Reopen check ${uniq()}`, 'The processing step is still loading while generating the report.');
    await s.page.reload({ waitUntil: 'domcontentloaded' });
    await composer(s.page).waitFor({ timeout: 30000 });
    await openSidebar(s.page);
    await act(newestRow(s.page, USER.email));
    await s.page.getByText('The processing step').first().waitFor({ timeout: 15000 });
    if (DEVICE !== 'desktop') { const close = s.page.getByRole('button', { name: 'Close sidebar' }).first(); if (await close.isVisible().catch(() => false)) await act(close); }
    const box = composer(s.page);
    await act(box); await box.fill('Follow-up on a reopened chat');
    await sendButton(s.page).waitFor({ timeout: 5000 });
    assert(await sendButton(s.page).isEnabled(), 'Send disabled in a reopened chat whose answer mentions processing/loading/generating');
    await act(sendButton(s.page));
    const t = Date.now(); while (s.reqs.length < 2 && Date.now() - t < 8000) await s.page.waitForTimeout(100);
    assert(s.reqs.length === 2, 'the follow-up in the reopened chat was not sent');
  }, { id, answers: ['The processing step is still loading while generating the report.', 'Follow-up answer.'] }),

  'rename-chat-persists': (id) => withUser(USER, async (s) => {
    await sendAndWait(s, `Rename check ${uniq()}`, 'Signed-in answer.');
    await openSidebar(s.page);
    await openChatMenu(s.page);
    await act(s.page.getByText('Rename', { exact: true }).last());
    const input = s.page.locator('input[type="text"]:focus');
    await input.waitFor({ timeout: 5000 });
    const title = `重命名测试 ${uniq()}`;
    await input.fill(title);
    await input.press('Enter');
    await s.page.waitForTimeout(1500);
    const stored = sql(`select count(*) from public.chats where user_id = '${userId(USER.email)}' and title = '${title}'`);
    assert(stored === '1', `renamed title not stored (rows=${stored})`);
    await s.page.reload({ waitUntil: 'domcontentloaded' });
    await composer(s.page).waitFor({ timeout: 30000 });
    await openSidebar(s.page);
    await s.page.getByText(new RegExp(escapeRe(title), 'i')).locator('visible=true').first().waitFor({ timeout: 10000 });
  }, { id }),

  'delete-chat-persists': (id) => withUser(USER, async (s) => {
    await sendAndWait(s, `Delete check ${uniq()}`, 'Signed-in answer.');
    const before = Number(chatRowsFor(USER.email));
    await openSidebar(s.page);
    await openChatMenu(s.page);
    await act(s.page.getByText('Delete', { exact: true }).last());
    await act(s.page.getByRole('button', { name: 'Delete' }).last());
    await s.page.waitForTimeout(1500);
    const after = Number(chatRowsFor(USER.email));
    assert(after === before - 1, `chats rows ${before} -> ${after} after delete`);
  }, { id }),

  'share-link-opens-signed-out': (id) => withUser(USER, async (s) => {
    await sendAndWait(s, `Share check ${uniq()}`, 'Shared answer text.');
    if (DEVICE !== 'desktop') { await act(s.page.getByRole('button', { name: 'Open toolbar' })); await s.page.waitForTimeout(500); }
    const shares = s.page.getByRole('button', { name: /share/i });
    let shareBtn = null;
    for (let i = 0; i < await shares.count(); i++) { if (await inViewport(s.page, shares.nth(i))) { shareBtn = shares.nth(i); break; } }
    assert(shareBtn, 'no share button on screen');
    await act(shareBtn);
    const gen = s.page.getByRole('button', { name: /generate|create|share link|copy/i }).last();
    await act(gen);
    await s.page.waitForTimeout(1500);
    const shareId = sql(`select share_id from public.chats where user_id = '${userId(USER.email)}' and share_id is not null order by updated_at desc limit 1`);
    assert(shareId, 'no share id stored');
    const anon = await launch();
    try {
      await anon.page.goto(BASE + `/shared/${shareId}`, { waitUntil: 'domcontentloaded' });
      await anon.page.waitForTimeout(3000);
      const final = new URL(anon.page.url()).pathname;
      await anon.page.screenshot({ path: path.join(OUT, `${id}-anonymous.png`) });
      assert(final === `/shared/${shareId}`, `signed-out viewer of a shared link was sent to ${final}`);
      assert(await anon.page.getByText('Shared answer text.').first().isVisible().catch(() => false), 'shared chat content not visible to a signed-out viewer');
    } finally { await anon.browser.close(); }
  }, { id, answers: ['Shared answer text.'] }),

  'folder-create-persists': (id) => withUser(USER, async (s) => {
    await openSidebar(s.page);
    await act(s.page.getByRole('button', { name: 'New folder' }).first());
    const input = s.page.locator('input[placeholder]:focus, input[type="text"]:focus').first();
    await input.waitFor({ timeout: 5000 });
    const name = `文件夹 ${uniq()}`;
    await input.fill(name);
    await input.press('Enter');
    await s.page.waitForTimeout(1500);
    const stored = sql(`select count(*) from public.folders where user_id = '${userId(USER.email)}' and name = '${name}'`);
    assert(stored === '1', `folder not stored (rows=${stored})`);
  }, { id }),

  'title-failure-ends-spinner': (id) => withUser(USER, async (s) => {
    // The title service is down: the new chat must still get a settled sidebar entry, not an endless spinner.
    await s.page.unroute('**/api/title');
    await s.page.route('**/api/title', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"title service unavailable (stub)"}' }));
    await sendAndWait(s, `Title failure ${uniq()}`, 'Signed-in answer.');
    await openSidebar(s.page);
    await s.page.waitForTimeout(6000);
    const spinners = await s.page.locator('nav .animate-spin, aside .animate-spin, [class*="sidebar"] .animate-spin').locator('visible=true').count();
    await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
    assert(spinners === 0, `${spinners} title spinner(s) still turning 6 s after the title service failed`);
  }, { id }),

  'documents-list-and-delete': (id) => withUser(ADMIN, async (s) => {
    // A synthetic document row for the admin (no upload: that would call a paid embedding API).
    const name = `verify-synthetic-${uniq()}.txt`;
    const docId = sql(`insert into public.documents (id, filename, content, lineage_id, source_key, user_id)
      values (gen_random_uuid(), '${name}', 'Synthetic verification text.', gen_random_uuid(), 'verify:'||gen_random_uuid(), '${userId(ADMIN.email)}') returning id`).split('\n')[0];
    await enterAdmin(s, ADMIN);
    await sendAndWait(s, `Docs check ${uniq()}`, 'Signed-in answer.'); // the dashboard button shows once a chat is active
    if (DEVICE !== 'desktop') { await act(s.page.getByRole('button', { name: 'Open toolbar' })); await s.page.waitForTimeout(500); }
    const triggers = s.page.locator('button:has(svg.lucide-hard-drive-upload)');
    let trigger = null;
    for (let i = 0; i < await triggers.count(); i++) { if (await inViewport(s.page, triggers.nth(i))) { trigger = triggers.nth(i); break; } }
    assert(trigger, 'no document dashboard button on screen');
    await act(trigger);
    const stored = s.page.getByText('Stored Documents', { exact: true }).locator('visible=true').first();
    await stored.waitFor({ timeout: 5000 }).catch(() => {}); // the dialog animates in
    if (await stored.isVisible().catch(() => false)) { // dashboards that open on "Upload New"
      await act(stored);
      await s.page.waitForTimeout(600);
      const sel = await stored.evaluate((el) => (el.closest('[role=tab]') || el).getAttribute('aria-selected') || (el.closest('[data-state]') || el).getAttribute('data-state'));
      assert(sel === 'true' || sel === 'active', `"Stored Documents" tab did not open after a ${DEVICE === 'desktop' ? 'click' : 'tap'} (aria-selected=${sel})`);
    }
    // The dashboard shortens long names ("verify-synthetic-abc....txt", full name in a tooltip): match the visible prefix.
    // On phones it keeps only ~8 characters, so narrow the list with the dashboard's own search box first.
    const search = s.page.getByPlaceholder('Search documents...').locator('visible=true').first();
    await search.waitFor({ timeout: 15000 });
    await s.page.waitForTimeout(1500);
    const listed = await s.page.locator('tbody tr').locator('visible=true').allInnerTexts();
    s.listedBeforeSearch = `${listed.length} ${JSON.stringify(listed.map((t) => t.replace(/\s+/g, " ").slice(0, 60)))}`;
    await search.fill(name);
    await s.page.waitForTimeout(800);
    const row = s.page.getByText(/^verify-s/).locator('visible=true').first();
    await row.waitFor({ timeout: 15000 }).catch(() => { throw new Error(`the new document is not listed (rows before search: ${s.listedBeforeSearch}; db rows for the admin: ${sql(`select count(*) from public.documents where user_id = '${userId(ADMIN.email)}'`)})`); });
    s.page.once('dialog', (d) => d.accept());
    const del = s.page.locator('button', { has: s.page.locator('svg.lucide-trash2, svg.lucide-trash-2') }).locator('visible=true');
    const rowBox = await row.boundingBox();
    let target = null;
    for (let i = 0; i < await del.count(); i++) { const b = await del.nth(i).boundingBox(); if (b && rowBox && Math.abs(b.y + b.height / 2 - (rowBox.y + rowBox.height / 2)) < 30) { target = del.nth(i); break; } }
    assert(target, 'no delete button on the document row');
    // A user cannot scroll an overflow-hidden table: the delete button must already be inside the table's visible box.
    const clip = await target.evaluate((b) => {
      const r = b.getBoundingClientRect();
      let el = b.parentElement;
      while (el && !['hidden', 'clip'].includes(getComputedStyle(el).overflowX) && !['auto', 'scroll'].includes(getComputedStyle(el).overflowX)) el = el.parentElement;
      if (!el) return null;
      const c = el.getBoundingClientRect();
      return { right: Math.round(r.right), clipRight: Math.round(c.right), mode: getComputedStyle(el).overflowX, sw: el.scrollWidth, cw: el.clientWidth };
    });
    if (clip && clip.mode !== 'auto' && clip.mode !== 'scroll') {
      assert(clip.right <= clip.clipRight + 1, `delete button cut off: its right edge ${clip.right}px, table clipped at ${clip.clipRight}px (overflow-x ${clip.mode}, content ${clip.sw}px in ${clip.cw}px)`);
    }
    await act(target);
    await s.page.waitForTimeout(2500);
    const left = sql(`select count(*) from public.documents where id = '${docId}' and status <> 'deleted'`);
    assert(left === '0', `document still present after delete (rows not deleted: ${left})`);
    return 'listed and deleted';
  }, { id }),

  'sign-out': (id) => withUser(USER, async (s) => {
    await act(s.page.getByRole('button', { name: USER.email }).first());
    await act(s.page.getByRole('menuitem', { name: /log ?out|sign ?out/i }).or(s.page.getByText(/^Log ?out$|^Sign ?out$/i)).first());
    await s.page.waitForURL(/\/auth/, { timeout: 15000 });
  }, { id }),
};

const only = process.argv.slice(2);
runSuite('signed-in', checks, only.length ? only : null).then((f) => process.exit(f ? 1 : 0));
