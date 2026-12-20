import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const SCAN_ROOTS = ['src', 'scripts', 'voice-agent/src', 'tests', 'eval/harness'];
export const SCAN_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.mts']);
const SKIP_DIRS = new Set(['node_modules', '.next', 'dist']);

export const ALLOWLIST = [
  { path: 'tests/', reason: 'test suites exercise the pipeline internals directly' },
  { path: 'scripts/tests/', reason: 'CI script self-tests carry rule fixtures as literals' },
  { path: 'eval/harness/', reason: 'the evaluation harness drives retrieval backends directly' },
  { path: 'scripts/rag/reprocess-documents.js', reason: 'offline re-embed ingestion script' },
  { path: 'scripts/rag/access-live-canary.mts', reason: 'operator live canary (plan 04.3-54): seeds and checks like the eval harness access canary, run by the owner against one project' },
  { path: 'scripts/rag/bench/lexical-scale-cutoff-mix.mts', reason: 'offline bench script that calls the pure selectCommonTermDrops (plan 08.1-34)' },
];

// Dependency-free CommonJS files the config server requires (Phase 5.3 O-3 item 5); app code uses @/lib/rag.
export const SHARED_CJS = /^config-gate\/[a-z0-9-]+\.cjs$/;

// Generated, data-only modules the browser reads (Phase 5.2 D-12); importing the index from a client component would bundle the pipeline.
export const CLIENT_DATA_MODULES = ['lang/texts.generated'];

export const RETIRED_MODULES = [
  'enhanced-rag-retrieval',
  'retrieval-strategies',
  'optimized-search',
  'adaptive-retrieval',
  'reranker-adapter',
  'reranker-local',
  'query-enhancer-local',
  'bm25-scorer',
  'mmr-scorer',
  'temporal-query-detector',
  'thinking-rag-enhancer',
];

export const VECTOR_OR_RERANK_PACKAGES = ['cohere-ai', 'voyageai'];
export const VECTOR_STORE_PACKAGES = [
  '@weaviate/node',
  '@weaviate/core',
  '@weaviate/web',
  'weaviate-client',
  'weaviate-ts-client',
  '@qdrant/js-client-rest',
  '@qdrant/qdrant-js',
];
export const AI_SDK_BANNED_EXPORTS = ['embed', 'embedMany', 'rerank'];

export const WRITER_RPCS = [
  'rag_begin_document_version',
  'rag_write_chunks',
  'rag_write_profile_chunks',
  'rag_publish_document_version',
  'rag_set_document_fields',
  'rag_save_ingest_state',
];

const LEGACY_REMOVED_BY = 'Phase 7 release defaults (RAG_INGEST_PIPELINE removal)';

export const LEGACY_WRITERS = [
  {
    path: 'src/app/api/process-document/route.ts',
    rules: ['chunk-writer', 'document-insert'],
    reason: 'legacy branch: own LlamaParse upload, character chunker and direct document and chunk inserts',
    removedBy: LEGACY_REMOVED_BY,
  },
  {
    path: 'src/app/api/ai-to-rag/route.ts',
    rules: ['chunk-writer', 'document-insert'],
    reason: 'legacy branch: own document and chunk inserts for saved AI answers',
    removedBy: LEGACY_REMOVED_BY,
  },
  {
    path: 'src/lib/supabase.ts',
    rules: ['chunk-writer', 'document-insert'],
    reason: 'storeDocument, called by document-processor.ts and the Nango and scraper adapters under the legacy pipeline',
    removedBy: LEGACY_REMOVED_BY,
  },
];

export function legacyWriterProblems(list, knownRules = null) {
  const known = knownRules ?? new Set(RULES.map((r) => r.id));
  const problems = [];
  for (const [i, entry] of list.entries()) {
    const label = entry?.path || `entry ${i}`;
    if (typeof entry?.path !== 'string' || entry.path.trim() === '') problems.push(`${label}: path is required`);
    if (!Array.isArray(entry?.rules) || entry.rules.length === 0) problems.push(`${label}: rules must list at least one rule id`);
    else for (const id of entry.rules) if (!known.has(id)) problems.push(`${label}: unknown rule ${id}`);
    if (typeof entry?.reason !== 'string' || entry.reason.trim() === '') problems.push(`${label}: reason is required`);
    if (typeof entry?.removedBy !== 'string' || entry.removedBy.trim() === '') {
      problems.push(`${label}: removedBy must name the plan that removes this legacy writer`);
    }
  }
  return problems;
}

const RAG_DIR = 'src/lib/rag/';
export const LANGCHAIN_DIR = 'src/lib/rag/query/langchain/';
const SELF_TEST_DIR = 'scripts/tests/';
const RERANK_DIR = 'src/lib/rag/rerank/';
const TENANT_DIR = 'src/lib/rag/tenant/';
const INGEST_DIR = 'src/lib/rag/ingest/';
const PROFILES_DIR = 'src/lib/rag/ingest/profiles/';
const LEDGER_CLIENT = 'src/lib/rag/ingest/ledger.ts';
const BUDGET_CLIENT = 'src/lib/rag/ingest/guard/cloud-budget.ts';
const CACHE_CLIENT = 'src/lib/rag/ingest/parse-cache.ts';
const BACKFILL_DIR = 'src/lib/rag/ingest/backfill/';

const outsideRag = (rel) => !rel.startsWith(RAG_DIR);
const inSrcOrScripts = (rel) => rel.startsWith('src/') || rel.startsWith('scripts/');
const outsideRerankHttp = (rel) => inSrcOrScripts(rel) && !rel.startsWith(RERANK_DIR);
const LAKERA_ADAPTER = 'src/lib/rag/security/lakera.ts';
const outsideLakeraAdapter = (rel) => rel !== LAKERA_ADAPTER;
export const SEMANTIC_ADAPTER = 'src/lib/rag/security/semantic-openrouter.ts';
const SEMANTIC_ADAPTER_IMPORTER = 'src/lib/rag/deps.ts';
const SEMANTIC_DETECTOR_MODULE = 'src/lib/rag/security/semantic-detector';
export const SEMANTIC_PROMPT_BINDINGS = ['SEMANTIC_PROMPT', 'buildSemanticPrompt'];
export const SEMANTIC_PROVIDER_SDK_RE = /^(?:ai|openai|@ai-sdk\/|@openrouter\/|@anthropic-ai\/|@langchain\/)/;
const outsideSemanticAdapter = (rel) => inSrcOrScripts(rel) && rel !== SEMANTIC_ADAPTER;
const outsideTenant = (rel) => !rel.startsWith(TENANT_DIR);
const VECTOR_STORE_DIRS = ['src/lib/rag/backend/weaviate/', 'src/lib/rag/backend/qdrant/', 'src/lib/rag/sync/'];
const outsideVectorStoreDirs = (rel) => !VECTOR_STORE_DIRS.some((d) => rel.startsWith(d));
const ACCESS_DIR = 'src/lib/rag/access/';
const outsideTenantAndAccess = (rel) => !rel.startsWith(TENANT_DIR) && !rel.startsWith(ACCESS_DIR);
const inVoiceAgent = (rel) => rel.startsWith('voice-agent/src/');
const isLegacyWriter = (rel, ruleId) => LEGACY_WRITERS.some((w) => w.path === rel && w.rules.includes(ruleId));
const writerRuleApplies = (ruleId) => (rel) => !rel.startsWith(INGEST_DIR) && !isLegacyWriter(rel, ruleId);
const docTypeRuleApplies = (rel) => rel.startsWith('src/') && !rel.startsWith(PROFILES_DIR);

