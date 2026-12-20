import { describe, expect, it } from 'vitest';
import { parseLexstatsArgs, runLexstatsCli, USAGE, type LexstatsDeps } from '@/lib/rag/lexical/stats-cli';
import type { LexstatsDb, LexstatsQuery } from '@/lib/rag/lexical/stats-admin';

const TENANT_A = 'u:00000000-0000-4000-8000-0000000000a1';
const TENANT_B = 'u:00000000-0000-4000-8000-0000000000b2';
const LINE_RE = /^[0-9a-f]{12} (building|ready|not_enabled) chunks=\d+ lexemes=\d+ pending=\d+/;

function io() {
  const out: string[] = [];
  const err: string[] = [];
  return { io: { out: (l: string) => out.push(l), err: (l: string) => err.push(l) }, out, err };
}

describe('parseLexstatsArgs', () => {
  it('accepts each sub-command with a tenant', () => {
    for (const command of ['enable', 'rebuild', 'compact', 'check', 'status', 'disable'] as const) {
      const parsed = parseLexstatsArgs([command, '--tenant', TENANT_A]);
      expect(parsed).toMatchObject({ ok: true, command, target: { kind: 'tenant', tenantKey: TENANT_A }, json: false, repair: false });
    }
  });

  it('accepts --all, --json, --repair with check and --max-rows with compact', () => {
    expect(parseLexstatsArgs(['status', '--all', '--json'])).toMatchObject({ ok: true, target: { kind: 'all' }, json: true });
    expect(parseLexstatsArgs(['check', '--all', '--repair'])).toMatchObject({ ok: true, repair: true });
    expect(parseLexstatsArgs(['compact', '--all', '--max-rows', '50000'])).toMatchObject({ ok: true, maxRows: 50000 });
    expect(parseLexstatsArgs(['compact', '--all'])).toMatchObject({ ok: true, maxRows: 5000 });
  });

  it.each([
    [[], 'missing sub-command'],
    [['purge', '--all'], 'unknown sub-command'],
    [['status'], 'missing target'],
    [['status', '--tenant', TENANT_A, '--all'], 'both targets'],
    [['status', '--tenant', TENANT_A, '--tenant', TENANT_B], 'tenant twice'],
    [['status', '--all', '--all'], 'all twice'],
    [['status', '--all', '--json', '--json'], 'json twice'],
    [['status', '--tenant'], 'tenant without value'],
    [['status', '--tenant', 'not-a-key'], 'bad tenant key'],
    [['compact', '--all', '--max-rows', '0'], 'max-rows 0'],
    [['compact', '--all', '--max-rows', '50001'], 'max-rows too big'],
    [['compact', '--all', '--max-rows', '1.5'], 'max-rows not integer'],
    [['compact', '--all', '--max-rows', '10', '--max-rows', '10'], 'max-rows twice'],
    [['status', '--all', '--max-rows', '10'], 'max-rows outside compact'],
    [['rebuild', '--all', '--repair'], 'repair outside check'],
    [['check', '--all', '--repair', '--repair'], 'repair twice'],
    [['disable', '--all'], 'disable --all'],
    [['status', '--all', '--verbose'], 'unknown option'],
    [['status', '--all', '--cluster'], 'cluster with status'],
    [['compact', '--all', '--cluster'], 'cluster with compact'],
    [['check', '--all', '--cluster', '--cluster'], 'cluster twice'],
    [['disable', '--all', '--cluster'], 'disable --all --cluster'],
  ])('rejects %j (%s)', (argv) => {
    expect(parseLexstatsArgs(argv as string[]).ok).toBe(false);
  });

  it('accepts --cluster with enable, rebuild, check and disable (04.4-17)', () => {
    for (const command of ['enable', 'rebuild', 'check', 'disable'] as const) {
      expect(parseLexstatsArgs([command, '--tenant', TENANT_A, '--cluster'])).toMatchObject({ ok: true, command, cluster: true });
    }
    expect(parseLexstatsArgs(['check', '--all', '--cluster', '--repair'])).toMatchObject({ ok: true, cluster: true, repair: true });
    expect(parseLexstatsArgs(['status', '--all'])).toMatchObject({ ok: true, cluster: false });
    expect(USAGE).toContain('--cluster');
  });

  it('a usage error exits 2 and prints the usage', async () => {
    const { io: cli, err } = io();
    const code = await runLexstatsCli(['disable', '--all'], cli, { db: fakeDb({}), scoringMode: 'ts_rank_cd' });
    expect(code).toBe(2);
    expect(err).toContain(USAGE);
  });
});

interface FakeTenant {
  state: 'building' | 'ready' | null;
  clean?: boolean;
  failRpc?: string;
}

