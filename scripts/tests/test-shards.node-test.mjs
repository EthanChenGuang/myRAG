import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findFilterOverlaps, parseShard, parseVitestLog, planShards } from '../ci/test-shards.mjs';

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../ci/test-shards.mjs');
const ROOT = path.resolve(path.dirname(SCRIPT), '../..');
const files = (n) => Array.from({ length: n }, (_, i) => `tests/x/f${String(i).padStart(2, '0')}.test.mts`);

test('every file lands in exactly one shard', () => {
  const all = files(23);
  const durations = Object.fromEntries(all.map((file, i) => [file, (i * 37) % 11]));
  const shards = planShards(all, 5, durations);
  const seen = shards.flatMap((shard) => shard.files);
  assert.equal(seen.length, all.length);
  assert.deepEqual([...seen].sort(), [...all].sort());
});

test('heavy files are spread instead of clustering by index', () => {
  const all = files(8);
  // Node's index split (i % 2) would put both 100 s files in shard 1.
  const durations = { [all[0]]: 100, [all[2]]: 100 };
  for (const file of all) durations[file] ??= 1;
  const [a, b] = planShards(all, 2, durations);
  assert.ok(Math.abs(a.seconds - b.seconds) <= 1, `${a.seconds} vs ${b.seconds}`);
  assert.ok(a.files.includes(all[0]) !== a.files.includes(all[2]));
});

test('each shard lists its longest file first', () => {
  const all = files(6);
  const durations = Object.fromEntries(all.map((file, i) => [file, i + 1]));
  for (const shard of planShards(all, 2, durations)) {
    const weights = shard.files.map((file) => durations[file]);
    assert.deepEqual(weights, [...weights].sort((a, b) => b - a));
  }
});

test('a file without a recorded duration weighs the median and is still run', () => {
  const all = files(4);
  const durations = { [all[0]]: 10, [all[1]]: 20, [all[2]]: 30 };
  const shards = planShards(all, 2, durations);
  assert.ok(shards.some((shard) => shard.files.includes(all[3])));
  assert.equal(shards.reduce((sum, shard) => sum + shard.seconds, 0), 80);
});

test('the plan is deterministic whatever the input order', () => {
  const all = files(12);
  const durations = Object.fromEntries(all.map((file) => [file, 5]));
  assert.deepEqual(planShards(all, 3, durations), planShards([...all].reverse(), 3, durations));
});

test('a shard that would run no file is refused', () => {
  assert.throws(() => planShards(files(2), 3, {}), /a shard would run no file/);
  assert.throws(() => planShards([], 1, {}), /no test files/);
});

test('shard specs are validated', () => {
  assert.deepEqual(parseShard('3/12'), { index: 3, total: 12 });
  for (const bad of ['0/3', '4/3', '3', 'a/b', '']) assert.throws(() => parseShard(bad));
});

test('the CLI prints one shard, and the union of all shards is the input', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'test-shards-'));
  try {
    const durationsFile = path.join(dir, 'd.json');
    const all = files(7);
    fs.writeFileSync(durationsFile, JSON.stringify({ seconds: Object.fromEntries(all.map((file, i) => [file, i + 1])) }));
    const union = [];
    for (let k = 1; k <= 3; k++) {
      const run = spawnSync(process.execPath, [SCRIPT, `--shard=${k}/3`, `--durations=${durationsFile}`, ...all], { encoding: 'utf8' });
      assert.equal(run.status, 0, run.stderr);
      union.push(...run.stdout.split('\n').filter(Boolean));
    }
    assert.deepEqual(union.sort(), [...all].sort());
    const empty = spawnSync(process.execPath, [SCRIPT, '--shard=1/9', `--durations=${durationsFile}`, ...all], { encoding: 'utf8' });
    assert.equal(empty.status, 1);
    assert.equal(empty.stdout, '');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the committed durations file holds a non-negative number per file', () => {
  const root = path.resolve(path.dirname(SCRIPT), '../..');
  const { seconds } = JSON.parse(fs.readFileSync(path.join(root, 'scripts/ci/test-durations.json'), 'utf8'));
  assert.ok(Object.keys(seconds).length > 0);
  for (const [file, value] of Object.entries(seconds)) assert.ok(typeof value === 'number' && value >= 0, file);
});

