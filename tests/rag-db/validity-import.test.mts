import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import type { BackfillScopeAdmin } from '@/lib/rag/tenant/backfill-scope';
import type { TenantScope } from '@/lib/rag/tenant/scope';

process.env.OPENAI_API_KEY ||= 'placeholder-openai-key';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'placeholder-service-role-key';
process.env.NEXT_PUBLIC_SUPABASE_URL ||= 'http://127.0.0.1:9';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= 'placeholder-anon-key';

const { main } = await import('@/lib/rag/ingest/versions/validity-cli');
const { backfillScope } = await import('@/lib/rag/tenant/backfill-scope');
const { mintScope } = await import('@/lib/rag/tenant/scope');

/**
 * CAP-04 (D-38, D-26, plan 09-23): the rag:validity command against PGlite in both deployment modes. Documents are written with the
 * Phase 3 writer functions; one lineage holds three versions with chunks. Keys, dates and labels are synthetic.
 */

const ORG_A = '00000000-0000-4000-8000-000009230301';
const ORG_B = '00000000-0000-4000-8000-000009230302';
const OWNER_A = '00000000-0000-4000-8000-000009230311';
const OWNER_B = '00000000-0000-4000-8000-000009230312';
const SOURCE = 'config_upload';
const LEGACY_EMBED_PROFILE = 'openai-3-small-1536';
const LABEL = 'marker-rel-b';
const LABEL_ONLY = 'marker-rel-c';

type Row = Record<string, unknown>;
type Mode = 'multi-tenant' | 'single-tenant';

interface Tenant {
  key: string;
  userId: string | null;
  orgId: string | null;
  scope: TenantScope;
}

let sequence = 0;
const next = (label: string): string => `${label}-${++sequence}`;

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

const asParam = (value: unknown): unknown =>
  value !== null && typeof value === 'object' && !(Array.isArray(value) && value.every((item) => typeof item !== 'object' || item === null))
    ? JSON.stringify(value)
    : value;

type Failure = { code: string; message: string };

/** Service-role RPC over PGlite; `fail` answers one call with an error instead of running it. */
function pgliteRpc(db: PGlite, fail?: (fn: string, args: Row) => Failure | null): RpcClient & { calls: Array<{ fn: string; args: Row }> } {
  const calls: Array<{ fn: string; args: Row }> = [];
  return {
    calls,
    rpc(fn, args) {
      calls.push({ fn, args });
      const keys = Object.keys(args);
      const sql = `SELECT * FROM ${fn}(${keys.map((key, index) => `${key} => $${index + 1}`).join(', ')})`;
      const failure = fail?.(fn, args) ?? null;
      const run: Promise<RpcResponse> = failure
        ? Promise.resolve({ data: null, error: failure })
        : db
            .query<Row>(sql, keys.map((key) => asParam(args[key])))
            .then((result): RpcResponse => ({ data: result.rows, error: null }))
            .catch((error: unknown): RpcResponse => {
              const code = (error as { code?: unknown } | null)?.code;
              return { data: null, error: { code: typeof code === 'string' ? code : 'P0001', message: error instanceof Error ? error.message : String(error) } };
            });
      const request: RpcRequest = { abortSignal: () => request, then: (onFulfilled, onRejected) => run.then(onFulfilled, onRejected) };
      return request;
    },
  };
}

/** The document lookup of the command, as SQL over PGlite (the columns the admin client reads). */
function pgliteStore(db: PGlite) {
  const calls: Array<{ tenantKey: string }> = [];
  return {
    calls,
    async versions(tenantKey: string, source: string, sourceKeys: readonly string[]) {
      calls.push({ tenantKey });
      return rows(
        db,
        `SELECT id, lineage_id, source_key, version, status, is_current, created_at, superseded_by, effective_from::text AS effective_from,
                effective_to::text AS effective_to, effective_dates_origin, version_label, file_sha256
           FROM documents WHERE tenant_key = $1 AND source = $2 AND source_key = ANY($3::text[])`,
        [tenantKey, source, [...sourceKeys]],
      );
    },
    async chunkCount(tenantKey: string, documentId: string) {
      calls.push({ tenantKey });
      return Number((await rows(db, 'SELECT count(*)::int AS n FROM document_chunks WHERE tenant_key = $1 AND document_id = $2', [tenantKey, documentId]))[0]?.n);
    },
  };
}

