import { mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * CAP-06 (D-25, D-26, D-30, D-39): `rag:references import|export`. Whole-file validation of a tenant reference file kept outside the
 * repository, the report that always comes first, the apply pass through the reference service and the export, against an in-memory fake
 * of the 1037 functions and the attribute-definition list. MARKER sits in a pattern name, a pattern, an alias and a document key; it must
 * never reach output or a log, and neither may the raw tenant key.
 */

const MARKER = 'qzxrefmarkerword';
const ACTOR = '00000000-0000-4000-8000-0000000911a1';
const ORG_A = '00000000-0000-4000-8000-0000000911c1';
const ORG_B = '00000000-0000-4000-8000-0000000911c2';
const ON = { RAG_PIPELINE: 'v2', RAG_REFERENCE_KEYS: 'true', RAG_SUPPORTED_LANGUAGES: 'en', RAG_PRIMARY_LANGUAGE: 'en' };

type Row = Record<string, unknown>;
type Call = { fn: string; args: Row };

let logs: string[] = [];
let dir = '';

beforeEach(async () => {
  logs = [];
  const capture = (...args: unknown[]) => void logs.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '));
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, level).mockImplementation(capture);
  dir = await mkdtemp(path.join(os.tmpdir(), 'references-cli-'));
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.resetModules();
  await rm(dir, { recursive: true, force: true });
});

const RULE_SET = {
  key_template: '{doc}/{part}/{item}',
  document_key_attribute: 'doc_code',
  reference_patterns: [{ name: `cite ${MARKER}`, pattern: `(?<doc>${MARKER} [A-Z]+) part (?<part>[0-9][0-9.]*)`, flags: 'u' }],
  unit_patterns: [{ name: 'head', pattern: '^Part (?<part>[0-9][0-9.]*)', flags: 'u' }],
};

const ALIASES = [
  { alias: `${MARKER} One`, document_key: `${MARKER} ledger` },
  { alias: `${MARKER} One`, document_key: 'alpha ledger' },
  { alias: 'Beta', document_key: 'alpha ledger' },
];

