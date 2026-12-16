import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..');
const SCRIPT = path.join(HERE, 'check-config.mjs');
const TRACKED = [
  'scripts/init-env.js',
  'src/lib/env.ts',
  'scripts/config-server.js',
  'scripts/config-ui/index.html',
];
const MANIFEST = 'scripts/rag/env-manifest.json';
const GENERATED = 'src/lib/rag/config-gate/rag-affecting.generated.json';
const VENDOR_INVENTORY = 'config/rag/vendor-data-flow.json';

function run(root) {
  const result = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' });
  return { code: result.status, out: `${result.stdout}${result.stderr}` };
}

function write(root, relative, text) {
  const full = path.join(root, relative);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
}

function copyRealTree() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'check-config-'));
  for (const relative of [...TRACKED, MANIFEST, GENERATED, VENDOR_INVENTORY]) {
    const source = path.join(REPO, relative);
    if (fs.existsSync(source)) write(root, relative, fs.readFileSync(source, 'utf8'));
  }
  return root;
}

const SECRET_LIKE = /(KEY|SECRET|TOKEN|PASSWORD)/;

function templateValue(initEnvText, name) {
  const match = String(initEnvText ?? '').match(new RegExp(`^${name}=(.*)$`, 'm'));
  return match ? match[1] : '';
}

/** Complete D-14 metadata for a managed fixture entry that states none, so older fixtures test only their own rule. */
function withFixtureMetadata(entry, initEnvText) {
  if (entry.status !== 'managed' || 'type' in entry || 'group' in entry || 'label' in entry) return entry;
  const secret = SECRET_LIKE.test(entry.name);
  return {
    ...entry,
    group: 'data',
    label: entry.name,
    type: secret ? 'secret' : 'string',
    requires: [],
    default: secret ? '' : templateValue(initEnvText, entry.name),
    ...(secret ? { provider: 'sidecar' } : {}),
  };
}

function syntheticTree({ files = {}, manifest, raw = false }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'check-config-syn-'));
  for (const relative of TRACKED) write(root, relative, files[relative] ?? '');
  const stated = raw
    ? manifest
    : {
        ...manifest,
        vars: (manifest.vars ?? []).map((entry) =>
          withFixtureMetadata('ragAffecting' in entry ? entry : { ...entry, ragAffecting: false }, files['scripts/init-env.js']),
        ),
      };
  write(root, MANIFEST, JSON.stringify(stated, null, 2));
  if (!raw) {
    const names = [
      ...stated.vars.filter((entry) => entry.ragAffecting === true).map((entry) => entry.name),
      ...(stated.ragAffectingExtra ?? []),
    ];
    write(root, GENERATED, `${JSON.stringify({ names: [...new Set(names)].sort() }, null, 2)}\n`);
  }
  return root;
}

function runArgs(root, extra) {
  const result = spawnSync(process.execPath, [SCRIPT, '--root', root, ...extra], { encoding: 'utf8' });
  return { code: result.status, out: `${result.stdout}${result.stderr}` };
}

function editManifest(root, edit) {
  const file = path.join(root, MANIFEST);
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
  edit(manifest);
  fs.writeFileSync(file, JSON.stringify(manifest, null, 2));
}

const cleanup = (root) => fs.rmSync(root, { recursive: true, force: true });

test('passes on the real tree', () => {
  const result = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' });
  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
});

test('passes on a copy of the tracked files and does not require .env.local', () => {
  const root = copyRealTree();
  try {
    assert.equal(fs.existsSync(path.join(root, '.env.local')), false);
    const { code, out } = run(root);
    assert.equal(code, 0, out);
  } finally {
    cleanup(root);
  }
});

test('fails and names the variable and location when a managed variable is deleted from config-server', () => {
  const root = copyRealTree();
  try {
    const file = path.join(root, 'scripts/config-server.js');
    const text = fs.readFileSync(file, 'utf8').replace(/RAG_EVAL_SECRET/g, 'REMOVED');
    fs.writeFileSync(file, text);
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /RAG_EVAL_SECRET \[config-server\]/);
  } finally {
    cleanup(root);
  }
});

test('fails when a knownGaps entry is no longer a gap', () => {
  const root = copyRealTree();
  try {
    editManifest(root, (m) => {
      const entry = m.vars.find((v) => v.name === 'RAG_BEHAVIOR_MODE');
      entry.knownGaps = ['init-env'];
    });
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /RAG_BEHAVIOR_MODE \[init-env\] .*knownGaps/);
  } finally {
    cleanup(root);
  }
});

test('fails when src reads a RAG variable that is not in the manifest', () => {
  const root = copyRealTree();
  try {
    write(root, 'src/lib/probe.ts', 'export const probe = process.env.RAG_NOT_IN_MANIFEST;\n');
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /RAG_NOT_IN_MANIFEST \[manifest\]/);
  } finally {
    cleanup(root);
  }
});

test('fails when a managed variable lists knownGaps', () => {
  const root = copyRealTree();
  try {
    editManifest(root, (m) => {
      const entry = m.vars.find((v) => v.name === 'RAG_EVAL_SECRET');
      entry.knownGaps = ['config-ui'];
    });
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /RAG_EVAL_SECRET \[manifest\] managed variable must not list knownGaps/);
  } finally {
    cleanup(root);
  }
});

test('treats RAG_RERANKING and RAG_RERANKING_STRATEGY as distinct names', () => {
  const root = syntheticTree({
    files: Object.fromEntries(TRACKED.map((f) => [f, 'RAG_RERANKING_STRATEGY=hybrid\n'])),
    manifest: {
      schemaVersion: 1,
      vars: [
        { name: 'RAG_RERANKING', status: 'managed', knownGaps: [] },
        { name: 'RAG_RERANKING_STRATEGY', status: 'managed', knownGaps: [] },
      ],
    },
  });
  try {
    const { code, out } = run(root);
    assert.equal(code, 1);
    for (const location of ['config-server', 'config-ui', 'env-ts', 'init-env']) {
      assert.match(out, new RegExp(`RAG_RERANKING \\[${location}\\] missing`));
    }
    assert.doesNotMatch(out, /RAG_RERANKING_STRATEGY \[/);
  } finally {
    cleanup(root);
  }
});

test('treats NEXT_PUBLIC_RAG_CACHE_ENABLED and RAG_CACHE_ENABLED as distinct names', () => {
  const root = syntheticTree({
    files: Object.fromEntries(TRACKED.map((f) => [f, 'NEXT_PUBLIC_RAG_CACHE_ENABLED=true\n'])),
    manifest: {
      schemaVersion: 1,
      vars: [
        { name: 'NEXT_PUBLIC_RAG_CACHE_ENABLED', status: 'managed', knownGaps: [] },
        { name: 'RAG_CACHE_ENABLED', status: 'managed', knownGaps: [] },
      ],
    },
  });
  try {
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /RAG_CACHE_ENABLED \[init-env\] missing/);
    assert.doesNotMatch(out, /NEXT_PUBLIC_RAG_CACHE_ENABLED \[/);
  } finally {
    cleanup(root);
  }
});

test('fails when a tracked location file is missing', () => {
  const root = copyRealTree();
  try {
    fs.rmSync(path.join(root, 'scripts/config-ui/index.html'));
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /\[config-ui\] tracked file scripts\/config-ui\/index\.html is missing/);
  } finally {
    cleanup(root);
  }
});

test('fails when the manifest lists zero variables', () => {
  const root = copyRealTree();
  try {
    editManifest(root, (m) => {
      m.vars = [];
    });
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /manifest lists zero variables/);
  } finally {
    cleanup(root);
  }
});

test('fails when the manifest lists a name twice', () => {
  const root = copyRealTree();
  try {
    editManifest(root, (m) => {
      m.vars.push({ ...m.vars.find((v) => v.name === 'RAG_BEHAVIOR_MODE') });
    });
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /RAG_BEHAVIOR_MODE \[manifest\] listed more than once/);
  } finally {
    cleanup(root);
  }
});

test('checks managed variables against .env.local only when the file exists', () => {
  const root = copyRealTree();
  try {
    write(root, '.env.local', 'RAG_EVAL_ENDPOINT_ENABLED=false\n');
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /RAG_EVAL_SECRET \[env-local\] .*npm run config/);
    assert.doesNotMatch(out, /RAG_EVAL_ENDPOINT_ENABLED \[env-local\]/);
  } finally {
    cleanup(root);
  }
});

test('prints violations sorted by variable name then location', () => {
  const root = syntheticTree({
    manifest: {
      schemaVersion: 1,
      vars: [
        { name: 'RAG_ZETA', status: 'managed', knownGaps: [] },
        { name: 'RAG_ALPHA', status: 'managed', knownGaps: [] },
      ],
    },
  });
  try {
    const { code, out } = run(root);
    assert.equal(code, 1);
    const lines = out.split('\n').filter((line) => /^RAG_[A-Z]+ \[/.test(line));
    const keys = lines.map((line) => line.match(/^(\S+) \[([^\]]+)\]/).slice(1, 3).join(' '));
    assert.equal(keys.length, 8);
    assert.deepEqual(keys, [...keys].sort());
    assert.ok(keys[0].startsWith('RAG_ALPHA config-server'));
    assert.ok(keys[7].startsWith('RAG_ZETA init-env'));
  } finally {
    cleanup(root);
  }
});

test('fails when src reads a LANGFUSE variable that is not in the manifest', () => {
  const root = syntheticTree({
    files: { 'scripts/init-env.js': 'LANGFUSE_BASE_URL=https://example.invalid\n' },
    manifest: {
      schemaVersion: 1,
      vars: [{ name: 'RAG_PLACEHOLDER', status: 'legacy', knownGaps: ['config-server', 'config-ui', 'env-ts', 'init-env'] }],
    },
  });
  try {
    write(root, 'src/lib/probe.ts', 'export const probe = process.env.LANGFUSE_SAMPLE_RATE;\n');
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /LANGFUSE_SAMPLE_RATE \[manifest\] used in src\/ or a tracked file but not in the manifest/);
    assert.match(out, /LANGFUSE_BASE_URL \[manifest\] used in src\/ or a tracked file but not in the manifest/);
  } finally {
    cleanup(root);
  }
});

