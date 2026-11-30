import { NextRequest } from 'next/server';
import type { PGlite } from '@electric-sql/pglite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyMigrations } from '../../eval/harness/migrations.mts';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { createPgliteAdmin } from '../helpers/pglite-admin';

/**
 * .planning/debug/documents-list-pagination.md: GET /api/documents read `documents` with no range, and PostgREST caps every response
 * at `max_rows` (Supabase default 1000) with a normal 200, so a workspace with more rows than that silently lost documents. The fake
 * below caps each `documents` response at MAX_ROWS the way PostgREST does: the first MAX_ROWS rows of the ordered result.
 */

const USER_A = '00000000-0000-4000-8000-0000000000a1';
const USER_B = '00000000-0000-4000-8000-0000000000b1';
const ORG_X = '00000000-0000-4000-8000-0000000000c1';
const ORG_Y = '00000000-0000-4000-8000-0000000000c2';
const MAX_ROWS = 25;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

type Row = Record<string, any>;

interface Env {
  db: PGlite;
  admin: Row;
  mode: DeploymentMode;
  session: { id: string } | null;
  stats: { documentReads: number; failRead: number | null };
}

let env: Env | null = null;

function capped(base: ReturnType<typeof createPgliteAdmin>, stats: Env['stats']): Row {
  const wrap = (builder: Row): Row =>
    new Proxy(builder, {
      get(target, prop, receiver) {
        if (prop === 'then') {
          return (ok: (value: unknown) => unknown, bad?: (reason: unknown) => unknown) => {
            stats.documentReads += 1;
            const read = stats.documentReads;
            const run = async () => {
              if (stats.failRead === read) return { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } };
              const result = (await target) as { data: Row[] | null; error: unknown };
              return Array.isArray(result.data) ? { ...result, data: result.data.slice(0, MAX_ROWS) } : result;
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
    from: (table: string) => (table === 'documents' ? wrap(base.from(table)) : base.from(table)),
  };
}

async function open(mode: DeploymentMode): Promise<Env> {
  const { db } = await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false });
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2), ($3, $4)', [USER_A, 'a@example.invalid', USER_B, 'b@example.invalid']);
  if (mode === 'multi-tenant') {
    await db.query(
      'INSERT INTO organizations (id, name, slug, owner_id, is_personal) VALUES ($1, $2, $3, $4, false), ($5, $6, $7, $8, false)',
      [ORG_X, 'Org X', 'org-x', USER_A, ORG_Y, 'Org Y', 'org-y', USER_B],
    );
    await db.query("INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, 'member'), ($3, $4, 'member')", [
      ORG_X,
      USER_A,
      ORG_Y,
      USER_B,
    ]);
  }
  await applyMigrations(db, mode);
  const stats = { documentReads: 0, failRead: null };
  env = { db, admin: capped(createPgliteAdmin(db), stats), mode, session: { id: USER_A }, stats };
  return env;
}

interface DocRow {
  id: string;
  lineage: string;
  user: string;
  org: string | null;
  version: number;
  current: boolean;
  status: string;
  minute: number;
}

async function insert(e: Env, doc: DocRow): Promise<void> {
  const metadata = doc.status === 'quarantined' ? '{"quarantine":{"rule_ids":["neutral-rule"]}}' : '{}';
  await e.db.query(
    `INSERT INTO documents (id, filename, content, metadata, user_id, organization_id, created_at, lineage_id, version, is_current, status, source, source_key)
     VALUES ($1, $2, 'neutral body text', $3::jsonb, $4, $5, $6, $7, $8, $9, $10, 'config_upload', $11)`,
    [doc.id, `file-${doc.id.slice(-6)}.pdf`, metadata, doc.user, doc.org, new Date(Date.UTC(2025, 1, 1, 0, doc.minute)).toISOString(), doc.lineage, doc.version, doc.current, doc.status, `key:${doc.lineage}`],
  );
  if (doc.status === 'ready' && doc.current) {
    const multi = e.mode === 'multi-tenant';
    await e.db.query(
      `INSERT INTO document_chunks (id, document_id, content, metadata, organization_id, is_current, status${multi ? ', chunk_index' : ''})
       VALUES ($1, $2, 'neutral chunk text', '{}'::jsonb, $3, true, 'ready'${multi ? ', 0' : ''})`,
      [id(700000 + Number(doc.id.slice(-6))), doc.id, doc.org],
    );
  }
}

/** `count` current ready documents, one lineage each. */
async function seedCurrent(e: Env, options: { org: string | null; user: string; base: number; count: number }): Promise<string[]> {
  const ids: string[] = [];
  for (let n = 0; n < options.count; n += 1) {
    const docId = id(options.base + n);
    ids.push(docId);
    await insert(e, { id: docId, lineage: docId, user: options.user, org: options.org, version: 1, current: true, status: 'ready', minute: n });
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

async function list(path: string): Promise<Response> {
  const route = await loadList();
  return route.GET(new NextRequest(`http://localhost${path}`));
}

async function listBody(path: string): Promise<Row[]> {
  const response = await list(path);
  expect(response.status).toBe(200);
  return ((await response.json()) as { documents: Row[] }).documents;
}

describe('GET /api/documents on a workspace with more documents than PostgREST max_rows', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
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
    it(`${mode}: lists every visible document, current and first uploads, past max_rows`, async () => {
      const e = await open(mode);
      const org = mode === 'multi-tenant' ? ORG_X : null;
      const current = await seedCurrent(e, { org, user: USER_A, base: 1000, count: MAX_ROWS * 2 + 7 });
      const processing: string[] = [];
      for (let n = 0; n < MAX_ROWS + 3; n += 1) {
        const docId = id(5000 + n);
        processing.push(docId);
        await insert(e, { id: docId, lineage: docId, user: USER_A, org, version: 1, current: false, status: 'processing', minute: 200 + n });
      }

      const documents = await listBody(org ? `/api/documents?organization_id=${org}` : '/api/documents');
      const ids = documents.map((doc) => doc.id as string);

      expect(new Set(ids).size).toBe(ids.length);
      expect([...ids].sort()).toEqual([...current, ...processing].sort());
      for (let n = 1; n < documents.length; n += 1) {
        expect(new Date(documents[n - 1].created_at).getTime()).toBeGreaterThanOrEqual(new Date(documents[n].created_at).getTime());
      }
    }, 120_000);
  }

  it('multi-tenant: paging stays inside the caller tenant', async () => {
    const e = await open('multi-tenant');
    const personal = await seedCurrent(e, { org: null, user: USER_A, base: 1000, count: MAX_ROWS + 4 });
    const team = await seedCurrent(e, { org: ORG_X, user: USER_A, base: 2000, count: MAX_ROWS + 6 });
    const otherPersonal = await seedCurrent(e, { org: null, user: USER_B, base: 3000, count: MAX_ROWS + 2 });
    const otherTeam = await seedCurrent(e, { org: ORG_Y, user: USER_B, base: 4000, count: MAX_ROWS + 1 });

    const personalIds = (await listBody('/api/documents')).map((doc) => doc.id as string);
    expect([...personalIds].sort()).toEqual([...personal].sort());

    const teamIds = (await listBody(`/api/documents?organization_id=${ORG_X}`)).map((doc) => doc.id as string);
    expect([...teamIds].sort()).toEqual([...team].sort());

    for (const foreign of [...otherPersonal, ...otherTeam]) {
      expect(personalIds).not.toContain(foreign);
      expect(teamIds).not.toContain(foreign);
    }
    expect((await list(`/api/documents?organization_id=${ORG_Y}`)).status).toBe(403);
  }, 120_000);

  it('single-tenant: a lineage keeps its newest visible version when its versions are read on different pages', async () => {
    const e = await open('single-tenant');
    const filler = await seedCurrent(e, { org: null, user: USER_A, base: 1000, count: MAX_ROWS * 2 });
    // The current version sorts on the first page of the current read; the newer quarantined version (the caller's upload) comes
    // from the other read (non-current rows).
    const lineage = id(2);
    await insert(e, { id: id(2), lineage, user: USER_A, org: null, version: 1, current: true, status: 'ready', minute: 500 });
    await insert(e, { id: id(999999), lineage, user: USER_A, org: null, version: 2, current: false, status: 'quarantined', minute: 501 });
    // A newer quarantined version uploaded by someone else stays hidden from a non-admin caller.
    const hidden = id(4);
    await insert(e, { id: id(4), lineage: hidden, user: USER_A, org: null, version: 1, current: true, status: 'ready', minute: 502 });
    await insert(e, { id: id(999998), lineage: hidden, user: USER_B, org: null, version: 2, current: false, status: 'quarantined', minute: 503 });

    const documents = await listBody('/api/documents');
    const byId = new Map(documents.map((doc) => [doc.id as string, doc]));

    expect([...byId.keys()].sort()).toEqual([...filler, id(999999), id(4)].sort());
    expect(byId.get(id(999999))).toMatchObject({ status: 'quarantined', chunk_count: 0, quarantine: { rule_ids: ['neutral-rule'] } });
    expect(byId.get(id(4))).toMatchObject({ status: 'ready', chunk_count: 1 });
  }, 120_000);

  it('a failed later page fails the request instead of returning part of the list', async () => {
    const e = await open('single-tenant');
    await seedCurrent(e, { org: null, user: USER_A, base: 1000, count: MAX_ROWS * 3 });
    e.stats.failRead = 3;

    const response = await list('/api/documents');
    expect(response.status).toBe(500);
    expect((await response.json()) as Row).not.toHaveProperty('documents');
  }, 120_000);
});
