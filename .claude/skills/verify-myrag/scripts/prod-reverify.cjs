#!/usr/bin/env node
// Re-verification checks added for the 12-08 prod run (deploy F): defect re-checks the older harness did not cover.
// Same conventions as prod-signed-in.cjs: evidence is ids, counts, timings and flags only; no paid call here.
const path = require('node:path');
const L = require('./prod-lib.cjs');
const { runSuite } = require('./lib.cjs');
const { BASE, OUT, DEVICE, act, composer, sendButton, stopButton, assert, session, home, blockChat, pageNotes } = L;
async function withS(opts, fn, id) {
  const s = await session(opts);
  try { const r = await fn(s); const n = pageNotes(s); return [r, n].filter(Boolean).join('; '); }
  catch (e) { await s.page.screenshot({ path: path.join(OUT, `fail-${id}.png`) }).catch(() => {}); throw e; }
  finally { await s.browser.close(); }
}

async function findDash(s) {
  const sel = () => L.firstOnScreen(s.page, s.page.locator('button:has(svg.lucide-hard-drive-upload)'));
  let d = await sel(); if (d) return d;
  const tb = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Open toolbar' }));
  if (tb) { await act(tb); await s.page.waitForTimeout(700); d = await sel(); if (d) return d;
    const named = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: /upload document|documents/i })); if (named) return named;
    const txt = await L.firstOnScreen(s.page, s.page.getByText(/^(Documents|Upload document|Document Management)$/)); if (txt) return txt; }
  return null;
}
const ERR = /could not be sent|try again|check your connection|error/i;

