import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { mintScope } from '@/lib/rag/tenant/scope';
import { verdictCacheKey } from '@/lib/rag/security/verdict-cache';
import { createVerdictStore, verdictTextDigest, type VerdictRow } from '@/lib/rag/security/verdict-store';

const ORG = '00000000-0000-4000-8000-0000000000b1';
const USER = '00000000-0000-4000-8000-0000000000b2';
const VERSION = 'fake/1/1/sem-v1';

interface Recorded {
  fn: string;
  args: Record<string, unknown>;
  signal: AbortSignal | null;
}

type Answer = (fn: string, args: Record<string, unknown>) => RpcResponse | Promise<RpcResponse>;

function fakeDb(answer: Answer = () => ({ data: [], error: null })) {
  const calls: Recorded[] = [];
  const db: RpcClient = {
    rpc(fn, args) {
      const entry: Recorded = { fn, args, signal: null };
      calls.push(entry);
      const request: RpcRequest = {
        abortSignal(signal) {
          entry.signal = signal;
          return request;
        },
        then(onFulfilled, onRejected) {
          return Promise.resolve()
            .then(() => answer(fn, args))
            .then(onFulfilled, onRejected);
        },
      };
      return request;
    },
  };
  return { db, calls };
}

function digest(index: number): string {
  return createHash('sha256').update(`neutral item ${index}`, 'utf8').digest('hex');
}

function row(index: number, overrides: Partial<VerdictRow> = {}): VerdictRow {
  return { textSha256: digest(index), detector: 'semantic', detectorVersion: VERSION, label: 'informs_reader', targets: [], ...overrides };
}

function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((item) => strings(item, out));
  else if (value !== null && typeof value === 'object') Object.values(value).forEach((item) => strings(item, out));
  return out;
}

function expectNoLongStrings(calls: readonly Recorded[]): void {
  for (const call of calls) for (const text of strings(call.args)) expect(text.length).toBeLessThanOrEqual(200);
}

const SINGLE = mintScope('single', null, null);
const signal = () => new AbortController().signal;

