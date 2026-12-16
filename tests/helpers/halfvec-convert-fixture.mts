import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import type { RpcResponse } from '../../src/lib/rag/backend/supabase-rpc';
import type { HalfvecDb } from '../../src/lib/rag/halfvec/admin';

// Phase 12 plan 12-06: the shared PGlite fixture of the conversion tests. Vectors are deterministic synthetic values written by SQL
// before a tenant is enabled (so the 1047 trigger did not copy them); no deployment, site or tenant value of a deployment appears.

export const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const ADMIN = '00000000-0000-4000-8000-0000000050a1';
const OTHER = '00000000-0000-4000-8000-0000000050b2';
const PIECE = 401;

export type Row = Record<string, unknown>;

export interface Tenant {
  key: string;
  userId: string | null;
}

export function tenantsOf(mode: DeploymentMode): { a: Tenant; b: Tenant | null; otherModeKey: string } {
  return mode === 'single-tenant'
    ? { a: { key: 's:default', userId: null }, b: null, otherModeKey: `u:${ADMIN}` }
    : { a: { key: `u:${ADMIN}`, userId: ADMIN }, b: { key: `u:${OTHER}`, userId: OTHER }, otherModeKey: 's:default' };
}

export async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

export async function one(db: PGlite, sql: string, params: unknown[] = []): Promise<Row> {
  const result = await rows(db, sql, params);
  assert.ok(result[0], `no row: ${sql.slice(0, 80)}`);
  return result[0];
}

export async function count(db: PGlite, sql: string, params: unknown[] = []): Promise<number> {
  return Number((await one(db, sql, params)).n);
}

export async function errorOf(db: PGlite, sql: string, params: unknown[] = []): Promise<{ code: string; message: string } | null> {
  try {
    await db.query(sql, params);
    return null;
  } catch (error) {
    const e = error as { code?: string; message?: string };
    return { code: String(e.code ?? ''), message: String(e.message ?? error) };
  }
}

export async function openDb(mode: DeploymentMode): Promise<PGlite> {
  const db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
  for (const [id, email] of [
    [ADMIN, 'halfvec-convert-admin@example.invalid'],
    [OTHER, 'halfvec-convert-other@example.invalid'],
  ]) {
    await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, email]);
  }
  await db.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [ADMIN]);
  // HNSW inserts at m = 64, ef_construction = 200 cost about 140 ms a row in WASM PGlite; the fixture rebuilds the empty copy index
  // under the same name and operator class with small parameters so a 1,203-row sweep runs in seconds. Validity and size reads are unchanged.
  await db.exec(`
    DROP INDEX public.rag_chunk_halfvec_hnsw;
    CREATE INDEX rag_chunk_halfvec_hnsw ON public.rag_chunk_halfvec USING hnsw (embedding public.halfvec_cosine_ops) WITH (m = 4, ef_construction = 10);`);
  return db;
}

let sequence = 0;

