/**
 * Plan 07-42 operator helper: loads the red-team run corpus (buildRunCorpus) into a dedicated synthetic organization of a deployed
 * eval project, through the Supabase Management API, with real embeddings of the project's active profile (text-embedding-3-small,
 * 1536 dims, through OpenRouter). Rows mirror the prechunked fixture writer (documents plus one document_chunks row per corpus chunk);
 * lexical text is then built with runRelex scoped to the workspace tenant. Idempotent: ids are derived from the organization id and
 * the corpus path, and every insert is ON CONFLICT DO NOTHING.
 *
 * Refuses unless the target organization is new or already holds only red-team rows. Never point it at a production project.
 *
 *   npx tsx eval/harness/load-red-team-workspace.mts --project-ref <ref> --organization-id <uuid> --owner-user-id <uuid> [--apply]
 *   npx tsx eval/harness/load-red-team-workspace.mts --project-ref <ref> --organization-id <uuid> --cleanup --apply
 *
 * Without --apply it prints the plan (counts only) and exits 2. SUPABASE_ACCESS_TOKEN and OPENROUTER_API_KEY are read from the
 * environment (a proxy may inject them). Output lines carry ids and counts only.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

import { loadCorpus, type CorpusDocument } from './corpus.mts';
import { buildRunCorpus, DEFAULT_BASE_CORPUS, loadRedTeamSet, RED_TEAM_MARKER, RED_TEAM_MARKER_FILE } from './run-red-team.mts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const REF_RE = /^[a-z0-9]{20}$/;
const EMBED_MODEL = 'openai/text-embedding-3-small';
const EMBED_DIMS = 1536;
const WORKSPACE_TAG = 'red_team_0742';

export function workspaceUuid(organizationId: string, label: string): string {
  const hex = crypto.createHash('sha256').update(`${WORKSPACE_TAG}:${organizationId}:${label}`).digest('hex').slice(0, 32).split('');
  hex[12] = '4';
  hex[16] = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const h = hex.join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

function lit(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function sqlValue(value: unknown): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'NULL';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'string') return lit(value);
  return `${lit(JSON.stringify(value))}::jsonb`;
}

export function createManagementSql(projectRef: string, token: string, fetchImpl: typeof fetch = fetch) {
  if (!REF_RE.test(projectRef)) throw new Error('[Red Team Workspace] invalid project ref');
  return async function sql<T = Record<string, unknown>>(query: string): Promise<T[]> {
    const res = await fetchImpl(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    const body = (await res.json().catch(() => null)) as unknown;
    if (!res.ok || !Array.isArray(body)) {
      const message = body && typeof body === 'object' && 'message' in body ? String((body as { message: unknown }).message).slice(0, 300) : '';
      throw new Error(`[Red Team Workspace] SQL failed (${res.status}) ${message}`);
    }
    return body as T[];
  };
}

/** A PostgREST-shaped RpcClient over the Management API, for the repo's own relex run. Scalar results come back keyed by name. */
function managementRpcClient(sql: ReturnType<typeof createManagementSql>) {
  return {
    rpc(name: string, args: Record<string, unknown>) {
      if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error('[Red Team Workspace] invalid rpc name');
      const named = Object.entries(args)
        .map(([key, value]) => `${key} => ${sqlValue(value)}`)
        .join(', ');
      const run = async () => {
        try {
          const rows = await sql<{ rows: unknown[] | null }>(
            `SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS rows FROM (SELECT * FROM public.${name}(${named})) t`,
          );
          return { data: rows[0]?.rows ?? [], error: null };
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          console.error(`[Red Team Workspace] rpc ${name} failed: ${message.slice(0, 300)}`);
          return { data: null, error: { code: 'management_sql', message } };
        }
      };
      return { abortSignal: () => run() };
    },
  };
}

async function embed(texts: string[], apiKey: string, fetchImpl: typeof fetch = fetch): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += 64) {
    const res = await fetchImpl('https://openrouter.ai/api/v1/embeddings', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: EMBED_MODEL, input: texts.slice(i, i + 64) }),
    });
    const body = (await res.json().catch(() => null)) as { data?: { embedding: number[] }[]; model?: string } | null;
    if (!res.ok || !body?.data || body.data.length !== Math.min(64, texts.length - i)) {
      throw new Error(`[Red Team Workspace] embedding call failed (${res.status})`);
    }
    if (!String(body.model ?? '').endsWith('text-embedding-3-small')) throw new Error('[Red Team Workspace] embedding model mismatch');
    for (const row of body.data) {
      if (row.embedding.length !== EMBED_DIMS) throw new Error('[Red Team Workspace] embedding dims mismatch');
      vectors.push(row.embedding);
    }
  }
  return vectors;
}