const checks = {

  'doc-dialog-escape': (id) => withS({}, async (s) => {
    await blockChat(s); await home(s);
    const dash = await findDash(s); assert(dash, 'no dashboard entry');
    await act(dash); await s.page.getByText('Document Management').waitFor({ timeout: 10000 });
    await act(s.page.getByText('Stored Documents').first()); await s.page.waitForTimeout(1500);
    const focused1 = await s.page.evaluate(() => document.activeElement && document.activeElement.tagName);
    await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(1000);
    const open1 = await s.page.getByText('Document Management').locator('visible=true').count();
    let open2 = open1;
    if (open1) { await s.page.locator('[role=dialog]').first().click({ position: { x: 20, y: 20 } }).catch(() => {}); await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(1000); open2 = await s.page.getByText('Document Management').locator('visible=true').count(); }
    const role = await s.page.locator('[role=dialog]').count();
    assert(open1 === 0, `dialog still open after Escape (focus on ${focused1}; after focusing the dialog and Escape again: open ${open2}; role=dialog elements ${role})`);
    return 'Escape closes the document dialog';
  }, id),

  'deleted-doc-no-answer': (id) => withS({}, async (s) => {
    const docs = ((await (async () => { await home(s); return L.apiJson(s.page, '/api/documents'); })()).json.documents || []).length;
    await L.newChat(s); await L.pickModel(s.page);
    const r = await L.ask(s, 'What is the internal code name of project Velvet Lantern?', { tag: id });
    const still = /quiet heron/i.test(r.text);
    assert(!still, 'deleted document still answers');
    return `documents ${docs}; paid#${r.n}; notAvailable=${r.facts.notAvailable}; answers from deleted doc=false`;
  }, id),

  // Answer actions (retry/regenerate?), source links and source_images on a saved KB answer; /auth language with an it-IT browser.
  'answer-actions-source-links': (id) => withS({}, async (s) => {
    await blockChat(s); await home(s);
    let found = null;
    for (let i = 0; i < 8 && !found; i++) {
      await L.openSidebar(s.page);
      const rows = s.page.locator('button[aria-label="More options"]').locator('xpath=ancestor::*[normalize-space(string(.))!=""][1]').locator('visible=true');
      if (i >= await rows.count()) break;
      await act(rows.nth(i).locator('div').filter({ hasText: /\S/ }).first()); await s.page.waitForTimeout(3500);
      await L.closeSidebarOnPhone(s.page);
      const msg = L.assistantMsgs(s.page).first();
      if (await msg.count() && /Source:/i.test(await msg.innerText())) found = `row ${i}`;
    }
    assert(found, 'no saved answer with a Source line');
    const msg = L.assistantMsgs(s.page).first();
    await msg.hover().catch(() => {});
    const actions = (await msg.locator('button').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') || b.getAttribute('title') || '').filter(Boolean))).slice(0, 12);
    const retry = actions.filter((a) => /retry|regenerat|try again/i.test(a)).length;
    const links = await s.page.locator('a[href*="/original"]').count();
    const srcLinkInLine = await msg.locator('a').filter({ hasText: /verify-probe|Velvet/i }).count();
    const imgs = await msg.locator('img').count();
    const panelBtn = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: /source/i }));
    let panelLinks = 'no panel';
    if (panelBtn) { await act(panelBtn); await s.page.waitForTimeout(1500); panelLinks = `${await s.page.locator('a[href*="/api/documents/"]').count()} document links`; await s.page.keyboard.press('Escape').catch(() => {}); }
    const lnk = await L.apiJson(s.page, '/api/documents/source-links', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids: [] }) });
    return `chat ${found}; answer actions [${actions.join('|')}]; retry controls ${retry}; /original links ${links}; doc link in Source line ${srcLinkInLine}; panel ${panelLinks}; source-links route ${lnk.status}; images in answer ${imgs}`;
  }, id),

  'auth-browser-language-it': (id) => withS({ signedIn: false, locale: 'it-IT' }, async (s) => {
    await s.page.goto(BASE + '/auth', { waitUntil: 'domcontentloaded' }); await s.page.locator('#email').waitFor({ timeout: 20000 });
    const txt = await s.page.locator('body').innerText();
    const it = (txt.match(/\b(Accedi|Password dimenticata|Registrati|Continua|Indirizzo)\b/gi) || []).length;
    const en = (txt.match(/\b(Sign in|Forgot|Sign up|Continue|Email address|Welcome)\b/gi) || []).length;
    return `it-IT browser on /auth: Italian markers ${it}, English markers ${en}; html lang ${await s.page.locator('html').getAttribute('lang')}`;
  }, id),

  // D2: temporary attachment upload (no question sent): process-document status, chip, user-visible error.
  'attachment-upload-only': (id) => withS({}, async (s) => {
    await blockChat(s);
    const posts = [];
    s.page.on('response', async (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/') && r.request().method() === 'POST' && !u.pathname.startsWith('/api/chat')) { let err = ''; try { const j = await r.json(); err = (j && (j.error || j.code || '')) + ''; } catch {} posts.push(`${u.pathname} ${r.status()}${err ? ' ' + err.slice(0, 60) : ''}`); } });
    await home(s); await L.newChat(s);
    await act(await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Upload file(s)' })));
    const chooser = s.page.waitForEvent('filechooser', { timeout: 10000 });
    await act(s.page.getByText('Upload temporary document').locator('visible=true').first());
    await (await chooser).setFiles(process.env.VERIFY_ATTACHMENT);
    await s.page.waitForTimeout(12000);
    const chip = await s.page.getByText(/verify-attachment/i).locator('visible=true').count();
    const toast = await s.page.locator('[role=status], [role=alert], ol li').filter({ hasText: /error|fail|could not|unable/i }).locator('visible=true').count();
    const note = `POSTs ${posts.join(', ') || 'none'}; chip ${chip}; error toast ${toast}`;
    assert(chip > 0, 'attachment chip not shown: ' + note);
    return note;
  }, id),

  // D1: Stop on a follow-up keeps the user turn and the partial answer, aborts the request, and survives a reload.
  'kb-stop-followup-d1': (id) => withS({}, async (s) => {
    const aborted = []; const finished = [];
    s.page.on('requestfailed', (r) => { if (new URL(r.url()).pathname === '/api/chat') aborted.push(r.failure()?.errorText || 'failed'); });
    s.page.on('requestfinished', (r) => { if (new URL(r.url()).pathname === '/api/chat') finished.push(1); });
    await home(s); await L.newChat(s); await L.pickModel(s.page);
    const r1 = await L.ask(s, 'What is the internal code name of project Velvet Lantern?', { tag: id + ':q1' });
    const r2 = await L.ask(s, 'Now describe each of the 30 pebble varieties of the Velvet Lantern catalog in its own paragraph of three sentences.', { tag: id + ':stop', stopAfterMs: 1200 });
    assert(r2.stopped, 'Stop was not pressed (answer finished first)');
    const snap = s.stopSnap;
    await s.page.waitForTimeout(8000);
    const late = { asst: await L.assistantMsgs(s.page).count(), users: await s.page.locator('[data-role="user"]').count() };
    const chats = (await L.chatList(s.page))?.chats || [];
    await s.page.reload({ waitUntil: 'domcontentloaded' }); await composer(s.page).waitFor({ timeout: 40000 }); await s.page.waitForTimeout(4000);
    const after = { asst: await L.assistantMsgs(s.page).count(), users: await s.page.locator('[data-role="user"]').count(), lastChars: (await L.assistantMsgs(s.page).last().innerText().catch(() => '')).trim().length };
    const note = `paid#${r1.n},#${r2.n}; before Stop ${JSON.stringify(snap.pre)}; right after ${JSON.stringify(snap.post)}; +8 s ${JSON.stringify(late)}; after reload ${JSON.stringify(after)}; /api/chat aborted ${aborted.length} (${[...new Set(aborted)].join('|')}), finished ${finished.length}`;
    assert(snap.post.users === snap.pre.users && snap.post.asst === snap.pre.asst && snap.post.lastChars > 0, 'partial or follow-up removed at Stop: ' + note);
    assert(late.asst === snap.post.asst, 'a late answer arrived after Stop: ' + note);
    assert(after.users >= 2 && after.asst >= 2, 'follow-up not kept after reload: ' + note);
    return note;
  }, id),

  // Copy on a finished answer puts its text on the clipboard (desktop only reads the clipboard).
  'copy-finished-answer': (id) => withS({}, async (s) => {
    await home(s); await L.openSidebar(s.page);
    const row = s.page.locator('button[aria-label="More options"]').first().locator('xpath=ancestor::*[normalize-space(string(.))!=""][1]');
    await act(row.locator('div').filter({ hasText: /\S/ }).first()); await s.page.waitForTimeout(4000);
    await L.closeSidebarOnPhone(s.page);
    const msgs = L.assistantMsgs(s.page); const n = await msgs.count();
    assert(n > 0, 'no assistant message in the reopened chat');
    const first = msgs.first(); await first.hover().catch(() => {});
    const copy = first.getByRole('button', { name: /copy/i }).first();
    const named = await copy.count();
    assert(named, 'no Copy button with an accessible name on the answer');
    await s.page.evaluate(() => navigator.clipboard.writeText('').catch(() => {}));
    await act(copy); await s.page.waitForTimeout(800);
    const len = await s.page.evaluate(() => navigator.clipboard.readText().then((t) => t.length).catch(() => -1));
    const textLen = (await first.innerText()).trim().length;
    assert(len > 0, `clipboard ${len} chars after Copy (answer ${textLen} chars)`);
    return `answers in chat ${n}; clipboard ${len} chars, answer ${textLen} chars`;
  }, id),

  // Admin rows: Settings > Admin > "Activate Admin Access" (the test account's own admin grant); saves the session.
  'admin-activate': (id) => withS({}, async (s) => {
    await home(s);
    const acct = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: L.EMAIL }));
    if (!acct && DEVICE !== 'desktop') { const tb = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Open toolbar' })); if (tb) { await act(tb); await s.page.waitForTimeout(500); } }
    await act(await L.firstOnScreen(s.page, s.page.getByRole('button', { name: L.EMAIL })));
    await act(s.page.locator('[role=menu]').getByText('Settings', { exact: true }).first());
    await s.page.getByRole('heading', { name: 'Settings' }).first().waitFor({ timeout: 8000 });
    const tab = s.page.locator('[role=dialog]').getByText(/^Admin$/).locator('visible=true').first();
    assert(await tab.count(), 'no Admin tab in Settings (account not admin?)');
    await act(tab); await s.page.waitForTimeout(800);
    const btn = s.page.getByText('Activate Admin Access').locator('visible=true').first();
    let state = 'already active';
    if (await btn.count()) { await act(btn); await s.page.waitForTimeout(3000); state = 'activated'; }
    const deactivate = await s.page.locator('[role=dialog]').getByText(/deactivate|log ?out of admin|admin active|exit admin/i).locator('visible=true').count();
    await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(800);
    const dash = await findDash(s);
    assert(dash, `dashboard button not shown after admin step (${state}, admin-off control ${deactivate})`);
    await L.saveState(s);
    return `${state}; admin-off control ${deactivate}; dashboard entry "${(await dash.getAttribute('aria-label')) || (await dash.innerText()).trim().slice(0, 30)}"`;
  }, id),
  // D3 (general): a failed send clears the placeholder and shows an error toast at some point within 10 s.
  'send-failure-toast': (id) => withS({}, async (s) => {
    await blockChat(s); await home(s); await L.newChat(s);
    const box = composer(s.page); await act(box); await box.fill('drop probe 8');
    const t0 = Date.now();
    if (DEVICE === 'desktop') await box.press('Enter'); else await sendButton(s.page).tap();
    let seenAt = null; let placeholderGoneAt = null;
    while (Date.now() - t0 < 10000) {
      if (seenAt === null && await s.page.locator('[role=status], [role=alert], li[data-state], ol li').filter({ hasText: ERR }).locator('visible=true').count()) seenAt = Date.now() - t0;
      if (placeholderGoneAt === null && !(await s.page.getByText(/Searching the knowledge base/i).locator('visible=true').count())) placeholderGoneAt = Date.now() - t0;
      await s.page.waitForTimeout(200);
    }
    const searching = await s.page.getByText(/Searching the knowledge base/i).locator('visible=true').count();
    const note = `blocked POSTs ${s.blocked.length}; toast seen at ${seenAt} ms; placeholder visible at 10 s ${searching}`;
    assert(searching === 0, note);
    assert(seenAt !== null, 'no error toast within 10 s: ' + note);
    return note;
  }, id),

  // D4: relative time labels never show a raw key.
  'relative-time-labels': (id) => withS({}, async (s) => {
    await home(s); await L.openSidebar(s.page); await s.page.waitForTimeout(2500);
    const raw = await s.page.getByText(/\b(oneMinuteAgo|minutesAgo|hoursAgo|daysAgo|justNow)\b/).count();
    const total = await L.chatTotal(s.page);
    assert(raw === 0, `raw translation keys shown: ${raw}`);
    return `chats ${total}; raw keys 0`;
  }, id),

  // A1: no debug text on the signed-in chat page.
  'no-debug-text-signed-in': (id) => withS({}, async (s) => {
    await home(s); await s.page.waitForTimeout(2000);
    const vis = await s.page.getByText(/NotificationSound|Debug Info/).locator('visible=true').count();
    const any = await s.page.getByText(/NotificationSound|Debug Info/).count();
    const ax = await s.page.getByRole('button', { name: /NotificationSound/ }).count();
    assert(vis === 0, `visible debug text ${vis}`);
    return `visible 0; in DOM ${any}; focusable NotificationSound buttons ${ax}`;
  }, id),

  // A2/A3/A4 + phone doc rows: open the document dashboard and measure checkbox size and name width; refresh on reopen.
  'doc-dashboard-phone-rows': (id) => withS({}, async (s) => {
    await home(s);
    const dash = await findDash(s);
    assert(dash, 'document dashboard button not on screen');
    const dashName = (await dash.getAttribute('aria-label')) || (await dash.innerText()).trim().slice(0, 30);
    await act(dash); await s.page.getByText('Document Management').waitFor({ timeout: 10000 });
    await act(s.page.getByText('Stored Documents').first()); await s.page.waitForTimeout(2500);
    const boxes = s.page.locator('[role=dialog] input[type=checkbox], [role=dialog] [role=checkbox]').locator('visible=true');
    const sizes = [];
    for (let i = 0; i < Math.min(await boxes.count(), 5); i++) { const b = await boxes.nth(i).boundingBox(); if (b) sizes.push(`${Math.round(b.width)}x${Math.round(b.height)}`); }
    const name = 'verify-probe-catalog.txt';
    const nameEl = s.page.locator('[role=dialog]').getByText(name, { exact: false }).locator('visible=true').first();
    let nameInfo = 'test doc not listed';
    if (await nameEl.count()) {
      nameInfo = await nameEl.evaluate((el) => `text "${el.innerText.trim().length}/${'verify-probe-catalog.txt'.length} chars", clipped ${el.scrollWidth > el.clientWidth + 1}`);
    }
    return `dashboard button name "${dashName}"; checkbox sizes ${sizes.join(',') || 'none'}; name ${nameInfo}`;
  }, id),
};
const only = process.argv.slice(2);
runSuite(`prod-reverify-${only.length === 1 ? only[0] : 'batch-' + new Date().toISOString().replace(/[:.]/g, '')}`, checks, only.length ? only : null).then((f) => process.exit(f ? 1 : 0));
