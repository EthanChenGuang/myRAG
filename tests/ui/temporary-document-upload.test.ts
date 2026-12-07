import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { postTemporaryDocument, temporaryDocumentFailureKey } from '@/components/ui/temporary-document-upload';
import { translations, type Language } from '@/translations';

type FetchCall = { url: string; init: RequestInit | undefined };

function fakeFetch(respond: () => Response | Promise<Response>) {
  const calls: FetchCall[] = [];
  const impl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return respond();
  }) as typeof fetch;
  return { impl, calls };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function form(): FormData {
  const data = new FormData();
  data.append('file', new File(['Placeholder line.'], 'notes.txt', { type: 'text/plain' }));
  data.append('isTemporary', 'true');
  return data;
}

describe('postTemporaryDocument', () => {
  it('a 503 cloud_parsing_disabled refusal fails with the plain-text-only message', async () => {
    const { impl } = fakeFetch(() => json(503, { error: 'cloud_parsing_disabled' }));
    expect(await postTemporaryDocument(form(), impl)).toEqual({
      kind: 'failed',
      error: 'cloud_parsing_disabled',
      messageKey: 'tempDocPlainTextOnly',
    });
  });

  it.each([
    [500, { error: 'Failed to upload document: upstream placeholder' }, 'Failed to upload document: upstream placeholder'],
    [422, { error: 'empty_document' }, 'empty_document'],
    [200, { error: 'placeholder_error' }, 'placeholder_error'],
  ])('status %s with an error body fails with the generic not-attached message', async (status, body, error) => {
    const { impl } = fakeFetch(() => json(status, body));
    expect(await postTemporaryDocument(form(), impl)).toEqual({ kind: 'failed', error, messageKey: 'tempDocNotAttached' });
  });

  it('a non-JSON error answer fails with its status', async () => {
    const { impl } = fakeFetch(() => new Response('<html>Bad gateway</html>', { status: 502 }));
    expect(await postTemporaryDocument(form(), impl)).toEqual({ kind: 'failed', error: 'http_502', messageKey: 'tempDocNotAttached' });
  });

  it('a network failure fails with the generic message', async () => {
    const impl = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;
    expect(await postTemporaryDocument(form(), impl)).toEqual({ kind: 'failed', error: 'network_error', messageKey: 'tempDocNotAttached' });
  });

  it('a 200 document answer is attached as returned, posted once to /api/process-document', async () => {
    const doc = { id: 'doc-1', type: 'txt', name: 'notes.txt', text: 'Placeholder line.', pages: 1 };
    const { impl, calls } = fakeFetch(() => json(200, doc));
    const body = form();
    expect(await postTemporaryDocument(body, impl)).toEqual({ kind: 'attached', document: doc });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('/api/process-document');
    expect(calls[0].init?.method).toBe('POST');
    expect(calls[0].init?.body).toBe(body);
  });

  it('a 202 with a job id is a queued upload', async () => {
    const { impl } = fakeFetch(() => json(202, { jobId: 'job-1', documentId: 'doc-1', status: 'queued' }));
    expect(await postTemporaryDocument(form(), impl)).toEqual({ kind: 'queued', jobId: 'job-1' });
  });

  it('maps only cloud_parsing_disabled to the plain-text-only message', () => {
    expect(temporaryDocumentFailureKey('cloud_parsing_disabled')).toBe('tempDocPlainTextOnly');
    expect(temporaryDocumentFailureKey('cloud_parsing_disabled_extra')).toBe('tempDocNotAttached');
    expect(temporaryDocumentFailureKey('')).toBe('tempDocNotAttached');
  });
});

describe('temporary document failure texts', () => {
  const languages = Object.keys(translations) as Language[];

  it.each(['tempDocPlainTextOnly', 'tempDocNotAttached'] as const)('every language file defines %s, translated', (key) => {
    const english = (translations.en as Record<string, unknown>)[key];
    expect(typeof english === 'string' && english.trim().length > 0).toBe(true);
    for (const language of languages) {
      const value = (translations[language] as Record<string, unknown>)[key];
      expect(typeof value === 'string' && value.trim().length > 0, `${language}.${key}`).toBe(true);
      if (language !== 'en') expect(value, `${language}.${key}`).not.toBe(english);
    }
  });
});

describe('composer wiring of a failed temporary document', () => {
  const button = readFileSync(join(process.cwd(), 'src/components/ui/unified-upload-button.tsx'), 'utf8');
  const input = readFileSync(join(process.cwd(), 'src/components/ui/chat-input.tsx'), 'utf8');

  function section(source: string, startMarker: string, endMarker: string): string {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start);
    expect(start, startMarker).toBeGreaterThan(-1);
    expect(end, endMarker).toBeGreaterThan(start);
    return source.slice(start, end);
  }

  it('the upload button posts through postTemporaryDocument and shows a localized destructive toast on failure', () => {
    const handler = section(button, 'const handleTempDocUpload = async', '\n  return (');
    expect(handler).toContain('postTemporaryDocument(');
    expect(handler).not.toContain("fetch('/api/process-document'");
    expect(handler).toMatch(/toast\(\{[^}]*title: t\('errorProcessingDocument'\)[^}]*description: t\(result\.messageKey\)[^}]*variant: 'destructive'/s);
  });

  it('the composer removes a failed document thumbnail, so nothing on screen claims an attachment that is not sent', () => {
    const handler = section(input, 'onProcessingStateChange={(state) => {', '/>');
    const failure = handler.slice(handler.indexOf('} else {'));
    expect(failure).toContain('setProcessingDoc(null)');
    expect(input).not.toContain('docProcessingError');
  });
});
