import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Finance N4: the temporary-attachment chip showed only an icon; the file name was in no text, title or label.
describe('composer document chip', () => {
  const src = readFileSync('src/components/ui/chat-input.tsx', 'utf8');
  const start = src.indexOf('{/* Document preview');
  const chip = src.slice(start, src.indexOf('{/* Debug logging for multiFileStore */}', start));

  it('shows the attached file name as text with a title for long names', () => {
    expect(chip).toContain('const attachedName = ');
    expect(chip).toMatch(/title=\{attachedName\}/);
    expect(chip).toMatch(/>\s*\{attachedName\}\s*</);
  });

  it('the remove button has a localized accessible name naming the file', () => {
    expect(chip).toMatch(/aria-label=\{`\$\{t\('removeAttachment'\)\}: \$\{attachedName\}`\}/);
  });
});