test('fails when a managed LANGFUSE variable is missing from config-ui', () => {
  const present = 'LANGFUSE_PUBLIC_KEY=\n';
  const root = syntheticTree({
    files: {
      'scripts/init-env.js': present,
      'src/lib/env.ts': present,
      'scripts/config-server.js': present,
    },
    manifest: {
      schemaVersion: 1,
      vars: [{ name: 'LANGFUSE_PUBLIC_KEY', status: 'managed', knownGaps: [] }],
    },
  });
  try {
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /LANGFUSE_PUBLIC_KEY \[config-ui\] missing from this location/);
    assert.doesNotMatch(out, /not in the manifest/);
  } finally {
    cleanup(root);
  }
});

test('fails when a tracked file declares a VOYAGE variable that is not in the manifest', () => {
  const root = syntheticTree({
    files: { 'src/lib/env.ts': "VOYAGE_API_KEY: process.env.VOYAGE_API_KEY || '',\n" },
    manifest: {
      schemaVersion: 1,
      vars: [{ name: 'RAG_PLACEHOLDER', status: 'legacy', knownGaps: ['config-server', 'config-ui', 'env-ts', 'init-env'] }],
    },
  });
  try {
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /VOYAGE_API_KEY \[manifest\] used in src\/ or a tracked file but not in the manifest/);
  } finally {
    cleanup(root);
  }
});

test('fails when src reads a DEEPINFRA variable that is not in the manifest', () => {
  const root = syntheticTree({
    manifest: {
      schemaVersion: 1,
      vars: [{ name: 'RAG_PLACEHOLDER', status: 'legacy', knownGaps: ['config-server', 'config-ui', 'env-ts', 'init-env'] }],
    },
  });
  try {
    write(root, 'src/lib/probe.ts', 'export const probe = process.env.DEEPINFRA_BASE_URL;\n');
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /DEEPINFRA_BASE_URL \[manifest\] used in src\/ or a tracked file but not in the manifest/);
  } finally {
    cleanup(root);
  }
});

test('reports a managed VOYAGE variable missing from init-env while present in env.ts', () => {
  const root = syntheticTree({
    files: {
      'src/lib/env.ts': 'VOYAGE_API_KEY=\n',
      'scripts/config-server.js': 'VOYAGE_API_KEY=\n',
      'scripts/config-ui/index.html': 'VOYAGE_API_KEY=\n',
    },
    manifest: {
      schemaVersion: 1,
      vars: [{ name: 'VOYAGE_API_KEY', status: 'managed', knownGaps: [] }],
    },
  });
  try {
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /VOYAGE_API_KEY \[init-env\] missing from this location/);
    assert.doesNotMatch(out, /not in the manifest/);
  } finally {
    cleanup(root);
  }
});

test('fails when RAG_PARSE_ROUTING=tiered with legacy pipeline', () => {
  const root = copyRealTree();
  try {
    const base = fs.readFileSync(path.join(REPO, 'scripts/init-env.js'), 'utf8');
    write(root, '.env.local', `${base}\nRAG_PARSE_ROUTING=tiered\nRAG_INGEST_PIPELINE=legacy\n`);
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /D-10.*tiered.*unified/i);
    assert.doesNotMatch(out, /llx-/);
  } finally {
    cleanup(root);
  }
});

test('fails when RAG_INGEST_ASYNC=on with legacy pipeline', () => {
  const root = copyRealTree();
  try {
    const base = fs.readFileSync(path.join(REPO, 'scripts/init-env.js'), 'utf8');
    write(root, '.env.local', `${base}\nRAG_INGEST_ASYNC=on\nRAG_INGEST_PIPELINE=legacy\n`);
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /D-22.*RAG_INGEST_ASYNC=on.*unified/i);
  } finally {
    cleanup(root);
  }
});

test('warns on cloud-off with legacy when Llama key is set, without printing the key', () => {
  const root = copyRealTree();
  try {
    const base = fs.readFileSync(path.join(REPO, 'scripts/init-env.js'), 'utf8');
    write(
      root,
      '.env.local',
      `${base}\nRAG_PARSER_ALLOW_CLOUD=false\nRAG_INGEST_PIPELINE=legacy\nLLAMA_CLOUD_API_KEY=llx-test-placeholder-not-real\n`,
    );
    const { code, out } = run(root);
    assert.equal(code, 0, out);
    assert.match(out, /A-2.*LLAMA_CLOUD_API_KEY is set/i);
    assert.doesNotMatch(out, /llx-test-placeholder/);
  } finally {
    cleanup(root);
  }
});

test('fails when COHERE_BASE_URL is missing from the config UI', () => {
  const root = copyRealTree();
  try {
    const file = path.join(root, 'scripts/config-ui/index.html');
    const text = fs
      .readFileSync(file, 'utf8')
      .replace(/COHERE_BASE_URL/g, 'REMOVED_COHERE_BASE_URL')
      .replace(/<script src="rag-panels\/rag-pipeline\.js"><\/script>\n?/g, '');
    fs.writeFileSync(file, text);
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /COHERE_BASE_URL \[config-ui\]/);
  } finally {
    cleanup(root);
  }
});

test('does not treat VOYAGER_* or a VOYAGE name without the underscore as a provider variable', () => {
  const root = syntheticTree({
    files: { 'scripts/init-env.js': 'VOYAGER_X=1\nVOYAGEX=2\nXVOYAGE_KEY=3\nDEEPINFRAX=4\n' },
    manifest: {
      schemaVersion: 1,
      vars: [{ name: 'RAG_PLACEHOLDER', status: 'legacy', knownGaps: ['config-server', 'config-ui', 'env-ts', 'init-env'] }],
    },
  });
  try {
    const { code, out } = run(root);
    assert.equal(code, 0, out);
  } finally {
    cleanup(root);
  }
});

test('cloud-off warning covers every value the runtime refuses, and not the allowed ones', async () => {
  const { checkIngestionSwitches } = await import('./check-config.mjs');
  const warns = (value) =>
    checkIngestionSwitches({
      RAG_PARSER_ALLOW_CLOUD: value,
      RAG_INGEST_PIPELINE: 'legacy',
      LLAMA_CLOUD_API_KEY: 'llx-test-placeholder-not-real',
    }).warnings.length;
  for (const value of ['false', '0', 'off', 'no', 'disabled', 'maybe']) assert.equal(warns(value), 1, value);
  for (const value of ['true', '1', 'yes', 'on', 'ON', '']) assert.equal(warns(value), 0, value);
});

test('fails when src reads an ANTHROPIC variable that is not in the manifest', () => {
  const root = syntheticTree({
    manifest: {
      schemaVersion: 1,
      vars: [{ name: 'RAG_PLACEHOLDER', status: 'legacy', knownGaps: ['config-server', 'config-ui', 'env-ts', 'init-env'] }],
    },
  });
  try {
    write(root, 'src/lib/probe.ts', 'export const probe = process.env.ANTHROPIC_API_KEY;\n');
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /ANTHROPIC_API_KEY \[manifest\] used in src\/ or a tracked file but not in the manifest/);
  } finally {
    cleanup(root);
  }
});

test('fails when a managed ANTHROPIC variable is missing from config-ui', () => {
  const present = 'ANTHROPIC_API_KEY=\n';
  const root = syntheticTree({
    files: {
      'scripts/init-env.js': present,
      'src/lib/env.ts': present,
      'scripts/config-server.js': present,
    },
    manifest: {
      schemaVersion: 1,
      vars: [{ name: 'RAG_PLACEHOLDER', status: 'legacy', knownGaps: ['config-server', 'config-ui', 'env-ts', 'init-env'] }],
    },
  });
  try {
    const first = run(root);
    assert.equal(first.code, 1);
    assert.match(first.out, /ANTHROPIC_API_KEY \[manifest\] used in src\/ or a tracked file but not in the manifest/);
    editManifest(root, (manifest) => {
      manifest.vars = [{ name: 'ANTHROPIC_API_KEY', status: 'managed', knownGaps: [] }];
    });
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /ANTHROPIC_API_KEY \[config-ui\] missing from this location/);
    assert.doesNotMatch(out, /not in the manifest/);
  } finally {
    cleanup(root);
  }
});

test('does not discover an ANTHROPIC name embedded in a longer identifier', () => {
  const root = syntheticTree({
    files: { 'scripts/init-env.js': 'MY_ANTHROPIC_API_KEY_X=1\nXANTHROPIC_KEY=2\n' },
    manifest: {
      schemaVersion: 1,
      vars: [{ name: 'RAG_PLACEHOLDER', status: 'legacy', knownGaps: ['config-server', 'config-ui', 'env-ts', 'init-env'] }],
    },
  });
  try {
    write(root, 'src/lib/probe.ts', 'export const probe = process.env.MY_ANTHROPIC_API_KEY_X;\n');
    const { code, out } = run(root);
    assert.equal(code, 0, out);
  } finally {
    cleanup(root);
  }
});

const OPUS_JSON = '{"id":"anthropic/claude-opus-4.1","displayName":"Claude Opus 4.1","contextLength":200000}';
const OPUS_LITERAL = "{ id: 'anthropic/claude-opus-4.1', displayName: 'Claude Opus 4.1', contextLength: 200000 },";
const TEST_MODEL = 'anthropic/claude-test-9';

function jsonEntry(id, anthropicId) {
  const entry = { id, displayName: 'Test Model 9' };
  if (anthropicId !== null) entry.anthropicId = anthropicId;
  return JSON.stringify(entry);
}

function literalEntry(id, anthropicId) {
  const mapped = anthropicId === null ? '' : `, anthropicId: '${anthropicId}'`;
  return `{ id: '${id}', displayName: 'Test Model 9'${mapped} },`;
}

function replaceNth(text, needle, nth, replacement) {
  let index = -1;
  for (let i = 0; i <= nth; i += 1) {
    index = text.indexOf(needle, index + 1);
    assert.notEqual(index, -1, `anchor ${needle} occurrence ${nth} not found`);
  }
  return text.slice(0, index) + replacement + text.slice(index + needle.length);
}

