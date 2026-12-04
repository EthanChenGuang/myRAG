import { describe, expect, it } from 'vitest';
import { parseChunkingArgs, USAGE } from '@/lib/rag/chunking/cli';
import type { ChunkingUsageGroup } from '@/lib/rag/chunking/purge-ops';
import { usageLines } from '@/lib/rag/chunking/purge-report';

// Plan 09-01: the parser of the retire, hold, release, usage and purge subcommands. No database.

const HOST = 'db.example.invalid';

describe('rag:chunking retire, hold and release arguments', () => {
  it.each([
    [['retire', 'p-rp-a'], { command: 'retire', profileId: 'p-rp-a', docType: null, actor: null, apply: false, databaseHost: null }],
    [['retire', '--profile', 'p-rp-a'], { command: 'retire', profileId: 'p-rp-a', apply: false }],
    [['retire', 'p-rp-a', '--doc-type', 'general', '--dry-run'], { command: 'retire', docType: 'general', apply: false }],
    [
      ['retire', 'p-rp-a', '--actor', '00000000-0000-4000-8000-0000000000aa', '--apply', '--database-host', HOST],
      { command: 'retire', actor: '00000000-0000-4000-8000-0000000000aa', apply: true, databaseHost: HOST },
    ],
    [['hold', 'p-rp-a', '--reason', 'arm reads it'], { command: 'hold', profileId: 'p-rp-a', reason: 'arm reads it' }],
    [['hold', '--profile', 'p-rp-a', '--doc-type', 'general', '--reason', 'x'], { command: 'hold', profileId: 'p-rp-a', docType: 'general' }],
    [['release', 'p-rp-a'], { command: 'release', profileId: 'p-rp-a', docType: null }],
    [['release', '--profile', 'p-rp-a', '--doc-type', 'product_technical'], { command: 'release', docType: 'product_technical' }],
  ])('accepts %j', (argv, expected) => {
    expect(parseChunkingArgs(argv)).toMatchObject({ ok: true, ...expected });
  });

  it.each([
    [['retire'], 'needs a profile id'],
    [['retire', 'p-rp-a', '--profile', 'p-rp-a'], 'not both'],
    [['retire', 'p-rp-a', '--tenant', 's:default'], 'retire is deployment-wide and takes no --tenant'],
    [['retire', 'p-rp-a', '--dry-run', '--apply', '--database-host', HOST], '--dry-run and --apply exclude each other'],
    [['retire', 'p-rp-a', '--apply'], '--apply needs --database-host'],
    [['retire', 'p-rp-a', '--force'], 'unknown option'],
    [['retire', 'p-rp-a', '--apply', '--apply', '--database-host', HOST], 'given twice'],
    [['retire', 'p-rp-a', '--doc-type', 'general', '--doc-type', 'general'], 'given twice'],
    [['retire', 'p-rp-a', '--actor', 'not-a-uuid'], '--actor needs'],
    [['hold', 'p-rp-a'], 'hold needs --reason'],
    [['hold', 'p-rp-a', '--reason', '   '], 'hold needs --reason'],
    [['release'], 'needs a profile id'],
  ])('rejects %j', (argv, message) => {
    const parsed = parseChunkingArgs(argv);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain(message);
  });

  it('the usage text names the new subcommands and the exit codes', () => {
    for (const fragment of ['-- retire', '-- hold', '-- release', '3 refused by a gate', 'report only']) expect(USAGE).toContain(fragment);
  });
});

const TENANT = 'u:00000000-0000-4000-8000-0000000000a1';

function group(over: Partial<ChunkingUsageGroup>): ChunkingUsageGroup {
  return {
    profileId: 'legacy',
    docType: 'general',
    versionClass: 'current',
    documents: 0,
    chunks: 0,
    chunksWithVector: 0,
    chunkEmbeddings: 0,
    parents: 0,
    oldestCreatedAt: null,
    tenants: new Set([TENANT]),
    ...over,
  };
}

