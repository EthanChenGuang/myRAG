import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (rel: string) => readFileSync(path.resolve(__dirname, '../../src/components/ui', rel), 'utf8');

describe('chat UI ships no debug disclosure blocks', () => {
  it.each(['mcp-tool-box.tsx', 'sources-sidebar.tsx', 'notification-sound.tsx'])('%s has no "Debug Info" block', (file) => {
    expect(read(file)).not.toMatch(/Debug Info/);
  });
});
