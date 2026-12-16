import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ENV-04: every operation on a Supabase project asserts its target first. Production is refused by reference, before any
// other check, so naming the production reference under another slug does not get through. The log holds words only.

export const REGISTRY_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'environments.json');
export const EXIT_OK = 0;
export const EXIT_REFUSED = 3;
export const EXIT_USAGE = 64;

const WORD = /^[a-z0-9_-]{1,40}$/;
const USAGE = 'usage: node scripts/ops/env-guard.mjs assert --env <slug> --ref <ref> --op <word> --log <file> [--registry <file>]';

export function loadRegistry(file = REGISTRY_PATH) {
  const registry = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!registry || !Array.isArray(registry.environments)) throw new Error(`${file}: expected { "environments": [...] }`);
  return registry;
}

export function productionRefs(registry) {
  return registry.environments.filter((e) => e.role === 'production' && e.supabase_ref).map((e) => e.supabase_ref);
}

export function assertTarget({ registry, env, ref }) {
  if (productionRefs(registry).includes(ref)) return { ok: false, reason: 'production_refused' };
  const entry = registry.environments.find((e) => e.slug === env);
  if (!entry) return { ok: false, reason: 'unknown_env' };
  if (entry.role === 'production') return { ok: false, reason: 'production_refused' };
  if (!entry.supabase_ref) return { ok: false, reason: 'ref_pending' };
  if (entry.supabase_ref !== ref) return { ok: false, reason: 'ref_mismatch' };
  return { ok: true, reason: null };
}

export function logLine({ env, ref, op, result, now = new Date() }) {
  const word = (value) => (typeof value === 'string' && WORD.test(value) ? value : '-');
  return `${now.toISOString()} ${word(env)} ${word(ref)} ${word(op)} ${result}\n`;
}

export function parseArgs(argv) {
  const [command, ...rest] = argv;
  const args = {};
  for (let i = 0; i < rest.length; i += 2) {
    const key = rest[i];
    const value = rest[i + 1];
    if (!['--env', '--ref', '--op', '--log', '--registry'].includes(key) || value === undefined) return { command, args, error: true };
    args[key.slice(2)] = value;
  }
  const error = command !== 'assert' || !args.env || !args.ref || !args.op || !args.log || ![args.env, args.ref, args.op].every((v) => WORD.test(v));
  return { command, args, error };
}

export function main(argv = process.argv.slice(2)) {
  const { args, error } = parseArgs(argv);
  if (error) {
    if (args.log) fs.appendFileSync(args.log, logLine({ ...args, result: 'refused:usage' }));
    console.error(USAGE);
    return EXIT_USAGE;
  }
  let registry;
  try {
    registry = loadRegistry(args.registry);
  } catch (err) {
    fs.appendFileSync(args.log, logLine({ ...args, result: 'refused:registry_unreadable' }));
    console.error(`env-guard: registry unreadable: ${err instanceof Error ? err.message : String(err)}`);
    return EXIT_USAGE;
  }
  const { ok, reason } = assertTarget({ registry, env: args.env, ref: args.ref });
  fs.appendFileSync(args.log, logLine({ ...args, result: ok ? 'ok' : `refused:${reason}` }));
  if (ok) {
    console.log(`env-guard ${args.env} ${args.ref} ${args.op}: ok`);
    return EXIT_OK;
  }
  console.error(`env-guard ${args.env} ${args.ref} ${args.op}: refused ${reason}`);
  return EXIT_REFUSED;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
