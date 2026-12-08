import { NextResponse } from 'next/server';
import { queueConfigFromProcessEnv } from '@/lib/rag';
import { requireSessionUser } from '@/lib/session-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Whether temporary attachments other than plain text can be parsed (RAG_PARSER_ALLOW_CLOUD); the upload menu reads it. */
export async function GET(): Promise<NextResponse> {
  const auth = await requireSessionUser('[ProcessDocument]');
  if ('response' in auth) return auth.response;
  return NextResponse.json(
    { cloudParsing: queueConfigFromProcessEnv().parserAllowCloud },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