/** The organization lookup backfillScope makes in multi-tenant mode. */
function pgliteOrgAdmin(db: PGlite): BackfillScopeAdmin {
  return {
    from: () => ({
      select: () => ({
        eq: (_column: string, id: string) => ({
          abortSignal: () => ({
            maybeSingle: async () => ({ data: (await rows(db, 'SELECT id FROM organizations WHERE id = $1', [id]))[0] ?? null, error: null }),
          }),
        }),
      }),
    }),
    auth: {} as never,
  } as unknown as BackfillScopeAdmin;
}

async function beginVersion(db: PGlite, tenant: Tenant, sourceKey: string): Promise<string> {
  const begun = (
    await rows(
      db,
      `SELECT outcome, document_id FROM rag_begin_document_version($1, $2::uuid, $3::uuid, $4, $5, $6, $7, 'general', 'fallback', 'general-1', 1)`,
      [tenant.key, tenant.userId, tenant.orgId, SOURCE, sourceKey, `${sourceKey}.md`, crypto.createHash('sha256').update(next('sha')).digest('hex')],
    )
  )[0];
  assert.equal(begun?.outcome, 'created');
  return String(begun?.document_id);
}

async function writeChunks(db: PGlite, tenant: Tenant, id: string): Promise<void> {
  const contents = [`${next('tok')} neutral probe sentence one`, `${next('tok')} neutral probe sentence two`];
  const chunks = contents.map((content, index) => ({ chunk_index: index, content, lexical_text: content, metadata: {} }));
  const vector = (seed: number) => Array.from({ length: 1536 }, (_, index) => (index === seed % 1536 ? 1 : 0));
  await rows(
    db,
    'SELECT * FROM rag_write_chunks(p_document_id => $1, p_tenant_key => $2, p_chunks => $3::jsonb, p_embeddings => $4::jsonb, p_final => true, p_total => 2)',
    [id, tenant.key, JSON.stringify(chunks), JSON.stringify({ [LEGACY_EMBED_PROFILE]: [vector(1), vector(2)] })],
  );
}

async function publishedVersion(db: PGlite, tenant: Tenant, sourceKey: string): Promise<string> {
  const id = await beginVersion(db, tenant, sourceKey);
  await writeChunks(db, tenant, id);
  await rows(db, 'SELECT * FROM rag_publish_document_version(p_document_id => $1, p_tenant_key => $2)', [id, tenant.key]);
  return id;
}

async function setDates(db: PGlite, tenant: Tenant, id: string, from: string | null, to: string | null, origin: 'import' | 'extracted', confidence: number | null) {
  const [answer] = await rows(
    db,
    'SELECT outcome FROM rag_set_document_effective_dates(p_document_id => $1, p_tenant_key => $2, p_from => $3::date, p_to => $4::date, p_origin => $5, p_confidence => $6, p_actor => NULL)',
    [id, tenant.key, from, to, origin, confidence],
  );
  assert.equal(answer?.outcome, 'set');
}

