import type { ReferenceRuleSetInput } from './rules';

export type ReferenceRuleValidation = { ok: true; levels: string[] } | { ok: false; findings: Array<{ path: string; code: string }> };

export function validateReferenceRuleSet(_input: unknown): ReferenceRuleValidation {
  return undefined as never;
}
export async function checkReferenceRuleSet(_input: unknown, _options: { signal?: AbortSignal } = {}): Promise<ReferenceRuleValidation> {
  return undefined as never;
}
export type { ReferenceRuleSetInput };
