import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const NUL = String.fromCharCode(0);
const USER = '00000000-0000-4000-8000-0000000022a1';

type Row = Record<string, unknown>;
const inserts: Array<{ table: string; rows: Row[] }> = [];

/** A client that answers like PostgreSQL: any U+0000 in an inserted row fails with 22P05, as the finance chunk write did. */
function recordingAdmin() {
  return {
    from(table: string) {
      let response: { data: unknown; error: { code: string; message: string } | null } = { data: null, error: null };
      const builder = {
        insert(value: Row | Row[]) {
          const rows = Array.isArray(value) ? value : [value];
          inserts.push({ table, rows });
          if (JSON.stringify(rows).includes('\\u0000')) response = { data: null, error: { code: '22P05', message: 'unsupported Unicode escape sequence' } };
          return builder;
        },
        delete: () => builder,
        match: () => builder,
        then: (ok: (value: unknown) => unknown, bad?: (reason: unknown) => unknown) => Promise.resolve(response).then(ok, bad),
      };
      return builder;
    },
  };
}

async function loadStoreDocument() {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:1');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'placeholder-anon');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'placeholder-service');
  vi.doMock('@supabase/supabase-js', () => ({ createClient: () => recordingAdmin() }));
  const { storeDocument } = await vi.importActual<typeof import('@/lib/supabase')>('@/lib/supabase');
  return storeDocument;
}

const rowsOf = (table: string) => inserts.filter((insert) => insert.table === table).flatMap((insert) => insert.rows);

beforeEach(() => {
  inserts.length = 0;
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.doUnmock('@supabase/supabase-js');
});

describe('legacy storeDocument (src/lib/supabase.ts): U+0000 never reaches PostgreSQL (22P05)', () => {
  test('strips U+0000 from the document and chunk rows and logs nul_removed with counts only', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const storeDocument = await loadStoreDocument();
    const chunk = { content: `alpha${NUL.repeat(1719)} beta`, embedding: [0.1, 0.2] };
    const id = await storeDocument(`neutral${NUL}.md`, `alpha${NUL} beta`, [chunk], { user_id: USER, label: `x${NUL}y` });
    expect(typeof id).toBe('string');
    for (const insert of inserts) expect(JSON.stringify(insert.rows)).not.toContain('\\u0000');
    expect(rowsOf('documents')[0]).toMatchObject({ filename: 'neutral.md', content: 'alpha beta', metadata: { label: 'xy' } });
    expect(rowsOf('document_chunks')[0]).toMatchObject({ content: 'alpha beta', metadata: { document_title: 'neutral.md', label: 'xy' } });
    const logged = warn.mock.calls.find((call) => String(call[0]).includes('nul_removed'));
    expect(logged).toBeDefined();
    expect(JSON.stringify(logged)).not.toContain('alpha');
  });

  test('without U+0000 the rows are written exactly as before and nothing is logged', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const storeDocument = await loadStoreDocument();
    const chunk = { content: 'A neutral synthetic sentence.', embedding: [0.1, 0.2] };
    await storeDocument('neutral.md', 'A neutral synthetic sentence.', [chunk], { user_id: USER, label: 'kept' });
    expect(rowsOf('documents')[0]).toMatchObject({ filename: 'neutral.md', content: 'A neutral synthetic sentence.', metadata: { label: 'kept' } });
    expect(rowsOf('document_chunks')[0]).toMatchObject({ content: 'A neutral synthetic sentence.', embedding: [0.1, 0.2], metadata: { document_title: 'neutral.md', label: 'kept' } });
    expect(warn.mock.calls.some((call) => String(call[0]).includes('nul_removed'))).toBe(false);
  });
});
