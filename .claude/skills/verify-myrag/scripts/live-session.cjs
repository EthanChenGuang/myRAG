// Signed-in helpers for a DEPLOYED site (VERIFY_BASE_URL https). Credentials come only from VERIFY_EMAIL /
// VERIFY_PASSWORD and are typed into the form; never printed. Session state (cookies, storage) is kept only under
// VERIFY_STATE_DIR (default: outside the repo, in /tmp) and is never committed. Paid chat calls are counted in
// <VERIFY_STATE_DIR>/spend.json so a run can stop at its question cap.
const fs = require('node:fs');
const path = require('node:path');
const { BASE, DEVICE, launch, assert } = require('./lib.cjs');

if (!/^https:\/\//.test(BASE)) { console.error('live-session.cjs is for a deployed https site; set VERIFY_BASE_URL'); process.exit(2); }
const STATE_DIR = process.env.VERIFY_STATE_DIR || '/tmp/verify-myrag-state';
fs.mkdirSync(STATE_DIR, { recursive: true, mode: 0o700 });
const stateFile = (device = DEVICE) => path.join(STATE_DIR, `${new URL(BASE).host}-${device}.json`);
const CREDS = { email: process.env.VERIFY_EMAIL || '', password: process.env.VERIFY_PASSWORD || '' };
const QUESTION_CAP = Number(process.env.VERIFY_QUESTION_CAP || 25);
const spendFile = path.join(STATE_DIR, `${new URL(BASE).host}-spend.json`);
const readSpend = () => { try { return JSON.parse(fs.readFileSync(spendFile, 'utf8')); } catch { return { questions: 0, log: [] }; } };
function countQuestion(tag) {
  const s = readSpend();
  assert(s.questions < QUESTION_CAP, `question cap ${QUESTION_CAP} reached`);
  s.questions += 1; s.log.push({ at: new Date().toISOString(), device: DEVICE, tag });
  fs.writeFileSync(spendFile, JSON.stringify(s, null, 2));
  return s.questions;
}

/** Mask the value of every password field in screenshots. */
const shot = (page, file) => page.screenshot({ path: file, mask: [page.locator('input[type=password]')] });

async function signInForm(page, { email = CREDS.email, password = CREDS.password } = {}) {
  assert(email && password, 'VERIFY_EMAIL / VERIFY_PASSWORD not set');
  await page.goto(BASE + '/auth', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.locator('#email').waitFor({ timeout: 30000 });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('form button[type="submit"]').first().click();
}

/** A signed-in browser for the configured device; reuses the saved state when it still lands on the chat. */
async function signedIn({ fresh = false, device } = {}) {
  const dev = device || DEVICE;
  const s = await launch({ device: dev });
  s.consoleErrors = []; s.failed = [];
  s.page.on('console', (m) => { if (m.type() === 'error') s.consoleErrors.push(m.text().slice(0, 200)); });
  s.page.on('response', (r) => { if (r.status() >= 400) s.failed.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`); });
  const f = stateFile(dev);
  if (!fresh && fs.existsSync(f)) {
    const st = JSON.parse(fs.readFileSync(f, 'utf8'));
    await s.context.addCookies(st.cookies || []);
    await s.page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 45000 });
    if (st.origins) {
      await s.page.evaluate((origins) => { for (const o of origins) if (o.origin === location.origin) for (const { name, value } of o.localStorage) localStorage.setItem(name, value); }, st.origins);
      await s.page.reload({ waitUntil: 'domcontentloaded' });
    }
    await s.page.waitForTimeout(2500);
    if (!new URL(s.page.url()).pathname.startsWith('/auth')) { s.reused = true; return s; }
  }
  await signInForm(s.page);
  await s.page.waitForURL((u) => !u.pathname.startsWith('/auth'), { timeout: 30000 });
  await s.context.storageState({ path: f });
  fs.chmodSync(f, 0o600);
  return s;
}

module.exports = { signedIn, signInForm, stateFile, STATE_DIR, CREDS, countQuestion, readSpend, shot };
