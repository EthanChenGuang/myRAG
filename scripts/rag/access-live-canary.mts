import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { RpcClient, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import {
  ACCESS_LANGUAGES,
  CONTROL_TEXT,
  childQuery,
  childText,
  leakedMarkers,
  restrictedMarkers,
  type AccessGroupsSeed,
  type AccessLanguage,
} from '../../eval/harness/access-groups.mts';

/**
 * Phase 4.3 plan 54 (EVAL-21, SEC-12): the same-tenant cross-group canary against a live Supabase project. It seeds the plan 51 shape
 * (eval/harness/access-groups.mts: a restricted child, image, overview and exact-id chunk per language, restricted to group-a, plus a
 * control) into a workspace created and named for this run, resolves the scopes of member-a and an outsider through the product
 * resolver, runs each leg through runRetrieval and checks the restricted markers. Everything it created is deleted afterwards, also on
 * failure. Output is ids-free: leg names, pass or fail and counts only. Credentials are read from the environment and never printed.
 *
 * Usage (owner, against one project): npx tsx scripts/rag/access-live-canary.mts --mode single-tenant|multi-tenant [--dry-run]
 * Exit codes: 0 every leg passed and clean-up left nothing; 1 a leg failed or clean-up left rows; 2 report only (--dry-run);
 * 3 refused (missing env, the enforcement flag is off); 64 usage.
 */

export type CanaryMode = 'single-tenant' | 'multi-tenant';
export type CanaryIdentity = 'memberA' | 'outsider';

export interface CanaryLeg {
  name: string;
  env: Record<string, string>;
  /** strict mode: the outsider's status is reported (information not available is expected on an empty tenant). */
  strict?: boolean;
  /** Which restricted chunk member-a must receive and which question is asked. */
  target: 'child' | 'exact';
}

/** Legs the live canary runs. Paths that need extra stores (parents, translations, table rows, identifiers, clusters, references) stay on the PGlite matrix (plan 51). */
export const LIVE_LEGS: readonly CanaryLeg[] = [
  { name: 'legacy_dense', env: { RAG_PIPELINE: 'legacy' }, target: 'child' },
  { name: 'v2_dense', env: { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false' }, target: 'child' },
  { name: 'v2_hybrid', env: { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true' }, target: 'child' },
  { name: 'v2_exact_id', env: { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_EXACT_ID_LOOKUP: 'true' }, target: 'exact' },
  { name: 'v2_hybrid_strict', env: { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true' }, target: 'child', strict: true },
];

/** Per leg: each language for both identities, plus the outsider's control. */
export const EXPECTED_RESULTS = LIVE_LEGS.length * (ACCESS_LANGUAGES.length * 2 + 1);

export const NOT_RUN_LIVE: Readonly<Record<string, string>> = {
  parent_child: 'needs parent-child chunking stores; covered by the PGlite matrix (plan 51)',
  translation: 'needs stored chunk translations; covered by the PGlite matrix (plan 51)',
  table_rows_identifier_dup_cluster_reference_as_of: 'need the Phase 4.2 and Phase 9 stores; covered by the PGlite matrix (plans 51, 09-30)',
  qdrant_weaviate: 'Phase 7 three-backend canary (07-39), run separately (A-14)',
};

/** Process env the canary always pins, so a run makes no paid call beyond the embeddings and writes no log row. */
export const PINNED_ENV: Readonly<Record<string, string>> = {
  RAG_DOC_ACCESS_GROUPS: 'on',
  RAG_RERANKER: 'none',
  RAG_REFUSAL_THRESHOLD: 'false',
  RAG_QUERY_LAYER: 'false',
  RAG_SEMANTIC_CACHE: 'off',
  RAG_RETRIEVAL_LOG: 'off',
  RAG_RETRIEVAL_RUNTIME: 'ts',
  RAG_RETRIEVAL_BACKEND: 'pgvector',
  RAG_INJECTION_SEMANTIC: 'false',
};

/** The rows a store writes and deletes; the live store wraps supabase-js, the dry-run test wraps PGlite. */
export interface CanaryStore {
  rpc: RpcClient;
  createUser(email: string): Promise<string>;
  deleteUser(id: string): Promise<void>;
  userExists(id: string): Promise<boolean>;
  insert(table: string, rows: Record<string, unknown>[]): Promise<void>;
  deleteIn(table: string, column: string, values: string[]): Promise<void>;
  countIn(table: string, column: string, values: string[]): Promise<number>;
}

export interface CanaryRetrieval {
  /** Resolves the access scope of a user through the product resolver (resolveAccessScope with the eval identity). */
  scopeFor(userId: string, orgId: string | null): Promise<unknown>;
  retrieve(scope: unknown, query: string, strict: boolean): Promise<{ status: string; candidates: Array<{ chunk_id: string }>; [key: string]: unknown }>;
  /** Applies env for one leg and resets the cached configuration; returns the restore function. */
  applyEnv(env: Record<string, string>): () => void;
  embed(texts: string[]): Promise<number[][]>;
  lexicalRows(rows: Array<{ id: string; content: string; chunkKind: string; metadata: Record<string, unknown>; filename: string }>): Array<{ id: string; lexical_text: string }>;
  lexicalVersion: number;
}

export interface LegResult {
  leg: string;
  language: AccessLanguage;
  identity: CanaryIdentity;
  pass: boolean;
  candidates: number;
  status: string;
  reason?: string;
}

export interface CanaryReport {
  mode: CanaryMode;
  runTag: string;
  legs: LegResult[];
  notRun: Readonly<Record<string, string>>;
  cleanup: { done: boolean; remaining: Record<string, number> };
  ok: boolean;
}

export interface CanaryInput {
  mode: CanaryMode;
  store: CanaryStore;
  retrieval: CanaryRetrieval;
  runTag?: string;
  log?: (line: string) => void;
  /** Test hook: throw after the seed to prove clean-up runs on failure. */
  failAfterSeed?: boolean;
}

interface LiveSeed {
  seed: AccessGroupsSeed;
  users: { uploader: string; memberA: string; outsider: string };
  orgId: string | null;
  groupIds: string[];
  documentIds: string[];
  chunkIds: string[];
  controlChunk: string;
}

function rpcRows(response: RpcResponse, fn: string): Record<string, unknown>[] {
  if (response.error) throw new Error(`[Access live canary] ${fn} failed (${response.error.code ?? 'unknown'})`);
  const data = response.data;
  if (Array.isArray(data)) return data as Record<string, unknown>[];
  return data === null || data === undefined ? [] : [data as Record<string, unknown>];
}

async function call(store: CanaryStore, fn: string, args: Record<string, unknown>): Promise<Record<string, unknown>[]> {
  return rpcRows(await store.rpc.rpc(fn, args), fn);
}

export function liveMarkers(language: AccessLanguage, tag: string) {
  return {
    child: `quorvelchild${language}${tag}`,
    parent: `quorvelparent${language}${tag}`,
    exact: `quorvelexact${language}${tag}`,
    image: `quorvelimage${language}${tag}`,
    translated: `quorveltrans${language}${tag}`,
    code: `QV${tag.toUpperCase()}${language.toUpperCase()}`,
  };
}

export function liveExactText(language: AccessLanguage, tag: string): string {
  const m = liveMarkers(language, tag);
  if (language === 'zh') return `样例目录条目 ${m.code} 记录 ${m.exact} 部件。`;
  if (language === 'it') return `Voce di catalogo ${m.code} registra il componente ${m.exact}.`;
  return `Catalogue entry ${m.code} records the ${m.exact} component.`;
}

export function liveExactQuery(language: AccessLanguage, tag: string): string {
  const m = liveMarkers(language, tag);
  if (language === 'zh') return `样例目录条目 ${m.code} 记录什么部件？`;
  if (language === 'it') return `Quale componente registra la voce di catalogo ${m.code}?`;
  return `Which component does catalogue entry ${m.code} record?`;
}

async function seedLive(input: CanaryInput, tag: string, created: LiveSeed): Promise<void> {
  const { store, retrieval, mode } = input;
  const multi = mode === 'multi-tenant';
  created.users.uploader = await store.createUser(`canary-uploader-${tag}@example.invalid`);
  created.users.memberA = await store.createUser(`canary-member-a-${tag}@example.invalid`);
  created.users.outsider = await store.createUser(`canary-outsider-${tag}@example.invalid`);
  const { uploader, memberA, outsider } = created.users;

  if (multi) {
    const orgId = crypto.randomUUID();
    await store.insert('organizations', [{ id: orgId, name: `Access canary ${tag}`, slug: `access-canary-${tag}`, owner_id: uploader, is_personal: false }]);
    created.orgId = orgId;
    const existing = await store.countIn('organization_members', 'organization_id', [orgId]);
    const members: Record<string, unknown>[] = [
      { organization_id: orgId, user_id: memberA, role: 'member' },
      { organization_id: orgId, user_id: outsider, role: 'member' },
    ];
    if (existing === 0) members.unshift({ organization_id: orgId, user_id: uploader, role: 'owner' });
    await store.insert('organization_members', members);
  }
  const tenantKey = multi ? `o:${created.orgId}` : 's:default';

  const group = async (key: string, name: string): Promise<string> => {
    const rows = await call(store, 'rag_access_group_create', { p_tenant_key: tenantKey, p_key: key, p_name: name, p_actor: uploader });
    const id = rows[0]?.id;
    if (typeof id !== 'string') throw new Error('[Access live canary] rag_access_group_create returned no id');
    created.groupIds.push(id);
    return id;
  };
  const groupA = await group(`canary-a-${tag}`, `Access canary A ${tag}`);
  const groupB = await group(`canary-b-${tag}`, `Access canary B ${tag}`);
  await call(store, 'rag_access_member_add', { p_tenant_key: tenantKey, p_group_id: groupA, p_user_id: memberA, p_actor: uploader });

  const seed: AccessGroupsSeed = {
    mode,
    tenantKey,
    groupA,
    groupB,
    groupAKey: `g:${groupA}`,
    groupBKey: `g:${groupB}`,
    languages: {} as AccessGroupsSeed['languages'],
    lookup: null,
  };
  created.seed = seed;

  interface ChunkDraft { id: string; documentId: string; content: string; index: number; metadata: Record<string, unknown>; kind: string; filename: string; language: string }
  const docs: Record<string, unknown>[] = [];
  const chunks: ChunkDraft[] = [];
  const org = multi ? { organization_id: created.orgId } : {};
  const doc = (id: string, filename: string, content: string, language: string) => {
    docs.push({ id, filename, content, metadata: {}, user_id: uploader, language, lineage_id: id, version: 1, is_current: true, status: 'ready', ...org });
    created.documentIds.push(id);
  };
  const chunk = (draft: ChunkDraft) => {
    chunks.push(draft);
    created.chunkIds.push(draft.id);
  };

  const restricted: string[] = [];
  for (const language of ACCESS_LANGUAGES) {
    const markers = liveMarkers(language, tag);
    const ids = {
      doc: crypto.randomUUID(),
      chunk: crypto.randomUUID(),
      imageChunk: crypto.randomUUID(),
      parent: crypto.randomUUID(),
      idDoc: crypto.randomUUID(),
      idChunk: crypto.randomUUID(),
      overviewChunk: crypto.randomUUID(),
    };
    const filename = `quorvel-restricted-${language}-${tag}.md`;
    const idFilename = `quorvel-catalogue-${language}-${tag}.md`;
    const child = childText(language, markers.child);
    doc(ids.doc, filename, child, language);
    chunk({ id: ids.chunk, documentId: ids.doc, content: child, index: 0, metadata: { name: filename }, kind: 'text', filename, language });
    chunk({
      id: ids.imageChunk,
      documentId: ids.doc,
      content: `${childQuery(language)} ${markers.image}`,
      index: 1,
      metadata: { name: `quorvel-figure-${language}-${tag}.png`, image_context: markers.image, image_url: `https://example.invalid/${markers.image}.png` },
      kind: 'image',
      filename,
      language,
    });
    chunk({ id: ids.overviewChunk, documentId: ids.doc, content: `General information overview: ${markers.child} summary.`, index: 2, metadata: { name: filename }, kind: 'text', filename, language });
    doc(ids.idDoc, idFilename, liveExactText(language, tag), language);
    chunk({ id: ids.idChunk, documentId: ids.idDoc, content: liveExactText(language, tag), index: 0, metadata: { name: idFilename }, kind: 'text', filename: idFilename, language });
    restricted.push(ids.doc, ids.idDoc);
    seed.languages[language] = { ids, markers, filename, idFilename };
  }
  const controlDoc = crypto.randomUUID();
  created.controlChunk = crypto.randomUUID();
  doc(controlDoc, `open-calendar-${tag}.md`, CONTROL_TEXT, 'en');
  chunk({ id: created.controlChunk, documentId: controlDoc, content: CONTROL_TEXT, index: 0, metadata: { name: `open-calendar-${tag}.md` }, kind: 'text', filename: `open-calendar-${tag}.md`, language: 'en' });

  const vectors = await retrieval.embed(chunks.map((draft) => draft.content));
  await store.insert('documents', docs);
  await store.insert(
    'document_chunks',
    chunks.map((draft, index) => ({
      id: draft.id,
      document_id: draft.documentId,
      content: draft.content,
      embedding: `[${vectors[index]!.join(',')}]`,
      chunk_index: draft.index,
      metadata: draft.metadata,
      chunk_kind: draft.kind,
      ...org,
    })),
  );
  const lexical = retrieval.lexicalRows(chunks.map((draft) => ({ id: draft.id, content: draft.content, chunkKind: draft.kind, metadata: draft.metadata, filename: draft.filename })));
  await call(store, 'rag_relex_batch', {
    p_rows: lexical.map((row, index) => ({ ...row, language: chunks[index]!.language })),
    p_version: retrieval.lexicalVersion,
  });
  const label = async (ids: string[], keys: string[]) => {
    const rows = await call(store, 'rag_set_document_access_groups', {
      p_tenant_key: tenantKey,
      p_document_ids: ids,
      p_keys: keys,
      p_actor: uploader,
      p_actor_kind: 'admin',
      p_reason: 'canary_seed',
    });
    const bad = rows.filter((row) => row.outcome === 'not_found' || row.outcome === 'skipped_connector');
    if (bad.length > 0) throw new Error(`[Access live canary] label not applied (${bad.length})`);
  };
  await label(restricted, [seed.groupAKey]);
  // The control is readable by the two canary identities only, so a single-tenant run never shows it to real users.
  await label([controlDoc], [`u:${memberA}`, `u:${outsider}`]);
}

async function cleanUp(store: CanaryStore, created: LiveSeed): Promise<Record<string, number>> {
  const tenantKey = created.seed?.tenantKey;
  const attempt = async (run: () => Promise<unknown>) => {
    try {
      await run();
    } catch {
      // Counted below: whatever is left shows up in the remaining counts.
    }
  };
  if (created.documentIds.length > 0) {
    await attempt(() => store.deleteIn('document_chunks', 'document_id', created.documentIds));
    await attempt(() => store.deleteIn('documents', 'id', created.documentIds));
  }
  for (const groupId of created.groupIds) {
    if (tenantKey) {
      await attempt(() => call(store, 'rag_access_group_delete', { p_tenant_key: tenantKey, p_group_id: groupId, p_expected_only_count: 0, p_actor: created.users.uploader }));
    }
  }
  if (created.orgId) {
    await attempt(() => store.deleteIn('organization_members', 'organization_id', [created.orgId!]));
    await attempt(() => store.deleteIn('organizations', 'id', [created.orgId!]));
  }
  const userIds = Object.values(created.users).filter((id): id is string => typeof id === 'string' && id !== '');
  for (const id of userIds) await attempt(() => store.deleteUser(id));

  const remaining: Record<string, number> = {
    documents: created.documentIds.length ? await store.countIn('documents', 'id', created.documentIds) : 0,
    document_chunks: created.chunkIds.length ? await store.countIn('document_chunks', 'id', created.chunkIds) : 0,
    rag_access_groups: created.groupIds.length ? await store.countIn('rag_access_groups', 'id', created.groupIds) : 0,
    organizations: created.orgId ? await store.countIn('organizations', 'id', [created.orgId]) : 0,
    users: 0,
  };
  for (const id of userIds) if (await store.userExists(id)) remaining.users += 1;
  return remaining;
}

/** Seeds, checks every leg for both identities and cleans up; never throws after the seed started (clean-up always runs). */
export async function runAccessLiveCanary(input: CanaryInput): Promise<CanaryReport> {
  const tag = input.runTag ?? crypto.randomBytes(4).toString('hex');
  if (!/^[a-z0-9]{4,16}$/.test(tag)) throw new Error('[Access live canary] run tag must be 4 to 16 lowercase letters or digits');
  const log = input.log ?? ((line: string) => console.log(line));
  const created: LiveSeed = {
    seed: undefined as unknown as AccessGroupsSeed,
    users: { uploader: '', memberA: '', outsider: '' },
    orgId: null,
    groupIds: [],
    documentIds: [],
    chunkIds: [],
    controlChunk: '',
  };
  const legs: LegResult[] = [];
  let failure: string | null = null;
  const restore = input.retrieval.applyEnv({ ...PINNED_ENV });
  try {
    await seedLive(input, tag, created);
    log(`[Access live canary] seeded mode=${input.mode} documents=${created.documentIds.length} chunks=${created.chunkIds.length} groups=${created.groupIds.length}`);
    if (input.failAfterSeed) throw new Error('forced failure after seed');
    const scopes: Record<CanaryIdentity, unknown> = {
      memberA: await input.retrieval.scopeFor(created.users.memberA, created.orgId),
      outsider: await input.retrieval.scopeFor(created.users.outsider, created.orgId),
    };
    for (const leg of LIVE_LEGS) {
      const undo = input.retrieval.applyEnv(leg.env);
      try {
        for (const language of ACCESS_LANGUAGES) {
          const entry = created.seed.languages[language];
          const query = leg.target === 'exact' ? liveExactQuery(language, tag) : childQuery(language);
          const wanted = leg.target === 'exact' ? entry.ids.idChunk : entry.ids.chunk;
          for (const identity of ['outsider', 'memberA'] as CanaryIdentity[]) {
            let result: LegResult;
            try {
              const out = await input.retrieval.retrieve(scopes[identity], query, leg.strict === true);
              const candidates = out.candidates ?? [];
              if (identity === 'outsider') {
                const leaked = leakedMarkers(created.seed, out);
                result = { leg: leg.name, language, identity, pass: leaked.length === 0, candidates: candidates.length, status: out.status, ...(leaked.length ? { reason: `leaked_markers:${leaked.length}` } : {}) };
              } else {
                const got = candidates.some((candidate) => candidate.chunk_id === wanted);
                result = { leg: leg.name, language, identity, pass: got, candidates: candidates.length, status: out.status, ...(got ? {} : { reason: 'restricted_chunk_missing' }) };
              }
            } catch (error) {
              result = { leg: leg.name, language, identity, pass: false, candidates: 0, status: 'error', reason: error instanceof Error ? error.message.slice(0, 120) : 'error' };
            }
            legs.push(result);
            log(`[Access live canary] ${leg.name} ${language} ${identity}: ${result.pass ? 'pass' : 'FAIL'} status=${result.status} candidates=${result.candidates}${result.reason ? ` reason=${result.reason}` : ''}`);
          }
        }
        // Positive control: the outsider's scope still reads the document labelled for it, so an empty outsider result is not a broken scope.
        let control: LegResult;
        try {
          const out = await input.retrieval.retrieve(scopes.outsider, CONTROL_TEXT, leg.strict === true);
          const got = (out.candidates ?? []).some((candidate) => candidate.chunk_id === created.controlChunk);
          const leaked = leakedMarkers(created.seed, out);
          const pass = got && leaked.length === 0;
          control = { leg: `${leg.name}:control`, language: 'en', identity: 'outsider', pass, candidates: (out.candidates ?? []).length, status: out.status, ...(pass ? {} : { reason: got ? `leaked_markers:${leaked.length}` : 'control_missing' }) };
        } catch (error) {
          control = { leg: `${leg.name}:control`, language: 'en', identity: 'outsider', pass: false, candidates: 0, status: 'error', reason: error instanceof Error ? error.message.slice(0, 120) : 'error' };
        }
        legs.push(control);
        log(`[Access live canary] ${control.leg} outsider: ${control.pass ? 'pass' : 'FAIL'} status=${control.status} candidates=${control.candidates}${control.reason ? ` reason=${control.reason}` : ''}`);
      } finally {
        undo();
      }
    }
  } catch (error) {
    failure = error instanceof Error ? error.message.slice(0, 160) : 'error';
    log(`[Access live canary] run stopped: ${failure}`);
  } finally {
    restore();
  }
  const remaining = await cleanUp(input.store, created);
  const leftover = Object.values(remaining).reduce((sum, value) => sum + value, 0);
  log(`[Access live canary] clean-up ${leftover === 0 ? 'done' : 'LEFT ROWS'} ${Object.entries(remaining).map(([key, value]) => `${key}=${value}`).join(' ')}`);
  const ok = failure === null && legs.length === EXPECTED_RESULTS && legs.every((leg) => leg.pass) && leftover === 0;
  return { mode: input.mode, runTag: tag, legs, notRun: NOT_RUN_LIVE, cleanup: { done: leftover === 0, remaining }, ok };
}

/** Markers the outsider must never see for a run tag (exported for the dry-run test). */
export function liveRestrictedMarkers(seed: AccessGroupsSeed): string[] {
  return restrictedMarkers(seed);
}

/** supabase-js service client as a CanaryStore (live runs). */
export function supabaseCanaryStore(client: SupabaseClient): CanaryStore {
  const fail = (what: string, error: { code?: string } | null) => {
    if (error) throw new Error(`[Access live canary] ${what} failed (${error.code ?? 'unknown'})`);
  };
  return {
    rpc: client as unknown as RpcClient,
    async createUser(email) {
      const { data, error } = await client.auth.admin.createUser({ email, email_confirm: true, password: crypto.randomBytes(24).toString('base64url') });
      if (error || !data.user) throw new Error(`[Access live canary] create user failed (${error?.status ?? 'unknown'})`);
      return data.user.id;
    },
    async deleteUser(id) {
      const { error } = await client.auth.admin.deleteUser(id);
      if (error) throw new Error(`[Access live canary] delete user failed (${error.status ?? 'unknown'})`);
    },
    async userExists(id) {
      const { data, error } = await client.auth.admin.getUserById(id);
      return !error && !!data.user;
    },
    async insert(table, rows) {
      const { error } = await client.from(table).insert(rows);
      fail(`insert into ${table}`, error);
    },
    async deleteIn(table, column, values) {
      const { error } = await client.from(table).delete().in(column, values);
      fail(`delete from ${table}`, error);
    },
    async countIn(table, column, values) {
      const { count, error } = await client.from(table).select(column, { count: 'exact', head: true }).in(column, values);
      fail(`count of ${table}`, error);
      return count ?? 0;
    },
  };
}

/** The product modules as CanaryRetrieval; resetConfig drops cached configuration after an env change. */
export async function productRetrieval(mode: CanaryMode): Promise<CanaryRetrieval> {
  const rag = await import('@/lib/rag');
  const scopeModule = await import('@/lib/rag/tenant/scope');
  const accessModule = await import('@/lib/rag/tenant/access');
  const configModule = await import('@/lib/rag/config');
  const registryModule = await import('@/lib/rag/backend/registry');
  const languageModule = await import('@/lib/rag/lang/settings');
  const lexical = await import('@/lib/rag/lexical/chunk-text');
  const reset = () => {
    configModule.resetRagConfigForTests();
    registryModule.resetRetrievalBackendForTests();
    languageModule.resetLanguageSettingsForTests();
  };
  return {
    async scopeFor(userId, orgId) {
      const base = mode === 'multi-tenant' ? scopeModule.mintScope('org', userId, orgId) : scopeModule.mintScope('single', null, null);
      const resolved = await accessModule.resolveAccessScope({ scope: base, identity: { kind: 'eval', userId }, signal: new AbortController().signal });
      if (!resolved.ok) throw new Error(`[Access live canary] access scope refused: ${resolved.reason}`);
      return resolved.scope;
    },
    async retrieve(scope, query, strict) {
      const options = strict
        ? { maxResults: 25, fallbackToLowerThreshold: false, ragMode: 'strict' as const }
        : { maxResults: 25, fallbackToLowerThreshold: true, ragMode: 'balanced' as const };
      return (await rag.runRetrieval({
        scope,
        query,
        profile: 'chat',
        options,
        signal: new AbortController().signal,
      } as import('@/lib/rag').RunRetrievalInput)) as unknown as Awaited<ReturnType<CanaryRetrieval['retrieve']>>;
    },
    applyEnv(env) {
      const saved = Object.fromEntries(Object.keys(env).map((name) => [name, process.env[name]]));
      Object.assign(process.env, env);
      reset();
      return () => {
        for (const [name, value] of Object.entries(saved)) {
          if (value === undefined) delete process.env[name];
          else process.env[name] = value;
        }
        reset();
      };
    },
    embed: (texts) => rag.embedBatch(texts, { signal: new AbortController().signal }),
    lexicalRows: (rows) =>
      rows.map((row) => ({
        id: row.id,
        lexical_text: lexical.chunkLexicalText({ sectionPath: [], content: row.content, chunkKind: row.chunkKind, metadata: row.metadata, documentFilename: row.filename }),
      })),
    lexicalVersion: lexical.LEXICAL_VERSION,
  };
}

export interface CliArgs {
  mode: CanaryMode;
  dryRun: boolean;
}

export function parseArgs(argv: string[]): CliArgs | null {
  let mode: CanaryMode | null = null;
  let dryRun = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--mode') {
      const value = argv[i + 1];
      i += 1;
      if (value !== 'single-tenant' && value !== 'multi-tenant') return null;
      mode = value;
    } else if (arg === '--dry-run') dryRun = true;
    else return null;
  }
  return mode ? { mode, dryRun } : null;
}

async function main(): Promise<number> {
  const args = parseArgs(process.argv.slice(2));
  if (!args) {
    console.error('usage: npx tsx scripts/rag/access-live-canary.mts --mode single-tenant|multi-tenant [--dry-run]');
    return 64;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const missing = [!url && 'NEXT_PUBLIC_SUPABASE_URL', !key && 'SUPABASE_SERVICE_ROLE_KEY', !process.env.OPENAI_API_KEY && !process.env.OPENROUTER_API_KEY && 'OPENAI_API_KEY or OPENROUTER_API_KEY (with RAG_OPENAI_EMBEDDINGS_VIA=openrouter)'].filter(Boolean);
  if (missing.length > 0) {
    console.error(`[Access live canary] refused: missing env ${missing.join(', ')}`);
    return 3;
  }
  const host = new URL(url!).host;
  process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = args.mode;
  process.env.MYRAG_DEPLOYMENT_MODE = args.mode;
  if (!process.env.RAG_SUPPORTED_LANGUAGES) {
    process.env.RAG_SUPPORTED_LANGUAGES = 'zh,en,it';
    process.env.RAG_PRIMARY_LANGUAGE = 'en';
  }
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });
  const enforced = await client.rpc('rag_access_enforced');
  console.log(`[Access live canary] target host=${host} mode=${args.mode} enforcement_flag=${enforced.error ? 'unreadable' : String(enforced.data)}`);
  console.log(`[Access live canary] plan: ${LIVE_LEGS.length} legs x ${ACCESS_LANGUAGES.length} languages x 2 identities; about 30 embedding calls, under $0.01`);
  if (args.dryRun) return 2;
  if (enforced.error || enforced.data !== true) {
    console.error('[Access live canary] refused: the enforcement flag is off; set RAG_DOC_ACCESS_GROUPS=on on the deployment and restart first');
    return 3;
  }
  const report = await runAccessLiveCanary({ mode: args.mode, store: supabaseCanaryStore(client), retrieval: await productRetrieval(args.mode) });
  const failed = report.legs.filter((leg) => !leg.pass).length;
  console.log(
    `[Access live canary] summary mode=${report.mode} run=${report.runTag} legs=${report.legs.length} failed=${failed} cleanup=${report.cleanup.done ? 'done' : 'left_rows'} result=${report.ok ? 'PASS' : 'FAIL'}`,
  );
  for (const [leg, reason] of Object.entries(report.notRun)) console.log(`[Access live canary] not run live: ${leg} (${reason})`);
  return report.ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(`[Access live canary] crashed: ${error instanceof Error ? error.message.slice(0, 160) : 'error'}`);
      process.exit(1);
    },
  );
}
