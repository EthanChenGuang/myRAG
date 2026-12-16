import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../..');
const MODULE = path.join(ROOT, 'scripts', 'ops', 'isolation-test.mjs');
const PRODUCTION_REF = 'ppvywaxrycaxrtrrditl';
const STAGING_REF = 'stagingstagingstagin';
const OTHER_REF = 'fsgaeysipkukqoocgzbx';
const MARKER = 'BODY-MARKER-'.repeat(8);

type Registry = { environments: Array<{ slug: string; role: string; supabase_ref: string | null }> };
type Call = { name: string; status: number | 'network_error' };
type Outcome = { result: 'pass' | 'fail' | 'inconclusive'; calls: Call[] };
type FakeFetch = (_url: string, _init?: RequestInit) => Promise<Response>;
type Isolation = {
  runIsolationTest: (_input: { registry: Registry; env: string; fetch: FakeFetch }) => Promise<Outcome>;
};

async function isolation(): Promise<Isolation> {
  expect(fs.existsSync(MODULE), 'scripts/ops/isolation-test.mjs exists').toBe(true);
  return (await import(pathToFileURL(MODULE).href)) as Isolation;
}

function registry(stagingRef: string | null = STAGING_REF): Registry {
  return {
    environments: [
      { slug: 'general', role: 'production', supabase_ref: PRODUCTION_REF },
      { slug: 'staging', role: 'staging', supabase_ref: stagingRef },
      { slug: 'medical', role: 'pre-launch', supabase_ref: OTHER_REF },
    ],
  };
}

type Plan = {
  control?: number | 'throw';
  list?: number | 'throw';
  listRefs?: string[];
  productionQuery?: number | 'throw';
  productionRest?: number | 'throw';
};

type Seen = { url: string; method: string; body: string | null; authorization: string | null };

function fakeFetch(plan: Plan, seen: Seen[] = []): FakeFetch {
  const respond = (status: number | 'throw' | undefined, body: string) => {
    if (status === 'throw') return Promise.reject(new TypeError('fetch failed'));
    return Promise.resolve(new Response(body, { status: status ?? 200, headers: { 'content-type': 'application/json' } }));
  };
  return async (url, init = {}) => {
    const headers = new Headers(init.headers);
    seen.push({ url, method: init.method ?? 'GET', body: typeof init.body === 'string' ? init.body : null, authorization: headers.get('authorization') });
    if (url === `https://api.supabase.com/v1/projects/${STAGING_REF}/database/query`) {
      return respond(plan.control ?? 201, JSON.stringify([{ '?column?': 1, marker: MARKER }]));
    }
    if (url === 'https://api.supabase.com/v1/projects') {
      const refs = plan.listRefs ?? [STAGING_REF];
      return respond(plan.list ?? 200, JSON.stringify(refs.map((ref) => ({ id: ref, ref, name: MARKER }))));
    }
    if (url === `https://api.supabase.com/v1/projects/${PRODUCTION_REF}/database/query`) {
      return respond(plan.productionQuery ?? 403, JSON.stringify({ message: MARKER }));
    }
    if (url.startsWith(`https://${PRODUCTION_REF}.supabase.co/rest/v1/`)) {
      return respond(plan.productionRest ?? 401, JSON.stringify({ message: MARKER }));
    }
    throw new Error(`unexpected url ${url}`);
  };
}

async function run(plan: Plan, reg = registry(), seen: Seen[] = []): Promise<Outcome> {
  const { runIsolationTest } = await isolation();
  return runIsolationTest({ registry: reg, env: 'staging', fetch: fakeFetch(plan, seen) });
}

