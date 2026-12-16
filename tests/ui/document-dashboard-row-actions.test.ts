import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { en } from '@/translations/en';
import { it as itStrings } from '@/translations/it';

const src = readFileSync('src/components/ui/document-dashboard.tsx', 'utf8');

// Finance N5: the globe and trash buttons of a stored-document row had no localized accessible name.
describe('document row actions', () => {
  it('URL and delete buttons carry localized aria-labels with the file name', () => {
    expect(src).toMatch(/aria-label=\{`\$\{doc\.external_url \? t\('editDocumentUrl'\) : t\('addDocumentUrl'\)\}: \$\{doc\.name\}`\}/);
    expect(src).toMatch(/aria-label=\{`\$\{t\('deleteDocument'\)\}: \$\{doc\.name\}`\}/);
    expect(src).not.toContain("{doc.external_url ? 'Edit URL' : 'Add URL'}");
  });

  it('the new keys exist in English and Italian', () => {
    for (const key of ['addDocumentUrl', 'editDocumentUrl', 'documentActions'] as const) {
      expect((en as Record<string, unknown>)[key], key).toBeTruthy();
      expect((itStrings as Record<string, unknown>)[key], key).toBeTruthy();
    }
  });
});

// Legal N3: on a 390 px phone the name column was 54-60 px of a 285 px table and names wrapped to 7-10 lines.
describe('document table on phones', () => {
  it('the status column shows only its dot below sm, its text stays for screen readers', () => {
    expect(src).toMatch(/className="sr-only sm:not-sr-only[^"]*"[^>]*>\s*\{t\('docStatus'\)\}/);
    expect(src).toMatch(/<span className="sr-only sm:not-sr-only text-xs font-medium/);
  });

  it('status and action columns are narrow below sm and keep their widths from sm up', () => {
    expect(src).toContain('w-8 sm:w-[var(--doc-status-w)]');
    expect(src).toContain('w-11 sm:w-[var(--doc-actions-w)]');
    expect(src).toContain('flex flex-col sm:flex-row items-center justify-center gap-1');
  });

  it('names stay whole (no truncation)', () => {
    expect(src).toMatch(/whitespace-normal break-all"\s*\n\s*style=\{\{ maxWidth: `\$\{columnWidths\.name\}px` \}\}\s*\n\s*title=\{doc\.name\}/);
  });
});
