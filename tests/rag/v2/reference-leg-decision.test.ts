import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RankedHit } from '@/lib/rag/backend/types';
import { loadRagConfig } from '@/lib/rag/config';
import type { FusedHit } from '@/lib/rag/fusion/rrf';
import { LEXICAL_VERSION } from '@/lib/rag/lexical/chunk-text';
import { cellKey, type ThresholdCells } from '@/lib/rag/refusal/gate';
import * as thresholds from '@/lib/rag/refusal/thresholds';
import { resetRerankerFactoryForTests, setRerankerFactoryForTests } from '@/lib/rag/rerank/select';
import { RERANK_TEXT_VERSION, type Reranker } from '@/lib/rag/rerank/types';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import { runRankStages } from '@/lib/rag/v2/stages/rank';
import { REFERENCE_LIST_ID } from '@/lib/rag/v2/stages/search';
import { hit } from '../fusion/helpers';
import { installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

const scope = mintScope('single', null, null);
const QUERY = 'Which interface does the XR-5100 have?';
const MODEL = 'fake-quality-v1';
const FILTER = { askedNorms: ['xr5100'], filteredBy: { norms: ['xr5100'], spellings: ['XR-5100'] } };

function denseRow(index: number, content: string, extraRanks: Record<string, number> = {}): FusedHit {
  return {
    hit: hit(`c${index}`, { rank: index + 1, documentId: `d${index}`, similarity: 0.2, content }),
    score: 1 / (60 + index + 1),
    ranks: { 'dense:0': index + 1, ...extraRanks },
  };
}

/** A hit only list ref:0 returned: no similarity, no other rank. */
function legOnlyRow(chunkId: string, content: string): FusedHit {
  const legHit: RankedHit = hit(chunkId, { rank: 1, documentId: `doc-${chunkId}`, similarity: null, content });
  return { hit: legHit, score: 2 / 61, ranks: { [REFERENCE_LIST_ID]: 1 } };
}

function cellsWith(threshold: number): ThresholdCells {
  const key = cellKey('cohere', MODEL, 'en', 'same');
  return new Map([
    [
      key,
      {
        key,
        provider: 'cohere',
        model: MODEL,
        query_language: 'en',
        pairing: 'same',
        threshold,
        status: 'calibrated',
        source: 'fixture',
        tokenizer_version: LEXICAL_VERSION,
        rerank_text_version: RERANK_TEXT_VERSION,
      },
    ],
  ]);
}

/** Calibrated fake: a document whose text names the leg marker scores 0.9, every other document 0.3. */
function markerReranker(): Reranker {
  return {
    id: 'cohere',
    model: MODEL,
    scoreSemantics: 'calibrated',
    supportedLanguages: [],
    async rerank(_query, docs) {
      return { scores: docs.map((doc, index) => ({ index, score: /LEG-MARKER/u.test(doc) ? 0.9 : 0.3 })) };
    },
  };
}

async function rank(options: {
  env: Record<string, string>;
  fusedHits: FusedHit[];
  identifiers?: typeof FILTER;
  reranker?: Reranker;
}) {
  const env = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_REFUSAL_THRESHOLD: 'true', ...options.env };
  uninstallDeps();
  installDeps({ ragEnv: () => env });
  if (options.reranker) {
    const reranker = options.reranker;
    setRerankerFactoryForTests(() => reranker);
  }
  const signal = new AbortController().signal;
  const out = await runRankStages({
    input: { scope, query: QUERY, profile: 'eval', signal },
    config: loadRagConfig(env),
    profile: 'eval',
    embedding: { vector: [0.1], profile: null },
    queryLanguage: 'en',
    fusedHits: options.fusedHits,
    referenced: null,
    signal,
    collector: createTraceCollector({ profile: 'eval', tenantKey: 's:default' }),
    stageOverrides: { retrievalOverrides: { rerankModel: MODEL } },
    ...(options.identifiers ? { identifiers: { ...options.identifiers, patterns: [] } } : {}),
  });
  return { decision: out.decision.decision, reason: out.decision.reason, judged: out.preRefusalHits.map((entry) => entry.hit.chunkId) };
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  resetRerankerFactoryForTests();
  uninstallDeps();
  vi.restoreAllMocks();
});

