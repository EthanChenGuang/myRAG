import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NextRequest } from 'next/server';
import type { PGlite } from '@electric-sql/pglite';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import type { FakeQueryLlmTable } from '../../eval/harness/fake-query-llm.mts';
import { FIXTURE_USER_ID, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { prepareInProcessEval, type InProcessEval } from '../../eval/harness/run-eval.mts';

/**
 * 06.2-59 (Phase 6 D-06 revision 2, Part 1): with RAG_REFUSAL_FLOOR_HISTORY_FALLBACK effective, a strict follow-up whose condense
 * was skipped is answered when the previous question plus the follow-up matches a passage; with the switch off it is refused below
 * the similarity floor, and nothing but the refusal decision moves. The fallback variant is searched under the caller's scope only,
 * so a strong fallback match in tenant B never lets tenant A's request clear the floor (T-06.2-166). The voice entry never reads the
 * fallback value. Neutral synthetic text and an in-memory fake query LLM table only. Each deployment mode runs in its own child
 * process, because the eval route binds one deployment mode and one fixture edge per process.
 */
const SELF = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(SELF), '../..');
const MODE_ENV = 'FLOOR_HISTORY_FALLBACK_MODE';
const MODE = process.env[MODE_ENV];
const ROUTE_PATH = '/api/internal/rag/run';
const DOC_A = 'The brolvent quillon gauge in the marbel hall is serviced every nine weeks by the zentrava crew.';
const DOC_DISTRACTOR = 'Visitors to the plinth gallery sign the guest book at the west entrance before noon.';
const DOC_B = 'The vesprane ledger archive is rotated to the stone vault after each orvel audit.';
const PREVIOUS = 'How often is the brolvent quillon gauge in the marbel hall serviced?';
const PREVIOUS_B = 'Where is the vesprane ledger archive rotated after an orvel audit?';
const FOLLOW_UP = 'And what about during the cold months?';
const USER_B = '00000000-0000-4000-8000-0000000659b2';
const SWITCH = 'RAG_REFUSAL_FLOOR_HISTORY_FALLBACK';

const ENV: Record<string, string> = {
  RAG_PIPELINE: 'v2',
  RAG_LEXICAL_SEARCH: 'false',
  RAG_RERANKER: 'none',
  RAG_REFUSAL_THRESHOLD: 'false',
  RAG_QUERY_LAYER: 'true',
  RAG_QUERY_HISTORY_FALLBACK: 'true',
  RAG_HNSW_ITERATIVE_SCAN: 'off',
  RAG_EXACT_SCAN_CUTOFF: '0',
  [SWITCH]: 'false',
};

interface TraceBody {
  query_plan: null | {
    standalone: string;
    variants: Array<{ kind: string; text: string }>;
    skipped: Array<{ transform: string; reason: string }>;
  };
  kept: Array<{ chunk_id?: string; content: string }>;
  candidates: Array<{ chunk_id: string; similarity: number | null; legs?: Record<string, number>; floor_similarity?: number }>;
  refused: boolean;
  refusal_reason: string | null;
  refusal?: { decision: string; reason: string; top_score: number | null; threshold: number | null } | null;
  stage_counts?: Record<string, Record<string, number>>;
  stage_status: Record<string, string>;
}

/** The fake query LLM fails condense with `error` for both follow-ups; every other transform takes the documented default. */
const FAKE_TABLE: FakeQueryLlmTable = {
  version: 1,
  entries: [{ transform: 'condense', query: FOLLOW_UP, fail: 'error' }],
};

function writeCorpus(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'floor-history-fallback-'));
  mkdirSync(path.join(dir, 'en'));
  const meta = '<!-- fixture-meta {"doc_type":"general"} -->';
  writeFileSync(path.join(dir, 'en', 'quillon-gauge.en.md'), `${meta}\n## Quillon gauge service\n\n${DOC_A}\n`);
  writeFileSync(path.join(dir, 'en', 'plinth-gallery.en.md'), `${meta}\n## Plinth gallery visits\n\n${DOC_DISTRACTOR}\n`);
  return dir;
}

