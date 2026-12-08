#!/usr/bin/env node
// One real (paid) chat question on a DEPLOYED site, signed in. Records counts and flags only, never answer text.
// Env: Q (question), TAG, WS (team | private | keep), NEWCHAT=1 (default) to start a new chat, STOP_AFTER_MS to press
// Stop, FOLLOWUP=1 to stay in the current chat. Result JSON goes to <VERIFY_OUT>/<device>/ask-<TAG>.json.
const fs = require('node:fs');
const path = require('node:path');
const { BASE, OUT, DEVICE, composer, sendButton, stopButton, submitComposer, assert } = require('./lib.cjs');
const { signedIn, countQuestion, shot } = require('./live-session.cjs');

const Q = process.env.Q || '';
const TAG = process.env.TAG || 'q';
const WS = process.env.WS || 'keep';
const IT = /\b(il|lo|la|gli|le|di|del|della|che|non|per|con|sono|è|una|uno|nel|dei|delle|questo|essere)\b/gi;
const EN = /\b(the|of|and|is|are|to|with|for|that|this|not|be|in|it|by|or|an|as|which|should)\b/gi;
const REFUSAL = { it: 'Informazione non disponibile', en: 'Information Not Available' };
const KBDOWN = { it: 'La base di conoscenza non è al momento disponibile', en: 'The knowledge base is temporarily unavailable' };

async function switchWorkspace(page, target) {
  const label = target === 'team' ? /Medical Team 1/ : /^(Default|Personal) Workspace$/;
  const toggle = page.locator('button').filter({ hasText: /Default Workspace|Personal Workspace|Medical Team 1|^personal$|Select workspace/ }).first();
  await page.waitForTimeout(3000);
  if (!(await toggle.isVisible().catch(() => false))) {
    const open = page.getByRole('button', { name: 'Open sidebar' }).first();
    await (DEVICE === 'desktop' ? open.click() : open.tap()).catch(() => {});
  }
  await toggle.waitFor({ state: 'visible', timeout: 20000 });
  const cur = (await toggle.innerText()).trim();
  if (label.test(cur)) return cur;
  await toggle.click();
  await page.locator('button').filter({ hasText: label }).last().click();
  await page.waitForTimeout(2500);
  return (await toggle.innerText()).trim();
}

async function newChat(page) {
  if (DEVICE !== 'desktop') {
    const open = page.getByRole('button', { name: 'Open sidebar' }).first();
    if (await open.isVisible().catch(() => false)) await open.tap();
    await page.getByRole('button', { name: 'New chat' }).first().tap();
  } else {
    await page.getByRole('button', { name: 'New chat' }).first().click();
  }
  await page.waitForTimeout(1500);
}