/** plan: location -> anthropicId (string), null (entry without anthropicId) or undefined (no entry); config-ui takes an array of three. */
function injectModel(root, id, plan) {
  const edit = (relative, fn) => {
    const file = path.join(root, relative);
    fs.writeFileSync(file, fn(fs.readFileSync(file, 'utf8')));
  };
  for (const [location, relative] of [['init-env', 'scripts/init-env.js'], ['config-server', 'scripts/config-server.js']]) {
    if (plan[location] === undefined) continue;
    edit(relative, (text) => replaceNth(text, OPUS_JSON, 0, `${OPUS_JSON},${jsonEntry(id, plan[location])}`));
  }
  if (plan['env-ts'] !== undefined) {
    edit('src/lib/env.ts', (text) => replaceNth(text, OPUS_LITERAL, 0, `${OPUS_LITERAL} ${literalEntry(id, plan['env-ts'])}`));
  }
  const ui = plan['config-ui'] ?? [];
  edit('scripts/config-ui/index.html', (text) => {
    let out = text;
    for (let nth = 2; nth >= 0; nth -= 1) {
      if (ui[nth] === undefined) continue;
      out = replaceNth(out, OPUS_LITERAL, nth, `${OPUS_LITERAL} ${literalEntry(id, ui[nth])}`);
    }
    return out;
  });
}

const everywhere = (anthropicId) => ({
  'init-env': anthropicId,
  'config-server': anthropicId,
  'env-ts': anthropicId,
  'config-ui': [anthropicId, anthropicId, anthropicId],
});

test('accepts a model mapped to the same anthropicId in every location', () => {
  const root = copyRealTree();
  try {
    injectModel(root, TEST_MODEL, everywhere('claude-test-9'));
    const { code, out } = run(root);
    assert.equal(code, 0, out);
  } finally {
    cleanup(root);
  }
});

test('fails and names both locations when an anthropicId differs between env.ts and init-env', () => {
  const root = copyRealTree();
  try {
    injectModel(root, TEST_MODEL, { ...everywhere('claude-sonnet-5-5'), 'init-env': 'claude-sonnet-5' });
    const { code, out } = run(root);
    assert.equal(code, 1, out);
    assert.match(out, /anthropic\/claude-test-9 \[init-env\] .*anthropicId/);
    assert.match(out, /env-ts=claude-sonnet-5-5/);
    assert.match(out, /init-env=claude-sonnet-5\b/);
  } finally {
    cleanup(root);
  }
});

test('fails for config-ui when a mapped model is missing from one of the three fallback arrays', () => {
  const root = copyRealTree();
  try {
    const plan = everywhere('claude-test-9');
    plan['config-ui'] = ['claude-test-9', undefined, 'claude-test-9'];
    injectModel(root, TEST_MODEL, plan);
    const { code, out } = run(root);
    assert.equal(code, 1, out);
    assert.match(out, /anthropic\/claude-test-9 \[config-ui\] .*fallback array 2 of 3/);
  } finally {
    cleanup(root);
  }
});

test('fails when a location lists the mapped model without an anthropicId', () => {
  const root = copyRealTree();
  try {
    injectModel(root, TEST_MODEL, { ...everywhere('claude-test-9'), 'config-server': null });
    const { code, out } = run(root);
    assert.equal(code, 1, out);
    assert.match(out, /anthropic\/claude-test-9 \[config-server\] .*without anthropicId/);
  } finally {
    cleanup(root);
  }
});

test('fails when an anthropicId does not look like an Anthropic model id', () => {
  const root = copyRealTree();
  try {
    injectModel(root, TEST_MODEL, everywhere('gpt-4'));
    const { code, out } = run(root);
    assert.equal(code, 1, out);
    assert.match(out, /anthropic\/claude-test-9 \[env-ts\] .*anthropicId "gpt-4" does not match/);
  } finally {
    cleanup(root);
  }
});

test('fails when a model outside anthropic/ carries an anthropicId', () => {
  const root = copyRealTree();
  try {
    injectModel(root, 'openai/gpt-test', everywhere('claude-test-9'));
    const { code, out } = run(root);
    assert.equal(code, 1, out);
    assert.match(out, /openai\/gpt-test \[env-ts\] .*only anthropic\/ models/);
  } finally {
    cleanup(root);
  }
});

test('compares the .env.local model list only when .env.local exists', () => {
  const root = copyRealTree();
  try {
    injectModel(root, TEST_MODEL, everywhere('claude-test-9'));
    const mapped = `[{"id":"anthropic/claude-sonnet-4.5","displayName":"Claude Sonnet 4.5","isDefault":true},${jsonEntry(TEST_MODEL, 'claude-test-9')}]`;
    write(root, '.env.local', `NEXT_PUBLIC_OPENROUTER_MODELS=${mapped}\n`);
    let { out } = run(root);
    assert.doesNotMatch(out, /claude-test-9 \[env-local\]/);

    write(root, '.env.local', `NEXT_PUBLIC_OPENROUTER_MODELS='${mapped.replace('claude-test-9"}', 'claude-test-8"}')}'\n`);
    ({ out } = run(root));
    assert.match(out, /anthropic\/claude-test-9 \[env-local\] .*env-local=claude-test-8/);

    write(root, '.env.local', 'NEXT_PUBLIC_OPENROUTER_MODELS=[{"id":"anthropic/claude-sonnet-4.5","displayName":"Claude Sonnet 4.5"}]\n');
    ({ out } = run(root));
    assert.match(out, /anthropic\/claude-test-9 \[env-local\] .*missing/);

    write(root, '.env.local', 'RAG_EVAL_ENDPOINT_ENABLED=false\n');
    ({ out } = run(root));
    assert.doesNotMatch(out, /claude-test-9 \[env-local\]/);

    write(root, '.env.local', 'NEXT_PUBLIC_OPENROUTER_MODELS=\n');
    ({ out } = run(root));
    assert.doesNotMatch(out, /claude-test-9 \[env-local\]/);
  } finally {
    cleanup(root);
  }
});

const PHASE6_NAMES = [
  'RAG_QUERY_LAYER',
  'RAG_QUERY_FRAMEWORK',
  'RAG_QUERY_LLM_MODEL',
  'RAG_QUERY_CONDENSE',
  'RAG_QUERY_EXPAND',
  'RAG_QUERY_DECOMPOSE',
  'RAG_QUERY_TRANSLATE',
  'RAG_QUERY_DATE_NORMALIZE',
  'RAG_QUERY_HYDE',
  'RAG_QUERY_TRANSLATE_DISABLED_PROFILES',
  'RAG_QUERY_VOICE_TRANSFORMS',
  'RAG_SEMANTIC_CACHE',
  'RAG_SEMANTIC_CACHE_TTL',
  'RAG_SEMANTIC_CACHE_REFUSAL_TTL',
  'RAG_SEMANTIC_CACHE_MAX_DISTANCE',
  'RAG_SEMANTIC_CACHE_EMBED_STORE',
  'REDIS_URL',
];

/** In index.html, also drops the generated-section loader (plan 07-20), so the name is absent from the whole Config UI. */
function removeName(root, relative, name) {
  const file = path.join(root, relative);
  let text = fs.readFileSync(file, 'utf8').replace(new RegExp(`(?<![A-Z0-9_])${name}(?![A-Z0-9_])`, 'g'), 'REMOVED_NAME');
  if (relative === 'scripts/config-ui/index.html') text = text.replace(/<script src="rag-panels\/rag-pipeline\.js"><\/script>\n?/g, '');
  fs.writeFileSync(file, text);
}

test('fails and names the location when RAG_QUERY_LAYER is missing from the config UI', () => {
  const root = copyRealTree();
  try {
    removeName(root, 'scripts/config-ui/index.html', 'RAG_QUERY_LAYER');
    const { code, out } = run(root);
    assert.equal(code, 1, out);
    assert.match(out, /RAG_QUERY_LAYER \[config-ui\] missing from this location/);
  } finally {
    cleanup(root);
  }
});

test('fails when RAG_SEMANTIC_CACHE_EMBED_STORE is missing from the config-server templates', () => {
  const root = copyRealTree();
  try {
    removeName(root, 'scripts/config-server.js', 'RAG_SEMANTIC_CACHE_EMBED_STORE');
    const { code, out } = run(root);
    assert.equal(code, 1, out);
    assert.match(out, /RAG_SEMANTIC_CACHE_EMBED_STORE \[config-server\] missing from this location/);
  } finally {
    cleanup(root);
  }
});

test('fails when REDIS_URL is missing from env.ts, although its name is outside the discovery pattern', () => {
  const root = copyRealTree();
  try {
    removeName(root, 'src/lib/env.ts', 'REDIS_URL');
    const { code, out } = run(root);
    assert.equal(code, 1, out);
    assert.match(out, /REDIS_URL \[env-ts\] missing from this location/);
  } finally {
    cleanup(root);
  }
});

test('the manifest lists the Phase 6 names as managed and keeps the legacy query and cache names legacy', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO, MANIFEST), 'utf8'));
  const byName = new Map(manifest.vars.map((entry) => [entry.name, entry]));
  for (const name of PHASE6_NAMES) {
    const entry = byName.get(name);
    assert.ok(entry, `${name} is not in the manifest`);
    assert.equal(entry.status, 'managed', name);
    assert.deepEqual(entry.knownGaps, [], name);
  }
  for (const name of ['RAG_QUERY_ENHANCEMENT', 'NEXT_PUBLIC_RAG_QUERY_ENHANCEMENT_ENABLED', 'RAG_CACHE_ENABLED', 'NEXT_PUBLIC_RAG_CACHE_ENABLED', 'NEXT_PUBLIC_RAG_CACHE_TTL']) {
    assert.equal(byName.get(name)?.status, 'legacy', name);
  }
});

test('each of the three config-server templates writes every Phase 6 name', () => {
  const text = fs.readFileSync(path.join(REPO, 'scripts/config-server.js'), 'utf8');
  const standard = text.slice(text.indexOf('function getStandardTemplate()'), text.indexOf('function getFullTemplate()'));
  const full = text.slice(text.indexOf('function getFullTemplate()'), text.indexOf('async function checkAdminUsers()'));
  const saved = text.slice(0, text.indexOf('function getMinimalTemplate()'));
  for (const [label, block] of [['save', saved], ['standard', standard], ['full', full]]) {
    for (const name of PHASE6_NAMES) {
      assert.match(block, new RegExp(`^\\$?\\{?[^\\n]*(?<![A-Z0-9_])${name}=`, 'm'), `${name} missing from the ${label} template`);
    }
  }
});