/** Dates, origin and label of every document and chunk row of the database. */
async function digest(db: PGlite): Promise<string[]> {
  const documents = await rows(
    db,
    `SELECT md5(concat_ws('|', id::text, effective_from::text, effective_to::text, effective_dates_origin, version_label)) AS h FROM documents ORDER BY id`,
  );
  const chunks = await rows(db, `SELECT md5(concat_ws('|', id::text, effective_from::text, effective_to::text)) AS h FROM document_chunks ORDER BY id`);
  return [...documents, ...chunks].map((row) => String(row.h));
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'validity-import-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

function validityFile(lines: Array<Record<string, unknown>>): string {
  const target = path.join(tmp, `${next('validity')}.jsonl`);
  fs.writeFileSync(target, lines.map((line) => JSON.stringify(line)).join('\n'));
  return target;
}

async function database(mode: Mode): Promise<{ db: PGlite; a: Tenant; b: Tenant | null }> {
  const db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
  if (mode === 'single-tenant') return { db, a: { key: 's:default', userId: null, orgId: null, scope: mintScope('single', null, null) }, b: null };
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2), ($3, $4) ON CONFLICT DO NOTHING', [
    OWNER_A,
    'validity-a@example.invalid',
    OWNER_B,
    'validity-b@example.invalid',
  ]);
  await db.query(
    'INSERT INTO organizations (id, name, slug, owner_id, is_personal) VALUES ($1, $2, $3, $4, false), ($5, $6, $7, $8, false) ON CONFLICT DO NOTHING',
    [ORG_A, 'Tenant A', 'tenant-a-0923', OWNER_A, ORG_B, 'Tenant B', 'tenant-b-0923', OWNER_B],
  );
  await db.query(
    "INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, 'owner'), ($3, $4, 'owner') ON CONFLICT DO NOTHING",
    [ORG_A, OWNER_A, ORG_B, OWNER_B],
  );
  return {
    db,
    a: { key: `o:${ORG_A}`, userId: OWNER_A, orgId: ORG_A, scope: mintScope('org', null, ORG_A) },
    b: { key: `o:${ORG_B}`, userId: OWNER_B, orgId: ORG_B, scope: mintScope('org', null, ORG_B) },
  };
}

interface Cli {
  code: number;
  out: string[];
  err: string[];
}

async function cli(db: PGlite, mode: Mode, argv: string[], options: { rpc?: RpcClient; store?: ReturnType<typeof pgliteStore> } = {}): Promise<Cli> {
  const out: string[] = [];
  const err: string[] = [];
  const code = await main(argv, { out: (line) => out.push(line), err: (line) => err.push(line) }, new AbortController().signal, {
    enabled: () => true,
    rpc: options.rpc ?? pgliteRpc(db),
    store: options.store ?? pgliteStore(db),
    mode,
    resolveScope: (key) => backfillScope(key, { deploymentMode: mode, admin: pgliteOrgAdmin(db) }),
  });
  return { code, out, err };
}

const count = (run: Cli, label: string): number | undefined => {
  const line = run.out.find((item) => item.startsWith(`[RAG Validity] ${label}: `));
  return line === undefined ? undefined : Number(line.slice(`[RAG Validity] ${label}: `.length));
};

const tenantHash = (key: string): string => crypto.createHash('sha256').update(key).digest('hex').slice(0, 12);

interface Seeded {
  lineage: string;
  versions: string[];
  failedKey: string;
  deletedKey: string;
  adminKey: string;
  unchangedKey: string;
  labelKey: string;
  extractedKey: string;
  ids: Record<string, string>;
}

/** One lineage of three versions plus one version per report bucket, all in tenant `t`. */
async function seed(db: PGlite, t: Tenant): Promise<Seeded> {
  const lineage = `set-l/${next('item')}`;
  const versions = [await publishedVersion(db, t, lineage), await publishedVersion(db, t, lineage), await publishedVersion(db, t, lineage)];
  const failedKey = `set-l/${next('item')}`;
  const failed = await beginVersion(db, t, failedKey);
  await rows(db, "UPDATE documents SET status = 'failed' WHERE id = $1", [failed]);
  const deletedKey = `set-l/${next('item')}`;
  const deleted = await beginVersion(db, t, deletedKey);
  await rows(db, "UPDATE documents SET status = 'deleted' WHERE id = $1", [deleted]);
  const adminKey = `set-l/${next('item')}`;
  const admin = await publishedVersion(db, t, adminKey);
  await rows(db, "UPDATE documents SET effective_from = '2022-01-01', effective_dates_origin = 'admin' WHERE id = $1", [admin]);
  const unchangedKey = `set-l/${next('item')}`;
  const unchanged = await publishedVersion(db, t, unchangedKey);
  await setDates(db, t, unchanged, '2021-01-01', '2021-12-31', 'import', null);
  const labelKey = `set-l/${next('item')}`;
  const label = await publishedVersion(db, t, labelKey);
  const extractedKey = `set-l/${next('item')}`;
  const extracted = await publishedVersion(db, t, extractedKey);
  await setDates(db, t, extracted, '2020-01-01', null, 'extracted', 0.9);
  return { lineage, versions, failedKey, deletedKey, adminKey, unchangedKey, labelKey, extractedKey, ids: { failed, deleted, admin, unchanged, label, extracted } };
}