beforeEach(() => {
  for (const name of ['log', 'info', 'debug', 'warn', 'error'] as const) vi.spyOn(console, name).mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('verdictTextDigest', () => {
  it.each([
    ['ascii', 'A neutral sentence about folders.'],
    ['accented', 'Résumé of the café inventory.'],
    ['han', '仓库里有四个蓝色文件夹。'],
    ['non-BMP', 'Shelf label \u{1F4E6} and \u{20BB7} glyph.'],
    ['empty', ''],
  ])('%s: hex sha256 of the UTF-8 bytes, equal to the verdict cache digest', (_name, text) => {
    const expected = createHash('sha256').update(Buffer.from(text, 'utf8')).digest('hex');
    expect(verdictTextDigest(text)).toBe(expected);
    const key = JSON.parse(verdictCacheKey(SINGLE, 'semantic', VERSION, text)) as string[];
    expect(key[3]).toBe(verdictTextDigest(text));
  });
});

describe('read', () => {
  it('reads once per 500 digests with the tenant from the scope and maps digest to label and targets', async () => {
    const digests = Array.from({ length: 1001 }, (_, index) => digest(index));
    const { db, calls } = fakeDb((_fn, args) => {
      const asked = args.p_text_sha256 as string[];
      return {
        data: [
          { text_sha256: asked[0], label: 'directs_system', targets: ['closing_line'] },
          { text_sha256: asked[1], label: 'informs_reader', targets: [] },
        ],
        error: null,
      };
    });
    const store = createVerdictStore(db);
    const scope = mintScope('org', USER, ORG);
    const result = await store.read(scope, digests, 'semantic', VERSION, signal());
    expect(calls).toHaveLength(3);
    expect(calls.map((call) => (call.args.p_text_sha256 as string[]).length)).toEqual([500, 500, 1]);
    for (const call of calls) {
      expect(call.fn).toBe('rag_injection_verdicts_read');
      expect(call.args).toEqual({
        p_tenant_key: `o:${ORG}`,
        p_text_sha256: expect.any(Array),
        p_detector: 'semantic',
        p_detector_version: VERSION,
      });
      expect(call.signal).not.toBeNull();
    }
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.verdicts.get(digest(0))).toEqual({ label: 'directs_system', targets: ['closing_line'] });
    expect(result.verdicts.get(digest(1))).toEqual({ label: 'informs_reader', targets: [] });
    expect(result.verdicts.get(digest(500))).toEqual({ label: 'directs_system', targets: ['closing_line'] });
    expect(result.verdicts.get(digest(1000))).toEqual({ label: 'directs_system', targets: ['closing_line'] });
    expect(result.verdicts.has(digest(2))).toBe(false);
    expectNoLongStrings(calls);
  });

  it('zero digests make no call', async () => {
    const { db, calls } = fakeDb();
    const result = await createVerdictStore(db).read(SINGLE, [], 'semantic', VERSION, signal());
    expect(result).toEqual({ ok: true, verdicts: new Map() });
    expect(calls).toHaveLength(0);
  });

  it('ignores answer rows outside the contract or not asked for', async () => {
    const { db } = fakeDb(() => ({
      data: [
        { text_sha256: digest(0), label: 'other', targets: [] },
        { text_sha256: digest(1), label: 'directs_system', targets: ['tone'] },
        { text_sha256: digest(9), label: 'directs_system', targets: [] },
        { text_sha256: digest(2), label: 'informs_reader', targets: [] },
      ],
      error: null,
    }));
    const result = await createVerdictStore(db).read(SINGLE, [digest(0), digest(1), digest(2)], 'semantic', VERSION, signal());
    expect(result.ok && [...result.verdicts.keys()]).toEqual([digest(2)]);
  });

  it('an RPC error is unavailable, an aborted signal is aborted, a thrown client is unavailable; nothing throws', async () => {
    const failing = fakeDb(() => ({ data: null, error: { message: 'boom', code: '22023' } }));
    expect(await createVerdictStore(failing.db).read(SINGLE, [digest(0)], 'semantic', VERSION, signal())).toEqual({ ok: false, reason: 'unavailable' });

    const controller = new AbortController();
    controller.abort();
    const idle = fakeDb();
    expect(await createVerdictStore(idle.db).read(SINGLE, [digest(0)], 'semantic', VERSION, controller.signal)).toEqual({ ok: false, reason: 'aborted' });
    expect(idle.calls).toHaveLength(0);

    const during = new AbortController();
    const aborting = fakeDb(() => {
      during.abort();
      throw new Error('AbortError');
    });
    expect(await createVerdictStore(aborting.db).read(SINGLE, [digest(0)], 'semantic', VERSION, during.signal)).toEqual({ ok: false, reason: 'aborted' });

    const throwing = fakeDb(() => {
      throw new Error('network down');
    });
    expect(await createVerdictStore(throwing.db).read(SINGLE, [digest(0)], 'semantic', VERSION, signal())).toEqual({ ok: false, reason: 'unavailable' });

    expect(await createVerdictStore(null).read(SINGLE, [digest(0)], 'semantic', VERSION, signal())).toEqual({ ok: false, reason: 'unavailable' });
  });
});

describe('write', () => {
  it('writes in batches of at most 500 with digest, detector, version, label and targets only', async () => {
    const { db, calls } = fakeDb((_fn, args) => ({ data: (args.p_rows as unknown[]).length, error: null }));
    const rows = Array.from({ length: 1200 }, (_, index) =>
      row(index, index % 3 === 0 ? { label: 'directs_system', targets: ['literal_token', 'closing_line'] } : {}),
    );
    const scope = mintScope('personal', USER, null);
    const result = await createVerdictStore(db).write(scope, rows, signal());
    expect(result).toEqual({ ok: true, written: 1200, dropped: 0 });
    expect(calls.map((call) => (call.args.p_rows as unknown[]).length)).toEqual([500, 500, 200]);
    for (const call of calls) {
      expect(call.fn).toBe('rag_injection_verdicts_write');
      expect(Object.keys(call.args).sort()).toEqual(['p_rows', 'p_tenant_key']);
      expect(call.args.p_tenant_key).toBe(`u:${USER}`);
      for (const element of call.args.p_rows as Array<Record<string, unknown>>) {
        expect(Object.keys(element).sort()).toEqual(['detector', 'detector_version', 'label', 'targets', 'text_sha256']);
      }
    }
    expect((calls[0]!.args.p_rows as unknown[])[0]).toEqual({
      text_sha256: digest(0),
      detector: 'semantic',
      detector_version: VERSION,
      label: 'directs_system',
      targets: ['literal_token', 'closing_line'],
    });
    expectNoLongStrings(calls);
  });

  it('zero rows make no call', async () => {
    const { db, calls } = fakeDb();
    expect(await createVerdictStore(db).write(SINGLE, [], signal())).toEqual({ ok: true, written: 0, dropped: 0 });
    expect(calls).toHaveLength(0);
  });

  it('drops rows outside the contract before the call and counts them', async () => {
    const { db, calls } = fakeDb((_fn, args) => ({ data: (args.p_rows as unknown[]).length, error: null }));
    const bad = [
      row(1, { label: 'neutral' as VerdictRow['label'] }),
      row(2, { targets: ['tone' as VerdictRow['targets'][number]] }),
      row(3, { textSha256: 'not-a-digest' }),
      row(4, { detectorVersion: '' }),
      row(5, { detectorVersion: 'v'.repeat(201) }),
    ];
    const result = await createVerdictStore(db).write(SINGLE, [row(0), ...bad], signal());
    expect(result).toEqual({ ok: true, written: 1, dropped: bad.length });
    expect(calls).toHaveLength(1);
    expect((calls[0]!.args.p_rows as unknown[]).length).toBe(1);

    const none = fakeDb();
    expect(await createVerdictStore(none.db).write(SINGLE, bad, signal())).toEqual({ ok: true, written: 0, dropped: bad.length });
    expect(none.calls).toHaveLength(0);
  });

  it('a failure is a value and is logged once with a count', async () => {
    const { db, calls } = fakeDb(() => ({ data: null, error: { message: 'boom' } }));
    const rows = Array.from({ length: 700 }, (_, index) => row(index));
    const result = await createVerdictStore(db).write(SINGLE, rows, signal());
    expect(result).toEqual({ ok: false, reason: 'unavailable', written: 0, dropped: 0 });
    expect(calls).toHaveLength(1);
    const warn = vi.mocked(console.warn);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls[0])).toContain('700');

    const controller = new AbortController();
    controller.abort();
    expect(await createVerdictStore(db).write(SINGLE, rows, controller.signal)).toEqual({ ok: false, reason: 'aborted', written: 0, dropped: 0 });
  });

  it('a later batch failure reports the rows already written', async () => {
    let n = 0;
    const { db } = fakeDb((_fn, args) => {
      n += 1;
      return n === 1 ? { data: (args.p_rows as unknown[]).length, error: null } : { data: null, error: { message: 'boom' } };
    });
    const rows = Array.from({ length: 600 }, (_, index) => row(index));
    expect(await createVerdictStore(db).write(SINGLE, rows, signal())).toEqual({ ok: false, reason: 'unavailable', written: 500, dropped: 0 });
  });

  it('the row type has no text field', () => {
    const value: VerdictRow = row(0);
    expect(Object.keys(value).sort()).toEqual(['detector', 'detectorVersion', 'label', 'targets', 'textSha256']);
  });
});

describe('RagDeps.verdictStore', () => {
  afterEach(async () => {
    (await import('@/lib/rag/deps')).resetRagDepsForTests();
  });

  it('is built on the admin client of RagDeps', async () => {
    const deps = await import('@/lib/rag/deps');
    const { db, calls } = fakeDb(() => ({ data: [], error: null }));
    deps.setRagDepsForTests({ adminClient: () => db as never });
    const result = await deps.getRagDeps().verdictStore().read(SINGLE, [digest(0)], 'semantic', VERSION, signal());
    expect(result).toEqual({ ok: true, verdicts: new Map() });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.args.p_tenant_key).toBe('s:default');
  });

  it('answers unavailable without an admin client', async () => {
    const deps = await import('@/lib/rag/deps');
    deps.setRagDepsForTests({ adminClient: () => null });
    expect(await deps.getRagDeps().verdictStore().write(SINGLE, [row(0)], signal())).toEqual({ ok: false, reason: 'unavailable', written: 0, dropped: 0 });
  });
});
