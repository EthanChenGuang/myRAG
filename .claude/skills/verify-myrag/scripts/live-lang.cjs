// Language rows: /auth under an Italian browser locale (signed out, read-only), then UI switch to Italiano and back.
const { chromium } = require('playwright');
const { signedIn } = require('./live-session.cjs');
const { BASE, DEVICE } = require('./lib.cjs');
(async () => {
  const res = { device: DEVICE };
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'it-IT', extraHTTPHeaders: { 'accept-language': 'it-IT,it;q=0.9' } }); const pg = await ctx.newPage();
  await pg.route('**/*', (r) => (['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.abort()));
  await pg.goto(BASE + '/auth', { waitUntil: 'networkidle' }).catch(() => {}); await pg.waitForTimeout(1500);
  const t = await pg.evaluate(() => document.body.innerText);
  res.authItalianLocale = { english: /Sign in|Password|Email/.test(t) && !/Accedi/.test(t), italian: /Accedi|Continua/.test(t), htmlLang: await pg.evaluate(() => document.documentElement.lang) };
  await b.close();
  const s = await signedIn(); const p = s.page;
  await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(4000);
  const setLang = async (label) => {
    const all = p.locator('button').filter({ hasText: /^LC$/ }); let acct = all.first();
    for (let i = 0; i < await all.count(); i++) { const bb = await all.nth(i).boundingBox(); if (bb && bb.x >= 0 && bb.y >= 0) { acct = all.nth(i); break; } }
    await acct.click(); await p.waitForTimeout(800);
    await p.getByRole('menuitem').filter({ hasText: /^(Settings|Impostazioni)$/ }).first().click().catch(async () => p.getByText(/^(Settings|Impostazioni)$/).last().click());
    await p.waitForTimeout(1500);
    await p.getByRole('combobox').first().click(); await p.waitForTimeout(800);
    await p.getByRole('option', { name: label }).first().click(); await p.waitForTimeout(2000);
    await p.keyboard.press('Escape'); await p.waitForTimeout(1200);
  };
  await setLang(/Italiano/);
  res.italianUi = await p.evaluate(() => ({ placeholder: (document.querySelector('textarea') || {}).placeholder || null, htmlLang: document.documentElement.lang, hasEnglishNewChat: !!document.querySelector('button[aria-label="New chat"]') }));
  await setLang(/^English/);
  res.restored = await p.evaluate(() => ({ placeholder: (document.querySelector('textarea') || {}).placeholder || null }));
  console.log(JSON.stringify(res)); await s.browser.close();
})().catch((e) => { console.error('ERR', String(e).replace(/[\w.+-]+@[\w.-]+/g, '<email>').slice(0, 300)); process.exit(1); });
