import { afterEach, describe, expect, it, vi } from 'vitest';

// The config UI is a local tool (npm run config); a deployment serves no copy of it and must not answer 500.
describe('/config-ui route', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.doUnmock('fs');
  });

  it('answers 404 in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const { GET } = await import('@/app/config-ui/route');
    const response = await GET();
    expect(response.status).toBe(404);
  });

  it('answers 404 when the page is not in the build', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.doMock('fs', async (importOriginal) => {
      const actual = await importOriginal<typeof import('fs')>();
      const missing = Object.assign(new Error('missing'), { code: 'ENOENT' });
      return { ...actual, promises: { ...actual.promises, readFile: async () => Promise.reject(missing) } };
    });
    const { GET } = await import('@/app/config-ui/route');
    const response = await GET();
    expect(response.status).toBe(404);
  });

  it('still serves the page in development (unchanged)', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const { GET } = await import('@/app/config-ui/route');
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/html');
  });
});
