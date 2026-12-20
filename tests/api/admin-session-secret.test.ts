import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ADMIN_A = '00000000-0000-4000-8000-0000000000a1';
const ORG = '00000000-0000-4000-8000-00000000c001';
const NOW_MS = 1_765_000_000_000;
const DERIVED_FROM_SETUP_KEY = `${ADMIN_A}.1765043200.UL2m4HEUCTVVPKXa6yCb2tA2JCjZACTCvIppbXu-63I`;
const DEDICATED = 'dedicated-admin-session-secret-0123456789abcdef';
const SERVICE_KEY_SHAPED = 'sb_secret_placeholderplaceholderplaceholder00';

const savedSecret = process.env.ADMIN_SESSION_SECRET;

async function loadSession(adminSessionSecret?: string) {
  vi.resetModules();
  if (adminSessionSecret === undefined) delete process.env.ADMIN_SESSION_SECRET;
  else process.env.ADMIN_SESSION_SECRET = adminSessionSecret;
  return import('@/lib/admin-session');
}

function logged(): string {
  return JSON.stringify([...vi.mocked(console.warn).mock.calls, ...vi.mocked(console.log).mock.calls, ...vi.mocked(console.error).mock.calls]);
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.doUnmock('@/lib/supabase');
  vi.doUnmock('@/lib/supabase/server');
  vi.doUnmock('@/lib/deployment-mode');
  if (savedSecret === undefined) delete process.env.ADMIN_SESSION_SECRET;
  else process.env.ADMIN_SESSION_SECRET = savedSecret;
});

describe('admin_session signing key', () => {
  it.each([
    ['the proxy placeholder', 'proxy-injected', 'secret_placeholder'],
    ['the plain placeholder', 'placeholder', 'secret_placeholder'],
    ['a placeholder with other case and spaces', '  Proxy-Injected ', 'secret_placeholder'],
    ['a 31-character key', 'k'.repeat(31), 'secret_too_short'],
    ['an empty key', '', 'secret_missing'],
  ])('%s is refused: nothing is minted or accepted, and only the reason is logged', async (_label, key, reason) => {
    const session = await loadSession();
    expect(session.adminSessionSecretRefusal(key)).toBe(reason);
    expect(session.mintAdminSessionValue(ADMIN_A, { serviceKey: key, nowMs: NOW_MS })).toBeNull();
    const good = session.mintAdminSessionValue(ADMIN_A)!;
    expect(good).toBeTruthy();
    expect(session.verifyAdminSessionValue(good, { serviceKey: key })).toBeNull();
    expect(logged()).toContain('[Admin Session]');
    expect(logged()).toContain(reason);
    if (key.trim()) expect(logged()).not.toContain(JSON.stringify(key.trim()));
  });

  it('a 32-character key is accepted', async () => {
    const session = await loadSession();
    const key = 'k'.repeat(32);
    const value = session.mintAdminSessionValue(ADMIN_A, { serviceKey: key })!;
    expect(session.verifyAdminSessionValue(value, { serviceKey: key })).toEqual({ userId: ADMIN_A });
  });

  it('with ADMIN_SESSION_SECRET unset the signature derived from the service-role key is unchanged byte for byte', async () => {
    const session = await loadSession();
    expect(session.mintAdminSessionValue(ADMIN_A, { nowMs: NOW_MS })).toBe(DERIVED_FROM_SETUP_KEY);
    expect(session.mintAdminSessionValue(ADMIN_A, { nowMs: NOW_MS, serviceKey: 'test-service-role-key-placeholder' })).toBe(
      DERIVED_FROM_SETUP_KEY,
    );
    expect(session.verifyAdminSessionValue(DERIVED_FROM_SETUP_KEY, { nowMs: NOW_MS + 1000 })).toEqual({ userId: ADMIN_A });
  });

  it('an empty ADMIN_SESSION_SECRET keeps the derived signature', async () => {
    const session = await loadSession('');
    expect(session.mintAdminSessionValue(ADMIN_A, { nowMs: NOW_MS })).toBe(DERIVED_FROM_SETUP_KEY);
  });

  it('a set ADMIN_SESSION_SECRET signs instead of the service-role key', async () => {
    const session = await loadSession(DEDICATED);
    const value = session.mintAdminSessionValue(ADMIN_A, { nowMs: NOW_MS })!;
    expect(value).toMatch(new RegExp(`^${ADMIN_A}\\.1765043200\\.`));
    expect(value).not.toBe(DERIVED_FROM_SETUP_KEY);
    expect(session.verifyAdminSessionValue(value, { nowMs: NOW_MS + 1000 })).toEqual({ userId: ADMIN_A });
    expect(session.verifyAdminSessionValue(DERIVED_FROM_SETUP_KEY, { nowMs: NOW_MS + 1000 })).toBeNull();
    expect(logged()).not.toContain(DEDICATED);
  });

  it.each([
    ['a placeholder', 'proxy-injected'],
    ['a short', 'short-admin-session-secret'],
  ])('%s ADMIN_SESSION_SECRET refuses every cookie and does not fall back to the service-role key', async (_label, secret) => {
    const session = await loadSession(secret);
    expect(session.mintAdminSessionValue(ADMIN_A, { nowMs: NOW_MS })).toBeNull();
    expect(session.verifyAdminSessionValue(DERIVED_FROM_SETUP_KEY, { nowMs: NOW_MS + 1000 })).toBeNull();
    expect(logged()).toContain('ADMIN_SESSION_SECRET');
    expect(logged()).not.toContain(secret);
  });
});

