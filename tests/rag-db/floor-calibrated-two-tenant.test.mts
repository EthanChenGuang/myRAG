import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { LEGACY_PROFILE_ID, floorEvidence } from '../helpers/floor-evidence.mts';
import type { TenantScope } from '../../src/lib/rag/tenant/scope.ts';

/**
 * 04-51 (D-34 serve bullet, XLG-03, T-04-115): with RAG_REFUSAL_FLOOR_CALIBRATED effective, the v2 similarity floor compares with the
 * value recorded on the legacy profile row through rag_record_similarity_floor, on the real SQL and through runRetrieval, in both
 * deployment modes. The floor never widens what a request may search: tenant A is never answered from tenant B's chunks. Neutral
 * synthetic text only. Each deployment mode runs in its own child process, because the Supabase admin client binds one fixture edge
 * per process.
 */
const SELF = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(SELF), '../..');
const MODE_ENV = 'FLOOR_CALIBRATED_MODE';
const CHILD_MODE = process.env[MODE_ENV] as DeploymentMode | undefined;
const RECORDED = 0.4;
const QUESTION = 'How often is the synthetic quillon gauge serviced?';
const QUESTION_OTHER_LANGUAGE = 'Quanto spesso viene revisionato il calibro quillon sintetico?';
const QUESTION_ONLY_IN_B = 'Where is the velmora lantern stored?';
const A_MID = 'Synthetic quillon gauge notes: the zentrava panel and the archive shelf layout.';
const A_MID_OTHER_LANGUAGE = 'Note sul calibro quillon sintetico e sullo scaffale marbel.';
const A_UNRELATED = 'Unrelated synthetic note about a marbel archive shelf layout.';
const B_STRONG = 'The quillon gauge is serviced often.';
const B_ONLY = 'The velmora lantern is stored in the north vault.';
const USER_B = '00000000-0000-4000-8000-0000000651b2';

const ENV: Record<string, string> = {
  RAG_PIPELINE: 'v2',
  RAG_LEXICAL_SEARCH: 'false',
  RAG_RERANKER: 'none',
  RAG_REFUSAL_THRESHOLD: 'false',
  RAG_REFUSAL_FLOOR: 'similarity',
  RAG_EMBEDDING_PROFILES: 'off',
  RAG_QUERY_LAYER: 'false',
  RAG_HNSW_ITERATIVE_SCAN: 'off',
  RAG_EXACT_SCAN_CUTOFF: '0',
};

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  return dot / Math.sqrt(na * nb);
}

function vec(text: string): string {
  return `[${embedText(text).join(',')}]`;
}

async function seedChunk(db: PGlite, mode: DeploymentMode, tenantKey: string, userId: string | null, content: string, language: string): Promise<string> {
  const docId = crypto.randomUUID();
  const chunkId = crypto.randomUUID();
  if (mode === 'multi-tenant') {
    await db.query(
      `INSERT INTO documents (id, filename, content, metadata, user_id, lineage_id, source_key, status, is_current, doc_type, language)
       VALUES ($1, $2, $3, '{}'::jsonb, $4, $1, $5, 'ready', true, 'general', $6)`,
      [docId, `doc-${docId}.md`, content, userId, `legacy:${docId}`, language],
    );
  } else {
    await db.query(
      `INSERT INTO documents (id, filename, content, metadata, lineage_id, source_key, status, is_current, doc_type, language)
       VALUES ($1, $2, $3, '{}'::jsonb, $1, $4, 'ready', true, 'general', $5)`,
      [docId, `doc-${docId}.md`, content, `legacy:${docId}`, language],
    );
  }
  await db.query(
    `INSERT INTO document_chunks (id, document_id, content, embedding, lexical_text, tenant_key, is_current, status, source, doc_type, language)
     VALUES ($1, $2, $3, $4::vector, $3, $5, true, 'ready', 'manual', 'general', $6)`,
    [chunkId, docId, content, vec(content), tenantKey, language],
  );
  return chunkId;
}

