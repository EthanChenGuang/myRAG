import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BackendLegs, RetrievalBackend } from '@/lib/rag/backend/types';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { resetActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { runRetrieval } from '@/lib/rag';
import { refusalTextTurn } from '@/lib/rag/generation/messages';
import { resetLanguageSettingsForTests } from '@/lib/rag/lang/settings';
import { mintScope } from '@/lib/rag/tenant/scope';
import type { RagDeps } from '@/lib/rag/deps';
import { resetV2StartupForTests } from '@/lib/rag/v2/startup';
import { hit } from '../fusion/helpers';
import { adminWithRpc, fakeAssemblyAdmin, fakeRpcClient, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

const ZH_QUESTION = '这家公司2015财年的净销售额是多少？';
const LEGACY_TURN = { textsSource: 'legacy' as const, answerLanguage: null };

function withLanguages(supported: string, primary: string): void {
  vi.stubEnv('RAG_SUPPORTED_LANGUAGES', supported);
  vi.stubEnv('RAG_PRIMARY_LANGUAGE', primary);
  resetLanguageSettingsForTests();
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  resetLanguageSettingsForTests();
  uninstallDeps();
  resetRetrievalBackendForTests();
  resetV2StartupForTests();
});

describe('verify finding legal: zh question on an Italian-only site', () => {
  it('refuses in the primary language when zh is not a supported language (D-09)', () => {
    withLanguages('it', 'it');
    const turn = refusalTextTurn(LEGACY_TURN, { question: ZH_QUESTION, history: [{ role: 'user', content: ZH_QUESTION }], uiLanguage: 'zh' });
    expect(turn).toEqual({ textsSource: 'registry', answerLanguage: 'it' });
  });

  it('refuses in Chinese once zh is a supported language', () => {
    withLanguages('it,zh', 'it');
    const turn = refusalTextTurn(LEGACY_TURN, { question: ZH_QUESTION, history: [{ role: 'user', content: ZH_QUESTION }], uiLanguage: 'en' });
    expect(turn).toEqual({ textsSource: 'registry', answerLanguage: 'zh' });
  });
});

describe('verify finding finance: legacy pipeline embeds the last message only', () => {
  it('ignores the history and the query layer under RAG_PIPELINE=legacy', async () => {
    const embedded: string[] = [];
    const embedder: RagDeps['embedder'] = async (text) => {
      embedded.push(text);
      return [0.1, 0.2, 0.3];
    };
    resetActiveChunkingProfilesForTests();
    const rpc = fakeRpcClient();
    installDeps({
      embedder,
      adminClient: adminWithRpc(rpc.client, fakeAssemblyAdmin()),
      ragEnv: () => ({ RAG_PIPELINE: 'legacy', RAG_QUERY_LAYER: 'true', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none' }),
    });
    const backend: RetrievalBackend = {
      id: 'pgvector',
      async search() {
        return { dense: [hit('chunk-1', { similarity: 0.9, documentId: 'doc-1' })], lexical: [] } satisfies BackendLegs;
      },
      health: async () => ({ ok: true }),
      isReady: async () => true,
    };
    setRetrievalBackendForTests(backend);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const result = await runRetrieval({
      scope: mintScope('single', null, null),
      query: 'And the year after?',
      profile: 'chat',
      options: { ragMode: 'strict', webSearchEnabled: false },
      signal: new AbortController().signal,
      history: [
        { role: 'user', content: 'What were the net sales in fiscal 2015?' },
        { role: 'assistant', content: 'Net sales were reported in the annual filing.' },
      ],
      classification: { needsMcp: false, confidence: 0.5, category: 'document_search', reasoningText: 'fixture' },
    });

    expect(embedded.length).toBeGreaterThan(0);
    expect(embedded.every((text) => !text.includes('2015'))).toBe(true);
    expect('queryPlan' in result).toBe(false);
    expect(result.stages.map((stage) => stage.name)).not.toContain('condense');
  });
});
