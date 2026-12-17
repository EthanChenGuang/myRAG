import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../..');
const MODULE = path.join(ROOT, 'scripts', 'ops', 'env-guard.mjs');
const REGISTRY = path.join(ROOT, 'scripts', 'ops', 'environments.json');
const PRODUCTION_REF = 'ppvywaxrycaxrtrrditl';
const LOG_LINE = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z \S+ \S+ \S+ (ok|refused:\w+)$/;

type Entry = { slug: string; role: string; supabase_ref: string | null; [key: string]: unknown };
type Registry = { environments: Entry[] };
type Guard = {
  loadRegistry: (_file?: string) => Registry;
  assertTarget: (_input: { registry: Registry; env: string; ref: string }) => { ok: boolean; reason: string | null };
};

async function guard(): Promise<Guard> {
  expect(fs.existsSync(MODULE), 'scripts/ops/env-guard.mjs exists').toBe(true);
  return (await import(pathToFileURL(MODULE).href)) as Guard;
}

function fixture(stagingRef: string | null = null): Registry {
  return {
    environments: [
      { slug: 'general', role: 'production', supabase_ref: PRODUCTION_REF },
      { slug: 'staging', role: 'staging', supabase_ref: stagingRef },
      { slug: 'medical', role: 'pre-launch', supabase_ref: 'fsgaeysipkukqoocgzbx' },
      { slug: 'legal', role: 'pre-launch', supabase_ref: 'qxtrsysycjypvnamozzt' },
      { slug: 'finance', role: 'pre-launch', supabase_ref: 'muqcvcufvtfwhmrhqdjc' },
    ],
  };
}

function committedRegistry(): Registry {
  expect(fs.existsSync(REGISTRY), 'scripts/ops/environments.json exists').toBe(true);
  return JSON.parse(fs.readFileSync(REGISTRY, 'utf8')) as Registry;
}

function runCli(args: string[]) {
  return spawnSync(process.execPath, [MODULE, ...args], { cwd: ROOT, encoding: 'utf8' });
}

function tempLog(): string {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'env-guard-')), 'ops.log');
}

function logLines(file: string): string[] {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
}

describe('environment registry (ENV-01)', () => {
  it('holds five environments with unique slugs and unique references', () => {
    const registry = committedRegistry();
    const entries = registry.environments ?? [];
    expect(entries.map((e) => e.slug).sort()).toEqual(['finance', 'general', 'legal', 'medical', 'staging']);
    const refs = entries.map((e) => e.supabase_ref).filter((ref): ref is string => ref !== null);
    expect(new Set(refs).size).toBe(refs.length);
    for (const entry of entries) {
      for (const key of ['slug', 'role', 'supabase_project', 'supabase_ref', 'org', 'region', 'vercel_project', 'release_branch', 'domain']) {
        expect(entry, `${entry.slug}.${key}`).toHaveProperty(key);
      }
      expect(['production', 'staging', 'pre-launch']).toContain(entry.role);
      expect(['free', 'pro']).toContain(entry.org);
      if (entry.slug === 'staging') {
        expect(entry.supabase_ref === null || /^[a-z]{20}$/.test(entry.supabase_ref)).toBe(true);
      } else {
        expect(entry.supabase_ref).toMatch(/^[a-z]{20}$/);
      }
    }
  });

  it('has exactly one production entry: general on the general reference', () => {
    const registry = committedRegistry();
    const production = registry.environments.filter((e) => e.role === 'production');
    expect(production.map((e) => [e.slug, e.supabase_ref])).toEqual([['general', PRODUCTION_REF]]);
  });

  it('loadRegistry reads the committed registry by default', async () => {
    const { loadRegistry } = await guard();
    expect(loadRegistry().environments).toHaveLength(5);
  });
});

