import { NextRequest } from 'next/server';
import type { PGlite } from '@electric-sql/pglite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyMigrations } from '../../eval/harness/migrations.mts';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { createPgliteAdmin } from '../helpers/pglite-admin';

/**
 * .planning/debug/documents-chunk-count.md: GET /api/documents counted chunks with one HEAD count request per document, all at once.
 * On a workspace with about a thousand documents the database pool runs out, PostgREST answers those HEAD requests with an error
 * status and no body (a HEAD response never has one), and postgrest-js turns that into `{ message: '' }`: the document shows 0 chunks
 * and status unknown. The fake below answers like that once more than POOL count requests are in flight.
 */

const USER_A = '00000000-0000-4000-8000-0000000000a1';
const USER_B = '00000000-0000-4000-8000-0000000000b1';
const ORG_X = '00000000-0000-4000-8000-0000000000c1';
const POOL = 8;
const DOCS = 60;
const CHUNKS_PER_DOC = 3;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

type Row = Record<string, any>;

interface Env {
  db: PGlite;
  admin: Row;
  mode: DeploymentMode;
  session: { id: string } | null;
  stats: { countRequests: number; failedCounts: number };
}

let env: Env | null = null;

/** Wraps the document_chunks builder so a HEAD count beyond the pool fails the way PostgREST does: error status, empty body. */
function saturating(base: ReturnType<typeof createPgliteAdmin>, stats: Env['stats']): Row {
  let inFlight = 0;
  const wrap = (builder: Row): Row =>
    new Proxy(builder, {
      get(target, prop, receiver) {
        if (prop === 'then') {
          return (ok: (value: unknown) => unknown, bad?: (reason: unknown) => unknown) => {
            stats.countRequests += 1;
            inFlight += 1;
            const run = async () => {
              try {
                if (inFlight > POOL) {
                  stats.failedCounts += 1;
                  return { data: null, error: { message: '' }, count: null, status: 503, statusText: 'Service Unavailable' };
                }
                await new Promise((resolve) => setTimeout(resolve, 2));
                return await target;
              } finally {
                inFlight -= 1;
              }
            };
            return run().then(ok, bad);
          };
        }
        const value = Reflect.get(target, prop, receiver);
        if (typeof value !== 'function') return value;
        return (...args: unknown[]) => {
          const next = value.apply(target, args);
          return next === target ? wrap(target) : next;
        };
      },
    });
  return {
    ...base,
    rpc: base.rpc.bind(base),
    from: (table: string) => (table === 'document_chunks' ? wrap(base.from(table)) : base.from(table)),
  };
}

async function open(mode: DeploymentMode): Promise<Env> {
  const { db } = await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false });
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2), ($3, $4)', [USER_A, 'a@example.invalid', USER_B, 'b@example.invalid']);
  if (mode === 'multi-tenant') {
    await db.query('INSERT INTO organizations (id, name, slug, owner_id, is_personal) VALUES ($1, $2, $3, $4, false)', [ORG_X, 'Org X', 'org-x', USER_A]);
    await db.query("INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, 'member')", [ORG_X, USER_A]);
  }
  await applyMigrations(db, mode);
  const stats = { countRequests: 0, failedCounts: 0 };
  env = { db, admin: saturating(createPgliteAdmin(db), stats), mode, session: { id: USER_A }, stats };
  return env;
}

async function seed(e: Env, options: { org: string | null; user: string; base: number; docs: number; chunks: number }): Promise<string[]> {
  const ids: string[] = [];
  const multi = e.mode === 'multi-tenant';
  for (let d = 0; d < options.docs; d += 1) {
    const docId = id(options.base + d);
    ids.push(docId);
    await e.db.query(
      `INSERT INTO documents (id, filename, content, metadata, user_id, organization_id, created_at, lineage_id, version, is_current, status, source, source_key)
       VALUES ($1, $2, 'neutral body text', '{}'::jsonb, $3, $4, $5, $1, 1, true, 'ready', 'config_upload', $6)`,
      [docId, `file-${options.base + d}.pdf`, options.user, options.org, new Date(Date.UTC(2025, 1, 1, 0, d)).toISOString(), `key:${docId}`],
    );
    for (let c = 0; c < options.chunks; c += 1) {
      await e.db.query(
        `INSERT INTO document_chunks (id, document_id, content, metadata, organization_id, is_current, status${multi ? ', chunk_index' : ''})
         VALUES ($1, $2, 'neutral chunk text', '{}'::jsonb, $3, true, 'ready'${multi ? ', $4' : ''})`,
        multi ? [id(500000 + (options.base + d) * 10 + c), docId, options.org, c] : [id(500000 + (options.base + d) * 10 + c), docId, options.org],
      );
    }
    // A superseded chunk and a processing chunk are never counted.
    await e.db.query(
      `INSERT INTO document_chunks (id, document_id, content, metadata, organization_id, is_current, status${multi ? ', chunk_index' : ''})
       VALUES ($1, $2, 'neutral stale text', '{}'::jsonb, $3, false, 'ready'${multi ? ', 90' : ''}), ($4, $2, 'neutral pending text', '{}'::jsonb, $3, true, 'processing'${multi ? ', 91' : ''})`,
      [id(800000 + (options.base + d) * 10), docId, options.org, id(800000 + (options.base + d) * 10 + 1)],
    );
  }
  return ids;
}

