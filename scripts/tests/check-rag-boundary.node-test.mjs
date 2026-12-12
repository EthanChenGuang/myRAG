import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as boundary from '../ci/check-rag-boundary.mjs';
import { ALLOWLIST, RULES, checkBoundary, stripComments } from '../ci/check-rag-boundary.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCRIPT = path.join(ROOT, 'scripts', 'ci', 'check-rag-boundary.mjs');

function makeRoot(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rag-boundary-'));
  for (const [rel, text] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text);
  }
  return dir;
}

function rulesFor(files) {
  const root = makeRoot(files);
  return checkBoundary(root).map((v) => `${v.file}:${v.rule}`);
}

// The writer tests below fix the writer rules; content-table-read (D-15) also flags these fixture reads and has its own tests.
function writerRulesFor(files) {
  return rulesFor(files).filter((v) => !v.endsWith(':content-table-read'));
}

function ruleIds(files) {
  const root = makeRoot(files);
  return checkBoundary(root).map((v) => v.rule);
}

test('exports a rule list with unique ids and an allow-list naming every exemption', () => {
  const ids = RULES.map((r) => r.id);
  assert.ok(ids.length >= 7);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of [
    'embeddings-call',
    'retrieval-rpc',
    'retired-module',
    'deep-import',
    'vector-or-rerank-client',
    'mint-scope',
    'voice-agent-rpc',
    'mint-access-scope',
    'access-rpc',
    'access-admin-rpc',
    'retrieve-endpoint',
    'retrieve-token-mint',
    'retrieve-token-secret',
    'python-retrieval-rpc',
  ]) {
    assert.ok(ids.includes(id), `missing rule ${id}`);
  }
  const allowed = ALLOWLIST.map((a) => a.path);
  assert.ok(allowed.includes('tests/'));
  assert.ok(allowed.includes('eval/harness/'));
  assert.ok(allowed.includes('scripts/tests/'));
  assert.ok(allowed.includes('scripts/rag/reprocess-documents.js'));
  assert.ok(allowed.includes('scripts/rag/bench/lexical-scale-cutoff-mix.mts'));
});

test('embeddings-call: flagged outside src/lib/rag and allowed inside', () => {
  const code = "const r = await openai.embeddings.create({ input: 'x' });\n";
  assert.deepEqual(rulesFor({ 'src/app/x/route.ts': code }), ['src/app/x/route.ts:embeddings-call']);
  assert.deepEqual(rulesFor({ 'src/lib/rag/embeddings/x.ts': code }), []);
});

test('embeddings-call: a mention inside a comment is ignored', () => {
  assert.deepEqual(rulesFor({ 'src/lib/a.ts': '// openai.embeddings.create( is banned here\nexport const a = 1;\n' }), []);
});

test('retrieval-rpc: single-line, multi-line double-quote and template-literal forms', () => {
  const files = {
    'src/lib/a.ts': "const r = await db.rpc('match_document_chunks', args);\n",
    'src/lib/b.ts': 'const r = await db.rpc(\n  "hybrid_search",\n  args,\n);\n',
    'src/lib/c.ts': 'const r = await db.rpc(`search_chunks_by_keywords`, args);\n',
  };
  const out = rulesFor(files).sort();
  assert.deepEqual(out, [
    'src/lib/a.ts:retrieval-rpc',
    'src/lib/b.ts:retrieval-rpc',
    'src/lib/c.ts:retrieval-rpc',
  ]);
  assert.deepEqual(rulesFor({ 'src/lib/rag/backend/x.ts': files['src/lib/a.ts'] }), []);
});

test('retrieval-rpc: the attribute resolver and the value read are pipeline-only', () => {
  const files = {
    'src/app/api/a/route.ts': "const r = await db.rpc('rag_attribute_documents', args);\n",
    'src/lib/b.ts': 'const r = await db.rpc(\n  "rag_attribute_filter_values",\n  args,\n);\n',
  };
  assert.deepEqual(rulesFor(files).sort(), ['src/app/api/a/route.ts:retrieval-rpc', 'src/lib/b.ts:retrieval-rpc']);
  assert.deepEqual(rulesFor({ 'src/lib/rag/retrieval/attributes.ts': files['src/app/api/a/route.ts'] }), []);
  assert.deepEqual(rulesFor({ 'src/lib/a.ts': "await db.rpc('rag_attribute_definitions_for', {});\n" }), []);
});

test('retrieval-rpc: unrelated rpc names are not flagged under src', () => {
  assert.deepEqual(rulesFor({ 'src/lib/a.ts': "await db.rpc('increment_counter', {});\n" }), []);
});

test('finetune-export-rpc: rag_finetune_export_vectors is callable only under src/lib/rag', () => {
  const code = "const r = await db.rpc('rag_finetune_export_vectors', { p_tenant_key: 's:default' });\n";
  const multi = 'const r = await db.rpc(\n  `rag_finetune_export_vectors`,\n  args,\n);\n';
  assert.deepEqual(rulesFor({ 'src/app/x/route.ts': code, 'scripts/x.mjs': multi }).sort(), [
    'scripts/x.mjs:finetune-export-rpc',
    'src/app/x/route.ts:finetune-export-rpc',
  ]);
  assert.deepEqual(rulesFor({ 'src/lib/rag/finetune/export-vectors.ts': code }), []);
  assert.deepEqual(rulesFor({ 'src/lib/a.ts': "await db.rpc('rag_finetune_list_consent', {});\n" }), []);
});

test('source-recheck-rpc: rag_source_recheck called outside src/lib/rag is flagged; inside it is allowed (RET-14)', () => {
  const code = "const r = await db.rpc('rag_source_recheck', { p_tenant_key: key, p_chunk_ids: ids });\n";
  const multiLine = 'const r = await db.rpc(\n  "rag_source_recheck",\n  args,\n);\n';
  assert.deepEqual(rulesFor({ 'src/app/api/x/route.ts': code, 'src/lib/other.ts': multiLine }).sort(), [
    'src/app/api/x/route.ts:source-recheck-rpc',
    'src/lib/other.ts:source-recheck-rpc',
  ]);
  assert.deepEqual(rulesFor({ 'src/lib/rag/retrieval/source-recheck.ts': code }), []);
  assert.deepEqual(rulesFor({ 'src/lib/a.ts': "await db.rpc('rag_source_recheck_report', {});\n// db.rpc('rag_source_recheck')\n" }), []);
});

test('purge-rpc: rag_purge_* called outside src/lib/rag/ingest/purge.ts is flagged; inside it is allowed (D-11)', () => {
  const code = "const r = await db.rpc('rag_purge_lineage', { p_tenant_key: key, p_lineage_id: id });\n";
  const multiLine = 'const r = await admin.rpc(\n  `rag_purge_verify`,\n  args,\n);\n';
  assert.deepEqual(rulesFor({ 'src/app/api/rag/admin/purges/route.ts': code, 'src/lib/rag/ingest/soft-delete.ts': multiLine }).sort(), [
    'src/app/api/rag/admin/purges/route.ts:purge-rpc',
    'src/lib/rag/ingest/soft-delete.ts:purge-rpc',
  ]);
  assert.deepEqual(rulesFor({ 'src/lib/rag/ingest/purge.ts': code + multiLine }), []);
  assert.deepEqual(rulesFor({ 'src/lib/a.ts': "await db.rpc('rag_purge_old_rows_report', {});\n// db.rpc('rag_purge_lineage')\n" }).filter((v) => v.endsWith(':purge-rpc')), [
    'src/lib/a.ts:purge-rpc',
  ]);
  assert.deepEqual(rulesFor({ 'src/lib/rag/feedback-loop/purge.ts': "await client.rpc('rag_purge_retrieval_log', args);\n" }), []);
});

test('retired-module: alias and relative imports fail', () => {
  const files = {
    'src/app/a.ts': "import { x } from '@/lib/enhanced-rag-retrieval';\n",
    'src/app/b.ts': "import { y } from '../lib/reranker-local';\n",
    'src/app/c.ts': "import { z } from '@/lib/thinking-rag-enhancer';\n",
    'src/lib/d.ts': "import { w } from './bm25-scorer';\n",
  };
  assert.deepEqual(rulesFor(files).sort(), [
    'src/app/a.ts:retired-module',
    'src/app/b.ts:retired-module',
    'src/app/c.ts:retired-module',
    'src/lib/d.ts:retired-module',
  ]);
});

test('retired-module: same file names inside src/lib/rag stay legal', () => {
  assert.deepEqual(rulesFor({ 'src/lib/rag/rerank/a.ts': "import { x } from './reranker-local';\n" }), []);
});

test('deep-import: a path below @/lib/rag fails, the public index passes', () => {
  assert.deepEqual(
    rulesFor({ 'src/app/a.ts': "import { x } from '@/lib/rag/legacy/enhanced-retrieval';\n" }),
    ['src/app/a.ts:deep-import'],
  );
  assert.deepEqual(rulesFor({ 'src/app/b.ts': "import { x } from '@/lib/rag';\n" }), []);
  assert.deepEqual(rulesFor({ 'src/app/c.ts': "import { x } from '@/lib/rag/index';\n" }), []);
});

test('deep-import: the generated client texts module may be imported, nothing else below lang', () => {
  assert.deepEqual(rulesFor({ 'src/lib/chat/a.ts': "import { FIXED_TEXTS } from '@/lib/rag/lang/texts.generated';\n" }), []);
  assert.deepEqual(
    rulesFor({ 'src/lib/chat/b.ts': "import { fixedText } from '@/lib/rag/lang/texts';\n" }),
    ['src/lib/chat/b.ts:deep-import'],
  );
});

test('deep-import: the shared config-gate CommonJS files may be required, nothing else below them', () => {
  assert.deepEqual(
    rulesFor({ 'scripts/a.js': "const { isSecretName } = require('../src/lib/rag/config-gate/secret-name.cjs');\n" }),
    [],
  );
  assert.deepEqual(
    rulesFor({ 'src/app/b.ts': "import { ragSettingsHash } from '@/lib/rag/config-gate/settings-hash';\n" }),
    ['src/app/b.ts:deep-import'],
  );
  assert.deepEqual(
    rulesFor({ 'scripts/c.js': "const x = require('../src/lib/rag/config-gate/nested/other.cjs');\n" }),
    ['scripts/c.js:deep-import'],
  );
});

test('vector-or-rerank-client: client packages and AI SDK embed/embedMany/rerank fail', () => {
  const files = {
    'src/lib/c.ts': "import { CohereClient } from 'cohere-ai';\n",
    'src/lib/d.ts': "import { VoyageAIClient } from 'voyageai';\n",
    'src/lib/e.ts': "import { embed } from 'ai';\n",
    'src/lib/f.ts': "import { streamText, embedMany } from 'ai';\n",
    'src/lib/g.ts': "import {\n  rerank,\n} from 'ai';\n",
  };
  const out = rulesFor(files).sort();
  assert.equal(out.length, 5);
  assert.ok(out.every((entry) => entry.endsWith(':vector-or-rerank-client')));
});

test('vector-or-rerank-client: streamText from ai is fine, and the rule is inactive inside src/lib/rag', () => {
  assert.deepEqual(rulesFor({ 'src/lib/a.ts': "import { streamText } from 'ai';\n" }), []);
  assert.deepEqual(rulesFor({ 'src/lib/rag/embeddings/a.ts': "import { embedMany } from 'ai';\n" }), []);
});

test('vector-store-client: the vector-store packages are their own list, apart from the reranker clients', () => {
  assert.deepEqual((boundary.VECTOR_STORE_PACKAGES ?? []).slice().sort(), [
    '@qdrant/js-client-rest',
    '@qdrant/qdrant-js',
    '@weaviate/core',
    '@weaviate/node',
    '@weaviate/web',
    'weaviate-client',
    'weaviate-ts-client',
  ]);
  assert.deepEqual(boundary.VECTOR_OR_RERANK_PACKAGES.slice().sort(), ['cohere-ai', 'voyageai']);
  assert.ok(RULES.some((r) => r.id === 'vector-store-client'));
});

