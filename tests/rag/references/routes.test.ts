import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ADMIN_ID = '00000000-0000-4000-8000-0000000091a1';
const MEMBER_ID = '00000000-0000-4000-8000-0000000091b1';
const MARKER = 'QZXREFMARKER';
const SAMPLE_MARKER = 'QZXSAMPLEWORD';
const TENANT_KEY = 's:default';

type Row = Record<string, unknown>;
type RpcOutcome = { data: unknown; error: { code?: string; message: string; details?: string } | null };

const state = {
  env: {} as Record<string, string>,
  session: null as { id: string } | null,
  tables: {} as Record<string, Row[]>,
  rpcCalls: [] as Array<{ fn: string; args: Record<string, unknown> }>,
  outcomes: {} as Record<string, RpcOutcome>,
  sessionLookups: 0,
};

function query(table: string) {
  const filters: Array<(row: Row) => boolean> = [];
  let limit = Infinity;
  const run = () => ({ data: (state.tables[table] ?? []).filter((row) => filters.every((filter) => filter(row))).slice(0, limit), error: null });
  const builder = {
    select: () => builder,
    abortSignal: () => builder,
    order: () => builder,
    limit(value: number) {
      limit = value;
      return builder;
    },
    eq(column: string, value: unknown) {
      filters.push((row) => row[column] === value);
      return builder;
    },
    in(column: string, values: unknown[]) {
      filters.push((row) => values.includes(row[column]));
      return builder;
    },
    maybeSingle() {
      const result = run();
      return Promise.resolve({ data: result.data[0] ?? null, error: null });
    },
    then(onFulfilled: (value: unknown) => unknown, onRejected?: (reason: unknown) => unknown) {
      return Promise.resolve(run()).then(onFulfilled, onRejected);
    },
  };
  return builder;
}

function fakeClient() {
  return {
    auth: {
      getUser: async () => ({ data: { user: null }, error: { message: 'invalid' } }),
      admin: { getUserById: async () => ({ data: { user: null }, error: { message: 'not found' } }) },
    },
    from: (table: string) => query(table),
    rpc(fn: string, args: Record<string, unknown>) {
      state.rpcCalls.push({ fn, args });
      const outcome = state.outcomes[fn] ?? { data: [], error: null };
      const request = {
        abortSignal: () => request,
        then: (onFulfilled: (value: RpcOutcome) => unknown, onRejected?: (reason: unknown) => unknown) => Promise.resolve(outcome).then(onFulfilled, onRejected),
      };
      return request;
    },
  };
}

async function load() {
  vi.resetModules();
  process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'single-tenant';
  vi.doMock('@/lib/supabase/server', () => ({
    createClient: async () => ({
      auth: {
        getUser: async () => {
          state.sessionLookups += 1;
          return { data: { user: state.session } };
        },
      },
    }),
  }));
  vi.doMock('@/lib/supabase', () => ({ getSupabaseAdmin: () => fakeClient(), getSupabase: () => ({}) }));
  const ragDeps = await import('@/lib/rag/deps');
  ragDeps.setRagDepsForTests({ ragEnv: () => ({ ...state.env }) as never, adminClient: () => fakeClient() as never });
  const ingestDeps = await import('@/lib/rag/ingest/deps');
  ingestDeps.setIngestDepsForTests({ db: () => fakeClient() as never, ingestEnv: () => ({ ...state.env }) as never });
  const rules = await import('@/app/api/rag/admin/reference-rules/route');
  const test = await import('@/app/api/rag/admin/reference-rules/test/route');
  const aliases = await import('@/app/api/rag/admin/reference-aliases/route');
  return { rules, test, aliases };
}

function req(url: string, init: { method?: string; body?: unknown; rawBody?: string } = {}) {
  const body = init.rawBody ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined);
  return new Request(`http://localhost${url}`, {
    method: init.method ?? 'GET',
    headers: { 'content-type': 'application/json' },
    ...(body !== undefined ? { body } : {}),
  });
}

const RULE_SET = {
  key_template: '{doc}/{part}',
  document_key_attribute: 'doc_code',
  reference_patterns: [{ name: 'cite', pattern: '(?<doc>Zorvex [A-Z]+) part (?<part>[0-9][0-9.]*)', flags: 'u' }],
  unit_patterns: [{ name: 'head', pattern: '^Part (?<part>[0-9][0-9.]*)', flags: 'u' }],
};

