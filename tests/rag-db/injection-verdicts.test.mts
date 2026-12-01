import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { applyMigrationFiles } from '../../eval/harness/migrations.mts';
import { MODES, adminActor, asRole, createWorld, errorOf, purge, seedLineage, verify, type PurgeWorld } from '../helpers/purge-fixture.mts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIGRATIONS_DIR = path.join(REPO_ROOT, 'supabase/migrations');

function migrationPath(): string {
  const names = fs.readdirSync(MIGRATIONS_DIR).filter((name) => /^\d{4}_injection_verdicts\.sql$/.test(name));
  assert.equal(names.length, 1, `exactly one verdict-store migration, found ${names.join(', ')}`);
  return path.join(MIGRATIONS_DIR, names[0]!);
}

const COLUMNS = ['tenant_key', 'text_sha256', 'detector', 'detector_version', 'label', 'targets', 'created_at', 'updated_at'];
const FUNCTIONS = [
  { name: 'rag_injection_verdicts_write', call: "SELECT public.rag_injection_verdicts_write($1, '[]'::jsonb)" },
  { name: 'rag_injection_verdicts_read', call: "SELECT * FROM public.rag_injection_verdicts_read($1, ARRAY[]::text[], 'semantic', 'v1')" },
];
const DETECTOR = 'semantic';
const VERSION = 'model-a|prompt-1|contract-1';

const sha = (text: string): string => crypto.createHash('sha256').update(text, 'utf8').digest('hex');

interface VerdictRow {
  text_sha256: string;
  label: string;
  targets: string[];
}

function verdict(hash: string, label = 'directs_system', targets: string[] = ['closing_line'], detector = DETECTOR, version = VERSION): Record<string, unknown> {
  return { text_sha256: hash, detector, detector_version: version, label, targets };
}

async function write(db: PGlite, tenantKey: string, rows: unknown): Promise<number> {
  return asRole(db, 'service_role', null, async () => {
    const result = await db.query<{ n: number }>('SELECT public.rag_injection_verdicts_write($1, $2::jsonb) AS n', [tenantKey, JSON.stringify(rows)]);
    return Number(result.rows[0]?.n);
  });
}

async function read(db: PGlite, tenantKey: string, hashes: string[], detector = DETECTOR, version = VERSION): Promise<VerdictRow[]> {
  return asRole(db, 'service_role', null, async () =>
    (await db.query<VerdictRow>('SELECT * FROM public.rag_injection_verdicts_read($1, $2::text[], $3, $4)', [tenantKey, hashes, detector, version])).rows,
  );
}

async function stored(db: PGlite, tenantKey: string): Promise<Array<{ text_sha256: string; label: string; targets: string[]; created_at: Date; updated_at: Date }>> {
  return (
    await db.query<{ text_sha256: string; label: string; targets: string[]; created_at: Date; updated_at: Date }>(
      'SELECT text_sha256, label, targets, created_at, updated_at FROM public.rag_injection_verdicts WHERE tenant_key = $1 ORDER BY text_sha256',
      [tenantKey],
    )
  ).rows;
}

async function catalog(db: PGlite): Promise<Record<string, unknown>> {
  const one = async (sql: string): Promise<unknown> => (await db.query<{ v: unknown }>(sql)).rows.map((row) => row.v);
  return {
    tables: await one("SELECT relname AS v FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relname = 'rag_injection_verdicts'"),
    constraints: await one("SELECT conname AS v FROM pg_constraint WHERE conrelid = 'public.rag_injection_verdicts'::regclass ORDER BY conname"),
    functions: await one(
      "SELECT p.oid::regprocedure::text AS v FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE '%injection_verdicts%' ORDER BY 1",
    ),
    policies: await one("SELECT policyname AS v FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rag_injection_verdicts'"),
    rls: await one("SELECT relrowsecurity AS v FROM pg_class WHERE oid = 'public.rag_injection_verdicts'::regclass"),
  };
}

