import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { COMPOSER_LONG_VALUE_CHARS, isRefusedComposerValue } from '@/lib/chat-composer-state';

const root = path.resolve(__dirname, '../..');
const src = readFileSync(path.join(root, 'src/components/ui/chat-input.tsx'), 'utf8');

const longText = (extra: string) => {
  let text = extra;
  let i = 0;
  while (text.length <= COMPOSER_LONG_VALUE_CHARS) text += `Neutral sample line ${i++} for the paste check.\n`;
  return text;
};

describe('a text paste lands where the caret is', () => {
  it('leaves the caret where the browser put it after a paste (no jump to the end, no scroll to the bottom)', () => {
    const paste = src.slice(src.indexOf('const handlePaste = (e: ClipboardEvent)'), src.indexOf("textarea.addEventListener('paste', handlePaste)"));
    expect(paste.length).toBeGreaterThan(0);
    expect(paste).not.toMatch(/setShouldMoveCaret\(/);
  });

  it('shows a long pasted text instead of an empty field while the state holds it', () => {
    const textarea = src.slice(src.indexOf('<textarea\n'), src.indexOf('/>', src.indexOf('<textarea\n')));
    expect(textarea).toMatch(/value=\{isGenerating3D \? "" : input\}/);
  });
});

describe('long composer values', () => {
  it('accepts long text that only mentions base64 or data:', () => {
    expect(isRefusedComposerValue(longText('The field is encoded as base64 and the metadata: header follows.\n'))).toBe(false);
  });

  it('still refuses an inline base64 data URL pasted as text', () => {
    expect(isRefusedComposerValue(longText('data:image/png;base64,iVBORw0KGgo'))).toBe(true);
    expect(isRefusedComposerValue(longText('data:application/octet-stream;base64,AAAA'))).toBe(true);
  });

  it('never refuses a value at or under the limit', () => {
    expect(isRefusedComposerValue('data:image/png;base64,iVBORw0KGgo')).toBe(false);
  });
});
