import { describe, expect, it } from 'vitest';
import { loadVoiceCalcSources } from '@/lib/rag/calc/voice-sources';
import { mintAccessScope } from '@/lib/rag/tenant/access';
import { mintScope, withAccess } from '@/lib/rag/tenant/scope';

const USER = '00000000-0000-4000-8000-0000000000a1';
const CHUNK = '00000000-0000-4000-8000-0000000000c1';
const DOC = '00000000-0000-4000-8000-0000000000d1';

interface Call { table: string; overlaps: Array<{ column: string; keys: readonly string[] }> }

function fakeAdmin(calls: Call[]) {
  return {
    from(table: string) {
      const call: Call = { table, overlaps: [] };
      calls.push(call);
      const q = {
        select: () => q,
        eq: () => q,
        is: () => q,
        in: () => q,
        overlaps: (column: string, keys: readonly string[]) => {
          call.overlaps.push({ column, keys });
          return q;
        },
        abortSignal: async () =>
          table === 'document_chunks'
            ? { data: [{ id: CHUNK, document_id: DOC, content: 'north 120 units' }], error: null }
            : { data: [{ id: DOC }], error: null },
      };
      return q;
    },
  };
}

describe('WR-01: voice-calc source reads honour the caller access groups', () => {
  const sources = [{ alias: 'S1', chunk_id: CHUNK }];

  it('adds the access_groups overlap to the chunk and document reads for a keys scope', async () => {
    const calls: Call[] = [];
    const scope = withAccess(mintScope('personal', USER, null), mintAccessScope('keys', ['all']));
    await loadVoiceCalcSources(scope, sources, { admin: fakeAdmin(calls) as never });
    expect(calls.map((c) => c.table)).toEqual(['document_chunks', 'documents']);
    for (const c of calls) expect(c.overlaps).toEqual([{ column: 'access_groups', keys: ['all'] }]);
  });

  it('sends no access predicate for off and admin_all scopes (requests unchanged)', async () => {
    for (const mode of ['off', 'admin_all'] as const) {
      const calls: Call[] = [];
      const scope = withAccess(mintScope('personal', USER, null), mintAccessScope(mode, []));
      const texts = await loadVoiceCalcSources(scope, sources, { admin: fakeAdmin(calls) as never });
      expect(texts.get('S1')).toBe('north 120 units');
      for (const c of calls) expect(c.overlaps).toEqual([]);
    }
  });
});
