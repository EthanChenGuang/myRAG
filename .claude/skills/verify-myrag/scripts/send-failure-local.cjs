// D3 browser check against a local stub build (no real backend): a dropped or failed /api/chat must clear the placeholder and tell the user.

const { launch, composer, BASE } = require('./lib.cjs');
(async()=>{let fails=0;
for (const mode of ['abort','http500']) for (const device of ['desktop','pixel7']) {
  const s=await launch({device});const p=s.page;
  await p.route('**/api/chat',r=>{if(r.request().method()!=='POST')return r.continue(); return mode==='abort'?r.abort():r.fulfill({status:500,contentType:'application/json',body:'{"error":"stub failure"}'});});
  await p.route('**/api/title',r=>r.fulfill({status:200,contentType:'application/json',body:'{"title":"t"}'}));
  await p.goto(BASE+'/',{waitUntil:'domcontentloaded'});const box=composer(p);await box.waitFor({timeout:40000});await p.waitForTimeout(1500);
  await box.click();await box.fill('drop probe 7');
  if(device==='desktop') await box.press('Enter'); else await p.getByRole('button',{name:'Send prompt'}).tap();
  await p.waitForTimeout(1500);
  const toast=await p.getByText(/could not be sent/i).locator('visible=true').count();
  await p.waitForTimeout(4500);
  const searching=await p.getByText(/Searching the knowledge base/i).locator('visible=true').count();
  const thinkingDom=await p.locator('[data-role="assistant"]').count();
  const userKept=await p.locator('[data-role="user"]').count();
  const ok=searching===0&&toast>0;if(!ok)fails++;
  console.log(`${ok?'PASS':'FAIL'} ${mode} ${device}: searching ${searching}, assistant rows ${thinkingDom}, error toast ${toast}, user message kept ${userKept}`);
  await s.browser.close();}
process.exit(fails?1:0)})();
