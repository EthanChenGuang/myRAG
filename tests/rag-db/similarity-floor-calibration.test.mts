import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { PGlite } from '@electric-sql/pglite';
import * as contracts from '@/lib/rag-eval/contracts.generated';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { createEmptyFixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { LEGACY_PROFILE_ID, floorEvidence } from '../helpers/floor-evidence.mts';

const RECORD_FN = 'rag_record_similarity_floor(text,jsonb,text)';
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
  });
}