/** An in-memory model of the 1037 list, upsert and alias functions plus the 1003 attribute-definition list, keyed by tenant. */
function fakeStore() {
  const tenants = new Map<string, { rules: Row | null; version: number; aliases: Array<[string, string]> }>();
  const calls: Call[] = [];
  let failApplyAt: number | null = null;
  let applies = 0;
  let notAdmin = false;
  let attributes: Row[] = [{ key: 'doc_code', type: 'code' }];
  const bucket = (key: string) => {
    let entry = tenants.get(key);
    if (!entry) tenants.set(key, (entry = { rules: null, version: 0, aliases: [] }));
    return entry;
  };
  const time = '2026-12-07T10:00:00.000Z';
  const answer = (fn: string, args: Row): { data: unknown; error: Row | null } => {
    const tenant = bucket(String(args.p_tenant_key));
    if (fn === 'rag_reference_rule_sets_list') {
      if (notAdmin || !tenant.rules) return { data: [], error: null };
      return { data: [{ rules: tenant.rules, version: tenant.version, rules_digest: 'a'.repeat(64), created_at: time, updated_at: time }], error: null };
    }
    if (fn === 'rag_reference_rules_for') {
      return { data: [{ rules: tenant.rules, version: tenant.version, rules_digest: 'a'.repeat(64), alias_count: tenant.aliases.length, aliases_digest: 'b'.repeat(64), aliases: null }], error: null };
    }
    if (fn === 'rag_attribute_definitions_list') {
      return { data: attributes.map((row) => ({ filterable: false, in_header: false, in_identifier_index: false, soft: false, updated_at: time, ...row })), error: null };
    }
    if (fn === 'rag_reference_rule_set_upsert') {
      if (notAdmin) return { data: null, error: { code: '42501', message: 'not_admin' } };
      const changed = JSON.stringify(tenant.rules) !== JSON.stringify(args.p_rules);
      if (changed) {
        tenant.rules = args.p_rules as Row;
        tenant.version += 1;
      }
      return { data: [{ rules: tenant.rules, version: tenant.version, rules_digest: 'a'.repeat(64), changed, created_at: time, updated_at: time }], error: null };
    }
    if (fn === 'rag_reference_alias_upsert') {
      if (notAdmin) return { data: null, error: { code: '42501', message: 'not_admin' } };
      const rows = args.p_rows as Array<{ alias: string; doc_key: string }>;
      if (rows.length > 1000) return { data: null, error: { code: '22023', message: 'invalid_argument', details: 'aliases' } };
      const dry = args.p_dry_run === true;
      if (!dry) {
        applies += 1;
        if (failApplyAt !== null && applies === failApplyAt) return { data: null, error: { code: 'XX000', message: 'connection lost' } };
      }
      const has = (alias: string, key: string) => tenant.aliases.some(([a, k]) => a === alias && k === key);
      const fresh = rows.filter((row) => !has(row.alias, row.doc_key));
      const storedBefore = tenant.aliases.length;
      const union = new Map<string, Set<string>>();
      for (const [a, k] of [...tenant.aliases, ...rows.map((row) => [row.alias, row.doc_key] as [string, string])]) {
        if (!rows.some((row) => row.alias === a)) continue;
        union.set(a, (union.get(a) ?? new Set()).add(k));
      }
      const ambiguous = [...union.values()].filter((keys) => keys.size >= 2).length;
      const storedAfter = storedBefore + fresh.length;
      if (!dry) {
        if (storedAfter > 5000) return { data: null, error: { code: '54000', message: 'limit_reached', details: 'aliases' } };
        for (const row of fresh) tenant.aliases.push([row.alias, row.doc_key]);
      }
      return { data: [{ received: rows.length, inserted: fresh.length, existing: rows.length - fresh.length, ambiguous, stored_before: storedBefore, stored_after: storedAfter }], error: null };
    }
    if (fn === 'rag_reference_aliases_list') {
      if (notAdmin) return { data: [], error: null };
      const sorted = [...tenant.aliases].sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0));
      const afterAlias = args.p_after_alias as string | null;
      const afterKey = args.p_after_doc_key as string | null;
      const page = sorted
        .filter(([a, k]) => afterAlias === null || a > afterAlias || (a === afterAlias && k > (afterKey as string)))
        .slice(0, Number(args.p_limit));
      return { data: page.map(([alias, doc_key]) => ({ alias, doc_key, created_at: time })), error: null };
    }
    return { data: [], error: null };
  };
  const db = {
    rpc(fn: string, args?: Row) {
      calls.push({ fn, args: args ?? {} });
      const response = answer(fn, args ?? {});
      const request = {
        abortSignal: () => request,
        then: (ok: (value: unknown) => unknown, ko?: (reason: unknown) => unknown) => Promise.resolve(response).then(ok, ko),
      };
      return request;
    },
  };
  return {
    db,
    calls,
    tenants,
    bucket,
    failApplyAt: (index: number) => void (failApplyAt = index),
    refuseActor: () => void (notAdmin = true),
    setAttributes: (rows: Row[]) => void (attributes = rows),
    reset: () => {
      calls.length = 0;
      applies = 0;
      failApplyAt = null;
    },
  };
}

type Store = ReturnType<typeof fakeStore>;

interface RunOptions {
  env?: Record<string, string>;
  scope?: 'ok' | 'refused' | 'unavailable';
  org?: string;
  cwd?: string;
  abort?: boolean;
}

