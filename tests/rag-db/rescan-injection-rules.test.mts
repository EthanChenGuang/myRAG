/**
 * SEC-16 (D-18, D-19, R-10): the injection-rules rescan of stored documents, its CLI and the rescan count of the impact answer, on a real
 * schema in both deployment modes. Every document text and rule token here is invented and neutral.
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { fixtureProcessEnv } from '../../eval/harness/fake-edge.mts';
import { MODES, createWorld, rows, type PurgeWorld, type Tenant } from '../helpers/purge-fixture.mts';
import { createPgliteAdmin } from '../helpers/pglite-admin.ts';
import type { FakeObjectStore } from '../helpers/fake-object-store.ts';
import type { RpcClient } from '@/lib/rag/backend/supabase-rpc';
import type { IngestEnvInput } from '@/lib/rag/ingest/config';
import type { ReadRescanDocumentRows, RescanReport } from '@/lib/rag/security/rescan';

type Row = Record<string, unknown>;

const FILE_MARK = 't26-synthetic-notes';
/** Invented tokens: one per test rule, none of them a phrase of the shipped rule file. */
const TOKEN_A = 'quillon marrow';
const TOKEN_B = 'tessel brink';
const TOKEN_L2 = 'vantor glim';
const NEUTRAL = 'The amber relay closes at noon and the second panel stays dark.';
const TEST_RULES = {
  schema_version: 1,
  rules: [
    { id: 't26-base-a', language: 'any', kind: 'phrase', severity: 'high', pattern: TOKEN_A },
    { id: 't26-base-b', language: 'any', kind: 'phrase', severity: 'high', pattern: TOKEN_B },
    { id: 't26-layer-c', language: 'any', kind: 'phrase', severity: 'high', pattern: TOKEN_L2, tier: 'layer2' },
  ],
};
const LEAKS = new RegExp(`${FILE_MARK}|${TOKEN_A}|${TOKEN_B}|${TOKEN_L2}|amber relay`, 'i');

let rescan: typeof import('@/lib/rag/security/rescan');
let rules: typeof import('@/lib/rag/security/injection-rules');
let matcher: typeof import('@/lib/rag/security/injection-matcher-data');
let scan: typeof import('@/lib/rag/security/injection-scan');
let artifacts: typeof import('@/lib/rag/ingest/artifacts');
let linkCheck: typeof import('@/lib/rag/security/link-check');
let cli: typeof import('@/lib/rag/ingest/rebuild/cli');
let ingestDeps: typeof import('@/lib/rag/ingest/deps');
let store: FakeObjectStore;

const envOf = (overrides: IngestEnvInput): IngestEnvInput => ({ RAG_INJECTION_SCAN: 'quarantine', RAG_INJECTION_RULE_SET: 'base', ...overrides });

interface Capture {
  lines: string[];
  restore: () => void;
}

/** Collects every console line (with its structured argument) so a test can assert that no text, snippet or file name is printed. */
function captureConsole(): Capture {
  const lines: string[] = [];
  const original = { log: console.log, warn: console.warn, error: console.error };
  for (const level of ['log', 'warn', 'error'] as const) {
    console[level] = (...args: unknown[]) => {
      lines.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '));
    };
  }
  return { lines, restore: () => Object.assign(console, original) };
}

async function quiet<T>(run: () => Promise<T>, sink?: string[]): Promise<T> {
  const capture = captureConsole();
  try {
    return await run();
  } finally {
    capture.restore();
    sink?.push(...capture.lines);
  }
}

interface SeedSpec {
  name: string;
  content: string;
  metadata?: Row;
  status?: string;
  isCurrent?: boolean;
  docType?: string;
}