const fromTable = (table) => String.raw`\.from\s*(?:<[^>()]*>)?\s*\(\s*(['"\`])${table}\1[^()]*\)\s*`;
const CHUNK_WRITE_RE = new RegExp(`${fromTable('document_chunks')}\\.\\s*(?:insert|update|upsert)\\s*\\(`, 'g');
const DOCUMENT_INSERT_RE = new RegExp(`${fromTable('documents')}\\.\\s*(?:insert|upsert)\\s*\\(`, 'g');
const WRITER_RPC_RE = new RegExp(String.raw`\.rpc\s*\(\s*(['"\`])(?:${WRITER_RPCS.join('|')})`, 'g');
const DOC_TYPE_NAME = String.raw`(?:doc_type|docType)\b`;
const DOC_TYPE_COMPARE_RE = new RegExp(String.raw`\b${DOC_TYPE_NAME}\s*[!=]==?`, 'g');
const DOC_TYPE_COMPARE_REVERSED_RE = new RegExp(String.raw`[!=]==?\s*[\w$.]*\b${DOC_TYPE_NAME}`, 'g');
const DOC_TYPE_SWITCH_RE = new RegExp(String.raw`\bswitch\s*\(\s*[\w$.]*\b${DOC_TYPE_NAME}`, 'g');

