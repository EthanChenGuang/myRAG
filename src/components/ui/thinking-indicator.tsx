'use client';

import { useLanguage } from '@/components/providers/language-provider';

/** 'searching' until the response opens (the server answers only after retrieval), then 'answering' until the first answer text. */
export type ThinkingPhase = 'searching' | 'answering';

/** Shown until the first answer text arrives: three orbiting dots and a localized phase label with a light sweep. */
export function ThinkingIndicator({ phase = 'searching' }: { phase?: ThinkingPhase }) {
  const { t } = useLanguage();
  const label = t(phase === 'answering' ? 'answeringStatus' : 'searchingStatus');
  return (
    <div className="chat-thinking" role="status" aria-live="polite" data-phase={phase}>
      <span className="chat-thinking-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span className="chat-thinking-label" data-text={label}>
        {label}
      </span>
    </div>
  );
}
