import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import type { TenantScope } from '@/lib/rag/tenant/scope';

process.env.OPENAI_API_KEY ||= 'placeholder-openai-key';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'placeholder-service-role-key';
process.env.NEXT_PUBLIC_SUPABASE_URL ||= 'http://127.0.0.1:9';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= 'placeholder-anon-key';

const cli = await import('@/lib/rag/references/rebuild-cli');
const rebuild = await import('@/lib/rag/references/rebuild');
const { backfillScope } = await import('@/lib/rag/tenant/backfill-scope');
const { mintScope } = await import('@/lib/rag/tenant/scope');
const ragDeps = await import('@/lib/rag/deps');
const ingestDeps = await import('@/lib/rag/ingest/deps');
const loadModule = await import('@/lib/rag/references/load');
const buildModule = await import('@/lib/rag/references/build');
const paramsModule = await import('@/lib/rag/references/params');
const workerModule = await import('@/lib/rag/identifiers/probe-worker');
const aliasesModule = await import('@/lib/rag/terminology/aliases');
const indexers = await import('@/lib/rag/ingest/write-indexers');

/**
 * Plan 09-14 (CAP-07, D-26, D-30): `rag:reference-keys -- rebuild` against PGlite in both deployment modes. Documents and chunks are
 * written with the Phase 3 writer functions, the rule set and the aliases with the admin functions of plan 09-06, the document-key
 * attribute with the Phase 3.3 writers. Units, names and patterns are invented neutral nouns.
 */

type Row = Record<string, unknown>;

const ATTRIBUTE = 'ferrow_key';
const KEY_ONE = 'Ferrow Key';
const KEY_TWO = 'Gorrin Key';
const ALIAS = 'quillon alias';
const SOURCE = 'config_upload';
const LEGACY_EMBED_PROFILE = 'openai-3-small-1536';
const USER_A = '00000000-0000-4000-8000-0000000914a1';
const USER_B = '00000000-0000-4000-8000-0000000914b2';
const ADMIN_SINGLE = '00000000-0000-4000-8000-0000000914c3';
const PATTERN_SOURCE = '^Block (?<block>[0-9][0-9.]*)';

const RULES = {
  key_template: '{doc}/{block}/{item}',
  document_key_attribute: ATTRIBUTE,
  unit_patterns: [
    { name: 'Block heading', pattern: PATTERN_SOURCE, flags: 'u' },
    { name: 'Item heading', pattern: '^Item (?<item>[0-9][0-9.]*)', flags: 'u' },
  ],
  reference_patterns: [{ name: 'Item of block', pattern: 'item (?<item>[0-9][0-9.]*) of block (?<block>[0-9][0-9.]*)', flags: 'iu' }],
};
const RULES_CHANGED = { ...RULES, unit_patterns: [RULES.unit_patterns[0]!] };

let sequence = 0;
const next = (label: string): string => `${label}-${++sequence}`;

const asParam = (value: unknown): unknown =>
  value !== null && typeof value === 'object' && !(Array.isArray(value) && value.every((item) => typeof item !== 'object' || item === null))
    ? JSON.stringify(value)
    : value;

