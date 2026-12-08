import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { resetRagDepsForTests, setRagDepsForTests } from '@/lib/rag/deps';
import { invalidateReferenceRules, loadReferenceRules, resetReferenceRulesCacheForTests } from '@/lib/rag/references/load';
import {
  deleteReferenceAlias,
  deleteReferenceRules,
  deleteTenantReferenceData,
  importReferenceAliases,
  saveReferenceRules,
} from '@/lib/rag/references/service';
import { mintScope, scopeKey, type TenantScope } from '@/lib/rag/tenant/scope';

const ACTOR = '00000000-0000-4000-8000-0000000092a1';

const RULES = {
  key_template: '{doc}/{part}',
  document_key_attribute: 'doc_code',
  reference_patterns: [{ name: 'cite', pattern: '(?<doc>Zorvex [A-Z]+) part (?<part>[0-9][0-9.]*)', flags: 'u' }],
  unit_patterns: [{ name: 'head', pattern: '^Part (?<part>[0-9][0-9.]*)', flags: 'u' }],
};

function forRow(rules: unknown = RULES, aliases: unknown = null) {
  return { rules, version: 2, rules_digest: 'd'.repeat(64), alias_count: 3, aliases_digest: 'e'.repeat(64), aliases };
}

type Outcome = RpcResponse | (() => RpcResponse | Promise<RpcResponse>);

function fakeClient(outcomes: Record<string, Outcome>) {
  const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const client: RpcClient = {
    rpc(fn, args): RpcRequest {
      calls.push({ fn, args });
      const outcome = outcomes[fn] ?? { data: [], error: null };
      const request: RpcRequest = {
        abortSignal: () => request,
        then: (onFulfilled, onRejected) =>
          Promise.resolve(typeof outcome === 'function' ? outcome() : outcome).then(onFulfilled, onRejected),
      };
      return request;
    },
  };
  return { client, calls };
}

function scopeOf(n: number): TenantScope {
  return mintScope('org', null, `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`);
}

let clock = 1_000_000;
const now = () => clock;

beforeEach(() => {
  clock = 1_000_000;
  resetReferenceRulesCacheForTests();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  resetRagDepsForTests();
});

