import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrations } from '../../eval/harness/migrations.mts';

// 1033 (debug legal-supersede-publish): a publish flips is_current and status on every chunk of the new version and demotes the previous
// version (is_current false, embedding NULL, D-58) in one statement. While an index on document_chunks names is_current or status (in its
// key, an expression or its predicate), every flipped row is a non-HOT update: it is inserted into every index again, the HNSW index
// included (about 15 ms a row live), so a version of about 3,300 chunks superseding one of the same size ran past the 60 s writer timeout.
// With no index naming the two columns and room on the page (fillfactor 50), the flip is a HOT update: the row keeps its index entries.

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const ADMIN = '00000000-0000-4000-8000-0000000033a1';
const CHUNKS = 120;
const PROFILE = 'openai-3-small-1536';
const FILE = new URL('../../supabase/migrations/1033_publish_hot_flip.sql', import.meta.url);

type Row = Record<string, unknown>;

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

function vector(seed: number): number[] {
  return Array.from({ length: 1536 }, (_, i) => Number((Math.sin(seed * 31 + i) / 10).toFixed(5)));
}

for (const mode of MODES) {
  describe(`1033 publish flips chunk rows as HOT updates (${mode})`, () => {
    let db: PGlite;
    let key: string;
    let userId: string | null;

    before(async () => {
      const fixture = await createEmptyFixtureDatabase({ deploymentMode: mode });
      await applyMigrations(fixture.db, mode);
      db = fixture.db;
      await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [ADMIN, 'admin@example.invalid']);
      await db.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [ADMIN]);
      key = mode === 'single-tenant' ? 's:default' : `u:${ADMIN}`;
      userId = mode === 'single-tenant' ? null : ADMIN;
    });

    after(async () => {
      await db?.close();
    });

    test(`no index on document_chunks names is_current or status [${mode}]`, async () => {
      const named = await rows(
        db,
        `SELECT c.relname AS name, pg_get_indexdef(i.indexrelid) AS def FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
         WHERE i.indrelid = 'public.document_chunks'::regclass
           AND (pg_get_indexdef(i.indexrelid) ~ '\\m(is_current|status)\\M')`,
      );
      assert.deepEqual(named, [], JSON.stringify(named));
    });

    test(`1033 is idempotent and keeps both index names with their new predicates [${mode}]`, async () => {
      await db.exec(fs.readFileSync(FILE, 'utf8'));
      await db.exec(fs.readFileSync(FILE, 'utf8'));
      const defs = await rows(
        db,
        `SELECT c.relname AS name, pg_get_indexdef(i.indexrelid) AS def FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
         WHERE c.relname IN ('idx_document_chunks_tenant_current_id', 'idx_document_chunks_live_profile') ORDER BY 1`,
      );
      assert.deepEqual(
        defs.map((row) => String(row.def).replace(/^.* USING /, '')),
        ['btree (tenant_key, chunking_profile_id) WHERE (lexical_tsv IS NOT NULL)', 'btree (tenant_key, id) WHERE ((embedding IS NOT NULL) AND (id IS NOT NULL))'],
      );
    });

    test(`document_chunks keeps half of each new page free for the flip [${mode}]`, async () => {
      const options = (await rows(db, "SELECT reloptions FROM pg_class WHERE oid = 'public.document_chunks'::regclass"))[0]?.reloptions as string[] | null;
      assert.ok((options ?? []).includes('fillfactor=50'), JSON.stringify(options));
    });

    test(`publishing a version, then a version that supersedes it, flips the new rows in place [${mode}]`, async () => {
      async function version(label: string, seed: number): Promise<string> {
        const begun = (
          await rows(
            db,
            `SELECT document_id FROM rag_begin_document_version($1, $2::uuid, NULL::uuid, 'config_upload', 'hot/neutral.md', 'neutral.md', $3, 'general', 'fallback', 'general-1', 1)`,
            [key, userId, crypto.createHash('sha256').update(`${mode}-${label}`).digest('hex')],
          )
        )[0];
        assert.ok(begun?.document_id);
        const documentId = String(begun.document_id);
        const chunks = Array.from({ length: CHUNKS }, (_, i) => {
          const content = `neutral sentence ${label} number ${i} about a plain synthetic subject`;
          return { chunk_index: i, content, lexical_text: content, metadata: {} };
        });
        await rows(
          db,
          'SELECT * FROM rag_write_chunks(p_document_id => $1, p_tenant_key => $2, p_chunks => $3::jsonb, p_embeddings => $4::jsonb, p_final => true, p_total => $5::int)',
          [documentId, key, JSON.stringify(chunks), JSON.stringify({ [PROFILE]: chunks.map((_, i) => vector(seed + i)) }), CHUNKS],
        );
        return documentId;
      }

      async function publish(documentId: string): Promise<{ outcome: unknown; updated: number; hot: number }> {
        await db.exec('BEGIN');
        try {
          const result = (await rows(db, 'SELECT * FROM rag_publish_document_version($1, $2)', [documentId, key]))[0];
          const counts = (
            await rows(
              db,
              `SELECT pg_stat_get_xact_tuples_updated('public.document_chunks'::regclass)::int AS updated,
                      pg_stat_get_xact_tuples_hot_updated('public.document_chunks'::regclass)::int AS hot`,
            )
          )[0];
          await db.exec('COMMIT');
          return { outcome: result?.outcome, updated: Number(counts?.updated), hot: Number(counts?.hot) };
        } catch (error) {
          await db.exec('ROLLBACK');
          throw error;
        }
      }

      const first = await version('first', 1);
      const published = await publish(first);
      assert.equal(published.outcome, 'published');
      assert.equal(published.updated, CHUNKS, JSON.stringify(published));
      assert.equal(published.hot, CHUNKS, `every flipped row stays in place: ${JSON.stringify(published)}`);

      const second = await version('second', 1000);
      const superseding = await publish(second);
      assert.equal(superseding.outcome, 'published');
      assert.equal(superseding.updated, 2 * CHUNKS, JSON.stringify(superseding));
      assert.ok(superseding.hot >= CHUNKS, `the new version's rows flip in place: ${JSON.stringify(superseding)}`);

      assert.deepEqual(
        await rows(
          db,
          `SELECT document_id::text AS doc, is_current, status, count(*)::int AS n, count(embedding)::int AS vectors
           FROM document_chunks WHERE document_id IN ($1, $2) GROUP BY 1, 2, 3 ORDER BY 2`,
          [first, second],
        ),
        [
          { doc: first, is_current: false, status: 'ready', n: CHUNKS, vectors: 0 },
          { doc: second, is_current: true, status: 'ready', n: CHUNKS, vectors: CHUNKS },
        ],
        'D-58: the superseded version keeps its rows and loses its vectors in the same publish',
      );
    });
  });
}
