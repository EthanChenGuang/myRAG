import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// Quick legacy-rpc-profile (migration 1053): the two legacy dense RPCs (match_document_chunks in single-tenant mode,
// match_documents_by_workspace in multi-tenant mode) serve RAG_PIPELINE=legacy chat and voice and the media and general-overview stages of
// every pipeline. They return status = 'ready' rows only, and 0404's rag_chunks_profile_status turns a 'ready' row of any other chunking
// profile into 'variant', so they read legacy-profile rows only. Part 1 pins today's rows on a fixture with three chunking profiles: with
// the switch off each RPC answers exactly what a brute-force reference query over the same predicates answers (the 1049 contract). Part 2:
// with rag_runtime_settings dense_profile_scope = 'on' they add the literal test chunking_profile_id = 'legacy' (so the 1051 partial HNSW
// index of legacy can serve them) and answer the same rows. Neutral values and seeded directions only.

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const DIMS = 1536;
const SIDE = 'side-fixed-512';
const ALT = 'alt-struct-256';
const GROUP = 'g:00000000-0000-4000-8000-105300000099';
const id = (kind: string, n: number): string => `00000000-0000-4000-8000-${kind}${String(n).padStart(8, '0')}`;
const IDS = { owner: id('1053', 1), other: id('1053', 2), org: id('1053', 3), bigOrg: id('1053', 4) };

type Row = Record<string, unknown>;

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

function unitVector(seed: number): number[] {
  let state = seed >>> 0 || 1;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5;
  };
  const raw = Array.from({ length: DIMS }, next);
  const norm = Math.sqrt(raw.reduce((sum, x) => sum + x * x, 0));
  return raw.map((x) => Number((x / norm).toFixed(6)));
}

const vectorText = (v: number[]): string => JSON.stringify(v);

/** A query near a seeded chunk direction, so similarities spread above and below the thresholds used. */
function nearQuery(seed: number, mix: number): number[] {
  const a = unitVector(seed);
  const b = unitVector(seed + 777777);
  return a.map((x, i) => Number((x * mix + b[i]! * (1 - mix)).toFixed(6)));
}

let seedCounter = 10000;
let chunkCounter = 0;

interface Workspace {
  orgId: string | null;
  userId: string;
}

interface ChunkSpec {
  profile: string;
  isCurrent?: boolean;
  status?: string;
  vector?: number[];
}

async function insertDocument(db: PGlite, multi: boolean, ws: Workspace, groups: string[], chunks: ChunkSpec[]): Promise<string[]> {
  const docId = id('d053', ++chunkCounter);
  const columns = ['id', 'filename', 'content', 'user_id', 'access_groups', ...(multi ? ['organization_id'] : [])];
  const values: unknown[] = [docId, `${docId}.md`, 'Neutral synthetic record.', ws.userId, groups, ...(multi ? [ws.orgId] : [])];
  await db.query(
    `INSERT INTO public.documents (${columns.join(', ')}) VALUES (${values.map((_, i) => (i === 4 ? `$${i + 1}::text[]` : `$${i + 1}`)).join(', ')})`,
    values,
  );
  const ids: string[] = [];
  for (const [n, c] of chunks.entries()) {
    const chunkId = id('c053', ++chunkCounter);
    ids.push(chunkId);
    await db.query(
      `INSERT INTO public.document_chunks (id, document_id, content, chunk_index, chunking_profile_id, embedding, access_groups, is_current, status)
       VALUES ($1, $2, $3, $4, $5, $6::public.vector, $7::text[], $8, $9)`,
      [chunkId, docId, `Neutral synthetic sentence ${n}.`, n, c.profile, vectorText(c.vector ?? unitVector(++seedCounter)), groups, c.isCurrent ?? true, c.status ?? 'ready'],
    );
  }
  return ids;
}

async function setScope(db: PGlite, value: 'on' | 'off' | null): Promise<void> {
  await db.query("DELETE FROM public.rag_runtime_settings WHERE key = 'dense_profile_scope'");
  if (value !== null) await db.query("INSERT INTO public.rag_runtime_settings (key, value) VALUES ('dense_profile_scope', $1)", [value]);
}

interface Hit {
  id: string;
  similarity: number;
}

interface Call {
  query: number[];
  threshold: number;
  count: number;
  keys: string[] | null;
  all: boolean;
  ws: Workspace;
}

