export const USAGE = '';
export const SWITCH_OFF_LINE = '';

export function parseReferenceRebuildArgs(_argv: string[]): { ok: false; error: string } {
  return { ok: false, error: 'not implemented' };
}

export async function main(_argv: string[] = [], _io?: unknown, _signal?: AbortSignal, _overrides?: unknown): Promise<number> {
  return 1;
}
