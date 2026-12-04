export const KEEP_WARM_SECRET_HEADER = 'x-keep-warm-secret';
export const KEEP_WARM_MIN_SECRET_LENGTH = 32;

export type KeepWarmSupabaseState = 'ok' | 'unreachable' | 'not_configured';

export interface KeepWarmDeps {
  enabled: () => boolean;
  secret: () => string;
  warm: () => Promise<{ supabase: KeepWarmSupabaseState }>;
  now: () => number;
  log: (line: string, fields: Record<string, unknown>) => void;
}

export function methodNotAllowed(): Response {
  return new Response(null, { status: 405 });
}

export async function handleKeepWarm(_req: Request, _deps?: Partial<KeepWarmDeps>): Promise<Response> {
  return methodNotAllowed();
}
