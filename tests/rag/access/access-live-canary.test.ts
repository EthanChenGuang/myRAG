import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../../eval/harness/fake-edge.mts';
import { createFixtureDatabase, pgliteRpcClient, type DeploymentMode } from '../../../eval/harness/pglite-supabase.mts';
import {
  EXPECTED_RESULTS,
  LIVE_LEGS,
  parseArgs,
  productRetrieval,
  runAccessLiveCanary,
  type CanaryRetrieval,
  type CanaryStore,
} from '../../../scripts/rag/access-live-canary.mts';

// Phase 4.3 plan 54 task 1 (EVAL-21): the live canary's core run against the fixture edge (dry run). Seed, every leg for member-a and the
// outsider, the negative control and the clean-up on success and on failure; the run's log never carries the service key.

const IDENT = /^[a-z_]+$/;

function pgliteStore(db: PGlite): CanaryStore {
  const table = (name: string) => {
    if (!IDENT.test(name)) throw new Error(`bad identifier ${name}`);
    return name;
  };
  return {
    rpc: pgliteRpcClient(db),
    async createUser(email) {
      const id = crypto.randomUUID();
      await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [id, email]);
      return id;
    },
    async deleteUser(id) {
      await db.query('DELETE FROM auth.users WHERE id = $1', [id]);
    },
    async userExists(id) {
      return (await db.query('SELECT 1 FROM auth.users WHERE id = $1', [id])).rows.length > 0;
    },
    async insert(name, rows) {
      const t = table(name);
      const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))].map(table).join(', ');
      await db.query(`INSERT INTO ${t} (${columns}) SELECT ${columns} FROM jsonb_populate_recordset(NULL::${t}, $1::jsonb)`, [JSON.stringify(rows)]);
    },
    async deleteIn(name, column, values) {
      await db.query(`DELETE FROM ${table(name)} WHERE ${table(column)}::text = ANY($1::text[])`, [values]);
    },
    async countIn(name, column, values) {
      const out = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table(name)} WHERE ${table(column)}::text = ANY($1::text[])`, [values]);
      return out.rows[0]!.n;
    },
  };
}

const savedEnv: Record<string, string | undefined> = {};
let edge: FakeEdge | null = null;

function setEnv(values: Record<string, string>): void {
  for (const [name, value] of Object.entries(values)) {
    if (!(name in savedEnv)) savedEnv[name] = process.env[name];
    process.env[name] = value;
  }
}

afterAll(async () => {
  for (const [name, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  await edge?.close();
});

describe('access live canary: argument parsing', () => {
  it('accepts the two modes and --dry-run and refuses anything else', () => {
    expect(parseArgs(['--mode', 'single-tenant'])).toEqual({ mode: 'single-tenant', dryRun: false });
    expect(parseArgs(['--mode', 'multi-tenant', '--dry-run'])).toEqual({ mode: 'multi-tenant', dryRun: true });
    expect(parseArgs(['--mode', 'other'])).toBeNull();
    expect(parseArgs([])).toBeNull();
    expect(parseArgs(['--mode', 'single-tenant', '--tenant', 'x'])).toBeNull();
  });
});

for (const mode of ['multi-tenant', 'single-tenant'] as DeploymentMode[]) {
  describe(`access live canary dry run (${mode})`, () => {
    let db: PGlite;
    let corpusDir: string;
    let store: CanaryStore;
    let retrieval: CanaryRetrieval;
    let serviceKey: string;

    beforeAll(async () => {
      corpusDir = fs.mkdtempSync(path.join(os.tmpdir(), 'access-live-canary-'));
      db = (await createFixtureDatabase({ deploymentMode: mode, corpusDir, relex: false })).db;
      if (edge === null) edge = await startFakeEdge({ db, documentFilenameFilter: true });
      else edge.useDatabase(db);
      const processEnv = fixtureProcessEnv(edge.url);
      serviceKey = processEnv.SUPABASE_SERVICE_ROLE_KEY as string;
      setEnv({
        ...processEnv,
        NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE: mode,
        MYRAG_DEPLOYMENT_MODE: mode,
        RAG_SUPPORTED_LANGUAGES: 'zh,en,it',
        RAG_PRIMARY_LANGUAGE: 'en',
      });
      const client = createClient(edge.url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const deps = await import('@/lib/rag/deps');
      (await import('@/lib/rag/embeddings/registry')).resetEmbeddingProvidersForTests();
      (await import('@/lib/rag/embeddings/active-profile')).resetActiveProfileForTests();
      (await import('@/lib/rag/tenant/access-startup')).resetAccessStartupForTests();
      deps.resetRagDepsForTests();
      deps.setRagDepsForTests({ adminClient: () => client });
      store = pgliteStore(db);
      retrieval = await productRetrieval(mode);
    }, 240_000);

    afterAll(async () => {
      (await import('@/lib/rag/tenant/access-startup')).resetAccessStartupForTests();
      (await import('@/lib/rag/deps')).resetRagDepsForTests();
      await db?.close();
      fs.rmSync(corpusDir, { recursive: true, force: true });
    });

    it('every leg passes for member-a and the outsider and the clean-up leaves no row', async () => {
      const lines: string[] = [];
      const report = await runAccessLiveCanary({ mode, store, retrieval, runTag: `dry${mode === 'multi-tenant' ? 'm' : 's'}1`, log: (line) => lines.push(line) });
      const failed = report.legs.filter((leg) => !leg.pass);
      expect(failed, JSON.stringify(failed)).toEqual([]);
      expect(report.legs).toHaveLength(EXPECTED_RESULTS);
      expect(report.legs.filter((leg) => leg.leg.endsWith(':control'))).toHaveLength(LIVE_LEGS.length);
      expect(report.cleanup).toEqual({ done: true, remaining: { documents: 0, document_chunks: 0, rag_access_groups: 0, organizations: 0, users: 0 } });
      expect(report.ok).toBe(true);
      const log = lines.join('\n');
      expect(log).not.toContain(serviceKey);
      expect(log).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
      const left = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM documents WHERE filename LIKE 'quorvel-%' OR filename LIKE 'open-calendar-%'");
      expect(left.rows[0]!.n).toBe(0);
    }, 240_000);

    it('negative control: an outsider result carrying a restricted marker fails its leg', async () => {
      let markerSource = '';
      const leaky: CanaryRetrieval = {
        ...retrieval,
        async scopeFor(userId, orgId) {
          return { inner: await retrieval.scopeFor(userId, orgId), userId };
        },
        async retrieve(scope, query, strict) {
          const wrapped = scope as { inner: unknown };
          const out = await retrieval.retrieve(wrapped.inner, query, strict);
          markerSource ||= (await db.query<{ content: string }>("SELECT content FROM document_chunks WHERE content LIKE '%quorvelchilden%' LIMIT 1")).rows[0]?.content ?? '';
          return { ...out, injected: markerSource };
        },
      };
      const report = await runAccessLiveCanary({ mode, store, retrieval: leaky, runTag: `neg${mode === 'multi-tenant' ? 'm' : 's'}1`, log: () => undefined });
      expect(report.ok).toBe(false);
      expect(report.legs.some((leg) => leg.identity === 'outsider' && !leg.pass && leg.reason?.startsWith('leaked_markers'))).toBe(true);
      expect(report.cleanup.done).toBe(true);
    }, 240_000);

    it('a failure after the seed still removes everything the run created', async () => {
      const report = await runAccessLiveCanary({ mode, store, retrieval, runTag: `fail${mode === 'multi-tenant' ? 'm' : 's'}1`, failAfterSeed: true, log: () => undefined });
      expect(report.ok).toBe(false);
      expect(report.legs).toEqual([]);
      expect(report.cleanup.done).toBe(true);
      const users = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM auth.users WHERE email LIKE 'canary-%'");
      expect(users.rows[0]!.n).toBe(0);
    }, 240_000);
  });
}
