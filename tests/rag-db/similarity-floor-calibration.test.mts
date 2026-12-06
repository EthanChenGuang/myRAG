import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { PGlite } from '@electric-sql/pglite';
import * as contracts from '@/lib/rag-eval/contracts.generated';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { createEmptyFixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrationFiles, migrationFiles } from '../../eval/harness/migrations.mts';
import { LEGACY_PROFILE_ID, floorEvidence } from '../helpers/floor-evidence.mts';

const RECORD_FN = 'rag_record_similarity_floor(text,jsonb,text)';
const ROLLBACK_FN = 'rag_rollback_similarity_floor(text,text)';
const STATUS_FN = 'rag_similarity_floor_status(text)';
const NEW_FUNCTIONS = [RECORD_FN, ROLLBACK_FN, STATUS_FN];
const MIGRATION_1034 = 'supabase/migrations/1034_similarity_floor_calibration.sql';
const CALIBRATED_KEYS = ['context_threshold_calibrated', 'context_threshold_translated_calibrated'];
const SEEDED_LEGACY_CALIBRATION = { retrieval_threshold: 0.7, context_threshold: 0.65, fallback_threshold: 0.28, context_image_threshold: 0.25 };

type Mode = 'single-tenant' | 'multi-tenant';
type Row = Record<string, unknown>;

async function requireFunction(db: PGlite, signature: string): Promise<void> {
  const found = await db.query<{ exists: boolean }>('SELECT to_regprocedure($1) IS NOT NULL AS exists', [signature]);
  assert.equal(found.rows[0]?.exists, true, `${signature} is missing`);
}

function serviceClient(edge: FakeEdge): SupabaseClient {
  const env = fixtureProcessEnv(edge.url);
  return createClient(edge.url, env.SUPABASE_SERVICE_ROLE_KEY as string, { auth: { persistSession: false, autoRefreshToken: false } });
}

function parsedEvidence(options: Parameters<typeof floorEvidence>[0] = {}): Record<string, unknown> {
  const schema = (contracts as Record<string, unknown>).SimilarityFloorEvidenceSchema as
    | { safeParse: (value: unknown) => { success: boolean; data?: unknown } }
    | undefined;
  assert.ok(schema, 'SimilarityFloorEvidenceSchema is missing from contracts.generated.ts');
  const parsed = schema.safeParse(floorEvidence(options));
  assert.equal(parsed.success, true, 'the synthetic evidence must pass the generated schema');
  return parsed.data as Record<string, unknown>;
}

function withoutCalibrated(calibration: unknown): Record<string, unknown> {
  const copy = { ...(calibration as Record<string, unknown>) };
  for (const key of CALIBRATED_KEYS) delete copy[key];
  return copy;
}

async function profileRow(db: PGlite, id: string): Promise<Row> {
  const result = await db.query<{ row: Row }>('SELECT to_jsonb(p) AS row FROM public.embedding_profiles p WHERE p.id = $1', [id]);
  return result.rows[0]?.row as Row;
}

async function resetFloor(db: PGlite): Promise<void> {
  await db.query(
    `UPDATE public.embedding_profiles
        SET score_calibration = score_calibration - 'context_threshold_calibrated' - 'context_threshold_translated_calibrated',
            floor_calibration = NULL, floor_calibration_previous = NULL`,
  );
}

async function record(db: PGlite, profileId: string, evidence: unknown, actor: string | null = 'cli:operator'): Promise<Row> {
  const result = await db.query<Row>('SELECT * FROM public.rag_record_similarity_floor($1, $2::jsonb, $3)', [profileId, JSON.stringify(evidence), actor]);
  return result.rows[0] as Row;
}

async function rollback(db: PGlite, profileId: string, actor: string | null = 'cli:operator'): Promise<Row> {
  const result = await db.query<Row>('SELECT * FROM public.rag_rollback_similarity_floor($1, $2)', [profileId, actor]);
  return result.rows[0] as Row;
}

async function assertRefused(db: PGlite, run: () => Promise<unknown>, code: string, sqlstate: string, profileId = LEGACY_PROFILE_ID): Promise<void> {
  const before = await profileRow(db, profileId);
  await assert.rejects(run, (error: unknown) => {
    const failure = error as { message?: string; code?: string };
    assert.match(String(failure.message), new RegExp(`^floor_refused: ${code}$`));
    assert.equal(failure.code, sqlstate);
    return true;
  });
  if (before) assert.deepEqual(await profileRow(db, profileId), before, 'a refused call changes no column');
}

