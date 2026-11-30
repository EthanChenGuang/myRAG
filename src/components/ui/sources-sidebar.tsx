'use client';

import * as React from 'react';
import { useState, useEffect, useRef } from 'react';
import { X, ExternalLink, FileText, FileX, Compass, Info, Clock, History, ChevronRight } from 'lucide-react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { useTheme } from '@/components/theme-provider';
import { motion, AnimatePresence } from 'framer-motion';
import { useSources, type Source, type SourceProvenance } from '../providers/sources-provider';
import { answerQualityStrings } from '@/translations/answer-quality';
import { clientText, clientTextLanguage } from '@/lib/chat/answer-texts';
import type { SourceCitation } from '../providers/sources-provider';
import { useShallow } from 'zustand/react/shallow';
import { useLanguage } from '../providers/language-provider';
import { useChatStore } from '@/lib/chat-store';
import { useCitationFocusStore } from '@/lib/stores/citation-focus-store';
import { useGhostModeStore } from '@/lib/ghost-mode-store';
import { postSourceOpened, sourceKeyOf, sourcesMessage, traceForMessage } from '@/lib/chat/refusal-feedback-client';
import { useSourceLinks, type OpenableSourceLinks } from '@/lib/source-links/use-source-links';
import type { SourceLink } from '@/lib/stores/source-links-store';
import { SourceFileLink } from './source-file-link';

/**
 * D-12: a source link opened from the panel (click, Enter or middle click) sends one source-open signal for the message whose
 * sources the panel lists. Navigation and event propagation are untouched; any failure is swallowed.
 */
export function sourceOpenHandlers(source: Source) {
  const signal = () => {
    if (useGhostModeStore.getState().isGhostMode || useChatStore.getState().currentChatId?.startsWith('ghost-')) return;
    const messageId = source.citation?.messageId ?? sourcesMessage();
    const traceId = messageId ? traceForMessage(messageId) : undefined;
    const sourceKey = sourceKeyOf(source);
    if (traceId && sourceKey) postSourceOpened(traceId, sourceKey);
  };
  return {
    onClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (!event.defaultPrevented) signal();
    },
    onAuxClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (event.button === 1) signal();
    },
  };
}

/** Phase 5.5: the availability entry of a document source (lower-case id lookup), or null when no link is shown. */
function openableLinkOf(openable: OpenableSourceLinks, source: Source): SourceLink | null {
  if (source.type !== 'document' || typeof source.documentId !== 'string') return null;
  const id = source.documentId.toLowerCase();
  return Object.prototype.hasOwnProperty.call(openable, id) ? openable[id] : null;
}

const ALSO_IN_RENDER_MAX = 50;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

type VersionPhrase = 'versionOnly' | 'versionFromTo' | 'versionFrom' | 'versionUntil';

export interface SourceVersionViewModel {
  marker: 'superseded' | 'current';
  version: number;
  from: string | null;
  to: string | null;
  phrase: VersionPhrase;
}

export interface SourceAlsoInViewModel {
  names: string[];
  total: number;
  more: number;
}

function provenanceOf(source: Source): SourceProvenance {
  return source.citation ?? source;
}

function isoDateOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE.exec(value);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toISOString().slice(0, 10) === value ? value : null;
}

/** UI-SPEC A.3: the version tag of a document entry, or null when the data does not support one. */
export function sourceVersionView(source: Source, listHasSuperseded: boolean): SourceVersionViewModel | null {
  if (source.type !== 'document') return null;
  const fields = provenanceOf(source);
  const version = fields.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return null;
  if (typeof fields.isCurrent !== 'boolean') return null;
  if (fields.isCurrent && !listHasSuperseded) return null;
  const from = isoDateOrNull(fields.effectiveFrom);
  const to = isoDateOrNull(fields.effectiveTo);
  const phrase: VersionPhrase = from && to ? 'versionFromTo' : from ? 'versionFrom' : to ? 'versionUntil' : 'versionOnly';
  return { marker: fields.isCurrent ? 'current' : 'superseded', version, from, to, phrase };
}

