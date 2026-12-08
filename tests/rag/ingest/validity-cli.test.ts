import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * CAP-04 (D-38, plan 09-23): `rag:validity --tenant <key> --file <path>`. Argument parsing, the switch line, the JSON Lines reader with its
 * all-or-nothing refusal, the registered period rule of overlappingLineages and the default document lookup over a fake admin client.
 * MARKER is a label that must never reach output or a log.
 */

const MARKER = 'marker-label-v9q';
const ORG = '00000000-0000-4000-8000-0000000923c1';
const TENANT = `o:${ORG}`;

let logs: string[] = [];
let dir = '';

beforeEach(async () => {
  logs = [];
  const capture = (...args: unknown[]) => void logs.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '));
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, level).mockImplementation(capture);
  dir = await mkdtemp(path.join(os.tmpdir(), 'validity-cli-'));
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.resetModules();
  await rm(dir, { recursive: true, force: true });
});

async function file(name: string, lines: Array<string | Record<string, unknown>>): Promise<string> {
  const target = path.join(dir, name);
  await writeFile(target, lines.map((line) => (typeof line === 'string' ? line : JSON.stringify(line))).join('\n'));
  return target;
}

const row = (index: number, extra: Record<string, unknown> = {}) => ({
  source_key: `set-v/item-${String(index).padStart(3, '0')}`,
  version: 1,
  effective_from: '2024-01-01',
  ...extra,
});

interface RunOptions {
  enabled?: boolean;
  scope?: 'ok' | 'refused' | 'unavailable';
}

async function run(argv: string[], options: RunOptions = {}) {
  const { mintScope } = await import('@/lib/rag/tenant/scope');
  const cli = await import('@/lib/rag/ingest/versions/validity-cli');
  const out: string[] = [];
  const err: string[] = [];
  const scopeCalls: string[] = [];
  const storeCalls: string[] = [];
  const store = {
    versions: async () => {
      storeCalls.push('versions');
      return [];
    },
    chunkCount: async () => {
      storeCalls.push('chunkCount');
      return 0;
    },
  };
  const code = await cli.main(argv, { out: (line) => out.push(line), err: (line) => err.push(line) }, new AbortController().signal, {
    enabled: () => options.enabled ?? true,
    store,
    rpc: null,
    resolveScope: async (key: string) => {
      scopeCalls.push(key);
      if (options.scope === 'refused') return { ok: false, reason: 'invalid_tenant' };
      if (options.scope === 'unavailable') return { ok: false, reason: 'unavailable' };
      return { ok: true, scope: mintScope('org', null, ORG) };
    },
  });
  return { code, out, err, scopeCalls, storeCalls, all: [...out, ...err, ...logs].join('\n') };
}

describe('parseValidityArgs', () => {
  it('needs --tenant and --file; --dry-run and --apply exclude each other; repeated, valueless and unknown flags are errors', async () => {
    const { parseValidityArgs } = await import('@/lib/rag/ingest/versions/validity-cli');
    expect(parseValidityArgs(['--tenant', TENANT, '--file', 'f.jsonl'])).toEqual({ ok: true, tenantKey: TENANT, file: 'f.jsonl', apply: false });
    expect(parseValidityArgs(['--tenant', TENANT, '--file', 'f.jsonl', '--apply'])).toEqual({ ok: true, tenantKey: TENANT, file: 'f.jsonl', apply: true });
    expect(parseValidityArgs(['--tenant', TENANT, '--file', 'f.jsonl', '--dry-run'])).toEqual({ ok: true, tenantKey: TENANT, file: 'f.jsonl', apply: false });
    for (const argv of [
      ['--file', 'f.jsonl'],
      ['--tenant', TENANT],
      ['--tenant', TENANT, '--file', 'f.jsonl', '--apply', '--dry-run'],
      ['--tenant', TENANT, '--tenant', TENANT, '--file', 'f.jsonl'],
      ['--tenant', TENANT, '--file', 'f.jsonl', '--apply', '--apply'],
      ['--tenant', '--file', 'f.jsonl'],
      ['--tenant', TENANT, '--file'],
      ['--tenant', TENANT, '--file', 'f.jsonl', '--import', 'x'],
    ]) {
      expect(parseValidityArgs(argv).ok, argv.join(' ')).toBe(false);
    }
  });

  it('a usage error exits 64 and prints USAGE, which names every exit code and the one-version-a-call limit', async () => {
    const { code, err } = await run(['--tenant', TENANT]);
    expect(code).toBe(64);
    const { USAGE } = await import('@/lib/rag/ingest/versions/validity-cli');
    expect(err).toContain(USAGE);
    expect(USAGE).toContain('npm run rag:validity -- --tenant <key> --file <path> [--dry-run | --apply]');
    for (const word of ['0 done', '1 failed', '2 report only', '3 file refused', '64 usage', '60 s']) expect(USAGE).toContain(word);
  });
});

