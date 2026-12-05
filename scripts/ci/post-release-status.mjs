import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const STATUS_CONTEXT = 'rag-release-gate';
export const NO_RESULT = 'error: no result';
export const EXIT_OK = 0;
export const EXIT_FAILED = 1;
export const ALL_PARTS = Object.freeze(['nightly_absolute', 'judge_floors', 'ship_check', 'pr_smoke']);
export const CARRIED_PARTS = Object.freeze(['nightly_absolute', 'judge_floors', 'ship_check']);
export const CARRIED_FORWARD = 'carried_forward';
export const CARRIED_FROM_KEYS = Object.freeze([
  'anchor_sha',
  'anchor_run_id',
  'anchor_created_at',
  'anchor_result_sha256',
  'rule_sha256',
  'max_age_days',
  'differing_paths',
  'anchor_parts',
]);

const DESCRIPTION_MAX = 100;
const SHA_RE = /^[0-9a-f]{40}$/;
const LOGIN_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})(\[bot\])?$/;
const REPO_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
const CODE_RE = /^[a-z0-9_]+$/;
const OUTCOMES = new Set(['passed', 'failed', 'skipped']);
const PART_RESULTS = new Set(['passed', 'failed', 'skipped', 'not_applicable']);
const DEFAULT_API = 'https://api.github.com';
const DEFAULT_SERVER = 'https://github.com';
const RUN_ID_RE = /^[1-9][0-9]{0,19}$/;
const SERVER_RE = /^https:\/\/[A-Za-z0-9.-]+(:\d+)?$/;
const UTC_SECOND_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const SHA256_RE = /^[a-f0-9]{64}$/;
const CARRY_MAX_AGE_LIMIT = 30;

/** T-05.3-391: the URL of this workflow run, which promote-production.mjs resolves to check where a bot status came from. */
export function runUrl(env) {
  const server = String(env.GITHUB_SERVER_URL || DEFAULT_SERVER).replace(/\/+$/, '');
  const repo = String(env.GITHUB_REPOSITORY ?? '');
  const runId = String(env.GITHUB_RUN_ID ?? '');
  if (!SERVER_RE.test(server) || !REPO_RE.test(repo) || repo.includes('..') || !RUN_ID_RE.test(runId)) return null;
  return `${server}/${repo}/actions/runs/${runId}`;
}

function clip(text) {
  return text.length <= DESCRIPTION_MAX ? text : `${text.slice(0, DESCRIPTION_MAX - 3)}...`;
}

function noResult() {
  return { state: 'failure', description: NO_RESULT };
}

function validParts(parts) {
  return (
    Array.isArray(parts) &&
    parts.length > 0 &&
    parts.every((p) => p && typeof p === 'object' && typeof p.part === 'string' && CODE_RE.test(p.part) && PART_RESULTS.has(p.result))
  );
}

function namesOnceEach(parts, names) {
  const seen = parts.map((p) => p.part);
  return seen.length === names.length && new Set(seen).size === seen.length && names.every((n) => seen.includes(n));
}

// D-79: a carried result's block and part list; anything else is not a carried result.
function validCarriedFrom(block, result) {
  if (!block || typeof block !== 'object' || Array.isArray(block)) return false;
  const keys = Object.keys(block);
  if (keys.length !== CARRIED_FROM_KEYS.length || !CARRIED_FROM_KEYS.every((k) => keys.includes(k))) return false;
  if (typeof block.anchor_sha !== 'string' || !SHA_RE.test(block.anchor_sha)) return false;
  if (!Number.isSafeInteger(block.anchor_run_id) || block.anchor_run_id < 1) return false;
  if (typeof block.anchor_created_at !== 'string' || !UTC_SECOND_RE.test(block.anchor_created_at)) return false;
  if (typeof block.anchor_result_sha256 !== 'string' || !SHA256_RE.test(block.anchor_result_sha256)) return false;
  if (typeof block.rule_sha256 !== 'string' || !SHA256_RE.test(block.rule_sha256)) return false;
  if (!Number.isInteger(block.max_age_days) || block.max_age_days < 1 || block.max_age_days > CARRY_MAX_AGE_LIMIT) return false;
  if (!Number.isInteger(block.differing_paths) || block.differing_paths < 0) return false;
  const anchor = block.anchor_parts;
  if (!validParts(anchor)) return false;
  const anchorNames = anchor.map((p) => p.part);
  if (new Set(anchorNames).size !== anchorNames.length) return false;
  if (!CARRIED_PARTS.every((n) => anchorNames.includes(n))) return false;
  if (!anchor.every((p) => p.result === 'passed' || (p.result === 'not_applicable' && p.part === 'ship_check'))) return false;
  if (!namesOnceEach(result.parts, ALL_PARTS)) return false;
  for (const part of result.parts) {
    const carriedPart = CARRIED_PARTS.includes(part.part);
    if (carriedPart !== (part.reason === CARRIED_FORWARD)) return false;
    if (carriedPart && anchor.find((a) => a.part === part.part).result !== part.result) return false;
  }
  return true;
}

/**
 * Maps a ReleaseGateResult to the rag-release-gate commit status (D-33, D-36). Only a passed run whose parts all
 * passed (ship_check may be not_applicable) or a complete admin override is success; everything else, including a
 * missing, unreadable or foreign result, is failure.
 */
