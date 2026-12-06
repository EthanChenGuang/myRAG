import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as strings from '@/app/embed/embed-rating-strings';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

describe('embed window error screen', () => {
  const page = read('src/app/embed/window/page.tsx');
  const errorScreen = page.slice(page.indexOf('// Error state'), page.indexOf('// Main chat interface'));

  it('never shows configuration details or env var names to visitors', () => {
    expect(errorScreen).not.toMatch(/NEXT_PUBLIC_|myRAG server|Browser console|Configuration Error/);
    expect(errorScreen).not.toMatch(/\{error \|\|/);
  });

  it('shows a localized generic message (en, zh, it)', () => {
    const table = (strings as Record<string, unknown>).EMBED_UNAVAILABLE_STRINGS as Record<string, { title: string; body: string; retry: string }> | undefined;
    expect(table).toBeDefined();
    for (const locale of ['en', 'zh', 'it']) {
      expect(table?.[locale]?.title).toBeTruthy();
      expect(table?.[locale]?.body).toBeTruthy();
      expect(table?.[locale]?.retry).toBeTruthy();
    }
    expect(errorScreen).toMatch(/EMBED_UNAVAILABLE_STRINGS\[embedRatingLocale\(/);
  });

  it('keeps env var names in the server log with the [Embed] prefix and out of the live config response', () => {
    const live = read('src/app/api/config/embed/live/route.ts');
    expect(live).not.toMatch(/debug:\s*\{/);
    expect(live).toMatch(/console\.(warn|error)\('\[Embed\][^']*NEXT_PUBLIC_EMBED_ENABLED/);
  });
});
