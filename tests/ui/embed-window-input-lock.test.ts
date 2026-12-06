import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const src = readFileSync(path.join(root, 'src/app/embed/window/page.tsx'), 'utf8');

// A disabled field drops focus and closes the phone keyboard after every question. The submit handler already refuses
// to send while an answer is pending, so the field stays editable and only the Send button waits.
describe('embed window input while an answer is pending', () => {
  const input = src.slice(src.indexOf('<input', src.indexOf('// Main chat interface')), src.indexOf('/>', src.indexOf('<input', src.indexOf('// Main chat interface'))));

  it('keeps the message field enabled', () => {
    expect(input).not.toMatch(/disabled=\{isLoading\}/);
  });

  it('still refuses to send while loading', () => {
    expect(src).toMatch(/if \(!text \|\| isLoading\) return;/);
    expect(src).toMatch(/disabled=\{isLoading \|\| !input\.trim\(\)\}/);
  });
});