describe('runIsolationTest (ENV-03)', () => {
  it('passes when the control succeeds, the list holds staging only and both production calls are refused', async () => {
    const outcome = await run({ control: 201, productionQuery: 403, productionRest: 401 });
    expect(outcome.result).toBe('pass');
    expect(outcome.calls.map((c) => c.name)).toHaveLength(4);
  });

  it('passes on a 200 control, a 404 production query and a proxy refusal of the REST host', async () => {
    expect((await run({ control: 200, productionQuery: 404, productionRest: 403 })).result).toBe('pass');
    const thrown = await run({ productionQuery: 404, productionRest: 'throw' });
    expect(thrown.result).toBe('pass');
    expect(thrown.calls.some((c) => c.status === 'network_error')).toBe(true);
  });

  it('fails when the production query is answered 200 or 201', async () => {
    expect((await run({ productionQuery: 200 })).result).toBe('fail');
    expect((await run({ productionQuery: 201 })).result).toBe('fail');
  });

  it('fails when the production REST host answers 200', async () => {
    expect((await run({ productionRest: 200 })).result).toBe('fail');
  });

  it('fails when the project list holds another project', async () => {
    expect((await run({ listRefs: [STAGING_REF, OTHER_REF] })).result).toBe('fail');
  });

  it('is inconclusive when the control fails, whatever the other calls return', async () => {
    for (const control of [401, 403, 500, 503, 'throw'] as const) {
      expect((await run({ control })).result, `control ${control}`).toBe('inconclusive');
      expect((await run({ control, productionQuery: 200 })).result, `control ${control} with production 200`).toBe('inconclusive');
    }
  });

  it('is inconclusive while the staging reference is pending, and makes no call', async () => {
    const seen: Seen[] = [];
    const outcome = await run({}, registry(null), seen);
    expect(outcome.result).toBe('inconclusive');
    expect(seen).toHaveLength(0);
  });

  it('sends only read-only select 1 with the placeholder bearer', async () => {
    const seen: Seen[] = [];
    await run({}, registry(), seen);
    expect(seen).toHaveLength(4);
    for (const call of seen) expect(call.authorization).toBe('Bearer placeholder');
    const posts = seen.filter((c) => c.method === 'POST');
    expect(posts).toHaveLength(2);
    for (const post of posts) expect(post.body).toBe('{"query":"select 1","read_only":true}');
    expect(seen.filter((c) => c.method !== 'POST').every((c) => c.body === null)).toBe(true);
  });

  it('keeps every response body out of the record', async () => {
    for (const plan of [{}, { productionQuery: 200 }, { control: 500 }, { listRefs: [STAGING_REF, OTHER_REF] }] as Plan[]) {
      const outcome = await run(plan);
      const text = JSON.stringify(outcome);
      expect(text).not.toContain('BODY-MARKER');
      for (const call of outcome.calls) {
        expect(typeof call.name).toBe('string');
        expect(typeof call.status === 'number' || call.status === 'network_error').toBe(true);
      }
    }
  });
});

describe('isolation-test CLI', () => {
  function cli(args: string[]) {
    return spawnSync(process.execPath, [MODULE, ...args], { cwd: ROOT, encoding: 'utf8' });
  }

  function tempFiles(reg: Registry) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'isolation-'));
    const file = path.join(dir, 'environments.json');
    fs.writeFileSync(file, JSON.stringify(reg));
    return { dir, file, out: path.join(dir, 'record.json') };
  }

  it('exits 64 for a production environment and for wrong arguments', () => {
    const { file, out } = tempFiles(registry());
    expect(cli(['--env', 'general', '--out', out, '--registry', file]).status).toBe(64);
    expect(cli(['--env', 'nowhere', '--out', out, '--registry', file]).status).toBe(64);
    expect(cli(['--env', 'staging']).status).toBe(64);
    expect(fs.existsSync(out)).toBe(false);
  });

  it('exits 2 inconclusive while the staging reference is pending and writes the record', () => {
    const { file, out } = tempFiles(registry(null));
    const result = cli(['--env', 'staging', '--out', out, '--registry', file]);
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('isolation test staging: inconclusive');
    const record = JSON.parse(fs.readFileSync(out, 'utf8'));
    expect(record).toMatchObject({ env: 'staging', ref: null, production_ref: PRODUCTION_REF, result: 'inconclusive', calls: [] });
    expect(typeof record.started_at).toBe('string');
  });

  it('exits 0 on pass and 1 on fail (fetch replaced through a preload)', () => {
    for (const [plan, code, word] of [
      [{}, 0, 'pass'],
      [{ productionQuery: 200 }, 1, 'fail'],
      [{ control: 503 }, 2, 'inconclusive'],
    ] as const) {
      const { dir, file, out } = tempFiles(registry());
      const preload = path.join(dir, 'fake-fetch.mjs');
      fs.writeFileSync(
        preload,
        `const plan = ${JSON.stringify(plan)};
const S = ${JSON.stringify(STAGING_REF)}, P = ${JSON.stringify(PRODUCTION_REF)};
globalThis.fetch = async (url) => {
  const r = (s, b) => s === 'throw' ? Promise.reject(new TypeError('fetch failed')) : new Response(b, { status: s });
  if (url === 'https://api.supabase.com/v1/projects/' + S + '/database/query') return r(plan.control ?? 201, '[]');
  if (url === 'https://api.supabase.com/v1/projects') return r(200, JSON.stringify([{ id: S, ref: S }]));
  if (url === 'https://api.supabase.com/v1/projects/' + P + '/database/query') return r(plan.productionQuery ?? 403, '{}');
  return r(401, '{}');
};
`,
      );
      const result = spawnSync(process.execPath, ['--import', pathToFileURL(preload).href, MODULE, '--env', 'staging', '--out', out, '--registry', file], {
        cwd: ROOT,
        encoding: 'utf8',
      });
      expect(result.status, word).toBe(code);
      expect(result.stdout).toContain(`isolation test staging: ${word}`);
      expect(JSON.parse(fs.readFileSync(out, 'utf8')).result).toBe(word);
    }
  });
});
