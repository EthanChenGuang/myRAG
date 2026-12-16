import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { env } from '@/lib/env';

export const dynamic = 'force-dynamic';

/** The embed window exists only while the embed is on (or in demo mode), like /embed/chat.js and /api/embed/chat. */
export default function EmbedWindowLayout({ children }: { children: ReactNode }) {
  if (env.NEXT_PUBLIC_EMBED_ENABLED !== 'true' && env.NEXT_PUBLIC_DEMO_MODE !== 'true') notFound();
  return children;
}
