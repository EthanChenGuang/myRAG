#!/usr/bin/env node
// Signed-in checks against a DEPLOYED site with one owner-approved test account. Writes only the test account's own
// data (chats, folders, shares, its private documents) and deletes what it creates. Paid chat questions go through a
// capped ledger (VERIFY_PAID_CAP, default 25). Evidence: ids, counts, timings, flags; never answer or document text.
// Usage: VERIFY_BASE_URL=https://<host> VERIFY_STATE_DIR=<dir outside repo> VERIFY_DEVICE=desktop|pixel7|iphone15 \
//        node prod-signed-in.cjs <checkId ...>        (sign-in first: it saves the session the other checks reuse)
const path = require('node:path');
const L = require('./prod-lib.cjs');
const { runSuite } = require('./lib.cjs');
const { BASE, OUT, DEVICE, act, composer, sendButton, stopButton, assert, session, home, ask, blockChat, pageNotes } = L;

const uniq = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
async function withS(opts, fn, id) {
  const s = await session(opts);
  try { const r = await fn(s); const n = pageNotes(s); return [r, n].filter(Boolean).join('; '); }
  catch (e) { await s.page.screenshot({ path: path.join(OUT, `fail-${id}.png`) }).catch(() => {}); throw e; }
  finally { await s.browser.close(); }
}
// A row = the nearest ancestor of its "More options" trigger that carries text (chat rows wrap the trigger once more).
const ROWS = (page) => page.locator('button[aria-label="More options"]').locator('xpath=ancestor::*[normalize-space(string(.))!=""][1]');
const reEsc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// The sidebar re-cases titles for display, so match case-insensitively.
const rowWith = (page, text) => ROWS(page).filter({ hasText: new RegExp(reEsc(text), 'i') }).locator('visible=true').first();
const menuItem = (page, re) => page.locator('[role=menu]').getByText(re).locator('visible=true').first();
async function rowMenu(page, row) {
  if (DEVICE === 'desktop') await row.hover();
  const trig = row.locator('button[aria-label="More options"]').first();
  const op = await trig.evaluate((b) => getComputedStyle(b).opacity);
  await act(trig); await page.waitForTimeout(600);
  return op;
}
async function openRow(page, row) { await act(row.locator('div').filter({ hasText: /\S/ }).first()); await page.waitForTimeout(3500); }
const visibleComposer = async (page) => composer(page);

