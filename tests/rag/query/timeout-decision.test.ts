import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadRagConfig, PROFILE_STAGE_DEFAULTS, resetRagConfigForTests } from '@/lib/rag/config';
import { KB_SHARES_TIMEOUT_CAP_MS } from '@/lib/rag/query/deadline';

type Decision = {
  selected_option: string;
  apply: {
    timeouts_ms: { condense: number; translate: number; decompose: number; expand: number };
    hyde_ms: number;
    semantic_cache_ms: number;
    group_deadline_cap_ms: number;
    query_budget_ms: { chat: number; embed: number };
    kb_shares_timeout_cap_ms: number;
  };
};

const DECISION_PATH = path.join(process.cwd(), 'eval/reports/phase-06-live/query-timeout-decision.json');
const decision = JSON.parse(fs.readFileSync(DECISION_PATH, 'utf8')) as Decision;
const TRANSFORMS = ['condense', 'translate', 'decompose', 'expand'] as const;

describe('A-12: the applied query-layer numbers equal query-timeout-decision.json', () => {
  afterEach(() => resetRagConfigForTests());

  it('chat and embed transform timeouts under the layer equal apply.timeouts_ms', () => {
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' });
    for (const profile of ['chat', 'embed', 'media'] as const) {
      for (const transform of TRANSFORMS) {
        expect(config.timeouts[profile][transform], `${profile}.${transform}`).toBe(decision.apply.timeouts_ms[transform]);
      }
    }
  });

  it('HyDE, the semantic cache and the language-share cap keep the numbers the decision names', () => {
    expect(decision.apply.hyde_ms).toBe(900);
    expect(PROFILE_STAGE_DEFAULTS.chat.hyde).toBe(decision.apply.hyde_ms);
    expect(PROFILE_STAGE_DEFAULTS.chat.semantic_cache).toBe(decision.apply.semantic_cache_ms);
    expect(KB_SHARES_TIMEOUT_CAP_MS).toBe(decision.apply.kb_shares_timeout_cap_ms);
  });
});

describe('A-12: the group cap and the query budget equal query-timeout-decision.json', () => {
  it('the code cap, the code budgets, the effective params and the committed file agree with the decision', async () => {
    const { GROUP_DEADLINE_CAP_MS, QUERY_BUDGET_MS } = await import('@/lib/rag/query/deadline');
    const { effectiveQueryParams } = await import('@/lib/rag/query/query-params');
    const committed = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'eval/config/query-params.json'), 'utf8')) as {
      group_deadline_ms: number;
      query_budget_ms: { chat: number; embed: number; voice: number };
    };
    expect(GROUP_DEADLINE_CAP_MS).toBe(decision.apply.group_deadline_cap_ms);
    expect(QUERY_BUDGET_MS.chat).toBe(decision.apply.query_budget_ms.chat);
    expect(QUERY_BUDGET_MS.embed).toBe(decision.apply.query_budget_ms.embed);
    for (const profile of ['chat', 'embed'] as const) {
      const params = effectiveQueryParams(profile);
      expect(params.group_deadline_ms).toBe(decision.apply.group_deadline_cap_ms);
      expect(params.query_budget_ms?.chat).toBe(decision.apply.query_budget_ms.chat);
      expect(params.query_budget_ms?.embed).toBe(decision.apply.query_budget_ms.embed);
      expect(params.query_budget_ms?.voice).toBe(300);
    }
    expect(committed.group_deadline_ms).toBe(decision.apply.group_deadline_cap_ms);
    expect(committed.query_budget_ms).toEqual({ ...decision.apply.query_budget_ms, voice: 300 });
  });
});
