'use client';

import { Children, isValidElement, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/components/providers/language-provider';
import { useSources, type Source } from '@/components/providers/sources-provider';
import { useChatStore } from '@/lib/chat-store';
import { useCitationFocusStore } from '@/lib/stores/citation-focus-store';
import { useGhostModeStore } from '@/lib/ghost-mode-store';
import { postSourceOpened, setSourcesMessage, traceForMessage } from '@/lib/chat/refusal-feedback-client';
import { answerQualityStrings } from '@/translations/answer-quality';
import { citeAliasFromHref } from '@/lib/chat/citation-markers';

export interface CitationChipProps {
  n: number;
  messageId: string;
  buildSources: () => Source[];
  withdrawn?: boolean;
  className?: string;
}

/** A superscript citation number; clicking it opens the sources panel at that citation's snapshot entry. */
export function CitationChip({ n, messageId, buildSources, withdrawn = false, className }: CitationChipProps) {
  const { language } = useLanguage();
  const { setSources, trackedSetIsSourcesOpen } = useSources();
  const currentChatId = useChatStore((s) => s.currentChatId);
  const { focusCitation } = useCitationFocusStore(useShallow((s) => ({ focusCitation: s.focusCitation })));
  const strings = answerQualityStrings(language);
  const label = withdrawn ? strings.chipWithdrawnAriaLabel(n) : strings.chipAriaLabel(n);

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setSources(buildSources());
    focusCitation({ chatId: currentChatId, messageId, n });
    trackedSetIsSourcesOpen(true, 'CitationChip_USER_CLICK');
    setSourcesMessage(messageId);
    const traceId = traceForMessage(messageId);
    const incognito = useGhostModeStore.getState().isGhostMode || Boolean(currentChatId?.startsWith('ghost-'));
    if (traceId && !incognito) postSourceOpened(traceId, `citation:${n}`);
  };

  return (
    <sup className="ml-0.5">
      <button
        type="button"
        data-sources-toggle="true"
        data-citation-chip={n}
        aria-label={label}
        title={label}
        onClick={handleClick}
        // min-h-0 overrides the global coarse-pointer `button { min-height: 44px }` rule, which broke the chip out of the line.
        className={cn(
          'relative inline-flex h-4 min-h-0 min-w-4 items-center justify-center rounded-full px-1 text-[0.65rem] font-semibold leading-none tabular-nums',
          'after:absolute after:-inset-x-px after:-inset-y-1',
          withdrawn
            ? 'bg-gray-500/15 text-gray-700 hover:bg-gray-500/25 dark:bg-white/10 dark:text-gray-300 dark:hover:bg-white/20'
            : 'bg-[#FF6417]/15 text-[#C24A0C] hover:bg-[#FF6417]/25 dark:bg-[#FF8A4D]/20 dark:text-[#FFB48A] dark:hover:bg-[#FF8A4D]/35',
          'transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6417]/60',
          'touch-manipulation',
          className,
        )}
      >
        {n}
      </button>
    </sup>
  );
}

function isCitationLink(child: ReactNode): boolean {
  return isValidElement<{ href?: unknown }>(child) && citeAliasFromHref(child.props.href) !== null;
}

/** Wraps each run of adjacent citation links in a no-wrap span, so a chip group never splits across lines. */
export function groupCitationChips(children: ReactNode): ReactNode {
  const items = Children.toArray(children);
  if (!items.some(isCitationLink)) return children;
  const out: ReactNode[] = [];
  let run: ReactNode[] = [];
  const flush = () => {
    if (run.length > 0) out.push(<span key={`cite-group-${out.length}`} className="whitespace-nowrap">{run}</span>);
    run = [];
  };
  for (const item of items) {
    if (isCitationLink(item)) {
      run.push(item);
    } else {
      flush();
      out.push(item);
    }
  }
  flush();
  return out;
}