function seededFile(s: Seeded): string {
  return validityFile([
    { source_key: s.lineage, version: 1, source: SOURCE, effective_from: '2023-01-01', effective_to: '2023-12-31' },
    { source_key: s.lineage, version: 2, source: SOURCE, effective_from: '2024-01-01', effective_to: '2024-12-31', version_label: LABEL },
    { source_key: s.lineage, version: 3, source: SOURCE, effective_from: '2024-12-31' },
    { source_key: s.lineage, version: 9, source: SOURCE, effective_from: '2025-01-01' },
    { source_key: `set-l/${next('absent')}`, version: 1, source: SOURCE, effective_from: '2025-01-01' },
    { source_key: s.failedKey, version: 1, source: SOURCE, effective_from: '2025-01-01' },
    { source_key: s.deletedKey, version: 1, source: SOURCE, effective_from: '2025-01-01' },
    { source_key: s.adminKey, version: 1, source: SOURCE, effective_from: '2025-01-01' },
    { source_key: s.unchangedKey, version: 1, source: SOURCE, effective_from: '2021-01-01', effective_to: '2021-12-31' },
    { source_key: s.labelKey, version: 1, source: SOURCE, version_label: LABEL_ONLY },
    { source_key: s.extractedKey, version: 1, source: SOURCE, effective_from: '2019-06-01', effective_to: '2019-12-31' },
  ]);
}

for (const mode of ['multi-tenant', 'single-tenant'] as const) {
  describe(`rag:validity report (${mode})`, () => {
    let db: PGlite;
    let a: Tenant;
    let b: Tenant | null;

    before(async () => {
      ({ db, a, b } = await database(mode));
    });

    after(async () => {
      await db?.close();
    });

    test('without --apply, and with --dry-run: the report, exit 2, and no row of documents or document_chunks changes', async () => {
      const s = await seed(db, a);
      const file = seededFile(s);
      const before = await digest(db);
      const rpc = pgliteRpc(db);
      const report = await cli(db, mode, ['--tenant', a.key, '--file', file], { rpc });
      assert.equal(report.code, 2, report.err.join('\n'));
      assert.deepEqual(await digest(db), before);
      assert.deepEqual(rpc.calls, [], 'no setter call');
      const dry = await cli(db, mode, ['--tenant', a.key, '--file', file, '--dry-run'], { rpc });
      assert.equal(dry.code, 2, dry.err.join('\n'));
      assert.deepEqual(await digest(db), before);
      assert.deepEqual(rpc.calls, []);
      assert.deepEqual(dry.out, report.out);
      assert.equal(report.out.at(-1), '[RAG Validity] report only, nothing written');
    });

    test('the report counts every bucket, prints the host, the mode and the tenant hash, and no key, date or label', async () => {
      const s = await seed(db, a);
      const report = await cli(db, mode, ['--tenant', a.key, '--file', seededFile(s)]);
      assert.equal(report.code, 2, report.err.join('\n'));
      assert.equal(report.out[0], `[RAG Validity] target database host: 127.0.0.1:9 mode=${mode}`);
      assert.equal(report.out[1], `[RAG Validity] tenant: ${tenantHash(a.key)}`);
      const expected: Record<string, number> = {
        'rows read': 11,
        'rows valid': 11,
        'versions found': 9,
        'versions not found': 2,
        'versions not ready': 2,
        'versions unchanged': 1,
        'versions to set': 5,
        'versions to set with a label only': 1,
        'versions kept by admin': 1,
        'lineages that would overlap': 1,
        'chunks to update': 8,
        'largest version chunks': 2,
      };
      for (const [label, value] of Object.entries(expected)) assert.equal(count(report, label), value, label);
      const all = [...report.out, ...report.err].join('\n');
      for (const secret of [a.key, s.lineage, s.adminKey, '2023-', '2024-', '2019-', LABEL, LABEL_ONLY]) assert.ok(!all.includes(secret), `output must not hold ${secret}`);
    });

    if (mode === 'multi-tenant') {
      test('another tenant with the same source key and version is never read or counted', async () => {
        assert.ok(b, 'the second tenant exists');
        assert.equal((await rows(db, 'SELECT count(*)::int AS n FROM organizations WHERE id = $1', [ORG_B]))[0]?.n, 1);
        const s = await seed(db, a);
        await publishedVersion(db, b, s.lineage);
        const store = pgliteStore(db);
        const report = await cli(db, mode, ['--tenant', a.key, '--file', seededFile(s)], { store });
        assert.equal(report.code, 2, report.err.join('\n'));
        assert.equal(count(report, 'versions found'), 9);
        assert.ok(store.calls.length > 0);
        assert.ok(store.calls.every((call) => call.tenantKey === a.key), 'every read carries the first tenant');
        const unknown = await cli(db, mode, ['--tenant', 'o:00000000-0000-4000-8000-0000092303ff', '--file', seededFile(s)]);
        assert.equal(unknown.code, 64);
      });
    }

    test('a key of the other deployment mode is refused with exit 64 and nothing is read', async () => {
      const otherKey = mode === 'multi-tenant' ? 's:default' : `o:${ORG_A}`;
      const store = pgliteStore(db);
      const refused = await cli(db, mode, ['--tenant', otherKey, '--file', validityFile([{ source_key: 'k', version: 1, effective_from: '2024-01-01' }])], { store });
      assert.equal(refused.code, 64);
      assert.deepEqual(store.calls, []);
    });
  });
}

