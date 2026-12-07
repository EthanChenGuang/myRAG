// Local build only (launch.sh). Needs slow-sse-server.mjs on 127.0.0.1:5555 (ALL_LONG=1 for a long first turn).
// Usage: VERIFY_BASE_URL=http://127.0.0.1:3100 node stop-local.cjs <desktop|pixel7|iphone15> <turns 1|2>
// D1 repro on a local build: turn 1 completes, turn 2 streams slowly; press Stop mid-stream and watch the assistant messages.

const { launch, composer, BASE } = require('./lib.cjs');
(async()=>{const device=process.argv[2]||'desktop';const s=await launch({device});const p=s.page;
await p.route('**/api/chat',r=>r.request().method()==='POST'?r.continue({url:'http://127.0.0.1:5555/'}):r.continue());
await p.route('**/api/title',r=>r.fulfill({status:200,contentType:'application/json',body:'{"title":"t"}'}));
await p.goto(BASE+'/',{waitUntil:'domcontentloaded'});const box=composer(p);await box.waitFor({timeout:40000});await p.waitForTimeout(1500);
const asst=()=>p.locator('[data-role="assistant"]');
const send=async(t)=>{await box.click();await box.fill(t);if(device==='desktop')await box.press('Enter');else await p.getByRole('button',{name:'Send prompt'}).tap();};
const turns=Number(process.argv[3]||2);
if(turns===2){await send('first question');await p.getByText('First answer complete.').waitFor({timeout:15000});await p.waitForTimeout(1500);}
await send('second question');
await p.waitForTimeout(1500);
const pre={asst:await asst().count(),last:(await asst().last().innerText()).length};
await p.getByRole('button',{name:'Stop generating'}).click();
await p.waitForTimeout(400);const post={asst:await asst().count(),last:(await asst().last().innerText()).length};
await p.waitForTimeout(9000);const late={asst:await asst().count(),last:(await asst().last().innerText()).length};
const ok=post.asst===pre.asst&&post.last>0&&late.asst===post.asst;
console.log(`${ok?'PASS':'FAIL'} ${JSON.stringify({device,turns,pre,post,late})}`);if(!ok)process.exitCode=1;
await s.browser.close();})();
