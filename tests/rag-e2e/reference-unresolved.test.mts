import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, seedTerminology, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import type { TenantScope } from '../../src/lib/rag/tenant/scope.ts';

/**
 * 09-13 (CAP-08; D-27, D-28, D-40, D-48; rules G9-C-1, G9-C-3): reference_resolve on PGlite with every migration. An unresolved,
 * unknown or document-less reference leaves candidates, the refusal decision, the status and the retrieval configuration hash where the
 * switch-off run has them; two spellings, an imported alias and a terminology alias of one reference return the same keys and the same
 * hash; tenants never meet. Each deployment mode runs in its own child process (the admin client binds one fixture edge per process).
 * Invented neutral nouns only.
 */
const SELF = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(SELF), '../..');
const MODE_ENV = 'REFERENCE_UNRESOLVED_MODE';
const CHILD_MODE = process.env[MODE_ENV] as DeploymentMode | undefined;

const USER_B = '00000000-0000-4000-8000-0000000913b2';
const ADMIN = '00000000-0000-4000-8000-0000000913a1';
const DOC_KEY = 'ferrow handbook';

const RESOLVED = 'What does block 2, item 3.1 of the Ferrow Handbook say?';
const SPELLING = 'What does the Ferrow Handbook item 3.1 in block 2 say?';
const IMPORTED_ALIAS = 'What does block 2, item 3.1 of FH say?';
const TERM_ALIAS = 'What does block 2, item 3.1 of the Ferrow Manual say?';
const UNKNOWN_ALIAS = 'What is in the Mosk Ledger, block 2?';
const NO_UNIT = 'What does block 9, item 9 of the Ferrow Handbook say?';
const NO_DOC = 'What does item 3.1 of block 2 say?';

const RULES = {
  key_template: '{doc}/{block}/{item}',
  document_key_attribute: 'doc_code',
  reference_patterns: [
    { name: 'forward', pattern: 'block (?<block>[0-9][0-9.]*), item (?<item>[0-9][0-9.]*) of (?:the )?(?<doc>[A-Z][a-z]+ [A-Z][a-z]+|[A-Z]{2,4})', flags: 'u' },
    { name: 'inverse', pattern: 'the (?<doc>[A-Z][a-z]+ [A-Z][a-z]+) item (?<item>[0-9][0-9.]*) in block (?<block>[0-9][0-9.]*)', flags: 'u' },
    { name: 'leading', pattern: 'the (?<doc>[A-Z][a-z]+ [A-Z][a-z]+), block (?<block>[0-9][0-9.]*)', flags: 'u' },
    { name: 'bare', pattern: 'item (?<item>[0-9][0-9.]*) of block (?<block>[0-9][0-9.]*)', flags: 'u' },
  ],
  unit_patterns: [
    { name: 'block', pattern: '^Block (?<block>[0-9][0-9.]*)', flags: 'u' },
    { name: 'item', pattern: '^Item (?<item>[0-9][0-9.]*)', flags: 'u' },
  ],
};

const CHUNKS: Array<{ text: string; path: string[] }> = [
  { text: 'Block 2. The Ferrow Handbook opening block about the copper rail and the oak frame.', path: ['block=2'] },
  { text: 'Item 3.1. What does block 2, item 3.1 of the Ferrow Handbook say? The lantern rests on the lower shelf.', path: ['block=2', 'item=3.1'] },
  { text: 'Item 3.2. The kettle sits on the upper shelf beside the oak frame.', path: ['block=2', 'item=3.2'] },
];

const ENV: Record<string, string> = {
  RAG_PIPELINE: 'v2',
  RAG_LEXICAL_SEARCH: 'true',
  RAG_RERANKER: 'none',
  RAG_REFUSAL_THRESHOLD: 'false',
  RAG_EMBEDDING_PROFILES: 'off',
  RAG_QUERY_LAYER: 'false',
  RAG_HNSW_ITERATIVE_SCAN: 'off',
  RAG_EXACT_SCAN_CUTOFF: '0',
};

