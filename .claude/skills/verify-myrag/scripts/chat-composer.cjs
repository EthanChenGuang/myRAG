#!/usr/bin/env node
// Chat composer checks against a running build with /api/chat stubbed (no model call, no data written).
// Usage: node chat-composer.cjs [checkId ...]
const { composer, OUT, launch, openChat, stubChat, stubSideCalls, sendButton, stopButton, runSuite, assert } = require('./lib.cjs');
const path = require('node:path');

async function withChat(answers, fn, opts = {}) {
  const s = await launch({ mobile: opts.mobile });
  try {
    await stubSideCalls(s.page);
    const reqs = await stubChat(s.page, answers, opts);
    const box = await openChat(s.page);
    return await fn({ ...s, box, reqs });
  } catch (e) {
    await s.page.screenshot({ path: path.join(OUT, `fail-${opts.id || 'chat'}.png`) }).catch(() => {});
    throw e;
  } finally {
    await s.browser.close();
  }
}

const lastUserText = (r) => {
  const msgs = r && r.messages ? r.messages : [];
  const u = [...msgs].reverse().find((m) => m.role === 'user');
  if (!u) return null;
  return (u.parts || []).filter((p) => p.type === 'text').map((p) => p.text).join('') || u.content || null;
};
const waitReqs = async (page, reqs, n, ms = 8000) => {
  const t = Date.now();
  while (reqs.length < n && Date.now() - t < ms) await page.waitForTimeout(100);
  return reqs.length;
};

