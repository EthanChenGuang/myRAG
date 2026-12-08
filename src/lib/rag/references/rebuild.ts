export const NO_RULES_STAMP = '';
export const DEFAULT_REFERENCE_REBUILD_BATCH_SIZE = 50;
export const MAX_REFERENCE_REBUILD_BATCH_SIZE = 500;

export async function planReferenceRebuild(_input: unknown): Promise<never> {
  throw new Error('not implemented');
}

export async function runReferenceRebuild(_input: unknown): Promise<number> {
  return 1;
}