(async () => {
  assert(Q, 'Q not set');
  const s = await signedIn();
  const { page } = s;
  const res = { tag: TAG, device: DEVICE, ws: WS, at: new Date().toISOString() };
  const chatResponses = [];
  page.on('response', async (r) => {
    const u = new URL(r.url());
    if (u.pathname === '/api/chat' && r.request().method() === 'POST') {
      const rec = { status: r.status(), trace: r.headers()['x-trace-id'] || r.headers()['x-rag-trace-id'] || null };
      chatResponses.push(rec);
      try {
        const body = await r.text();
        const types = {};
        for (const m of body.matchAll(/"type":"([a-z0-9-]+)"/g)) types[m[1]] = (types[m[1]] || 0) + 1;
        rec.partTypes = types;
        rec.hasSourceImages = /source_images|sourceImages/.test(body);
        rec.kbUnavailable = /temporarily unavailable|non è al momento disponibile|non \\u00e8 al momento/.test(body);
        rec.errorPart = /"type":"error"/.test(body);
      } catch (e) { rec.bodyErr = String(e).slice(0, 80); }
    }
  });
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await composer(page).waitFor({ state: 'visible', timeout: 30000 });
  if (WS !== 'keep') res.workspace = (await switchWorkspace(page, WS)).replace(/[\w.+-]+@[\w.-]+/g, '<email>');
  if (process.env.FOLLOWUP !== '1' && process.env.NEWCHAT !== '0') await newChat(page);
  if (DEVICE !== 'desktop') await page.keyboard.press('Escape').catch(() => {});
  const box = composer(page);
  await box.waitFor({ state: 'visible', timeout: 20000 });
  const assistantBefore = await page.locator('[data-role="assistant"], .assistant-message, [data-message-role="assistant"]').count();
  if (process.env.ATTACH) {
    res.attach = { requests: [] };
    page.on('response', (r) => { if (/process-document|temporary|upload/.test(new URL(r.url()).pathname)) res.attach.requests.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`); });
    const up = page.getByRole('button', { name: 'Upload file(s)' }).first();
    await (DEVICE === 'desktop' ? up.click() : up.tap()); await page.waitForTimeout(800);
    const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 15000 }), page.getByText('Upload temporary document', { exact: true }).click()]);
    await fc.setFiles(process.env.ATTACH);
    await page.waitForTimeout(6000);
    res.attach.toasts = await page.evaluate(() => [...document.querySelectorAll('[data-sonner-toast], [role=status], [role=alert]')].map((t) => (t.innerText || '').trim().slice(0, 80)).filter(Boolean));
    res.attach.nameShown = await page.getByText(require('path').basename(process.env.ATTACH), { exact: false }).count().catch(() => 0);
  }
  res.question = countQuestion(TAG);
  await box.fill(Q);
  const t0 = Date.now();
  await submitComposer(page, box);
  await stopButton(page).waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
  if (process.env.STOP_AFTER_MS) {
    await page.waitForTimeout(Number(process.env.STOP_AFTER_MS));
    const st = stopButton(page);
    res.stopVisibleAtPress = await st.isVisible().catch(() => false);
    if (res.stopVisibleAtPress) { DEVICE === 'desktop' ? await st.click() : await st.tap(); }
    const t1 = Date.now();
    await page.waitForFunction(() => !document.querySelector('button[aria-label="Stop generating"]'), null, { timeout: 15000 }).catch(() => {});
    res.stopRestoredMs = Date.now() - t1;
  }
  await page.waitForFunction(() => !document.querySelector('button[aria-label="Stop generating"]'), null, { timeout: 150000 }).catch(() => { res.timedOut = true; });
  res.answerMs = Date.now() - t0;
  await page.waitForResponse((r) => new URL(r.url()).pathname === '/api/title', { timeout: 20000 }).then((r) => { res.titleStatus = r.status(); }).catch(() => { res.titleStatus = 'none'; });
  await page.waitForTimeout(4000);
  if (process.env.Q2) {
    const newestId = () => page.evaluate(async () => {
      const st = (JSON.parse(localStorage.getItem('organization-storage') || 'null') || {}).state;
      const id = st && !st.isPersonalMode && st.currentOrganization ? st.currentOrganization.id : 'null';
      const b = await (await fetch(`/api/chats?organization_id=${id}&limit=5`)).json(); return ((b.chats || b.data || [])[0] || {}).id;
    });
    res.firstAnswerMs = res.answerMs;
    res.firstChips = await page.locator('main button[aria-label^="Show source"]').count();
    const before = await newestId();
    res.question2 = countQuestion(TAG + '-q2');
    await box.fill(process.env.Q2);
    const t2 = Date.now();
    await submitComposer(page, box);
    await stopButton(page).waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
    await page.waitForFunction(() => !document.querySelector('button[aria-label="Stop generating"]'), null, { timeout: 150000 }).catch(() => { res.timedOut2 = true; });
    res.answerMs = Date.now() - t2;
    await page.waitForTimeout(5000);
    res.followupSameChat = before === (await newestId());
    res.copyBlocks = await page.locator('main button[aria-label="Copy"]').count();
  }
  const dom = await page.evaluate(({ REFUSAL, KBDOWN }) => {
    const main = document.querySelector('main') || document.body;
    const copies = [...main.querySelectorAll('button')].filter((b) => /^copy$/i.test((b.getAttribute('aria-label') || b.title || '').trim()));
    let last = copies.at(-1) || null;
    while (last && last !== main && (last.innerText || '').length < 150) last = last.parentElement;
    const text = last ? last.innerText : '';
    const chips = last ? [...last.querySelectorAll('button, span, sup, a')].filter((e) => e.children.length === 0 && /^\d{1,2}$/.test((e.innerText || '').trim())).length : 0;
    const links = [...main.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'));
    const msgImgs = last ? [...(last.closest('[class*="message"]') || last.parentElement || last).querySelectorAll('img')].length : 0;
    const allImgs = [...main.querySelectorAll('img')].filter((i) => /supabase|storage|chat-images|source/.test(i.src)).length;
    const btns = [...main.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || b.title || b.innerText || '').trim()).filter(Boolean);
    const bodyText = main.innerText;
    return {
      len: text.length,
      refusalIt: bodyText.includes(REFUSAL.it), refusalEn: bodyText.includes(REFUSAL.en),
      kbDownIt: bodyText.includes(KBDOWN.it), kbDownEn: bodyText.includes(KBDOWN.en),
      fonte: /(^|\n)\s*\**Fonte\**\s*:/.test(text), source: /(^|\n)\s*\**Source\**\s*:/.test(text),
      originalLinks: links.filter((h) => /\/api\/documents\/[^/]+\/original/.test(h)).length,
      unavailableLinks: links.filter((h) => /source-unavailable/.test(h)).length,
      citationChips: chips,
      msgImgs, storageImgs: allImgs,
      sourcesButtons: btns.filter((b) => /^(Sources|Fonti)\b|sources/i.test(b)).slice(0, 5),
      toolbar: [...new Set(btns.filter((b) => /copy|copia|retry|riprova|regenerat|rigener|share|condividi|like|feedback/i.test(b)))].slice(0, 12),
      _text: text,
    };
  }, { REFUSAL, KBDOWN });
  const t = dom._text; delete dom._text;
  dom.sourceLabel = (t.match(/(^|\n)\s*(Fonte|Fuente|Source|Sources|Fonti)\s*:/) || [])[2] || null;
  dom.pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (process.env.EXPECT) dom.answerHasExpected = t.includes(process.env.EXPECT);
  dom.itWords = (t.match(IT) || []).length; dom.enWords = (t.match(EN) || []).length;
  dom.lang = dom.len === 0 ? 'none' : (dom.itWords > dom.enWords * 1.5 ? 'it' : dom.enWords > dom.itWords * 1.5 ? 'en' : 'mixed');
  Object.assign(res, dom, { chat: chatResponses, consoleErrors: s.consoleErrors.length, failed: [...new Set(s.failed)].slice(0, 12) });
  if (process.env.COPY === '1' && DEVICE === 'desktop') {
    const copy = page.locator('main button[aria-label="Copy"], main button[title="Copy"], main button:has-text("Copy")').last();
    if (await copy.count()) {
      await copy.click(); await page.waitForTimeout(500);
      const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
      res.copyLen = clip.length; res.copyMatches = clip.length > 0 && Math.abs(clip.length - t.length) <= Math.max(40, t.length * 0.2);
    } else res.copyLen = 'no copy button';
  }
  if (process.env.OPEN_SOURCES === '1') {
    const btn = page.locator('main button[aria-label="Show sources"], main button[aria-label^="Show source"]').last();
    if (await btn.count()) {
      await (DEVICE === 'desktop' ? btn.click() : btn.tap()); await page.waitForTimeout(2500);
      res.sourcesPanel = await page.evaluate(() => {
        const h = [...document.querySelectorAll('h1,h2,h3,div,span')].find((e) => e.children.length === 0 && /^(Sources|Fonti)$/.test((e.innerText || '').trim()) && e.offsetParent);
        let panel = h; while (panel && panel.getBoundingClientRect().height < 200) panel = panel.parentElement;
        if (!panel) return { visible: false };
        const r = panel.getBoundingClientRect();
        return { visible: true, width: Math.round(r.width), vw: innerWidth, fits: r.left >= -1 && r.right <= innerWidth + 1, pdfNames: (panel.innerText.match(/\.pdf\b/g) || []).length, pageRefs: (panel.innerText.match(/\bp\. ?\d+/g) || []).length, links: panel.querySelectorAll('a[href]').length, overflow: document.documentElement.scrollWidth - innerWidth };
      });
      await shot(page, path.join(OUT, `ask-${TAG}-sources.png`));
      await page.keyboard.press('Escape');
    } else res.sourcesPanel = 'no sources button';
  }
  res.newestChat = await page.evaluate(async () => {
    const pref = JSON.parse(localStorage.getItem('organization-storage') || 'null');
    const st = pref && pref.state; const id = st && !st.isPersonalMode && st.currentOrganization ? st.currentOrganization.id : 'null';
    const b = await (await fetch(`/api/chats?organization_id=${id}&limit=5`)).json(); const c = (b.chats || b.data || [])[0];
    return c ? { id: c.id, title: c.title, isNewChat: /^new chat$/i.test(c.title || ''), titleIt: /\b(di|del|della|e|per|nel|dei|delle|il|la)\b/i.test(c.title || ''), titleEs: /\b(de|del|y|en|los|las)\b/i.test(c.title || '') && !/\b(di|della|nel)\b/i.test(c.title || ''), titleWords: (c.title || '').split(/\s+/).length } : null;
  }).catch((e) => String(e).slice(0, 80));
  res.url = new URL(page.url()).pathname.replace(/[0-9a-f-]{36}/, '<chat-id>');
  await shot(page, path.join(OUT, `ask-${TAG}.png`));
  fs.writeFileSync(path.join(OUT, `ask-${TAG}.json`), JSON.stringify(res, null, 2));
  console.log(JSON.stringify(res));
  await s.browser.close();
})().catch((e) => { console.error('ERR', String(e).replace(/[\w.+-]+@[\w.-]+/g, '<email>').slice(0, 400)); process.exit(1); });
