import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAuth } from '@/components/providers/auth-provider';
import { SOURCE_LINKS_ENABLED } from '@/lib/source-links/flag';
import { isDocumentId } from '@/lib/source-links/href';
import { requestSourceLinks, selectOpenable, useSourceLinksStore, type SourceLink } from '@/lib/stores/source-links-store';

export type OpenableSourceLinks = Readonly<Record<string, SourceLink>>;

const EMPTY: OpenableSourceLinks = Object.freeze({});

function validIds(ids: readonly unknown[]): string[] {
  if (!Array.isArray(ids)) return [];
  const set = new Set<string>();
  for (const id of ids) if (isDocumentId(id)) set.add(id.toLowerCase());
  return Array.from(set).sort();
}

/** The ids the hook asks about: none while disabled or nobody is signed in, else the valid ids once each, sorted. */
export function sourceLinkIdsToRequest(input: { enabled: boolean; signedIn: boolean; ids: readonly unknown[] }): string[] {
  if (!input.enabled || !input.signedIn) return [];
  return validIds(input.ids);
}

/** Equal for two arrays that hold the same ids, so a re-render with a new array asks nothing again. */
export function sourceLinkRequestKey(ids: readonly unknown[]): string {
  return validIds(ids).join(',');
}

function useSourceLinksOff(): OpenableSourceLinks {
  return EMPTY;
}

function useSourceLinksOn(documentIds: readonly unknown[]): OpenableSourceLinks {
  const { user } = useAuth();
  const signedIn = Boolean(user);
  const key = sourceLinkIdsToRequest({ enabled: true, signedIn, ids: documentIds }).join(',');
  useEffect(() => {
    if (!key) return;
    requestSourceLinks(key.split(','));
  }, [key]);
  const openable = useSourceLinksStore(useShallow((state) => (key ? selectOpenable(state, key.split(',')) : EMPTY)));
  return Object.keys(openable).length > 0 ? openable : EMPTY;
}

const useSourceLinksImpl = SOURCE_LINKS_ENABLED ? useSourceLinksOn : useSourceLinksOff;

/** The documents among the ids that the reader can open now (display only; the open route checks every click). */
export function useSourceLinks(documentIds: readonly unknown[]): OpenableSourceLinks {
  return useSourceLinksImpl(documentIds);
}