describe('admin guard behind a proxy that rewrites Authorization (regression)', () => {
  function fakeAdmin(mode: 'error' | 'throws') {
    const from = vi.fn(() => {
      throw new Error('no lookup expected');
    });
    const rpc = vi.fn(() => {
      throw new Error('no writer expected');
    });
    const getUser = vi.fn(async () => {
      if (mode === 'throws') throw new Error('network');
      return { data: { user: null }, error: { message: 'invalid claim: missing sub claim', status: 403 } };
    });
    return { client: { auth: { getUser }, from, rpc }, from, rpc, getUser };
  }

  async function loadGuard(client: unknown) {
    vi.resetModules();
    delete process.env.ADMIN_SESSION_SECRET;
    vi.doMock('@/lib/supabase', () => ({ getSupabaseAdmin: () => client, getSupabase: () => ({}) }));
    vi.doMock('@/lib/supabase/server', () => ({
      createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
    }));
    vi.doMock('@/lib/deployment-mode', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/deployment-mode')>()),
      getDeploymentMode: () => 'multi-tenant',
      isMultiTenant: () => true,
    }));
    const { setRagDepsForTests } = await import('@/lib/rag/deps');
    setRagDepsForTests({ adminClient: () => client as never });
    return import('@/lib/admin-route-auth');
  }

  const request = () =>
    new Request(`http://localhost/api/rag/admin/attribute-schema?organizationId=${ORG}`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${SERVICE_KEY_SHAPED}` },
    });

  it('a Bearer whose getUser answers an error gives 401 invalid_session with no lookup or writer call', async () => {
    const fake = fakeAdmin('error');
    const { checkAdminOrOrgAdmin } = await loadGuard(fake.client);
    const result = await checkAdminOrOrgAdmin(request(), ORG);
    expect(result).toEqual({ ok: false, status: 401, reason: 'invalid_session' });
    expect(fake.getUser).toHaveBeenCalledWith(SERVICE_KEY_SHAPED);
    expect(fake.from).not.toHaveBeenCalled();
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  it('a Bearer whose getUser throws gives 503 with no lookup or writer call', async () => {
    const fake = fakeAdmin('throws');
    const { checkAdminOrOrgAdmin } = await loadGuard(fake.client);
    const result = await checkAdminOrOrgAdmin(request(), ORG);
    expect(result).toMatchObject({ ok: false, status: 503 });
    expect(fake.from).not.toHaveBeenCalled();
    expect(fake.rpc).not.toHaveBeenCalled();
  });
});