test('vector-store-client: the Qdrant client is allowed only in the qdrant adapter and sync folders', () => {
  const code = "import { QdrantClient } from '@qdrant/js-client-rest';\nexport const c = QdrantClient;\n";
  assert.deepEqual(rulesFor({ 'src/lib/rag/backend/qdrant/client.ts': code }), []);
  assert.deepEqual(rulesFor({ 'src/lib/rag/sync/qdrant.ts': code }), []);
  assert.deepEqual(rulesFor({ 'src/lib/rag/v2/x.ts': code }), ['src/lib/rag/v2/x.ts:vector-store-client']);
  assert.deepEqual(rulesFor({ 'src/app/api/x/route.ts': code }), ['src/app/api/x/route.ts:vector-store-client']);
  assert.deepEqual(rulesFor({ 'src/lib/rag/backend/weaviate/q.ts': code }), []);
});

test('vector-store-client: the Weaviate client is refused in src/lib/rag/backend outside weaviate/', () => {
  const code = "import weaviate from '@weaviate/node';\nexport const w = weaviate;\n";
  assert.deepEqual(rulesFor({ 'src/lib/rag/backend/weaviate/client.ts': code }), []);
  assert.deepEqual(rulesFor({ 'src/lib/rag/sync/weaviate.ts': code }), []);
  assert.deepEqual(rulesFor({ 'src/lib/rag/backend/registry.ts': code }), ['src/lib/rag/backend/registry.ts:vector-store-client']);
  assert.deepEqual(rulesFor({ 'src/lib/rag/backend/weaviate-x.ts': code }), ['src/lib/rag/backend/weaviate-x.ts:vector-store-client']);
});

test('vector-store-client: every listed name, deep paths and require are refused outside the three folders', () => {
  const files = {
    'src/lib/rag/v2/a.ts': "import { x } from '@weaviate/core';\n",
    'src/lib/rag/v2/b.ts': "import { x } from '@weaviate/web';\n",
    'src/lib/rag/v2/c.ts': "import weaviate from 'weaviate-client';\n",
    'src/lib/rag/v2/d.ts': "import weaviate from 'weaviate-ts-client';\n",
    'src/lib/rag/v2/e.ts': "import { QdrantClient } from '@qdrant/qdrant-js';\n",
    'src/lib/rag/v2/f.ts': "import x from '@weaviate/node/dist/x';\n",
    'src/lib/rag/v2/g.ts': "const q = require('@qdrant/js-client-rest');\n",
    'src/lib/rag/v2/h.ts': "const w = await import('@weaviate/node');\n",
    'scripts/rag/i.mjs': "import { QdrantClient } from '@qdrant/js-client-rest';\n",
  };
  const out = rulesFor(files).sort();
  assert.equal(out.length, 9);
  assert.ok(out.every((entry) => entry.endsWith(':vector-store-client')));
});

test('vector-store-client: look-alike names and the reranker clients keep their old behaviour', () => {
  assert.deepEqual(rulesFor({ 'src/lib/rag/v2/a.ts': "import x from '@weaviate/nodex';\n" }), []);
  assert.deepEqual(rulesFor({ 'src/lib/rag/rerank/a.ts': "import { CohereClient } from 'cohere-ai';\n" }), []);
  assert.deepEqual(rulesFor({ 'src/lib/rag/rerank/b.ts': "import { VoyageAIClient } from 'voyageai';\n" }), []);
  assert.deepEqual(rulesFor({ 'src/lib/c.ts': "import { CohereClient } from 'cohere-ai';\n" }), ['src/lib/c.ts:vector-or-rerank-client']);
});

test('mint-scope: only the mintScope binding is restricted outside src/lib/rag/tenant', () => {
  assert.deepEqual(
    rulesFor({ 'src/lib/rag/context/x.ts': "import { mintScope } from '../tenant/scope';\n" }),
    ['src/lib/rag/context/x.ts:mint-scope'],
  );
  assert.deepEqual(
    rulesFor({ 'src/lib/rag/tenant/voice.ts': "import { mintScope, type TenantScope } from './scope';\n" }),
    [],
  );
  assert.deepEqual(
    rulesFor({ 'src/lib/rag/context/y.ts': "import { isTenantScope, scopeKey } from '../tenant/scope';\n" }),
    [],
  );
  assert.deepEqual(
    rulesFor({ 'src/lib/rag/context/z.ts': "import {\n  scopeKey,\n  mintScope as mint,\n} from '../tenant/scope';\n" }),
    ['src/lib/rag/context/z.ts:mint-scope'],
  );
});

test('mint-scope: re-exports and require destructuring of mintScope are caught too', () => {
  const out = ruleIds({
    'src/lib/rag/index.ts': "export { mintScope } from './tenant/scope';\n",
    'scripts/x.js': "const { mintScope } = require('../src/lib/rag/tenant/scope');\n",
  });
  assert.deepEqual(out.filter((r) => r === 'mint-scope').length, 2);
});

test('exempt paths: tests/, eval/harness/ and the offline re-embed script are skipped', () => {
  const bad = "import { mintScope } from '@/lib/rag/tenant/scope';\nawait db.rpc('match_documents', {});\nawait o.embeddings.create({});\n";
  assert.deepEqual(
    rulesFor({
      'tests/rag/a.test.ts': bad,
      'eval/harness/b.mts': bad,
      'scripts/rag/reprocess-documents.js': bad,
    }),
    [],
  );
  assert.ok(rulesFor({ 'scripts/rag/other-script.js': bad }).length >= 3);
});

test('voice-agent/src: any .rpc( and embeddings.create( fail', () => {
  const out = rulesFor({
    'voice-agent/src/a.ts': "await supabase.rpc('anything', {});\n",
    'voice-agent/src/b.ts': 'await o.embeddings.create({});\n',
  }).sort();
  assert.deepEqual(out, ['voice-agent/src/a.ts:voice-agent-rpc', 'voice-agent/src/b.ts:embeddings-call']);
});

test('node_modules, .next and dist are not scanned', () => {
  assert.deepEqual(
    rulesFor({
      'src/node_modules/p/a.ts': 'await o.embeddings.create({});\n',
      'src/.next/a.ts': 'await o.embeddings.create({});\n',
      'scripts/dist/a.js': 'await o.embeddings.create({});\n',
    }),
    [],
  );
});

test('violations carry file, 1-based line and rule id', () => {
  const root = makeRoot({ 'src/lib/a.ts': "const a = 1;\n\nawait db.rpc('match_x', {});\n" });
  const [v] = checkBoundary(root);
  assert.equal(v.file, 'src/lib/a.ts');
  assert.equal(v.line, 3);
  assert.equal(v.rule, 'retrieval-rpc');
});

test('CLI exits 1 with file:line and rule on violations and 0 on a clean root', () => {
  const bad = makeRoot({ 'src/app/x/route.ts': 'await o.embeddings.create({});\n' });
  const failed = spawnSync(process.execPath, [SCRIPT, '--root', bad], { encoding: 'utf8' });
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /src\/app\/x\/route\.ts:1 \[embeddings-call\]/);
  const clean = makeRoot({ 'src/app/x/route.ts': "import { x } from '@/lib/rag';\n" });
  const passed = spawnSync(process.execPath, [SCRIPT, '--root', clean], { encoding: 'utf8' });
  assert.equal(passed.status, 0);
});

test('the real tree has no boundary violations', () => {
  assert.deepEqual(checkBoundary(ROOT), []);
});

test('exports the Phase 3 rule ids alongside the Phase 2 rules', () => {
  const ids = RULES.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['chunk-writer', 'document-insert', 'writer-rpc', 'doc-type-branching']) {
    assert.ok(ids.includes(id), `missing rule ${id}`);
  }
});

test('chunk-writer: insert, update and upsert on document_chunks fail outside src/lib/rag/ingest', () => {
  const files = {
    'src/app/api/x/route.ts': "await admin.from('document_chunks').insert(rows);\n",
    'src/app/api/y/route.ts': 'await admin\n  .from("document_chunks")\n  .update({ status: \'ready\' })\n  .eq(\'id\', id);\n',
    'src/lib/z.ts': 'await admin.from(`document_chunks`).upsert(rows);\n',
  };
  assert.deepEqual(writerRulesFor(files).sort(), [
    'src/app/api/x/route.ts:chunk-writer',
    'src/app/api/y/route.ts:chunk-writer',
    'src/lib/z.ts:chunk-writer',
  ]);
});

test('chunk-writer: reads and deletes pass, and so does the same write inside src/lib/rag/ingest', () => {
  const write = "await admin.from('document_chunks').insert(rows);\n";
  assert.deepEqual(writerRulesFor({ 'src/app/api/x/route.ts': "await admin.from('document_chunks').select('id');\n" }), []);
  assert.deepEqual(writerRulesFor({ 'src/app/api/x/route.ts': "await admin.from('document_chunks').delete().eq('id', id);\n" }), []);
  assert.deepEqual(writerRulesFor({ 'src/lib/rag/ingest/writer.ts': write }), []);
  assert.deepEqual(writerRulesFor({ 'src/lib/rag/context/x.ts': write }), ['src/lib/rag/context/x.ts:chunk-writer']);
  assert.deepEqual(writerRulesFor({ 'src/lib/a.ts': "// admin.from('document_chunks').insert(rows) is banned here\nexport const a = 1;\n" }), []);
});

test('document-insert: insert on documents fails, update passes, and the ingest module is exempt', () => {
  assert.deepEqual(
    writerRulesFor({ 'src/lib/foo.ts': "await admin.from('documents').insert({ id });\n" }),
    ['src/lib/foo.ts:document-insert'],
  );
  assert.deepEqual(
    writerRulesFor({ 'src/lib/bar.ts': 'await admin\n  .from("documents")\n  .insert([row]);\n' }),
    ['src/lib/bar.ts:document-insert'],
  );
  assert.deepEqual(
    writerRulesFor({ 'src/lib/baz.ts': "await admin.from('documents').upsert({ id });\n" }),
    ['src/lib/baz.ts:document-insert'],
  );
  assert.deepEqual(writerRulesFor({ 'src/lib/foo.ts': "await admin.from('documents').update({ metadata }).eq('id', id);\n" }), []);
  assert.deepEqual(writerRulesFor({ 'src/lib/foo.ts': "await admin.from('documents').select('id');\n" }), []);
  assert.deepEqual(writerRulesFor({ 'src/lib/rag/ingest/writer.ts': "await admin.from('documents').insert({ id });\n" }), []);
});

test('writer-rpc: each ingest writer RPC fails outside src/lib/rag/ingest and passes inside', () => {
  const names = [
    'rag_begin_document_version',
    'rag_write_chunks',
    'rag_publish_document_version',
    'rag_set_document_fields',
    'rag_save_ingest_state',
  ];
  const outside = {};
  names.forEach((name, i) => {
    outside[`src/app/api/n${i}/route.ts`] = i % 2 ? `await db.rpc(\n  "${name}",\n  args,\n);\n` : `await db.rpc('${name}', args);\n`;
  });
  const out = writerRulesFor(outside).sort();
  assert.equal(out.length, names.length);
  assert.ok(out.every((entry) => entry.endsWith(':writer-rpc')));
  assert.deepEqual(writerRulesFor({ 'src/lib/rag/ingest/writer.ts': "await db.rpc('rag_write_chunks', args);\n" }), []);
  assert.deepEqual(writerRulesFor({ 'src/lib/a.ts': "await db.rpc('rag_unrelated_function', {});\n" }), []);
});

test('doc-type-branching: comparison and switch forms fail in src outside src/lib/rag/ingest/profiles', () => {
  const files = {
    'src/lib/rag/ingest/stages/extract.ts': "if (doc.doc_type === 'invoice_receipt') run();\n",
    'src/lib/a.ts': "if (docType === 'contract_legal') run();\n",
    'src/lib/b.ts': "if (row.doc_type !== 'general') run();\n",
    'src/lib/c.ts': "if (docType !== 'general') run();\n",
    'src/lib/d.ts': "switch (docType) {\n  case 'general':\n    break;\n}\n",
    'src/lib/e.ts': "switch (doc.doc_type) {\n  default:\n    break;\n}\n",
    'src/components/x.tsx': "export function X({ docType }) {\n  switch (docType) {\n    default:\n      return null;\n  }\n}\n",
    'src/lib/f.ts': "if ('invoice_receipt' === doc.doc_type) run();\n",
  };
  const out = writerRulesFor(files).sort();
  assert.equal(out.length, Object.keys(files).length);
  assert.ok(out.every((entry) => entry.endsWith(':doc-type-branching')));
});