const checks = {
  'send-button-appears': (id) => withChat(['Answer one.'], async ({ page, box }) => {
    assert(!(await sendButton(page).isVisible().catch(() => false)), 'send button visible with an empty box (expected mic/voice instead)');
    await box.fill('First question');
    await sendButton(page).waitFor({ timeout: 5000 });
    assert(await sendButton(page).isEnabled(), 'send button disabled with text in the box');
  }, { id }),

  'click-send': (id) => withChat(['Answer one.'], async ({ page, box, reqs }) => {
    await box.fill('First question');
    await sendButton(page).click();
    await waitReqs(page, reqs, 1);
    assert(reqs.length === 1, `expected 1 /api/chat request, got ${reqs.length}`);
    assert(lastUserText(reqs[0]) === 'First question', `request carried ${JSON.stringify(lastUserText(reqs[0]))}`);
    await page.getByText('Answer one.').first().waitFor({ timeout: 10000 });
    const v = await composer(page).inputValue();
    assert(v === '', `input not cleared after send: ${JSON.stringify(v)}`);
  }, { id }),

  'enter-sends': (id) => withChat(['Answer one.'], async ({ page, box, reqs }) => {
    await box.fill('Enter question');
    await box.press('Enter');
    await waitReqs(page, reqs, 1);
    assert(reqs.length === 1, `Enter sent ${reqs.length} requests`);
    await page.getByText('Answer one.').first().waitFor({ timeout: 10000 });
  }, { id }),

  'shift-enter-newline': (id) => withChat(['x'], async ({ page, box, reqs }) => {
    await box.click();
    await page.keyboard.type('line one');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('line two');
    await page.waitForTimeout(500);
    assert(reqs.length === 0, 'Shift+Enter sent the message');
    const v = await box.inputValue();
    assert(v === 'line one\nline two', `value ${JSON.stringify(v)}`);
  }, { id }),

  'ime-enter-does-not-send': (id) => withChat(['x'], async ({ page, box, reqs }) => {
    await box.fill('nihao');
    // The Enter that confirms an IME candidate: isComposing true (Chrome/Firefox) and keyCode 229.
    await box.evaluate((el) => {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 229, which: 229, isComposing: true, bubbles: true, cancelable: true }));
    });
    await page.waitForTimeout(800);
    assert(reqs.length === 0, 'Enter during IME composition sent the half-typed message');
    assert((await box.inputValue()) === 'nihao', 'composition text lost');
  }, { id }),

  'chinese-text-roundtrip': (id) => withChat(['好的，收到。'], async ({ page, box, reqs }) => {
    await box.click();
    await page.keyboard.insertText('你好，请总结一下这份文件');
    await box.press('Enter');
    await waitReqs(page, reqs, 1);
    assert(lastUserText(reqs[0]) === '你好，请总结一下这份文件', `request carried ${JSON.stringify(lastUserText(reqs[0]))}`);
    await page.getByText('好的，收到。').first().waitFor({ timeout: 10000 });
  }, { id }),

  'whitespace-not-sendable': (id) => withChat(['x'], async ({ page, box, reqs }) => {
    await box.fill('   \n  ');
    await page.waitForTimeout(300);
    const visible = await sendButton(page).isVisible().catch(() => false);
    if (visible) assert(await sendButton(page).isDisabled(), 'send enabled for whitespace');
    await box.press('Enter');
    await page.waitForTimeout(600);
    assert(reqs.length === 0, 'whitespace-only message was sent');
  }, { id }),

  'second-message-after-answer': (id) => withChat(['Answer one.', 'Answer two.'], async ({ page, box, reqs }) => {
    await box.fill('Q1');
    await box.press('Enter');
    await page.getByText('Answer one.').first().waitFor({ timeout: 10000 });
    const b2 = composer(page);
    await page.waitForTimeout(500);
    await b2.fill('Q2');
    await sendButton(page).waitFor({ timeout: 5000 });
    assert(await sendButton(page).isEnabled(), 'send button disabled for the second message');
    await sendButton(page).click();
    await waitReqs(page, reqs, 2);
    assert(reqs.length === 2, `second send produced ${reqs.length} total requests`);
    await page.getByText('Answer two.').first().waitFor({ timeout: 10000 });
  }, { id }),

  'send-after-answer-with-status-words': (id) => withChat(['The processing step is still loading while generating the report.', 'Answer two.'], async ({ page, box, reqs }) => {
    await box.fill('Q1');
    await box.press('Enter');
    await page.getByText('The processing step').first().waitFor({ timeout: 10000 });
    await page.waitForTimeout(800);
    const b2 = composer(page);
    await b2.fill('Q2');
    await sendButton(page).waitFor({ timeout: 5000 });
    assert(await sendButton(page).isEnabled(), 'send button stuck disabled after an answer containing processing/loading/generating');
  }, { id }),

  'stop-while-streaming': (id) => withChat(['Slow answer.', 'Answer two.'], async ({ page, box, reqs }) => {
    await box.fill('Q1');
    await box.press('Enter');
    await stopButton(page).waitFor({ timeout: 5000 });
    await stopButton(page).click();
    await page.waitForTimeout(1500);
    assert(!(await stopButton(page).isVisible().catch(() => false)), 'still shows Stop after clicking it');
    const b2 = composer(page);
    await b2.fill('Q2');
    await sendButton(page).waitFor({ timeout: 5000 });
    assert(await sendButton(page).isEnabled(), 'cannot send after stopping');
  }, { id, slowMs: 4000 }),

  'type-while-streaming': (id) => withChat(['Slow answer.'], async ({ page, box }) => {
    await box.fill('Q1');
    await box.press('Enter');
    await stopButton(page).waitFor({ timeout: 5000 });
    const b2 = composer(page);
    assert(await b2.isEnabled(), 'textarea disabled while a response streams');
    await b2.fill('next question draft');
    await b2.press('Enter');
    assert((await b2.inputValue()) === 'next question draft', 'draft lost or newline added on Enter while streaming');
  }, { id, slowMs: 3000 }),

  'paste-text': (id) => withChat(['x'], async ({ page, box }) => {
    await box.click();
    await page.evaluate(() => navigator.clipboard.writeText('pasted paragraph of text'));
    await page.keyboard.press('Control+V');
    await page.waitForTimeout(400);
    const v = await box.inputValue();
    assert(v === 'pasted paragraph of text', `after paste value=${JSON.stringify(v)}`);
  }, { id }),

  'paste-long-text': (id) => withChat(['Long answer.'], async ({ page, box, reqs }) => {
    const long = 'Synthetic paragraph for a long paste. '.repeat(400); // ~15k chars
    await box.click();
    await page.evaluate((t) => navigator.clipboard.writeText(t), long);
    await page.keyboard.press('Control+V');
    await page.waitForTimeout(600);
    const v = await box.inputValue();
    assert(v.length === long.length, `textarea shows ${v.length} of ${long.length} pasted characters`);
    await box.press('Enter');
    await waitReqs(page, reqs, 1);
    assert(reqs.length === 1 && (lastUserText(reqs[0]) || '').length === long.length, `long paste sent ${reqs.length} req, ${(lastUserText(reqs[0]) || '').length} chars`);
  }, { id }),

  'server-error-recovers': (id) => withChat([{ status: 500, error: 'stub failure' }, 'Answer two.'], async ({ page, box, reqs }) => {
    await box.fill('Q1');
    await box.press('Enter');
    await waitReqs(page, reqs, 1);
    await page.waitForTimeout(2000);
    const b2 = composer(page);
    await b2.fill('Q2');
    await sendButton(page).waitFor({ timeout: 5000 });
    assert(await sendButton(page).isEnabled(), 'send disabled after a failed request');
    await sendButton(page).click();
    await waitReqs(page, reqs, 2);
    await page.getByText('Answer two.').first().waitFor({ timeout: 10000 });
  }, { id }),

  'copy-answer': (id) => withChat(['Copy me exactly.'], async ({ page, box }) => {
    await box.fill('Q1');
    await box.press('Enter');
    await page.getByText('Copy me exactly.').first().waitFor({ timeout: 10000 });
    await page.waitForTimeout(800);
    const copy = page.getByRole('button', { name: 'Copy', exact: true }).last();
    await copy.click();
    await page.waitForTimeout(400);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    assert(clip.includes('Copy me exactly.'), `clipboard=${JSON.stringify(clip.slice(0, 80))}`);
  }, { id }),

  'mobile-send': (id) => withChat(['Mobile answer.'], async ({ page, box, reqs }) => {
    await box.tap();
    await box.fill('Mobile question');
    await sendButton(page).waitFor({ timeout: 5000 });
    await sendButton(page).tap();
    await waitReqs(page, reqs, 1);
    assert(reqs.length === 1, `tap sent ${reqs.length} requests`);
    await page.getByText('Mobile answer.').first().waitFor({ timeout: 10000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(overflow <= 0, `horizontal overflow ${overflow}px at 390px`);
    await page.screenshot({ path: require('node:path').join(OUT, 'mobile-after-send.png') });
  }, { id, mobile: true }),

  'model-picker': (id) => withChat(['ok'], async ({ page, box, reqs }) => {
    const pill = page.getByRole('button', { name: /Select AI model/ }).first();
    const before = (await pill.getAttribute('aria-label')) || '';
    await pill.click();
    await page.waitForTimeout(500);
    const options = page.getByRole('option');
    let n = await options.count();
    let picked = null;
    if (n > 1) { picked = (await options.nth(1).innerText()).split('\n')[0]; await options.nth(1).click(); }
    else {
      const items = page.locator('[role="menuitem"], [role="menuitemradio"], [cmdk-item], [role="menu"] button');
      n = await items.count();
      assert(n > 1, 'model list opened with fewer than 2 choices');
      picked = (await items.nth(1).innerText()).split('\n')[0]; await items.nth(1).click();
    }
    await page.waitForTimeout(400);
    const after = (await pill.getAttribute('aria-label')) || '';
    assert(after !== before, `model pill unchanged after picking ${picked}: ${after}`);
    await box.fill('Q');
    await box.press('Enter');
    await waitReqs(page, reqs, 1);
    const b = reqs[0] || {}; const sent = JSON.stringify(b).match(/"(?:model|selectedModel|modelId)":"([^"]+)"/); assert(sent, 'request carries no model field: keys=' + Object.keys(b).join(',') + ' data=' + Object.keys(b.data || {}).join(',')); return `picked ${picked}; request model=${sent[1]}`;
  }, { id }),
};

runSuite('chat-composer', checks, process.argv.slice(2).length ? process.argv.slice(2) : null).then((f) => process.exit(f ? 1 : 0));
