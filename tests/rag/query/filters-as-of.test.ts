import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { env as appEnv } from '@/lib/env';
import { runRetrieval } from '@/lib/rag';
import { backendForRequest, resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { checkBypassReason, storeBypassReason, type StoreTurnFacts, type TurnFacts } from '@/lib/rag/cache/bypass';
import { needsRewrite } from '@/lib/rag/query/rewrite-gate';
import { readSecurityConfig } from '@/lib/rag/security/config';
import { requestRetrievalConfigHash } from '@/lib/rag/v2/result';
import { effectiveTuningParams, tuningHashComponent } from '@/lib/rag/v2/tuning-params';
import { resetActiveChunkingProfilesForTests as resetChunking, setActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { versionScopeArg } from '@/lib/rag/backend/pgvector';
import type { BackendSearchRequest, RetrievalBackend, RetrievalFilterInput } from '@/lib/rag/backend/types';
import { resetActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { loadRagConfig, resetRagConfigForTests } from '@/lib/rag/config';
import * as filtersModule from '@/lib/rag/query/filters';
import { effectiveOnFor, parseRetrievalFilters } from '@/lib/rag/query/filters';
import { scopeKey } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { Profile, RunRetrievalInput } from '@/lib/rag/types';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { hit } from '../fusion/helpers';
import { adminWithRpc, fakeAssemblyAdmin, fakeRpcClient, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';
import { SCOPE_SINGLE } from '../cache/fixtures';
import { chatRequest } from '../../helpers/chat-route-fakes';
import { readGoldenQuestions, startRouteFixture, type RouteFixture } from '../../helpers/route-fixture';

const h = await vi.hoisted(async () => {
  const fakes = await import('../../helpers/chat-route-fakes');
  return {
    capture: fakes.createStreamTextCapture(),
    exa: fakes.createExaFake(),
    ssr: { auth: { getUser: async () => ({ data: { user: null }, error: null }) } },
    runSpy: vi.fn(),
  };
});

vi.mock('ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('ai')>()),
  streamText: async (params: Record<string, unknown>) => ({
    ...(await h.capture.streamText(params)),
    toUIMessageStreamResponse: () => new Response('model stream'),
  }),
}));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.ssr }));
vi.mock('@openrouter/ai-sdk-provider', () => ({
  createOpenRouter: () => (modelId: string) => ({ specificationVersion: 'v3', provider: 'fake', modelId }),
}));
vi.mock('exa-js', () => ({ default: h.exa.Exa }));

const D = '2024-06-15';
const ON = { asOfFilter: true } as const;
const OFF = { asOfFilter: false } as const;

/** Today's answer for a body carrying `asOf`, recorded before plan 09-19. */
const OFF_ANSWER = { ok: false, details: [{ path: 'asOf', message: "Unrecognized key(s) in object: 'asOf'" }] };

const BODIES: unknown[] = [
  undefined,
  {},
  { docTypes: ['contract_legal'], languages: ['en'] },
  { sources: ['config_upload'], dateRange: { from: '2024-01-01', to: '2024-12-31' } },
  { versions: 'all' },
  { versions: { from: '2024-01-01' } },
  { versions: 'current' },
  { documentIds: [] },
  { tenant: 'x' },
];

afterEach(() => {
  uninstallDeps();
  resetRagConfigForTests();
});

