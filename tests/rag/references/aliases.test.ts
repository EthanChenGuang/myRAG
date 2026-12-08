import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { setRagDepsForTests } from '@/lib/rag/deps';
import { getLanguageRegistry } from '@/lib/rag/lang/registry';
import { normalizeLexical } from '@/lib/rag/lexical/tokenize';
import { getTerminologyLexicon, resetTerminologyLexiconForTests, TerminologyUnavailableError } from '@/lib/rag/terminology/lexicon';
import { getTerminologyAliasMap } from '@/lib/rag/terminology/aliases';
import { invalidateTerminologyCache } from '@/lib/rag/terminology/load';
import { mintScope } from '@/lib/rag/tenant/scope';
import { uninstallDeps } from '../helpers/pipeline-fakes';

/** D-39: the live alias map; placeholder terms only (D-25). */
const packs = getLanguageRegistry().packs;
const LATIN = packs.find((pack) => pack.script === 'Latn')!.code;
const OTHER_LATIN = packs.find((pack) => pack.script === 'Latn' && pack.code !== LATIN)?.code ?? LATIN;

interface Row {
  entry_id: string;
  layer: 'shared' | 'workspace';
  canonical: string;
  variants: string[];
  language: string;
  kind: string;
}

let nextId = 0;
function row(layer: Row['layer'], canonical: string, variants: string[], kind: string, language = LATIN): Row {
  nextId += 1;
  return { entry_id: `00000000-0000-4000-8000-${nextId.toString(16).padStart(12, '0')}`, layer, canonical, variants, language, kind };
}

function install(rows: Row[], versions = { shared: 3, tenant: 1 }) {
  const calls: string[] = [];
  const client: RpcClient = {
    rpc(fn, args): RpcRequest {
      calls.push(`${fn}:${String(args.p_tenant_key)}`);
      const response: RpcResponse = {
        data: rows.map((value) => ({
          ...value,
          normalized_variants: value.variants.map((variant) => normalizeLexical(variant)),
          mode: 'one_way',
          source_language: null,
          target_language: null,
          shared_version: versions.shared,
          tenant_version: versions.tenant,
        })),
        error: null,
      };
      const request: RpcRequest = {
        abortSignal: () => request,
        then: (onFulfilled, onRejected) => Promise.resolve(response).then(onFulfilled, onRejected),
      };
      return request;
    },
  };
  setRagDepsForTests({ adminClient: () => client as never });
  return calls;
}

const orgA = mintScope('org', null, '00000000-0000-4000-8000-00000000009a');

function entries(map: ReadonlyMap<string, readonly string[]>): Record<string, string[]> {
  return Object.fromEntries([...map.entries()].map(([key, values]) => [key, [...values]]));
}

describe('getTerminologyAliasMap (D-39)', () => {
  let previous: string | undefined;

  beforeEach(() => {
    previous = process.env.RAG_TERMINOLOGY;
    delete process.env.RAG_TERMINOLOGY;
  });

  afterEach(() => {
    if (previous === undefined) delete process.env.RAG_TERMINOLOGY;
    else process.env.RAG_TERMINOLOGY = previous;
    uninstallDeps();
    invalidateTerminologyCache('all');
    resetTerminologyLexiconForTests();
    vi.doUnmock('@/lib/rag/terminology/load');
    vi.resetModules();
  });

  it('maps alias and abbreviation variants to their normalized canonical; other kinds add nothing', async () => {
    const calls = install([
      row('shared', 'Alpha Ledger', ['  AL   Book ', 'alpha-led'], 'alias'),
      row('shared', 'Beta Register', ['BR'], 'abbreviation'),
      row('shared', 'Gamma Synonym', ['gs'], 'synonym'),
      row('shared', 'GX-100', ['GX 100'], 'identifier', 'any'),
      row('shared', 'Delta Wrong', ['dlta'], 'misspelling'),
      row('shared', 'Epsilon', ['eps'], 'translation'),
    ]);
    const result = await getTerminologyAliasMap(orgA);
    expect(result.version).toBe('s3.w1');
    expect(entries(result.map)).toEqual({
      'alpha ledger': ['alpha ledger'],
      'al book': ['alpha ledger'],
      'alpha-led': ['alpha ledger'],
      'beta register': ['beta register'],
      br: ['beta register'],
    });
    expect(calls).toEqual(['rag_term_effective:o:00000000-0000-4000-8000-00000000009a']);
  });

  it('a workspace entry hides a colliding shared entry, as the lexicon does', async () => {
    const shared = row('shared', 'Shared Canon', ['shared-v', 'collide'], 'alias');
    const workspace = row('workspace', 'Workspace Canon', ['collide'], 'alias');
    const otherLanguage = row('shared', 'Other Canon', ['collide'], 'alias', OTHER_LATIN);
    install([shared, workspace, ...(OTHER_LATIN !== LATIN ? [otherLanguage] : [])]);
    const result = await getTerminologyAliasMap(orgA);
    const map = entries(result.map);
    expect(map['shared-v']).toBeUndefined();
    expect(map['shared canon']).toBeUndefined();
    expect(map.collide).toContain('workspace canon');
    expect(map.collide).not.toContain('shared canon');

    const lexicon = await getTerminologyLexicon(orgA);
    const normalizedTerms = lexicon.terms.map((term) => term.normalized);
    expect(normalizedTerms).not.toContain(normalizeLexical('shared-v'));
    expect(normalizedTerms).toContain(normalizeLexical('Workspace Canon'));
  });

  it('one variant of two canonicals maps to both', async () => {
    install([row('shared', 'Alpha Ledger', ['ledger'], 'alias'), row('shared', 'Beta Ledger', ['ledger'], 'alias')]);
    const result = await getTerminologyAliasMap(orgA);
    expect(result.map.get('ledger')).toEqual(['alpha ledger', 'beta ledger']);
  });

  it('a dictionary of another tenant key throws', async () => {
    vi.resetModules();
    vi.doMock('@/lib/rag/terminology/load', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/rag/terminology/load')>()),
      loadEffectiveDictionary: async () => ({ tenantKey: 'o:00000000-0000-4000-8000-0000000000ff', entries: [], sharedVersion: 1, workspaceVersion: 0, version: 's1' }),
    }));
    const fresh = await import('@/lib/rag/terminology/aliases');
    const lexiconModule = await import('@/lib/rag/terminology/lexicon');
    const scopeModule = await import('@/lib/rag/tenant/scope');
    const scope = scopeModule.mintScope('org', null, '00000000-0000-4000-8000-00000000009a');
    await expect(fresh.getTerminologyAliasMap(scope)).rejects.toBeInstanceOf(lexiconModule.TerminologyUnavailableError);
    expect(TerminologyUnavailableError).toBeDefined();
  });
});
