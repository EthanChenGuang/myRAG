import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Finance N3 / legal N1: signed-out pages (and /auth) fetched GET /api/mcp/tools on mount and logged a 401.
describe('MCP tools fetch waits for a signed-in user', () => {
  it.each([
    ['src/components/ui/mcp-tools-button.tsx'],
    ['src/components/ui/mcp-provider-selector.tsx'],
  ])('%s gates its mount fetch on the session', (file) => {
    const src = readFileSync(file, 'utf8');
    expect(src).toContain("useAuth()");
    expect(src).toMatch(/const canLoadTools = !isAuthEnabled \|\| !!user/);
    expect(src).toMatch(/if \(!canLoadTools\) return;/);
  });
});
