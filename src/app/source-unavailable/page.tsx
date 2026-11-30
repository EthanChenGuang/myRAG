import type { Metadata } from 'next';
import { SourceUnavailableNotice } from '@/components/ui/source-unavailable-notice';

export const metadata: Metadata = {
  title: 'Source unavailable',
  robots: { index: false, follow: false },
};

/** Takes no parameter and reads no request data: the page names no document, id or reason (D-23). */
export default function SourceUnavailablePage() {
  return <SourceUnavailableNotice />;
}