export function statusFromResult(result, expectedSha, { expectCarried = false } = {}) {
  if (!result || typeof result !== 'object' || Array.isArray(result)) return noResult();
  if (typeof expectedSha !== 'string' || !SHA_RE.test(expectedSha)) return noResult();
  if (typeof result.sha !== 'string' || result.sha !== expectedSha) return noResult();
  if (!OUTCOMES.has(result.result) || !validParts(result.parts)) return noResult();

  const carried = Object.prototype.hasOwnProperty.call(result, 'carried_from') && result.carried_from !== null;
  if (carried !== (expectCarried === true)) return noResult();
  if (carried) {
    if (result.source !== 'ci') return noResult();
    if (Object.prototype.hasOwnProperty.call(result, 'gate_input_fingerprint') && result.gate_input_fingerprint !== null) return noResult();
    if (!validCarriedFrom(result.carried_from, result)) return noResult();
    if (result.result === 'passed') {
      const clean = result.parts.every((p) => p.result === 'passed' || (p.result === 'not_applicable' && p.part === 'ship_check'));
      if (!clean) return noResult();
      const block = result.carried_from;
      return {
        state: 'success',
        description: clip(`carried from ${block.anchor_sha.slice(0, 12)} run ${block.anchor_run_id} ${block.anchor_created_at.slice(0, 10)}`),
      };
    }
  }

  if (result.source === 'override') {
    const verified =
      result.result === 'passed' &&
      typeof result.actor === 'string' &&
      LOGIN_RE.test(result.actor) &&
      typeof result.override_reason === 'string' &&
      result.override_reason.trim().length >= 10;
    return verified ? { state: 'success', description: clip(`override by ${result.actor}`) } : noResult();
  }
  if (result.source !== 'ci' && result.source !== 'local_prerelease') return noResult();

  if (result.result === 'passed') {
    const clean = result.parts.every((p) => p.result === 'passed' || (p.result === 'not_applicable' && p.part === 'ship_check'));
    return clean ? { state: 'success', description: 'passed' } : noResult();
  }
  if (result.result === 'skipped') {
    if (typeof result.skip_reason !== 'string' || !CODE_RE.test(result.skip_reason)) return noResult();
    return { state: 'failure', description: clip(`skipped: ${result.skip_reason}`) };
  }
  const failed = result.parts.filter((p) => p.result === 'failed').map((p) => p.part);
  return { state: 'failure', description: clip(`failed: ${failed.join(',') || 'unknown'}`) };
}

/** Posts one commit status; returns the HTTP status code. The token goes only into the Authorization header. */
export async function postStatus({ repo, sha, state, description, token, targetUrl, fetch: fetchImpl = globalThis.fetch, api = DEFAULT_API }) {
  const url = `${String(api).replace(/\/+$/, '')}/repos/${repo}/statuses/${sha}`;
  const response = await fetchImpl(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ state, context: STATUS_CONTEXT, description, target_url: targetUrl }),
  });
  return response.status;
}

function readResult(file, readFile) {
  if (!file) return null;
  try {
    return JSON.parse(readFile(file));
  } catch {
    return null;
  }
}

export async function main(argv = process.argv.slice(2), env = process.env, deps = {}) {
  const log = deps.log ?? console.log;
  const error = deps.error ?? console.error;
  const readFile = deps.readFile ?? ((file) => fs.readFileSync(file, 'utf8'));
  const repo = String(env.GITHUB_REPOSITORY ?? '');
  const sha = String(env.GATE_SHA ?? '');
  const token = String(env.GH_TOKEN ?? '').trim();
  if (!REPO_RE.test(repo) || repo.includes('..')) {
    error('[Release Gate] GITHUB_REPOSITORY must be owner/name; no status posted');
    return EXIT_FAILED;
  }
  if (!SHA_RE.test(sha)) {
    error('[Release Gate] GATE_SHA must be a 40-character lowercase sha; no status posted');
    return EXIT_FAILED;
  }
  if (!token) {
    error('[Release Gate] GH_TOKEN is not set; no status posted');
    return EXIT_FAILED;
  }
  const targetUrl = runUrl(env);
  if (targetUrl === null) {
    error('[Release Gate] GITHUB_SERVER_URL and GITHUB_RUN_ID must name this workflow run; no status posted');
    return EXIT_FAILED;
  }
  const expect = env.EXPECT_CARRIED;
  const expectKnown = expect === undefined || expect === '' || expect === 'true' || expect === 'false';
  const { state, description } = expectKnown
    ? statusFromResult(readResult(argv[0], readFile), sha, { expectCarried: expect === 'true' })
    : noResult();
  let status;
  try {
    status = await postStatus({ repo, sha, state, description, token, targetUrl, fetch: deps.fetch, api: env.GITHUB_API_URL || DEFAULT_API });
  } catch (exc) {
    error(`[Release Gate] status post failed: ${exc && exc.name ? exc.name : 'Error'}`);
    return EXIT_FAILED;
  }
  if (status !== 201) {
    error(`[Release Gate] status post answered HTTP ${status}`);
    return EXIT_FAILED;
  }
  log(`[Release Gate] ${sha.slice(0, 12)} ${STATUS_CONTEXT}: ${state} (${description})`);
  return EXIT_OK;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main();
}
