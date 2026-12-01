import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod/v3';
import { createClient } from '@/lib/supabase/server';
import { resolveOpenableOriginals, sourceLinksEnabled, sourceLinksLimits } from '@/lib/rag';

export const runtime = 'nodejs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REQUEST_TIMEOUT_MS = 15_000;
const NO_STORE = { 'Cache-Control': 'private, no-store' };

type LinkKind = 'pdf' | 'file';

function json(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function emptyLinks(reason: string): NextResponse {
  console.warn('[Source Links] availability unavailable', { reason });
  return json({ links: {} });
}

function invalid(details: Array<{ path: string; message: string }> | string, error = 'Invalid request data'): NextResponse {
  return json({ success: false, error, details }, 400);
}

async function sessionUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  const id = data?.user?.id;
  return typeof id === 'string' && UUID_RE.test(id) ? id.toLowerCase() : null;
}

/**
 * GEN-18 (D-18): which of the given documents the signed-in caller can open now. Absent ids carry no reason; the access check is
 * resolveOpenableOriginals (D-13), unchanged. Nothing is signed and the object store is not read.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!sourceLinksEnabled()) return json({ error: 'Not found' }, 404);

  let userId: string | null;
  try {
    userId = await sessionUserId();
  } catch {
    userId = null;
  }
  if (userId === null) return json({ error: 'Unauthorized' }, 401);

  try {
    let maxIds: number;
    try {
      maxIds = sourceLinksLimits().maxDocumentIds;
    } catch {
      return emptyLinks('config_invalid');
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return invalid('Request body is not valid JSON', 'Failed to parse request body');
    }
    const schema = z.object({ documentIds: z.array(z.string().uuid()).min(1).max(maxIds) });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return invalid(parsed.error.errors.map((issue) => ({ path: issue.path.join('.'), message: issue.message })));
    }

    const ids = [...new Set(parsed.data.documentIds.map((id) => id.toLowerCase()))];
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]);
    const originals = await resolveOpenableOriginals({ documentIds: ids, userId, signal });

    const links: Record<string, { kind: LinkKind }> = {};
    for (const id of ids) {
      const original = originals.get(id);
      if (original) links[id] = { kind: original.kind };
    }
    return json({ links });
  } catch {
    return emptyLinks('unexpected');
  }
}
