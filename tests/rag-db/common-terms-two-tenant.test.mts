import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { createPgliteAdmin } from '../helpers/pglite-admin.ts';
import { readCommonTermStats, selectCommonTermDrops, type CommonTermStatsClient } from '../../src/lib/rag/lexical/common-terms.ts';
import { resetLexstatsCacheForTests } from '../../src/lib/rag/lexical/stats.ts';

/**
 * Plan 08.1-34 (D-60): the common-term cutoff reads df and N of the caller's tenant only, from the real 0900 tables through the
 * real rag_lexstats_status; another tenant's statistics never change its drops. Neutral generated tokens only.
 */
const TENANT_A = 'u:00000000-0000-4000-8000-00000000a001';
const TENANT_B = 'u:00000000-0000-4000-8000-00000000b002';
const PARAMS = { share: 0.2, keep: 1, minChunks: 0 };

let db: PGlite;

async function seed(tenant: string, chunks: Record<string, number>, df: Record<string, Record<string, number>>): Promise<void> {
  await db.query("INSERT INTO public.rag_lexical_stats_state (tenant_key, status) VALUES ($1, 'ready')", [tenant]);
  for (const [profile, count] of Object.entries(chunks)) {
    await db.query(
      "INSERT INTO public.rag_lexical_corpus (tenant_key, corpus, chunking_profile_id, language, chunk_count, total_len) VALUES ($1, 'chunks', $2, 'en', $3, $4)",
      [tenant, profile, count, count * 10],
    );
  }
  for (const [profile, rows] of Object.entries(df)) {
    for (const [lexeme, value] of Object.entries(rows)) {
      await db.query(
        "INSERT INTO public.rag_lexical_df (tenant_key, corpus, lexeme, chunking_profile_id, language, df) VALUES ($1, 'chunks', $2, $3, 'en', $4)",
        [tenant, lexeme, profile, value],
      );
    }
  }
}

describe('common-term statistics read, two tenants (plan 08.1-34)', () => {
  before(async () => {
    ({ db } = await createEmptyFixtureDatabase({ deploymentMode: 'multi-tenant' }));
    await seed(TENANT_A, { p1: 600, p2: 400 }, { p1: { wcommon: 300, wrare: 5 }, p2: { wcommon: 200 } });
    await seed(TENANT_B, { p1: 10 }, { p1: { wrare: 9, wother: 9 } });
  });

  after(async () => {
    await db.close();
  });

  test('tenant A reads its own df summed over profiles and its own N', async () => {
    resetLexstatsCacheForTests();
    const client = createPgliteAdmin(db) as unknown as CommonTermStatsClient;
    const stats = await readCommonTermStats(client, TENANT_A, ['wcommon', 'wrare', 'wother', 'w9']);
    assert.equal(stats.status, 'ready');
    if (stats.status !== 'ready') return;
    assert.equal(stats.chunks, 1000);
    assert.deepEqual(Object.fromEntries(stats.df), { wcommon: 500, wrare: 5, wother: 0 });
    assert.deepEqual(selectCommonTermDrops(['wcommon', 'wrare', 'wother'], stats, PARAMS, new Set()).tokens, ['wrare', 'wother']);
  });

  test("tenant B's drops follow its own statistics, never A's", async () => {
    resetLexstatsCacheForTests();
    const client = createPgliteAdmin(db) as unknown as CommonTermStatsClient;
    const stats = await readCommonTermStats(client, TENANT_B, ['wcommon', 'wrare', 'wother']);
    assert.equal(stats.status, 'ready');
    if (stats.status !== 'ready') return;
    assert.equal(stats.chunks, 10);
    assert.deepEqual(Object.fromEntries(stats.df), { wcommon: 0, wrare: 9, wother: 9 });
    assert.deepEqual(selectCommonTermDrops(['wcommon', 'wrare', 'wother'], stats, PARAMS, new Set()).tokens, ['wcommon']);
  });

  test('a tenant without statistics, or a malformed key, reads unavailable and never throws', async () => {
    resetLexstatsCacheForTests();
    const client = createPgliteAdmin(db) as unknown as CommonTermStatsClient;
    assert.deepEqual(await readCommonTermStats(client, 'u:00000000-0000-4000-8000-00000000c003', ['wcommon']), { status: 'unavailable' });
    assert.deepEqual(await readCommonTermStats(client, 'not a key', ['wcommon']), { status: 'unavailable' });
  });
});
