// Command line of release-gate carry-forward (Phase 5.3 D-70, D-76, D-77, D-79; plan 05.3-65). Every read of the
// environment, the network, the file system and every program call lives here; the decision is release-carry.mjs.
import { execFileSync } from 'node:child_process';
import nodeFs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CarryError, PR_SMOKE_CHECK, REASONS, RELEASE_GATE_PATH, RESULT_ARTIFACT, RESULT_MAX_BYTES, buildCarriedResult, decide, decisionRecord, gitClient, prSmokeFromResponse, prSmokeSkipped, renderSummary, reportOnlyWarnings } from './release-carry.mjs';
import { GATE_WORKFLOW_PATH } from './promote-production.mjs';

export const EXIT_OK = 0;
export const EXIT_USAGE = 2;
export const DECISION_FILE = 'decision.json';
export const RESULT_FILE = 'release-gate.json';
export const DEADLINE_MS = 5 * 60 * 1000;
export const REQUEST_TIMEOUT_MS = 20_000;
export const DOWNLOAD_TIMEOUT_MS = 120_000;
const DEFAULT_API = 'https://api.github.com';
const DEFAULT_SERVER = 'https://github.com';
const SHA_RE = /^[0-9a-f]{40}$/;
const REPO_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
const RUN_ID_RE = /^[1-9][0-9]{0,19}$/;
const HTTPS_RE = /^https:\/\/[A-Za-z0-9.-]+(:\d+)?$/;