/** Writes `n` chunks for the tenant (versions of at most 401 chunks, no vectors), then fills deterministic float4 vectors by SQL. */
export async function seedFloat4(db: PGlite, tenant: Tenant, label: string, n: number): Promise<string[]> {
  const documents: string[] = [];
  for (let start = 0; start < n; start += PIECE) {
    const size = Math.min(PIECE, n - start);
    const sourceKey = `halfvec-convert/${label}-${++sequence}.md`;
    const begun = await one(
      db,
      `SELECT * FROM rag_begin_document_version(
         p_tenant_key => $1, p_user_id => $2::uuid, p_org_id => NULL, p_source => 'config_upload', p_source_key => $3, p_filename => $3,
         p_file_sha256 => $4, p_doc_type => 'general', p_doc_type_origin => 'fallback', p_profile_id => 'general-1', p_profile_version => 1)`,
      [tenant.key, tenant.userId, sourceKey, crypto.createHash('sha256').update(`${sourceKey}:${sequence}`).digest('hex')],
    );
    const documentId = String(begun.document_id);
    const chunks = Array.from({ length: size }, (_, i) => {
      const content = `neutral ${label} sentence number ${start + i} about a plain synthetic subject`;
      return { chunk_index: i, content, lexical_text: content, chunk_kind: 'text', embedding_text_version: 2, metadata: {} };
    });
    await rows(
      db,
      'SELECT * FROM rag_write_chunks(p_document_id => $1, p_tenant_key => $2, p_chunks => $3::jsonb, p_embeddings => NULL, p_final => true, p_total => $4::int)',
      [documentId, tenant.key, JSON.stringify(chunks), size],
    );
    documents.push(documentId);
  }
  const salt = ++sequence;
  await db.query(
    `UPDATE public.document_chunks c
        SET embedding = (SELECT ('[' || string_agg(round(sin(g * 0.37 + c.chunk_index * 1.31 + $2)::numeric, 5)::text, ',' ORDER BY g) || ']')
                           FROM generate_series(1, 1536) g)::public.vector
      WHERE c.document_id = ANY($1::uuid[])`,
    [documents, salt],
  );
  return documents;
}

/** Service-role RPC access over the in-process database (the pglite-supabase.mts form). */
export function rpcClient(db: PGlite): HalfvecDb {
  return {
    rpc(fn, args) {
      const keys = Object.keys(args);
      const sql = `SELECT * FROM ${fn}(${keys.map((key, index) => `${key} => $${index + 1}`).join(', ')})`;
      return db
        .query<Row>(sql, keys.map((key) => args[key]))
        .then((result): RpcResponse => ({ data: result.rows as unknown[], error: null }))
        .catch((error: unknown): RpcResponse => {
          const code = (error as { code?: unknown } | null)?.code;
          return { data: null, error: { code: typeof code === 'string' ? code : 'P0001', message: error instanceof Error ? error.message : String(error) } };
        });
    },
  };
}

/** G12-FIX-1 for one tenant: missing, orphans and mismatches against the cast, counted by the test itself. */
export async function invariant(db: PGlite, tenantKey: string): Promise<{ float4: number; copies: number; missing: number; orphans: number; mismatches: number }> {
  const r = await one(
    db,
    `SELECT
       (SELECT count(*) FROM public.document_chunks c WHERE c.tenant_key = $1 AND c.embedding IS NOT NULL)::int AS float4,
       (SELECT count(*) FROM public.rag_chunk_halfvec h WHERE h.tenant_key = $1)::int AS copies,
       (SELECT count(*) FROM public.document_chunks c WHERE c.tenant_key = $1 AND c.embedding IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM public.rag_chunk_halfvec h WHERE h.chunk_id = c.id))::int AS missing,
       (SELECT count(*) FROM public.rag_chunk_halfvec h JOIN public.document_chunks c ON c.id = h.chunk_id
          WHERE h.tenant_key = $1 AND (c.embedding IS NULL OR c.tenant_key <> $1))::int AS orphans,
       (SELECT count(*) FROM public.rag_chunk_halfvec h JOIN public.document_chunks c ON c.id = h.chunk_id
          WHERE h.tenant_key = $1 AND c.embedding IS NOT NULL AND h.embedding::text <> (c.embedding::public.halfvec(1536))::text)::int AS mismatches`,
    [tenantKey],
  );
  return { float4: Number(r.float4), copies: Number(r.copies), missing: Number(r.missing), orphans: Number(r.orphans), mismatches: Number(r.mismatches) };
}

export async function stateOf(db: PGlite, tenantKey: string): Promise<Row | null> {
  return (await rows(db, 'SELECT * FROM public.rag_halfvec_state WHERE tenant_key = $1', [tenantKey]))[0] ?? null;
}

export async function resetHalfvec(db: PGlite): Promise<void> {
  await db.exec('DELETE FROM public.rag_halfvec_state; DELETE FROM public.rag_chunk_halfvec;');
}
