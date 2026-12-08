// Free signed-in checks on a deployed site (no model call): history search, share dialog Escape, UI language list,
// voice token, post-sign-in failed requests. Prints flags and counts only.
const { signedIn } = require('./live-session.cjs');
const { BASE, DEVICE } = require('./lib.cjs');
const fs = require('fs'); const path = require('path'); const { OUT } = require('./lib.cjs');
(async () => {
  const s = await signedIn({ fresh: process.env.FRESH === '1' }); const p = s.page; const res = { device: DEVICE };
  await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(6000);
  res.failedAfterLoad = [...new Set(s.failed)];
  // history search
  await p.getByRole('button', { name: 'Open sidebar' }).first().click(); await p.waitForTimeout(1500);
  const wsToggle = p.locator('button').filter({ hasText: /Default Workspace|Medical Team 1/ }).first();
  if (!/Medical Team 1/.test(await wsToggle.innerText())) { await wsToggle.click(); await p.locator('button').filter({ hasText: /^Medical Team 1$/ }).last().click(); await p.waitForTimeout(2500); }
  const search = p.locator('input[placeholder="Search chats..."]').first();
  if (!(await search.isVisible().catch(() => false))) { const sb = p.getByRole('button', { name: /search/i }).first(); await sb.click().catch(() => {}); await p.waitForTimeout(800); }
  res.searchVisible = await search.isVisible().catch(() => false);
  if (res.searchVisible) {
    const count = async () => `${await p.getByText(/Paracetamol/i).filter({ visible: true }).count()} match / ${await p.getByRole('button', { name: /More options|•••/ }).filter({ visible: true }).count()} rows / ${await p.getByText(/Ceftazidima|Irbesartan|ZEFIRO|Campionato/i).filter({ visible: true }).count()} other`;
    res.beforeSearch = await count();
    await search.fill('Paracetamol'); await p.waitForTimeout(1500);
    res.afterSearch = await count();
    await search.fill('zzqqxx-nomatch'); await p.waitForTimeout(1500);
    res.noMatchText = await p.evaluate(() => /no (chats|results)|nessun/i.test(document.body.innerText));
    await search.fill(''); await p.waitForTimeout(800);
  }
  // share dialog on the newest chat
  await p.getByText('Paracetamol Contraindications and Safety Considerations', { exact: true }).first().click().catch((e) => { res.openChatErr = String(e).slice(0, 60); });
  await p.waitForTimeout(4000);
  const share = p.getByRole('button', { name: 'Share chat' }).first();
  res.shareButton = await share.count();
  if (res.shareButton) {
    await share.click(); await p.waitForTimeout(2500);
    res.shareDialogOpen = await p.locator('[role=dialog]').filter({ visible: true }).count();
    res.shareDialogHasClose = await p.locator('[role=dialog] button').filter({ hasText: /close|chiudi/i }).count() + await p.locator('[role=dialog] button[aria-label*="lose"]').count();
    await p.keyboard.press('Escape'); await p.waitForTimeout(1000);
    res.shareDialogClosedOnEsc = (await p.locator('[role=dialog]').filter({ visible: true }).count()) === 0;
  }
  // UI languages
  res.voice = await p.evaluate(async () => { const r = await fetch('/api/livekit/token'); let e = null; try { e = (await r.json()).error; } catch {} return { st: r.status, error: e ? String(e).slice(0, 80) : null }; });
  res.voiceButton = await p.getByRole('button', { name: 'Use voice mode' }).count();
  res.failedAll = [...new Set(s.failed)].map((f) => f.replace(/[0-9a-f]{32}|[0-9a-f-]{36}/g, '<id>'));
  fs.writeFileSync(path.join(OUT, 'free.json'), JSON.stringify(res, null, 2));
  console.log(JSON.stringify(res)); await s.browser.close();
})().catch((e) => { console.error('ERR', String(e).replace(/[\w.+-]+@[\w.-]+/g, '<email>').slice(0, 300)); process.exit(1); });