function templateBlocks(text) {
  return [
    ['save', text.slice(0, text.indexOf('function getMinimalTemplate()'))],
    ['standard', text.slice(text.indexOf('function getStandardTemplate()'), text.indexOf('function getFullTemplate()'))],
    ['full', text.slice(text.indexOf('function getFullTemplate()'), text.indexOf('async function checkAdminUsers()'))],
  ];
}

function templatesMissing(text, name) {
  const line = new RegExp(`^\\$?\\{?[^\\n]*(?<![A-Z0-9_])${name}=`, 'm');
  return templateBlocks(text).filter(([, block]) => !line.test(block)).map(([label]) => label);
}

test('refusal floor in every template', () => {
  const text = fs.readFileSync(path.join(REPO, 'scripts/config-server.js'), 'utf8');
  assert.deepEqual(templatesMissing(text, 'RAG_REFUSAL_FLOOR'), []);
  for (const [label, block] of templateBlocks(text)) {
    assert.match(block, /RAG_REFUSAL_FLOOR[^\n]*'similarity'|RAG_REFUSAL_FLOOR=similarity/, `${label} template does not default to similarity`);
  }
  const [, standard] = templateBlocks(text)[1];
  const withoutStandard = text.replace(standard, standard.replace(/^RAG_REFUSAL_FLOOR=.*\n/m, ''));
  assert.deepEqual(templatesMissing(withoutStandard, 'RAG_REFUSAL_FLOOR'), ['standard']);

  const manifest = JSON.parse(fs.readFileSync(path.join(REPO, MANIFEST), 'utf8'));
  const entry = manifest.vars.find((v) => v.name === 'RAG_REFUSAL_FLOOR');
  assert.equal(entry?.status, 'managed');
  assert.deepEqual(entry?.knownGaps, []);

  const root = copyRealTree();
  try {
    removeName(root, 'scripts/config-server.js', 'RAG_REFUSAL_FLOOR');
    const { code, out } = run(root);
    assert.equal(code, 1, out);
    assert.match(out, /RAG_REFUSAL_FLOOR \[config-server\] missing from this location/);
  } finally {
    cleanup(root);
  }
});

test('history-fallback refusal floor is managed, off by default and in every template (06.2 D-06 revision 2)', () => {
  const name = 'RAG_REFUSAL_FLOOR_HISTORY_FALLBACK';
  const text = fs.readFileSync(path.join(REPO, 'scripts/config-server.js'), 'utf8');
  assert.deepEqual(templatesMissing(text, name), []);
  for (const [label, block] of templateBlocks(text)) {
    assert.match(block, new RegExp(`${name}[^\\n]*'false'|${name}=false`), `${label} template does not default to false`);
  }
  assert.match(fs.readFileSync(path.join(REPO, 'scripts/init-env.js'), 'utf8'), new RegExp(`^${name}=false$`, 'm'));
  assert.match(fs.readFileSync(path.join(REPO, 'src/lib/env.ts'), 'utf8'), new RegExp(`${name}: process\\.env\\.${name} \\|\\| 'false'`));

  const manifest = JSON.parse(fs.readFileSync(path.join(REPO, MANIFEST), 'utf8'));
  const entry = manifest.vars.find((v) => v.name === name);
  assert.equal(entry?.status, 'managed');
  assert.deepEqual(entry?.knownGaps, []);
  assert.equal(entry?.ragAffecting, true);
  assert.equal(entry?.default, 'false');
  assert.deepEqual(entry?.requires, ['RAG_PIPELINE=v2', 'RAG_QUERY_LAYER=true', 'RAG_QUERY_HISTORY_FALLBACK=true']);

  const root = copyRealTree();
  try {
    removeName(root, 'scripts/config-server.js', name);
    const { code, out } = run(root);
    assert.equal(code, 1, out);
    assert.match(out, new RegExp(`${name} \\[config-server\\] missing from this location`));
  } finally {
    cleanup(root);
  }
});

test('the reranker option lists name auto and keep none as the default', () => {
  const init = fs.readFileSync(path.join(REPO, 'scripts/init-env.js'), 'utf8');
  assert.match(init, /# Reranker: none \| auto \| cohere \| voyage \| local_bm25/);
  assert.match(init, /^RAG_RERANKER=none$/m);
  assert.match(init, /^RAG_REFUSAL_FLOOR=similarity$/m);
  const env = fs.readFileSync(path.join(REPO, 'src/lib/env.ts'), 'utf8');
  assert.match(env, /RAG_REFUSAL_FLOOR: process\.env\.RAG_REFUSAL_FLOOR \|\| 'similarity'/);
  assert.match(env, /RAG_RERANKER: process\.env\.RAG_RERANKER \|\| 'none'/);
});

const FEEDBACK_LOOP_NAMES = [
  'RAG_RETRIEVAL_LOG',
  'RAG_RETRIEVAL_LOG_RETENTION_DAYS',
  'RAG_REFUSAL_FEEDBACK',
  'RAG_EMBED_FEEDBACK',
  'RAG_EMBED_FEEDBACK_SECRET',
  'RAG_SOURCE_OPEN_SIGNAL',
  'RAG_DOMAIN_EXPERT_REVIEW',
];
const FEEDBACK_LOOP_DEFAULTS = {
  RAG_RETRIEVAL_LOG: 'off',
  RAG_RETRIEVAL_LOG_RETENTION_DAYS: '30',
  RAG_REFUSAL_FEEDBACK: 'false',
  RAG_EMBED_FEEDBACK: 'false',
  RAG_EMBED_FEEDBACK_SECRET: '',
  RAG_SOURCE_OPEN_SIGNAL: 'false',
  RAG_DOMAIN_EXPERT_REVIEW: 'false',
};

test('the manifest lists the seven feedback-loop names as managed (D-26)', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO, MANIFEST), 'utf8'));
  const byName = new Map(manifest.vars.map((entry) => [entry.name, entry]));
  for (const name of FEEDBACK_LOOP_NAMES) {
    assert.equal(byName.get(name)?.status, 'managed', name);
    assert.deepEqual(byName.get(name)?.knownGaps, [], name);
  }
});

test('fails when any feedback-loop name is removed from any single location', () => {
  for (const name of FEEDBACK_LOOP_NAMES) {
    for (const [relative, location] of [
      ['scripts/init-env.js', 'init-env'],
      ['src/lib/env.ts', 'env-ts'],
      ['scripts/config-server.js', 'config-server'],
      ['scripts/config-ui/index.html', 'config-ui'],
    ]) {
      const root = copyRealTree();
      try {
        removeName(root, relative, name);
        const { code, out } = run(root);
        assert.equal(code, 1, `${name} removed from ${location}: ${out}`);
        assert.match(out, new RegExp(`${name} \\[${location}\\] missing from this location`));
      } finally {
        cleanup(root);
      }
    }
  }
});

test('the feedback-loop defaults match D-26 in init-env, env.ts and all three config-server templates', () => {
  const init = fs.readFileSync(path.join(REPO, 'scripts/init-env.js'), 'utf8');
  const envTs = fs.readFileSync(path.join(REPO, 'src/lib/env.ts'), 'utf8');
  const server = fs.readFileSync(path.join(REPO, 'scripts/config-server.js'), 'utf8');
  for (const [name, value] of Object.entries(FEEDBACK_LOOP_DEFAULTS)) {
    assert.match(init, new RegExp(`^${name}=${value}$`, 'm'), `init-env ${name}`);
    assert.ok(envTs.includes(`${name}: process.env.${name} || '${value}',`), `env.ts ${name}`);
    assert.deepEqual(templatesMissing(server, name), [], `config-server ${name}`);
    for (const [label, block] of templateBlocks(server)) {
      const quoted = `'${name}=${value}'`;
      const fallback = `getEnvValue('${name}') || '${value}'`;
      assert.ok(block.includes(quoted) || block.includes(fallback), `${label} template default for ${name}`);
    }
  }
});

test('the embed feedback secret is masked by the config server and warned on when shorter than 32 characters', async () => {
  const { createRequire } = await import('node:module');
  const require = createRequire(import.meta.url);
  const security = require('./config-server-security.js');
  assert.equal(security.isSecretConfigEntry('RAG_EMBED_FEEDBACK_SECRET', ''), true);
  const masked = security.maskConfig({ RAG_EMBED_FEEDBACK_SECRET: 'placeholder-value', RAG_EMBED_FEEDBACK: 'true' });
  assert.deepEqual(masked.config, { RAG_EMBED_FEEDBACK: 'true' });
  assert.deepEqual(masked.secretsSet, ['RAG_EMBED_FEEDBACK_SECRET']);
  const server = fs.readFileSync(path.join(REPO, 'scripts/config-server.js'), 'utf8');
  const list = server.match(/for \(const name of \[([^\]]*'RAG_EVAL_SECRET'[^\]]*)\]\)/);
  assert.ok(list, 'short-secret warning list exists');
  assert.match(list[1], /'RAG_EMBED_FEEDBACK_SECRET'/);
});

const VECTOR_BACKEND_DEFAULTS = {
  RAG_RETRIEVAL_BACKEND: 'pgvector',
  RAG_RETRIEVAL_BACKEND_VOICE: 'pgvector',
  RAG_VECTOR_SYNC_SECRET: '',
  RAG_VECTOR_SYNC_MAX_LAG_SECONDS: '300',
  WEAVIATE_URL: '',
  WEAVIATE_API_KEY: '',
  WEAVIATE_READ_API_KEY: '',
  QDRANT_URL: '',
  QDRANT_API_KEY: '',
  QDRANT_READ_API_KEY: '',
};
const VECTOR_BACKEND_NAMES = Object.keys(VECTOR_BACKEND_DEFAULTS);
const VECTOR_BACKEND_SECRETS = ['RAG_VECTOR_SYNC_SECRET', 'WEAVIATE_API_KEY', 'WEAVIATE_READ_API_KEY', 'QDRANT_API_KEY', 'QDRANT_READ_API_KEY'];

