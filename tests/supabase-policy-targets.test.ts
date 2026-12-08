import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '..');
const SUPABASE_DIR = path.join(REPO_ROOT, 'supabase');
const SETUP_FILES = ['supabase/single-tenant-setup.sql', 'supabase/multi-tenant-setup.sql'];

const SCHEMA_NAMES = new Set([
  'auth',
  'cron',
  'extensions',
  'graphql',
  'graphql_public',
  'net',
  'pgsodium',
  'public',
  'realtime',
  'storage',
  'supabase_functions',
  'vault',
]);

const IDENT = String.raw`(?:"(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_$]*)`;
const POLICY_TARGET = new RegExp(
  String.raw`\b(CREATE|DROP|ALTER)\s+POLICY\s+(?:IF\s+EXISTS\s+)?${IDENT}\s+ON\s+(${IDENT}(?:\s*\.\s*${IDENT})?)`,
  'gi',
);

interface PolicyStatement {
  line: number;
  verb: string;
  target: string;
}

function sqlFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sqlFiles(full);
    return entry.name.endsWith('.sql') ? [path.relative(REPO_ROOT, full)] : [];
  });
}

function withoutComments(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ' '))
    .replace(/--[^\n]*/g, '');
}

function unquote(identifier: string): string {
  const trimmed = identifier.trim();
  return trimmed.startsWith('"') ? trimmed.slice(1, -1).replace(/""/g, '"') : trimmed.toLowerCase();
}

function policyStatements(relative: string): PolicyStatement[] {
  const sql = withoutComments(fs.readFileSync(path.join(REPO_ROOT, relative), 'utf8'));
  return [...sql.matchAll(POLICY_TARGET)].map((match) => ({
    line: sql.slice(0, match.index).split('\n').length,
    verb: match[1].toUpperCase(),
    target: match[2].replace(/\s+/g, ''),
  }));
}

function bareSchemaTargets(relative: string): string[] {
  return policyStatements(relative)
    .filter(({ target }) => !target.includes('.') && SCHEMA_NAMES.has(unquote(target)))
    .map(({ line, verb, target }) => `${relative}:${line} ${verb} POLICY ... ON ${target}`);
}

describe('Supabase policy statements name a table, never a bare schema', () => {
  test('the scan finds the storage.objects policies of the single-tenant setup', () => {
    const storageObjects = policyStatements('supabase/single-tenant-setup.sql').filter(
      ({ target }) => target.toLowerCase() === 'storage.objects',
    );
    expect(storageObjects.length).toBeGreaterThan(0);
    expect(storageObjects.filter(({ verb }) => verb === 'DROP').length).toBeGreaterThan(0);
  });

  test.each(SETUP_FILES)('%s has no POLICY statement on a bare schema name', (relative) => {
    expect(policyStatements(relative).length).toBeGreaterThan(0);
    expect(bareSchemaTargets(relative)).toEqual([]);
  });

  test('no migration, optional or patch file has a POLICY statement on a bare schema name', () => {
    const others = sqlFiles(SUPABASE_DIR).filter((relative) => !SETUP_FILES.includes(relative));
    expect(others.length).toBeGreaterThan(0);
    expect(others.flatMap(bareSchemaTargets)).toEqual([]);
  });
});
