#!/usr/bin/env node
// Delete the chats a verification run created, through the sidebar's own "Delete" action (desktop). A chat is deleted
// only when its id is absent from the baseline snapshot (<VERIFY_STATE_DIR>/snap-before.json) and no baseline chat has
// the same title. After every delete the baseline ids are re-read; any loss stops the run. Prints counts and ids only.
const { signedIn, STATE_DIR } = require('./live-session.cjs');
const { BASE } = require('./lib.cjs');
const base = require(`${STATE_DIR}/snap-before.json`);

(async () => {
  const s = await signedIn(); const p = s.page; const log = [];
  p.on('dialog', (d) => d.accept());
  await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(5000);
  const chats = (ws) => p.evaluate(async (id) => { const b = await (await fetch(`/api/chats?organization_id=${id}&limit=100`)).json(); return (b.chats || b.data || []).map((c) => ({ id: c.id, title: c.title })); }, ws === 'personal' ? 'null' : ws);
  await p.getByRole('button', { name: 'Open sidebar' }).first().click(); await p.waitForTimeout(1500);
  for (const [ws, snap] of Object.entries(base.ws)) {
    const label = ws === 'personal' ? /^Default Workspace$/ : new RegExp('^' + (base.orgs.find((o) => o.id === ws) || {}).name + '$');
    const toggle = p.locator('button').filter({ hasText: /Default Workspace|Medical Team 1|^personal$/ }).first();
    if (!label.test((await toggle.innerText()).trim())) { await toggle.click(); await p.locator('button').filter({ hasText: label }).last().click(); await p.waitForTimeout(3000); }
    const baseTitles = new Set((await chats(ws)).filter((c) => snap.chatIds.includes(c.id)).map((c) => c.title));
    for (let guard = 0; guard < 60; guard++) {
      const now = await chats(ws);
      const fresh = now.filter((c) => !snap.chatIds.includes(c.id));
      const kept = snap.chatIds.filter((id) => now.some((c) => c.id === id)).length;
      if (kept !== snap.chatIds.length) throw new Error(`baseline chat missing in ${ws.slice(0, 8)}: ${kept}/${snap.chatIds.length}`);
      if (!fresh.length) { log.push({ ws: ws.slice(0, 8), left: 0, baselineKept: kept }); break; }
      const target = fresh.find((c) => !baseTitles.has(c.title));
      if (!target) throw new Error(`run chat shares a baseline title in ${ws.slice(0, 8)}; stop`);
      const row = p.getByText(target.title, { exact: true }).filter({ visible: true }).first();
      await row.scrollIntoViewIfNeeded().catch(() => {});
      await row.hover();
      const more = row.locator('xpath=ancestor::*[.//button][1]').locator('button').last();
      await more.click(); await p.waitForTimeout(600);
      await p.locator('[role=menu]').getByText('Delete', { exact: true }).first().click(); await p.waitForTimeout(800);
      await p.getByRole('button', { name: /^Delete$/ }).last().click(); await p.waitForTimeout(2500);
      const after = await chats(ws);
      if (after.some((c) => c.id === target.id)) throw new Error(`delete did not remove ${target.id.slice(0, 8)}`);
    }
  }
  console.log(JSON.stringify(log)); await s.browser.close();
})().catch((e) => { console.error('ERR', String(e).replace(/[\w.+-]+@[\w.-]+/g, '<email>').slice(0, 400)); process.exit(1); });