test('reports exactly the location that lacks a managed RAG_RETRIEVAL_BACKEND in a fixture tree', () => {
  const files = Object.fromEntries(TRACKED.map((f) => [f, 'RAG_RETRIEVAL_BACKEND=pgvector\n']));
  files['scripts/config-ui/index.html'] = '<input id="OTHER_SETTING">\n';
  const root = syntheticTree({
    files,
    manifest: { schemaVersion: 1, vars: [{ name: 'RAG_RETRIEVAL_BACKEND', status: 'managed', knownGaps: [] }] },
  });
  try {
    const { code, out } = run(root);
    assert.equal(code, 1, out);
    assert.match(out, /RAG_RETRIEVAL_BACKEND \[config-ui\] missing from this location/);
    for (const location of ['config-server', 'env-ts', 'init-env']) {
      assert.doesNotMatch(out, new RegExp(`RAG_RETRIEVAL_BACKEND \\[${location}\\]`));
    }
  } finally {
    cleanup(root);
  }
});

test('fails when src reads a QDRANT or WEAVIATE variable that is not in the manifest', () => {
  for (const name of ['QDRANT_COLLECTION_PREFIX', 'WEAVIATE_GRPC_URL']) {
    const root = copyRealTree();
    try {
      write(root, 'src/lib/probe.ts', `export const probe = process.env.${name};\n`);
      const { code, out } = run(root);
      assert.equal(code, 1, out);
      assert.match(out, new RegExp(`${name} \\[manifest\\] used in src/ or a tracked file but not in the manifest`));
    } finally {
      cleanup(root);
    }
  }
});

test('the manifest lists the ten vector-backend names as managed (D-24)', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO, MANIFEST), 'utf8'));
  const byName = new Map(manifest.vars.map((entry) => [entry.name, entry]));
  for (const name of VECTOR_BACKEND_NAMES) {
    assert.equal(byName.get(name)?.status, 'managed', name);
    assert.deepEqual(byName.get(name)?.knownGaps, [], name);
  }
});

test('fails when any vector-backend name is removed from any single location', () => {
  for (const name of VECTOR_BACKEND_NAMES) {
    for (const [relative, location] of [
      ['scripts/init-env.js', 'init-env'],
      ['src/lib/env.ts', 'env-ts'],
      ['scripts/config-server.js', 'config-server'],
      ['scripts/config-ui/index.html', 'config-ui'],
    ]) {
      const root = copyRealTree();
      try {
        removeName(root, relative, name);
        const { code, out } = run(root);
        assert.equal(code, 1, `${name} removed from ${location}: ${out}`);
        assert.match(out, new RegExp(`${name} \\[${location}\\] missing from this location`));
      } finally {
        cleanup(root);
      }
    }
  }
});

test('the vector-backend defaults match D-24 in init-env, env.ts and all three config-server templates, with empty secrets', () => {
  const init = fs.readFileSync(path.join(REPO, 'scripts/init-env.js'), 'utf8');
  const envTs = fs.readFileSync(path.join(REPO, 'src/lib/env.ts'), 'utf8');
  const server = fs.readFileSync(path.join(REPO, 'scripts/config-server.js'), 'utf8');
  for (const [name, value] of Object.entries(VECTOR_BACKEND_DEFAULTS)) {
    assert.match(init, new RegExp(`^${name}=${value}$`, 'm'), `init-env ${name}`);
    assert.ok(envTs.includes(`${name}: process.env.${name} || '${value}',`), `env.ts ${name}`);
    assert.deepEqual(templatesMissing(server, name), [], `config-server ${name}`);
    for (const [label, block] of templateBlocks(server)) {
      const quoted = `'${name}=${value}'`;
      const fallback = `getEnvValue('${name}') || '${value}'`;
      assert.ok(block.includes(quoted) || block.includes(fallback), `${label} template default for ${name}`);
    }
  }
  for (const name of VECTOR_BACKEND_SECRETS) {
    assert.doesNotMatch(init, new RegExp(`^${name}=.+$`, 'm'), `init-env ${name} must be empty`);
  }
});

test('the vector-backend secrets are masked by the config server and the sync secret is warned on when short', async () => {
  const { createRequire } = await import('node:module');
  const require = createRequire(import.meta.url);
  const security = require('./config-server-security.js');
  for (const name of VECTOR_BACKEND_SECRETS) {
    assert.equal(security.isSecretConfigEntry(name, 'placeholder-value'), true, name);
  }
  for (const name of ['RAG_RETRIEVAL_BACKEND', 'RAG_RETRIEVAL_BACKEND_VOICE', 'RAG_VECTOR_SYNC_MAX_LAG_SECONDS']) {
    assert.equal(security.isSecretConfigEntry(name, 'pgvector'), false, name);
  }
  const server = fs.readFileSync(path.join(REPO, 'scripts/config-server.js'), 'utf8');
  const list = server.match(/for \(const name of \[([^\]]*'RAG_EVAL_SECRET'[^\]]*)\]\)/);
  assert.ok(list, 'short-secret warning list exists');
  assert.match(list[1], /'RAG_VECTOR_SYNC_SECRET'/);
});

test('the config UI offers pgvector, weaviate and qdrant for both backend selects and hides the keys', () => {
  // Plan 07-20: the generated RAG pipeline section renders enum options in manifest order and every secret as a password field.
  const html = fs.readFileSync(path.join(REPO, 'scripts/config-ui/index.html'), 'utf8');
  assert.match(html, /<script src="rag-panels\/rag-pipeline\.js"><\/script>/);
  const vars = new Map(JSON.parse(fs.readFileSync(path.join(REPO, MANIFEST), 'utf8')).vars.map((v) => [v.name, v]));
  for (const name of ['RAG_RETRIEVAL_BACKEND', 'RAG_RETRIEVAL_BACKEND_VOICE']) {
    assert.equal(vars.get(name)?.type, 'enum', `${name} select`);
    for (const option of ['pgvector', 'weaviate', 'qdrant']) assert.ok(vars.get(name).options.includes(option), `${name} ${option}`);
  }
  for (const name of VECTOR_BACKEND_SECRETS) {
    assert.equal(vars.get(name)?.type, 'secret', `${name} is a password input`);
    assert.doesNotMatch(html, new RegExp(`<input[^>]*id="${name}"[^>]*type="text"`), `${name} is never a text input`);
  }
});

const FINETUNE_NAMES = [
  'RAG_FINETUNE',
  'RAG_FT_EMBED_API_KEY',
  'RAG_FT_SLOT_A_BASE_URL',
  'RAG_FT_SLOT_A_MODEL',
  'RAG_FT_SLOT_A_QUERY_PROMPT',
  'RAG_FT_SLOT_A_DOCUMENT_PROMPT',
  'RAG_FT_SLOT_B_BASE_URL',
  'RAG_FT_SLOT_B_MODEL',
  'RAG_FT_SLOT_B_QUERY_PROMPT',
  'RAG_FT_SLOT_B_DOCUMENT_PROMPT',
];

test('the manifest lists the ten fine-tune names as managed (06.1 D-02, D-23)', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO, MANIFEST), 'utf8'));
  const byName = new Map(manifest.vars.map((entry) => [entry.name, entry]));
  for (const name of FINETUNE_NAMES) {
    assert.equal(byName.get(name)?.status, 'managed', name);
    assert.deepEqual(byName.get(name)?.knownGaps, [], name);
  }
});

test('fails and names the location when RAG_FT_SLOT_B_MODEL is removed from any single location', () => {
  for (const [relative, location] of [
    ['scripts/init-env.js', 'init-env'],
    ['src/lib/env.ts', 'env-ts'],
    ['scripts/config-server.js', 'config-server'],
    ['scripts/config-ui/index.html', 'config-ui'],
  ]) {
    const root = copyRealTree();
    try {
      removeName(root, relative, 'RAG_FT_SLOT_B_MODEL');
      const { code, out } = run(root);
      assert.equal(code, 1, `removed from ${location}: ${out}`);
      assert.match(out, new RegExp(`RAG_FT_SLOT_B_MODEL \\[${location}\\] missing from this location`));
    } finally {
      cleanup(root);
    }
  }
});

test('the fine-tune defaults are off and empty in init-env, env.ts and all three config-server templates', () => {
  const init = fs.readFileSync(path.join(REPO, 'scripts/init-env.js'), 'utf8');
  const envTs = fs.readFileSync(path.join(REPO, 'src/lib/env.ts'), 'utf8');
  const server = fs.readFileSync(path.join(REPO, 'scripts/config-server.js'), 'utf8');
  assert.match(init, /^RAG_FINETUNE=off$/m);
  for (const name of FINETUNE_NAMES.slice(1)) {
    assert.match(init, new RegExp(`^${name}=$`, 'm'), `init-env ${name} must be empty`);
    assert.ok(envTs.includes(`${name}: process.env.${name} || '',`), `env.ts ${name}`);
  }
  for (const name of FINETUNE_NAMES) {
    assert.deepEqual(templatesMissing(server, name), [], `config-server ${name}`);
  }
  for (const [label, block] of templateBlocks(server)) {
    assert.ok(
      block.includes("'RAG_FINETUNE=off'") || block.includes("getEnvValue('RAG_FINETUNE') || 'off'"),
      `${label} template default for RAG_FINETUNE`,
    );
  }
});

