import type { Profile } from '../types';
import type { InjectionRuleSet } from './config';
import type { CarrierText } from './injection-carriers';
import type { InjectionScanOptions } from './injection-scan';

/**
 * D-15, R-9: the matcher options every caller of scanText passes. Under base both builders return undefined, so each call is the
 * one-argument call made before Phase 5.4; under layer2 they name the rule set, the profile at retrieval time and the caller's
 * structured carriers when there are any. Neither reads the environment.
 */
export function ingestScanOptions(
  config: { readonly injectionRuleSet: InjectionRuleSet },
  carriers?: readonly CarrierText[],
): InjectionScanOptions | undefined {
  if (config.injectionRuleSet !== 'layer2') return undefined;
  return { ruleSet: 'layer2', ...(carriers && carriers.length > 0 ? { carriers: [...carriers] } : {}) };
}

export function retrievalScanOptions(
  security: { readonly injectionRuleSet: InjectionRuleSet },
  profile: Profile,
  carriers?: readonly CarrierText[],
): InjectionScanOptions | undefined {
  if (security.injectionRuleSet !== 'layer2') return undefined;
  return { ruleSet: 'layer2', profile, ...(carriers && carriers.length > 0 ? { carriers: [...carriers] } : {}) };
}