function mutate(evidence: Record<string, unknown>, apply: (value: Record<string, any>) => void): Record<string, unknown> {
  const copy = structuredClone(evidence) as Record<string, any>;
  apply(copy);
  return copy;
}

async function catalogSnapshot(db: PGlite): Promise<unknown> {
  const functions = await db.query(
    `SELECT p.oid::regprocedure::text AS signature, pg_get_functiondef(p.oid) AS body, p.proacl::text AS acl, p.proconfig
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname LIKE '%similarity_floor%' ORDER BY 1`,
  );
  const columns = await db.query(
    `SELECT column_name, data_type, is_nullable FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'embedding_profiles' ORDER BY column_name`,
  );
  const rows = await db.query('SELECT to_jsonb(p) AS row FROM public.embedding_profiles p ORDER BY p.id');
  return { functions: functions.rows, columns: columns.rows, rows: rows.rows };
}

async function earlierBodies(db: PGlite): Promise<string[]> {
  const result = await db.query<{ body: string }>(
    `SELECT pg_get_functiondef(to_regprocedure(s)) AS body
       FROM unnest(ARRAY['public.rag_list_embedding_profiles()', 'public.rag_record_eval_evidence(text, jsonb, text)']) AS s ORDER BY s`,
  );
  return result.rows.map((row) => row.body);
}