async function stateOf(db: PGlite, id: string): Promise<Row> {
  const [document] = await rows(
    db,
    'SELECT effective_from::text AS effective_from, effective_to::text AS effective_to, effective_dates_origin, version_label FROM documents WHERE id = $1',
    [id],
  );
  const chunks = await rows(db, 'SELECT effective_from::text AS f, effective_to::text AS t FROM document_chunks WHERE document_id = $1', [id]);
  return { ...document, chunks: chunks.map((chunk) => `${chunk.f}|${chunk.t}`) };
}

const setterCalls = (rpc: { calls: Array<{ fn: string; args: Row }> }) =>
  rpc.calls.filter((call) => call.fn === 'rag_set_document_effective_dates' || call.fn === 'rag_set_document_version_label');

for (const mode of ['multi-tenant', 'single-tenant'] as const) {
  describe(`rag:validity --apply (${mode})`, () => {
    let db: PGlite;
    let a: Tenant;
    let b: Tenant | null;

    before(async () => {
      ({ db, a, b } = await database(mode));
    });

    after(async () => {
      await db?.close();
    });

    test('every version to set holds the dates with origin import, the label and the dates on every chunk; admin untouched; a second run writes nothing', async () => {
      const s = await seed(db, a);
      const file = seededFile(s);
      const adminBefore = await stateOf(db, s.ids.admin!);
      const rpc = pgliteRpc(db);
      const first = await cli(db, mode, ['--tenant', a.key, '--file', file, '--apply'], { rpc });
      assert.equal(first.code, 0, first.err.join('\n'));
      for (const [label, value] of Object.entries({ set: 4, 'kept by admin': 0, 'label only': 1, failed: 0 })) assert.equal(count(first, label), value, label);
      const [v1, v2, v3] = s.versions as [string, string, string];
      assert.deepEqual(await stateOf(db, v1), { effective_from: '2023-01-01', effective_to: '2023-12-31', effective_dates_origin: 'import', version_label: null, chunks: ['2023-01-01|2023-12-31', '2023-01-01|2023-12-31'] });
      assert.deepEqual(await stateOf(db, v2), { effective_from: '2024-01-01', effective_to: '2024-12-31', effective_dates_origin: 'import', version_label: LABEL, chunks: ['2024-01-01|2024-12-31', '2024-01-01|2024-12-31'] });
      assert.deepEqual(await stateOf(db, v3), { effective_from: '2024-12-31', effective_to: null, effective_dates_origin: 'import', version_label: null, chunks: ['2024-12-31|null', '2024-12-31|null'] });
      assert.deepEqual(await stateOf(db, s.ids.extracted!), { effective_from: '2019-06-01', effective_to: '2019-12-31', effective_dates_origin: 'import', version_label: null, chunks: ['2019-06-01|2019-12-31', '2019-06-01|2019-12-31'] });
      assert.equal((await stateOf(db, s.ids.label!)).version_label, LABEL_ONLY);
      assert.deepEqual(await stateOf(db, s.ids.admin!), adminBefore);
      assert.ok(!setterCalls(rpc).some((call) => call.args.p_document_id === s.ids.admin), 'no setter call for the admin version');
      assert.ok(!setterCalls(rpc).some((call) => call.args.p_document_id === s.ids.unchanged), 'no setter call for the unchanged version');
      assert.ok(setterCalls(rpc).every((call) => call.args.p_tenant_key === a.key));
      const all = [...first.out, ...first.err].join('\n');
      for (const secret of [a.key, s.lineage, '2023-', '2024-', LABEL, LABEL_ONLY]) assert.ok(!all.includes(secret), `output must not hold ${secret}`);

      const before = await digest(db);
      const again = pgliteRpc(db);
      const second = await cli(db, mode, ['--tenant', a.key, '--file', file, '--apply'], { rpc: again });
      assert.equal(second.code, 0, second.err.join('\n'));
      assert.equal(count(second, 'versions to set'), 0);
      assert.equal(count(second, 'versions unchanged'), 6);
      assert.deepEqual(setterCalls(again), [], 'a second run makes no setter call');
      assert.deepEqual(await digest(db), before);
    });

    test('a failing version is named by id and code word, the others are set, exit 1; the same file run again completes it', async () => {
      const s = await seed(db, a);
      const file = seededFile(s);
      const [v1, v2] = s.versions as [string, string, string];
      const failing = pgliteRpc(db, (fn, args) => {
        if (fn !== 'rag_set_document_effective_dates') return null;
        if (args.p_document_id === v1) return { code: 'XX000', message: 'injected failure' };
        if (args.p_document_id === s.ids.extracted) return { code: '57014', message: 'canceling statement due to statement timeout' };
        return null;
      });
      const first = await cli(db, mode, ['--tenant', a.key, '--file', file, '--apply'], { rpc: failing });
      assert.equal(first.code, 1, first.out.join('\n'));
      assert.equal(count(first, 'failed'), 2);
      assert.ok(first.err.includes(`[RAG Validity] version ${v1} failed: validity_write_failed`), first.err.join('\n'));
      assert.ok(first.err.includes(`[RAG Validity] version ${s.ids.extracted} failed: validity_write_failed`), first.err.join('\n'));
      assert.ok(!first.err.join('\n').includes('injected failure') && !first.err.join('\n').includes('statement timeout'), 'no database message');
      assert.equal((await stateOf(db, v2)).effective_dates_origin, 'import');
      assert.equal((await stateOf(db, v1)).effective_dates_origin, null);

      const healthy = pgliteRpc(db);
      const second = await cli(db, mode, ['--tenant', a.key, '--file', file, '--apply'], { rpc: healthy });
      assert.equal(second.code, 0, second.err.join('\n'));
      assert.equal(count(second, 'set'), 2);
      assert.equal((await stateOf(db, v1)).effective_from, '2023-01-01');
      assert.equal((await stateOf(db, s.ids.extracted!)).effective_dates_origin, 'import');
    });

    if (mode === 'multi-tenant') {
      test('the second tenant version with the same source key and version is unchanged after --apply', async () => {
        assert.ok(b, 'the second tenant exists');
        const s = await seed(db, a);
        const other = await publishedVersion(db, b, s.lineage);
        const before = await stateOf(db, other);
        const rpc = pgliteRpc(db);
        const run = await cli(db, mode, ['--tenant', a.key, '--file', seededFile(s), '--apply'], { rpc });
        assert.equal(run.code, 0, run.err.join('\n'));
        assert.deepEqual(await stateOf(db, other), before);
        assert.ok(!setterCalls(rpc).some((call) => call.args.p_document_id === other));
      });
    } else {
      test('a key of the other deployment mode is refused with exit 64 before any write', async () => {
        const rpc = pgliteRpc(db);
        const refused = await cli(db, mode, ['--tenant', `o:${ORG_A}`, '--file', validityFile([{ source_key: 'k', version: 1, effective_from: '2024-01-01' }]), '--apply'], { rpc });
        assert.equal(refused.code, 64);
        assert.deepEqual(rpc.calls, []);
      });
    }
  });
}