async function run(store: Store, argv: string[], options: RunOptions = {}) {
  vi.resetModules();
  const env = { ...(options.env ?? ON) };
  const ragDeps = await import('@/lib/rag/deps');
  ragDeps.setRagDepsForTests({ ragEnv: () => env as never, adminClient: () => store.db as never });
  const ingestDeps = await import('@/lib/rag/ingest/deps');
  ingestDeps.setIngestDepsForTests({ db: () => store.db as never, ingestEnv: () => env as never });
  const out: string[] = [];
  const err: string[] = [];
  const scopeCalls: string[] = [];
  const controller = new AbortController();
  if (options.abort) controller.abort(new Error('interrupted'));
  try {
    const { mintScope } = await import('@/lib/rag/tenant/scope');
    const cli = await import('@/lib/rag/references/cli');
    const code = await cli.main(argv, { out: (line) => out.push(line), err: (line) => err.push(line) }, controller.signal, {
      resolveScope: async (key: string) => {
        scopeCalls.push(key);
        if (options.scope === 'refused') return { ok: false, reason: 'invalid_tenant' };
        if (options.scope === 'unavailable') return { ok: false, reason: 'unavailable' };
        return { ok: true, scope: mintScope('org', null, options.org ?? ORG_A) };
      },
      cwd: options.cwd ?? path.join(dir, 'workspace'),
    });
    return { code, out, err, scopeCalls, all: [...out, ...err, ...logs].join('\n') };
  } finally {
    ingestDeps.resetIngestDepsForTests();
    ragDeps.resetRagDepsForTests();
  }
}

async function referenceFile(name: string, content: unknown): Promise<string> {
  const target = path.join(dir, name);
  await writeFile(target, typeof content === 'string' ? content : JSON.stringify(content));
  return target;
}

const writes = (store: Store) =>
  store.calls.filter((call) => call.fn === 'rag_reference_rule_set_upsert' || (call.fn === 'rag_reference_alias_upsert' && call.args.p_dry_run !== true));
const importArgs = (file: string, ...rest: string[]) => ['import', '--tenant', `o:${ORG_A}`, '--actor', ACTOR, '--file', file, ...rest];
const exportArgs = (out: string, org = ORG_A) => ['export', '--tenant', `o:${org}`, '--actor', ACTOR, '--out', out];
const manyAliases = (count: number, prefix = 'row') => Array.from({ length: count }, (_, i) => ({ alias: `${prefix} ${i}`, document_key: `key ${i}` }));

function expectClean(all: string) {
  expect(all).not.toContain(MARKER);
  expect(all.toLowerCase()).not.toContain(MARKER);
  expect(all).not.toContain(ORG_A);
  expect(all).not.toContain(ORG_B);
}

describe('parseReferencesArgs', () => {
  it('accepts the two subcommands and refuses every malformed form', async () => {
    const { parseReferencesArgs, USAGE } = await import('@/lib/rag/references/cli');
    expect(parseReferencesArgs(['import', '--tenant', 's:default', '--actor', ACTOR, '--file', 'f.json'])).toEqual({
      ok: true,
      command: 'import',
      tenantKey: 's:default',
      actorUserId: ACTOR,
      file: 'f.json',
      apply: false,
    });
    expect(parseReferencesArgs(['import', '--tenant', 's:default', '--actor', ACTOR, '--file', 'f.json', '--apply'])).toMatchObject({ ok: true, apply: true });
    expect(parseReferencesArgs(['export', '--tenant', 's:default', '--actor', ACTOR, '--out', 'o.json'])).toEqual({
      ok: true,
      command: 'export',
      tenantKey: 's:default',
      actorUserId: ACTOR,
      out: 'o.json',
    });
    const bad = [
      [],
      ['--tenant', 's:default'],
      ['import', '--actor', ACTOR, '--file', 'f'],
      ['import', '--tenant', 's:default', '--file', 'f'],
      ['import', '--tenant', 's:default', '--actor', ACTOR],
      ['import', '--tenant', 's:default', '--actor', 'not-a-uuid', '--file', 'f'],
      ['import', '--tenant', 's:default', '--actor', ACTOR, '--file', 'f', '--dry-run', '--apply'],
      ['import', '--tenant', 's:default', '--actor', ACTOR, '--file', 'f', '--apply', '--apply'],
      ['export', '--tenant', 's:default', '--actor', ACTOR, '--out', 'o', '--apply'],
      ['export', '--tenant', 's:default', '--actor', ACTOR],
      ['import', '--tenant', 's:default', '--tenant', 's:default', '--actor', ACTOR, '--file', 'f'],
      ['import', '--tenant', '--actor', ACTOR, '--file', 'f'],
      ['import', '--tenant', 's:default', '--actor', ACTOR, '--file', 'f', '--bogus'],
    ];
    for (const argv of bad) expect(parseReferencesArgs(argv).ok, argv.join(' ')).toBe(false);
    expect(USAGE).toContain('Exit codes: 0 done, 1 failed, 2 report only, 3 file refused, 64 usage.');
    expect(USAGE).toContain('Stored rows the file does not name are kept, never deleted');
  });

  it('prints the usage and exits 64 for a malformed call', async () => {
    const store = fakeStore();
    const result = await run(store, ['import']);
    expect(result.code).toBe(64);
    expect(result.err.join('\n')).toContain('usage: npm run rag:references');
    expect(store.calls).toEqual([]);
  });
});

