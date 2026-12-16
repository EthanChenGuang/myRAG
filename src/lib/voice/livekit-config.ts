import { env } from '@/lib/env';

/** True when the server holds the three LiveKit settings voice mode needs; values are never exposed. */
export function livekitConfigured(): boolean {
  return Boolean(env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET && env.LIVEKIT_URL);
}
