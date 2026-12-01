import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { mintScope, scopeKey, type TenantScope } from '@/lib/rag/tenant/scope';
import type { ScopeAccessFilter } from '@/lib/rag/tenant/access-filter';
import { voiceKeywordFallback, type VoiceChunk } from '@/lib/rag/voice/keyword-fallback';
import { voiceKeywordFallback as referenceFallback } from '../helpers/voice-keyword-fallback-reference.ts';

// quick 261128-woi (F2, F3): the one-statement keyword fallback (migration 1016) returns what the pre-1016 table reads returned, on the
// same fixture database, for every scope, access filter and query shape below: same candidates, same order, same caps. Neutral nouns
// only, plus the words the fallback's own heuristics key on.

const SERVICE_KEY = 'fixture-service-role-key-placeholder';
const USER_A = '00000000-0000-4000-8000-0000000000a1';
const USER_B = '00000000-0000-4000-8000-0000000000b1';
const ORG_O = '00000000-0000-4000-8000-0000000000c1';
const GROUP_X = '00000000-0000-4000-8000-00000000c1a1';

interface Owner {
  userId: string | null;
  organizationId: string | null;
}

interface DocSpec {
  owner: Owner;
  status?: string;
  isCurrent?: boolean;
  groups?: string[];
  chunks: Array<{ content: string; metadata: Record<string, unknown>; status?: string; isCurrent?: boolean }>;
}

const QUERIES = [
  'show me the logo',
  'who is the creator of zorbel',
  'zorbel quarry plans',
  'quarry',
  'cardiologo quarry',
  'zor_el',
  'founder notes',
  'logo),id.eq.x',
  'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen',
  'nothing matches here',
];

const ACCESS: Array<[string, ScopeAccessFilter]> = [
  ['off', { mode: 'off' }],
  ['admin all', { mode: 'admin_all' }],
  ['all only', { mode: 'keys', keys: ['all'], setHash: 'h1' }],
  ['all and group x', { mode: 'keys', keys: ['all', `g:${GROUP_X}`], setHash: 'h2' }],
];

function image(name: string, context: string): Record<string, unknown> {
  return { name, image_context: context, image_url: `https://example.invalid/${crypto.randomUUID()}.png` };
}

function corpus(owners: Owner[]): DocSpec[] {
  const docs: DocSpec[] = [];
  for (const owner of owners) {
    docs.push(
      {
        owner,
        chunks: [
          { content: 'zorbel quarry plans for the north yard', metadata: { name: 'Zorbel quarry plans', image_context: 'quarry map' } },
          { content: 'the creator of zorbel', metadata: image('Creator portrait', 'founder of zorbel') },
          { content: 'brand mark', metadata: image('Zorbel logo', 'logo mark of zorbel') },
          { content: 'icon set', metadata: image('Icon set', 'symbol sheet') },
          { content: 'plain text about quarry stone', metadata: { name: 'quarry stone' } },
          { content: 'not ready yet', metadata: { name: 'quarry draft' }, status: 'processing' },
          { content: 'old chunk', metadata: { name: 'quarry old' }, isCurrent: false },
        ],
      },
      { owner, status: 'quarantined', chunks: [{ content: 'hidden quarry', metadata: image('quarry logo hidden', 'logo quarry'), status: 'quarantined' }] },
      { owner, isCurrent: false, chunks: [{ content: 'superseded quarry', metadata: { name: 'quarry superseded' }, isCurrent: false }] },
      { owner, groups: [`g:${GROUP_X}`], chunks: [{ content: 'restricted quarry notes', metadata: image('quarry restricted logo', 'restricted logo') }] },
      { owner, chunks: [{ content: 'founder notes on zorbel', metadata: { name: 'notes' } }] },
    );
    // Enough plain hits that the 20 / 100 / 50 caps apply.
    for (let i = 0; i < 12; i += 1) {
      docs.push({
        owner,
        chunks: Array.from({ length: 6 }, (_, j) => ({ content: `quarry log ${i}-${j}`, metadata: image(`quarry logo ${i}-${j}`, `logo quarry ${i}`) })),
      });
    }
  }
  return docs;
}

