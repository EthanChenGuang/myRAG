import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const dashboard = readFileSync(path.join(root, 'src/components/ui/document-dashboard.tsx'), 'utf8');

// The stored-documents list was fetched once, when the toolbar button mounted. Documents added afterwards (a connector
// sync, an upload from another tab or device) stayed missing from the dashboard until the page was reloaded.
describe('document dashboard list', () => {
  const start = dashboard.indexOf('async function fetchDocuments()');
  const effectEnd = dashboard.indexOf('}, [', start);
  const deps = dashboard.slice(effectEnd, dashboard.indexOf(']', effectEnd) + 1);

  it('fetches again each time the dashboard opens', () => {
    expect(start).toBeGreaterThan(0);
    expect(deps).toMatch(/\bopen\b/);
  });
});
