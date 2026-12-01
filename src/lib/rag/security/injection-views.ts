import type { InjectionViewConfig } from '@/lib/rag-eval/contracts.generated';
import { baseViewTexts } from './injection-scan';

// Phase 5.4 D-16: the views a layer2 rule may read. Plan 05.4-10 returns today's base variants only; plan 05.4-12 adds
// the joined, spaced_letters, tag_decoded, folded and decoded views here, with no change to injection-scan.ts. The
// matcher calls buildViews only under the layer2 rule set; the base path never reaches this module's functions.

export type ViewKind = 'base' | 'joined' | 'spaced_letters' | 'tag_decoded' | 'folded' | 'decoded';

/** A derived string the rules read; already folded like the base view (NFKC, lower case, whitespace collapsed). */
export interface ScanView {
  kind: ViewKind;
  text: string;
}

export interface BuildViewsOptions {
  /** The caller's profile; a profile in decode.skip_decoded_for_profiles gets no decoded view. */
  profile?: string;
}

export type BuildViews = (text: string, config: InjectionViewConfig, options: BuildViewsOptions) => ScanView[];

function baseViews(text: string): ScanView[] {
  return baseViewTexts(text).map((view) => ({ kind: 'base' as const, text: view }));
}

let override: BuildViews | null = null;

/** The views of one text: today's base variants first (kind base), then the layer-2 views that apply to it. */
export function buildViews(text: string, config: InjectionViewConfig, options: BuildViewsOptions = {}): ScanView[] {
  if (override) return override(text, config, options);
  return baseViews(text);
}

/** Test seam: replaces the view builder until reset; the matcher's use of views is tested with doubles through it. */
export function setBuildViewsForTests(fn: BuildViews): void {
  override = fn;
}

export function resetBuildViewsForTests(): void {
  override = null;
}