test('doc-type-branching: the profiles module, assignments, object keys and non-src paths pass', () => {
  assert.deepEqual(
    writerRulesFor({ 'src/lib/rag/ingest/profiles/resolve.ts': "if (doc.doc_type === 'invoice_receipt') run();\n" }),
    [],
  );
  assert.deepEqual(
    writerRulesFor({ 'src/lib/a.ts': "const docType = pick();\nconst row = { doc_type: 'general', docType };\nlet t = docType;\nt = other;\n" }),
    [],
  );
  assert.deepEqual(writerRulesFor({ 'scripts/x.js': "if (doc.doc_type === 'invoice_receipt') run();\n" }), []);
  assert.deepEqual(writerRulesFor({ 'src/lib/a.ts': "// docType === 'general' is handled by profiles\nexport const a = 1;\n" }), []);
});

test('mint-scope: scopeKey and assertTenantScope stay importable by ingest code, mintScope does not', () => {
  assert.deepEqual(
    writerRulesFor({ 'src/lib/rag/ingest/x.ts': "import { scopeKey, assertTenantScope } from '../tenant/scope';\n" }),
    [],
  );
  assert.deepEqual(
    writerRulesFor({ 'src/lib/rag/ingest/x.ts': "import { mintScope } from '../tenant/scope';\n" }),
    ['src/lib/rag/ingest/x.ts:mint-scope'],
  );
});

test('LEGACY_WRITERS: exported, and every entry names its rules, reason and removal owner', () => {
  const list = boundary.LEGACY_WRITERS;
  assert.ok(Array.isArray(list), 'LEGACY_WRITERS must be exported as an array');
  assert.equal(typeof boundary.legacyWriterProblems, 'function');
  assert.deepEqual(boundary.legacyWriterProblems(list), []);
  const paths = list.map((e) => e.path);
  for (const p of ['src/app/api/process-document/route.ts', 'src/app/api/ai-to-rag/route.ts', 'src/lib/supabase.ts']) {
    assert.ok(paths.includes(p), `missing legacy writer ${p}`);
  }
  for (const entry of list) {
    assert.ok(typeof entry.removedBy === 'string' && entry.removedBy.trim().length > 0, `${entry.path} has no removedBy`);
  }
});

test('legacyWriterProblems: an entry without removedBy, reason, a known rule or a path is reported', () => {
  assert.equal(typeof boundary.legacyWriterProblems, 'function');
  const good = { path: 'src/a.ts', rules: ['chunk-writer'], reason: 'legacy', removedBy: 'a plan' };
  assert.deepEqual(boundary.legacyWriterProblems([good]), []);
  const missing = boundary.legacyWriterProblems([{ ...good, removedBy: undefined }]);
  assert.equal(missing.length, 1);
  assert.match(missing[0], /removedBy/);
  assert.equal(boundary.legacyWriterProblems([{ ...good, removedBy: '   ' }]).length, 1);
  assert.equal(boundary.legacyWriterProblems([{ ...good, reason: '' }]).length, 1);
  assert.equal(boundary.legacyWriterProblems([{ ...good, rules: ['no-such-rule'] }]).length, 1);
  assert.equal(boundary.legacyWriterProblems([{ ...good, rules: [] }]).length, 1);
  assert.equal(boundary.legacyWriterProblems([{ ...good, path: '' }]).length, 1);
});

test('LEGACY_WRITERS: the exemption is per path and per rule', () => {
  const list = boundary.LEGACY_WRITERS;
  assert.ok(Array.isArray(list), 'LEGACY_WRITERS must be exported as an array');
  const entry = list.find((e) => e.rules.includes('chunk-writer'));
  assert.ok(entry, 'a legacy chunk writer entry is required');
  const write = "await admin.from('document_chunks').insert(rows);\n";
  assert.deepEqual(writerRulesFor({ [entry.path]: write }), []);
  assert.deepEqual(writerRulesFor({ [entry.path]: "await db.rpc('rag_write_chunks', args);\n" }), [`${entry.path}:writer-rpc`]);
  assert.deepEqual(writerRulesFor({ 'src/lib/not-listed.ts': write }), ['src/lib/not-listed.ts:chunk-writer']);
});

test('LEGACY_WRITERS: every entry still exempts a real violation on the tree, so removed writers must leave the list', () => {
  const list = boundary.LEGACY_WRITERS;
  assert.ok(Array.isArray(list), 'LEGACY_WRITERS must be exported as an array');
  for (const entry of list) {
    const file = path.join(ROOT, entry.path);
    assert.ok(fs.existsSync(file), `${entry.path} no longer exists; remove its LEGACY_WRITERS entry`);
    const text = stripComments(fs.readFileSync(file, 'utf8'));
    const hits = entry.rules.flatMap((id) => RULES.find((r) => r.id === id).find(text));
    assert.ok(hits.length > 0, `${entry.path} no longer violates ${entry.rules.join(', ')}; remove its LEGACY_WRITERS entry`);
  }
});

test('exports the Phase 3.1 ledger, budget and cache rule ids', () => {
  const ids = RULES.map((r) => r.id);
  for (const id of ['ledger-table-write', 'ledger-rpc', 'budget-rpc', 'cache-rpc', 'backfill-rpc']) {
    assert.ok(ids.includes(id), `missing rule ${id}`);
  }
});

test('ledger-table-write: mutating ledger tables fails anywhere under src, including ledger.ts', () => {
  const write = "await admin.from('ingestion_jobs').update({ status: 'done' });\n";
  assert.deepEqual(rulesFor({ 'src/app/api/x/route.ts': write }), ['src/app/api/x/route.ts:ledger-table-write']);
  assert.deepEqual(rulesFor({ 'src/lib/rag/ingest/ledger.ts': write }), ['src/lib/rag/ingest/ledger.ts:ledger-table-write']);
  const tables = {
    'src/lib/a.ts': "await admin.from('ingestion_batches').insert(rows);\n",
    'src/lib/b.ts': 'await admin.from(`rag_parse_cache`).delete().eq("id", id);\n',
    'src/lib/c.ts': "await admin.from('rag_parse_budget_usage').upsert(row);\n",
    'src/lib/d.ts': "await admin.from('rag_embed_batches').update({ n: 1 }).eq('id', id);\n",
  };
  const out = rulesFor(tables);
  assert.equal(out.length, 4);
  assert.ok(out.every((entry) => entry.endsWith(':ledger-table-write')));
});

test('ledger-table-write: select on ledger tables passes', () => {
  assert.deepEqual(
    rulesFor({ 'src/lib/a.ts': "await admin.from('ingestion_jobs').select('id');\n" }),
    [],
  );
});

test('ledger-rpc: ingestion_job RPCs fail outside ledger.ts and pass inside', () => {
  const outside = "await db.rpc('rag_claim_ingestion_jobs', args);\n";
  assert.deepEqual(rulesFor({ 'src/lib/rag/ingest/enqueue.ts': outside }), ['src/lib/rag/ingest/enqueue.ts:ledger-rpc']);
  assert.deepEqual(rulesFor({ 'src/lib/rag/ingest/ledger.ts': outside }), []);
  assert.deepEqual(rulesFor({ 'src/lib/rag/ingest/ledger.ts': 'await db.rpc(`rag_claim_ingestion_jobs_${n}`, args);\n' }), []);
  assert.deepEqual(rulesFor({ 'src/lib/a.ts': "await db.rpc('increment_counter', {});\n" }), []);
});

test('budget-rpc: budget RPCs fail outside cloud-budget.ts', () => {
  const names = ['rag_reserve_parse_budget', 'rag_settle_parse_budget', 'rag_release_parse_budget', 'rag_reserve_batch_budget'];
  const files = {};
  names.forEach((name, i) => {
    files[`src/lib/x${i}.ts`] = `await db.rpc('${name}', args);\n`;
  });
  const out = rulesFor(files);
  assert.equal(out.length, names.length);
  assert.ok(out.every((entry) => entry.endsWith(':budget-rpc')));
  assert.deepEqual(
    rulesFor({ 'src/lib/rag/ingest/guard/cloud-budget.ts': "await db.rpc('rag_reserve_parse_budget', args);\n" }),
    [],
  );
});

test('cache-rpc: parse-cache RPCs fail outside parse-cache.ts', () => {
  assert.deepEqual(rulesFor({ 'src/lib/a.ts': "await db.rpc('rag_parse_cache_put', args);\n" }), ['src/lib/a.ts:cache-rpc']);
  assert.deepEqual(rulesFor({ 'src/lib/b.ts': "await db.rpc('rag_set_document_parse_cache', args);\n" }), ['src/lib/b.ts:cache-rpc']);
  assert.deepEqual(rulesFor({ 'src/lib/c.ts': 'await db.rpc(`rag_parse_cache_get_${id}`, args);\n' }), ['src/lib/c.ts:cache-rpc']);
  assert.deepEqual(rulesFor({ 'src/lib/rag/ingest/parse-cache.ts': "await db.rpc('rag_parse_cache_put', args);\n" }), []);
});

test('rerank-http: vendor hosts and /rerank fetch fail outside src/lib/rag/rerank/', () => {
  const cohere = "await fetch('https://api.cohere.com/v2/rerank', opts);\n";
  const voyage = "await fetch('https://api.voyageai.com/v1/rerank', opts);\n";
  const template = 'await fetch(`${base}/rerank`, opts);\n';
  assert.deepEqual(rulesFor({ 'src/app/api/x/route.ts': cohere }), ['src/app/api/x/route.ts:rerank-http']);
  assert.deepEqual(rulesFor({ 'scripts/tools/x.mjs': voyage }), ['scripts/tools/x.mjs:rerank-http']);
  assert.deepEqual(rulesFor({ 'src/lib/a.ts': template }), ['src/lib/a.ts:rerank-http']);
  assert.deepEqual(rulesFor({ 'src/lib/rag/rerank/cohere.ts': cohere }), []);
  assert.deepEqual(rulesFor({ 'tests/fake/cohere.mts': cohere }), []);
  assert.deepEqual(rulesFor({ 'eval/harness/fake-rerank.mts': voyage }), []);
});

test('backfill-rpc: batch RPCs fail outside src/lib/rag/ingest/backfill/', () => {
  const calls = [
    "await db.rpc('rag_enqueue_backfill_jobs', args);\n",
    "await db.rpc('rag_existing_file_hashes', args);\n",
    'await db.rpc(`rag_embed_batch_run_${id}`, args);\n',
    "await db.rpc('finish_ingestion_batch', args);\n",
  ];
  const files = {};
  calls.forEach((code, i) => {
    files[`src/lib/out${i}.ts`] = code;
  });
  const out = rulesFor(files);
  assert.equal(out.length, calls.length);
  assert.ok(out.every((entry) => entry.endsWith(':backfill-rpc')));
  assert.deepEqual(
    rulesFor({ 'src/lib/rag/ingest/backfill/run.ts': calls[0] }),
    [],
  );
});

