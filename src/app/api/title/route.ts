import { NextRequest, NextResponse } from 'next/server';
import { generateBasicTitle, generateSmartTitle } from '@/lib/title-generator';
import { DBMessage } from '@/types/chat';
import { requireSessionUser } from '@/lib/session-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * API route for generating chat titles server-side
 * This runs on the server where API keys are available
 */
const STORE_RETRY_MS = 1500;

/** N1: the browser may be gone before the title arrives. Replaces only the placeholder, so a renamed chat keeps its name. */
async function storeTitle(chatId: string, userId: string, title: string): Promise<void> {
  try {
    const { createClient } = await import('@/lib/supabase/server');
    const supabase = await createClient();
    for (let attempt = 0; attempt < 2; attempt++) {
      // The chat row can still be on its way: the title request starts before the insert.
      if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, STORE_RETRY_MS));
      const { data, error } = await supabase
        .from('chats')
        .update({ title })
        .eq('id', chatId)
        .eq('user_id', userId)
        .eq('title', 'New Chat')
        .select('id');
      if (error) {
        console.error('[Title API] Storing the title failed');
        return;
      }
      if (Array.isArray(data) && data.length > 0) return;
    }
  } catch {
    console.error('[Title API] Storing the title failed');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireSessionUser('[Title API]');
  if ('response' in auth) return auth.response;
  try {
    const body = await request.json();
    const { messages, chatId } = body;

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json(
        { error: 'Invalid request: messages array required' },
        { status: 400 }
      );
    }

    // Generate title using AI (server-side where API keys are available)
    const title = await generateSmartTitle(messages as DBMessage[]);

    if (typeof chatId === 'string' && chatId.length > 0 && chatId.length <= 128) {
      const stored = title && title.trim() && title.trim() !== 'New Chat' ? title.trim() : generateBasicTitle(messages as DBMessage[]);
      if (stored && stored !== 'New Chat') await storeTitle(chatId, auth.user.id, stored);
    }

    return NextResponse.json({ title });
  } catch (error) {
    console.error('[Title API] Error generating title:', error);

    return NextResponse.json(
      {
        error: 'Failed to generate title',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
