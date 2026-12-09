import fs from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { createPgvectorBackend, denseScanArgs } from '@/lib/rag/backend/pgvector';
import { loadRagConfig, resetRagConfigForTests, type RagConfig } from '@/lib/rag/config';
import { resetHalfvecReadyForTests } from '@/lib/rag/halfvec/readiness';
import { mintScope, withAccess, type TenantScope } from '@/lib/rag/tenant/scope';
import { mintAccessScope, scopeAccessFilter } from '@/lib/rag/tenant/access';
import type { BackendSearchRequest, RetrievalFilters, VersionScope } from '@/lib/rag/backend/types';

// D-33: shared vectors for rag_sidecar.retrieval.args.build_hybrid_args. Inputs are hand-written; `expected` is written only here, with
// UPDATE_PARITY_VECTORS=1, from what createPgvectorBackend(...).search sends to hybrid_search_chunks.

const ROOT = path.resolve(__dirname, '..', '..', '..');
const VECTOR_FILE = path.join(ROOT, 'tests', 'fixtures', 'python-parity', 'rpc-args.json');
const RECORD = process.env.UPDATE_PARITY_VECTORS === '1';
const NEG_ZERO = '__PARITY_NEGATIVE_ZERO__';

type IterativeScan = 'off' | 'relaxed_order' | 'strict_order';

interface WireFilters {
  current_only: true;
  date_range?: { from?: string; to?: string; include_undated?: boolean };
  sources?: string[];
  document_ids?: string[];
  doc_types?: string[];
  languages?: string[];
  invoice?: { supplier?: string; amount_min?: number; amount_max?: number; currency?: string };
  scopes?: string[];
  scopes_include_untagged?: true;
  effective_on?: string;
}

interface WireVariant {
  index: number;
  embedding_profile_id: string;
  dense_vector: number[] | null;
  lexical_tokens: string[];
  lexical_languages: string[] | null;
  dense_limit: number;
  lexical_limit: number;
  filters: WireFilters;
  chunking_profile_override: Record<string, string> | null;
  version_scope: 'current' | 'all' | { from?: string; to?: string } | null;
  identifiers_norm: string[] | null;
}

interface ArgsCase {
  name: string;
  input: {
    tenant: string;
    access: { mode: 'off' | 'admin_all' | 'keys'; keys: string[] };
    scan: { iterative_scan: IterativeScan; exact_scan_cutoff: number; dense_storage?: 'halfvec' };
    variant: WireVariant;
  };
  expected: { keys: string[]; args: Record<string, unknown> } | null;
}

interface VectorFile {
  cases: ArgsCase[];
}

/** Writes JSON with -0 kept as -0.0, so both runtimes read a negative zero back. */
function writeVectorFile(file: string, data: unknown): void {
  const text = JSON.stringify(data, (_key, value: unknown) => (Object.is(value, -0) ? NEG_ZERO : value), 2).replaceAll(
    `"${NEG_ZERO}"`,
    '-0.0',
  );
  fs.writeFileSync(file, `${text}\n`);
}

const vectors = JSON.parse(fs.readFileSync(VECTOR_FILE, 'utf8')) as VectorFile;

function scopeOf(tenant: string, access: ArgsCase['input']['access']): TenantScope {
  let scope: TenantScope;
  if (tenant === 's:default') scope = mintScope('single', null, null);
  else if (tenant.startsWith('u:')) scope = mintScope('personal', tenant.slice(2), null);
  else if (tenant.startsWith('o:')) scope = mintScope('org', null, tenant.slice(2));
  else throw new Error(`unknown tenant key form: ${tenant}`);
  if (access.mode === 'off') return scope;
  return withAccess(scope, mintAccessScope(access.mode, access.keys));
}