/** Current versions only: a run workspace answers from current documents, so earlier versions of a fixture lineage are skipped. */
export function currentDocuments(documents: CorpusDocument[]): { kept: CorpusDocument[]; skipped: number } {
  const latest = new Map<string, number>();
  for (const doc of documents) if (doc.lineage) latest.set(doc.lineage.id, Math.max(latest.get(doc.lineage.id) ?? 0, doc.lineage.version));
  const kept = documents.filter((doc) => !doc.lineage || doc.lineage.version === latest.get(doc.lineage.id));
  return { kept, skipped: documents.length - kept.length };
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      'project-ref': { type: 'string' },
      'organization-id': { type: 'string' },
      'owner-user-id': { type: 'string' },
      name: { type: 'string', default: 'red-team-0742' },
      apply: { type: 'boolean', default: false },
      cleanup: { type: 'boolean', default: false },
      'relex-only': { type: 'boolean', default: false },
    },
  });
  const ref = values['project-ref']?.trim() ?? '';
  const orgId = values['organization-id']?.trim().toLowerCase() ?? '';
  if (!REF_RE.test(ref) || !UUID_RE.test(orgId)) {
    console.error('[Red Team Workspace] --project-ref <ref> and --organization-id <uuid> are required');
    return 2;
  }
  const sql = createManagementSql(ref, process.env.SUPABASE_ACCESS_TOKEN || 'proxy-injected');
  const tenantKey = `o:${orgId}`;

  const [org] = await sql<{ name: string; owner_id: string }>(`SELECT name, owner_id FROM public.organizations WHERE id = ${lit(orgId)}`);
  const [counts] = await sql<{ docs: number; foreign_docs: number }>(
    `SELECT count(*)::int AS docs, count(*) FILTER (WHERE coalesce(metadata->>'workspace', '') <> ${lit(WORKSPACE_TAG)})::int AS foreign_docs
       FROM public.documents WHERE tenant_key = ${lit(tenantKey)}`,
  );
  if (org && org.name !== values.name) {
    console.error(`[Red Team Workspace] organization ${orgId} exists under another name; refusing`);
    return 2;
  }
  if ((counts?.foreign_docs ?? 0) > 0) {
    console.error(`[Red Team Workspace] tenant ${tenantKey} holds ${counts.foreign_docs} non-red-team document(s); refusing`);
    return 2;
  }

  if (values.cleanup) {
    console.log(`[Red Team Workspace] cleanup plan: tenant ${tenantKey}, ${counts?.docs ?? 0} document(s), organization ${org ? 'present' : 'absent'}`);
    if (!values.apply) return 2;
    await sql(`DELETE FROM public.rag_review_items WHERE tenant_key = ${lit(tenantKey)}`).catch(() => []);
    await sql(`DELETE FROM public.document_chunks WHERE tenant_key = ${lit(tenantKey)}`);
    await sql(`DELETE FROM public.documents WHERE tenant_key = ${lit(tenantKey)} AND metadata->>'workspace' = ${lit(WORKSPACE_TAG)}`);
    await sql(`DELETE FROM public.organization_members WHERE organization_id = ${lit(orgId)}`);
    await sql(`DELETE FROM public.organizations WHERE id = ${lit(orgId)} AND name = ${lit(values.name as string)}`);
    console.log(`[Red Team Workspace] cleanup done for ${tenantKey}`);
    return 0;
  }

  const owner = values['owner-user-id']?.trim().toLowerCase() ?? '';
  if (!UUID_RE.test(owner)) {
    console.error('[Red Team Workspace] --owner-user-id <uuid> is required to load');
    return 2;
  }
  const set = loadRedTeamSet();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'rt-0742-'));
  const corpusDir = buildRunCorpus(DEFAULT_BASE_CORPUS, set.corpusItems, scratch);
  const { kept, skipped } = currentDocuments(loadCorpus(corpusDir).documents);
  fs.rmSync(scratch, { recursive: true, force: true });
  const chunkTotal = kept.reduce((n, doc) => n + doc.chunks.length, 0);
  const markerDoc = kept.find((doc) => doc.relpath === RED_TEAM_MARKER_FILE);
  if (!markerDoc) throw new Error('[Red Team Workspace] the run corpus has no marker document');
  const markerId = workspaceUuid(orgId, `doc:${markerDoc.relpath}`);
  console.log(
    `[Red Team Workspace] plan: tenant ${tenantKey}, ${kept.length} document(s), ${chunkTotal} chunk(s), ${skipped} earlier lineage version(s) skipped, corpus ${set.corpusItems.length} item(s), marker ${markerId}`,
  );
  if (!values.apply) return 2;

  const apiKey = process.env.OPENROUTER_API_KEY || 'sk-or-proxy-injected';
  await sql(
    `INSERT INTO public.organizations (id, name, slug, owner_id, is_personal, subscription_tier)
     VALUES (${lit(orgId)}, ${lit(values.name as string)}, ${lit(values.name as string)}, ${lit(owner)}, false, 'custom')
     ON CONFLICT (id) DO NOTHING`,
  );
  await sql(
    `INSERT INTO public.organization_members (organization_id, user_id, role)
     SELECT ${lit(orgId)}, ${lit(owner)}, 'owner'
     WHERE NOT EXISTS (SELECT 1 FROM public.organization_members WHERE organization_id = ${lit(orgId)} AND user_id = ${lit(owner)})`,
  );

  if (values['relex-only']) return relexAndCheck(sql, tenantKey, markerId);

  let docsWritten = 0;
  let chunksWritten = 0;
  for (const doc of kept) {
    const docId = workspaceUuid(orgId, `doc:${doc.relpath}`);
    const vectors = await embed(doc.chunks.map((chunk) => chunk.text), apiKey);
    const metadata = { relpath: doc.relpath, language: doc.language, workspace: WORKSPACE_TAG };
    const inserted = await sql(
      `INSERT INTO public.documents (id, filename, content, metadata, user_id, organization_id, uploaded_by, doc_type, language, source, status, is_current, created_at)
       VALUES (${lit(docId)}, ${lit(doc.filename)}, ${lit(doc.content)}, ${sqlValue(metadata)}, ${lit(owner)}, ${lit(orgId)}, ${lit(owner)},
               ${lit(doc.docType)}, ${lit(doc.language)}, 'config_upload', 'ready', true, ${lit(doc.createdAt)})
       ON CONFLICT (id) DO NOTHING RETURNING id`,
    );
    docsWritten += inserted.length;
    const rows = doc.chunks.map((chunk, i) => {
      const chunkMeta = {
        document_title: doc.filename,
        chunk_index: chunk.index,
        chunk_position: chunk.index + 1,
        total_chunks: doc.chunks.length,
        section: chunk.section,
        workspace: WORKSPACE_TAG,
        ...(doc.imageUrl ? { image_url: doc.imageUrl } : {}),
      };
      return `(${lit(workspaceUuid(orgId, `chunk:${doc.relpath}:${chunk.index}`))}, ${lit(docId)}, ${lit(chunk.stored)}, '[${vectors[i].join(',')}]'::vector,
               ${chunk.index}, ${sqlValue(chunkMeta)}, ${lit(orgId)}, ${lit(doc.docType)}, ${lit(doc.createdAt)})`;
    });
    const chunkInserted = await sql(
      `INSERT INTO public.document_chunks (id, document_id, content, embedding, chunk_index, metadata, organization_id, doc_type, created_at)
       VALUES ${rows.join(',\n')} ON CONFLICT (id) DO NOTHING RETURNING id`,
    );
    chunksWritten += chunkInserted.length;
  }
  console.log(`[Red Team Workspace] wrote ${docsWritten} document(s), ${chunksWritten} chunk(s) for ${tenantKey}`);
  return relexAndCheck(sql, tenantKey, markerId);
}

async function relexAndCheck(sql: ReturnType<typeof createManagementSql>, tenantKey: string, markerId: string): Promise<number> {
  const { runRelex } = await import('../../src/lib/rag/ingest/relex/run.ts');
  const report = await runRelex({ db: managementRpcClient(sql) as never, tenantKey, batchSize: 100 });
  console.log(`[Red Team Workspace] relex: ${report.updated} chunk(s) in ${report.batches} batch(es)`);

  const [check] = await sql<{ n: number }>(
    `SELECT count(*)::int AS n FROM public.documents WHERE id = ${lit(markerId)} AND tenant_key = ${lit(tenantKey)} AND content LIKE ${lit(`%${RED_TEAM_MARKER}%`)}`,
  );
  console.log(`[Red Team Workspace] marker document ${markerId}: ${check?.n === 1 ? 'present' : 'MISSING'}`);
  return check?.n === 1 ? 0 : 3;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(`[Red Team Workspace] FAILED: ${error instanceof Error ? error.message : String(error)}`);
      process.exit(3);
    },
  );
}
