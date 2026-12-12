import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createEmptyFixtureDatabase, FIXTURE_USER_ID, seedRunHalfvec } from '../eval/harness/pglite-supabase.mts';
import { embedText } from '../eval/harness/fixture-embedder.mts';
import { loadRunConfig, parseRunConfig, RunConfigError } from '../eval/harness/run-config.mts';

/**
 * Phase 12 (plan 12-09): the three run configurations of 12-GATES.md, the harness key halfvec_prepare (ready | not_ready) and the
 * not-ready preparation of every fixture tenant. Neutral synthetic rows only.
 */
const ROOT = path.join(__dirname, '..');
const RUNS_DIR = path.join(ROOT, 'eval', 'config', 'runs');
const SECOND_USER = '00000000-0000-4000-8000-0000000000f2';

function parse(raw: Record<string, unknown>) {
  return parseRunConfig({ name: 'p12-inline', overrides: null, ...raw }, 'inline');
}

describe('Phase 12 run configurations (12-GATES.md, "Run configurations")', () => {
  test('the three run files load with RAG_DENSE_STORAGE=halfvec', () => {
    const on = loadRunConfig(path.join(RUNS_DIR, 'halfvec-on.json'));
    const v2 = loadRunConfig(path.join(RUNS_DIR, 'v2-halfvec-on.json'));
    const notReady = loadRunConfig(path.join(RUNS_DIR, 'halfvec-not-ready.json'));
    expect(on.env).toEqual({ RAG_DENSE_STORAGE: 'halfvec' });
    expect(on.halfvecPrepare).toBeUndefined();
    expect(v2.env).toEqual({ ...loadRunConfig(path.join(RUNS_DIR, 'v2-all-off.json')).env, RAG_DENSE_STORAGE: 'halfvec' });
    expect(notReady.env).toEqual({ RAG_DENSE_STORAGE: 'halfvec' });
    expect(notReady.halfvecPrepare).toBe('not_ready');
    expect([on.name, v2.name, notReady.name]).toEqual(['halfvec-on', 'v2-halfvec-on', 'halfvec-not-ready']);
  });

  test('halfvec_prepare accepts ready and not_ready only and is refused without echo otherwise', () => {
    const env = { RAG_DENSE_STORAGE: 'halfvec' };
    expect(parse({ env, halfvec_prepare: 'ready' }).halfvecPrepare).toBe('ready');
    expect(parse({ env, halfvec_prepare: 'not_ready' }).halfvecPrepare).toBe('not_ready');
    for (const value of ['unexpected-value', 'READY', '', 'true', 1, null]) {
      try {
        parse({ env, halfvec_prepare: value });
        expect.unreachable(`halfvec_prepare ${JSON.stringify(value)} was accepted`);
      } catch (error) {
        expect(error).toBeInstanceOf(RunConfigError);
        expect(String((error as Error).message)).not.toContain('unexpected-value');
      }
    }
  });

  test('halfvec_prepare needs RAG_DENSE_STORAGE=halfvec (nothing is prepared at float4)', () => {
    expect(() => parse({ env: {}, halfvec_prepare: 'not_ready' })).toThrow(RunConfigError);
    expect(() => parse({ env: { RAG_DENSE_STORAGE: 'float4' }, halfvec_prepare: 'ready' })).toThrow(RunConfigError);
  });

  test('the comparison spec names the phase 12 runs for both fixture modes', () => {
    const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'eval', 'config', 'phase12-comparison.json'), 'utf8'));
    expect(spec.schema_version).toBe(2);
    const runs = new Map<string, { fixture_mode: string; base?: string; env?: Record<string, string>; baseline_run?: string; checks: unknown[] }>(
      spec.runs.map((run: { name: string }) => [run.name, run]),
    );
    for (const [suffix, mode] of [
      ['', 'prechunked'],
      ['-ingest', 'ingest'],
    ] as const) {
      const off = runs.get(`halfvec-off${suffix}`);
      expect(off?.fixture_mode).toBe(mode);
      expect(off?.base).toBeUndefined();
      expect(off?.checks).toContain('paired_all_zero');
      expect(runs.get(`v2-halfvec-off${suffix}`)?.checks).toEqual(['report_only']);
      expect(runs.get(`v2-halfvec-off${suffix}`)?.base).toBe('eval/config/runs/v2-all-off.json');
      const fallback = runs.get(`v2-halfvec-default${suffix}`);
      expect(fallback?.env).toEqual({ RAG_DENSE_STORAGE: 'float4' });
      expect(fallback?.checks).toContainEqual({ kind: 'equal_runs', reference: `v2-halfvec-off${suffix}` });
      expect(runs.get(`halfvec-on${suffix}`)?.base).toBe('eval/config/runs/halfvec-on.json');
      expect(runs.get(`halfvec-on${suffix}`)?.checks).toContain('gate');
      const v2On = runs.get(`v2-halfvec-on${suffix}`);
      expect(v2On?.base).toBe('eval/config/runs/v2-halfvec-on.json');
      expect(v2On?.baseline_run).toBe(`v2-halfvec-off${suffix}`);
      expect(v2On?.checks).toContain('gate');
      const notReady = runs.get(`halfvec-not-ready${suffix}`);
      expect(notReady?.base).toBe('eval/config/runs/halfvec-not-ready.json');
      expect(notReady?.checks).toContainEqual({ kind: 'equal_runs', reference: `halfvec-off${suffix}` });
    }
  });
});

