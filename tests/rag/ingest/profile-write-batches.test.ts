import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { resetRagDepsForTests, setRagDepsForTests } from '@/lib/rag/deps';
import { loadIngestConfig } from '@/lib/rag/ingest/config';
import { getIngestDeps } from '@/lib/rag/ingest/deps';
import { getProcessingProfile } from '@/lib/rag/ingest/profiles/load';
import { buildProfileChunks, planProfileWrites, writeProfileChunks, type BuiltProfileChunks } from '@/lib/rag/ingest/profile-chunks';
import { embedStage } from '@/lib/rag/ingest/stages/embed-write';
import { ingestStateFromRecord } from '@/lib/rag/ingest/status';
import { emptyIngestState, type IngestState, type StageContext } from '@/lib/rag/ingest/types';
import { createIngestWriter, setWriterRetryDelaysForTests, IngestWriterError } from '@/lib/rag/ingest/writer';
import type { RpcClient } from '@/lib/rag/backend/supabase-rpc';
import { mintScope } from '@/lib/rag/tenant/scope';
import { FAKE_DOCUMENT_ID, FAKE_LINEAGE_ID, callsOf, fakeIngestDb, installIngestDeps, uninstallIngestDeps, unitVector, type RecordedRpc } from '../../helpers/ingest-fakes';

type Row = Record<string, unknown>;

/** A long document: about 400 children of the 256-token profile, far above what one ~1 MB statement holds with 1536-dim vectors. */
const LONG_DOC = Array.from({ length: 400 }, (_, index) => `## Section ${index}\n\n${`Paragraph ${index} explains a clinical finding in plain words. `.repeat(28)}`).join('\n\n');

const PROFILE_ROW: Row = {
  id: 'p256',
  doc_type: 'general',
  child_tokens: 256,
  parent_mode: 'structure',
  parent_tokens: 1024,
  status: 'building',
  preset: '256/1024',
  previous_active_id: null,
  is_active: false,
  created_at: '2026-01-01T00:00:00Z',
  activated_at: null,
  activated_by: null,
};

/** The database's statement timeout as the writer sees it: a call whose JSON body exceeds the limit is cancelled with 57014. */
const STATEMENT_LIMIT_BYTES = 1_600_000;

function limitedDb(inner: RpcClient, options: { transientFirst?: number } = {}): { db: RpcClient; sizes: number[] } {
  const sizes: number[] = [];
  let transientLeft = options.transientFirst ?? 0;
  const db = {
    rpc(fn: string, args: Record<string, unknown>) {
      if (fn !== 'rag_write_profile_chunks') return inner.rpc(fn, args);
      const size = Buffer.byteLength(JSON.stringify(args), 'utf8');
      sizes.push(size);
      let error: { code: string; message: string } | null = null;
      if (transientLeft > 0) {
        transientLeft -= 1;
        error = { code: 'PGRST002', message: 'Could not query the database for the schema cache. Retrying.' };
      } else if (size > STATEMENT_LIMIT_BYTES) {
        error = { code: '57014', message: 'canceling statement due to statement timeout' };
      }
      if (!error) return inner.rpc(fn, args);
      const response = { data: null, error };
      const request = { abortSignal: () => request, then: (ok: (value: unknown) => unknown, bad?: (reason: unknown) => unknown) => Promise.resolve(response).then(ok, bad) };
      return request;
    },
  } as unknown as RpcClient;
  return { db, sizes };
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  setRagDepsForTests({ ragEnv: () => ({ RAG_PIPELINE: 'v2' }) });
  setWriterRetryDelaysForTests([0, 0, 0]);
});

afterEach(() => {
  uninstallIngestDeps();
  resetRagDepsForTests();
  setWriterRetryDelaysForTests(null);
  vi.restoreAllMocks();
});

function embedContext(clock: { now: number }, state: IngestState, options: { transientFirst?: number; perEmbedMs?: number } = {}) {
  const inner = fakeIngestDb({ chunkingProfiles: [PROFILE_ROW] });
  const limited = limitedDb(inner.db, options);
  installIngestDeps({
    db: limited.db,
    now: () => clock.now,
    embedDocuments: async (texts) => {
      clock.now += options.perEmbedMs ?? 10;
      return texts.map(() => unitVector());
    },
  });
  const deps = getIngestDeps();
  const signal = new AbortController().signal;
  const scope = mintScope('single', null, null);
  const ctx: StageContext = {
    input: { scope, source: 'config_upload', sourceKey: 'root/long.md', file: new Uint8Array(1), filename: 'long.md', mimeType: 'text/markdown', signal },
    deps,
    writer: createIngestWriter({ db: limited.db, scope, signal }),
    config: loadIngestConfig(deps.ingestEnv()),
    signal,
    deadline: clock.now + 40_000,
    state,
    warnings: [],
    identity: { profile: getProcessingProfile('general'), docType: 'general', tenantKey: 's:default', filename: 'long.md' } as unknown as StageContext['identity'],
    document: { id: FAKE_DOCUMENT_ID, lineageId: FAKE_LINEAGE_ID, version: 1, resumed: true },
    parserUsed: 'docling',
    work: {
      parseText: LONG_DOC,
      parserVersion: 'test',
      chunks: [{ content: 'one legacy chunk', section_path: ['Long'], chunk_kind: 'text' as const, page_start: 1, page_end: 1, metadata: {} }],
      chunksWritten: 0,
    },
  };
  return { ctx, calls: inner.calls, sizes: limited.sizes };
}