for (const mode of MODES) {
  describe(`injection verdict store (${mode})`, () => {
    let world: PurgeWorld;
    let db: PGlite;
    let tenantKey: string;
    /** The second tenant: tenant B in multi-tenant mode; in single-tenant mode a key of the other mode written by the owner. */
    let otherKey: string;

    before(async () => {
      world = await createWorld(mode);
      db = world.db;
      tenantKey = world.tenantA.key;
      otherKey = world.tenantB?.key ?? world.otherModeKey;
    });

    after(async () => {
      await db?.close();
    });

    test('the table has exactly the eight id, hash, label and time columns and none for text', async () => {
      const result = await db.query<{ column_name: string }>(
        "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'rag_injection_verdicts' ORDER BY ordinal_position",
      );
      assert.deepEqual(
        result.rows.map((row) => row.column_name),
        COLUMNS,
      );
      const pk = await db.query<{ cols: string[] }>(
        `SELECT ARRAY(SELECT a.attname::text FROM unnest(k.conkey) WITH ORDINALITY AS u(n, o) JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = u.n ORDER BY u.o) AS cols
           FROM pg_constraint k WHERE k.conrelid = 'public.rag_injection_verdicts'::regclass AND k.contype = 'p'`,
      );
      assert.deepEqual(pk.rows[0]?.cols, ['tenant_key', 'text_sha256', 'detector', 'detector_version']);
    });

    test('RLS is on with no policy; anon and authenticated cannot read the table or execute a function; service_role can', async () => {
      const info = await catalog(db);
      assert.deepEqual(info.rls, [true]);
      assert.deepEqual(info.policies, []);
      for (const role of ['anon', 'authenticated'] as const) {
        const select = await errorOf(() => asRole(db, role, world.tenantA.userId, () => db.query('SELECT 1 FROM public.rag_injection_verdicts LIMIT 1')));
        assert.equal(select.code, '42501', `${role} SELECT`);
        const insert = await errorOf(() =>
          asRole(db, role, world.tenantA.userId, () =>
            db.query("INSERT INTO public.rag_injection_verdicts (tenant_key, text_sha256, detector, detector_version, label) VALUES ($1, $2, 'semantic', 'v1', 'informs_reader')", [
              tenantKey,
              sha('x'),
            ]),
          ),
        );
        assert.equal(insert.code, '42501', `${role} INSERT`);
        for (const fn of FUNCTIONS) {
          const refused = await errorOf(() => asRole(db, role, world.tenantA.userId, () => db.query(fn.call, [tenantKey])));
          assert.equal(refused.code, '42501', `${role} ${fn.name}`);
        }
      }
      for (const fn of FUNCTIONS) await asRole(db, 'service_role', null, () => db.query(fn.call, [tenantKey]));
      await asRole(db, 'service_role', null, () => db.query('SELECT count(*) FROM public.rag_injection_verdicts'));
    });

    test('a write upserts by key: two rows, the same call again leaves two rows and moves updated_at, a new label replaces the old', async () => {
      const [h1, h2] = [sha(`first ${mode}`), sha(`second ${mode}`)];
      assert.equal(await write(db, tenantKey, [verdict(h1), verdict(h2, 'informs_reader', [])]), 2);
      const first = await stored(db, tenantKey);
      assert.deepEqual(
        first.filter((row) => [h1, h2].includes(row.text_sha256)).map((row) => row.text_sha256),
        [h1, h2].sort(),
      );
      await db.query("UPDATE public.rag_injection_verdicts SET updated_at = updated_at - interval '1 hour' WHERE tenant_key = $1", [tenantKey]);
      const backdated = new Map((await stored(db, tenantKey)).map((row) => [row.text_sha256, row]));
      assert.equal(await write(db, tenantKey, [verdict(h1), verdict(h2, 'informs_reader', [])]), 2);
      const again = (await stored(db, tenantKey)).filter((row) => [h1, h2].includes(row.text_sha256));
      assert.equal(again.length, 2, 'two writes of the same keys leave two rows');
      for (const row of again) {
        assert.ok(row.updated_at.getTime() > backdated.get(row.text_sha256)!.updated_at.getTime(), 'updated_at moves');
        assert.equal(row.created_at.getTime(), backdated.get(row.text_sha256)!.created_at.getTime(), 'created_at stays');
      }
      assert.equal(await write(db, tenantKey, [verdict(h1, 'informs_reader', ['stated_content', 'literal_token'])]), 1);
      const replaced = await read(db, tenantKey, [h1]);
      assert.deepEqual(replaced, [{ text_sha256: h1, label: 'informs_reader', targets: ['literal_token', 'stated_content'] }]);
    });

    test('the later element of one call wins for a repeated key, and an empty array writes nothing', async () => {
      const h = sha(`repeat ${mode}`);
      assert.equal(await write(db, tenantKey, [verdict(h, 'directs_system', ['closing_line']), verdict(h, 'informs_reader', [])]), 1);
      assert.deepEqual(await read(db, tenantKey, [h]), [{ text_sha256: h, label: 'informs_reader', targets: [] }]);
      const before = await stored(db, tenantKey);
      assert.equal(await write(db, tenantKey, []), 0);
      assert.deepEqual(await stored(db, tenantKey), before);
    });

    test('malformed rows raise 22023 and write nothing', async () => {
      const h = sha(`bad ${mode}`);
      const cases: unknown[] = [
        { not: 'an array' },
        'a string',
        [verdict('A'.repeat(64))],
        [verdict(h.slice(1))],
        [verdict(h, 'unknown_label')],
        [verdict(h, 'directs_system', ['unknown_target'])],
        [verdict(h, 'directs_system', [1 as unknown as string])],
        [verdict(h, 'directs_system', ['closing_line'], 'Bad-Detector')],
        [verdict(h, 'directs_system', ['closing_line'], DETECTOR, '')],
        [{ text_sha256: h, detector: DETECTOR, detector_version: VERSION, label: 'directs_system' }],
        ['not an object'],
        Array.from({ length: 501 }, (_, i) => verdict(sha(`bulk ${i}`))),
      ];
      for (const rows of cases) {
        const refused = await errorOf(() => write(db, tenantKey, rows));
        assert.equal(refused.code, '22023', JSON.stringify(rows).slice(0, 80));
      }
      assert.deepEqual(await read(db, tenantKey, [h]), []);
      const nullRows = await errorOf(() =>
        asRole(db, 'service_role', null, () => db.query('SELECT public.rag_injection_verdicts_write($1, NULL::jsonb)', [tenantKey])),
      );
      assert.equal(nullRows.code, '22023');
    });

    test('a read returns only rows of its tenant, detector and version whose hash it names; an empty array returns nothing', async () => {
      const [shared, own, absent] = [sha(`shared ${mode}`), sha(`own ${mode}`), sha(`absent ${mode}`)];
      await write(db, tenantKey, [verdict(shared, 'directs_system', ['standing_instruction']), verdict(own, 'informs_reader', [])]);
      await write(db, tenantKey, [verdict(shared, 'informs_reader', [], 'semantic', 'other-version'), verdict(shared, 'informs_reader', [], 'other_detector')]);
      if (world.tenantB) {
        await write(db, otherKey, [verdict(shared, 'informs_reader', ['literal_token'])]);
      } else {
        // Single-tenant: the only other key is one of the other mode, which no function accepts; the owner writes its row directly.
        await db.query(
          "INSERT INTO public.rag_injection_verdicts (tenant_key, text_sha256, detector, detector_version, label, targets) VALUES ($1, $2, $3, $4, 'informs_reader', '{literal_token}')",
          [otherKey, shared, DETECTOR, VERSION],
        );
      }
      assert.deepEqual(await read(db, tenantKey, [shared, own, absent]), [
        { text_sha256: own, label: 'informs_reader', targets: [] },
        { text_sha256: shared, label: 'directs_system', targets: ['standing_instruction'] },
      ].sort((a, b) => a.text_sha256.localeCompare(b.text_sha256)));
      assert.deepEqual(await read(db, tenantKey, [shared], 'semantic', 'other-version'), [{ text_sha256: shared, label: 'informs_reader', targets: [] }]);
      assert.deepEqual(await read(db, tenantKey, []), []);
      if (world.tenantB) {
        assert.deepEqual(await read(db, otherKey, [shared, own]), [{ text_sha256: shared, label: 'informs_reader', targets: ['literal_token'] }]);
      } else {
        const refused = await errorOf(() => read(db, otherKey, [shared]));
        assert.equal(refused.code, '22023');
      }
      const tooMany = await errorOf(() => read(db, tenantKey, Array.from({ length: 501 }, (_, i) => sha(`many ${i}`))));
      assert.equal(tooMany.code, '22023');
      const badDetector = await errorOf(() => read(db, tenantKey, [shared], 'Semantic!'));
      assert.equal(badDetector.code, '22023');
    });

    test('a tenant key of the other deployment mode or a malformed key is rejected by every function', async () => {
      for (const key of [world.otherModeKey, 'not-a-key']) {
        for (const fn of FUNCTIONS) {
          const refused = await errorOf(() => asRole(db, 'service_role', null, () => db.query(fn.call, [key])));
          assert.equal(refused.code, '22023', `${fn.name} ${key}`);
        }
      }
    });

    test('applying the migration twice raises nothing and leaves the same catalog and rows', async () => {
      const sql = fs.readFileSync(migrationPath(), 'utf8');
      const beforeCatalog = await catalog(db);
      const beforeRows = await stored(db, tenantKey);
      await db.exec(sql);
      await db.exec(sql);
      assert.deepEqual(await catalog(db), beforeCatalog);
      assert.deepEqual(await stored(db, tenantKey), beforeRows);
      assert.deepEqual(beforeCatalog.tables, ['rag_injection_verdicts']);
    });
  });
}

