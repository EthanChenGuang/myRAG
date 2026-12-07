import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const dashboard = readFileSync(path.join(root, 'src/components/ui/document-dashboard.tsx'), 'utf8');

// On a phone the name column is about 100px wide: names were cut to ~8 characters in JavaScript and the full name
// lived only in a hover tooltip, so a touch user could not tell stored documents apart. The dashboard trigger had
// no accessible name (icon only, tooltip on hover).
describe('document dashboard on phones', () => {
  const start = dashboard.indexOf('<TableCell className="pl-4 pr-3" style={{ maxWidth: \'450px\' }}>');
  const cell = dashboard.slice(start, dashboard.indexOf('</TableCell>', start));

  it('renders the full stored document name, wrapped instead of cut', () => {
    expect(start).toBeGreaterThan(0);
    expect(cell).not.toMatch(/formatDocumentName\(/);
    expect(cell).toMatch(/\{doc\.name\}/);
    expect(cell).toMatch(/break-all/);
    // the column is ~60px on a phone: a line clamp would cut the name again
    expect(cell.slice(0, cell.indexOf('{doc.name}'))).not.toMatch(/line-clamp|truncate/);
    expect(cell).toMatch(/title=\{doc\.name\}/);
    // wrapped inside the computed column width, so date, status and delete stay on screen
    expect(cell).toMatch(/whitespace-normal break-all"\s*style=\{\{ maxWidth: `\$\{columnWidths\.name\}px` \}\}/);
  });

  it('gives both dashboard trigger buttons an accessible name', () => {
    const triggers = dashboard.split('<DialogTrigger asChild>').slice(1).map((t) => t.slice(0, t.indexOf('</DialogTrigger>')));
    expect(triggers.length).toBe(2);
    for (const t of triggers) {
      expect(t).toMatch(/aria-label=\{dashboardLabel\}/);
      expect(t).toMatch(/<HardDriveUpload className="h-5 w-5" aria-hidden="true" \/>/);
    }
    expect(dashboard).toMatch(/const dashboardLabel = tooltip \?\? \(readOnly \? t\('viewDocuments'\) : t\('uploadDocument'\)\)/);
  });
});