async function insertCorpus(db: PGlite, mode: DeploymentMode, docs: DocSpec[]): Promise<void> {
  for (const doc of docs) {
    const id = crypto.randomUUID();
    const status = doc.status ?? 'ready';
    const isCurrent = doc.isCurrent ?? true;
    const groups = doc.groups ?? ['all'];
    if (mode === 'multi-tenant') {
      await db.query(
        `INSERT INTO documents (id, filename, content, metadata, user_id, organization_id, lineage_id, source_key, status, is_current, version, access_groups)
         VALUES ($1, $2, 'placeholder', '{}'::jsonb, $3, $4, $1, $5, $6, $7, 1, $8::text[])`,
        [id, `doc-${id}.md`, doc.owner.userId, doc.owner.organizationId, `legacy:${id}`, status, isCurrent, groups],
      );
    } else {
      await db.query(
        `INSERT INTO documents (id, filename, content, metadata, lineage_id, source_key, status, is_current, version, access_groups)
         VALUES ($1, $2, 'placeholder', '{}'::jsonb, $1, $3, $4, $5, 1, $6::text[])`,
        [id, `doc-${id}.md`, `legacy:${id}`, status, isCurrent, groups],
      );
    }
    for (const [index, chunk] of doc.chunks.entries()) {
      await db.query(
        `INSERT INTO document_chunks (id, document_id, content, metadata, chunk_index) VALUES ($1, $2, $3, $4::jsonb, $5)`,
        [crypto.randomUUID(), id, chunk.content, JSON.stringify(chunk.metadata), index],
      );
    }
    // Chunk state follows the spec, not the insert defaults or a trigger's copy of the document.
    await db.query('UPDATE document_chunks SET access_groups = $2::text[] WHERE document_id = $1', [id, groups]);
    for (const [index, chunk] of doc.chunks.entries()) {
      await db.query('UPDATE document_chunks SET status = $3, is_current = $4 WHERE document_id = $1 AND chunk_index = $2', [
        id,
        index,
        chunk.status ?? 'ready',
        chunk.isCurrent ?? true,
      ]);
    }
  }
}

interface ModeSetup {
  mode: DeploymentMode;
  owners: Owner[];
  scopes: Array<[string, TenantScope]>;
}

const MODES: ModeSetup[] = [
  {
    mode: 'multi-tenant',
    owners: [
      { userId: USER_A, organizationId: null },
      { userId: USER_B, organizationId: null },
      { userId: USER_A, organizationId: ORG_O },
    ],
    scopes: [
      ['personal A', mintScope('personal', USER_A, null)],
      ['personal B', mintScope('personal', USER_B, null)],
      ['org O', mintScope('org', USER_A, ORG_O)],
    ],
  },
  { mode: 'single-tenant', owners: [{ userId: null, organizationId: null }], scopes: [['single', mintScope('single', null, null)]] },
];

function existingFor(found: VoiceChunk[]): VoiceChunk[] {
  // One vector-search row that the keyword reads also return, so the boost-in-place branch is compared too.
  const first = found[0];
  return first ? [{ id: first.id, document_id: first.document_id, content: first.content, similarity: 0.4, metadata: first.metadata ?? null }] : [];
}

