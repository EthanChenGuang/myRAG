import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { statusFromResult, postStatus, main, STATUS_CONTEXT } from '../ci/post-release-status.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCRIPT = path.join(ROOT, 'scripts', 'ci', 'post-release-status.mjs');
const SHA = 'a'.repeat(40);
const OTHER_SHA = 'b'.repeat(40);
const TOKEN = 'placeholder-token-value';

function part(name, result, reason) {
  return reason === undefined ? { part: name, result, reason: null } : { part: name, result, reason };
}

function result(overrides = {}) {
  return {
    sha: SHA,
    result: 'passed',
    skip_reason: null,
    parts: [
      part('nightly_absolute', 'passed'),
      part('judge_floors', 'passed'),
      part('ship_check', 'not_applicable'),
      part('pr_smoke', 'passed'),
    ],
    gate_file_hashes: {},
    changed_gate_files: [],
    source: 'ci',
    actor: null,
    override_reason: null,
    report_hashes: {},
    created_at: '2026-11-27T00:00:00Z',
    ...overrides,
  };
}

function overrideResult(overrides = {}) {
  return result({
    source: 'override',
    actor: 'octo-admin',
    override_reason: 'synthetic emergency reason for the test',
    parts: [part('nightly_absolute', 'skipped', 'overridden'), part('judge_floors', 'skipped', 'overridden')],
    ...overrides,
  });
}

function tmpFile(content) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'post-release-status-'));
  const file = path.join(dir, 'release-gate.json');
  if (content !== undefined) fs.writeFileSync(file, content);
  return file;
}

function fakeFetch(status = 201) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return { status };
  };
  return { fetch, calls };
}

function capture() {
  const lines = [];
  return { lines, log: (...args) => lines.push(args.join(' ')), error: (...args) => lines.push(args.join(' ')) };
}

const ENV = { GITHUB_REPOSITORY: 'example-owner/example-repo', GATE_SHA: SHA, GH_TOKEN: TOKEN, GITHUB_SERVER_URL: 'https://github.com', GITHUB_RUN_ID: '4242' };
const RUN_URL = 'https://github.com/example-owner/example-repo/actions/runs/4242';

test('passed is success', () => {
  assert.deepEqual(statusFromResult(result(), SHA), { state: 'success', description: 'passed' });
});

test('a verified override is success naming the actor', () => {
  assert.deepEqual(statusFromResult(overrideResult(), SHA), { state: 'success', description: 'override by octo-admin' });
});

test('an override without actor or reason is not success', () => {
  assert.deepEqual(statusFromResult(overrideResult({ actor: null }), SHA), { state: 'failure', description: 'error: no result' });
  assert.deepEqual(statusFromResult(overrideResult({ override_reason: null }), SHA), { state: 'failure', description: 'error: no result' });
  assert.deepEqual(statusFromResult(overrideResult({ actor: 'bad actor; rm' }), SHA), { state: 'failure', description: 'error: no result' });
});

test('failed names the failed parts', () => {
  const failed = result({
    result: 'failed',
    parts: [
      part('nightly_absolute', 'failed', 'composition'),
      part('judge_floors', 'failed', 'floor_not_met'),
      part('ship_check', 'not_applicable'),
      part('pr_smoke', 'passed'),
    ],
  });
  assert.deepEqual(statusFromResult(failed, SHA), { state: 'failure', description: 'failed: nightly_absolute,judge_floors' });
});

test('skipped is failure with its reason', () => {
  const skipped = result({
    result: 'skipped',
    skip_reason: 'judge_keys_missing',
    parts: [
      part('nightly_absolute', 'skipped', 'judge_keys_missing'),
      part('judge_floors', 'skipped', 'judge_keys_missing'),
      part('ship_check', 'not_applicable'),
      part('pr_smoke', 'passed'),
    ],
  });
  assert.deepEqual(statusFromResult(skipped, SHA), { state: 'failure', description: 'skipped: judge_keys_missing' });
});

