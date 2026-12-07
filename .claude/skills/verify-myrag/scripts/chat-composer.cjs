#!/usr/bin/env node
// Chat composer checks against a running build with /api/chat stubbed (no model call, no data written).
// Usage: node chat-composer.cjs [checkId ...]
const { isPhone, press, composer, OUT, launch, openChat, stubChat, stubSideCalls, sendButton, stopButton, runSuite, assert } = require('./lib.cjs');
const path = require('node:path');

async function withChat(answers, fn, opts = {}) {
  const s = await launch({ mobile: opts.mobile });
  try {
    await stubSideCalls(s.page);
    const reqs = await stubChat(s.page, answers, opts);
    const box = await openChat(s.page);
    return await fn({ ...s, box, reqs, act: (loc) => press(s, loc), phone: isPhone(s),
      // Touch keyboards: Enter inserts a newline (chat-composer-state getComposerEnterAction); a phone user taps Send.
      submit: (b) => (isPhone(s) ? press(s, sendButton(s.page)) : b.press('Enter')) });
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
  'send-button-appears': (id) => withChat(['Answer one.'], async ({ page, box, act, phone, submit }) => {
    assert(!(await sendButton(page).isVisible().catch(() => false)), 'send button visible with an empty box (expected mic/voice instead)');
    await box.fill('First question');
    await sendButton(page).waitFor({ timeout: 5000 });
    assert(await sendButton(page).isEnabled(), 'send button disabled with text in the box');
  }, { id }),

  'click-send': (id) => withChat(['Answer one.'], async ({ page, box, reqs, act, phone, submit }) => {
    await box.fill('First question');
    await act(sendButton(page));
    await waitReqs(page, reqs, 1);
    assert(reqs.length === 1, `expected 1 /api/chat request, got ${reqs.length}`);
    assert(lastUserText(reqs[0]) === 'First question', `request carried ${JSON.stringify(lastUserText(reqs[0]))}`);
    await page.getByText('Answer one.').first().waitFor({ timeout: 10000 });
    const v = await composer(page).inputValue();
    assert(v === '', `input not cleared after send: ${JSON.stringify(v)}`);
  }, { id }),

  'enter-sends': (id) => withChat(['Answer one.'], async ({ page, box, reqs, act, phone, submit }) => {
    await box.fill('Enter question');
    await box.press('Enter');
    if (phone) {
      await page.waitForTimeout(800);
      assert(reqs.length === 0, `Enter on a touch keyboard sent ${reqs.length} requests (expected a newline)`);
      assert((await box.inputValue()) === 'Enter question\n', `Enter on a touch keyboard left ${JSON.stringify(await box.inputValue())}`);
      return 'touch: Enter = newline, no send';
    }
    await waitReqs(page, reqs, 1);
    assert(reqs.length === 1, `Enter sent ${reqs.length} requests`);
    await page.getByText('Answer one.').first().waitFor({ timeout: 10000 });
  }, { id }),

  'shift-enter-newline': (id) => withChat(['x'], async ({ page, box, reqs, act, phone, submit }) => {
    await act(box);
    await page.keyboard.type('line one');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('line two');
    await page.waitForTimeout(500);
    assert(reqs.length === 0, 'Shift+Enter sent the message');
    const v = await box.inputValue();
    assert(v === 'line one\nline two', `value ${JSON.stringify(v)}`);
  }, { id }),

  'ime-enter-does-not-send': (id) => withChat(['x'], async ({ page, box, reqs, act, phone, submit }) => {
    await box.fill('nihao');
    // The Enter that confirms an IME candidate: isComposing true (Chrome/Firefox) and keyCode 229.
    await box.evaluate((el) => {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 229, which: 229, isComposing: true, bubbles: true, cancelable: true }));
    });
    await page.waitForTimeout(800);
    assert(reqs.length === 0, 'Enter during IME composition sent the half-typed message');
    assert((await box.inputValue()) === 'nihao', 'composition text lost');
  }, { id }),

  'chinese-text-roundtrip': (id) => withChat(['好的，收到。'], async ({ page, box, reqs, act, phone, submit }) => {
    await act(box);
    await page.keyboard.insertText('你好，请总结一下这份文件');
    await submit(box);
    await waitReqs(page, reqs, 1);
    assert(lastUserText(reqs[0]) === '你好，请总结一下这份文件', `request carried ${JSON.stringify(lastUserText(reqs[0]))}`);
    await page.getByText('好的，收到。').first().waitFor({ timeout: 10000 });
  }, { id }),

  'whitespace-not-sendable': (id) => withChat(['x'], async ({ page, box, reqs, act, phone, submit }) => {
    await box.fill('   \n  ');
    await page.waitForTimeout(300);
    const visible = await sendButton(page).isVisible().catch(() => false);
    if (visible) assert(await sendButton(page).isDisabled(), 'send enabled for whitespace');
    await box.press('Enter'); // no Send button for whitespace; Enter is the only path on every device
    await page.waitForTimeout(600);
    assert(reqs.length === 0, 'whitespace-only message was sent');
  }, { id }),

  'second-message-after-answer': (id) => withChat(['Answer one.', 'Answer two.'], async ({ page, box, reqs, act, phone, submit }) => {
    await box.fill('Q1');
    await submit(box);
    await page.getByText('Answer one.').first().waitFor({ timeout: 10000 });
    const b2 = composer(page);
    await page.waitForTimeout(500);
    await b2.fill('Q2');
    await sendButton(page).waitFor({ timeout: 5000 });
    assert(await sendButton(page).isEnabled(), 'send button disabled for the second message');
    await act(sendButton(page));
    await waitReqs(page, reqs, 2);
    assert(reqs.length === 2, `second send produced ${reqs.length} total requests`);
    await page.getByText('Answer two.').first().waitFor({ timeout: 10000 });
  }, { id }),

  'send-after-answer-with-status-words': (id) => withChat(['The processing step is still loading while generating the report.', 'Answer two.'], async ({ page, box, reqs, act, phone, submit }) => {
    await box.fill('Q1');
    await submit(box);
    await page.getByText('The processing step').first().waitFor({ timeout: 10000 });
    await page.waitForTimeout(800);
    const b2 = composer(page);
    await b2.fill('Q2');
    await sendButton(page).waitFor({ timeout: 5000 });
    assert(await sendButton(page).isEnabled(), 'send button stuck disabled after an answer containing processing/loading/generating');
  }, { id }),

  'stop-while-streaming': (id) => withChat(['Slow answer.', 'Answer two.'], async ({ page, box, reqs, act, phone, submit }) => {
    await box.fill('Q1');
    await submit(box);
    await stopButton(page).waitFor({ timeout: 5000 });
    await act(stopButton(page));
    await page.waitForTimeout(1500);
    assert(!(await stopButton(page).isVisible().catch(() => false)), 'still shows Stop after clicking it');
    const b2 = composer(page);
    await b2.fill('Q2');
    await sendButton(page).waitFor({ timeout: 5000 });
    assert(await sendButton(page).isEnabled(), 'cannot send after stopping');
  }, { id, slowMs: 4000 }),

  'type-while-streaming': (id) => withChat(['Slow answer.'], async ({ page, box, act, phone, submit }) => {
    await box.fill('Q1');
    await submit(box);
    await stopButton(page).waitFor({ timeout: 5000 });
    const b2 = composer(page);
    assert(await b2.isEnabled(), 'textarea disabled while a response streams');
    await b2.fill('next question draft');
    await b2.press('Enter');
    const want = phone ? 'next question draft\n' : 'next question draft';
    assert((await b2.inputValue()) === want, `draft after Enter while streaming: ${JSON.stringify(await b2.inputValue())}`);
  }, { id, slowMs: 3000 }),

  'paste-text': (id) => withChat(['x'], async ({ page, box, act, phone, submit }) => {
    await act(box);
    await page.evaluate(() => navigator.clipboard.writeText('pasted paragraph of text'));
    await page.keyboard.press('Control+V');
    await page.waitForTimeout(400);
    const v = await box.inputValue();
    assert(v === 'pasted paragraph of text', `after paste value=${JSON.stringify(v)}`);
  }, { id }),

  'paste-long-text': (id) => withChat(['Long answer.'], async ({ page, box, reqs, act, phone, submit }) => {
    const long = 'Synthetic paragraph for a long paste. '.repeat(400); // ~15k chars
    await act(box);
    await page.evaluate((t) => navigator.clipboard.writeText(t), long);
    await page.keyboard.press('Control+V');
    await page.waitForTimeout(600);
    const v = await box.inputValue();
    assert(v.length === long.length, `textarea shows ${v.length} of ${long.length} pasted characters`);
    await submit(box);
    await waitReqs(page, reqs, 1);
    assert(reqs.length === 1 && (lastUserText(reqs[0]) || '') === long.trim(), `long paste sent ${reqs.length} req, ${(lastUserText(reqs[0]) || '').length} chars`);
  }, { id }),

  'server-error-recovers': (id) => withChat([{ status: 500, error: 'stub failure' }, 'Answer two.'], async ({ page, box, reqs, act, phone, submit }) => {
    await box.fill('Q1');
    await submit(box);
    await waitReqs(page, reqs, 1);
    await page.waitForTimeout(2000);
    const b2 = composer(page);
    await b2.fill('Q2');
    await sendButton(page).waitFor({ timeout: 5000 });
    assert(await sendButton(page).isEnabled(), 'send disabled after a failed request');
    await act(sendButton(page));
    await waitReqs(page, reqs, 2);
    await page.getByText('Answer two.').first().waitFor({ timeout: 10000 });
  }, { id }),

  'copy-answer': (id) => withChat(['Copy me exactly.'], async ({ page, box, act, phone, submit }) => {
    await box.fill('Q1');
    await submit(box);
    await page.getByText('Copy me exactly.').first().waitFor({ timeout: 10000 });
    await page.waitForTimeout(800);
    const copy = page.getByRole('button', { name: 'Copy', exact: true }).last();
    await act(copy);
    await page.waitForTimeout(400);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    assert(clip.includes('Copy me exactly.'), `clipboard=${JSON.stringify(clip.slice(0, 80))}`);
  }, { id }),

  'mobile-send': (id) => withChat(['Mobile answer.'], async ({ page, box, reqs, act, phone, submit }) => {
    await act(box);
    await box.fill('Mobile question');
    await sendButton(page).waitFor({ timeout: 5000 });
    await act(sendButton(page));
    await waitReqs(page, reqs, 1);
    assert(reqs.length === 1, `tap sent ${reqs.length} requests`);
    await page.getByText('Mobile answer.').first().waitFor({ timeout: 10000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(overflow <= 0, `horizontal overflow ${overflow}px at 390px`);
    await page.screenshot({ path: require('node:path').join(OUT, 'mobile-after-send.png') });
  }, { id, mobile: true }),

  'model-picker': (id) => withChat(['ok'], async ({ page, box, reqs, act, phone, submit }) => {
    if (phone) await act(box); // the idle phone composer is a one-line capsule; focusing it shows the tool row
    const pill = page.getByRole('button', { name: /Select AI model/ }).locator('visible=true').first();
    const before = (await pill.getAttribute('aria-label')) || '';
    await act(pill);
    await page.waitForTimeout(500);
    const options = page.getByRole('option');
    let n = await options.count();
    let picked = null;
    if (n > 1) { picked = (await options.nth(1).innerText()).split('\n')[0]; await act(options.nth(1)); }
    else {
      const items = page.locator('[role="menuitem"], [role="menuitemradio"], [cmdk-item], [role="menu"] button');
      n = await items.count();
      assert(n > 1, 'model list opened with fewer than 2 choices');
      picked = (await items.nth(1).innerText()).split('\n')[0]; await act(items.nth(1));
    }
    await page.waitForTimeout(400);
    const after = (await pill.getAttribute('aria-label')) || '';
    assert(after !== before, `model pill unchanged after picking ${picked}: ${after}`);
    await box.fill('Q');
    await submit(box);
    await waitReqs(page, reqs, 1);
    const b = reqs[0] || {}; const sent = JSON.stringify(b).match(/"(?:model|selectedModel|modelId)":"([^"]+)"/); assert(sent, 'request carries no model field: keys=' + Object.keys(b).join(',') + ' data=' + Object.keys(b.data || {}).join(',')); return `picked ${picked}; request model=${sent[1]}`;
  }, { id }),

  'keyboard-open-keeps-composer-visible': (id) => withChat(['Keyboard answer.'], async ({ page, box, reqs, act, phone, submit }) => {
    if (!phone) return 'skipped (desktop)';
    const vp = page.viewportSize();
    await act(box);
    // The on-screen keyboard: shrink the viewport the way a phone does when the keyboard opens.
    await page.setViewportSize({ width: vp.width, height: Math.round(vp.height * 0.55) });
    await page.waitForTimeout(500);
    await box.fill('Typed with the keyboard open');
    await sendButton(page).waitFor({ timeout: 5000 });
    const inView = await page.evaluate(() => {
      const ta = [...document.querySelectorAll('textarea')].find((t) => t.offsetParent && t.placeholder);
      const btn = document.querySelector('button[aria-label="Send prompt"]');
      const r1 = ta.getBoundingClientRect(); const r2 = btn.getBoundingClientRect();
      return { ta: r1.bottom <= innerHeight && r1.top >= 0, btn: r2.bottom <= innerHeight && r2.top >= 0, h: innerHeight, taBottom: Math.round(r1.bottom), btnBottom: Math.round(r2.bottom) };
    });
    assert(inView.ta && inView.btn, `with the keyboard open (height ${inView.h}) composer bottom ${inView.taBottom}, send bottom ${inView.btnBottom}`);
    await act(sendButton(page));
    const t = Date.now(); while (!reqs.length && Date.now() - t < 8000) await page.waitForTimeout(100);
    assert(reqs.length === 1, 'tap on Send with the keyboard open sent nothing');
    await page.setViewportSize(vp);
  }, { id }),

  'long-unbroken-answer-no-overflow': (id) => withChat(['See https://example.invalid/' + 'averyveryverylongpathsegment'.repeat(12) + ' and `' + 'x'.repeat(300) + '`'], async ({ page, box, act, submit }) => {
    await box.fill('Q');
    await submit(box);
    await page.getByText(/See https/).first().waitFor({ timeout: 10000 });
    await page.waitForTimeout(500);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.screenshot({ path: require('node:path').join(OUT, `${id}.png`) });
    assert(overflow <= 1, `horizontal overflow ${overflow}px after an answer with a long URL and a long inline code span`);
  }, { id }),

  'scroll-long-conversation': (id) => withChat([Array.from({ length: 80 }, (_, i) => `Line ${i + 1} of a long answer.`).join('\n\n'), 'Second.'], async ({ page, box, reqs, act, submit }) => {
    await box.fill('Q1');
    await submit(box);
    await page.getByText('Line 80 of a long answer.').waitFor({ timeout: 10000 });
    await page.waitForTimeout(600);
    // Scroll to the top of the conversation the way a swipe would: on the scroll container, not the window.
    const scrolled = await page.evaluate(() => {
      const el = [...document.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 200 && /(auto|scroll)/.test(getComputedStyle(e).overflowY));
      if (!el) return null;
      el.scrollTop = 0; return el.scrollTop;
    });
    assert(scrolled !== null, 'no scrollable conversation container');
    await page.waitForTimeout(400);
    assert(await page.getByText('Line 1 of a long answer.').isVisible(), 'top of the answer not visible after scrolling up');
    const b2 = composer(page);
    assert(await b2.isVisible(), 'composer not visible after scrolling up');
    await b2.fill('Q2');
    await act(sendButton(page));
    const t = Date.now(); while (reqs.length < 2 && Date.now() - t < 8000) await page.waitForTimeout(100);
    assert(reqs.length === 2, 'could not send after scrolling up');
  }, { id }),

  'send-tap-target-size': (id) => withChat(['x'], async ({ page, box, phone, submit }) => {
    await box.fill('Q');
    const bb = await sendButton(page).boundingBox();
    assert(bb, 'no send button');
    const min = Math.min(bb.width, bb.height);
    assert(!phone || min >= 32, `send button ${bb.width}x${bb.height}px is below 32px on a phone`);
    return `${Math.round(bb.width)}x${Math.round(bb.height)}px${phone && min < 44 ? ' (below the 44px guideline)' : ''}`;
  }, { id }),
};

runSuite('chat-composer', checks, process.argv.slice(2).length ? process.argv.slice(2) : null).then((f) => process.exit(f ? 1 : 0));