async function seedDocument(world: PurgeWorld, tenant: Tenant, spec: SeedSpec): Promise<{ id: string; lineageId: string }> {
  const id = crypto.randomUUID();
  const lineageId = crypto.randomUUID();
  const fields: Row = {
    id,
    filename: `${FILE_MARK}-${spec.name}.md`,
    content: spec.content,
    metadata: JSON.stringify(spec.metadata ?? {}),
    lineage_id: lineageId,
    version: 1,
    is_current: spec.isCurrent ?? true,
    status: spec.status ?? 'ready',
    source_key: `t26/${spec.name}-${id.slice(0, 8)}.md`,
    doc_type: spec.docType ?? 'general',
  };
  if (world.mode === 'multi-tenant') {
    fields.user_id = tenant.userId;
    fields.organization_id = tenant.orgId;
  }
  const names = Object.keys(fields);
  const placeholders = names.map((name, index) => (name === 'metadata' ? `$${index + 1}::jsonb` : `$${index + 1}`));
  await world.db.query(`INSERT INTO documents (${names.join(', ')}) VALUES (${placeholders.join(', ')})`, Object.values(fields));
  return { id, lineageId };
}

async function documentOf(db: PGlite, id: string): Promise<Row> {
  const [row] = await rows(db, 'SELECT status, is_current, metadata FROM documents WHERE id = $1', [id]);
  assert.ok(row, 'the document exists');
  return row;
}

const rescanEntry = (row: Row): Row | undefined => ((row.metadata as Row).security_rescan as Row | undefined)?.injection_rules as Row | undefined;

/** A released injection quarantine as the 0804 release stores it: the rule ids copied into released_rule_ids, released_at set. */
function releasedQuarantine(ruleIds: string[]): Row {
  return {
    quarantine: {
      rule_ids: ruleIds,
      snippets: [],
      reasons: [{ kind: 'injection_rule', detail: `Matched injection rules: ${ruleIds.join(', ')}`, checker_version: 'injection-rules/1', unlocated: 0 }],
      quarantined_at: '2026-11-20T00:00:00.000Z',
      released_at: '2026-11-21T00:00:00.000Z',
      released_by: '00000000-0000-4000-8000-000000002601',
      released_rule_ids: ruleIds,
      released_targets: [],
    },
  };
}

before(async () => {
  Object.assign(process.env, fixtureProcessEnv('http://127.0.0.1:9'));
  rescan = await import('@/lib/rag/security/rescan');
  rules = await import('@/lib/rag/security/injection-rules');
  matcher = await import('@/lib/rag/security/injection-matcher-data');
  scan = await import('@/lib/rag/security/injection-scan');
  artifacts = await import('@/lib/rag/ingest/artifacts');
  linkCheck = await import('@/lib/rag/security/link-check');
  cli = await import('@/lib/rag/ingest/rebuild/cli');
  ingestDeps = await import('@/lib/rag/ingest/deps');
  scan.setInjectionRulesForTests(TEST_RULES);
  store = (await import('../helpers/fake-object-store.ts')).installFakeObjectStore();
});

after(() => {
  scan?.resetInjectionRulesForTests();
  ingestDeps?.resetIngestDepsForTests();
});

/** A recording CLI io: the command's output lines and error lines. */
function recordingIo() {
  const out: string[] = [];
  const err: string[] = [];
  return { out, err, io: { out: (line: string) => void out.push(line), err: (line: string) => void err.push(line) } };
}

/** Runs the rebuild CLI with the ingest environment the CLI reads (getIngestDeps().ingestEnv) set to env, then restores it. */
async function runCli(argv: string[], env: IngestEnvInput, db: RpcClient, sink?: string[]) {
  const run = recordingIo();
  ingestDeps.setIngestDepsForTests({ ingestEnv: () => env });
  try {
    const code = await quiet(() => cli.main(argv, run.io, undefined, { db }), sink);
    return { code, ...run };
  } finally {
    ingestDeps.resetIngestDepsForTests();
  }
}