function profileWrites(calls: RecordedRpc[]): Array<Record<string, unknown>> {
  return callsOf(calls, 'rag_write_profile_chunks').map((call) => call.args);
}

let builtCache: BuiltProfileChunks | null = null;

function built(): BuiltProfileChunks {
  return (builtCache ??= buildProfileChunks(
    { filename: 'long.md', chunker: getProcessingProfile('general').chunker },
    LONG_DOC,
    { id: 'p256', docType: 'general', childTokens: 256, parentMode: 'structure', parentTokens: 1024, status: 'building' },
  ));
}

describe('planProfileWrites', () => {
  test('a profile that fits is one final call with every parent and child, as before', () => {
    const small = built();
    const plan = planProfileWrites({ parents: small.parents.slice(0, 2), children: small.children.slice(0, 3) }, 1536 * 20);
    expect(plan).toEqual([{ parents: small.parents.slice(0, 2), childStart: 0, childEnd: 3 }]);
  });

  test('a long profile is split into bounded calls: parents first, children contiguous and complete', () => {
    const long = built();
    expect(long.children.length).toBeGreaterThan(200);
    const plan = planProfileWrites(long, 1536 * 20);
    expect(plan.length).toBeGreaterThan(3);
    expect(plan[0]?.parents).toEqual(long.parents);
    expect(plan.slice(1).every((call) => call.parents.length === 0)).toBe(true);
    let next = 0;
    for (const call of plan) {
      expect(call.childStart).toBe(next);
      expect(call.childEnd).toBeGreaterThan(call.childStart);
      next = call.childEnd;
    }
    expect(next).toBe(long.children.length);
  });

  test('parents that do not fit beside the children get parent-only calls ahead of them', () => {
    const long = built();
    const plan = planProfileWrites(long, 0, 50_000);
    const firstChildCall = plan.findIndex((call) => call.childEnd > call.childStart);
    expect(firstChildCall).toBeGreaterThan(1);
    expect(plan.slice(0, firstChildCall).flatMap((call) => call.parents)).toEqual(long.parents);
    expect(plan.slice(firstChildCall).every((call) => call.parents.length === 0)).toBe(true);
  });

  test('writeProfileChunks (rechunk) sends the plan with the vectors sliced per call and only the last call final', async () => {
    const long = built();
    const vectors = long.children.map(() => unitVector());
    const sent: Array<{ children: number; vectors: number; final: boolean | undefined; total: number | undefined; parents: number }> = [];
    const writer = {
      writeProfileChunks: vi.fn(async (_id: string, args: { parents: unknown[]; children: unknown[]; embeddings: Record<string, number[][]> | null; final?: boolean; total?: number }) => {
        sent.push({ parents: args.parents.length, children: args.children.length, vectors: args.embeddings?.legacy?.length ?? 0, final: args.final, total: args.total });
        return { parentsWritten: args.parents.length, childrenWritten: args.children.length, parentsDeleted: 0, childrenDeleted: 0 };
      }),
    };
    const result = await writeProfileChunks(writer as never, FAKE_DOCUMENT_ID, 'p256', long, { legacy: vectors });
    expect(sent.length).toBeGreaterThan(1);
    expect(sent.every((call) => call.children === call.vectors)).toBe(true);
    expect(sent.map((call) => call.final)).toEqual([...sent.slice(1).map(() => false), true]);
    expect(sent.every((call) => call.total === long.children.length)).toBe(true);
    expect(result.childrenWritten).toBe(long.children.length);
    expect(result.parentsWritten).toBe(long.parents.length);
  });
});