describe('rag:chunking usage', () => {
  it.each([
    [['usage'], { command: 'usage', tenantKey: null, batchSize: 25 }],
    [['usage', '--tenant', TENANT, '--batch-size', '200'], { command: 'usage', tenantKey: TENANT, batchSize: 200 }],
  ])('accepts %j', (argv, expected) => {
    expect(parseChunkingArgs(argv)).toMatchObject({ ok: true, ...expected });
  });

  it.each([
    [['usage', '--tenant', 'not-a-key'], '--tenant needs a tenant key'],
    [['usage', '--batch-size', '0'], '--batch-size needs an integer from 1 to 200'],
    [['usage', '--batch-size', '201'], '--batch-size needs an integer from 1 to 200'],
  ])('rejects %j', (argv, message) => {
    const parsed = parseChunkingArgs(argv);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain(message);
  });

  const input = {
    groups: [
      group({ profileId: 'legacy', versionClass: 'current', documents: 4, chunks: 40, chunksWithVector: 40 }),
      group({ profileId: 'legacy', versionClass: 'failed', documents: 1, chunks: 5, chunksWithVector: 5 }),
      group({ profileId: 'p-rp-a', versionClass: 'current', documents: 4, chunks: 30, chunksWithVector: 30, parents: 6 }),
      group({ profileId: 'p-rp-a', versionClass: 'superseded', documents: 2, chunks: 10, chunksWithVector: 0, parents: 2 }),
      group({ profileId: 'p-rp-b', versionClass: 'current', documents: 4, chunks: 20, chunksWithVector: 20, parents: 4 }),
    ],
    classes: [
      { versionClass: 'failed', documents: 1, oldestCreatedAt: '2026-01-02T03:04:05Z' },
      { versionClass: 'superseded', documents: 2, oldestCreatedAt: null },
    ],
    tenants: [{ tenantKey: TENANT, documents: 7, chunks: 105, parents: 12 }],
    registry: [
      { id: 'legacy', docType: 'general', status: 'ready', held: false, blockers: ['legacy'] },
      { id: 'p-rp-a', docType: 'general', status: 'ready', held: true, blockers: ['held'] },
      { id: 'p-rp-b', docType: 'general', status: 'active', held: false, blockers: ['active'] },
    ],
    storage: [
      { name: 'document_chunks.idx_document_chunks_embedding', kind: 'hnsw_index', value: 1000 },
      { name: 'chunk_embeddings.idx_x', kind: 'hnsw_index', value: 7 },
      { name: 'database', kind: 'database', value: 5000 },
      { name: 'sync_targets_enabled', kind: 'sync_targets_enabled', value: 1 },
      { name: 'lexical_stats_tenants', kind: 'lexical_stats_tenants', value: 2 },
      { name: 'dup_clusters', kind: 'dup_clusters', value: 3 },
    ],
  };

  it('prints the five totals with exact numbers', () => {
    const lines = usageLines(input);
    expect(lines).toContain('[RAG Chunking] inactive profile rows: profiles=1 rows=40');
    expect(lines).toContain('[RAG Chunking] not-current rows: 15 with vector=5 overlap=10');
    expect(lines).toContain('[RAG Chunking] parents of inactive profiles: 8');
    expect(lines).toContain('[RAG Chunking] vector index bytes: 1000');
    expect(lines).toContain('[RAG Chunking] database bytes: 5000');
    expect(lines).toContain('[RAG Chunking] vector sync targets enabled: 1');
    expect(lines).toContain('[RAG Chunking] not-current class failed documents=1 chunks=5 with_vector=5 parents=0 oldest=2026-01-02 default_purge=yes');
    expect(lines.some((line) => line.includes('profile p-rp-a doc_type=general status=ready hold=yes retire_blockers=held tenants=1'))).toBe(true);
    expect(lines.join('\n')).not.toContain(TENANT);
  });

  it('prints storage: not available and still prints the other lines', () => {
    const lines = usageLines({ ...input, storage: null, storageError: '57014' });
    expect(lines).toContain('[RAG Chunking] storage: not available (57014)');
    expect(lines).toContain('[RAG Chunking] inactive profile rows: profiles=1 rows=40');
    expect(lines).toContain('[RAG Chunking] vector index bytes: not available');
  });
});
