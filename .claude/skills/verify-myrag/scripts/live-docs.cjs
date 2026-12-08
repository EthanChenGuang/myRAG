#!/usr/bin/env node
// Document dashboard on a DEPLOYED site, signed in as an admin, PRIVATE workspace only (Personal Workspace, no
// organization). STEP=upload | inspect | delete. FILE=<path to a synthetic .txt>. Records counts, sizes and flags only.
const fs = require('node:fs');
const path = require('node:path');
const { BASE, OUT, DEVICE, assert } = require('./lib.cjs');
const { signedIn, shot } = require('./live-session.cjs');
const STEP = process.env.STEP || 'inspect';
const FILE = process.env.FILE || '';
const NAME = FILE ? path.basename(FILE) : (process.env.NAME || '');
const press = (l) => (DEVICE === 'desktop' ? l.click() : l.tap());
async function onScreen(loc) {
  const n = await loc.count();
  for (let i = 0; i < n; i++) { const b = await loc.nth(i).boundingBox(); if (b && b.x >= 0 && b.y >= 0) return loc.nth(i); }
  return loc.first();
}

async function ensurePersonal(page) {
  const toggle = page.locator('button').filter({ hasText: /Default Workspace|Personal Workspace|Medical Team 1|^personal$|Select workspace/ }).first();
  if (!(await toggle.isVisible().catch(() => false))) { await press(page.getByRole('button', { name: 'Open sidebar' }).first()); await page.waitForTimeout(1500); }
  const cur = (await toggle.innerText()).trim();
  if (!/^(Default|Personal) Workspace$/.test(cur)) { await toggle.click(); await page.locator('button').filter({ hasText: /^(Default|Personal) Workspace$/ }).last().click(); await page.waitForTimeout(2500); }
  const now = (await toggle.innerText()).trim();
  if (DEVICE !== 'desktop') { const close = page.getByRole('button', { name: 'Close sidebar' }).first(); if (await close.isVisible().catch(() => false)) await close.tap(); else await page.keyboard.press('Escape'); await page.waitForTimeout(800); }
  return now;
}

const personalDocs = (page) => page.evaluate(async () => {
  const b = await (await fetch('/api/documents?organization_id=null')).json();
  return (b.documents || b.data || []).map((d) => ({ id: d.id, name: d.filename || d.name, status: d.status || (d.metadata && d.metadata.status) || null }));
});