/** Minimal LexstatsDb: the stats state table and the seven RPCs over an in-memory map. */
function fakeDb(tenants: Record<string, FakeTenant>, calls: string[] = []): LexstatsDb {
  const keys = () => Object.keys(tenants).sort();
  const query = (table: string): LexstatsQuery => {
    let after: string | null = null;
    let limit = 1000;
    const q: LexstatsQuery = {
      select: () => q,
      eq: () => q,
      in: () => q,
      gt: (_c: string, v: unknown) => {
        after = String(v);
        return q;
      },
      order: () => q,
      limit: (n: number) => {
        limit = n;
        return q;
      },
      then: (resolve, reject) => {
        const rows = keys()
          .filter((k) => (table === 'rag_lexical_stats_state' ? tenants[k]!.state !== null : true))
          .filter((k) => after === null || k > after)
          .slice(0, limit)
          .map((tenant_key) => ({ tenant_key }));
        return Promise.resolve({ data: rows, error: null }).then(resolve, reject);
      },
    };
    return q;
  };
  return {
    from: query,
    rpc: (fn: string, args: Record<string, unknown>) => {
      calls.push(fn);
      const key = String(args.p_tenant_key);
      const t = tenants[key];
      const answer = (data: unknown, error: { code: string; message: string } | null = null) => Promise.resolve({ data, error });
      if (!t) return answer(null, { code: '22023', message: 'unknown' });
      if (t.failRpc === fn) return answer(null, { code: 'XX000', message: `secret detail ${key}` });
      switch (fn) {
        case 'rag_lexstats_enable':
          t.state = t.state ?? 'building';
          return answer(t.state);
        case 'rag_lexstats_rebuild':
          t.state = 'ready';
          return answer({ chunk_count: 3, lexeme_rows: 7, corpus_rows: 1 });
        case 'rag_lexstats_compact':
          return answer(0);
        case 'rag_lexstats_disable': {
          const had = t.state !== null;
          t.state = null;
          return answer(had);
        }
        case 'rag_lexstats_status':
          return answer({ state: t.state, chunk_count: 3, lexeme_count: 7, pending: 0, oldest_pending_age_s: null });
        case 'rag_lexstats_check':
          return answer({
            state: t.state,
            pending: 0,
            df_mismatch: 0,
            df_mismatch_with_pending: t.clean === false ? 2 : 0,
            chunk_count_diff: 0,
            chunk_count_diff_with_pending: 0,
            total_len_diff: 0,
            total_len_diff_with_pending: 0,
            clean: t.state === null ? null : t.clean !== false,
          });
        default:
          return answer(null, { code: '42883', message: 'missing' });
      }
    },
  };
}