test('a per-file overhead weighs file count as well as recorded time', () => {
  const all = files(6);
  // One 10 s file and five 0 s files: without overhead one shard takes all the small ones.
  const durations = Object.fromEntries(all.map((file, i) => [file, i === 0 ? 10 : 0]));
  const [plain] = planShards(all, 2, durations).map((shard) => shard.files.length).sort();
  assert.equal(plain, 1);
  const shards = planShards(all, 2, durations, 4);
  assert.deepEqual(shards.map((shard) => shard.files.length).sort(), [2, 4]);
  assert.equal(shards.reduce((sum, shard) => sum + shard.seconds, 0), 10 + 6 * 4);
});

test('vitest filter overlaps are found case-insensitively', () => {
  assert.deepEqual(findFilterOverlaps(['tests/a.test.ts', 'tests/b.test.ts']), []);
  assert.deepEqual(findFilterOverlaps(['tests/A.test.ts', 'tests/x/tests/a.test.ts']), [['tests/A.test.ts', 'tests/x/tests/a.test.ts']]);
});

test('the CLI refuses a vitest file list with an overlap', () => {
  const run = spawnSync(process.execPath, [SCRIPT, '--shard=1/2', '--vitest', 'tests/a.test.ts', 'tests/x/tests/a.test.ts'], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.equal(run.stdout, '');
  assert.match(run.stderr, /vitest would select tests\/x\/tests\/a\.test\.ts/);
});

test('vitest reporter lines are read with colours, timestamps, skips and the largest value per file', () => {
  const log = [
    '2026-12-08T12:28:43.4380249Z  \u001b[32m✓\u001b[39m tests/rag/a.test.ts \u001b[2m(\u001b[22m\u001b[2m90 tests\u001b[22m\u001b[2m)\u001b[22m\u001b[33m 765\u001b[2mms\u001b[22m\u001b[39m',
    '2026-12-08T12:28:44.0000000Z    ✓ backfill inventory (10)',
    ' ✓ tests/b.test.ts (3 tests | 1 skipped) 12.5s',
    ' ↓ tests/c.test.ts (4 tests | 4 skipped)',
    ' ✓ tests/rag/a.test.ts (90 tests) 2100ms',
  ].join('\n');
  assert.deepEqual(parseVitestLog(log), { 'tests/rag/a.test.ts': 2.1, 'tests/b.test.ts': 12.5, 'tests/c.test.ts': 0 });
});

function vitestFiles() {
  const config = fs.readFileSync(path.join(ROOT, 'vitest.config.ts'), 'utf8');
  assert.match(config, /include: \['tests\/\*\*\/\*\.test\.ts'\]/, 'ts-vitest globs tests/**/*.test.ts; keep it equal to vitest.config.ts include');
  return fs.globSync('tests/**/*.test.ts', { cwd: ROOT }).map((file) => file.split(path.sep).join('/'));
}

// vitest's filterTestFiles: a test file runs when its relative path contains a filter, compared in lower case.
const vitestSelects = (filters, file) => filters.some((filter) => file.toLowerCase().includes(filter.toLowerCase()));

test('the ts-vitest shards run every vitest file in exactly one shard', () => {
  const all = vitestFiles();
  assert.ok(all.length > 100, `found only ${all.length} vitest files`);
  assert.deepEqual(findFilterOverlaps(all), []);
  const durationsFile = path.join(ROOT, 'scripts/ci/vitest-durations.json');
  const shards = [];
  for (let k = 1; k <= 3; k++) {
    const run = spawnSync(process.execPath, [SCRIPT, `--shard=${k}/3`, '--vitest', '--file-overhead=0.5', `--durations=${durationsFile}`, ...all], { encoding: 'utf8', cwd: ROOT });
    assert.equal(run.status, 0, run.stderr);
    shards.push(run.stdout.split('\n').filter(Boolean));
  }
  for (const file of all) {
    const owners = shards.filter((filters) => vitestSelects(filters, file)).length;
    assert.equal(owners, 1, `${file} is selected by ${owners} shards`);
  }
  assert.equal(shards.flat().length, all.length);
});

test('the committed vitest durations file holds a non-negative number per existing file', () => {
  const { seconds } = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/ci/vitest-durations.json'), 'utf8'));
  assert.ok(Object.keys(seconds).length > 100);
  for (const [file, value] of Object.entries(seconds)) {
    assert.ok(typeof value === 'number' && value >= 0, file);
    assert.match(file, /^tests\/.+\.test\.ts$/, file);
  }
});
