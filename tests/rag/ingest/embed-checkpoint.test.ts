import { afterEach, describe, expect, test } from 'vitest';
import { loadIngestConfig, type IngestEnvInput } from '@/lib/rag/ingest/config';
import { getIngestDeps } from '@/lib/rag/ingest/deps';
import { runIngestStages } from '@/lib/rag/ingest/runner';
import { embedStage } from '@/lib/rag/ingest/stages/embed-write';
import type { StateStore } from '@/lib/rag/ingest/state-store';
import { emptyIngestState, type StageContext, type StageSpec } from '@/lib/rag/ingest/types';
import { createIngestWriter } from '@/lib/rag/ingest/writer';
import { mintScope } from '@/lib/rag/tenant/scope';
import type { FakeObjectStore } from '../../helpers/fake-object-store';
import { FAKE_DOCUMENT_ID, FAKE_LINEAGE_ID, callsOf, fakeIngestDb, installIngestDeps, uninstallIngestDeps, unitVector, type RecordedRpc } from '../../helpers/ingest-fakes';

// Each chunk fills one ~1 MB embedding batch on its own, so the document embeds in three batches.
const CHUNKS = ['alpha', 'bravo', 'charlie'].map((word) => `${word} `.repeat(120_000));
const ON: IngestEnvInput = { RAG_INGEST_EMBED_CHECKPOINT: 'true' };

afterEach(() => {
  uninstallIngestDeps();
});

/** A queued job's state store (the ledger in production): saves nothing here. */
const queuedStore: StateStore = { async save() {} };

interface Harness {
  store: FakeObjectStore;
  embedded: string[][];
  run(options?: { failWriteAt?: number; abortWriteAt?: number }): { ctx: StageContext; calls: RecordedRpc[]; controller: AbortController };
}

function harness(env: IngestEnvInput): Harness {
  const embedded: string[][] = [];
  let current: ReturnType<typeof fakeIngestDb> | null = null;
  const proxyDb = { rpc: (fn: string, args?: unknown) => (current as ReturnType<typeof fakeIngestDb>).db.rpc(fn, args as Record<string, unknown>) };
  const store = installIngestDeps({
    db: proxyDb as never,
    env,
    embedDocuments: async (texts) => {
      embedded.push(texts.map((text) => text.replace(/^Big\n\n/, '').slice(0, 12)));
      return texts.map(() => unitVector());
    },
  });
  return {
    store,
    embedded,
    run(options = {}) {
      let writes = 0;
      const controller = new AbortController();
      current = fakeIngestDb({
        onCall: (call) => {
          if (call.fn !== 'rag_write_chunks') return;
          writes += 1;
          if (writes === options.abortWriteAt) controller.abort(new Error('ResponseAborted'));
        },
        answers: {
          rag_write_chunks: (args) => {
            if (writes === options.failWriteAt) throw new Error('statement timeout');
            return [{ chunks_written: (args.p_chunks as unknown[]).length, chunks_deleted: 0 }];
          },
        },
      });
      const deps = getIngestDeps();
      const scope = mintScope('single', null, null);
      const ctx: StageContext = {
        input: { scope, source: 'config_upload', sourceKey: 'root/big.pdf', file: new Uint8Array(1), filename: 'big.pdf', mimeType: 'application/pdf', signal: controller.signal },
        deps,
        writer: createIngestWriter({ db: proxyDb as never, scope, signal: controller.signal }),
        config: loadIngestConfig(deps.ingestEnv()),
        signal: controller.signal,
        deadline: Date.now() + 50_000,
        state: emptyIngestState(),
        warnings: [],
        identity: { profile: {}, docType: 'general', tenantKey: 's:single' } as unknown as StageContext['identity'],
        document: { id: FAKE_DOCUMENT_ID, lineageId: FAKE_LINEAGE_ID, version: 1, resumed: true },
        parserUsed: 'docling',
        store: queuedStore,
        work: {
          parseText: CHUNKS.join('\n\n'),
          parserVersion: 'test',
          chunks: CHUNKS.map((content) => ({ content, section_path: ['Big'], chunk_kind: 'text' as const, page_start: 1, page_end: 1, metadata: {} })),
          chunksWritten: 0,
        },
      };
      return { ctx, calls: current.calls, controller };
    },
  };
}