if (CHILD_MODE === undefined) {
  describe('reference_resolve end to end in both deployment modes (09-13)', () => {
    for (const mode of ['multi-tenant', 'single-tenant'] as const) {
      test(mode, () => {
        // NODE_TEST_CONTEXT makes a nested node --test skip its files, so the child must not inherit it.
        const parentEnv: NodeJS.ProcessEnv = { ...process.env };
        delete parentEnv.NODE_TEST_CONTEXT;
        const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-reporter=tap', SELF], {
          cwd: REPO_ROOT,
          encoding: 'utf8',
          env: { ...parentEnv, [MODE_ENV]: mode },
          timeout: 600_000,
        });
        const output = `${result.stdout}\n${result.stderr}`;
        const failures = output.split('\n').filter((line) => /not ok|AssertionError|expected|actual|Error/.test(line)).slice(0, 80).join('\n');
        assert.equal(result.status, 0, failures || output.slice(-3000));
        assert.ok(Number(/^# pass (\d+)$/m.exec(output)?.[1] ?? '0') > 0, `the child ran no tests:\n${output.slice(-2000)}`);
        assert.match(output, /^# fail 0$/m);
      });
    }
  });
}

type Row = Record<string, unknown>;
const RAG_MODE = 'strict' as const;

for (const mode of CHILD_MODE ? [CHILD_MODE] : []) {
  const multi = mode === 'multi-tenant';
  const tenantA = multi ? `u:${FIXTURE_USER_ID}` : 's:default';
  const tenantB = `u:${USER_B}`;
  const wrongModeKey = multi ? 's:default' : `u:${FIXTURE_USER_ID}`;
  // The rule and alias writers admit an admin of the tenant: the operator admin in single-tenant mode, the workspace owner otherwise.
  const actor = multi ? FIXTURE_USER_ID : ADMIN;

  describe(`reference_resolve end to end (${mode})`, () => {
    let db: PGlite;
    let edge: FakeEdge;
    let scope: TenantScope;
    let rag: typeof import('../../src/lib/rag/index.ts');
    let configModule: typeof import('../../src/lib/rag/config.ts');
    const savedEnv = { ...process.env };
    const chunkIdsA: string[] = [];
    let chunkB = '';

    async function asService<T>(run: (tx: { query: PGlite['query'] }) => Promise<T>): Promise<T> {
      return db.transaction(async (tx) => {
        await tx.exec('SET LOCAL ROLE service_role');
        return run(tx as unknown as { query: PGlite['query'] });
      });
    }

    async function seedDocument(tenantKey: string, owner: string | null, chunks: typeof CHUNKS): Promise<string[]> {
      const docId = crypto.randomUUID();
      const body = chunks.map((chunk) => chunk.text).join('\n');
      const userColumn = owner ? ', user_id' : '';
      const userValue = owner ? ', $5' : '';
      await db.query(
        `INSERT INTO documents (id, filename, content, metadata, lineage_id, source_key, status, is_current, doc_type, language${userColumn})
         VALUES ($1, $2, $3, '{}'::jsonb, $1, $4, 'ready', true, 'general', 'en'${userValue})`,
        owner ? [docId, `units-${docId}.md`, body, `legacy:${docId}`, owner] : [docId, `units-${docId}.md`, body, `legacy:${docId}`],
      );
      const ids: string[] = [];
      for (const [index, chunk] of chunks.entries()) {
        const chunkId = crypto.randomUUID();
        await db.query(
          `INSERT INTO document_chunks (id, document_id, content, embedding, lexical_text, tenant_key, is_current, status, source, doc_type, language, chunk_index)
           VALUES ($1, $2, $3, $4::vector, $3, $5, true, 'ready', 'manual', 'general', 'en', $6)`,
          [chunkId, docId, chunk.text, `[${embedText(chunk.text).join(',')}]`, tenantKey, index],
        );
        ids.push(chunkId);
      }
      const rows = chunks.map((chunk, index) => ({ chunk_id: ids[index], role: 'holds', ordinal: 0, doc_key: DOC_KEY, unit_path: chunk.path }));
      await asService((tx) =>
        tx.query('SELECT * FROM public.rag_write_reference_keys($1, $2::uuid, $3, $4::jsonb, true, true, 0)', [tenantKey, docId, 'test-0913', JSON.stringify(rows)]),
      );
      return ids;
    }

    before(async () => {
      ({ db } = await createEmptyFixtureDatabase({ deploymentMode: mode }));
      await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [ADMIN, 'ref-admin@example.invalid']);
      await db.query('INSERT INTO admin_users (id) VALUES ($1)', [actor]);
      if (multi) await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [USER_B, 'ref-user-b@example.invalid']);
      edge = await startFakeEdge({ db });
      Object.assign(process.env, fixtureProcessEnv(edge.url), ENV, { NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE: mode, MYRAG_DEPLOYMENT_MODE: mode });
      delete process.env.RAG_REFERENCE_KEYS;
      rag = await import('../../src/lib/rag/index.ts');
      configModule = await import('../../src/lib/rag/config.ts');
      const scopeModule = await import('../../src/lib/rag/tenant/scope.ts');
      scope = multi ? scopeModule.mintScope('personal', FIXTURE_USER_ID, null) : scopeModule.mintScope('single', null, null);

      chunkIdsA.push(...(await seedDocument(tenantA, multi ? FIXTURE_USER_ID : null, CHUNKS)));
      if (multi) chunkB = (await seedDocument(tenantB, USER_B, [CHUNKS[1]!]))[0]!;

      await db.query("INSERT INTO public.rag_attribute_definitions (tenant_key, key, type, filterable) VALUES ($1, 'doc_code', 'code', false)", [tenantA]);
      await asService((tx) =>
        tx.query('SELECT * FROM rag_reference_rule_set_upsert(p_actor => $1, p_tenant_key => $2, p_rules => $3::jsonb)', [actor, tenantA, JSON.stringify(RULES)]),
      );
      await asService((tx) =>
        tx.query('SELECT * FROM rag_reference_alias_upsert(p_actor => $1, p_tenant_key => $2, p_rows => $3::jsonb, p_dry_run => false)', [
          actor,
          tenantA,
          JSON.stringify([{ alias: 'fh', doc_key: DOC_KEY }]),
        ]),
      );
      await seedTerminology(db, [{ layer: tenantA, canonical: 'Ferrow Handbook', variants: ['Ferrow Manual'], language: 'en', kind: 'alias', mode: 'equivalent' }]);
    });

    after(async () => {
      await edge?.close();
      await db?.close();
      for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
      Object.assign(process.env, savedEnv);
    });

    async function retrieve(query: string, keys: boolean) {
      if (keys) process.env.RAG_REFERENCE_KEYS = 'true';
      else delete process.env.RAG_REFERENCE_KEYS;
      configModule.resetRagConfigForTests();
      const result = await rag.runRetrieval({
        scope,
        query,
        profile: 'chat',
        options: { ragMode: RAG_MODE, webSearchEnabled: false, maxResults: 25 },
        signal: new AbortController().signal,
      });
      const record = result.stages.find((stage) => stage.name === 'reference_resolve');
      return { result, record };
    }

    function view(result: Awaited<ReturnType<typeof retrieve>>['result']) {
      return {
        status: result.status,
        reason: result.reason ?? null,
        candidates: result.candidates.map((candidate) => [candidate.chunk_id, candidate.fused_score ?? null, candidate.similarity ?? null, candidate.final_score ?? null]),
        refusal: result.refusal ?? null,
        hash: result.retrievalConfigHash,
      };
    }

    test('the resolved question: reference_resolve ok with resolved 1, the rows of the named unit, a new hash', async () => {
      const off = await retrieve(RESOLVED, false);
      const on = await retrieve(RESOLVED, true);
      assert.equal(off.record, undefined, 'no record while the switch is off');
      assert.ok(off.result.candidates.length > 0, `the comparison runs on a non-empty candidate list: ${off.result.status} ${off.result.reason} ${JSON.stringify(off.result.refusal)?.slice(0, 300)}`);
      assert.equal(on.record?.status, 'ok');
      assert.equal(on.record?.counts?.resolved, 1);
      assert.equal(on.record?.counts?.rows, 1, 'the exact unit holds one chunk of tenant A');
      assert.equal(on.result.status, off.result.status);
      // Since 09-15 the resolved rows feed list ref:0 (CAP-08): the named unit's chunk gains that list's RRF share; every other
      // candidate, the order and every similarity stay those of the switch-off run.
      const offRows = view(off.result).candidates;
      const onRows = view(on.result).candidates;
      assert.deepEqual(onRows.map((row) => row[0]), offRows.map((row) => row[0]), 'same candidates in the same order');
      assert.deepEqual(onRows.map((row) => row[2]), offRows.map((row) => row[2]), 'similarities unchanged');
      for (const [index, row] of onRows.entries()) {
        const before = offRows[index]!;
        if (row[0] === chunkIdsA[1]) {
          assert.ok(Number(row[1]) > Number(before[1]), `the unit chunk gains the ref:0 share: ${row[1]} > ${before[1]}`);
        } else {
          assert.deepEqual(row, before, `${row[0]} is unchanged`);
        }
      }
      assert.ok(onRows.some((row) => row[0] === chunkIdsA[1]), 'the named unit is a candidate');
      assert.notEqual(on.result.retrievalConfigHash, off.result.retrievalConfigHash);
    });

    for (const [label, query] of [
      ['an unknown alias', UNKNOWN_ALIAS],
      ['a unit no chunk holds', NO_UNIT],
    ] as const) {
      test(`${label}: unresolved, and candidates, refusal, status and hash equal the switch-off run`, async () => {
        const off = await retrieve(query, false);
        const on = await retrieve(query, true);
        assert.equal(on.record?.status, 'ok');
        assert.equal(on.record?.counts?.unresolved, 1);
        assert.equal(on.record?.counts?.resolved, 0);
        assert.deepEqual(view(on.result), view(off.result));
      });
    }

    test('a reference without a document name: doc_missing 1, nothing changes', async () => {
      const off = await retrieve(NO_DOC, false);
      const on = await retrieve(NO_DOC, true);
      assert.equal(on.record?.counts?.doc_missing, 1);
      assert.equal(on.record?.counts?.matched, 0);
      assert.deepEqual(view(on.result), view(off.result));
    });

    test('G9-C-1: two spellings, the imported alias and the terminology alias give the same rows and hash', async () => {
      const first = await retrieve(RESOLVED, true);
      for (const query of [SPELLING, IMPORTED_ALIAS, TERM_ALIAS]) {
        const other = await retrieve(query, true);
        assert.equal(other.record?.counts?.resolved, 1, `resolves: ${query.slice(10, 40)} ${JSON.stringify(other.record?.counts)} ${other.record?.status}`);
        assert.equal(other.record?.counts?.rows, first.record?.counts?.rows);
        assert.equal(other.result.retrievalConfigHash, first.result.retrievalConfigHash);
      }
    });

    if (multi) {
      test('multi-tenant only: tenant B holds the same key; tenant A never gets its chunk and counts only its own data', async () => {
        const owners = await db.query<Row>('SELECT count(DISTINCT tenant_key)::int AS n FROM rag_reference_keys');
        assert.equal(owners.rows[0]?.n, 2, 'the second tenant exists with its own key rows');
        assert.ok(chunkB.length > 0);
        const on = await retrieve(RESOLVED, true);
        assert.equal(on.record?.counts?.rows, 1);
        assert.ok(!on.result.candidates.some((candidate) => candidate.chunk_id === chunkB));
        const rows = await asService((tx) =>
          tx.query<Row>(
            `SELECT chunk_id::text AS chunk_id FROM public.rag_reference_lookup(p_tenant_key => $1, p_refs => $2::jsonb, p_limit => 10)`,
            [tenantA, JSON.stringify([{ names: [DOC_KEY], unit_path: ['block=2', 'item=3.1'] }])],
          ),
        );
        assert.deepEqual(rows.rows.map((row) => row.chunk_id), [chunkIdsA[1]]);
      });
    }

    test('the other deployment mode\'s tenant key raises 22023 and returns no row', async () => {
      await assert.rejects(
        asService((tx) =>
          tx.query('SELECT * FROM public.rag_reference_lookup(p_tenant_key => $1, p_refs => $2::jsonb, p_limit => 10)', [
            wrongModeKey,
            JSON.stringify([{ names: [DOC_KEY], unit_path: ['block=2'] }]),
          ]),
        ),
        (error: unknown) => (error as { code?: string }).code === '22023',
      );
    });
  });
}
