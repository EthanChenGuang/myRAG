'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { FileX } from 'lucide-react';
import { useLanguage } from '@/components/providers/language-provider';
import { sourceLinkStrings } from '@/translations/source-links';

/** The notice a reader sees when a source link can no longer be opened (D-05, D-23). It names no document. */
export function SourceUnavailableNotice(): ReactNode {
  const { language } = useLanguage();
  const strings = sourceLinkStrings(language);
  return (
    <div className="flex h-[100dvh] flex-col overflow-y-auto bg-[#FFFAF5] dark:bg-[#1A1A1A]">
      <main className="flex flex-1">
        <div className="m-auto w-full max-w-md px-4 py-6 text-center">
          <FileX className="mx-auto mb-4 h-8 w-8 text-gray-400" aria-hidden="true" />
          <h1 className="mb-4 text-balance text-2xl font-medium text-gray-900 dark:text-gray-100">{strings.unavailableTitle}</h1>
          <p className="mb-8 text-pretty text-base text-gray-600 dark:text-gray-400">
            {strings.unavailableBody} {strings.unavailableKept}
          </p>
          <p className="text-pretty text-base text-gray-600 dark:text-gray-400">
            {strings.unavailableClose}{' '}
            <Link
              href="/"
              className="rounded-sm font-medium text-chat-accent-ink underline decoration-1 underline-offset-2 transition-[text-decoration-thickness] duration-150 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chat-accent-ink motion-reduce:transition-none"
            >
              {strings.unavailableHome}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
