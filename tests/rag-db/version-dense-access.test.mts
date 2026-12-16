import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  ACCESS_IDS,
  createAccessGroupsDatabase,
  setDocumentAccess,
  type AccessGroupsDatabase,
  type AccessGroupsSeed,
} from '../../eval/harness/access-groups.mts';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import type { DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// Plan 09-34 (D-26, D-27, G34-4, T-09-272): the query-time dense scoring of superseded versions reads only the rows SQL returned for
// the caller's access keys. One access-groups database per deployment mode (the harness of the canary matrix, which is not edited) holds
// a two-version lineage restricted to group-a beside an open two-version lineage. Scopes come from resolveAccessScope with the eval
// identity, never minted. A recording document embedder shows what was embedded. Invented neutral nouns, one marker word per version.

type TenantScope = import('@/lib/rag/tenant/scope').TenantScope;
type RetrievalResult = import('@/lib/rag').RetrievalResult;

const BASE_ENV: Record<string, string> = {
  RAG_PIPELINE: 'v2',
  RAG_LEXICAL_SEARCH: 'true',
  RAG_RERANKER: 'none',
  RAG_REFUSAL_THRESHOLD: 'false',
  RAG_QUERY_LAYER: 'false',
  RAG_SEMANTIC_CACHE: 'off',
  RAG_DOC_ACCESS_GROUPS: 'on',
  RAG_SUPPORTED_LANGUAGES: 'zh,en,it',
  RAG_PRIMARY_LANGUAGE: 'en',
  RAG_VERSION_SCOPE: 'true',
  RAG_AS_OF_FILTER: 'true',
  RAG_VERSION_SCOPE_DENSE: 'query_time',
};
const BALANCED = { maxResults: 25, fallbackToLowerThreshold: true, ragMode: 'balanced' as const };
const LEGACY_PROFILE = 'openai-3-small-1536';
const QUESTION = 'The plorvane quota holds how many quillets per round?';
const AS_OF_DATE = '2026-02-15';

/** Marker words: one per version; the restricted two must never reach the outsider. */
const MARKERS = { restrictedOld: 'braskolm', restrictedNew: 'trevikand', openOld: 'wemblorn', openNew: 'folquiset' } as const;
const text = (count: string, marker: string) => `The plorvane quota holds ${count} quillets per round, noted as ${marker}.`;

interface Lineage {
  oldDoc: string;
  newDoc: string;
  oldChunk: string;
  newChunk: string;
}

function vec(value: string): string {
  return `[${embedText(value).join(',')}]`;
}

let sharedEdge: FakeEdge | null = null;
const savedEnv: Record<string, string | undefined> = {};

after(async () => {
  for (const [name, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  await sharedEdge?.close();
});

for (const mode of ['multi-tenant', 'single-tenant'] as DeploymentMode[]) {
  describe(`query-time dense scoring and access groups (${mode})`, () => {
    let fixture: AccessGroupsDatabase;
    let db: PGlite;
    let seed: AccessGroupsSeed;
    let edge: FakeEdge;
    let client: SupabaseClient;
    let rag: typeof import('@/lib/rag');
    let scopeModule: typeof import('@/lib/rag/tenant/scope');
    let accessModule: typeof import('@/lib/rag/tenant/access');
    let startupModule: typeof import('@/lib/rag/tenant/access-startup');
    let configModule: typeof import('@/lib/rag/config');
    let registryModule: typeof import('@/lib/rag/backend/registry');
    let languageModule: typeof import('@/lib/rag/lang/settings');
    let depsModule: typeof import('@/lib/rag/deps');
    let restricted: Lineage;
    let open: Lineage;
    const embedded: string[] = [];
    const multi = mode === 'multi-tenant';

    function resetModules(): void {
      configModule.resetRagConfigForTests();
      registryModule.resetRetrievalBackendForTests();
      languageModule.resetLanguageSettingsForTests();
    }

    async function seedLineage(oldText: string, newText: string): Promise<Lineage> {
      const lineage = crypto.randomUUID();
      const ids: Lineage = { oldDoc: crypto.randomUUID(), newDoc: crypto.randomUUID(), oldChunk: crypto.randomUUID(), newChunk: crypto.randomUUID() };
      const versions = [
        { doc: ids.newDoc, chunk: ids.newChunk, text: newText, version: 2, current: true, supersededBy: null, from: '2026-04-01', to: null },
        { doc: ids.oldDoc, chunk: ids.oldChunk, text: oldText, version: 1, current: false, supersededBy: ids.newDoc, from: '2026-01-01', to: '2026-03-31' },
      ];
      for (const v of versions) {
        await db.query(
          `INSERT INTO documents (id, filename, content, metadata, user_id, language, lineage_id, version, is_current, status, superseded_by,
             content_hash, effective_from, effective_to${multi ? ', organization_id' : ''})
           VALUES ($1, $2, $3, '{}'::jsonb, $4, 'en', $5, $6, $7, 'ready', $8, $9, $10::date, $11::date${multi ? ', $12' : ''})`,
          [
            v.doc,
            `plorvane-${lineage.slice(0, 8)}-v${v.version}.md`,
            v.text,
            ACCESS_IDS.memberA,
            lineage,
            v.version,
            v.current,
            v.supersededBy,
            crypto.createHash('sha256').update(v.text).digest('hex'),
            v.from,
            v.to,
            ...(multi ? [ACCESS_IDS.org] : []),
          ],
        );
        // D-58: the superseded version keeps no vector.
        await db.query(
          `INSERT INTO document_chunks (id, document_id, content, embedding, lexical_text, tenant_key, is_current, status, chunk_index, provisional${
            multi ? ', organization_id' : ''
          })
           VALUES ($1, $2, $3, $4::vector, $3, $5, $6, 'ready', 0, false${multi ? ', $7' : ''})`,
          [v.chunk, v.doc, v.text, v.current ? vec(v.text) : null, seed.tenantKey, v.current, ...(multi ? [ACCESS_IDS.org] : [])],
        );
      }
      return ids;
    }

    async function scopeFor(userId: string): Promise<TenantScope> {
      const base = multi ? scopeModule.mintScope('org', userId, ACCESS_IDS.org) : scopeModule.mintScope('single', null, null);
      const resolved = await accessModule.resolveAccessScope({ scope: base, identity: { kind: 'eval', userId }, signal: new AbortController().signal });
      assert.ok(resolved.ok, `access scope refused: ${resolved.ok ? '' : resolved.reason}`);
      return resolved.scope;
    }

    async function retrieve(scope: TenantScope, retrievalFilters: Record<string, unknown>): Promise<RetrievalResult> {
      embedded.length = 0;
      return rag.runRetrieval({ scope, query: QUESTION, profile: 'chat', options: BALANCED, signal: new AbortController().signal, retrievalFilters } as never);
    }

    const ids = (result: RetrievalResult) => new Set([...result.candidates, ...result.kept].map((row) => row.chunk_id));
    const searchCounts = (result: RetrievalResult) => result.stages.find((stage) => stage.name === 'search')?.counts ?? {};

    before(async () => {
      fixture = await createAccessGroupsDatabase({ mode });
      db = fixture.db;
      seed = fixture.seed;
      if (sharedEdge === null) {
        sharedEdge = await startFakeEdge({ db, documentFilenameFilter: true });
        for (const name of ['NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE', 'MYRAG_DEPLOYMENT_MODE', ...Object.keys(BASE_ENV), ...Object.keys(fixtureProcessEnv(sharedEdge.url))]) {
          if (!(name in savedEnv)) savedEnv[name] = process.env[name];
        }
      } else {
        sharedEdge.useDatabase(db);
      }
      edge = sharedEdge;
      const processEnv = fixtureProcessEnv(edge.url);
      Object.assign(process.env, processEnv, BASE_ENV);
      process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = mode;
      process.env.MYRAG_DEPLOYMENT_MODE = mode;
      rag = await import('@/lib/rag');
      scopeModule = await import('@/lib/rag/tenant/scope');
      accessModule = await import('@/lib/rag/tenant/access');
      startupModule = await import('@/lib/rag/tenant/access-startup');
      configModule = await import('@/lib/rag/config');
      registryModule = await import('@/lib/rag/backend/registry');
      languageModule = await import('@/lib/rag/lang/settings');
      depsModule = await import('@/lib/rag/deps');
      client = createClient(edge.url, processEnv.SUPABASE_SERVICE_ROLE_KEY as string, { auth: { persistSession: false, autoRefreshToken: false } });
      (await import('@/lib/rag/embeddings/registry')).resetEmbeddingProvidersForTests();
      (await import('@/lib/rag/embeddings/active-profile')).resetActiveProfileForTests();
      depsModule.resetRagDepsForTests();
      // The recording document embedder returns the vectors the fake edge would serve for the same texts.
      depsModule.setRagDepsForTests({
        adminClient: () => client,
        documentEmbedder: async (texts: string[]) => {
          embedded.push(...texts);
          return { vectors: texts.map((value) => embedText(value)), model: null };
        },
      });
      resetModules();
      restricted = await seedLineage(text('four', MARKERS.restrictedOld), text('five', MARKERS.restrictedNew));
      open = await seedLineage(text('six', MARKERS.openOld), text('seven', MARKERS.openNew));
      await setDocumentAccess(db, seed, [restricted.oldDoc, restricted.newDoc], [seed.groupAKey]);
      await db.query(
        `INSERT INTO chunk_embeddings (chunk_id, profile_id, tenant_key, embedding, embedding_model, dims, embedded_at)
         SELECT c.id, $1, c.tenant_key, c.embedding::halfvec, 'fixture', 1536, now() FROM document_chunks c WHERE c.embedding IS NOT NULL
         ON CONFLICT DO NOTHING`,
        [LEGACY_PROFILE],
      );
      process.env.RAG_DOC_ACCESS_GROUPS = 'on';
      resetModules();
      startupModule.resetAccessStartupForTests();
      const verdict = await startupModule.syncAccessEnforcementNow();
      assert.equal(verdict.status, 'ready', `access startup: ${verdict.reasons.join(',')}`);
    });

    after(async () => {
      startupModule?.resetAccessStartupForTests();
      configModule?.resetRagConfigForTests();
      registryModule?.resetRetrievalBackendForTests();
      depsModule?.resetRagDepsForTests();
      await fixture?.close();
    });

    test('the seed: both versions of the restricted lineage carry the group label, chunks included', async () => {
      const labels = await db.query<{ g: string[] }>(
        'SELECT access_groups AS g FROM documents WHERE id = ANY($1::uuid[]) UNION ALL SELECT access_groups FROM document_chunks WHERE document_id = ANY($1::uuid[])',
        [[restricted.oldDoc, restricted.newDoc]],
      );
      assert.equal(labels.rows.length, 4);
      for (const row of labels.rows) assert.deepEqual(row.g, [seed.groupAKey]);
    });

    for (const [label, filters] of [
      ['versions all', { versionScope: 'all' }],
      ['an as-of date', { versionScope: { from: AS_OF_DATE, to: AS_OF_DATE }, asOf: AS_OF_DATE }],
    ] as const) {
      test(`G34-4 outsider, ${label}: no restricted text is embedded, scored or returned; the counts cover open rows only`, async () => {
        const result = await retrieve(await scopeFor(ACCESS_IDS.outsider), filters);
        const found = ids(result);
        for (const id of [restricted.oldChunk, restricted.newChunk]) assert.ok(!found.has(id), `restricted chunk ${id}`);
        const serialized = JSON.stringify({ candidates: result.candidates, kept: result.kept, context: result.context }).toLowerCase();
        for (const marker of [MARKERS.restrictedOld, MARKERS.restrictedNew]) {
          assert.ok(!serialized.includes(marker), `restricted marker ${marker} in the result`);
          assert.ok(!embedded.some((value) => value.includes(marker)), `restricted marker ${marker} was embedded`);
        }
        assert.ok(embedded.some((value) => value.includes(MARKERS.openOld)), 'the open superseded text is embedded (the row is live)');
        assert.ok(found.has(open.oldChunk), 'the open superseded chunk is returned');
        assert.equal(searchCounts(result).version_dense_scored, 1);
      });

      test(`G34-4 member control, ${label}: the restricted superseded chunk is embedded, scored and returned`, async () => {
        const result = await retrieve(await scopeFor(ACCESS_IDS.memberA), filters);
        assert.ok(embedded.some((value) => value.includes(MARKERS.restrictedOld)), 'the restricted superseded text is embedded for the member');
        assert.ok(ids(result).has(restricted.oldChunk), 'the restricted superseded chunk is returned to the member');
        assert.equal(searchCounts(result).version_dense_scored, 2);
      });
    }
  });
}
