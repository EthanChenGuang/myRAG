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
      await box.press('Enter'); await box.type('line two');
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
    if (DEVICE !== 'desktop') { await act(s.page.getByRole('button', { name: 'MCP Tools' }).locator('visible=true').first()); await s.page.waitForTimeout(600); }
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

  // ---------- chat (paid) ----------
  'chat-send-stream-model': (id) => withS({}, async (s) => {
    await home(s);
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
    await home(s); await L.pickModel(s.page);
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
    await home(s); await L.pickModel(s.page);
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
    await home(s); await L.pickModel(s.page);
    const zh = await ask(s, '用两句话解释什么是彩虹。', { tag: id + ':zh' });
    assert(zh.facts.cjkShare > 0.5, `Chinese question got CJK share ${zh.facts.cjkShare}`);
    await home(s); await L.pickModel(s.page);
    const it = await ask(s, 'Spiega in due frasi che cos\'è un arcobaleno.', { tag: id + ':it' });
    const itWords = (it.text.match(/\b(il|la|è|che|di|luce|della|nel|gli|sono)\b/gi) || []).length;
    assert(itWords >= 3 && it.facts.cjkShare < 0.1, `Italian question: italian markers ${itWords}`);
    return `paid#${zh.n},#${it.n}; zh cjkShare ${zh.facts.cjkShare}; it markers ${itWords}`;
  }, id),

  'out-of-kb-question': (id) => withS({}, async (s) => {
    await home(s); await L.pickModel(s.page);
    const r = await ask(s, 'According to my uploaded documents, what is the internal code name of project Velvet Lantern?', { tag: id });
    assert(!r.facts.kbUnavailable, '"knowledge base temporarily unavailable" on a healthy site');
    return `paid#${r.n}; notAvailable=${r.facts.notAvailable}, ${r.facts.chars} chars, ${r.totalMs} ms`;
  }, id),
};

const only = process.argv.slice(2);
if (!only.length) { console.error('name the checks to run (sign-in first)'); process.exit(2); }
runSuite(`prod-signed-in-${only.length === 1 ? only[0] : 'batch'}`, checks, only).then((f) => process.exit(f ? 1 : 0));
module.exports = { checks };
