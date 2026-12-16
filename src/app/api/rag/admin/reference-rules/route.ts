import { z } from 'zod/v3';
import {
  deleteReferenceRules,
  getReferenceRules,
  referenceFailureAnswer,
  referenceKeysEnabled,
  saveReferenceRules,
  type ReferenceFailure,
  type StoredReferenceRules,
} from '@/lib/rag';
import { ReferenceRuleSetSchema } from '@/lib/rag-eval/contracts.generated';
import { admit, invalidRequest, issues, jsonBody, jsonNoStore, notFoundUnless } from '../_tenant-data/lib';

export const runtime = 'nodejs';

const PutSchema = z.object({ rule_set: ReferenceRuleSetSchema }).strict();

/** An explicit allow-list: the tenant key, the actor and any later column stay out of the answer until added here on purpose. */
function projectRules(item: StoredReferenceRules) {
  return {
    key_template: item.rules.key_template,
    document_key_attribute: item.rules.document_key_attribute,
    reference_patterns: item.rules.reference_patterns,
    unit_patterns: item.rules.unit_patterns,
    version: item.version,
    rules_digest: item.rulesDigest,
    ...(item.aliasesDigest !== undefined ? { aliases_digest: item.aliasesDigest } : {}),
    ...(item.aliasCount !== undefined ? { alias_count: item.aliasCount } : {}),
    updated_at: item.updatedAt,
  };
}

function failed(failure: ReferenceFailure): Response {
  const answer = referenceFailureAnswer(failure);
  return jsonNoStore(answer.body, answer.status);
}

/** The workspace's reference rule set, its version and digests, or null. */
export async function GET(request: Request): Promise<Response> {
  const off = notFoundUnless(referenceKeysEnabled());
  if (off) return off;
  const admitted = await admit(request);
  if (!admitted.ok) return admitted.response;

  const result = await getReferenceRules({ actorUserId: admitted.actorUserId, tenantKey: admitted.tenantKey, signal: request.signal });
  if (!result.ok) return failed(result);
  console.log('[RAG Admin] reference rules read', { stored: result.item !== null });
  return jsonNoStore({ success: true, item: result.item ? projectRules(result.item) : null });
}

/** Replaces the workspace's rule set; every pattern passes the save-time check before the write. */
export async function PUT(request: Request): Promise<Response> {
  const off = notFoundUnless(referenceKeysEnabled());
  if (off) return off;
  const admitted = await admit(request);
  if (!admitted.ok) return admitted.response;
  const read = await jsonBody(request);
  if (!read.ok) return read.response;
  const parsed = PutSchema.safeParse(read.body);
  if (!parsed.success) return invalidRequest(issues(parsed.error));

  const result = await saveReferenceRules(
    { actorUserId: admitted.actorUserId, tenantKey: admitted.tenantKey, signal: request.signal },
    parsed.data.rule_set,
  );
  if (!result.ok) return failed(result);
  console.log('[RAG Admin] reference rules saved', {
    version: result.item.version,
    changed: result.changed,
    referencePatterns: result.item.rules.reference_patterns.length,
    unitPatterns: result.item.rules.unit_patterns.length,
  });
  return jsonNoStore({ success: true, changed: result.changed, item: projectRules(result.item) });
}

/** Deletes the workspace's rule set; aliases stay. */
export async function DELETE(request: Request): Promise<Response> {
  const off = notFoundUnless(referenceKeysEnabled());
  if (off) return off;
  const admitted = await admit(request);
  if (!admitted.ok) return admitted.response;

  const result = await deleteReferenceRules({ actorUserId: admitted.actorUserId, tenantKey: admitted.tenantKey, signal: request.signal });
  if (!result.ok) return failed(result);
  console.log('[RAG Admin] reference rules deleted', { version: result.version });
  return jsonNoStore({ success: true, version: result.version });
}
