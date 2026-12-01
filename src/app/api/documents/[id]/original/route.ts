import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { parseSourcePage, resolveOpenableOriginals, signOriginal, sourceLinksEnabled, sourceLinksLimits } from '@/lib/rag';

export const runtime = 'nodejs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REQUEST_TIMEOUT_MS = 15_000;
const NO_STORE = 'private, no-store';
/** WR-01: relative, so the browser resolves it against the URL it requested; a forwarded Host header cannot move it to another origin. */
const REFUSAL_LOCATION = '/source-unavailable';

/** D-15: one answer for every reason, so the response says nothing about whether, or where, the document exists. */
function refuse(reason: string): Response {
  console.warn('[Source Links] open refused', { reason });
  return new NextResponse(null, {
    status: 303,
    headers: {
      Location: REFUSAL_LOCATION,
      'Cache-Control': NO_STORE,
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex',
    },
  });
}

async function sessionUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  const id = data?.user?.id;
  return typeof id === 'string' && UUID_RE.test(id) ? id.toLowerCase() : null;
}

/**
 * GEN-18 (D-02): opens the stored original of a document for a signed-in user, by a 302 to a short-lived signed URL. The tenant and
 * access are decided from the document row on every request; the only inputs are the path id and `?page=N`.
 */
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!sourceLinksEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: { 'Cache-Control': NO_STORE } });
  }
  try {
    const { id } = await context.params;
    if (typeof id !== 'string' || !UUID_RE.test(id)) return refuse('invalid_id');

    let userId: string | null;
    try {
      userId = await sessionUserId();
    } catch {
      return refuse('session_unavailable');
    }
    if (userId === null) return refuse('no_session');

    const page = parseSourcePage(request.nextUrl.searchParams.get('page'), sourceLinksLimits().maxPage);
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]);
    const originals = await resolveOpenableOriginals({ documentIds: [id], userId, signal });
    const original = originals.get(id.toLowerCase());
    if (!original) return refuse('not_openable');

    const target = await signOriginal(original, { page, signal });
    if (target === null) return refuse('sign_failed');

    return new NextResponse(null, {
      status: 302,
      headers: {
        Location: target,
        'Cache-Control': NO_STORE,
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex',
      },
    });
  } catch {
    return refuse('unexpected');
  }
}