test('lakera-http: the Lakera host and /v2/guard fail outside src/lib/rag/security/lakera.ts', () => {
  const direct = "await fetch('https://api.lakera.ai/v2/guard', opts);\n";
  const regional = "const host = 'https://eu.api.lakera.ai';\n";
  const template = 'await fetch(`${base}/v2/guard`, opts);\n';
  assert.ok(RULES.some((r) => r.id === 'lakera-http'));
  assert.deepEqual(rulesFor({ 'src/app/api/x/route.ts': direct }), ['src/app/api/x/route.ts:lakera-http']);
  assert.deepEqual(rulesFor({ 'scripts/tools/x.mjs': regional }), ['scripts/tools/x.mjs:lakera-http']);
  assert.deepEqual(rulesFor({ 'src/lib/a.ts': template }), ['src/lib/a.ts:lakera-http']);
  assert.deepEqual(rulesFor({ 'voice-agent/src/x.ts': "const u = 'https://ap-southeast-1.api.lakera.ai/v2/guard';\n" }), [
    'voice-agent/src/x.ts:lakera-http',
  ]);
  assert.deepEqual(rulesFor({ 'src/lib/rag/security/config.ts': regional }), ['src/lib/rag/security/config.ts:lakera-http']);
  assert.deepEqual(rulesFor({ 'src/lib/rag/security/lakera.ts': direct + regional + template }), []);
  assert.deepEqual(rulesFor({ 'tests/rag/security/lakera.test.ts': direct }), []);
  assert.deepEqual(rulesFor({ 'tests/fixtures/security/x.mts': regional }), []);
  assert.deepEqual(rulesFor({ 'eval/harness/x.mts': direct }), []);
  assert.deepEqual(rulesFor({ 'src/lib/b.ts': '// docs: https://api.lakera.ai/v2/guard\nconst x = 1;\n' }), []);
});

test('semantic-detector-provider: the adapter is imported only by deps.ts, and the detector prompt never meets a provider SDK elsewhere', () => {
  const semanticRule = (files) => rulesFor(files).filter((v) => v.endsWith(':semantic-detector-provider')).sort();
  const viaAlias = "import { createOpenRouterSemanticCall } from '@/lib/rag/security/semantic-openrouter';\nexport const c = createOpenRouterSemanticCall;\n";
  const viaRelative = "import { createOpenRouterSemanticCall } from './semantic-openrouter';\nexport const c = createOpenRouterSemanticCall;\n";
  const viaDynamic = "export async function f() { return await import('../../src/lib/rag/security/semantic-openrouter.ts'); }\n";
  const promptWithSdk =
    "import { generateObject } from 'ai';\nimport { SEMANTIC_PROMPT } from '@/lib/rag/security/semantic-detector';\nexport const g = [generateObject, SEMANTIC_PROMPT];\n";
  const builderWithProvider =
    "import { buildSemanticPrompt } from '../security/semantic-detector';\nexport async function h() { const m = await import('@openrouter/ai-sdk-provider'); return [m, buildSemanticPrompt]; }\n";
  const promptOnly = "import { SEMANTIC_PROMPT } from './semantic-detector';\nexport const p = SEMANTIC_PROMPT;\n";
  const sdkTypeOnly = "import type { LanguageModel } from 'ai';\nimport { SEMANTIC_PROMPT } from './semantic-detector';\nexport const p: [LanguageModel | null, string] = [null, SEMANTIC_PROMPT];\n";

  assert.ok(RULES.some((r) => r.id === 'semantic-detector-provider'));
  assert.equal(boundary.SEMANTIC_ADAPTER, 'src/lib/rag/security/semantic-openrouter.ts');
  assert.deepEqual(semanticRule({ 'src/lib/rag/pipeline.ts': viaAlias }), ['src/lib/rag/pipeline.ts:semantic-detector-provider']);
  assert.deepEqual(semanticRule({ 'src/lib/rag/security/verdict-writer.ts': viaRelative }), [
    'src/lib/rag/security/verdict-writer.ts:semantic-detector-provider',
  ]);
  assert.deepEqual(semanticRule({ 'scripts/rag/x.mjs': viaDynamic }), ['scripts/rag/x.mjs:semantic-detector-provider']);
  assert.deepEqual(semanticRule({ 'src/app/api/x/route.ts': promptWithSdk }), ['src/app/api/x/route.ts:semantic-detector-provider']);
  assert.deepEqual(semanticRule({ 'src/lib/rag/v2/x.ts': builderWithProvider }), ['src/lib/rag/v2/x.ts:semantic-detector-provider']);

  assert.deepEqual(semanticRule({ 'src/lib/rag/deps.ts': viaAlias }), []);
  assert.deepEqual(semanticRule({ 'src/lib/rag/security/semantic-openrouter.ts': promptWithSdk + viaRelative }), []);
  assert.deepEqual(semanticRule({ 'src/lib/rag/security/verdict-backfill.ts': promptOnly }), []);
  assert.deepEqual(semanticRule({ 'src/lib/rag/security/x.ts': sdkTypeOnly }), []);
  assert.deepEqual(semanticRule({ 'tests/rag/security/semantic-openrouter.test.ts': viaAlias + promptWithSdk }), []);
  assert.deepEqual(semanticRule({ 'eval/harness/x.mts': viaAlias + promptWithSdk }), []);
  assert.deepEqual(semanticRule({ 'src/lib/b.ts': "// import { x } from '@/lib/rag/security/semantic-openrouter';\nconst x = 1;\n" }), []);
});

const ADAPTER = 'src/lib/rag/query/langchain/index.ts';
const LC_STATIC = "import { BaseRetriever } from '@langchain/core/retrievers';\nexport const a = BaseRetriever;\n";
const onlyRule = (files, id) => rulesFor(files).filter((v) => v.endsWith(`:${id}`)).sort();

test('exports the Phase 6 LangChain and zod rule ids and the adapter allow-list', () => {
  const ids = RULES.map((r) => r.id);
  for (const id of ['langchain-import', 'langchain-adapter-reach', 'zod-v4']) assert.ok(ids.includes(id), `missing rule ${id}`);
  assert.equal(boundary.LANGCHAIN_DIR, 'src/lib/rag/query/langchain/');
  assert.ok(Array.isArray(boundary.LANGCHAIN_ADAPTER_ALLOWED_IMPORTS) && boundary.LANGCHAIN_ADAPTER_ALLOWED_IMPORTS.length > 0);
});

test('langchain-import: static, dynamic and require imports fail outside the adapter in every scan root', () => {
  const files = {
    'src/lib/rag/v2/x.ts': LC_STATIC,
    'tests/x.test.ts': LC_STATIC,
    'src/app/x.ts': "export async function f() { return await import('@langchain/classic/retrievers/ensemble'); }\n",
    'scripts/x.cjs': "const { ChatOpenAI } = require('@langchain/openai');\nmodule.exports = ChatOpenAI;\n",
    'eval/harness/x.mts': LC_STATIC,
    'voice-agent/src/x.ts': "export * from '@langchain/core/messages';\n",
    'src/lib/y.ts': "import { Document } from 'langchain/document';\n",
  };
  assert.deepEqual(onlyRule(files, 'langchain-import'), [
    'eval/harness/x.mts:langchain-import',
    'scripts/x.cjs:langchain-import',
    'src/app/x.ts:langchain-import',
    'src/lib/rag/v2/x.ts:langchain-import',
    'src/lib/y.ts:langchain-import',
    'tests/x.test.ts:langchain-import',
    'voice-agent/src/x.ts:langchain-import',
  ]);
});

test('langchain-import: the adapter directory, look-alike packages, comments and the self-test dir pass', () => {
  assert.deepEqual(onlyRule({ [ADAPTER]: LC_STATIC }, 'langchain-import'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/query/langchain/retrievers/x.ts': LC_STATIC }, 'langchain-import'), []);
  assert.deepEqual(onlyRule({ 'src/lib/a.ts': "import x from '@langchainx/core';\nimport y from 'langchain-utils';\n" }, 'langchain-import'), []);
  assert.deepEqual(onlyRule({ 'src/lib/b.ts': "// import { A } from '@langchain/core';\nexport const b = 1;\n" }, 'langchain-import'), []);
  assert.deepEqual(onlyRule({ 'scripts/tests/fixture.mjs': LC_STATIC }, 'langchain-import'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/query/langchainish/x.ts': LC_STATIC }, 'langchain-import'), [
    'src/lib/rag/query/langchainish/x.ts:langchain-import',
  ]);
});

test('langchain-adapter-reach: backend, embedding, reranker, Supabase, tenant, v2 and openai imports fail', () => {
  const forbidden = [
    "import { search } from '../../backend/pgvector';\n",
    "import { embedText } from '../../embeddings/openai';\n",
    "import { rerank } from '../../rerank/cohere';\n",
    "import { scopeKey } from '../../tenant/scope';\n",
    "import { createClient } from '@supabase/supabase-js';\n",
    "import { getSupabaseAdmin } from '@/lib/supabase';\n",
    "import { runV2 } from '../../v2/port';\n",
    "import OpenAI from 'openai';\n",
    "import { QueryTransformer } from '../transformer';\n",
    "export async function f() { return import('../../backend/pgvector'); }\n",
    "const { env } = require('@/lib/env');\n",
    "import '../../v2/port';\n",
  ];
  for (const code of forbidden) {
    assert.deepEqual(onlyRule({ [ADAPTER]: code }, 'langchain-adapter-reach'), [`${ADAPTER}:langchain-adapter-reach`], code);
  }
});

test('langchain-adapter-reach: @langchain packages, the adapter dir, port types, prompts, a type-only transformer and contracts pass', () => {
  const allowed = [
    "import { ChatOpenAI } from '@langchain/openai';\n",
    "import { capture } from './capture';\n",
    "import { fake } from './retrievers/fake';\n",
    "import type { SearchPort } from '../port-types';\n",
    "import { searchPortOf } from '../port-types';\n",
    "import { render } from '../prompts/render';\n",
    "import type { QueryTransformer } from '../transformer';\n",
    "import { type QueryTransformer } from '../transformer';\n",
    "import { CondensedQuerySchema } from '@/lib/rag-eval/contracts.generated';\n",
    "import schema from '../../../../../rag-sidecar/schemas/CondensedQuery.schema.json';\n",
  ];
  for (const code of allowed) {
    assert.deepEqual(onlyRule({ [ADAPTER]: code }, 'langchain-adapter-reach'), [], code);
  }
  assert.deepEqual(onlyRule({ 'src/lib/rag/query/llm.ts': "import OpenAI from 'openai';\n" }, 'langchain-adapter-reach'), []);
});

test('zod-v4: zod/v4 and zod/mini fail in app code, zod and zod/v3 pass', () => {
  const files = {
    'src/lib/a.ts': "import { z } from 'zod/v4';\n",
    'src/lib/b.ts': "import { z } from 'zod/mini';\n",
    'src/lib/c.ts': "import * as core from 'zod/v4/core';\n",
    'scripts/d.cjs': "const { z } = require('zod/v4');\n",
  };
  assert.deepEqual(onlyRule(files, 'zod-v4'), [
    'scripts/d.cjs:zod-v4',
    'src/lib/a.ts:zod-v4',
    'src/lib/b.ts:zod-v4',
    'src/lib/c.ts:zod-v4',
  ]);
  assert.deepEqual(onlyRule({ 'src/lib/e.ts': "import { z } from 'zod/v3';\nimport { z as z2 } from 'zod';\n" }, 'zod-v4'), []);
  assert.deepEqual(onlyRule({ 'src/lib/f.ts': "import { z } from 'zod-v4-compat';\n" }, 'zod-v4'), []);
});

test('exports the query-llm-call rule and the query-LLM allow-lists', () => {
  assert.ok(RULES.some((r) => r.id === 'query-llm-call'));
  assert.ok(Array.isArray(boundary.QUERY_LLM_IMPORTERS) && boundary.QUERY_LLM_IMPORTERS.length > 0);
  assert.ok(Array.isArray(boundary.CACHE_RPC_HOMES) && boundary.CACHE_RPC_HOMES.length >= 2);
});

test('query-llm-call: the query-LLM client imported outside src/lib/rag/query/ and deps.ts fails', () => {
  const files = {
    'src/lib/rag/v2/x.ts': "import { createQueryLlm } from '../query/llm';\n",
    'src/app/x.ts': "import { createQueryLlm } from '@/lib/rag/query/llm';\n",
    'src/lib/rag/y.ts': "export async function f() { return import('./query/llm.ts'); }\n",
    'scripts/z.cjs': "const { createQueryLlm } = require('../src/lib/rag/query/llm');\n",
  };
  assert.deepEqual(onlyRule(files, 'query-llm-call'), [
    'scripts/z.cjs:query-llm-call',
    'src/app/x.ts:query-llm-call',
    'src/lib/rag/v2/x.ts:query-llm-call',
    'src/lib/rag/y.ts:query-llm-call',
  ]);
});

test('query-llm-call: query modules and deps.ts may import the client, and look-alike paths pass', () => {
  assert.deepEqual(onlyRule({ 'src/lib/rag/query/run-layer.ts': "import { createQueryLlm } from './llm';\n" }, 'query-llm-call'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/deps.ts': "import { createQueryLlm } from './query/llm';\n" }, 'query-llm-call'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/v2/a.ts': "import { x } from '../query/llm-types';\nimport { y } from '../query/language';\n" }, 'query-llm-call'), []);
  assert.deepEqual(onlyRule({ 'src/lib/b.ts': "import { x } from './query/llm';\n" }, 'query-llm-call'), []);
});

test('query-llm-call: generate/stream calls from ai fail in src/lib/rag/query/ except llm.ts', () => {
  const files = {
    'src/lib/rag/query/plan.ts': "import { generateText } from 'ai';\n",
    'src/lib/rag/query/sub/x.ts': "import { streamObject, Output } from 'ai';\n",
    'src/lib/rag/query/c.ts': "import { generateObject as g } from 'ai';\n",
    'src/lib/rag/query/d.ts': "import * as ai from 'ai';\n",
    'src/lib/rag/query/e.ts': "export async function f() { const { streamText } = await import('ai'); return streamText; }\n",
  };
  assert.deepEqual(onlyRule(files, 'query-llm-call'), [
    'src/lib/rag/query/c.ts:query-llm-call',
    'src/lib/rag/query/d.ts:query-llm-call',
    'src/lib/rag/query/e.ts:query-llm-call',
    'src/lib/rag/query/plan.ts:query-llm-call',
    'src/lib/rag/query/sub/x.ts:query-llm-call',
  ]);
  assert.deepEqual(onlyRule({ 'src/lib/rag/query/llm.ts': "import { generateText, Output } from 'ai';\n" }, 'query-llm-call'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/query/f.ts': "import type { LanguageModel } from 'ai';\nimport { Output } from 'ai';\n" }, 'query-llm-call'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/v2/g.ts': "import { generateText } from 'ai';\n" }, 'query-llm-call'), []);
});

