import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it } from 'vitest';
import { env } from '@/lib/env';

const mutableEnv = env as unknown as Record<string, string | undefined>;
const saved = { key: mutableEnv.LIVEKIT_API_KEY, secret: mutableEnv.LIVEKIT_API_SECRET, url: mutableEnv.LIVEKIT_URL };
const ROOT = path.resolve(__dirname, '..', '..');

afterEach(() => {
  mutableEnv.LIVEKIT_API_KEY = saved.key;
  mutableEnv.LIVEKIT_API_SECRET = saved.secret;
  mutableEnv.LIVEKIT_URL = saved.url;
});

function unconfigure() {
  mutableEnv.LIVEKIT_API_KEY = '';
  mutableEnv.LIVEKIT_API_SECRET = '';
  mutableEnv.LIVEKIT_URL = '';
}

describe('voice without LiveKit configuration', () => {
  it('the token route answers a structured 503, not 500', async () => {
    unconfigure();
    const { GET } = await import('@/app/api/livekit/token/route');
    const response = await GET(new NextRequest('http://localhost/api/livekit/token'));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'voice_unavailable', reason: 'livekit_not_configured' });
  });

  it('the status route reports unavailable without naming any setting value', async () => {
    unconfigure();
    const { GET } = await import('@/app/api/livekit/status/route');
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ available: false });
  });

  it('the status route reports available when the three settings are present', async () => {
    mutableEnv.LIVEKIT_API_KEY = 'placeholder-key';
    mutableEnv.LIVEKIT_API_SECRET = 'placeholder-secret';
    mutableEnv.LIVEKIT_URL = 'wss://livekit.example.invalid';
    const { GET } = await import('@/app/api/livekit/status/route');
    expect(await (await GET()).json()).toEqual({ available: true });
  });

  it('the chat input shows the voice-mode entry only when voice is available', () => {
    const input = fs.readFileSync(path.join(ROOT, 'src/components/ui/chat-input.tsx'), 'utf8');
    expect(input).toMatch(/const showVoiceMode = VOICE_MODE_ENABLED && voiceAvailable;/);
    expect(input).toMatch(/showVoiceMode\s*&&\s*\(\s*<VoiceEndButton/);
  });
});
