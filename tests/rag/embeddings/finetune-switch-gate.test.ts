import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { env } from '@/lib/env';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { BindingActivationEvidenceSchema } from '@/lib/rag-eval/contracts.generated';
import { main, type CliIo } from '@/lib/rag/embeddings/cli';
import { runReembed } from '@/lib/rag/ingest/reembed/run';

// Review 06.1 H2: RAG_FINETUNE=off must gate every generic command that drives an ft-* slot, not only the ft-* commands.

const BINDING_ID = '11111111-1111-4111-8111-111111111111';
const DOC_TYPE = BindingActivationEvidenceSchema.shape.doc_type.options[0];
const mutableEnv = env as unknown as Record<string, unknown>;
const saved = mutableEnv.RAG_FINETUNE;

function capture(): { io: CliIo; err: string[]; out: string[] } {
  const err: string[] = [];
  const out: string[] = [];
  return { io: { out: (line) => out.push(line), err: (line) => err.push(line) }, err, out };
}

const off = { finetuneEnabled: () => false, bindingProfile: async () => 'ft-a-1024' };

describe('RAG_FINETUNE=off gates generic commands on ft-* slots', () => {
  it.each([
    [['activate', 'ft-a-1024']],
    [['record-evidence', 'cmp.json', '--target', 'ft-b-1024']],
    [['set-status', 'ft-a-1024', 'backfilling']],
    [['set-status', 'ft-a-1024', 'retired']],
    [['bind', DOC_TYPE, 'ft-b-1024']],
    [['bind-status', BINDING_ID, 'backfilling']],
    [['record-binding-evidence', 'cmp.json', '--binding', BINDING_ID]],
    [['activate-binding', BINDING_ID]],
  ])('refuses %j before any registry call', async (argv) => {
    const { io, err } = capture();
    expect(await main(argv, io, undefined, off)).toBe(1);
    expect(err.join('\n')).toContain('RAG_FINETUNE is off');
  });

  it('still lets a slot be stopped (set-status available, bind-status available)', async () => {
    for (const argv of [['set-status', 'ft-a-1024', 'available'], ['bind-status', BINDING_ID, 'available']]) {
      const { io, err } = capture();
      await main(argv, io, undefined, off);
      expect(err.join('\n')).not.toContain('RAG_FINETUNE is off');
    }
  });

  it('does not gate a non-slot profile or a binding of one', async () => {
    const { io, err } = capture();
    await main(['activate', 'openai-3-small-1536'], io, undefined, off);
    expect(err.join('\n')).not.toContain('RAG_FINETUNE is off');
    const other = capture();
    await main(['activate-binding', BINDING_ID], other.io, undefined, { ...off, bindingProfile: async () => 'voyage-law-2-1024' });
    expect(other.err.join('\n')).not.toContain('RAG_FINETUNE is off');
  });
});

function stubDb(rows: Record<string, Record<string, unknown>[]>): { db: RpcClient; calls: string[] } {
  const calls: string[] = [];
  const db: RpcClient = {
    rpc(fn) {
      calls.push(fn);
      const response: RpcResponse = { data: rows[fn] ?? [], error: null } as RpcResponse;
      const request: RpcRequest = {
        abortSignal: () => request,
        then: (resolve, reject) => Promise.resolve(response).then(resolve, reject),
      };
      return request;
    },
  };
  return { db, calls };
}

describe('rag:reembed refuses an ft-* slot while RAG_FINETUNE is off', () => {
  beforeEach(() => {
    mutableEnv.RAG_FINETUNE = 'off';
  });
  afterEach(() => {
    mutableEnv.RAG_FINETUNE = saved;
  });

  it('refuses a new run on a slot without calling the database', async () => {
    const { db, calls } = stubDb({});
    await expect(runReembed({ db, profileId: 'ft-a-1024' })).rejects.toMatchObject({ code: 'finetune_off' });
    expect(calls).toEqual([]);
  });

  it('refuses a run derived from a slot', async () => {
    const { db, calls } = stubDb({});
    await expect(runReembed({ db, profileId: 'some-512', deriveFrom: 'ft-b-1024' })).rejects.toMatchObject({ code: 'finetune_off' });
    expect(calls).toEqual([]);
  });

  it('refuses to resume a run whose profile is a slot', async () => {
    const run = { run_id: BINDING_ID, profile_id: 'ft-b-1024', status: 'running' };
    const { db, calls } = stubDb({ rag_reembed_get_run: [run] });
    await expect(runReembed({ db, resumeRunId: BINDING_ID })).rejects.toMatchObject({ code: 'finetune_off' });
    expect(calls).toEqual(['rag_reembed_get_run']);
  });
});
