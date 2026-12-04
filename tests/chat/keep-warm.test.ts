import { describe, expect, it, vi } from 'vitest';
import { handleKeepWarm, KEEP_WARM_SECRET_HEADER, type KeepWarmDeps } from '@/lib/chat/keep-warm';

const SECRET = 'k'.repeat(40);

function deps(overrides: Partial<KeepWarmDeps> = {}) {
  const warm = vi.fn(async () => ({ supabase: 'ok' as const }));
  const log = vi.fn();
  const clock = [1000];
  const all: KeepWarmDeps = {
    enabled: () => true,
    secret: () => SECRET,
    warm,
    now: () => (clock[0] += 25),
    log,
    ...overrides,
  };
  return { all, warm: (overrides.warm ?? warm) as ReturnType<typeof vi.fn>, log: (overrides.log ?? log) as ReturnType<typeof vi.fn> };
}

function request(method: 'GET' | 'HEAD', headers: Record<string, string> = {}) {
  return new Request('https://app.invalid/api/chat', { method, headers });
}

/** Today's answer of Next.js to GET or HEAD on a route that exports only POST (auto-implement-methods.js). */
async function expectTodays405(response: Response) {
  const today = new Response(null, { status: 405 });
  expect(response.status).toBe(405);
  expect(await response.text()).toBe('');
  expect([...response.headers.entries()]).toEqual([...today.headers.entries()]);
}

describe('handleKeepWarm refusals answer exactly as today', () => {
  it('switch off: the correct secret still gets the plain 405 and nothing runs', async () => {
    const d = deps({ enabled: () => false });
    await expectTodays405(await handleKeepWarm(request('GET', { [KEEP_WARM_SECRET_HEADER]: SECRET }), d.all));
    expect(d.warm).not.toHaveBeenCalled();
    expect(d.log).not.toHaveBeenCalled();
  });

  it.each([
    ['no secret header', {}],
    ['a wrong secret', { [KEEP_WARM_SECRET_HEADER]: 'x'.repeat(40) }],
    ['a wrong bearer token', { authorization: `Bearer ${'x'.repeat(40)}` }],
    ['the secret as a bare authorization value', { authorization: SECRET }],
    ['an empty header', { [KEEP_WARM_SECRET_HEADER]: '' }],
  ])('switch on with %s: plain 405, nothing runs', async (_label, headers) => {
    const d = deps();
    await expectTodays405(await handleKeepWarm(request('GET', headers as Record<string, string>), d.all));
    expect(d.warm).not.toHaveBeenCalled();
    expect(d.log).not.toHaveBeenCalled();
  });

  it('a configured secret shorter than 32 characters refuses even a matching header', async () => {
    const short = 's'.repeat(31);
    const d = deps({ secret: () => short });
    await expectTodays405(await handleKeepWarm(request('GET', { [KEEP_WARM_SECRET_HEADER]: short }), d.all));
    expect(d.warm).not.toHaveBeenCalled();
  });

  it('an unset secret refuses an empty bearer token', async () => {
    const d = deps({ secret: () => '' });
    await expectTodays405(await handleKeepWarm(request('GET', { authorization: 'Bearer ' }), d.all));
    expect(d.warm).not.toHaveBeenCalled();
  });
});

describe('handleKeepWarm with the switch on and the secret', () => {
  it.each([
    ['the secret header', { [KEEP_WARM_SECRET_HEADER]: SECRET }],
    ['a bearer token (Vercel Cron sends CRON_SECRET this way)', { authorization: `Bearer ${SECRET}` }],
  ])('answers 204 with no body after warming once (%s)', async (_label, headers) => {
    const d = deps();
    const response = await handleKeepWarm(request('GET', headers), d.all);
    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(d.warm).toHaveBeenCalledTimes(1);
  });

  it('logs one line with booleans, numbers and a fixed word only', async () => {
    const d = deps();
    await handleKeepWarm(request('HEAD', { [KEEP_WARM_SECRET_HEADER]: SECRET }), d.all);
    expect(d.log).toHaveBeenCalledTimes(1);
    const [line, fields] = d.log.mock.calls[0];
    expect(line).toBe('[Keep Warm] ping');
    expect(Object.keys(fields).sort()).toEqual(['coldStart', 'ms', 'supabase']);
    expect(typeof fields.coldStart).toBe('boolean');
    expect(typeof fields.ms).toBe('number');
    expect(fields.supabase).toBe('ok');
    expect(JSON.stringify(fields)).not.toContain(SECRET);
  });

  it('a failing warm-up still answers 204 and reports the connection as unreachable', async () => {
    const d = deps({ warm: vi.fn(async () => { throw new Error('boom'); }) });
    const response = await handleKeepWarm(request('GET', { [KEEP_WARM_SECRET_HEADER]: SECRET }), d.all);
    expect(response.status).toBe(204);
    expect(d.log.mock.calls[0][1].supabase).toBe('unreachable');
  });
});