test('the config UI hides the fine-tune endpoint key and offers only off and on for the switch', () => {
  const html = fs.readFileSync(path.join(REPO, 'scripts/config-ui/index.html'), 'utf8');
  assert.match(html, /<input type="password" id="RAG_FT_EMBED_API_KEY"/);
  const select = html.match(/<select id="RAG_FINETUNE"[^>]*>([\s\S]*?)<\/select>/);
  assert.ok(select, 'RAG_FINETUNE select exists');
  assert.deepEqual([...select[1].matchAll(/value="([^"]*)"/g)].map((m) => m[1]), ['off', 'on']);
});

const PHASE53_SWITCHES = [
  'RAG_MONITOR',
  'RAG_MONITOR_WEBHOOK_URL',
  'RAG_MONITOR_WEBHOOK_SECRET',
  'RAG_CONFIG_GATE',
  'RAG_CONFIG_GATE_LIVE',
  'RAG_REPRESENTATIVE_SAMPLE',
];
const D11_TRUE = [
  'RAG_SYSTEM_PROMPT',
  'RAG_PRE_CONTEXT',
  'RAG_POST_CONTEXT',
  'RAG_BEHAVIOR_MODE',
  'RAG_PIPELINE',
  'RAG_RERANKER',
  'RAG_REFUSAL_THRESHOLD',
  'RAG_CONTEXT_TOKEN_BUDGET',
  'RAG_CITATIONS',
  'RAG_GROUNDEDNESS',
  'RAG_LEXICAL_SEARCH',
  'RAG_QUERY_DECOMPOSE',
  'RAG_EMBEDDING_PROFILES',
  'OPENAI_EMBEDDING_MODEL',
];
const D11_EXTRA = [
  'NEXT_PUBLIC_AI_PROVIDER',
  'NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE',
  'NEXT_PUBLIC_OPENAI_MODELS',
  'NEXT_PUBLIC_OPENROUTER_MODELS',
];

function realManifest() {
  return JSON.parse(fs.readFileSync(path.join(REPO, MANIFEST), 'utf8'));
}

test('every manifest entry states a boolean ragAffecting (D-11)', () => {
  const missing = realManifest().vars.filter((entry) => typeof entry.ragAffecting !== 'boolean').map((entry) => entry.name);
  assert.deepEqual(missing, []);
});

test('the D-11 true list is RAG-affecting and the extra names are listed', () => {
  const manifest = realManifest();
  const byName = new Map(manifest.vars.map((entry) => [entry.name, entry]));
  for (const name of D11_TRUE) assert.equal(byName.get(name)?.ragAffecting, true, name);
  assert.deepEqual([...(manifest.ragAffectingExtra ?? [])].sort(), D11_EXTRA);
});

// W-1 (05.3-SECURITY, quick-53): RAG_CONFIG_GATE is RAG-affecting, so lowering it is a recorded change that needs a reason.
const W1_GATE = 'RAG_CONFIG_GATE';

test('LANGFUSE_*, the Phase 5.3 switches other than RAG_CONFIG_GATE and the log and feedback switches are not RAG-affecting (D-11, W-1)', () => {
  const manifest = realManifest();
  assert.equal(manifest.vars.find((entry) => entry.name === W1_GATE)?.ragAffecting, true);
  const falseNames = [
    ...PHASE53_SWITCHES.filter((name) => name !== W1_GATE),
    'RAG_RETRIEVAL_LOG',
    'RAG_ANSWER_FEEDBACK',
    'RAG_REFUSAL_FEEDBACK',
    'RAG_EMBED_FEEDBACK',
    'RAG_DOMAIN_EXPERT_REVIEW',
  ];
  for (const entry of manifest.vars) {
    if (entry.name.startsWith('LANGFUSE_') || falseNames.includes(entry.name)) {
      assert.equal(entry.ragAffecting, false, entry.name);
    }
  }
});

test('the committed generated list equals the true entries plus ragAffectingExtra and omits the gate switches', () => {
  const manifest = realManifest();
  const expected = [
    ...new Set([
      ...manifest.vars.filter((entry) => entry.ragAffecting === true).map((entry) => entry.name),
      ...(manifest.ragAffectingExtra ?? []),
    ]),
  ].sort();
  const generated = JSON.parse(fs.readFileSync(path.join(REPO, GENERATED), 'utf8'));
  assert.deepEqual(generated.names, expected);
  assert.ok(generated.names.includes('RAG_BEHAVIOR_MODE'));
  for (const name of PHASE53_SWITCHES) assert.equal(generated.names.includes(name), name === W1_GATE, name);
});

test('fails with a manifest violation when a RAG_* entry omits ragAffecting', () => {
  const root = syntheticTree({
    raw: true,
    manifest: {
      schemaVersion: 1,
      vars: [{ name: 'RAG_PLACEHOLDER', status: 'legacy', knownGaps: ['config-server', 'config-ui', 'env-ts', 'init-env'] }],
    },
  });
  try {
    write(root, GENERATED, `${JSON.stringify({ names: [] }, null, 2)}\n`);
    const { code, out } = run(root);
    assert.equal(code, 1, out);
    assert.match(out, /RAG_PLACEHOLDER \[manifest\] .*ragAffecting/);
  } finally {
    cleanup(root);
  }
});

test('fails when ragAffecting is not a boolean on any entry', () => {
  const root = syntheticTree({
    manifest: {
      schemaVersion: 1,
      vars: [
        { name: 'RAG_PLACEHOLDER', status: 'legacy', knownGaps: ['config-server', 'config-ui', 'env-ts', 'init-env'], ragAffecting: 'yes' },
      ],
    },
  });
  try {
    const { code, out } = run(root);
    assert.equal(code, 1, out);
    assert.match(out, /RAG_PLACEHOLDER \[manifest\] .*ragAffecting/);
  } finally {
    cleanup(root);
  }
});

test('--write-rag-affecting writes the sorted union and the default run then passes', () => {
  const root = syntheticTree({
    manifest: {
      schemaVersion: 1,
      ragAffectingExtra: ['NEXT_PUBLIC_AI_PROVIDER'],
      vars: [
        { name: 'RAG_ZETA', status: 'legacy', knownGaps: ['config-server', 'config-ui', 'env-ts', 'init-env'], ragAffecting: true },
        { name: 'RAG_ALPHA', status: 'legacy', knownGaps: ['config-server', 'config-ui', 'env-ts', 'init-env'], ragAffecting: true },
        { name: 'RAG_OFF', status: 'legacy', knownGaps: ['config-server', 'config-ui', 'env-ts', 'init-env'], ragAffecting: false },
      ],
    },
  });
  try {
    fs.rmSync(path.join(root, GENERATED));
    const written = runArgs(root, ['--write-rag-affecting']);
    assert.equal(written.code, 0, written.out);
    const generated = JSON.parse(fs.readFileSync(path.join(root, GENERATED), 'utf8'));
    assert.deepEqual(generated, { names: ['NEXT_PUBLIC_AI_PROVIDER', 'RAG_ALPHA', 'RAG_ZETA'] });
    const { code, out } = run(root);
    assert.equal(code, 0, out);
  } finally {
    cleanup(root);
  }
});

test('the default run fails and names --write-rag-affecting when the generated list is stale or missing', () => {
  const root = syntheticTree({
    manifest: {
      schemaVersion: 1,
      vars: [{ name: 'RAG_ALPHA', status: 'legacy', knownGaps: ['config-server', 'config-ui', 'env-ts', 'init-env'], ragAffecting: true }],
    },
  });
  try {
    write(root, GENERATED, `${JSON.stringify({ names: [] }, null, 2)}\n`);
    const stale = run(root);
    assert.equal(stale.code, 1, stale.out);
    assert.match(stale.out, /rag-affecting\.generated\.json.*--write-rag-affecting/);
    fs.rmSync(path.join(root, GENERATED));
    const missing = run(root);
    assert.equal(missing.code, 1, missing.out);
    assert.match(missing.out, /--write-rag-affecting/);
  } finally {
    cleanup(root);
  }
});

const PHASE_62_DEFAULTS = {
  RAG_QUERY_DECOMPOSE_COMPLETENESS: 'true',
  RAG_QUERY_SUBQ_FILTERS: 'false',
  RAG_DECOMPOSED_ANSWER: 'true',
  RAG_TRANSLATION_GLOSSARY: 'false',
  RAG_LANGID_SIDECAR: 'false',
  RAG_MODEL_ROUTING: 'off',
  RAG_ROUTING_FAST_MODEL: 'anthropic/claude-haiku-5.5',
  RAG_ROUTING_QUALITY_MODEL: 'anthropic/claude-sonnet-5.5',
  RAG_SPECULATIVE_RETRIEVAL: 'false',
  RAG_QUERY_HISTORY_FALLBACK: 'true',
  RAG_WHATSAPP_HISTORY: 'false',
  RAG_SCOPE_GATE: 'false',
};
const PHASE_62_NAMES = Object.keys(PHASE_62_DEFAULTS);

test('the manifest lists the twelve Phase 6.2 names as managed and RAG-affecting (06.2 D-28)', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO, MANIFEST), 'utf8'));
  const byName = new Map(manifest.vars.map((entry) => [entry.name, entry]));
  for (const name of PHASE_62_NAMES) {
    assert.equal(byName.get(name)?.status, 'managed', name);
    assert.deepEqual(byName.get(name)?.knownGaps, [], name);
    assert.equal(byName.get(name)?.ragAffecting, true, name);
  }
});

test('fails when any Phase 6.2 name is removed from any single location', () => {
  for (const name of PHASE_62_NAMES) {
    for (const [relative, location] of [
      ['scripts/init-env.js', 'init-env'],
      ['src/lib/env.ts', 'env-ts'],
      ['scripts/config-server.js', 'config-server'],
      ['scripts/config-ui/index.html', 'config-ui'],
    ]) {
      const root = copyRealTree();
      try {
        removeName(root, relative, name);
        const { code, out } = run(root);
        assert.equal(code, 1, `${name} removed from ${location}: ${out}`);
        assert.match(out, new RegExp(`${name} \\[${location}\\] missing from this location`));
      } finally {
        cleanup(root);
      }
    }
  }
});

test('the Phase 6.2 defaults match D-28 and D-35 in init-env, env.ts and all three config-server templates', () => {
  const init = fs.readFileSync(path.join(REPO, 'scripts/init-env.js'), 'utf8');
  const envTs = fs.readFileSync(path.join(REPO, 'src/lib/env.ts'), 'utf8');
  const server = fs.readFileSync(path.join(REPO, 'scripts/config-server.js'), 'utf8');
  for (const [name, value] of Object.entries(PHASE_62_DEFAULTS)) {
    assert.match(init, new RegExp(`^${name}=${value.replace(/[.\\/]/g, '\\$&')}$`, 'm'), `init-env ${name}`);
    assert.ok(envTs.includes(`${name}: process.env.${name} || '${value}',`), `env.ts ${name}`);
    assert.deepEqual(templatesMissing(server, name), [], `config-server ${name}`);
    for (const [label, block] of templateBlocks(server)) {
      assert.ok(block.includes(`'${name}=${value}'`) || block.includes(`getEnvValue('${name}') || '${value}'`), `${label} template default for ${name}`);
    }
  }
});

