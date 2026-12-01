import { fixtureProcessEnv } from './fake-edge.mts';
import type { RunConfig } from './run-config.mts';

/**
 * Plan 05.3-53 (D-61, D-62): the release gate's nightly tier runs one committed run config in process. When that config names the
 * Voyage reranker on the vendor host, the reranker key comes from the harness's own environment and reaches runEval only as
 * appEnv, which is applied last and never recorded. A missing key stops the run before any request (exit 5).
 */
export const EXIT_RERANKER_KEY_MISSING = 5;
export const RERANKER_KEY_MISSING_NOTICE = '[RAG Eval] reranker key not set; the nightly tier run is skipped';
export const VOYAGE_VENDOR_HOST = 'https://api.voyageai.com/v1';
const RERANK_KEY_NAME = 'VOYAGE_API_KEY';
const PROXY_PLACEHOLDER = 'proxy-injected';

export interface NightlyTierKeyPlan {
  needsKey: boolean;
  missing: boolean;
  appEnv: Record<string, string>;
}

export function planNightlyTierKey(config: RunConfig, env: Record<string, string | undefined> = process.env): NightlyTierKeyPlan {
  const needsKey = config.env.RAG_RERANKER === 'voyage' && config.env.VOYAGE_BASE_URL === VOYAGE_VENDOR_HOST;
  if (!needsKey) return { needsKey: false, missing: false, appEnv: {} };
  const key = (env[RERANK_KEY_NAME] ?? '').trim();
  const absent = key === '' || key === fixtureProcessEnv('')[RERANK_KEY_NAME] || key === PROXY_PLACEHOLDER;
  if (absent) return { needsKey: true, missing: true, appEnv: {} };
  return { needsKey: true, missing: false, appEnv: { [RERANK_KEY_NAME]: key } };
}
