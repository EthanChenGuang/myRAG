import { describe, expect, test } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { main } from '@/lib/rag/sync/cli';
import { parseVectorSyncAccessReadiness } from '@/lib/rag/sync/access-readiness';

// Plan 07-54 (IW-2): `rag:vector-sync status` prints the 0748 readiness line after the target lines.

const STATUS_ROWS = (['weaviate', 'qdrant'] as const).map((target) => ({
  target,
  enabled: target === 'qdrant',
  pending: 0,
  leased: 0,
  dead: 0,
  oldest_pending_seconds: null,
}));

function rpc(readiness: RpcResponse): RpcClient {
  return {
    rpc(fn) {
      const answer: RpcResponse =
        fn === 'rag_vector_sync_status' ? { data: STATUS_ROWS, error: null } : fn === 'rag_vector_sync_access_readiness' ? readiness : { data: null, error: { message: 'unexpected' } };
      const req: RpcRequest = { abortSignal: () => req, then: (ok, bad) => Promise.resolve(answer).then(ok, bad) };
      return req;
    },
  };
}

async function status(readiness: RpcResponse): Promise<{ code: number; out: string[]; err: string[] }> {
  const out: string[] = [];
  const err: string[] = [];
  const code = await main(['vector-sync', 'status'], { out: (l) => out.push(l), err: (l) => err.push(l) }, { rpc: rpc(readiness) });
  return { code, out, err };
}

describe('rag:vector-sync status: access groups line', () => {
  test('ready: the line follows the target lines and the exit code is 0', async () => {
    const { code, out } = await status({ data: [{ ready: true, reasons: [], objects: [] }], error: null });
    expect(code).toBe(0);
    expect(out).toHaveLength(3);
    expect(out[2]).toBe('[Vector Sync] access groups: ready');
  });

  test('not ready: codes, object names and the repair; exit 1', async () => {
    const { code, out } = await status({
      data: [
        {
          ready: false,
          reasons: ['trigger_ignores_access_groups', 'trigger_ignores_access_groups'],
          objects: ['rag_vector_sync_chunks_update', 'rag_vector_sync_documents_update'],
        },
      ],
      error: null,
    });
    expect(code).toBe(1);
    expect(out.at(-1)).toBe(
      '[Vector Sync] access groups: not ready: trigger_ignores_access_groups (rag_vector_sync_chunks_update, rag_vector_sync_documents_update); ' +
        're-run supabase/migrations/0742_vector_sync_access_groups.sql',
    );
  });

  test('function missing on an older database: not available, exit code unchanged', async () => {
    for (const errorCode of ['PGRST202', '42883']) {
      const { code, out } = await status({ data: null, error: { message: 'missing', code: errorCode } });
      expect(code).toBe(0);
      expect(out.at(-1)).toBe('[Vector Sync] access groups: not available');
    }
  });

  test('another error fails the command like any other status error', async () => {
    const { code, err } = await status({ data: null, error: { message: 'permission denied', code: '42501' } });
    expect(code).toBe(1);
    expect(err.join('\n')).not.toContain('permission denied');
  });
});

describe('parseVectorSyncAccessReadiness', () => {
  test('maps the row, a single object answer and drops values outside [a-z0-9_]', () => {
    expect(parseVectorSyncAccessReadiness({ data: { ready: true, reasons: [], objects: [] }, error: null })).toEqual({ state: 'ready', reasons: [], objects: [] });
    expect(
      parseVectorSyncAccessReadiness({ data: [{ ready: false, reasons: ['column_missing', 'Bad!'], objects: ['documents', 'a.b'] }], error: null }),
    ).toEqual({ state: 'not_ready', reasons: ['column_missing'], objects: ['documents'] });
    expect(parseVectorSyncAccessReadiness({ data: [{}], error: null })).toBeNull();
    expect(parseVectorSyncAccessReadiness({ data: null, error: { message: 'x', code: 'XX000' } })).toBeNull();
  });
});
