import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { mapError } from '@/lib/rag/ingest/callbacks/common';
import { IngestWriterError, createIngestWriter, setWriterRetryDelaysForTests } from '@/lib/rag/ingest/writer';
import type { RpcClient } from '@/lib/rag/backend/supabase-rpc';
import { mintScope } from '@/lib/rag/tenant/scope';

const DOCUMENT_ID = '00000000-0000-4000-8000-00000000d001';

function response(value: { data: unknown; error: { code: string; message: string } | null }) {
  const request = {
    abortSignal: () => request,
    then: (ok: (v: unknown) => unknown, bad?: (r: unknown) => unknown) => Promise.resolve(value).then(ok, bad),
  };
  return request;
}

/** Answers rag_set_document_fields with the given error codes first, then with a row. */
function scriptedDb(codes: string[]): { db: RpcClient; calls: string[] } {
  const calls: string[] = [];
  const left = [...codes];
  const db = {
    rpc(fn: string) {
      calls.push(fn);
      const code = left.shift();
      if (code !== undefined) return response({ data: null, error: { code, message: 'canceling statement due to statement timeout' } });
      return response({ data: [{ document_id: DOCUMENT_ID, status: 'processing' }], error: null });
    },
  } as unknown as RpcClient;
  return { db, calls };
}

afterEach(() => {
  setWriterRetryDelaysForTests(null);
  vi.restoreAllMocks();
});

describe('advance callback: a writer error names its RPC and code', () => {
  test('an IngestWriterError is logged with rpc and code, not only its name', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const result = mapError('advance', new IngestWriterError('rag_set_document_fields', '57014'));
    expect(result.status).toBe(500);
    expect(spy).toHaveBeenCalledWith('[RAG Ingest] callback failed', expect.objectContaining({ action: 'advance', error: 'IngestWriterError', rpc: 'rag_set_document_fields', code: '57014' }));
  });

  test('a writer error from a second copy of the module (same name, other class) is logged the same way', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const foreign = Object.assign(new Error('[Ingest Writer] rag_set_document_fields failed (55P03)'), { name: 'IngestWriterError', rpc: 'rag_set_document_fields', code: '55P03', reason: null });
    expect(foreign instanceof IngestWriterError).toBe(false);
    mapError('advance', foreign);
    expect(spy).toHaveBeenCalledWith('[RAG Ingest] callback failed', expect.objectContaining({ rpc: 'rag_set_document_fields', code: '55P03' }));
  });

  test('a transient writer code stays a retryable 500', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const code of ['57014', '55P03', '40001', '']) {
      expect(mapError('advance', new IngestWriterError('rag_set_document_fields', code))).toEqual({ status: 500, body: { error: 'callback_failed' } });
    }
  });

  test('failover, connection, I/O, JWT and unknown codes are not refusals: they stay a retryable 500', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const code of ['57P01', '57P02', '57P03', '08001', '08004', '08P01', '53200', '53400', '58000', '58030', 'XX000', 'PGRST300', 'PGRST301', 'db_unavailable']) {
      expect(mapError('advance', new IngestWriterError('rag_set_document_fields', code))).toEqual({ status: 500, body: { error: 'callback_failed' } });
    }
  });

  test('a writer refusal answers 409 writer_refused, typed like the other refusals', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(mapError('advance', new IngestWriterError('rag_set_document_fields', '22023', 'invalid_status_transition'))).toEqual({ status: 409, body: { error: 'writer_refused' } });
    const foreign = Object.assign(new Error('x'), { name: 'IngestWriterError', rpc: 'rag_write_chunks', code: 'P0001', reason: 'tenant_mismatch' });
    expect(mapError('parse-external', foreign)).toEqual({ status: 409, body: { error: 'writer_refused' } });
  });

  test('the logged fields never carry the database message', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mapError('advance', new IngestWriterError('rag_set_document_fields', 'P0001', 'document_not_writable'));
    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).toContain('document_not_writable');
    expect(logged).not.toContain('failed (');
  });
});

describe('writer: document field writes survive a statement or lock timeout', () => {
  const scope = mintScope('single', null, null);

  test.each(['57014', '55P03'])('rag_set_document_fields is sent again after %s and succeeds', async (code) => {
    setWriterRetryDelaysForTests([0, 0, 0]);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { db, calls } = scriptedDb([code, code]);
    const writer = createIngestWriter({ db, scope, signal: new AbortController().signal });
    await writer.setFields(DOCUMENT_ID, { language: 'it' });
    expect(calls).toEqual(['rag_set_document_fields', 'rag_set_document_fields', 'rag_set_document_fields']);
  });

  test('a timeout that persists still fails with the RPC name and code', async () => {
    setWriterRetryDelaysForTests([0, 0, 0]);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { db, calls } = scriptedDb(['57014', '57014', '57014', '57014']);
    const writer = createIngestWriter({ db, scope, signal: new AbortController().signal });
    await expect(writer.setFields(DOCUMENT_ID, { language: 'it' })).rejects.toMatchObject({ name: 'IngestWriterError', rpc: 'rag_set_document_fields', code: '57014' });
    expect(calls).toHaveLength(4);
  });

  test.each(['57P01', '57P03', '08001', '08P01', '53200'])('rag_set_document_fields is sent again after a failover or connection code (%s)', async (code) => {
    setWriterRetryDelaysForTests([0, 0, 0]);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { db, calls } = scriptedDb([code]);
    const writer = createIngestWriter({ db, scope, signal: new AbortController().signal });
    await writer.setFields(DOCUMENT_ID, { language: 'it' });
    expect(calls).toHaveLength(2);
  });

  test('a refusal that is not transient is not sent again', async () => {
    setWriterRetryDelaysForTests([0, 0, 0]);
    const { db, calls } = scriptedDb(['P0001']);
    const writer = createIngestWriter({ db, scope, signal: new AbortController().signal });
    await expect(writer.setFields(DOCUMENT_ID, { language: 'it' })).rejects.toBeInstanceOf(IngestWriterError);
    expect(calls).toHaveLength(1);
  });
});

describe('writer: a status-transition refusal is named', () => {
  test('the reason word invalid_status_transition is read from the database message, the rest is not kept', async () => {
    const db = {
      rpc: () => response({ data: null, error: { code: '22023', message: 'invalid_status_transition: failed -> processing' } }),
    } as unknown as RpcClient;
    const writer = createIngestWriter({ db, scope: mintScope('single', null, null), signal: new AbortController().signal });
    const error = await writer.setFields(DOCUMENT_ID, { status: 'processing' }).catch((e: unknown) => e);
    expect(error).toMatchObject({ name: 'IngestWriterError', rpc: 'rag_set_document_fields', code: '22023', reason: 'invalid_status_transition' });
  });
});

describe('409 writer_refused: the app answer and the sidecar reading stay one contract (LR-01)', () => {
  test('the sidecar treats a 409 whose body is writer_refused as a permanent refusal with that error class', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const answer = mapError('advance', new IngestWriterError('rag_set_document_fields', '22023', 'invalid_status_transition'));
    expect(answer).toEqual({ status: 409, body: { error: 'writer_refused' } });
    const client = readFileSync(path.join(process.cwd(), 'rag-sidecar/src/rag_sidecar/ingest/app_client.py'), 'utf8');
    expect(client).toContain(`error_class = "${answer.body.error}"`);
    expect(client).toMatch(/if response\.status_code != 409:/);
  });
});
