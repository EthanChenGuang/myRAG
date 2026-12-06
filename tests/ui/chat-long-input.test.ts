import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isRefusedComposerValue } from '@/lib/chat-composer-state';

const root = path.resolve(__dirname, '../..');
const src = readFileSync(path.join(root, 'src/components/ui/chat-input.tsx'), 'utf8');

describe('long text in the composer', () => {
  const textarea = src.slice(src.indexOf('<textarea\n'), src.indexOf('/>', src.indexOf('<textarea\n')));

  it('shows text longer than 10,000 characters instead of an empty box', () => {
    expect(textarea).toMatch(/value=\{isGenerating3D \? "" : input\}/);
    expect(textarea).not.toMatch(/input\.length > 10000 \? ""/);
  });

  it('still refuses pasted image data in onChange', () => {
    const handler = src.slice(src.indexOf('const optimizedHandleInputChange'), src.indexOf('// Check if input is long for UI layout purposes'));
    expect(handler).toMatch(/if \(isRefusedComposerValue\(newValue\)\)/);
    expect(isRefusedComposerValue('x'.repeat(10001) + 'data:image/png;base64,AAAA')).toBe(true);
    expect(isRefusedComposerValue('x'.repeat(10001))).toBe(false);
  });
});