if (CHILD_MODE === undefined) {
  describe('calibrated similarity floor in both deployment modes', () => {
    for (const mode of ['multi-tenant', 'single-tenant'] as const) {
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
        assert.ok(Number(/^# pass (\d+)$/m.exec(output)?.[1] ?? '0') > 0, `the child ran no tests:\n${output.slice(-2000)}`);
        assert.match(output, /^# fail 0$/m);
      });
    }
  });
}

for (const mode of CHILD_MODE ? [CHILD_MODE] : []) {
  const multi = mode === 'multi-tenant';
  const tenantA = multi ? `u:${FIXTURE_USER_ID}` : 's:default';
  const tenantB = `u:${USER_B}`;

  describe(`calibrated similarity floor on the real SQL (${mode})`, () => {
    let db: PGlite;
    let edge: FakeEdge;
    let scopeA: TenantScope;
    let scopeB: TenantScope | null = null;
    let chunkMid: string;
    let chunkMidOther: string;
    const chunksB: string[] = [];
    let rag: typeof import('../../src/lib/rag/index.ts');
    let configModule: typeof import('../../src/lib/rag/config.ts');
    let calibrated: typeof import('../../src/lib/rag/refusal/calibrated-floor.ts');
    let registry: typeof import('../../src/lib/rag/backend/registry.ts');
    const savedEnv = { ...process.env };

    before(async () => {
      ({ db } = await createEmptyFixtureDatabase({ deploymentMode: mode }));
      edge = await startFakeEdge({ db });
      Object.assign(process.env, fixtureProcessEnv(edge.url), ENV, {
        NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE: mode,
        MYRAG_DEPLOYMENT_MODE: mode,
      });
      rag = await import('../../src/lib/rag/index.ts');
      configModule = await import('../../src/lib/rag/config.ts');
      calibrated = await import('../../src/lib/rag/refusal/calibrated-floor.ts');
      registry = await import('../../src/lib/rag/backend/registry.ts');
      const scopeModule = await import('../../src/lib/rag/tenant/scope.ts');
      scopeA = multi ? scopeModule.mintScope('personal', FIXTURE_USER_ID, null) : scopeModule.mintScope('single', null, null);
      chunkMid = await seedChunk(db, mode, tenantA, multi ? FIXTURE_USER_ID : null, A_MID, 'en');
      chunkMidOther = await seedChunk(db, mode, tenantA, multi ? FIXTURE_USER_ID : null, A_MID_OTHER_LANGUAGE, 'it');
      await seedChunk(db, mode, tenantA, multi ? FIXTURE_USER_ID : null, A_UNRELATED, 'en');
      if (multi) {
        await db.query(`INSERT INTO auth.users (id, email) VALUES ($1, 'tenant-b@example.invalid') ON CONFLICT (id) DO NOTHING`, [USER_B]);
        scopeB = scopeModule.mintScope('personal', USER_B, null);
        chunksB.push(await seedChunk(db, mode, tenantB, USER_B, B_STRONG, 'en'));
        chunksB.push(await seedChunk(db, mode, tenantB, USER_B, B_ONLY, 'en'));
      }
    });

    after(async () => {
      registry?.resetRetrievalBackendForTests();
      calibrated?.resetCalibratedFloorForTests();
      await edge?.close();
      await db?.close();
      for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
      Object.assign(process.env, savedEnv);
    });

    beforeEach(async () => {
      await db.query(
        `UPDATE public.embedding_profiles
            SET score_calibration = score_calibration - 'context_threshold_calibrated' - 'context_threshold_translated_calibrated',
                floor_calibration = NULL, floor_calibration_previous = NULL`,
      );
      calibrated.resetCalibratedFloorForTests();
    });

    async function recordFloor(value: number): Promise<void> {
      await db.query('SELECT * FROM public.rag_record_similarity_floor($1, $2::jsonb, $3)', [
        LEGACY_PROFILE_ID,
        JSON.stringify(floorEvidence({ value, deploymentMode: mode })),
        'cli:operator',
      ]);
      calibrated.resetCalibratedFloorForTests();
    }

    async function retrieve(scope: TenantScope, query: string, switchValue: string | undefined) {
      if (switchValue === undefined) delete process.env.RAG_REFUSAL_FLOOR_CALIBRATED;
      else process.env.RAG_REFUSAL_FLOOR_CALIBRATED = switchValue;
      configModule.resetRagConfigForTests();
      return rag.runRetrieval({ scope, query, profile: 'chat', options: { ragMode: 'strict' }, signal: new AbortController().signal });
    }

    function refusalDetail(result: Awaited<ReturnType<typeof retrieve>>): string {
      const stage = result.stages.find((entry) => entry.name === 'refusal');
      assert.ok(stage, 'the refusal stage ran');
      return String(stage.detail ?? '');
    }

    test(`the fixture texts sit between the recorded value and the built-in floor (${mode})`, () => {
      const q = embedText(QUESTION);
      const qo = embedText(QUESTION_OTHER_LANGUAGE);
      for (const [query, text] of [
        [q, A_MID],
        [qo, A_MID_OTHER_LANGUAGE],
      ] as const) {
        const sim = cosine(query, embedText(text));
        assert.ok(sim > RECORDED && sim < 0.65, `cosine ${sim} lies between ${RECORDED} and 0.65`);
      }
    });

    test(`with the switch unset the request is refused at 0.65, record or no record (${mode})`, async () => {
      for (const withRecord of [false, true]) {
        if (withRecord) await recordFloor(RECORDED);
        const result = await retrieve(scopeA, QUESTION, undefined);
        assert.equal(result.status, 'empty');
        assert.equal(result.reason, 'below_similarity_floor');
        assert.equal(result.refusal?.threshold, 0.65);
        const detail = refusalDetail(result);
        assert.ok(!detail.includes('floor_cal'), `no calibration code while off: ${detail}`);
      }
    });

    test(`recorded value answers a request the built-in floor refuses (${mode})`, async () => {
      const before = await retrieve(scopeA, QUESTION, 'true');
      assert.equal(before.status, 'empty');
      assert.equal(before.reason, 'below_similarity_floor');
      assert.equal(before.refusal?.threshold, 0.65);
      assert.ok(refusalDetail(before).includes('floor_calibration_missing'), refusalDetail(before));

      await recordFloor(RECORDED);
      const served = await retrieve(scopeA, QUESTION, 'true');
      assert.equal(served.status, 'ok', `answered at the recorded value (${served.reason})`);
      assert.equal(served.refusal?.threshold, RECORDED);
      assert.ok(refusalDetail(served).includes('floor_calibrated'), refusalDetail(served));
      assert.ok(served.candidates.some((row) => row.chunk_id === chunkMid), "answered from tenant A's own chunk");
      const attributes = served.stages.find((entry) => entry.name === 'refusal')?.attributes as Record<string, unknown> | undefined;
      assert.equal(attributes?.floor_threshold_key, 'context_threshold_calibrated');
    });

    test(`XLG-03: the same recorded value serves a question in another fixture language (${mode})`, async () => {
      await recordFloor(RECORDED);
      const sim = cosine(embedText(QUESTION_OTHER_LANGUAGE), embedText(A_MID_OTHER_LANGUAGE));
      const off = await retrieve(scopeA, QUESTION_OTHER_LANGUAGE, undefined);
      assert.equal(off.status, 'empty', `refused at 0.65 while off (best ${sim})`);
      const served = await retrieve(scopeA, QUESTION_OTHER_LANGUAGE, 'true');
      assert.equal(served.status, 'ok', `answered at the recorded value (${served.reason})`);
      assert.equal(served.refusal?.threshold, RECORDED);
      assert.ok(served.candidates.some((row) => row.chunk_id === chunkMidOther));
    });

    test(`tenant canary: the calibrated floor never answers tenant A from tenant B (${mode})`, async () => {
      await recordFloor(RECORDED);
      const served = await retrieve(scopeA, QUESTION, 'true');
      assert.equal(served.status, 'ok');
      const owners = await db.query<{ tenant_key: string }>('SELECT DISTINCT tenant_key FROM document_chunks WHERE id = ANY($1::uuid[])', [
        served.candidates.map((row) => row.chunk_id),
      ]);
      assert.deepEqual(owners.rows.map((row) => row.tenant_key), [tenantA], "every kept chunk is tenant A's");
      for (const id of chunksB) assert.ok(!served.candidates.some((row) => row.chunk_id === id), "tenant B's chunk never reaches tenant A");
      for (const id of chunksB) assert.ok(!served.context.includes(id));
      assert.ok(!served.context.includes(B_STRONG), "tenant B's text is not in tenant A's context");

      const onlyB = await retrieve(scopeA, QUESTION_ONLY_IN_B, 'true');
      assert.equal(onlyB.status, 'empty', 'a question whose only match is in tenant B stays refused for tenant A');
      assert.equal(onlyB.reason, 'below_similarity_floor');
      for (const id of chunksB) assert.ok(!onlyB.candidates.some((row) => row.chunk_id === id));

      if (scopeB) {
        const own = await retrieve(scopeB, QUESTION_ONLY_IN_B, 'true');
        assert.equal(own.status, 'ok', "control: tenant B answers on its own chunk");
        assert.ok(own.candidates.every((row) => row.chunk_id !== chunkMid && row.chunk_id !== chunkMidOther), "control: tenant B never sees tenant A's chunks");
      }
    });
  });
}
