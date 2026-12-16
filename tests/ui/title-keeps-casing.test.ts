import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { generateBasicTitle } from '@/lib/title-generator';

const root = path.resolve(__dirname, '../..');
const source = readFileSync(path.join(root, 'src/lib/title-generator.ts'), 'utf8');

const titleFor = (question: string) => generateBasicTitle([{ role: 'user', content: question }] as never[]);

// Verify 2026-12-08 (general site): generated titles were stored Title Cased and identifiers re-cased ("mxd4" -> "Mxd4").
describe('generated chat titles keep the casing the user and the model wrote', () => {
  beforeEach(() => { vi.spyOn(console, 'log').mockImplementation(() => {}); });

  it('a title built from the question keeps identifiers and common words as typed', () => {
    const title = titleFor('mxd4 calibration steps for the synthetic widget lab');
    expect(title).toContain('mxd4');
    expect(title).not.toContain('Mxd4');
    expect(title).not.toMatch(/Calibration|Steps|Widget/);
  });

  it('mixed-case names survive ("iPhone" stays "iPhone")', () => {
    const title = titleFor('pairing iPhone devices with the synthetic widget hub');
    expect(title).toContain('iPhone');
    expect(title).not.toContain('IPhone');
  });

  it('the prompt asks for natural casing and its English example is not Title Case', () => {
    expect(source).not.toMatch(/You generate: "TypeScript Benefits"/);
    expect(source).toMatch(/never Title Case every word/i);
  });
});