describe('switch, tenant and file refusals', () => {
  it('with RAG_IMPORT_VALIDITY not effective: one fixed line, exit 64, no tenant check, no lookup, the file is not opened', async () => {
    const result = await run(['--tenant', TENANT, '--file', path.join(dir, 'never-created.jsonl'), '--apply'], { enabled: false });
    const { SWITCH_OFF_LINE } = await import('@/lib/rag/ingest/versions/validity-cli');
    expect(result.code).toBe(64);
    expect(result.err).toEqual([SWITCH_OFF_LINE]);
    expect(result.scopeCalls).toEqual([]);
    expect(result.storeCalls).toEqual([]);
    expect(SWITCH_OFF_LINE).toBe(
      '[RAG Validity] RAG_IMPORT_VALIDITY is off: it needs RAG_IMPORT_VALIDITY=true and RAG_INGEST_PIPELINE=unified; nothing was read or written',
    );
  });

  it('the switch default reads the ingest configuration: unset, legacy pipeline or false is off', async () => {
    const cli = await import('@/lib/rag/ingest/versions/validity-cli');
    const deps = await import('@/lib/rag/ingest/deps');
    const config = await import('@/lib/rag/ingest/config');
    const envs: Array<[Record<string, string>, boolean]> = [
      [{}, false],
      [{ RAG_IMPORT_VALIDITY: 'true' }, false],
      [{ RAG_IMPORT_VALIDITY: 'false', RAG_INGEST_PIPELINE: 'unified' }, false],
      [{ RAG_IMPORT_VALIDITY: 'true', RAG_INGEST_PIPELINE: 'unified' }, true],
    ];
    for (const [env, expected] of envs) {
      deps.setIngestDepsForTests({ ingestEnv: () => env });
      config.resetIngestConfigForTests();
      expect(await cli.validityEnabled(), JSON.stringify(env)).toBe(expected);
    }
    deps.resetIngestDepsForTests();
    config.resetIngestConfigForTests();
  });

  it('a refused tenant exits 64; an unverifiable tenant exits 1; neither looks anything up', async () => {
    const target = await file('a.jsonl', [row(1)]);
    const refused = await run(['--tenant', TENANT, '--file', target], { scope: 'refused' });
    expect(refused.code).toBe(64);
    expect(refused.storeCalls).toEqual([]);
    const unavailable = await run(['--tenant', TENANT, '--file', target], { scope: 'unavailable' });
    expect(unavailable.code).toBe(1);
    expect(unavailable.storeCalls).toEqual([]);
  });

  it('a file that cannot be read is a usage error (64) with no lookup', async () => {
    const result = await run(['--tenant', TENANT, '--file', path.join(dir, 'missing.jsonl')]);
    expect(result.code).toBe(64);
    expect(result.storeCalls).toEqual([]);
  });
});

