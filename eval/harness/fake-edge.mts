import { randomBytes } from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { PGlite } from '@electric-sql/pglite';
import { fakeRerankScores } from './fake-reranker.mts';
import { embedText } from './fixture-embedder.mts';

export interface FakeEdgeError {
  method: string;
  url: string;
  status: number;
  message: string;
}

export interface FakeEdgeCall {
  method: string;
  path: string;
  model?: string;
  /** The query string of a table read, so tests can assert which ids a request named. */
  query?: string;
  /** The parsed body of a /rest/v1/rpc/ call, with its key order; only with FakeEdgeOptions.recordRpcArgs. */
  args?: Record<string, unknown>;
  /** The raw request body of a /v2/rerank or /v1/rerank call; only with FakeEdgeOptions.recordRerankBodies (plan 08-22c). */
  body?: string;
}

export interface FakeEdge {
  url: string;
  errors: FakeEdgeError[];
  calls: FakeEdgeCall[];
  /**
   * Serves REST and RPC requests from another fixture database from now on (storage and embeddings are unchanged). The eval
   * harness uses it for the isolated table_split tenants: the app modules keep the edge URL they saw at import time.
   */
  useDatabase(db: PGlite): void;
  close(): Promise<void>;
}

const RPC_ARGUMENTS: Record<string, { vector: string; allowed: string[] }> = {
  match_document_chunks: {
    vector: 'query_embedding',
    allowed: ['query_embedding', 'match_count', 'similarity_threshold', 'p_access_keys', 'p_access_all', 'p_dense_storage'],
  },
  match_documents_by_workspace: {
    vector: 'p_query_embedding',
    allowed: ['p_query_embedding', 'p_match_count', 'p_min_similarity', 'p_org_id', 'p_user_id', 'p_access_keys', 'p_access_all', 'p_dense_storage'],
  },
};

// Phase 7 vector sync and re-validation RPCs (0703-0705), reconcile RPCs (0707) and purge RPCs (0740): served by the generic path, with exactly these argument names.
const VECTOR_SYNC_RPC_ARGUMENTS: Record<string, readonly string[]> = {
  rag_vector_sync_claim: ['p_limit', 'p_lease_seconds'],
  rag_vector_sync_complete: ['p_ids'],
  rag_vector_sync_fail: ['p_id', 'p_error'],
  rag_vector_sync_checkpoint: ['p_id', 'p_cursor'],
  rag_vector_sync_expand: ['p_id', 'p_limit'],
  rag_vector_sync_requeue_dead: ['p_target'],
  rag_vector_sync_set_target: ['p_target', 'p_enabled', 'p_actor'],
  rag_validate_chunks: ['p_tenant_key', 'p_ids', 'p_profile_id'],
  rag_vector_sync_document_rows: ['p_tenant_key', 'p_document_id', 'p_profile_id', 'p_after', 'p_limit'],
  rag_vector_sync_chunk_row: ['p_tenant_key', 'p_chunk_id', 'p_profile_id'],
  rag_vector_sync_profiles: [],
  rag_backend_readiness: ['p_target', 'p_profile_id', 'p_tenant_key'],
  rag_vector_sync_reconcile_summary: ['p_tenant_key', 'p_profile_id'],
  rag_vector_sync_bucket_rows: ['p_tenant_key', 'p_profile_id', 'p_bucket', 'p_after', 'p_limit'],
  rag_vector_sync_tenants: ['p_target', 'p_profile_id'],
  rag_vector_sync_enqueue_repair: ['p_target', 'p_entity', 'p_entity_id', 'p_tenant_key', 'p_profile_id'],
  rag_set_backend_index_state: ['p_target', 'p_profile_id', 'p_tenant_key', 'p_state', 'p_supabase_count', 'p_backend_count', 'p_error'],
  rag_vector_sync_prune: ['p_days'],
  rag_vector_sync_enqueue_purge: ['p_tenant_key', 'p_lineage_id', 'p_document_ids', 'p_actor', 'p_reason_code'],
  rag_vector_sync_purge_row: ['p_purge_id'],
  rag_vector_sync_purge_complete: ['p_purge_id', 'p_target', 'p_collections', 'p_points'],
  rag_vector_sync_purge_status: ['p_tenant_key', 'p_lineage_id'],
  rag_vector_sync_purged_documents: ['p_target', 'p_tenant_key', 'p_after', 'p_limit'],
  rag_vector_sync_purge_reopen: ['p_purge_id', 'p_target'],
  rag_vector_sync_enqueue_stale: ['p_target', 'p_tenant_key', 'p_chunk_ids'],
};

const GENERIC_RPC_NAME = /^(?:rag_[a-z0-9_]+|match_chunks_by_profile|hybrid_search_chunks|hybrid_search_translations)$/;
const FIXTURE_SERVICE_ROLE_KEY = 'fixture-service-role-key-placeholder';
const VECTOR_ARGUMENT_TYPES = new Set(['vector', 'halfvec']);
const JSON_ARGUMENT_TYPES = new Set(['json', 'jsonb']);
const SQLSTATE_RE = /^[0-9A-Z]{5}$/;
const SQLSTATE_STATUS: Record<string, number> = { '42501': 403, '23503': 409, '23505': 409, '42883': 404 };

// Input arguments of the public function with this name (PostgREST resolves named arguments against the same list); one row per overload.
const RPC_SIGNATURE_SQL = `
SELECT COALESCE(jsonb_agg(jsonb_build_object('name', a.name, 'type', format_type(a.type, NULL)) ORDER BY a.ord) FILTER (WHERE a.name IS NOT NULL), '[]'::jsonb) AS args,
  (NOT p.proretset AND (SELECT t.typtype FROM pg_type t WHERE t.oid = p.prorettype) = 'c') AS single_composite,
  p.pronargdefaults AS defaults
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace AND n.nspname = 'public'
LEFT JOIN LATERAL (
  SELECT t.ord, t.type, nm.name
  FROM unnest(COALESCE(p.proallargtypes, p.proargtypes::oid[])) WITH ORDINALITY AS t(type, ord)
  LEFT JOIN unnest(p.proargnames) WITH ORDINALITY AS nm(name, ord) ON nm.ord = t.ord
  LEFT JOIN unnest(p.proargmodes::text[]) WITH ORDINALITY AS md(mode, ord) ON md.ord = t.ord
  WHERE COALESCE(md.mode, 'i') IN ('i', 'b', 'v')
) a ON true
WHERE p.proname = $1 AND p.prokind = 'f'
GROUP BY p.oid, p.proretset, p.prorettype`;

