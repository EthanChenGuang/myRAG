import type { Metadata } from 'next';
import { SourceUnavailableNotice } from '@/components/ui/source-unavailable-notice';

export const metadata: Metadata = {};

export default function SourceUnavailablePage() {
  return <SourceUnavailableNotice />;
}
