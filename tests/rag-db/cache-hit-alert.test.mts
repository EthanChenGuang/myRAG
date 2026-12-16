import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// supabase/optional/cache-hit-alert.sql: operator-run, not a migration. pg_cron, pg_net, pg_prewarm and Vault do not exist in the
// test database, so the rule is exercised through rag_ops.cache_hit_observe (pure SQL) and the thin layers through fake schemas.

const SQL = readFileSync(new URL('../../supabase/optional/cache-hit-alert.sql', import.meta.url), 'utf8');
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const STARTED = '2026-12-01T00:00:00Z';
const RESTARTED = '2026-12-02T03:04:00Z';
const T0 = Date.parse('2026-12-08T00:00:00Z');
const at = (minutes: number): string => new Date(T0 + minutes * 60_000).toISOString();

function uninstallSql(): string {
  const start = SQL.indexOf('-- >>> uninstall');
  const end = SQL.indexOf('-- <<< uninstall');
  assert.ok(start > 0 && end > start, 'the file carries an uninstall section');
  return SQL.slice(start, end)
    .split('\n')
    .slice(1)
    .map((line) => line.replace(/^-- ?/, ''))
    .join('\n');
}

type Obs = { outcome: string; index_ratio: number | null; table_ratio: number | null; consecutive_low: number; alert: boolean; restart: boolean; restart_notice: boolean; prewarm: boolean };

async function observe(db: PGlite, idx: [number, number], tbl: [number, number], minutes: number, started = STARTED): Promise<Obs> {
  const result = await db.query<{ r: Obs }>('SELECT rag_ops.cache_hit_observe($1, $2, $3, $4, $5::timestamptz, $6::timestamptz) AS r', [
    idx[0], idx[1], tbl[0], tbl[1], started, at(minutes),
  ]);
  const row = result.rows[0]?.r;
  assert.ok(row);
  return row;
}

async function resetState(db: PGlite): Promise<void> {
  await db.exec(`
    DELETE FROM rag_ops.cache_hit_snapshots;
    DELETE FROM rag_ops.cache_hit_events;
    UPDATE rag_ops.cache_hit_state SET consecutive_low = 0, last_alert_at = NULL, last_restart_notice_at = NULL;
    UPDATE rag_ops.cache_hit_settings SET index_threshold = 0.99, consecutive_required = 2, cooldown = interval '6 hours',
      retention = interval '14 days', database_label = NULL,
      prewarm_indexes = ARRAY['public.idx_document_chunks_embedding', 'public.idx_document_chunks_lexical_tsv'];
  `);
}

const FAKE_CRON = `
  CREATE SCHEMA cron;
  CREATE TABLE cron.job (jobid bigserial PRIMARY KEY, jobname text UNIQUE, schedule text NOT NULL, command text NOT NULL);
  CREATE TABLE cron.job_run_details (runid bigserial PRIMARY KEY, jobid bigint, end_time timestamptz);
  CREATE FUNCTION cron.schedule(p_name text, p_schedule text, p_command text) RETURNS bigint LANGUAGE sql AS $f$
    INSERT INTO cron.job (jobname, schedule, command) VALUES (p_name, p_schedule, p_command) RETURNING jobid
  $f$;
  CREATE FUNCTION cron.unschedule(p_name text) RETURNS boolean LANGUAGE sql AS $f$
    WITH d AS (DELETE FROM cron.job WHERE jobname = p_name RETURNING 1) SELECT EXISTS (SELECT 1 FROM d)
  $f$;
`;
const FAKE_VAULT = `CREATE SCHEMA vault; CREATE TABLE vault.decrypted_secrets (name text PRIMARY KEY, decrypted_secret text);`;
const FAKE_NET = `
  CREATE SCHEMA net;
  CREATE TABLE net.sent (id bigserial PRIMARY KEY, url text, body jsonb, headers jsonb);
  CREATE FUNCTION net.http_post(url text, body jsonb DEFAULT '{}'::jsonb, params jsonb DEFAULT '{}'::jsonb,
    headers jsonb DEFAULT '{}'::jsonb, timeout_milliseconds integer DEFAULT 5000) RETURNS bigint LANGUAGE sql AS $f$
    INSERT INTO net.sent (url, body, headers) VALUES (url, body, headers) RETURNING id
  $f$;
`;
const FAKE_PREWARM_LAYER = `
  CREATE TABLE public.fake_prewarm_calls (rel text);
  CREATE OR REPLACE FUNCTION rag_ops.cache_hit_prewarm_index(p_index regclass) RETURNS jsonb LANGUAGE sql SET search_path = '' AS $f$
    INSERT INTO public.fake_prewarm_calls (rel) VALUES (p_index::text);
    SELECT '{"status":"prewarmed","blocks":7}'::jsonb
  $f$;
`;

