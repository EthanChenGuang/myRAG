import { z } from 'zod/v3';
import { IDENTIFIER_PATTERN_LIMITS, referenceFailureAnswer, referenceKeysEnabled, testReferenceRules } from '@/lib/rag';
import { ReferenceRuleSetSchema } from '@/lib/rag-eval/contracts.generated';
import { admit, invalidRequest, issues, jsonBody, jsonNoStore, notFoundUnless } from '../../_tenant-data/lib';

export const runtime = 'nodejs';

const BodySchema = z.object({ sample: z.string().max(IDENTIFIER_PATTERN_LIMITS.maxSampleLength), rule_set: ReferenceRuleSetSchema.optional() }).strict();

/**
 * Runs a sample against a draft rule set (checked like a saved one) or the stored one. The sample and the patterns are never stored or
 * logged; offsets are UTF-16 offsets into the sample as sent, and unit lines are zero-based line indexes.
 */
export async function POST(request: Request): Promise<Response> {
  const off = notFoundUnless(referenceKeysEnabled());
  if (off) return off;
  const admitted = await admit(request);
  if (!admitted.ok) return admitted.response;
  const read = await jsonBody(request);
  if (!read.ok) return read.response;
  const parsed = BodySchema.safeParse(read.body);
  if (!parsed.success) return invalidRequest(issues(parsed.error));

  const tested = await testReferenceRules(
    { actorUserId: admitted.actorUserId, tenantKey: admitted.tenantKey, signal: request.signal },
    parsed.data.sample,
    parsed.data.rule_set ?? null,
  );
  if (!tested.ok) {
    const answer = referenceFailureAnswer(tested);
    return jsonNoStore(answer.body, answer.status);
  }
  const result = tested.result;
  console.log('[RAG Admin] reference rules tested', { references: result.references.length, units: result.units.length, draft: result.draft });
  return jsonNoStore({
    success: true,
    references: result.references.map((reference) => ({
      start: reference.start,
      end: reference.end,
      doc: reference.doc,
      unit_path: reference.unitPath,
      key: reference.key,
      pattern_index: reference.patternIndex,
    })),
    units: result.units.map((unit) => ({ line: unit.line, level: unit.level, marker: unit.marker })),
    truncated: result.truncated,
  });
}