const STORED_ROW = {
  rules: RULE_SET,
  version: 3,
  rules_digest: 'a'.repeat(64),
  changed: true,
  created_at: '2026-12-07T10:00:00.000Z',
  updated_at: '2026-12-07T11:00:00.000Z',
};

const FOR_ROW = { rules: RULE_SET, version: 3, rules_digest: 'a'.repeat(64), alias_count: 2, aliases_digest: 'b'.repeat(64), aliases: null };

const RULES_JSON = {
  key_template: RULE_SET.key_template,
  document_key_attribute: RULE_SET.document_key_attribute,
  reference_patterns: RULE_SET.reference_patterns,
  unit_patterns: RULE_SET.unit_patterns,
  version: 3,
  rules_digest: 'a'.repeat(64),
  aliases_digest: 'b'.repeat(64),
  alias_count: 2,
  updated_at: '2026-12-07T11:00:00.000Z',
};

const referenceCalls = () => state.rpcCalls.filter((call) => call.fn.startsWith('rag_reference_'));

function resetState() {
  state.env = {
    RAG_PIPELINE: 'v2',
    RAG_REFERENCE_KEYS: 'true',
    RAG_SUPPORTED_LANGUAGES: 'en',
    RAG_PRIMARY_LANGUAGE: 'en',
  };
  state.session = null;
  state.rpcCalls = [];
  state.sessionLookups = 0;
  state.tables = { admin_users: [{ id: ADMIN_ID }], organization_members: [] };
  state.outcomes = {
    rag_reference_rule_sets_list: { data: [STORED_ROW], error: null },
    rag_reference_rules_for: { data: [FOR_ROW], error: null },
    rag_reference_rule_set_upsert: { data: [STORED_ROW], error: null },
    rag_reference_rule_set_delete: { data: 3, error: null },
    rag_reference_aliases_list: { data: [], error: null },
    rag_reference_alias_upsert: {
      data: [{ received: 2, inserted: 1, existing: 1, ambiguous: 0, stored_before: 4, stored_after: 5 }],
      error: null,
    },
    rag_reference_alias_delete: { data: 1, error: null },
  };
}

let logged: string[];

beforeEach(() => {
  resetState();
  logged = [];
  for (const method of ['warn', 'error', 'log', 'info', 'debug'] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logged.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '));
    });
  }
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
  delete process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE;
});

function expectNoSecrets(text: string) {
  expect(text).not.toContain(TENANT_KEY);
  expect(text).not.toContain(ADMIN_ID);
}