describe('runLexstatsCli with a fake client', () => {
  it('status --all prints one hashed line per enabled tenant and no raw key', async () => {
    const { io: cli, out } = io();
    const deps: LexstatsDeps = { db: fakeDb({ [TENANT_A]: { state: 'ready' }, [TENANT_B]: { state: null } }), scoringMode: 'ts_rank_cd' };
    const code = await runLexstatsCli(['status', '--all'], cli, deps);
    expect(code).toBe(0);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatch(LINE_RE);
    expect(out[0]).toMatch(/^[0-9a-f]{12} ready /);
    expect(out.join('\n')).not.toContain(TENANT_A);
  });

  it('status --tenant shows the named key and reports not_enabled', async () => {
    const { io: cli, out } = io();
    const code = await runLexstatsCli(['status', '--tenant', TENANT_B], cli, { db: fakeDb({ [TENANT_B]: { state: null } }), scoringMode: 'ts_rank_cd' });
    expect(code).toBe(0);
    expect(out[0]).toMatch(/^[0-9a-f]{12} not_enabled chunks=\d+ lexemes=\d+ pending=\d+/);
    expect(out[0]).toContain(TENANT_B);
  });

  it('--json prints the same as JSON lines', async () => {
    const { io: cli, out } = io();
    await runLexstatsCli(['status', '--all', '--json'], cli, { db: fakeDb({ [TENANT_A]: { state: 'ready' } }), scoringMode: 'ts_rank_cd' });
    const row = JSON.parse(out[0]!) as Record<string, unknown>;
    expect(row).toMatchObject({ command: 'status', state: 'ready', chunks: 3, lexemes: 7, pending: 0 });
    expect(row.tenant).toMatch(/^[0-9a-f]{12}$/);
    expect(row).not.toHaveProperty('tenant_key');
    expect(out[0]).not.toContain(TENANT_A);
  });

  it('check exits 1 on drift, and on a not-ready tenant only under bm25', async () => {
    const drift = io();
    expect(await runLexstatsCli(['check', '--all'], drift.io, { db: fakeDb({ [TENANT_A]: { state: 'ready', clean: false } }), scoringMode: 'ts_rank_cd' })).toBe(1);
    expect(drift.out[0]).toMatch(LINE_RE);
    expect(drift.out[0]).toContain('clean=false');

    const notEnabled = { [TENANT_A]: { state: null } } as Record<string, FakeTenant>;
    expect(await runLexstatsCli(['check', '--tenant', TENANT_A], io().io, { db: fakeDb(notEnabled), scoringMode: 'ts_rank_cd' })).toBe(0);
    expect(await runLexstatsCli(['check', '--tenant', TENANT_A], io().io, { db: fakeDb(notEnabled), scoringMode: 'bm25' })).toBe(1);
    const building = { [TENANT_A]: { state: 'building' } } as Record<string, FakeTenant>;
    expect(await runLexstatsCli(['check', '--tenant', TENANT_A], io().io, { db: fakeDb(building), scoringMode: 'bm25' })).toBe(1);
  });

  it('enable rebuilds once more when the first check is not clean (D-18)', async () => {
    const calls: string[] = [];
    const tenants: Record<string, FakeTenant> = { [TENANT_A]: { state: null, clean: false } };
    const code = await runLexstatsCli(['enable', '--tenant', TENANT_A], io().io, { db: fakeDb(tenants, calls), scoringMode: 'ts_rank_cd' });
    expect(calls.filter((c) => c === 'rag_lexstats_rebuild')).toHaveLength(2);
    expect(calls.filter((c) => c === 'rag_lexstats_check')).toHaveLength(2);
    expect(code).toBe(1);
  });

  it('a failing RPC prints the rpc name and code only and the --all loop continues', async () => {
    const { io: cli, out, err } = io();
    const deps: LexstatsDeps = {
      db: fakeDb({ [TENANT_A]: { state: 'ready', failRpc: 'rag_lexstats_status' }, [TENANT_B]: { state: 'ready' } }),
      scoringMode: 'ts_rank_cd',
    };
    const code = await runLexstatsCli(['status', '--all'], cli, deps);
    expect(code).toBe(1);
    expect(err.some((l) => l.startsWith('[Lexical Stats]') && l.includes('rag_lexstats_status') && l.includes('XX000'))).toBe(true);
    expect(err.join('\n')).not.toContain('secret detail');
    expect(err.join('\n')).not.toContain(TENANT_A);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatch(LINE_RE);
  });
});

describe('parseLexstatsArgs --paged (1057)', () => {
  it('without a new option the parsed shape carries the new fields at their off values', () => {
    expect(parseLexstatsArgs(['rebuild', '--tenant', TENANT_A])).toEqual({
      ok: true,
      command: 'rebuild',
      target: { kind: 'tenant', tenantKey: TENANT_A },
      repair: false,
      maxRows: 5000,
      json: false,
      cluster: false,
      paged: false,
      pageSize: 5000,
      resume: false,
      restart: false,
      maxPages: null,
    });
  });

  it('accepts --paged with enable, rebuild and check and its options', () => {
    for (const command of ['enable', 'rebuild', 'check'] as const) {
      expect(parseLexstatsArgs([command, '--tenant', TENANT_A, '--paged'])).toMatchObject({ ok: true, command, paged: true, pageSize: 5000 });
    }
    expect(parseLexstatsArgs(['rebuild', '--all', '--paged', '--page-size', '20000', '--max-pages', '3', '--resume'])).toMatchObject({
      ok: true,
      pageSize: 20000,
      maxPages: 3,
      resume: true,
    });
    expect(parseLexstatsArgs(['enable', '--all', '--paged', '--cluster', '--restart', '--page-size', '1'])).toMatchObject({ ok: true, restart: true, pageSize: 1 });
    expect(parseLexstatsArgs(['abort', '--tenant', TENANT_A])).toMatchObject({ ok: true, command: 'abort' });
    expect(USAGE).toContain('--paged');
    expect(USAGE).toContain('abort');
  });

  it.each([
    [['status', '--all', '--paged'], 'paged with status'],
    [['compact', '--all', '--paged'], 'paged with compact'],
    [['disable', '--tenant', TENANT_A, '--paged'], 'paged with disable'],
    [['rebuild', '--all', '--page-size', '10'], 'page-size without paged'],
    [['rebuild', '--all', '--paged', '--page-size', '0'], 'page-size 0'],
    [['rebuild', '--all', '--paged', '--page-size', '20001'], 'page-size too big'],
    [['rebuild', '--all', '--paged', '--page-size', '2.5'], 'page-size not integer'],
    [['rebuild', '--all', '--resume'], 'resume without paged'],
    [['rebuild', '--all', '--restart'], 'restart without paged'],
    [['rebuild', '--all', '--paged', '--resume', '--restart'], 'resume and restart'],
    [['rebuild', '--all', '--max-pages', '2'], 'max-pages without paged'],
    [['rebuild', '--all', '--paged', '--max-pages', '0'], 'max-pages 0'],
    [['rebuild', '--all', '--paged', '--max-pages', 'x'], 'max-pages not integer'],
    [['rebuild', '--all', '--paged', '--paged'], 'paged twice'],
    [['abort', '--all'], 'abort --all'],
    [['abort', '--tenant', TENANT_A, '--paged'], 'abort --paged'],
    [['abort', '--tenant', TENANT_A, '--cluster'], 'abort --cluster'],
  ])('rejects %j (%s) with exit 2 and the usage', async (argv) => {
    expect(parseLexstatsArgs(argv as string[]).ok).toBe(false);
    const { io: cli, err } = io();
    expect(await runLexstatsCli(argv as string[], cli, { db: fakeDb({}), scoringMode: 'ts_rank_cd' })).toBe(2);
    expect(err).toHaveLength(2);
    expect(err[1]).toBe(USAGE);
  });
});

