// Release-gate carry-forward (Phase 5.3 D-70 to D-82). Pure functions plus a git client with an injected
// execFile. This module prints nothing and reads no file from the working tree: callers pass bytes read from
// git objects.
import { execFileSync } from 'node:child_process';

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