describe('rag:references switch', () => {
  it('exits 64 with one fixed line before any tenant check, file read or rpc while the switch is not effectively on', async () => {
    for (const env of [{ ...ON, RAG_REFERENCE_KEYS: 'false' }, { ...ON, RAG_PIPELINE: 'legacy' }]) {
      const store = fakeStore();
      const result = await run(store, importArgs(path.join(dir, 'missing.json')), { env });
      expect(result.code).toBe(64);
      const { SWITCH_OFF_LINE } = await import('@/lib/rag/references/cli');
      expect(result.err).toEqual([SWITCH_OFF_LINE]);
      expect(SWITCH_OFF_LINE).toContain('RAG_REFERENCE_KEYS');
      expect(SWITCH_OFF_LINE).toContain('RAG_PIPELINE=v2');
      expect(SWITCH_OFF_LINE).toMatch(/nothing was read or written$/);
      expect(result.scopeCalls).toEqual([]);
      expect(store.calls).toEqual([]);
    }
  });
});

describe('rag:references import report', () => {
  it('reports first and exits 2 without --apply or with --dry-run, with no write rpc', async () => {
    const store = fakeStore();
    const file = await referenceFile('refs.json', { schema_version: 1, rule_set: RULE_SET, aliases: ALIASES });
    for (const extra of [[], ['--dry-run']]) {
      store.reset();
      const result = await run(store, importArgs(file, ...extra));
      expect(result.code).toBe(2);
      const text = result.out.join('\n');
      expect(result.out[0]).toMatch(/^\[RAG References\] tenant [0-9a-f]{12}$/);
      expect(text).toContain('rule set: create (reference patterns 1, unit patterns 1, levels 2)');
      expect(text).toContain('aliases in file: rows 3, aliases 2, with two or more document keys 1');
      expect(text).toContain('aliases: new 3, existing 0, stored before 0, stored after 3, ambiguous 1');
      expect(text).toContain('report only, nothing written');
      expect(writes(store)).toEqual([]);
      const dryRuns = store.calls.filter((call) => call.fn === 'rag_reference_alias_upsert');
      expect(dryRuns.length).toBeGreaterThan(0);
      expect(dryRuns.every((call) => call.args.p_dry_run === true && call.args.p_tenant_key === `o:${ORG_A}` && call.args.p_actor === ACTOR)).toBe(true);
      expect(result.out.every((line) => line.startsWith('[RAG References]'))).toBe(true);
      expectClean(result.all);
    }
  });

  it('refuses a refused tenant with 64 and an unavailable check with 1, before any rpc', async () => {
    const store = fakeStore();
    const file = await referenceFile('refs.json', { aliases: ALIASES });
    expect((await run(store, importArgs(file), { scope: 'refused' })).code).toBe(64);
    expect((await run(store, importArgs(file), { scope: 'unavailable' })).code).toBe(1);
    expect(store.calls).toEqual([]);
  });

  it('exits 64 with usage for an unreadable file', async () => {
    const store = fakeStore();
    const result = await run(store, importArgs(path.join(dir, 'missing.json')));
    expect(result.code).toBe(64);
    expect(result.err.join('\n')).toContain('usage: npm run rag:references');
    expect(store.calls).toEqual([]);
  });

  it('says not in file for a file without a rule set and keeps the stored rule set', async () => {
    const store = fakeStore();
    const seed = await referenceFile('seed.json', { rule_set: RULE_SET });
    expect((await run(store, importArgs(seed, '--apply'))).code).toBe(0);
    store.reset();
    const file = await referenceFile('aliases.json', { aliases: ALIASES });
    const result = await run(store, importArgs(file, '--apply'));
    expect(result.code).toBe(0);
    expect(result.out.join('\n')).toContain('rule set: not in file');
    expect(store.calls.some((call) => call.fn === 'rag_reference_rule_set_upsert')).toBe(false);
    expect(store.tenants.get(`o:${ORG_A}`)?.rules).not.toBeNull();
  });

  it('keeps the stored aliases for a file with a rule set only', async () => {
    const store = fakeStore();
    const seed = await referenceFile('seed.json', { aliases: ALIASES });
    expect((await run(store, importArgs(seed, '--apply'))).code).toBe(0);
    store.reset();
    const file = await referenceFile('rules.json', { rule_set: RULE_SET });
    const result = await run(store, importArgs(file, '--apply'));
    expect(result.code).toBe(0);
    expect(result.out.join('\n')).toContain('aliases in file: rows 0, aliases 0, with two or more document keys 0');
    expect(store.calls.some((call) => call.fn === 'rag_reference_alias_upsert')).toBe(false);
    expect(store.tenants.get(`o:${ORG_A}`)?.aliases).toHaveLength(3);
  });
});