async function loadList() {
  const current = env as Env;
  vi.resetModules();
  vi.doMock('@/lib/deployment-mode', () => ({
    getDeploymentMode: () => current.mode,
    isMultiTenant: () => current.mode === 'multi-tenant',
    isSingleTenant: () => current.mode === 'single-tenant',
  }));
  vi.doMock('@/lib/supabase/server', () => ({
    createClient: async () => ({ auth: { getUser: async () => ({ data: { user: current.session }, error: null }) } }),
  }));
  vi.doMock('@/lib/auth/organization-handler', () => ({
    verifyUserOrganizationAccess: async (userId: string, organizationId: string) => {
      const result = await current.db.query('SELECT 1 FROM organization_members WHERE organization_id = $1 AND user_id = $2', [organizationId, userId]);
      return { hasAccess: result.rows.length > 0 };
    },
  }));
  vi.doMock('@/lib/supabase', () => ({ getSupabaseAdmin: () => current.admin, supabaseAdmin: current.admin }));
  const { setRagDepsForTests } = await import('@/lib/rag/deps');
  setRagDepsForTests({ adminClient: () => current.admin as never });
  return import('@/app/api/documents/route');
}

async function listBody(path: string): Promise<Row[]> {
  const list = await loadList();
  const response = await list.GET(new NextRequest(`http://localhost${path}`));
  expect(response.status).toBe(200);
  return ((await response.json()) as { documents: Row[] }).documents;
}

function countErrors(spy: ReturnType<typeof vi.spyOn>): number {
  return spy.mock.calls.filter((call: unknown[]) => String(call[0]).startsWith('Error counting chunks')).length;
}

describe('GET /api/documents chunk counts on a large workspace', () => {
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.resetModules();
    vi.doUnmock('@/lib/supabase');
    vi.doUnmock('@/lib/supabase/server');
    vi.doUnmock('@/lib/deployment-mode');
    vi.doUnmock('@/lib/auth/organization-handler');
    if (env) await env.db.close().catch(() => undefined);
    env = null;
  });

  for (const mode of ['single-tenant', 'multi-tenant'] as const) {
    it(`${mode}: every document gets its current ready chunk count even when per-document count requests would exhaust the pool`, async () => {
      const e = await open(mode);
      const org = mode === 'multi-tenant' ? ORG_X : null;
      const ids = await seed(e, { org, user: USER_A, base: 1000, docs: DOCS, chunks: CHUNKS_PER_DOC });
      const documents = await listBody(org ? `/api/documents?organization_id=${org}` : '/api/documents');

      expect(documents.map((doc) => doc.id).sort()).toEqual([...ids].sort());
      for (const doc of documents) expect(doc).toMatchObject({ chunk_count: CHUNKS_PER_DOC, status: 'ready' });
      expect(countErrors(errorSpy)).toBe(0);
      expect(e.stats.failedCounts).toBe(0);
    }, 120_000);
  }

  it('multi-tenant: counts stay inside the caller tenant and a document with no ready chunk is still processing', async () => {
    const e = await open('multi-tenant');
    const mine = await seed(e, { org: null, user: USER_A, base: 2000, docs: 3, chunks: 2 });
    const empty = await seed(e, { org: null, user: USER_A, base: 2100, docs: 1, chunks: 0 });
    const other = await seed(e, { org: null, user: USER_B, base: 3000, docs: 2, chunks: 5 });
    const documents = await listBody('/api/documents');
    const byId = new Map(documents.map((doc) => [doc.id as string, doc]));

    expect([...byId.keys()].sort()).toEqual([...mine, ...empty].sort());
    for (const docId of mine) expect(byId.get(docId)).toMatchObject({ chunk_count: 2, status: 'ready' });
    expect(byId.get(empty[0])).toMatchObject({ chunk_count: 0, status: 'processing' });
    for (const docId of other) expect(byId.has(docId)).toBe(false);
  }, 120_000);

  it('falls back to bounded per-document counts when the batch function is not installed yet', async () => {
    const e = await open('single-tenant');
    await e.db.query('DROP FUNCTION IF EXISTS public.rag_document_chunk_counts(uuid[])');
    await seed(e, { org: null, user: USER_A, base: 4000, docs: 30, chunks: 2 });
    const documents = await listBody('/api/documents');

    expect(documents).toHaveLength(30);
    for (const doc of documents) expect(doc).toMatchObject({ chunk_count: 2, status: 'ready' });
    expect(e.stats.failedCounts).toBe(0);
    expect(countErrors(errorSpy)).toBe(0);
  }, 120_000);
});
