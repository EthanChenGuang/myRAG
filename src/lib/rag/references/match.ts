import type { ReferenceRuleSetInput } from './rules';

export async function matchReferences(
  _rules: ReferenceRuleSetInput,
  _inputs: readonly string[],
  _options: { lane?: 'ingest' | 'query'; signal?: AbortSignal; deadlineMs?: number } = {},
): Promise<any> {
  return undefined;
}