function filtersOf(wire: WireFilters): RetrievalFilters {
  const out: RetrievalFilters = { currentOnly: wire.current_only };
  if (wire.date_range) {
    const range = wire.date_range;
    out.dateRange = {
      ...(range.from !== undefined ? { from: range.from } : {}),
      ...(range.to !== undefined ? { to: range.to } : {}),
      ...(range.include_undated !== undefined ? { includeUndated: range.include_undated } : {}),
    };
  }
  if (wire.sources !== undefined) out.sources = [...wire.sources];
  if (wire.document_ids !== undefined) out.documentIds = [...wire.document_ids];
  if (wire.doc_types !== undefined) out.docTypes = [...wire.doc_types];
  if (wire.languages !== undefined) out.languages = [...wire.languages];
  if (wire.invoice) {
    const invoice = wire.invoice;
    out.invoice = {
      ...(invoice.supplier !== undefined ? { supplier: invoice.supplier } : {}),
      ...(invoice.amount_min !== undefined ? { amountMin: invoice.amount_min } : {}),
      ...(invoice.amount_max !== undefined ? { amountMax: invoice.amount_max } : {}),
      ...(invoice.currency !== undefined ? { currency: invoice.currency } : {}),
    };
  }
  if (wire.scopes !== undefined) out.scopes = [...wire.scopes];
  if (wire.scopes_include_untagged === true) out.scopesIncludeUntagged = true;
  if (wire.effective_on !== undefined) out.effectiveOn = wire.effective_on;
  return out;
}

function versionScopeOf(wire: WireVariant['version_scope']): VersionScope | undefined {
  if (wire === null) return undefined;
  if (typeof wire === 'string') return wire;
  return { ...(wire.from !== undefined ? { from: wire.from } : {}), ...(wire.to !== undefined ? { to: wire.to } : {}) };
}

function recordingClient() {
  const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const client: RpcClient = {
    rpc(fn: string, args: Record<string, unknown>): RpcRequest {
      const request: RpcRequest = {
        abortSignal() {
          return request;
        },
        then(onFulfilled, onRejected) {
          calls.push({ fn, args });
          // VEC-05: a dense_storage case reads a ready tenant, so the backend resolves the scan's denseStorage as the case names it.
          const data = fn === 'rag_halfvec_status' ? [{ status: 'ready', index_valid: true }] : [];
          return Promise.resolve<RpcResponse>({ data, error: null }).then(onFulfilled, onRejected);
        },
      };
      return request;
    },
  };
  return { client, calls };
}

function configFor(scan: ArgsCase['input']['scan']): RagConfig {
  resetRagConfigForTests();
  return loadRagConfig({
    RAG_PIPELINE: 'v2',
    RAG_HNSW_ITERATIVE_SCAN: scan.iterative_scan,
    RAG_EXACT_SCAN_CUTOFF: String(scan.exact_scan_cutoff),
    ...(scan.dense_storage ? { RAG_DENSE_STORAGE: scan.dense_storage } : {}),
  });
}

async function tsArgs(testCase: ArgsCase): Promise<Record<string, unknown>> {
  const { tenant, access, scan, variant } = testCase.input;
  const scope = scopeOf(tenant, access);
  const filter = scopeAccessFilter(scope);
  expect(filter.mode).toBe(access.mode);
  if (filter.mode === 'keys') expect([...filter.keys]).toEqual(access.keys);
  const config = configFor(scan);
  // The case's scan pair must be what denseScanArgs resolves; Python forwards it as received.
  const resolved = denseScanArgs(filter, config, null);
  expect({ iterative_scan: resolved.iterativeScan, exact_scan_cutoff: resolved.exactScanCutoff }).toEqual({
    iterative_scan: scan.iterative_scan,
    exact_scan_cutoff: scan.exact_scan_cutoff,
  });
  const versionScope = versionScopeOf(variant.version_scope);
  const request: BackendSearchRequest = {
    scope,
    embeddingProfileId: variant.embedding_profile_id,
    denseVector: variant.dense_vector,
    lexicalTokens: variant.lexical_tokens,
    lexicalLanguages: variant.lexical_languages,
    filters: filtersOf(variant.filters),
    denseLimit: variant.dense_limit,
    lexicalLimit: variant.lexical_limit,
    ...(variant.chunking_profile_override !== null ? { chunkingProfileOverride: { ...variant.chunking_profile_override } } : {}),
    ...(versionScope !== undefined ? { versionScope } : {}),
    ...(variant.identifiers_norm !== null ? { identifiersNorm: [...variant.identifiers_norm] } : {}),
    access: filter,
    signal: new AbortController().signal,
  };
  const { client, calls } = recordingClient();
  resetHalfvecReadyForTests();
  await createPgvectorBackend({ adminClient: () => client, getConfig: () => config, pgvectorVersion: () => null }).search(request);
  const searches = calls.filter((call) => call.fn !== 'rag_halfvec_status');
  expect(calls.length - searches.length).toBe(scan.dense_storage ? 1 : 0);
  expect(searches).toHaveLength(1);
  expect(searches[0]!.fn).toBe('hybrid_search_chunks');
  return searches[0]!.args;
}

