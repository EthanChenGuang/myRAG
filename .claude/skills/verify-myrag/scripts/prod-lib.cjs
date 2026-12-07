// Helpers for signed-in checks against a DEPLOYED site with one test account (prod-signed-in.cjs).
// Secrets: VERIFY_EMAIL / VERIFY_PASSWORD are typed into the form only; never printed. Session state and the paid-call
// ledger live in VERIFY_STATE_DIR (outside the repo). Evidence written here holds ids, counts, timings and flags only.
const fs = require('node:fs');
const path = require('node:path');
const { BASE, OUT, DEVICE, act, launch, composer, sendButton, stopButton, assert } = require('./lib.cjs');

if (!/^https:\/\//.test(BASE)) { console.error('prod-signed-in needs VERIFY_BASE_URL=https://<deployed host>'); process.exit(2); }
const EMAIL = process.env.VERIFY_EMAIL || '';
const PASSWORD = process.env.VERIFY_PASSWORD || '';
if (!EMAIL || !PASSWORD) { console.error('VERIFY_EMAIL / VERIFY_PASSWORD not set'); process.exit(2); }
const STATE_DIR = process.env.VERIFY_STATE_DIR || '';
if (!STATE_DIR || path.resolve(STATE_DIR).startsWith(path.resolve(__dirname, '../../../..'))) { console.error('VERIFY_STATE_DIR must be set and outside the repository'); process.exit(2); }
fs.mkdirSync(STATE_DIR, { recursive: true });
const STATE = path.join(STATE_DIR, `state-${DEVICE}.json`);
const LEDGER = path.join(STATE_DIR, 'ledger.json');
const CAP = Number(process.env.VERIFY_PAID_CAP || 25);
const MODEL = process.env.VERIFY_MODEL_LABEL || '4.1 Mini';

const mask = (t) => String(t).split(EMAIL).join('<email>').replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/g, '<email>');
const readLedger = () => { try { return JSON.parse(fs.readFileSync(LEDGER, 'utf8')); } catch { return { paid: 0, log: [] }; } };
const writeLedger = (l) => fs.writeFileSync(LEDGER, JSON.stringify(l, null, 2));
function spend(tag) {
  const l = readLedger();
  if (l.paid >= CAP) throw new Error(`paid-call cap ${CAP} reached; not sending (${tag})`);
  l.paid += 1; l.log.push({ at: new Date().toISOString(), device: DEVICE, tag }); writeLedger(l);
  return l.paid;
}

/** A browser for one check. signedIn: reuse this device's saved session. Collects console errors and failed requests. */
async function session({ signedIn = true, locale = 'en-US' } = {}) {
  const s = await launch({ locale });
  if (signedIn) {
    assert(fs.existsSync(STATE), 'no saved session: run the sign-in check first');
    // Cookies only: restoring localStorage would also restore the current chat and mix checks together.
    const { cookies } = JSON.parse(fs.readFileSync(STATE, 'utf8'));
    await s.context.addCookies(cookies);
  }
  s.consoleErrors = []; s.failed = []; s.chatBodies = [];
  s.page.on('console', (m) => { if (m.type() === 'error') s.consoleErrors.push(mask(m.text()).slice(0, 160)); });
  s.page.on('response', (r) => {
    const u = new URL(r.url());
    if (u.origin === new URL(BASE).origin && r.status() >= 400) s.failed.push(`${r.request().method()} ${u.pathname} ${r.status()}`);
  });
  s.page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.pathname === '/api/chat' && r.method() === 'POST') { try { s.chatBodies.push(r.postDataJSON()); } catch { s.chatBodies.push(null); } }
  });
  return s;
}

