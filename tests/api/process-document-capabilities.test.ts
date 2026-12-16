import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

const session = vi.hoisted(() => ({ signedIn: true, cloud: true }));
vi.mock('@/lib/session-auth', async () => {
  const { NextResponse } = await import('next/server');
  return {
    requireSessionUser: async () =>
      session.signedIn ? { user: { id: 'u1' }, getUser: async () => ({ id: 'u1' }) } : { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) },
  };
});
vi.mock('@/lib/rag', () => ({ queueConfigFromProcessEnv: () => ({ parserAllowCloud: session.cloud }) }));

// Verify 2026-12-08 (finance): the temporary upload was offered for every file type while RAG_PARSER_ALLOW_CLOUD=false,
// so a PDF was refused only after the upload.
describe('temporary uploads follow the server cloud-parsing switch', () => {
  beforeEach(() => { session.signedIn = true; session.cloud = true; });

  it('GET /api/process-document/capabilities reports the switch to a signed-in user', async () => {
    const { GET } = await import('@/app/api/process-document/capabilities/route');
    expect(await (await GET()).json()).toEqual({ cloudParsing: true });
    session.cloud = false;
    const off = await GET();
    expect(off.headers.get('Cache-Control')).toBe('no-store');
    expect(await off.json()).toEqual({ cloudParsing: false });
  });

  it('answers 401 without a session', async () => {
    session.signedIn = false;
    const { GET } = await import('@/app/api/process-document/capabilities/route');
    expect((await GET()).status).toBe(401);
  });

  it('the upload menu accepts plain text only and says so while cloud parsing is off', () => {
    const button = read('src/components/ui/unified-upload-button.tsx');
    expect(button).toMatch(/fetch\('\/api\/process-document\/capabilities'/);
    expect(button).toMatch(/accept=\{cloudParsing === false \? PLAIN_TEXT_DOC_TYPES\.join\(','\) : SUPPORTED_DOC_TYPES\.join\(','\)\}/);
    expect(button).toMatch(/cloudParsing === false && \([\s\S]*?t\('tempDocPlainTextHint'\)/);
  });

  it('every translation file carries the hint', () => {
    const files = readdirSync(path.join(root, 'src/translations')).filter((f) => /^[a-z]{2}\.ts$/.test(f));
    for (const file of files) expect(read(`src/translations/${file}`), file).toMatch(/\n  tempDocPlainTextHint: "[^"]+",/);
  });
});