for (const setup of MODES) {
  describe(`voice keyword fallback: one statement equals the table reads (${setup.mode})`, () => {
    let db: PGlite;
    let edge: FakeEdge;
    let admin: SupabaseClient;

    before(async () => {
      ({ db } = await createEmptyFixtureDatabase({ deploymentMode: setup.mode }));
      if (setup.mode === 'multi-tenant') {
        for (const [index, userId] of [USER_A, USER_B].entries()) {
          await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, `parity-${index}@example.invalid`]);
        }
        await db.query("INSERT INTO organizations (id, name, slug, owner_id) VALUES ($1, 'Parity org', 'parity-org', $2) ON CONFLICT DO NOTHING", [ORG_O, USER_A]);
      }
      await insertCorpus(db, setup.mode, corpus(setup.owners));
      edge = await startFakeEdge({ db });
      admin = createClient(edge.url, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    });

    after(async () => {
      await edge?.close();
      await db?.close();
    });

    test('the function and the trigram indexes exist, service_role only', async () => {
      const fns = await db.query<{ proname: string; anon: boolean; authenticated: boolean; service: boolean }>(
        `SELECT p.proname, has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
                has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated,
                has_function_privilege('service_role', p.oid, 'EXECUTE') AS service
         FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('rag_voice_keyword_candidates', 'rag_voice_keyword_deadline')
         ORDER BY p.proname`,
      );
      assert.deepEqual(
        fns.rows.map((row) => ({ ...row })),
        [
          { proname: 'rag_voice_keyword_candidates', anon: false, authenticated: false, service: true },
          { proname: 'rag_voice_keyword_deadline', anon: false, authenticated: false, service: true },
        ],
      );
      const indexes = await db.query<{ indexname: string }>(
        "SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'document_chunks' AND indexname LIKE 'idx_document_chunks_meta_%_trgm' ORDER BY indexname",
      );
      assert.deepEqual(
        indexes.rows.map((row) => row.indexname),
        ['idx_document_chunks_meta_image_context_trgm', 'idx_document_chunks_meta_name_trgm'],
      );
    });

    for (const [scopeName, scope] of setup.scopes) {
      for (const [accessName, access] of ACCESS) {
        test(`${scopeName}, access ${accessName}: same chunks, order and scores for every query`, async () => {
          const signal = new AbortController().signal;
          let nonEmpty = 0;
          let capped = 0;
          for (const query of QUERIES) {
            const plain = await referenceFallback({ query, scope, admin, signal, existing: [], access });
            for (const existing of [[], existingFor(plain)]) {
              const reference = await referenceFallback({ query, scope, admin, signal, existing, access });
              const current = await voiceKeywordFallback({ query, scope, admin, signal, existing, access, timeoutMs: 3000 });
              assert.deepEqual(current, reference, `query "${query}" with ${existing.length} existing row(s)`);
            }
            if (plain.length > 0) nonEmpty += 1;
            if (plain.length >= 20) capped += 1;
          }
          assert.ok(nonEmpty >= 5, 'most queries find keyword candidates');
          assert.ok(capped >= 1, 'at least one query reaches a read cap');
        });
      }
    }

    test('the restricted, quarantined, superseded and not-ready chunks never come back', async () => {
      const [, scope] = setup.scopes[0]!;
      const found = await voiceKeywordFallback({
        query: 'quarry',
        scope,
        admin,
        signal: new AbortController().signal,
        existing: [],
        access: { mode: 'keys', keys: ['all'], setHash: 'h' },
      });
      const names = found.map((chunk) => String(chunk.metadata?.name ?? ''));
      for (const hidden of ['quarry logo hidden', 'quarry superseded', 'quarry restricted logo', 'quarry draft', 'quarry old']) {
        assert.ok(!names.includes(hidden), `${hidden} is not returned`);
      }
      assert.ok(found.length > 0);
    });

    test('while access enforcement is on, a call without keys raises access_scope_required and empty keys raise access_keys_empty', async () => {
      const [, scope] = setup.scopes[0]!;
      const tenantKey = scopeKey(scope);
      const call = async (enforced: boolean, args: string): Promise<string> => {
        await db.exec('BEGIN');
        try {
          await db.query('UPDATE public.rag_access_group_settings SET enforced = $1', [enforced]);
          await db.exec('SET LOCAL ROLE service_role');
          await db.query(`SELECT * FROM public.rag_voice_keyword_candidates($1, ${args}, p_phrase_pattern => '%logo%')`, [tenantKey]);
          return 'accepted';
        } catch (error) {
          return error instanceof Error ? error.message : String(error);
        } finally {
          await db.exec('ROLLBACK');
        }
      };
      assert.match(await call(true, 'p_access_keys => NULL'), /access_scope_required/);
      assert.equal(await call(false, 'p_access_keys => NULL'), 'accepted');
      assert.equal(await call(true, "p_access_keys => ARRAY['all'], p_access_all => true"), 'accepted');
      assert.equal(await call(true, "p_access_keys => ARRAY['all']"), 'accepted');
      assert.match(await call(true, "p_access_keys => '{}'::text[]"), /access_keys_empty/);
      assert.match(await call(true, "p_access_keys => ARRAY[NULL::text]"), /access_keys_empty/);
    });

    test('one round trip per turn', async () => {
      const [, scope] = setup.scopes[0]!;
      const before = edge.calls.length;
      await voiceKeywordFallback({ query: 'show me the logo', scope, admin, signal: new AbortController().signal, existing: [], access: { mode: 'off' } });
      assert.deepEqual(
        edge.calls.slice(before).map((call) => call.path),
        ['/rest/v1/rpc/rag_voice_keyword_candidates'],
      );
    });

    test('the statement stops at the stage deadline', async () => {
      const [, scope] = setup.scopes[0]!;
      await assert.rejects(
        voiceKeywordFallback({ query: 'show me the logo', scope, admin, signal: new AbortController().signal, existing: [], access: { mode: 'off' }, timeoutMs: 0 }),
        /keyword candidates failed/,
      );
      await assert.rejects(
        db.query("SELECT count(*) FROM public.document_chunks c WHERE public.rag_voice_keyword_deadline(now() - interval '1 second', c.id)"),
        (error: unknown) => (error as { code?: string }).code === '57014',
      );
    });

    test('the deadline guard is a filter on the chunk scan, so a scan without a match still checks it', async () => {
      const tenantFilter = setup.mode === 'multi-tenant' ? "c.tenant_key = 'u:" + USER_A + "' AND " : '';
      const plan = await db.query<{ 'QUERY PLAN': unknown }>(
        `EXPLAIN (FORMAT JSON) SELECT c.id FROM public.document_chunks c JOIN public.documents d ON d.id = c.document_id
         WHERE ${tenantFilter}c.is_current = true AND c.status = 'ready' AND d.is_current = true AND d.status = 'ready'
           AND public.rag_voice_keyword_deadline(clock_timestamp() + interval '1 minute', c.id)
           AND ((c.metadata ->> 'name') ILIKE ANY (ARRAY['%nomatchzz%']) OR (c.metadata ->> 'image_context') ILIKE ANY (ARRAY['%nomatchzz%']))
         ORDER BY c.id LIMIT 50`,
      );
      const nodes: Array<Record<string, unknown>> = [];
      const walk = (node: Record<string, unknown>) => {
        nodes.push(node);
        for (const child of (node.Plans as Array<Record<string, unknown>> | undefined) ?? []) walk(child);
      };
      walk((plan.rows[0]!['QUERY PLAN'] as Array<{ Plan: Record<string, unknown> }>)[0]!.Plan);
      const chunkScans = nodes.filter((node) => node['Relation Name'] === 'document_chunks' || node['Alias'] === 'c');
      assert.ok(chunkScans.some((node) => String(node.Filter ?? '').includes('rag_voice_keyword_deadline')), JSON.stringify(chunkScans.map((n) => [n['Node Type'], n.Filter])));
    });

    test('with the trigram indexes the ILIKE patterns use an index scan', async () => {
      await db.exec('SET enable_seqscan = off');
      try {
        const plan = await db.query<{ 'QUERY PLAN': string }>(
          "EXPLAIN SELECT c.id FROM public.document_chunks c WHERE (c.metadata ->> 'name') ILIKE ANY (ARRAY['%quarry%', '%zorbel%']) OR (c.metadata ->> 'image_context') ILIKE ANY (ARRAY['%quarry%'])",
        );
        const text = plan.rows.map((row) => row['QUERY PLAN']).join('\n');
        assert.match(text, /idx_document_chunks_meta_name_trgm/);
        assert.match(text, /idx_document_chunks_meta_image_context_trgm/);
      } finally {
        await db.exec('RESET enable_seqscan');
      }
    });
  });
}