/** Service-role RPC over PGlite; records every call. */
function pgliteRpc(db: PGlite): RpcClient & { calls: Array<{ fn: string; args: Row }> } {
  const calls: Array<{ fn: string; args: Row }> = [];
  return {
    calls,
    rpc(fn, args) {
      calls.push({ fn, args });
      const keys = Object.keys(args);
      const sql = `SELECT * FROM ${fn}(${keys.map((key, index) => `${key} => $${index + 1}`).join(', ')})`;
      const run = db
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

/** The two admin reads backfillScope makes, over PGlite. */
function fakeAdmin(db: PGlite): unknown {
  return {
    auth: {
      admin: {
        getUserById: async (id: string) => {
          const found = (await db.query<Row>('SELECT id FROM auth.users WHERE id = $1', [id])).rows[0];
          return { data: { user: found ? { id: String(found.id) } : null }, error: null };
        },
      },
    },
    from: () => ({
      select: () => ({
        eq: (_column: string, value: string) => ({
          abortSignal: () => ({
            maybeSingle: async () => ({ data: (await db.query<Row>('SELECT id FROM organizations WHERE id = $1', [value])).rows[0] ?? null, error: null }),
          }),
        }),
      }),
    }),
  };
}

describe('parseReferenceRebuildArgs', () => {
  test('rebuild --tenant s:default parses with the defaults', () => {
    const parsed = cli.parseReferenceRebuildArgs(['rebuild', '--tenant', 'S:Default']);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.tenantKey, 's:default');
    assert.equal(parsed.batchSize, 50);
    assert.equal(parsed.apply, false);
    assert.equal(parsed.all, false);
    assert.equal(parsed.resumeAfter, null);
  });

  test('every flag parses', () => {
    const parsed = cli.parseReferenceRebuildArgs([
      'rebuild',
      '--tenant',
      's:default',
      '--apply',
      '--all',
      '--batch-size',
      '500',
      '--resume-after',
      '00000000-0000-4000-8000-0000000000AA',
    ]);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.apply, true);
    assert.equal(parsed.all, true);
    assert.equal(parsed.batchSize, 500);
    assert.equal(parsed.resumeAfter, '00000000-0000-4000-8000-0000000000aa');
  });

  const refused: Array<[string, string[]]> = [
    ['no subcommand', ['--tenant', 's:default']],
    ['an unknown subcommand', ['purge', '--tenant', 's:default']],
    ['no --tenant', ['rebuild']],
    ['a malformed tenant', ['rebuild', '--tenant', 'x:nope']],
    ['--dry-run with --apply', ['rebuild', '--tenant', 's:default', '--dry-run', '--apply']],
    ['--batch-size 0', ['rebuild', '--tenant', 's:default', '--batch-size', '0']],
    ['--batch-size 501', ['rebuild', '--tenant', 's:default', '--batch-size', '501']],
    ['--resume-after not a UUID', ['rebuild', '--tenant', 's:default', '--resume-after', 'abc']],
    ['an unknown flag', ['rebuild', '--tenant', 's:default', '--force']],
    ['a flag given twice', ['rebuild', '--tenant', 's:default', '--all', '--all']],
    ['a value flag given twice', ['rebuild', '--tenant', 's:default', '--tenant', 's:default']],
  ];
  for (const [label, argv] of refused) {
    test(`refused: ${label}, and main exits 64 without a call`, async () => {
      const parsed = cli.parseReferenceRebuildArgs(argv);
      assert.equal(parsed.ok, false);
      if (!parsed.ok) assert.ok(parsed.error.length > 0);
      const err: string[] = [];
      let resolved = 0;
      const code = await cli.main(argv, { out: () => {}, err: (line: string) => err.push(line) }, new AbortController().signal, {
        resolveScope: async () => {
          resolved += 1;
          return { ok: false, reason: 'invalid_tenant' } as const;
        },
      });
      assert.equal(code, 64);
      assert.equal(resolved, 0);
      assert.ok(err.some((line) => line.includes('usage: npm run rag:reference-keys -- rebuild')));
    });
  }

  test('the usage text ends with the exit codes line', () => {
    assert.ok(cli.USAGE.split('\n').includes('  Exit codes: 0 done, 1 failed, 2 report only, 64 usage, 130 interrupted.'));
  });
});

interface Tenant {
  key: string;
  actor: string;
  userId: string | null;
  scope: TenantScope;
}

interface RunResult {
  code: number;
  out: string[];
  err: string[];
  calls: Array<{ fn: string; args: Row }>;
}

for (const mode of ['multi-tenant', 'single-tenant'] as const) {
  describe(`rag:reference-keys rebuild (${mode})`, () => {
    const MULTI = mode === 'multi-tenant';
    let db: PGlite;
    let a: Tenant;
    let b: Tenant | null = null;
    let referenceKeys = 'true';
    const docs: { oneV1: string; oneV2: string; two: string } = { oneV1: '', oneV2: '', two: '' };

    const rows = async (sql: string, params: unknown[] = []): Promise<Row[]> => (await db.query<Row>(sql, params)).rows;

    async function beginVersion(tenant: Tenant, sourceKey: string): Promise<string> {
      const begun = (
        await rows(
          `SELECT outcome, document_id FROM rag_begin_document_version($1, $2::uuid, NULL::uuid, $3, $4, $5, $6, 'general', 'fallback', 'general-1', 1)`,
          [tenant.key, tenant.userId, SOURCE, sourceKey, `${sourceKey}.md`, crypto.createHash('sha256').update(next('sha')).digest('hex')],
        )
      )[0];
      assert.equal(begun?.outcome, 'created');
      return String(begun?.document_id);
    }

    const passage = (seed: string) => `The ${seed} passage holds ordinary neutral sentences about a plain process.`;

    async function publishedDocument(tenant: Tenant, sourceKey: string, documentKey: string | null): Promise<string> {
      const id = await beginVersion(tenant, sourceKey);
      const chunks = [
        { section_path: ['Ferrow Handbook', 'Block 1'], content: passage(next('first')) },
        { section_path: ['Ferrow Handbook', 'Block 2'], content: `${passage(next('second'))} See item 2.1 of block 2 for the steps.` },
        { section_path: ['Ferrow Handbook', 'Block 2', 'Item 2.1'], content: passage(next('item')) },
      ].map((chunk, index) => ({ chunk_index: index, content: chunk.content, lexical_text: chunk.content, section_path: chunk.section_path, metadata: {} }));
      const vector = (seed: number) => Array.from({ length: 1536 }, (_, index) => (index === seed % 1536 ? 1 : 0));
      await rows(
        'SELECT * FROM rag_write_chunks(p_document_id => $1, p_tenant_key => $2, p_chunks => $3::jsonb, p_embeddings => $4::jsonb, p_final => true, p_total => 3)',
        [id, tenant.key, JSON.stringify(chunks), JSON.stringify({ [LEGACY_EMBED_PROFILE]: [vector(1), vector(2), vector(3)] })],
      );
      if (documentKey !== null) {
        await rows('SELECT * FROM rag_set_document_attributes($1, $2::uuid, $3::jsonb)', [tenant.key, id, JSON.stringify({ [ATTRIBUTE]: documentKey })]);
      }
      await rows('SELECT * FROM rag_publish_document_version(p_document_id => $1, p_tenant_key => $2)', [id, tenant.key]);
      return id;
    }

    async function seedRules(tenant: Tenant, rules: unknown): Promise<void> {
      await rows('SELECT * FROM rag_reference_rule_set_upsert(p_actor => $1, p_tenant_key => $2, p_rules => $3::jsonb)', [tenant.actor, tenant.key, JSON.stringify(rules)]);
    }

    async function run(argv: string[], options: { signal?: AbortSignal; overrides?: Record<string, unknown>; rpc?: RpcClient & { calls: Array<{ fn: string; args: Row }> } } = {}): Promise<RunResult> {
      const out: string[] = [];
      const err: string[] = [];
      const rpc = options.rpc ?? pgliteRpc(db);
      loadModule.resetReferenceRulesCacheForTests();
      const code = await cli.main(argv, { out: (line: string) => out.push(line), err: (line: string) => err.push(line) }, options.signal ?? new AbortController().signal, {
        rpc,
        resolveScope: (key: string) => backfillScope(key, { deploymentMode: mode, admin: fakeAdmin(db) as never }),
        ...(options.overrides ?? {}),
      });
      return { code, out, err, calls: rpc.calls };
    }

    const storeCounts = async () => ({
      keys: Number((await rows('SELECT count(*)::int AS n FROM rag_reference_keys'))[0]?.n),
      states: Number((await rows('SELECT count(*)::int AS n FROM rag_reference_key_state'))[0]?.n),
    });
    const chunkXmins = async () => (await rows('SELECT id::text, xmin::text FROM document_chunks ORDER BY id')).map((row) => `${row.id}:${row.xmin}`);
    const tenantDigest = async (tenantKey: string) => [
      ...(await rows("SELECT md5(row_to_json(k)::text) AS h FROM rag_reference_keys k WHERE tenant_key = $1 ORDER BY chunk_id, role, ordinal", [tenantKey])).map((row) => String(row.h)),
      ...(await rows("SELECT md5(row_to_json(s)::text) AS h FROM rag_reference_key_state s WHERE tenant_key = $1 ORDER BY document_id", [tenantKey])).map((row) => String(row.h)),
    ];

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      if (MULTI) {
        await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2), ($3, $4)', [USER_A, 'rebuild-a@example.invalid', USER_B, 'rebuild-b@example.invalid']);
        await db.query('INSERT INTO admin_users (id) VALUES ($1), ($2)', [USER_A, USER_B]);
        a = { key: `u:${USER_A}`, actor: USER_A, userId: USER_A, scope: mintScope('personal', USER_A, null) };
        b = { key: `u:${USER_B}`, actor: USER_B, userId: USER_B, scope: mintScope('personal', USER_B, null) };
      } else {
        await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [ADMIN_SINGLE, 'rebuild-admin@example.invalid']);
        await db.query('INSERT INTO admin_users (id) VALUES ($1)', [ADMIN_SINGLE]);
        a = { key: 's:default', actor: ADMIN_SINGLE, userId: null, scope: mintScope('single', null, null) };
      }
      for (const tenant of [a, ...(b ? [b] : [])]) {
        await rows(
          `SELECT * FROM rag_attribute_definition_upsert(p_actor => $1, p_tenant_key => $2, p_key => $3, p_type => 'code',
            p_filterable => false, p_in_header => false, p_in_identifier_index => false, p_soft => false)`,
          [tenant.actor, tenant.key, ATTRIBUTE],
        );
        await seedRules(tenant, RULES);
        await rows('SELECT * FROM rag_reference_alias_upsert(p_actor => $1, p_tenant_key => $2, p_rows => $3::jsonb)', [
          tenant.actor,
          tenant.key,
          JSON.stringify([{ alias: ALIAS, doc_key: 'ferrow key' }]),
        ]);
      }
      docs.oneV1 = await publishedDocument(a, 'refs/one', null);
      docs.oneV2 = await publishedDocument(a, 'refs/one', KEY_ONE);
      docs.two = await publishedDocument(a, 'refs/two', KEY_TWO);
      if (b) await publishedDocument(b, 'refs/b-one', KEY_ONE);

      ragDeps.setRagDepsForTests({ ragEnv: () => ({ RAG_PIPELINE: 'v2', RAG_REFERENCE_KEYS: referenceKeys }) });
      ingestDeps.setIngestDepsForTests({
        db: () => null,
        embedDocuments: async () => {
          throw new Error('embedder called');
        },
        embedQuery: async () => {
          throw new Error('embedder called');
        },
      } as never);
      const { Worker } = await import('node:worker_threads');
      workerModule.setPatternWorkerFactoryForTests((source, options) => new Worker(source, options));
    });

    after(async () => {
      workerModule.setPatternWorkerFactoryForTests(null);
      ingestDeps.resetIngestDepsForTests();
      ragDeps.resetRagDepsForTests();
      loadModule.resetReferenceRulesCacheForTests();
      await db?.close();
    });

    test('superseded version is listed as superseded', async () => {
      const listed = await rows('SELECT document_id::text AS id, is_current FROM rag_reference_key_state_for($1, NULL, 100)', [a.key]);
      assert.equal(listed.length, 3);
      assert.equal(listed.filter((row) => row.is_current === true).length, 2);
    });

    test('the switch off: one line, exit 64 and no RPC call', async () => {
      referenceKeys = 'false';
      try {
        const result = await run(['rebuild', '--tenant', a.key]);
        assert.equal(result.code, 64);
        assert.deepEqual(result.err, [cli.SWITCH_OFF_LINE]);
        assert.match(cli.SWITCH_OFF_LINE, /RAG_REFERENCE_KEYS/);
        assert.equal(result.calls.length, 0);
      } finally {
        referenceKeys = 'true';
      }
    });

    for (const extra of [[], ['--dry-run']]) {
      test(`the report without --apply${extra.length ? ' (--dry-run)' : ''}: exit 2 and nothing written`, async () => {
        const countsBefore = await storeCounts();
        const xminsBefore = await chunkXmins();
        const result = await run(['rebuild', '--tenant', a.key, ...extra]);
        assert.equal(result.code, 2, result.err.join('\n'));
        const text = result.out.join('\n');
        assert.match(text, /documents 3 \(current 2, superseded 1\)/);
        assert.match(text, /stale 3\b/);
        assert.match(text, /up to date 0\b/);
        assert.match(text, /without document key 1\b/);
        const deadline = paramsModule.referenceKeysParams().buildDeadlineMs;
        assert.match(text, new RegExp(`worker time bound ${(3 * 2 * deadline) / 1000} s`));
        assert.match(text, new RegExp(`tenant ${crypto.createHash('sha256').update(a.key).digest('hex').slice(0, 12)}`));
        assert.deepEqual(await storeCounts(), countsBefore);
        assert.deepEqual(await chunkXmins(), xminsBefore);
        assert.equal(result.calls.filter((call) => call.fn === 'rag_write_reference_keys').length, 0);
      });
    }

    test('output hygiene: no tenant key, document key, alias or pattern in the output', async () => {
      const result = await run(['rebuild', '--tenant', a.key]);
      const text = [...result.out, ...result.err].join('\n');
      for (const secret of [a.key, a.userId ?? 's:default', KEY_ONE, KEY_ONE.toLowerCase(), KEY_TWO.toLowerCase(), ALIAS, PATTERN_SOURCE, 'Block heading', 'Ferrow Handbook']) {
        assert.equal(text.includes(secret), false, `output names ${secret}`);
      }
    });

    const expectedStamp = async (documentKey: string | null): Promise<string> => {
      loadModule.resetReferenceRulesCacheForTests();
      const client = pgliteRpc(db);
      const loaded = await loadModule.loadReferenceRules(a.scope, { withAliases: true, client });
      assert.equal(loaded.kind, 'rules');
      if (loaded.kind !== 'rules') return '';
      const terminology = await aliasesModule.getTerminologyAliasMap(a.scope, { client });
      return buildModule.documentReferenceStamp(
        buildModule.tenantReferenceStamp({
          version: loaded.version,
          rulesDigest: loaded.rulesDigest,
          aliasesDigest: loaded.aliasesDigest,
          terminologyVersion: terminology.version,
          paramsVersion: paramsModule.referenceKeysParamsVersion(),
        }),
        documentKey,
      );
    };
    const documentDigest = async () => (await rows('SELECT md5(row_to_json(d)::text) AS h FROM documents d ORDER BY id')).map((row) => String(row.h));
    const stateOf = async (documentId: string) => (await rows('SELECT stamp, held_keys, cited_keys, built_at::text AS built_at FROM rag_reference_key_state WHERE document_id = $1', [documentId]))[0];
    const keysOf = async (documentId: string) =>
      rows('SELECT role, doc_key, unit_path FROM rag_reference_keys WHERE document_id = $1 ORDER BY role, unit_path::text', [documentId]);
    const staleCount = async (): Promise<number> => {
      const report = await run(['rebuild', '--tenant', a.key, '--dry-run']);
      assert.equal(report.code, 2);
      const match = /stale (\d+)/.exec(report.out.join('\n'));
      return Number(match?.[1]);
    };
    const WRITE_RPCS = ['rag_write_chunks', 'rag_set_document_fields', 'rag_publish_document_version', 'rag_write_chunks_profile', 'rag_relex_batch'];
    let bDigest: string[] = [];

    test('tenant B gets its own keys first (multi-tenant)', { skip: !MULTI }, async () => {
      const result = await run(['rebuild', '--tenant', b!.key, '--apply']);
      assert.equal(result.code, 0, result.err.join('\n'));
      bDigest = await tenantDigest(b!.key);
      assert.ok(bDigest.length > 0, 'tenant B holds key and state rows');
    });

    test('--apply rebuilds the three stale documents without touching a chunk, a document or the embedder', async () => {
      const documentsBefore = await documentDigest();
      const xminsBefore = await chunkXmins();
      const result = await run(['rebuild', '--tenant', a.key, '--apply', '--batch-size', '2']);
      assert.equal(result.code, 0, [...result.out, ...result.err].join('\n'));
      const text = result.out.join('\n');
      assert.match(text, /\[RAG Reference Keys\] tenant [0-9a-f]{12} batch 1: documents 2, held \d+, cited \d+, timeouts 0, failed 0, cursor [0-9a-f-]{36}/);
      assert.match(text, /batch 2: documents 1, /);
      assert.match(text, /documents rebuilt 3, held 6, cited 2, cited capped 0, without document key 1, timeouts 0, failed 0/);
      assert.deepEqual(await documentDigest(), documentsBefore);
      assert.deepEqual(await chunkXmins(), xminsBefore);
      assert.equal(result.calls.filter((call) => WRITE_RPCS.includes(call.fn)).length, 0);

      for (const [id, key] of [[docs.oneV2, 'ferrow key'], [docs.two, 'gorrin key']] as const) {
        const keys = await keysOf(id);
        assert.deepEqual(
          keys.filter((row) => row.role === 'holds').map((row) => `${row.doc_key}|${(row.unit_path as string[]).join('/')}`).sort(),
          [`${key}|block=1`, `${key}|block=2`, `${key}|block=2/item=2.1`],
        );
        assert.deepEqual(keys.filter((row) => row.role === 'cites').map((row) => `${row.doc_key}|${(row.unit_path as string[]).join('/')}`), [`${key}|block=2/item=2.1`]);
        assert.equal((await stateOf(id))?.stamp, await expectedStamp(key));
      }
      assert.deepEqual(await keysOf(docs.oneV1), []);
      assert.equal((await stateOf(docs.oneV1))?.stamp, await expectedStamp(null));
    });

    test('a second --apply finds nothing and writes nothing', async () => {
      const before = await tenantDigest(a.key);
      const result = await run(['rebuild', '--tenant', a.key, '--apply']);
      assert.equal(result.code, 0);
      assert.ok(result.out.includes('[RAG Reference Keys] nothing to rebuild'));
      assert.deepEqual(await tenantDigest(a.key), before);
      assert.equal(result.calls.filter((call) => call.fn === 'rag_write_reference_keys').length, 0);
    });

    test('a rule-set change makes all three stale; an imported key change makes one stale', async () => {
      await seedRules(a, RULES_CHANGED);
      assert.equal(await staleCount(), 3);
      let result = await run(['rebuild', '--tenant', a.key, '--apply']);
      assert.equal(result.code, 0, result.err.join('\n'));
      assert.match(result.out.join('\n'), /documents rebuilt 3,/);
      assert.equal(await staleCount(), 0);

      await rows('SELECT * FROM rag_import_document_attributes($1, $2::jsonb)', [
        a.key,
        JSON.stringify([{ source: SOURCE, source_key: 'refs/two', attributes: { [ATTRIBUTE]: 'Hollin Key' } }]),
      ]);
      assert.equal(await staleCount(), 1);
      result = await run(['rebuild', '--tenant', a.key, '--apply']);
      assert.equal(result.code, 0, result.err.join('\n'));
      assert.match(result.out.join('\n'), /documents rebuilt 1,/);
      assert.equal((await stateOf(docs.two))?.stamp, await expectedStamp('hollin key'));
      assert.equal(await staleCount(), 0);
    });

    test('--all --apply rebuilds every listed document when none is stale', async () => {
      const result = await run(['rebuild', '--tenant', a.key, '--all', '--apply']);
      assert.equal(result.code, 0, result.err.join('\n'));
      assert.match(result.out.join('\n'), /to rebuild 3 \(every listed document, --all\)/);
      assert.match(result.out.join('\n'), /documents rebuilt 3,/);
    });

    test('an interrupt after the first batch exits 130 with the cursor; --resume-after finishes the rest', async () => {
      await seedRules(a, RULES);
      assert.equal(await staleCount(), 3);
      const controller = new AbortController();
      const out: string[] = [];
      const err: string[] = [];
      loadModule.resetReferenceRulesCacheForTests();
      const code = await cli.main(
        ['rebuild', '--tenant', a.key, '--apply', '--batch-size', '1'],
        {
          out: (line: string) => {
            out.push(line);
            if (/ batch 1: /.test(line)) controller.abort(new Error('interrupted'));
          },
          err: (line: string) => err.push(line),
        },
        controller.signal,
        { rpc: pgliteRpc(db), resolveScope: (key: string) => backfillScope(key, { deploymentMode: mode, admin: fakeAdmin(db) as never }) },
      );
      assert.equal(code, 130, [...out, ...err].join('\n'));
      const cursor = /resume with --resume-after ([0-9a-f-]{36})/.exec([...out, ...err].join('\n'))?.[1];
      assert.ok(cursor, 'the cursor is printed');
      assert.equal(await staleCount(), 2);
      const resumed = await run(['rebuild', '--tenant', a.key, '--apply', '--resume-after', cursor!]);
      assert.equal(resumed.code, 0, resumed.err.join('\n'));
      assert.match(resumed.out.join('\n'), /documents rebuilt 2,/);
      assert.equal(await staleCount(), 0);
    });

    test('a document whose patterns time out is counted, keeps its state and stays stale; the run exits 1', async () => {
      await seedRules(a, RULES_CHANGED);
      const before = await stateOf(docs.two);
      const result = await run(['rebuild', '--tenant', a.key, '--apply'], {
        overrides: {
          deps: {
            indexDocument: async (input: Parameters<typeof indexers.indexDocumentForLookup>[0]) => {
              if (input.documentId !== docs.two) return indexers.indexDocumentForLookup(input);
              return { chunksRead: 3, tables: null, identifiers: null, references: { outcome: 'timeout', counts: null, keysWritten: 0, keysRemoved: 0, stateWritten: false }, warnings: ['reference_patterns_timeout'] };
            },
          },
        },
      });
      assert.equal(result.code, 1);
      assert.match(result.out.join('\n'), /documents rebuilt 2, .*timeouts 1, failed 0/);
      assert.deepEqual(await stateOf(docs.two), before);
      assert.equal(await staleCount(), 1);
      assert.equal((await run(['rebuild', '--tenant', a.key, '--apply'])).code, 0);
      assert.equal(await staleCount(), 0);
    });

    test('the rule set removed: documents holding keys are stale, --apply clears them with NO_RULES_STAMP, a second run does nothing', async () => {
      await rows('SELECT rag_reference_rule_set_delete(p_actor => $1, p_tenant_key => $2)', [a.actor, a.key]);
      const report = await run(['rebuild', '--tenant', a.key]);
      assert.equal(report.code, 2);
      assert.match(report.out.join('\n'), /rule set absent/);
      assert.match(report.out.join('\n'), /stale 3\b/);
      assert.match(report.out.join('\n'), /worker time bound 0 s/);
      const result = await run(['rebuild', '--tenant', a.key, '--apply']);
      assert.equal(result.code, 0, result.err.join('\n'));
      assert.equal(Number((await rows('SELECT count(*)::int AS n FROM rag_reference_keys WHERE tenant_key = $1', [a.key]))[0]?.n), 0);
      const stamps = await rows('SELECT stamp, held_keys, cited_keys FROM rag_reference_key_state WHERE tenant_key = $1', [a.key]);
      assert.equal(stamps.length, 3);
      for (const state of stamps) assert.deepEqual(state, { stamp: rebuild.NO_RULES_STAMP, held_keys: 0, cited_keys: 0 });
      assert.match(rebuild.NO_RULES_STAMP, /^[0-9a-f]{64}$/);
      const again = await run(['rebuild', '--tenant', a.key, '--apply']);
      assert.equal(again.code, 0);
      assert.ok(again.out.includes('[RAG Reference Keys] nothing to rebuild'));
    });

    test('tenant B is unchanged by every run of tenant A (multi-tenant)', { skip: !MULTI }, async () => {
      assert.ok(bDigest.length > 0);
      assert.deepEqual(await tenantDigest(b!.key), bDigest);
    });

    test('a key of the other deployment mode exits 64 with no RPC call', async () => {
      const other = MULTI ? 's:default' : `u:${USER_A}`;
      const result = await run(['rebuild', '--tenant', other, '--apply']);
      assert.equal(result.code, 64);
      assert.ok(result.err.some((line) => line.includes('tenant refused: invalid_tenant')));
      assert.equal(result.calls.length, 0);
    });
  });
}
