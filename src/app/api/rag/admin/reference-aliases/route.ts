import { z } from 'zod/v3';
import {
  deleteReferenceAlias,
  importReferenceAliases,
  listReferenceAliases,
  referenceFailureAnswer,
  referenceKeysEnabled,
  type ReferenceFailure,
} from '@/lib/rag';
import { ReferenceAliasSchema } from '@/lib/rag-eval/contracts.generated';
import { admit, invalidRequest, issues, jsonBody, jsonNoStore, notFoundUnless } from '../_tenant-data/lib';

export const runtime = 'nodejs';

const AliasText = z.string().min(1).max(200);
const PageSchema = z
  .object({
    after_alias: AliasText.optional(),
    after_document_key: AliasText.optional(),
    limit: z.coerce.number().int().min(1).max(1000).default(500),
  })
  .refine((page) => (page.after_alias === undefined) === (page.after_document_key === undefined), {
    message: 'after_alias and after_document_key go together',
    path: ['after_alias'],
  });
const ImportSchema = z.object({ aliases: z.array(ReferenceAliasSchema).min(1).max(1000), dry_run: z.boolean().optional() }).strict();
const DeleteSchema = z.object({ alias: AliasText, document_key: AliasText.optional() }).strict();

function failed(failure: ReferenceFailure): Response {
  const answer = referenceFailureAnswer(failure);
  return jsonNoStore(answer.body, answer.status);
}

function present(value: string | null): string | undefined {
  return value === null ? undefined : value;
}

/** One keyset page of the workspace's aliases; `next` is the cursor of the following page, or null. */
export async function GET(request: Request): Promise<Response> {
  const off = notFoundUnless(referenceKeysEnabled());
  if (off) return off;
  const admitted = await admit(request);
  if (!admitted.ok) return admitted.response;
  const params = new URL(request.url).searchParams;
  const parsed = PageSchema.safeParse({
    after_alias: present(params.get('after_alias')),
    after_document_key: present(params.get('after_document_key')),
    limit: present(params.get('limit')),
  });
  if (!parsed.success) return invalidRequest(issues(parsed.error));

  const after =
    parsed.data.after_alias !== undefined && parsed.data.after_document_key !== undefined
      ? { afterAlias: parsed.data.after_alias, afterDocumentKey: parsed.data.after_document_key }
      : null;
  const result = await listReferenceAliases(
    { actorUserId: admitted.actorUserId, tenantKey: admitted.tenantKey, signal: request.signal },
    { after, limit: parsed.data.limit },
  );
  if (!result.ok) return failed(result);
  console.log('[RAG Admin] reference aliases listed', { count: result.items.length, more: result.next !== null });
  return jsonNoStore({
    success: true,
    items: result.items.map((item) => ({ alias: item.alias, document_key: item.documentKey })),
    next: result.next ? { after_alias: result.next.afterAlias, after_document_key: result.next.afterDocumentKey } : null,
  });
}

/** Imports aliases (normalized before the call); `dry_run` reports the counts and writes nothing. */
export async function POST(request: Request): Promise<Response> {
  const off = notFoundUnless(referenceKeysEnabled());
  if (off) return off;
  const admitted = await admit(request);
  if (!admitted.ok) return admitted.response;
  const read = await jsonBody(request);
  if (!read.ok) return read.response;
  const parsed = ImportSchema.safeParse(read.body);
  if (!parsed.success) return invalidRequest(issues(parsed.error));

  const dryRun = parsed.data.dry_run === true;
  const result = await importReferenceAliases(
    { actorUserId: admitted.actorUserId, tenantKey: admitted.tenantKey, signal: request.signal },
    parsed.data.aliases,
    { dryRun },
  );
  if (!result.ok) return failed(result);
  const counts = result.counts;
  console.log('[RAG Admin] reference aliases imported', { dryRun, received: counts.received, inserted: counts.inserted, ambiguous: counts.ambiguous });
  return jsonNoStore({
    success: true,
    dry_run: dryRun,
    counts: {
      received: counts.received,
      inserted: counts.inserted,
      existing: counts.existing,
      ambiguous: counts.ambiguous,
      stored_before: counts.storedBefore,
      stored_after: counts.storedAfter,
    },
  });
}

/** Deletes one alias pair, or every pair of the alias when no document key is given. */
export async function DELETE(request: Request): Promise<Response> {
  const off = notFoundUnless(referenceKeysEnabled());
  if (off) return off;
  const admitted = await admit(request);
  if (!admitted.ok) return admitted.response;
  const read = await jsonBody(request);
  if (!read.ok) return read.response;
  const parsed = DeleteSchema.safeParse(read.body);
  if (!parsed.success) return invalidRequest(issues(parsed.error));

  const result = await deleteReferenceAlias(
    { actorUserId: admitted.actorUserId, tenantKey: admitted.tenantKey, signal: request.signal },
    parsed.data.alias,
    parsed.data.document_key ?? null,
  );
  if (!result.ok) return failed(result);
  console.log('[RAG Admin] reference aliases deleted', { deleted: result.deleted });
  return jsonNoStore({ success: true, deleted: result.deleted });
}