const checks = {
  // ---------- auth ----------
  'wrong-password-shows-error': (id) => withS({ signedIn: false }, async (s) => {
    await L.signInForm(s.page, L.PASSWORD + '-wrong');
    await s.page.getByText(/invalid login credentials|invalid/i).first().waitFor({ timeout: 15000 });
    assert(new URL(s.page.url()).pathname.startsWith('/auth'), 'left /auth after a wrong password');
    const type = await s.page.locator('#password').getAttribute('type');
    assert(type === 'password', `password field type is ${type}`);
    return 'error shown, stayed on /auth, field masked';
  }, id),

  'sign-in': (id) => withS({ signedIn: false }, async (s) => {
    const t0 = Date.now();
    await L.signInForm(s.page);
    await s.page.waitForURL((u) => !u.pathname.startsWith('/auth'), { timeout: 30000 });
    await composer(s.page).waitFor({ timeout: 40000 });
    const ms = Date.now() - t0;
    await s.page.waitForTimeout(3000);
    await L.saveState(s);
    return `landed on ${new URL(s.page.url()).pathname} in ${ms} ms`;
  }, id),

  'session-persists-reload': (id) => withS({}, async (s) => {
    await home(s);
    await s.page.reload({ waitUntil: 'domcontentloaded' });
    await composer(s.page).waitFor({ timeout: 40000 });
    assert(!new URL(s.page.url()).pathname.startsWith('/auth'), 'reload sent a signed-in user to /auth');
    const acct = await s.page.getByRole('button', { name: L.EMAIL }).count();
    const chats = await L.apiJson(s.page, '/api/chats?limit=1');
    assert(chats.status === 200, `/api/chats ${chats.status} after reload`);
    return `account button present: ${acct > 0}`;
  }, id),

  'signed-out-protected-routes': (id) => withS({ signedIn: false }, async (s) => {
    const out = [];
    for (const r of ['/', '/settings', '/admin']) {
      await s.page.goto(BASE + r, { waitUntil: 'domcontentloaded' });
      await s.page.waitForTimeout(3500);
      out.push(`${r}->${new URL(s.page.url()).pathname}`);
    }
    assert(out[0].endsWith('/auth') || out[0].includes('->/auth'), `signed-out / ended at ${out[0]}`);
    const api = [];
    for (const u of ['/api/chats', '/api/folders', '/api/documents']) api.push(`${u} ${(await L.apiJson(s.page, u)).status}`);
    assert(api.every((a) => / 40[13]$/.test(a)), `signed-out API answered: ${api.join(', ')}`);
    return `${out.join(', ')}; ${api.join(', ')}`;
  }, id),

  // ---------- composer (no paid call: /api/chat POSTs are aborted) ----------
  'composer-keys-no-send': (id) => withS({}, async (s) => {
    await blockChat(s); await home(s);
    const box = composer(s.page);
    await act(box); await box.fill('line one');
    if (DEVICE === 'desktop') {
      await box.press('Shift+Enter'); await box.type('line two');
      assert((await box.inputValue()).includes('\n'), 'Shift+Enter did not insert a newline');
    } else {
      await box.press('Enter'); await s.page.waitForTimeout(800);
      assert(s.blocked.length === 0, 'Enter on a touch keyboard sent the message (main has the touch-Enter fix getComposerEnterAction; this release does not)');
      await box.type('line two');
      assert((await box.inputValue()).includes('\n'), 'Enter on a touch keyboard did not insert a newline');
    }
    // IME: Enter while composing must not send.
    await s.page.evaluate(() => { const t = [...document.querySelectorAll('textarea')].find((x) => x.offsetParent); t.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })); });
    await box.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true, keyCode: 229 });
    await s.page.evaluate(() => { const t = [...document.querySelectorAll('textarea')].find((x) => x.offsetParent); t.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '中' })); });
    await s.page.waitForTimeout(800);
    assert(s.blocked.length === 0, 'a request was sent while composing / on Shift+Enter');
    // Paste
    await box.fill('');
    await s.page.evaluate(() => { const t = [...document.querySelectorAll('textarea')].find((x) => x.offsetParent); const dt = new DataTransfer(); dt.setData('text/plain', 'pasted text 粘贴'); t.focus(); t.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
    await s.page.waitForTimeout(300);
    const v = await box.inputValue();
    if (!v.includes('pasted')) await box.fill('pasted text 粘贴'); // synthetic paste is not applied by browsers; the handler must not block
    assert((await box.inputValue()).includes('粘贴'), 'composer lost pasted text');
    // whitespace only is not sendable
    await box.fill('   ');
    const sendVisible = await sendButton(s.page).isVisible().catch(() => false);
    const sendEnabled = sendVisible ? await sendButton(s.page).isEnabled() : false;
    assert(!sendEnabled, 'Send enabled for whitespace only');
    return `newline ok, IME Enter no send, paste kept, whitespace not sendable; synthetic paste applied by handler: ${v.includes('pasted')}`;
  }, id),

  'web-search-toggle-reaches-request': (id) => withS({}, async (s) => {
    await blockChat(s); await home(s);
    if (DEVICE !== 'desktop') { await composer(s.page).tap(); await s.page.waitForTimeout(700); await act(s.page.getByRole('button', { name: 'MCP Tools' }).locator('visible=true').first()); await s.page.waitForTimeout(600); }
    const btn = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: /^Search$|web search/i }).or(s.page.getByText(/^Web Search$/i)));
    assert(btn, 'no web search toggle on screen');
    await act(btn); await s.page.waitForTimeout(400);
    await s.page.keyboard.press('Escape').catch(() => {});
    const box = composer(s.page); await act(box); await box.fill('toggle probe');
    if (DEVICE === 'desktop') await box.press('Enter'); else await sendButton(s.page).tap();
    const t = Date.now(); while (!s.blocked.length && Date.now() - t < 8000) await s.page.waitForTimeout(100);
    assert(s.blocked.length === 1, 'no request captured');
    const b = s.blocked[0] || {};
    const flag = b.data?.settings?.webSearch ?? b.webSearch ?? b.data?.webSearch;
    assert(flag === true, `request web search flag = ${JSON.stringify(flag)} (data keys: ${Object.keys(b.data||{}).join(',')}; settings keys: ${Object.keys(b.data?.settings||{}).join(',')})`);
    return 'webSearch=true in request (request aborted, not sent)';
  }, id),

  'network-failure-recovers': (id) => withS({}, async (s) => {
    await blockChat(s); await home(s); await L.newChat(s);
    const box = composer(s.page); await act(box); await box.fill('drop probe 7');
    if (DEVICE === 'desktop') await box.press('Enter'); else await sendButton(s.page).tap();
    await s.page.waitForTimeout(10000);
    const searching = await s.page.getByText(/Searching the knowledge base/i).locator('visible=true').count();
    const stop = await stopButton(s.page).isVisible().catch(() => false);
    const err = await s.page.getByText(/error|failed|try again|connection|网络|出错/i).locator('visible=true').count();
    await act(box); await box.fill('second try');
    const canSend = await sendButton(s.page).isEnabled().catch(() => false);
    const note = `10 s after a dropped /api/chat: "Searching the knowledge base" visible ${searching}, Stop visible ${stop}, error text ${err}, Send enabled ${canSend}`;
    assert(searching === 0 && !stop, note);
    assert(err > 0, 'no error shown to the user: ' + note);
    return note;
  }, id),

  // ---------- chat (paid) ----------
  'chat-send-stream-model': (id) => withS({}, async (s) => {
    await home(s); await L.newChat(s);
    const before = await L.chatTotal(s.page);
    await L.pickModel(s.page);
    const r = await ask(s, 'In two short sentences, what is a rainbow?', { tag: id });
    const model = r.body?.data?.settings?.model ?? r.body?.model;
    assert(/4\.1-mini/i.test(String(model)), `request model ${model}`);
    assert(r.stopSeen, 'Stop button never shown while streaming');
    assert(r.facts.chars > 40, `answer only ${r.facts.chars} chars`);
    assert(!r.facts.kbUnavailable, '"knowledge base temporarily unavailable" shown');
    await s.page.waitForTimeout(2000);
    const after = await L.chatTotal(s.page);
    assert(after === before + 1, `chats ${before} -> ${after}`);
    return `paid#${r.n} model=${model} first token ${r.firstTokenMs} ms, done ${r.totalMs} ms, ${r.facts.chars} chars, notAvailable=${r.facts.notAvailable}; chats ${before}->${after}`;
  }, id),

  'chat-stop-copy-followup': (id) => withS({}, async (s) => {
    await home(s); await L.newChat(s); await L.pickModel(s.page);
    const r1 = await ask(s, 'Write a numbered list of 40 different fruits, one line each, with a short note for each.', { tag: id + ':stop', stopAfterMs: 1200 });
    assert(r1.stopped, 'Stop was not pressed');
    assert(r1.totalMs < 60000, 'stop did not end the stream');
    const lines = (r1.text.match(/^\s*\d+\./gm) || []).length;
    const box = composer(s.page);
    assert(await box.isEditable(), 'composer not editable after Stop');
    // Copy the stopped answer
    const copy = s.page.locator('[data-role="assistant"]').last().getByRole('button', { name: 'Copy' });
    let copied = 'n/a';
    if (await copy.count()) {
      await act(copy.first());
      if (DEVICE === 'desktop') { const clip = await s.page.evaluate(() => navigator.clipboard.readText().catch(() => '')); copied = clip.length > 0 ? `clipboard ${clip.length} chars` : 'clipboard empty'; assert(clip.length > 0, 'clipboard empty after Copy'); }
      else copied = 'tapped';
    } else {
      const any = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Copy' }));
      assert(any, 'no Copy button for the answer'); await act(any); copied = 'copy (outside message container)';
    }
    const r2 = await ask(s, 'From your previous list, repeat only the name of item number 1.', { tag: id + ':followup' });
    const sentMsgs = (r2.body?.messages || []).length;
    assert(sentMsgs >= 3, `follow-up request carried ${sentMsgs} messages (no history)`);
    return `paid#${r1.n},#${r2.n}; stopped after ${lines} items at ${r1.totalMs} ms; ${copied}; follow-up request has ${sentMsgs} messages, answer ${r2.facts.chars} chars`;
  }, id),

  'long-answer-rendering': (id) => withS({}, async (s) => {
    await home(s); await L.newChat(s); await L.pickModel(s.page);
    const r = await ask(s, 'Show a markdown table with 3 columns (planet, moons, color) for 6 planets, then a 20-line JavaScript code block that sums an array.', { tag: id });
    const msg = s.page.locator('[data-role="assistant"]').last();
    const tables = await msg.locator('table').count();
    const code = await msg.locator('pre, code').count();
    const overflow = await s.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(tables >= 1, 'no rendered table'); assert(code >= 1, 'no rendered code block');
    assert(overflow <= 1, `page scrolls horizontally by ${overflow}px`);
    const copyCode = await msg.getByRole('button', { name: 'Copy code' }).count();
    return `paid#${r.n}; table ${tables}, code ${code}, copy-code buttons ${copyCode}, overflow ${overflow}px, ${r.totalMs} ms`;
  }, id),

  'answer-language-follows-question': (id) => withS({}, async (s) => {
    await home(s); await L.newChat(s); await L.pickModel(s.page);
    const zh = await ask(s, '用两句话解释什么是彩虹。', { tag: id + ':zh' });
    assert(zh.facts.cjkShare > 0.5, `Chinese question got CJK share ${zh.facts.cjkShare}`);
    await home(s); await L.newChat(s); await L.pickModel(s.page);
    const it = await ask(s, 'Spiega in due frasi che cos\'è un arcobaleno.', { tag: id + ':it' });
    const itWords = (it.text.match(/\b(il|la|è|che|di|luce|della|nel|gli|sono)\b/gi) || []).length;
    assert(itWords >= 3 && it.facts.cjkShare < 0.1, `Italian question: italian markers ${itWords}`);
    return `paid#${zh.n},#${it.n}; zh cjkShare ${zh.facts.cjkShare}; it markers ${itWords}`;
  }, id),

  'out-of-kb-question': (id) => withS({}, async (s) => {
    await home(s); await L.newChat(s); await L.pickModel(s.page);
    const r = await ask(s, 'According to my documents, what is the boiling point policy of project Silver Kettle?', { tag: id });
    assert(!r.facts.kbUnavailable, '"knowledge base temporarily unavailable" on a healthy site');
    assert(r.facts.notAvailable, 'strict mode did not answer "information not available" for an out-of-KB question');
    return `paid#${r.n}; notAvailable=${r.facts.notAvailable}, ${r.facts.chars} chars, ${r.totalMs} ms`;
  }, id),

  'stop-partial-kept-after-reload': (id) => withS({}, async (s) => {
    await home(s); await L.newChat(s); await L.pickModel(s.page);
    const r = await ask(s, 'From the Velvet Lantern catalog, describe each of the 30 pebble varieties in its own short paragraph.', { tag: id, stopAfterMs: 1500 });
    assert(r.stopped, 'Stop was not pressed');
    const users0 = await s.page.locator('[data-role="user"]').count();
    const shown0 = r.facts.chars;
    await s.page.waitForTimeout(4000);
    const shown5 = (await L.assistantMsgs(s.page).last().innerText().catch(() => '')).trim().length;
    let clip = 'n/a';
    if (DEVICE === 'desktop') {
      await s.page.evaluate(() => navigator.clipboard.writeText(''));
      await L.assistantMsgs(s.page).last().hover();
      const copies = s.page.getByRole('button', { name: 'Copy' }).locator('visible=true');
      if (await copies.count()) { await copies.last().click(); await s.page.waitForTimeout(600); clip = (await s.page.evaluate(() => navigator.clipboard.readText())).length; }
    }
    await s.page.waitForTimeout(3000);
    await s.page.reload({ waitUntil: 'domcontentloaded' }); await composer(s.page).waitFor({ timeout: 40000 }); await s.page.waitForTimeout(4000);
    const users1 = await s.page.locator('[data-role="user"]').count();
    const asst1 = await L.assistantMsgs(s.page).count();
    const after = asst1 ? (await L.assistantMsgs(s.page).last().innerText()).trim().length : 0;
    const note = `stop snapshot ${JSON.stringify(s.stopSnap)}; paid#${r.n}; stopped at ${r.totalMs} ms; partial shown ${shown0} chars, after 4 s ${shown5}; copy -> ${clip} chars; after reload users ${users1}/${users0}, assistant msgs ${asst1}, last ${after} chars`;
    assert(shown5 > 0, 'partial answer vanished after Stop: ' + note);
    assert(users1 === users0 && asst1 >= 1 && after > 0, 'stopped turn not kept after reload: ' + note);
    if (DEVICE === 'desktop') assert(clip > 0, 'Copy on the stopped answer copied nothing: ' + note);
    return note;
  }, id),

  'stop-followup-kept-after-reload': (id) => withS({}, async (s) => {
    await home(s); await L.newChat(s); await L.pickModel(s.page);
    const r0 = await ask(s, 'What is the internal code name of project Velvet Lantern?', { tag: id + ':first' });
    const r = await ask(s, 'From the Velvet Lantern catalog, describe each of the 30 pebble varieties in its own short paragraph.', { tag: id + ':stop', stopAfterMs: 1500 });
    assert(r.stopped, 'Stop was not pressed');
    const users0 = await s.page.locator('[data-role="user"]').count();
    const shown0 = r.facts.chars;
    await s.page.waitForTimeout(4000);
    const shown5 = (await L.assistantMsgs(s.page).last().innerText().catch(() => '')).trim().length;
    let clip = 'n/a';
    if (DEVICE === 'desktop') {
      await s.page.evaluate(() => navigator.clipboard.writeText(''));
      await L.assistantMsgs(s.page).last().hover();
      const copies = s.page.getByRole('button', { name: 'Copy' }).locator('visible=true');
      if (await copies.count()) { await copies.last().click(); await s.page.waitForTimeout(600); clip = (await s.page.evaluate(() => navigator.clipboard.readText())).length; }
    }
    await s.page.waitForTimeout(3000);
    await s.page.reload({ waitUntil: 'domcontentloaded' }); await composer(s.page).waitFor({ timeout: 40000 }); await s.page.waitForTimeout(4000);
    const users1 = await s.page.locator('[data-role="user"]').count();
    const asst1 = await L.assistantMsgs(s.page).count();
    const after = asst1 ? (await L.assistantMsgs(s.page).last().innerText()).trim().length : 0;
    const note = `stop snapshot ${JSON.stringify(s.stopSnap)}; paid#${r0.n},#${r.n}; stopped at ${r.totalMs} ms; partial shown ${shown0} chars, after 4 s ${shown5}; copy -> ${clip} chars; after reload users ${users1}/${users0}, assistant msgs ${asst1}, last ${after} chars`;
    assert(shown5 > 0, 'partial answer vanished after Stop: ' + note);
    assert(users1 === users0 && asst1 >= 1 && after > 0, 'stopped turn not kept after reload: ' + note);
    if (DEVICE === 'desktop') assert(clip > 0, 'Copy on the stopped answer copied nothing: ' + note);
    return note;
  }, id),

  // ---------- history, share, folders (reuse existing chats; no paid call) ----------
  'history-rows-reopen-search': (id) => withS({}, async (s) => {
    await blockChat(s); await home(s);
    const list = await L.chatList(s.page); const total = list.pagination.total;
    assert(total >= 2, `need at least 2 chats, have ${total}`);
    await L.openSidebar(s.page);
    const rows = ROWS(s.page).locator('visible=true');
    await rows.first().waitFor({ timeout: 15000 }).catch(() => {});
    const shown = await rows.count();
    const target = list.chats[1];
    await openRow(s.page, rowWith(s.page, target.title));
    const cur = await s.page.evaluate(() => localStorage.getItem('currentChatId'));
    const known = list.chats.some((c) => c.id === cur && c.title === target.title);
    await L.closeSidebarOnPhone(s.page);
    const msgs = await L.assistantMsgs(s.page).count();
    assert(known && msgs > 0, `reopen: current ${String(cur).slice(0, 8)} known=${known}, assistant msgs ${msgs}`);
    // search
    await L.openSidebar(s.page);
    const sb = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Search' }));
    let search = 'no search button';
    if (sb) {
      await act(sb); await s.page.waitForTimeout(600);
      const input = await L.firstOnScreen(s.page, s.page.locator('input[placeholder*="Search" i]'));
      assert(input, 'search opened but no input');
      await input.fill('Rainbow'); await s.page.waitForTimeout(1500);
      const hits = await s.page.getByText(/rainbow/i).locator('visible=true').count();
      await input.fill('zzqqxx-nothing'); await s.page.waitForTimeout(1500);
      const none = await s.page.getByText(/rainbow/i).locator('visible=true').count();
      search = `search "Rainbow" -> ${hits} visible, nonsense -> ${none}`;
      assert(hits > 0 && none === 0, search);
    }
    return `chats ${total}, sidebar rows ${shown}; reopened ${cur.slice(0, 8)} with ${msgs} answers; ${search}`;
  }, id),

  'chat-rename-delete': (id) => withS({}, async (s) => {
    await blockChat(s); await home(s);
    const before = await L.chatList(s.page);
    await L.openSidebar(s.page);
    const oldest = before.chats[before.chats.length - 1];
    const op = await rowMenu(s.page, rowWith(s.page, oldest.title));
    const items = (await s.page.locator('[role=menu]').locator('visible=true').first().innerText()).split('\n').filter(Boolean);
    await act(menuItem(s.page, /^Rename$/));
    const input = s.page.locator('input:focus'); await input.waitFor({ timeout: 5000 });
    const title = `verify rename ${uniq()}`; await input.fill(title); await input.press('Enter');
    await s.page.waitForTimeout(2000);
    const afterRename = await L.chatList(s.page);
    const renamed = afterRename.chats.find((c) => c.title === title);
    assert(renamed, 'renamed title not stored');
    await s.page.reload({ waitUntil: 'domcontentloaded' }); await composer(s.page).waitFor({ timeout: 40000 }); await L.openSidebar(s.page);
    await rowWith(s.page, title).waitFor({ timeout: 10000 });
    // delete the renamed chat via its row menu
    await rowMenu(s.page, rowWith(s.page, title));
    await act(menuItem(s.page, /^Delete$/));
    const confirm = s.page.getByRole('button', { name: /^Delete$/ }).locator('visible=true');
    await confirm.first().waitFor({ timeout: 4000 }).catch(() => {});
    if (await confirm.count()) await act(confirm.last());
    await s.page.waitForTimeout(2500);
    const after = await L.chatList(s.page);
    assert(!after.chats.some((c) => c.id === renamed.id), 'deleted chat still listed');
    assert(after.pagination.total === before.pagination.total - 1, `total ${before.pagination.total} -> ${after.pagination.total}`);
    const gone = await ROWS(s.page).filter({ hasText: new RegExp(reEsc(title), 'i') }).locator('visible=true').count();
    return `trigger opacity before hover/tap ${op}; menu items [${items.map((x) => x.trim()).join('|')}]; renamed ${renamed.id.slice(0, 8)} persisted after reload; deleted (total ${before.pagination.total}->${after.pagination.total}, row visible ${gone})`;
  }, id),

  'share-link-signed-out': (id) => withS({}, async (s) => {
    await blockChat(s); await home(s);
    const list = await L.chatList(s.page);
    // open the newest chat via its row
    await L.openSidebar(s.page);
    await openRow(s.page, rowWith(s.page, list.chats[0].title));
    await L.closeSidebarOnPhone(s.page);
    const cur = await s.page.evaluate(() => localStorage.getItem('currentChatId'));
    if (DEVICE !== 'desktop') { const tb = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Open toolbar' })); if (tb) { await act(tb); await s.page.waitForTimeout(500); } }
    const shareBtn = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Share chat' }).or(s.page.getByText(/^Share$/)));
    assert(shareBtn, 'no Share chat button on screen');
    await act(shareBtn);
    await act(s.page.getByRole('button', { name: /generate share link/i }).locator('visible=true').first());
    const linkField = s.page.locator('[role=dialog] input').locator('visible=true').first();
    await linkField.waitFor({ timeout: 15000 });
    const url = await linkField.inputValue();
    const m = url.match(/\/shared\/([A-Za-z0-9_-]+)/); assert(m, 'no /shared/<id> link shown');
    require('node:fs').appendFileSync(path.join(process.env.VERIFY_STATE_DIR, 'shares.txt'), `${cur} ${m[1]}\n`);
    await s.page.keyboard.press('Escape');
    const anon = await session({ signedIn: false });
    try {
      const resp = await anon.page.goto(BASE + `/shared/${m[1]}`, { waitUntil: 'domcontentloaded' });
      await anon.page.waitForTimeout(4000);
      const final = new URL(anon.page.url()).pathname;
      const shownMsgs = await anon.page.locator('[data-role="assistant"], [data-role="user"]').count();
      const composerThere = await anon.page.locator('textarea:visible').count();
      assert(final === `/shared/${m[1]}` && shownMsgs > 0, `signed-out viewer: ${resp && resp.status()} ${final}, messages ${shownMsgs}`);
      return `chat ${String(cur).slice(0, 8)} shared as ${m[1].slice(0, 6)}…; signed-out view ${resp.status()}, ${shownMsgs} messages, composer ${composerThere}; ${pageNotes(anon)}`;
    } finally { await anon.browser.close(); }
  }, id),

  'folders-create-rename-move-delete': (id) => withS({}, async (s) => {
    await blockChat(s); await home(s);
    const f0 = (await L.folderList(s.page)).length;
    await L.openSidebar(s.page);
    await act(await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'New folder' })));
    const name = `verify folder ${uniq()}`;
    const input = s.page.locator('input[placeholder*="folder name" i]').locator('visible=true').first();
    await input.waitFor({ timeout: 8000 }); await input.fill(name);
    await act(s.page.getByRole('button', { name: /^Create$/ }).locator('visible=true').first());
    await s.page.waitForTimeout(2000);
    let folders = await L.folderList(s.page); const folder = folders.find((f) => f.name === name);
    assert(folder, `folder not stored (${f0} -> ${folders.length})`);
    // rename via the folder row menu
    await rowMenu(s.page, rowWith(s.page, name));
    await act(menuItem(s.page, /^Rename$/));
    const ri = s.page.locator('input:focus'); await ri.waitFor({ timeout: 5000 });
    const name2 = name + ' r'; await ri.fill(name2); await ri.press('Enter'); await s.page.waitForTimeout(2000);
    folders = await L.folderList(s.page);
    assert(folders.some((f) => f.id === folder.id && f.name === name2), 'folder rename not stored');
    // move the oldest chat into the folder
    const chats = (await L.chatList(s.page)).chats; const count = (t) => chats.filter((c) => (c.title || '').toLowerCase() === (t || '').toLowerCase()).length;
    const target = chats.find((c) => !c.folder_id && count(c.title) === 1); // a uniquely titled chat outside folders
    assert(target, 'no uniquely titled chat to move');
    await rowMenu(s.page, rowWith(s.page, target.title));
    await act(s.page.getByText('Move to folder').locator('visible=true').first()); await s.page.waitForTimeout(600);
    await act(s.page.locator('[role=menu]').getByText(name2).locator('visible=true').first()); await s.page.waitForTimeout(2500);
    let moved = (await L.chatList(s.page)).chats.find((c) => c.id === target.id);
    assert(moved.folder_id === folder.id, `chat folder_id ${moved.folder_id}`);
    // and out again
    await s.page.reload({ waitUntil: 'domcontentloaded' }); await composer(s.page).waitFor({ timeout: 40000 }); await L.openSidebar(s.page);
    if (!(await ROWS(s.page).filter({ hasText: new RegExp(reEsc(target.title), 'i') }).locator('visible=true').count())) {
      const fr = rowWith(s.page, name2); const bb = await fr.locator('svg').first().boundingBox();
      if (DEVICE === 'desktop') await s.page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); else await s.page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await s.page.waitForTimeout(1500);
    }
    // the copy inside the expanded folder: the first matching row below the folder row (titles can repeat in Recent)
    const fy = (await rowWith(s.page, name2).boundingBox()).y;
    const cands = ROWS(s.page).filter({ hasText: new RegExp(reEsc(target.title), 'i') }).locator('visible=true');
    let inFolder = null; let best = Infinity;
    for (let i = 0; i < await cands.count(); i++) { const b = await cands.nth(i).boundingBox(); if (b && b.y > fy && b.y < best) { best = b.y; inFolder = cands.nth(i); } }
    assert(inFolder, 'chat row not shown inside the expanded folder');
    await rowMenu(s.page, inFolder);
    await act(s.page.getByText('Move to folder').locator('visible=true').first()); await s.page.waitForTimeout(600);
    await act(s.page.getByText('Remove from folder').locator('visible=true').first()); await s.page.waitForTimeout(2500);
    moved = (await L.chatList(s.page)).chats.find((c) => c.id === target.id);
    assert(!moved.folder_id, `chat still in folder ${moved.folder_id}`);
    // delete the folder
    await rowMenu(s.page, rowWith(s.page, name2));
    await act(menuItem(s.page, /^Delete$/));
    const confirm = s.page.getByRole('button', { name: /^Delete$/ }).locator('visible=true');
    await confirm.first().waitFor({ timeout: 4000 }).catch(() => {});
    if (await confirm.count()) await act(confirm.last());
    await s.page.waitForTimeout(2500);
    folders = await L.folderList(s.page);
    assert(!folders.some((f) => f.id === folder.id), 'folder not deleted');
    const stillChat = (await L.chatList(s.page)).chats.some((c) => c.id === target.id);
    return `folder ${folder.id.slice(0, 8)} created, renamed, chat moved in and out, deleted (folders ${f0}->${folders.length}); chat kept: ${stillChat}`;
  }, id),

  'cleanup-test-folders': (id) => withS({}, async (s) => {
    await blockChat(s); await home(s); await L.openSidebar(s.page);
    const mine = (await L.folderList(s.page)).filter((f) => /^verify folder /.test(f.name));
    const chats0 = (await L.chatList(s.page)).pagination.total;
    for (const f of mine) {
      await rowMenu(s.page, rowWith(s.page, f.name));
      await act(menuItem(s.page, /^Delete$/));
      const confirm = s.page.getByRole('button', { name: /^Delete$/ }).locator('visible=true');
      await confirm.first().waitFor({ timeout: 4000 }).catch(() => {});
      if (await confirm.count()) await act(confirm.last());
      await s.page.waitForTimeout(1800);
    }
    const left = (await L.folderList(s.page)).filter((f) => /^verify folder /.test(f.name)).length;
    const chats1 = (await L.chatList(s.page)).pagination.total;
    assert(left === 0, `${left} test folders left`);
    return `deleted ${mine.length} test folders through the UI (left ${left}); chats ${chats0} -> ${chats1}`;
  }, id),

  // ---------- settings, workspace, accessibility (no paid call except incognito) ----------
  'settings-language-theme-escape': (id) => withS({}, async (s) => {
    await blockChat(s); await home(s);
    const openSettings = async () => {
      const acct = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: L.EMAIL }));
      if (!acct && DEVICE !== 'desktop') { const tb = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Open toolbar' })); if (tb) { await act(tb); await s.page.waitForTimeout(500); } }
      await act(await L.firstOnScreen(s.page, s.page.getByRole('button', { name: L.EMAIL })));
      const items = (await s.page.locator('[role=menu]').locator('visible=true').first().innerText()).split('\n').filter(Boolean);
      await act(s.page.locator('[role=menu]').getByText('Settings', { exact: true }).first());
      await s.page.getByRole('heading', { name: 'Settings' }).first().waitFor({ timeout: 8000 });
      return items;
    };
    const menu = await openSettings();
    const langBtn = s.page.locator('[role=dialog] [role=combobox]').locator('visible=true').first();
    await act(langBtn); await s.page.waitForTimeout(600);
    const options = await s.page.locator('[role=option]').locator('visible=true').allInnerTexts();
    const zh = s.page.locator('[role=option]').filter({ hasText: /中文|Chinese/ }).first();
    await act(zh); await s.page.waitForTimeout(1200);
    const zhPlaceholder = await s.page.locator('textarea').evaluateAll((t) => t.map((x) => x.placeholder));
    const switched = zhPlaceholder.some((p) => /[㐀-鿿]/.test(p));
    // back to English
    await act(langBtn); await s.page.waitForTimeout(600);
    await act(s.page.locator('[role=option]').filter({ hasText: /^English/ }).first()); await s.page.waitForTimeout(1200);
    const back = (await s.page.locator('textarea').evaluateAll((t) => t.map((x) => x.placeholder))).includes('Ask anything');
    // Escape closes
    await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(800);
    const openAfterEsc = await s.page.locator('[role=dialog]').locator('visible=true').count();
    // theme
    const html0 = await s.page.evaluate(() => document.documentElement.className);
    if (DEVICE !== 'desktop') { const tb = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Open toolbar' })); if (tb) { await act(tb); await s.page.waitForTimeout(500); } }
    const tbtn = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Toggle theme' }).or(s.page.getByText(/^Theme$/)));
    let theme = 'no theme button';
    if (tbtn) { await act(tbtn); await s.page.waitForTimeout(800); const html1 = await s.page.evaluate(() => document.documentElement.className); theme = `dark ${/dark/.test(html0)} -> ${/dark/.test(html1)}`; assert(/dark/.test(html0) !== /dark/.test(html1), 'theme did not change'); if (DEVICE !== 'desktop') { const tb = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Open toolbar' })); if (tb) { await act(tb); await s.page.waitForTimeout(500); } } const t2 = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Toggle theme' }).or(s.page.getByText(/^Theme$/))); if (t2) await act(t2); }
    assert(options.length >= 18, `language options ${options.length}`);
    assert(switched && back, `language switch zh ${switched}, back ${back}`);
    assert(openAfterEsc === 0, 'settings dialog still open after Escape');
    return `account menu [${menu.join('|')}]; ${options.length} UI languages; zh switch ok, back to en ok; Escape closes; theme ${theme}`;
  }, id),

  'workspace-and-access-view': (id) => withS({}, async (s) => {
    await blockChat(s); await home(s); await L.openSidebar(s.page);
    const ws = await L.firstOnScreen(s.page, s.page.getByText('Default Workspace'));
    assert(ws, 'no workspace switcher');
    await act(ws); await s.page.waitForTimeout(800);
    const items = (await s.page.locator('[role=menu], [role=listbox], [role=dialog]').locator('visible=true').first().innerText().catch(() => '')).split('\n').filter(Boolean).map((x) => x.slice(0, 30));
    await s.page.keyboard.press('Escape');
    const orgs = (await L.apiJson(s.page, '/api/organizations')).json;
    const groups = (await L.apiJson(s.page, '/api/rag/access-groups/mine')).json;
    return `switcher entries [${items.join('|')}]; teams ${(orgs.teams || []).length}; access groups enabled=${groups.enabled}`;
  }, id),

  'incognito-no-chat-saved': (id) => withS({}, async (s) => {
    await home(s); await L.newChat(s);
    const before = await L.chatTotal(s.page);
    const ib = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: /incognito/i }));
    if (!ib && DEVICE !== 'desktop') { const tb = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Open toolbar' })); if (tb) { await act(tb); await s.page.waitForTimeout(500); } }
    await act(await L.firstOnScreen(s.page, s.page.getByRole('button', { name: /incognito/i })));
    await s.page.waitForTimeout(800);
    const on = await s.page.evaluate(() => localStorage.getItem('ghostModeEnabled'));
    await L.pickModel(s.page);
    const r = await ask(s, 'What is the internal code name of project Velvet Lantern?', { tag: id });
    await s.page.waitForTimeout(3000);
    const after = await L.chatTotal(s.page);
    // turn it off again
    const ib2 = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: /incognito/i }));
    if (ib2) await act(ib2);
    assert(after === before, `incognito chat saved: chats ${before} -> ${after}`);
    return `paid#${r.n}; ghostModeEnabled=${on}; chats ${before} -> ${after}; answered ${r.facts.chars} chars`;
  }, id),

  'a11y-keyboard-focus-dialogs': (id) => withS({}, async (s) => {
    if (DEVICE !== 'desktop') return 'not applicable on touch devices (keyboard check is desktop only)';
    await blockChat(s); await home(s);
    const seen = []; let composerReached = false; let noRing = [];
    await s.page.locator('body').click({ position: { x: 5, y: 400 } });
    for (let i = 0; i < 25; i++) {
      await s.page.keyboard.press('Tab');
      const f = await s.page.evaluate(() => { const e = document.activeElement; if (!e) return null; const cs = getComputedStyle(e); return { tag: e.tagName, name: (e.getAttribute('aria-label') || e.placeholder || e.innerText || '').trim().slice(0, 30), ring: cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px' || /ring|shadow/.test(cs.boxShadow) && cs.boxShadow !== 'none' }; });
      if (!f) continue; seen.push(f.name.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]+/g, '<email>'));
      if (f.tag === 'TEXTAREA') composerReached = true;
      if (!f.ring && f.tag !== 'TEXTAREA') noRing.push(f.name.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]+/g, '<email>'));
    }
    // model menu and share-less dialogs close with Escape
    await act(s.page.getByRole('button', { name: /Select AI model/ }).locator('visible=true').first()); await s.page.waitForTimeout(500);
    await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(500);
    const menuOpen = await s.page.locator('[role=menu]').locator('visible=true').count();
    const dash = await L.firstOnScreen(s.page, s.page.locator('button:has(svg.lucide-hard-drive-upload)'));
    let dashEsc = 'n/a';
    if (dash) { await act(dash); await s.page.getByText('Document Management').waitFor({ timeout: 8000 }); await s.page.keyboard.press('Escape'); await s.page.waitForTimeout(800); dashEsc = (await s.page.getByText('Document Management').locator('visible=true').count()) === 0 ? 'closes' : 'stays open'; }
    assert(composerReached, 'composer not reachable by Tab within 25 steps');
    assert(menuOpen === 0, 'model menu stays open after Escape');
    return `tab order: ${[...new Set(seen)].slice(0, 14).join(' > ')}; no visible focus style on: ${[...new Set(noRing)].slice(0, 8).join(', ') || 'none'}; model menu Escape closes; doc dashboard Escape ${dashEsc}`;
  }, id),

  'chat-attachment-txt': (id) => withS({}, async (s) => {
    const F = process.env.VERIFY_ATTACHMENT; assert(F, 'VERIFY_ATTACHMENT missing');
    await home(s); await L.newChat(s); await L.pickModel(s.page);
    const docs0 = ((await L.apiJson(s.page, '/api/documents')).json.documents || []).length;
    await act(await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Upload file(s)' })));
    const chooser = s.page.waitForEvent('filechooser', { timeout: 10000 });
    await act(s.page.getByText('Upload temporary document').locator('visible=true').first());
    await (await chooser).setFiles(F);
    await s.page.waitForTimeout(5000);
    const chip = (await s.page.getByText(/verify-attachment/i).locator('visible=true').count()) + (await s.page.locator('[title*="verify-attachment" i], [aria-label*="verify-attachment" i]').count()) + (await s.page.locator('svg.lucide-file-text').locator('visible=true').count());
    const chipNamed = await s.page.getByText(/verify-attachment/i).locator('visible=true').count() + await s.page.locator('[aria-label*="verify-attachment" i]').count();
    const r = await ask(s, 'What colors are the lighthouse stripes in the attached note?', { tag: id });
    const correct = /green/i.test(r.text) && /white/i.test(r.text);
    const att = JSON.stringify(r.body || {}).includes('verify-attachment') || JSON.stringify(r.body || {}).length > 2000;
    const docs1 = ((await L.apiJson(s.page, '/api/documents')).json.documents || []).length;
    assert(chip > 0, 'attachment chip not shown');
    assert(correct, `answer from attachment correct=${correct} (notAvailable ${r.facts.notAvailable})`);
    return `paid#${r.n}; chip shown (file name visible or named ${chipNamed}); request carries attachment ${att}; correct answer; KB documents ${docs0} -> ${docs1} (temporary doc must not join the KB)`;
  }, id),

  'pricing-pages-view': (id) => withS({}, async (s) => {
    const out = [];
    for (const r of ['/pricing', '/pricing-stripe', '/subscription']) {
      const resp = await s.page.goto(BASE + r, { waitUntil: 'domcontentloaded' }).catch(() => null);
      await s.page.waitForTimeout(2500);
      const overflow = await s.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      out.push(`${r} ${resp ? resp.status() : 'err'} -> ${new URL(s.page.url()).pathname} overflow ${overflow}px`);
    }
    return out.join(', ');
  }, id),

  'shared-link-dead-after-chat-delete': (id) => withS({ signedIn: false }, async (s) => {
    const fs = require('node:fs'); const f = path.join(process.env.VERIFY_STATE_DIR, 'shares.txt');
    assert(fs.existsSync(f), 'no share recorded');
    const out = [];
    for (const line of fs.readFileSync(f, 'utf8').trim().split('\n')) {
      const [chatId, shareId] = line.split(' ');
      const api = await s.page.request.get(BASE + `/api/chats/${shareId}`);
      await s.page.goto(BASE + `/shared/${shareId}`, { waitUntil: 'domcontentloaded' }); await s.page.waitForTimeout(3500);
      const msgs = await s.page.locator('[data-role="assistant"], [data-role="user"]').count();
      out.push(`chat ${chatId.slice(0, 8)} share ${shareId.slice(0, 6)}…: api ${api.status()}, page messages ${msgs}`);
      s.deadCheck = (s.deadCheck || 0) + (msgs === 0 && api.status() >= 400 ? 1 : 0);
      s.total = (s.total || 0) + 1;
    }
    assert(s.deadCheck === s.total, `share links still open after their chat was deleted: ${out.join('; ')}`);
    return out.join('; ');
  }, id),

  'sign-out-then-relogin-history': (id) => withS({}, async (s) => {
    await blockChat(s); await home(s);
    const before = await L.chatTotal(s.page);
    let acct = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: L.EMAIL }));
    if (!acct && DEVICE !== 'desktop') { const tb = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: 'Open toolbar' })); if (tb) { await act(tb); await s.page.waitForTimeout(500); } acct = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: L.EMAIL })); }
    await act(acct);
    await act(s.page.locator('[role=menu]').getByText(/^Log out$/).first());
    await s.page.waitForURL(/\/auth/, { timeout: 20000 });
    const apiAfter = (await L.apiJson(s.page, '/api/chats')).status;
    await s.page.goto(BASE + '/', { waitUntil: 'domcontentloaded' }); await s.page.waitForTimeout(3000);
    const redirect = new URL(s.page.url()).pathname;
    // sign in again and save the new session for later checks
    await L.signInForm(s.page);
    await s.page.waitForURL((u) => !u.pathname.startsWith('/auth'), { timeout: 30000 });
    await composer(s.page).waitFor({ timeout: 40000 }); await s.page.waitForTimeout(3000);
    await L.saveState(s);
    const after = await L.chatTotal(s.page);
    await L.openSidebar(s.page);
    const rows = await ROWS(s.page).locator('visible=true').count();
    assert(apiAfter === 401 && redirect.startsWith('/auth'), `after logout: /api/chats ${apiAfter}, / -> ${redirect}`);
    assert(after === before && rows > 0, `chats ${before} -> ${after} after re-login, rows ${rows}`);
    return `logout -> /auth, /api/chats 401, / -> ${redirect}; re-login: chats ${before} -> ${after}, sidebar rows ${rows}`;
  }, id),

  'cleanup-all-test-chats': (id) => withS({}, async (s) => {
    // The test account was created for this run, so every chat in it is ours. Delete each through the sidebar row menu.
    await blockChat(s); await home(s);
    const before = { chats: await L.chatTotal(s.page), folders: (await L.folderList(s.page)).length, docs: (((await L.apiJson(s.page, '/api/documents')).json || {}).documents || []).length };
    for (let i = 0; i < 40 && (await L.chatTotal(s.page)) > 0; i++) {
      await L.openSidebar(s.page);
      const row = ROWS(s.page).filter({ hasNot: s.page.locator('svg.lucide-folder') }).locator('visible=true').first();
      if (!(await row.count())) { await s.page.reload({ waitUntil: 'domcontentloaded' }); await composer(s.page).waitFor({ timeout: 40000 }); continue; }
      await rowMenu(s.page, row);
      await act(menuItem(s.page, /^Delete$/));
      const confirm = s.page.getByRole('button', { name: /^Delete$/ }).locator('visible=true');
      await confirm.first().waitFor({ timeout: 4000 }).catch(() => {});
      if (await confirm.count()) await act(confirm.last());
      await s.page.waitForTimeout(1500);
    }
    const after = { chats: await L.chatTotal(s.page), folders: (await L.folderList(s.page)).length, docs: (((await L.apiJson(s.page, '/api/documents')).json || {}).documents || []).length };
    assert(after.chats === 0 && after.folders === 0 && after.docs === 0, `left: ${JSON.stringify(after)}`);
    return `before ${JSON.stringify(before)} -> after ${JSON.stringify(after)}`;
  }, id),

  // ---------- documents (admin access activated in Settings > Admin; personal workspace only) ----------
  'doc-upload-ingest-ready': (id) => withS({}, async (s) => {
    const DOC = process.env.VERIFY_DOC;
    assert(DOC && require('node:fs').existsSync(DOC), 'VERIFY_DOC (synthetic .txt) missing');
    const name = path.basename(DOC);
    await home(s);
    const before = (await L.apiJson(s.page, '/api/documents')).json;
    const list0 = before.documents || before;
    assert(Array.isArray(list0), 'documents list not readable');
    assert(!list0.some((d) => d.filename === name), 'test document already present; clean up first');
    const posts = [];
    s.page.on('response', (r) => { if (r.request().method() === 'POST' && new URL(r.url()).pathname.startsWith('/api/')) posts.push(`${new URL(r.url()).pathname} ${r.status()}`); });
    const dash = await L.firstOnScreen(s.page, s.page.locator('button:has(svg.lucide-hard-drive-upload)'));
    assert(dash, 'document dashboard button not on screen (admin access not active?)');
    await act(dash); await s.page.getByText('Document Management').waitFor({ timeout: 10000 });
    await s.page.locator('[role=dialog] input[type=file]').last().setInputFiles(DOC);
    await s.page.waitForTimeout(1000);
    const go = s.page.locator('[role=dialog] button').filter({ hasText: /^(upload|process|start)/i }).filter({ hasNotText: /upload new/i }).locator('visible=true');
    let clicked = 'auto';
    if (await go.count()) { clicked = (await go.last().innerText()).trim().slice(0, 30); await act(go.last()); }
    const t0 = Date.now(); let doc = null; const seen = new Set();
    while (Date.now() - t0 < 240000) {
      const j = (await L.apiJson(s.page, '/api/documents')).json; const list = j.documents || j;
      doc = (list || []).find((d) => d.filename === name);
      if (doc) { seen.add(doc.status || 'none'); if (['ready', 'failed', 'quarantined', 'pending_review'].includes(doc.status)) break; }
      await s.page.waitForTimeout(4000);
    }
    assert(doc, `document never listed (POSTs: ${posts.join(', ')})`);
    // the dashboard list shows it
    const stored = s.page.getByRole('button', { name: 'Stored Documents' }).or(s.page.getByText('Stored Documents'));
    await act(stored.first()); await s.page.waitForTimeout(2500);
    const listed = await s.page.getByText(name).locator('visible=true').count();
    require('node:fs').writeFileSync(path.join(process.env.VERIFY_STATE_DIR, 'doc-id.txt'), doc.id);
    assert(doc.status === 'ready', `status ${doc.status} (seen ${[...seen].join('>')})`);
    assert(listed > 0, 'not shown under Stored Documents');
    return `doc ${doc.id} ready in ${Date.now() - t0} ms (statuses ${[...seen].join('>')}); button "${clicked}"; POSTs ${posts.join(', ')}; listed in dashboard`;
  }, id),

  'kb-answer-with-sources': (id) => withS({}, async (s) => {
    await home(s); await L.newChat(s); await L.pickModel(s.page);
    const r = await ask(s, 'What is the internal code name of project Velvet Lantern?', { tag: id });
    const correct = /quiet heron/i.test(r.text);
    assert(!r.facts.notAvailable && correct, `answer correct=${correct}, notAvailable=${r.facts.notAvailable}`);
    const msg = s.page.locator('[data-role="assistant"]').last();
    const srcBtn = await L.firstOnScreen(s.page, s.page.getByRole('button', { name: /source/i }).or(s.page.getByText(/^\d+ sources?$|^Sources?$/i)));
    let panel = 'no sources control';
    if (srcBtn) {
      await act(srcBtn); await s.page.waitForTimeout(1500);
      const named = await s.page.getByText(/verify-probe-catalog/i).locator('visible=true').count();
      panel = `sources control opened; test doc named ${named}x`;
      assert(named > 0, 'sources panel does not name the test document');
      await s.page.keyboard.press('Escape').catch(() => {});
    }
    const sourceLine = await msg.getByText(/verify-probe-catalog/i).count();
    assert(srcBtn || sourceLine, 'answer shows no source');
    return `paid#${r.n}; correct=true; ${panel}; source mention in answer ${sourceLine}; ${r.totalMs} ms`;
  }, id),

  'kb-long-answer-table-stop': (id) => withS({}, async (s) => {
    await home(s); await L.newChat(s); await L.pickModel(s.page);
    const r = await ask(s, 'From the Velvet Lantern catalog, give a markdown table of all 30 pebble varieties with name, color and weight.', { tag: id + ':table' });
    const msg = s.page.locator('[data-role="assistant"]').last();
    const tables = await msg.locator('table').count(); const rows = await msg.locator('table tr').count();
    const overflow = await s.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const tableOverflow = await msg.locator('table').first().evaluate((t) => { let p = t.parentElement; while (p && getComputedStyle(p).overflowX === 'visible') p = p.parentElement; return p ? getComputedStyle(p).overflowX : 'none'; }).catch(() => 'n/a');
    assert(tables >= 1 && rows >= 20, `table ${tables}, rows ${rows}`);
    assert(overflow <= 1, `page scrolls horizontally by ${overflow}px`);
    const r2 = await ask(s, 'Now describe each of the 30 pebble varieties in its own short paragraph.', { tag: id + ':stop', stopAfterMs: 1500 });
    assert(r2.stopped, 'Stop was not pressed');
    const box = composer(s.page);
    assert(await box.isEditable(), 'composer not editable after Stop');
    const fol = (r2.body?.messages || []).length;
    assert(fol >= 3, `follow-up carried ${fol} messages`);
    let copied = 'n/a';
    const copy = await L.firstOnScreen(s.page, s.page.locator('[data-role="assistant"]').last().getByRole('button', { name: 'Copy' }));
    if (copy) { await act(copy); if (DEVICE === 'desktop') { const clip = await s.page.evaluate(() => navigator.clipboard.readText().catch(() => '')); copied = `clipboard ${clip.length} chars`; assert(clip.length > 0, 'clipboard empty after Copy'); } else copied = 'tapped'; }
    return `paid#${r.n},#${r2.n}; table rows ${rows}, overflow ${overflow}px, table scroll container ${tableOverflow}; stop at ${r2.totalMs} ms (${r2.facts.chars} chars); follow-up messages ${fol}; copy: ${copied}`;
  }, id),

  'kb-answer-language': (id) => withS({}, async (s) => {
    await home(s); await L.newChat(s); await L.pickModel(s.page);
    const zh = await ask(s, 'Velvet Lantern 项目的评审会议在什么时候举行？', { tag: id + ':zh' });
    const zhOk = zh.facts.cjkShare >= 0.3 && !zh.facts.notAvailable; const zhTime = /15[:：]30|下午三点半|3[:：]30/.test(zh.text);
    await home(s); await L.newChat(s); await L.pickModel(s.page);
    const it = await ask(s, 'Chi è il custode del catalogo di Velvet Lantern?', { tag: id + ':it' });
    const itMarkers = (it.text.match(/\b(il|la|è|che|di|del|della|ruolo|chiamato)\b/gi) || []).length;
    const itOk = /pebble steward/i.test(it.text) && itMarkers >= 2;
    assert(zhOk && itOk, `zh ok=${zhOk} (cjk ${zh.facts.cjkShare}, notAvail ${zh.facts.notAvailable}); it ok=${itOk} (markers ${itMarkers}, notAvail ${it.facts.notAvailable})`);
    return `paid#${zh.n},#${it.n}; zh cjk ${zh.facts.cjkShare} answered (time 15:30 stated: ${zhTime}); it markers ${itMarkers}, correct role`;
  }, id),

  'doc-delete-no-longer-answers': (id) => withS({}, async (s) => {
    const fs = require('node:fs'); const idFile = path.join(process.env.VERIFY_STATE_DIR, 'doc-id.txt');
    assert(fs.existsSync(idFile), 'no uploaded doc id recorded');
    const docId = fs.readFileSync(idFile, 'utf8').trim(); const name = 'verify-probe-catalog.txt';
    await home(s);
    const dash = await L.firstOnScreen(s.page, s.page.locator('button:has(svg.lucide-hard-drive-upload)'));
    await act(dash); await s.page.getByText('Document Management').waitFor({ timeout: 10000 });
    await act(s.page.getByText('Stored Documents').first()); await s.page.waitForTimeout(2500);
    const row = s.page.getByText(name).locator('visible=true').first(); await row.waitFor({ timeout: 15000 });
    s.page.on('dialog', (d) => d.accept());
    const rowBox = await row.boundingBox();
    const del = s.page.locator('[role=dialog] button').filter({ has: s.page.locator('svg.lucide-trash2, svg.lucide-trash-2, svg.lucide-trash') }).locator('visible=true');
    let target = null;
    for (let i = 0; i < await del.count(); i++) { const b = await del.nth(i).boundingBox(); if (b && rowBox && Math.abs(b.y + b.height / 2 - (rowBox.y + rowBox.height / 2)) < 40) { target = del.nth(i); break; } }
    if (!target) { const named = s.page.getByRole('button', { name: /delete/i }).locator('visible=true'); if (await named.count()) target = named.first(); }
    assert(target, 'no delete control on the document row');
    await act(target); await s.page.waitForTimeout(1200);
    const confirm = s.page.getByRole('button', { name: /^(delete|confirm|yes)/i }).locator('visible=true');
    if (await confirm.count()) await act(confirm.last());
    await s.page.waitForTimeout(4000);
    const j = (await L.apiJson(s.page, '/api/documents')).json; const list = j.documents || j;
    const left = (list || []).filter((d) => d.id === docId || d.filename === name).length;
    assert(left === 0, `document still listed (${left})`);
    await s.page.keyboard.press('Escape'); await home(s); await L.newChat(s); await L.pickModel(s.page);
    const r = await ask(s, 'What is the internal code name of project Velvet Lantern?', { tag: id });
    const stillAnswers = /quiet heron/i.test(r.text);
    assert(!stillAnswers, 'deleted document still answers');
    fs.rmSync(idFile);
    return `doc ${docId} deleted (list count for it 0); paid#${r.n}: notAvailable=${r.facts.notAvailable}, answers from deleted doc=false`;
  }, id),
};

const only = process.argv.slice(2);
if (!only.length) { console.error('name the checks to run (sign-in first)'); process.exit(2); }
runSuite(`prod-signed-in-${only.length === 1 ? only[0] : 'batch-' + new Date().toISOString().replace(/[:.]/g, '')}`, checks, only).then((f) => process.exit(f ? 1 : 0));
module.exports = { checks };