interface RpcSignature {
  args: Map<string, string>;
  /** Input arguments without a default: a call must name all of them to match this overload. */
  required: Set<string>;
  /** Non-SETOF composite: PostgREST answers one JSON object (or null), not an array. */
  singleComposite: boolean;
}

const TABLE_COLUMNS: Record<string, string[]> = {
  documents: [
    'id',
    'filename',
    'content',
    'metadata',
    'created_at',
    'source',
    'source_provider',
    'source_file_id',
    'organization_id',
    'user_id',
    'is_current',
    'status',
    'tenant_key',
    'lineage_id',
    'version',
    'doc_type',
    'version_label',
    'access_groups',
    // Phase 5.2 D-49, D-50: the version-label reads (fetchAssemblyRows, fetchVersionColumns) while RAG_VERSION_LABELS is on.
    'doc_date',
    'effective_from',
    // CAP-04 D-48 (plan 09-23): the import validity carry reads the replaced version's file hash and dates.
    'effective_to',
    'effective_dates_origin',
    'file_sha256',
  ],
  document_chunks: [
    'id',
    'document_id',
    'content',
    'metadata',
    'created_at',
    'organization_id',
    'chunk_index',
    'is_current',
    'status',
    'tenant_key',
    'version',
    'doc_type',
    'access_groups',
    'language',
  ],
  organization_members: ['id', 'organization_id', 'user_id', 'role', 'created_at'],
  organizations: ['id', 'name', 'slug', 'owner_id', 'is_personal', 'subscription_tier', 'created_at'],
  // Read by effectiveTierBounds when a job is enqueued (D-13); the ingest mode's --force-tier writes it in the database directly.
  rag_parse_tier_overrides: ['doc_type', 'min_tier', 'max_tier'],
  // The admin guard (isAdminUser) and the terminology admin versions read (D-05).
  admin_users: ['id'],
  rag_term_layers: ['layer_key', 'version', 'entries_sha256'],
  // Phase 5.2 D-52: the batched supersession read of fetchVersionPairs (RAG_VERSION_LABELS on, tenant key known).
  rag_supersession_candidates: ['document_id', 'candidate_document_id', 'status'],
  // Phase 4.3 D-27: the share refusal reads the chat's answer-record citations (loadCitedDocuments).
  rag_answer_records: ['citations'],
  // Plan 08.1-34: the common-term cutoff reads df and N of the request's tenant (readCommonTermStats).
  rag_lexical_df: ['lexeme', 'df'],
  rag_lexical_corpus: ['chunk_count'],
};

/** Tables granted to service_role only (as in the database): the anon key is refused before any read. */
const SERVICE_ROLE_TABLES: ReadonlySet<string> = new Set(['rag_lexical_df', 'rag_lexical_corpus']);

type FilterOperator = 'eq' | 'in' | 'is.null' | 'ov';

const TABLE_FILTERS: Record<string, Record<string, FilterOperator[]>> = {
  documents: {
    id: ['eq', 'in'],
    organization_id: ['eq', 'is.null'],
    user_id: ['eq'],
    is_current: ['eq'],
    status: ['eq'],
    tenant_key: ['eq'],
    lineage_id: ['eq', 'in'],
    version: ['eq'],
    doc_type: ['eq'],
    access_groups: ['ov'],
  },
  document_chunks: {
    id: ['eq', 'in'],
    document_id: ['eq', 'in'],
    is_current: ['eq'],
    status: ['eq'],
    tenant_key: ['eq'],
    version: ['eq'],
    doc_type: ['eq'],
    access_groups: ['ov'],
  },
  organization_members: { id: ['eq'], organization_id: ['eq'], user_id: ['eq'] },
  organizations: { id: ['eq'] },
  rag_parse_tier_overrides: { doc_type: ['eq'] },
  admin_users: { id: ['eq'] },
  rag_term_layers: { layer_key: ['eq'] },
  rag_supersession_candidates: { tenant_key: ['eq'], document_id: ['in'], candidate_document_id: ['in'], status: ['in'] },
  rag_answer_records: { chat_id: ['eq'] },
  rag_lexical_df: { tenant_key: ['eq'], corpus: ['eq'], lexeme: ['in'] },
  rag_lexical_corpus: { tenant_key: ['eq'], corpus: ['eq'] },
};

/** Value type of a filtered column; a column that is not listed holds a uuid. */
const FILTER_VALUE_TYPES: Record<string, 'boolean' | 'integer' | 'text'> = {
  is_current: 'boolean',
  version: 'integer',
  status: 'text',
  tenant_key: 'text',
  doc_type: 'text',
  layer_key: 'text',
  corpus: 'text',
};
/** Text columns whose in-list holds fixed status words, not uuids. */
const TEXT_IN_COLUMNS: ReadonlySet<string> = new Set(['status']);
const STATUS_WORD_RE = /^[a-z][a-z_]{0,31}$/;
/** Plan 08.1-34: the lexeme in-list of the common-term read holds letters-only tokens. */
const LEXEME_IN_COLUMNS: ReadonlySet<string> = new Set(['lexeme']);
const LEXEME_RE = /^\p{L}{1,64}$/u;
const BOOLEAN_FILTER_RE = /^(true|false)$/;
const INTEGER_FILTER_RE = /^-?\d{1,9}$/;

