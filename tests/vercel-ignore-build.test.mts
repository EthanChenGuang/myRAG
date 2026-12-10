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

const PROJECTS: Record<string, string> = {
  prj_3cwM4FgAY5E2iqf7EBicZ9vXTecQ: 'prod-site-release',
  prj_IT8cHCr5fWy1BpxF0eHUlaUFAxL1: 'medical-site-release',
  prj_AZnsLF0LGy83cIqWAv7lqfLVvsgw: 'legal-site-release',
  prj_RGcXefUT6cybdAjoeWvzSAsJZys2: 'finance-site-release',
};
const RELEASES = Object.values(PROJECTS);
const OTHER_BRANCHES = ['main', 'exec/some-plan', 'plan/x', 'ci/x', 'fix/x', 'ops/x', 'quick/x', 'prod-site-release-old'];

test('each known project builds only its own release branch and owner-test previews', () => {
  for (const [id, own] of Object.entries(PROJECTS)) {
    for (const envName of ['production', 'preview']) {
      assert.equal(run({ VERCEL_PROJECT_ID: id, VERCEL_ENV: envName, VERCEL_GIT_COMMIT_REF: own }), BUILD, `${id} ${own}`);
    }
    for (const other of RELEASES.filter((b) => b !== own)) {
      assert.equal(run({ VERCEL_PROJECT_ID: id, VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: other }), SKIP, `${id} ${other}`);
      assert.equal(run({ VERCEL_PROJECT_ID: id, VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: other }), SKIP, `${id} ${other}`);
    }
    for (const other of OTHER_BRANCHES) {
      assert.equal(run({ VERCEL_PROJECT_ID: id, VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: other }), SKIP, `${id} ${other}`);
    }
    assert.equal(run({ VERCEL_PROJECT_ID: id, VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'owner-test/med-features' }), BUILD);
    assert.equal(run({ VERCEL_PROJECT_ID: id, VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'owner-test/x' }), SKIP);
    assert.equal(run({ VERCEL_PROJECT_ID: id, VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'exec/owner-test/x' }), SKIP);
  }
});

test('an unidentified project builds any site release branch and owner-test previews, nothing else', () => {
  for (const id of [undefined, '', 'prj_unknown']) {
    const base: Record<string, string> = id === undefined ? {} : { VERCEL_PROJECT_ID: id };
    for (const branch of RELEASES) {
      assert.equal(run({ ...base, VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: branch }), BUILD, `${id} ${branch}`);
    }
    assert.equal(run({ ...base, VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'owner-test/topic' }), BUILD);
    for (const other of OTHER_BRANCHES) {
      assert.equal(run({ ...base, VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: other }), SKIP, `${id} ${other}`);
      assert.equal(run({ ...base, VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: other }), SKIP, `${id} ${other}`);
    }
  }
});

test('no git ref (CLI or API deploy) builds', () => {
  assert.equal(run({}), BUILD);
  assert.equal(run({ VERCEL_PROJECT_ID: 'prj_IT8cHCr5fWy1BpxF0eHUlaUFAxL1', VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: '' }), BUILD);
  assert.equal(run({ SITE_RELEASE_BRANCH: 'alpha-site-release', VERCEL_ENV: 'preview' }), BUILD);
});

test('SITE_RELEASE_BRANCH overrides the project id map', () => {
  const env = { VERCEL_PROJECT_ID: 'prj_3cwM4FgAY5E2iqf7EBicZ9vXTecQ', SITE_RELEASE_BRANCH: 'alpha-site-release', VERCEL_ENV: 'production' };
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'alpha-site-release' }), BUILD);
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'prod-site-release' }), SKIP);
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
});

test('production builds never come from another branch, whatever the preview rules say', () => {
  const env = {
    SITE_RELEASE_BRANCH: 'alpha-site-release',
    VERCEL_ENV: 'production',
    SITE_PREVIEW_ALLOW: '1',
    SITE_PREVIEW_BRANCHES: '*',
  };
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'main' }), SKIP);
  assert.equal(run({ ...env, VERCEL_GIT_COMMIT_REF: 'owner-test/x' }), SKIP);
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