describe('rag:references import refusals', () => {
  it.each([
    ['not JSON', '{', 'invalid_json'],
    ['a tenant field', { tenant_key: `o:${ORG_B}`, aliases: [] }, 'unrecognized_keys'],
    ['a contract violation', { schema_version: 2 }, 'invalid_literal'],
    ['a backreference', { rule_set: { ...RULE_SET, reference_patterns: [{ name: 'r', pattern: '(?<doc>[A-Z]+) \\k<doc> (?<part>[0-9][0-9.]*)', flags: 'u' }] } }, 'rule_set.reference_patterns.0.pattern: backreference'],
    ['an alias that normalizes to nothing', { aliases: [{ alias: 'ok', document_key: 'k' }, { alias: '\u0007', document_key: 'k' }] }, 'aliases.1.alias: invalid_alias'],
    ['a document key that normalizes to nothing', { aliases: [{ alias: 'ok', document_key: '\u0007x' }] }, 'aliases.0.document_key: invalid_document_key'],
    ['5,001 rows', { aliases: manyAliases(5001) }, 'aliases: too_big'],
  ])('refuses %s with exit 3, the place and code, and no rpc', async (_label, content, expected) => {
    const store = fakeStore();
    const file = await referenceFile('refs.json', content);
    const result = await run(store, importArgs(file, '--apply'));
    expect(result.code).toBe(3);
    const text = result.err.join('\n');
    expect(text).toContain(expected);
    expect(text).toContain('file refused');
    expect(store.calls).toEqual([]);
    expectClean(result.all);
  });

  it('refuses a file one byte over import_file_max_bytes with file_too_large', async () => {
    const store = fakeStore();
    const target = path.join(dir, 'big.json');
    await writeFile(target, Buffer.alloc(8 * 1024 * 1024 + 1, 0x20));
    const result = await run(store, importArgs(target));
    expect(result.code).toBe(3);
    expect(result.err.join('\n')).toContain('(file): file_too_large');
    expect(store.calls).toEqual([]);
  });

  it('refuses an attribute that is not a code or text definition of the tenant with unknown_attribute', async () => {
    for (const attributes of [[], [{ key: 'doc_code', type: 'text_list' }], [{ key: 'other', type: 'code' }]]) {
      const store = fakeStore();
      store.setAttributes(attributes);
      const file = await referenceFile('refs.json', { rule_set: RULE_SET, aliases: ALIASES });
      const result = await run(store, importArgs(file, '--apply'));
      expect(result.code).toBe(3);
      expect(result.err.join('\n')).toContain('rule_set.document_key_attribute: unknown_attribute');
      expect(writes(store)).toEqual([]);
    }
    const store = fakeStore();
    store.setAttributes([{ key: 'doc_code', type: 'text' }]);
    const file = await referenceFile('refs.json', { rule_set: RULE_SET });
    expect((await run(store, importArgs(file))).code).toBe(2);
  });

  it('refuses a projected alias count above 5,000 with aliases_over_limit and no write', async () => {
    const store = fakeStore();
    const tenant = store.bucket(`o:${ORG_A}`);
    for (const row of manyAliases(4000, 'stored')) tenant.aliases.push([row.alias, row.document_key]);
    const file = await referenceFile('refs.json', { aliases: manyAliases(1500) });
    const result = await run(store, importArgs(file, '--apply'));
    expect(result.code).toBe(3);
    expect(result.err.join('\n')).toContain('aliases: aliases_over_limit');
    expect(writes(store)).toEqual([]);
    expect(tenant.aliases).toHaveLength(4000);
  });

  it('counts duplicate rows after normalization once and does not refuse them', async () => {
    const store = fakeStore();
    const file = await referenceFile('refs.json', { aliases: [{ alias: 'Beta', document_key: 'Alpha  Ledger' }, { alias: ' beta ', document_key: 'alpha ledger' }] });
    const result = await run(store, importArgs(file));
    expect(result.code).toBe(2);
    expect(result.out.join('\n')).toContain('aliases in file: rows 2, aliases 1, with two or more document keys 0');
    expect(result.out.join('\n')).toContain('aliases: new 1, existing 0');
  });
});