test('cache-rpc: semantic-cache RPCs fail outside src/lib/rag/cache/ and pass inside', () => {
  assert.deepEqual(onlyRule({ 'src/lib/rag/v2/x.ts': "await db.rpc('rag_cache_check', args);\n" }, 'cache-rpc'), [
    'src/lib/rag/v2/x.ts:cache-rpc',
  ]);
  assert.deepEqual(onlyRule({ 'scripts/y.mjs': 'await db.rpc(\n  "rag_cache_store",\n  args,\n);\n' }, 'cache-rpc'), [
    'scripts/y.mjs:cache-rpc',
  ]);
  assert.deepEqual(onlyRule({ 'src/lib/rag/ingest/parse-cache.ts': "await db.rpc('rag_cache_invalidate', args);\n" }, 'cache-rpc'), [
    'src/lib/rag/ingest/parse-cache.ts:cache-rpc',
  ]);
  assert.deepEqual(onlyRule({ 'src/lib/rag/cache/pgvector.ts': "await db.rpc('rag_cache_check', args);\n" }, 'cache-rpc'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/cache/sub/x.ts': 'await db.rpc(`rag_cache_store`, args);\n' }, 'cache-rpc'), []);
});

test('cache-rpc: rag_tenant_language_shares fails outside src/lib/rag/query/ and passes inside', () => {
  assert.deepEqual(onlyRule({ 'src/lib/rag/cache/x.ts': "await db.rpc('rag_tenant_language_shares', args);\n" }, 'cache-rpc'), [
    'src/lib/rag/cache/x.ts:cache-rpc',
  ]);
  assert.deepEqual(onlyRule({ 'src/app/api/x/route.ts': "await db.rpc('rag_tenant_language_shares', args);\n" }, 'cache-rpc'), [
    'src/app/api/x/route.ts:cache-rpc',
  ]);
  assert.deepEqual(onlyRule({ 'src/lib/rag/query/kb-languages.ts': "await db.rpc('rag_tenant_language_shares', args);\n" }, 'cache-rpc'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/v2/z.ts': "await db.rpc('rag_tenant_languages', args);\n" }, 'cache-rpc'), []);
});

test('cache-rpc: the Phase 3.1 parse-cache home is unchanged', () => {
  assert.deepEqual(onlyRule({ 'src/lib/rag/ingest/parse-cache.ts': "await db.rpc('rag_parse_cache_put', args);\n" }, 'cache-rpc'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/cache/x.ts': "await db.rpc('rag_parse_cache_put', args);\n" }, 'cache-rpc'), [
    'src/lib/rag/cache/x.ts:cache-rpc',
  ]);
});

test('terminology-rpc: rag_term_* RPCs and table access fail under src outside src/lib/rag/terminology/', () => {
  assert.ok(RULES.some((r) => r.id === 'terminology-rpc'));
  const rpc = "await db.rpc('rag_term_effective', { p_tenant_key: key });\n";
  const table = "await admin.from('rag_term_entries').select('*');\n";
  const others = {
    'src/lib/a.ts': 'await db.rpc(`rag_term_apply_import`, args);\n',
    'src/lib/b.ts': "await admin.from<Row>('rag_term_layers').select('version');\n",
    'src/app/api/c/route.ts': 'await admin.from("rag_term_audit").insert(row);\n',
  };
  assert.deepEqual(rulesFor({ 'src/lib/out.ts': rpc }), ['src/lib/out.ts:terminology-rpc']);
  assert.deepEqual(rulesFor({ 'src/app/api/x/route.ts': table }), ['src/app/api/x/route.ts:terminology-rpc']);
  assert.deepEqual(rulesFor({ 'src/lib/rag/v2/stages/query.ts': rpc }), ['src/lib/rag/v2/stages/query.ts:terminology-rpc']);
  const out = rulesFor(others);
  assert.equal(out.length, 3);
  assert.ok(out.every((entry) => entry.endsWith(':terminology-rpc')));
  assert.deepEqual(rulesFor({ 'src/lib/rag/terminology/load.ts': rpc + table }), []);
  assert.deepEqual(rulesFor({ 'src/lib/rag/terminology/admin/write.ts': rpc + table }), []);
  assert.deepEqual(rulesFor({ 'tests/rag-db/x.test.mts': rpc + table }), []);
  assert.deepEqual(rulesFor({ 'eval/harness/x.mts': rpc + table }), []);
  // A mention in a comment passes; quick-term-rpc-hardening also catches a rag_term_* name in a string constant.
  assert.deepEqual(rulesFor({ 'src/lib/c.ts': "// db.rpc('rag_term_effective')\n" }), []);
  assert.deepEqual(rulesFor({ 'src/lib/c.ts': "const x = 'rag_term_entries';\n" }), ['src/lib/c.ts:terminology-rpc']);
});

test('table-lookup-rpc: the deterministic lookup RPCs fail outside src/lib/rag and pass inside', () => {
  assert.ok(RULES.some((r) => r.id === 'table-lookup-rpc'));
  const names = ['rag_table_lookup', 'rag_identifier_resolve', 'rag_identifier_candidates', 'rag_document_versions', 'rag_dup_cluster_sources'];
  for (const name of names) {
    const call = `await db.rpc('${name}', { p_tenant_key: key });\n`;
    assert.deepEqual(onlyRule({ 'src/app/api/x/route.ts': call }, 'table-lookup-rpc'), ['src/app/api/x/route.ts:table-lookup-rpc'], name);
    assert.deepEqual(onlyRule({ 'scripts/rag/x.mjs': call.replace(/'/g, '`') }, 'table-lookup-rpc'), ['scripts/rag/x.mjs:table-lookup-rpc'], name);
    assert.deepEqual(onlyRule({ 'src/lib/rag/retrieval/x.ts': call }, 'table-lookup-rpc'), [], name);
  }
  assert.deepEqual(onlyRule({ 'tests/rag-db/x.test.mts': "await db.rpc('rag_table_lookup', args);\n" }, 'table-lookup-rpc'), []);
  assert.deepEqual(onlyRule({ 'src/lib/x.ts': "// db.rpc('rag_table_lookup')\nawait db.rpc('rag_table_lookups', args);\n" }, 'table-lookup-rpc'), []);
});

test('table-lookup-sql: SQL text, query builders and model imports fail in the lookup module only', () => {
  assert.ok(RULES.some((r) => r.id === 'table-lookup-sql'));
  const module = 'src/lib/rag/retrieval/table-lookup.ts';
  const clean = "import { queryLexicalTokens } from '../lexical/tokenize';\nconst RPC = 'rag_table_lookup';\nawait client.rpc(RPC, { p_tokens: tokens });\n";
  assert.deepEqual(onlyRule({ [module]: clean }, 'table-lookup-sql'), []);
  const bad = [
    "const q = 'SELECT * FROM rag_table_rows';\n",
    'const q = `select id\n  from public.rag_table_rows where tenant_key = ${key}`;\n',
    "const where = \"cell_norm && tokens WHERE x\";\n",
    "await admin.from('rag_table_rows').select('*');\n",
    'await db.query(text);\n',
    "import { generateText } from 'ai';\n",
    "import OpenAI from 'openai';\n",
    "import { rewrite } from '@/lib/rag/query/llm';\n",
    "import { answer } from '../generation/answer';\n",
  ];
  for (const text of bad) assert.deepEqual(onlyRule({ [module]: clean + text }, 'table-lookup-sql'), [`${module}:table-lookup-sql`], text);
  assert.deepEqual(onlyRule({ 'src/lib/rag/retrieval/other.ts': clean + bad[0] }, 'table-lookup-sql'), []);
  assert.deepEqual(onlyRule({ [module]: clean + "// SELECT * FROM t\n/* import x from 'ai' */\n" }, 'table-lookup-sql'), []);
});

test('the current tree passes the table lookup rules', () => {
  const ids = new Set(checkBoundary().map((v) => v.rule));
  assert.ok(!ids.has('table-lookup-rpc'));
  assert.ok(!ids.has('table-lookup-sql'));
});

test('mint-access-scope: mintAccessScope and withAccess are restricted outside src/lib/rag/tenant', () => {
  assert.deepEqual(
    onlyRule({ 'src/lib/rag/context/x.ts': "import { mintAccessScope } from '../tenant/access';\n" }, 'mint-access-scope'),
    ['src/lib/rag/context/x.ts:mint-access-scope'],
  );
  assert.deepEqual(
    onlyRule({ 'src/lib/rag/context/w.ts': "import { withAccess } from '../tenant/scope';\n" }, 'mint-access-scope'),
    ['src/lib/rag/context/w.ts:mint-access-scope'],
  );
  assert.deepEqual(
    onlyRule({ 'src/lib/rag/tenant/voice.ts': "import { mintAccessScope } from './access';\nimport { withAccess } from './scope';\n" }, 'mint-access-scope'),
    [],
  );
  assert.deepEqual(
    onlyRule({ 'src/lib/rag/context/y.ts': "import { scopeAccessFilter, accessRpcArgs } from '../tenant/access';\n" }, 'mint-access-scope'),
    [],
  );
  assert.deepEqual(
    onlyRule(
      { 'src/app/api/z/route.ts': "import {\n  scopeAccessFilter,\n  mintAccessScope as mint,\n} from '@/lib/rag/tenant/access';\n" },
      'mint-access-scope',
    ),
    ['src/app/api/z/route.ts:mint-access-scope'],
  );
  assert.deepEqual(
    onlyRule({ 'src/lib/rag/context/n.ts': "import * as access from '../tenant/access';\n" }, 'mint-access-scope'),
    ['src/lib/rag/context/n.ts:mint-access-scope'],
  );
  assert.deepEqual(
    onlyRule({ 'scripts/r.js': "const { withAccess } = require('../src/lib/rag/tenant/scope');\n" }, 'mint-access-scope'),
    ['scripts/r.js:mint-access-scope'],
  );
});

test('access-rpc: resolver and enforcement RPCs only in src/lib/rag/tenant/ and src/lib/rag/access/', () => {
  assert.deepEqual(
    onlyRule({ 'src/lib/rag/pipeline.ts': "await db.rpc('rag_resolve_access_scope', args);\n" }, 'access-rpc'),
    ['src/lib/rag/pipeline.ts:access-rpc'],
  );
  assert.deepEqual(onlyRule({ 'src/lib/rag/access/status.ts': "await db.rpc('rag_resolve_access_scope', args);\n" }, 'access-rpc'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/tenant/access-startup.ts': "await db.rpc('rag_access_set_enforced', args);\n" }, 'access-rpc'), []);
  assert.deepEqual(
    onlyRule({ 'src/app/api/x/route.ts': 'await db.rpc(\n  "rag_access_readiness",\n  {},\n);\n' }, 'access-rpc'),
    ['src/app/api/x/route.ts:access-rpc'],
  );
  assert.deepEqual(
    onlyRule({ 'scripts/y.mjs': 'await db.rpc(`rag_access_groups_drift`, {});\n' }, 'access-rpc'),
    ['scripts/y.mjs:access-rpc'],
  );
  assert.deepEqual(onlyRule({ 'src/lib/rag/v2/q.ts': "await db.rpc('rag_access_enforced_other', args);\n" }, 'access-rpc'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/v2/u.ts': "import { rag_resolve_access_scope } from './names';\n" }, 'access-rpc'), []);
});

test('access-admin-rpc: setter, visibility, event and admin RPCs only inside src/lib/rag/', () => {
  assert.deepEqual(
    onlyRule({ 'src/app/api/x/route.ts': "await db.rpc('rag_set_document_access_groups', args);\n" }, 'access-admin-rpc'),
    ['src/app/api/x/route.ts:access-admin-rpc'],
  );
  assert.deepEqual(
    onlyRule({ 'src/lib/rag/access/labels.ts': "await db.rpc('rag_set_document_access_groups', args);\n" }, 'access-admin-rpc'),
    [],
  );
  for (const name of ['rag_chunks_visible', 'rag_documents_visible', 'rag_security_event_record', 'rag_access_group_create', 'rag_access_member_add', 'rag_access_documents_list', 'rag_connector_map_set', 'rag_access_my_groups', 'rag_access_document_audience']) {
    assert.deepEqual(
      onlyRule({ 'src/app/api/y/route.ts': `await db.rpc(\n  '${name}',\n  args,\n);\n` }, 'access-admin-rpc'),
      ['src/app/api/y/route.ts:access-admin-rpc'],
      name,
    );
  }
  assert.deepEqual(onlyRule({ 'src/app/api/z/route.ts': "await db.rpc('rag_admin_audit_list', args);\n" }, 'access-admin-rpc'), []);
  assert.deepEqual(onlyRule({ 'src/lib/a.ts': "import { rag_chunks_visible } from './names';\n" }, 'access-admin-rpc'), []);
});

test('content-table-read: documents, chunks and parents read outside src/lib/rag only in reviewed files (D-15)', () => {
  const ids = RULES.map((r) => r.id);
  assert.ok(ids.includes('content-table-read'));
  for (const table of ['documents', 'document_chunks', 'document_parents']) {
    assert.deepEqual(
      onlyRule({ 'src/app/api/new-reader/route.ts': `const rows = await admin\n  .from(\n    '${table}'\n  )\n  .select('id');\n` }, 'content-table-read'),
      ['src/app/api/new-reader/route.ts:content-table-read'],
      table,
    );
  }
  assert.deepEqual(onlyRule({ 'scripts/rag/new-tool.js': 'await db.from(`document_chunks`).select("id");\n' }, 'content-table-read'), [
    'scripts/rag/new-tool.js:content-table-read',
  ]);
  assert.deepEqual(onlyRule({ 'src/lib/rag/ingest/x.ts': "await db.from('documents').select('id');\n" }, 'content-table-read'), []);
  assert.deepEqual(onlyRule({ 'src/app/api/x/route.ts': "await db.from('documents_archive').select('id');\n" }, 'content-table-read'), []);
  assert.deepEqual(onlyRule({ 'src/app/api/x/route.ts': "await db.from('chats').select('id');\n" }, 'content-table-read'), []);

  assert.ok(Array.isArray(boundary.CONTENT_TABLE_READERS) && boundary.CONTENT_TABLE_READERS.length > 0);
  for (const entry of boundary.CONTENT_TABLE_READERS) {
    assert.equal(typeof entry.path, 'string');
    assert.ok(typeof entry.reason === 'string' && entry.reason.trim() !== '', `${entry.path}: reason is required`);
    assert.deepEqual(onlyRule({ [entry.path]: "await db.from('documents').select('id');\n" }, 'content-table-read'), [], entry.path);
  }
  const listed = boundary.CONTENT_TABLE_READERS.map((entry) => entry.path);
  for (const path of ['src/app/api/documents/route.ts', 'src/app/api/images/route.ts', 'src/lib/chat-share-access.ts']) {
    assert.ok(listed.includes(path), `${path} is reviewed`);
  }
});

test('run-retrieval-access: a file outside src/lib/rag that calls runRetrieval must resolve access (D-05, A-14)', () => {
  const ids = RULES.map((r) => r.id);
  assert.ok(ids.includes('run-retrieval-access'));
  assert.deepEqual(
    onlyRule({ 'src/app/api/new-chat/route.ts': "const result = await runRetrieval({ scope, query });\n" }, 'run-retrieval-access'),
    ['src/app/api/new-chat/route.ts:run-retrieval-access'],
  );
  assert.deepEqual(
    onlyRule(
      {
        'src/app/api/new-chat/route.ts':
          "const access = await resolveAccessScope({ scope, identity, signal });\nconst result = await runRetrieval({ scope: access.scope, query });\n",
      },
      'run-retrieval-access',
    ),
    [],
  );
  assert.deepEqual(
    onlyRule({ 'src/app/api/new-chat/route.ts': "// resolveAccessScope( is only mentioned here\nawait runRetrieval({ scope });\n" }, 'run-retrieval-access'),
    ['src/app/api/new-chat/route.ts:run-retrieval-access'],
  );
  assert.deepEqual(onlyRule({ 'src/lib/rag/v2/x.ts': 'await runRetrieval({ scope });\n' }, 'run-retrieval-access'), []);
  assert.deepEqual(onlyRule({ 'src/app/api/y/route.ts': "import { runRetrieval } from '@/lib/rag';\n" }, 'run-retrieval-access'), []);
});

test('run-retrieval-access and content-table-read pass on the repository routes of plan 04.3-09', () => {
  const violations = checkBoundary(ROOT).filter((v) => v.rule === 'run-retrieval-access' || v.rule === 'content-table-read');
  assert.deepEqual(violations, []);
});

test('eval-harness-import: src/ must not import eval/harness (static, type, side-effect, dynamic and require forms)', () => {
  const files = {
    'src/lib/rag/generation/a.ts': "import { createFakeQueryLlm } from '../../../../eval/harness/fake-query-llm.mts';\n",
    'src/app/api/b/route.ts': "import type { RunConfig } from '../../../../eval/harness/run-eval.mts';\n",
    'src/lib/c.ts': "import '../../eval/harness/setup';\n",
    'src/lib/d.ts': "const m = await import('../../eval/harness/run-judge.mts');\n",
    'src/lib/e.cjs': "const m = require('../../eval/harness/index.cjs');\n",
    'src/lib/f.ts': "import { x } from 'eval/harness/fake-query-llm';\n",
  };
  assert.deepEqual(
    rulesFor(files).filter((v) => v.endsWith(':eval-harness-import')).sort(),
    Object.keys(files).map((rel) => `${rel}:eval-harness-import`).sort(),
  );
});

test('eval-harness-import: tests, scripts and the harness itself may import it; a src mention in a comment or a look-alike path passes', () => {
  assert.deepEqual(
    rulesFor({
      'tests/rag/a.test.ts': "import { createFakeQueryLlm } from '../../eval/harness/fake-query-llm.mts';\n",
      'scripts/rag/b.mjs': "import { run } from '../../eval/harness/run-eval.mts';\n",
      'eval/harness/c.mts': "import { y } from './fake-query-llm.mts';\n",
      'src/lib/rag/generation/d.ts': "// Only the eval calibration harness (eval/harness/run-judge.mts) calls this\nexport const d = 1;\n",
      'src/lib/e.ts': "import { z } from './eval/harness-like';\n",
    }).filter((v) => v.endsWith(':eval-harness-import')),
    [],
  );
});

test('exports the Phase 6.2 rule ids (D-30)', () => {
  const ids = RULES.map((r) => r.id);
  for (const id of ['scope-gate-reach', 'model-routing-retrieval', 'whatsapp-history-retrieval']) {
    assert.ok(ids.includes(id), `missing rule ${id}`);
  }
});

test('scope-gate-reach: rag_scope_* names and centroid loading fail outside src/lib/rag and pass inside (D-30)', () => {
  const call = "const r = await db.rpc('rag_scope_centroids_list', { p_tenant_key: key });\n";
  assert.deepEqual(onlyRule({ 'src/app/api/x/route.ts': call }, 'scope-gate-reach'), ['src/app/api/x/route.ts:scope-gate-reach']);
  assert.deepEqual(onlyRule({ 'src/lib/rag/scope/x.ts': call }, 'scope-gate-reach'), []);
  const held = "const FN = \"rag_scope_status\";\nawait db.rpc(FN, {});\n";
  assert.deepEqual(onlyRule({ 'scripts/rag/x.mjs': held }, 'scope-gate-reach'), ['scripts/rag/x.mjs:scope-gate-reach']);
  const table = 'await db.from(`rag_scope_centroids`).select("id");\n';
  assert.deepEqual(onlyRule({ 'src/lib/x.ts': table }, 'scope-gate-reach'), ['src/lib/x.ts:scope-gate-reach']);
  const load = "import { getCentroidSnapshot } from '@/lib/rag';\n";
  assert.deepEqual(onlyRule({ 'src/app/api/y/route.ts': load }, 'scope-gate-reach'), ['src/app/api/y/route.ts:scope-gate-reach']);
  const refresh = "const { refreshCentroidSnapshot } = await import('@/lib/rag');\n";
  assert.deepEqual(onlyRule({ 'src/lib/z.ts': refresh }, 'scope-gate-reach'), ['src/lib/z.ts:scope-gate-reach']);
  assert.deepEqual(onlyRule({ 'src/lib/rag/v2/pipeline-x.ts': load }, 'scope-gate-reach'), []);
});

test('scope-gate-reach: the voice scope token key, comments and admin routes through @/lib/rag pass', () => {
  assert.deepEqual(onlyRule({ 'src/app/api/livekit/x/route.ts': 'const m = { rag_scope_token: scopeToken };\n' }, 'scope-gate-reach'), []);
  assert.deepEqual(onlyRule({ 'voice-agent/src/x.ts': 'const token = record.rag_scope_token;\n' }, 'scope-gate-reach'), []);
  assert.deepEqual(onlyRule({ 'src/lib/a.ts': "// db.rpc('rag_scope_status') is banned here\nexport const a = 1;\n" }, 'scope-gate-reach'), []);
  assert.deepEqual(
    onlyRule({ 'src/app/api/rag/admin/scope-gate/x/route.ts': "import { scopeGateStatus, startScopeRebuild } from '@/lib/rag';\n" }, 'scope-gate-reach'),
    [],
  );
});

test('model-routing-retrieval: model-routing code importing retrieval, a search backend or an embedder fails (D-30)', () => {
  const rel = 'src/lib/rag/generation/model-router.ts';
  const cases = [
    "import { runRetrieval } from '../pipeline';\n",
    "import { runRetrieval } from '@/lib/rag';\n",
    "import { createPgvectorBackend } from '../backend/pgvector';\n",
    "import { hybridSearch } from '@/lib/rag/retrieval/hybrid';\n",
    "import { embedText } from '../embeddings/openai';\n",
    "const m = await import('../v2/pipeline');\n",
    "import { QdrantClient } from '@qdrant/js-client-rest';\n",
    "const r = await db.rpc('hybrid_search_chunks', args);\n",
  ];
  for (const code of cases) assert.deepEqual(onlyRule({ [rel]: code }, 'model-routing-retrieval'), [`${rel}:model-routing-retrieval`], code);
});

test('model-routing-retrieval: the real router imports, other generation files and type-only config pass', () => {
  const rel = 'src/lib/rag/generation/model-router.ts';
  const ok =
    "import type { QueryClassification } from '@/lib/query-classifier';\n" +
    "import type { QueryParams, QueryPlan } from '@/lib/rag-eval/contracts.generated';\n" +
    "import { DEFAULT_ROUTING_QUALITY_MODEL, type ModelRoutingConfig } from '../config';\n" +
    "import { isLongQuery, type GateResult } from '../query/rewrite-gate';\n";
  assert.deepEqual(onlyRule({ [rel]: ok }, 'model-routing-retrieval'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/generation/answer.ts': "import { runRetrieval } from '../pipeline';\n" }, 'model-routing-retrieval'), []);
  assert.deepEqual(onlyRule({ [rel]: "// runRetrieval( must not be called here\nexport const a = 1;\n" }, 'model-routing-retrieval'), []);
});

test('whatsapp-history-retrieval: WhatsApp history code calling embeddings or search fails (D-30)', () => {
  const rel = 'src/lib/whatsapp/history.ts';
  const cases = [
    "import { embedText } from '@/lib/rag';\n",
    "import { runRetrieval } from '@/lib/rag';\n",
    "import { getQueryEmbedding } from '@/lib/document-processor';\n",
    "import { searchSimilarChunks } from '@/lib/supabase';\n",
    "import { createPgvectorBackend } from '@/lib/rag/backend/pgvector';\n",
    "const r = await openai.embeddings.create({ input: text });\n",
    "const r = await db.rpc('match_document_chunks', args);\n",
  ];
  for (const code of cases) assert.deepEqual(onlyRule({ [rel]: code }, 'whatsapp-history-retrieval'), [`${rel}:whatsapp-history-retrieval`], code);
});

test('whatsapp-history-retrieval: buildHistoryWindow from @/lib/rag and other WhatsApp files pass', () => {
  const rel = 'src/lib/whatsapp/history.ts';
  const ok =
    "import { buildHistoryWindow, loadRagConfig, type HistoryWindowLimits } from '@/lib/rag';\n" +
    "import { RagTurnMetadataSchema, type RagTurnMetadata } from '@/lib/rag-eval/contracts.generated';\n";
  assert.deepEqual(onlyRule({ [rel]: ok }, 'whatsapp-history-retrieval'), []);
  assert.deepEqual(onlyRule({ 'src/lib/whatsapp/webhook-handler.ts': "import { embedText } from '@/lib/rag';\n" }, 'whatsapp-history-retrieval'), []);
});

test('the current tree passes the Phase 6.2 boundary rules', () => {
  const ids = new Set(['scope-gate-reach', 'model-routing-retrieval', 'whatsapp-history-retrieval']);
  assert.deepEqual(checkBoundary(ROOT).filter((v) => ids.has(v.rule)), []);
});

// Phase 8 (PYR-02, D-18): the Python retrieval path, its one caller, its one minter, its secret and Python's one database path.
const PY_CLIENT = 'src/lib/rag/v2/python-runtime-client.ts';
const PY_ROOT = 'rag-sidecar/src/rag_sidecar';
const PHASE8_IDS = ['retrieve-endpoint', 'retrieve-token-mint', 'retrieve-token-secret', 'python-retrieval-rpc'];

test('retrieve-endpoint: the endpoint path outside the client module is flagged, in app code, scripts and the voice agent', () => {
  const files = {
    'src/lib/rag/context/x.ts': 'const url = `${base}/v1/retrieve`;\n',
    'src/app/api/x/route.ts': "await fetch('http://127.0.0.1:8000/v1/retrieve', { method: 'POST' });\n",
    'scripts/x.js': 'const p = "/v1/retrieve?trace=1";\n',
    'voice-agent/src/a.ts': "const p = '/v1/retrieve/';\n",
    'scripts/rag/reprocess-documents.js': "const p = '/v1/retrieve';\n",
  };
  assert.deepEqual(onlyRule(files, 'retrieve-endpoint'), [
    'scripts/rag/reprocess-documents.js:retrieve-endpoint',
    'scripts/x.js:retrieve-endpoint',
    'src/app/api/x/route.ts:retrieve-endpoint',
    'src/lib/rag/context/x.ts:retrieve-endpoint',
    'voice-agent/src/a.ts:retrieve-endpoint',
  ]);
});

test('retrieve-endpoint: the client module, the eval worker path, look-alikes, comments, tests/ and eval/harness/ pass', () => {
  const code = "const url = `${base}/v1/retrieve`;\n";
  assert.deepEqual(onlyRule({ [PY_CLIENT]: code }, 'retrieve-endpoint'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/v2/python-core.ts': "const url = `${base}/v1/eval/retrieve-core`;\n" }, 'retrieve-endpoint'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/context/x.ts': "const a = '/v1/retrieve-core';\nconst b = '/v1/retrieved';\n" }, 'retrieve-endpoint'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/context/x.ts': '// only the client calls /v1/retrieve\nexport const a = 1;\n' }, 'retrieve-endpoint'), []);
  assert.deepEqual(onlyRule({ 'tests/rag/v2/a.test.ts': code, 'eval/harness/b.mts': code }, 'retrieve-endpoint'), []);
});

test('retrieve-token-mint: import, re-export, namespace, require and dynamic import of mintRetrieveToken fail outside the tenant module and the client', () => {
  const files = {
    'src/app/api/chat/route.ts': "import { mintRetrieveToken } from '@/lib/rag/tenant/retrieve-token';\n",
    'src/lib/rag/index.ts': "export { mintRetrieveToken } from './tenant/retrieve-token';\n",
    'src/lib/rag/v2/other.ts': "import * as rt from '../tenant/retrieve-token';\n",
    'scripts/x.js': "const { mintRetrieveToken } = require('../src/lib/rag/tenant/retrieve-token');\n",
    'src/lib/rag/context/y.ts': "const { mintRetrieveToken: mint } = await import('../tenant/retrieve-token');\n",
  };
  assert.deepEqual(onlyRule(files, 'retrieve-token-mint'), [
    'scripts/x.js:retrieve-token-mint',
    'src/app/api/chat/route.ts:retrieve-token-mint',
    'src/lib/rag/context/y.ts:retrieve-token-mint',
    'src/lib/rag/index.ts:retrieve-token-mint',
    'src/lib/rag/v2/other.ts:retrieve-token-mint',
  ]);
});

test('retrieve-token-mint: only the client module imports the minter; type-only imports of the token module pass anywhere', () => {
  const code = "import { mintRetrieveToken } from '@/lib/rag/tenant/retrieve-token';\nconst r = mintRetrieveToken({ scope, profile, payload, secret });\n";
  assert.deepEqual(onlyRule({ [PY_CLIENT]: code }, 'retrieve-token-mint'), []);
  assert.deepEqual(
    onlyRule({ [PY_CLIENT]: "import { mintRetrieveToken, type MintRetrieveTokenResult } from '../tenant/retrieve-token';\n" }, 'retrieve-token-mint'),
    [],
  );
  assert.deepEqual(
    onlyRule(
      {
        'src/lib/rag/context/x.ts': "import type { RetrieveTokenClaims } from '../tenant/retrieve-token';\n",
        'src/lib/rag/tenant/x.ts': "import type { RetrieveTokenReason } from './retrieve-token';\nimport { type RetrieveTokenProfile } from './retrieve-token';\n",
        'src/lib/rag/v2/types.ts': "export type { RetrieveTokenReason } from '../tenant/retrieve-token';\n",
      },
      'retrieve-token-mint',
    ),
    [],
  );
  assert.deepEqual(onlyRule({ 'tests/rag/tenant/a.test.ts': code, 'scripts/tests/fixture.mjs': code }, 'retrieve-token-mint'), []);
});

test('retrieve-token-mint (stage-2 WR-03): a wrapper or re-export inside src/lib/rag/tenant/ is a second minter and is flagged', () => {
  const files = {
    'src/lib/rag/tenant/helper.ts':
      "import { mintRetrieveToken } from './retrieve-token';\nexport const signForRetrieve = mintRetrieveToken;\nexport * from './retrieve-token';\n",
    'src/lib/rag/tenant/alias.ts': "export { mintRetrieveToken as signForRetrieve } from './retrieve-token';\n",
    'src/lib/rag/tenant/star.ts': "export * as token from './retrieve-token.ts';\n",
    'src/lib/rag/tenant/ns.ts': "import * as token from './retrieve-token';\nexport const sign = token.mintRetrieveToken;\n",
    'src/lib/rag/tenant/dyn.ts': "export const load = () => import('./retrieve-token');\n",
    'src/lib/rag/tenant/req.ts': "const token = require('./retrieve-token');\nmodule.exports = token;\n",
    'src/lib/rag/v2/foo.ts': "import * as t from '../tenant/helper';\nimport { signForRetrieve } from '../tenant/helper';\n",
    'src/lib/rag/v2/barrel.ts': "import { mintRetrieveToken } from '../tenant';\n",
  };
  assert.deepEqual(onlyRule(files, 'retrieve-token-mint'), [
    'src/lib/rag/tenant/alias.ts:retrieve-token-mint',
    'src/lib/rag/tenant/dyn.ts:retrieve-token-mint',
    'src/lib/rag/tenant/helper.ts:retrieve-token-mint',
    'src/lib/rag/tenant/helper.ts:retrieve-token-mint',
    'src/lib/rag/tenant/ns.ts:retrieve-token-mint',
    'src/lib/rag/tenant/req.ts:retrieve-token-mint',
    'src/lib/rag/tenant/star.ts:retrieve-token-mint',
    'src/lib/rag/v2/barrel.ts:retrieve-token-mint',
  ]);
});

test('retrieve-token-mint (stage-2 WR-03): eval/harness/ and scripts/rag/reprocess-documents.js are covered despite the allow-list', () => {
  const files = {
    'eval/harness/mint.mts': "import { mintRetrieveToken } from '../../src/lib/rag/tenant/retrieve-token';\n",
    'eval/harness/ns.mts': "import * as rt from '@/lib/rag/tenant/retrieve-token';\n",
    'eval/harness/dyn.mts': "const rt = await import('../../src/lib/rag/tenant/retrieve-token.ts');\n",
    'scripts/rag/reprocess-documents.js': "const { mintRetrieveToken } = require('../../src/lib/rag/tenant/retrieve-token');\n",
  };
  assert.deepEqual(onlyRule(files, 'retrieve-token-mint'), [
    'eval/harness/dyn.mts:retrieve-token-mint',
    'eval/harness/mint.mts:retrieve-token-mint',
    'eval/harness/ns.mts:retrieve-token-mint',
    'scripts/rag/reprocess-documents.js:retrieve-token-mint',
  ]);
});

test('retrieve-token-mint (stage-2 WR-03): the token module and the client export no second name for the minter', () => {
  const TOKEN_MODULE = 'src/lib/rag/tenant/retrieve-token.ts';
  const own = 'export function mintRetrieveToken(input) {\n  return build(input);\n}\n';
  const clientImport = "import { mintRetrieveToken } from '@/lib/rag/tenant/retrieve-token';\n";
  const flagged = [
    [TOKEN_MODULE, `${own}export const signRetrieve = mintRetrieveToken;\n`],
    [TOKEN_MODULE, `${own}export { mintRetrieveToken as sign };\n`],
    [TOKEN_MODULE, `${own}export default mintRetrieveToken;\n`],
    [TOKEN_MODULE, `${own}export const minters = { mint: mintRetrieveToken };\n`],
    [TOKEN_MODULE, `${own}export const bound = mintRetrieveToken.bind(null);\n`],
    [PY_CLIENT, `${clientImport}export const sign = mintRetrieveToken;\n`],
    [PY_CLIENT, "export { mintRetrieveToken } from '@/lib/rag/tenant/retrieve-token';\n"],
    [PY_CLIENT, "export * from '@/lib/rag/tenant/retrieve-token';\n"],
    [PY_CLIENT, "import { mintRetrieveToken as sign } from '@/lib/rag/tenant/retrieve-token';\nexport { sign };\n"],
    [PY_CLIENT, "import * as rt from '@/lib/rag/tenant/retrieve-token';\nexport const sign = rt.mintRetrieveToken;\n"],
    [PY_CLIENT, "const rt = await import('@/lib/rag/tenant/retrieve-token');\n"],
    [PY_CLIENT, `${clientImport}export const make = () => mintRetrieveToken;\n`],
  ];
  for (const [rel, text] of flagged) {
    assert.deepEqual(onlyRule({ [rel]: text }, 'retrieve-token-mint'), [`${rel}:retrieve-token-mint`], text);
  }
  const passing = [
    [TOKEN_MODULE, `${own}export function verifyRetrieveToken(token) {\n  return check(token);\n}\n`],
    [PY_CLIENT, `${clientImport}const minted = mintRetrieveToken({ scope, profile, payload, secret });\ntype M = typeof mintRetrieveToken;\n`],
  ];
  for (const [rel, text] of passing) assert.deepEqual(onlyRule({ [rel]: text }, 'retrieve-token-mint'), [], text);
});

test('retrieve-token-secret: the secret name outside its named homes is flagged, eval/harness/ included', () => {
  const files = {
    'src/lib/rag/context/x.ts': 'const s = process.env.RAG_RETRIEVE_TOKEN_SECRET;\n',
    'src/app/api/x/route.ts': "console.log('RAG_RETRIEVE_TOKEN_SECRET', present);\n",
    'scripts/rag/other.js': "const s = process.env['RAG_RETRIEVE_TOKEN_SECRET'];\n",
    'eval/harness/run.mts': 'const s = process.env.RAG_RETRIEVE_TOKEN_SECRET;\n',
  };
  assert.deepEqual(onlyRule(files, 'retrieve-token-secret'), [
    'eval/harness/run.mts:retrieve-token-secret',
    'scripts/rag/other.js:retrieve-token-secret',
    'src/app/api/x/route.ts:retrieve-token-secret',
    'src/lib/rag/context/x.ts:retrieve-token-secret',
  ]);
});

test('retrieve-token-secret: the token module, the client, env, config, deps, the config scripts and tests/ pass', () => {
  const code = 'const s = process.env.RAG_RETRIEVE_TOKEN_SECRET;\n';
  const homes = [
    'src/lib/rag/tenant/retrieve-token.ts',
    PY_CLIENT,
    'src/lib/env.ts',
    'src/lib/rag/config.ts',
    'src/lib/rag/deps.ts',
    'scripts/init-env.js',
    'scripts/config-server.js',
    'scripts/check-config.mjs',
    'scripts/config-ui/rag-panels/x.js',
    'tests/rag/tenant/a.test.ts',
  ];
  assert.deepEqual(onlyRule(Object.fromEntries(homes.map((rel) => [rel, code])), 'retrieve-token-secret'), []);
  assert.deepEqual(onlyRule({ 'src/lib/rag/context/x.ts': 'const a = process.env.RAG_RETRIEVE_TOKEN_SECRET_FILE;\n' }, 'retrieve-token-secret'), []);
});

test('retrieve-token-secret (stage-2 WR-03): eval-env.mts is not a home; the excluded prefix plan 08-23 adds there passes', () => {
  assert.ok(!boundary.RETRIEVE_TOKEN_SECRET_HOMES.some((h) => h.path.startsWith('eval/')));
  assert.deepEqual(onlyRule({ 'eval/harness/eval-env.mts': 'const s = process.env.RAG_RETRIEVE_TOKEN_SECRET;\n' }, 'retrieve-token-secret'), [
    'eval/harness/eval-env.mts:retrieve-token-secret',
  ]);
  assert.deepEqual(onlyRule({ 'eval/harness/eval-env.mts': "const EXCLUDED_PREFIXES = ['RAG_SIDECAR_', 'RAG_RETRIEVE_TOKEN_'];\n" }, 'retrieve-token-secret'), []);
});

test('python-retrieval-rpc: the PostgREST prefix under rag_sidecar outside the two RPC clients is flagged, raw text included', () => {
  const files = {
    [`${PY_ROOT}/retrieval/core.py`]: 'URL = f"{base}/rest/v1/rpc/hybrid_search_chunks"\n',
    [`${PY_ROOT}/parse/x.py`]: 'n = a // b; URL = "/rest/v1/documents"\n',
  };
  assert.deepEqual(onlyRule(files, 'python-retrieval-rpc'), [
    `${PY_ROOT}/parse/x.py:python-retrieval-rpc`,
    `${PY_ROOT}/retrieval/core.py:python-retrieval-rpc`,
  ]);
});

test('python-retrieval-rpc: the two RPC clients pass, and Python files are scanned by this rule only', () => {
  const rpc = 'url = f"{self._base_url}/rest/v1/rpc/{fn}"\n';
  assert.deepEqual(rulesFor({ [`${PY_ROOT}/ingest/ledger_client.py`]: rpc, [`${PY_ROOT}/retrieval/rpc_client.py`]: rpc }), []);
  const jsLike =
    "await o.embeddings.create({})\nawait db.rpc('match_documents', {})\nimport { mintScope } from '@/lib/rag/tenant/scope'\n" +
    "P = '/v1/retrieve'\nS = 'RAG_RETRIEVE_TOKEN_SECRET'\nimport { ChatOpenAI } from '@langchain/openai'\n";
  assert.deepEqual(rulesFor({ [`${PY_ROOT}/retrieval/core.py`]: jsLike }), []);
  assert.deepEqual(
    rulesFor({
      'src/lib/rag/x.py': `${jsLike}URL = "/rest/v1/rpc/x"\n`,
      'rag-sidecar/tests/test_x.py': 'URL = "/rest/v1/rpc/x"\n',
      [`${PY_ROOT}/retrieval/x.ts`]: "const u = '/rest/v1/rpc/x';\n",
    }),
    [],
  );
});

test('python-retrieval-rpc (stage-2 WR-04): an HTTP client import under retrieval/ outside rpc_client.py is flagged', () => {
  const lines = [
    'import httpx',
    'import os, httpx',
    'from httpx import AsyncClient',
    'import requests',
    'from requests.adapters import HTTPAdapter',
    'import urllib.request',
    'from urllib.parse import urljoin',
    'import urllib3',
    'import aiohttp',
    'from aiohttp import ClientSession',
    'import http.client',
    'from http import client',
    'httpx = __import__("httpx")',
    'client = importlib.import_module("aiohttp")',
  ];
  for (const line of lines) {
    assert.deepEqual(onlyRule({ [`${PY_ROOT}/retrieval/core.py`]: `${line}\n` }, 'python-retrieval-rpc'), [`${PY_ROOT}/retrieval/core.py:python-retrieval-rpc`], line);
  }
  assert.deepEqual(onlyRule({ [`${PY_ROOT}/retrieval/eval_app.py`]: 'import httpx\n' }, 'python-retrieval-rpc'), [
    `${PY_ROOT}/retrieval/eval_app.py:python-retrieval-rpc`,
  ]);
  assert.deepEqual(
    onlyRule(
      { [`${PY_ROOT}/retrieval/rpc_client.py`]: 'import httpx\nfrom urllib.parse import urljoin\n', [`${PY_ROOT}/ingest/other_client.py`]: 'import httpx\n' },
      'python-retrieval-rpc',
    ),
    [],
  );
});

test('python-retrieval-rpc (stage-2 WR-04): another Supabase client module, the storage or auth API, or a split path under retrieval/ is flagged', () => {
  const core = `${PY_ROOT}/retrieval/core.py`;
  const flagged = [
    [core, 'from rag_sidecar.ingest.storage_client import StorageClient'],
    [core, 'from rag_sidecar.ingest import ledger_client'],
    [core, 'URL = f"{base}/storage/v1/object/rag-originals/x"'],
    [core, 'URL = base + "/auth/v1/admin/users"'],
    [`${PY_ROOT}/retrieval/rpc_client.py`, 'URL = urljoin(base, "storage/v1/object/x")'],
    [core, 'URL = urljoin(base, "rest/v1/rpc/x")'],
    [core, 'URL = base + "/rest/v1" + "/rpc/x"'],
    [core, 'URL = "/rest/" "v1/rpc/hybrid_search_chunks"'],
    [core, 'URL = base + "/storage" + "/v1/object/x"'],
    [core, "URL = base + 'auth/' + 'v1/admin/users'"],
  ];
  for (const [rel, line] of flagged) {
    assert.deepEqual(onlyRule({ [rel]: `${line}\n` }, 'python-retrieval-rpc'), [`${rel}:python-retrieval-rpc`], line);
  }
  const storage = 'url = f"{self._base_url}/storage/v1/object/{bucket}/{path}"\n';
  assert.deepEqual(onlyRule({ [`${PY_ROOT}/ingest/storage_client.py`]: storage }, 'python-retrieval-rpc'), []);
});

test('python-retrieval-rpc (plan 08-22b, owner rerank-client-module): exactly two HTTP modules under retrieval/', () => {
  assert.deepEqual(boundary.PYTHON_RETRIEVAL_HTTP_MODULES, [`${PY_ROOT}/retrieval/rerank_client.py`, `${PY_ROOT}/retrieval/rpc_client.py`]);
  const rerankClient = `${PY_ROOT}/retrieval/rerank_client.py`;
  assert.deepEqual(onlyRule({ [rerankClient]: 'import httpx\nURL = f"{base}/v2/rerank"\nURL2 = f"{base}/rerank"\n' }, 'python-retrieval-rpc'), []);
  for (const rel of ['retrieval/rerank.py', 'retrieval/core.py', 'retrieval/refusal.py']) {
    assert.deepEqual(onlyRule({ [`${PY_ROOT}/${rel}`]: 'import httpx\n' }, 'python-retrieval-rpc'), [`${PY_ROOT}/${rel}:python-retrieval-rpc`], rel);
  }
});

test('python-retrieval-rpc (plan 08-22b): a vendor rerank path outside rerank_client.py, or rerank_client.py reaching the database, is flagged', () => {
  const core = `${PY_ROOT}/retrieval/core.py`;
  const rerankClient = `${PY_ROOT}/retrieval/rerank_client.py`;
  const flagged = [
    [core, 'URL = f"{base}/v2/rerank"'],
    [core, 'URL = base + "/rerank"'],
    [`${PY_ROOT}/retrieval/rerank.py`, 'PATH = "/v2/rerank"'],
    [rerankClient, 'from rag_sidecar.retrieval.rpc_client import RetrievalRpcClient'],
    [rerankClient, 'headers = supabase_headers(key)'],
    [rerankClient, 'base = settings.supabase_url'],
    [rerankClient, 'URL = base + "/rest/" + "v1"'],
  ];
  for (const [rel, line] of flagged) {
    assert.deepEqual(onlyRule({ [rel]: `${line}\n` }, 'python-retrieval-rpc'), [`${rel}:python-retrieval-rpc`], line);
  }
  assert.deepEqual(onlyRule({ [core]: 'reranked = rerank_scores\nstatus = "rerank"\n' }, 'python-retrieval-rpc'), []);
});

test('per-rule scan trees: only python-retrieval-rpc declares its own roots and extensions, and .py is not a global extension', () => {
  assert.ok(!boundary.SCAN_EXTENSIONS.has('.py'));
  const own = RULES.filter((r) => r.roots !== undefined || r.extensions !== undefined);
  assert.deepEqual(own.map((r) => r.id), ['python-retrieval-rpc']);
  assert.deepEqual(own[0].roots, [PY_ROOT]);
  assert.deepEqual([...own[0].extensions], ['.py']);
});

test('the current tree passes the Phase 8 retrieval boundary rules', () => {
  const ids = new Set(PHASE8_IDS);
  assert.deepEqual(checkBoundary(ROOT).filter((v) => ids.has(v.rule)), []);
});
