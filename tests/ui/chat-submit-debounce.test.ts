import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isDuplicateSubmit, SUBMIT_DEDUPE_WINDOW_MS } from '@/lib/chat-composer-state';

const root = path.resolve(__dirname, '../..');
const src = readFileSync(path.join(root, 'src/components/ui/chat-input.tsx'), 'utf8');

describe('rapid resubmission guard', () => {
  it('drops a double click of the same message', () => {
    expect(isDuplicateSubmit({ now: 1500, last: { at: 1000, text: 'same question' }, text: 'same question' })).toBe(true);
  });

  it('never drops a different message, even right after the previous answer', () => {
    expect(isDuplicateSubmit({ now: 1500, last: { at: 1000, text: 'first question' }, text: 'follow-up' })).toBe(false);
  });

  it('lets the same text through again once the window has passed', () => {
    expect(isDuplicateSubmit({ now: 1000 + SUBMIT_DEDUPE_WINDOW_MS, last: { at: 1000, text: 'q' }, text: 'q' })).toBe(false);
    expect(isDuplicateSubmit({ now: 1000, last: null, text: 'q' })).toBe(false);
  });

  it('handleFormSubmit uses the text-aware guard, not a bare 2 s time window', () => {
    const submit = src.slice(src.indexOf('Add a debounce flag to prevent duplicate submissions'), src.indexOf("console.log('Form submit initiated"));
    expect(submit).toMatch(/isDuplicateSubmit\(/);
    expect(submit).not.toMatch(/now - lastSubmitTime < 2000/);
  });
});
