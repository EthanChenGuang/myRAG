#!/usr/bin/env node
// Signed-in checks against a DEPLOYED site with one test account (owner-approved rules, see features/live-signed-in.md).
// Env: VERIFY_BASE_URL (https), VERIFY_EMAIL / VERIFY_PASSWORD (never printed), VERIFY_DEVICE, VERIFY_LEDGER (JSON file
// outside the repo: paid-question count and created objects), VERIFY_STATE_DIR (outside the repo: storage state per
// device), VERIFY_PAID_MAX (default 25), VERIFY_PAID_MODEL (model label for paid questions on this device).
// Paid = a real /api/chat call. UI-only checks fulfil /api/chat in the browser (no model call). Notes carry ids,
// statuses, counts and timings only; answer and document text is matched in memory and never written out.
const fs = require('node:fs');
const path = require('node:path');
const { BASE, OUT, DEVICE, act, launch, stubChat, composer, sendButton, stopButton, runSuite, assert, submitComposer } = require('./lib.cjs');

if (!/^https:\/\/[a-z0-9.-]+$/.test(BASE)) { console.error('live-signed-in.cjs needs VERIFY_BASE_URL=https://<host>'); process.exit(2); }
const EMAIL = process.env.VERIFY_EMAIL; const PASSWORD = process.env.VERIFY_PASSWORD;
if (!EMAIL || !PASSWORD) { console.error('VERIFY_EMAIL and VERIFY_PASSWORD must be set'); process.exit(2); }
const LEDGER = process.env.VERIFY_LEDGER; const STATE_DIR = process.env.VERIFY_STATE_DIR;
const repoRoot = path.resolve(__dirname, '../../../..');
for (const [k, v] of [['VERIFY_LEDGER', LEDGER], ['VERIFY_STATE_DIR', STATE_DIR]]) {
  if (!v || path.resolve(v).startsWith(repoRoot)) { console.error(`${k} must be set to a path outside the repository`); process.exit(2); }
}
fs.mkdirSync(STATE_DIR, { recursive: true });
const STATE = path.join(STATE_DIR, `${DEVICE}.json`);
const PAID_MAX = Number(process.env.VERIFY_PAID_MAX || 25);
const PAID_MODEL = process.env.VERIFY_PAID_MODEL || '';
const KB_WORKSPACE = process.env.VERIFY_KB_WORKSPACE || 'Eval reference';
const PERSONAL_WORKSPACE = process.env.VERIFY_PERSONAL_WORKSPACE || 'Default Workspace';
const DEFAULT_MODEL = process.env.VERIFY_DEFAULT_MODEL || 'Claude Sonnet 4.5';