/** Read-only GitHub REST client: GET only, one timeout per request, no body in any error. */
export function githubClient(fetchImpl, api, token, repo, { timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  const base = String(api || DEFAULT_API).replace(/\/+$/, '');
  const request = async (pathAndQuery) => {
    const response = await fetchImpl(`${base}${pathAndQuery}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    let body;
    try {
      body = await response.json();
    } catch {
      body = undefined;
    }
    return { status: response.status, body };
  };
  const get = async (pathAndQuery) => {
    const { status, body } = await request(pathAndQuery);
    if (status !== 200) throw new CarryError('github_http');
    if (body === undefined) throw new CarryError('github_body');
    return body;
  };
  let branch = null;
  const defaultBranch = async () => {
    if (branch === null) {
      const body = await get(`/repos/${repo}`);
      if (typeof body?.default_branch !== 'string' || body.default_branch === '') throw new CarryError('github_body');
      branch = body.default_branch;
    }
    return branch;
  };
  const workflow = encodeURIComponent(path.posix.basename(GATE_WORKFLOW_PATH));
  const runPath = (id) => {
    if (!RUN_ID_RE.test(String(id))) throw new CarryError('bad_run_id');
    return `/repos/${repo}/actions/runs/${id}`;
  };
  const shaPath = (sha) => {
    if (!SHA_RE.test(String(sha))) throw new CarryError('bad_sha');
    return `/repos/${repo}/commits/${sha}`;
  };
  return {
    defaultBranch,
    async listWorkflowRuns(page) {
      const b = encodeURIComponent(await defaultBranch());
      return get(`/repos/${repo}/actions/workflows/${workflow}/runs?branch=${b}&per_page=100&page=${Number(page)}`);
    },
    run: async (id) => get(runPath(id)),
    async jobs(id) {
      const body = await get(`${runPath(id)}/jobs?per_page=100`);
      if (!Array.isArray(body?.jobs)) throw new CarryError('github_body');
      return body.jobs;
    },
    async artifacts(id) {
      const body = await get(`${runPath(id)}/artifacts?per_page=100`);
      if (!Array.isArray(body?.artifacts)) throw new CarryError('github_body');
      return body.artifacts;
    },
    async statuses(sha) {
      const body = await get(`${shaPath(sha)}/statuses?per_page=100`);
      if (!Array.isArray(body)) throw new CarryError('github_body');
      return body;
    },
    checkRuns: async (sha) => request(`${shaPath(sha)}/check-runs?check_name=${encodeURIComponent(PR_SMOKE_CHECK)}&per_page=100`),
  };
}

/** Downloads the result artifact of one run with gh and accepts only a regular release-gate.json of at most 1 MiB. */
export function anchorResultReader(execFile, fs, repo, { timeoutMs = DOWNLOAD_TIMEOUT_MS, tmpdir = os.tmpdir() } = {}) {
  return async (runId) => {
    if (!RUN_ID_RE.test(String(runId))) throw new CarryError('bad_run_id');
    const dir = fs.mkdtempSync(path.join(tmpdir, 'release-carry-'));
    try {
      execFile('gh', ['run', 'download', String(runId), '-R', repo, '-n', RESULT_ARTIFACT, '-D', dir], {
        timeout: timeoutMs,
        stdio: ['ignore', 'ignore', 'ignore'],
      });
      const file = path.join(dir, RESULT_FILE);
      const stat = fs.lstatSync(file);
      if (!stat.isFile() || stat.size > RESULT_MAX_BYTES) throw new CarryError('bad_artifact');
      return { bytes: fs.readFileSync(file) };
    } catch (exc) {
      if (exc instanceof CarryError) throw exc;
      throw new CarryError('download_failed');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };
}

function withDeadline(promise, ms) {
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), Math.max(0, ms));
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function errorDecision() {
  return {
    decision: 'full',
    reason: REASONS.decision_error,
    maxAgeDays: null,
    anchor: null,
    differingPaths: null,
    affectingPaths: [],
    ruleSha256: null,
    candidate: null,
  };
}

function stableJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

async function runDecide(argv, env, deps) {
  const fs = deps.fs ?? nodeFs;
  const log = deps.log ?? console.log;
  const error = deps.error ?? console.error;
  const now = deps.now ?? (() => Date.now());
  const outIndex = argv.indexOf('--out');
  const out = outIndex >= 0 ? argv[outIndex + 1] : undefined;
  if (!out) {
    error('[Release Gate] usage: release-carry-cli.mjs decide --out <dir>');
    return EXIT_USAGE;
  }
  fs.mkdirSync(out, { recursive: true });
  fs.rmSync(path.join(out, RESULT_FILE), { force: true });

  const sha = String(env.GATE_SHA ?? '');
  const repo = String(env.GITHUB_REPOSITORY ?? '');
  const runId = String(env.GITHUB_RUN_ID ?? '');
  const serverUrl = String(env.GITHUB_SERVER_URL || DEFAULT_SERVER).replace(/\/+$/, '');
  const fullRunText = String(env.FULL_RUN ?? '');
  const start = now();
  const short = SHA_RE.test(sha) ? sha.slice(0, 12) : 'unknown';

  let decision = errorDecision();
  let carriedResult = null;
  let prSmoke = null;
  try {
    const inputsOk =
      SHA_RE.test(sha) &&
      REPO_RE.test(repo) &&
      !repo.includes('..') &&
      RUN_ID_RE.test(runId) &&
      HTTPS_RE.test(serverUrl) &&
      ['true', 'false', ''].includes(fullRunText);
    if (inputsOk) {
      const token = String(env.GH_TOKEN ?? '').trim();
      const github =
        deps.github ?? githubClient(deps.fetch ?? globalThis.fetch, env.GITHUB_API_URL || DEFAULT_API, token, repo, { timeoutMs: deps.timeoutMs });
      const git = deps.git ?? gitClient(deps.execFile ?? execFileSync);
      const readAnchorResult = deps.readAnchorResult ?? anchorResultReader(deps.execFile ?? execFileSync, fs, repo);
      const deadline = start + (deps.deadlineMs ?? DEADLINE_MS);
      const input = { targetSha: sha, repo, serverUrl, currentRunId: runId, fullRun: fullRunText === 'true' };
      const decided = await withDeadline(decide(input, { github, git, readAnchorResult, now, deadline }), deadline - now());
      decision = decided ?? errorDecision();
      if (decision.decision === 'carried') {
        const config = JSON.parse(git.blob(sha, RELEASE_GATE_PATH).toString('utf8'));
        if (!token) prSmoke = prSmokeSkipped();
        else {
          try {
            const answer = await withDeadline(github.checkRuns(sha), deadline - now());
            prSmoke = answer ? prSmokeFromResponse(answer.status, answer.body) : prSmokeSkipped();
          } catch {
            prSmoke = prSmokeSkipped();
          }
        }
        carriedResult = buildCarriedResult({ targetSha: sha, decision, prSmoke, requiredParts: config.required_parts, nowMs: now() });
      }
    }
  } catch {
    decision = errorDecision();
    carriedResult = null;
    prSmoke = null;
  }

  if (carriedResult) fs.writeFileSync(path.join(out, RESULT_FILE), stableJson(carriedResult));
  fs.writeFileSync(path.join(out, DECISION_FILE), stableJson(decisionRecord(decision, { targetSha: SHA_RE.test(sha) ? sha : null, nowMs: now() })));
  if (env.GITHUB_STEP_SUMMARY) {
    try {
      fs.appendFileSync(env.GITHUB_STEP_SUMMARY, renderSummary(decision, { serverUrl, repo, targetSha: sha, prSmoke }));
    } catch {
      error('[Release Gate] the job summary could not be written');
    }
  }
  if (decision.decision === 'carried') {
    for (const line of reportOnlyWarnings(decision.anchor.parts)) log(line);
    log(`[Release Gate] ${short} decision: carried from run ${decision.anchor.runId}`);
  } else {
    log(`[Release Gate] ${short} decision: full (${decision.reason})`);
  }
  return EXIT_OK;
}

function readJson(fs, file) {
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.size > RESULT_MAX_BYTES) return null;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

// Publish last (research Pattern 2): carried only when the record and the carried result agree for this sha.
async function runPublish(argv, env, deps) {
  const fs = deps.fs ?? nodeFs;
  const error = deps.error ?? console.error;
  const dir = argv[1];
  if (!env.GITHUB_OUTPUT || !dir) {
    error('[Release Gate] publish needs GITHUB_OUTPUT and a directory');
    return EXIT_USAGE;
  }
  const sha = String(env.GATE_SHA ?? '');
  const record = readJson(fs, path.join(dir, DECISION_FILE));
  const result = readJson(fs, path.join(dir, RESULT_FILE));
  const carried =
    SHA_RE.test(sha) &&
    record?.decision === 'carried' &&
    record?.target_sha === sha &&
    result !== null &&
    typeof result === 'object' &&
    result.sha === sha &&
    result.carried_from !== null &&
    typeof result.carried_from === 'object' &&
    !Array.isArray(result.carried_from);
  fs.appendFileSync(env.GITHUB_OUTPUT, `decision=${carried ? 'carried' : 'full'}\n`);
  return EXIT_OK;
}

export async function main(argv = process.argv.slice(2), env = process.env, deps = {}) {
  const error = deps.error ?? console.error;
  if (argv[0] === 'decide') return runDecide(argv, env, deps);
  if (argv[0] === 'publish') return runPublish(argv, env, deps);
  error('[Release Gate] usage: release-carry-cli.mjs decide --out <dir> | publish <dir>');
  return EXIT_USAGE;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main();
}
