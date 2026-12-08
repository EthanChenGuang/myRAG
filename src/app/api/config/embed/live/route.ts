import { NextRequest, NextResponse } from 'next/server';
import { env } from '@/lib/env';
import { checkAdmin } from '@/lib/admin-route-auth';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    // Get base configuration from environment
    const baseConfig = {
      embedEnabled: env.NEXT_PUBLIC_EMBED_ENABLED === 'true',
      appName: env.NEXT_PUBLIC_APP_NAME,
      chatTitle: env.NEXT_PUBLIC_EMBED_TITLE,
      welcomeMessage: env.NEXT_PUBLIC_EMBED_GREETING,
      primaryColor: env.NEXT_PUBLIC_EMBED_PRIMARY_COLOR,
      chatPosition: env.NEXT_PUBLIC_EMBED_POSITION,
      autoOpen: env.NEXT_PUBLIC_EMBED_AUTO_OPEN === 'true',
      allowedDomains: env.NEXT_PUBLIC_EMBED_ALLOWED_DOMAINS ? 
        env.NEXT_PUBLIC_EMBED_ALLOWED_DOMAINS.split(',').map((d: string) => d.trim()) : [],
      requireAuth: env.EMBED_REQUIRE_AUTH === 'true',
      showSuggestions: env.NEXT_PUBLIC_SHOW_SUGGESTIONS !== 'false',
    };

    // URL overrides are a preview tool for a verified admin. For everyone else the window shows the server
    // configuration, so a crafted link cannot put its own title or welcome text in a customer's chat window.
    const liveConfig = { ...baseConfig };
    const admin = searchParams.size > 0 ? await checkAdmin(request) : { ok: false as const };

    if (admin.ok) {
      if (searchParams.get('title')) {
        liveConfig.chatTitle = searchParams.get('title')!;
      }
      if (searchParams.get('welcomeMessage')) {
        liveConfig.welcomeMessage = searchParams.get('welcomeMessage')!;
      }
      if (searchParams.get('primaryColor')) {
        liveConfig.primaryColor = searchParams.get('primaryColor')!;
      }
      if (searchParams.get('position')) {
        liveConfig.chatPosition = searchParams.get('position')!;
      }
      if (searchParams.get('autoOpen')) {
        liveConfig.autoOpen = searchParams.get('autoOpen') === 'true';
      }
      if (searchParams.get('showSuggestions')) {
        liveConfig.showSuggestions = searchParams.get('showSuggestions') === 'true';
      }
    }

    if (!baseConfig.embedEnabled && admin.ok) {
      console.warn('[Embed] live config served for preview while NEXT_PUBLIC_EMBED_ENABLED is not "true"');
    }

    // Only a verified admin previews the widget while it is turned off; visitors get the unavailable screen.
    liveConfig.embedEnabled = baseConfig.embedEnabled || admin.ok;

    return NextResponse.json({
      success: true,
      config: liveConfig,
    });
  } catch (error) {
    console.error('[Embed] live config failed (check NEXT_PUBLIC_EMBED_ENABLED and the NEXT_PUBLIC_EMBED_* settings):', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({
      success: false,
      error: 'Failed to load live configuration',
    }, { status: 500 });
  }
} 