async function callRpc(db: PGlite, mode: DeploymentMode, c: Call): Promise<Hit[]> {
  const out =
    mode === 'single-tenant'
      ? await rows(
          db,
          `SELECT chunk_id::text AS id, similarity FROM public.match_document_chunks($1::public.vector, $2, $3, $4::text[], $5)`,
          [vectorText(c.query), c.threshold, c.count, c.keys, c.all],
        )
      : await rows(
          db,
          `SELECT id::text AS id, similarity FROM public.match_documents_by_workspace($1::public.vector, $2, $3, $4::uuid, $5::uuid, $6::text[], $7)`,
          [vectorText(c.query), c.count, c.threshold, c.ws.orgId, c.ws.userId, c.keys, c.all],
        );
  return out.map((r) => ({ id: String(r.id), similarity: Number(r.similarity) }));
}

/** The 1049 contract as a brute-force query: every predicate of the body, exact order, no index. */
async function reference(db: PGlite, mode: DeploymentMode, c: Call): Promise<Hit[]> {
  const restrict = c.keys !== null && !c.all;
  const ws =
    mode === 'single-tenant'
      ? '($5::uuid IS NULL OR $6::uuid IS NOT NULL OR true)'
      : '(($5::uuid IS NULL AND d.user_id = $6::uuid AND d.organization_id IS NULL) OR ($5::uuid IS NOT NULL AND d.organization_id = $5::uuid))';
  const out = await rows(
    db,
    `SELECT dc.id::text AS id, 1 - (dc.embedding OPERATOR(public.<=>) $1::public.vector) AS similarity
       FROM public.document_chunks dc JOIN public.documents d ON d.id = dc.document_id
      WHERE dc.embedding IS NOT NULL AND dc.is_current AND dc.status = 'ready'
        AND 1 - (dc.embedding OPERATOR(public.<=>) $1::public.vector) > $2
        AND ${ws}
        AND (NOT $4 OR (dc.access_groups && $7::text[] AND d.access_groups && $7::text[]))
      ORDER BY 2 DESC, 1
      LIMIT $3`,
    [vectorText(c.query), c.threshold, c.count, restrict, c.ws.orgId, c.ws.userId, c.keys],
  );
  return out.map((r) => ({ id: String(r.id), similarity: Number(r.similarity) }));
}

function sameHits(got: Hit[], want: Hit[], label: string): void {
  assert.deepEqual(
    got.map((h) => h.id),
    want.map((h) => h.id),
    label,
  );
  got.forEach((h, k) => assert.ok(Math.abs(h.similarity - want[k]!.similarity) < 1e-6, `${label}: similarity ${k}`));
}

async function indexScans(db: PGlite): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  for (const r of await rows(
    db,
    "SELECT c.relname::text AS name, pg_stat_get_xact_numscans(i.indexrelid) AS n FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid WHERE i.indrelid = 'public.document_chunks'::regclass",
  )) {
    out.set(String(r.name), Number(r.n));
  }
  return out;
}

const FN: Record<DeploymentMode, { name: string; signature: string; modeFile: string }> = {
  'single-tenant': {
    name: 'match_document_chunks',
    signature: 'public.match_document_chunks(public.vector, double precision, integer, text[], boolean, text)',
    modeFile: 'supabase/migrations/1053_legacy_dense_profile_scope.single-tenant.sql',
  },
  'multi-tenant': {
    name: 'match_documents_by_workspace',
    signature: 'public.match_documents_by_workspace(public.vector, integer, double precision, uuid, uuid, text[], boolean, text)',
    modeFile: 'supabase/migrations/1053_legacy_dense_profile_scope.multi-tenant.sql',
  },
};
const COMMON = 'supabase/migrations/1053_legacy_dense_profile_scope.sql';

