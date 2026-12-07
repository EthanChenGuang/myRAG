import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const src = readFileSync(path.join(root, 'src/components/ui/select.tsx'), 'utf8');

// Radix renders Select.Content while the select is closed (into a detached fragment, to collect the items) and attaches
// the forwarded ref only when it is open. A mount effect therefore announced "select open" for every closed select,
// and the settings dialog then refused Escape and outside clicks for good.
describe('select open/close announcement', () => {
  const content = src.slice(src.indexOf('const SelectContent = React.forwardRef'), src.indexOf('SelectContent.displayName'));

  it('does not announce an open select from a mount effect with no dependency on the open node', () => {
    expect(content).not.toMatch(/React\.useEffect\(\(\) => \{\s*selectState\.increment\(\);\s*emitSelectPortalEvent\(true\);[\s\S]*?\}, \[\]\);/);
  });

  it('announces open and close from the content node Radix attaches only while open', () => {
    expect(content).toMatch(/const \[openNode, setOpenNode\] = React\.useState<HTMLDivElement \| null>\(null\)/);
    expect(content).toMatch(/if \(!openNode\) return;\s*selectState\.increment\(\);\s*emitSelectPortalEvent\(true\);/);
    expect(content).toMatch(/\}, \[openNode\]\);/);
  });
});
