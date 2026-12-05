import { internalApiKeyMatches } from '@/lib/internal-api-key';

/** The header the scheduler sends the keep-warm secret in; `Authorization: Bearer <secret>` (Vercel Cron) is accepted too. */
export const KEEP_WARM_SECRET_HEADER = 'x-keep-warm-secret';
export const KEEP_WARM_MIN_SECRET_LENGTH = 32;
const WARM_TIMEOUT_MS = 3000;

export type KeepWarmSupabaseState = 'ok' | 'unreachable' | 'not_configured';

export interface KeepWarmDeps {
  enabled: () => boolean;
  secret: () => string;
  warm: () => Promise<{ supabase: KeepWarmSupabaseState }>;
  now: () => number;
  log: (line: string, fields: Record<string, unknown>) => void;
}

let served = false;

/** What Next.js answers today for GET or HEAD on a route that exports only POST (auto-implement-methods.js). */
export function methodNotAllowed(): Response {
  return new Response(null, { status: 405 });
}

/**
 * Loads the modules the chat scope resolution imports lazily and opens a connection to the Supabase origin through its public health
 * endpoint. It reads and writes no row, calls no auth user lookup, no retrieval and no model.
 */
async function defaultWarm(): Promise<{ supabase: KeepWarmSupabaseState }> {
  const [{ getSupabaseAdmin }] = await Promise.all([
    import('@/lib/supabase'),
    import('@/lib/supabase/server'),
    import('@/lib/auth/organization-handler'),
  ]);
  getSupabaseAdmin();
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');
  const apikey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
  if (!base || !apikey) return { supabase: 'not_configured' };
  try {
    const response = await fetch(`${base}/auth/v1/health`, {
      method: 'GET',
      headers: { apikey },
      cache: 'no-store',
      signal: AbortSignal.timeout(WARM_TIMEOUT_MS),
    });
    await response.body?.cancel();
    return { supabase: response.ok ? 'ok' : 'unreachable' };
  } catch {
    return { supabase: 'unreachable' };
  }
}

const defaults: KeepWarmDeps = {
  enabled: () => process.env.RAG_KEEP_WARM === 'true',
  secret: () => process.env.RAG_KEEP_WARM_SECRET ?? '',
  warm: defaultWarm,
  now: () => Date.now(),
  log: (line, fields) => console.log(line, fields),
};

function presented(req: Request): string | null {
  const header = req.headers.get(KEEP_WARM_SECRET_HEADER);
  const authorization = req.headers.get('authorization');
  if (header) return header;
  const match = authorization ? /^Bearer (.+)$/.exec(authorization) : null;
  return match ? match[1] : null;
}

/**
 * GET and HEAD on /api/chat: with RAG_KEEP_WARM=true and the secret (at least 32 characters) it warms the function that serves
 * POST /api/chat and answers 204. Every other request, the switch off included, gets the plain 405 that a POST-only route answers.
 */
export async function handleKeepWarm(req: Request, overrides: Partial<KeepWarmDeps> = {}): Promise<Response> {
  const deps: KeepWarmDeps = { ...defaults, ...overrides };
  // Read the headers first on every request, so the build never treats this handler as static
  const provided = presented(req);
  if (!deps.enabled()) return methodNotAllowed();
  const expected = deps.secret();
  if (expected.length < KEEP_WARM_MIN_SECRET_LENGTH || !internalApiKeyMatches(provided, expected)) return methodNotAllowed();

  const coldStart = !served;
  served = true;
  const started = deps.now();
  let supabase: KeepWarmSupabaseState;
  try {
    supabase = (await deps.warm()).supabase;
  } catch {
    supabase = 'unreachable';
  }
  deps.log('[Keep Warm] ping', { coldStart, ms: Math.max(0, deps.now() - started), supabase });
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

/** Today's automatic OPTIONS answer of a POST-only route; exporting GET would otherwise add GET and HEAD to Allow. */
export function postOnlyOptions(): Response {
  return new Response(null, { status: 204, headers: { Allow: 'OPTIONS, POST' } });
}