describe('reference-rules route', () => {
  it.each([
    ['unset', { RAG_REFERENCE_KEYS: undefined }],
    ['false', { RAG_REFERENCE_KEYS: 'false' }],
    ['true under the legacy pipeline', { RAG_PIPELINE: 'legacy' }],
  ])('answers 404 with no session lookup and no rpc while the switch is %s', async (_label, patch) => {
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) delete state.env[key];
      else state.env[key] = value;
    }
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const answers = [
      await loaded.rules.GET(req('/api/rag/admin/reference-rules')),
      await loaded.rules.PUT(req('/api/rag/admin/reference-rules', { method: 'PUT', body: { rule_set: RULE_SET } })),
      await loaded.rules.DELETE(req('/api/rag/admin/reference-rules', { method: 'DELETE' })),
    ];
    for (const answer of answers) {
      expect(answer.status).toBe(404);
      expect(answer.headers.get('cache-control')).toBe('no-store');
      expect(await answer.json()).toEqual({ success: false, error: 'Not found' });
    }
    expect(state.sessionLookups).toBe(0);
    expect(state.rpcCalls).toEqual([]);
  });

  it('GET answers the projection of the stored rule set, with the actor and tenant from the admission', async () => {
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const answer = await loaded.rules.GET(req('/api/rag/admin/reference-rules'));
    expect(answer.status).toBe(200);
    const text = await answer.text();
    expect(JSON.parse(text)).toEqual({ success: true, item: RULES_JSON });
    expectNoSecrets(text);
    expect(referenceCalls()[0]).toEqual({ fn: 'rag_reference_rule_sets_list', args: { p_actor: ADMIN_ID, p_tenant_key: TENANT_KEY } });
  });

  it('GET answers item null without a stored rule set', async () => {
    state.outcomes.rag_reference_rule_sets_list = { data: [], error: null };
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const answer = await loaded.rules.GET(req('/api/rag/admin/reference-rules'));
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ success: true, item: null });
  });

  it('PUT probes the rule set, then upserts it and answers the stored rule set with changed', async () => {
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const answer = await loaded.rules.PUT(req('/api/rag/admin/reference-rules', { method: 'PUT', body: { rule_set: RULE_SET } }));
    expect(answer.status).toBe(200);
    const text = await answer.text();
    const body = JSON.parse(text);
    expect(body.success).toBe(true);
    expect(body.changed).toBe(true);
    expect(body.item.version).toBe(3);
    expect(body.item.rules_digest).toBe('a'.repeat(64));
    expectNoSecrets(text);
    const upsert = referenceCalls().find((call) => call.fn === 'rag_reference_rule_set_upsert');
    expect(upsert?.args).toEqual({ p_actor: ADMIN_ID, p_tenant_key: TENANT_KEY, p_rules: RULE_SET });
  });

  it('PUT refuses a backreference with its body path and code, makes no upsert and echoes no pattern', async () => {
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const ruleSet = { ...RULE_SET, reference_patterns: [{ name: 'cite', pattern: `(?<doc>${MARKER}) (?<part>[0-9]+)\\2`, flags: 'u' }] };
    const answer = await loaded.rules.PUT(req('/api/rag/admin/reference-rules', { method: 'PUT', body: { rule_set: ruleSet } }));
    expect(answer.status).toBe(400);
    const text = await answer.text();
    const body = JSON.parse(text);
    expect(body.error).toBe('invalid_reference_rules');
    expect(body.details).toContainEqual({ path: 'rule_set.reference_patterns.0.pattern', message: 'backreference' });
    for (const detail of body.details) expect(detail.path.startsWith('rule_set.')).toBe(true);
    expect(text).not.toContain(MARKER);
    expect(logged.join('\n')).not.toContain(MARKER);
    expect(referenceCalls().some((call) => call.fn === 'rag_reference_rule_set_upsert')).toBe(false);
  });

  it('PUT with an extra body key answers 400 and makes no call', async () => {
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const answer = await loaded.rules.PUT(
      req('/api/rag/admin/reference-rules', { method: 'PUT', body: { rule_set: RULE_SET, tenant_key: 'u:00000000-0000-4000-8000-000000009999' } }),
    );
    expect(answer.status).toBe(400);
    expect(referenceCalls()).toEqual([]);
  });

  it('a non-admin answers 403 with no reference call', async () => {
    const loaded = await load();
    state.session = { id: MEMBER_ID };
    const answer = await loaded.rules.GET(req('/api/rag/admin/reference-rules'));
    expect(answer.status).toBe(403);
    expect(referenceCalls()).toEqual([]);
  });

  it.each([
    ['unknown_attribute', { code: '22023', message: 'unknown_attribute', details: 'document_key_attribute' }, 409, { success: false, error: 'unknown_attribute' }],
    ['limit_reached', { code: '54000', message: 'limit_reached', details: 'unit_patterns' }, 409, { success: false, error: 'limit_reached', limit: 'unit_patterns' }],
    ['not_admin', { code: '42501', message: 'not_admin' }, 403, { success: false, error: 'Forbidden' }],
    ['an unknown SQLSTATE', { code: 'XX000', message: 'boom' }, 503, { success: false, error: 'Reference administration is unavailable' }],
  ])('maps an SQL refusal %s', async (_label, error, status, expected) => {
    state.outcomes.rag_reference_rule_set_upsert = { data: null, error };
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const answer = await loaded.rules.PUT(req('/api/rag/admin/reference-rules', { method: 'PUT', body: { rule_set: RULE_SET } }));
    expect(answer.status).toBe(status);
    expect(await answer.json()).toEqual(expected);
  });

  it('DELETE answers the deleted version; not_found answers 404', async () => {
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const answer = await loaded.rules.DELETE(req('/api/rag/admin/reference-rules', { method: 'DELETE' }));
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ success: true, version: 3 });
    expect(referenceCalls()).toEqual([{ fn: 'rag_reference_rule_set_delete', args: { p_actor: ADMIN_ID, p_tenant_key: TENANT_KEY } }]);

    state.outcomes.rag_reference_rule_set_delete = { data: null, error: { code: 'P0002', message: 'not_found' } };
    const missing = await loaded.rules.DELETE(req('/api/rag/admin/reference-rules', { method: 'DELETE' }));
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({ success: false, error: 'not_found' });
  });
});

const WRITE_RPCS = ['rag_reference_rule_set_upsert', 'rag_reference_rule_set_delete', 'rag_reference_alias_upsert', 'rag_reference_alias_delete'];

