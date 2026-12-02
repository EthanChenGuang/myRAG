import { env } from '@/lib/env';

/** The two fine-tune slot profiles (0652); named explicitly rather than by an `ft-` prefix. */
export const FINETUNE_SLOT_PROFILES: readonly string[] = ['ft-a-1024', 'ft-b-1024'];

export const FINETUNE_OFF_MESSAGE =
  'RAG_FINETUNE is off: the fine-tune commands refuse (only ft-consent list, ft-models list and ft-consent revoke run); set RAG_FINETUNE=on to use them.';

export function isFinetuneEnabled(): boolean {
  return env.RAG_FINETUNE === 'on';
}

export function isFinetuneSlotProfile(profileId: string | null | undefined): boolean {
  return typeof profileId === 'string' && FINETUNE_SLOT_PROFILES.includes(profileId);
}

/** D-02: while RAG_FINETUNE is off a slot cannot be backfilled, bound, given evidence or activated; stopping it stays allowed. */
export function finetuneSlotOffMessage(profileId: string): string {
  return `RAG_FINETUNE is off: ${profileId} is a fine-tune slot and cannot be backfilled, bound, given evidence or activated (set-status ${profileId} available still stops it); set RAG_FINETUNE=on to use it.`;
}