describe('readValidityFile and the whole-file refusal', () => {
  it('every row code, with line numbers; exit 3 before any lookup; no value, key or label is printed', async () => {
    const target = await file('bad.jsonl', [
      row(1, { version_label: MARKER }),
      '',
      '{not json',
      { source_key: 'set-v/x', version: 1, effective_from: '2024-01-01', colour: 'blue' },
      { source_key: 'set-v/y', version: 0, effective_from: '2024-01-01' },
      { source_key: 'set-v/z', version: 1.5, effective_from: '2024-01-01' },
      { source_key: 'set-v/empty', version: 1 },
      { source_key: 'set-v/nulls', version: 1, effective_from: null, effective_to: null, version_label: null },
      row(1, { version_label: MARKER }),
      { source_key: 'set-v/date', version: 1, effective_from: '2024-02-30' },
      { source_key: 'set-v/window', version: 1, effective_from: '2024-05-01', effective_to: '2024-04-01' },
      { source_key: 'set-v/label', version: 1, version_label: `${MARKER}\u0007` },
      row(1, { source: 'other_source', version_label: MARKER }),
    ]);
    const result = await run(['--tenant', TENANT, '--file', target, '--apply']);
    expect(result.code).toBe(3);
    expect(result.storeCalls).toEqual([]);
    const text = result.out.join('\n');
    for (const expected of [
      'line 3: invalid_json',
      'line 4: invalid_row',
      'line 5: invalid_row',
      'line 6: invalid_row',
      'line 7: empty_row',
      'line 8: empty_row',
      'line 9: duplicate_key',
      'line 10: validity_date_invalid',
      'line 11: validity_window_invalid',
      'line 12: validity_label_invalid',
    ]) {
      expect(text).toContain(expected);
    }
    expect(text).not.toContain('line 1:');
    expect(text).not.toContain('line 13:');
    expect(text).toContain('file refused: nothing was written');
    for (const secret of [MARKER, 'set-v/', '2024-', TENANT, ORG, 'colour', 'blue']) expect(result.all).not.toContain(secret);
  });

  it('too_many_rows above 50,000 rows', async () => {
    const { VALIDITY_MAX_ROWS, readValidityFile } = await import('@/lib/rag/ingest/versions/validity-import');
    expect(VALIDITY_MAX_ROWS).toBe(50_000);
    const target = path.join(dir, 'big.jsonl');
    const lines: string[] = [];
    for (let index = 0; index <= VALIDITY_MAX_ROWS; index += 1) lines.push(JSON.stringify({ source_key: `k${index}`, version: 1, effective_from: '2024-01-01' }));
    await writeFile(target, lines.join('\n'));
    const read = await readValidityFile(target, { signal: new AbortController().signal });
    expect(read.errors).toEqual([{ line: VALIDITY_MAX_ROWS + 1, code: 'too_many_rows' }]);
    expect(read.rows).toHaveLength(VALIDITY_MAX_ROWS);
  });

  it('maps the value fields: an absent or null date is null, the label is trimmed, source defaults to the backfill source', async () => {
    const { readValidityFile } = await import('@/lib/rag/ingest/versions/validity-import');
    const { BACKFILL_SOURCE } = await import('@/lib/rag/ingest/backfill/run');
    const target = await file('ok.jsonl', [
      { source_key: 'k1', version: 2, effective_from: '2024-01-01', effective_to: null, version_label: '  rel a  ' },
      { source_key: 'k1', version: 3, source: 'config_upload', version_label: 'rel b' },
    ]);
    const read = await readValidityFile(target, { signal: new AbortController().signal });
    expect(read.errors).toEqual([]);
    expect(read.rows).toEqual([
      { line: 1, source: BACKFILL_SOURCE, sourceKey: 'k1', version: 2, validity: { effectiveFrom: '2024-01-01', versionLabel: 'rel a' } },
      { line: 2, source: 'config_upload', sourceKey: 'k1', version: 3, validity: { versionLabel: 'rel b' } },
    ]);
  });
});

