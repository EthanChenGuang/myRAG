import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import * as contracts from '@/lib/rag-eval/contracts.generated';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { createEmptyFixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { LEGACY_PROFILE_ID, floorEvidence } from '../helpers/floor-evidence.mts';

type Mode = 'single-tenant' | 'multi-tenant';
type Row = Record<string, unknown>;

/** Every printed line: the prefix, then ids, hashes, numbers, statuses and refusal codes only. */
const SAFE_LINE = /^\[Embedding\] [A-Za-z0-9_.:/=+ -]*$/;
const WRITER = 'rag_record_similarity_floor';

function capture(): { io: { out: (line: string) => void; err: (line: string) => void }; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  return { io: { out: (line) => out.push(line), err: (line) => err.push(line) }, out, err };
}

function writeEvidence(value: unknown): string {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'floor-')), 'evidence.json');
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value));
  return file;
}

/** One edge for both modes: the app modules keep the URL they saw at import time, so the second mode swaps the database behind it. */
let sharedEdge: FakeEdge | undefined;

after(async () => {
  await sharedEdge?.close();
});

function assertSafeLines(lines: string[]): void {
  for (const line of lines) assert.match(line, SAFE_LINE, line);
}

for (const mode of ['single-tenant', 'multi-tenant'] as const satisfies readonly Mode[]) {
  describe(`rag:embedding floor commands (${mode})`, () => {
    let db: PGlite;
    let edge: FakeEdge;
    let cli: typeof import('@/lib/rag/embeddings/cli');
    let activeProfile: typeof import('@/lib/rag/embeddings/active-profile');
    let chunking: typeof import('@/lib/rag/chunking/active');

    const writerCalls = (): number => edge.calls.filter((call) => call.path.includes(WRITER)).length;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      if (sharedEdge) sharedEdge.useDatabase(db);
      else sharedEdge = await startFakeEdge({ db });
      edge = sharedEdge;
      Object.assign(process.env, fixtureProcessEnv(edge.url));
      process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = mode;
      process.env.MYRAG_DEPLOYMENT_MODE = mode;
      process.env.RAG_EMBEDDING_PROFILES = 'off';
      cli = await import('@/lib/rag/embeddings/cli');
      activeProfile = await import('@/lib/rag/embeddings/active-profile');
      chunking = await import('@/lib/rag/chunking/active');
    });

    beforeEach(async () => {
      activeProfile.resetActiveProfileForTests();
      chunking.setActiveChunkingProfilesForTests({ general: 'legacy' });
      await db.query(
        `UPDATE public.embedding_profiles
            SET score_calibration = score_calibration - 'context_threshold_calibrated' - 'context_threshold_translated_calibrated',
                floor_calibration = NULL, floor_calibration_previous = NULL`,
      );
    });

    after(async () => {
      chunking?.resetActiveChunkingProfilesForTests();
      activeProfile?.resetActiveProfileForTests();
      await db?.close();
    });

    test(`record-floor records a valid file and names the values and the calibration id (${mode})`, async () => {
      const { io, out, err } = capture();
      const code = await cli.main(['record-floor', writeEvidence(floorEvidence({ translated: 0.37 })), '--profile', LEGACY_PROFILE_ID], io);
      assert.equal(code, 0, err.join('\n'));
      const stored = await db.query<{ calibration: Row; floor: Row }>(
        'SELECT score_calibration AS calibration, floor_calibration AS floor FROM public.embedding_profiles WHERE id = $1',
        [LEGACY_PROFILE_ID],
      );
      const row = stored.rows[0] as { calibration: Row; floor: Row };
      assert.equal(row.calibration.context_threshold_calibrated, 0.42);
      assert.equal(row.calibration.context_threshold_translated_calibrated, 0.37);
      assert.match(String(row.floor.recorded_by), /^cli:/);
      const line = out.join('\n');
      assert.match(line, new RegExp(LEGACY_PROFILE_ID));
      assert.match(line, /context_threshold_calibrated=0\.42/);
      assert.match(line, /context_threshold_translated_calibrated=0\.37/);
      assert.ok(line.includes(`calibration_id=${String(row.floor.calibration_id)}`));
      assertSafeLines([...out, ...err]);
    });

    test(`fixture evidence is refused before any call (${mode})`, async () => {
      for (const override of [{ source: 'fixture', population: 'fixture' }, { population: 'fixture' }, { source: 'fixture' }]) {
        const before = writerCalls();
        const { io, out, err } = capture();
        const code = await cli.main(['record-floor', writeEvidence({ ...floorEvidence(), ...override }), '--profile', LEGACY_PROFILE_ID], io);
        assert.equal(code, 1);
        assert.ok(err.some((entry) => entry === '[Embedding] refused: floor_refused: fixture_evidence'), err.join('\n'));
        assert.equal(writerCalls(), before, 'no writer call for fixture evidence');
        assertSafeLines([...out, ...err]);
      }
    });

    test(`invalid evidence, a profile mismatch and an unreadable file are refused before any call (${mode})`, async () => {
      const before = writerCalls();
      let run = capture();
      assert.equal(await cli.main(['record-floor', writeEvidence({ kind: 'similarity_floor' }), '--profile', LEGACY_PROFILE_ID], run.io), 1);
      assert.ok(run.err.includes('[Embedding] refused: floor_refused: invalid_evidence'), run.err.join('\n'));
      assertSafeLines([...run.out, ...run.err]);

      run = capture();
      assert.equal(await cli.main(['record-floor', writeEvidence(floorEvidence()), '--profile', 'qwen3-8b-1024'], run.io), 1);
      assert.ok(run.err.includes('[Embedding] refused: floor_refused: profile_mismatch'), run.err.join('\n'));

      run = capture();
      assert.equal(await cli.main(['record-floor', writeEvidence('{not json'), '--profile', LEGACY_PROFILE_ID], run.io), 2);
      run = capture();
      assert.equal(await cli.main(['record-floor', path.join(os.tmpdir(), 'no-such-floor-file.json'), '--profile', LEGACY_PROFILE_ID], run.io), 2);
      assert.equal(writerCalls(), before);
    });

    test(`a SQL refusal is printed with its own code and exits 1 (${mode})`, async () => {
      const other = await db.query<{ id: string; model: string; dims: number }>(
        "SELECT id, model, dims FROM public.embedding_profiles WHERE status <> 'active' AND storage <> 'legacy_column' ORDER BY id LIMIT 1",
      );
      const target = other.rows[0] as { id: string; model: string; dims: number };
      const { io, out, err } = capture();
      const code = await cli.main(
        ['record-floor', writeEvidence(floorEvidence({ profileId: target.id, model: target.model, dims: target.dims })), '--profile', target.id],
        io,
      );
      assert.equal(code, 1);
      assert.ok(err.includes('[Embedding] refused: floor_refused: profile_not_serving'), err.join('\n'));
      assert.ok(writerCalls() > 0);
    });

    test(`rollback-floor prints the restored id, then none, then refuses (${mode})`, async () => {
      const first = capture();
      assert.equal(await cli.main(['record-floor', writeEvidence(floorEvidence({ value: 0.41 })), '--profile', LEGACY_PROFILE_ID], first.io), 0);
      assert.equal(await cli.main(['record-floor', writeEvidence(floorEvidence({ value: 0.45, runId: 'run-002' })), '--profile', LEGACY_PROFILE_ID], capture().io), 0);
      const firstId = /calibration_id=([0-9a-f]{64})/.exec(first.out.join('\n'))?.[1];
      assert.ok(firstId);

      let run = capture();
      assert.equal(await cli.main(['rollback-floor', '--profile', LEGACY_PROFILE_ID], run.io), 0);
      assert.ok(run.out.some((line) => line.includes(`restored=${firstId}`)), run.out.join('\n'));
      assertSafeLines([...run.out, ...run.err]);

      run = capture();
      assert.equal(await cli.main(['rollback-floor', '--profile', LEGACY_PROFILE_ID], run.io), 0);
      assert.ok(run.out.some((line) => line.includes('restored=none')), run.out.join('\n'));

      run = capture();
      assert.equal(await cli.main(['rollback-floor', '--profile', LEGACY_PROFILE_ID], run.io), 1);
      assert.ok(run.err.includes('[Embedding] refused: floor_refused: nothing_to_roll_back'), run.err.join('\n'));
    });

    test(`floor-status prints the switch, the serving profile and one floor line per profile (${mode})`, async () => {
      assert.equal(await cli.main(['record-floor', writeEvidence(floorEvidence()), '--profile', LEGACY_PROFILE_ID], capture().io), 0);
      const { io, out, err } = capture();
      assert.equal(await cli.main(['floor-status'], io), 0, err.join('\n'));
      assertSafeLines([...out, ...err]);
      assert.equal(out[0], '[Embedding] floor switch: off');
      assert.match(out[1] as string, new RegExp(`^\\[Embedding\\] floor serving: ${LEGACY_PROFILE_ID} `));
      const count = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM public.embedding_profiles');
      const lines = out.filter((line) => line.startsWith('[Embedding] floor profile '));
      assert.equal(lines.length, count.rows[0]?.n);
      const legacy = lines.find((line) => line.startsWith(`[Embedding] floor profile ${LEGACY_PROFILE_ID} `)) as string;
      for (const part of [
        'context_threshold=0.65',
        'context_threshold_translated=none',
        'context_threshold_calibrated=0.42',
        'context_threshold_translated_calibrated=none',
        'recorded_by=cli:',
        'recorded_at=',
        `golden_manifest_sha256=${'c'.repeat(64)}`,
        `effective_config_sha256=${'d'.repeat(64)}`,
        `tenant_key_sha256=${'b'.repeat(64)}`,
        'chunking_changed=no',
      ]) {
        assert.ok(legacy.includes(part), `${part} missing from ${legacy}`);
      }
      assert.match(legacy, /calibration_id=[0-9a-f]{64}/);

      chunking.setActiveChunkingProfilesForTests({ general: 'structure-v2' });
      const changed = capture();
      assert.equal(await cli.main(['floor-status'], changed.io), 0);
      assert.ok(changed.out.some((line) => line.startsWith(`[Embedding] floor profile ${LEGACY_PROFILE_ID} `) && line.includes('chunking_changed=yes')));
    });

    test(`floor-status --json parses with the generated schema (${mode})`, async () => {
      assert.equal(await cli.main(['record-floor', writeEvidence(floorEvidence()), '--profile', LEGACY_PROFILE_ID], capture().io), 0);
      const { io, out, err } = capture();
      assert.equal(await cli.main(['floor-status', '--json'], io), 0, err.join('\n'));
      assert.equal(out.length, 1);
      const schema = (contracts as Record<string, unknown>).SimilarityFloorStatusSchema as { safeParse: (value: unknown) => { success: boolean; data?: unknown; error?: unknown } };
      assert.ok(schema, 'SimilarityFloorStatusSchema is missing');
      const parsed = schema.safeParse(JSON.parse(out[0] as string));
      assert.equal(parsed.success, true, JSON.stringify(parsed.error));
      const status = parsed.data as {
        switch: string;
        serving: { id: string } | null;
        chunking_changed: string;
        chunking_profiles: Record<string, string> | null;
        profiles: Array<{ id: string; context_threshold_calibrated: number | null; has_previous: boolean }>;
      };
      assert.equal(status.switch, 'off');
      assert.equal(status.serving?.id, LEGACY_PROFILE_ID);
      assert.equal(status.chunking_changed, 'no');
      assert.deepEqual(status.chunking_profiles, { general: 'legacy' });
      assert.equal(status.profiles.find((profile) => profile.id === LEGACY_PROFILE_ID)?.context_threshold_calibrated, 0.42);
    });
  });
}