describe('as-of key while the switch is not effective', () => {
  test('a body with asOf gets exactly the unrecognised-key answer of today', () => {
    expect(parseRetrievalFilters({ asOf: D }, OFF)).toEqual(OFF_ANSWER);
    expect(parseRetrievalFilters({ asOf: D })).toEqual(OFF_ANSWER);
  });

  test('the default reads the effective switch: RAG_AS_OF_FILTER without RAG_VERSION_SCOPE stays off', () => {
    installDeps({ ragEnv: () => ({ RAG_AS_OF_FILTER: 'true', RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true' }) });
    expect(parseRetrievalFilters({ asOf: D })).toEqual(OFF_ANSWER);
  });

  test('the default reads the effective switch: with its needs met the key is accepted', () => {
    installDeps({
      ragEnv: () => ({ RAG_AS_OF_FILTER: 'true', RAG_VERSION_SCOPE: 'true', RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true' }),
    });
    expect(parseRetrievalFilters({ asOf: D })).toEqual({ ok: true, filters: { versionScope: { from: D, to: D }, asOf: D } });
  });

  test('every body without asOf parses to the same value in both switch states', () => {
    for (const body of BODIES) {
      expect(parseRetrievalFilters(body, ON), JSON.stringify(body)).toEqual(parseRetrievalFilters(body, OFF));
    }
  });
});

describe('as-of key while the switch is effective', () => {
  test('the date becomes the one-day version range plus the marker', () => {
    expect(parseRetrievalFilters({ asOf: D }, ON)).toEqual({ ok: true, filters: { versionScope: { from: D, to: D }, asOf: D } });
  });

  test('the parsed scope reaches the search RPC as the range from D to D through the unchanged versionScopeArg', () => {
    const parsed = parseRetrievalFilters({ asOf: D }, ON);
    expect(parsed.ok && versionScopeArg(parsed.filters?.versionScope)).toEqual({ mode: 'range', from: D, to: D });
  });

  test('asOf together with attributes parses when both switches are effective', () => {
    expect(parseRetrievalFilters({ asOf: D, attributes: { alpha_code: ['x1'] } }, { asOfFilter: true, attributeFilter: 'hard' })).toEqual({
      ok: true,
      filters: { attributes: { alpha_code: ['x1'] }, versionScope: { from: D, to: D }, asOf: D },
    });
  });

  test('asOf together with other filters keeps them', () => {
    expect(parseRetrievalFilters({ asOf: D, languages: ['en'] }, ON)).toEqual({
      ok: true,
      filters: { languages: ['en'], versionScope: { from: D, to: D }, asOf: D },
    });
  });
});

type AsOfConfig = Parameters<typeof filtersModule.effectiveAsOf>[0];
const AS_OF_SCOPE: RetrievalFilterInput = { versionScope: { from: D, to: D }, asOf: D };

function cfg(env: Record<string, string>): AsOfConfig {
  resetRagConfigForTests();
  return loadRagConfig({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', ...env });
}

const EFFECTIVE = { RAG_VERSION_SCOPE: 'true', RAG_AS_OF_FILTER: 'true' };

describe('date rules and the combination with versions (D-36)', () => {
  test.each([['2024-02-30'], ['2024-6-15'], ['0999-12-31'], [20240615]])('refuses %s with a detail path asOf', (value) => {
    const parsed = parseRetrievalFilters({ asOf: value }, ON);
    expect(parsed.ok).toBe(false);
    expect(!parsed.ok && parsed.details.map((detail) => detail.path)).toEqual(['asOf']);
  });

  test('the year floor names its rule', () => {
    expect(parseRetrievalFilters({ asOf: '0999-12-31' }, ON)).toEqual({
      ok: false,
      details: [{ path: 'asOf', message: 'asOf must be a date from 1000-01-01 on' }],
    });
  });

  test('a future date is accepted', () => {
    expect(parseRetrievalFilters({ asOf: '2099-01-01' }, ON)).toEqual({
      ok: true,
      filters: { versionScope: { from: '2099-01-01', to: '2099-01-01' }, asOf: '2099-01-01' },
    });
  });

  test.each([['all'], [{ from: '2024-01-01' }], ['current']])('asOf with versions %j is refused with one detail on asOf', (versions) => {
    expect(parseRetrievalFilters({ asOf: D, versions }, ON)).toEqual({
      ok: false,
      details: [{ path: 'asOf', message: 'asOf and versions exclude each other' }],
    });
  });
});

describe('effectiveAsOf (decision 3)', () => {
  test('is exported with its two codes', () => {
    expect(typeof filtersModule.effectiveAsOf).toBe('function');
    expect(filtersModule.AS_OF_APPLIED).toBe('as_of');
    expect(filtersModule.AS_OF_IGNORED).toBe('as_of_ignored');
  });

  test('chat with the switch effective honours the date', () => {
    expect(filtersModule.effectiveAsOf(cfg(EFFECTIVE), 'chat', AS_OF_SCOPE)).toEqual({ asOf: D, code: 'as_of' });
    expect(filtersModule.effectiveAsOf(cfg(EFFECTIVE), 'eval', AS_OF_SCOPE)).toEqual({ asOf: D, code: 'as_of' });
  });

  test('embed honours it only with RAG_EMBED_VERSION_SCOPE, by profile or by channel', () => {
    const without = cfg(EFFECTIVE);
    expect(filtersModule.effectiveAsOf(without, 'embed', AS_OF_SCOPE)).toEqual({ code: 'as_of_ignored' });
    expect(filtersModule.effectiveAsOf(without, 'chat', AS_OF_SCOPE, 'embed')).toEqual({ code: 'as_of_ignored' });
    const withEmbed = cfg({ ...EFFECTIVE, RAG_EMBED_VERSION_SCOPE: 'true' });
    expect(filtersModule.effectiveAsOf(withEmbed, 'embed', AS_OF_SCOPE)).toEqual({ asOf: D, code: 'as_of' });
    expect(filtersModule.effectiveAsOf(withEmbed, 'chat', AS_OF_SCOPE, 'embed')).toEqual({ asOf: D, code: 'as_of' });
  });

  test('voice never honours it', () => {
    expect(filtersModule.effectiveAsOf(cfg({ ...EFFECTIVE, RAG_EMBED_VERSION_SCOPE: 'true' }), 'voice', AS_OF_SCOPE)).toEqual({
      code: 'as_of_ignored',
    });
  });

  test('with the switch not effective an as-of ask is ignored; without an ask there is no code', () => {
    expect(filtersModule.effectiveAsOf(cfg({ RAG_AS_OF_FILTER: 'true' }), 'chat', AS_OF_SCOPE)).toEqual({ code: 'as_of_ignored' });
    expect(filtersModule.effectiveAsOf(cfg({}), 'chat', AS_OF_SCOPE)).toEqual({ code: 'as_of_ignored' });
    expect(filtersModule.effectiveAsOf(cfg(EFFECTIVE), 'chat', { versionScope: 'all' })).toEqual({ code: null });
    expect(filtersModule.effectiveAsOf(cfg(EFFECTIVE), 'chat', undefined)).toEqual({ code: null });
  });
});

describe('the effective-on date under an as-of date (D-35, pitfall 2)', () => {
  const NOW = Date.parse('2026-03-14T12:00:00.000Z');

  test('effectiveOnFor returns the as-of date, today without it, nothing with effective dates off', () => {
    const effectiveOnAt = effectiveOnFor as (config: { effectiveDates: boolean }, nowMs: number, asOf?: string) => string | undefined;
    expect(effectiveOnAt({ effectiveDates: true }, NOW, D)).toBe(D);
    expect(effectiveOnAt({ effectiveDates: true }, NOW)).toBe('2026-03-14');
    expect(effectiveOnAt({ effectiveDates: false }, NOW, D)).toBeUndefined();
  });

  async function searchFilters(env: Record<string, string>, profile: Profile, channel?: RunRetrievalInput['channel']) {
    resetRagConfigForTests();
    resetActiveChunkingProfilesForTests();
    resetV2StartupForTests();
    const requests: BackendSearchRequest[] = [];
    installDeps({
      embedder: async () => [0.1, 0.2, 0.3],
      adminClient: adminWithRpc(fakeRpcClient().client, fakeAssemblyAdmin()),
      now: () => NOW,
      ragEnv: () => ({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_RERANKER: 'none', RAG_EFFECTIVE_DATES: 'true', ...env }),
    });
    const backend: RetrievalBackend = {
      id: 'pgvector',
      capabilities: { versionScope: true, identifierFilter: true },
      async search(req) {
        requests.push(req);
        return { dense: [hit('chunk-1', { rank: 1, similarity: 0.9, chunkIndex: 0 })], lexical: [] };
      },
      health: async () => ({ ok: true }),
      isReady: async () => true,
    };
    setRetrievalBackendForTests(backend);
    await verifyV2Startup();
    await runRetrieval({
      scope: SCOPE_SINGLE,
      query: 'What did the neutral ledger say on that day?',
      profile,
      options: { ragMode: 'strict', webSearchEnabled: false, maxResults: 25 },
      signal: new AbortController().signal,
      trace: createTraceCollector({ profile, tenantKey: scopeKey(SCOPE_SINGLE) }),
      retrievalFilters: AS_OF_SCOPE,
      ...(channel ? { channel } : {}),
    });
    return requests.map((req) => req.filters.effectiveOn);
  }

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    resetRetrievalBackendForTests();
    resetV2StartupForTests();
    vi.restoreAllMocks();
  });

  test('an honoured as-of request sends D as the effective-on date', async () => {
    const sent = await searchFilters(EFFECTIVE, 'chat');
    expect(sent.length).toBeGreaterThan(0);
    for (const value of sent) expect(value).toBe(D);
  });

  test('an embed request whose as-of date is ignored sends today', async () => {
    const sent = await searchFilters(EFFECTIVE, 'embed', 'embed');
    expect(sent.length).toBeGreaterThan(0);
    for (const value of sent) expect(value).toBe('2026-03-14');
  });
});

const env = process.env as Record<string, string | undefined>;
const QUESTION = readGoldenQuestions()[0].question;
const ROUTE_ENV = ['RAG_PIPELINE', 'RAG_LEXICAL_SEARCH', 'RAG_VERSION_SCOPE', 'RAG_AS_OF_FILTER', 'RAG_EMBED_VERSION_SCOPE'] as const;

function chatModel(): string {
  const models = JSON.parse(appEnv.NEXT_PUBLIC_OPENROUTER_MODELS) as Array<{ id: string }>;
  const id = models.find((model) => !/gpt-4|o1|chatgpt/.test(model.id) && !model.id.includes('claude'))?.id;
  if (!id) throw new Error('no non-GPT model configured');
  return id;
}

function chatBody(extra: Record<string, unknown>) {
  return chatRequest({
    messages: [{ role: 'user', content: QUESTION }],
    data: { ragMode: 'strict', settings: { webSearch: false, model: chatModel() } },
    ...extra,
  });
}

function embedBody(extra: Record<string, unknown>) {
  return new NextRequest('http://localhost/api/embed/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.9' },
    body: JSON.stringify({ messages: [{ role: 'user', content: QUESTION }], ...extra }),
  });
}

type RetrievalCall = RunRetrievalInput & Record<string, unknown>;

describe('chat and embed bodies with asOf', () => {
  let fixture: RouteFixture;
  let saved: Record<string, string | undefined>;

  beforeAll(async () => {
    fixture = await startRouteFixture({ deploymentMode: 'single-tenant' });
  });

  afterAll(async () => {
    await fixture.close();
  });

  beforeEach(() => {
    uninstallDeps();
    h.capture.reset();
    h.exa.reset();
    h.runSpy.mockReset();
    saved = Object.fromEntries(ROUTE_ENV.map((name) => [name, env[name]]));
    env.RAG_PIPELINE = 'v2';
    env.RAG_LEXICAL_SEARCH = 'true';
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    for (const name of ROUTE_ENV) {
      if (saved[name] === undefined) delete env[name];
      else env[name] = saved[name];
    }
    resetRagConfigForTests();
    vi.doUnmock('@/lib/rag');
    vi.restoreAllMocks();
  });

  async function loadRoute(routePath: 'chat' | 'embed/chat') {
    vi.doMock('@/lib/rag', async (importOriginal) => {
      const actual = await importOriginal<typeof import('@/lib/rag')>();
      return {
        ...actual,
        runRetrieval: (input: Parameters<typeof actual.runRetrieval>[0]) => {
          h.runSpy(input);
          return actual.runRetrieval(input);
        },
      };
    });
    return fixture.loadRoute(routePath);
  }

  function calls(profile: string): RetrievalCall[] {
    return h.runSpy.mock.calls.map((call) => call[0] as RetrievalCall).filter((input) => input.profile === profile);
  }

  function currentConfig(): AsOfConfig {
    resetRagConfigForTests();
    return loadRagConfig(env as Record<string, string>);
  }

  test('chat, switch effective: the body reaches runRetrieval with the range scope and the marker', async () => {
    Object.assign(env, EFFECTIVE);
    const { POST } = await loadRoute('chat');
    const response = await POST(chatBody({ retrievalFilters: { asOf: D } }));
    await response.text();

    expect(response.status).toBe(200);
    const chat = calls('chat');
    expect(chat).toHaveLength(1);
    expect(chat[0]!.retrievalFilters).toEqual(AS_OF_SCOPE);
  });

  test('chat, switch off: the unrecognised-key 400 with path asOf, as before this plan', async () => {
    const { POST } = await loadRoute('chat');
    const response = await POST(chatBody({ retrievalFilters: { asOf: D } }));

    expect(response.status).toBe(400);
    const json = (await response.json()) as { success: boolean; error: string; details: Array<{ path: string; message: string }> };
    expect(json).toMatchObject({ success: false, error: 'Invalid request data' });
    expect(json.details).toEqual([{ path: 'asOf', message: "Unrecognized key(s) in object: 'asOf'" }]);
    expect(h.runSpy).not.toHaveBeenCalled();
  });

  test('embed without RAG_EMBED_VERSION_SCOPE: the body parses and the date is ignored for the embed channel', async () => {
    Object.assign(env, EFFECTIVE);
    const { POST } = await loadRoute('embed/chat');
    const response = await POST(embedBody({ retrievalFilters: { asOf: D } }));
    await response.text();

    expect(response.status).toBe(200);
    const embed = calls('embed');
    expect(embed).toHaveLength(1);
    expect(embed[0]!.retrievalFilters).toEqual(AS_OF_SCOPE);
    expect(embed[0]!.scope).not.toHaveProperty('asOf');
    expect(filtersModule.effectiveAsOf(currentConfig(), embed[0]!.profile, embed[0]!.retrievalFilters, embed[0]!.channel)).toEqual({
      code: 'as_of_ignored',
    });
  });

  test('embed, switch off: the unrecognised-key 400 with path asOf, as before this plan (G9-OFF-3)', async () => {
    const { POST } = await loadRoute('embed/chat');
    const response = await POST(embedBody({ retrievalFilters: { asOf: D } }));

    expect(response.status).toBe(400);
    const json = (await response.json()) as { success: boolean; error: string; details: Array<{ path: string; message: string }> };
    expect(json).toMatchObject({ success: false, error: 'Invalid request data' });
    expect(json.details).toEqual([{ path: 'asOf', message: "Unrecognized key(s) in object: 'asOf'" }]);
    expect(h.runSpy).not.toHaveBeenCalled();
  });

  test('embed with RAG_EMBED_VERSION_SCOPE: the date is honoured', async () => {
    Object.assign(env, EFFECTIVE, { RAG_EMBED_VERSION_SCOPE: 'true' });
    const { POST } = await loadRoute('embed/chat');
    const response = await POST(embedBody({ retrievalFilters: { asOf: D } }));
    await response.text();

    expect(response.status).toBe(200);
    const embed = calls('embed');
    expect(embed).toHaveLength(1);
    expect(filtersModule.effectiveAsOf(currentConfig(), embed[0]!.profile, embed[0]!.retrievalFilters, embed[0]!.channel)).toEqual({
      asOf: D,
      code: 'as_of',
    });
  });
});

describe('consumers of the version scope serve the as-of request unchanged (G9-B-4 (1), (3), D-29)', () => {
  const QUESTION_TEXT = 'What does the neutral ledger record for the second edition?';
  const CLOCK = new Date('2026-11-25T10:00:00Z');

  function turnFacts(over: Partial<TurnFacts>): TurnFacts {
    return {
      profile: 'chat',
      evalCacheOverride: false,
      ragMode: 'strict',
      gate: needsRewrite(QUESTION_TEXT, { hasHistory: false, now: CLOCK }),
      rawQuery: QUESTION_TEXT,
      standalone: QUESTION_TEXT,
      historyLength: 0,
      condenseOk: true,
      webSearch: false,
      mcpTools: false,
      documentRefCount: 0,
      retrievalOptions: { maxResults: 25 },
      defaultMaxResults: 25,
      ...over,
    };
  }

  function storeTurnFacts(over: Partial<TurnFacts>): StoreTurnFacts {
    return {
      ...turnFacts(over),
      chatId: '00000000-0000-4000-8000-000000000001',
      sourceImages: false,
      retrievalStatus: 'ok',
      groundednessLabel: 'verified',
      embedStore: true,
      answerText: 'An answer.',
    };
  }

  test('cache: an honoured as-of request bypasses as version_scope, an ignored one as retrieval_filters', () => {
    const honoured = filtersModule.effectiveVersionScope(cfg(EFFECTIVE), 'chat', AS_OF_SCOPE.versionScope);
    const honouredFacts = { versionScope: honoured.scope, retrievalFilters: AS_OF_SCOPE };
    expect(checkBypassReason(turnFacts(honouredFacts))).toBe('version_scope');
    expect(storeBypassReason(storeTurnFacts(honouredFacts))).toBe('version_scope');

    const ignored = filtersModule.effectiveVersionScope(cfg(EFFECTIVE), 'embed', AS_OF_SCOPE.versionScope, 'embed');
    expect(ignored).toEqual({ scope: 'current', ignored: true });
    const ignoredFacts = { profile: 'embed' as const, versionScope: ignored.scope, retrievalFilters: AS_OF_SCOPE };
    expect(checkBypassReason(turnFacts(ignoredFacts))).toBe('retrieval_filters');
    expect(storeBypassReason(storeTurnFacts(ignoredFacts))).toBe('retrieval_filters');
  });

  describe('backends', () => {
    const bare = (id: RetrievalBackend['id']): RetrievalBackend => ({
      id,
      search: async () => ({ dense: [], lexical: [] }),
      health: async () => ({ ok: true }),
      isReady: async () => true,
    });

    afterEach(() => {
      resetRetrievalBackendForTests();
    });

    test.each([['weaviate' as const], ['qdrant' as const]])('%s with the as-of scope goes to pgvector with backend_field_unsupported', (id) => {
      const external = bare(id);
      setRetrievalBackendForTests(external);
      const routed = backendForRequest({ versionScope: AS_OF_SCOPE.versionScope });
      expect(routed.backend.id).toBe('pgvector');
      expect(routed.reason).toBe('backend_field_unsupported');
      expect(backendForRequest({ versionScope: 'current' })).toEqual({ backend: external });
    });
  });

  describe('retrieval configuration hash', () => {
    beforeEach(() => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      setRetrievalBackendForTests({ id: 'pgvector' } as unknown as RetrievalBackend);
      setActiveChunkingProfilesForTests({ general: 'legacy' });
    });

    afterEach(() => {
      vi.restoreAllMocks();
      resetRetrievalBackendForTests();
      resetChunking();
      resetRagConfigForTests();
    });

    async function hashFor(env: Record<string, string>, retrievalFilters: RetrievalFilterInput | undefined, effectiveOn?: string) {
      resetRagConfigForTests();
      return requestRetrievalConfigHash({
        input: { scope: null, query: 'q', profile: 'chat', signal: new AbortController().signal, ...(retrievalFilters ? { retrievalFilters } : {}) } as RunRetrievalInput,
        config: loadRagConfig(env),
        profile: 'chat',
        embeddingProfileId: 'openai-3-small-1536',
        queryLanguage: 'en',
        security: readSecurityConfig({}),
        ...(effectiveOn ? { effectiveOn } : {}),
      });
    }

    test('an as-of request hashes as the same one-day range request; only the scope and the effective-on date change it', async () => {
      const on = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', ...EFFECTIVE, RAG_EFFECTIVE_DATES: 'true' };
      const range: RetrievalFilterInput = { versionScope: { from: D, to: D } };
      expect(await hashFor(on, AS_OF_SCOPE, D)).toBe(await hashFor(on, range, D));
      expect(await hashFor(on, AS_OF_SCOPE)).toBe(await hashFor(on, range));
    });

    test('the switch key appears only at an effective non-default value', () => {
      const tuning = (env: Record<string, string>) => {
        resetRagConfigForTests();
        const config = loadRagConfig(env);
        return (tuningHashComponent(config, effectiveTuningParams('chat', config, null)) ?? {}) as Record<string, unknown>;
      };
      expect(tuning({})).not.toHaveProperty('as_of_filter');
      expect(tuning({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_AS_OF_FILTER: 'true' })).not.toHaveProperty('as_of_filter');
      expect(tuning({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', ...EFFECTIVE })).toHaveProperty('as_of_filter', true);
    });
  });
});