for (const mode of MODES) {
  const multi = mode === 'multi-tenant';
  const personal: Workspace = { orgId: null, userId: IDS.owner };
  const team: Workspace = { orgId: multi ? IDS.org : null, userId: IDS.owner };
  const big: Workspace = { orgId: multi ? IDS.bigOrg : null, userId: IDS.owner };
  const workspaces = multi ? [personal, team] : [personal];

  describe(`1053 legacy dense profile scope (${mode})`, () => {
    let db: PGlite;
    const anchors: number[] = [];
    const profileOf = new Map<string, string>();
    const calls: Call[] = [];

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      for (const [user, email] of [
        [IDS.owner, 'legacy-scope-owner@example.invalid'],
        [IDS.other, 'legacy-scope-other@example.invalid'],
      ]) {
        await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [user, email]);
      }
      if (multi) {
        for (const [org, slug] of [
          [IDS.org, 'legacy-scope-a'],
          [IDS.bigOrg, 'legacy-scope-big'],
        ]) {
          await db.query("INSERT INTO organizations (id, name, slug, owner_id, is_personal) VALUES ($1, 'Workspace', $2, $3, false) ON CONFLICT DO NOTHING", [
            org,
            slug,
            IDS.owner,
          ]);
        }
      }
      for (const [pid, docType, status] of [
        [SIDE, 'general', 'ready'],
        [ALT, 'product_technical', 'building'],
      ]) {
        await db.query(
          `INSERT INTO public.chunking_profiles (id, doc_type, child_tokens, parent_mode, parent_tokens, status, preset)
           VALUES ($1, $2, 256, 'none', NULL, $3, 'custom')`,
          [pid, docType, status],
        );
      }
      for (const ws of workspaces) {
        for (let d = 0; d < 6; d += 1) {
          const specs: ChunkSpec[] = [{ profile: 'legacy' }, { profile: 'legacy' }, { profile: 'legacy' }, { profile: 'legacy' }, { profile: SIDE }, { profile: SIDE }, { profile: ALT }];
          const ids = await insertDocument(db, multi, ws, d === 5 ? [GROUP] : ['all'], specs);
          ids.forEach((cid, k) => profileOf.set(cid, specs[k]!.profile));
          anchors.push(seedCounter - 3);
        }
      }
      if (multi) {
        // Another user's personal workspace in multi-tenant mode: never returned to the owner.
        await insertDocument(db, multi, { orgId: null, userId: IDS.other }, ['all'], [{ profile: 'legacy' }, { profile: SIDE }]);
        // A workspace above 1000 visible rows, so a keys caller takes the ANN keys branch.
        await db.query(
          `INSERT INTO public.documents (id, filename, content, user_id, access_groups, organization_id)
           VALUES ($1, 'big.md', 'Neutral synthetic record.', $2, ARRAY['all'], $3)`,
          [id('b053', 1), IDS.owner, IDS.bigOrg],
        );
        await db.query(
          `INSERT INTO public.document_chunks (id, document_id, content, chunk_index, chunking_profile_id, embedding)
           SELECT ('00000000-0000-4000-8000-' || lpad(to_hex(1053000000 + g), 12, '0'))::uuid, $1, 'Neutral synthetic sentence.', g,
                  CASE WHEN g <= 1100 THEN 'legacy' WHEN g % 2 = 0 THEN $2 ELSE $3 END,
                  (SELECT array_agg(sin(g * 7.31 + i * 0.37 + (g % 13) * i * 0.011)::real ORDER BY i) FROM generate_series(1, ${DIMS}) i)::public.vector
             FROM generate_series(1, 1400) g`,
          [id('b053', 1), SIDE, ALT],
        );
      }
      for (const ws of workspaces) {
        for (const [q, query] of [anchors[1]!, anchors[3]!, anchors[4]!].map((s, k) => [k, nearQuery(s, 0.35 + 0.2 * k)] as const)) {
          for (const threshold of [-1, 0.05]) {
            for (const count of [3, 12, 40]) {
              calls.push({ query, threshold, count, keys: null, all: false, ws });
              calls.push({ query, threshold, count, keys: ['all', GROUP], all: false, ws });
              calls.push({ query, threshold, count, keys: ['all'], all: false, ws });
              if (q === 0) calls.push({ query, threshold, count, keys: ['all'], all: true, ws });
            }
          }
        }
      }
    });

    test('1053 is applied: the function carries the marker, the 15 s timeout and service_role-only EXECUTE', async () => {
      const [r] = await rows(
        db,
        `SELECT count(*)::int AS n, bool_and(strpos(prosrc, 'dense-profile-scope') > 0) AS patched,
                bool_and(array_to_string(proconfig, ',') LIKE '%statement_timeout=15s%') AS timeout
           FROM pg_proc WHERE proname = $1 AND pronamespace = 'public'::regnamespace`,
        [FN[mode].name],
      );
      assert.equal(r!.n, 1);
      assert.equal(r!.patched, true);
      assert.equal(r!.timeout, true);
      for (const fn of [
        FN[mode].signature,
        'public.rag_dense_scope_ann_settings(integer)',
      ]) {
        const [g] = await rows(
          db,
          `SELECT has_function_privilege('anon', $1, 'EXECUTE') AS anon, has_function_privilege('authenticated', $1, 'EXECUTE') AS auth,
                  has_function_privilege('service_role', $1, 'EXECUTE') AS svc`,
          [fn],
        );
        assert.deepEqual([g!.anon, g!.auth, g!.svc], [false, false, true], fn);
      }
    });

    test('every ready chunk is a legacy-profile chunk (0404 rag_chunks_profile_status), so the literal test filters nothing', async () => {
      const [r] = await rows(
        db,
        "SELECT count(*) FILTER (WHERE status = 'ready' AND chunking_profile_id <> 'legacy')::int AS ready_other, count(*) FILTER (WHERE status = 'variant')::int AS variant FROM public.document_chunks",
      );
      assert.equal(r!.ready_other, 0);
      assert.ok(Number(r!.variant) > 0, 'the fixture holds rows of other profiles');
      const [other] = await rows(db, "SELECT id::text AS id FROM public.document_chunks WHERE chunking_profile_id = $1 LIMIT 1", [SIDE]);
      await db.exec('BEGIN');
      try {
        await db.query("UPDATE public.document_chunks SET status = 'ready' WHERE id = $1", [other!.id]);
        const [after] = await rows(db, 'SELECT status FROM public.document_chunks WHERE id = $1', [other!.id]);
        assert.equal(after!.status, 'variant', 'an update to ready is turned back into variant');
      } finally {
        await db.exec('ROLLBACK');
      }
    });

    test('switch off: every call answers the brute-force reference (today\'s rows)', async () => {
      await setScope(db, null);
      const seen = new Set<string>();
      let total = 0;
      for (const [i, c] of calls.entries()) {
        const got = await callRpc(db, mode, c);
        sameHits(got, await reference(db, mode, c), `call ${i}`);
        total += got.length;
        for (const h of got) seen.add(profileOf.get(h.id) ?? 'unlisted');
      }
      assert.ok(total > 0);
      assert.deepEqual([...seen], ['legacy'], 'the legacy RPCs return legacy-profile rows only');
    });

    test('switch on: the same rows, without and with the 1051 partial indexes', async () => {
      await setScope(db, null);
      const baseline: Hit[][] = [];
      for (const c of calls) baseline.push(await callRpc(db, mode, c));
      assert.ok(baseline.some((b) => b.length > 0));
      for (const withIndexes of [false, true]) {
        if (withIndexes) {
          for (const r of await rows(db, 'SELECT create_sql FROM public.rag_dense_profile_indexes()')) {
            await db.exec(String(r.create_sql).replace('CONCURRENTLY ', ''));
          }
        }
        await setScope(db, 'on');
        for (const [i, c] of calls.entries()) sameHits(await callRpc(db, mode, c), baseline[i]!, `indexes=${withIndexes} call ${i}`);
        await setScope(db, 'off');
        for (const [i, c] of calls.entries()) sameHits(await callRpc(db, mode, c), baseline[i]!, `off row, indexes=${withIndexes} call ${i}`);
        await setScope(db, null);
      }
    });

    if (multi) {
      test('the keys ANN branch (above 1000 visible rows): same rows off and on', async () => {
        const bigCalls: Call[] = [0, 1, 2].flatMap((k) => [
          { query: nearQuery(anchors[k]!, 0.5), threshold: -1, count: 10, keys: ['all'], all: false, ws: big },
          { query: nearQuery(anchors[k]!, 0.5), threshold: -1, count: 10, keys: null, all: false, ws: big },
        ]);
        await setScope(db, null);
        const want: Hit[][] = [];
        for (const c of bigCalls) want.push(await callRpc(db, mode, c));
        assert.ok(want.every((w) => w.length === 10));
        await setScope(db, 'on');
        for (const [i, c] of bigCalls.entries()) {
          const got = await callRpc(db, mode, c);
          sameHits(got, want[i]!, `big call ${i}`);
          sameHits(got, await reference(db, mode, c), `big call ${i} against the reference`);
        }
        await setScope(db, null);
      });
    }

    test('switch on: the legacy partial index is read and the full index is not; off reads no partial index', async () => {
      const [named] = await rows(db, "SELECT public.rag_dense_profile_index_name('legacy') AS n");
      const legacyIndex = String(named!.n);
      const [present] = await rows(db, 'SELECT to_regclass($1) IS NOT NULL AS ok', [`public.${legacyIndex}`]);
      if (!present!.ok) {
        for (const r of await rows(db, 'SELECT create_sql FROM public.rag_dense_profile_indexes()')) await db.exec(String(r.create_sql).replace('CONCURRENTLY ', ''));
      }
      // A fixture this small makes a sequential scan or a btree look cheaper than any HNSW scan; inside a rolled-back transaction they are
      // taken away so the planner chooses among the HNSW indexes only. Index scan counts are not transactional.
      const c: Call = { query: nearQuery(anchors[0]!, 0.5), threshold: -1, count: 5, keys: null, all: false, ws: personal };
      await db.exec('BEGIN');
      await db.exec('SET LOCAL enable_seqscan = off');
      await db.exec('SET LOCAL enable_bitmapscan = off');
      for (const r of await rows(
        db,
        "SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND tablename IN ('document_chunks', 'documents') AND indexdef LIKE '%btree%' AND indexname NOT LIKE '%pkey'",
      )) {
        await db.exec(`DROP INDEX public.${String(r.indexname)}`);
      }
      try {
        await setScope(db, 'on');
        const before = await indexScans(db);
        await callRpc(db, mode, c);
        const after = await indexScans(db);
        assert.ok((after.get(legacyIndex) ?? 0) > (before.get(legacyIndex) ?? 0), 'the legacy partial index was scanned');
        assert.equal(after.get('idx_document_chunks_embedding'), before.get('idx_document_chunks_embedding'), 'the full index was not scanned');
        await setScope(db, null);
        const offBefore = await indexScans(db);
        await callRpc(db, mode, c);
        const offAfter = await indexScans(db);
        assert.equal(offAfter.get(legacyIndex), offBefore.get(legacyIndex), 'off: no partial index is read');
      } finally {
        await db.exec('ROLLBACK');
      }
    });

    test('switch on: non-current, pending_review, restricted and other-workspace rows stay out', async () => {
      const query = unitVector(424242);
      const leak = await insertDocument(db, multi, personal, ['all'], [
        { profile: 'legacy', isCurrent: false, vector: query },
        { profile: SIDE, status: 'pending_review', vector: query },
      ]);
      const restricted = await insertDocument(db, multi, personal, [GROUP], [{ profile: 'legacy', vector: query }]);
      const leakIds = [...leak];
      if (multi) leakIds.push(...(await insertDocument(db, multi, { orgId: null, userId: IDS.other }, ['all'], [{ profile: 'legacy', vector: query }])));
      for (const scope of ['on', null] as const) {
        await setScope(db, scope);
        const open = await callRpc(db, mode, { query, threshold: -1, count: 15, keys: ['all'], all: false, ws: personal });
        assert.equal(open.length, 15, `switch ${scope ?? 'off'}: a full list`);
        for (const cid of [...leakIds, ...restricted]) assert.ok(!open.some((h) => h.id === cid), `switch ${scope ?? 'off'}: ${cid} must not be returned`);
        const member = await callRpc(db, mode, { query, threshold: -1, count: 15, keys: ['all', GROUP], all: false, ws: personal });
        assert.equal(member[0]!.id, restricted[0], `switch ${scope ?? 'off'}: a member gets the restricted row first`);
        for (const cid of leakIds) assert.ok(!member.some((h) => h.id === cid), `switch ${scope ?? 'off'}: ${cid} must not be returned to a member`);
      }
      await setScope(db, null);
    });

    test('re-running 1053 (common file, then the mode file) changes nothing', async () => {
      const before = await rows(db, 'SELECT proname, md5(prosrc) AS h, proconfig FROM pg_proc WHERE proname = ANY($1) ORDER BY proname', [
        [FN[mode].name, 'rag_dense_scope_ann_settings'],
      ]);
      await db.exec(fs.readFileSync(COMMON, 'utf8'));
      await db.exec(fs.readFileSync(FN[mode].modeFile, 'utf8'));
      const after = await rows(db, 'SELECT proname, md5(prosrc) AS h, proconfig FROM pg_proc WHERE proname = ANY($1) ORDER BY proname', [
        [FN[mode].name, 'rag_dense_scope_ann_settings'],
      ]);
      assert.deepEqual(after, before);
    });
  });
}
