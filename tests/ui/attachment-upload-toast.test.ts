import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

// Verify 2026-12-08 (general site): a failed attachment upload was reported in the console only.
describe('a failed attachment upload tells the user', () => {
  const input = read('src/components/ui/chat-input.tsx');
  const helper = input.slice(input.indexOf('const uploadImagesForPreview'), input.indexOf('const handleImageGenerate'));

  it('the image upload helper shows a localized destructive toast when the upload fails', () => {
    expect(helper).toMatch(/catch \(error\) \{[\s\S]*toast\(\{ title: t\('attachmentUploadFailed'\), variant: 'destructive' \}\)/);
  });

  it('a partly failed upload (errors in the reply) also shows the toast', () => {
    expect(helper).toMatch(/result\.errors && result\.errors\.length > 0\) \{[\s\S]*?toast\(\{ title: t\('attachmentUploadFailed'\)/);
  });

  it('every translation file carries the text', () => {
    const files = readdirSync(path.join(root, 'src/translations')).filter((f) => /^[a-z]{2}\.ts$/.test(f));
    expect(files.length).toBeGreaterThanOrEqual(18);
    for (const file of files) expect(read(`src/translations/${file}`), file).toMatch(/\n  attachmentUploadFailed: "[^"]+",/);
  });
});