/** Whether any document entry on screen carries a Superseded tag (the condition for Current tags). */
export function listHasSupersededEntry(sources: readonly Source[]): boolean {
  return sources.some((source) => sourceVersionView(source, false)?.marker === 'superseded');
}

/** UI-SPEC A.4: the other documents of the entry's duplicate cluster, or null when there is no name to list. */
export function sourceAlsoInView(source: Source): SourceAlsoInViewModel | null {
  if (source.type !== 'document') return null;
  const fields = provenanceOf(source);
  if (!Array.isArray(fields.alsoIn)) return null;
  const seen = new Set<string>();
  if (source.documentId) seen.add(source.documentId);
  const names: string[] = [];
  for (const item of fields.alsoIn as unknown[]) {
    if (!item || typeof item !== 'object') continue;
    const { documentId, filename } = item as { documentId?: unknown; filename?: unknown };
    if (typeof filename !== 'string' || filename.length === 0) continue;
    if (typeof documentId !== 'string' || seen.has(documentId)) continue;
    seen.add(documentId);
    names.push(filename);
  }
  if (names.length === 0) return null;
  return { names: names.slice(0, ALSO_IN_RENDER_MAX), total: names.length, more: Math.max(0, names.length - ALSO_IN_RENDER_MAX) };
}

function formatDate(iso: string, language: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  try {
    return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
  }
}

function formatCount(n: number, language: string): string {
  try {
    return new Intl.NumberFormat(language).format(n);
  } catch {
    return new Intl.NumberFormat('en').format(n);
  }
}

export function SourceVersionTag({ view, language }: { view: SourceVersionViewModel; language: string }) {
  const strings = answerQualityStrings(language);
  const parts = strings[view.phrase](view.version).split(/(\{from\}|\{to\})/).filter((part) => part.length > 0);
  return (
    <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
      {view.marker === 'superseded' ? (
        <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300">
          <History aria-hidden="true" className="h-3.5 w-3.5 flex-shrink-0" />
          {strings.versionSuperseded}
        </span>
      ) : (
        <span className="font-medium text-gray-700 dark:text-gray-300">{strings.versionCurrent}</span>
      )}
      <span className="min-w-0 break-words">
        {parts.map((part, index) => {
          const iso = part === '{from}' ? view.from : part === '{to}' ? view.to : undefined;
          if (iso === undefined) return <React.Fragment key={index}>{part}</React.Fragment>;
          if (iso === null) return null;
          return (
            <time key={index} dateTime={iso}>
              {formatDate(iso, language)}
            </time>
          );
        })}
      </span>
    </p>
  );
}