describe('the embed stage writes a long chunking profile in bounded calls', () => {
  test('a long document under a statement-size limit completes: no call exceeds the limit, the last call alone is final', async () => {
    const clock = { now: 1_000_000 };
    const run = embedContext(clock, emptyIngestState());
    const outcome = await embedStage.run(run.ctx);
    expect(outcome.kind).toBe('next');
    const writes = profileWrites(run.calls);
    expect(writes.length).toBeGreaterThan(3);
    expect(Math.max(...run.sizes)).toBeLessThanOrEqual(STATEMENT_LIMIT_BYTES);
    const total = built().children.length;
    expect(writes.map((args) => args.p_final)).toEqual([...writes.slice(1).map(() => false), true]);
    expect(writes.at(-1)?.p_total).toBe(total);
    const indexes = writes.flatMap((args) => (args.p_children as Array<{ chunk_index: number }>).map((child) => child.chunk_index));
    expect(indexes).toEqual(Array.from({ length: total }, (_, index) => index));
    for (const args of writes) {
      const children = args.p_children as unknown[];
      expect((args.p_embeddings as Record<string, unknown[]>)['openai-3-small-1536']).toHaveLength(children.length);
    }
  });

  test('transient PGRST002 answers are retried and the write succeeds', async () => {
    const clock = { now: 1_000_000 };
    const run = embedContext(clock, emptyIngestState(), { transientFirst: 2 });
    expect((await embedStage.run(run.ctx)).kind).toBe('next');
    // The first planned call was sent three times (two transient answers, then success).
    expect(run.sizes[0]).toBe(run.sizes[1]);
    expect(run.sizes[1]).toBe(run.sizes[2]);
  });

  test('when the time runs out mid-profile the stage yields, and the resumed run continues with the next call without rewriting earlier ones', async () => {
    const clock = { now: 1_000_000 };
    // Each embedding call costs 8 s of the 40 s budget: a few calls fit per slice.
    const first = embedContext(clock, emptyIngestState(), { perEmbedMs: 8_000 });
    expect(await embedStage.run(first.ctx)).toEqual({ kind: 'yield', reason: 'deadline' });
    const firstWrites = profileWrites(first.calls);
    expect(firstWrites.length).toBeGreaterThan(0);
    expect(firstWrites.every((args) => args.p_final === false)).toBe(true);
    const progress = first.ctx.state.embedProgress;
    expect(progress?.profiles?.current).toEqual({ id: 'p256', callsDone: firstWrites.length });

    const seen = new Set<number>();
    for (const args of firstWrites) for (const child of args.p_children as Array<{ chunk_index: number }>) seen.add(child.chunk_index);
    let state = ingestStateFromRecord(JSON.parse(JSON.stringify(first.ctx.state)) as Record<string, unknown>);
    expect(state.embedProgress).toEqual(progress);
    let legacyRewrites = 0;
    let finalSeen = false;
    for (let slice = 0; slice < 50 && !finalSeen; slice += 1) {
      uninstallIngestDeps();
      clock.now += 1;
      const next = embedContext(clock, state, { perEmbedMs: 8_000 });
      const outcome = await embedStage.run(next.ctx);
      legacyRewrites += callsOf(next.calls, 'rag_write_chunks').length;
      for (const args of profileWrites(next.calls)) {
        for (const child of args.p_children as Array<{ chunk_index: number }>) {
          expect(seen.has(child.chunk_index)).toBe(false);
          seen.add(child.chunk_index);
        }
        if (args.p_final === true) finalSeen = true;
      }
      if (outcome.kind === 'next') {
        expect(finalSeen).toBe(true);
        expect(next.ctx.state.embedProgress).toBeUndefined();
        expect(next.ctx.work.chunksWritten).toBe(1);
        break;
      }
      expect(outcome).toEqual({ kind: 'yield', reason: 'deadline' });
      state = ingestStateFromRecord(JSON.parse(JSON.stringify(next.ctx.state)) as Record<string, unknown>);
    }
    expect(finalSeen).toBe(true);
    expect(legacyRewrites).toBe(0);
    expect(seen.size).toBe(built().children.length);
  });
});

describe('writer retries', () => {
  function scriptedDb(codes: Array<string | null>): { db: RpcClient; count: () => number } {
    let calls = 0;
    const db = {
      rpc() {
        const code = codes[calls] ?? null;
        calls += 1;
        const response = code === null ? { data: [{ chunks_written: 1, chunks_deleted: 0 }], error: null } : { data: null, error: { code, message: 'x' } };
        const request = { abortSignal: () => request, then: (ok: (value: unknown) => unknown, bad?: (reason: unknown) => unknown) => Promise.resolve(response).then(ok, bad) };
        return request;
      },
    } as unknown as RpcClient;
    return { db, count: () => calls };
  }

  const writeOnce = (db: RpcClient) =>
    createIngestWriter({ db, scope: mintScope('single', null, null), signal: new AbortController().signal }).writeChunks(FAKE_DOCUMENT_ID, [], {
      embeddings: null,
      final: true,
      total: 0,
    });

  test('statement timeout, schema-cache and transport failures are retried up to three times', async () => {
    for (const code of ['57014', 'PGRST002', '']) {
      const scripted = scriptedDb([code, code, null]);
      await expect(writeOnce(scripted.db)).resolves.toEqual({ chunksWritten: 1, chunksDeleted: 0 });
      expect(scripted.count()).toBe(3);
    }
    const exhausted = scriptedDb(['57014', '57014', '57014', '57014', null]);
    await expect(writeOnce(exhausted.db)).rejects.toMatchObject({ rpc: 'rag_write_chunks', code: '57014' });
    expect(exhausted.count()).toBe(4);
  });

  test('a validation error is not retried', async () => {
    const scripted = scriptedDb(['P0001', null]);
    await expect(writeOnce(scripted.db)).rejects.toBeInstanceOf(IngestWriterError);
    expect(scripted.count()).toBe(1);
  });
});