describe('cache hit alert (rule, pure SQL)', () => {
  let db: PGlite;
  before(async () => {
    db = (await createEmptyFixtureDatabase({ deploymentMode: 'single-tenant' })).db;
    await db.exec(SQL);
  });
  after(async () => db.close());
  beforeEach(async () => resetState(db));

  test('the ratio is computed from the difference with the previous snapshot; the first sample is a baseline', async () => {
    const first = await observe(db, [1_000_000, 50_000], [500, 500], 0);
    assert.equal(first.outcome, 'baseline');
    assert.equal(first.index_ratio, null);
    const second = await observe(db, [1_000_990, 50_010], [1_090, 510], 15);
    assert.equal(second.outcome, 'measured');
    assert.equal(Number(second.index_ratio), 0.99);
    assert.equal(Number(second.table_ratio), 0.983333);
    assert.equal(second.consecutive_low, 0, '0.99 is not below 0.99');
    const stored = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM rag_ops.cache_hit_snapshots WHERE outcome = 'measured' AND index_ratio = 0.99");
    assert.equal(stored.rows[0]?.n, 1);
  });

  test('a zero difference and a counter reset are skipped and never alert', async () => {
    await observe(db, [100, 100], [10, 10], 0);
    assert.equal((await observe(db, [100, 200], [10, 10], 15)).consecutive_low, 1);
    const idle = await observe(db, [100, 200], [10, 10], 30);
    assert.equal(idle.outcome, 'idle');
    assert.equal(idle.alert, false);
    assert.equal(idle.consecutive_low, 1, 'an idle sample keeps the run');
    const reset = await observe(db, [5, 5], [1, 1], 45);
    assert.equal(reset.outcome, 'reset');
    assert.equal(reset.alert, false);
    assert.equal(reset.consecutive_low, 0, 'a reset ends the run');
    const low = await observe(db, [5, 105], [1, 1], 60);
    assert.equal(low.consecutive_low, 1);
    assert.equal(low.alert, false);
  });

  test('two low samples in a row alert, one low sample does not', async () => {
    await observe(db, [0, 0], [0, 0], 0);
    const one = await observe(db, [90, 10], [0, 0], 15);
    assert.equal(one.alert, false);
    const good = await observe(db, [1090, 10], [0, 0], 30);
    assert.equal(good.consecutive_low, 0);
    assert.equal((await observe(db, [1180, 20], [0, 0], 45)).alert, false);
    const two = await observe(db, [1270, 30], [0, 0], 60);
    assert.equal(two.consecutive_low, 2);
    assert.equal(two.alert, true);
    const events = await db.query<{ kind: string; detail: Record<string, unknown> }>('SELECT kind, detail FROM rag_ops.cache_hit_events');
    assert.deepEqual(events.rows.map((row) => row.kind), ['alert']);
    assert.deepEqual(Object.keys(events.rows[0]?.detail ?? {}).sort(), ['consecutive_low', 'index_ratio', 'table_ratio', 'threshold']);
  });

  test('the cooldown sends one alert per window; the window is configurable', async () => {
    await observe(db, [0, 0], [0, 0], 0);
    let hits = 0;
    const alerts: number[] = [];
    for (let i = 1; i <= 30; i += 1) {
      hits += 90;
      if ((await observe(db, [hits, i * 10], [0, 0], i * 15)).alert) alerts.push(i * 15);
    }
    assert.deepEqual(alerts, [30, 390], 'first at the second low sample, next one 6 hours later');

    await resetState(db);
    await db.exec("UPDATE rag_ops.cache_hit_settings SET cooldown = interval '1 hour', consecutive_required = 3, index_threshold = 0.95");
    await observe(db, [0, 0], [0, 0], 0);
    hits = 0;
    alerts.length = 0;
    for (let i = 1; i <= 10; i += 1) {
      hits += 94;
      if ((await observe(db, [hits, i * 6], [0, 0], i * 15)).alert) alerts.push(i * 15);
    }
    assert.deepEqual(alerts, [45, 105], 'third low sample, then one hour later');
  });

  test('a changed postmaster start time is a restart: no ratio, prewarm requested, notice under its own cooldown', async () => {
    await observe(db, [100, 0], [0, 0], 0);
    await observe(db, [190, 10], [0, 0], 15);
    const restart = await observe(db, [5, 5], [0, 0], 30, RESTARTED);
    assert.equal(restart.outcome, 'restart');
    assert.equal(restart.index_ratio, null);
    assert.deepEqual([restart.restart, restart.prewarm, restart.restart_notice, restart.alert], [true, true, true, false]);
    assert.equal(restart.consecutive_low, 0);
    const again = await observe(db, [5, 5], [0, 0], 60, '2026-12-08T00:55:00Z');
    assert.deepEqual([again.prewarm, again.restart_notice], [true, false], 'a second restart inside the cooldown prewarms without a notice');
    const steady = await observe(db, [15, 5], [0, 0], 75, '2026-12-08T00:55:00Z');
    assert.deepEqual([steady.restart, steady.prewarm], [false, false]);
  });

  test('old snapshots and events are removed after the retention', async () => {
    await observe(db, [0, 0], [0, 0], 0);
    await observe(db, [1, 0], [0, 0], 15 * 24 * 60);
    const n = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM rag_ops.cache_hit_snapshots');
    assert.equal(n.rows[0]?.n, 1);
  });
});