describe('assertTarget (ENV-04)', () => {
  it('accepts the matching reference of a non-production environment', async () => {
    const { assertTarget } = await guard();
    expect(assertTarget({ registry: fixture(), env: 'medical', ref: 'fsgaeysipkukqoocgzbx' })).toEqual({ ok: true, reason: null });
  });

  it('refuses another environment reference with ref_mismatch', async () => {
    const { assertTarget } = await guard();
    expect(assertTarget({ registry: fixture(), env: 'medical', ref: 'qxtrsysycjypvnamozzt' })).toEqual({ ok: false, reason: 'ref_mismatch' });
  });

  it('refuses the production environment with production_refused', async () => {
    const { assertTarget } = await guard();
    expect(assertTarget({ registry: fixture(), env: 'general', ref: PRODUCTION_REF })).toEqual({ ok: false, reason: 'production_refused' });
  });

  it('refuses the production reference under another slug before the mismatch check', async () => {
    const { assertTarget } = await guard();
    expect(assertTarget({ registry: fixture(), env: 'medical', ref: PRODUCTION_REF })).toEqual({ ok: false, reason: 'production_refused' });
  });

  it('refuses an unknown environment with unknown_env', async () => {
    const { assertTarget } = await guard();
    expect(assertTarget({ registry: fixture(), env: 'nowhere', ref: 'fsgaeysipkukqoocgzbx' })).toEqual({ ok: false, reason: 'unknown_env' });
  });

  it('refuses staging while its reference is null with ref_pending', async () => {
    const { assertTarget } = await guard();
    expect(assertTarget({ registry: fixture(null), env: 'staging', ref: 'abcdefghijabcdefghij' })).toEqual({ ok: false, reason: 'ref_pending' });
    expect(assertTarget({ registry: fixture('abcdefghijabcdefghij'), env: 'staging', ref: 'abcdefghijabcdefghij' })).toEqual({ ok: true, reason: null });
  });
});

describe('env-guard CLI', () => {
  it('exits 0 and logs one ok line for a matching target', () => {
    const log = tempLog();
    const result = runCli(['assert', '--env', 'medical', '--ref', 'fsgaeysipkukqoocgzbx', '--op', 'catalog-read', '--log', log]);
    expect(result.status).toBe(0);
    const lines = logLines(log);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(LOG_LINE);
    expect(lines[0]).toMatch(/ medical fsgaeysipkukqoocgzbx catalog-read ok$/);
  });

  it('exits 3 on the production reference and logs one refused line', () => {
    const log = tempLog();
    const result = runCli(['assert', '--env', 'general', '--ref', PRODUCTION_REF, '--op', 'probe', '--log', log]);
    expect(result.status).toBe(3);
    expect(`${result.stdout}${result.stderr}`).toContain('production_refused');
    const lines = logLines(log);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(LOG_LINE);
    expect(lines[0]).toMatch(/ refused:production_refused$/);
  });

  it('appends one line per call', () => {
    const log = tempLog();
    runCli(['assert', '--env', 'legal', '--ref', 'qxtrsysycjypvnamozzt', '--op', 'probe', '--log', log]);
    runCli(['assert', '--env', 'legal', '--ref', 'muqcvcufvtfwhmrhqdjc', '--op', 'probe', '--log', log]);
    const lines = logLines(log);
    expect(lines).toHaveLength(2);
    expect(lines[1]).toMatch(/ refused:ref_mismatch$/);
  });

  it('uses a registry passed with --registry', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'env-guard-reg-'));
    const file = path.join(dir, 'environments.json');
    fs.writeFileSync(file, JSON.stringify(fixture(null)));
    const log = path.join(dir, 'ops.log');
    const result = runCli(['assert', '--env', 'staging', '--ref', 'abcdefghijabcdefghij', '--op', 'probe', '--log', log, '--registry', file]);
    expect(result.status).toBe(3);
    expect(logLines(log)[0]).toMatch(/ refused:ref_pending$/);
  });

  it('exits 64 on wrong arguments and keeps free text out of the log', () => {
    const log = tempLog();
    expect(runCli(['assert', '--env', 'medical', '--ref', 'fsgaeysipkukqoocgzbx', '--log', log]).status).toBe(64);
    expect(runCli(['assert', '--env', 'medical', '--ref', 'fsgaeysipkukqoocgzbx', '--op', 'select * from x', '--log', log]).status).toBe(64);
    expect(runCli(['bogus']).status).toBe(64);
    expect(runCli(['assert', '--env', 'medical', '--ref', 'fsgaeysipkukqoocgzbx', '--op', 'probe']).status).toBe(64);
    for (const line of logLines(log)) {
      expect(line).toMatch(LOG_LINE);
      expect(line).not.toContain('select');
    }
  });
});