describe('default call sequences without --paged (unchanged from HEAD)', () => {
  it.each([
    [['enable'], null, ['rag_lexstats_enable', 'rag_lexstats_rebuild', 'rag_lexstats_check', 'rag_lexstats_status']],
    [['rebuild'], 'ready', ['rag_lexstats_status', 'rag_lexstats_rebuild', 'rag_lexstats_check', 'rag_lexstats_status']],
    [['compact'], 'ready', ['rag_lexstats_compact', 'rag_lexstats_status']],
    [['check'], 'ready', ['rag_lexstats_check', 'rag_lexstats_status']],
    [['check', '--repair'], 'ready', ['rag_lexstats_check', 'rag_lexstats_status']],
    [['status'], 'ready', ['rag_lexstats_status']],
    [['disable'], 'ready', ['rag_lexstats_disable', 'rag_lexstats_status']],
  ])('%j', async (argv, state, expected) => {
    const calls: string[] = [];
    const [command, ...rest] = argv as string[];
    const tenants: Record<string, FakeTenant> = { [TENANT_A]: { state: state as FakeTenant['state'] } };
    await runLexstatsCli([command!, '--tenant', TENANT_A, ...rest], io().io, { db: fakeDb(tenants, calls), scoringMode: 'ts_rank_cd' });
    expect(calls).toEqual(expected);
  });
});

type Answer = { data?: unknown; code?: string };

/** A scripted LexstatsDb for the paged loop: each rpc name takes its answers from a queue (the last answer repeats). */
function scriptedDb(script: Record<string, Answer[]>, calls: Array<{ fn: string; args: Record<string, unknown> }> = []): LexstatsDb {
  const used: Record<string, number> = {};
  return {
    from: () => {
      throw new Error('not used');
    },
    rpc: (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      const answers = script[fn] ?? [{ code: '42883' }];
      const i = used[fn] ?? 0;
      used[fn] = i + 1;
      const a = answers[Math.min(i, answers.length - 1)]!;
      return Promise.resolve(a.code ? { data: null, error: { code: a.code, message: `detail lexeme-secret ${TENANT_A}` } } : { data: a.data ?? null, error: null });
    },
  };
}

const RUN_ID = '00000000-0000-4000-8000-0000000000f1';
const runRow = (kind: 'rebuild' | 'check', phase: string, pages = 0, extra: Record<string, unknown> = {}) => ({
  run_id: RUN_ID,
  kind,
  phase,
  pages,
  chunks_scanned: pages * 5000,
  members: pages * 5000,
  cluster: false,
  page_size: 5000,
  ...extra,
});
const pageAnswer = (kind: 'rebuild' | 'check', outcome: string, phase: string, pages: number): Answer => ({ data: { outcome, ...runRow(kind, phase, pages), queue_left: 0 } });
const CLEAN = {
  state: 'ready',
  pending: 0,
  df_mismatch: 0,
  df_mismatch_with_pending: 0,
  chunk_count_diff: 0,
  chunk_count_diff_with_pending: 0,
  total_len_diff: 0,
  total_len_diff_with_pending: 0,
  clean: true,
};
const STATUS: Answer = { data: { state: 'ready', chunk_count: 3, lexeme_count: 7, pending: 0, oldest_pending_age_s: null } };

function pagedScript(overrides: Record<string, Answer[]> = {}): Record<string, Answer[]> {
  return {
    rag_lexstats_status: [STATUS],
    rag_lexstats_run_start: [{ data: { ...runRow('rebuild', 'settling'), resumed: false } }, { data: { ...runRow('check', 'settling'), resumed: false } }],
    rag_lexstats_run_page: [
      pageAnswer('rebuild', 'waiting', 'settling', 0),
      pageAnswer('rebuild', 'more', 'scanning', 1),
      pageAnswer('rebuild', 'final', 'final', 2),
      pageAnswer('check', 'waiting', 'settling', 0),
      pageAnswer('check', 'final', 'final', 1),
    ],
    rag_lexstats_run_finish_rebuild: [{ data: { outcome: 'done', chunk_count: 3, lexeme_rows: 7, corpus_rows: 1 } }],
    rag_lexstats_run_finish_check: [{ data: { ...CLEAN, outcome: 'done' } }],
    rag_lexstats_compact: [{ data: 0 }],
    ...overrides,
  };
}

