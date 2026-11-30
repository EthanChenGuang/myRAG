import { create } from 'zustand';
export type SourceLinkKind = 'pdf' | 'file';
export interface SourceLink { kind: SourceLinkKind }
export interface SourceLinkEntry { link: SourceLink | null; checkedAt: number }
interface SourceLinksState { entries: Record<string, SourceLinkEntry>; stopped: boolean }
type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
export interface SourceLinksDeps { fetch?: FetchLike; now?: () => number; setTimer?: (fn: () => void, ms: number) => unknown }
export const useSourceLinksStore = create<SourceLinksState>()(() => ({ entries: {}, stopped: false }));
export function requestSourceLinks(_ids: readonly string[], _deps: SourceLinksDeps = {}): boolean { return false; }
export function selectOpenable(_state: SourceLinksState, _ids: readonly string[]): Record<string, SourceLink> { return {}; }
