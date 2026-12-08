import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const dashboard = readFileSync(path.join(root, 'src/components/ui/document-dashboard.tsx'), 'utf8');

// On a phone the name column is about 100px wide: names were cut to ~8 characters in JavaScript and the full name
// lived only in a hover tooltip, so a touch user could not tell stored documents apart.
describe('document dashboard on phones', () => {
  const start = dashboard.indexOf('<TableCell className="pl-3 pr-2 sm:pl-4 sm:pr-3" style={{ maxWidth: \'450px\' }}>');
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
});