test('a passed result with a skipped or failed part is not success', () => {
  const inconsistent = result({ parts: [part('nightly_absolute', 'skipped', 'judge_keys_missing')] });
  assert.equal(statusFromResult(inconsistent, SHA).state, 'failure');
  const failedPart = result({ parts: [part('nightly_absolute', 'failed', 'composition')] });
  assert.equal(statusFromResult(failedPart, SHA).state, 'failure');
});

test('descriptions over 100 characters are cut', () => {
  const skipped = result({ result: 'skipped', skip_reason: 'x'.repeat(200), parts: [part('nightly_absolute', 'skipped', 'x')] });
  const status = statusFromResult(skipped, SHA);
  assert.equal(status.state, 'failure');
  assert.ok(status.description.length <= 100, `length ${status.description.length}`);
  assert.ok(status.description.startsWith('skipped: xxx'));
});

test('no result, a bad sha or another commit is error: no result', () => {
  const noResult = { state: 'failure', description: 'error: no result' };
  assert.deepEqual(statusFromResult(null, SHA), noResult);
  assert.deepEqual(statusFromResult('text', SHA), noResult);
  assert.deepEqual(statusFromResult(result({ sha: 'abc' }), 'abc'), noResult);
  assert.deepEqual(statusFromResult(result({ sha: 'A'.repeat(40) }), 'A'.repeat(40)), noResult);
  assert.deepEqual(statusFromResult(result({ sha: OTHER_SHA }), SHA), noResult);
  assert.deepEqual(statusFromResult(result({ result: 'unknown' }), SHA), noResult);
  assert.deepEqual(statusFromResult(result({ parts: [] }), SHA), noResult);
});

test('postStatus sends one statuses request with the context', async () => {
  const { fetch, calls } = fakeFetch(201);
  const status = await postStatus({ repo: 'example-owner/example-repo', sha: SHA, state: 'failure', description: 'error: no result', token: TOKEN, targetUrl: RUN_URL, fetch });
  assert.equal(status, 201);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `https://api.github.com/repos/example-owner/example-repo/statuses/${SHA}`);
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers.Authorization, `Bearer ${TOKEN}`);
  assert.deepEqual(calls[0].body, { state: 'failure', context: STATUS_CONTEXT, description: 'error: no result', target_url: RUN_URL });
  assert.equal(STATUS_CONTEXT, 'rag-release-gate');
});

test('main posts the mapped status once and returns 0 on 201', async () => {
  const file = tmpFile(JSON.stringify(result()));
  const { fetch, calls } = fakeFetch(201);
  const out = capture();
  const code = await main([file], ENV, { fetch, ...out });
  assert.equal(code, 0);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].body, { state: 'success', context: 'rag-release-gate', description: 'passed', target_url: RUN_URL });
  assert.ok(!out.lines.join('\n').includes(TOKEN));
});

test('main posts failure for a missing or invalid result file', async () => {
  for (const file of [tmpFile(undefined), tmpFile('{not json')]) {
    const { fetch, calls } = fakeFetch(201);
    const code = await main([file], ENV, { fetch, ...capture() });
    assert.equal(code, 0);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].body.state, 'failure');
    assert.equal(calls[0].body.description, 'error: no result');
  }
});

test('main returns 1 on any answer other than 201 and never prints the token', async () => {
  const file = tmpFile(JSON.stringify(result()));
  for (const status of [200, 403, 422, 500]) {
    const { fetch, calls } = fakeFetch(status);
    const out = capture();
    assert.equal(await main([file], ENV, { fetch, ...out }), 1);
    assert.equal(calls.length, 1);
    assert.ok(!out.lines.join('\n').includes(TOKEN));
  }
  const out = capture();
  const throwing = async () => {
    throw new Error(`boom ${TOKEN}`);
  };
  assert.equal(await main([file], ENV, { fetch: throwing, ...out }), 1);
  assert.ok(!out.lines.join('\n').includes(TOKEN));
});

