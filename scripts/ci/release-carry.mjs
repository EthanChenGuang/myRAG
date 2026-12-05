// Release-gate carry-forward (Phase 5.3 D-70 to D-82). Pure functions plus a git client with an injected
// execFile. This module prints nothing and reads no file from the working tree: callers pass bytes read from
// git objects.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { GATE_WORKFLOW_PATH, STATUS_CONTEXT, acceptedStatus, runProblem } from './promote-production.mjs';

export { GATE_WORKFLOW_PATH, STATUS_CONTEXT };

export const RULE_PATH = 'eval/config/release-carry-forward.json';
export const CARRY_MAX_AGE_LIMIT = 30;

const SEGMENT = '[A-Za-z0-9._-]+';
export const CARRY_TOP_LEVEL = '^\\*\\.[A-Za-z0-9]+$';
export const CARRY_PREFIX = `^${SEGMENT}(?:/${SEGMENT})*/\\*\\*$`;
export const CARRY_FILE = `^${SEGMENT}(?:/${SEGMENT})*$`;
const TOP_LEVEL_RE = new RegExp(CARRY_TOP_LEVEL);
const PREFIX_RE = new RegExp(CARRY_PREFIX);
const FILE_RE = new RegExp(CARRY_FILE);
const REASON_RE = /^[A-Za-z0-9 ,.;:()'/_-]{10,200}$/;
const CODE_RE = /^[a-z0-9_]+$/;
const SHA_RE = /^[0-9a-f]{40}$/;
const REQUIRED_RECORDED = Object.freeze(['judge_running', 'effective_config']);

export const BUILT_IN_GUARD = Object.freeze([
  'eval/**',
  'rag-sidecar/**',
  'config/**',
  'src/**',
  'scripts/**',
  '.github/**',
  RULE_PATH,
  'rag-sidecar/src/rag_sidecar/contracts/release_gate.py',
  'scripts/ci/release-carry.mjs',
  'scripts/ci/release-carry-cli.mjs',
  'scripts/ci/post-release-status.mjs',
  'scripts/ci/promote-production.mjs',
  '.github/workflows/rag-release-gate.yml',
  'eval/src/rag_eval/release_gate.py',
  'eval/src/rag_eval/nightly_run.py',
  'eval/src/rag_eval/release_fingerprint.py',
]);

export class CarryError extends Error {
  constructor(code) {
    super(code);
    this.name = 'CarryError';
    this.code = code;
  }
}

function segmentsOk(value) {
  return value.split('/').every((segment) => segment !== '.' && segment !== '..');
}

function inGrammar(pattern) {
  if (typeof pattern !== 'string' || pattern.length === 0 || pattern.length > 200) return false;
  if (!(TOP_LEVEL_RE.test(pattern) || PREFIX_RE.test(pattern) || FILE_RE.test(pattern))) return false;
  return segmentsOk(pattern);
}

function isFilePath(value) {
  return typeof value === 'string' && value.length <= 200 && FILE_RE.test(value) && segmentsOk(value);
}

// The one matcher: a top-level `*.ext`, a directory prefix `dir/**`, or an exact file; byte for byte.
export function matches(pattern, path) {
  if (typeof path !== 'string' || !inGrammar(pattern)) return false;
  if (TOP_LEVEL_RE.test(pattern)) {
    const ext = pattern.slice(1);
    return !path.includes('/') && path.length > ext.length && path.endsWith(ext);
  }
  if (pattern.endsWith('/**')) {
    const prefix = pattern.slice(0, -2);
    return path.length > prefix.length && path.startsWith(prefix);
  }
  return path === pattern;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function onlyKeys(value, allowed) {
  return isPlainObject(value) && Object.keys(value).every((key) => allowed.includes(key));
}

function pathRules(list) {
  if (!Array.isArray(list)) return null;
  const patterns = [];
  for (const entry of list) {
    if (!onlyKeys(entry, ['pattern', 'reason'])) return null;
    if (!inGrammar(entry.pattern)) return null;
    if (typeof entry.reason !== 'string' || !REASON_RE.test(entry.reason)) return null;
    patterns.push(entry.pattern);
  }
  if (new Set(patterns).size !== patterns.length) return null;
  return patterns;
}

const RULE_KEYS = [
  'schema_version',
  'max_age_days',
  'non_affecting',
  'always_affecting',
  'fingerprint_files',
  'fingerprint_recorded',
  'provenance',
];

// Mirrors ReleaseCarryForwardConfig (rag-sidecar contracts/release_gate.py). Never throws; null means unusable,
// which the decision reads as carry-forward off.
export function parseRule(bytes) {
  let data;
  try {
    data = JSON.parse(Buffer.isBuffer(bytes) ? bytes.toString('utf8') : String(bytes));
  } catch {
    return null;
  }
  if (!onlyKeys(data, RULE_KEYS)) return null;
  if (!RULE_KEYS.every((key) => key in data)) return null;
  if (data.schema_version !== 1) return null;
  const n = data.max_age_days;
  if (n !== null && !(Number.isInteger(n) && n >= 1 && n <= CARRY_MAX_AGE_LIMIT)) return null;
  if (!onlyKeys(data.provenance, ['source'])) return null;
  const source = data.provenance.source;
  if (source !== 'defaults' && source !== 'owner_decision') return null;
  if ((n === null) !== (source === 'defaults')) return null;
  const non = pathRules(data.non_affecting);
  const always = pathRules(data.always_affecting);
  if (!non || !always || always.length === 0) return null;
  if (non.some((pattern) => always.includes(pattern))) return null;
  if (!always.includes(RULE_PATH)) return null;
  if (!Array.isArray(data.fingerprint_files) || data.fingerprint_files.length === 0) return null;
  const names = [];
  for (const entry of data.fingerprint_files) {
    if (!onlyKeys(entry, ['name', 'path'])) return null;
    if (typeof entry.name !== 'string' || !CODE_RE.test(entry.name)) return null;
    if (!isFilePath(entry.path)) return null;
    names.push(entry.name);
  }
  if (new Set(names).size !== names.length) return null;
  if (!data.fingerprint_files.some((e) => e.name === 'carry_rule' && e.path === RULE_PATH)) return null;
  const recorded = data.fingerprint_recorded;
  if (!Array.isArray(recorded) || !recorded.every((name) => typeof name === 'string' && CODE_RE.test(name))) return null;
  if (new Set(recorded).size !== recorded.length) return null;
  if (!REQUIRED_RECORDED.every((name) => recorded.includes(name))) return null;
  return data;
}

export function isAffecting(path, rule) {
  if (BUILT_IN_GUARD.some((pattern) => matches(pattern, path))) return true;
  const always = (rule && rule.always_affecting) || [];
  if (always.some((entry) => matches(entry.pattern, path))) return true;
  const non = (rule && rule.non_affecting) || [];
  return !non.some((entry) => matches(entry.pattern, path));
}

function checkSha(sha) {
  if (typeof sha !== 'string' || !SHA_RE.test(sha)) throw new CarryError('bad_sha');
}

function checkPath(path) {
  if (!isFilePath(path)) throw new CarryError('bad_path');
}

const GIT_OPTIONS = { maxBuffer: 64 * 1024 * 1024, timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] };

export function gitClient(execFile = execFileSync) {
  // Returns stdout as a Buffer, or { status } when the exit status is one of `allowed`.
  const run = (args, allowed = []) => {
    try {
      const out = execFile('git', args, GIT_OPTIONS);
      return Buffer.isBuffer(out) ? out : Buffer.from(out ?? '');
    } catch (exc) {
      const status = exc && typeof exc.status === 'number' ? exc.status : null;
      if (status !== null && allowed.includes(status) && !exc.signal) return { status };
      throw new CarryError('git_failed');
    }
  };
  const text = (args) => run(args).toString('utf8').trim();
  return {
    blob(sha, path) {
      checkSha(sha);
      checkPath(path);
      return run(['cat-file', 'blob', '--end-of-options', `${sha}:${path}`]);
    },
    blobId(sha, path) {
      checkSha(sha);
      checkPath(path);
      return text(['rev-parse', '--verify', '--end-of-options', `${sha}:${path}`]);
    },
    treeId(sha) {
      checkSha(sha);
      return text(['rev-parse', '--verify', '--end-of-options', `${sha}^{tree}`]);
    },
    exists(sha, path) {
      checkSha(sha);
      checkPath(path);
      return !run(['cat-file', '-e', '--end-of-options', `${sha}:${path}`], [1, 128]).status;
    },
    hasCommit(sha) {
      checkSha(sha);
      return !run(['cat-file', '-e', '--end-of-options', `${sha}^{commit}`], [1, 128]).status;
    },
    isAncestor(a, b) {
      checkSha(a);
      checkSha(b);
      return !run(['merge-base', '--is-ancestor', '--end-of-options', a, b], [1]).status;
    },
    distance(a, b) {
      checkSha(a);
      checkSha(b);
      const count = Number(text(['rev-list', '--count', '--end-of-options', `${a}..${b}`]));
      if (!Number.isInteger(count) || count < 0) throw new CarryError('git_failed');
      return count;
    },
    isShallow() {
      const value = text(['rev-parse', '--is-shallow-repository']);
      if (value !== 'true' && value !== 'false') throw new CarryError('git_failed');
      return value === 'true';
    },
    diffNames(a, b) {
      checkSha(a);
      checkSha(b);
      const out = run(['diff-tree', '-r', '--no-renames', '--name-status', '-z', '--end-of-options', `${a}^{commit}`, `${b}^{commit}`]);
      const fields = out.toString('utf8').split('\0');
      if (fields.at(-1) === '') fields.pop();
      if (fields.length % 2 !== 0) throw new CarryError('git_failed');
      const entries = [];
      for (let i = 0; i < fields.length; i += 2) {
        const status = fields[i];
        if (!/^[ACDMTUX]$/.test(status)) throw new CarryError('git_failed');
        entries.push({ status, path: fields[i + 1] });
      }
      return entries;
    },
    specialEntries(sha) {
      checkSha(sha);
      const out = run(['ls-tree', '-r', '-z', '--end-of-options', `${sha}^{tree}`]).toString('utf8');
      const entries = [];
      for (const record of out.split('\0')) {
        if (record === '') continue;
        const tab = record.indexOf('\t');
        if (tab < 0) throw new CarryError('git_failed');
        const mode = record.slice(0, record.indexOf(' '));
        if (mode === '120000' || mode === '160000') entries.push({ mode, path: record.slice(tab + 1) });
      }
      return entries;
    },
  };
}

// The tree difference between the anchor and the target commit, with the guards of research Q6.
export function treeDifference(git, anchor, target) {
  checkSha(anchor);
  checkSha(target);
  if (git.isShallow()) throw new CarryError('shallow');
  if (!git.isAncestor(anchor, target)) throw new CarryError('not_ancestor');
  const entries = git.diffNames(anchor, target);
  const sameTree = git.treeId(anchor) === git.treeId(target);
  if (sameTree !== (entries.length === 0)) throw new CarryError('tree_mismatch');
  return entries;
}

export function classify(entries, rule, specialEntries = []) {
  const affecting = new Set();
  for (const entry of entries) {
    if (isAffecting(entry.path, rule)) affecting.add(entry.path);
  }
  for (const entry of specialEntries) {
    if (isAffecting(entry.path, rule)) affecting.add(entry.path);
  }
  return { total: entries.length, affecting: [...affecting].sort() };
}

// ---- The decision (Phase 5.3 D-70, D-71, D-73 to D-75; plan 05.3-64)

export const REASONS = Object.freeze({
  carry_forward_off: 'carry_forward_off',
  forced_full_run: 'forced_full_run',
  no_anchor: 'no_anchor',
  anchor_not_passed: 'anchor_not_passed',
  anchor_too_old: 'anchor_too_old',
  affecting_paths: 'affecting_paths',
  rule_changed: 'rule_changed',
  fingerprint_mismatch: 'fingerprint_mismatch',
  population_real: 'population_real',
  unknown_part: 'unknown_part',
  decision_error: 'decision_error',
});
export const RESULT_ARTIFACT = 'rag-release-gate';
export const PAGE_CAP = 10;
export const KNOWN_PARTS = Object.freeze(['nightly_absolute', 'judge_floors', 'ship_check', 'pr_smoke']);
export const RESULT_KEYS = Object.freeze([
  'actor',
  'carried_from',
  'changed_gate_files',
  'created_at',
  'gate_file_hashes',
  'gate_input_fingerprint',
  'override_reason',
  'parts',
  'report_hashes',
  'result',
  'sha',
  'skip_reason',
  'source',
]);
export const POPULATION_PATH = 'eval/config/gate-population.json';
export const RELEASE_GATE_PATH = 'eval/config/release-gate.json';
export const ARTIFACT_MAX_BYTES = 20 * 1024 * 1024;
export const RESULT_MAX_BYTES = 1024 * 1024;
export const CLOCK_SLACK_SECONDS = 120;
const DAY_SECONDS = 86400;
const TITLE_RE = /^rag-release-gate ([0-9a-f]{40})$/;
const STRICT_TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const GITHUB_TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/;
const REPO_FORM_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
const SHA256_HEX_RE = /^[a-f0-9]{64}$/;

export function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function parseTime(value, strict = false) {
  if (typeof value !== 'string' || !(strict ? STRICT_TIME_RE : GITHUB_TIME_RE).test(value)) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export function runSha(run) {
  const match = TITLE_RE.exec(String(run?.display_title ?? ''));
  return match ? match[1] : null;
}

// Every run of the gate workflow on the default branch, unfiltered; a short or malformed listing throws.
export async function listGateRuns(github) {
  const runs = [];
  let total = null;
  for (let page = 1; page <= PAGE_CAP; page += 1) {
    const body = await github.listWorkflowRuns(page);
    if (!isPlainObject(body) || !Array.isArray(body.workflow_runs) || !Number.isInteger(body.total_count)) {
      throw new CarryError('listing_incomplete');
    }
    total = body.total_count;
    runs.push(...body.workflow_runs);
    if (runs.length >= total) return runs.slice(0, total);
    if (body.workflow_runs.length === 0) break;
  }
  throw new CarryError('listing_incomplete');
}

// Runs of the target and its ancestors, nearest first, then newest, then highest id; the current run is left out.
export function orderCandidates(runs, git, targetSha, currentRunId) {
  const distances = new Map();
  const distanceOf = (sha) => {
    if (distances.has(sha)) return distances.get(sha);
    let distance = null;
    if (sha === targetSha) distance = 0;
    else if (git.hasCommit(sha) && git.isAncestor(sha, targetSha)) distance = git.distance(sha, targetSha);
    distances.set(sha, distance);
    return distance;
  };
  const listed = [];
  for (const run of runs) {
    const sha = runSha(run);
    if (sha === null || String(run.id) === String(currentRunId)) continue;
    const distance = distanceOf(sha);
    if (distance === null) continue;
    listed.push({ run, sha, distance, created: Date.parse(run.created_at) || 0, id: Number(run.id) || 0 });
  }
  listed.sort((a, b) => a.distance - b.distance || b.created - a.created || b.id - a.id);
  return listed.map(({ run, sha, distance }) => ({ run, sha, distance }));
}

async function isCarriedRun(run, github) {
  let jobs;
  let artifacts;
  try {
    [jobs, artifacts] = await Promise.all([github.jobs(run.id), github.artifacts(run.id)]);
  } catch {
    return false;
  }
  if (!Array.isArray(jobs) || !Array.isArray(artifacts)) return false;
  const gate = jobs.find((job) => job && job.name === 'gate');
  if (!gate || gate.conclusion !== 'skipped') return false;
  return !artifacts.some((artifact) => artifact && artifact.name === RESULT_ARTIFACT);
}

// The walk of D-71: the first full run decides alone; carried runs are stepped over, a pending run stops the search.
export async function findAnchor(ordered, github) {
  for (const entry of ordered) {
    if (entry.run.status !== 'completed') return { stop: REASONS.anchor_not_passed, candidate: entry };
    if (await isCarriedRun(entry.run, github)) continue;
    return { candidate: entry };
  }
  return { stop: REASONS.no_anchor };
}

function resultArtifact(artifacts, runId) {
  if (!Array.isArray(artifacts)) return null;
  const named = artifacts.filter((a) => a && a.name === RESULT_ARTIFACT);
  if (named.length !== 1) return null;
  const artifact = named[0];
  if (artifact.expired !== false) return null;
  if (String(artifact.workflow_run?.id) !== String(runId)) return null;
  if (!Number.isInteger(artifact.size_in_bytes) || artifact.size_in_bytes < 0 || artifact.size_in_bytes > ARTIFACT_MAX_BYTES) return null;
  if (parseTime(artifact.created_at) === null) return null;
  return artifact;
}

async function readResult(runId, artifact, deps) {
  const { bytes } = await deps.readAnchorResult(runId, artifact);
  const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes ?? '');
  if (buffer.length === 0 || buffer.length > RESULT_MAX_BYTES) return null;
  let result;
  try {
    result = JSON.parse(buffer.toString('utf8'));
  } catch {
    return null;
  }
  return isPlainObject(result) ? { result, buffer } : null;
}

function cleanParts(parts) {
  return (
    Array.isArray(parts) &&
    parts.length > 0 &&
    parts.every(
      (p) =>
        isPlainObject(p) &&
        KNOWN_PARTS.includes(p.part) &&
        (p.result === 'passed' || (p.result === 'not_applicable' && p.part === 'ship_check')),
    )
  );
}

function notPassed(result) {
  return result.result !== 'passed' || result.source === 'override' || result.source === 'local_prerelease';
}

// D-71: all must hold; never throws (an exception is no_anchor).
export async function validateAnchor(run, ctx, deps) {
  const no = { ok: false, reason: REASONS.no_anchor };
  try {
    const anchorSha = runSha(run);
    if (anchorSha === null) return no;
    const fresh = await deps.github.run(run.id);
    if (!isPlainObject(fresh) || String(fresh.id) !== String(run.id) || runSha(fresh) !== anchorSha) return no;
    if (fresh.status === 'completed' && fresh.conclusion !== 'success') {
      try {
        const artifact = resultArtifact(await deps.github.artifacts(fresh.id), fresh.id);
        const read = artifact ? await readResult(fresh.id, artifact, deps) : null;
        if (read && read.result.sha === anchorSha && notPassed(read.result)) return { ok: false, reason: REASONS.anchor_not_passed };
      } catch {
        return no;
      }
      return no;
    }
    if (runProblem(fresh, { repo: ctx.repo, sha: anchorSha, defaultBranch: ctx.defaultBranch, runId: fresh.id }) !== null) return no;
    if (fresh.run_attempt !== 1) return no;
    const statuses = await deps.github.statuses(anchorSha);
    const decision = await acceptedStatus(statuses, async () => null, {
      repo: ctx.repo,
      sha: anchorSha,
      serverUrl: ctx.serverUrl,
      runOf: (id) => deps.github.run(id),
      defaultBranchOf: async () => ctx.defaultBranch,
    });
    if (!decision.accepted || decision.runId === undefined || String(decision.runId) !== String(fresh.id)) return no;
    const artifact = resultArtifact(await deps.github.artifacts(fresh.id), fresh.id);
    if (!artifact) return no;
    const read = await readResult(fresh.id, artifact, deps);
    if (!read) return no;
    const { result, buffer } = read;
    if (!Object.keys(result).every((key) => RESULT_KEYS.includes(key))) return no;
    if (result.sha !== anchorSha) return no;
    if (notPassed(result)) return { ok: false, reason: REASONS.anchor_not_passed };
    if (result.source !== 'ci') return no;
    if (result.carried_from !== undefined && result.carried_from !== null) return no;
    const fp = result.gate_input_fingerprint;
    if (!isPlainObject(fp) || !isPlainObject(fp.files) || Object.keys(fp.files).length === 0) return no;
    if (!cleanParts(result.parts)) return no;
    const created = parseTime(result.created_at, true);
    const started = parseTime(fresh.run_started_at);
    const artifactCreated = parseTime(artifact.created_at);
    if (created === null || started === null || artifactCreated === null) return no;
    if (created < started || created > artifactCreated + CLOCK_SLACK_SECONDS * 1000) return no;
    return {
      ok: true,
      anchor: {
        sha: anchorSha,
        runId: Number(fresh.id),
        createdAt: result.created_at,
        createdMs: created,
        artifactCreatedMs: artifactCreated,
        resultSha256: sha256Hex(buffer),
        parts: result.parts,
        fingerprint: fp,
      },
    };
  } catch {
    return no;
  }
}

export function ageSeconds(anchor, nowMs) {
  return Math.floor((nowMs - Math.min(anchor.createdMs, anchor.artifactCreatedMs)) / 1000);
}

export function withinAge(age, maxAgeDays) {
  return Number.isInteger(maxAgeDays) && maxAgeDays >= 1 && age <= maxAgeDays * DAY_SECONDS;
}

// D-74: every listed file at the target equals the anchor's record, no extra names, every recorded name present.
export function compareFingerprint(rule, fingerprint, git, targetSha) {
  if (!isPlainObject(fingerprint) || !isPlainObject(fingerprint.files)) return false;
  const files = fingerprint.files;
  const listed = rule.fingerprint_files.map((entry) => entry.name);
  if (Object.keys(files).some((name) => !listed.includes(name))) return false;
  for (const entry of rule.fingerprint_files) {
    const recorded = files[entry.name];
    if (typeof recorded !== 'string' || !SHA256_HEX_RE.test(recorded)) return false;
    if (!git.exists(targetSha, entry.path)) return false;
    if (sha256Hex(git.blob(targetSha, entry.path)) !== recorded) return false;
  }
  const recordedMap = isPlainObject(fingerprint.recorded) ? fingerprint.recorded : {};
  return rule.fingerprint_recorded.every((name) => typeof recordedMap[name] === 'string' && SHA256_HEX_RE.test(recordedMap[name]));
}

function readJsonAt(git, sha, path) {
  if (!git.exists(sha, path)) return null;
  try {
    return JSON.parse(git.blob(sha, path).toString('utf8'));
  } catch {
    return null;
  }
}

function knownParts(config) {
  const parts = config?.required_parts;
  return (
    Array.isArray(parts) &&
    parts.length === KNOWN_PARTS.length &&
    new Set(parts).size === parts.length &&
    KNOWN_PARTS.every((name) => parts.includes(name))
  );
}

// D-70: carried or full with exactly one reason; every doubt is full, any error is full with decision_error.
export async function decide(input, deps) {
  const out = {
    decision: 'full',
    reason: REASONS.decision_error,
    maxAgeDays: null,
    anchor: null,
    differingPaths: null,
    affectingPaths: [],
    ruleSha256: null,
    candidate: null,
  };
  const full = (reason, extra = {}) => ({ ...out, ...extra, decision: 'full', reason, anchor: null });
  try {
    const { targetSha, repo, serverUrl, currentRunId, fullRun } = input ?? {};
    if (typeof targetSha !== 'string' || !SHA_RE.test(targetSha)) return full(REASONS.decision_error);
    if (typeof repo !== 'string' || !REPO_FORM_RE.test(repo) || repo.includes('..')) return full(REASONS.decision_error);
    if (!/^[1-9][0-9]{0,19}$/.test(String(currentRunId ?? ''))) return full(REASONS.decision_error);
    if (fullRun === true) return full(REASONS.forced_full_run);
    if (fullRun !== false && fullRun !== undefined) return full(REASONS.decision_error);
    const { git, github } = deps;
    const step = () => {
      if (typeof deps.now !== 'function' || !Number.isFinite(deps.deadline) || deps.now() > deps.deadline) {
        throw new CarryError('deadline');
      }
    };

    step();
    if (!git.exists(targetSha, RULE_PATH)) return full(REASONS.carry_forward_off);
    const ruleBytes = git.blob(targetSha, RULE_PATH);
    out.ruleSha256 = sha256Hex(ruleBytes);
    const rule = parseRule(ruleBytes);
    if (rule === null || rule.max_age_days === null) return full(REASONS.carry_forward_off);
    out.maxAgeDays = rule.max_age_days;
    const population = readJsonAt(git, targetSha, POPULATION_PATH);
    if (!isPlainObject(population) || population.mode !== 'legacy') return full(REASONS.population_real);
    if (!knownParts(readJsonAt(git, targetSha, RELEASE_GATE_PATH))) return full(REASONS.unknown_part);

    step();
    const defaultBranch = await github.defaultBranch();
    if (typeof defaultBranch !== 'string' || defaultBranch === '') return full(REASONS.decision_error);
    step();
    const runs = await listGateRuns(github);
    step();
    const ordered = orderCandidates(runs, git, targetSha, currentRunId);
    const found = await findAnchor(ordered, github);
    const candidate = found.candidate ? { runId: Number(found.candidate.run.id), sha: found.candidate.sha } : null;
    out.candidate = candidate;
    if (found.stop) return full(found.stop);

    step();
    const checked = await validateAnchor(found.candidate.run, { repo, serverUrl, defaultBranch }, deps);
    if (!checked.ok) return full(checked.reason);
    const anchor = checked.anchor;

    const age = ageSeconds(anchor, deps.now());
    if (age < -CLOCK_SLACK_SECONDS) return full(REASONS.no_anchor);
    if (!withinAge(age, rule.max_age_days)) return full(REASONS.anchor_too_old);

    step();
    if (!git.exists(anchor.sha, RULE_PATH) || git.blobId(anchor.sha, RULE_PATH) !== git.blobId(targetSha, RULE_PATH)) {
      return full(REASONS.rule_changed);
    }

    step();
    const entries = treeDifference(git, anchor.sha, targetSha);
    const classified = classify(entries, rule, git.specialEntries(targetSha));
    out.differingPaths = classified.total;
    out.affectingPaths = classified.affecting;
    if (classified.affecting.length > 0) return full(REASONS.affecting_paths);

    step();
    if (!compareFingerprint(rule, anchor.fingerprint, git, targetSha)) return full(REASONS.fingerprint_mismatch);

    return {
      ...out,
      decision: 'carried',
      reason: null,
      anchor: {
        sha: anchor.sha,
        runId: anchor.runId,
        createdAt: anchor.createdAt,
        resultSha256: anchor.resultSha256,
        parts: anchor.parts,
      },
    };
  } catch {
    return full(REASONS.decision_error);
  }
}

// ---- Fresh pr-smoke read, carried result and summary (plan 05.3-65; D-76, D-79)

export const PR_SMOKE_CHECK = 'pr-smoke';
export const PR_SMOKE_NOT_COMPLETED = 'pr_smoke_not_completed';
export const PR_SMOKE_FAILED = 'pr_smoke_failed';
export const SUMMARY_PATH_CAP = 20;
export const SUMMARY_PATH_LENGTH = 200;
const CARRIED_FORWARD_REASON = 'carried_forward';

export function prSmokeSkipped() {
  return { part: 'pr_smoke', result: 'skipped', reason: PR_SMOKE_NOT_COMPLETED };
}

// A port of steps 3 to 6 of pr_smoke_part (eval/src/rag_eval/release_gate.py); the Python side is the reference.
export function prSmokeFromResponse(httpStatus, body) {
  if (httpStatus !== 200 || !isPlainObject(body)) return prSmokeSkipped();
  const listed = Array.isArray(body.check_runs) ? body.check_runs : [];
  const runs = listed.filter((run) => isPlainObject(run) && run.status === 'completed');
  if (runs.length === 0) return prSmokeSkipped();
  const keyOf = (run) => [String(run.completed_at || ''), Math.trunc(Number(run.id || 0)) || 0];
  let latest = runs[0];
  let best = keyOf(latest);
  for (const run of runs.slice(1)) {
    const key = keyOf(run);
    if (key[0] > best[0] || (key[0] === best[0] && key[1] > best[1])) {
      latest = run;
      best = key;
    }
  }
  if (latest.conclusion === 'success') return { part: 'pr_smoke', result: 'passed', reason: null };
  return { part: 'pr_smoke', result: 'failed', reason: PR_SMOKE_FAILED };
}

function utcSecond(ms) {
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function outcomeOf(parts) {
  if (parts.some((p) => p.result === 'failed')) return ['failed', null];
  const skipped = parts.find((p) => p.result === 'skipped');
  if (skipped) return ['skipped', skipped.reason];
  return ['passed', null];
}

// D-79 (1): the result of a carried run; the three carried parts copy the anchor, pr_smoke is read fresh.
export function buildCarriedResult({ targetSha, decision, prSmoke, requiredParts, nowMs }) {
  const anchor = decision.anchor;
  const parts = requiredParts.map((name) => {
    if (name === 'pr_smoke') return { part: 'pr_smoke', result: prSmoke.result, reason: prSmoke.reason ?? null };
    const source = anchor.parts.find((p) => p.part === name);
    return { part: name, result: source.result, reason: CARRIED_FORWARD_REASON };
  });
  const [result, skipReason] = outcomeOf(parts);
  return {
    sha: targetSha,
    result,
    skip_reason: skipReason,
    parts,
    gate_file_hashes: {},
    changed_gate_files: [],
    source: 'ci',
    actor: 'github-actions[bot]',
    override_reason: null,
    report_hashes: {},
    gate_input_fingerprint: null,
    carried_from: {
      anchor_sha: anchor.sha,
      anchor_run_id: anchor.runId,
      anchor_created_at: anchor.createdAt,
      anchor_result_sha256: anchor.resultSha256,
      rule_sha256: decision.ruleSha256,
      max_age_days: decision.maxAgeDays,
      differing_paths: decision.differingPaths,
      anchor_parts: anchor.parts,
    },
    created_at: utcSecond(nowMs),
  };
}

export function safePath(value) {
  let out = '';
  for (const ch of String(value).slice(0, SUMMARY_PATH_LENGTH)) {
    const code = ch.codePointAt(0);
    const control = code < 0x20 || (code >= 0x7f && code <= 0x9f) || code === 0x2028 || code === 0x2029;
    out += control || ch === '`' ? '?' : ch;
  }
  return out;
}

export function reportOnlyWarnings(anchorParts) {
  return (Array.isArray(anchorParts) ? anchorParts : [])
    .filter((p) => typeof p?.reason === 'string' && p.reason.startsWith('report_only') && CODE_RE.test(p.reason) && CODE_RE.test(p.part))
    .map((p) => `::warning::${p.part} is report-only, not gating: ${p.reason}`);
}

function runUrlOf(serverUrl, repo, runId) {
  return `${String(serverUrl).replace(/\/+$/, '')}/${repo}/actions/runs/${runId}`;
}

// D-79 (3): the job summary; paths only inside one fenced block, nothing else from the difference.
export function renderSummary(decision, extras = {}) {
  const { serverUrl = 'https://github.com', repo = '', targetSha = '', prSmoke = null } = extras;
  const lines = ['## rag-release-gate carry-forward', ''];
  const carried = decision.decision === 'carried';
  lines.push(carried ? '- Decision: **carried** (no model call, $0)' : `- Decision: **full** (\`${decision.reason}\`)`);
  if (SHA_RE.test(targetSha)) lines.push(`- Target: \`${targetSha}\``);
  lines.push(`- Maximum carry age N: ${Number.isInteger(decision.maxAgeDays) ? `${decision.maxAgeDays} days` : 'off'}`);
  const runId = carried ? decision.anchor?.runId : decision.candidate?.runId;
  if (Number.isSafeInteger(runId) && runId > 0 && REPO_FORM_RE.test(repo)) {
    lines.push(`- ${carried ? 'Anchor' : 'Candidate'} run: [${runId}](${runUrlOf(serverUrl, repo, runId)})`);
  }
  if (Number.isInteger(decision.differingPaths)) lines.push(`- Differing paths: ${decision.differingPaths}`);
  if (carried && Array.isArray(decision.anchor?.parts)) {
    lines.push('- Anchor parts:');
    for (const p of decision.anchor.parts) {
      if (CODE_RE.test(String(p.part)) && CODE_RE.test(String(p.result))) {
        lines.push(`  - \`${p.part}\`: ${p.result}${typeof p.reason === 'string' && CODE_RE.test(p.reason) ? ` (${p.reason})` : ''}`);
      }
    }
  }
  if (carried && prSmoke && prSmoke.result !== 'passed') {
    lines.push('');
    lines.push(
      'The status is failure because pr-smoke is not passed on this commit. Nothing was spent. Dispatch again after pr-smoke is green.',
    );
  }
  const affecting = Array.isArray(decision.affectingPaths) ? decision.affectingPaths : [];
  if (decision.reason === REASONS.affecting_paths && affecting.length > 0) {
    lines.push('', 'Affecting paths:', '', '```text');
    for (const p of affecting.slice(0, SUMMARY_PATH_CAP)) lines.push(safePath(p));
    lines.push('```', '', `${affecting.length} affecting paths in total`);
  }
  return `${lines.join('\n')}\n`;
}

// The content of decision.json: codes, counts, shas, ids and capped paths only.
export function decisionRecord(decision, { targetSha, nowMs }) {
  const affecting = Array.isArray(decision.affectingPaths) ? decision.affectingPaths : [];
  const run = decision.decision === 'carried' ? decision.anchor : decision.candidate;
  return {
    decision: decision.decision === 'carried' ? 'carried' : 'full',
    reason: decision.decision === 'carried' ? null : decision.reason,
    target_sha: targetSha,
    max_age_days: Number.isInteger(decision.maxAgeDays) ? decision.maxAgeDays : null,
    anchor_run_id: run && Number.isSafeInteger(run.runId) ? run.runId : null,
    anchor_sha: run && typeof run.sha === 'string' && SHA_RE.test(run.sha) ? run.sha : null,
    differing_paths: Number.isInteger(decision.differingPaths) ? decision.differingPaths : null,
    affecting_paths: affecting.slice(0, SUMMARY_PATH_CAP).map(safePath),
    affecting_total: affecting.length,
    rule_sha256: typeof decision.ruleSha256 === 'string' ? decision.ruleSha256 : null,
    created_at: utcSecond(nowMs),
  };
}
