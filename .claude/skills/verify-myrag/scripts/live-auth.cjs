#!/usr/bin/env node
// Auth rows on a DEPLOYED site for one device: fresh sign-in (failed requests right after landing), optional wrong
// password (WRONG=1, one attempt), sign out through the account menu, reload, protected routes. Before signing out it
// restores the workspace (WS_NAME) and ends the admin session. CHECK_OTHER=<device> reports whether that device's
// saved session still works after this sign-out. Flags and counts only.
const fs = require('node:fs');
const { BASE, DEVICE, launch } = require('./lib.cjs');
const { signedIn, signInForm, stateFile } = require('./live-session.cjs');
const press = (l) => (DEVICE === 'desktop' ? l.click() : l.tap());
async function onScreen(loc) { const n = await loc.count(); for (let i = 0; i < n; i++) { const b = await loc.nth(i).boundingBox(); if (b && b.x >= 0 && b.y >= 0) return loc.nth(i); } return loc.first(); }

(async () => {
  const res = { device: DEVICE };
  if (process.env.WRONG === '1') {
    const w = await launch({ device: DEVICE }); const st = [];
    w.page.on('response', (r) => { if (r.url().includes('/auth/v1/token')) st.push(r.status()); });
    await signInForm(w.page, { email: process.env.VERIFY_EMAIL, password: 'definitely-wrong-password-1208' });
    await w.page.waitForTimeout(4000);
    res.wrongPassword = { stayedOnAuth: new URL(w.page.url()).pathname.startsWith('/auth'), tokenStatus: st, errorShown: await w.page.getByText(/Invalid login credentials|credenziali/i).count() > 0 };
    await w.browser.close();
  }
  const s = await signedIn({ fresh: true }); const p = s.page;
  await p.waitForTimeout(8000);
  res.signIn = { landed: new URL(p.url()).pathname, failedAfterSignIn: [...new Set(s.failed)] };
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(4000);
  res.persistsOnReload = !new URL(p.url()).pathname.startsWith('/auth');
  if (process.env.WS_NAME) {
    res.workspaceRestored = await p.evaluate(async (name) => {
      const o = await (await fetch('/api/organizations')).json(); const org = (o.all || []).find((x) => x.name === name); return org ? org.id.slice(0, 8) : null;
    }, process.env.WS_NAME);
    const toggle = p.locator('button').filter({ hasText: /Default Workspace|Medical Team 1|^personal$/ }).first();
    if (!(await toggle.isVisible().catch(() => false))) { await press(p.getByRole('button', { name: 'Open sidebar' }).first()); await p.waitForTimeout(1500); }
    if ((await toggle.innerText()).trim() !== process.env.WS_NAME) { await toggle.click(); await p.locator('button').filter({ hasText: new RegExp('^' + process.env.WS_NAME + '$') }).last().click(); await p.waitForTimeout(2500); }
    res.workspaceNow = (await toggle.innerText()).trim();
    if (DEVICE === 'desktop') { const close = p.getByRole('button', { name: 'Close sidebar' }).first(); if (await close.isVisible().catch(() => false)) await close.click(); }
  }
  res.adminLogout = await p.evaluate(async () => { const r = await fetch('/api/admin/logout', { method: 'POST' }); const c = await (await fetch('/api/admin/check')).json(); return { st: r.status, isAdminAfter: c.isAdmin }; });
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(4000);
  const acct = await onScreen(p.locator('button').filter({ hasText: /^LC$/ }));
  await press(acct); await p.waitForTimeout(800);
  const out = p.getByText(/^Log out( on this device)?$/).filter({ visible: true }).first();
  res.logoutLabel = (await out.innerText().catch(() => '')).trim();
  await press(out);
  await p.waitForURL(/\/auth/, { timeout: 20000 }).catch(() => {});
  res.afterSignOut = new URL(p.url()).pathname;
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3000);
  res.reloadStaysOut = new URL(p.url()).pathname.startsWith('/auth');
  await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3000);
  res.rootRedirects = new URL(p.url()).pathname.startsWith('/auth');
  res.apiChatsSignedOut = await p.evaluate(async () => (await fetch('/api/chats?organization_id=null&limit=1')).status);
  await s.browser.close();
  fs.rmSync(stateFile(), { force: true });
  if (process.env.CHECK_OTHER && fs.existsSync(stateFile(process.env.CHECK_OTHER))) {
    const o = await signedIn({ device: process.env.CHECK_OTHER });
    res.otherDeviceStillSignedIn = { device: process.env.CHECK_OTHER, reused: !!o.reused, apiChats: await o.page.evaluate(async () => (await fetch('/api/chats?organization_id=null&limit=1')).status) };
    await o.browser.close();
  }
  console.log(JSON.stringify(res));
})().catch((e) => { console.error('ERR', String(e).replace(/[\w.+-]+@[\w.-]+/g, '<email>').slice(0, 400)); process.exit(1); });
