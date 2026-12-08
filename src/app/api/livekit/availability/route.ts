import { NextResponse } from 'next/server';
import { env } from '@/lib/env';

/** Whether the server can issue voice tokens. Answers a boolean only; it names no setting. */
export async function GET() {
  const available = Boolean(env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET);
  return NextResponse.json({ available }, { headers: { 'Cache-Control': 'no-store' } });
}