describe('reference-rules test and reference-aliases routes', () => {
  it('answer 404 with no session lookup and no rpc while the switch is off', async () => {
    delete state.env.RAG_REFERENCE_KEYS;
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const answers = [
      await loaded.test.POST(req('/api/rag/admin/reference-rules/test', { method: 'POST', body: { sample: 'x' } })),
      await loaded.aliases.GET(req('/api/rag/admin/reference-aliases')),
      await loaded.aliases.POST(req('/api/rag/admin/reference-aliases', { method: 'POST', body: { aliases: [{ alias: 'a', document_key: 'b' }] } })),
      await loaded.aliases.DELETE(req('/api/rag/admin/reference-aliases', { method: 'DELETE', body: { alias: 'a' } })),
    ];
    for (const answer of answers) {
      expect(answer.status).toBe(404);
      expect(await answer.json()).toEqual({ success: false, error: 'Not found' });
    }
    expect(state.sessionLookups).toBe(0);
    expect(state.rpcCalls).toEqual([]);
  });

  it('test route matches a sample against a draft, writes nothing and logs neither sample nor pattern', async () => {
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const draft = { ...RULE_SET, reference_patterns: [{ name: 'cite', pattern: '(?<doc>Zorvex [A-Z]+) part (?<part>[0-9][0-9.]*)', flags: 'u' }] };
    const sample = `${SAMPLE_MARKER} see Zorvex ALPHA part 4.2 here\nPart 7\nplain line`;
    const answer = await loaded.test.POST(req('/api/rag/admin/reference-rules/test', { method: 'POST', body: { sample, rule_set: draft } }));
    expect(answer.status).toBe(200);
    const body = await answer.json();
    expect(body.success).toBe(true);
    expect(body.truncated).toBe(false);
    expect(body.references).toEqual([
      { start: sample.indexOf('Zorvex'), end: sample.indexOf(' here'), doc: 'zorvex alpha', unit_path: ['part=4.2'], key: 'zorvex alpha/4.2', pattern_index: 0 },
    ]);
    expect(body.units).toEqual([{ line: 1, level: 'part', marker: '7' }]);
    expect(state.rpcCalls.filter((call) => WRITE_RPCS.includes(call.fn))).toEqual([]);
    const logs = logged.join('\n');
    expect(logs).not.toContain(SAMPLE_MARKER);
    expect(logs).not.toContain('Zorvex');
  });

  it('test route refuses a bad draft with paths and codes, and answers 404 without a draft or stored rules', async () => {
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const bad = { ...RULE_SET, reference_patterns: [{ name: 'cite', pattern: `(?<doc>${MARKER}) (?<part>[0-9]+)\\2`, flags: 'u' }] };
    const refused = await loaded.test.POST(req('/api/rag/admin/reference-rules/test', { method: 'POST', body: { sample: 'x', rule_set: bad } }));
    expect(refused.status).toBe(400);
    const text = await refused.text();
    expect(JSON.parse(text).error).toBe('invalid_reference_rules');
    expect(text).not.toContain(MARKER);

    state.outcomes.rag_reference_rule_sets_list = { data: [], error: null };
    const missing = await loaded.test.POST(req('/api/rag/admin/reference-rules/test', { method: 'POST', body: { sample: 'x' } }));
    expect(missing.status).toBe(404);

    const long = await loaded.test.POST(req('/api/rag/admin/reference-rules/test', { method: 'POST', body: { sample: 'x'.repeat(10_001) } }));
    expect(long.status).toBe(400);
  });

  it('test route without a draft uses the stored rule set', async () => {
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const answer = await loaded.test.POST(req('/api/rag/admin/reference-rules/test', { method: 'POST', body: { sample: 'Zorvex BETA part 9' } }));
    expect(answer.status).toBe(200);
    const body = await answer.json();
    expect(body.references.map((item: { key: string }) => item.key)).toEqual(['zorvex beta/9']);
    expect(state.rpcCalls.map((call) => call.fn)).toContain('rag_reference_rule_sets_list');
  });

  it('GET aliases pages by keyset and answers items and next', async () => {
    state.outcomes.rag_reference_aliases_list = {
      data: [
        { alias: 'alpha', doc_key: 'alpha-ledger', created_at: 'x' },
        { alias: 'beta', doc_key: 'beta-ledger', created_at: 'x' },
      ],
      error: null,
    };
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const answer = await loaded.aliases.GET(req('/api/rag/admin/reference-aliases?after_alias=a&after_document_key=b&limit=2'));
    expect(answer.status).toBe(200);
    const text = await answer.text();
    expect(JSON.parse(text)).toEqual({
      success: true,
      items: [
        { alias: 'alpha', document_key: 'alpha-ledger' },
        { alias: 'beta', document_key: 'beta-ledger' },
      ],
      next: { after_alias: 'beta', after_document_key: 'beta-ledger' },
    });
    expectNoSecrets(text);
    expect(referenceCalls()).toEqual([
      {
        fn: 'rag_reference_aliases_list',
        args: { p_actor: ADMIN_ID, p_tenant_key: TENANT_KEY, p_after_alias: 'a', p_after_doc_key: 'b', p_limit: 2 },
      },
    ]);

    const bad = await loaded.aliases.GET(req('/api/rag/admin/reference-aliases?limit=1001'));
    expect(bad.status).toBe(400);
  });

  it('POST aliases normalizes rows, sends p_dry_run and answers the counts', async () => {
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const answer = await loaded.aliases.POST(
      req('/api/rag/admin/reference-aliases', {
        method: 'POST',
        body: { aliases: [{ alias: '  Alpha   Code ', document_key: 'ALPHA-Ledger' }, { alias: 'beta', document_key: 'beta-ledger' }], dry_run: true },
      }),
    );
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({
      success: true,
      dry_run: true,
      counts: { received: 2, inserted: 1, existing: 1, ambiguous: 0, stored_before: 4, stored_after: 5 },
    });
    expect(referenceCalls()).toEqual([
      {
        fn: 'rag_reference_alias_upsert',
        args: {
          p_actor: ADMIN_ID,
          p_tenant_key: TENANT_KEY,
          p_rows: [
            { alias: 'alpha code', doc_key: 'alpha-ledger' },
            { alias: 'beta', doc_key: 'beta-ledger' },
          ],
          p_dry_run: true,
        },
      },
    ]);
  });

  it('POST aliases refuses a row that normalizes to nothing, too many rows and maps limit_reached', async () => {
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const empty = await loaded.aliases.POST(
      req('/api/rag/admin/reference-aliases', { method: 'POST', body: { aliases: [{ alias: 'a', document_key: 'b' }, { alias: 'c', document_key: 'x\u0007' }] } }),
    );
    expect(empty.status).toBe(400);
    expect((await empty.json()).details).toEqual([{ path: 'aliases.1.document_key', message: 'invalid' }]);
    expect(referenceCalls()).toEqual([]);

    const many = Array.from({ length: 1001 }, (_, i) => ({ alias: `a${i}`, document_key: 'k' }));
    const tooMany = await loaded.aliases.POST(req('/api/rag/admin/reference-aliases', { method: 'POST', body: { aliases: many } }));
    expect(tooMany.status).toBe(400);
    expect(referenceCalls()).toEqual([]);

    state.outcomes.rag_reference_alias_upsert = { data: null, error: { code: '54000', message: 'limit_reached', details: 'aliases' } };
    const full = await loaded.aliases.POST(req('/api/rag/admin/reference-aliases', { method: 'POST', body: { aliases: [{ alias: 'a', document_key: 'b' }] } }));
    expect(full.status).toBe(409);
    expect(await full.json()).toEqual({ success: false, error: 'limit_reached', limit: 'aliases' });
  });

  it('DELETE aliases sends normalized values and answers deleted', async () => {
    const loaded = await load();
    state.session = { id: ADMIN_ID };
    const one = await loaded.aliases.DELETE(req('/api/rag/admin/reference-aliases', { method: 'DELETE', body: { alias: ' Alpha ', document_key: 'ALPHA-ledger' } }));
    expect(one.status).toBe(200);
    expect(await one.json()).toEqual({ success: true, deleted: 1 });
    const all = await loaded.aliases.DELETE(req('/api/rag/admin/reference-aliases', { method: 'DELETE', body: { alias: 'Beta' } }));
    expect(all.status).toBe(200);
    expect(referenceCalls()).toEqual([
      { fn: 'rag_reference_alias_delete', args: { p_actor: ADMIN_ID, p_tenant_key: TENANT_KEY, p_alias: 'alpha', p_doc_key: 'alpha-ledger' } },
      { fn: 'rag_reference_alias_delete', args: { p_actor: ADMIN_ID, p_tenant_key: TENANT_KEY, p_alias: 'beta', p_doc_key: null } },
    ]);
    const extra = await loaded.aliases.DELETE(req('/api/rag/admin/reference-aliases', { method: 'DELETE', body: { alias: 'a', tenant_key: TENANT_KEY } }));
    expect(extra.status).toBe(400);
  });
});
