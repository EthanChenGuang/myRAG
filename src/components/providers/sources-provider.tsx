'use client';

import React, { createContext, useContext, useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { pickAnswerMetadata } from '@/lib/chat/answer-metadata';
import { citationDisplayEntries, type CitationAlsoIn } from '@/lib/citations/display';
import { useAnswerRecordsStore } from '@/lib/stores/answer-records-store';
import type { AnswerRecord } from '@/lib/rag-eval/contracts.generated';

/** D-13, D-21: optional provenance of a document source; absent for web and tool sources and for sources saved before Phase 4.2. */
export interface SourceProvenance {
  version?: number;
  isCurrent?: boolean;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  alsoIn?: CitationAlsoIn[];
}

export interface SourceCitation extends SourceProvenance {
  n: number;
  alias: string;
  quote: string;
  page: number | null;
  sectionPath: string[] | null;
  unavailable: boolean;
  withdrawn?: boolean;
  withdrawnAt?: string | null;
  /** The cited document, kept so a later withdrawal can scrub a cached quote (D-06.3-06); never a link. */
  documentId?: string;
  messageId?: string;
  /** Phase 5.2 (D-50): present only while the version labels produced them. */
  versionLabel?: string;
  documentVersion?: number;
  /** The older document of the answer's version conflict (checks.version_conflict). */
  olderVersion?: true;
  /** The answer language (metadata, else the merged record value). */
  answerLanguage?: string;
}

export interface Source extends SourceProvenance {
  title: string;
  url?: string;
  snippet?: string;
  provider: string;
  date?: string;
  favicon?: string;
  content?: string;
  // Document-specific fields
  documentId?: string;
  uploadedAt?: string;
  type: 'document' | 'web' | 'tool_link';
  // Tool-specific fields
  toolName?: string;
  toolResultId?: string;
  explicitly_referenced?: boolean;
  citation?: SourceCitation;
  cited?: boolean;
  withdrawn?: boolean;
  /** Phase 5.5 D-20: the page the document opens at; present only when the payload entry carried a valid page. */
  page?: number;
}

export type AnswerDocumentStatus = Readonly<Record<string, 'current' | 'unavailable' | 'withdrawn'>>;

/**
 * Sources-panel entries for a message's citations, built only from the metadata snapshots (no chunk is read).
 * `documents` is the answer record's availability map; without a record the snapshot shows without link or note.
 * Existing entries are kept (earlier citation entries are rebuilt); documents that were cited are flagged.
 */
type CitationVersionFields = Pick<SourceCitation, 'versionLabel' | 'effectiveFrom' | 'documentVersion' | 'olderVersion' | 'answerLanguage'>;

function versionFields(
  citation: { documentId: string; documentVersion?: number | null; versionLabel?: string; effectiveFrom?: string },
  conflict: { document_ids: string[]; latest_document_id: string } | null,
  answerLanguage: string | undefined,
): CitationVersionFields {
  const fields: CitationVersionFields = {};
  if (citation.versionLabel) fields.versionLabel = citation.versionLabel;
  if (citation.effectiveFrom) fields.effectiveFrom = citation.effectiveFrom;
  if (conflict && conflict.document_ids.includes(citation.documentId) && conflict.latest_document_id !== citation.documentId) {
    fields.olderVersion = true;
  }
  if (Object.keys(fields).length === 0) return fields;
  if (typeof citation.documentVersion === 'number') fields.documentVersion = citation.documentVersion;
  if (answerLanguage) fields.answerLanguage = answerLanguage;
  return fields;
}

export function citationSourcesFor(
  metadata: unknown,
  documents: AnswerDocumentStatus | undefined,
  existing: Source[] = [],
  messageId?: string,
): Source[] {
  const picked = pickAnswerMetadata(metadata);
  const citations = picked.citations;
  if (!citations || citations.length === 0) return existing;
  const conflict = picked.checks?.version_conflict ?? null;
  const sorted = [...citations].sort((a, b) => a.n - b.n);
  const entries = citationDisplayEntries(sorted, documents ?? {});
  const citationEntries: Source[] = entries.map((entry, index) => {
    const unavailable = documents ? entry.unavailable : false;
    const source: Source = {
      title: entry.documentName,
      type: 'document',
      provider: 'Document Database',
      cited: true,
      citation: {
        n: entry.n,
        alias: sorted[index].alias,
        quote: entry.quote,
        page: entry.page,
        sectionPath: entry.sectionPath,
        unavailable,
        withdrawn: entry.withdrawn,
        withdrawnAt: entry.withdrawnAt,
        documentId: sorted[index].documentId,
        ...(messageId ? { messageId } : {}),
        ...(entry.version !== undefined ? { version: entry.version } : {}),
        ...(entry.isCurrent !== undefined ? { isCurrent: entry.isCurrent } : {}),
        ...(entry.effectiveFrom !== undefined ? { effectiveFrom: entry.effectiveFrom } : {}),
        ...(entry.effectiveTo !== undefined ? { effectiveTo: entry.effectiveTo } : {}),
        ...(entry.alsoIn ? { alsoIn: entry.alsoIn } : {}),
        ...versionFields(sorted[index], conflict, picked.answerLanguage),
      },
    };
    if (documents && entry.linkDocumentId) source.documentId = entry.linkDocumentId;
    return source;
  });
  const citedIds = new Set(sorted.map((citation) => citation.documentId));
  const withdrawnIds = new Set([
    ...sorted.filter((_, index) => entries[index].withdrawn).map((citation) => citation.documentId),
    ...Object.keys(documents ?? {}).filter((id) => documents?.[id] === 'withdrawn'),
  ]);
  const kept = existing
    .filter((source) => !source.citation)
    .map((source) => {
      if (source.type !== 'document' || !source.documentId) return source;
      if (withdrawnIds.has(source.documentId)) return withdrawnDocumentSource(source, citedIds.has(source.documentId));
      return citedIds.has(source.documentId) && !source.cited ? { ...source, cited: true } : source;
    });
  return [...citationEntries, ...kept];
}

/** A document entry of a withdrawn document keeps its name and pills, never its text or link (UI-SPEC 6.9). */
function withdrawnDocumentSource(source: Source, cited: boolean): Source {
  const { snippet: _snippet, content: _content, url: _url, ...rest } = source;
  return { ...rest, ...(cited || source.cited ? { cited: true } : {}), withdrawn: true };
}

/** Documents withdrawn in any loaded answer record: the availability map and the withdrawn citations (D-06.3-06). */
export function withdrawnDocumentIds(records: Readonly<Record<string, AnswerRecord>>): Set<string> {
  const ids = new Set<string>();
  for (const record of Object.values(records)) {
    for (const [id, status] of Object.entries(record.documents ?? {})) if (status === 'withdrawn') ids.add(id);
    for (const citation of record.citations ?? []) if (citation.withdrawn === true) ids.add(citation.documentId);
  }
  return ids;
}

function citedDocumentId(source: Source): string | undefined {
  return source.documentId ?? source.citation?.documentId;
}

/**
 * Replaces the quote, text and link of every withdrawn document entry with the withdrawn marker (D-06.3-06): an entry of
 * a document in `withdrawnIds`, or one already marked withdrawn. Other entries are returned as they are.
 */
export function scrubWithdrawnSources(sources: Source[], withdrawnIds: ReadonlySet<string>): Source[] {
  let changed = false;
  const next = sources.map((source) => {
    if (source.type !== 'document') return source;
    const id = citedDocumentId(source);
    const withdrawn = (id !== undefined && withdrawnIds.has(id)) || source.withdrawn === true || source.citation?.withdrawn === true;
    if (!withdrawn) return source;
    const scrubbed = withdrawnDocumentSource(source, source.cited === true);
    const { documentId: _link, ...rest } = scrubbed;
    const result: Source = source.citation
      ? { ...rest, citation: { ...source.citation, quote: '', withdrawn: true, withdrawnAt: source.citation.withdrawnAt ?? null } }
      : scrubbed;
    if (JSON.stringify(result) !== JSON.stringify(source)) changed = true;
    return result;
  });
  return changed ? next : sources;
}

interface SourcesStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Scrubs a chat's cached sources in place; returns the new list, or null when nothing was cached or changed. */
export function scrubStoredSources(storage: SourcesStorage, key: string, withdrawnIds: ReadonlySet<string>): Source[] | null {
  let parsed: unknown;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;
  const current = parsed as Source[];
  const next = scrubWithdrawnSources(current, withdrawnIds);
  if (next === current) return null;
  try {
    storage.setItem(key, JSON.stringify(next));
  } catch {
    return null;
  }
  return next;
}

interface SourcesContextType {
  sources: Source[];
  setSources: (sources: Source[]) => void;
  isSourcesOpen: boolean;
  trackedSetIsSourcesOpen: (isOpen: boolean, caller: string) => void;
  hasAvailableSources: boolean;
}

const SourcesContext = createContext<SourcesContextType | undefined>(undefined);

export function SourcesProvider({ children }: { children: React.ReactNode }) {
  // Store the latest session ID for a more reliable persistence key
  const chatId = typeof window !== 'undefined' ? window.location.pathname.split('/').pop() : '';
  const sourcesStorageKey = `sources_${chatId}`;
  const sidebarStateKey = `sourcesOpen_${chatId}`;
  
  // Track sources with a default empty array
  const [sources, setSources] = useState<Source[]>([]);
  
  // Track if the sources sidebar is open
  const [isSourcesOpen, setIsSourcesOpen] = useState(false);
  
  // Track if we have sources available that can be shown
  const [hasAvailableSources, setHasAvailableSources] = useState(false);
  
  // Debugging counter for useEffect dependencies
  const stateUpdateCountRef = useRef(0);

  // D-06.3-06: withdrawn documents never keep their quote in state or in localStorage.
  const answerRecords = useAnswerRecordsStore((s) => s.records);
  const withdrawnKey = useMemo(() => [...withdrawnDocumentIds(answerRecords)].sort().join('\n'), [answerRecords]);
  const withdrawnIds = useMemo(() => new Set(withdrawnKey === '' ? [] : withdrawnKey.split('\n')), [withdrawnKey]);
  const withdrawnIdsRef = useRef(withdrawnIds);
  withdrawnIdsRef.current = withdrawnIds;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      scrubStoredSources(localStorage, sourcesStorageKey, withdrawnIds);
    } catch {
      // storage unavailable
    }
    setSources((current) => scrubWithdrawnSources(current, withdrawnIds));
  }, [withdrawnIds, sourcesStorageKey]);
  
  // Enhanced setSources with better logging
  const enhancedSetSources = useCallback((incoming: Source[]) => {
    const newSources = scrubWithdrawnSources(incoming, withdrawnIdsRef.current);
    // Debug: Setting sources with count
    console.log('[SourcesProvider] Received sources:', newSources.map(s => ({
      title: s.title,
      type: s.type,
      hasType: 'type' in s,
      typeValue: s.type,
      allKeys: Object.keys(s)
    })));
    
    // Enhanced debugging to track document sources specifically
    const documentSources = newSources.filter(s => s.type === 'document');
    const webSources = newSources.filter(s => s.type === 'web');
    const toolSources = newSources.filter(s => s.type === 'tool_link');
    
    // Debug: Source breakdown by type
    
    if (documentSources.length > 0) {
      // Debug: Document sources found
      setHasAvailableSources(true);
    }
    
    // Log web sources as well
    if (webSources.length > 0) {
      // Debug: Web sources found
      setHasAvailableSources(true);
    }
    
    // Update state and also persist to localStorage for the current chat
    try {
      localStorage.setItem(sourcesStorageKey, JSON.stringify(newSources));
      // Debug: Saved sources to localStorage
    } catch (error) {
      console.error('[SOURCES_PROVIDER] Error saving sources to localStorage:', error);
    }

    // Increment the update counter for reliable effect triggering
    stateUpdateCountRef.current += 1;
    
    // Set sources and notify other components
    setSources(newSources);
    
    // Dispatch a custom event that can be listened to by other components
    if (typeof window !== 'undefined') {
      const event = new CustomEvent('sourcesUpdated', { 
        detail: { 
          count: newSources.length,
          hasDocumentSources: documentSources.length > 0,
          forceShow: documentSources.length > 0 || webSources.length > 0,
          updateCount: stateUpdateCountRef.current
        }
      });
      window.dispatchEvent(event);
    }
  }, [sourcesStorageKey]);
  
  // Enhanced isSourcesOpen setter with tracking
  const trackedSetIsSourcesOpen = useCallback((newIsSourcesOpen: boolean, caller: string) => {
    // Debug: Setting isSourcesOpen state
    
    // Only persist state when explicitly triggered by user actions
    const isUserAction = caller.includes('USER_CLICK') || 
                         caller.includes('SourcesButton_OPEN') || 
                         caller.includes('SourcesButton_CLOSE');
    
    if (isUserAction) {
      // Update the localStorage value for persistence only for user actions
      try {
        localStorage.setItem(sidebarStateKey, String(newIsSourcesOpen));
        // Debug: Saved sidebar state to localStorage due to user action
      } catch (error) {
        console.error('[SOURCES_PROVIDER] Error saving sidebar state to localStorage:', error);
      }
    }
    
    // Update the state
    setIsSourcesOpen(newIsSourcesOpen);
    
    // Dispatch a custom event for synchronization
    if (typeof window !== 'undefined') {
      const eventName = newIsSourcesOpen ? 'sidebarOpened' : 'sidebarClosed';
      window.dispatchEvent(new CustomEvent(eventName, { detail: { caller } }));
    }
  }, [sidebarStateKey]);
  
  // Load initial sources from localStorage
  useEffect(() => {
    // Debug: Initializing sources from localStorage
    
    if (typeof window === 'undefined') return;
    
    try {
      // One-time migration: clear any previously stored sidebar open states
      // This prevents old "true" values from causing auto-open after the fix
      if (typeof localStorage !== 'undefined') {
        const migrationKey = 'sources_sidebar_migration_v1';
        if (!localStorage.getItem(migrationKey)) {
          // Debug: Running one-time migration to clear sidebar states
          // Find all sourcesOpen_* keys and remove them
          Object.keys(localStorage).forEach(key => {
            if (key.startsWith('sourcesOpen_')) {
              // Debug: Clearing legacy sidebar state
              localStorage.removeItem(key);
            }
          });
          // Mark migration as complete
          localStorage.setItem(migrationKey, 'true');
        }
      }

      // Try to restore sources from localStorage if they exist
      const savedSources = localStorage.getItem(sourcesStorageKey);
      if (savedSources) {
        const parsedSources = JSON.parse(savedSources) as Source[];
        // Debug: Found sources in localStorage
        console.log('[SourcesProvider] Loading sources from localStorage:', parsedSources.map(s => ({
          title: s.title,
          type: s.type,
          hasType: 'type' in s,
          allKeys: Object.keys(s)
        })));
        
        // Ensure all sources have valid types (migration fix)
        const validatedSources = parsedSources.map(source => {
          if (!source.type || (source.type !== 'document' && source.type !== 'web' && source.type !== 'tool_link')) {
            console.warn('[SourcesProvider] Source missing valid type, defaulting to document:', source);
            // Default to document type if missing
            return { ...source, type: 'document' as const };
          }
          return source;
        });
        
        // Check if we have document sources specifically
        const documentSources = validatedSources.filter(s => s.type === 'document');
        if (documentSources.length > 0) {
          // Debug: Found document sources
          setHasAvailableSources(true);
        }
        
        const scrubbed = scrubWithdrawnSources(validatedSources, withdrawnIdsRef.current);
        if (scrubbed !== validatedSources) localStorage.setItem(sourcesStorageKey, JSON.stringify(scrubbed));
        // Set the sources state without triggering the enhancedSetSources
        setSources(scrubbed);
      } else {
        // Debug: No sources found in localStorage
      }
      
      // REMOVED: No longer restore open state from localStorage
      // This prevents the sidebar from auto-opening when navigating to a chat
    } catch (error) {
      console.error('[SOURCES_PROVIDER] Error loading from localStorage:', error);
    }
  }, [sourcesStorageKey, sidebarStateKey]);
  
  // Add a listener for forced open/close events
  useEffect(() => {
    const handleForceOpen = () => {
      // Debug: Received force open event
      trackedSetIsSourcesOpen(true, 'FORCE_OPEN_EVENT');
    };
    
    const handleForceClose = () => {
      // Debug: Received force close event
      trackedSetIsSourcesOpen(false, 'FORCE_CLOSE_EVENT');
    };
    
    // Add listener for direct source updates from findDocumentSources
    const handleForceSourceUpdate = (e: CustomEvent) => {
      // Debug: Received forceSourceUpdate event
      if (e.detail && e.detail.sources && Array.isArray(e.detail.sources)) {
        // Debug: Direct source update received
        
        const forced = scrubWithdrawnSources(e.detail.sources as Source[], withdrawnIdsRef.current);
        // Directly update sources state with the provided sources
        setSources(forced);
        
        // REMOVED: No longer force sidebar open on source updates
        // Instead only update the hasAvailableSources flag
        setHasAvailableSources(true);
        
        // Debug: Sources types received
        const sourceTypes = e.detail.sources.reduce((acc: Record<string, number>, s: any) => {
          acc[s.type] = (acc[s.type] || 0) + 1;
          return acc;
        }, {});
        
        // Store in localStorage for persistence
        try {
          localStorage.setItem(sourcesStorageKey, JSON.stringify(forced));
          // Debug: Updated sources in localStorage
        } catch (err) {
          console.error('[SOURCES_PROVIDER] Failed to save sources to localStorage:', err);
        }
      }
    };
    
    window.addEventListener('forceSidebarOpen', handleForceOpen);
    window.addEventListener('forceSidebarClose', handleForceClose);
    window.addEventListener('forceSourceUpdate', handleForceSourceUpdate as EventListener);
    
    return () => {
      window.removeEventListener('forceSidebarOpen', handleForceOpen);
      window.removeEventListener('forceSidebarClose', handleForceClose);
      window.removeEventListener('forceSourceUpdate', handleForceSourceUpdate as EventListener);
    };
  }, [trackedSetIsSourcesOpen, setSources, sourcesStorageKey]);
  
  return (
    <SourcesContext.Provider value={{ 
      sources, 
      setSources: enhancedSetSources, 
      isSourcesOpen, 
      trackedSetIsSourcesOpen,
      hasAvailableSources
    }}>
      {children}
    </SourcesContext.Provider>
  );
}

