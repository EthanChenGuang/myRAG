'use client';

import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/components/providers/language-provider';
import { sourceFileHref } from '@/lib/source-links/href';
import { sourceLinkStrings } from '@/translations/source-links';

export type SourceFileLinkHandlers = Pick<AnchorHTMLAttributes<HTMLAnchorElement>, 'onClick' | 'onAuxClick'>;

export interface SourceFileLinkProps {
  documentId: string;
  page?: number | null;
  kind: 'pdf' | 'file';
  title?: string;
  variant?: 'row' | 'inline';
  handlers?: SourceFileLinkHandlers;
  children?: ReactNode;
  className?: string;
}

const LINK_BASE =
  'text-chat-accent-ink underline decoration-1 underline-offset-2 hover:decoration-2 rounded-sm ' +
  'transition-[text-decoration-thickness] duration-150 motion-reduce:transition-none ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chat-accent-ink';

const ROW = 'relative inline-flex items-center gap-2 py-1 text-sm font-medium tabular-nums after:absolute after:-inset-2 touch-manipulation';

/** The link that opens a cited document's original file in a new tab, through the app route only. */
export function SourceFileLink({ documentId, page = null, kind, title = '', variant = 'row', handlers, children, className }: SourceFileLinkProps): ReactNode {
  const { language } = useLanguage();
  const pdfPage = kind === 'pdf' ? page : null;
  const href = sourceFileHref(documentId, pdfPage);
  if (href === null) return variant === 'inline' ? children ?? null : null;

  const strings = sourceLinkStrings(language);
  const shownPage = href.includes('?page=') && typeof pdfPage === 'number' ? pdfPage : null;
  const label =
    kind !== 'pdf'
      ? strings.downloadFileLabel(title)
      : shownPage !== null
        ? strings.openAtPageLabel(title, shownPage)
        : strings.openFileLabel(title);

  if (variant === 'inline') {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        translate="no"
        aria-label={label}
        title={label}
        {...handlers}
        className={cn(LINK_BASE, className)}
      >
        {children}
      </a>
    );
  }

  const text = kind !== 'pdf' ? strings.downloadFile : shownPage !== null ? strings.openAtPage(shownPage) : strings.openFile;
  const Icon = kind === 'pdf' ? ExternalLink : Download;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} {...handlers} className={cn(ROW, LINK_BASE, className)}>
      <Icon className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </a>
  );
}