function checkpointKeys(store: FakeObjectStore): string[] {
  return store.keys().filter((key) => /\/embed-\d+\.json$/.test(key));
}

describe('RAG_INGEST_EMBED_CHECKPOINT: a retried slice reuses the embeddings of a batch whose chunk write failed', () => {
  test('on: the retry embeds only the batch that was never embedded, and writes every batch', async () => {
    const h = harness(ON);
    const first = h.run({ failWriteAt: 2 });
    await expect(embedStage.run(first.ctx)).rejects.toThrow();
    expect(h.embedded).toHaveLength(2);

    const retry = h.run();
    expect((await embedStage.run(retry.ctx)).kind).toBe('next');
    expect(h.embedded).toHaveLength(3);
    expect(h.embedded[2]?.[0]?.startsWith('charlie')).toBe(true);
    expect(callsOf(retry.calls, 'rag_write_chunks')).toHaveLength(3);
    expect(retry.ctx.work.chunksWritten).toBe(3);
  });

  test('on: the stored batches are removed once the stage has written every chunk', async () => {
    const h = harness(ON);
    await expect(embedStage.run(h.run({ failWriteAt: 3 }).ctx)).rejects.toThrow();
    expect(checkpointKeys(h.store)).toHaveLength(3);
    const retry = h.run();
    expect((await embedStage.run(retry.ctx)).kind).toBe('next');
    expect(h.embedded).toHaveLength(3);
    expect(checkpointKeys(h.store)).toEqual([]);
    expect(Object.keys(retry.ctx.state.artifacts).filter((name) => name.startsWith('embed-'))).toEqual([]);
  });

  test('on: a stored batch whose texts changed is not reused', async () => {
    const h = harness(ON);
    await expect(embedStage.run(h.run({ failWriteAt: 2 }).ctx)).rejects.toThrow();
    const retry = h.run();
    retry.ctx.work.chunks[0] = { ...retry.ctx.work.chunks[0]!, content: `delta `.repeat(120_000) };
    expect((await embedStage.run(retry.ctx)).kind).toBe('next');
    expect(h.embedded.slice(2).map((texts) => texts[0]?.slice(0, 5))).toEqual(['delta', 'charl']);
  });

  test('off (default): nothing is stored and the retry embeds every batch again, as today', async () => {
    const h = harness({});
    await expect(embedStage.run(h.run({ failWriteAt: 2 }).ctx)).rejects.toThrow();
    expect(h.store.keys()).toEqual([]);
    expect((await embedStage.run(h.run().ctx)).kind).toBe('next');
    expect(h.embedded).toHaveLength(5);
  });
});

describe('RAG_INGEST_EMBED_CHECKPOINT: a slice the worker aborted keeps its version writable for the retry', () => {
  const abortingEmbed = (controller: () => AbortController): StageSpec => ({
    name: 'embed',
    minMsNeeded: 0,
    async run() {
      controller().abort(new Error('ResponseAborted'));
      throw new DOMException('aborted', 'AbortError');
    },
  });

  test('on: an aborted queued slice does not mark the version failed and ends processing', async () => {
    const h = harness(ON);
    const run = h.run();
    run.ctx.state.lastCompleted = 'images';
    const result = await runIngestStages(run.ctx, [abortingEmbed(() => run.controller)]);
    expect(result.status).toBe('processing');
    expect(result.reason).toBe('aborted');
    expect(callsOf(run.calls, 'rag_mark_document_failed')).toEqual([]);
  });

  test('off (default): the aborted slice marks the version failed, as today', async () => {
    const h = harness({});
    const run = h.run();
    run.ctx.state.lastCompleted = 'images';
    const result = await runIngestStages(run.ctx, [abortingEmbed(() => run.controller)]);
    expect(result.status).toBe('failed');
    expect(callsOf(run.calls, 'rag_mark_document_failed')).toHaveLength(1);
  });
});
