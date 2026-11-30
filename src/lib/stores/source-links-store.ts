import { create } from 'zustand';
import { SOURCE_LINKS_ENABLED } from '@/lib/source-links/flag';
import { isDocumentId } from '@/lib/source-links/href';

export type SourceLinkKind = 'pdf' | 'file';

export interface SourceLink {
  kind: SourceLinkKind;
}

/** What the availability route said about one document; `link: null` means no link is shown. Never a permission. */
export interface SourceLinkEntry {
  link: SourceLink | null;
  checkedAt: number;
}

export interface SourceLinksState {
  entries: Record<string, SourceLinkEntry>;
  /** Set after a 401 or 404: nothing more is asked in this page session. */
  stopped: boolean;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface SourceLinksDeps {
  fetch?: FetchLike;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
}

export const SOURCE_LINKS_ENDPOINT = '/api/documents/source-links';
export const SOURCE_LINKS_BATCH_WINDOW_MS = 50;
export const SOURCE_LINKS_MAX_IDS_PER_REQUEST = 100;
export const SOURCE_LINKS_FRESH_MS = 5 * 60_000;
export const SOURCE_LINKS_FAILURE_PAUSE_MS = 60_000;

const LINKS: Record<SourceLinkKind, SourceLink> = { pdf: Object.freeze({ kind: 'pdf' }), file: Object.freeze({ kind: 'file' }) };

export const useSourceLinksStore = create<SourceLinksState>()(() => ({ entries: {}, stopped: false }));

// Page-session state: cleared on reload, never persisted.
const pending = new Set<string>();
const inFlight = new Set<string>();
const pausedUntil = new Map<string, number>();
let timerScheduled = false;
let activeDeps: Required<SourceLinksDeps> | null = null;

function resolveDeps(deps: SourceLinksDeps): Required<SourceLinksDeps> {
  return {
    fetch: deps.fetch ?? ((url, init) => fetch(url, init)),
    now: deps.now ?? (() => Date.now()),
    setTimer: deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms)),
  };
}

function own<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}

function parseLinks(body: unknown): Record<string, SourceLinkKind> | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const links = (body as { links?: unknown }).links;
  if (!links || typeof links !== 'object' || Array.isArray(links)) return null;
  const out: Record<string, SourceLinkKind> = {};
  for (const [id, value] of Object.entries(links as Record<string, unknown>)) {
    const kind = value && typeof value === 'object' ? (value as { kind?: unknown }).kind : undefined;
    if (kind !== 'pdf' && kind !== 'file') return null;
    if (isDocumentId(id)) out[id.toLowerCase()] = kind;
  }
  return out;
}

function record(ids: readonly string[], kinds: Record<string, SourceLinkKind>, now: number) {
  useSourceLinksStore.setState((state) => {
    let entries = state.entries;
    for (const id of ids) {
      const kind = own(kinds, id);
      const link = kind ? LINKS[kind] : null;
      const current = own(entries, id);
      if (current && current.link === link && current.checkedAt === now) continue;
      if (entries === state.entries) entries = { ...state.entries };
      entries[id] = { link, checkedAt: now };
    }
    return entries === state.entries ? state : { entries };
  });
}

function stop() {
  pending.clear();
  if (!useSourceLinksStore.getState().stopped) useSourceLinksStore.setState({ stopped: true });
}

async function send(ids: string[], deps: Required<SourceLinksDeps>): Promise<void> {
  for (const id of ids) inFlight.add(id);
  const pause = () => {
    const until = deps.now() + SOURCE_LINKS_FAILURE_PAUSE_MS;
    for (const id of ids) pausedUntil.set(id, until);
  };
  try {
    const response = await deps.fetch(SOURCE_LINKS_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ documentIds: ids }),
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (response.status === 401 || response.status === 404) {
      stop();
      return;
    }
    if (!response.ok) {
      pause();
      return;
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      pause();
      return;
    }
    const kinds = parseLinks(body);
    if (!kinds) {
      pause();
      return;
    }
    record(ids, kinds, deps.now());
  } catch {
    pause();
  } finally {
    for (const id of ids) inFlight.delete(id);
  }
}

function flush() {
  timerScheduled = false;
  const deps = activeDeps;
  if (!deps || useSourceLinksStore.getState().stopped) {
    pending.clear();
    return;
  }
  const ids = Array.from(pending);
  pending.clear();
  for (let i = 0; i < ids.length; i += SOURCE_LINKS_MAX_IDS_PER_REQUEST) {
    void send(ids.slice(i, i + SOURCE_LINKS_MAX_IDS_PER_REQUEST), deps);
  }
}

function needsRequest(id: string, now: number, entries: Record<string, SourceLinkEntry>): boolean {
  if (pending.has(id) || inFlight.has(id)) return false;
  const paused = pausedUntil.get(id);
  if (paused !== undefined) {
    if (now < paused) return false;
    pausedUntil.delete(id);
  }
  const entry = own(entries, id);
  return !entry || now - entry.checkedAt >= SOURCE_LINKS_FRESH_MS;
}

/**
 * Queues document ids for one batched availability request. Returns false, and asks nothing, while the switch is off
 * or after a 401 or 404 in this page session. Never throws.
 */
export function requestSourceLinks(ids: readonly string[], deps: SourceLinksDeps = {}): boolean {
  if (!SOURCE_LINKS_ENABLED) return false;
  const state = useSourceLinksStore.getState();
  if (state.stopped) return false;
  const resolved = resolveDeps(deps);
  activeDeps = resolved;
  if (!Array.isArray(ids)) return true;
  const now = resolved.now();
  for (const raw of ids) {
    if (!isDocumentId(raw)) continue;
    const id = raw.toLowerCase();
    if (needsRequest(id, now, state.entries)) pending.add(id);
  }
  if (pending.size > 0 && !timerScheduled) {
    timerScheduled = true;
    resolved.setTimer(flush, SOURCE_LINKS_BATCH_WINDOW_MS);
  }
  return true;
}

/** The openable entries among the ids, keyed by lower-case id. */
export function selectOpenable(state: SourceLinksState, ids: readonly string[]): Record<string, SourceLink> {
  const out: Record<string, SourceLink> = {};
  for (const raw of ids) {
    if (!isDocumentId(raw)) continue;
    const id = raw.toLowerCase();
    const link = own(state.entries, id)?.link;
    if (link) out[id] = link;
  }
  return out;
}