describe('cache hit alert (thin layers)', () => {
  let db: PGlite;
  before(async () => {
    db = (await createEmptyFixtureDatabase({ deploymentMode: 'single-tenant' })).db;
    await db.exec(SQL);
  });
  after(async () => db.close());
  beforeEach(async () => resetState(db));

  test('delivery without Vault, with a missing secret or without pg_net records the outcome and raises nothing', async () => {
    const deliver = async (): Promise<string> =>
      (await db.query<{ s: string }>("SELECT rag_ops.cache_hit_deliver('[myRAG] x: 1') AS s")).rows[0]?.s ?? '';
    assert.equal(await deliver(), 'vault_unavailable');
    await db.exec(FAKE_VAULT);
    assert.equal(await deliver(), 'missing_secret');
    await db.exec("INSERT INTO vault.decrypted_secrets VALUES ('telegram_alert_bot_token', 'placeholder-token')");
    assert.equal(await deliver(), 'missing_secret', 'the chat id alone is missing');
    await db.exec("INSERT INTO vault.decrypted_secrets VALUES ('telegram_alert_chat_id', '   ')");
    assert.equal(await deliver(), 'missing_secret', 'an empty secret counts as missing');
    await db.exec("UPDATE vault.decrypted_secrets SET decrypted_secret = 'placeholder-chat' WHERE name = 'telegram_alert_chat_id'");
    assert.equal(await deliver(), 'pg_net_unavailable');
    await db.exec(FAKE_NET);
    assert.equal(await deliver(), 'queued');
    const sent = await db.query<{ url: string; body: Record<string, unknown> }>('SELECT url, body FROM net.sent');
    assert.equal(sent.rows.length, 1);
    assert.equal(sent.rows[0]?.url, 'https://api.telegram.org/botplaceholder-token/sendMessage');
    assert.deepEqual(sent.rows[0]?.body, { chat_id: 'placeholder-chat', text: '[myRAG] x: 1', disable_web_page_preview: true });
    await db.exec('DROP SCHEMA net CASCADE; DROP SCHEMA vault CASCADE');
  });

  test('the tick alerts through the send layer with numbers and the label only; missing secrets send nothing', async () => {
    await db.exec("UPDATE rag_ops.cache_hit_settings SET database_label = 'site-a', index_threshold = 1");
    const prior = (await db.query<{ s: Record<string, string | number> }>('SELECT to_jsonb(s) AS s FROM rag_ops.cache_hit_sample() s')).rows[0]?.s;
    assert.ok(prior);
    await db.query(
      `INSERT INTO rag_ops.cache_hit_snapshots (taken_at, postmaster_started_at, idx_hit, idx_read, tbl_hit, tbl_read, outcome)
       VALUES ($1, $2, 0, 0, 0, 0, 'baseline')`,
      [at(0), prior.started_at],
    );
    await db.exec('UPDATE rag_ops.cache_hit_state SET consecutive_low = 1');
    const noSecret = (await db.query<{ r: Record<string, unknown> }>('SELECT rag_ops.cache_hit_tick($1::timestamptz) AS r', [at(15)])).rows[0]?.r;
    assert.equal(noSecret?.alert, true, String(JSON.stringify(noSecret)));
    assert.equal(noSecret?.alert_delivery, 'vault_unavailable');

    await db.exec(`${FAKE_VAULT}${FAKE_NET}
      INSERT INTO vault.decrypted_secrets VALUES ('telegram_alert_bot_token', 'placeholder-token'), ('telegram_alert_chat_id', 'placeholder-chat');
      UPDATE rag_ops.cache_hit_state SET last_alert_at = NULL, consecutive_low = 1;
      DELETE FROM rag_ops.cache_hit_snapshots WHERE outcome <> 'baseline';`);
    const sent = (await db.query<{ r: Record<string, unknown> }>('SELECT rag_ops.cache_hit_tick($1::timestamptz) AS r', [at(30)])).rows[0]?.r;
    assert.equal(sent?.alert_delivery, 'queued', String(JSON.stringify(sent)));
    const text = String((await db.query<{ t: string }>("SELECT body ->> 'text' AS t FROM net.sent")).rows[0]?.t);
    assert.match(text, /^\[myRAG\] site-a: index cache hit ratio [0-9.]+% \(tables ([0-9.]+|n\/a)%\) below 100\.00% for [0-9]+ samples in a row$/);
    const deliveries = await db.query<{ detail: Record<string, string> }>("SELECT detail FROM rag_ops.cache_hit_events WHERE kind = 'delivery' ORDER BY id");
    assert.deepEqual(deliveries.rows.map((row) => row.detail.status), ['vault_unavailable', 'queued']);
    await db.exec('DROP SCHEMA net CASCADE; DROP SCHEMA vault CASCADE');
  });

  test('a restart seen by the tick prewarms the present indexes, skips missing ones and sends one notice', async () => {
    const real = await db.query<{ r: Record<string, unknown> }>('SELECT rag_ops.cache_hit_prewarm() AS r');
    assert.deepEqual(real.rows[0]?.r.prewarmed, 0, 'without pg_prewarm nothing is prewarmed and nothing raises');
    const statuses = (real.rows[0]?.r.results as Array<{ status: string }>).map((row) => row.status);
    assert.ok(statuses.every((status) => status === 'missing' || status === 'unavailable'), statuses.join(','));
    const notIndex = await db.query<{ r: { status: string } }>("SELECT rag_ops.cache_hit_prewarm_index('public.document_chunks'::regclass) AS r");
    assert.equal(notIndex.rows[0]?.r.status, 'not_index');

    await db.exec(FAKE_PREWARM_LAYER);
    await db.exec(`${FAKE_VAULT}${FAKE_NET}
      INSERT INTO vault.decrypted_secrets VALUES ('telegram_alert_bot_token', 'placeholder-token'), ('telegram_alert_chat_id', 'placeholder-chat');`);
    await db.exec(`UPDATE rag_ops.cache_hit_settings SET database_label = 'site-b',
      prewarm_indexes = ARRAY['public.idx_document_chunks_lexical_tsv', 'public.idx_cache_hit_absent']`);
    await db.query(
      `INSERT INTO rag_ops.cache_hit_snapshots (taken_at, postmaster_started_at, idx_hit, idx_read, tbl_hit, tbl_read, outcome)
       VALUES ($1, $2, 0, 0, 0, 0, 'baseline')`,
      [at(0), STARTED],
    );
    const tick = (await db.query<{ r: Record<string, unknown> }>('SELECT rag_ops.cache_hit_tick($1::timestamptz) AS r', [at(15)])).rows[0]?.r;
    assert.equal(tick?.restart, true);
    assert.equal(tick?.prewarmed, 1);
    assert.equal(tick?.prewarm_indexes, 2);
    assert.equal(tick?.restart_delivery, 'queued');
    const calls = await db.query<{ rel: string }>('SELECT rel FROM public.fake_prewarm_calls');
    assert.deepEqual(calls.rows.map((row) => row.rel), ['public.idx_document_chunks_lexical_tsv']);
    const text = String((await db.query<{ t: string }>("SELECT body ->> 'text' AS t FROM net.sent")).rows[0]?.t);
    assert.match(text, /^\[myRAG\] site-b: database restarted at \d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC; prewarmed 1 of 2 indexes$/);
    const prewarm = await db.query<{ detail: { results: Array<{ index: string; status: string }> } }>(
      "SELECT detail FROM rag_ops.cache_hit_events WHERE kind = 'prewarm'",
    );
    assert.deepEqual(prewarm.rows[0]?.detail.results.map((row) => row.status), ['prewarmed', 'missing']);

    const second = (await db.query<{ r: Record<string, unknown> }>('SELECT rag_ops.cache_hit_tick($1::timestamptz) AS r', [at(30)])).rows[0]?.r;
    assert.equal(second?.restart, false, 'the same start time is no restart');
    assert.equal((await db.query<{ n: number }>('SELECT count(*)::int AS n FROM net.sent')).rows[0]?.n, 1);
    await db.exec('DROP SCHEMA net CASCADE; DROP SCHEMA vault CASCADE; DROP TABLE public.fake_prewarm_calls');
    await db.exec(SQL);
  });
});

