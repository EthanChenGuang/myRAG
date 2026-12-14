import { describe, expect, it } from 'vitest';
import { denseIndexLines, parseChunkingArgs, USAGE } from '@/lib/rag/chunking/cli';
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

describe('rag:chunking purge', () => {
  const MT = 'u:00000000-0000-4000-8000-0000000000a1';
  it.each([
    [['purge', '--profile', 'p-rp-b', '--tenant', MT], { command: 'purge', scope: 'profile', profileId: 'p-rp-b', tenantKey: MT, allTenants: false, batchSize: 10, apply: false }],
    [['purge', '--profile', 'p-rp-b', '--doc-type', 'general', '--all-tenants', '--batch-size', '5', '--dry-run'], { scope: 'profile', docType: 'general', allTenants: true, batchSize: 5, apply: false }],
    [['purge', '--profile', 'p-rp-b', '--tenant', 's:default', '--apply', '--database-host', HOST], { apply: true, databaseHost: HOST }],
    [['purge', '--stale', '--tenant', MT], { scope: 'stale', includeSuperseded: false, profileId: null }],
    [['purge', '--stale', '--all-tenants', '--include-superseded'], { scope: 'stale', includeSuperseded: true, allTenants: true }],
  ])('accepts %j', (argv, expected) => {
    expect(parseChunkingArgs(argv)).toMatchObject({ ok: true, ...expected });
  });

  it.each([
    [['purge', '--tenant', MT], 'purge needs a target'],
    [['purge', '--profile', 'p-rp-b', '--stale', '--tenant', MT], 'not both'],
    [['purge', '--profile', 'p-rp-b'], 'exactly one of --tenant <key> and --all-tenants'],
    [['purge', '--profile', 'p-rp-b', '--tenant', MT, '--all-tenants'], 'exactly one of --tenant <key> and --all-tenants'],
    [['purge', '--profile', 'p-rp-b', '--tenant', MT, '--apply'], '--apply needs --database-host'],
    [['purge', '--profile', 'p-rp-b', '--tenant', MT, '--batch-size', '0'], '--batch-size needs an integer from 1 to 200'],
    [['purge', '--profile', 'p-rp-b', '--tenant', MT, '--batch-size', '201'], '--batch-size needs an integer from 1 to 200'],
    [['purge', '--profile', 'p-rp-b', '--tenant', 'x:bad'], '--tenant needs a tenant key'],
    [['purge', '--profile', 'p-rp-b', '--tenant', MT, '--include-superseded'], '--include-superseded goes with --stale'],
    [['purge', '--stale', '--doc-type', 'general', '--tenant', MT], '--doc-type goes with --profile'],
  ])('rejects %j', (argv, message) => {
    const parsed = parseChunkingArgs(argv);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain(message);
  });
});