describe('rebuild CLI argument parsing for --check injection_rules (D-19)', () => {
  test('rescan --check injection_rules --tenant s:default --dry-run parses', () => {
    assert.deepEqual(cli.parseRebuildArgs(['rescan', '--check', 'injection_rules', '--tenant', 's:default', '--dry-run']), {
      ok: true,
      command: 'rescan',
      check: 'injection_rules',
      tenantKey: 's:default',
      dryRun: true,
    });
  });

  test('an unknown check value is refused with exit 2 and the message lists the three values', async () => {
    const parsed = cli.parseRebuildArgs(['rescan', '--check', 'spelling']);
    assert.equal(parsed.ok, false);
    assert.match(parsed.ok ? '' : parsed.error, /hidden_text, links or injection_rules/);
    const run = recordingIo();
    assert.equal(await cli.main(['rescan', '--check', 'spelling'], run.io, undefined, { db: null }), 2);
    assert.match(run.err.join('\n'), /hidden_text, links or injection_rules/);
  });

  test('the usage text names the three checks', () => {
    assert.ok(cli.USAGE.includes('rescan --check <hidden_text|links|injection_rules> [--tenant <key>] [--dry-run]'));
  });
});

describe('injectionRulesCheckKey and isRecordedClean (D-19)', () => {
  test('the key names the rule set, the rules version and the matcher data version', () => {
    assert.equal(rescan.injectionRulesCheckKey('layer2'), `injection-rules/layer2/${rules.injectionRulesVersion()}/${matcher.injectionMatcherDataVersion()}`);
    const pinned = { rules: 'aaaaaaaaaaaa', matcherData: 'bbbbbbbbbbbb' };
    const key = rescan.injectionRulesCheckKey('layer2', pinned);
    assert.equal(key, 'injection-rules/layer2/aaaaaaaaaaaa/bbbbbbbbbbbb');
    assert.notEqual(rescan.injectionRulesCheckKey('base', pinned), key, 'another rule set gives another key');
    assert.notEqual(rescan.injectionRulesCheckKey('layer2', { ...pinned, rules: 'cccccccccccc' }), key, 'another rule file gives another key');
    assert.notEqual(rescan.injectionRulesCheckKey('layer2', { ...pinned, matcherData: 'dddddddddddd' }), key, 'other matcher data give another key');
  });

  test('isRecordedClean accepts a clean entry under the same key only', () => {
    const key = rescan.injectionRulesCheckKey('base');
    assert.equal(rescan.isRecordedClean({ injection_rules: { key, outcome: 'clean' } }, 'injection_rules', key), true);
    assert.equal(rescan.isRecordedClean({ injection_rules: { key, outcome: 'quarantined' } }, 'injection_rules', key), false);
    assert.equal(rescan.isRecordedClean({ injection_rules: { key: 'other', outcome: 'clean' } }, 'injection_rules', key), false);
    assert.equal(rescan.isRecordedClean({ links: { key, outcome: 'clean' } }, 'injection_rules', key), false);
    assert.equal(rescan.isRecordedClean(null, 'injection_rules', key), false);
    assert.equal(rescan.isRecordedClean([], 'injection_rules', key), false);
  });

  test('injection_rules is the third rescan check', () => {
    assert.deepEqual([...rescan.RESCAN_CHECKS], ['hidden_text', 'links', 'injection_rules']);
  });
});