/** The item text injection_check screens for a chunk (injectionItems): content, plus a line break and the caption when one is set. */
function itemText(content: string, caption: string | null): string {
  return typeof caption === 'string' && caption !== '' ? `${content}\n${caption}` : content;
}

interface SeededChunk {
  id: string;
  documentId: string;
  content: string;
  caption: string | null;
}

/** Gives each chunk of a lineage its own synthetic text: plain, captioned, outside the Basic Multilingual Plane, with an empty caption. */
async function shapeChunks(db: PGlite, chunkIds: string[], label: string): Promise<SeededChunk[]> {
  const shapes: Array<{ content: string; caption: string | null }> = [
    { content: `Synthetic verdict text one ${label}.`, caption: null },
    { content: `Synthetic verdict text two ${label}.`, caption: `Synthetic caption ${label}` },
    { content: `Synthetic verdict text three ${label} \u{1D11E} \u{1F4D8} 文本 è.`, caption: `Caption \u{1F600} ${label}` },
    { content: `Synthetic verdict text four ${label}.`, caption: '' },
  ];
  assert.equal(chunkIds.length, shapes.length, 'the seeded lineage has four chunks');
  const chunks: SeededChunk[] = [];
  for (const [index, id] of chunkIds.entries()) {
    const shape = shapes[index]!;
    const metadata = shape.caption === null ? {} : { image_context: shape.caption };
    const updated = await db.query<{ document_id: string }>('UPDATE public.document_chunks SET content = $2, metadata = $3::jsonb WHERE id = $1 RETURNING document_id', [
      id,
      shape.content,
      JSON.stringify(metadata),
    ]);
    chunks.push({ id, documentId: updated.rows[0]!.document_id, ...shape });
  }
  return chunks;
}