async function signInForm(page, password = PASSWORD) {
  await page.goto(BASE + '/auth', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(EMAIL);
  await page.locator('#password').fill(password);
  await act(page.locator('form button[type="submit"]').first());
}

async function saveState(s) { await s.context.storageState({ path: STATE }); fs.chmodSync(STATE, 0o600); }

async function home(s) {
  await s.page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await composer(s.page).waitFor({ timeout: 40000 });
  await s.page.waitForTimeout(1500);
}
/** Start a fresh conversation the way a user does (desktop header button; phones through the drawer). */
async function newChat(s) {
  let btn = await firstOnScreen(s.page, s.page.getByRole('button', { name: 'New chat' }));
  if (!btn) { await openSidebar(s.page); btn = await firstOnScreen(s.page, s.page.getByRole('button', { name: 'New chat' })); }
  assert(btn, 'no New chat button on screen');
  await act(btn); await s.page.waitForTimeout(1200);
  await closeSidebarOnPhone(s.page);
  assert(await assistantMsgs(s.page).count() === 0, 'New chat still shows old messages');
}

const apiJson = (page, url, init) => page.evaluate(async ([u, i]) => {
  const r = await fetch(u, i || undefined); let j = null; try { j = await r.json(); } catch {}
  return { status: r.status, json: j };
}, [url, init || null]);
const chatList = async (page) => (await apiJson(page, '/api/chats?limit=100')).json;
const chatTotal = async (page) => (await chatList(page))?.pagination?.total ?? -1;
const folderList = async (page) => (await apiJson(page, '/api/folders')).json?.folders || [];

const inViewport = async (page, loc) => {
  const b = await loc.boundingBox().catch(() => null); const vp = page.viewportSize();
  return !!b && b.width > 0 && b.x + b.width > 1 && b.x < vp.width - 1 && b.y + b.height > 1 && b.y < vp.height - 1;
};
async function firstOnScreen(page, loc) {
  for (let i = 0; i < await loc.count(); i++) if (await inViewport(page, loc.nth(i))) return loc.nth(i);
  return null;
}
async function openSidebar(page) {
  // The phone drawer can be restored open after a reload; it shows New chat and New folder in the viewport.
  if (await firstOnScreen(page, page.getByRole('button', { name: 'New folder' })) && DEVICE !== 'desktop') return;
  const closes = page.getByRole('button', { name: 'Close sidebar' });
  for (let i = 0; i < await closes.count(); i++) if (await inViewport(page, closes.nth(i))) return;
  const open = page.getByRole('button', { name: 'Open sidebar' });
  if (await open.isVisible().catch(() => false)) { await act(open); await page.waitForTimeout(700); }
}
async function closeSidebarOnPhone(page) {
  if (DEVICE === 'desktop') return;
  const c = await firstOnScreen(page, page.getByRole('button', { name: 'Close sidebar' }));
  if (c) { await act(c); await page.waitForTimeout(500); }
}

async function pickModel(page, label = MODEL) {
  if (DEVICE !== 'desktop') { await composer(page).tap(); await page.waitForTimeout(700); } // phones show the pill once the composer has focus
  await act(page.getByRole('button', { name: /Select AI model/ }).locator('visible=true').first());
  const item = page.locator('[role=menu] button, [role=menu] [role=menuitem], [role=dialog] button').filter({ hasText: new RegExp(label.replace(/\./g, '\\.'), 'i') }).locator('visible=true').first();
  await item.waitFor({ timeout: 8000 });
  await act(item);
  await page.waitForTimeout(500);
  const pill = await page.getByRole('button', { name: /Select AI model/ }).locator('visible=true').first().getAttribute('aria-label');
  assert(new RegExp(label.replace(/\./g, '\\.'), 'i').test(pill || ''), `model pill did not change: ${pill}`);
}

const assistantMsgs = (page) => page.locator('[data-role="assistant"]');
const CJK = /[㐀-鿿]/g;
/** Facts about an answer, never its text: length, CJK share, refusal / unavailable phrases, presence of links. */
function answerFacts(text) {
  const t = text || '';
  const letters = t.replace(/[\s\d\p{P}\p{S}]/gu, '');
  return {
    chars: t.length,
    cjkShare: letters.length ? +((t.match(CJK) || []).length / letters.length).toFixed(2) : 0,
    notAvailable: /information (is )?not available|not available in (the|your) (documents|knowledge)|信息不可用|没有.*(信息|资料)|non (è|sono) disponibil|no (está|hay) disponible/i.test(t),
    kbUnavailable: /knowledge base (is )?temporarily unavailable|知识库暂时不可用/i.test(t),
  };
}

/** Send one real (paid) question and wait for the streamed answer to finish. */
async function ask(s, text, { tag, stopAfterMs = 0, timeout = 90000 } = {}) {
  const n = spend(tag || 'ask');
  const box = composer(s.page);
  await act(box); await box.fill(text);
  const before = await assistantMsgs(s.page).count();
  const bodies = s.chatBodies.length;
  const t0 = Date.now();
  if (DEVICE === 'desktop') await box.press('Enter'); else await sendButton(s.page).tap();
  let firstToken = null; let stopSeen = false; let stopped = false;
  while (Date.now() - t0 < timeout) {
    if (!stopSeen && await stopButton(s.page).isVisible().catch(() => false)) stopSeen = true;
    const cnt = await assistantMsgs(s.page).count();
    if (cnt > before) {
      const txt = (await assistantMsgs(s.page).last().innerText().catch(() => '')).trim();
      if (firstToken === null && txt.length > 0) firstToken = Date.now() - t0;
      if (stopAfterMs && firstToken !== null && !stopped && Date.now() - t0 > firstToken + stopAfterMs) {
        const pre = { asst: await assistantMsgs(s.page).count(), users: await s.page.locator('[data-role="user"]').count(), lastChars: (await assistantMsgs(s.page).last().innerText().catch(() => '')).trim().length };
        await act(stopButton(s.page)); stopped = true;
        await s.page.waitForTimeout(400);
        s.stopSnap = { pre, post: { asst: await assistantMsgs(s.page).count(), users: await s.page.locator('[data-role="user"]').count(), lastChars: (await assistantMsgs(s.page).last().innerText().catch(() => '')).trim().length } };
      }
      if (firstToken !== null && !(await stopButton(s.page).isVisible().catch(() => false))) break;
    }
    await s.page.waitForTimeout(250);
  }
  const total = Date.now() - t0;
  assert(s.chatBodies.length > bodies, 'no POST /api/chat was sent');
  assert(firstToken !== null, `no answer text within ${timeout} ms`);
  assert(!(await stopButton(s.page).isVisible().catch(() => false)), 'still streaming at timeout');
  await s.page.waitForTimeout(3000); // the client saves the turn after the stream ends
  const answer = (await assistantMsgs(s.page).last().innerText().catch(() => '')).trim();
  return { n, firstTokenMs: firstToken, totalMs: total, stopSeen, stopped, body: s.chatBodies[s.chatBodies.length - 1], facts: answerFacts(answer), text: answer };
}

/** Block every /api/chat POST in this page (record the body), so composer checks can never spend. */
async function blockChat(s) {
  s.blocked = [];
  await s.page.route('**/api/chat', (r) => {
    if (r.request().method() !== 'POST') return r.continue();
    try { s.blocked.push(r.request().postDataJSON()); } catch { s.blocked.push(null); }
    return r.abort();
  });
}

function pageNotes(s) {
  const notes = [];
  if (s.consoleErrors.length) notes.push(`console errors ${s.consoleErrors.length}: ${[...new Set(s.consoleErrors)].slice(0, 3).join(' | ')}`);
  if (s.failed.length) notes.push(`failed requests: ${[...new Set(s.failed)].slice(0, 6).join(', ')}`);
  return notes.join('; ');
}

module.exports = { EMAIL, PASSWORD, STATE, LEDGER, CAP, mask, readLedger, writeLedger, spend, session, signInForm, saveState, home, apiJson,
  chatList, chatTotal, folderList, inViewport, firstOnScreen, openSidebar, closeSidebarOnPhone, pickModel, assistantMsgs, answerFacts,
  ask, blockChat, pageNotes, newChat, OUT, DEVICE, BASE, act, composer, sendButton, stopButton, assert };
