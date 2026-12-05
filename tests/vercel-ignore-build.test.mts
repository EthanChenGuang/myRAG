import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = 'deploy/vercel-ignore-build.sh';

const BASE_ENV = { PATH: process.env.PATH ?? '/usr/bin:/bin' };

function run(env: Record<string, string>): number {
  const result = spawnSync('bash', [SCRIPT], { cwd: ROOT, env: { ...BASE_ENV, ...env } as unknown as NodeJS.ProcessEnv, encoding: 'utf8' });
  assert.equal(result.error, undefined);
  return result.status ?? -1;
}

const BUILD = 1;
const SKIP = 0;

test('without a release branch every build runs, as before', () => {
  assert.equal(run({ VERCEL_GIT_COMMIT_REF: 'main', VERCEL_ENV: 'production' }), BUILD);
  assert.equal(run({ VERCEL_GIT_COMMIT_REF: 'exec/some-plan', VERCEL_ENV: 'preview' }), BUILD);
  assert.equal(run({ SITE_RELEASE_BRANCH: '', VERCEL_GIT_COMMIT_REF: 'x', VERCEL_ENV: 'preview' }), BUILD);
  assert.equal(run({}), BUILD);
});

test('the release branch builds for production and preview', () => {
  const env = { SITE_RELEASE_BRANCH: 'alpha-site-release', VERCEL_GIT_COMMIT_REF: 'alpha-site-release' };
  assert.equal(run({ ...env, VERCEL_ENV: 'production' }), BUILD);
  assert.equal(run({ ...env, VERCEL_ENV: 'preview' }), BUILD);
});

test('other branches are skipped once a release branch is set', () => {
  const env = { SITE_RELEASE_BRANCH: 'alpha-site-release', VERCEL_ENV: 'preview' };
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'main' }), SKIP);
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'exec/some-plan' }), SKIP);
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'beta-site-release' }), SKIP);
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'alpha-site-release-old' }), SKIP);
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: '' }), SKIP);
});

test('production builds never come from another branch, whatever the preview rules say', () => {
  const env = {
    SITE_RELEASE_BRANCH: 'alpha-site-release',
    VERCEL_ENV: 'production',
    SITE_PREVIEW_ALLOW: '1',
    SITE_PREVIEW_BRANCHES: '*',
  };
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'main' }), SKIP);
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: '' }), SKIP);
});

test('SITE_PREVIEW_ALLOW=1 allows a preview build of any branch', () => {
  const env = { SITE_RELEASE_BRANCH: 'alpha-site-release', VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'exec/x' };
  assert.equal(run({ ...env, SITE_PREVIEW_ALLOW: '1' }), BUILD);
  assert.equal(run({ ...env, SITE_PREVIEW_ALLOW: 'true' }), SKIP);
  assert.equal(run({ ...env, SITE_PREVIEW_ALLOW: '0' }), SKIP);
});

test('SITE_PREVIEW_BRANCHES globs allow matching preview builds only', () => {
  const env = {
    SITE_RELEASE_BRANCH: 'alpha-site-release',
    VERCEL_ENV: 'preview',
    SITE_PREVIEW_BRANCHES: 'owner-test/*, review-*',
  };
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'owner-test/topic-one' }), BUILD);
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'review-2' }), BUILD);
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'exec/owner-test/x' }), SKIP);
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'main' }), SKIP);
});

test('globs are not expanded against files in the working directory', () => {
  const env = { SITE_RELEASE_BRANCH: 'alpha-site-release', VERCEL_ENV: 'preview', SITE_PREVIEW_BRANCHES: 'v*' };
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'vercel.json' }), BUILD);
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'main' }), SKIP);
});

test('vercel.json runs the script and .vercelignore does not drop it', () => {
  const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  assert.equal(config.ignoreCommand, `bash ${SCRIPT}`);
  const ignored = fs
    .readFileSync(path.join(ROOT, '.vercelignore'), 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  for (const line of ignored) {
    const prefix = line.replace(/\*.*$/, '').replace(/\/$/, '');
    assert.ok(
      !(prefix && (SCRIPT === prefix || SCRIPT.startsWith(`${prefix}/`))),
      `.vercelignore entry ${line} drops ${SCRIPT}`,
    );
  }
  assert.ok(!ignored.some((line) => line.startsWith('*') && SCRIPT.endsWith(line.slice(1))));
});