(async () => {
  const s = await signedIn();
  const { page } = s;
  const res = { step: STEP, device: DEVICE, at: new Date().toISOString() };
  page.on('dialog', (d) => { res.confirmText = d.message().slice(0, 80); d.accept(); });
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(4000);
  res.workspace = await ensurePersonal(page);
  assert(/^(Default|Personal) Workspace$/.test(res.workspace), `not in the private workspace: ${res.workspace}`);
  res.docsBefore = (await personalDocs(page)).length;
  if (DEVICE === 'desktop') await press(await onScreen(page.getByRole('button', { name: 'Upload document' })));
  else {
    await page.getByRole('button', { name: 'Open toolbar' }).tap(); await page.waitForTimeout(1000);
    res.toolbarItems = await page.evaluate(() => [...document.querySelectorAll('[role=menuitem],[role=menu] button')].filter((x) => x.offsetParent).map((x) => x.innerText.trim()).filter(Boolean));
    await page.getByRole('menuitem', { name: /Documents/ }).or(page.locator('[role=menu] button').filter({ hasText: /Documents/ })).first().tap();
  }
  await page.waitForTimeout(2500);
  const dlg = page.locator('[role=dialog]').filter({ visible: true }).last();
  if (STEP === 'upload') {
    assert(FILE && fs.existsSync(FILE), 'FILE missing');
    await dlg.locator('input[type=file]').first().setInputFiles(FILE);
    await page.waitForTimeout(1200);
    res.dialogButtons = await page.evaluate(() => { const d = [...document.querySelectorAll('[role=dialog]')].filter((x) => x.getClientRects().length).at(-1); return d ? [...d.querySelectorAll('button')].filter((b) => b.getClientRects().length).map((b) => (b.getAttribute('aria-label') || '') + '|' + b.innerText.trim().slice(0, 30)) : 'no dialog'; });
    if (process.env.DRY === '1') { console.log(JSON.stringify(res)); await shot(page, path.join(OUT, 'docs-dry.png')); await s.browser.close(); return; }
    const upBtn = dlg.locator('button').filter({ hasText: /^(Upload|Process|Carica)/i }).last();
    res.uploadButton = (await upBtn.innerText().catch(() => '')).trim().slice(0, 30);
    const [resp] = await Promise.all([page.waitForResponse((r) => r.url().includes('/api/process-document'), { timeout: 60000 }).catch(() => null), press(upBtn)]);
    res.processStatus = resp ? resp.status() : 'none';
    if (resp) { try { const j = await resp.json(); res.processKeys = Object.keys(j).slice(0, 10); res.processError = j.error || j.code || null; } catch {} }
    // Wait for the new row to appear in Stored Documents WITHOUT a reload, then for ready.
    const t0 = Date.now();
    let seen = false; let ready = false;
    while (Date.now() - t0 < 180000) {
      await page.waitForTimeout(5000);
      const stored = dlg.getByText('Stored Documents', { exact: true });
      if (await stored.count()) await press(stored.first()).catch(() => {});
      await page.waitForTimeout(1000);
      seen = (await dlg.getByText(NAME, { exact: false }).count()) > 0;
      const api = (await personalDocs(page)).find((d) => d.name === NAME);
      res.apiStatus = api ? api.status : 'absent';
      ready = api && /ready|completed|processed/i.test(String(api.status));
      if (seen && ready) break;
    }
    res.listedWithoutReload = seen; res.readyMs = Date.now() - t0; res.ready = !!ready;
  }
  // Stored list inspection (names, checkbox size, overflow) in the current workspace.
  const stored = dlg.getByText('Stored Documents', { exact: true });
  if (await stored.count()) { await press(stored.first()).catch(() => {}); await page.waitForTimeout(2500); }
  res.list = await page.evaluate((name) => {
    const d = [...document.querySelectorAll('[role=dialog]')].filter((x) => x.getClientRects().length).at(-1);
    if (!d) return null;
    const cells = [...d.querySelectorAll('td, [role=cell], li, div')].filter((e) => e.children.length === 0 && (e.innerText || '').includes(name));
    const cell = cells[0];
    const r = cell ? cell.getBoundingClientRect() : null;
    const boxes = [...d.querySelectorAll('button[role=checkbox], input[type=checkbox]')].filter((b) => b.getClientRects().length).map((b) => { const q = b.getBoundingClientRect(); return `${Math.round(q.width)}x${Math.round(q.height)}`; });
    return {
      rows: d.querySelectorAll('tbody tr, [role=row]').length,
      nameShown: cell ? cell.innerText.trim().length : 0, nameFull: name.length,
      nameTruncated: cell ? (cell.scrollWidth > cell.clientWidth + 1 || cell.innerText.trim().length < name.length) : null,
      nameWidth: r ? Math.round(r.width) : null,
      checkboxes: [...new Set(boxes)].slice(0, 4),
      dialogOverflow: d.scrollWidth - d.clientWidth,
    };
  }, NAME || '.txt');
  if (STEP === 'delete') {
    const target = (await personalDocs(page)).filter((d) => d.name === NAME);
    res.targets = target.length;
    assert(target.length >= 1, 'nothing to delete');
    const del = page.getByRole('button', { name: 'Delete document' }).filter({ visible: true });
    res.deleteButtons = await del.count();
    assert(res.deleteButtons === target.length && res.docsBefore === target.length, `refusing: private workspace has ${res.docsBefore} docs, ${res.deleteButtons} delete buttons`);
    const [resp] = await Promise.all([page.waitForResponse((r) => /\/api\/documents\//.test(r.url()) && r.request().method() === 'DELETE', { timeout: 30000 }).catch(() => null), press(del.first())]);
    res.deleteStatus = resp ? resp.status() : 'none';
    await page.waitForTimeout(3000);
    res.rowGoneWithoutReload = (await dlg.getByText(NAME, { exact: false }).count()) === 0;
  }
  await shot(page, path.join(OUT, `docs-${STEP}.png`));
  await page.keyboard.press('Escape'); await page.waitForTimeout(800);
  res.dialogClosedOnEsc = (await page.locator('[role=dialog]').filter({ visible: true }).count()) === 0;
  res.docsAfter = (await personalDocs(page)).length;
  res.failed = [...new Set(s.failed)].map((f) => f.replace(/[0-9a-f-]{36}/g, '<id>')).slice(0, 10);
  fs.writeFileSync(path.join(OUT, `docs-${STEP}.json`), JSON.stringify(res, null, 2));
  console.log(JSON.stringify(res));
  await s.browser.close();
})().catch((e) => { console.error('ERR', String(e).replace(/[\w.+-]+@[\w.-]+/g, '<email>').slice(0, 400)); process.exit(1); });