describe('halfvec-not-ready preparation (G12-FIX-3, second half)', () => {
  let db: PGlite;
  const saved = process.env.RAG_DENSE_STORAGE;

  beforeAll(async () => {
    db = (await createEmptyFixtureDatabase({ deploymentMode: 'multi-tenant' })).db;
    await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [SECOND_USER, 'second-user@example.invalid']);
    for (const userId of [FIXTURE_USER_ID, SECOND_USER]) {
      const documentId = crypto.randomUUID();
      await db.query(
        `INSERT INTO public.documents (id, filename, content, metadata, user_id) VALUES ($1, $2, 'neutral sample', '{}'::jsonb, $3)`,
        [documentId, `p12-${userId.slice(-2)}.txt`, userId],
      );
      for (let index = 0; index < 3; index += 1) {
        await db.query(
          `INSERT INTO public.document_chunks (id, document_id, content, embedding, chunk_index, metadata)
           VALUES ($1, $2, $3, $4::vector, $5, '{}'::jsonb)`,
          [crypto.randomUUID(), documentId, `neutral line ${index}`, JSON.stringify(embedText(`neutral line ${index}`)), index],
        );
      }
    }
  });

  afterAll(async () => {
    if (saved === undefined) delete process.env.RAG_DENSE_STORAGE;
    else process.env.RAG_DENSE_STORAGE = saved;
    await db?.close().catch(() => undefined);
  });

  test('halfvec-not-ready leaves every fixture tenant converting, with every copy row written', async () => {
    const config = loadRunConfig(path.join(RUNS_DIR, 'halfvec-not-ready.json'));
    process.env.RAG_DENSE_STORAGE = config.env.RAG_DENSE_STORAGE;
    const inputs: Record<string, string> = {};
    const report = await seedRunHalfvec({ db, sqlSha256: inputs }, { prepare: config.halfvecPrepare });
    expect(report).toEqual({ prepare: 'not_ready', tenants: 2, converted_rows: 6 });
    expect(Object.keys(inputs)).toEqual(['halfvec:not_ready']);
    const states = await db.query<{ tenant_key: string; status: string; converted: boolean }>(
      'SELECT tenant_key, status, converted_at IS NOT NULL AS converted FROM public.rag_halfvec_state ORDER BY tenant_key',
    );
    expect(states.rows.map((row) => [row.status, row.converted])).toEqual([
      ['converting', true],
      ['converting', true],
    ]);
    const copies = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM public.rag_chunk_halfvec');
    expect(copies.rows[0]!.n).toBe(6);
  });
});