const LEDGER_TABLES = [
  'ingestion_jobs',
  'ingestion_batches',
  'rag_parse_cache',
  'rag_parse_budget_usage',
  'rag_parse_budget_reservations',
  'rag_parse_tier_overrides',
  'rag_embed_batches',
];
const LEDGER_TABLE_WRITE_RE = new RegExp(
  String.raw`\.from\s*(?:<[^>()]*>)?\s*\(\s*(['"\`])(${LEDGER_TABLES.join('|')})\1[^()]*\)\s*\.\s*(?:insert|update|upsert|delete)\s*\(`,
  'g',
);
const LEDGER_RPC_RE = /\.rpc\s*\(\s*(['"`])[^'"`]*ingestion_job/g;
const BUDGET_RPCS = [
  'rag_reserve_parse_budget',
  'rag_settle_parse_budget',
  'rag_release_parse_budget',
  'rag_reserve_batch_budget',
];
const BUDGET_RPC_RE = new RegExp(String.raw`\.rpc\s*\(\s*(['"\`])(?:${BUDGET_RPCS.join('|')})`, 'g');
const BACKFILL_RPC_TOKENS = ['ingestion_batch', 'rag_enqueue_backfill_jobs', 'rag_existing_file_hashes', 'embed_batch'];
const BACKFILL_RPC_RE = new RegExp(
  `\\.rpc\\s*\\(\\s*(['"\`])[^'"\`\\$]*(?:${BACKFILL_RPC_TOKENS.join('|')})`,
  'g',
);

const TERMINOLOGY_DIR = 'src/lib/rag/terminology/';
const TERMINOLOGY_RPC_RE = /\.rpc\s*\(\s*(['"`])rag_term_/g;
const TERMINOLOGY_TABLE_RE = new RegExp(String.raw`\.from\s*(?:<[^>()]*>)?\s*\(\s*(['"\`])rag_term_`, 'g');
// W-3: a rag_term_* name held in a string constant (const X = 'rag_term_...', an object value) and passed to .rpc(X) or .from(X) later.
const TERMINOLOGY_NAME_RE = /(['"`])rag_term_[A-Za-z0-9_]*\1/g;

const inSrc = (rel) => rel.startsWith('src/');
// D-16: the deterministic lookup RPCs run only inside the pipeline, and the lookup module never builds SQL or reaches a model.
export const TABLE_LOOKUP_RPCS = [
  'rag_table_lookup',
  'rag_identifier_resolve',
  'rag_identifier_candidates',
  'rag_document_versions',
  'rag_dup_cluster_sources',
  'rag_reference_lookup',
  'rag_reference_cited',
  'rag_as_of_valid_chunks',
];
// D-05: a caller's access is resolved only in the tenant module; label, visibility and admin RPCs stay inside src/lib/rag/.
export const ACCESS_SCOPE_BINDINGS = ['mintAccessScope', 'withAccess'];
export const ACCESS_RESOLVER_RPCS = [
  'rag_resolve_access_scope',
  'rag_access_set_enforced',
  'rag_access_enforced',
  'rag_access_readiness',
  'rag_access_groups_drift',
  'rag_access_group_by_key',
];
export const ACCESS_ADMIN_RPCS = ['rag_set_document_access_groups', 'rag_chunks_visible', 'rag_documents_visible', 'rag_security_event_record', 'rag_access_my_groups', 'rag_access_document_audience'];
export const ACCESS_ADMIN_RPC_PREFIXES = ['rag_access_group', 'rag_access_member', 'rag_access_documents', 'rag_connector_'];
const ACCESS_RESOLVER_RPC_RE = new RegExp(String.raw`\.rpc\s*\(\s*(['"\`])(?:${ACCESS_RESOLVER_RPCS.join('|')})\1`, 'g');
const ACCESS_ADMIN_RPC_RE = new RegExp(
  String.raw`\.rpc\s*\(\s*(['"\`])(?:(?:${ACCESS_ADMIN_RPCS.join('|')})\1|(?:${ACCESS_ADMIN_RPC_PREFIXES.join('|')}))`,
  'g',
);
const ACCESS_REQUIRE_RE = new RegExp(String.raw`\{[^}]*\b(?:${ACCESS_SCOPE_BINDINGS.join('|')})\b[^}]*\}\s*=\s*(?:await\s+)?(?:require|import)\s*\(`, 'g');

// D-15: content tables are read outside src/lib/rag/ only in reviewed files. Each entry says why the read is safe: it applies the caller's
// access, it writes, it is an admin or operator tool, or it is service code that returns no content to a caller.
export const CONTENT_TABLES = ['documents', 'document_chunks', 'document_parents'];
export const CONTENT_TABLE_READERS = [
  { path: 'src/app/api/documents/route.ts', reason: 'filters by access: overlaps on the caller keys, restricted flag, audience for access admins' },
  { path: 'src/app/api/documents/[id]/route.ts', reason: 'filters by access: a hidden id reads like an unknown id' },
  { path: 'src/app/api/images/route.ts', reason: 'filters by access: hidden image documents left out, hidden id is not found' },
  { path: 'src/app/api/scrapers/status/route.ts', reason: 'filters by access: a hidden scraped page reads as not scraped' },
  { path: 'src/lib/document-chunk-counts.ts', reason: 'counts only: current ready chunk counts for document ids the documents and scraper status routes already scoped by tenant and access (1017 fallback)' },
  { path: 'src/app/api/rag/ingest/_lib/access.ts', reason: 'filters by access: label and uploader of one document for the ingest status routes' },
  { path: 'src/lib/chat-share-access.ts', reason: 'filters by access: labels of cited documents for the share refusal and the shared-view check' },
  { path: 'src/lib/answers/read.ts', reason: 'session client, so documents RLS applies; returns only current/unavailable per cited id, no content' },
  { path: 'src/app/api/process-document/route.ts', reason: 'writer: legacy document and chunk inserts (LEGACY_WRITERS)' },
  { path: 'src/app/api/ai-to-rag/route.ts', reason: 'writer: legacy document and chunk inserts (LEGACY_WRITERS)' },
  { path: 'src/lib/supabase.ts', reason: 'writer: legacy storeDocument insert and its rollback delete (LEGACY_WRITERS)' },
  { path: 'src/lib/nango/sync-manager.ts', reason: 'service code: connector sync bookkeeping and deletes by id; returns no content to a caller' },
  { path: 'src/lib/nango/purge-tombstone.ts', reason: 'service code: reads a document id by id to tell a stale sync record before the tombstone check (D-06.3-21); returns a boolean, no content' },
  { path: 'src/lib/nango/source-deletions.ts', reason: 'service code: source deletions by connector identity inside the owner tenant (moved from sync-manager.ts); returns no content to a caller' },
  { path: 'scripts/rag/check-url-metadata.js', reason: 'operator tool: service-role diagnostics run by an operator' },
];
const CONTENT_TABLE_RE = new RegExp(String.raw`\.from\s*(?:<[^>()]*>)?\s*\(\s*(['"\`])(?:${CONTENT_TABLES.join('|')})\1`, 'g');
const contentReadApplies = (rel) => inSrcOrScripts(rel) && outsideRag(rel) && !CONTENT_TABLE_READERS.some((entry) => entry.path === rel);

// D-05, A-14: a caller outside the pipeline that runs retrieval must resolve the scope for access first.
const RUN_RETRIEVAL_CALL_RE = /\brunRetrieval\s*\(/g;
const RESOLVE_ACCESS_CALL_RE = /\bresolveAccessScope\s*\(/;
const runRetrievalApplies = (rel) => inSrc(rel) && outsideRag(rel);

export const TABLE_LOOKUP_MODULE = 'src/lib/rag/retrieval/table-lookup.ts';
const TABLE_LOOKUP_RPC_RE = new RegExp(String.raw`\.rpc\s*\(\s*(['"\`])(?:${TABLE_LOOKUP_RPCS.join('|')})\1`, 'g');
const STRING_LITERAL_RE = /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g;
const SQL_KEYWORD_RE = /\b(?:select|insert|update|delete|drop|alter|truncate|union|execute|where|join|from|into|values)\b/i;
const SQL_CALL_RE = /\.(?:from|query|sql|raw|unsafe)\s*(?:<[^>()]*>)?\s*\(|\bsql\s*`/g;
const MODEL_PACKAGE_RE = /^(?:ai|openai|@ai-sdk\/|@openrouter\/|@anthropic-ai\/|@langchain\/|@modelcontextprotocol\/)/;
const MODEL_MODULE_PREFIXES = ['src/lib/rag/generation/', 'src/lib/rag/query/llm', 'src/lib/rag/rerank/', 'src/lib/openrouter', 'src/lib/ai'];
const isTableLookupModule = (rel) => rel === TABLE_LOOKUP_MODULE;

function findTableLookupSql(text, rel) {
  const out = [];
  for (const m of text.matchAll(STRING_LITERAL_RE)) {
    if (SQL_KEYWORD_RE.test(m[0])) out.push({ index: m.index, message: `SQL text in a string: ${m[0].slice(0, 60)}` });
  }
  out.push(...regexMatches(SQL_CALL_RE, text));
  for (const imp of listImports(text)) {
    const resolved = resolveSpec(rel, imp.spec);
    const model =
      resolved === null ? MODEL_PACKAGE_RE.test(imp.spec) : MODEL_MODULE_PREFIXES.some((prefix) => `${specBase(resolved)}`.startsWith(prefix));
    if (model) out.push({ index: imp.index, message: `generation or model import ${imp.spec}` });
  }
  return out;
}

const outsideTerminologyDir = (rel) => inSrc(rel) && !rel.startsWith(TERMINOLOGY_DIR);
const outsideLedgerClient = (rel) => inSrc(rel) && rel !== LEDGER_CLIENT;
const outsideBudgetClient = (rel) => inSrc(rel) && rel !== BUDGET_CLIENT;
const outsideBackfillDir = (rel) => inSrc(rel) && !rel.startsWith(BACKFILL_DIR);

export const LANGCHAIN_ADAPTER_ALLOWED_IMPORTS = [
  { kind: 'package-prefix', value: '@langchain/', reason: 'LangChain packages' },
  { kind: 'path-prefix', value: LANGCHAIN_DIR, reason: 'files inside the adapter' },
  { kind: 'path', value: 'src/lib/rag/query/port-types', reason: 'the retrieval port types (D-18)' },
  { kind: 'path-prefix', value: 'src/lib/rag/query/prompts/', reason: 'versioned query prompts' },
  { kind: 'path', value: 'src/lib/rag/query/transformer', typeOnly: true, reason: 'the QueryTransformer interface, types only' },
  { kind: 'path', value: 'src/lib/rag-eval/contracts.generated', reason: 'generated zod/v3 contracts' },
  { kind: 'path-prefix', value: 'rag-sidecar/schemas/', suffix: '.schema.json', reason: 'generated JSON Schemas' },
];

const QUERY_DIR = 'src/lib/rag/query/';
const QUERY_LLM_MODULE = 'src/lib/rag/query/llm';

export const QUERY_LLM_IMPORTERS = [
  { path: QUERY_DIR, reason: 'query transforms call the query LLM (D-13)' },
  { path: 'src/lib/rag/deps.ts', reason: 'RagDeps builds the default client so a fake can be injected' },
];
export const QUERY_LLM_AI_CALLS = ['generateText', 'generateObject', 'streamText', 'streamObject'];

export const CACHE_RPC_HOMES = [
  { prefix: 'rag_set_document_parse_cache', home: CACHE_CLIENT, srcOnly: true, reason: 'Phase 3.1 parse cache' },
  { prefix: 'rag_parse_cache_', home: CACHE_CLIENT, srcOnly: true, reason: 'Phase 3.1 parse cache' },
  { prefix: 'rag_cache_', home: 'src/lib/rag/cache/', reason: 'tenant-keyed semantic cache' },
  { name: 'rag_tenant_language_shares', home: QUERY_DIR, reason: 'tenant-keyed KB language shares' },
];

const pathMatches = (rel, p) => (p.endsWith('/') ? rel.startsWith(p) : rel === p);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const CACHE_RPC_MATCHERS = CACHE_RPC_HOMES.map((entry) => ({
  ...entry,
  re: new RegExp(
    String.raw`\.rpc\s*\(\s*(['"\`])` + (entry.name ? `${escapeRe(entry.name)}(?![\\w])` : escapeRe(entry.prefix)),
    'g',
  ),
}));

function findCacheRpc(text, rel) {
  const out = [];
  for (const m of CACHE_RPC_MATCHERS) {
    if (m.srcOnly && !inSrc(rel)) continue;
    if (pathMatches(rel, m.home)) continue;
    out.push(...regexMatches(m.re, text));
  }
  return out;
}

function findQueryLlmCall(text, rel) {
  const importerAllowed = QUERY_LLM_IMPORTERS.some((a) => pathMatches(rel, a.path));
  const aiCallsAllowed = !rel.startsWith(QUERY_DIR) || specBase(rel) === QUERY_LLM_MODULE;
  return importMatches(text, (imp) => {
    if (!importerAllowed) {
      const resolved = resolveSpec(rel, imp.spec);
      const base = resolved === null ? null : specBase(resolved);
      if (base === QUERY_LLM_MODULE || base === `${QUERY_LLM_MODULE}/index`) return `query LLM client ${imp.spec}`;
    }
    if (!aiCallsAllowed && imp.spec === 'ai') {
      if (imp.kind === 'call') return 'dynamic import of ai';
      if (imp.kind !== 'from' || imp.typeOnly) return null;
      const banned = clauseNames(imp.clause).filter((n) => QUERY_LLM_AI_CALLS.includes(n));
      if (banned.length > 0) return `ai: ${banned.join(', ')}`;
      if (/\*/.test(imp.clause)) return 'namespace import of ai';
    }
    return null;
  });
}

// D-24: the adapter is reached only through RagDeps, and the detector prompt never meets a provider SDK outside the adapter.
function findSemanticProviderReach(text, rel) {
  const imports = listImports(text);
  const out = [];
  const baseOf = (imp) => {
    const resolved = resolveSpec(rel, imp.spec);
    return resolved === null ? null : specBase(resolved);
  };
  if (rel !== SEMANTIC_ADAPTER_IMPORTER) {
    for (const imp of imports) {
      if (baseOf(imp) === specBase(SEMANTIC_ADAPTER)) out.push({ index: imp.index, message: `semantic detector adapter ${imp.spec}` });
    }
  }
  const sdk = imports.find((imp) => resolveSpec(rel, imp.spec) === null && !imp.typeOnly && SEMANTIC_PROVIDER_SDK_RE.test(imp.spec));
  if (sdk) {
    for (const imp of imports) {
      if (baseOf(imp) !== SEMANTIC_DETECTOR_MODULE) continue;
      const names = clauseNames(imp.clause);
      const prompt = imp.kind === 'call' || /\*/.test(imp.clause) || names.some((n) => SEMANTIC_PROMPT_BINDINGS.includes(n));
      if (prompt) out.push({ index: imp.index, message: `detector prompt with provider SDK ${sdk.spec}` });
    }
  }
  return out;
}

const LANGCHAIN_PACKAGE_RE = /^(?:@langchain\/|langchain(?:\/|$))/;
const ZOD_V4_RE = /^zod\/(?:v4|mini|v4-mini)(?:\/|$)/;

export function resolveSpec(rel, spec) {
  if (spec.startsWith('@/')) return path.posix.normalize(`src/${spec.slice(2)}`);
  if (spec === '.' || spec === '..' || spec.startsWith('./') || spec.startsWith('../')) {
    return path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec));
  }
  return null;
}

export function adapterImportAllowed(rel, imp) {
  const resolved = resolveSpec(rel, imp.spec);
  const base = resolved === null ? null : specBase(resolved).replace(/\/$/, '');
  return LANGCHAIN_ADAPTER_ALLOWED_IMPORTS.some((entry) => {
    if (entry.kind === 'package-prefix') return resolved === null && imp.spec.startsWith(entry.value);
    if (base === null) return false;
    if (entry.typeOnly && !imp.typeOnly) return false;
    if (entry.suffix && !base.endsWith(entry.suffix)) return false;
    if (entry.kind === 'path') return base === entry.value;
    return `${base}/`.startsWith(entry.value);
  });
}

const IMPORT_FROM_RE =
  /\b(?:import|export)\s+(?:type\s+)?((?:[\w$]+\s*,?\s*)?(?:\*(?:\s*as\s+[\w$]+)?|\{[^}]*\})?)\s*from\s*(['"])([^'"\n]+)\2/g;
const IMPORT_SIDE_EFFECT_RE = /\bimport\s*(['"])([^'"\n]+)\1/g;
const IMPORT_CALL_RE = /\b(?:import|require)\s*\(\s*(['"`])([^'"`\n]+)\1/g;

export function stripComments(text) {
  let out = '';
  let i = 0;
  let quote = null;
  while (i < text.length) {
    const ch = text[i];
    const next = text[i + 1];
    if (quote) {
      out += ch;
      if (ch === '\\' && i + 1 < text.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === quote || (ch === '\n' && quote !== '`')) quote = null;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < text.length && text[i] !== '\n') {
        out += ' ';
        i += 1;
      }
      continue;
    }
    if (ch === '/' && next === '*') {
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) {
        out += text[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      if (i < text.length) {
        out += '  ';
        i += 2;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') quote = ch;
    out += ch;
    i += 1;
  }
  return out;
}

function isTypeOnly(statement, clause) {
  if (/^(?:import|export)\s+type\s/.test(statement)) return true;
  const braces = /^\s*\{([^}]*)\}\s*$/.exec(clause);
  if (!braces) return false;
  const names = braces[1].split(',').map((n) => n.trim()).filter(Boolean);
  return names.length > 0 && names.every((n) => /^type\s/.test(n));
}

export function listImports(text) {
  const found = [];
  for (const m of text.matchAll(IMPORT_FROM_RE)) {
    found.push({ spec: m[3], clause: m[1], kind: 'from', typeOnly: isTypeOnly(m[0], m[1]), index: m.index + m[0].lastIndexOf(m[3]) });
  }
  for (const m of text.matchAll(IMPORT_SIDE_EFFECT_RE)) {
    found.push({ spec: m[2], clause: '', kind: 'side-effect', index: m.index + m[0].lastIndexOf(m[2]) });
  }
  for (const m of text.matchAll(IMPORT_CALL_RE)) {
    found.push({ spec: m[2], clause: '', kind: 'call', index: m.index + m[0].lastIndexOf(m[2]) });
  }
  return found;
}

function regexMatches(re, text) {
  return [...text.matchAll(re)].map((m) => ({ index: m.index, message: m[0].replace(/\s+/g, ' ').trim() }));
}

function importMatches(text, predicate) {
  const out = [];
  for (const imp of listImports(text)) {
    const message = predicate(imp);
    if (message) out.push({ index: imp.index, message });
  }
  return out;
}

const clauseNames = (clause) =>
  [...clause.matchAll(/[\w$]+/g)].map((m) => m[0]).filter((n) => n !== 'type' && n !== 'as');

const specBase = (spec) => spec.replace(/\.(?:[cm]?[jt]sx?)$/, '');

const outsideLangchainDir = (rel) => !rel.startsWith(LANGCHAIN_DIR);
const inLangchainDir = (rel) => rel.startsWith(LANGCHAIN_DIR);
const outsideSelfTests = (rel) => !rel.startsWith(SELF_TEST_DIR);
const everywhere = () => true;

const PURGE_CLIENT = 'src/lib/rag/ingest/purge.ts';
// rag_purge_retrieval_log is the retrieval-log retention job (src/lib/rag/feedback-loop/purge.ts), not a lineage purge.
const PURGE_RPC_RE = /\.rpc\s*\(\s*(['"`])rag_purge_(?!retrieval_log\1)/g;
const EVAL_HARNESS_DIR = 'eval/harness';
// A relative spec is resolved against the importing file; any other spec names the directory as written.
function reachesEvalHarness(rel, spec) {
  const target = spec.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec)) : spec.replace(/^\/+/, '');
  if (spec.startsWith('.')) return target === EVAL_HARNESS_DIR || target.startsWith(`${EVAL_HARNESS_DIR}/`);
  return new RegExp(`(?:^|/)${EVAL_HARNESS_DIR}(?:/|$)`).test(target);
}

// D-30: scope-gate SQL (rag_scope_* functions and tables) and centroid loading stay inside src/lib/rag/. rag_scope_token is the voice
// room-metadata key of the signed scope token (Phase 4.3), not a scope-gate object.
const BOUNDARY_SCRIPT = 'scripts/ci/check-rag-boundary.mjs';
export const SCOPE_GATE_LOADERS = ['getCentroidSnapshot', 'refreshCentroidSnapshot', 'rebuildScopeCentroids'];
const SCOPE_GATE_NAME_RE = /(['"`])rag_scope_(?!token\1)[A-Za-z0-9_]*\1/g;
const SCOPE_GATE_LOADER_RE = new RegExp(String.raw`\b(?:${SCOPE_GATE_LOADERS.join('|')})\b`, 'g');

// D-30: model routing and WhatsApp history decide from the turn alone; neither reaches retrieval, a search backend or an embedder.
export const MODEL_ROUTING_PREFIX = 'src/lib/rag/generation/model-rout';
export const WHATSAPP_HISTORY_PREFIX = 'src/lib/whatsapp/history';
export const RETRIEVAL_MODULES = [
  'src/lib/rag/pipeline',
  'src/lib/rag/backend/',
  'src/lib/rag/retrieval/',
  'src/lib/rag/v2/',
  'src/lib/rag/embeddings/',
  'src/lib/rag/rerank/',
  'src/lib/rag/lexical/',
  'src/lib/rag/fusion/',
  'src/lib/rag/sync/',
  'src/lib/document-processor',
];
export const RETRIEVAL_BINDINGS = ['runRetrieval', 'runStage', 'embedText', 'embedBatch', 'getQueryEmbedding', 'searchSimilarChunks'];
const RETRIEVAL_CALL_RE = /\.embeddings\s*\.\s*create\s*\(|\.rpc\s*\(\s*(['"`])(?:match_|hybrid_|search_chunks|rag_bm25_)/g;

function reachesRetrievalModule(rel, spec) {
  const resolved = resolveSpec(rel, spec);
  if (resolved === null) return false;
  const base = specBase(resolved).replace(/\/index$/, '');
  return RETRIEVAL_MODULES.some((m) => (m.endsWith('/') ? `${base}/`.startsWith(m) : base === m));
}

function findRetrievalReach(text, rel) {
  const out = importMatches(text, (imp) => {
    if (VECTOR_STORE_PACKAGES.some((p) => imp.spec === p || imp.spec.startsWith(`${p}/`))) return imp.spec;
    if (VECTOR_OR_RERANK_PACKAGES.some((p) => imp.spec === p || imp.spec.startsWith(`${p}/`))) return imp.spec;
    if (reachesRetrievalModule(rel, imp.spec)) return `retrieval module ${imp.spec}`;
    if (imp.kind === 'from' && !imp.typeOnly) {
      const named = clauseNames(imp.clause).filter((n) => RETRIEVAL_BINDINGS.includes(n));
      if (named.length > 0) return `${named.join(', ')} from ${imp.spec}`;
    }
    return null;
  });
  const requireRe = new RegExp(String.raw`\{[^}]*\b(?:${RETRIEVAL_BINDINGS.join('|')})\b[^}]*\}\s*=\s*(?:await\s+)?(?:require|import)\s*\(`, 'g');
  out.push(...regexMatches(requireRe, text));
  out.push(...regexMatches(RETRIEVAL_CALL_RE, text));
  return out;
}

// Phase 8 (PYR-02, D-18): the Python retrieval path. One module calls the retrieve endpoint, the token module defines the retrieve token
// minter and that client is its only importer, the secret name stays in its homes, and the Python package reaches the database through its two RPC clients only.
export const PYTHON_RUNTIME_CLIENT = 'src/lib/rag/v2/python-runtime-client.ts';
export const RETRIEVE_TOKEN_MODULE = 'src/lib/rag/tenant/retrieve-token.ts';
const RETRIEVE_ENDPOINT_RE = /\/v1\/retrieve(?![\w-])/g;
const RETRIEVE_ENDPOINT_EXEMPT_ALLOWLISTED = ['tests/', 'eval/harness/', SELF_TEST_DIR];
const RETRIEVE_TOKEN_REQUIRE_RE = /\{[^}]*\bmintRetrieveToken\b[^}]*\}\s*=\s*(?:await\s+)?(?:require|import)\s*\(/g;
const RETRIEVE_TOKEN_SPEC_RE = /(?:^|\/)tenant\/retrieve-token$/;
// Stage-2 WR-03 (D-18, one minter): the token module defines mintRetrieveToken and the client module is its only importer. In those
// two files the minter keeps its own name: a rename, or the bare name used as a value (assigned, exported, returned, bound, put in an
// object or array) rather than called, would hand out a second minter.
const MINT_HOMES = [RETRIEVE_TOKEN_MODULE, PYTHON_RUNTIME_CLIENT];
const MINT_RENAME_RE = /\bmintRetrieveToken\s+as\b/g;
const MINT_VALUE_ALIAS_RE = /(?:[=:,([{?>|&]|\bexport\s+default\b|\breturn\b)\s*mintRetrieveToken\b(?!\s*(?:\(|\.\s*(?:call|apply)\s*\())/g;
const RETRIEVE_TOKEN_SECRET_RE = /\bRAG_RETRIEVE_TOKEN_SECRET\b/g;
export const RETRIEVE_TOKEN_SECRET_HOMES = [
  { path: RETRIEVE_TOKEN_MODULE, reason: 'the token module signs with the secret' },
  { path: PYTHON_RUNTIME_CLIENT, reason: 'the client module reports a missing secret before calling' },
  { path: 'src/lib/env.ts', reason: 'typed env reader' },
  { path: 'src/lib/rag/config.ts', reason: 'RAG config resolution' },
  { path: 'src/lib/rag/deps.ts', reason: 'RagDeps env input' },
  { path: 'scripts/init-env.js', reason: 'config script: env template' },
  { path: 'scripts/config-server.js', reason: 'config script: Config UI server' },
  { path: 'scripts/check-config.mjs', reason: 'config script: env sync check' },
  { path: 'scripts/config-ui/', reason: 'config script: Config UI panels' },
];
// eval/harness/eval-env.mts is not a home (stage-2 WR-03): plan 08-23 adds only the prefix RAG_RETRIEVE_TOKEN_ to its EXCLUDED_PREFIXES,
// which RETRIEVE_TOKEN_SECRET_RE does not match, and no plan has the harness read the secret or mint (plan 08-20 mints in the client).
const RETRIEVE_TOKEN_SECRET_EXEMPT_ALLOWLISTED = ['tests/', SELF_TEST_DIR];
const RETRIEVE_TOKEN_MINT_EXEMPT_ALLOWLISTED = ['tests/', SELF_TEST_DIR];
export const PYTHON_SIDECAR_ROOT = 'rag-sidecar/src/rag_sidecar';
export const PYTHON_RPC_CLIENTS = [`${PYTHON_SIDECAR_ROOT}/ingest/ledger_client.py`, `${PYTHON_SIDECAR_ROOT}/retrieval/rpc_client.py`];
// Stage-2 WR-04: rest/v1 with no surrounding slash (urljoin(base, "rest/v1/..."), base + "/rest/v1" + ...). Under retrieval/ also: only
// rpc_client.py imports an HTTP client, no module imports another Supabase client module or names the storage or auth API, and outside
// rpc_client.py no string literal is a bare rest, storage or auth path segment ("/rest/" "v1/..."). The pytest twin is
// rag-sidecar/tests/test_retrieval_boundary.py. Limit: a textual scan; a path built from finer pieces ("/re" "st/v1", a join, chr() or
// decoded bytes), an HTTP client reached through a module outside these names, or a client object passed in is not detected.
const POSTGREST_PREFIX_RE = /rest\/v1/g;
const PYTHON_RETRIEVAL_DIR = `${PYTHON_SIDECAR_ROOT}/retrieval/`;
// Plan 08-22b (owner answer rerank-client-module, 2026-12-06): exactly two HTTP modules under retrieval/. rpc_client.py reaches the
// database; rerank_client.py reaches the rerank vendors only (no Supabase name, no API path segment literal). A vendor rerank path
// (/rerank, /v2/rerank) appears only in rerank_client.py. Limit: a vendor path built from pieces, or a vendor host handed to
// rpc_client.py, is not detected.
const PYTHON_RETRIEVAL_RPC_MODULE = `${PYTHON_RETRIEVAL_DIR}rpc_client.py`;
const PYTHON_RETRIEVAL_RERANK_MODULE = `${PYTHON_RETRIEVAL_DIR}rerank_client.py`;
export const PYTHON_RETRIEVAL_HTTP_MODULES = [PYTHON_RETRIEVAL_RERANK_MODULE, PYTHON_RETRIEVAL_RPC_MODULE];
const PY_VENDOR_RERANK_PATH_RE = /\/(?:v2\/)?rerank\b/g;
const PY_RERANK_CLIENT_DATABASE_RE = /\b(?:rpc_client|supabase_headers|supabase_url)\b/g;
const PY_HTTP_CLIENTS = String.raw`(?:httpx|requests|urllib3?|aiohttp|http\.client)`;
const PY_HTTP_CLIENT_IMPORT_RE = new RegExp(
  [
    String.raw`^[ \t]*import[ \t]+[^\n#]*\b${PY_HTTP_CLIENTS}\b`,
    String.raw`^[ \t]*from[ \t]+${PY_HTTP_CLIENTS}\b[\w.]*[ \t]+import\b`,
    String.raw`^[ \t]*from[ \t]+http[ \t]+import[ \t]+[^\n#]*\bclient\b`,
    String.raw`\b(?:__import__|import_module)\s*\(\s*['"]${PY_HTTP_CLIENTS}\b`,
  ].join('|'),
  'gm',
);
const PY_SUPABASE_CLIENT_MODULE_RE = /\b(?:ledger_client|storage_client)\b/g;
const PY_STORAGE_AUTH_PATH_RE = /(?:storage|auth)\/v1/g;
const PY_PATH_SEGMENT_LITERAL_RE = /["'](?:\/(?:rest|storage|auth)\/?|(?:rest|storage|auth)\/)["']/g;

function findPythonDatabaseReach(text, rel) {
  const out = PYTHON_RPC_CLIENTS.includes(rel) ? [] : regexMatches(POSTGREST_PREFIX_RE, text);
  if (!rel.startsWith(PYTHON_RETRIEVAL_DIR)) return out;
  const tag = (message) => (m) => ({ index: m.index, message: `${message}: ${m.message}` });
  if (!PYTHON_RETRIEVAL_HTTP_MODULES.includes(rel)) {
    out.push(...regexMatches(PY_HTTP_CLIENT_IMPORT_RE, text).map(tag('HTTP client import outside rpc_client.py and rerank_client.py')));
  }
  if (rel !== PYTHON_RETRIEVAL_RPC_MODULE) {
    out.push(...regexMatches(PY_PATH_SEGMENT_LITERAL_RE, text).map(tag('API path segment literal')));
  }
  if (rel !== PYTHON_RETRIEVAL_RERANK_MODULE) {
    out.push(...regexMatches(PY_VENDOR_RERANK_PATH_RE, text).map(tag('vendor rerank path outside rerank_client.py')));
  } else {
    out.push(...regexMatches(PY_RERANK_CLIENT_DATABASE_RE, text).map(tag('the rerank client reaches the database')));
  }
  out.push(...regexMatches(PY_SUPABASE_CLIENT_MODULE_RE, text).map(tag('another Supabase client module')));
  out.push(...regexMatches(PY_STORAGE_AUTH_PATH_RE, text).map(tag('storage or auth API path')));
  return out;
}
const notUnder = (prefixes) => (rel) => !prefixes.some((p) => pathMatches(rel, p));

const isRetrieveTokenSpec = (rel, spec) => RETRIEVE_TOKEN_SPEC_RE.test(specBase(resolveSpec(rel, spec) ?? spec));
const blankOut = (text, re, keep) =>
  text.replace(re, (...args) => (keep(args[0]) ? args[0] : args[0].replace(/[^\n]/g, ' ')));

// Stage-2 WR-03: every value import, re-export, namespace, require or dynamic import of the token module outside the client module (in
// src/lib/rag/tenant/ too, so no wrapper there can re-export the minter under another name), the binding mintRetrieveToken imported
// from any other module, and in the two homes a rename or value alias. Type-only imports pass. The client may import it only as
// `import { mintRetrieveToken } from <token module>`. A textual rule: a computed import specifier is not followed.
function findRetrieveTokenMint(text, rel) {
  const out = [];
  const isClient = rel === PYTHON_RUNTIME_CLIENT;
  for (const m of text.matchAll(IMPORT_FROM_RE)) {
    const [statement, clause, , spec] = m;
    const index = m.index + statement.lastIndexOf(spec);
    if (isRetrieveTokenSpec(rel, spec)) {
      if (isTypeOnly(statement, clause)) continue;
      const namedImport = /^import\s/.test(statement) && /^\s*\{[^}]*\}\s*$/.test(clause);
      if (isClient && namedImport) continue;
      out.push({ index, message: `${/^export/.test(statement) ? 're-export' : 'import'} of the token module ${spec}` });
    } else if (!isTypeOnly(statement, clause) && clauseNames(clause).includes('mintRetrieveToken')) {
      out.push({ index, message: `mintRetrieveToken from ${spec}` });
    }
  }
  for (const re of [IMPORT_SIDE_EFFECT_RE, IMPORT_CALL_RE]) {
    for (const m of text.matchAll(re)) {
      const spec = m[2];
      if (isRetrieveTokenSpec(rel, spec)) out.push({ index: m.index + m[0].lastIndexOf(spec), message: `dynamic or side-effect import of ${spec}` });
    }
  }
  out.push(...regexMatches(RETRIEVE_TOKEN_REQUIRE_RE, text).map((m) => ({ index: m.index, message: 'mintRetrieveToken via require' })));
  if (MINT_HOMES.includes(rel)) {
    out.push(...regexMatches(MINT_RENAME_RE, text).map((m) => ({ index: m.index, message: 'mintRetrieveToken renamed' })));
    const body = blankOut(text, IMPORT_FROM_RE, (statement) => !/^import\s/.test(statement));
    out.push(...regexMatches(MINT_VALUE_ALIAS_RE, body).map((m) => ({ index: m.index, message: 'mintRetrieveToken used as a value' })));
  }
  return out;
}

export const RULES = [
  {
    id: 'embeddings-call',
    description: 'embeddings API called outside the pipeline',
    appliesTo: outsideRag,
    find: (text) => regexMatches(/\.embeddings\s*\.\s*create\s*\(/g, text),
  },
  {
    id: 'retrieval-rpc',
    description: 'retrieval RPC (match_*, hybrid_*, search_chunks*, the attribute resolver) called outside the pipeline',
    appliesTo: outsideRag,
    find: (text) => regexMatches(/\.rpc\s*\(\s*(['"`])(?:match_|hybrid_|search_chunks|rag_attribute_documents|rag_attribute_filter_values)/g, text),
  },
  {
    id: 'finetune-export-rpc',
    description: 'fine-tune vector export RPC (rag_finetune_export_vectors) called outside the pipeline',
    appliesTo: outsideRag,
    find: (text) => regexMatches(/\.rpc\s*\(\s*(['"`])rag_finetune_export_vectors\1/g, text),
  },
  {
    id: 'source-recheck-rpc',
    description: 'source recheck RPC (rag_source_recheck) called outside the pipeline',
    appliesTo: outsideRag,
    find: (text) => regexMatches(/\.rpc\s*\(\s*(['"`])rag_source_recheck\1/g, text),
  },
  {
    id: 'purge-rpc',
    description: 'purge RPC (rag_purge_*) called outside src/lib/rag/ingest/purge.ts (D-11)',
    appliesTo: (rel) => rel !== PURGE_CLIENT,
    find: (text) => regexMatches(PURGE_RPC_RE, text),
  },
  {
    id: 'voice-agent-rpc',
    description: 'the voice agent must not call database RPCs; it goes through the app API',
    appliesTo: inVoiceAgent,
    find: (text) => regexMatches(/\.rpc\s*\(/g, text),
  },
  {
    id: 'retired-module',
    description: 'import of a retired or re-homed retrieval module',
    appliesTo: outsideRag,
    find: (text) =>
      importMatches(text, ({ spec }) => {
        if (spec.includes('/rag/') || spec.endsWith('/rag')) return null;
        const base = specBase(spec).split('/').pop();
        return RETIRED_MODULES.includes(base) ? spec : null;
      }),
  },
  {
    id: 'deep-import',
    description: 'import below @/lib/rag instead of the public index',
    appliesTo: outsideRag,
    find: (text) =>
      importMatches(text, ({ spec }) => {
        const m = /(?:^|\/)lib\/rag\/(.+)$/.exec(specBase(spec));
        if (!m || m[1] === 'index' || CLIENT_DATA_MODULES.includes(m[1])) return null;
        return SHARED_CJS.test(/(?:^|\/)lib\/rag\/(.+)$/.exec(spec)[1]) ? null : spec;
      }),
  },
  {
    id: 'vector-or-rerank-client',
    description: 'reranker client package, or AI SDK embed/embedMany/rerank, outside the pipeline',
    appliesTo: outsideRag,
    find: (text) =>
      importMatches(text, ({ spec, clause }) => {
        if (VECTOR_OR_RERANK_PACKAGES.some((p) => spec === p || spec.startsWith(`${p}/`))) return spec;
        if (spec === 'ai' && clauseNames(clause).some((n) => AI_SDK_BANNED_EXPORTS.includes(n))) {
          return `ai: ${clauseNames(clause).filter((n) => AI_SDK_BANNED_EXPORTS.includes(n)).join(', ')}`;
        }
        return null;
      }),
  },
  {
    id: 'vector-store-client',
    description: 'vector-store client package outside src/lib/rag/backend/{weaviate,qdrant}/ and src/lib/rag/sync/',
    appliesTo: outsideVectorStoreDirs,
    find: (text) =>
      importMatches(text, ({ spec }) =>
        VECTOR_STORE_PACKAGES.some((p) => spec === p || spec.startsWith(`${p}/`)) ? spec : null,
      ),
  },
  {
    id: 'mint-scope',
    description: 'mintScope used outside src/lib/rag/tenant/',
    appliesTo: outsideTenant,
    find: (text) => {
      const out = importMatches(text, ({ spec, clause, kind }) => {
        if (kind !== 'from') return null;
        if (clauseNames(clause).includes('mintScope')) return `mintScope from ${spec}`;
        if (/\*/.test(clause) && /(?:^|\/)tenant\/scope$/.test(specBase(spec))) return `namespace import of ${spec}`;
        return null;
      });
      const requireRe = /\{[^}]*\bmintScope\b[^}]*\}\s*=\s*(?:await\s+)?(?:require|import)\s*\(/g;
      out.push(...regexMatches(requireRe, text).map((m) => ({ index: m.index, message: 'mintScope via require' })));
      return out;
    },
  },
  {
    id: 'mint-access-scope',
    description: 'mintAccessScope or withAccess used outside src/lib/rag/tenant/ (resolve access with resolveAccessScope)',
    appliesTo: outsideTenant,
    find: (text) => {
      const out = importMatches(text, ({ spec, clause, kind }) => {
        if (kind !== 'from') return null;
        const named = clauseNames(clause).filter((n) => ACCESS_SCOPE_BINDINGS.includes(n));
        if (named.length > 0) return `${named.join(', ')} from ${spec}`;
        if (/\*/.test(clause) && /(?:^|\/)tenant\/access(?:-brand)?$/.test(specBase(spec))) return `namespace import of ${spec}`;
        return null;
      });
      out.push(...regexMatches(ACCESS_REQUIRE_RE, text).map((m) => ({ index: m.index, message: 'access scope binding via require' })));
      return out;
    },
  },
  {
    id: 'access-rpc',
    description: 'access resolver or enforcement RPC called outside src/lib/rag/tenant/ and src/lib/rag/access/',
    appliesTo: outsideTenantAndAccess,
    find: (text) => regexMatches(ACCESS_RESOLVER_RPC_RE, text),
  },
  {
    id: 'access-admin-rpc',
    description: 'access label, visibility, security-event or group admin RPC called outside src/lib/rag/',
    appliesTo: outsideRag,
    find: (text) => regexMatches(ACCESS_ADMIN_RPC_RE, text),
  },
  {
    id: 'content-table-read',
    description: 'documents, document_chunks or document_parents read outside src/lib/rag/ in a file not on CONTENT_TABLE_READERS (D-15)',
    appliesTo: contentReadApplies,
    find: (text) => regexMatches(CONTENT_TABLE_RE, text),
  },
  {
    id: 'run-retrieval-access',
    description: 'runRetrieval called outside src/lib/rag/ in a file that never calls resolveAccessScope (D-05, A-14)',
    appliesTo: runRetrievalApplies,
    find: (text) => (RESOLVE_ACCESS_CALL_RE.test(text) ? [] : regexMatches(RUN_RETRIEVAL_CALL_RE, text)),
  },
  {
    id: 'chunk-writer',
    description: 'document_chunks written (insert, update, upsert) outside src/lib/rag/ingest/',
    appliesTo: writerRuleApplies('chunk-writer'),
    find: (text) => regexMatches(CHUNK_WRITE_RE, text),
  },
  {
    id: 'document-insert',
    description: 'documents row inserted outside src/lib/rag/ingest/',
    appliesTo: writerRuleApplies('document-insert'),
    find: (text) => regexMatches(DOCUMENT_INSERT_RE, text),
  },
  {
    id: 'writer-rpc',
    description: 'ingest writer RPC called outside src/lib/rag/ingest/',
    appliesTo: writerRuleApplies('writer-rpc'),
    find: (text) => regexMatches(WRITER_RPC_RE, text),
  },
  {
    id: 'doc-type-branching',
    description: 'document type compared or switched on outside src/lib/rag/ingest/profiles/ (profiles are data, D-13)',
    appliesTo: docTypeRuleApplies,
    find: (text) => [
      ...regexMatches(DOC_TYPE_COMPARE_RE, text),
      ...regexMatches(DOC_TYPE_COMPARE_REVERSED_RE, text),
      ...regexMatches(DOC_TYPE_SWITCH_RE, text),
    ],
  },
  {
    id: 'ledger-table-write',
    description: 'ledger, cache or budget tables mutated via PostgREST outside SQL RPCs (D-04)',
    appliesTo: inSrc,
    find: (text) => regexMatches(LEDGER_TABLE_WRITE_RE, text),
  },
  {
    id: 'ledger-rpc',
    description: 'ingestion_job RPC called outside src/lib/rag/ingest/ledger.ts',
    appliesTo: outsideLedgerClient,
    find: (text) => regexMatches(LEDGER_RPC_RE, text),
  },
  {
    id: 'budget-rpc',
    description: 'parse or batch budget RPC called outside src/lib/rag/ingest/guard/cloud-budget.ts',
    appliesTo: outsideBudgetClient,
    find: (text) => regexMatches(BUDGET_RPC_RE, text),
  },
  {
    id: 'cache-rpc',
    description:
      'cache RPC called outside its home: parse cache in src/lib/rag/ingest/parse-cache.ts, rag_cache_* in src/lib/rag/cache/, rag_tenant_language_shares in src/lib/rag/query/',
    appliesTo: everywhere,
    find: findCacheRpc,
  },
  {
    id: 'backfill-rpc',
    description: 'backfill batch RPC called outside src/lib/rag/ingest/backfill/',
    appliesTo: outsideBackfillDir,
    find: (text) => regexMatches(BACKFILL_RPC_RE, text),
  },
  {
    id: 'terminology-rpc',
    description:
      'rag_term_* RPC call, table access or rag_term_* name in a string constant under src/ outside src/lib/rag/terminology/ (read through getTerminologyLexicon)',
    appliesTo: outsideTerminologyDir,
    find: (text) => [
      ...regexMatches(TERMINOLOGY_RPC_RE, text),
      ...regexMatches(TERMINOLOGY_TABLE_RE, text),
      ...regexMatches(TERMINOLOGY_NAME_RE, text),
    ],
  },
  {
    id: 'table-lookup-rpc',
    description: `deterministic lookup RPC (${TABLE_LOOKUP_RPCS.join(', ')}) called outside src/lib/rag (go through runRetrieval)`,
    appliesTo: outsideRag,
    find: (text) => regexMatches(TABLE_LOOKUP_RPC_RE, text),
  },
  {
    id: 'table-lookup-sql',
    description: 'SQL text, a query builder call, or a generation or model import in the table lookup module (D-16: token arrays only)',
    appliesTo: isTableLookupModule,
    find: (text, rel) => findTableLookupSql(text, rel),
  },
  {
    id: 'rerank-http',
    description: 'hosted rerank HTTP call outside src/lib/rag/rerank/',
    appliesTo: outsideRerankHttp,
    find: (text) => {
      const out = [];
      out.push(...regexMatches(/fetch\s*\([^)\n]*api\.cohere\.com/g, text));
      out.push(...regexMatches(/fetch\s*\([^)\n]*api\.voyageai\.com/g, text));
      out.push(...regexMatches(/fetch\s*\(\s*[`'"][^`'"\n]*\/rerank/g, text));
      out.push(...regexMatches(/fetch\s*\(\s*`[^`\n]*\/rerank/g, text));
      return out;
    },
  },
  {
    id: 'lakera-http',
    description: 'Lakera Guard host or guard endpoint path outside src/lib/rag/security/lakera.ts (the gated adapter)',
    appliesTo: outsideLakeraAdapter,
    find: (text) => [
      ...regexMatches(/\b(?:[a-z0-9-]+\.)*api\.lakera\.ai\b/gi, text),
      ...regexMatches(/\/v2\/guard\b/g, text),
    ],
  },
  {
    id: 'semantic-detector-provider',
    description: `semantic detector adapter (${SEMANTIC_ADAPTER}) imported outside ${SEMANTIC_ADAPTER_IMPORTER}, or the detector prompt imported with a provider SDK outside the adapter (D-24)`,
    appliesTo: outsideSemanticAdapter,
    find: findSemanticProviderReach,
  },
  {
    id: 'langchain-import',
    description: `@langchain package imported outside ${LANGCHAIN_DIR} (D-19)`,
    appliesTo: outsideLangchainDir,
    enforcedOnAllowlisted: outsideSelfTests,
    find: (text) => importMatches(text, ({ spec }) => (LANGCHAIN_PACKAGE_RE.test(spec) ? spec : null)),
  },
  {
    id: 'langchain-adapter-reach',
    description: 'the LangChain adapter imports outside its allow-list (LANGCHAIN_ADAPTER_ALLOWED_IMPORTS, D-18)',
    appliesTo: inLangchainDir,
    find: (text, rel) => importMatches(text, (imp) => (adapterImportAllowed(rel, imp) ? null : imp.spec)),
  },
  {
    id: 'query-llm-call',
    description: 'query-LLM client imported outside src/lib/rag/query/ and deps.ts, or an ai generate/stream call in src/lib/rag/query/ outside llm.ts (D-13)',
    appliesTo: everywhere,
    find: findQueryLlmCall,
  },
  {
    id: 'eval-harness-import',
    description: 'src/ must not import eval/harness (the eval harness and its fakes stay out of the app bundle)',
    appliesTo: inSrc,
    find: (text, rel) => importMatches(text, ({ spec }) => (reachesEvalHarness(rel, spec) ? spec : null)),
  },
  {
    id: 'scope-gate-reach',
    description: 'scope-gate SQL name (rag_scope_*) or centroid loading outside src/lib/rag/ (go through the @/lib/rag scope-gate API, D-30)',
    appliesTo: (rel) => outsideRag(rel) && rel !== BOUNDARY_SCRIPT,
    find: (text) => [...regexMatches(SCOPE_GATE_NAME_RE, text), ...regexMatches(SCOPE_GATE_LOADER_RE, text)],
  },
  {
    id: 'model-routing-retrieval',
    description: 'model-routing code imports retrieval, a search backend or an embedder (routing decides from the query plan only, D-30)',
    appliesTo: (rel) => rel.startsWith(MODEL_ROUTING_PREFIX),
    find: findRetrievalReach,
  },
  {
    id: 'whatsapp-history-retrieval',
    description: 'WhatsApp history code calls embeddings or search directly (use buildHistoryWindow from @/lib/rag, D-30)',
    appliesTo: (rel) => rel.startsWith(WHATSAPP_HISTORY_PREFIX),
    find: findRetrievalReach,
  },
  {
    id: 'zod-v4',
    description: 'zod 4 (zod/v4, zod/mini) imported in app code; only LangChain\'s nested copy uses zod 4 (D-20)',
    appliesTo: everywhere,
    find: (text) => importMatches(text, ({ spec }) => (ZOD_V4_RE.test(spec) ? spec : null)),
  },
  {
    id: 'retrieve-endpoint',
    description: `the Python retrieve endpoint path called outside ${PYTHON_RUNTIME_CLIENT} (D-18)`,
    appliesTo: (rel) => rel !== PYTHON_RUNTIME_CLIENT,
    enforcedOnAllowlisted: notUnder(RETRIEVE_ENDPOINT_EXEMPT_ALLOWLISTED),
    find: (text) => regexMatches(RETRIEVE_ENDPOINT_RE, text),
  },
  {
    id: 'retrieve-token-mint',
    description: `the retrieve token module imported, re-exported or its minter aliased outside ${PYTHON_RUNTIME_CLIENT} (D-18)`,
    appliesTo: everywhere,
    enforcedOnAllowlisted: notUnder(RETRIEVE_TOKEN_MINT_EXEMPT_ALLOWLISTED),
    find: findRetrieveTokenMint,
  },
  {
    id: 'retrieve-token-secret',
    description: 'the retrieve token secret name outside the token module, the client module, env, config, deps and the config scripts (D-18)',
    appliesTo: (rel) => rel !== BOUNDARY_SCRIPT && !RETRIEVE_TOKEN_SECRET_HOMES.some((h) => pathMatches(rel, h.path)),
    enforcedOnAllowlisted: notUnder(RETRIEVE_TOKEN_SECRET_EXEMPT_ALLOWLISTED),
    find: (text) => regexMatches(RETRIEVE_TOKEN_SECRET_RE, text),
  },
  {
    id: 'python-retrieval-rpc',
    description: `PostgREST path under ${PYTHON_SIDECAR_ROOT} outside its two RPC clients, or another database channel under retrieval/ (D-18)`,
    roots: [PYTHON_SIDECAR_ROOT],
    extensions: new Set(['.py']),
    appliesTo: everywhere,
    find: findPythonDatabaseReach,
  },
];

export function isAllowlisted(rel) {
  return ALLOWLIST.some((a) => (a.path.endsWith('/') ? rel.startsWith(a.path) : rel === a.path));
}

// A rule that declares its own roots and extensions scans only that tree, and no other rule scans it (Phase 8: Python files).
const hasOwnTree = (rule) => rule.roots !== undefined || rule.extensions !== undefined;

function walk(dir, extensions = SCAN_EXTENSIONS, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, extensions, files);
    else if (extensions.has(path.extname(entry.name))) files.push(full);
  }
  return files;
}

export function collectFiles(root, roots = SCAN_ROOTS, extensions = SCAN_EXTENSIONS) {
  const seen = new Set();
  for (const scanRoot of roots) {
    for (const file of walk(path.join(root, scanRoot), extensions)) seen.add(file);
  }
  return [...seen].sort();
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

function scanTree(root, files, rules, { stripJsComments }, violations) {
  for (const file of files) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    const allowlisted = isAllowlisted(rel);
    const active = rules.filter(
      (rule) => rule.appliesTo(rel) && (!allowlisted || (rule.enforcedOnAllowlisted?.(rel) ?? false)),
    );
    if (active.length === 0) continue;
    const raw = fs.readFileSync(file, 'utf8');
    const text = stripJsComments ? stripComments(raw) : raw;
    const seen = new Set();
    for (const rule of active) {
      for (const hit of rule.find(text, rel)) {
        const line = lineOf(text, hit.index);
        const key = `${line}:${rule.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        violations.push({ file: rel, line, rule: rule.id, message: hit.message });
      }
    }
  }
}

export function scannedFileCount(root = DEFAULT_ROOT) {
  return RULES.filter(hasOwnTree).reduce((n, rule) => n + collectFiles(root, rule.roots, rule.extensions).length, collectFiles(root).length);
}

export function checkBoundary(root = DEFAULT_ROOT) {
  const violations = [];
  scanTree(root, collectFiles(root), RULES.filter((rule) => !hasOwnTree(rule)), { stripJsComments: true }, violations);
  // stripComments knows JS syntax only, so a rule with its own tree reads the file as written.
  for (const rule of RULES.filter(hasOwnTree)) {
    scanTree(root, collectFiles(root, rule.roots, rule.extensions), [rule], { stripJsComments: false }, violations);
  }
  return violations;
}

function parseArgs(argv) {
  const args = { root: DEFAULT_ROOT };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--root') args.root = path.resolve(argv[++i] ?? '');
  }
  return args;
}

function main() {
  const { root } = parseArgs(process.argv.slice(2));
  const violations = checkBoundary(root);
  if (violations.length === 0) {
    console.log(`[check-rag-boundary] ok: ${scannedFileCount(root)} file(s) scanned, no boundary violations`);
    return 0;
  }
  for (const v of violations) console.error(`${v.file}:${v.line} [${v.rule}] ${v.message}`);
  console.error(`[check-rag-boundary] ${violations.length} violation(s)`);
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