describe('a leg-only candidate never decides an answer (G9-C-4)', () => {
  const plainPool = () => [denseRow(0, 'Firmware notes for the next release.'), denseRow(1, 'Shipping schedule for spring.')];

  it('(a) identifier filter: only the leg-only chunk carries the identifier, the decision equals the switch-off run', async () => {
    const env = { RAG_RERANKER: 'none', RAG_REFUSAL_FLOOR: 'similarity' };
    const off = await rank({ env, fusedHits: plainPool(), identifiers: FILTER });
    const on = await rank({ env, fusedHits: [...plainPool(), legOnlyRow('r1', '| XR-5100 | interface | USB-C |')], identifiers: FILTER });
    expect(off.decision).toBe('refuse');
    expect(on.judged).toContain('r1');
    expect(on.decision).toBe(off.decision);
    expect(on.reason).toBe(off.reason);
  });

  it('(a) the same under the legacy_rule floor', async () => {
    const env = { RAG_RERANKER: 'none', RAG_REFUSAL_FLOOR: 'legacy_rule' };
    const off = await rank({ env, fusedHits: plainPool(), identifiers: FILTER });
    const on = await rank({ env, fusedHits: [...plainPool(), legOnlyRow('r1', '| XR-5100 | interface | USB-C |')], identifiers: FILTER });
    expect(on.decision).toBe(off.decision);
    expect(on.reason).toBe(off.reason);
  });

  it('(b) rerank threshold gate: only the leg-only chunk clears the threshold, the decision equals the switch-off run', async () => {
    vi.spyOn(thresholds, 'loadThresholds').mockReturnValue({ cells: cellsWith(0.6), configHash: null });
    const env = { RAG_RERANKER: 'cohere', COHERE_API_KEY: 'cohere-test-placeholder-key' };
    const off = await rank({ env, fusedHits: plainPool(), reranker: markerReranker() });
    const on = await rank({ env, fusedHits: [...plainPool(), legOnlyRow('r1', 'LEG-MARKER unit body')], reranker: markerReranker() });
    expect(off).toMatchObject({ decision: 'refuse', reason: 'below_threshold' });
    expect(on.judged[0]).toBe('r1');
    expect(on.decision).toBe(off.decision);
    expect(on.reason).toBe(off.reason);
  });

  it('(c) the leg and the dense leg found the same chunk: it decides as it does with the switch off', async () => {
    vi.spyOn(thresholds, 'loadThresholds').mockReturnValue({ cells: cellsWith(0.6), configHash: null });
    const gateEnv = { RAG_RERANKER: 'cohere', COHERE_API_KEY: 'cohere-test-placeholder-key' };
    const sharedOff = [denseRow(0, 'LEG-MARKER unit body'), denseRow(1, 'Shipping schedule for spring.')];
    const sharedOn = [denseRow(0, 'LEG-MARKER unit body', { [REFERENCE_LIST_ID]: 1 }), denseRow(1, 'Shipping schedule for spring.')];
    const gateOff = await rank({ env: gateEnv, fusedHits: sharedOff, reranker: markerReranker() });
    const gateOn = await rank({ env: gateEnv, fusedHits: sharedOn, reranker: markerReranker() });
    expect(gateOff).toMatchObject({ decision: 'answer', reason: 'above_threshold' });
    expect(gateOn).toMatchObject({ decision: gateOff.decision, reason: gateOff.reason });

    const idEnv = { RAG_RERANKER: 'none', RAG_REFUSAL_FLOOR: 'similarity' };
    const idOff = await rank({ env: idEnv, fusedHits: [denseRow(0, '| XR-5100 | interface |'), denseRow(1, 'other')], identifiers: FILTER });
    const idOn = await rank({
      env: idEnv,
      fusedHits: [denseRow(0, '| XR-5100 | interface |', { [REFERENCE_LIST_ID]: 1 }), denseRow(1, 'other')],
      identifiers: FILTER,
    });
    expect(idOff).toMatchObject({ decision: 'answer', reason: 'identifier_match' });
    expect(idOn).toMatchObject({ decision: idOff.decision, reason: idOff.reason });
  });
});
