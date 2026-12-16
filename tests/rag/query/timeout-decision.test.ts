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