export function useSources() {
  const context = useContext(SourcesContext);
  if (context === undefined) {
    throw new Error('useSources must be used within a SourcesProvider');
  }
  return context;
}

// Add a new function to clear sources for tool-only messages
export function clearSourcesForToolMessage() {
  const context = useContext(SourcesContext);
  if (context) {
    // Debug: Clearing sources for tool-only message
    context.setSources([]);
    context.trackedSetIsSourcesOpen(false, 'TOOL_MESSAGE_CLEAR');

    // Ensure localStorage is cleared too
    try {
      // Get the current chat ID
      const chatId = typeof window !== 'undefined' ? window.location.pathname.split('/').pop() : '';
      localStorage.removeItem(`sources_${chatId}`);
      localStorage.removeItem(`sourcesOpen_${chatId}`);
      // Debug: Cleared sources from localStorage
    } catch (error) {
      console.error('[SOURCES_PROVIDER] Error clearing sources from localStorage:', error);
    }
  }
}

// Add a debug function to log current sources state
export function debugSources() {
  const context = useContext(SourcesContext);
  if (context) {
    // This function intentionally logs to console for debugging purposes
    console.log('[SOURCES_PROVIDER] Current sources state:', {
      count: context.sources.length,
      hasAvailableSources: context.hasAvailableSources,
      isOpen: context.isSourcesOpen,
      sources: context.sources.map(s => ({
        type: s.type,
        title: s.title,
        documentId: s.type === 'document' ? s.documentId : undefined
      }))
    });
  }
} 

/**
 * The one place a document payload item's version, also-in (04.2-21 `sourceDocumentFields`) and page (Phase 5.5 D-20) fields are copied onto a `Source`.
 * Each field is copied only when present; the panel validates the values before rendering anything (UI-SPEC A.6).
 */
export function documentSourceFields(raw: unknown): SourceProvenance & { page?: number } {
  if (!raw || typeof raw !== 'object') return {};
  const item = raw as Record<string, unknown>;
  const fields: SourceProvenance & { page?: number } = {};
  if (item.version !== undefined) fields.version = item.version as number;
  if (item.isCurrent !== undefined) fields.isCurrent = item.isCurrent as boolean;
  if (item.effectiveFrom !== undefined) fields.effectiveFrom = item.effectiveFrom as string | null;
  if (item.effectiveTo !== undefined) fields.effectiveTo = item.effectiveTo as string | null;
  if (Array.isArray(item.alsoIn) && item.alsoIn.length > 0) fields.alsoIn = item.alsoIn as CitationAlsoIn[];
  if (typeof item.page === 'number' && Number.isInteger(item.page) && item.page >= 1) fields.page = item.page;
  return fields;
}