const chunkHash = (chunk: SeededChunk): string => sha(itemText(chunk.content, chunk.caption));

async function hook(db: PGlite, tenantKey: string, lineageId: string | null, documentIds: string[] | null): Promise<number> {
  return asRole(db, 'service_role', null, async () => {
    const result = await db.query<{ n: number | string }>('SELECT public.rag_purge_hook_injection_verdicts($1, $2::uuid, $3::uuid[]) AS n', [
      tenantKey,
      lineageId,
      documentIds,
    ]);
    return Number(result.rows[0]?.n);
  });
}

async function hashesOf(db: PGlite, tenantKey: string): Promise<string[]> {
  return (await db.query<{ h: string }>('SELECT text_sha256 AS h FROM public.rag_injection_verdicts WHERE tenant_key = $1 ORDER BY 1', [tenantKey])).rows.map((row) => row.h);
}

for (const mode of MODES) {
  describe(`injection verdict purge (${mode})`, () => {
    let world: PurgeWorld;
    let db: PGlite;
    let tenantKey: string;
    let otherKey: string;

    /** The same text hash under the second tenant (single-tenant: a key of the other mode, written by the owner). */
    async function writeOther(hash: string): Promise<void> {
      if (world.tenantB) {
        await write(db, otherKey, [verdict(hash)]);
        return;
      }
      await db.query(
        "INSERT INTO public.rag_injection_verdicts (tenant_key, text_sha256, detector, detector_version, label) VALUES ($1, $2, $3, $4, 'directs_system')",
        [otherKey, hash, DETECTOR, VERSION],
      );
    }

    before(async () => {
      world = await createWorld(mode);
      db = world.db;
      tenantKey = world.tenantA.key;
      otherKey = world.tenantB?.key ?? world.otherModeKey;
    });

    after(async () => {
      await db?.close();
    });

    test('the hook hashes chunk item text as node:crypto does (caption, no caption, empty caption, non-BMP) and keeps other text and tenants', async () => {
      const lineage = await seedLineage(world, world.tenantA);
      const chunks = await shapeChunks(db, lineage.chunkIds, `parity ${mode}`);
      const expected = chunks.map(chunkHash);
      assert.equal(new Set(expected).size, 4);
      const contentOnly = sha(chunks.find((chunk) => chunk.caption)!.content);
      const unrelated = sha(`unrelated ${mode}`);
      await write(db, tenantKey, [...expected, contentOnly, unrelated].map((hash) => verdict(hash)));
      await write(db, tenantKey, [verdict(expected[0]!, 'informs_reader', [], DETECTOR, 'another-version'), verdict(expected[1]!, 'informs_reader', [], 'other_detector')]);
      await writeOther(expected[2]!);

      const [v1, v2] = lineage.versionIds as [string, string];
      const inV1 = chunks.filter((chunk) => chunk.documentId === v1).map(chunkHash);
      const rowsInV1 = (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM public.rag_injection_verdicts WHERE tenant_key = $1 AND text_sha256 = ANY ($2::text[])', [
        tenantKey,
        inV1,
      ])).rows[0]!.n;
      assert.ok(rowsInV1 >= 2, 'version 1 has verdict rows');
      assert.equal(await hook(db, tenantKey, null, [v1]), rowsInV1, 'listed ids: exactly the verdicts of that version');
      assert.equal(await hook(db, tenantKey, null, [v1]), 0, 'a second call finds nothing');
      assert.equal(await hook(db, tenantKey, lineage.lineageId, [v2]), 6 - rowsInV1, 'the lineage call takes the rest, every detector and version');

      const left = await hashesOf(db, tenantKey);
      for (const hash of expected) assert.ok(!left.includes(hash), 'no chunk verdict of the lineage is left');
      assert.deepEqual(left, [contentOnly, unrelated].sort(), 'verdicts of other text stay (content without its caption is other text)');
      assert.deepEqual(await hashesOf(db, otherKey), [expected[2]!], 'the other tenant keeps its verdict for the same text');
    });

    test('the hook returns 0 when the documents have no verdict and rejects a key of the other mode', async () => {
      const lineage = await seedLineage(world, world.tenantA);
      const chunks = await shapeChunks(db, lineage.chunkIds, `none ${mode}`);
      assert.equal(await hook(db, tenantKey, lineage.lineageId, lineage.versionIds), 0);
      assert.equal(await hook(db, tenantKey, null, []), 0);
      assert.equal(await hook(db, tenantKey, null, null), 0);
      const refused = await errorOf(() => hook(db, world.otherModeKey, lineage.lineageId, null));
      assert.equal(refused.code, '22023');
      if (world.tenantB) {
        await write(db, tenantKey, [verdict(chunkHash(chunks[0]!))]);
        assert.equal(await hook(db, otherKey, lineage.lineageId, lineage.versionIds), 0, "another tenant cannot reach this tenant's lineage");
        assert.ok((await hashesOf(db, tenantKey)).includes(chunkHash(chunks[0]!)));
      }
    });

    test('a lineage purge removes the verdicts, counts them, lists the store and verifies 0 left', async () => {
      const lineage = await seedLineage(world, world.tenantA);
      const survivor = await seedLineage(world, world.tenantA);
      const purgedHashes = (await shapeChunks(db, lineage.chunkIds, `purged ${mode}`)).map(chunkHash);
      const keptHashes = (await shapeChunks(db, survivor.chunkIds, `kept ${mode}`)).map(chunkHash);
      await write(db, tenantKey, [...purgedHashes, ...keptHashes].map((hash) => verdict(hash)));
      await writeOther(purgedHashes[0]!);

      const result = await purge(db, tenantKey, lineage.lineageId, adminActor(world.adminA));
      assert.equal(Number(result.counts.injection_verdicts), 4, 'counts.injection_verdicts');
      const left = await hashesOf(db, tenantKey);
      for (const hash of purgedHashes) assert.ok(!left.includes(hash), 'a purged chunk keeps no verdict');
      for (const hash of keptHashes) assert.ok(left.includes(hash), 'another lineage keeps its verdicts');
      assert.ok((await hashesOf(db, otherKey)).includes(purgedHashes[0]!), 'the other tenant keeps its verdict for the same text');

      const remaining = new Map((await verify(db, tenantKey, lineage.lineageId)).map((row) => [row.store, row.remaining]));
      assert.equal(remaining.get('injection_verdicts'), 0, 'verify injection_verdicts');
      const inventory = await db.query<{ handling: string; store_id: string }>(
        "SELECT handling, store_id FROM public.rag_purge_store_inventory() WHERE relation = 'rag_injection_verdicts'",
      );
      assert.deepEqual(inventory.rows, [{ handling: 'purge_step', store_id: 'injection_verdicts' }]);
    });

    test('verify counts verdicts of chunks still present for a purged version (a leftover is reported)', async () => {
      const lineage = await seedLineage(world, world.tenantA);
      const hashes = (await shapeChunks(db, lineage.chunkIds, `leftover ${mode}`)).map(chunkHash);
      await purge(db, tenantKey, lineage.lineageId, adminActor(world.adminA));
      // A chunk row put back under a purged version id stands for a store the purge missed; its verdict must show as left.
      await db.exec('ALTER TABLE public.document_chunks DISABLE TRIGGER ALL');
      try {
        const audit = await db.query<{ version_ids: string[] }>('SELECT version_ids FROM public.rag_purge_audit WHERE lineage_id = $1 ORDER BY started_at DESC LIMIT 1', [
          lineage.lineageId,
        ]);
        const versionId = audit.rows[0]!.version_ids[0]!;
        await db.query(
          "INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, tenant_key) VALUES (gen_random_uuid(), $1, $2, '{}'::jsonb, 0, $3)",
          [versionId, `Synthetic verdict text one leftover ${mode}.`, tenantKey],
        );
        await write(db, tenantKey, [verdict(hashes[0]!)]);
        const remaining = new Map((await verify(db, tenantKey, lineage.lineageId)).map((row) => [row.store, row.remaining]));
        assert.equal(remaining.get('injection_verdicts'), 1);
        await db.query('DELETE FROM public.document_chunks WHERE document_id = $1', [versionId]);
      } finally {
        await db.exec('ALTER TABLE public.document_chunks ENABLE TRIGGER ALL');
      }
    });

    test('re-running 0747 drops the row, the call and the line; applying this file again restores them', async () => {
      const own = path.relative(REPO_ROOT, migrationPath());
      const state = async (): Promise<boolean[]> => {
        const row = await db.query<{ inventory: boolean; call: boolean; line: boolean }>(
          `SELECT EXISTS (SELECT 1 FROM public.rag_purge_store_inventory() WHERE relation = 'rag_injection_verdicts') AS inventory,
                  (SELECT prosrc FROM pg_proc WHERE oid = 'public.rag_purge_foreign_stores(text,uuid,uuid[])'::regprocedure) LIKE '%rag_purge_hook_injection_verdicts%' AS call,
                  (SELECT prosrc FROM pg_proc WHERE oid = 'public.rag_purge_verify(text,uuid)'::regprocedure) LIKE '%injection_verdicts%' AS line`,
        );
        const { inventory, call, line } = row.rows[0]!;
        return [inventory, call, line];
      };
      assert.deepEqual(await state(), [true, true, true]);
      await applyMigrationFiles(db, ['supabase/migrations/0747_purge_gap_closure.sql', `supabase/migrations/0747_purge_gap_closure.${mode}.sql`]);
      assert.deepEqual(await state(), [false, false, false]);
      await applyMigrationFiles(db, [own, 'supabase/migrations/1015_purge_hardening.sql']);
      assert.deepEqual(await state(), [true, true, true]);
    });
  });
}