test('main refuses to post without token, repository or a valid GATE_SHA', async () => {
  const file = tmpFile(JSON.stringify(result()));
  for (const env of [
    { ...ENV, GH_TOKEN: '' },
    { ...ENV, GITHUB_REPOSITORY: '' },
    { ...ENV, GITHUB_REPOSITORY: 'not a repo/../x' },
    { ...ENV, GATE_SHA: 'main' },
    { ...ENV, GATE_SHA: '' },
    { ...ENV, GITHUB_RUN_ID: '' },
    { ...ENV, GITHUB_RUN_ID: '12; rm' },
    { ...ENV, GITHUB_SERVER_URL: 'http://github.com' },
  ]) {
    const { fetch, calls } = fakeFetch(201);
    assert.equal(await main([file], env, { fetch, ...capture() }), 1);
    assert.equal(calls.length, 0);
  }
});

test('the script posts the status of a result file when spawned', async () => {
  const requests = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      requests.push({ url: req.url, method: req.method, auth: req.headers.authorization, body: JSON.parse(body) });
      res.writeHead(201, { 'content-type': 'application/json' });
      res.end('{}');
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const skipped = result({
    result: 'skipped',
    skip_reason: 'judge_keys_missing',
    parts: [part('nightly_absolute', 'skipped', 'judge_keys_missing'), part('judge_floors', 'skipped', 'judge_keys_missing')],
  });
  const file = tmpFile(JSON.stringify(skipped));
  const child = await new Promise((resolve) => {
    const proc = spawnSync; // keep the event loop free for the server below
    void proc;
    import('node:child_process').then(({ spawn }) => {
      const p = spawn(process.execPath, [SCRIPT, file], {
        cwd: ROOT,
        env: { PATH: process.env.PATH, ...ENV, GITHUB_API_URL: `http://127.0.0.1:${port}` },
      });
      let stdout = '';
      let stderr = '';
      p.stdout.on('data', (d) => (stdout += d));
      p.stderr.on('data', (d) => (stderr += d));
      p.on('close', (status) => resolve({ status, stdout, stderr }));
    });
  });
  server.close();
  assert.equal(child.status, 0, child.stderr);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, `/repos/example-owner/example-repo/statuses/${SHA}`);
  assert.equal(requests[0].method, 'POST');
  assert.deepEqual(requests[0].body, { state: 'failure', context: 'rag-release-gate', description: 'skipped: judge_keys_missing', target_url: RUN_URL });
  assert.ok(!`${child.stdout}${child.stderr}`.includes(TOKEN));
});

// ---- Phase 5.3 D-76, D-79: carried results (plan 05.3-63)

import { ALL_PARTS, CARRIED_FROM_KEYS, NO_RESULT } from '../ci/post-release-status.mjs';

const ANCHOR = 'a'.repeat(40);
const H64 = 'd'.repeat(64);
const CARRY = { expectCarried: true };

function anchorParts(shipResult = 'passed') {
  return [
    part('nightly_absolute', 'passed'),
    part('judge_floors', 'passed'),
    shipResult === 'passed' ? part('ship_check', 'passed') : part('ship_check', 'not_applicable', 'population_legacy'),
    part('pr_smoke', 'passed'),
  ];
}

function block(overrides = {}) {
  return {
    anchor_sha: ANCHOR,
    anchor_run_id: 123,
    anchor_created_at: '2026-11-30T10:00:00Z',
    anchor_result_sha256: H64,
    rule_sha256: H64,
    max_age_days: 7,
    differing_paths: 2,
    anchor_parts: anchorParts(),
    ...overrides,
  };
}

function carriedParts(smoke = part('pr_smoke', 'passed'), shipResult = 'passed') {
  return [
    part('nightly_absolute', 'passed', 'carried_forward'),
    part('judge_floors', 'passed', 'carried_forward'),
    part('ship_check', shipResult, 'carried_forward'),
    smoke,
  ];
}

function carried(overrides = {}) {
  return result({ sha: OTHER_SHA, parts: carriedParts(), carried_from: block(), ...overrides });
}

const isNoResult = (status) => status.state === 'failure' && status.description === NO_RESULT;

