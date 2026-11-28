import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkVercelIgnoreImports, extractSpecifiers, isIgnored, parseIgnore } from '../ci/check-vercel-ignore-imports.mjs';

function fixture(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vercel-ignore-'));
  for (const [rel, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), content);
  }
  return root;
}

const IGNORE = 'scripts/\ntests/\n*.test.ts\nREADME.md\n';

test('ignore rules follow gitignore semantics', () => {
  const rules = parseIgnore('scripts/\n*.test.ts\n.github/\nnpm-debug.log*\n!scripts/keep.js\n');
  assert.equal(isIgnored(rules, 'scripts/rag/a.js'), true);
  assert.equal(isIgnored(rules, 'src/scripts/a.ts'), true);
  assert.equal(isIgnored(rules, 'src/lib/a.test.ts'), true);
  assert.equal(isIgnored(rules, 'src/lib/a.ts'), false);
  assert.equal(isIgnored(rules, 'config/rag/a.cjs'), false);
  assert.equal(isIgnored(rules, 'npm-debug.log.1'), true);
  assert.equal(isIgnored(parseIgnore('scripts/\n'), 'scripts'), false);
});

test('extracts static, type, dynamic and require specifiers', () => {
  const specs = extractSpecifiers(
    "import a from './a';\nimport type { B } from '../b.js';\nexport * from './c';\nimport './d';\nconst e = await import('./e');\nconst f = require('./f.cjs');\n",
  );
  assert.deepEqual(specs.sort(), ['../b.js', './a', './c', './d', './e', './f.cjs']);
});

test('flags a src import into an ignored path, also transitively and through @/', () => {
  const root = fixture({
    '.vercelignore': IGNORE,
    'src/lib/cli.ts': "import { x } from '../../scripts/rag/ctx.js';\n",
    'src/lib/ok.ts': "import { y } from '@/lib/via';\n",
    'src/lib/via.ts': "export * from '../../config/shared.cjs';\n",
    'config/shared.cjs': "module.exports = require('../scripts/inner.js');\n",
    'scripts/rag/ctx.js': 'module.exports = {};\n',
    'scripts/inner.js': 'module.exports = {};\n',
  });
  const result = checkVercelIgnoreImports(root);
  assert.equal(result.ok, false);
  assert.deepEqual(
    result.violations.map((v) => `${v.file} -> ${v.target}`).sort(),
    ['config/shared.cjs -> scripts/inner.js', 'src/lib/cli.ts -> scripts/rag/ctx.js'],
  );
});

test('passes when shared code lives outside ignored paths; ignored src tests are skipped', () => {
  const root = fixture({
    '.vercelignore': IGNORE,
    'src/lib/cli.ts': "import { x } from '../../config/rag/ctx.cjs';\n",
    'src/lib/cli.test.ts': "import { t } from '../../tests/helpers/t';\n",
    'config/rag/ctx.cjs': "module.exports = require('./other.cjs');\n",
    'config/rag/other.cjs': 'module.exports = {};\n',
  });
  assert.deepEqual(checkVercelIgnoreImports(root).violations, []);
});
