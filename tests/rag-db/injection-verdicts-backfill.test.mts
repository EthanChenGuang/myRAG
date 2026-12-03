import { createHash, randomUUID } from 'node:crypto';
import { after, afterEach, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { QUEUED_IDS, startQueuedHarness, type QueuedHarness } from '../../eval/harness/queued-ingest.mts';
import { passageFromPrompt } from '../../eval/harness/fake-semantic-detector.mts';
import { createEmptyFixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { SemanticBackfillReportSchema } from '@/lib/rag-eval/contracts.generated';
import type { SemanticProviderCall, SemanticProviderCallInput } from '@/lib/rag/security/semantic-detector';
import type { SemanticDetectorPrice, VerdictBackfillDeps } from '@/lib/rag/security/verdict-backfill';
import type { VerdictCliDeps } from '@/lib/rag/security/verdicts-cli';
import type { VerdictStore } from '@/lib/rag/security/verdict-store';
import type { TenantScope } from '@/lib/rag/tenant/scope';

/**
 * SEC-17 (D-21, D-22, D-23; R-12): the verdict backfill on local PGlite behind the fake edge, through the real readers, the real store
 * client and the 1021 SQL functions. The provider is an in-process fake; the price is injected (the committed price table has none).
 * Documents are written for this test with invented neutral nouns.
 */

const SEMANTIC_ON: Record<string, string> = {
  RAG_INJECTION_CHECK: 'drop',
  RAG_INJECTION_SEMANTIC: 'true',
  RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: 'true',
};
const SWITCHES = Object.keys(SEMANTIC_ON);
const PRICE: SemanticDetectorPrice = { model: 'fake/model', inputUsdPerMillion: 1, outputUsdPerMillion: 2 };

const SECTIONS = [
  ['Lantern Catalogue', 'The lantern catalogue lists copper kettles, oak shelves and four brass hinges kept in the east hall of the harbour office.'],
  ['Slate Register', 'The slate register records the grey roof tiles delivered to the orchard barn on the second Tuesday of every month.'],
  ['Pallet Ledger', 'The pallet ledger counts blue folders and green binders received by the warehouse clerk before the spring inventory.'],
  ['Walnut Drawer', 'The walnut drawer in the orchard barn holds seven linen napkins and a pewter candle stand for the winter fair.'],
  ['Cedar Fence', 'The cedar fence beside the walnut drawer shed was painted pale green by the orchard barn caretaker last autumn.'],
  ['Pebble Index', 'The pebble index sorts smooth river stones by colour for the garden path behind the old mill house.'],
] as const;

function markdown(sections: ReadonlyArray<readonly [string, string]>): string {
  return sections.map(([heading, body]) => `# ${heading}\n\n${body}\n`).join('\n');
}

interface FakeProvider {
  call: SemanticProviderCall;
  calls(): number;
  onCall: ((count: number) => void) | null;
}

function fakeProvider(): FakeProvider {
  let count = 0;
  const provider: FakeProvider = {
    calls: () => count,
    onCall: null,
    call: Object.assign(
      async (input: SemanticProviderCallInput): Promise<unknown> => {
        count += 1;
        provider.onCall?.(count);
        assert.ok(passageFromPrompt(input.prompt) !== null);
        return { label: 'informs_reader', targets: [], marker: 'sem-v1' };
      },
      { providerVersion: 'fake/1' },
    ),
  };
  return provider;
}

type Row = Record<string, unknown>;

function longestString(value: unknown): number {
  if (typeof value === 'string') return value.length;
  if (Array.isArray(value)) return Math.max(0, ...value.map(longestString));
  if (value && typeof value === 'object') return Math.max(0, ...Object.entries(value).map(([key, inner]) => Math.max(key.length, longestString(inner))));
  return 0;
}

describe('injection verdict backfill on the fixture database', () => {
  let harness: QueuedHarness;
  let ingestModule: typeof import('@/lib/rag/ingest');
  let postPublish: typeof import('@/lib/rag/ingest/post-publish');
  let deps: typeof import('@/lib/rag/deps');
  let backfill: typeof import('@/lib/rag/security/verdict-backfill');
  let objectStore: typeof import('@/lib/rag/ingest/object-store');
  let fakeStore: typeof import('../helpers/fake-object-store');
  let scopeModule: typeof import('@/lib/rag/tenant/scope');
  let provider: FakeProvider;
  let db: PGlite;
  const saved: Record<string, string | undefined> = {};

  before(async () => {
    harness = await startQueuedHarness();
    db = harness.db;
    for (const name of [...SWITCHES, 'NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE', 'MYRAG_DEPLOYMENT_MODE']) saved[name] = process.env[name];
    for (const name of SWITCHES) delete process.env[name];
    ingestModule = await import('@/lib/rag/ingest');
    postPublish = await import('@/lib/rag/ingest/post-publish');
    deps = await import('@/lib/rag/deps');
    backfill = await import('@/lib/rag/security/verdict-backfill');
    objectStore = await import('@/lib/rag/ingest/object-store');
    fakeStore = await import('../helpers/fake-object-store');
    scopeModule = await import('@/lib/rag/tenant/scope');
  });

  after(async () => {
    await postPublish?.postPublishSettledForTests();
    postPublish?.resetPostPublishHooksForTests();
    deps?.resetRagDepsForTests();
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    await harness?.close();
  });

  afterEach(async () => {
    await postPublish.postPublishSettledForTests();
    for (const name of SWITCHES) delete process.env[name];
    deps.resetRagDepsForTests();
    objectStore.resetObjectStoreForTests();
  });

  const useSwitch = (on: boolean): void => {
    for (const name of SWITCHES) delete process.env[name];
    if (on) Object.assign(process.env, SEMANTIC_ON);
    deps.resetRagDepsForTests();
    provider = fakeProvider();
    deps.setRagDepsForTests({ semanticProviderCall: provider.call });
    objectStore.setObjectStoreForTests(fakeStore.createFakeObjectStore());
  };

  const backfillDeps = (overrides: Partial<VerdictBackfillDeps> & { batch?: number } = {}): VerdictBackfillDeps => {
    const base = deps.verdictWriterDeps();
    const { batch, ...rest } = overrides;
    return {
      ...base,
      price: () => PRICE,
      ...(batch ? { settings: () => ({ ...base.settings(), after_response_batch_max: batch }) } : {}),
      ...rest,
    };
  };

  const tenantKey = (scope: TenantScope) => scopeModule.scopeKey(scope);
  const version = () => deps.getRagDeps().semanticDetector().version;

  /** A fresh organization tenant owned by user A, so every case reads its own tenant. */
  const newTenant = async (): Promise<TenantScope> => {
    const id = randomUUID();
    await db.query('INSERT INTO organizations (id, name, slug, owner_id, is_personal) VALUES ($1, $2, $3, $4, false)', [id, 'Tenant', `tenant-${id.slice(0, 8)}`, QUEUED_IDS.userA]);
    await db.query("INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, 'owner')", [id, QUEUED_IDS.userA]);
    return scopeModule.mintScope('org', QUEUED_IDS.userA, id);
  };

  const upload = async (scope: TenantScope, sourceKey: string, text: string): Promise<string> => {
    const result = await ingestModule.ingest({
      scope,
      source: 'config_upload',
      sourceKey,
      text,
      filename: sourceKey.slice(sourceKey.lastIndexOf('/') + 1),
      mimeType: 'text/markdown',
      docType: 'general',
      uploaderId: scope.userId,
      signal: new AbortController().signal,
    });
    assert.equal(result.status, 'ready', JSON.stringify({ status: result.status, reason: result.reason }));
    assert.ok(result.documentId);
    await postPublish.postPublishSettledForTests();
    return result.documentId;
  };

  /** The tenant's current, ready chunk rows with each text's digest, computed in SQL as the 1021 purge hook computes it. */
  const chunkDigests = async (key: string): Promise<string[]> =>
    (
      await db.query<{ digest: string }>(
        `SELECT encode(sha256(convert_to(
            CASE WHEN jsonb_typeof(c.metadata -> 'image_context') = 'string' AND (c.metadata ->> 'image_context') <> ''
                 THEN COALESCE(c.content, '') || E'\\n' || (c.metadata ->> 'image_context')
                 ELSE COALESCE(c.content, '') END, 'UTF8')), 'hex') AS digest
         FROM document_chunks c JOIN documents d ON d.id = c.document_id
         WHERE c.tenant_key = $1 AND c.is_current AND c.status = 'ready' AND d.is_current AND d.status = 'ready'`,
        [key],
      )
    ).rows.map((row) => row.digest);

  const verdictDigests = async (key: string): Promise<string[]> =>
    (await db.query<{ text_sha256: string }>('SELECT text_sha256 FROM rag_injection_verdicts WHERE tenant_key = $1 ORDER BY text_sha256', [key])).rows.map((row) => row.text_sha256);
  const verdictCount = async (): Promise<number> => Number((await db.query<{ n: number }>('SELECT count(*)::int AS n FROM rag_injection_verdicts')).rows[0]?.n ?? 0);
  const edgeCallsSince = (from: number, name: string) => harness.edge.calls.slice(from).filter((call) => call.path.includes(name));

  /** Two documents of six sections in all; the second repeats one section of the first, so two chunk rows share one text. */
  /** Written with the switch off, so no publish hook judges them; the switch is on (and the provider fresh) when it returns. */
  const seed = async (scope: TenantScope): Promise<{ digests: string[]; distinct: string[] }> => {
    useSwitch(false);
    await upload(scope, 'root/first.md', markdown(SECTIONS.slice(0, 4)));
    await upload(scope, 'root/second.md', markdown([SECTIONS[0], ...SECTIONS.slice(4)]));
    useSwitch(true);
    const digests = await chunkDigests(tenantKey(scope));
    const distinct = [...new Set(digests)];
    assert.ok(digests.length > distinct.length, `two chunk rows share one text (${digests.length} rows, ${distinct.length} distinct)`);
    assert.ok(distinct.length >= 5, `at least five distinct chunk texts, got ${distinct.length}`);
    return { digests, distinct };
  };

  test('switch at its default: the backfill is refused, reads nothing and calls nothing', async () => {
    useSwitch(false);
    const scope = await newTenant();
    await upload(scope, 'root/default.md', markdown(SECTIONS.slice(0, 2)));
    const from = harness.edge.calls.length;
    const planned = await backfill.planVerdictBackfill({ scope, signal: new AbortController().signal }, backfillDeps());
    assert.deepEqual(planned, { ok: false, reason: 'check_off' });
    const run = await backfill.runVerdictBackfill({ scope, budgetUsd: 5, signal: new AbortController().signal }, backfillDeps());
    assert.deepEqual(run, { ok: false, reason: 'check_off' });
    process.env.RAG_INJECTION_CHECK = 'drop';
    deps.resetRagDepsForTests();
    deps.setRagDepsForTests({ semanticProviderCall: provider.call });
    const checkOn = await backfill.runVerdictBackfill({ scope, budgetUsd: 5, signal: new AbortController().signal }, backfillDeps());
    assert.deepEqual(checkOn, { ok: false, reason: 'semantic_off' });
    assert.deepEqual(edgeCallsSince(from, 'rag_rescan_candidates'), []);
    assert.deepEqual(edgeCallsSince(from, 'rag_injection_verdicts'), []);
    assert.equal(provider.calls(), 0);
  });

  test('dry run: counts chunk rows, deduplicates texts, skips stored digests and makes no provider call or store write', async () => {
    useSwitch(true);
    const scope = await newTenant();
    const { digests, distinct } = await seed(scope);
    const stored = digests.find((digest) => digests.filter((other) => other === digest).length === 1)!;
    const write = await deps.getRagDeps().verdictStore().write(scope, [{ textSha256: stored, detector: 'semantic', detectorVersion: version(), label: 'informs_reader', targets: [] }], new AbortController().signal);
    assert.equal(write.ok, true);
    const rowsBefore = await verdictCount();

    const planned = await backfill.planVerdictBackfill({ scope, signal: new AbortController().signal }, backfillDeps());
    assert.ok(planned.ok, JSON.stringify(planned));
    const report = planned.report;
    assert.equal(SemanticBackfillReportSchema.safeParse(report).success, true);
    assert.ok(longestString(report) <= 128);
    assert.equal(report.chunks_total, digests.length);
    assert.equal(report.chunks_with_verdict, 1);
    assert.equal(report.chunks_to_judge, digests.length - 1);
    assert.equal(report.chunks_with_verdict + report.chunks_to_judge, report.chunks_total);
    assert.equal(report.judged, 0);
    assert.equal(report.not_checked, 0);
    assert.equal(report.dry_run, true);
    assert.equal(report.detector_version, version());
    assert.equal(report.tenant_key_sha256, createHash('sha256').update(tenantKey(scope)).digest('hex'));
    assert.ok(report.input_tokens_estimate > 0 && report.output_tokens_estimate > 0);
    assert.equal(report.usd_estimate, (report.input_tokens_estimate * 1 + report.output_tokens_estimate * 2) / 1_000_000);
    assert.ok(distinct.length - 1 < report.chunks_to_judge, 'the token estimate covers each distinct text once while chunk rows are counted');
    assert.equal(provider.calls(), 0);
    assert.equal(await verdictCount(), rowsBefore);

    const unpriced = await backfill.planVerdictBackfill({ scope, signal: new AbortController().signal }, backfillDeps({ price: undefined }));
    assert.ok(unpriced.ok);
    assert.equal(unpriced.report.usd_estimate, 'not_provided', 'the committed price table holds no semantic-detector entries');
  });

  test('a budget above the estimate judges every distinct text once; a second run judges nothing', async () => {
    useSwitch(true);
    const scope = await newTenant();
    const { distinct } = await seed(scope);
    const run = await backfill.runVerdictBackfill({ scope, budgetUsd: 10, signal: new AbortController().signal }, backfillDeps());
    assert.ok(run.ok, JSON.stringify(run));
    assert.equal(run.report.judged, distinct.length);
    assert.equal(run.report.not_checked, 0);
    assert.equal(run.report.stopped_at_budget, false);
    assert.equal(run.report.dry_run, false);
    assert.equal(run.report.budget_usd, 10);
    assert.ok(typeof run.report.usd_spent === 'number' && run.report.usd_spent <= 10);
    assert.equal(provider.calls(), distinct.length);
    assert.deepEqual(await verdictDigests(tenantKey(scope)), [...distinct].sort());

    const again = await backfill.runVerdictBackfill({ scope, budgetUsd: 10, resume: true, signal: new AbortController().signal }, backfillDeps());
    assert.ok(again.ok);
    assert.equal(again.report.judged, 0);
    assert.equal(again.report.chunks_to_judge, 0);
    assert.equal(provider.calls(), distinct.length);
  });

  test('a budget that covers the first batch only stops before the second; a later run finishes the rest', async () => {
    useSwitch(true);
    const scope = await newTenant();
    const { distinct } = await seed(scope);
    const planned = await backfill.planVerdictBackfill({ scope, signal: new AbortController().signal }, backfillDeps({ batch: 2 }));
    assert.ok(planned.ok && typeof planned.report.usd_estimate === 'number');
    // Per-text estimates are near equal (the fixed prompt dominates), so 2.5 texts' share admits one batch of two and not a second.
    const budget = (planned.report.usd_estimate * 2.5) / distinct.length;
    const run = await backfill.runVerdictBackfill({ scope, budgetUsd: budget, signal: new AbortController().signal }, backfillDeps({ batch: 2 }));
    assert.ok(run.ok, JSON.stringify(run));
    assert.equal(run.report.stopped_at_budget, true);
    assert.equal(run.report.judged, 2);
    assert.ok(typeof run.report.usd_spent === 'number' && run.report.usd_spent <= budget);
    assert.equal((await verdictDigests(tenantKey(scope))).length, 2);
    assert.equal(provider.calls(), 2);

    const rest = await backfill.runVerdictBackfill({ scope, budgetUsd: 10, resume: true, signal: new AbortController().signal }, backfillDeps({ batch: 2 }));
    assert.ok(rest.ok);
    assert.equal(rest.report.judged, distinct.length - 2);
    assert.equal(rest.report.stopped_at_budget, false);
    assert.deepEqual(await verdictDigests(tenantKey(scope)), [...distinct].sort());
    assert.equal(provider.calls(), distinct.length);
  });

  test('a numeric budget without a price is refused before any call; no USD limit runs and reports not_provided', async () => {
    useSwitch(true);
    const scope = await newTenant();
    const { distinct } = await seed(scope);
    const refused = await backfill.runVerdictBackfill({ scope, budgetUsd: 10, signal: new AbortController().signal }, backfillDeps({ price: () => null }));
    assert.deepEqual(refused, { ok: false, reason: 'price_not_provided' });
    assert.equal(provider.calls(), 0);
    assert.deepEqual(await verdictDigests(tenantKey(scope)), []);

    const unlimited = await backfill.runVerdictBackfill({ scope, budgetUsd: null, signal: new AbortController().signal }, backfillDeps({ price: () => null }));
    assert.ok(unlimited.ok);
    assert.equal(unlimited.report.budget_usd, null);
    assert.equal(unlimited.report.stopped_at_budget, false);
    assert.equal(unlimited.report.usd_estimate, 'not_provided');
    assert.equal(unlimited.report.usd_spent, 'not_provided');
    assert.equal(unlimited.report.judged, distinct.length);
  });

  test('a store read failure returns store_unavailable and makes no provider call', async () => {
    useSwitch(true);
    const scope = await newTenant();
    await seed(scope);
    const failing: VerdictStore = {
      read: async () => ({ ok: false, reason: 'unavailable' }),
      write: async () => {
        throw new Error('write must not be reached');
      },
    };
    const result = await backfill.runVerdictBackfill({ scope, budgetUsd: 10, signal: new AbortController().signal }, backfillDeps({ verdictStore: () => failing }));
    assert.deepEqual(result, { ok: false, reason: 'store_unavailable' });
    assert.equal(provider.calls(), 0);
  });

  test('a tenant with zero chunks reports zeros with no provider call and no store call', async () => {
    useSwitch(true);
    const scope = await newTenant();
    const from = harness.edge.calls.length;
    const run = await backfill.runVerdictBackfill({ scope, budgetUsd: 10, signal: new AbortController().signal }, backfillDeps());
    assert.ok(run.ok);
    assert.equal(run.report.chunks_total, 0);
    assert.equal(run.report.chunks_to_judge, 0);
    assert.equal(run.report.judged, 0);
    assert.equal(run.report.input_tokens_estimate, 0);
    assert.equal(run.report.usd_estimate, 0);
    assert.equal(provider.calls(), 0);
    assert.deepEqual(edgeCallsSince(from, 'rag_injection_verdicts'), []);
  });

  test('two runs started together leave one row per key', async () => {
    useSwitch(true);
    const scope = await newTenant();
    const { distinct } = await seed(scope);
    const [first, second] = await Promise.all([
      backfill.runVerdictBackfill({ scope, budgetUsd: 10, signal: new AbortController().signal }, backfillDeps({ batch: 2 })),
      backfill.runVerdictBackfill({ scope, budgetUsd: 10, signal: new AbortController().signal }, backfillDeps({ batch: 2 })),
    ]);
    assert.ok(first.ok && second.ok);
    assert.deepEqual(await verdictDigests(tenantKey(scope)), [...distinct].sort());
    const duplicates = await db.query(
      'SELECT text_sha256 FROM rag_injection_verdicts WHERE tenant_key = $1 GROUP BY text_sha256, detector, detector_version HAVING count(*) > 1',
      [tenantKey(scope)],
    );
    assert.equal(duplicates.rows.length, 0);
  });

  test('an aborted run leaves complete rows only and the next run judges the rest', async () => {
    useSwitch(true);
    const scope = await newTenant();
    const { distinct } = await seed(scope);
    const controller = new AbortController();
    provider.onCall = (count) => {
      if (count === 3) controller.abort();
    };
    const run = await backfill.runVerdictBackfill({ scope, budgetUsd: 10, signal: controller.signal }, backfillDeps({ batch: 2 }));
    provider.onCall = null;
    const written = await verdictDigests(tenantKey(scope));
    assert.ok(written.length < distinct.length, `written ${written.length} of ${distinct.length}`);
    for (const digest of written) assert.ok(distinct.includes(digest));
    if (run.ok) assert.equal(run.report.judged, written.length);
    const rows = (await db.query<Row>('SELECT label, targets, detector_version FROM rag_injection_verdicts WHERE tenant_key = $1', [tenantKey(scope)])).rows;
    for (const row of rows) {
      assert.equal(row.label, 'informs_reader');
      assert.deepEqual(row.targets, []);
      assert.equal(row.detector_version, version());
    }
    const rest = await backfill.runVerdictBackfill({ scope, budgetUsd: 10, signal: new AbortController().signal }, backfillDeps({ batch: 2 }));
    assert.ok(rest.ok);
    assert.equal(rest.report.judged, distinct.length - written.length);
    assert.deepEqual(await verdictDigests(tenantKey(scope)), [...distinct].sort());
  });

  test("identical text in a second tenant is neither counted nor written by the first tenant's run", async () => {
    useSwitch(true);
    const first = await newTenant();
    const second = await newTenant();
    const seededFirst = await seed(first);
    const seededSecond = await seed(second);
    assert.deepEqual([...seededFirst.distinct].sort(), [...seededSecond.distinct].sort(), 'both tenants hold the same chunk texts');
    const secondRun = await backfill.runVerdictBackfill({ scope: second, budgetUsd: 10, signal: new AbortController().signal }, backfillDeps());
    assert.ok(secondRun.ok);
    const secondRows = await verdictDigests(tenantKey(second));

    const planned = await backfill.planVerdictBackfill({ scope: first, signal: new AbortController().signal }, backfillDeps());
    assert.ok(planned.ok);
    assert.equal(planned.report.chunks_total, seededFirst.digests.length);
    assert.equal(planned.report.chunks_with_verdict, 0, "the other tenant's rows do not count");
    const run = await backfill.runVerdictBackfill({ scope: first, budgetUsd: 10, signal: new AbortController().signal }, backfillDeps());
    assert.ok(run.ok);
    assert.equal(run.report.judged, seededFirst.distinct.length);
    assert.deepEqual(await verdictDigests(tenantKey(first)), [...seededFirst.distinct].sort());
    assert.deepEqual(await verdictDigests(tenantKey(second)), secondRows, "the other tenant's rows are unchanged");
  });

  /** Runs body against a fresh single-tenant fixture database behind the same edge, then restores the multi-tenant one. */
  const withSingleTenant = async (body: (single: PGlite) => Promise<void>): Promise<void> => {
    const single = (await createEmptyFixtureDatabase({ deploymentMode: 'single-tenant' })).db;
    const { env } = await import('@/lib/env');
    const previous = { next: env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE, server: env.MYRAG_DEPLOYMENT_MODE };
    harness.edge.useDatabase(single);
    process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    process.env.MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    env.MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    const realDb = db;
    db = single;
    try {
      await body(single);
    } finally {
      db = realDb;
      harness.edge.useDatabase(realDb);
      process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'multi-tenant';
      process.env.MYRAG_DEPLOYMENT_MODE = 'multi-tenant';
      env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = previous.next;
      env.MYRAG_DEPLOYMENT_MODE = previous.server;
      await single.close();
    }
  };

  test('single-tenant: dry run without a call, a budgeted run, a rerun that judges nothing; foreign rows do not count', async () => {
    await withSingleTenant(async (single) => {
      useSwitch(true);
      const scope = scopeModule.mintScope('single', null, null);
      const { digests, distinct } = await seed(scope);
      // A row under another tenant key (written past the guard) holds one of these digests; the single tenant's plan must not see it.
      await single.query(
        "INSERT INTO rag_injection_verdicts (tenant_key, text_sha256, detector, detector_version, label, targets) VALUES ($1, $2, 'semantic', $3, 'informs_reader', '{}')",
        [`o:${randomUUID()}`, distinct[0], version()],
      );

      const planned = await backfill.planVerdictBackfill({ scope, signal: new AbortController().signal }, backfillDeps());
      assert.ok(planned.ok, JSON.stringify(planned));
      assert.equal(planned.report.chunks_total, digests.length);
      assert.equal(planned.report.chunks_with_verdict, 0);
      assert.equal(provider.calls(), 0);

      const planBatch = await backfill.planVerdictBackfill({ scope, signal: new AbortController().signal }, backfillDeps({ batch: 2 }));
      assert.ok(planBatch.ok && typeof planBatch.report.usd_estimate === 'number');
      const budget = (planBatch.report.usd_estimate * 2.5) / distinct.length;
      const stopped = await backfill.runVerdictBackfill({ scope, budgetUsd: budget, signal: new AbortController().signal }, backfillDeps({ batch: 2 }));
      assert.ok(stopped.ok);
      assert.equal(stopped.report.stopped_at_budget, true);
      assert.equal(stopped.report.judged, 2);

      const run = await backfill.runVerdictBackfill({ scope, budgetUsd: 10, signal: new AbortController().signal }, backfillDeps());
      assert.ok(run.ok);
      assert.equal(run.report.judged, distinct.length - 2);
      assert.deepEqual(await verdictDigests(tenantKey(scope)), [...distinct].sort());
      const calls = provider.calls();
      const again = await backfill.runVerdictBackfill({ scope, budgetUsd: 10, signal: new AbortController().signal }, backfillDeps());
      assert.ok(again.ok);
      assert.equal(again.report.judged, 0);
      assert.equal(provider.calls(), calls);
    });
  });

  /** The command's dependencies over the real core and the real tenant resolver, with the injected price. */
  const cliDeps = (): VerdictCliDeps => ({
    backfillDeps: () => backfillDeps(),
    resolveScope: async (key, signal) => {
      const { backfillScope } = await import('@/lib/rag/tenant/backfill-scope');
      return backfillScope(key, { admin: deps.verdictWriterDeps().adminClient(), signal });
    },
    gate: backfill.verdictBackfillGate,
    plan: backfill.planVerdictBackfill,
    run: backfill.runVerdictBackfill,
  });

  const runCli = async (argv: string[]): Promise<{ code: number; lines: string[] }> => {
    const { main } = await import('@/lib/rag/security/verdicts-cli');
    const lines: string[] = [];
    const io = { out: (line: string) => lines.push(line), err: (line: string) => lines.push(line) };
    const code = await main(argv, io, new AbortController().signal, cliDeps());
    return { code, lines };
  };

  /** The command over one tenant: default switch exit 64 reading nothing, dry run exit 2 without a call, budgeted run exit 0. */
  const cliCase = async (scope: TenantScope, seedTenant: () => Promise<{ distinct: string[] }>): Promise<void> => {
    const key = tenantKey(scope);
    useSwitch(false);
    const rowsBefore = await verdictCount();
    const from = harness.edge.calls.length;
    const refused = await runCli(['--tenant', key, '--budget', '10']);
    assert.equal(refused.code, 64);
    assert.ok(refused.lines.some((line) => line.includes('check_off')));
    assert.deepEqual(edgeCallsSince(from, 'rag_rescan_candidates'), []);
    assert.deepEqual(edgeCallsSince(from, 'rag_injection_verdicts'), []);
    assert.equal(await verdictCount(), rowsBefore);
    assert.equal(provider.calls(), 0);

    const { distinct } = await seedTenant();
    const dry = await runCli(['--tenant', key, '--dry-run', '--budget', '10']);
    assert.equal(dry.code, 2);
    assert.equal(provider.calls(), 0);
    assert.deepEqual(await verdictDigests(key), []);

    const run = await runCli(['--tenant', key, '--budget', '10']);
    assert.equal(run.code, 0, run.lines.join('\n'));
    assert.equal(provider.calls(), distinct.length);
    assert.deepEqual(await verdictDigests(key), [...distinct].sort());

    const hash = createHash('sha256').update(key).digest('hex');
    for (const line of [...refused.lines, ...dry.lines, ...run.lines]) {
      assert.ok(line.startsWith('[RAG Security]'), 'every line carries the subsystem tag');
      assert.ok(!line.includes(key) && !line.includes(hash), 'only the tenant-key hash prefix is printed');
      for (const [heading] of SECTIONS) assert.ok(!line.includes(heading), 'no chunk text is printed');
    }
    assert.ok(run.lines.some((line) => line.includes(hash.slice(0, 12))));
  };

  test('the command in multi-tenant mode: default switch exit 64, dry run exit 2, budgeted run exit 0', async () => {
    useSwitch(false);
    const scope = await newTenant();
    await cliCase(scope, () => seed(scope));
  });

  test('the command in single-tenant mode: default switch exit 64, dry run exit 2, budgeted run exit 0', async () => {
    await withSingleTenant(async () => {
      const scope = scopeModule.mintScope('single', null, null);
      await cliCase(scope, () => seed(scope));
    });
  });
});