function replaceIn(root, relative, from, to) {
  const full = path.join(root, relative);
  const text = fs.readFileSync(full, 'utf8');
  assert.ok(text.includes(from), `${relative} holds ${from}`);
  fs.writeFileSync(full, text.split(from).join(to));
}

test('fails and names the variable when a routing model id in a tracked location is not in the model lists (06.2 D-19)', () => {
  const cases = [
    ['scripts/init-env.js', 'init-env', 'RAG_ROUTING_FAST_MODEL=anthropic/claude-haiku-5.5', 'RAG_ROUTING_FAST_MODEL=vendor/not-listed', 'RAG_ROUTING_FAST_MODEL'],
    ['src/lib/env.ts', 'env-ts', "RAG_ROUTING_QUALITY_MODEL || 'anthropic/claude-sonnet-5.5'", "RAG_ROUTING_QUALITY_MODEL || 'vendor/not-listed'", 'RAG_ROUTING_QUALITY_MODEL'],
    ['scripts/config-server.js', 'config-server', "getEnvValue('RAG_ROUTING_FAST_MODEL') || 'anthropic/claude-haiku-5.5'", "getEnvValue('RAG_ROUTING_FAST_MODEL') || 'vendor/not-listed'", 'RAG_ROUTING_FAST_MODEL'],
  ];
  for (const [relative, location, from, to, name] of cases) {
    const root = copyRealTree();
    try {
      replaceIn(root, relative, from, to);
      const { code, out } = run(root);
      assert.equal(code, 1, `${location}: ${out}`);
      assert.match(out, new RegExp(`${name} \\[${location}\\] .*vendor/not-listed.* not in the OpenRouter model list`));
    } finally {
      cleanup(root);
    }
  }
});

test('fails when a routing model id names the auto entry or is empty in a tracked location', () => {
  for (const [to, pattern] of [
    ['RAG_ROUTING_QUALITY_MODEL=auto', /RAG_ROUTING_QUALITY_MODEL \[init-env\] .*must not be auto/],
    ['RAG_ROUTING_QUALITY_MODEL=', /RAG_ROUTING_QUALITY_MODEL \[init-env\] .*must name a listed model/],
  ]) {
    const root = copyRealTree();
    try {
      replaceIn(root, 'scripts/init-env.js', 'RAG_ROUTING_QUALITY_MODEL=anthropic/claude-sonnet-5.5', to);
      const { code, out } = run(root);
      assert.equal(code, 1, `${to}: ${out}`);
      assert.match(out, pattern);
    } finally {
      cleanup(root);
    }
  }
});

test('fails when .env.local sets a routing model id that is not in the model lists, and passes with a listed one', () => {
  const root = copyRealTree();
  try {
    const managed = JSON.parse(fs.readFileSync(path.join(root, MANIFEST), 'utf8'))
      .vars.filter((entry) => entry.status === 'managed')
      .map((entry) => `${entry.name}=`);
    const base = managed.filter((line) => !line.startsWith('RAG_ROUTING_')).join('\n');
    write(root, '.env.local', `${base}\nRAG_ROUTING_FAST_MODEL=anthropic/claude-haiku-5.5\nRAG_ROUTING_QUALITY_MODEL=vendor/not-listed\n`);
    const bad = run(root);
    assert.equal(bad.code, 1, bad.out);
    assert.match(bad.out, /RAG_ROUTING_QUALITY_MODEL \[env-local\] .*vendor\/not-listed.* not in the OpenRouter model list/);
    write(root, '.env.local', `${base}\nRAG_ROUTING_FAST_MODEL=anthropic/claude-haiku-5.5\nRAG_ROUTING_QUALITY_MODEL=anthropic/claude-sonnet-5.5\n`);
    const good = run(root);
    assert.doesNotMatch(good.out, /RAG_ROUTING_/);
  } finally {
    cleanup(root);
  }
});

// D-14 metadata rules (plan 07-18). Each fixture writes NAME=<template> into all four tracked files.

const LOADER = '<script src="rag-panels/rag-pipeline.js"></script>\n';

function metaTree(entries, { templates = {}, configUi, decision } = {}) {
  const lines = entries.map((entry) => `${entry.name}=${templates[entry.name] ?? entry.default ?? ''}`).join('\n') + '\n';
  const files = Object.fromEntries(TRACKED.map((f) => [f, lines]));
  if (configUi !== undefined) files['scripts/config-ui/index.html'] = configUi;
  const root = syntheticTree({ files, manifest: { schemaVersion: 1, vars: entries.map((e) => ({ status: 'managed', knownGaps: [], ...e })) } });
  if (decision) write(root, 'eval/decisions/04.1-retrieval-defaults.json', JSON.stringify(decision));
  return root;
}

const okBool = { name: 'RAG_META_SWITCH', group: 'retrieval', label: 'Meta switch', type: 'bool', requires: [], default: 'false' };

function metaRun(entries, options) {
  const root = metaTree(entries, options);
  try {
    return run(root);
  } finally {
    cleanup(root);
  }
}

test('metadata: a complete managed entry passes', () => {
  const { code, out } = metaRun([okBool]);
  assert.equal(code, 0, out);
});

test('metadata: a managed entry without group, label or type is reported', () => {
  for (const field of ['group', 'label', 'type']) {
    const entry = { ...okBool };
    delete entry[field];
    const { code, out } = metaRun([entry]);
    assert.equal(code, 1, field);
    assert.match(out, new RegExp(`RAG_META_SWITCH \\[manifest\\] missing metadata: ${field}`), field);
  }
});

test('metadata: type toggle is not a valid type', () => {
  const { code, out } = metaRun([{ ...okBool, type: 'toggle' }]);
  assert.equal(code, 1);
  assert.match(out, /RAG_META_SWITCH \[manifest\] invalid metadata type "toggle"/);
});