const OR_ILIKE_COLUMNS: Record<string, string> = {
  content: '"content"',
  'metadata->>name': `("metadata"->>'name')`,
  'metadata->>image_context': `("metadata"->>'image_context')`,
};
const IMAGE_URL_PARAM = 'metadata->>image_url';
const IMAGE_URL_SQL = `("metadata"->>'image_url')`;
const OR_TABLE = 'document_chunks';
const MAX_IN_VALUES = 1000;
/** Phase 4.3 access keys (the 0921 label shape): all, or a u:/g: prefix and a uuid. */
const ACCESS_KEY_RE = /^(all|[gu]:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const MAX_OR_CONDITIONS = 50;
const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const VECTOR_TEXT_RE = /^\[[-+0-9eE.,\s]*\]$/;
const MAX_BODY_BYTES = 5 * 1024 * 1024;
const MAX_LIMIT = 1000;
const OBJECT_ACCEPT = 'application/vnd.pgrst.object+json';
/** Matches `OBJECT_KEY_PATTERN` in src/lib/rag/ingest/object-store.ts (duplicated to avoid loading app env). */
const OBJECT_KEY_PATTERN = /^[A-Za-z0-9_/!.*'() &$=@;:+,?-]*$/;
const DEFAULT_JWT_SERVICE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.fixture-default-signature-placeholder';
const DEFAULT_ANON_KEY = 'fixture-anon-key-placeholder';
const STORAGE_OBJECT_PATH = /^\/storage\/v1\/object\/([^/]+)\/(.+)$/;
const STORAGE_LIST_PATH = /^\/storage\/v1\/object\/list\/([^/]+)$/;

function defaultServiceKeys(): string[] {
  return [DEFAULT_JWT_SERVICE_KEY, FIXTURE_SERVICE_ROLE_KEY, `sb_secret_${randomBytes(12).toString('hex')}`];
}

type RpcRole = 'anon' | 'service_role';

function roleMappedRpcName(fn: string): boolean {
  return GENERIC_RPC_NAME.test(fn);
}

function resolveRpcRole(req: http.IncomingMessage, serviceKeys: string[], anonKey: string): RpcRole {
  const apiKeyRaw = req.headers.apikey;
  const apiKey = typeof apiKeyRaw === 'string' ? apiKeyRaw : undefined;
  if (!apiKey) throw new Rejection(401, 'missing api key');
  if (apiKey === anonKey) return 'anon';
  if (serviceKeys.includes(apiKey)) return 'service_role';
  throw new Rejection(401, 'invalid api key');
}

function isJwtShapedServiceKey(key: string): boolean {
  return key.startsWith('eyJ') && key.split('.').length === 3;
}

function assertStorageObjectKey(key: string): void {
  if (key === '' || key.includes('..') || !OBJECT_KEY_PATTERN.test(key) || key.startsWith('/')) {
    throw new Rejection(400, 'invalid object key');
  }
  for (const segment of key.split('/')) {
    if (segment === '' || segment === '.' || segment === '..') throw new Rejection(400, 'invalid object key');
  }
}

function storageMapKey(bucket: string, objectKey: string): string {
  return `${bucket}\0${objectKey}`;
}

function resolveStorageServiceKey(
  req: http.IncomingMessage,
  serviceKeys: string[],
  anonKey: string,
): string {
  const apiKeyRaw = req.headers.apikey;
  const apiKey = typeof apiKeyRaw === 'string' ? apiKeyRaw : undefined;
  const authRaw = req.headers.authorization;
  const bearerMatch = typeof authRaw === 'string' ? /^Bearer\s+(.+)$/i.exec(authRaw) : null;
  const bearer = bearerMatch?.[1];

  if (!apiKey && bearer?.startsWith('sb_secret_')) {
    throw new Rejection(401, 'invalid api key');
  }

  const candidates = new Set<string>();
  if (apiKey) candidates.add(apiKey);
  if (bearer && isJwtShapedServiceKey(bearer)) candidates.add(bearer);

  if (candidates.size === 0) throw new Rejection(401, 'missing api key');

  for (const candidate of candidates) {
    if (candidate === anonKey) throw new Rejection(401, 'anon key cannot access storage');
    if (serviceKeys.includes(candidate)) return candidate;
  }

  throw new Rejection(401, 'invalid api key');
}

function readBodyBuffer(req: http.IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Rejection(413, 'request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

class Rejection extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body?: unknown,
  ) {
    super(message);
  }
}

function databaseRejection(fn: string, error: unknown): Rejection {
  const failure = error as { code?: unknown; detail?: unknown; hint?: unknown };
  const message = error instanceof Error ? error.message : String(error);
  if (typeof failure.code === 'string' && SQLSTATE_RE.test(failure.code)) {
    const status = SQLSTATE_STATUS[failure.code] ?? 400;
    const details = typeof failure.detail === 'string' ? failure.detail : null;
    const hint = typeof failure.hint === 'string' ? failure.hint : null;
    return new Rejection(status, message, { code: failure.code, message, details, hint });
  }
  return new Rejection(400, `rpc ${fn} failed: ${message}`);
}

function jsonReplacer(_key: string, value: unknown): unknown {
  return typeof value === 'bigint' ? Number(value) : value;
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Rejection(413, 'request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function parseJsonObject(raw: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Rejection(400, 'request body is not valid JSON');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Rejection(400, 'request body must be a JSON object');
  return parsed as Record<string, unknown>;
}

const FAKE_RERANK_MODEL_RE = /^fake-/;

function requireBearer(req: http.IncomingMessage): void {
  const auth = req.headers.authorization;
  if (typeof auth !== 'string' || !/^Bearer\s+\S+/i.test(auth)) {
    throw new Rejection(401, 'missing or invalid authorization');
  }
}

function parsePositiveHeader(req: http.IncomingMessage, name: string): number {
  const raw = req.headers[name];
  const value = typeof raw === 'string' ? Number(raw) : NaN;
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assertFakeRerankModel(model: unknown): string {
  if (typeof model !== 'string' || !FAKE_RERANK_MODEL_RE.test(model)) {
    throw new Rejection(400, 'only fake-* rerank model ids are supported on the fixture edge');
  }
  return model;
}

function parseRerankDocuments(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0 || !value.every((x) => typeof x === 'string')) {
    throw new Rejection(400, 'documents must be a non-empty array of strings');
  }
  return value;
}

function splitSentences(text: string): string[] {
  const parts = text
    .split(/(?<=[.!?。！？\n])\s*/u)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);
  return parts.length > 0 ? parts : [text];
}

function bestRelevantSpan(query: string, document: string): { start: number; end: number; score: number } | undefined {
  let best: { start: number; end: number; score: number } | undefined;
  for (const sentence of splitSentences(document)) {
    const score = fakeRerankScores(query, [sentence])[0] ?? 0;
    const byteIndex = document.indexOf(sentence);
    if (byteIndex < 0) continue;
    const start = Array.from(document.slice(0, byteIndex)).length;
    const end = start + Array.from(sentence).length;
    if (!best || score > best.score) best = { start, end, score };
  }
  return best;
}

function rerankUsageTokens(query: string, docs: string[]): number {
  const text = query + docs.join('');
  return Math.max(1, Math.ceil(text.length / 4));
}

async function handleFakeCohereRerank(
  req: http.IncomingMessage,
  body: Record<string, unknown>,
  calls: FakeEdgeCall[],
  rawBody?: string,
): Promise<unknown> {
  requireBearer(req);
  if (String(req.headers['x-fake-rerank-fail'] ?? '') === '1') {
    throw new Rejection(503, 'fixture rerank failure injected');
  }
  const delayMs = parsePositiveHeader(req, 'x-fake-rerank-delay-ms');
  if (delayMs > 0) await sleep(delayMs);

  const model = assertFakeRerankModel(body.model);
  const query = typeof body.query === 'string' ? body.query : '';
  if (!query) throw new Rejection(400, 'query must be a string');
  const documents = parseRerankDocuments(body.documents);
  calls.push({ method: 'POST', path: '/v2/rerank', model, ...(rawBody !== undefined ? { body: rawBody } : {}) });

  const wantSpans =
    body.relevant_spans !== undefined &&
    typeof body.relevant_spans === 'object' &&
    body.relevant_spans !== null &&
    (body.relevant_spans as { mode?: string }).mode === 'enabled';

  const scores = fakeRerankScores(query, documents, {});
  const results = scores
    .map((relevance_score, index) => {
      const row: Record<string, unknown> = { index, relevance_score };
      if (wantSpans) {
        const span = bestRelevantSpan(query, documents[index] ?? '');
        if (span) row.relevant_spans = [{ start: span.start, end: span.end, score: span.score }];
      }
      return row;
    })
    .sort((a, b) => (b.relevance_score as number) - (a.relevance_score as number));

  return {
    id: 'fixture-response-id-placeholder',
    results,
    meta: { billed_units: { search_units: 1 } },
  };
}

async function handleFakeVoyageRerank(
  req: http.IncomingMessage,
  body: Record<string, unknown>,
  calls: FakeEdgeCall[],
  rawBody?: string,
): Promise<unknown> {
  requireBearer(req);
  if (String(req.headers['x-fake-rerank-fail'] ?? '') === '1') {
    throw new Rejection(503, 'fixture rerank failure injected');
  }
  const delayMs = parsePositiveHeader(req, 'x-fake-rerank-delay-ms');
  if (delayMs > 0) await sleep(delayMs);

  const model = assertFakeRerankModel(body.model);
  const query = typeof body.query === 'string' ? body.query : '';
  if (!query) throw new Rejection(400, 'query must be a string');
  const documents = parseRerankDocuments(body.documents);
  calls.push({ method: 'POST', path: '/v1/rerank', model, ...(rawBody !== undefined ? { body: rawBody } : {}) });

  const scores = fakeRerankScores(query, documents, {});
  const data = scores
    .map((relevance_score, index) => ({ relevance_score, index }))
    .sort((a, b) => b.relevance_score - a.relevance_score);

  return {
    object: 'list',
    data,
    model,
    usage: { total_tokens: rerankUsageTokens(query, documents) },
  };
}

function toVectorText(value: unknown, argName: string): string {
  if (Array.isArray(value)) {
    if (!value.every((x) => typeof x === 'number' && Number.isFinite(x))) throw new Rejection(400, `${argName} must contain only finite numbers`);
    return `[${value.join(',')}]`;
  }
  if (typeof value === 'string' && VECTOR_TEXT_RE.test(value)) return value;
  throw new Rejection(400, `${argName} must be an array of numbers or pgvector text`);
}

function createHandlers(
  db: PGlite,
  calls: FakeEdgeCall[],
  extras: { documentFilenameFilter: boolean; serviceKeys: string[]; anonKey: string; recordRpcArgs: boolean },
) {
  const signatures = new Map<string, RpcSignature[]>();

  async function overloadsOf(fn: string): Promise<RpcSignature[]> {
    const cached = signatures.get(fn);
    if (cached) return cached;
    const result = await db.query<{ args: Array<{ name: string; type: string }>; single_composite: boolean; defaults: number }>(RPC_SIGNATURE_SQL, [fn]);
    const overloads = result.rows.map((row) => ({
      args: new Map(row.args.map((arg) => [arg.name, arg.type])),
      required: new Set(row.args.slice(0, Math.max(row.args.length - Number(row.defaults ?? 0), 0)).map((arg) => arg.name)),
      singleComposite: row.single_composite === true,
    }));
    signatures.set(fn, overloads);
    return overloads;
  }

  /**
   * PostgREST's choice among overloads by argument names: an overload matches when it has every named argument and every argument the
   * call leaves out has a default. No match answers PGRST202 (404), more than one PGRST203 (300), as PostgREST does.
   */
  function chooseOverload(fn: string, overloads: RpcSignature[], names: string[]): RpcSignature {
    const accepting = overloads.filter((signature) => names.every((name) => signature.args.has(name)));
    const matching = accepting.filter((signature) => [...signature.required].every((name) => names.includes(name)));
    if (matching.length > 1) {
      const message = `Could not choose the best candidate function between: ${matching.map((signature) => `public.${fn}(${[...signature.args.keys()].join(', ')})`).join(', ')}`;
      throw new Rejection(300, message, { code: 'PGRST203', message, details: null, hint: 'Try renaming the parameters or the function itself in the database so function overloading can be resolved' });
    }
    const chosen = matching[0] ?? (accepting.length === 1 ? accepting[0] : undefined);
    if (!chosen) {
      const message = `Could not find the function public.${fn}(${[...names].sort().join(', ')}) in the schema cache`;
      throw new Rejection(404, message, { code: 'PGRST202', message, details: null, hint: null });
    }
    return chosen;
  }

  function bindArgument(name: string, type: string, value: unknown): unknown {
    if (value === null) return null;
    if (VECTOR_ARGUMENT_TYPES.has(type)) return toVectorText(value, name);
    if (JSON_ARGUMENT_TYPES.has(type)) return JSON.stringify(value);
    return value;
  }

  function vendorEmbeddings(kind: 'voyage' | 'deepinfra' | 'openrouter', body: Record<string, unknown>): { payload: unknown } {
    const { input, model, output_dimension: outputDimension, input_type: inputType } = body;
    const inputs = typeof input === 'string' ? [input] : input;
    if (!Array.isArray(inputs) || inputs.length === 0 || !inputs.every((x) => typeof x === 'string')) {
      throw new Rejection(400, 'input must be a string or an array of strings');
    }
    const path =
      kind === 'voyage'
        ? '/voyage/v1/embeddings'
        : kind === 'deepinfra'
          ? '/deepinfra/v1/openai/embeddings'
          : '/openrouter/api/v1/embeddings';
    const voyageDims = kind === 'voyage' ? Number(outputDimension ?? 1024) : null;
    const qwenDims =
      kind === 'voyage'
        ? null
        : String(model).includes('Qwen') || String(model).includes('qwen')
          ? 4096
          : String(model).toLowerCase().includes('bge-m3')
            ? 1024
            : 1536;
    const size = voyageDims ?? qwenDims ?? 1536;
    calls.push({
      method: 'POST',
      path,
      model: typeof model === 'string' ? model : undefined,
    });
    const data = inputs.map((text: string, index: number) => {
      const vec = embedText(text, size);
      return { object: 'embedding', index, embedding: vec };
    });
    const tokens = inputs.reduce((sum: number, text: string) => sum + Math.ceil(text.length / 4), 0);
    const responseModel =
      kind === 'voyage'
        ? 'voyage-4-large'
        : typeof model === 'string'
          ? model
          : 'fixture-qwen';
    const payload: Record<string, unknown> = {
      object: 'list',
      data,
      model: responseModel,
      usage: { prompt_tokens: tokens, total_tokens: tokens },
    };
    if (kind === 'voyage' && inputType !== undefined) payload.input_type = inputType;
    if (kind === 'voyage' && outputDimension !== undefined) payload.output_dimension = outputDimension;
    return { payload };
  }

  function embeddings(body: Record<string, unknown>): { payload: unknown } {
    const { input, model, encoding_format: encodingFormat, dimensions } = body;
    if (dimensions !== undefined && dimensions !== 1536) throw new Rejection(400, 'only 1536 dimensions are supported');
    if (encodingFormat !== undefined && encodingFormat !== 'float' && encodingFormat !== 'base64') {
      throw new Rejection(400, `unsupported encoding_format: ${String(encodingFormat)}`);
    }
    const inputs = typeof input === 'string' ? [input] : input;
    if (!Array.isArray(inputs) || inputs.length === 0 || !inputs.every((x) => typeof x === 'string')) {
      throw new Rejection(400, 'input must be a string or an array of strings');
    }
    calls.push({ method: 'POST', path: '/v1/embeddings', model: typeof model === 'string' ? model : undefined });
    const data = inputs.map((text: string, index: number) => {
      const vec = embedText(text);
      return {
        object: 'embedding',
        index,
        embedding: encodingFormat === 'base64' ? Buffer.from(new Float32Array(vec).buffer).toString('base64') : vec,
      };
    });
    const tokens = inputs.reduce((sum: number, text: string) => sum + Math.ceil(text.length / 4), 0);
    return {
      payload: { object: 'list', data, model: typeof model === 'string' ? model : 'fixture-ngram', usage: { prompt_tokens: tokens, total_tokens: tokens } },
    };
  }

  async function queryRpcRows(fn: string, sql: string, values: unknown[], role?: RpcRole): Promise<unknown[]> {
    if (!role) return (await db.query(sql, values)).rows as unknown[];
    return (await db.transaction(async (tx) => {
      await tx.exec(`SET LOCAL ROLE ${role}`);
      return (await tx.query(sql, values)).rows as unknown[];
    })) as unknown[];
  }

  async function rpc(fn: string, body: Record<string, unknown>, req?: http.IncomingMessage): Promise<unknown> {
    if (roleMappedRpcName(fn)) {
      if (!req) throw new Rejection(401, 'missing api key');
      const role = resolveRpcRole(req, extras.serviceKeys, extras.anonKey);
      return genericRpc(fn, body, role);
    }
    const spec = RPC_ARGUMENTS[fn];
    if (!spec) return genericRpc(fn, body);
    const names = Object.keys(body);
    const unknown = names.filter((name) => !spec.allowed.includes(name));
    if (unknown.length > 0) throw new Rejection(400, `unsupported rpc argument(s) for ${fn}: ${unknown.join(', ')}`);
    const values = names.map((name) => (name === spec.vector ? toVectorText(body[name], name) : body[name]));
    calls.push({ method: 'POST', path: `/rest/v1/rpc/${fn}`, ...(extras.recordRpcArgs ? { args: body } : {}) });
    const sql = `SELECT * FROM ${fn}(${names.map((name, i) => `${name} => $${i + 1}`).join(', ')})`;
    try {
      return await queryRpcRows(fn, sql, values);
    } catch (error) {
      throw new Rejection(400, `rpc ${fn} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async function genericRpc(fn: string, body: Record<string, unknown>, role?: RpcRole): Promise<unknown> {
    if (!GENERIC_RPC_NAME.test(fn)) throw new Rejection(404, `unsupported rpc function: ${fn}`);
    const overloads = await overloadsOf(fn);
    if (overloads.length === 0) throw new Rejection(404, `unsupported rpc function: ${fn}`);
    const names = Object.keys(body);
    const registered = VECTOR_SYNC_RPC_ARGUMENTS[fn];
    const unregistered = registered === undefined ? [] : names.filter((name) => !registered.includes(name));
    if (unregistered.length > 0) throw new Rejection(400, `unsupported rpc argument(s) for ${fn}: ${unregistered.join(', ')}`);
    const signature = chooseOverload(fn, overloads, names);
    const values = names.map((name) => bindArgument(name, signature.args.get(name) as string, body[name]));
    calls.push({ method: 'POST', path: `/rest/v1/rpc/${fn}`, ...(extras.recordRpcArgs ? { args: body } : {}) });
    const sql = `SELECT * FROM ${fn}(${names.map((name, i) => `${name} => $${i + 1}`).join(', ')})`;
    try {
      const rows = await queryRpcRows(fn, sql, values, role);
      return signature.singleComposite ? (rows[0] ?? null) : rows;
    } catch (error) {
      throw databaseRejection(fn, error);
    }
  }

  async function read(
    table: string,
    params: URLSearchParams,
    wantsObject: boolean,
    req?: http.IncomingMessage,
  ): Promise<{ status: number; payload: unknown }> {
    const allowedColumns = TABLE_COLUMNS[table];
    if (!allowedColumns) throw new Rejection(404, `unsupported table: ${table}`);
    if (SERVICE_ROLE_TABLES.has(table)) {
      if (!req || resolveRpcRole(req, extras.serviceKeys, extras.anonKey) !== 'service_role') {
        throw new Rejection(401, `${table} is readable by the service role only`);
      }
    }

    const filters = TABLE_FILTERS[table] ?? {};
    for (const key of new Set(params.keys())) {
      const filenameFilter = extras.documentFilenameFilter && table === 'documents' && key === 'filename';
      const supported = key === 'select' || key === 'limit' || key === 'order' || key in filters || filenameFilter || (table === OR_TABLE && (key === 'or' || key === IMAGE_URL_PARAM));
      if (!supported) throw new Rejection(400, `unsupported query parameter: ${key}`);
    }
    const select = params.get('select');
    if (!select) throw new Rejection(400, 'select parameter is required');
    const columns = select.split(',').map((column) => column.trim());
    const badColumn = columns.find((column) => !allowedColumns.includes(column));
    if (badColumn !== undefined) throw new Rejection(400, `unsupported column for ${table}: ${badColumn || '(empty)'}`);

    const where: string[] = [];
    const values: string[] = [];
    const bind = (value: string, cast = ''): string => {
      values.push(value);
      return `$${values.length}${cast}`;
    };

    for (const [column, operators] of Object.entries(filters)) {
      const raw = params.get(column);
      if (raw === null) continue;
      if (raw === 'is.null' && operators.includes('is.null')) {
        where.push(`"${column}" IS NULL`);
      } else if (raw.startsWith('eq.') && operators.includes('eq')) {
        const value = raw.slice(3);
        const valueType = FILTER_VALUE_TYPES[column];
        if (valueType === 'boolean') {
          if (!BOOLEAN_FILTER_RE.test(value)) throw new Rejection(400, `${column} filter must be true or false`);
          where.push(`"${column}" = ${bind(value, '::boolean')}`);
        } else if (valueType === 'integer') {
          if (!INTEGER_FILTER_RE.test(value)) throw new Rejection(400, `${column} filter must be an integer`);
          where.push(`"${column}" = ${bind(value, '::integer')}`);
        } else if (valueType === 'text') {
          if (value === '') throw new Rejection(400, `${column} filter must not be empty`);
          where.push(`"${column}" = ${bind(value)}`);
        } else {
          if (!UUID_RE.test(value)) throw new Rejection(400, `${column} filter must be a uuid`);
          where.push(`"${column}" = ${bind(value, '::uuid')}`);
        }
      } else if (raw.startsWith('in.(') && raw.endsWith(')') && operators.includes('in')) {
        const inner = raw.slice(4, -1);
        const list = inner === '' ? [] : inner.split(',').map((item) => item.trim());
        if (list.length > MAX_IN_VALUES) throw new Rejection(400, `${column} in-list is limited to ${MAX_IN_VALUES} values`);
        if (LEXEME_IN_COLUMNS.has(column)) {
          if (!list.every((item) => LEXEME_RE.test(item))) throw new Rejection(400, `${column} in-list must contain only letter tokens`);
          where.push(list.length === 0 ? 'FALSE' : `"${column}" IN (${list.map((item) => bind(item)).join(', ')})`);
        } else if (TEXT_IN_COLUMNS.has(column)) {
          if (!list.every((item) => STATUS_WORD_RE.test(item))) throw new Rejection(400, `${column} in-list must contain only status words`);
          where.push(list.length === 0 ? 'FALSE' : `"${column}" IN (${list.map((item) => bind(item)).join(', ')})`);
        } else {
          if (!list.every((item) => UUID_RE.test(item))) throw new Rejection(400, `${column} in-list must contain only uuids`);
          where.push(list.length === 0 ? 'FALSE' : `"${column}" IN (${list.map((item) => bind(item, '::uuid')).join(', ')})`);
        }
      } else if (raw.startsWith('ov.{') && raw.endsWith('}') && operators.includes('ov')) {
        // RESEARCH Pitfall 12: the access read is `.overlaps('access_groups', keys)`; only well-formed keys reach the database.
        const inner = raw.slice(4, -1);
        const keys = inner === '' ? [] : inner.split(',').map((item) => item.trim().replace(/^"(.*)"$/s, '$1'));
        if (keys.length === 0 || keys.length > MAX_IN_VALUES) throw new Rejection(400, `${column} overlaps list must hold 1 to ${MAX_IN_VALUES} keys`);
        if (!keys.every((key) => ACCESS_KEY_RE.test(key))) throw new Rejection(400, `${column} overlaps list must contain only access keys`);
        where.push(`"${column}" && ${bind(`{${keys.join(',')}}`, '::text[]')}`);
      } else {
        throw new Rejection(400, `unsupported operator on ${column}: ${raw.split('.')[0]}`);
      }
    }

    const filenameRaw = extras.documentFilenameFilter && table === 'documents' ? params.get('filename') : null;
    if (filenameRaw !== null) {
      if (filenameRaw.startsWith('eq.')) where.push(`"filename" = ${bind(filenameRaw.slice(3))}`);
      else if (filenameRaw.startsWith('ilike.')) where.push(`"filename" ILIKE ${bind(filenameRaw.slice(6))}`);
      else throw new Rejection(400, `unsupported operator on filename: ${filenameRaw.split('.')[0]}`);
    }

    if (table === OR_TABLE) {
      const imageUrl = params.get(IMAGE_URL_PARAM);
      if (imageUrl !== null) {
        if (imageUrl !== 'not.is.null') throw new Rejection(400, `unsupported operator on ${IMAGE_URL_PARAM}: ${imageUrl.split('.')[0]}`);
        where.push(`${IMAGE_URL_SQL} IS NOT NULL`);
      }
      for (const orRaw of params.getAll('or')) {
        if (!orRaw.startsWith('(') || !orRaw.endsWith(')')) throw new Rejection(400, 'or filter must be wrapped in parentheses');
        const conditions = orRaw.slice(1, -1).split(',');
        if (conditions.length > MAX_OR_CONDITIONS) throw new Rejection(400, `or filter is limited to ${MAX_OR_CONDITIONS} conditions`);
        const clauses = conditions.map((condition) => {
          const match = /^(content|metadata->>name|metadata->>image_context)\.ilike\.(.+)$/s.exec(condition);
          if (!match) throw new Rejection(400, `unsupported or condition: ${condition}`);
          return `${OR_ILIKE_COLUMNS[match[1]]} ILIKE ${bind(match[2])}`;
        });
        where.push(`(${clauses.join(' OR ')})`);
      }
    }

    let limitSql = '';
    const limitRaw = params.get('limit');
    if (limitRaw !== null) {
      if (!/^\d+$/.test(limitRaw) || Number(limitRaw) < 1 || Number(limitRaw) > MAX_LIMIT) throw new Rejection(400, `limit must be an integer between 1 and ${MAX_LIMIT}`);
      limitSql = ` LIMIT ${Number(limitRaw)}`;
    }

    calls.push({ method: 'GET', path: `/rest/v1/${table}`, query: params.toString() });
    const defaultOrder = `"${allowedColumns.includes('id') ? 'id' : allowedColumns[0]}"`;
    const orderRaw = params.get('order');
    let orderSql = defaultOrder;
    if (orderRaw !== null) {
      // One allow-listed column, as .order(column, { ascending }) sends it; the default order breaks ties.
      const match = /^([a-z_]+)\.(asc|desc)$/.exec(orderRaw);
      if (!match || !allowedColumns.includes(match[1])) throw new Rejection(400, `unsupported order for ${table}: ${orderRaw}`);
      orderSql = `"${match[1]}" ${match[2].toUpperCase()}, ${defaultOrder}`;
    }
    const sql = `SELECT ${columns.map((column) => `"${column}"`).join(', ')} FROM ${table}${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY ${orderSql}${limitSql}`;
    let rows: unknown[];
    try {
      rows = (await db.query(sql, values)).rows as unknown[];
    } catch (error) {
      throw new Rejection(400, `read of ${table} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (!wantsObject) return { status: 200, payload: rows };
    if (rows.length !== 1) {
      return {
        status: 406,
        payload: {
          code: 'PGRST116',
          details: `The result contains ${rows.length} rows`,
          hint: null,
          message: 'JSON object requested, multiple (or no) rows returned',
        },
      };
    }
    return { status: 200, payload: rows[0] };
  }

  return { embeddings, vendorEmbeddings, rpc, read };
}

export interface FakeEdgeOptions {
  db: PGlite;
  /** Opt in to filename eq / ilike filters on documents (the chat route resolves @mentions that way). Off by default. */
  documentFilenameFilter?: boolean;
  /** Service-role keys accepted on Storage routes (default: one JWT-shaped and one sb_secret_ placeholder). */
  serviceKeys?: string[];
  /** Anon key rejected on Storage routes. */
  anonKey?: string;
  /** Eval tests only; keeps parsed RPC bodies in memory (FakeEdgeCall.args). Off by default; never written to disk or logs. */
  recordRpcArgs?: boolean;
  /** Eval tests only (plan 08-22c); keeps the raw rerank request bodies in memory (FakeEdgeCall.body). Off by default; never logged. */
  recordRerankBodies?: boolean;
}

export async function startFakeEdge(options: FakeEdgeOptions): Promise<FakeEdge> {
  const errors: FakeEdgeError[] = [];
  const calls: FakeEdgeCall[] = [];
  const serviceKeys = options.serviceKeys ?? defaultServiceKeys();
  const anonKey = options.anonKey ?? DEFAULT_ANON_KEY;
  const handlerExtras = {
    documentFilenameFilter: options.documentFilenameFilter === true,
    serviceKeys,
    anonKey,
    recordRpcArgs: options.recordRpcArgs === true,
  };
  let handlers = createHandlers(options.db, calls, handlerExtras);
  const storageObjects = new Map<string, Buffer>();

  const sendBytes = (res: http.ServerResponse, status: number, body: Buffer, extraHeaders?: Record<string, string>) => {
    const headers: Record<string, string> = {
      'content-type': 'application/octet-stream',
      'content-length': String(body.length),
      ...extraHeaders,
    };
    res.writeHead(status, headers);
    res.end(body);
  };

  let queue: Promise<void> = Promise.resolve();
  const enqueue = (task: () => Promise<void>): Promise<void> => {
    const run = queue.then(task, task);
    queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };

  const send = (res: http.ServerResponse, status: number, payload: unknown, contentType = 'application/json') => {
    const body = JSON.stringify(payload, jsonReplacer);
    res.writeHead(status, { 'content-type': contentType, 'content-length': Buffer.byteLength(body) });
    res.end(body);
  };

  const handle = async (req: http.IncomingMessage, res: http.ServerResponse): Promise<void> => {
    const method = req.method ?? 'GET';
    const requestUrl = req.url ?? '/';
    try {
      const url = new URL(requestUrl, 'http://127.0.0.1');
      const pathname = (requestUrl.split('?')[0] ?? url.pathname).replace(/\/+/g, '/');
      const rpcMatch = /^\/rest\/v1\/rpc\/([A-Za-z0-9_]+)$/.exec(pathname);
      const tableMatch = /^\/rest\/v1\/([A-Za-z0-9_]+)$/.exec(pathname);
      const storageListMatch = STORAGE_LIST_PATH.exec(pathname);
      const storageObjectMatch = STORAGE_OBJECT_PATH.exec(pathname);

      if (pathname.startsWith('/storage/v1/')) {
        resolveStorageServiceKey(req, serviceKeys, anonKey);
      }

      if (storageListMatch) {
        if (method !== 'POST') throw new Rejection(405, `unsupported method ${method} for ${pathname}`);
        const bucket = decodeURIComponent(storageListMatch[1]);
        const body = parseJsonObject(await readBody(req));
        const prefix = typeof body.prefix === 'string' ? body.prefix : '';
        const limit = typeof body.limit === 'number' && Number.isFinite(body.limit) ? Math.min(body.limit, MAX_LIMIT) : MAX_LIMIT;
        calls.push({ method: 'POST', path: `/storage/v1/object/list/${bucket}` });
        const names: string[] = [];
        for (const mapKey of storageObjects.keys()) {
          const [b, ...rest] = mapKey.split('\0');
          const name = rest.join('\0');
          if (b !== bucket) continue;
          if (prefix && !name.startsWith(prefix)) continue;
          names.push(name);
        }
        names.sort();
        send(res, 200, names.slice(0, limit).map((name) => ({ name })));
      } else if (storageObjectMatch) {
        const bucket = decodeURIComponent(storageObjectMatch[1]);
        const objectKey = storageObjectMatch[2]
          .split('/')
          .map((part) => decodeURIComponent(part))
          .join('/');
        assertStorageObjectKey(objectKey);
        const mapKey = storageMapKey(bucket, objectKey);
        const storagePath = `/storage/v1/object/${bucket}/${objectKey}`;
        calls.push({ method, path: storagePath });

        if (method === 'GET') {
          const found = storageObjects.get(mapKey);
          if (!found) throw new Rejection(404, 'object not found');
          sendBytes(res, 200, found);
        } else if (method === 'HEAD') {
          const found = storageObjects.get(mapKey);
          if (!found) throw new Rejection(404, 'object not found');
          res.writeHead(200, { 'content-length': String(found.length), 'content-type': 'application/octet-stream' });
          res.end();
        } else if (method === 'DELETE') {
          storageObjects.delete(mapKey);
          send(res, 200, { message: 'deleted' });
        } else if (method === 'POST' || method === 'PUT') {
          const bytes = await readBodyBuffer(req);
          storageObjects.set(mapKey, bytes);
          send(res, 200, { Key: objectKey });
        } else {
          throw new Rejection(405, `unsupported method ${method} for ${pathname}`);
        }
      } else if (method === 'DELETE' && /^\/storage\/v1\/object\/[A-Za-z0-9._-]+$/.test(pathname)) {
        // storage.from(bucket).remove([...]) sends the keys as `prefixes` to the bucket path.
        const bucket = decodeURIComponent(pathname.slice('/storage/v1/object/'.length));
        const body = parseJsonObject(await readBody(req));
        const prefixes = Array.isArray(body.prefixes) ? body.prefixes.filter((key): key is string => typeof key === 'string') : [];
        const removed: Array<{ name: string }> = [];
        for (const objectKey of prefixes) {
          assertStorageObjectKey(objectKey);
          calls.push({ method, path: `/storage/v1/object/${bucket}/${objectKey}` });
          if (storageObjects.delete(storageMapKey(bucket, objectKey))) removed.push({ name: objectKey });
        }
        send(res, 200, removed);
      } else if (pathname.startsWith('/storage/v1/')) {
        throw new Rejection(404, `unsupported path: ${pathname}`);
      } else if (pathname === '/v2/rerank') {
        if (method !== 'POST') throw new Rejection(405, `unsupported method ${method} for ${pathname}`);
        const raw = await readBody(req);
        send(res, 200, await handleFakeCohereRerank(req, parseJsonObject(raw), calls, options.recordRerankBodies ? raw : undefined));
      } else if (pathname === '/v1/rerank') {
        if (method !== 'POST') throw new Rejection(405, `unsupported method ${method} for ${pathname}`);
        const raw = await readBody(req);
        send(res, 200, await handleFakeVoyageRerank(req, parseJsonObject(raw), calls, options.recordRerankBodies ? raw : undefined));
      } else if (pathname === '/v1/embeddings') {
        if (method !== 'POST') throw new Rejection(405, `unsupported method ${method} for ${pathname}`);
        const { payload } = handlers.embeddings(parseJsonObject(await readBody(req)));
        send(res, 200, payload);
      } else if (pathname === '/voyage/v1/embeddings') {
        if (method !== 'POST') throw new Rejection(405, `unsupported method ${method} for ${pathname}`);
        const { payload } = handlers.vendorEmbeddings('voyage', parseJsonObject(await readBody(req)));
        send(res, 200, payload);
      } else if (pathname === '/deepinfra/v1/openai/embeddings') {
        if (method !== 'POST') throw new Rejection(405, `unsupported method ${method} for ${pathname}`);
        const { payload } = handlers.vendorEmbeddings('deepinfra', parseJsonObject(await readBody(req)));
        send(res, 200, payload);
      } else if (pathname === '/openrouter/api/v1/embeddings') {
        if (method !== 'POST') throw new Rejection(405, `unsupported method ${method} for ${pathname}`);
        const { payload } = handlers.vendorEmbeddings('openrouter', parseJsonObject(await readBody(req)));
        send(res, 200, payload);
      } else if (rpcMatch) {
        if (method !== 'POST') throw new Rejection(405, `unsupported method ${method} for ${pathname}`);
        send(res, 200, await handlers.rpc(rpcMatch[1], parseJsonObject(await readBody(req)), req));
      } else if (tableMatch) {
        if (method !== 'GET') throw new Rejection(405, `unsupported method ${method} for ${pathname}`);
        const wantsObject = String(req.headers.accept ?? '').includes(OBJECT_ACCEPT);
        const { status, payload } = await handlers.read(tableMatch[1], url.searchParams, wantsObject, req);
        send(res, status, payload, status === 200 && wantsObject ? OBJECT_ACCEPT : 'application/json');
      } else {
        throw new Rejection(404, `unsupported path: ${pathname}`);
      }
    } catch (error) {
      const status = error instanceof Rejection ? error.status : 500;
      const message = error instanceof Error ? error.message : String(error);
      errors.push({ method, url: requestUrl, status, message });
      const body = error instanceof Rejection && error.body !== undefined ? error.body : { code: 'FAKE_EDGE_UNSUPPORTED', message };
      if (!res.headersSent) send(res, status, body);
      else res.end();
    }
  };

  const server = http.createServer((req, res) => {
    void enqueue(() => handle(req, res));
  });
  // The fake edge shares its process with the PGlite database, whose synchronous WASM work (an HNSW insert or a large UPDATE)
  // can block the event loop for seconds. With Node's default 5 s keep-alive timeout the server then closes an idle socket in
  // the same turn the client reuses it for its next request, and fetch fails ("fetch failed"). Only the client closes idle
  // sockets here (undici's own keep-alive timeout), so a blocked loop can no longer drop a request.
  server.keepAliveTimeout = 0;
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}`,
    errors,
    calls,
    useDatabase: (db: PGlite) => {
      handlers = createHandlers(db, calls, handlerExtras);
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

export function fixtureProcessEnv(edgeUrl: string, options?: { vendorEmbeddingRoutes?: boolean }): Record<string, string> {
  const env: Record<string, string> = {
    NEXT_PUBLIC_SUPABASE_URL: edgeUrl,
    OPENAI_BASE_URL: `${edgeUrl}/v1`,
    OPENAI_API_KEY: 'sk-fixture-placeholder-key-0000000000',
    OPENROUTER_API_KEY: 'sk-or-abcdefghijklmnopqrstuvwxyzabcdef',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'fixture-anon-key-placeholder',
    SUPABASE_SERVICE_ROLE_KEY: 'fixture-service-role-key-placeholder',
    VOYAGE_API_KEY: 'voyage-fixture-placeholder-key-00000000',
    DEEPINFRA_API_KEY: 'deepinfra-fixture-placeholder-key-00',
    COHERE_BASE_URL: edgeUrl.replace(/\/+$/, ''),
    COHERE_API_KEY: 'cohere-fixture-placeholder-key-00000000',
    VOYAGE_BASE_URL: `${edgeUrl.replace(/\/+$/, '')}/v1`,
    // D-02: CI, the eval pin and all fixtures run with zh, en and it, primary en.
    RAG_SUPPORTED_LANGUAGES: 'zh,en,it',
    RAG_PRIMARY_LANGUAGE: 'en',
  };
  if (options?.vendorEmbeddingRoutes) {
    env.VOYAGE_BASE_URL = `${edgeUrl}/voyage/v1`;
    env.DEEPINFRA_BASE_URL = `${edgeUrl}/deepinfra/v1/openai`;
  }
  return env;
}