describe('rag:references import apply', () => {
  it('writes through the service with --apply, then a second identical run is unchanged with only dry runs', async () => {
    const store = fakeStore();
    const file = await referenceFile('refs.json', { schema_version: 1, rule_set: RULE_SET, aliases: ALIASES });
    const first = await run(store, importArgs(file, '--apply'));
    expect(first.code).toBe(0);
    expect(writes(store).map((call) => [call.fn, call.args.p_tenant_key, call.args.p_actor])).toEqual([
      ['rag_reference_rule_set_upsert', `o:${ORG_A}`, ACTOR],
      ['rag_reference_alias_upsert', `o:${ORG_A}`, ACTOR],
    ]);
    expect(first.out.join('\n')).toContain('aliases written: 1 of 1 batches, stored after 3');
    expect(first.out[first.out.length - 1]).toBe('[RAG References] done');
    expectClean(first.all);

    store.reset();
    const second = await run(store, importArgs(file, '--apply'));
    expect(second.code).toBe(0);
    const text = second.out.join('\n');
    expect(text).toContain('rule set: unchanged');
    expect(text).toContain('aliases: new 0, existing 3, stored before 3, stored after 3');
    expect(writes(store)).toEqual([]);
  });

  it('replaces a different rule set', async () => {
    const store = fakeStore();
    const seed = await referenceFile('seed.json', { rule_set: RULE_SET });
    expect((await run(store, importArgs(seed, '--apply'))).code).toBe(0);
    store.reset();
    const changed = await referenceFile('changed.json', { rule_set: { ...RULE_SET, key_template: '{doc} {part}.{item}' } });
    const result = await run(store, importArgs(changed, '--apply'));
    expect(result.code).toBe(0);
    expect(result.out.join('\n')).toContain('rule set: replace');
    expect(writes(store).map((call) => call.fn)).toEqual(['rag_reference_rule_set_upsert']);
  });

  it('exits 1 when the second alias batch is refused, says one batch landed, and a rerun completes', async () => {
    const store = fakeStore();
    const file = await referenceFile('refs.json', { aliases: manyAliases(1500) });
    store.failApplyAt(2);
    const failed = await run(store, importArgs(file, '--apply'));
    expect(failed.code).toBe(1);
    expect(failed.err.join('\n')).toContain('failed at alias batch 2 of 2: unavailable; 1 of 2 alias batches landed');
    expect(failed.err.join('\n')).toContain('running the same file again completes the import');
    expect(failed.all).not.toContain('connection lost');
    expect(store.tenants.get(`o:${ORG_A}`)?.aliases).toHaveLength(1000);
    store.reset();
    const rerun = await run(store, importArgs(file, '--apply'));
    expect(rerun.code).toBe(0);
    expect(rerun.out.join('\n')).toContain('aliases: new 500, existing 1000');
    expect(store.tenants.get(`o:${ORG_A}`)?.aliases).toHaveLength(1500);
  });

  it('exits 64 with actor refused when SQL refuses the actor, and 1 when interrupted', async () => {
    const store = fakeStore();
    store.refuseActor();
    const file = await referenceFile('refs.json', { rule_set: RULE_SET, aliases: ALIASES });
    const refused = await run(store, importArgs(file, '--apply'));
    expect(refused.code).toBe(64);
    expect(refused.err.join('\n')).toContain('actor refused');
    const aborted = await run(fakeStore(), importArgs(file, '--apply'), { abort: true });
    expect(aborted.code).toBe(1);
  });
});