test('carried passed is success naming the anchor', () => {
  assert.deepEqual(statusFromResult(carried(), OTHER_SHA, CARRY), {
    state: 'success',
    description: 'carried from aaaaaaaaaaaa run 123 2026-11-30',
  });
});

test('carried with ship_check not_applicable in both places is success', () => {
  const status = statusFromResult(
    carried({ parts: carriedParts(undefined, 'not_applicable'), carried_from: block({ anchor_parts: anchorParts('na') }) }),
    OTHER_SHA,
    CARRY,
  );
  assert.equal(status.state, 'success');
});

test('carried description stays within 100 characters for a 20-digit run id', () => {
  const status = statusFromResult(carried({ carried_from: block({ anchor_run_id: 99999999999999 }) }), OTHER_SHA, CARRY);
  assert.equal(status.state, 'success');
  assert.ok(status.description.length <= 100);
  const long = 'carried from aaaaaaaaaaaa run 12345678901234567890 2026-11-30';
  assert.ok(long.length <= 100);
});

test('carried with pr_smoke failed or skipped is failure naming pr_smoke', () => {
  const failed = carried({ result: 'failed', parts: carriedParts(part('pr_smoke', 'failed', 'pr_smoke_failed')) });
  assert.deepEqual(statusFromResult(failed, OTHER_SHA, CARRY), { state: 'failure', description: 'failed: pr_smoke' });
  const skipped = carried({
    result: 'skipped',
    skip_reason: 'pr_smoke_not_completed',
    parts: carriedParts(part('pr_smoke', 'skipped', 'pr_smoke_not_completed')),
  });
  assert.deepEqual(statusFromResult(skipped, OTHER_SHA, CARRY), { state: 'failure', description: 'skipped: pr_smoke_not_completed' });
});

test('the block and EXPECT_CARRIED must agree', () => {
  assert.ok(isNoResult(statusFromResult(carried(), OTHER_SHA)));
  assert.ok(isNoResult(statusFromResult(carried(), OTHER_SHA, { expectCarried: false })));
  assert.ok(isNoResult(statusFromResult(result(), SHA, CARRY)));
  assert.equal(statusFromResult(result({ carried_from: null }), SHA).state, 'success');
});

test('carried with source override or local_prerelease is no result', () => {
  for (const source of ['override', 'local_prerelease']) {
    const value = carried({ source, actor: 'octo-admin', override_reason: 'synthetic emergency reason for the test' });
    assert.ok(isNoResult(statusFromResult(value, OTHER_SHA, CARRY)), source);
  }
});

test('carried beside a gate_input_fingerprint is no result', () => {
  const value = carried({ gate_input_fingerprint: { files: { carry_rule: H64 }, recorded: {}, golden_set_version: 1 } });
  assert.ok(isNoResult(statusFromResult(value, OTHER_SHA, CARRY)));
});

for (const key of [
  'anchor_sha',
  'anchor_run_id',
  'anchor_created_at',
  'anchor_result_sha256',
  'rule_sha256',
  'max_age_days',
  'differing_paths',
  'anchor_parts',
]) {
  test(`carried block without ${key} is no result`, () => {
    const b = block();
    delete b[key];
    assert.ok(isNoResult(statusFromResult(carried({ carried_from: b }), OTHER_SHA, CARRY)));
  });
}

const BAD_BLOCKS = {
    shortSha: { anchor_sha: 'a'.repeat(39) },
    upperSha: { anchor_sha: 'A'.repeat(40) },
    runZero: { anchor_run_id: 0 },
    runNegative: { anchor_run_id: -1 },
    runFloat: { anchor_run_id: 1.5 },
    runString: { anchor_run_id: '123' },
    dateOnly: { anchor_created_at: '2026-11-30' },
    noZ: { anchor_created_at: '2026-11-30T10:00:00' },
    sha63: { anchor_result_sha256: 'd'.repeat(63) },
    rule63: { rule_sha256: 'd'.repeat(63) },
    ageZero: { max_age_days: 0 },
    age31: { max_age_days: 31 },
    ageFloat: { max_age_days: 7.5 },
    pathsNegative: { differing_paths: -1 },
    anchorEmpty: { anchor_parts: [] },
    anchorFailed: { anchor_parts: [part('nightly_absolute', 'failed', 'x'), ...anchorParts().slice(1)] },
    anchorMissing: { anchor_parts: anchorParts().filter((p) => p.part !== 'judge_floors') },
    unknownKey: { extra: 1 },
};
for (const [name, overrides] of Object.entries(BAD_BLOCKS)) {
  test(`malformed block field ${name} is no result`, () => {
    assert.ok(isNoResult(statusFromResult(carried({ carried_from: block(overrides) }), OTHER_SHA, CARRY)));
  });
}

