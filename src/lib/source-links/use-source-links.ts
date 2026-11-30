import type { SourceLink } from '@/lib/stores/source-links-store';
export function sourceLinkIdsToRequest(_input: { enabled: boolean; signedIn: boolean; ids: readonly unknown[] }): string[] { return []; }
export function sourceLinkRequestKey(_ids: readonly unknown[]): string { return ''; }
const EMPTY: Readonly<Record<string, SourceLink>> = {};
export function useSourceLinks(_documentIds: readonly unknown[]): Readonly<Record<string, SourceLink>> { return { ...EMPTY }; }