/** The parsed wire value: what JSON.stringify puts on the request body (Python compares the same parsed form). */
function wire(args: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(args)) as Record<string, unknown>;
}

function functionSource(file: string, name: string): string {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const match = new RegExp(`function ${name}\\([\\s\\S]*?\\n}\\n`).exec(text);
  if (!match) throw new Error(`function ${name} not found in ${file}`);
  return match[0];
}

const ARGUMENT_SOURCES: Array<[string, string]> = [
  ['src/lib/rag/backend/pgvector.ts', 'buildRpcArgs'],
  ['src/lib/rag/backend/pgvector.ts', 'scopeArgs'],
  ['src/lib/rag/backend/pgvector.ts', 'versionAndIdentifierArgs'],
  ['src/lib/rag/tenant/access-filter.ts', 'accessRpcArgs'],
];

beforeEach(() => {
  resetRagConfigForTests();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  resetRagConfigForTests();
});

describe('python parity: hybrid_search_chunks arguments (D-06, D-33)', () => {
  const recorded: ArgsCase[] = [];

  afterAll(() => {
    if (!RECORD) return;
    expect(recorded).toHaveLength(vectors.cases.length);
    writeVectorFile(VECTOR_FILE, { cases: recorded });
  });

  it('holds at least 20 cases with unique names', () => {
    expect(vectors.cases.length).toBeGreaterThanOrEqual(20);
    expect(new Set(vectors.cases.map((testCase) => testCase.name)).size).toBe(vectors.cases.length);
  });

  it.each(vectors.cases.map((testCase) => [testCase.name, testCase] as const))('%s', async (_name, testCase) => {
    const args = await tsArgs(testCase);
    if (RECORD) {
      recorded.push({ name: testCase.name, input: testCase.input, expected: { keys: Object.keys(args), args: wire(args) } });
      return;
    }
    expect(testCase.expected, `${testCase.name} has no expected value; rerun with UPDATE_PARITY_VECTORS=1`).not.toBeNull();
    expect(Object.keys(args)).toEqual(testCase.expected!.keys);
    expect(wire(args)).toStrictEqual(testCase.expected!.args);
  });

  it('drift guard: every p_ argument the TS builder can send occurs in the expected keys of a case, and no case expects another', () => {
    const fromSource = new Set<string>();
    for (const [file, name] of ARGUMENT_SOURCES) {
      for (const match of functionSource(file, name).matchAll(/\bp_[a-z0-9_]+/g)) fromSource.add(match[0]);
    }
    expect(fromSource.has('p_tenant_key')).toBe(true);
    expect(fromSource.has('p_access_keys')).toBe(true);
    const cases = RECORD ? recorded : vectors.cases;
    const covered = new Set(cases.flatMap((testCase) => testCase.expected?.keys ?? []));
    const missing = [...fromSource].filter((name) => !covered.has(name)).sort();
    expect(missing, `p_ arguments without a parity vector: ${missing.join(', ')}`).toEqual([]);
    const unknown = [...covered].filter((name) => !fromSource.has(name)).sort();
    expect(unknown).toEqual([]);
  });
});