for (const mode of ['single-tenant', 'multi-tenant'] as const satisfies readonly Mode[]) {
  describe(`similarity floor calibration (${mode})`, () => {
    let db: PGlite;
    let edge: FakeEdge;
    let client: SupabaseClient;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      edge = await startFakeEdge({ db });
      client = serviceClient(edge);
    });

    after(async () => {
      await edge?.close();
      await db?.close();
    });

    test(`records a calibrated floor and lists it (${mode})`, async () => {
      await requireFunction(db, RECORD_FN);
      const evidence = parsedEvidence({ deploymentMode: mode });
      const recorded = await client.rpc('rag_record_similarity_floor', { p_profile_id: LEGACY_PROFILE_ID, p_evidence: evidence, p_actor: 'cli:operator' });
      assert.equal(recorded.error, null, recorded.error?.message);
      const row = (recorded.data as Row[])[0] as Row;
      assert.equal(row.profile_id, LEGACY_PROFILE_ID);
      assert.equal(row.context_threshold_calibrated, 0.42);
      assert.match(String(row.calibration_id), /^[0-9a-f]{64}$/);

      const listed = await client.rpc('rag_list_embedding_profiles');
      assert.equal(listed.error, null, listed.error?.message);
      const legacy = (listed.data as Row[]).find((profile) => profile.id === LEGACY_PROFILE_ID) as Row;
      const calibration = legacy.score_calibration as Record<string, unknown>;
      assert.equal(calibration.context_threshold_calibrated, 0.42);
      assert.equal(calibration.context_threshold, 0.65);
      const { context_threshold_calibrated: _value, context_threshold_translated_calibrated: _translated, ...rest } = calibration;
      assert.deepEqual(rest, SEEDED_LEGACY_CALIBRATION);
    });

    test(`refused: actor_required (${mode})`, async () => {
      await requireFunction(db, RECORD_FN);
      await resetFloor(db);
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, floorEvidence(), ' '), 'actor_required', '22023');
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, floorEvidence(), null), 'actor_required', '22023');
    });

    test(`refused: unknown_profile (${mode})`, async () => {
      await requireFunction(db, RECORD_FN);
      await assertRefused(db, () => record(db, 'no-such-profile', floorEvidence({ profileId: 'no-such-profile' })), 'unknown_profile', '22023');
    });

    test(`refused: invalid_evidence (${mode})`, async () => {
      await requireFunction(db, RECORD_FN);
      const base = floorEvidence();
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, [1, 2]), 'invalid_evidence', '22023');
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, mutate(base, (e) => { e.kind = 'other_kind'; })), 'invalid_evidence', '22023');
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, mutate(base, (e) => { e.schema_version = 2; })), 'invalid_evidence', '22023');
    });

    test(`refused: fixture_evidence (${mode})`, async () => {
      await requireFunction(db, RECORD_FN);
      const base = floorEvidence();
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, mutate(base, (e) => { e.source = 'fixture'; })), 'fixture_evidence', '55000');
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, mutate(base, (e) => { e.population = 'fixture'; })), 'fixture_evidence', '55000');
    });

    test(`refused: not_calibrated (${mode})`, async () => {
      await requireFunction(db, RECORD_FN);
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, mutate(floorEvidence(), (e) => { e.status = 'insufficient_data'; })), 'not_calibrated', '55000');
    });

    test(`refused: gate_not_passed (${mode})`, async () => {
      await requireFunction(db, RECORD_FN);
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, mutate(floorEvidence(), (e) => { e.gate.passed = false; })), 'gate_not_passed', '55000');
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, mutate(floorEvidence(), (e) => { e.gate.passed = 'true'; })), 'gate_not_passed', '55000');
    });

    test(`refused: profile_mismatch (${mode})`, async () => {
      await requireFunction(db, RECORD_FN);
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, floorEvidence({ model: 'other-model' })), 'profile_mismatch', '55000');
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, floorEvidence({ dims: 1024 })), 'profile_mismatch', '55000');
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, floorEvidence({ profileId: 'qwen3-8b-1024' })), 'profile_mismatch', '55000');
    });

    test(`refused: threshold_out_of_range (${mode})`, async () => {
      await requireFunction(db, RECORD_FN);
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, floorEvidence({ value: 1.2 })), 'threshold_out_of_range', '22023');
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, floorEvidence({ value: 0 })), 'threshold_out_of_range', '22023');
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, floorEvidence({ translated: 1 })), 'threshold_out_of_range', '22023');
      await assertRefused(db, () => record(db, LEGACY_PROFILE_ID, mutate(floorEvidence(), (e) => { e.values.context_threshold_calibrated = '0.4'; })), 'threshold_out_of_range', '22023');
    });

    test(`refused: profile_not_serving (${mode})`, async () => {
      await requireFunction(db, RECORD_FN);
      const other = await db.query<{ id: string; model: string; dims: number }>(
        "SELECT id, model, dims FROM public.embedding_profiles WHERE status <> 'active' AND storage <> 'legacy_column' ORDER BY id LIMIT 1",
      );
      const target = other.rows[0];
      assert.ok(target, 'a non-serving profile is seeded');
      await assertRefused(
        db,
        () => record(db, target.id, floorEvidence({ profileId: target.id, model: target.model, dims: target.dims })),
        'profile_not_serving',
        '55000',
        target.id,
      );
    });

    test(`the legacy-column row is accepted whatever its status, the active row too (${mode})`, async () => {
      await requireFunction(db, RECORD_FN);
      await resetFloor(db);
      const other = await db.query<{ id: string; model: string; dims: number }>(
        "SELECT id, model, dims FROM public.embedding_profiles WHERE storage <> 'legacy_column' ORDER BY id LIMIT 1",
      );
      const target = other.rows[0] as { id: string; model: string; dims: number };
      await db.query("UPDATE public.embedding_profiles SET status = 'available' WHERE id = $1", [LEGACY_PROFILE_ID]);
      await db.query("UPDATE public.embedding_profiles SET status = 'active' WHERE id = $1", [target.id]);
      try {
        assert.equal((await record(db, LEGACY_PROFILE_ID, floorEvidence())).context_threshold_calibrated, 0.42);
        const active = await record(db, target.id, floorEvidence({ profileId: target.id, model: target.model, dims: target.dims, value: 0.31 }));
        assert.equal(active.context_threshold_calibrated, 0.31);
      } finally {
        await db.query("UPDATE public.embedding_profiles SET status = 'available' WHERE id = $1", [target.id]);
        await db.query("UPDATE public.embedding_profiles SET status = 'active' WHERE id = $1", [LEGACY_PROFILE_ID]);
        await resetFloor(db);
      }
    });

    test(`a translated value is written when present and removed when absent (${mode})`, async () => {
      await requireFunction(db, RECORD_FN);
      await resetFloor(db);
      await record(db, LEGACY_PROFILE_ID, floorEvidence({ translated: 0.37 }));
      let row = await profileRow(db, LEGACY_PROFILE_ID);
      assert.equal((row.score_calibration as Row).context_threshold_translated_calibrated, 0.37);
      await record(db, LEGACY_PROFILE_ID, floorEvidence({ value: 0.44 }));
      row = await profileRow(db, LEGACY_PROFILE_ID);
      assert.equal('context_threshold_translated_calibrated' in (row.score_calibration as Row), false);
      assert.equal((row.score_calibration as Row).context_threshold_calibrated, 0.44);
      await resetFloor(db);
    });

    test(`other score_calibration keys never change (${mode})`, async () => {
      await requireFunction(db, ROLLBACK_FN);
      await resetFloor(db);
      const before = withoutCalibrated((await profileRow(db, LEGACY_PROFILE_ID)).score_calibration);
      assert.deepEqual(before, SEEDED_LEGACY_CALIBRATION);
      const steps: Array<() => Promise<unknown>> = [
        () => record(db, LEGACY_PROFILE_ID, floorEvidence({ translated: 0.36 })),
        () => record(db, LEGACY_PROFILE_ID, floorEvidence({ value: 0.5 })),
        () => rollback(db, LEGACY_PROFILE_ID),
        () => rollback(db, LEGACY_PROFILE_ID),
      ];
      for (const step of steps) {
        await step();
        assert.deepEqual(withoutCalibrated((await profileRow(db, LEGACY_PROFILE_ID)).score_calibration), before);
      }
    });

    test(`second record keeps the first and rollback restores it, then clears, then refuses (${mode})`, async () => {
      await requireFunction(db, ROLLBACK_FN);
      await resetFloor(db);
      const first = await record(db, LEGACY_PROFILE_ID, floorEvidence({ value: 0.41, translated: 0.35 }));
      const second = await record(db, LEGACY_PROFILE_ID, floorEvidence({ value: 0.47, runId: 'run-002' }));
      assert.notEqual(first.calibration_id, second.calibration_id);
      let row = await profileRow(db, LEGACY_PROFILE_ID);
      assert.equal((row.floor_calibration_previous as Row).calibration_id, first.calibration_id);
      assert.equal((row.floor_calibration as Row).calibration_id, second.calibration_id);
      assert.equal((row.floor_calibration as Row).recorded_by, 'cli:operator');

      const restored = await rollback(db, LEGACY_PROFILE_ID);
      assert.equal(restored.profile_id, LEGACY_PROFILE_ID);
      assert.equal(restored.restored_calibration_id, first.calibration_id);
      row = await profileRow(db, LEGACY_PROFILE_ID);
      assert.equal((row.score_calibration as Row).context_threshold_calibrated, 0.41);
      assert.equal((row.score_calibration as Row).context_threshold_translated_calibrated, 0.35);
      assert.equal((row.floor_calibration as Row).calibration_id, first.calibration_id);
      assert.equal(row.floor_calibration_previous, null);

      const cleared = await rollback(db, LEGACY_PROFILE_ID);
      assert.equal(cleared.restored_calibration_id, null);
      row = await profileRow(db, LEGACY_PROFILE_ID);
      for (const key of CALIBRATED_KEYS) assert.equal(key in (row.score_calibration as Row), false);
      assert.equal(row.floor_calibration, null);

      await assertRefused(db, () => rollback(db, LEGACY_PROFILE_ID), 'nothing_to_roll_back', '55000');
      await assertRefused(db, () => rollback(db, LEGACY_PROFILE_ID, ''), 'actor_required', '22023');
      await assertRefused(db, () => rollback(db, 'no-such-profile'), 'unknown_profile', '22023');
    });

    test(`floor status lists every profile and the stored record (${mode})`, async () => {
      await requireFunction(db, STATUS_FN);
      await resetFloor(db);
      const recorded = await record(db, LEGACY_PROFILE_ID, floorEvidence({ specDigit: '9' }));
      const all = await db.query<Row>('SELECT * FROM public.rag_similarity_floor_status()');
      const count = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM public.embedding_profiles');
      assert.equal(all.rows.length, count.rows[0]?.n);
      const one = await db.query<Row>('SELECT * FROM public.rag_similarity_floor_status($1)', [LEGACY_PROFILE_ID]);
      assert.equal(one.rows.length, 1);
      const row = one.rows[0] as Row;
      assert.deepEqual(Object.keys(row).sort(), [
        'calibration_id', 'context_threshold', 'context_threshold_calibrated', 'context_threshold_translated',
        'context_threshold_translated_calibrated', 'dims', 'fitted_on', 'gate_spec_sha256', 'has_previous', 'id', 'model',
        'recorded_at', 'recorded_by', 'status', 'storage',
      ]);
      assert.equal(row.context_threshold, 0.65);
      assert.equal(row.context_threshold_translated, null);
      assert.equal(row.context_threshold_calibrated, 0.42);
      assert.equal(row.calibration_id, recorded.calibration_id);
      assert.equal(row.recorded_by, 'cli:operator');
      assert.equal(row.has_previous, false);
      assert.equal(row.gate_spec_sha256, '9'.repeat(64));
      assert.equal((row.fitted_on as Row).golden_manifest_sha256, 'c'.repeat(64));
      await resetFloor(db);
    });

    test(`anon and authenticated cannot execute the three functions (${mode})`, async () => {
      for (const signature of NEW_FUNCTIONS) await requireFunction(db, signature);
      const result = await db.query<{ fn: string; anon: boolean; authenticated: boolean; service_role: boolean; public_exec: boolean }>(
        `SELECT s AS fn,
                has_function_privilege('anon', to_regprocedure(s), 'EXECUTE') AS anon,
                has_function_privilege('authenticated', to_regprocedure(s), 'EXECUTE') AS authenticated,
                has_function_privilege('service_role', to_regprocedure(s), 'EXECUTE') AS service_role,
                COALESCE((SELECT bool_or(a.grantee = 0) FROM pg_proc p, aclexplode(p.proacl) a WHERE p.oid = to_regprocedure(s) AND a.privilege_type = 'EXECUTE'), true) AS public_exec
           FROM unnest($1::text[]) AS s`,
        [NEW_FUNCTIONS],
      );
      for (const row of result.rows) {
        assert.deepEqual({ anon: row.anon, authenticated: row.authenticated, public_exec: row.public_exec, service_role: row.service_role },
          { anon: false, authenticated: false, public_exec: false, service_role: true }, row.fn);
      }
      for (const role of ['anon', 'authenticated']) {
        await db.exec(`SET ROLE ${role}`);
        try {
          await assert.rejects(() => db.query('SELECT * FROM public.rag_similarity_floor_status()'), /permission denied/);
          await assert.rejects(() => db.query('SELECT * FROM public.rag_rollback_similarity_floor($1, $2)', [LEGACY_PROFILE_ID, 'x']), /permission denied/);
          await assert.rejects(
            () => db.query('SELECT * FROM public.rag_record_similarity_floor($1, $2::jsonb, $3)', [LEGACY_PROFILE_ID, JSON.stringify(floorEvidence()), 'x']),
            /permission denied/,
          );
        } finally {
          await db.exec('RESET ROLE');
        }
      }
    });

    test(`the three functions are definers with an empty search path (${mode})`, async () => {
      const result = await db.query<{ fn: string; definer: boolean; config: string[] | null }>(
        `SELECT s AS fn, p.prosecdef AS definer, p.proconfig AS config FROM unnest($1::text[]) AS s JOIN pg_proc p ON p.oid = to_regprocedure(s)`,
        [NEW_FUNCTIONS],
      );
      assert.equal(result.rows.length, 3);
      for (const row of result.rows) {
        assert.equal(row.definer, true, row.fn);
        assert.ok((row.config ?? []).some((entry) => entry === 'search_path=""' || entry === 'search_path='), `${row.fn}: ${String(row.config)}`);
      }
    });

    test(`applying 1034 a second time changes neither the catalog nor any row (${mode})`, async () => {
      for (const signature of NEW_FUNCTIONS) await requireFunction(db, signature);
      await resetFloor(db);
      await record(db, LEGACY_PROFILE_ID, floorEvidence());
      const before = await catalogSnapshot(db);
      await db.exec(fs.readFileSync(MIGRATION_1034, 'utf8'));
      assert.deepEqual(await catalogSnapshot(db), before);
      await resetFloor(db);
    });
  });

  describe(`1034 on top of the earlier migrations (${mode})`, () => {
    test(`1034 leaves every earlier function body unchanged (${mode})`, async () => {
      const empty = await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false });
      try {
        const files = migrationFiles(mode);
        assert.ok(files.includes(MIGRATION_1034));
        await applyMigrationFiles(empty.db, files.filter((file) => file !== MIGRATION_1034));
        const before = await earlierBodies(empty.db);
        assert.equal(before.length, 2);
        await applyMigrationFiles(empty.db, [MIGRATION_1034]);
        for (const signature of NEW_FUNCTIONS) await requireFunction(empty.db, signature);
        assert.deepEqual(await earlierBodies(empty.db), before);
      } finally {
        await empty.db.close();
      }
    });
  });
}