const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6417]/60 dark:focus-visible:ring-[#FF8A4D]/60';

export function SourceAlsoIn({ view, language, className }: { view: SourceAlsoInViewModel; language: string; className: string }) {
  const strings = answerQualityStrings(language);
  return (
    <details className={cn('group', className)}>
      <summary
        className={cn(
          'flex cursor-pointer list-none items-center gap-1 rounded py-1 text-xs font-medium text-gray-700 hover:text-gray-900 dark:text-gray-300 dark:hover:text-gray-100 [&::-webkit-details-marker]:hidden',
          FOCUS_RING,
        )}
      >
        <ChevronRight
          aria-hidden="true"
          className="h-3.5 w-3.5 flex-shrink-0 transition-transform duration-150 motion-reduce:transition-none group-open:rotate-90"
        />
        <span>{strings.alsoInSummary(formatCount(view.total, language), view.total)}</span>
      </summary>
      <ul
        tabIndex={0}
        aria-label={strings.alsoInListLabel}
        className={cn('mt-1 max-h-40 space-y-1 overflow-y-auto rounded pl-4 text-xs text-gray-600 dark:text-gray-300', FOCUS_RING)}
      >
        {view.names.map((name, index) => (
          <li key={index} className="break-words" translate="no">
            {name}
          </li>
        ))}
        {view.more > 0 && <li className="text-gray-500 dark:text-gray-400">{strings.alsoInMore(formatCount(view.more, language))}</li>}
      </ul>
    </details>
  );
}

/** The dashed empty frame that stands where a withdrawn source's text was (UI-SPEC 6.9). */
function WithdrawnFrame({ label }: { label: string }) {
  return (
    <p className="mt-2 flex items-start gap-2 rounded-lg border border-dashed border-gray-300 px-4 py-2 text-sm text-gray-700 dark:border-white/15 dark:text-gray-300">
      <FileX aria-hidden="true" className="h-5 w-4 flex-shrink-0" />
      <span className="min-w-0 break-words">{label}</span>
    </p>
  );
}

function withdrawnDate(value: string | null | undefined, language: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString(language);
}

export interface CitationSourceEntryProps {
  source: Source;
  language: string;
  focused?: boolean;
  listHasSuperseded?: boolean;
  /** Phase 5.5: the availability entry of the entry's document; absent or null renders no link row. */
  fileLink?: SourceLink | null;
}

const VERSION_LABEL_MAX = 40;

/** The primary subtag of the UI language, for deciding whether a text needs its own lang attribute. */
function uiBase(language: string | null | undefined): string {
  return (language ?? '').split('-')[0]!.toLowerCase();
}

/** `{date}` in a registry text split around the date, so the date can sit in a time element. */
function aroundDate(template: string): [string, string] {
  const at = template.indexOf('{date}');
  return at < 0 ? [`${template} `, ''] : [template.slice(0, at), template.slice(at + '{date}'.length)];
}

/** GEN-14 (UI-SPEC 6.7): version, effective date and older-version parts; null when the citation carries none. */
function CitationVersionLine({ citation, uiLanguage, hideDate = false }: { citation: SourceCitation; uiLanguage: string; hideDate?: boolean }) {
  const language = clientTextLanguage(citation.answerLanguage ?? uiLanguage);
  const version =
    citation.versionLabel ??
    (citation.olderVersion && typeof citation.documentVersion === 'number'
      ? clientText('labels.version', language).replace('{version}', String(citation.documentVersion))
      : null);
  const date = hideDate ? null : (citation.effectiveFrom ?? null);
  const older = citation.olderVersion ? clientText('labels.older_version', language) : '';
  if (!version && !date && !older) return null;
  const [beforeDate, afterDate] = date ? aroundDate(clientText('labels.effective_from', language)) : ['', ''];
  const long = version !== null && version.length > VERSION_LABEL_MAX;
  return (
    <p
      data-citation-version=""
      lang={language === uiBase(uiLanguage) ? undefined : language}
      className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400"
    >
      {version && (long ? <span className="min-w-0 max-w-full truncate" title={version}>{version}</span> : <span>{version}</span>)}
      {date && (
        <span>
          {beforeDate}
          <time dateTime={date} className="tabular-nums">{date}</time>
          {afterDate}
        </span>
      )}
      {older && (
        <span className="inline-flex items-center gap-1">
          <Clock aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          {older}
        </span>
      )}
    </p>
  );
}

/** One citation in the sources panel, rendered from its snapshot as plain text nodes. */
export function CitationSourceEntry({ source, language, focused = false, listHasSuperseded = false, fileLink = null }: CitationSourceEntryProps) {
  const citation = source.citation;
  if (!citation) return null;
  const strings = answerQualityStrings(language);
  const versionView = sourceVersionView(source, listHasSuperseded);
  const alsoInView = sourceAlsoInView(source);
  const location = [
    citation.page !== null ? strings.pageLabel(citation.page) : null,
    citation.sectionPath && citation.sectionPath.length > 0 ? citation.sectionPath.join(' › ') : null,
  ].filter((part): part is string => Boolean(part));
  const withdrawn = citation.withdrawn === true;
  const title = withdrawn && !(source.title ?? '').trim() ? strings.sourceWithdrawn : source.title;
  const date = withdrawn ? withdrawnDate(citation.withdrawnAt, language) : null;

  return (
    <div
      data-citation-n={citation.n}
      data-message-id={citation.messageId}
      data-document-id={source.documentId}
      data-focused={focused ? 'true' : undefined}
      data-citation-withdrawn={withdrawn ? 'true' : undefined}
      className={cn(
        'scroll-mt-4 rounded-2xl bg-white/25 dark:bg-black/20 backdrop-blur-sm border p-5 transition-[box-shadow,border-color] duration-300 motion-reduce:transition-none',
        focused
          ? 'border-[#FF6417]/70 dark:border-[#FF8A4D]/70 ring-2 ring-[#FF6417]/30 dark:ring-[#FF8A4D]/30'
          : 'border-[#FFE0D0]/60 dark:border-white/10',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            'mt-0.5 flex h-5 min-w-5 flex-shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums',
            withdrawn
              ? 'bg-gray-500/15 text-gray-700 dark:bg-white/10 dark:text-gray-300'
              : 'bg-[#FF6417]/15 text-[#C24A0C] dark:bg-[#FF8A4D]/20 dark:text-[#FFB48A]',
          )}
        >
          {citation.n}
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="break-words text-sm font-medium text-gray-900 dark:text-gray-100">{title}</h4>
          <CitationVersionLine citation={citation} uiLanguage={language} hideDate={versionView !== null} />
          {location.length > 0 && (
            <p className="mt-1 break-words text-xs text-gray-500 dark:text-gray-400">{location.join(' · ')}</p>
          )}
          {versionView && <SourceVersionTag view={versionView} language={language} />}
          {withdrawn ? (
            <>
              <WithdrawnFrame label={strings.sourceWithdrawn} />
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                {date ? `${strings.sourceWithdrawnDetail} ${strings.sourceWithdrawnOn(date)}` : strings.sourceWithdrawnDetail}
              </p>
            </>
          ) : (
            <blockquote className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-[#FF6417]/5 px-3 py-2 text-sm leading-relaxed text-gray-700 dark:bg-[#FF8A4D]/10 dark:text-gray-300">
              {citation.quote}
            </blockquote>
          )}
          {citation.unavailable && !withdrawn && versionView?.marker !== 'superseded' && (
            <p className="mt-3 flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300">
              <Info aria-hidden="true" className="mt-px h-3.5 w-3.5 flex-shrink-0" />
              <span>{strings.documentUpdatedOrRemoved}</span>
            </p>
          )}
          {fileLink && source.documentId && !withdrawn && !citation.unavailable && (
            <p className="mt-3">
              <SourceFileLink
                variant="row"
                documentId={source.documentId}
                page={citation.page}
                kind={fileLink.kind}
                title={source.title ?? ''}
                handlers={sourceOpenHandlers(source)}
              />
            </p>
          )}
          {alsoInView && <SourceAlsoIn view={alsoInView} language={language} className="mt-2" />}
        </div>
      </div>
    </div>
  );
}

interface SourcesSidebarProps {
  sources: Source[];
}

// Component to handle web source icons with fallback
function WebSourceIcon({ favicon }: { favicon?: string }) {
  const [imageError, setImageError] = useState(false);

  // If no favicon provided or if image failed to load, show compass icon
  if (!favicon || imageError) {
    return <Compass className="w-4 h-4 mt-1 text-gray-600 dark:text-gray-400" />;
  }

  return (
    <>
      <Image
        src={favicon}
        alt=""
        width={16}
        height={16}
        className="w-4 h-4 mt-1"
        unoptimized
        onError={() => setImageError(true)}
      />
    </>
  );
}

export function SourcesSidebar({
  sources
}: SourcesSidebarProps) {
  const { resolvedTheme } = useTheme();
  const { isSourcesOpen, trackedSetIsSourcesOpen } = useSources();
  const [width, setWidth] = useState(400);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const { language } = useLanguage();
  const currentChatId = useChatStore((s) => s.currentChatId);
  const { focus, syncChat } = useCitationFocusStore(useShallow((s) => ({ focus: s.focus, syncChat: s.syncChat })));
  const citationEntries = Array.isArray(sources) ? sources.filter((s) => s.type === 'document' && s.citation) : [];
  const listedSources = citationEntries.length > 0 ? sources.filter((s) => !s.citation) : sources;
  const openableLinks = useSourceLinks(
    [...citationEntries, ...(Array.isArray(listedSources) ? listedSources : [])]
      .filter((s) => s.type === 'document' && s.documentId)
      .map((s) => s.documentId),
  );
  const qualityStrings = answerQualityStrings(language);
  const listHasSuperseded = Array.isArray(sources) && listHasSupersededEntry(sources);
  const isFocused = (source: Source) =>
    Boolean(focus && source.citation && focus.n === source.citation.n && focus.messageId === source.citation.messageId);

  useEffect(() => {
    syncChat(currentChatId);
  }, [currentChatId, syncChat]);

  useEffect(() => {
    if (!isSourcesOpen || !focus) return;
    const timer = setTimeout(() => {
      const target = sidebarRef.current?.querySelector<HTMLElement>(
        `[data-citation-n="${focus.n}"][data-message-id="${CSS.escape(focus.messageId)}"]`,
      );
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      target?.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
    }, 120);
    return () => clearTimeout(timer);
  }, [isSourcesOpen, focus, sources]);
  
  // Debug: Track isSourcesOpen state changes
  useEffect(() => {
    // Debug: isSourcesOpen state changed
  }, [isSourcesOpen]);
  
  // Add event listeners for both close and open events
  useEffect(() => {
    const handleForcedClose = (e: CustomEvent) => {
      // Debug: Received forceSidebarClose event
      // Only act on user-triggered close events or explicit programmatic closes
      if (e.detail?.caller?.includes('USER_CLICK') || e.detail?.caller?.includes('SELF_CLOSE')) {
        trackedSetIsSourcesOpen(false, 'SourcesSidebar_ForcedClose');
      }
    };
    
    const handleForcedOpen = (e: CustomEvent) => {
      // Debug: Received forceSidebarOpen event
      // Only act on user-triggered open events (from the Sources button)
      if (e.detail?.caller?.includes('USER_CLICK')) {
        trackedSetIsSourcesOpen(true, 'SourcesSidebar_ForcedOpen');
      }
    };
    
    window.addEventListener('forceSidebarClose', handleForcedClose as EventListener);
    window.addEventListener('forceSidebarOpen', handleForcedOpen as EventListener);
    
    return () => {
      window.removeEventListener('forceSidebarClose', handleForcedClose as EventListener);
      window.removeEventListener('forceSidebarOpen', handleForcedOpen as EventListener);
    };
  }, [trackedSetIsSourcesOpen]);

  // Make the close handler more robust with additional logging
  const handleClose = React.useCallback((e?: React.MouseEvent | MouseEvent) => {
    // Prevent default and stop propagation if event provided
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    
    // Debug: Close handler called
    
    // Directly force the state to false, regardless of current state
    trackedSetIsSourcesOpen(false, 'SourcesSidebar_CloseHandler');

    // Also dispatch a global event as a backup
    setTimeout(() => {
      const closeEvent = new CustomEvent('forceSidebarClose', { 
        detail: { caller: 'SourcesSidebar_SELF_CLOSE' } 
      });
      window.dispatchEvent(closeEvent);
    }, 10);
  }, [trackedSetIsSourcesOpen]);
  
  // Add a function specifically for testing toggle
  const testToggle = React.useCallback(() => {
    const newState = !isSourcesOpen;
    // Debug: Test toggle called
    trackedSetIsSourcesOpen(newState, 'SourcesSidebar_TestToggle');
  }, [isSourcesOpen, trackedSetIsSourcesOpen]);
  
  // Escape key handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isSourcesOpen) {
        // Debug: Escape key pressed, closing sidebar
        trackedSetIsSourcesOpen(false, 'SourcesSidebar_EscapeKey');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSourcesOpen, trackedSetIsSourcesOpen]);

  // Click outside handler
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (target?.closest?.('[data-sources-toggle="true"]')) {
        return;
      }

      if (isSourcesOpen && sidebarRef.current && !sidebarRef.current.contains(event.target as Node)) {
        // Debug: Click outside detected, closing sidebar
        trackedSetIsSourcesOpen(false, 'SourcesSidebar_ClickOutside');
      }
    };

    if (isSourcesOpen) {
      // Add a small delay to prevent immediate closing when opening
      const timer = setTimeout(() => {
        document.addEventListener('mousedown', handleClickOutside);
      }, 100);
      
      return () => {
        clearTimeout(timer);
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [isSourcesOpen, trackedSetIsSourcesOpen]);

  // Debug: Process and validate source data
  useEffect(() => {
    // Debug: Received sources for processing
    
    // Validate and filter sources to ensure they have proper types
    const validSources = sources.filter(s => {
      // Check if source has a valid type
      if (s.type === 'document' || s.type === 'web' || s.type === 'tool_link') {
        return true;
      }
      // Log invalid sources for debugging
      console.warn('[SourcesSidebar] Source missing valid type, filtering out:', s);
      return false;
    });
    
    // Count document vs web sources
    const docSources = validSources.filter(s => s.type === 'document');
    const webSources = validSources.filter(s => s.type === 'web');
    const toolSources = validSources.filter(s => s.type === 'tool_link');
    // Debug: Source breakdown calculated
    
    // Debug: Document details processed
    
    // Debug when we have sources but they might not be rendering
    if (sources.length > 0 && validSources.length === 0) {
      console.error('[SourcesSidebar] WARNING: All sources filtered out due to invalid types:', sources);
    }
    
    // Dispatch a custom event for debugging
    if (typeof window !== 'undefined' && sources.length > 0) {
      window.dispatchEvent(new CustomEvent('sourcesLoaded', { 
        detail: { count: sources.length, types: { doc: docSources.length, web: webSources.length, tool: toolSources.length } }
      }));
    }
  }, [sources]);

  return (
    <>
      {/* Custom scrollbar styles */}
      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(156, 163, 175, 0.3);
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(156, 163, 175, 0.5);
        }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(75, 85, 99, 0.4);
        }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(75, 85, 99, 0.6);
        }
      `}</style>
      
      <AnimatePresence>
        {isSourcesOpen && (
          <motion.aside
            ref={sidebarRef}
            className="fixed right-2 top-4 bottom-4 z-[60] bg-[#FFF1E5]/60 dark:bg-[#212121]/75 backdrop-blur-md border border-[#FFE0D0]/60 dark:border-[#2F2F2F]/60 rounded-l-2xl overflow-hidden shadow-[0_10px_25px_-5px_rgba(0,0,0,0.2),0_4px_10px_-2px_rgba(0,0,0,0.08)] dark:shadow-[0_6px_15px_-2px_rgba(0,0,0,0.3),0_2px_6px_-1px_rgba(0,0,0,0.15)]"
            style={{ width: `${width}px` }}
            initial={{ x: '100%' }}
            animate={{ x: 0, transition: { type: 'spring', stiffness: 300, damping: 30, mass: 1 } }}
            exit={{ x: '100%', transition: { type: 'spring', stiffness: 400, damping: 40, mass: 0.8 } }}
          >
            <div className="flex h-full flex-col">
              {/* Header - Modern design */}
              <div className="flex items-center justify-between px-6 py-4 bg-[#FFF1E5]/30 dark:bg-[#212121]/30 backdrop-blur-sm border-b border-[#FFE0D0]/40 dark:border-[#2F2F2F]/40">
                <h2 className="text-lg font-semibold bg-gradient-to-r from-gray-900 to-gray-700 dark:from-white dark:to-gray-300 bg-clip-text text-transparent">
                  Sources
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleClose}
                    className="group relative flex items-center justify-center w-10 h-10 rounded-xl text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-100 bg-[#EFE1D5]/25 hover:bg-[#FFE0D0]/50 dark:bg-black/10 dark:hover:bg-black/20 backdrop-blur-none border border-[#FFE0D0]/40 hover:border-[#FFE0D0]/70 dark:border-white/10 dark:hover:border-white/20 transition-all duration-200 hover:scale-105"
                  >
                    <X className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90" />
                  </button>
                </div>
              </div>

              {/* Drag handle for resizing - Modern subtle design */}
              <div
                className="absolute left-0 top-8 bottom-8 w-3 cursor-ew-resize opacity-0 hover:opacity-100 bg-gradient-to-r from-blue-500/20 to-blue-600/20 rounded-r-full transition-all duration-200"
                onMouseDown={(e) => {
                  e.preventDefault();
                  const startX = e.clientX;
                  const startWidth = width;
                  function handleMouseMove(moveEvent: MouseEvent) {
                    const newWidth = Math.max(300, Math.min(800, startWidth - (moveEvent.clientX - startX)));
                    setWidth(newWidth);
                  }
                  function handleMouseUp() {
                    document.removeEventListener('mousemove', handleMouseMove);
                    document.removeEventListener('mouseup', handleMouseUp);
                    document.body.style.cursor = '';
                  }
                  document.addEventListener('mousemove', handleMouseMove);
                  document.addEventListener('mouseup', handleMouseUp);
                  document.body.style.cursor = 'ew-resize';
                }}
              />

              {/* Sources List - Modern scrollable design */}
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 custom-scrollbar">
                {citationEntries.length > 0 && (
                  <section aria-label={qualityStrings.citationsHeading} className="space-y-3">
                    <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 text-balance">
                      {qualityStrings.citationsHeading}
                    </h3>
                    {citationEntries.map((source) => (
                      <CitationSourceEntry
                        key={`citation-${source.citation?.messageId ?? ''}-${source.citation?.n}`}
                        source={source}
                        language={language}
                        focused={isFocused(source)}
                        listHasSuperseded={listHasSuperseded}
                        fileLink={openableLinkOf(openableLinks, source)}
                      />
                    ))}
                  </section>
                )}
                {sources && Array.isArray(sources) && sources.length > 0 ? (
                  /* We have sources to display */
                  listedSources.filter(s => s.type === 'document' || s.type === 'web' || s.type === 'tool_link').map((source, index) => {
                    // Debug: Rendering source item
                    
                    // Determine if this source has a clickable URL
                    const withdrawnSource = source.type === 'document' && source.withdrawn === true;
                    const hasUrl = Boolean(source.url) && !withdrawnSource;
                    const versionView = sourceVersionView(source, listHasSuperseded);
                    const alsoInView = sourceAlsoInView(source);
                    const fileLink = withdrawnSource ? null : openableLinkOf(openableLinks, source);
                    const fileLinkRow = fileLink && source.documentId ? (
                      <SourceFileLink
                        variant="row"
                        documentId={source.documentId}
                        page={source.page ?? null}
                        kind={fileLink.kind}
                        title={source.title ?? ''}
                        handlers={sourceOpenHandlers(source)}
                      />
                    ) : null;
                    
                    // Create the content for the source card
                    const sourceContent = (
                      <div className="flex items-start gap-3">
                        {source.type === 'web' && (
                          <WebSourceIcon favicon={source.favicon} />
                        )}
                        {source.type === 'document' && (
                          <FileText className="w-4 h-4 mt-1 text-gray-600 dark:text-gray-400" />
                        )}
                        {source.type === 'tool_link' && (
                          <ExternalLink className="w-4 h-4 mt-1 text-blue-500 dark:text-blue-400" />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-medium text-sm line-clamp-2">
                              {withdrawnSource && !(source.title ?? '').trim()
                                ? qualityStrings.sourceWithdrawn
                                : source.title || (source.documentId ? `Document ${source.documentId.substring(0, 8)}...` : 'Unknown Source')}
                              {source.explicitly_referenced && (
                                <span className="ml-1 px-1 py-0.5 text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-sm">
                                  Referenced
                                </span>
                              )}
                              {source.cited && (
                                <span className="ml-1 px-1 py-0.5 text-xs bg-[#FF6417]/15 dark:bg-[#FF8A4D]/20 text-[#C24A0C] dark:text-[#FFB48A] rounded-sm">
                                  {qualityStrings.citedLabel}
                                </span>
                              )}
                            </h3>
                            {/* Only show external icon if not making the whole card clickable */}
                            {!hasUrl && source.type === 'web' && source.url && (
                              <a
                                href={source.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                {...sourceOpenHandlers(source)}
                                className="flex-shrink-0 rounded-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6417]/60"
                                title={`Open source: ${source.url}`}
                                aria-label={`Open source: ${source.url}`}
                              >
                                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                          {versionView && <SourceVersionTag view={versionView} language={language} />}
                          {source.type === 'web' && source.date && (
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                              {new Date(source.date).toLocaleDateString()}
                            </p>
                          )}
                          {source.type === 'document' && source.uploadedAt && (
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                              Uploaded: {new Date(source.uploadedAt).toLocaleDateString()}
                            </p>
                          )}
                          {withdrawnSource ? (
                            <WithdrawnFrame label={qualityStrings.sourceWithdrawn} />
                          ) : (source.snippet || source.content) && (
                            <p className="text-sm text-gray-600 dark:text-gray-300 mt-2 line-clamp-3">
                              {source.snippet || source.content || "No content preview available"}
                            </p>
                          )}
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                            {source.type === 'document' ? 'Document Source' : source.provider || 'Unknown Source'}
                          </p>
                          {!hasUrl && fileLinkRow && <p className="mt-2">{fileLinkRow}</p>}
                          {!hasUrl && alsoInView && <SourceAlsoIn view={alsoInView} language={language} className="mt-2" />}
                        </div>
                      </div>
                    );
                    
                    // Wrap in a clickable element if it has a URL
                    return (
                      <div key={`source-${index}-${source.documentId || source.url || index}-${source.favicon || 'noicon'}`} data-source-item data-source-type={source.type} data-source-id={source.documentId || source.url} data-source-withdrawn={withdrawnSource ? 'true' : undefined}>
                        {hasUrl ? (
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            {...sourceOpenHandlers(source)}
                            className="block rounded-2xl bg-white/25 hover:bg-white/40 dark:bg-black/20 dark:hover:bg-black/30 backdrop-blur-sm border border-[#FFE0D0]/60 hover:border-[#FFE0D0]/80 dark:border-white/10 dark:hover:border-white/20 p-5 hover:scale-[1.02] motion-reduce:hover:scale-100 transition-[transform,background-color,border-color] duration-300 motion-reduce:transition-none cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6417]/60"
                          >
                            {sourceContent}
                          </a>
                        ) : (
                          <div className="rounded-2xl bg-white/25 dark:bg-black/20 backdrop-blur-sm border border-[#FFE0D0]/60 dark:border-white/10 p-5">
                            {sourceContent}
                          </div>
                        )}
                        {hasUrl && fileLinkRow && <p className="px-5 pt-2">{fileLinkRow}</p>}
                        {hasUrl && alsoInView && <SourceAlsoIn view={alsoInView} language={language} className="px-5 pt-2" />}
                      </div>
                    );
                  })
                ) : (
                  /* No sources available */
                  <div className="flex flex-col items-center justify-center h-32 rounded-2xl bg-white/20 dark:bg-black/15 backdrop-blur-sm border border-[#FFE0D0]/40 dark:border-white/10 text-gray-500 dark:text-gray-400">
                    <Compass className="w-8 h-8 mb-3 opacity-50" />
                    <p className="font-medium">No sources referenced</p>
                    <p className="text-xs mt-1 text-center px-4">This response was generated using the AI&apos;s training knowledge.</p>
                    
                    {/* Debug information - more elaborate debug data */}
                    {process.env.NODE_ENV === 'development' && (
                      <div className="mt-4 p-3 border border-gray-200 dark:border-gray-700 rounded text-xs">
                        <p className="font-semibold">Debug Info:</p>
                        <p>Sources Provider Status: {isSourcesOpen ? 'Open' : 'Closed'}</p>
                        <p>Sources Count: {sources?.length || 0}</p>
                        <p>Sources Data Type: {typeof sources}</p>
                        <p>Is Array: {Array.isArray(sources) ? 'Yes' : 'No'}</p>
                        {sources && sources.length > 0 && (
                          <div className="mt-2">
                            <p>First Source: {JSON.stringify(sources[0])}</p>
                          </div>
                        )}
                        <button 
                          onClick={testToggle}
                          className="mt-2 px-2 py-1 bg-gray-200 dark:bg-gray-700 rounded"
                        >
                          Test Toggle Sidebar
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
} 

