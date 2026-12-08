import { NextResponse } from 'next/server';
import { livekitConfigured } from '@/lib/voice/livekit-config';

export const dynamic = 'force-dynamic';

/** Whether voice mode can start on this deployment; the chat input hides its entry otherwise. */
export async function GET() {
  return NextResponse.json({ available: livekitConfigured() }, { headers: { 'Cache-Control': 'no-store' } });
}