describe('loadReferenceRules', () => {
  it('answers none without a rule set and the rules with digests and levels with one', async () => {
    const scope = scopeOf(1);
    const empty = fakeClient({ rag_reference_rules_for: { data: [], error: null } });
    expect(await loadReferenceRules(scope, { client: empty.client, now })).toEqual({ kind: 'none' });

    resetReferenceRulesCacheForTests();
    const stored = fakeClient({ rag_reference_rules_for: { data: [forRow(RULES, [['alpha', 'alpha-ledger'], ['alpha', 'beta-ledger'], ['gamma', 'gamma-ledger']])], error: null } });
    const loaded = await loadReferenceRules(scope, { client: stored.client, now, withAliases: true });
    expect(loaded).toMatchObject({
      kind: 'rules',
      tenantKey: scopeKey(scope),
      levels: ['part'],
      version: 2,
      rulesDigest: 'd'.repeat(64),
      aliasesDigest: 'e'.repeat(64),
      aliasCount: 3,
      droppedPatterns: 0,
    });
    if (loaded.kind !== 'rules') throw new Error('expected rules');
    expect(loaded.rules.reference_patterns[0].pattern).toBe(RULES.reference_patterns[0].pattern);
    expect(loaded.aliases && Object.fromEntries(loaded.aliases)).toEqual({ alpha: ['alpha-ledger', 'beta-ledger'], gamma: ['gamma-ledger'] });
    expect(stored.calls).toEqual([{ fn: 'rag_reference_rules_for', args: { p_tenant_key: scopeKey(scope), p_with_aliases: true } }]);
  });

  it('caches per tenant for 60 s; invalidation and expiry reload', async () => {
    const fake = fakeClient({ rag_reference_rules_for: { data: [forRow()], error: null } });
    const a = scopeOf(2);
    const b = scopeOf(3);
    await loadReferenceRules(a, { client: fake.client, now });
    await loadReferenceRules(a, { client: fake.client, now });
    expect(fake.calls).toHaveLength(1);
    await loadReferenceRules(b, { client: fake.client, now });
    expect(fake.calls).toHaveLength(2);
    expect(fake.calls[1].args.p_tenant_key).toBe(scopeKey(b));
    invalidateReferenceRules(scopeKey(a));
    await loadReferenceRules(a, { client: fake.client, now });
    expect(fake.calls).toHaveLength(3);
    clock += 60_000;
    await loadReferenceRules(a, { client: fake.client, now });
    expect(fake.calls).toHaveLength(4);
  });

  it('an invalidation during a load keeps the loaded value out of the cache', async () => {
    const scope = scopeOf(4);
    let release: (() => void) | null = null;
    const fake = fakeClient({
      rag_reference_rules_for: () =>
        new Promise<RpcResponse>((resolve) => {
          release = () => resolve({ data: [forRow()], error: null });
        }),
    });
    const pending = loadReferenceRules(scope, { client: fake.client, now });
    await Promise.resolve();
    invalidateReferenceRules(scopeKey(scope));
    (release as unknown as () => void)();
    await pending;
    const instant = fakeClient({ rag_reference_rules_for: { data: [forRow()], error: null } });
    await loadReferenceRules(scope, { client: instant.client, now });
    expect(instant.calls).toHaveLength(1);
  });

  it('holds at most 256 tenants, least recently used first out', async () => {
    const fake = fakeClient({ rag_reference_rules_for: { data: [forRow()], error: null } });
    for (let i = 0; i < 257; i += 1) await loadReferenceRules(scopeOf(100 + i), { client: fake.client, now });
    expect(fake.calls).toHaveLength(257);
    await loadReferenceRules(scopeOf(100 + 256), { client: fake.client, now });
    expect(fake.calls).toHaveLength(257);
    await loadReferenceRules(scopeOf(100), { client: fake.client, now });
    expect(fake.calls).toHaveLength(258);
  });

  it('a failure answers failed and is retried after 5 s, not before; an aborted signal rethrows', async () => {
    const scope = scopeOf(5);
    const fake = fakeClient({ rag_reference_rules_for: { data: null, error: { code: 'XX000', message: 'boom' } } });
    expect(await loadReferenceRules(scope, { client: fake.client, now })).toEqual({ kind: 'failed' });
    clock += 4_000;
    expect(await loadReferenceRules(scope, { client: fake.client, now })).toEqual({ kind: 'failed' });
    expect(fake.calls).toHaveLength(1);
    clock += 1_000;
    await loadReferenceRules(scope, { client: fake.client, now });
    expect(fake.calls).toHaveLength(2);

    const controller = new AbortController();
    controller.abort();
    await expect(loadReferenceRules(scopeOf(6), { client: fake.client, now, signal: controller.signal })).rejects.toThrow();
  });

  it('drops a stored pattern that fails the static check and fails a template that no longer parses', async () => {
    const withBad = {
      ...RULES,
      reference_patterns: [RULES.reference_patterns[0], { name: 'bad', pattern: '(?<doc>[a-z]+) (?<part>[0-9]+)\\2', flags: 'u' }],
    };
    const fake = fakeClient({ rag_reference_rules_for: { data: [forRow(withBad)], error: null } });
    const loaded = await loadReferenceRules(scopeOf(7), { client: fake.client, now });
    expect(loaded.kind).toBe('rules');
    if (loaded.kind !== 'rules') throw new Error('expected rules');
    expect(loaded.droppedPatterns).toBe(1);
    expect(loaded.rules.reference_patterns.map((entry) => entry.name)).toEqual(['cite']);

    const broken = fakeClient({ rag_reference_rules_for: { data: [forRow({ ...RULES, key_template: '{part}' })], error: null } });
    expect(await loadReferenceRules(scopeOf(8), { client: broken.client, now })).toEqual({ kind: 'failed' });
  });
});

describe('service writes invalidate the cached rule set', () => {
  const tenantKey = 's:default';
  const scope = mintScope('single', null, null);

  it.each([
    ['rule set save', async (input: { actorUserId: string; tenantKey: string; signal: AbortSignal }) => saveReferenceRules(input, RULES as never)],
    ['rule set delete', async (input: { actorUserId: string; tenantKey: string; signal: AbortSignal }) => deleteReferenceRules(input)],
    ['alias import', async (input: { actorUserId: string; tenantKey: string; signal: AbortSignal }) => importReferenceAliases(input, [{ alias: 'a', document_key: 'b' }])],
    ['alias delete', async (input: { actorUserId: string; tenantKey: string; signal: AbortSignal }) => deleteReferenceAlias(input, 'a')],
  ])('%s', async (_label, write) => {
    const admin = fakeClient({
      rag_reference_rule_set_upsert: { data: [{ rules: RULES, version: 3, rules_digest: 'x', changed: true, created_at: '', updated_at: '' }], error: null },
      rag_reference_rule_set_delete: { data: 3, error: null },
      rag_reference_alias_upsert: { data: [{ received: 1, inserted: 1, existing: 0, ambiguous: 0, stored_before: 0, stored_after: 1 }], error: null },
      rag_reference_alias_delete: { data: 1, error: null },
    });
    setRagDepsForTests({ adminClient: () => admin.client as never });
    const reads = fakeClient({ rag_reference_rules_for: { data: [forRow()], error: null } });
    await loadReferenceRules(scope, { client: reads.client, now });
    await loadReferenceRules(scope, { client: reads.client, now });
    expect(reads.calls).toHaveLength(1);
    const result = await write({ actorUserId: ACTOR, tenantKey, signal: new AbortController().signal });
    expect(result.ok).toBe(true);
    await loadReferenceRules(scope, { client: reads.client, now });
    expect(reads.calls).toHaveLength(2);
  });
});