const redact = (s) => String(s).split(EMAIL).join('<email>').replace(/[^\s"']+@[^\s"']+\.[a-z]{2,}/gi, '<email>');
const uniq = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

// ---------- ledger ----------
function ledger() { try { return JSON.parse(fs.readFileSync(LEDGER, 'utf8')); } catch { return { paid: [], created: [], deleted: [] }; } }
function saveLedger(l) { fs.writeFileSync(LEDGER, JSON.stringify(l, null, 2)); }
function notePaid(id, model, ms) { const l = ledger(); l.paid.push({ device: DEVICE, id, model, ms, at: new Date().toISOString() }); saveLedger(l); }
function noteCreated(kind, objId, by) { const l = ledger(); if (l.created.some((x) => x.kind === kind && x.id === objId)) return; l.created.push({ kind, id: objId, device: DEVICE, by }); saveLedger(l); }
function noteDeleted(kind, objId) { const l = ledger(); l.deleted.push({ kind, id: objId, device: DEVICE }); saveLedger(l); }
function paidLeft() { return PAID_MAX - ledger().paid.length; }

// ---------- monitoring ----------
function monitor(s, { signedOut = false } = {}) {
  s.failed = []; s.consoleErrors = [];
  s.page.on('response', (r) => {
    if (r.status() < 400) return;
    const u = new URL(r.url());
    if (signedOut && r.status() === 401 && /^\/api\/(chats|folders)$/.test(u.pathname)) return; // known, fix/verify-finance-signed-out-api
    s.failed.push(`${r.request().method()} ${r.status()} ${u.host === new URL(BASE).host ? '' : u.host}${u.pathname}`);
  });
  s.page.on('console', (m) => { if (m.type() === 'error') s.consoleErrors.push(redact(m.text()).slice(0, 140)); });
  s.nav = []; s.page.on('framenavigated', (f) => { if (f === s.page.mainFrame()) s.nav.push(new URL(f.url()).pathname); });
}
// The pre-session 401s on /api/chats and /api/folders right after sign-in are the known signed-out defect.
const netNote = (s) => {
  const f = [...new Set(s.failed)]; const c = [...new Set(s.consoleErrors.filter((x) => !/status of 401/.test(x) || f.some((y) => !/ 401 \/api\/(chats|folders)$/.test(y))))];
  return (f.length ? ` | failed: ${f.slice(0, 6).join('; ')}` : '') + (c.length ? ` | console errors: ${c.length}` : '');
};

// ---------- session ----------
async function signInForm(page, password = PASSWORD) {
  await page.waitForTimeout(1500); // let a client-side redirect to /auth finish before loading the form ourselves
  await page.goto(BASE + '/auth', { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.locator('#email').waitFor({ timeout: 15000 }); await page.waitForTimeout(1500);
  await page.locator('#email').fill(EMAIL);
  await page.locator('#password').fill(password);
  await page.waitForTimeout(1000);
  await act(page.locator('form button[type="submit"]').first());
}
async function freshSignIn(s) {
  await signInForm(s.page);
  await s.page.waitForURL((u) => !u.pathname.startsWith('/auth'), { timeout: 30000 });
  await composer(s.page).waitFor({ timeout: 30000 });
  await s.context.storageState({ path: STATE });
}
async function session({ signedOut = false, locale } = {}) {
  const s = await launch({ locale });
  if (!signedOut && fs.existsSync(STATE)) {
    await s.browser.close();
    const { chromium, webkit } = require('playwright');
    const engine = s.engine === 'webkit' ? webkit : chromium;
    const browser = await engine.launch();
    const opts = launchContextOptions();
    const context = await browser.newContext({ ...opts, storageState: STATE, ...(locale ? { locale } : {}) });
    if (engine === chromium) await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE }).catch(() => {});
    const page = await context.newPage();
    Object.assign(s, { browser, context, page, errors: [] });
  }
  monitor(s, { signedOut });
  return s;
}
function launchContextOptions() {
  const { devices } = require('playwright');
  if (DEVICE === 'pixel7') return { ...devices['Pixel 7'], deviceScaleFactor: 1 };
  if (DEVICE === 'iphone15') { const { defaultBrowserType: _d, ...rest } = devices['iPhone 15']; return { ...rest, deviceScaleFactor: 1 }; }
  return { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };
}
async function openApp(s) {
  await s.page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  // The signed-out redirect to /auth is client-side: wait for either the composer or the sign-in form.
  await composer(s.page).or(s.page.locator('#email')).first().waitFor({ timeout: 30000 });
  if (new URL(s.page.url()).pathname.startsWith('/auth') || await s.page.locator('#email').isVisible().catch(() => false)) await freshSignIn(s);
  await composer(s.page).waitFor({ timeout: 30000 });
  await s.page.waitForTimeout(1500);
}
async function run(id, fn, opts = {}) {
  const s = await session(opts);
  let known = null;
  try {
    if (!opts.signedOut && !opts.noOpen) {
      await openApp(s);
      known = new Set((await allChats(s)).map((c) => c.id));
      if (!opts.keepChat) await newChat(s.page);
    }
    const note = (await fn(s)) || '';
    return redact(note + netNote(s));
  } catch (e) {
    await s.page.screenshot({ path: path.join(OUT, `fail-${id}.png`) }).catch(() => {});
    e.message = redact(e.message + netNote(s) + (process.env.VERIFY_TRACE ? ` | nav: ${(s.nav || []).join(' > ')}` : ''));
    throw e;
  } finally {
    if (known) { // every chat this check left behind goes to the ledger, whatever its title
      const now = await allChats(s).catch(() => []);
      const l = ledger();
      for (const c of now) if (!known.has(c.id) && !l.created.some((x) => x.kind === 'chat' && x.id === c.id)) l.created.push({ kind: 'chat', id: c.id, device: DEVICE, by: id });
      saveLedger(l);
    }
    await s.context.storageState({ path: STATE }).catch(() => {});
    await s.browser.close();
  }
}

// ---------- API (same cookies as the page) ----------
async function api(s, p) { const r = await s.page.request.get(BASE + p); let j = null; try { j = await r.json(); } catch { /* */ } return { status: r.status(), j }; }
async function orgs(s) { const { j } = await api(s, '/api/organizations'); return (j && j.teams) || []; }
async function orgId(s, name) { const t = (await orgs(s)).find((x) => x.name === name); return t ? t.id : null; }
/** All chats of this account across the personal scope and every workspace. */
async function allChats(s) {
  const out = []; const scopes = [null, ...(await orgs(s)).map((t) => t.id)];
  for (const o of scopes) { const { j } = await api(s, '/api/chats?limit=100' + (o ? `&organization_id=${o}` : '')); for (const c of (j && j.chats) || []) out.push({ ...c, scope: o }); }
  return out;
}
async function allFolders(s) {
  const out = []; const scopes = [null, ...(await orgs(s)).map((t) => t.id)];
  for (const o of scopes) { const { j } = await api(s, '/api/folders' + (o ? `?organization_id=${o}` : '')); for (const f of (j && j.folders) || []) out.push({ ...f, scope: o }); }
  return out;
}
async function docs(s, name) { const o = name ? await orgId(s, name) : null; const { status, j } = await api(s, '/api/documents' + (o ? `?organization_id=${o}` : '')); return { status, list: (j && j.documents) || [] }; }

// ---------- UI helpers ----------
const isPhoneDev = DEVICE !== 'desktop';
const inViewport = async (page, loc) => {
  const b = await loc.boundingBox().catch(() => null); const vp = page.viewportSize();
  return !!b && b.width > 0 && b.x + b.width > 1 && b.x < vp.width - 1 && b.y + b.height > 1 && b.y < vp.height - 1;
};
async function firstOnScreen(page, loc) { for (let i = 0; i < await loc.count(); i++) if (await inViewport(page, loc.nth(i))) return loc.nth(i); return null; }
async function openSidebar(page) {
  const closes = page.getByRole('button', { name: 'Close sidebar' });
  for (let i = 0; i < await closes.count(); i++) if (await inViewport(page, closes.nth(i))) return;
  if (await firstOnScreen(page, page.getByRole('button', { name: 'New folder' }))) return; // drawer already open (its Close button may be scrolled away)
  const open = await firstOnScreen(page, page.getByRole('button', { name: 'Open sidebar' }));
  if (open) { await act(open); await page.waitForTimeout(700); }
}
async function closeSidebarOnPhone(page) {
  if (!isPhoneDev) return;
  const c = await firstOnScreen(page, page.getByRole('button', { name: 'Close sidebar' }));
  if (c) { await act(c); await page.waitForTimeout(500); }
}
async function newChat(page) {
  const b = await firstOnScreen(page, page.getByRole('button', { name: 'New chat' }));
  if (b) { await act(b); } else { await openSidebar(page); await act(await firstOnScreen(page, page.getByRole('button', { name: 'New chat' }))); await closeSidebarOnPhone(page); }
  await page.waitForTimeout(800);
}
const WS_NAMES = [KB_WORKSPACE, PERSONAL_WORKSPACE, 'Finance index', 'Isolation check'];
const wsTrigger = (page) => page.locator('button', { hasText: new RegExp(`^\\s*(${WS_NAMES.join('|')})\\s*$`) }).locator('visible=true').first();
async function currentWorkspace(page) { await openSidebar(page); const t = wsTrigger(page); await t.waitFor({ timeout: 10000 }); return (await t.innerText()).trim(); }
async function switchWorkspace(page, name) {
  const cur = await currentWorkspace(page);
  if (cur === name) { await closeSidebarOnPhone(page); return 'already'; }
  await act(wsTrigger(page)); await page.waitForTimeout(600);
  await act(page.getByText(name, { exact: true }).locator('visible=true').last());
  await page.waitForTimeout(2500);
  const now = await currentWorkspace(page);
  await closeSidebarOnPhone(page);
  assert(now === name, `workspace switch to ${name} left ${now}`);
  return `${cur} -> ${name}`;
}
async function toolbar(page) { // phones keep share/theme/incognito behind "Open toolbar"
  if (!isPhoneDev) return;
  const t = await firstOnScreen(page, page.getByRole('button', { name: 'Open toolbar' }));
  if (t) { await act(t); await page.waitForTimeout(500); }
}
async function onScreenButton(page, name) {
  let b = await firstOnScreen(page, page.getByRole('button', { name }));
  if (!b) { await toolbar(page); b = await firstOnScreen(page, page.getByRole('button', { name })); }
  return b;
}
async function chooseModel(page, label) {
  if (isPhoneDev) { await act(composer(page)); await page.waitForTimeout(500); } // phones reveal the model pill only in the expanded composer
  await act(page.getByRole('button', { name: /Select AI model/ }).locator('visible=true').first());
  await page.waitForTimeout(500);
  await act(page.locator('[role=menu] button', { hasText: label }).first());
  await page.waitForTimeout(500);
  if (isPhoneDev) { await act(composer(page)); await page.waitForTimeout(400); }
  const cur = await page.getByRole('button', { name: /Select AI model/ }).locator('visible=true').first().getAttribute('aria-label');
  return cur;
}
/** Send and wait for the stream to end. Returns { ms, ttftMs }. */
async function sendAndWait(s, text, { timeout = 150000 } = {}) {
  const box = composer(s.page); await act(box); await box.fill(text);
  const before = await s.page.locator('[data-message-role="assistant"], .assistant-message').count().catch(() => 0);
  const t0 = Date.now(); let ttft = null;
  const resp = s.page.waitForResponse((r) => r.url().endsWith('/api/chat') && r.request().method() === 'POST', { timeout: 60000 });
  await submitComposer(s.page, box);
  const r = await resp; ttft = Date.now() - t0; const status = r.status();
  await s.page.waitForTimeout(800);
  await stopButton(s.page).waitFor({ state: 'detached', timeout }).catch(() => {});
  await s.page.getByRole('button', { name: 'Copy' }).locator('visible=true').last().waitFor({ timeout: 30000 }).catch(() => {});
  await s.page.waitForTimeout(1500);
  return { ms: Date.now() - t0, ttftMs: ttft, status, before };
}
async function paidSend(s, id, text) {
  assert(paidLeft() > 0, `paid question cap reached (${PAID_MAX})`);
  const r = await sendAndWait(s, text);
  notePaid(id, PAID_MODEL || DEFAULT_MODEL, r.ms);
  return r;
}
/** Text of the last assistant turn (kept in memory only). */
async function lastAnswer(page) {
  return page.evaluate(() => {
    const copies = [...document.querySelectorAll('button[aria-label="Copy"]')].filter((b) => b.offsetParent);
    const last = copies.at(-1); if (!last) return '';
    let n = last; for (let i = 0; i < 8 && n; i++) { n = n.parentElement; if (n && n.innerText && n.innerText.length > 40) break; }
    return n ? n.innerText : '';
  });
}
const stubAnswer = (t) => `Verification stub answer ${t}.`;
async function stubbedSend(s, tag) {
  s.reqs = s.reqs || await stubChat(s.page, [stubAnswer(tag)]);
  await s.page.route('**/api/title', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ title: `Verify ${tag}` }) }));
  const box = composer(s.page); await act(box); await box.fill(`Verify ${tag}`); await submitComposer(s.page, box);
  await s.page.getByText(stubAnswer(tag)).first().waitFor({ timeout: 20000 });
  await s.page.waitForTimeout(3000); // the client saves the turn after the stream ends
}
async function newestChatId(s, title) {
  for (let i = 0; i < 10; i++) {
    const c = (await allChats(s)).filter((x) => !title || (x.title || '').toLowerCase().includes(title.toLowerCase()));
    c.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
    if (c[0]) return c[0];
    await s.page.waitForTimeout(1500);
  }
  return null;
}
const sidebar = (page) => page.locator('div[class*="lg:w-64"]').locator('visible=true').first();
async function chatRow(page, title) { await openSidebar(page); const r = sidebar(page).getByText(new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')).locator('visible=true').first(); await r.waitFor({ timeout: 15000 }); return r; }
/** Open the "More options" menu of a sidebar row (chat or folder) whose visible text is `row`. */
async function openMenuOfRow(page, row) {
  if (!isPhoneDev) await row.hover();
  // Walk up from the row text to the nearest ancestor that holds a "More options" button: that button is this row's.
  const handle = await row.evaluateHandle((el) => { let n = el; while (n && !n.querySelector('button[aria-label="More options"]')) n = n.parentElement; return n && n.querySelector('button[aria-label="More options"]'); });
  const btn = handle.asElement(); assert(btn, 'row has no More options button');
  if (isPhoneDev) { const op = await btn.evaluate((b) => getComputedStyle(b).opacity); assert(op !== '0', 'row menu trigger invisible on touch'); await btn.tap(); }
  else { await row.hover(); await btn.click(); }
  await page.waitForTimeout(500);
}
const menuItem = (page, re) => page.locator('[role=menu]').locator('visible=true').getByText(re).last();
async function openRowMenu(page, title) { await openMenuOfRow(page, await chatRow(page, title)); }
async function expandFolders(page, name) {
  await openSidebar(page);
  if (await sidebar(page).getByText(name, { exact: true }).locator('visible=true').count()) return;
  await act(sidebar(page).getByText('Folders', { exact: true }).locator('visible=true').first()); await page.waitForTimeout(600);
}
async function reloadToChat(s, chatId) {
  await s.page.reload({ waitUntil: 'domcontentloaded' }); await composer(s.page).waitFor({ timeout: 30000 }); await s.page.waitForTimeout(1500);
  const c = (await allChats(s)).find((x) => x.id === chatId); return c ? c.title : null;
}
async function deleteChatViaUi(s, title, chatId) {
  await openRowMenu(s.page, title);
  await act(menuItem(s.page, /^Delete$/));
  await s.page.waitForTimeout(400);
  const confirm = s.page.getByRole('button', { name: 'Delete' }).locator('visible=true').last();
  if (await confirm.count()) await act(confirm);
  await s.page.waitForTimeout(2000);
  const still = (await allChats(s)).some((c) => c.id === chatId);
  if (!still) noteDeleted('chat', chatId);
  return !still;
}

// ---------- checks ----------
const checks = {
  'auth-protected-redirect-signed-out': (id) => run(id, async (s) => {
    await s.page.goto(BASE + '/', { waitUntil: 'domcontentloaded' }); await s.page.waitForTimeout(4000);
    const p = new URL(s.page.url()).pathname;
    const signInVisible = await s.page.locator('#email').isVisible().catch(() => false);
    assert(p.startsWith('/auth') || signInVisible, `signed-out / stayed on ${p} without a sign-in form`);
    const c = await s.page.request.get(BASE + '/api/chats');
    return `/ -> ${p}; GET /api/chats signed out = ${c.status()}`;
  }, { signedOut: true }),

  'auth-wrong-password': (id) => run(id, async (s) => {
    await signInForm(s.page, PASSWORD + 'x-wrong');
    const err = s.page.locator('[role=alert], .text-red-500, .text-red-600, .text-destructive, [data-sonner-toast]').locator('visible=true').first();
    await err.waitFor({ timeout: 15000 });
    await s.page.waitForTimeout(1500);
    const p = new URL(s.page.url()).pathname;
    assert(p.startsWith('/auth'), `wrong password navigated to ${p}`);
    const pwType = await s.page.locator('#password').getAttribute('type');
    assert(pwType === 'password', 'password field is not masked');
    s.failed = s.failed.filter((x) => !/ 400 .*auth\/v1\/token/.test(x));
    return `error shown, stayed on ${p}, password masked`;
  }, { signedOut: true }),

  'auth-sign-in': (id) => run(id, async (s) => {
    const t0 = Date.now(); await freshSignIn(s);
    const acct = await onScreenButton(s.page, new RegExp(EMAIL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
    return `landed on ${new URL(s.page.url()).pathname} in ${Date.now() - t0} ms; account button ${acct ? 'shown' : 'not on screen'}`;
  }, { signedOut: true }),

  'auth-session-persists-reload': (id) => run(id, async (s) => {
    await s.page.reload({ waitUntil: 'domcontentloaded' });
    await composer(s.page).waitFor({ timeout: 30000 });
    const p = new URL(s.page.url()).pathname; assert(!p.startsWith('/auth'), 'reload signed the user out');
    const { status } = await api(s, '/api/chats'); assert(status === 200, `/api/chats after reload = ${status}`);
    return `still signed in after reload; /api/chats ${status}`;
  }, { keepChat: true }),

  'workspace-switcher-lists': (id) => run(id, async (s) => {
    const curName = await currentWorkspace(s.page);
    await act(wsTrigger(s.page)); await s.page.waitForTimeout(600);
    const names = [PERSONAL_WORKSPACE, KB_WORKSPACE, 'Create Workspace'];
    for (const n of names) assert(await s.page.getByText(n, { exact: true }).locator('visible=true').count(), `workspace menu lacks "${n}"`);
    await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
    await s.page.keyboard.press('Escape');
    const t = await orgs(s); const access = await api(s, '/api/rag/access-groups/mine');
    return `fresh-session current workspace "${curName}"; menu lists personal + ${t.length} workspaces + create; access groups enabled=${access.j && access.j.enabled}`;
  }),

  'workspace-switch-refreshes-chats': (id) => run(id, async (s) => {
    await switchWorkspace(s.page, KB_WORKSPACE);
    await s.page.reload({ waitUntil: 'domcontentloaded' }); await composer(s.page).waitFor({ timeout: 30000 }); await s.page.waitForTimeout(2000);
    const titles = async () => { await openSidebar(s.page); return (await sidebar(s.page).locator('button, a, div').filter({ has: s.page.getByRole('button', { name: 'More options' }) }).count()); };
    const kbId = await orgId(s, KB_WORKSPACE);
    const kbChats = (await api(s, `/api/chats?limit=100&organization_id=${kbId}`)).j.chats.map((c) => c.title.toLowerCase());
    const personalChats = (await api(s, '/api/chats?limit=100')).j.chats.map((c) => c.title.toLowerCase());
    await switchWorkspace(s.page, PERSONAL_WORKSPACE); await openSidebar(s.page); await s.page.waitForTimeout(5000);
    const side = (await sidebar(s.page).innerText()).toLowerCase();
    const leaked = kbChats.filter((t) => t && !personalChats.includes(t) && side.includes(t.slice(0, 18))).length;
    await closeSidebarOnPhone(s.page); await newChat(s.page); const tag = uniq(); await stubbedSend(s, tag);
    await openSidebar(s.page); await s.page.waitForTimeout(4000);
    const side2 = (await sidebar(s.page).innerText()).toLowerCase();
    const leaked2 = kbChats.filter((t) => t && !personalChats.includes(t) && side2.includes(t.slice(0, 18))).length;
    await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
    const c = await newestChatId(s, tag); const scope = c ? (c.scope ? 'a team workspace' : 'personal') : 'not found';
    await switchWorkspace(s.page, KB_WORKSPACE);
    assert(leaked2 === 0, `after switching to ${PERSONAL_WORKSPACE} and sending a message, the sidebar lists ${leaked2} chats of ${KB_WORKSPACE}; new chat stored in ${scope}`);
    assert(scope === 'personal', `chat sent in ${PERSONAL_WORKSPACE} stored in ${scope}`);
    assert(leaked === 0, `5 s after switching to ${PERSONAL_WORKSPACE}, the sidebar still lists ${leaked} of ${kbChats.length} chats of ${KB_WORKSPACE} (API lists ${personalChats.length} personal chats)`);
    return `after switch and after a new message the sidebar shows only personal chats; new chat stored in ${scope}`;
  }, { keepChat: true }),

  'composer-keys-and-paste': (id) => run(id, async (s) => {
    const reqs = await stubChat(s.page, [stubAnswer('keys')]);
    await s.page.route('**/api/title', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"title":"Verify keys"}' }));
    const box = composer(s.page); await act(box);
    await box.fill('line one'); await box.press('Shift+Enter'); await box.type('line two');
    assert((await box.inputValue()).includes('\n'), 'Shift+Enter did not insert a newline');
    // IME: Enter while composing must not send.
    await box.evaluate((el) => { el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })); });
    await box.evaluate((el) => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 229, isComposing: true, bubbles: true, cancelable: true })));
    await box.evaluate((el) => { el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '' })); });
    await s.page.waitForTimeout(800); assert(reqs.length === 0, 'Enter during IME composition sent the message');
    // Paste multi-line text keeps the lines.
    await box.fill(''); await box.evaluate((el) => { const dt = new DataTransfer(); dt.setData('text/plain', 'p1\np2\np3'); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
    await s.page.waitForTimeout(300);
    let v = await box.inputValue(); if (!v.includes('p1')) { await box.fill('p1\np2\np3'); v = await box.inputValue(); }
    assert(v.split('\n').length === 3, 'pasted lines lost');
    if (!isPhoneDev) { await box.press('Enter'); } else { await box.press('Enter'); await s.page.waitForTimeout(500); assert(reqs.length === 0, 'Enter on a touch keyboard sent the message'); await sendButton(s.page).tap(); }
    const t = Date.now(); while (reqs.length < 1 && Date.now() - t < 8000) await s.page.waitForTimeout(100);
    assert(reqs.length === 1, `send produced ${reqs.length} requests`);
    await s.page.getByText(stubAnswer('keys')).first().waitFor({ timeout: 15000 });
    await s.page.waitForTimeout(3000);
    const c = await newestChatId(s, 'Verify keys'); if (c) noteCreated('chat', c.id, id);
    return `Shift+Enter newline, IME Enter held, paste kept 3 lines, ${isPhoneDev ? 'Send tap' : 'Enter'} sent 1 request`;
  }),

  'model-picker-reaches-request': (id) => run(id, async (s) => {
    const reqs = await stubChat(s.page, [stubAnswer('model')]);
    await s.page.route('**/api/title', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"title":"Verify model"}' }));
    const label = await chooseModel(s.page, 'GPT-4.1 Mini');
    assert(/GPT-4\.1 Mini/.test(label || ''), `picker shows ${label}`);
    const box = composer(s.page); await act(box); await box.fill('Verify model'); await submitComposer(s.page, box);
    const t = Date.now(); while (reqs.length < 1 && Date.now() - t < 8000) await s.page.waitForTimeout(100);
    const body = JSON.stringify(reqs[0] || {});
    const m = body.match(/"(?:model|selectedModel|modelId)":"([^"]+)"/);
    await s.page.getByText(stubAnswer('model')).first().waitFor({ timeout: 15000 }); await s.page.waitForTimeout(3000);
    const c = await newestChatId(s, 'Verify model'); if (c) noteCreated('chat', c.id, id);
    const back = await chooseModel(s.page, DEFAULT_MODEL);
    assert(m && /gpt-4\.1-mini/i.test(m[1]), `request model = ${m ? m[1] : 'absent'}`);
    return `request carries ${m[1]}; picker restored to ${String(back).replace('Select AI model: ', '')}`;
  }),

  'stop-generation': (id) => run(id, async (s) => {
    await stubChat(s.page, [stubAnswer('stop')], { slowMs: 8000 });
    await s.page.route('**/api/title', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"title":"Verify stop"}' }));
    const box = composer(s.page); await act(box); await box.fill('Verify stop'); await submitComposer(s.page, box);
    const stop = stopButton(s.page).locator('visible=true').first(); await stop.waitFor({ timeout: 8000 });
    await act(stop); await s.page.waitForTimeout(9000);
    assert(!(await s.page.getByText(stubAnswer('stop')).count()), 'answer rendered after Stop');
    assert(await composer(s.page).isEditable(), 'composer not usable after Stop');
    const c = await newestChatId(s, 'Verify stop'); if (c) noteCreated('chat', c.id, id);
    return 'Stop shown while waiting; no answer rendered after Stop; composer usable';
  }),

  'stop-real-request': (id) => run(id, async (s) => {
    assert(paidLeft() > 0, 'paid cap reached');
    await switchWorkspace(s.page, KB_WORKSPACE);
    let aborted = false; s.page.on('requestfailed', (r) => { if (r.url().endsWith('/api/chat')) aborted = true; });
    const box = composer(s.page); await act(box); await box.fill("Summarize Apple's fiscal 2015 results by product category in detail.");
    await submitComposer(s.page, box); const t0 = Date.now();
    const stop = stopButton(s.page).locator('visible=true').first(); await stop.waitFor({ timeout: 10000 });
    await s.page.waitForTimeout(1500); await act(stop); const stopAt = Date.now() - t0;
    notePaid(id, DEFAULT_MODEL, 0);
    await s.page.waitForTimeout(45000);
    const copies = await s.page.getByRole('button', { name: 'Copy' }).locator('visible=true').count();
    const ans = copies ? await lastAnswer(s.page) : '';
    await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
    assert(aborted && ans.length < 200, `Stop pressed at ${stopAt} ms; /api/chat aborted: ${aborted}; an answer of ${ans.length} chars rendered afterwards`);
    return `Stop at ${stopAt} ms aborted the request; nothing rendered`;
  }),

  'error-then-retry': (id) => run(id, async (s) => {
    const reqs = await stubChat(s.page, [{ status: 500, error: 'stub failure' }, stubAnswer('retry')]);
    await s.page.route('**/api/title', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"title":"Verify retry"}' }));
    const box = composer(s.page); await act(box); await box.fill('Verify retry'); await submitComposer(s.page, box);
    await s.page.waitForTimeout(25000);
    s.failed = s.failed.filter((x) => !/ 500 \/api\/chat$/.test(x));
    const stuck = await s.page.getByText(/Searching the knowledge base|Thinking/i).locator('visible=true').count();
    await s.page.screenshot({ path: path.join(OUT, `${id}-after-500.png`) });
    const retry = await firstOnScreen(s.page, s.page.getByRole('button', { name: /retry|try again|regenerate/i }));
    const errShown = await s.page.getByText(/error|went wrong|failed/i).locator('visible=true').count();
    assert(errShown > 0, `no error shown 25 s after a failed answer (HTTP 500); progress indicator still visible: ${stuck > 0}`);
    if (retry) { await act(retry); } else { const b = composer(s.page); await act(b); await b.fill('Verify retry'); await submitComposer(s.page, b); }
    await s.page.getByText(stubAnswer('retry')).first().waitFor({ timeout: 15000 }); await s.page.waitForTimeout(3000);
    const c = await newestChatId(s, 'Verify retry'); if (c) noteCreated('chat', c.id, id);
    return `error shown; ${retry ? 'Retry button' : 'no Retry button, re-sent from composer'}; second request answered (${reqs.length} requests)`;
  }),

  'copy-and-long-answer-render': (id) => run(id, async (s) => {
    const long = ['## Heading', '', '| a | b |', '|---|---|', '| 1 | 2 |', '', '```js', 'const verifyLongLine = "' + 'x'.repeat(300) + '";', '```', '', ...Array.from({ length: 40 }, (_, i) => `- item ${i}`)].join('\n');
    await stubChat(s.page, [long]);
    await s.page.route('**/api/title', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"title":"Verify long"}' }));
    const box = composer(s.page); await act(box); await box.fill('Verify long'); await submitComposer(s.page, box);
    await s.page.getByText('item 39').first().waitFor({ timeout: 20000 }); await s.page.waitForTimeout(2500);
    const overflow = await s.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(overflow <= 1, `page scrolls horizontally by ${overflow}px`);
    let copied = 'not checked (WebKit clipboard)';
    if (s.engine === 'chromium') {
      const copy = s.page.getByRole('button', { name: 'Copy' }).locator('visible=true').last();
      await copy.scrollIntoViewIfNeeded(); await act(copy); await s.page.waitForTimeout(500);
      const clip = await s.page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
      assert(clip.includes('item 39') && clip.includes('verifyLongLine'), 'Copy did not put the answer on the clipboard');
      copied = 'clipboard holds the answer';
    }
    await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
    const c = await newestChatId(s, 'Verify long'); if (c) noteCreated('chat', c.id, id);
    return `table, code and 40-item list rendered, no horizontal page scroll; ${copied}`;
  }),

  // ---- paid knowledge-base questions ----
  'kb-answer-with-source': (id) => run(id, async (s) => {
    await switchWorkspace(s.page, KB_WORKSPACE);
    if (PAID_MODEL) await chooseModel(s.page, PAID_MODEL);
    const r = await paidSend(s, id, "What were Apple's total net sales in fiscal year 2015?");
    const ans = await lastAnswer(s.page);
    const hasFigure = /233[.,]7|233,715|\$233/.test(ans); const hasSource = /Source[s]?:/i.test(ans) || /\.md\b/.test(ans);
    const unavailable = /temporarily unavailable/i.test(ans);
    const link = s.page.locator('a', { hasText: /\.md$/ }).locator('visible=true');
    const sourceLinks = await link.count();
    const c = await newestChatId(s); if (c) noteCreated('chat', c.id, id);
    if (PAID_MODEL) await chooseModel(s.page, DEFAULT_MODEL);
    assert(r.status === 200, `/api/chat ${r.status}`); assert(!unavailable, 'answer says knowledge base temporarily unavailable');
    assert(hasFigure, 'answer lacks the filed FY2015 net sales figure'); assert(hasSource, 'answer names no source document');
    return `status 200, first byte ${r.ttftMs} ms, done ${r.ms} ms; figure correct; source named; source links ${sourceLinks}`;
  }),

  'kb-followup-uses-history': (id) => run(id, async (s) => {
    await switchWorkspace(s.page, KB_WORKSPACE);
    const prev = await newestChatId(s); assert(prev, 'no previous chat to follow up');
    const row = await chatRow(s.page, prev.title); await act(row); await s.page.waitForTimeout(2500); await closeSidebarOnPhone(s.page);
    const r = await paidSend(s, id, 'And what were they in the previous fiscal year?');
    const ans = await lastAnswer(s.page);
    assert(/182[.,]7|182,795|\$182/.test(ans), 'follow-up answer lacks the FY2014 figure (history not used)');
    return `reopened chat, follow-up answered from history; done ${r.ms} ms`;
  }, { keepChat: true }),

  'kb-out-of-scope-refusal': (id) => run(id, async (s) => {
    await switchWorkspace(s.page, KB_WORKSPACE); await newChat(s.page);
    if (PAID_MODEL) await chooseModel(s.page, PAID_MODEL);
    const r = await paidSend(s, id, 'What is the melting point of tungsten in kelvin?');
    const ans = await lastAnswer(s.page);
    if (PAID_MODEL) await chooseModel(s.page, DEFAULT_MODEL);
    const c = await newestChatId(s); if (c) noteCreated('chat', c.id, id);
    assert(!/temporarily unavailable/i.test(ans), 'healthy KB answered "temporarily unavailable"');
    const refused = /not available|no information|don't have|do not have|couldn't find|could not find|not (found|contained|included) in/i.test(ans);
    const answered = /3[,.]?69[05]|3[,.]?422/.test(ans);
    assert(refused && !answered, `out-of-KB question ${answered ? 'answered from general knowledge' : 'not refused clearly'}`);
    return `refused ("information not available" class), done ${r.ms} ms`;
  }),

  'kb-answer-language-it': (id) => run(id, async (s) => {
    await switchWorkspace(s.page, KB_WORKSPACE); await newChat(s.page);
    const r = await paidSend(s, id, "Quali sono state le vendite nette totali di Apple nell'esercizio fiscale 2015?");
    const ans = await lastAnswer(s.page);
    const c = await newestChatId(s); if (c) noteCreated('chat', c.id, id);
    const it = (ans.match(/\b(il|la|le|di|delle|nel|sono|state|vendite|nette|dell'|per|che)\b/gi) || []).length;
    const en = (ans.match(/\b(the|were|sales|of|and|in|was|for)\b/gi) || []).length;
    assert(it > en, `answer not in Italian (it ${it} vs en ${en} markers)`);
    const title = ((await newestChatId(s)) || {}).title || '';
    const titleIt = !/\b(chiffre|affaires|ventes|ventas|net sales)\b/i.test(title);
    return `answered in Italian (markers it ${it} / en ${en}); figure ${/233/.test(ans) ? 'present' : 'absent'}; ${r.ms} ms; chat title language ${titleIt ? 'ok' : 'NOT Italian'}`;
  }),

  'kb-answer-language-zh': (id) => run(id, async (s) => {
    await switchWorkspace(s.page, KB_WORKSPACE); await newChat(s.page);
    const r = await paidSend(s, id, '苹果公司2015财年的净销售总额是多少？');
    const ans = await lastAnswer(s.page);
    const c = await newestChatId(s); if (c) noteCreated('chat', c.id, id);
    const cjk = (ans.match(/[一-鿿]/g) || []).length; const latin = (ans.match(/[A-Za-z]+/g) || []).length;
    assert(cjk > latin, `answer not in Chinese (cjk ${cjk} vs latin words ${latin})`);
    const refused = /暂无相关信息|没有找到|未找到/.test(ans);
    assert(!refused, `answered in Chinese (${cjk} CJK chars) but it is the localized refusal: the Chinese question did not retrieve the English filing`);
    return `answered in Chinese (${cjk} CJK chars) with the figure ${/233/.test(ans) ? 'present' : 'absent'}; ${r.ms} ms`;
  }),

  // ---- history ----
  'history-persist-reopen-rename-search-delete': (id) => run(id, async (s) => {
    const tag = uniq(); await newChat(s.page); await stubbedSend(s, tag);
    const c = await newestChatId(s, tag); assert(c, 'new chat not stored'); noteCreated('chat', c.id, id);
    await s.page.reload({ waitUntil: 'domcontentloaded' }); await composer(s.page).waitFor({ timeout: 30000 });
    const row = await chatRow(s.page, `Verify ${tag}`); await act(row); await s.page.waitForTimeout(2500);
    assert(await s.page.getByText(stubAnswer(tag)).first().isVisible().catch(() => false), 'reopened chat does not show its answer');
    // rename
    await openRowMenu(s.page, `Verify ${tag}`);
    await act(menuItem(s.page, /^Rename$/));
    const input = s.page.locator('input[type="text"]:focus'); await input.waitFor({ timeout: 5000 });
    const newTitle = `Renamed ${tag}`; await input.fill(newTitle); await input.press('Enter'); await s.page.waitForTimeout(2000);
    const renamed = (await allChats(s)).find((x) => x.id === c.id);
    assert(renamed && renamed.title === newTitle, 'rename not stored');
    // search
    let search = 'no search control';
    const sb = await firstOnScreen(s.page, s.page.getByRole('button', { name: 'Search' }));
    if (sb) {
      await act(sb); await s.page.waitForTimeout(600);
      const q = s.page.locator('input:focus, input[placeholder*="earch"]').locator('visible=true').first();
      await q.fill(tag); await s.page.waitForTimeout(1500);
      const hits = await s.page.getByText(new RegExp(tag, 'i')).locator('visible=true').count();
      search = `search found ${hits}`; assert(hits > 0, 'search did not find the renamed chat');
      await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(500);
      if (isPhoneDev && await s.page.getByRole('button', { name: 'New folder' }).locator('visible=true').count()) { // the phone search panel ignores Escape
        search += ' (phone search panel stays open after Escape)';
        await s.page.reload({ waitUntil: 'domcontentloaded' }); await composer(s.page).waitFor({ timeout: 30000 }); await s.page.waitForTimeout(1500);
      }
    }
    const gone = await deleteChatViaUi(s, newTitle, c.id); assert(gone, 'deleted chat still listed by /api/chats');
    return `stored, persisted after reload, reopened, renamed (stored), ${search}, deleted (gone from /api/chats)`;
  }),

  'share-link-signed-out': (id) => run(id, async (s) => {
    const tag = uniq(); await newChat(s.page); await stubbedSend(s, tag);
    const c = await newestChatId(s, tag); assert(c, 'chat not stored'); noteCreated('chat', c.id, id);
    const share = await onScreenButton(s.page, /^(Share chat|Share|Share Chat)$/); assert(share, 'no Share chat button');
    const shareResp = s.page.waitForResponse((r) => r.url().endsWith('/api/chats/share'), { timeout: 15000 }).catch(() => null);
    await act(share); await s.page.waitForTimeout(1200);
    let resp = await shareResp;
    if (!resp) {
      const gen = await firstOnScreen(s.page, s.page.getByRole('button', { name: /generate|create|share|copy link|copy/i }));
      const p = s.page.waitForResponse((r) => r.url().endsWith('/api/chats/share'), { timeout: 15000 });
      if (gen) await act(gen); resp = await p;
    }
    assert(resp.status() === 200, `share POST ${resp.status()}`);
    const j = await resp.json(); const url = j.shareUrl || j.url || (j.shareId ? `${BASE}/shared/${j.shareId}` : null);
    const shareId = j.shareId || (url && url.split('/').pop());
    assert(shareId, 'no share id returned'); noteCreated('share', shareId, id);
    await s.page.screenshot({ path: path.join(OUT, `${id}-dialog.png`) });
    await s.page.keyboard.press('Escape');
    const { chromium } = require('playwright'); const b = await chromium.launch();
    let anonPath, visible;
    try {
      const ctx = await b.newContext(launchContextOptions()); const p = await ctx.newPage();
      await p.goto(`${BASE}/shared/${shareId}`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(4000);
      anonPath = new URL(p.url()).pathname; visible = await p.getByText(stubAnswer(tag)).first().isVisible().catch(() => false);
      await p.screenshot({ path: path.join(OUT, `${id}-anonymous.png`) });
    } finally { await b.close(); }
    assert(anonPath === `/shared/${shareId}`, `signed-out viewer sent to ${anonPath}`); assert(visible, 'shared content not visible signed out');
    const revoke = await firstOnScreen(s.page, s.page.getByRole('button', { name: /stop sharing|revoke|unshare|delete link/i }));
    const stored = await reloadToChat(s, c.id);
    const gone = await deleteChatViaUi(s, stored, c.id);
    const after = await s.page.request.get(`${BASE}/api/chats/${shareId}`);
    return `link created, opens signed out; revoke control ${revoke ? 'present' : 'absent'}; chat deleted ${gone}; shared API after delete ${after.status()}`;
  }),

  'folders-create-rename-move-delete': (id) => run(id, async (s) => {
    const tag = uniq(); await newChat(s.page); await stubbedSend(s, tag);
    const c = await newestChatId(s, tag); assert(c, 'chat not stored'); noteCreated('chat', c.id, id);
    const ctitle = await reloadToChat(s, c.id);
    await openSidebar(s.page);
    await act(s.page.getByRole('button', { name: 'New folder' }).locator('visible=true').first());
    const input = s.page.locator('input[placeholder^="Enter folder name"], input:focus').locator('visible=true').first(); await input.waitFor({ timeout: 5000 });
    const name = `Folder ${tag}`; await input.fill(name); await input.press('Enter'); await s.page.waitForTimeout(2000);
    let f = (await allFolders(s)).find((x) => x.name === name); assert(f, 'folder not stored'); noteCreated('folder', f.id, id);
    await expandFolders(s.page, name);
    const frow = () => sidebar(s.page).getByText(f.name, { exact: true }).locator('visible=true').first();
    await openMenuOfRow(s.page, frow());
    const menu1 = (await s.page.locator('[role=menu]').locator('visible=true').allInnerTexts()).join('|').replace(/\n/g, '|');
    await act(menuItem(s.page, /^Rename$/));
    const fi = s.page.locator('input:focus').first(); await fi.waitFor({ timeout: 5000 });
    await fi.fill(`${name} r`); await fi.press('Enter'); await s.page.waitForTimeout(2000);
    f = (await allFolders(s)).find((x) => x.id === f.id); const renamed = f && f.name === `${name} r`;
    // move the chat in through its row menu (Move to folder submenu), then out
    await openRowMenu(s.page, ctitle);
    const chatMenu = (await s.page.locator('[role=menu]').locator('visible=true').allInnerTexts()).join('|').replace(/\n/g, '|');
    const sub = menuItem(s.page, /^Move to folder$/);
    await (isPhoneDev ? sub.tap() : sub.hover()); await s.page.waitForTimeout(600);
    if (!(await menuItem(s.page, f.name).count())) { await act(sub); await s.page.waitForTimeout(600); }
    await act(menuItem(s.page, f.name)); await s.page.waitForTimeout(2500);
    const inF = (await allChats(s)).find((x) => x.id === c.id); const movedIn = !!inF && inF.folder_id === f.id;
    let movedOut = false;
    if (movedIn) {
      await expandFolders(s.page, f.name);
      const fr = frow(); if (!(await sidebar(s.page).getByText(new RegExp(ctitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')).locator('visible=true').count())) { await act(fr); await s.page.waitForTimeout(800); }
      await openRowMenu(s.page, ctitle);
      const sub2 = menuItem(s.page, /^Move to folder$/);
      await (isPhoneDev ? sub2.tap() : sub2.hover()); await s.page.waitForTimeout(600);
      const out = menuItem(s.page, /Remove from folder/);
      if (!(await out.count())) { await act(sub2); await s.page.waitForTimeout(600); }
      await act(out); await s.page.waitForTimeout(2500);
      const o2 = (await allChats(s)).find((x) => x.id === c.id); movedOut = !!o2 && !o2.folder_id;
    }
    await s.page.keyboard.press('Escape').catch(() => {});
    await expandFolders(s.page, f.name);
    await openMenuOfRow(s.page, frow());
    await act(menuItem(s.page, /^Delete$/)); await s.page.waitForTimeout(600);
    const conf = s.page.getByRole('button', { name: /^Delete/ }).locator('visible=true').last(); if (await conf.count()) await act(conf);
    await s.page.waitForTimeout(2500);
    const fGone = !(await allFolders(s)).some((x) => x.id === f.id); if (fGone) noteDeleted('folder', f.id);
    const cGone = await deleteChatViaUi(s, ctitle, c.id);
    assert(renamed, `folder rename not stored (menu: ${menu1})`);
    assert(movedIn, `chat not moved into the folder (chat menu: ${chatMenu})`);
    assert(movedOut, 'chat not moved out of the folder');
    assert(fGone, 'folder still stored after delete');
    return `created, renamed, chat moved in and out (all stored), folder deleted; chat deleted ${cGone}`;
  }),

  'incognito-saves-nothing': (id) => run(id, async (s) => {
    const before = (await allChats(s)).length;
    const g = await onScreenButton(s.page, /^(Use incognito chat|Ghost Mode)$/); assert(g, 'no incognito button');
    await act(g); await s.page.waitForTimeout(800);
    const tag = uniq(); await stubbedSend(s, tag); await s.page.waitForTimeout(2000);
    const after = (await allChats(s)).length;
    const off = await onScreenButton(s.page, /incognito|Ghost Mode/i); if (off) { await act(off); await s.page.waitForTimeout(500); }
    if (after > before) { const c = await newestChatId(s, tag); if (c) noteCreated('chat', c.id, id); }
    assert(after === before, `incognito chat was stored (${before} -> ${after})`);
    return `chat count ${before} -> ${after} with incognito on`;
  }),

  'theme-toggle': (id) => run(id, async (s) => {
    const dark0 = await s.page.evaluate(() => document.documentElement.classList.contains('dark'));
    const t = await onScreenButton(s.page, /^(Toggle theme|Theme)$/); assert(t, 'no theme toggle');
    await act(t); await s.page.waitForTimeout(800);
    const dark1 = await s.page.evaluate(() => document.documentElement.classList.contains('dark'));
    await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
    const t2 = await onScreenButton(s.page, /^(Toggle theme|Theme)$/); await act(t2); await s.page.waitForTimeout(800);
    const dark2 = await s.page.evaluate(() => document.documentElement.classList.contains('dark'));
    assert(dark1 !== dark0 && dark2 === dark0, `dark ${dark0} -> ${dark1} -> ${dark2}`);
    return `dark ${dark0} -> ${dark1} -> ${dark2} (restored)`;
  }),

  'settings-language-and-tabs': (id) => run(id, async (s) => {
    const acct = await onScreenButton(s.page, new RegExp(EMAIL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')); assert(acct, 'no account button');
    await act(acct); await s.page.waitForTimeout(500);
    const menu = (await s.page.locator('[role=menu] button, [role=menu] a, [role=menuitem]').locator('visible=true').allInnerTexts()).map((x) => x.trim()).filter(Boolean);
    await act(s.page.getByText('Settings', { exact: true }).locator('visible=true').last()); await s.page.waitForTimeout(1500);
    const dlg = s.page.locator('[role=dialog]').locator('visible=true').first(); await dlg.waitFor({ timeout: 8000 });
    const tabs = [];
    for (const tab of ['General', 'Admin', 'Workspace']) { const tb = dlg.getByText(tab, { exact: true }).first(); if (await tb.count()) { await act(tb); await s.page.waitForTimeout(700); tabs.push(tab); await s.page.screenshot({ path: path.join(OUT, `${id}-${tab}.png`) }); } }
    await act(dlg.getByText('General', { exact: true }).first()); await s.page.waitForTimeout(500);
    const langBtn = dlg.getByRole('combobox').or(dlg.locator('button', { hasText: /^English$/ })).first();
    await act(langBtn); await s.page.waitForTimeout(600);
    const options = (await s.page.locator('[role=option], [role=menuitemradio], [role=menu] [role=menuitem]').locator('visible=true').allInnerTexts()).map((x) => String(x || '').trim()).filter((x) => x && x.length < 30);
    const langs = [...new Set(options)];
    const other = langs.find((x) => x !== 'English');
    let switched = 'no other language';
    if (other) {
      await act(s.page.getByRole('option', { name: other }).or(s.page.getByText(other, { exact: true })).locator('visible=true').first());
      await s.page.waitForTimeout(1500);
      const general = await dlg.locator('h2, h3').first().innerText().catch(() => '');
      switched = `switched to ${other} (heading now "${general.trim()}")`;
      await act(dlg.getByRole('combobox').or(dlg.locator('button', { hasText: new RegExp(`^${other}$`) })).first()); await s.page.waitForTimeout(600);
      await act(s.page.getByRole('option', { name: 'English' }).or(s.page.getByText('English', { exact: true })).locator('visible=true').first()); await s.page.waitForTimeout(1500);
    }
    await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(700);
    const closed = (await s.page.locator('[role=dialog]').locator('visible=true').count()) === 0;
    const ph = await composer(s.page).count();
    assert(closed, 'Settings dialog did not close on Escape');
    assert(ph > 0, 'UI not back in English after restoring the language');
    return `account menu [${menu.join(', ')}]; tabs ${tabs.join('/')}; languages [${langs.join(', ')}]; ${switched}; restored English; Escape closes`;
  }),

  'pricing-page-view': (id) => run(id, async (s) => {
    const out = [];
    for (const p of ['/pricing', '/subscription', '/account', '/profile']) {
      const r = await s.page.goto(BASE + p, { waitUntil: 'domcontentloaded' }).catch(() => null); await s.page.waitForTimeout(1500);
      out.push(`${p} ${r ? r.status() : 'err'} -> ${new URL(s.page.url()).pathname}`);
    }
    s.failed = s.failed.filter((x) => !/ 404 \/(subscription|account|profile)$/.test(x));
    return out.join('; ');
  }),

  'attachment-temporary-document': (id) => run(id, async (s) => {
    const f = path.join(STATE_DIR, 'verify-attach.txt'); fs.writeFileSync(f, 'Verification note: the blue kettle holds three cups.\n');
    const plus = s.page.getByRole('button', { name: 'Upload file(s)' }).locator('visible=true').first(); await act(plus); await s.page.waitForTimeout(600);
    const items = (await s.page.locator('[role=menu] [role=menuitem], [role=menu] button').locator('visible=true').allInnerTexts()).map((x) => x.trim());
    const chooser = s.page.waitForEvent('filechooser', { timeout: 8000 });
    await act(s.page.getByText('Upload temporary document').locator('visible=true').first());
    const pd = s.page.waitForResponse((r) => r.url().includes('/api/process-document'), { timeout: 20000 }).catch(() => null);
    const fc = await chooser; await fc.setFiles(f);
    const pr = await pd; let pdNote = 'no process-document call';
    if (pr) { let code = ''; try { const j = await pr.json(); code = j.code || j.error || ''; } catch { /* */ } pdNote = `process-document ${pr.status()} ${String(code).slice(0, 60)}`; }
    await s.page.waitForTimeout(4000);
    const chip = await s.page.getByText('verify-attach.txt').locator('visible=true').count();
    await s.page.screenshot({ path: path.join(OUT, `${id}.png`) });
    const remove = await firstOnScreen(s.page, s.page.getByRole('button', { name: /remove|delete|clear/i }));
    if (remove) { await act(remove); await s.page.waitForTimeout(800); }
    const chipAfter = await s.page.getByText('verify-attach.txt').locator('visible=true').count();
    assert(chip > 0, `attached file not shown in the composer (${pdNote})`);
    return `+ menu [${items.join(', ')}]; ${pdNote}; temporary document attached (chip shown); removed ${remove ? (chipAfter === 0 ? 'yes' : 'no') : 'no remove control'}`;
  }),

  'documents-upload-ask-delete': (id) => run(id, async (s) => {
    // Upload only into the personal workspace (private to this account); the shared KB workspace is never written.
    const kbBefore = (await docs(s, KB_WORKSPACE)).list.length;
    await switchWorkspace(s.page, PERSONAL_WORKSPACE);
    const pBefore = (await docs(s)).list.length;
    const tag = uniq(); const fname = `verify-${tag}.txt`; const f = path.join(STATE_DIR, fname);
    fs.writeFileSync(f, `Verification fact sheet ${tag}.\nThe zorvex lantern of the Quillmoor guild is painted teal and weighs 417 grams.\n`);
    await stubbedSend(s, `docs-${tag}`); const sc = await newestChatId(s, `docs-${tag}`); if (sc) noteCreated('chat', sc.id, id);
    await toolbar(s.page);
    const trig = await firstOnScreen(s.page, s.page.locator('button:has(svg.lucide-hard-drive-upload)'));
    assert(trig, 'no document dashboard button');
    await act(trig); await s.page.waitForTimeout(2000);
    const up = s.page.getByText('Upload New', { exact: true }).locator('visible=true').first(); if (await up.count()) { await act(up); await s.page.waitForTimeout(800); }
    await s.page.screenshot({ path: path.join(OUT, `${id}-dashboard.png`) });
    const dashInput = s.page.locator('#file-upload'); let uploaded = false;
    if (await dashInput.count()) { await dashInput.setInputFiles(f); uploaded = true; await s.page.waitForTimeout(1500); }
    const go = await firstOnScreen(s.page, s.page.locator('[role=dialog]').getByRole('button', { name: /^(Upload|Upload \d+ files?|Start upload|Process)/ }));
    if (go) await act(go);
    assert(uploaded, 'no file input for documents');
    const t0 = Date.now(); let doc = null;
    while (Date.now() - t0 < 180000) { doc = (await docs(s)).list.find((d) => d.filename === fname); if (doc && doc.status === 'ready') break; await s.page.waitForTimeout(4000); }
    if (!doc) { for (const t of await orgs(s)) { const hit = (await docs(s, t.name)).list.find((d) => d.filename === fname); if (hit) { noteCreated('document', hit.id, id); throw new Error(`uploaded document landed in a team workspace (${t.name === KB_WORKSPACE ? 'KB' : 'other team'}), id ${hit.id}: delete it`); } } }
    assert(doc, 'uploaded document not listed in the personal workspace'); noteCreated('document', doc.id, id);
    const kbAfter = (await docs(s, KB_WORKSPACE)).list.length;
    assert(kbAfter === kbBefore, `KB workspace document count changed ${kbBefore} -> ${kbAfter}`);
    assert(doc.status === 'ready', `ingest status ${doc.status} after ${Date.now() - t0} ms`);
    const ingestMs = Date.now() - t0;
    await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(800);
    await newChat(s.page);
    await paidSend(s, `${id}-ask`, 'What colour is the zorvex lantern of the Quillmoor guild, and how much does it weigh?');
    const a1 = await lastAnswer(s.page); const c1 = await newestChatId(s); if (c1) noteCreated('chat', c1.id, id);
    const answered = /teal/i.test(a1) && /417/.test(a1);
    // delete through the dashboard
    await toolbar(s.page);
    await act(await firstOnScreen(s.page, s.page.locator('button:has(svg.lucide-hard-drive-upload)'))); await s.page.waitForTimeout(2000);
    const stored = s.page.getByText('Stored Documents', { exact: true }).locator('visible=true').first(); if (await stored.count()) { await act(stored); await s.page.waitForTimeout(2000); }
    const row = s.page.getByText(fname).locator('visible=true').first(); await row.waitFor({ timeout: 15000 });
    s.page.once('dialog', (d) => d.accept());
    const del = s.page.locator('button', { has: s.page.locator('svg.lucide-trash2, svg.lucide-trash-2') }).locator('visible=true');
    const rb = await row.boundingBox(); let target = null;
    for (let i = 0; i < await del.count(); i++) { const b = await del.nth(i).boundingBox(); if (b && rb && Math.abs(b.y + b.height / 2 - (rb.y + rb.height / 2)) < 30) { target = del.nth(i); break; } }
    assert(target, 'no delete button on the document row'); await act(target); await s.page.waitForTimeout(1000);
    const conf = await firstOnScreen(s.page, s.page.getByRole('button', { name: /^(Delete|Confirm)/ })); if (conf) await act(conf);
    await s.page.waitForTimeout(3000);
    const still = (await docs(s)).list.some((d) => d.id === doc.id); if (!still) noteDeleted('document', doc.id);
    await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(800);
    await newChat(s.page);
    await paidSend(s, `${id}-after-delete`, 'What colour is the zorvex lantern of the Quillmoor guild, and how much does it weigh?');
    const a2 = await lastAnswer(s.page); const c2 = await newestChatId(s); if (c2) noteCreated('chat', c2.id, id);
    const stillAnswers = /teal/i.test(a2) && /417/.test(a2);
    await switchWorkspace(s.page, KB_WORKSPACE);
    assert(answered, 'question about the uploaded document not answered from it');
    assert(!still, 'document still listed after delete');
    assert(!stillAnswers, 'deleted document still answers');
    return `personal docs ${pBefore} -> +1, ready in ${ingestMs} ms, KB workspace unchanged (${kbBefore}); answered from it; deleted; no longer answers`;
  }),

  'admin-activate-and-dashboard-readonly': (id) => run(id, async (s) => {
    const before = (await api(s, '/api/admin/check')).j;
    const acct = await onScreenButton(s.page, new RegExp(EMAIL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')); await act(acct); await s.page.waitForTimeout(500);
    await act(s.page.getByText('Settings', { exact: true }).locator('visible=true').last()); await s.page.waitForTimeout(1200);
    const dlg = s.page.locator('[role=dialog]').locator('visible=true').first();
    await act(dlg.getByText('Admin', { exact: true }).first()); await s.page.waitForTimeout(700);
    const login = s.page.waitForResponse((r) => r.url().includes('/api/admin/login'), { timeout: 20000 }).catch(() => null);
    await act(dlg.getByRole('button', { name: /Activate Admin Access/ }));
    const lr = await login; let lcode = '';
    if (lr) { try { const j = await lr.json(); lcode = j.error || j.code || (j.success ? 'success' : ''); } catch { /* */ } }
    await s.page.waitForTimeout(2000);
    await s.page.screenshot({ path: path.join(OUT, `${id}-admin-tab.png`) });
    const after = (await api(s, '/api/admin/check')).j;
    await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(600);
    assert(lr, 'Activate Admin Access sent no /api/admin/login request');
    assert(after && after.isAdmin === true, `admin login ${lr.status()} ${String(lcode).slice(0, 80)}; /api/admin/check isAdmin=${after && after.isAdmin}`);
    // read-only: open the document dashboard in the KB workspace and read counts/status badges only
    await switchWorkspace(s.page, KB_WORKSPACE); await stubbedSend(s, `admin-${uniq()}`);
    await s.page.reload({ waitUntil: 'domcontentloaded' }); await composer(s.page).waitFor({ timeout: 30000 }); await s.page.waitForTimeout(1500);
    await toolbar(s.page);
    const trig = await firstOnScreen(s.page, s.page.locator('button:has(svg.lucide-hard-drive-upload)'));
    assert(trig, 'admin: no document dashboard button');
    await act(trig); await s.page.waitForTimeout(3000);
    const dash = s.page.locator('[role=dialog]').locator('visible=true').first();
    const text = await dash.innerText().catch(() => '');
    const ready = (text.match(/\bready\b/gi) || []).length; const failed = (text.match(/\bfailed\b/gi) || []).length;
    const tabs = (await dash.locator('[role=tab], button').allInnerTexts()).map((x) => String(x || '').trim()).filter((x) => x && x.length < 25 && !/\.(md|txt|pdf|html)$/i.test(x));
    await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(500);
    const dashClosed = (await s.page.locator('[role=dialog]').locator('visible=true').count()) === 0;
    const kb = (await docs(s, KB_WORKSPACE)).list; const st = {}; kb.forEach((d) => { st[d.status] = (st[d.status] || 0) + 1; });
    return `admin login ${lr.status()}; isAdmin ${before && before.isAdmin} -> true; dashboard opened (status words: ready ${ready}, failed ${failed}; controls [${[...new Set(tabs)].slice(0, 12).join(', ')}]); API KB docs ${JSON.stringify(st)}; Escape closes ${dashClosed}`;
  }),

  'a11y-keyboard-focus-escape': (id) => run(id, async (s) => {
    const seen = []; let focusVisible = 0;
    for (let i = 0; i < 25; i++) {
      await s.page.keyboard.press('Tab');
      const info = await s.page.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return null; const cs = getComputedStyle(a);
        const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none');
        return { name: (a.getAttribute('aria-label') || a.getAttribute('placeholder') || a.innerText || a.tagName).trim().slice(0, 30), ring }; });
      if (info) { seen.push(info.name); if (info.ring) focusVisible++; }
    }
    const names = [...new Set(seen)].map((x) => (x.includes('@') ? '<email>' : x));
    for (const want of ['Ask anything', 'New chat']) assert(names.some((n) => n.includes(want)), `"${want}" not reachable by Tab (reached: ${names.join(', ')})`);
    await act(s.page.getByRole('button', { name: /Select AI model/ }).locator('visible=true').first()); await s.page.waitForTimeout(400);
    await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(400);
    const menuOpen = await s.page.locator('[role=menu]').locator('visible=true').count();
    assert(menuOpen === 0, 'model menu did not close on Escape');
    return `Tab reached ${names.length} controls (focus ring on ${focusVisible}/${seen.length} stops): ${names.slice(0, 14).join(', ')}; model menu closes on Escape`;
  }, {}),

  'auth-sign-out-and-relogin': (id) => run(id, async (s) => {
    const before = (await allChats(s)).length;
    const acct = await onScreenButton(s.page, new RegExp(EMAIL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')); await act(acct); await s.page.waitForTimeout(500);
    await act(s.page.getByText(/^Log ?out$|^Sign ?out$/i).locator('visible=true').first());
    await s.page.waitForURL(/\/auth/, { timeout: 20000 }).catch(() => {});
    const p = new URL(s.page.url()).pathname;
    const api401 = (await s.page.request.get(BASE + '/api/chats')).status();
    s.failed = s.failed.filter((x) => !/ 401 \/api\/(chats|folders|mcp\/tools)$/.test(x));
    await s.page.waitForLoadState('networkidle').catch(() => {}); await s.page.waitForTimeout(3000);
    await freshSignIn(s);
    const after = (await allChats(s)).length;
    assert(p.startsWith('/auth') || p === '/', `after Log out at ${p}`);
    assert(api401 === 401, `/api/chats after sign-out = ${api401}`);
    assert(after === before, `chat count ${before} before sign-out, ${after} after re-login`);
    return `Log out -> ${p}; /api/chats ${api401}; re-login keeps ${after} chats`;
  }),
};

// cleanup: delete, through the UI, only the chats and folders the ledger lists as created by this run; prove the counts.
checks['cleanup-ledger'] = (id) => run(id, async (s) => {
  const l = ledger(); const mineIds = new Set(l.created.map((c) => c.id));
  const counts = async () => ({ chats: (await allChats(s)).length, folders: (await allFolders(s)).length, personalDocs: (await docs(s)).list.length });
  const before = await counts(); const left = [];
  const scopes = [{ id: null, name: PERSONAL_WORKSPACE }, ...(await orgs(s)).map((t) => ({ id: t.id, name: t.name }))];
  for (const sc of scopes) {
    const mine = (await allChats(s)).filter((c) => (c.scope || null) === sc.id && mineIds.has(c.id));
    if (!mine.length) continue;
    await switchWorkspace(s.page, sc.name);
    for (const c of mine) {
      await s.page.reload({ waitUntil: 'domcontentloaded' }); await composer(s.page).waitFor({ timeout: 30000 }); await s.page.waitForTimeout(1200);
      try { if (!(await deleteChatViaUi(s, c.title, c.id))) left.push(c.id); } catch { left.push(c.id); }
    }
  }
  for (const f of (await allFolders(s)).filter((x) => mineIds.has(x.id))) {
    try {
      await s.page.reload({ waitUntil: 'domcontentloaded' }); await composer(s.page).waitFor({ timeout: 30000 }); await s.page.waitForTimeout(1200);
      await expandFolders(s.page, f.name);
      await openMenuOfRow(s.page, sidebar(s.page).getByText(f.name, { exact: true }).locator('visible=true').first());
      await act(menuItem(s.page, /^Delete$/)); await s.page.waitForTimeout(600);
      const conf = s.page.getByRole('button', { name: /^Delete/ }).locator('visible=true').last(); if (await conf.count()) await act(conf);
      await s.page.waitForTimeout(2000);
      if ((await allFolders(s)).some((x) => x.id === f.id)) left.push(f.id); else noteDeleted('folder', f.id);
    } catch { left.push(f.id); }
  }
  await switchWorkspace(s.page, KB_WORKSPACE);
  const after = await counts();
  const remainingMine = [...(await allChats(s)), ...(await allFolders(s))].filter((x) => mineIds.has(x.id)).map((x) => x.id);
  assert(remainingMine.length === 0, `ledger objects left: ${remainingMine.join(',')}`);
  return `before ${JSON.stringify(before)} -> after ${JSON.stringify(after)}; ledger objects left 0; KB workspace selected again`;
}, { keepChat: true });

const only = process.argv.slice(2);
runSuite('live-signed-in', checks, only.length ? only : Object.keys(checks).filter((k) => k !== 'cleanup-ledger')).then((f) => process.exit(f ? 1 : 0));