test('metadata: an enum without options and a string with options each report one violation', () => {
  const { code, out } = metaRun([
    { ...okBool, name: 'RAG_META_ENUM', type: 'enum', default: 'off' },
    { ...okBool, name: 'RAG_META_TEXT', type: 'string', default: '', options: ['a'] },
  ]);
  assert.equal(code, 1);
  assert.equal(out.split('\n').filter((l) => /^RAG_META_ENUM \[/.test(l)).length, 1, out);
  assert.equal(out.split('\n').filter((l) => /^RAG_META_TEXT \[/.test(l)).length, 1, out);
  assert.match(out, /RAG_META_ENUM \[manifest\] enum metadata needs options/);
  assert.match(out, /RAG_META_TEXT \[manifest\] options are allowed only on enum metadata/);
});

test('metadata: a bool default other than true or false is refused; the same switch as an off/on enum passes', () => {
  for (const value of ['on', 'off', '1', 'yes']) {
    const { code, out } = metaRun([{ ...okBool, default: value }]);
    assert.equal(code, 1, value);
    assert.match(out, /RAG_META_SWITCH \[manifest\] bool default must be true or false/, value);
  }
  const { code, out } = metaRun([{ ...okBool, type: 'enum', options: ['off', 'on'], default: 'off' }]);
  assert.equal(code, 0, out);
});

test('metadata: an empty bool default passes only while the init-env.js template is empty', () => {
  assert.equal(metaRun([{ ...okBool, default: '' }]).code, 0);
  const { code, out } = metaRun([{ ...okBool, default: '' }], { templates: { RAG_META_SWITCH: 'true' } });
  assert.equal(code, 1);
  assert.match(out, /RAG_META_SWITCH \[manifest\] default differs from init-env\.js/);
});

test('metadata: help must be a non-empty single-line string; no help passes', () => {
  for (const help of ['', 42, 'first line\nsecond line']) {
    const { code, out } = metaRun([{ ...okBool, help }]);
    assert.equal(code, 1, JSON.stringify(help));
    assert.equal(out.split('\n').filter((l) => /^RAG_META_SWITCH \[/.test(l)).length, 1, out);
    assert.match(out, /RAG_META_SWITCH \[manifest\] help must be a non-empty single-line string/);
  }
  assert.equal(metaRun([{ ...okBool, help: 'One plain line.' }]).code, 0);
});

test('metadata: requires naming an unknown variable is reported; a known name with a value passes', () => {
  const { code, out } = metaRun([{ ...okBool, requires: ['RAG_META_MISSING=v2'] }]);
  assert.equal(code, 1);
  assert.match(out, /RAG_META_SWITCH \[manifest\] requires names an unknown variable RAG_META_MISSING/);
  const other = { ...okBool, name: 'RAG_META_MODE', type: 'enum', options: ['legacy', 'v2'], default: 'legacy' };
  assert.equal(metaRun([other, { ...okBool, requires: ['RAG_META_MODE=v2'] }]).code, 0);
  const bad = metaRun([other, { ...okBool, requires: ['RAG_META_MODE=v3'] }]);
  assert.equal(bad.code, 1);
  assert.match(bad.out, /RAG_META_SWITCH \[manifest\] requires RAG_META_MODE=v3, which is not one of its options/);
});

test('metadata: url and secret entries need a provider', () => {
  const { code, out } = metaRun([
    { ...okBool, name: 'RAG_META_URL', type: 'url', default: '' },
    { ...okBool, name: 'RAG_META_API_KEY', type: 'secret', default: '' },
  ]);
  assert.equal(code, 1);
  assert.match(out, /RAG_META_URL \[manifest\] missing metadata: provider/);
  assert.match(out, /RAG_META_API_KEY \[manifest\] missing metadata: provider/);
  assert.equal(metaRun([{ ...okBool, name: 'RAG_META_URL', type: 'url', default: '', provider: 'sidecar' }]).code, 0);
});

test('metadata: a default that differs from init-env.js, an enum default outside its options and a filled secret default are reported', () => {
  const differs = metaRun([{ ...okBool, default: 'true' }], { templates: { RAG_META_SWITCH: 'false' } });
  assert.equal(differs.code, 1);
  assert.match(differs.out, /RAG_META_SWITCH \[manifest\] default differs from init-env\.js \("true" vs "false"\)/);
  const outside = metaRun([{ ...okBool, type: 'enum', options: ['off', 'on'], default: 'auto' }]);
  assert.equal(outside.code, 1);
  assert.match(outside.out, /RAG_META_SWITCH \[manifest\] enum default must be one of its options/);
  const secret = metaRun([{ ...okBool, name: 'RAG_META_API_KEY', type: 'secret', provider: 'sidecar', default: 'placeholder' }]);
  assert.equal(secret.code, 1);
  assert.match(secret.out, /RAG_META_API_KEY \[manifest\] secret default must be empty/);
});

test('metadata: an implicit-in-templates name of a flipped 04.1 decision must have an empty default (04.1 D-25)', () => {
  const pipeline = { ...okBool, name: 'RAG_PIPELINE', type: 'enum', options: ['legacy', 'v2'] };
  const decision = { status: 'flip', defaults: { RAG_PIPELINE: 'v2' }, implicit_in_templates: ['RAG_PIPELINE'] };
  assert.equal(metaRun([{ ...pipeline, default: '' }], { decision }).code, 0);
  const { code, out } = metaRun([{ ...pipeline, default: 'v2' }], { decision, templates: { RAG_PIPELINE: 'v2' } });
  assert.equal(code, 1);
  assert.equal(out.split('\n').filter((l) => /^RAG_PIPELINE \[/.test(l)).length, 1, out);
  assert.match(out, /RAG_PIPELINE \[manifest\] default must be empty: implicit in templates \(04\.1 D-25\)/);
  const notFlipped = { ...decision, status: 'not_flipped' };
  assert.equal(metaRun([{ ...pipeline, default: 'legacy' }], { decision: notFlipped }).code, 0);
});

test('metadata: the type must agree with config-server secret detection for the name', () => {
  const keyAsString = metaRun([{ ...okBool, name: 'RAG_META_API_KEY', type: 'string', default: '' }]);
  assert.equal(keyAsString.code, 1);
  assert.match(keyAsString.out, /RAG_META_API_KEY \[manifest\] name is detected as a secret, so metadata type must be secret/);
  const plainAsSecret = metaRun([{ ...okBool, name: 'RAG_META_PLAIN', type: 'secret', provider: 'sidecar', default: '' }]);
  assert.equal(plainAsSecret.code, 1);
  assert.match(plainAsSecret.out, /RAG_META_PLAIN \[manifest\] metadata type secret but the name is not detected as a secret/);
});

test('metadata: a legacy entry without metadata reports nothing', () => {
  const root = syntheticTree({
    files: Object.fromEntries(TRACKED.map((f) => [f, 'RAG_META_OLD=1\n'])),
    manifest: { schemaVersion: 1, vars: [{ name: 'RAG_META_OLD', status: 'legacy', knownGaps: [] }] },
  });
  try {
    const { code, out } = run(root);
    assert.equal(code, 0, out);
  } finally {
    cleanup(root);
  }
});

test('metadata: with the rag-pipeline.js loader a complete entry needs no literal in index.html', () => {
  const generated = metaRun([okBool], { configUi: LOADER });
  assert.equal(generated.code, 0, generated.out);
  const noLoader = metaRun([okBool], { configUi: '<div></div>\n' });
  assert.equal(noLoader.code, 1);
  assert.match(noLoader.out, /RAG_META_SWITCH \[config-ui\] missing from this location/);
  const incomplete = { ...okBool };
  delete incomplete.label;
  const partial = metaRun([incomplete], { configUi: LOADER });
  assert.equal(partial.code, 1);
  assert.match(partial.out, /RAG_META_SWITCH \[config-ui\] missing from this location/);
});

test('metadata: every managed entry of the real manifest is complete and on/off switches are enums', () => {
  const manifest = realManifest();
  const incomplete = manifest.vars
    .filter((v) => v.status === 'managed' && !(v.group && v.label && v.type && 'default' in v))
    .map((v) => v.name);
  assert.deepEqual(incomplete, []);
  const byName = new Map(manifest.vars.map((v) => [v.name, v]));
  for (const name of ['RAG_INGEST_ASYNC', 'RAG_EMBEDDING_PROFILES', 'RAG_PARSE_ESCALATION']) {
    assert.equal(byName.get(name).type, 'enum', name);
  }
  assert.deepEqual(byName.get('RAG_INGEST_ASYNC').options, ['off', 'on']);
  assert.deepEqual(byName.get('RAG_PARSE_ESCALATION').options, ['on', 'off']);
  assert.match(byName.get('RAG_EVAL_ENDPOINT_ENABLED').help, /document content/);
  assert.match(byName.get('RAG_INJECTION_LAKERA').help, /third party/);
});

function vendorEntry(overrides = {}) {
  return {
    vendor: 'other-vendor',
    name: 'Other vendor',
    hosts: ['api.example.com'],
    content: ['query'],
    switch: null,
    opt_in: true,
    multi_tenant: 'allowed',
    retention: 'to_verify',
    training: 'to_verify',
    providers: [],
    ...overrides,
  };
}

const acmeKey = { name: 'RAG_ACME_API_KEY', group: 'retrieval', label: 'Acme key', type: 'secret', requires: [], default: '', provider: 'acme' };
const acmeUrl = { name: 'RAG_ACME_URL', group: 'retrieval', label: 'Acme URL', type: 'url', requires: [], default: '', provider: 'acme' };

function inventoryRun(entries, vendors) {
  const root = metaTree(entries);
  if (vendors !== undefined) write(root, VENDOR_INVENTORY, JSON.stringify({ schema_version: 1, vendors }));
  try {
    return run(root);
  } finally {
    cleanup(root);
  }
}

test('vendor inventory: a managed secret whose provider has no inventory entry is reported (D-20)', () => {
  const { code, out } = inventoryRun([acmeKey], [vendorEntry()]);
  assert.equal(code, 1, out);
  assert.match(out, /RAG_ACME_API_KEY \[manifest\] provider acme has no vendor data-flow entry/);
});

test('vendor inventory: a managed url is checked too, and a missing inventory reports the provider', () => {
  const { code, out } = inventoryRun([acmeUrl]);
  assert.equal(code, 1, out);
  assert.match(out, /RAG_ACME_URL \[manifest\] provider acme has no vendor data-flow entry/);
});

test('vendor inventory: an entry naming the provider as its vendor id or in providers passes', () => {
  assert.equal(inventoryRun([acmeKey, acmeUrl], [vendorEntry({ vendor: 'acme' })]).code, 0);
  const viaProviders = inventoryRun([acmeKey], [vendorEntry({ providers: ['acme'] })]);
  assert.equal(viaProviders.code, 0, viaProviders.out);
});

test('vendor inventory: in-deployment providers (app, sidecar, webhook) need no entry', () => {
  for (const provider of ['app', 'sidecar', 'webhook']) {
    const { code, out } = inventoryRun([{ ...acmeKey, provider }], [vendorEntry()]);
    assert.equal(code, 0, `${provider}: ${out}`);
  }
});

test('vendor inventory: an unreadable inventory is a violation', () => {
  const root = metaTree([acmeKey]);
  write(root, VENDOR_INVENTORY, '{ not json');
  try {
    const { code, out } = run(root);
    assert.equal(code, 1);
    assert.match(out, /vendor-data-flow\.json is not valid JSON/);
  } finally {
    cleanup(root);
  }
});

test('vendor inventory: every managed url and secret provider of the real repository has an entry', () => {
  const root = copyRealTree();
  try {
    const { out } = run(root);
    assert.doesNotMatch(out, /has no vendor data-flow entry/);
  } finally {
    cleanup(root);
  }
});

// Plan 07-45: the two revision-4 switches (LANG-11 rollouts, OBS-03 language confidence).
const REVISION4 = {
  RAG_ROLLOUTS: { type: 'bool', default: 'false', options: undefined },
  RAG_LANG_CONFIDENCE: { type: 'enum', default: 'mapped', options: ['mapped', 'calibrated'] },
};

test('revision 4: both switches are managed with D-14 metadata and today-preserving defaults', () => {
  const vars = new Map(JSON.parse(fs.readFileSync(path.join(REPO, MANIFEST), 'utf8')).vars.map((v) => [v.name, v]));
  for (const [name, want] of Object.entries(REVISION4)) {
    const entry = vars.get(name);
    assert.ok(entry, `${name} in the manifest`);
    assert.equal(entry.status, 'managed', name);
    assert.deepEqual(entry.knownGaps, [], name);
    assert.equal(entry.group, 'data', name);
    assert.ok(entry.label, name);
    assert.equal(entry.type, want.type, name);
    assert.equal(entry.default, want.default, name);
    assert.deepEqual(entry.options, want.options, name);
    assert.deepEqual(entry.requires, [], name);
  }
  const server = fs.readFileSync(path.join(REPO, 'scripts/config-server.js'), 'utf8');
  for (const name of Object.keys(REVISION4)) {
    assert.ok(server.split(name).length - 1 >= 3, `${name} in the three config-server templates`);
    for (const relative of ['scripts/init-env.js', 'src/lib/env.ts']) {
      assert.ok(fs.readFileSync(path.join(REPO, relative), 'utf8').includes(name), `${name} in ${relative}`);
    }
  }
  const initEnv = fs.readFileSync(path.join(REPO, 'scripts/init-env.js'), 'utf8');
  assert.match(initEnv, /^RAG_ROLLOUTS=false$/m);
  assert.match(initEnv, /^RAG_LANG_CONFIDENCE=mapped$/m);
});

test('revision 4: dropping the options of RAG_LANG_CONFIDENCE reports exactly that entry', () => {
  const root = copyRealTree();
  try {
    editManifest(root, (manifest) => {
      delete manifest.vars.find((v) => v.name === 'RAG_LANG_CONFIDENCE').options;
    });
    const { code, out } = run(root);
    assert.equal(code, 1, out);
    const violations = out.split('\n').filter((line) => /^[A-Z_]+ \[/.test(line) || /^- \[/.test(line));
    assert.ok(violations.length > 0, out);
    for (const line of violations) assert.match(line, /^RAG_LANG_CONFIDENCE \[/, out);
    assert.ok(violations.some((line) => line.startsWith('RAG_LANG_CONFIDENCE [manifest] enum metadata needs options')), out);
  } finally {
    cleanup(root);
  }
});
