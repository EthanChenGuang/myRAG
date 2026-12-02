import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, test } from 'vitest';

const FILE = fileURLToPath(new URL('../../src/components/ui/chat-message.tsx', import.meta.url));

function componentLines(source: string, name: string): { start: number; end: number } {
  const lines = source.split('\n');
  const start = lines.findIndex((line) => line.startsWith(`const ${name} = React.memo(`));
  const end = lines.findIndex((line) => line.startsWith(`${name}.displayName`));
  if (start < 0 || end < start) throw new Error(`${name} not found`);
  return { start: start + 1, end: end + 1 };
}

describe('TextPartRenderer', () => {
  test('calls every hook before its early returns (react-hooks/rules-of-hooks)', async () => {
    const source = readFileSync(FILE, 'utf8');
    const { start, end } = componentLines(source, 'TextPartRenderer');
    const eslint = new ESLint({ ignore: false });
    const [result] = await eslint.lintFiles([FILE]);
    const inComponent = result.messages.filter(
      (m) => m.ruleId === 'react-hooks/rules-of-hooks' && m.line >= start && m.line <= end,
    );
    expect(inComponent.map((m) => `${m.line}: ${m.message}`)).toEqual([]);
  });
});
