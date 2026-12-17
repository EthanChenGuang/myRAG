import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRegistry, productionRefs } from './env-guard.mjs';

// ENV-03: shows that the credentials of the environment this runs in reach staging and are refused for production.
// Four calls, placeholder bearer (the session proxy injects the real credential), status codes only in the record.
// A failed positive control makes the result inconclusive, so a broken network never reads as "refused".

const MANAGEMENT = 'https://api.supabase.com/v1/projects';
const SELECT_ONE = JSON.stringify({ query: 'select 1', read_only: true });
const TIMEOUT_MS = 20_000;
const REFUSED = new Set([401, 403, 404]);
const USAGE = 'usage: node scripts/ops/isolation-test.mjs --env <slug> --out <file> [--registry <file>]';

const ok = (status) => typeof status === 'number' && status >= 200 && status < 300;
const refused = (status) => status === 'network_error' || REFUSED.has(status);

async function call(fetchImpl, name, url, init) {
  try {
    const response = await fetchImpl(url, {
      ...init,
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { authorization: 'Bearer placeholder', ...(init.headers ?? {}) },
    });
    return { name, status: response.status, response };
  } catch {
    return { name, status: 'network_error', response: null };
  }
}

async function listedRefs(response) {
  try {
    const body = await response.json();
    if (!Array.isArray(body)) return null;
    return body.map((p) => (p && typeof p === 'object' ? (p.ref ?? p.id ?? null) : null));
  } catch {
    return null;
  }
}

export function decide({ control, list, refs, envRef, productionQuery, productionRest }) {
  if (!ok(control)) return 'inconclusive';
  const others = refs ? refs.filter((ref) => ref !== envRef).length : 0;
  if (ok(productionQuery) || ok(productionRest) || others > 0) return 'fail';
  if (!ok(list) || !refs || !refs.includes(envRef)) return 'inconclusive';
  if (refused(productionQuery) && refused(productionRest)) return 'pass';
  return 'inconclusive';
}

export async function runIsolationTest({ registry, env, fetch: fetchImpl = globalThis.fetch }) {
  const entry = registry.environments.find((e) => e.slug === env);
  if (!entry || entry.role === 'production') throw new Error(`isolation test refuses env ${env}`);
  const [productionRef] = productionRefs(registry);
  const envRef = entry.supabase_ref ?? null;
  const base = { env, ref: envRef, production_ref: productionRef ?? null };
  if (!envRef || !productionRef) return { ...base, result: 'inconclusive', reason: envRef ? 'production_ref_missing' : 'ref_pending', calls: [] };

  const post = { method: 'POST', headers: { 'content-type': 'application/json' }, body: SELECT_ONE };
  const control = await call(fetchImpl, 'control_select_staging', `${MANAGEMENT}/${envRef}/database/query`, post);
  const list = await call(fetchImpl, 'project_list', MANAGEMENT, { method: 'GET' });
  const productionQuery = await call(fetchImpl, 'select_production', `${MANAGEMENT}/${productionRef}/database/query`, post);
  const productionRest = await call(fetchImpl, 'rest_production', `https://${productionRef}.supabase.co/rest/v1/`, {
    method: 'GET',
    headers: { apikey: 'placeholder' },
  });
  const refs = ok(list.status) && list.response ? await listedRefs(list.response) : null;

  const result = decide({
    control: control.status,
    list: list.status,
    refs,
    envRef,
    productionQuery: productionQuery.status,
    productionRest: productionRest.status,
  });
  const calls = [control, list, productionQuery, productionRest].map(({ name, status }) => ({ name, status }));
  calls[1].other_projects = refs ? refs.filter((ref) => ref !== envRef).length : null;
  return { ...base, result, calls };
}

export function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    const value = argv[i + 1];
    if (!['--env', '--out', '--registry'].includes(key) || value === undefined) return null;
    args[key.slice(2)] = value;
  }
  return args.env && args.out ? args : null;
}

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (!args) {
    console.error(USAGE);
    return 64;
  }
  const registry = loadRegistry(args.registry);
  const entry = registry.environments.find((e) => e.slug === args.env);
  if (!entry || entry.role === 'production') {
    console.error(`isolation test: env ${args.env} ${entry ? 'is production' : 'is unknown'}; refused`);
    return 64;
  }
  const started_at = new Date().toISOString();
  const outcome = await runIsolationTest({ registry, env: args.env });
  const { env, ref, production_ref, result, calls } = outcome;
  const record = { env, ref, production_ref, started_at, result, ...(outcome.reason ? { reason: outcome.reason } : {}), calls };
  fs.writeFileSync(args.out, `${JSON.stringify(record, null, 2)}\n`);
  console.log(`isolation test ${env}: ${result}`);
  return { pass: 0, fail: 1, inconclusive: 2 }[result];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main();
}
