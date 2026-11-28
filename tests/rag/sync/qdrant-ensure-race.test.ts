import { describe, expect, it } from 'vitest';
import { QDRANT_PAYLOAD_INDEXES } from '@/lib/rag/backend/qdrant/collection';
import { qdrantCollectionName } from '@/lib/rag/backend/tenant-key';
import { drainUntilEmpty } from '@/lib/rag/sync/drain';
import { createQdrantStore } from '@/lib/rag/sync/stores/qdrant';
import { createFakeQdrantClient } from '../backend/qdrant-fake-client';
import { createFakeRpc, fakeClock, type FakeRpc } from './fake-rpc';

const PROFILE = 'p1';
const COLLECTION = qdrantCollectionName(PROFILE);
const quiet = { sink: () => undefined, trace: false as const };

function docId(n: number): string {
  return `00000000-0000-4000-8000-d${n.toString(16).padStart(11, '0')}`;
}

function chunkId(doc: number, n: number): string {
  return `00000000-0000-4000-${(0x8000 + doc).toString(16)}-${n.toString(16).padStart(12, '0')}`;
}

/** One canary file: its own outbox and Supabase rows (its own PGlite), one tenant, two documents. */
function fileRpc(tenantKey: string, firstDoc: number): FakeRpc {
  const rpc = createFakeRpc(fakeClock());
  for (const n of [firstDoc, firstDoc + 1]) {
    rpc.addDocument(
      { id: docId(n), tenant_key: tenantKey },
      [1, 2].map((i) => ({ id: chunkId(n, i), document_id: docId(n), tenant_key: tenantKey, vector: [1, 0, i / 10], lexical_text: `token${i}`, content: `neutral sentence ${i}` })),
    );
    rpc.enqueue({ entity: 'document', entity_id: docId(n), tenant_key: tenantKey });
  }
  return rpc;
}

describe('concurrent first ensure of one shared Qdrant collection', () => {
  it('two stores ensuring at once both succeed; the loser of the create race adds only what is missing', async () => {
    const client = createFakeQdrantClient();
    const a = createQdrantStore({ writeClient: client });
    const b = createQdrantStore({ writeClient: client });
    await Promise.all([a.ensureCollection({ profileId: PROFILE, dims: 3 }), b.ensureCollection({ profileId: PROFILE, dims: 3 })]);
    const creates = client.requests.filter((r) => r.method === 'createCollection');
    expect(creates).toHaveLength(2);
    expect(client.collections.size).toBe(1);
    expect(Object.keys(client.collections.get(COLLECTION)?.payload_schema ?? {}).sort()).toEqual(QDRANT_PAYLOAD_INDEXES.map((i) => i.field).sort());
  });

  it('a create that fails for another reason, with no collection left behind, still throws', async () => {
    const client = createFakeQdrantClient();
    client.createCollection = async () => {
      throw Object.assign(new Error('Internal Server Error'), { status: 500 });
    };
    await expect(createQdrantStore({ writeClient: client }).ensureCollection({ profileId: PROFILE, dims: 3 })).rejects.toThrow();
  });

  it('a collection created concurrently with other dims is still refused', async () => {
    const client = createFakeQdrantClient();
    const create = client.createCollection.bind(client);
    client.createCollection = async (name, body) => {
      await create(name, { ...(body as object), vectors: { dense: { size: 4, distance: 'Cosine' } } } as never);
      throw Object.assign(new Error('Conflict'), { status: 409 });
    };
    await expect(createQdrantStore({ writeClient: client }).ensureCollection({ profileId: PROFILE, dims: 3 })).rejects.toThrow(/dims differ/);
  });

  it('backend-canary shape: two files drain their own outboxes into one fresh Qdrant at once and no row fails', async () => {
    const client = createFakeQdrantClient();
    const fileA = fileRpc('u:00000000-0000-4000-8000-0000000000a1', 1);
    const fileB = fileRpc('u:00000000-0000-4000-8000-0000000000b1', 3);
    const [reportsA, reportsB] = await Promise.all([
      drainUntilEmpty({ store: createQdrantStore({ writeClient: client }), rpc: fileA.client, ...quiet }),
      drainUntilEmpty({ store: createQdrantStore({ writeClient: client }), rpc: fileB.client, ...quiet }),
    ]);
    const failed = [...reportsA, ...reportsB].reduce((n, r) => n + r.failed + r.dead, 0);
    expect(failed).toBe(0);
    expect([...fileA.outbox, ...fileB.outbox].every((row) => row.status === 'done' && row.last_error === null)).toBe(true);
    expect(client.collections.get(COLLECTION)?.points.size).toBe(8);
  });
});