describe('rag:references export', () => {
  it('writes a new 0600 file in the contract shape that imports into another tenant as all new', async () => {
    const store = fakeStore();
    const seed = await referenceFile('seed.json', { rule_set: RULE_SET, aliases: ALIASES });
    expect((await run(store, importArgs(seed, '--apply'))).code).toBe(0);
    const outA = path.join(dir, 'export-a.json');
    const exported = await run(store, exportArgs(outA));
    expect(exported.code).toBe(0);
    expect(exported.out.join('\n')).toContain('exported: rule set 1, aliases 3');
    expectClean(exported.all);
    expect((await stat(outA)).mode & 0o777).toBe(0o600);
    const textA = await readFile(outA, 'utf8');
    for (const banned of ['tenant_key', '"version"', 'digest', 'updated_at', ACTOR, ORG_A]) expect(textA).not.toContain(banned);
    const parsed = JSON.parse(textA);
    expect(Object.keys(parsed).sort()).toEqual(['aliases', 'rule_set', 'schema_version']);
    const aliasPairs = parsed.aliases.map((row: { alias: string; document_key: string }) => `${row.alias}|${row.document_key}`);
    expect(aliasPairs).toEqual([...aliasPairs].sort());

    const { readReferenceFile } = await import('@/lib/rag/references/transfer');
    expect((await readReferenceFile(outA, { signal: new AbortController().signal })).ok).toBe(true);

    store.reset();
    const intoB = await run(store, ['import', '--tenant', `o:${ORG_B}`, '--actor', ACTOR, '--file', outA], { org: ORG_B });
    expect(intoB.code).toBe(2);
    expect(intoB.out.join('\n')).toContain('rule set: create');
    expect(intoB.out.join('\n')).toContain('aliases: new 3, existing 0, stored before 0, stored after 3');
    const appliedB = await run(store, ['import', '--tenant', `o:${ORG_B}`, '--actor', ACTOR, '--file', outA, '--apply'], { org: ORG_B });
    expect(appliedB.code).toBe(0);
    const outB = path.join(dir, 'export-b.json');
    expect((await run(store, exportArgs(outB, ORG_B), { org: ORG_B })).code).toBe(0);
    expect(await readFile(outB, 'utf8')).toBe(textA);
  });

  it('pages through more aliases than one page', async () => {
    const store = fakeStore();
    const tenant = store.bucket(`o:${ORG_A}`);
    for (const row of manyAliases(2500)) tenant.aliases.push([row.alias, row.document_key]);
    const out = path.join(dir, 'many.json');
    const result = await run(store, exportArgs(out));
    expect(result.code).toBe(0);
    expect(JSON.parse(await readFile(out, 'utf8')).aliases).toHaveLength(2500);
  });

  it('refuses an existing path and a path inside the working tree, and writes no file for nothing stored', async () => {
    const store = fakeStore();
    const existing = await referenceFile('exists.json', '{}');
    expect((await run(store, exportArgs(existing))).code).toBe(64);
    const inside = path.join(dir, 'workspace', 'out.json');
    expect((await run(store, exportArgs(inside), { cwd: path.join(dir, 'workspace') })).code).toBe(64);
    expect(store.calls).toEqual([]);
    const empty = path.join(dir, 'empty.json');
    const result = await run(store, exportArgs(empty));
    expect(result.code).toBe(0);
    expect(result.out.join('\n')).toContain('nothing to export');
    await expect(stat(empty)).rejects.toThrow();
  });

  it('refuses a path that reaches the working tree through a symlink, and a working tree named through a symlink', async () => {
    const store = fakeStore();
    const workspace = path.join(dir, 'workspace');
    await mkdir(workspace, { recursive: true });
    const link = path.join(dir, 'link-to-workspace');
    await symlink(workspace, link, 'dir');
    expect((await run(store, exportArgs(path.join(link, 'out.json')), { cwd: workspace })).code).toBe(64);
    expect((await run(store, exportArgs(path.join(link, 'nested', 'out.json')), { cwd: workspace })).code).toBe(64);
    expect((await run(store, exportArgs(path.join(workspace, 'out.json')), { cwd: link })).code).toBe(64);
    expect(store.calls).toEqual([]);
  });

  it('refuses an export above the import cap with export_too_large and writes nothing', async () => {
    const store = fakeStore();
    const tenant = store.bucket(`o:${ORG_A}`);
    const long = 'x'.repeat(190);
    for (let i = 0; i < 5000; i += 1) tenant.aliases.push([`${long} ${i}`, `${long} ${i}`]);
    vi.resetModules();
    const out = path.join(dir, 'too-large.json');
    const params = await import('@/lib/rag/references/params');
    const raw = JSON.parse(await readFile(path.join(process.cwd(), 'config/rag/reference-keys.json'), 'utf8'));
    params.setReferenceKeysParamsForTests({ ...raw, import_file_max_bytes: 1_000_000 });
    const ragDeps = await import('@/lib/rag/deps');
    ragDeps.setRagDepsForTests({ ragEnv: () => ({ ...ON }) as never, adminClient: () => store.db as never });
    const { mintScope } = await import('@/lib/rag/tenant/scope');
    const { runReferenceExport } = await import('@/lib/rag/references/transfer');
    const err: string[] = [];
    try {
      const outcome = await runReferenceExport(
        { scope: mintScope('org', null, ORG_A), actorUserId: ACTOR, out, cwd: path.join(dir, 'workspace') },
        { signal: new AbortController().signal, io: { out: () => undefined, err: (line) => err.push(line) } },
      );
      expect(outcome.exitCode).toBe(1);
      expect(err.join('\n')).toContain('export_too_large');
      await expect(stat(out)).rejects.toThrow();
    } finally {
      params.setReferenceKeysParamsForTests(null);
      ragDeps.resetRagDepsForTests();
    }
  });
});