const noSleep = { sleep: async () => undefined };

describe('runLexstatsCli --paged with a scripted client', () => {
  it('rebuild --paged: start, pages, finish, compact until 0, check run, status; the line carries the run fields', async () => {
    const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
    const { io: cli, out } = io();
    const code = await runLexstatsCli(['rebuild', '--tenant', TENANT_A, '--paged'], cli, { db: scriptedDb(pagedScript(), calls), scoringMode: 'ts_rank_cd', ...noSleep });
    expect(code).toBe(0);
    expect(calls.map((c) => c.fn)).toEqual([
      'rag_lexstats_status',
      'rag_lexstats_run_start',
      'rag_lexstats_run_page',
      'rag_lexstats_run_page',
      'rag_lexstats_run_page',
      'rag_lexstats_run_finish_rebuild',
      'rag_lexstats_compact',
      'rag_lexstats_run_start',
      'rag_lexstats_run_page',
      'rag_lexstats_run_page',
      'rag_lexstats_run_finish_check',
      'rag_lexstats_status',
    ]);
    expect(calls[1]!.args).toEqual({ p_tenant_key: TENANT_A, p_kind: 'rebuild', p_page_size: 5000, p_restart: false });
    expect(calls[7]!.args).toMatchObject({ p_kind: 'check', p_restart: false });
    expect(out[0]).toMatch(LINE_RE);
    expect(out[0]).toContain('clean=true');
    expect(out[0]).toContain('run=rebuild:done pages=2 scanned=10000');
  });

  it('waiting 61 times leaves the run open: exit 3 settle_timeout, 60 sleeps of 2 s', async () => {
    const sleeps: number[] = [];
    const { io: cli, err } = io();
    const db = scriptedDb(pagedScript({ rag_lexstats_run_page: [pageAnswer('rebuild', 'waiting', 'settling', 0)] }));
    const code = await runLexstatsCli(['rebuild', '--tenant', TENANT_A, '--paged'], cli, {
      db,
      scoringMode: 'ts_rank_cd',
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect(code).toBe(3);
    expect(sleeps).toHaveLength(60);
    expect(sleeps.every((ms) => ms === 2000)).toBe(true);
    expect(err.some((l) => l.includes('settle_timeout') && l.includes('rebuild --tenant') && l.includes('--paged'))).toBe(true);
  });

  it('a finish answering more 21 times fails with not_converged (exit 1)', async () => {
    const { io: cli, err } = io();
    const db = scriptedDb(
      pagedScript({
        rag_lexstats_run_page: [pageAnswer('rebuild', 'final', 'final', 1)],
        rag_lexstats_run_finish_rebuild: [{ data: { outcome: 'more' } }],
      }),
    );
    const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
    const spy: LexstatsDb = { from: db.from, rpc: (fn, args) => (calls.push({ fn, args }), db.rpc(fn, args)) };
    expect(await runLexstatsCli(['rebuild', '--tenant', TENANT_A, '--paged'], cli, { db: spy, scoringMode: 'ts_rank_cd', ...noSleep })).toBe(1);
    expect(calls.filter((c) => c.fn === 'rag_lexstats_run_finish_rebuild')).toHaveLength(21);
    expect(err.some((l) => l.includes('not_converged'))).toBe(true);
  });

  it('compact_first compacts until 0, then retries the final', async () => {
    const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
    const db = scriptedDb(
      pagedScript({
        rag_lexstats_run_finish_rebuild: [{ data: { outcome: 'compact_first' } }, { data: { outcome: 'done', chunk_count: 3, lexeme_rows: 7, corpus_rows: 1 } }],
        rag_lexstats_compact: [{ data: 5000 }, { data: 120 }, { data: 0 }],
      }),
      calls,
    );
    expect(await runLexstatsCli(['rebuild', '--tenant', TENANT_A, '--paged'], io().io, { db, scoringMode: 'ts_rank_cd', ...noSleep })).toBe(0);
    const seq = calls.map((c) => c.fn);
    const first = seq.indexOf('rag_lexstats_run_finish_rebuild');
    expect(seq.slice(first, first + 5)).toEqual([
      'rag_lexstats_run_finish_rebuild',
      'rag_lexstats_compact',
      'rag_lexstats_compact',
      'rag_lexstats_compact',
      'rag_lexstats_run_finish_rebuild',
    ]);
  });

  it('one 57014 on a page call is retried and the run completes; four in a row exit 1', async () => {
    const retried = pagedScript();
    retried.rag_lexstats_run_page = [{ code: '57014' }, ...retried.rag_lexstats_run_page!];
    expect(await runLexstatsCli(['rebuild', '--tenant', TENANT_A, '--paged'], io().io, { db: scriptedDb(retried), scoringMode: 'ts_rank_cd', ...noSleep })).toBe(0);

    const failing = pagedScript({ rag_lexstats_run_page: [{ code: '57014' }] });
    const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
    const { io: cli, err } = io();
    expect(await runLexstatsCli(['rebuild', '--tenant', TENANT_A, '--paged'], cli, { db: scriptedDb(failing, calls), scoringMode: 'ts_rank_cd', ...noSleep })).toBe(1);
    expect(calls.filter((c) => c.fn === 'rag_lexstats_run_page')).toHaveLength(4);
    expect(err.some((l) => l.includes('rag_lexstats_run_page failed (57014)'))).toBe(true);
  });

  it('gone on a page call fails with run_gone', async () => {
    const { io: cli, err } = io();
    const db = scriptedDb(pagedScript({ rag_lexstats_run_page: [{ data: { outcome: 'gone' } }] }));
    expect(await runLexstatsCli(['rebuild', '--tenant', TENANT_A, '--paged'], cli, { db, scoringMode: 'ts_rank_cd', ...noSleep })).toBe(1);
    expect(err.some((l) => l.includes('run_gone'))).toBe(true);
  });

  it('--max-pages 2 leaves the run open with exit 3 and names the command that continues', async () => {
    const { io: cli, out, err } = io();
    const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
    const code = await runLexstatsCli(['rebuild', '--tenant', TENANT_A, '--paged', '--max-pages', '2'], cli, {
      db: scriptedDb(pagedScript(), calls),
      scoringMode: 'ts_rank_cd',
      ...noSleep,
    });
    expect(code).toBe(3);
    expect(calls.filter((c) => c.fn === 'rag_lexstats_run_page')).toHaveLength(2);
    expect(out[0]).toContain('run=rebuild:scanning');
    expect(err.some((l) => l.includes('max_pages') && l.includes(`npm run rag:lexstats -- rebuild --tenant ${TENANT_A} --paged`))).toBe(true);
  });

  it('--resume without an open run exits 1 no_open_run; an open run of the other kind exits 1 run_open', async () => {
    const none = io();
    const db = scriptedDb(pagedScript({ rag_lexstats_run_status: [{ data: null }] }));
    expect(await runLexstatsCli(['rebuild', '--tenant', TENANT_A, '--paged', '--resume'], none.io, { db, scoringMode: 'ts_rank_cd', ...noSleep })).toBe(1);
    expect(none.err.some((l) => l.includes('no_open_run'))).toBe(true);

    const other = io();
    const blocked = scriptedDb(
      pagedScript({
        rag_lexstats_run_start: [{ code: '55000' }],
        rag_lexstats_run_status: [{ data: { ...runRow('rebuild', 'scanning', 4), queue: 0, age_s: 9 } }],
      }),
    );
    expect(await runLexstatsCli(['check', '--tenant', TENANT_A, '--paged'], other.io, { db: blocked, scoringMode: 'ts_rank_cd', ...noSleep })).toBe(1);
    expect(other.err.some((l) => l.includes('run_open') && l.includes('--restart'))).toBe(true);
  });

  it('--restart passes p_restart on the first start only', async () => {
    const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
    await runLexstatsCli(['rebuild', '--tenant', TENANT_A, '--paged', '--restart'], io().io, { db: scriptedDb(pagedScript(), calls), scoringMode: 'ts_rank_cd', ...noSleep });
    const starts = calls.filter((c) => c.fn === 'rag_lexstats_run_start');
    expect(starts.map((c) => c.args.p_restart)).toEqual([true, false]);
  });

  it('an interrupt stops before the next call: exit 130 and the command that continues', async () => {
    let fire: (() => void) | null = null;
    let removed = false;
    const db = scriptedDb(pagedScript());
    const interrupting: LexstatsDb = {
      from: db.from,
      rpc: (fn, args) => {
        if (fn === 'rag_lexstats_run_page') fire?.();
        return db.rpc(fn, args);
      },
    };
    const { io: cli, err } = io();
    const code = await runLexstatsCli(['rebuild', '--all', '--paged'], cli, {
      db: { ...interrupting, from: fakeDb({ [TENANT_A]: { state: 'ready' } }).from },
      scoringMode: 'ts_rank_cd',
      ...noSleep,
      onInterrupt: (handler) => {
        fire = handler;
        return () => {
          removed = true;
        };
      },
    });
    expect(code).toBe(130);
    expect(removed).toBe(true);
    expect(err.some((l) => l.includes('continue with: npm run rag:lexstats -- rebuild --tenant <key> --paged'))).toBe(true);
  });

  it('abort --tenant prints aborted=true, then aborted=false', async () => {
    const out: string[] = [];
    const cli = { out: (l: string) => out.push(l), err: () => undefined };
    const db = scriptedDb({ rag_lexstats_run_abort: [{ data: true }, { data: false }], rag_lexstats_status: [STATUS] });
    expect(await runLexstatsCli(['abort', '--tenant', TENANT_A], cli, { db, scoringMode: 'ts_rank_cd' })).toBe(0);
    expect(await runLexstatsCli(['abort', '--tenant', TENANT_A], cli, { db, scoringMode: 'ts_rank_cd' })).toBe(0);
    expect(out[0]).toContain('aborted=true');
    expect(out[1]).toContain('aborted=false');
  });

  it('a one-shot rebuild or check ending with 57014 prints one hint naming --paged; the exit code stays 1', async () => {
    for (const fn of ['rag_lexstats_rebuild', 'rag_lexstats_check']) {
      const { io: cli, err } = io();
      const db = scriptedDb({ rag_lexstats_status: [STATUS], rag_lexstats_rebuild: [{ data: {} }], rag_lexstats_check: [{ data: CLEAN }], [fn]: [{ code: '57014' }] });
      expect(await runLexstatsCli(['rebuild', '--tenant', TENANT_A], cli, { db, scoringMode: 'ts_rank_cd' })).toBe(1);
      expect(err.filter((l) => l.includes('--paged'))).toHaveLength(1);
    }
    const other = io();
    const db = scriptedDb({ rag_lexstats_status: [STATUS], rag_lexstats_rebuild: [{ code: 'XX000' }] });
    expect(await runLexstatsCli(['rebuild', '--tenant', TENANT_A], other.io, { db, scoringMode: 'ts_rank_cd' })).toBe(1);
    expect(other.err.some((l) => l.includes('--paged'))).toBe(false);
  });

  it('--all output carries no raw key and no lexeme', async () => {
    const { io: cli, out, err } = io();
    const db = scriptedDb(pagedScript({ rag_lexstats_run_page: [{ code: 'XX000' }] }));
    await runLexstatsCli(['rebuild', '--all', '--paged'], cli, { db: { ...db, from: fakeDb({ [TENANT_A]: { state: 'ready' } }).from }, scoringMode: 'ts_rank_cd', ...noSleep });
    const text = [...out, ...err].join('\n');
    expect(text).not.toContain(TENANT_A);
    expect(text).not.toContain('lexeme-secret');
  });
});

describe('index (1062, read-only advice for 1045)', () => {
  const NARROW = 'idx_document_chunks_lexical_tenant_profile';
  const CREATE_SQL = `CREATE INDEX CONCURRENTLY IF NOT EXISTS ${NARROW} ON public.document_chunks USING gin (tenant_key, chunking_profile_id, lexical_tsv) WHERE lexical_tsv IS NOT NULL;`;
  const DROP_SQL = `DROP INDEX CONCURRENTLY IF EXISTS public.${NARROW};`;
  const row = (over: Record<string, unknown> = {}) => ({
    tenants: '2+',
    profiles: '1+',
    counts_source: 'live_profile_index',
    counts_complete: false,
    btree_gin_installed: true,
    index_name: NARROW,
    index_present: false,
    index_valid: false,
    index_bytes: null,
    index_idx_scan: null,
    base_index_idx_scan: 41,
    advice: 'build_1045',
    create_sql: CREATE_SQL,
    drop_sql: DROP_SQL,
    ...over,
  });
  /** A client that answers only rag_lexical_index_advice (as PostgREST does for a set-returning function: an array of rows). */
  function adviceDb(answer: { data: unknown; error: { code: string; message: string } | null }, calls: Array<[string, unknown]> = []): LexstatsDb {
    return {
      from: () => {
        throw new Error('index reads no table');
      },
      rpc: (fn: string, args: Record<string, unknown>) => {
        calls.push([fn, args]);
        return Promise.resolve(answer);
      },
    };
  }

  it('parses `index` and `index --json` with no tenant; rejects every other option', () => {
    expect(parseLexstatsArgs(['index'])).toMatchObject({ ok: true, command: 'index', target: { kind: 'site' }, json: false });
    expect(parseLexstatsArgs(['index', '--json'])).toMatchObject({ ok: true, command: 'index', json: true });
    for (const argv of [
      ['index', '--tenant', TENANT_A],
      ['index', '--all'],
      ['index', '--apply'],
      ['index', '--json', '--json'],
      ['index', '--paged'],
    ]) {
      expect(parseLexstatsArgs(argv).ok).toBe(false);
    }
    expect(USAGE).toContain('index');
  });

  it('build_1045: one call with no argument, counts and statements printed, exit 0, no tenant key', async () => {
    const calls: Array<[string, unknown]> = [];
    const { io: cli, out, err } = io();
    const code = await runLexstatsCli(['index'], cli, { db: adviceDb({ data: [row()], error: null }, calls), scoringMode: 'ts_rank_cd' });
    expect(code).toBe(0);
    expect(err).toEqual([]);
    expect(calls).toEqual([['rag_lexical_index_advice', {}]]);
    expect(out[0]).toBe('[Lexical Stats] index tenants=2+ profiles=1+ counts=live_profile_index complete=false btree_gin=true');
    expect(out[1]).toBe(`[Lexical Stats] index ${NARROW} present=false valid=false bytes=- idx_scan=- base_idx_scan=41`);
    expect(out[2]).toMatch(/^\[Lexical Stats\] index advice=build_1045: /);
    expect(out).toContain(`[Lexical Stats] index create: ${CREATE_SQL}`);
    for (const line of out) expect(line.startsWith('[Lexical Stats] ')).toBe(true);
  });

  it.each([
    ['not_needed', { tenants: '1', profiles: '1', counts_complete: true, advice: 'not_needed' }, [], ['create:', 'drop:']],
    ['not_needed with no lexical text', { tenants: '0', profiles: '0', counts_complete: true, advice: 'not_needed', counts_source: 'heap_scan' }, ['tenants=0 profiles=0 counts=heap_scan'], ['create:']],
    ['present', { advice: 'present', index_present: true, index_valid: true, index_bytes: 8192, index_idx_scan: 12 }, ['bytes=8192 idx_scan=12', `rollback: ${DROP_SQL}`], ['create:']],
    ['invalid_rebuild', { advice: 'invalid_rebuild', index_present: true, index_bytes: 8192, index_idx_scan: 0 }, [`drop: ${DROP_SQL}`, `create: ${CREATE_SQL}`], []],
    ['build_1045 without btree_gin', { btree_gin_installed: false }, ['btree_gin is not installed'], []],
  ])('%s', async (_name, over, present, absent) => {
    const { io: cli, out } = io();
    const code = await runLexstatsCli(['index'], cli, { db: adviceDb({ data: [row(over)], error: null }), scoringMode: 'ts_rank_cd' });
    expect(code).toBe(0);
    const text = out.join('\n');
    expect(text).toContain(`advice=${(over as { advice?: string }).advice ?? 'build_1045'}`);
    for (const s of present) expect(text).toContain(s);
    for (const s of absent) expect(text).not.toContain(s);
  });

  it('--json prints one line with every field', async () => {
    const { io: cli, out } = io();
    const code = await runLexstatsCli(['index', '--json'], cli, { db: adviceDb({ data: [row()], error: null }), scoringMode: 'ts_rank_cd' });
    expect(code).toBe(0);
    expect(out).toHaveLength(1);
    expect(JSON.parse(out[0] as string)).toEqual({
      command: 'index',
      tenants: '2+',
      profiles: '1+',
      counts_source: 'live_profile_index',
      counts_complete: false,
      btree_gin_installed: true,
      index_name: NARROW,
      index_present: false,
      index_valid: false,
      index_bytes: null,
      index_idx_scan: null,
      base_index_idx_scan: 41,
      advice: 'build_1045',
      create_sql: CREATE_SQL,
      drop_sql: DROP_SQL,
    });
  });

  it.each([['PGRST202'], ['42883']])('a missing function (%s) exits 1 and says apply 1062', async (codeName) => {
    const { io: cli, out, err } = io();
    const code = await runLexstatsCli(['index'], cli, {
      db: adviceDb({ data: null, error: { code: codeName, message: 'secret detail' } }),
      scoringMode: 'ts_rank_cd',
    });
    expect(code).toBe(1);
    expect(out).toEqual([]);
    expect(err.join('\n')).toContain('apply 1062');
    expect(err.join('\n')).not.toContain('secret detail');
  });

  it('a database error exits 1 with the code only; a malformed answer exits 1 bad_answer', async () => {
    const failing = io();
    expect(
      await runLexstatsCli(['index'], failing.io, { db: adviceDb({ data: null, error: { code: '57014', message: 'x' } }), scoringMode: 'ts_rank_cd' }),
    ).toBe(1);
    expect(failing.err[0]).toBe('[Lexical Stats] index: rag_lexical_index_advice failed (57014)');
    const bad = io();
    expect(
      await runLexstatsCli(['index'], bad.io, { db: adviceDb({ data: [row({ advice: 'drop_everything' })], error: null }), scoringMode: 'ts_rank_cd' }),
    ).toBe(1);
    expect(bad.err[0]).toContain('bad_answer');
  });
});