describe('purgeChunkingScope with a fake RPC', () => {
  const T = 'u:00000000-0000-4000-8000-0000000000a1';
  const page = (over: Record<string, unknown> = {}) => ({
    documents: 1,
    chunks: 2,
    chunks_with_vector: 1,
    chunk_embeddings: 0,
    parents: 1,
    table_rows: 0,
    saved_vectors: 0,
    scope_centroids: 3,
    by_class: {},
    next_after: '00000000-0000-4000-8000-000000000001',
    has_more: true,
    ...over,
  });

  it('stops before the next call when the signal aborts and keeps the counts so far', async () => {
    const { purgeChunkingScope } = await import('@/lib/rag/chunking/purge-ops');
    const controller = new AbortController();
    const calls: Array<Record<string, unknown>> = [];
    const rpc = async (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, ...args });
      if (fn !== 'rag_chunking_purge_batch') return [0];
      if (args.p_apply === true) {
        controller.abort();
        return [page()];
      }
      return [page({ has_more: false })];
    };
    const result = await purgeChunkingScope(
      { scope: 'profile', profileId: 'p-rp-b', docType: 'general', target: { tenantKey: T }, batchSize: 1, apply: true },
      { rpc, signal: controller.signal },
    );
    expect(result.interrupted).toBe(true);
    expect(result.tenants[0]?.deleted.chunks).toBe(2);
    expect(calls.filter((call) => call.p_apply === true)).toHaveLength(1);
    const { purgeExitCode } = await import('@/lib/rag/chunking/cli');
    expect(purgeExitCode(result)).toBe(1);
  });

  it('reports a statement timeout as batch_timeout with the first call kept, and exit 1', async () => {
    const { purgeChunkingScope } = await import('@/lib/rag/chunking/purge-ops');
    const { RetrievalBackendError } = await import('@/lib/rag/backend/supabase-rpc');
    const { purgeEventLines } = await import('@/lib/rag/chunking/purge-report');
    let applyCalls = 0;
    const lines: string[] = [];
    const rpc = async (fn: string, args: Record<string, unknown>) => {
      if (fn !== 'rag_chunking_purge_batch') return [0];
      if (args.p_apply === true) {
        applyCalls += 1;
        if (applyCalls === 2) throw new RetrievalBackendError(fn, '57014');
        return [page()];
      }
      return [page({ has_more: false })];
    };
    const result = await purgeChunkingScope(
      { scope: 'profile', profileId: 'p-rp-b', docType: 'general', target: { tenantKey: T }, batchSize: 1, apply: true },
      { rpc, onEvent: (event) => lines.push(...purgeEventLines(event)) },
    );
    expect(result.tenants[0]?.error).toBe('batch_timeout');
    expect(result.tenants[0]?.deleted.chunks).toBe(2);
    expect(lines.some((line) => line.includes('batch 2 timed out: nothing of this batch was deleted; run the same command again with a smaller --batch-size'))).toBe(true);
    const { purgeExitCode } = await import('@/lib/rag/chunking/cli');
    expect(purgeExitCode(result)).toBe(1);
  });

  it('gives exit 1 when rows remain after the apply and 0 when none do', async () => {
    const { purgeChunkingScope } = await import('@/lib/rag/chunking/purge-ops');
    const { purgeExitCode } = await import('@/lib/rag/chunking/cli');
    const runWith = async (remaining: number) => {
      let applied = false;
      const rpc = async (fn: string, args: Record<string, unknown>) => {
        if (fn !== 'rag_chunking_purge_batch') return [0];
        if (args.p_apply === true) {
          applied = true;
          return [page({ has_more: false })];
        }
        return [page({ has_more: false, chunks: applied ? remaining : 2, parents: applied ? 0 : 1 })];
      };
      return purgeChunkingScope({ scope: 'profile', profileId: 'p-rp-b', docType: 'general', target: { tenantKey: T }, batchSize: 10, apply: true }, { rpc });
    };
    expect(purgeExitCode(await runWith(1))).toBe(1);
    expect(purgeExitCode(await runWith(0))).toBe(0);
  });

  it('prints each effect line only with its count above zero, before the report-only line', async () => {
    const { purgeReportLines } = await import('@/lib/rag/chunking/purge-report');
    const { emptyCounts } = await import('@/lib/rag/chunking/purge-ops');
    const tenant = (key: string, centroids: number, chunks: number) => ({
      tenantKey: key,
      before: { ...emptyCounts(), chunks },
      byClass: {},
      scopeCentroids: centroids,
      deleted: emptyCounts(),
      batches: 0,
      lexicalFolded: 0,
      remaining: null,
      error: null,
      errorCode: null,
    });
    const storage = (targets: number, lexical: number, clusters: number) => [
      { name: 'sync_targets_enabled', kind: 'sync_targets_enabled', value: targets },
      { name: 'lexical_stats_tenants', kind: 'lexical_stats_tenants', value: lexical },
      { name: 'dup_clusters', kind: 'dup_clusters', value: clusters },
    ];
    const base = { host: HOST, mode: 'multi-tenant', scope: { scope: 'profile' as const, profileId: 'p-rp-b', docType: 'general' }, apply: false };
    const B = 'u:00000000-0000-4000-8000-0000000000b2';
    const lines = purgeReportLines({ ...base, tenants: [tenant(T, 4, 2), tenant(B, 5, 0)], storage: storage(2, 1, 6) });
    const effects = lines.filter((line) => line.includes('effect:'));
    expect(effects.filter((line) => line.includes('scope centroids='))).toHaveLength(1);
    expect(effects.some((line) => line.includes('scope centroids=4 are all cleared by the first deleted chunk'))).toBe(true);
    expect(effects.some((line) => line.includes('effect: vector sync targets enabled=2;'))).toBe(true);
    expect(effects.some((line) => line.includes('effect: lexical statistics tenants=1;'))).toBe(true);
    expect(effects.some((line) => line.includes('effect: duplicate clusters=6;'))).toBe(true);
    const last = lines.indexOf('[RAG Chunking] report only, nothing written');
    expect(last).toBe(lines.length - 1);
    for (const effect of effects) expect(lines.indexOf(effect)).toBeLessThan(last);
    expect(lines.join('\n')).not.toContain(T);

    const quiet = purgeReportLines({ ...base, tenants: [tenant(T, 0, 2)], storage: storage(0, 0, 0) });
    expect(quiet.filter((line) => line.includes('effect:'))).toEqual([]);
  });
});

describe('rag:chunking dense-index (1051)', () => {
  it('parses dense-index without options and refuses options', () => {
    expect(parseChunkingArgs(['dense-index'])).toEqual({ ok: true, command: 'dense-index' });
    expect(parseChunkingArgs(['dense-index', '--profile', 'p-rp-a'])).toMatchObject({ ok: false });
    expect(USAGE).toContain('rag:chunking -- dense-index');
  });

  it('prints the psql statements for a missing or invalid index only', () => {
    const base = { indexName: 'idx_dc_emb_p_x', scopeOn: true, createSql: 'CREATE INDEX CONCURRENTLY x;', dropSql: 'DROP INDEX CONCURRENTLY x;' };
    const lines = denseIndexLines([
      { ...base, profileId: 'legacy', present: true, valid: true },
      { ...base, profileId: 'p-missing', present: false, valid: false },
      { ...base, profileId: 'p-invalid', present: true, valid: false },
    ]);
    expect(lines).toEqual([
      '[RAG Chunking]   profile legacy dense index idx_dc_emb_p_x: valid',
      '[RAG Chunking]   profile p-missing dense index idx_dc_emb_p_x: missing',
      '[RAG Chunking]     run from psql: CREATE INDEX CONCURRENTLY x;',
      '[RAG Chunking]   profile p-invalid dense index idx_dc_emb_p_x: invalid',
      '[RAG Chunking]     run from psql: DROP INDEX CONCURRENTLY x;',
      '[RAG Chunking]     run from psql: CREATE INDEX CONCURRENTLY x;',
    ]);
  });

  it('labels the halfvec copy indexes (1052)', () => {
    const lines = denseIndexLines(
      [{ indexName: 'idx_hv_emb_p_x', scopeOn: true, createSql: 'CREATE INDEX CONCURRENTLY y;', dropSql: 'DROP INDEX CONCURRENTLY y;', profileId: 'legacy', present: false, valid: false }],
      'halfvec copy index',
    );
    expect(lines).toEqual([
      '[RAG Chunking]   profile legacy halfvec copy index idx_hv_emb_p_x: missing',
      '[RAG Chunking]     run from psql: CREATE INDEX CONCURRENTLY y;',
    ]);
  });
});
