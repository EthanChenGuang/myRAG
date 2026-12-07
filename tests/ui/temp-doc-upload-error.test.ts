import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { en } from '@/translations/en';
import { zh } from '@/translations/zh';

// verify-finance-temp-doc-cloud-disabled: a failed temporary document names the file and the reason in the composer.

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

describe('tempDocFailureKey', () => {
  it('maps the cloud refusal to its own reason and every other failure to the generic one', async () => {
    const { tempDocFailureKey } = await import('@/lib/temp-doc-upload');
    expect(tempDocFailureKey(503, { error: 'cloud_parsing_disabled' })).toBe('tempDocCloudParsingDisabled');
    expect(tempDocFailureKey(503, { error: 'languages_not_configured' })).toBe('tempDocProcessingFailed');
    expect(tempDocFailureKey(500, { error: 'Failed to upload document: LlamaCloud response: secret detail' })).toBe('tempDocProcessingFailed');
    expect(tempDocFailureKey(422, { error: 'empty_document' })).toBe('tempDocProcessingFailed');
    expect(tempDocFailureKey(502, null)).toBe('tempDocProcessingFailed');
    expect(tempDocFailureKey(0, 'not json')).toBe('tempDocProcessingFailed');
  });

  it('both reasons are translated in English and Chinese', () => {
    const enDict: Record<string, unknown> = en;
    const zhDict: Record<string, unknown> = zh;
    for (const key of ['tempDocCloudParsingDisabled', 'tempDocProcessingFailed']) {
      expect(typeof enDict[key], `en.${key}`).toBe('string');
      expect(typeof zhDict[key], `zh.${key}`).toBe('string');
    }
  });
});

describe('temporary document upload button', () => {
  const button = read('src/components/ui/unified-upload-button.tsx');

  it('reads the error body instead of throwing a fixed message on a non-2xx answer', () => {
    expect(button).not.toMatch(/throw new Error\('Failed to process document'\)/);
    expect(button).toMatch(/tempDocFailureKey\(response\.status,/);
  });

  it('reports the file name and a translated reason on failure', () => {
    expect(button).toMatch(/onProcessingStateChange\?\.\(\{ isProcessing: false, name: file\.name, error: t\(/);
  });

  it('offers Markdown files next to plain text', () => {
    expect(button).toMatch(/SUPPORTED_DOC_TYPES = \[[^\]]*'\.md'/);
  });
});

describe('composer document chip on failure', () => {
  const input = read('src/components/ui/chat-input.tsx');

  it('shows the file name and the reason as text, announced as an alert', () => {
    const alert = /role="alert"[\s\S]{0,600}\{processingDoc\.name\}[\s\S]{0,300}\{docProcessingError\}/;
    expect(input).toMatch(alert);
  });

  it('the remove button clears a failed chip', () => {
    expect(input).toMatch(/if \(tempDoc \|\| docProcessingError\) \{\s*clearTempDoc\(\);/);
  });
});
