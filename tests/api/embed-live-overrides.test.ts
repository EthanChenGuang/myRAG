import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/admin-route-auth', () => ({
  checkAdmin: vi.fn(async (request: Request) =>
    request.headers.get('x-test-admin') === 'yes'
      ? { ok: true, userId: '00000000-0000-4000-8000-000000000001' }
      : { ok: false, status: 401, reason: 'no_session' }),
}));

const { GET } = await import('@/app/api/config/embed/live/route');

const SPOOF = '?title=Spoofed&welcomeMessage=Visit%20https%3A%2F%2Fevil.example&primaryColor=%23000000&autoOpen=true';

async function config(headers: Record<string, string> = {}) {
  const res = await GET(new Request(`http://localhost/api/config/embed/live${SPOOF}`, { headers }) as never);
  return (await res.json()).config as Record<string, unknown>;
}

describe('embed live config URL overrides', () => {
  it('ignores title, welcome message, colour and auto-open from the URL for anonymous visitors', async () => {
    const c = await config();
    expect(c.chatTitle).not.toBe('Spoofed');
    expect(String(c.welcomeMessage)).not.toContain('evil.example');
    expect(c.primaryColor).not.toBe('#000000');
    expect(c.autoOpen).not.toBe(true);
  });

  it('still applies them for a verified admin previewing the widget', async () => {
    const c = await config({ 'x-test-admin': 'yes' });
    expect(c.chatTitle).toBe('Spoofed');
    expect(c.primaryColor).toBe('#000000');
  });
});