describe('overlappingLineages: the registered period rule', () => {
  const v = (version: number, effectiveFrom: string | null, effectiveTo: string | null, createdAt = '2020-01-01') => ({
    version,
    createdAt,
    effectiveFrom,
    effectiveTo,
  });

  it('touching on the same day overlaps; the next day does not', async () => {
    const { overlappingLineages } = await import('@/lib/rag/ingest/versions/validity-import');
    expect(overlappingLineages([[v(1, '2024-01-01', '2024-12-31'), v(2, '2024-12-31', null)]])).toBe(1);
    expect(overlappingLineages([[v(1, '2024-01-01', '2024-12-31'), v(2, '2025-01-01', null)]])).toBe(0);
  });

  it('an undated version starts on its creation date; a version without an end ends the day before its successor starts', async () => {
    const { overlappingLineages } = await import('@/lib/rag/ingest/versions/validity-import');
    expect(overlappingLineages([[v(1, null, null, '2024-01-01'), v(2, null, null, '2024-06-01'), v(3, '2024-09-01', null)]])).toBe(0);
    expect(overlappingLineages([[v(1, null, '2024-08-01', '2024-01-01'), v(2, '2024-07-01', null, '2024-06-01')]])).toBe(1);
    expect(overlappingLineages([[v(2, '2024-07-01', null, '2024-06-01'), v(1, '2024-01-01', '2024-06-30', '2024-01-01')]])).toBe(0);
    expect(overlappingLineages([[v(1, '2024-01-01', '2024-03-31')], [v(1, '2024-01-01', '2024-12-31'), v(2, '2024-03-01', null)]])).toBe(1);
  });

  it('a successor that starts before its predecessor counts as an overlap', async () => {
    const { overlappingLineages } = await import('@/lib/rag/ingest/versions/validity-import');
    expect(overlappingLineages([[v(1, '2024-06-01', null), v(2, '2024-01-01', null)]])).toBe(1);
  });
});

describe('the default lookup over the admin client', () => {
  it('reads one tenant and one source in batches of at most 200 source keys, paged; counts chunks by tenant and document', async () => {
    const { adminValidityStore } = await import('@/lib/rag/ingest/versions/validity-import');
    const calls: Array<{ table: string; ops: Array<[string, unknown[]]> }> = [];
    const client = {
      from(table: string) {
        const entry = { table, ops: [] as Array<[string, unknown[]]> };
        calls.push(entry);
        const chain: Record<string, unknown> = {};
        for (const op of ['select', 'eq', 'in', 'order', 'range', 'abortSignal']) {
          chain[op] = (...args: unknown[]) => {
            entry.ops.push([op, args]);
            return chain;
          };
        }
        chain.then = (resolve: (value: unknown) => unknown) =>
          Promise.resolve(table === 'documents' ? { data: [{ id: 'd1' }], error: null } : { data: null, count: 7, error: null }).then(resolve);
        return chain;
      },
    };
    const store = adminValidityStore(client as never);
    const keys = Array.from({ length: 201 }, (_, index) => `k${index}`);
    const rows = await store.versions('s:default', 'config_upload', keys, new AbortController().signal);
    expect(rows).toEqual([{ id: 'd1' }, { id: 'd1' }]);
    expect(calls.filter((call) => call.table === 'documents')).toHaveLength(2);
    const first = calls[0]!;
    expect(first.ops).toContainEqual(['eq', ['tenant_key', 's:default']]);
    expect(first.ops).toContainEqual(['eq', ['source', 'config_upload']]);
    const inList = first.ops.find(([op]) => op === 'in')?.[1];
    expect(inList?.[0]).toBe('source_key');
    expect((inList?.[1] as string[]).length).toBe(200);
    expect(await store.chunkCount('s:default', 'd1', new AbortController().signal)).toBe(7);
    const chunks = calls.at(-1)!;
    expect(chunks.table).toBe('document_chunks');
    expect(chunks.ops).toContainEqual(['eq', ['tenant_key', 's:default']]);
    expect(chunks.ops).toContainEqual(['eq', ['document_id', 'd1']]);
  });
});

describe('stated limit of the carry-forward (D-48)', () => {
  it('the progressive final begin writes only the run own validity and never runs the carry', async () => {
    const { readFile } = await import('node:fs/promises');
    const source = await readFile(path.join(process.cwd(), 'src/lib/rag/ingest/callbacks/advance.ts'), 'utf8');
    expect(source).toContain('writeImportValidity(');
    expect(source).not.toContain('carryImportValidity');
    expect(source).not.toContain('applyImportValidity');
  });
});