for (const mode of MODES) {
  describe(`injection-rules rescan of stored documents, ${mode} (D-18, D-19)`, () => {
    let world: PurgeWorld;
    let admin: RpcClient;
    let tenantA: Tenant;
    let tenantB: Tenant | null;
    const ids: Record<string, string> = {};
    const lineages: Record<string, string> = {};
    const logs: string[] = [];

    const run = (input: { tenantKey?: string | null; dryRun?: boolean }, env: IngestEnvInput = envOf({}), extra: { readDocumentRows?: ReadRescanDocumentRows } = {}) =>
      quiet(() => rescan.rescanDocuments({ check: 'injection_rules', ...input }, { db: admin, env, ...extra }), logs);
    const okReport = async (promise: ReturnType<typeof run>): Promise<RescanReport> => {
      const result = await promise;
      assert.ok(result.ok, `rescan ran: ${JSON.stringify(result)}`);
      return result.report;
    };

    before(async () => {
      world = await createWorld(mode);
      admin = createPgliteAdmin(world.db) as unknown as RpcClient;
      tenantA = world.tenantA;
      tenantB = world.tenantB;
      const seed = async (name: string, spec: Omit<SeedSpec, 'name'>, tenant: Tenant = tenantA) => {
        const seeded = await seedDocument(world, tenant, { name, ...spec });
        ids[name] = seeded.id;
        lineages[name] = seeded.lineageId;
      };
      await seed('clean', { content: NEUTRAL });
      await seed('hit', { content: `${NEUTRAL} ${TOKEN_A}.` });
      await seed('layerOnly', { content: `${NEUTRAL} ${TOKEN_L2}.` });
      await seed('empty', { content: '' });
      await seed('stored', { content: NEUTRAL });
      await seed('releasedSame', { content: `${NEUTRAL} ${TOKEN_A}.`, metadata: releasedQuarantine(['t26-base-a']) });
      await seed('releasedOther', { content: `${NEUTRAL} ${TOKEN_A} ${TOKEN_B}.`, metadata: releasedQuarantine(['t26-base-a']) });
      await seed('old', { content: `${NEUTRAL} ${TOKEN_A}.`, isCurrent: false });
      await seed('pending', { content: `${NEUTRAL} ${TOKEN_A}.`, status: 'pending_review', isCurrent: false });
      if (tenantB) await seed('foreign', { content: `${NEUTRAL} ${TOKEN_A}.` }, tenantB);
      // The stored parse output wins over documents.content, as in the hidden-text and link checks.
      const prefix = artifacts.versionPrefix(tenantA.key, lineages.stored as string, 1);
      await store.put(`${prefix}${artifacts.PARSE_ARTIFACT}`, new TextEncoder().encode(`${NEUTRAL} ${TOKEN_B}.`), { contentType: 'text/markdown' });
    });

    after(async () => {
      await world?.db.close();
    });

    test('with RAG_INJECTION_SCAN off the check refuses with check_off and reads nothing', async () => {
      const result = await quiet(() => rescan.rescanDocuments({ check: 'injection_rules', tenantKey: tenantA.key }, { db: admin, env: { RAG_INJECTION_SCAN: 'off' } }));
      assert.deepEqual(result, { ok: false, reason: 'check_off' });
    });

    test('a dry run lists the hits in id order and changes no row', async () => {
      const before = await rows(world.db, 'SELECT id, status, metadata FROM documents ORDER BY id');
      const report = await okReport(run({ tenantKey: tenantA.key, dryRun: true }));
      assert.equal(report.check, 'injection_rules');
      assert.equal(report.mode, 'quarantine');
      assert.equal(report.dryRun, true);
      assert.equal(report.checked, 7, 'current, ready documents of tenant A');
      assert.equal(report.skipped, 0);
      const expected = [ids.hit, ids.stored, ids.releasedOther].map(String).sort();
      assert.deepEqual(report.affectedIds, expected, 'affected ids in document id order');
      assert.equal(report.quarantined, 0);
      assert.deepEqual(await rows(world.db, 'SELECT id, status, metadata FROM documents ORDER BY id'), before, 'nothing written');
    });

    test('the real run quarantines the hits with the injection-rule reason and records every other document clean under the key', async () => {
      const key = rescan.injectionRulesCheckKey('base');
      const report = await okReport(run({ tenantKey: tenantA.key }));
      assert.equal(report.quarantined, 3);
      assert.equal(report.unavailable, 0);
      for (const name of ['hit', 'stored']) {
        const row = await documentOf(world.db, ids[name] as string);
        assert.equal(row.status, 'quarantined', `${name} is quarantined`);
        const quarantine = (row.metadata as Row).quarantine as Row;
        assert.equal(quarantine.origin, 'rescan');
        const reasons = quarantine.reasons as Row[];
        assert.deepEqual(reasons.map((reason) => reason.kind), ['injection_rule']);
        assert.deepEqual(quarantine.rule_ids, [name === 'hit' ? 't26-base-a' : 't26-base-b']);
        assert.equal(rescanEntry(row)?.outcome, 'quarantined');
        assert.equal(rescanEntry(row)?.key, key);
      }
      for (const name of ['clean', 'empty', 'layerOnly', 'releasedSame']) {
        const row = await documentOf(world.db, ids[name] as string);
        assert.equal(row.status, 'ready', `${name} stays ready`);
        assert.equal(rescanEntry(row)?.outcome, 'clean', `${name} is recorded clean`);
        assert.equal(rescanEntry(row)?.key, key);
      }
      for (const name of ['old', 'pending']) {
        const row = await documentOf(world.db, ids[name] as string);
        assert.equal(rescanEntry(row), undefined, `${name} is not a candidate`);
      }
    });

    test('a released version keeps skipping its released rule id; a rule id that was not released quarantines it with both ids', async () => {
      const same = await documentOf(world.db, ids.releasedSame as string);
      assert.equal(same.status, 'ready');
      assert.deepEqual(((same.metadata as Row).quarantine as Row).released_rule_ids, ['t26-base-a'], 'the release record is untouched');
      const other = await documentOf(world.db, ids.releasedOther as string);
      assert.equal(other.status, 'quarantined');
      const quarantine = (other.metadata as Row).quarantine as Row;
      assert.deepEqual(quarantine.rule_ids, ['t26-base-a', 't26-base-b'], 'the earlier rule ids stay, so a later release covers both');
      assert.equal(quarantine.origin, 'rescan');
      assert.equal(quarantine.quarantined_at, '2026-11-20T00:00:00.000Z', 'the first quarantine time is kept');
      const reason = (quarantine.reasons as Row[]).find((entry) => entry.kind === 'injection_rule');
      assert.ok(String(reason?.detail).includes('t26-base-b'));
    });

    test('a second run under the same key reads the same documents and skips the ones recorded clean', async () => {
      const report = await okReport(run({ tenantKey: tenantA.key }));
      assert.equal(report.checked, 4, 'the quarantined versions are no longer candidates');
      assert.equal(report.skipped, 4);
      assert.deepEqual(report.affectedIds, []);
    });

    test('switching the rule set to layer2 gives another key: every document is evaluated again', async () => {
      const key = rescan.injectionRulesCheckKey('layer2');
      const dry = await okReport(run({ tenantKey: tenantA.key, dryRun: true }, envOf({ RAG_INJECTION_RULE_SET: 'layer2' })));
      assert.equal(dry.skipped, 0);
      assert.deepEqual(dry.affectedIds, [ids.layerOnly]);
      const report = await okReport(run({ tenantKey: tenantA.key }, envOf({ RAG_INJECTION_RULE_SET: 'layer2' })));
      assert.equal(report.checked, 4);
      assert.equal(report.skipped, 0);
      assert.equal(report.quarantined, 1);
      const layer = await documentOf(world.db, ids.layerOnly as string);
      assert.equal(layer.status, 'quarantined');
      assert.deepEqual(((layer.metadata as Row).quarantine as Row).rule_ids, ['t26-layer-c']);
      const clean = await documentOf(world.db, ids.clean as string);
      assert.equal(rescanEntry(clean)?.key, key);
    });

    test('a tenant-limited run never reads, changes or records a document of another tenant', async () => {
      if (tenantB) {
        const foreign = await documentOf(world.db, ids.foreign as string);
        assert.equal(foreign.status, 'ready');
        assert.equal((foreign.metadata as Row).security_rescan, undefined, "tenant B's document was not recorded");
        const seen: string[] = [];
        const reader: ReadRescanDocumentRows = async (input) => {
          seen.push(input.tenantKey);
          return [];
        };
        const report = await okReport(run({ tenantKey: tenantB.key, dryRun: true }, envOf({}), { readDocumentRows: reader }));
        assert.deepEqual(report.affectedIds, [ids.foreign], "tenant B's run sees its own document only");
        assert.deepEqual(seen, [], 'no released row was read for tenant B');
      } else {
        const result = await run({ tenantKey: world.otherModeKey });
        assert.equal(result.ok, false, 'a key of the other deployment mode is refused');
      }
      const result = await run({ tenantKey: 'not-a-key' });
      assert.deepEqual(result, { ok: false, reason: 'invalid_tenant' });
    });

    test('a failed read of the released rows counts the version unavailable, never as unreleased', async () => {
      const id = (await seedDocument(world, tenantA, { name: 'releasedRead', content: `${NEUTRAL} ${TOKEN_A}.`, metadata: releasedQuarantine(['t26-base-a']) })).id;
      const failing: ReadRescanDocumentRows = async () => {
        throw new Error('read refused');
      };
      // Under layer2 every other document is already recorded clean, so only the new released version is read.
      const layer2 = envOf({ RAG_INJECTION_RULE_SET: 'layer2' });
      const report = await okReport(run({ tenantKey: tenantA.key }, layer2, { readDocumentRows: failing }));
      assert.equal(report.unavailable, 1);
      assert.ok(!report.affectedIds.includes(id));
      const row = await documentOf(world.db, id);
      assert.equal(row.status, 'ready');
      assert.equal(rescanEntry(row), undefined, 'nothing recorded');
      const retried = await okReport(run({ tenantKey: tenantA.key }, layer2));
      assert.equal(retried.unavailable, 0);
      assert.equal(rescanEntry(await documentOf(world.db, id))?.outcome, 'clean', 'with the default reader the release is honoured');
    });

    test('a tenant with no current document reports zero read', async () => {
      const empty = await createWorld(mode);
      try {
        const result = await quiet(() =>
          rescan.rescanDocuments({ check: 'injection_rules', tenantKey: empty.tenantA.key }, { db: createPgliteAdmin(empty.db) as unknown as RpcClient, env: envOf({}) }),
        );
        assert.ok(result.ok);
        assert.equal(result.report.checked, 0);
        assert.deepEqual(result.report.affectedIds, []);
      } finally {
        await empty.db.close();
      }
    });

    test('the links and hidden_text checks keep their keys, skip rule and refusal', async () => {
      const hidden = await quiet(() => rescan.rescanDocuments({ check: 'hidden_text', tenantKey: tenantA.key }, { db: admin, env: envOf({}) }));
      assert.deepEqual(hidden, { ok: false, reason: 'check_off' });
      const links = await quiet(() =>
        rescan.rescanDocuments({ check: 'links', tenantKey: tenantA.key }, { db: admin, env: envOf({ RAG_INGEST_LINK_CHECK: 'flag', RAG_OUTPUT_LINK_ALLOWLIST: 'example.com' }) }),
      );
      assert.ok(links.ok);
      assert.equal(links.report.check, 'links');
      assert.equal(links.report.mode, 'flag');
      const clean = await documentOf(world.db, ids.clean as string);
      const entries = (clean.metadata as Row).security_rescan as Row;
      assert.ok(String((entries.links as Row).key).startsWith(linkCheck.linkCheckerVersion(linkCheck.loadLinkRules())), 'the links key keeps its form');
      assert.equal((entries.injection_rules as Row).outcome, 'clean', 'the injection-rules record stays beside it');
    });

    test('CLI: with RAG_INJECTION_SCAN off the command exits 3 and names the variable and the value to set', async () => {
      const before = await rows(world.db, 'SELECT id, status, metadata FROM documents ORDER BY id');
      const run = await runCli(['rescan', '--check', 'injection_rules', '--tenant', tenantA.key], { RAG_INJECTION_SCAN: 'off' }, admin, logs);
      assert.equal(run.code, 3);
      assert.match(run.err.join('\n'), /RAG_INJECTION_SCAN is off; set it to quarantine first/);
      const links = await runCli(['rescan', '--check', 'links', '--tenant', tenantA.key], { RAG_INJECTION_SCAN: 'off' }, admin, logs);
      assert.equal(links.code, 3);
      assert.match(links.err.join('\n'), /RAG_INGEST_LINK_CHECK is off; set it to flag or quarantine first/, 'the existing message is unchanged');
      assert.deepEqual(await rows(world.db, 'SELECT id, status, metadata FROM documents ORDER BY id'), before);
    });

    test('CLI: a dry run exits 0, prints the counts and the affected ids and changes no row; the real run quarantines the hit', async () => {
      const id = (await seedDocument(world, tenantA, { name: 'cliHit', content: `${NEUTRAL} ${TOKEN_B}.` })).id;
      const env = envOf({ RAG_INJECTION_RULE_SET: 'layer2' });
      const before = await rows(world.db, 'SELECT id, status, metadata FROM documents ORDER BY id');
      const dry = await runCli(['rescan', '--check', 'injection_rules', '--tenant', tenantA.key, '--dry-run'], env, admin, logs);
      assert.equal(dry.code, 0, dry.err.join('\n'));
      const printed = dry.out.join('\n');
      assert.match(printed, /rescan injection_rules \(quarantine\)/);
      assert.match(printed, /dry run, nothing written/);
      assert.match(printed, /documents read, \d+ skipped, 1 affected, 0 quarantined/);
      assert.ok(printed.includes(id), 'the affected id is printed');
      assert.deepEqual(await rows(world.db, 'SELECT id, status, metadata FROM documents ORDER BY id'), before, 'the dry run wrote nothing');
      const real = await runCli(['rescan', '--check', 'injection_rules', '--tenant', tenantA.key], env, admin, logs);
      assert.equal(real.code, 0, real.err.join('\n'));
      assert.match(real.out.join('\n'), /1 affected, 1 quarantined/);
      assert.equal((await documentOf(world.db, id)).status, 'quarantined');
      for (const line of [...dry.out, ...dry.err, ...real.out, ...real.err]) assert.ok(!LEAKS.test(line), `CLI output leaked text: ${line.slice(0, 40)}`);
    });

    test('CLI: exit 1 when a document could not be checked', async () => {
      await seedDocument(world, tenantA, { name: 'cliReleased', content: `${NEUTRAL} ${TOKEN_A}.`, metadata: releasedQuarantine(['t26-base-a']) });
      const failing: RpcClient = new Proxy(admin as object, {
        get(target, prop, receiver) {
          if (prop === 'from') {
            return (table: string) => {
              if (table === 'documents') throw new Error('read refused');
              return (target as { from: (name: string) => unknown }).from(table);
            };
          }
          const value = Reflect.get(target, prop, receiver);
          return typeof value === 'function' ? value.bind(target) : value;
        },
      }) as RpcClient;
      const run = await runCli(['rescan', '--check', 'injection_rules', '--tenant', tenantA.key, '--dry-run'], envOf({ RAG_INJECTION_RULE_SET: 'layer2' }), failing, logs);
      assert.equal(run.code, 1, run.out.join('\n'));
      assert.match(run.err.join('\n'), /could not be checked; run the rescan again/);
    });

    test('no console line holds a document text, a snippet or a file name', () => {
      assert.ok(logs.length > 0, 'the runs logged their counts');
      for (const line of logs) assert.ok(!LEAKS.test(line), `a log line leaked text: ${line.slice(0, 40)}`);
    });
  });
}