describe('tenant-data delete (decision 5)', () => {
  const tenantKey = 'o:00000000-0000-4000-8000-0000000000c1';

  it('sends only the tenant key, maps the rows and invalidates the cache', async () => {
    const fake = fakeClient({
      rag_reference_tenant_data_delete: {
        data: [
          { relation: 'rag_reference_rule_sets', deleted: 1 },
          { relation: 'rag_reference_aliases', deleted: 4 },
        ],
        error: null,
      },
      rag_reference_rules_for: { data: [forRow()], error: null },
    });
    const scope = mintScope('org', null, '00000000-0000-4000-8000-0000000000c1');
    await loadReferenceRules(scope, { client: fake.client, now });
    expect(await deleteTenantReferenceData(tenantKey, { client: fake.client })).toEqual({
      ok: true,
      deleted: { rag_reference_rule_sets: 1, rag_reference_aliases: 4 },
    });
    expect(fake.calls[1]).toEqual({ fn: 'rag_reference_tenant_data_delete', args: { p_tenant_key: tenantKey } });
    await loadReferenceRules(scope, { client: fake.client, now });
    expect(fake.calls).toHaveLength(3);
  });

  it.each(['42883', 'PGRST202'])('%s reads as nothing to delete', async (code) => {
    const fake = fakeClient({ rag_reference_tenant_data_delete: { data: null, error: { code, message: 'missing' } } });
    expect(await deleteTenantReferenceData(tenantKey, { client: fake.client })).toEqual({ ok: true, deleted: {} });
  });

  it('any other error answers unavailable; a malformed key makes no call', async () => {
    const fake = fakeClient({ rag_reference_tenant_data_delete: { data: null, error: { code: 'XX000', message: 'boom' } } });
    expect(await deleteTenantReferenceData(tenantKey, { client: fake.client })).toEqual({ ok: false, reason: 'unavailable' });
    const none = fakeClient({});
    expect(await deleteTenantReferenceData('tenant-a', { client: none.client })).toEqual({ ok: false, reason: 'invalid_tenant_key' });
    expect(none.calls).toEqual([]);
  });
});

describe('deleteTenantRuleData calls the reference delete on the same client', () => {
  const tenantKey = 'o:00000000-0000-4000-8000-0000000000c2';

  async function withIngestDb(outcomes: Record<string, Outcome>) {
    const fake = fakeClient(outcomes);
    const ingestDeps = await import('@/lib/rag/ingest/deps');
    ingestDeps.setIngestDepsForTests({ db: () => fake.client as never });
    const { deleteTenantRuleData } = await import('@/lib/rag/ingest/rules/tenant-delete');
    return { fake, deleteTenantRuleData, reset: () => ingestDeps.resetIngestDepsForTests() };
  }

  it('rule data first, then reference data; the deleted map stays that of the rule data', async () => {
    const { fake, deleteTenantRuleData, reset } = await withIngestDb({
      rag_tenant_rule_data_delete: { data: [{ relation: 'rag_section_rule_sets', deleted: 2 }], error: null },
      rag_reference_tenant_data_delete: { data: [{ relation: 'rag_reference_aliases', deleted: 5 }], error: null },
    });
    expect(await deleteTenantRuleData(tenantKey)).toEqual({ ok: true, deleted: { rag_section_rule_sets: 2 } });
    expect(fake.calls.map((call) => call.fn)).toEqual(['rag_tenant_rule_data_delete', 'rag_reference_tenant_data_delete']);
    expect(fake.calls[1].args).toEqual({ p_tenant_key: tenantKey });
    reset();
  });

  it('a failed reference delete answers unavailable', async () => {
    const { deleteTenantRuleData, reset } = await withIngestDb({
      rag_tenant_rule_data_delete: { data: [], error: null },
      rag_reference_tenant_data_delete: { data: null, error: { code: 'XX000', message: 'boom' } },
    });
    expect(await deleteTenantRuleData(tenantKey)).toEqual({ ok: false, reason: 'unavailable' });
    reset();
  });

  it('a failed rule-data delete makes no reference call', async () => {
    const { fake, deleteTenantRuleData, reset } = await withIngestDb({
      rag_tenant_rule_data_delete: { data: null, error: { code: 'XX000', message: 'boom' } },
    });
    expect(await deleteTenantRuleData(tenantKey)).toEqual({ ok: false, reason: 'unavailable' });
    expect(fake.calls.map((call) => call.fn)).toEqual(['rag_tenant_rule_data_delete']);
    reset();
  });
});