async function seedForeignChunk(db: PGlite, content: string): Promise<string> {
  await db.query(`INSERT INTO auth.users (id, email) VALUES ($1, 'tenant-b@example.invalid') ON CONFLICT (id) DO NOTHING`, [USER_B]).catch(() => undefined);
  const docId = crypto.randomUUID();
  const chunkId = crypto.randomUUID();
  await db.query(
    `INSERT INTO documents (id, filename, content, metadata, user_id, lineage_id, source_key, status, is_current, doc_type, language)
     VALUES ($1, $2, $3, '{}'::jsonb, $4, $1, $5, 'ready', true, 'general', 'en')`,
    [docId, `doc-${docId}.md`, content, USER_B, `legacy:${docId}`],
  );
  await db.query(
    `INSERT INTO document_chunks (id, document_id, content, embedding, lexical_text, tenant_key, is_current, status, source, doc_type, language)
     VALUES ($1, $2, $3, $4::vector, $3, $5, true, 'ready', 'manual', 'general', 'en')`,
    [chunkId, docId, content, `[${embedText(content).join(',')}]`, `u:${USER_B}`],
  );
  return chunkId;
}

if (MODE === undefined) {
  describe('history-fallback refusal floor end to end in both deployment modes', () => {
    for (const mode of ['single-tenant', 'multi-tenant'] as const) {
      test(mode, () => {
        // NODE_TEST_CONTEXT makes a nested node --test skip its files, so the child must not inherit it.
        const { NODE_TEST_CONTEXT: _context, ...parentEnv } = process.env;
        const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-reporter=tap', SELF], {
          cwd: REPO_ROOT,
          encoding: 'utf8',
          env: { ...parentEnv, [MODE_ENV]: mode },
          timeout: 600_000,
        });
        const output = `${result.stdout}\n${result.stderr}`;
        const failures = output.split('\n').filter((line) => /not ok|AssertionError|expected|actual|Error/.test(line)).slice(0, 80).join('\n');
        assert.equal(result.status, 0, failures || output.slice(-2000));
        const passed = Number(/^# pass (\d+)$/m.exec(output)?.[1] ?? '0');
        assert.ok(passed >= 4, `the child ran too few tests:\n${output.slice(-2000)}`);
        assert.match(output, /^# fail 0$/m);
      });
    }
  });
} else {
  const mode = MODE as DeploymentMode;
  const multi = mode === 'multi-tenant';

  describe(`strict follow-up with a skipped condense and the history-fallback floor (${mode})`, () => {
    let prepared: InProcessEval;
    let corpusDir: string;
    let depsModule: typeof import('../../src/lib/rag/deps.ts');
    let configModule: typeof import('../../src/lib/rag/config.ts');
    let fakeModule: typeof import('../../eval/harness/fake-query-llm.mts');
    let foreignChunk: string | null = null;
    const savedEnv = { ...process.env };

    before(async () => {
      corpusDir = writeCorpus();
      prepared = await prepareInProcessEval({
        corpusDir,
        deploymentMode: mode,
        envOverrides: ENV,
        ...(multi ? { allowedScopes: [`user:${USER_B}`] } : {}),
      });
      const { resetRetrievalBackendForTests } = await import('../../src/lib/rag/backend/registry.ts');
      const { verifyV2Startup, resetV2StartupForTests } = await import('../../src/lib/rag/v2/startup.ts');
      depsModule = await import('../../src/lib/rag/deps.ts');
      configModule = await import('../../src/lib/rag/config.ts');
      fakeModule = await import('../../eval/harness/fake-query-llm.mts');
      if (multi) foreignChunk = await seedForeignChunk(prepared.fixtureDb, DOC_B);
      resetRetrievalBackendForTests();
      resetV2StartupForTests();
      await verifyV2Startup();
    });

    after(async () => {
      depsModule?.resetRagDepsForTests();
      await prepared?.close();
      rmSync(corpusDir, { recursive: true, force: true });
      for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
      Object.assign(process.env, savedEnv);
      configModule?.resetRagConfigForTests();
    });

    async function run(options: {
      switchOn: boolean;
      query?: string;
      previous?: string | null;
      voice?: boolean;
      userId?: string;
    }): Promise<TraceBody> {
      process.env[SWITCH] = options.switchOn ? 'true' : 'false';
      configModule.resetRagConfigForTests();
      const fake = fakeModule.createFakeQueryLlm({ table: FAKE_TABLE });
      depsModule.setRagDepsForTests({ queryLlm: () => fake });
      const previous = options.previous === undefined ? PREVIOUS : options.previous;
      const userId = options.userId ?? (multi ? FIXTURE_USER_ID : undefined);
      const req = new NextRequest(`http://localhost${ROUTE_PATH}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-rag-eval-secret': prepared.secret },
        body: JSON.stringify({
          schema_version: 1,
          rag_mode: 'strict',
          query: options.query ?? FOLLOW_UP,
          ...(previous !== null
            ? { conversation: [{ role: 'user', content: previous }, { role: 'assistant', content: 'Noted.' }] }
            : {}),
          options: {
            ...(userId ? { user_id: userId } : {}),
            ...(options.voice ? { entry_profile: 'voice' } : {}),
          },
        }),
      });
      const res = await prepared.POST(req);
      const body = (await res.json()) as TraceBody & { error?: string };
      assert.equal(res.status, 200, body.error);
      return body;
    }

    const ids = (trace: TraceBody) => trace.candidates.map((row) => row.chunk_id);
    const keptQuillon = (trace: TraceBody) => trace.kept.some((row) => row.content.includes('quillon gauge'));

    test('control: the previous question alone, as a first turn, is answered', async () => {
      const trace = await run({ switchOn: false, query: PREVIOUS, previous: null });
      assert.equal(trace.refused, false, JSON.stringify(trace.refusal));
      assert.ok(keptQuillon(trace));
    });

    test('switch off refuses below the floor; switch on answers with the passage the previous question names', async () => {
      const off = await run({ switchOn: false });
      const plan = off.query_plan;
      assert.ok(plan, 'expected a query_plan');
      assert.ok(plan.skipped.some((entry) => entry.transform === 'condense_history' && entry.reason === 'error'), JSON.stringify(plan.skipped));
      assert.deepEqual(plan.variants.map((variant) => variant.kind), ['original', 'history_fallback']);
      assert.equal(off.refused, true);
      assert.equal(off.refusal?.decision, 'refuse');
      assert.equal(off.refusal?.reason, 'below_similarity_floor');
      const standaloneBest = Math.max(
        ...off.candidates.filter((row) => row.legs?.['dense:0'] !== undefined).map((row) => row.similarity ?? 0),
      );
      assert.ok(Math.abs((off.refusal?.top_score ?? NaN) - standaloneBest) < 1e-9, `top ${off.refusal?.top_score} vs ${standaloneBest}`);
      assert.equal(off.stage_counts?.refusal?.floor_history_fallback_candidates, undefined, 'no count while the switch is off');

      const on = await run({ switchOn: true });
      assert.deepEqual(on.query_plan?.variants, off.query_plan?.variants, 'the variants are equal');
      assert.equal(on.refused, false, JSON.stringify(on.refusal));
      assert.equal(on.refusal?.decision, 'answer');
      assert.ok(keptQuillon(on), 'the passage the previous question names is kept');
      assert.ok((on.stage_counts?.refusal?.floor_history_fallback_candidates ?? 0) >= 1, JSON.stringify(on.stage_counts?.refusal));
      assert.deepEqual(ids(on), ids(off), 'the candidate id lists are equal, in order');
      assert.equal(on.refusal?.threshold, off.refusal?.threshold, 'the floor value is unchanged');
    });

    test("tenant canary: a strong fallback match in tenant B never lets tenant A's request clear the floor", async () => {
      const trace = await run({ switchOn: true, previous: PREVIOUS_B });
      assert.equal(trace.refused, true, JSON.stringify(trace.refusal));
      assert.equal(trace.refusal?.reason, 'below_similarity_floor');
      if (foreignChunk) assert.ok(!ids(trace).includes(foreignChunk), "no chunk of tenant B reaches tenant A's candidates");
      const owners = await prepared.fixtureDb.query<{ tenant_key: string }>(
        'SELECT DISTINCT tenant_key FROM document_chunks WHERE id = ANY($1::uuid[])',
        [ids(trace)],
      );
      assert.deepEqual(owners.rows.map((row) => row.tenant_key), [multi ? `u:${FIXTURE_USER_ID}` : 's:default']);
      if (!multi) return;
      const own = await run({ switchOn: true, previous: PREVIOUS_B, userId: USER_B });
      assert.ok(ids(own).includes(foreignChunk as string), "control: tenant B's request finds its own chunk");
      assert.equal(own.refused, false, 'control: the fallback match clears the floor inside tenant B');
      assert.ok(own.candidates.every((row) => !ids(trace).includes(row.chunk_id)), "control: tenant B never sees tenant A's chunks");
    });

    test('voice entry: the switch on reads no fallback value and records no count', async () => {
      const off = await run({ switchOn: false, voice: true });
      const on = await run({ switchOn: true, voice: true });
      assert.deepEqual(on.refusal, off.refusal);
      assert.equal(on.refused, off.refused);
      assert.deepEqual(on.stage_counts?.refusal, off.stage_counts?.refusal);
      assert.equal(on.stage_counts?.refusal?.floor_history_fallback_candidates, undefined);
      assert.ok(on.candidates.every((row) => row.floor_similarity === undefined));
      assert.deepEqual(ids(on), ids(off));
    });
  });
}