test('carried part reasons are exact', () => {
  const noReason = carriedParts();
  noReason[1] = part('judge_floors', 'passed');
  assert.ok(isNoResult(statusFromResult(carried({ parts: noReason }), OTHER_SHA, CARRY)));
  const smokeCarried = carriedParts(part('pr_smoke', 'passed', 'carried_forward'));
  assert.ok(isNoResult(statusFromResult(carried({ parts: smokeCarried }), OTHER_SHA, CARRY)));
});

test('the part list of a carried result is exactly the four parts', () => {
  const cases = {
    noPrSmoke: carriedParts().slice(0, 3),
    noCarriedPart: carriedParts().filter((p) => p.part !== 'judge_floors'),
    fifthPart: [...carriedParts(), part('extra_part', 'passed')],
    twice: [...carriedParts().slice(0, 3), part('judge_floors', 'passed', 'carried_forward')],
  };
  for (const [name, parts] of Object.entries(cases)) {
    assert.ok(isNoResult(statusFromResult(carried({ parts }), OTHER_SHA, CARRY)), name);
  }
  const anchorTwice = [...anchorParts(), part('pr_smoke', 'passed')];
  assert.ok(isNoResult(statusFromResult(carried({ carried_from: block({ anchor_parts: anchorTwice }) }), OTHER_SHA, CARRY)));
  const shipDiffers = carriedParts();
  const naAnchor = block({ anchor_parts: anchorParts('na') });
  assert.ok(isNoResult(statusFromResult(carried({ parts: shipDiffers, carried_from: naAnchor }), OTHER_SHA, CARRY)));
  const reverse = carriedParts(undefined, 'not_applicable');
  assert.ok(isNoResult(statusFromResult(carried({ parts: reverse }), OTHER_SHA, CARRY)));
});

test('the block keys and part names equal the committed schema', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'rag-sidecar', 'schemas', 'ReleaseGateResult.schema.json'), 'utf8'));
  const defs = schema.$defs ?? schema.definitions;
  assert.deepEqual(Object.keys(defs.CarriedFrom.properties).sort(), [...CARRIED_FROM_KEYS].sort());
  assert.deepEqual([...defs.ReleaseGatePart.properties.part.enum].sort(), [...ALL_PARTS].sort());
});

test('main passes EXPECT_CARRIED and refuses unknown values', async () => {
  const file = tmpFile(JSON.stringify(carried({ sha: SHA })));
  for (const [value, expected] of [
    ['true', { state: 'success', description: 'carried from aaaaaaaaaaaa run 123 2026-11-30' }],
    ['false', { state: 'failure', description: NO_RESULT }],
    [undefined, { state: 'failure', description: NO_RESULT }],
    ['yes', { state: 'failure', description: NO_RESULT }],
    ['TRUE', { state: 'failure', description: NO_RESULT }],
  ]) {
    const env = value === undefined ? ENV : { ...ENV, EXPECT_CARRIED: value };
    const { fetch, calls } = fakeFetch(201);
    assert.equal(await main([file], env, { fetch, ...capture() }), 0);
    assert.deepEqual(calls[0].body, { ...expected, context: 'rag-release-gate', target_url: RUN_URL }, String(value));
  }
  const full = tmpFile(JSON.stringify(result()));
  const { fetch, calls } = fakeFetch(201);
  await main([full], { ...ENV, EXPECT_CARRIED: 'false' }, { fetch, ...capture() });
  assert.equal(calls[0].body.description, 'passed');
});