for (const mode of MODES) {
  describe(`cache hit alert install, grants and search_path (${mode})`, () => {
    let db: PGlite;
    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
    });
    after(async () => db.close());

    test('installs without pg_cron, re-runs cleanly, schedules one job with pg_cron, and uninstalls', async () => {
      await db.exec(SQL);
      await db.exec("UPDATE rag_ops.cache_hit_settings SET database_label = 'kept'");
      await db.exec(SQL);
      const label = await db.query<{ l: string }>('SELECT database_label AS l FROM rag_ops.cache_hit_settings');
      assert.equal(label.rows[0]?.l, 'kept', 're-running keeps the settings');
      await db.exec(FAKE_CRON);
      await db.exec(SQL);
      await db.exec(SQL);
      const jobs = await db.query<{ jobname: string; schedule: string; command: string }>('SELECT jobname, schedule, command FROM cron.job');
      assert.deepEqual(jobs.rows, [{ jobname: 'myrag-cache-hit-sample', schedule: '*/15 * * * *', command: 'SELECT rag_ops.cache_hit_tick();' }]);
      await db.exec(uninstallSql());
      assert.equal((await db.query('SELECT 1 FROM cron.job')).rows.length, 0);
      assert.equal((await db.query("SELECT 1 FROM pg_namespace WHERE nspname = 'rag_ops'")).rows.length, 0);
      await db.exec(uninstallSql());
      await db.exec('DROP SCHEMA cron CASCADE');
      await db.exec(SQL);
    });

    test('anon, authenticated and service_role reach nothing; RLS is on; every function has an empty search_path and is not a definer', async () => {
      for (const role of ['anon', 'authenticated', 'service_role']) {
        const priv = await db.query<{ usage: boolean }>("SELECT has_schema_privilege($1, 'rag_ops', 'USAGE') AS usage", [role]);
        assert.equal(priv.rows[0]?.usage, false, `${role} has no USAGE on rag_ops`);
        const tables = await db.query<{ t: string }>(
          `SELECT c.relname AS t FROM pg_class c WHERE c.relnamespace = 'rag_ops'::regnamespace AND c.relkind = 'r'
              AND (has_table_privilege($1, c.oid, 'SELECT') OR has_table_privilege($1, c.oid, 'INSERT')
                   OR has_table_privilege($1, c.oid, 'UPDATE') OR has_table_privilege($1, c.oid, 'DELETE'))`,
          [role],
        );
        assert.deepEqual(tables.rows, [], `${role} holds no table privilege`);
        const fns = await db.query<{ f: string }>(
          `SELECT p.oid::regprocedure::text AS f FROM pg_proc p WHERE p.pronamespace = 'rag_ops'::regnamespace
              AND has_function_privilege($1, p.oid, 'EXECUTE')`,
          [role],
        );
        assert.deepEqual(fns.rows, [], `${role} executes no rag_ops function`);
      }
      const publicExec = await db.query<{ f: string }>(
        `SELECT p.oid::regprocedure::text AS f FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
          WHERE p.pronamespace = 'rag_ops'::regnamespace AND a.grantee = 0`,
      );
      assert.deepEqual(publicExec.rows, [], 'PUBLIC executes no rag_ops function');
      await db.exec('SET ROLE anon');
      await assert.rejects(db.query('SELECT * FROM rag_ops.cache_hit_snapshots'), /permission denied/);
      await assert.rejects(db.query("SELECT rag_ops.cache_hit_deliver('x')"), /permission denied/);
      await db.exec('RESET ROLE');
      await db.exec('SET ROLE authenticated');
      await assert.rejects(db.query('SELECT rag_ops.cache_hit_tick()'), /permission denied/);
      await db.exec('RESET ROLE');

      const rls = await db.query<{ t: string; on: boolean }>(
        "SELECT relname AS t, relrowsecurity AS on FROM pg_class WHERE relnamespace = 'rag_ops'::regnamespace AND relkind = 'r' ORDER BY 1",
      );
      assert.equal(rls.rows.length, 4);
      assert.ok(rls.rows.every((row) => row.on), JSON.stringify(rls.rows));
      const policies = await db.query("SELECT 1 FROM pg_policies WHERE schemaname = 'rag_ops'");
      assert.equal(policies.rows.length, 0);

      const fns = await db.query<{ f: string; definer: boolean; empty: boolean }>(
        `SELECT p.oid::regprocedure::text AS f, p.prosecdef AS definer,
                COALESCE('search_path=""' = ANY (p.proconfig), false) AS empty
           FROM pg_proc p WHERE p.pronamespace = 'rag_ops'::regnamespace ORDER BY 1`,
      );
      assert.equal(fns.rows.length, 6);
      assert.deepEqual(fns.rows.filter((row) => row.definer || !row.empty), []);
    });
  });
}

describe('cache hit alert file', () => {
  test('holds no token or chat id, only the two Vault secret names', () => {
    assert.doesNotMatch(SQL, /\d{6,}:[A-Za-z0-9_-]{20,}/, 'no bot token');
    assert.doesNotMatch(SQL, /chat_id['"]?\s*[:=]\s*['"]?-?\d{5,}/, 'no chat id');
    assert.match(SQL, /name = 'telegram_alert_bot_token'/);
    assert.match(SQL, /name = 'telegram_alert_chat_id'/);
    assert.doesNotMatch(SQL.replace(/^\s*--.*$/gm, ''), /SECURITY DEFINER/i, 'no definer: pg_cron runs the job as the owner');
  });
});
