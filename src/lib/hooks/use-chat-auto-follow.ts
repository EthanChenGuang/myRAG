'use client';

import { useEffect, type RefObject } from 'react';

/** Shared with page.tsx, which resets it for a new chat, the scroll-to-bottom button and the end of a response. */
export interface ChatAutoFollowState {
  shouldAutoScroll: boolean;
  userBrokeFromAutoScroll: boolean;
}

export interface ChatScrollContainer extends EventTarget {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  scrollTo(options: ScrollToOptions): void;
}

export const AUTO_FOLLOW_INTERVAL_MS = 400;

export function scrollContainerToBottom(container: ChatScrollContainer): void {
  container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
}

/**
 * While a response is in flight (`active`), keeps the message list pinned to the bottom unless the user scrolls away.
 * Returns the cleanup.
 */
export function attachChatAutoFollow(
  container: ChatScrollContainer,
  state: ChatAutoFollowState,
  { active, intervalMs = AUTO_FOLLOW_INTERVAL_MS }: { active: boolean; intervalMs?: number },
): () => void {
  const handleWheel = (e: Event) => {
    if ((e as WheelEvent).deltaY < 0 && active) {
      state.userBrokeFromAutoScroll = true;
      state.shouldAutoScroll = false;
    }
  };
  container.addEventListener('wheel', handleWheel, { passive: true });

  let interval: ReturnType<typeof setInterval> | null = null;
  if (active) {
    interval = setInterval(() => {
      if (state.shouldAutoScroll && !state.userBrokeFromAutoScroll) {
        scrollContainerToBottom(container);
      }
    }, intervalMs);
  }

  return () => {
    container.removeEventListener('wheel', handleWheel);
    if (interval) clearInterval(interval);
  };
}

export function useChatAutoFollow(
  containerRef: RefObject<ChatScrollContainer | null>,
  stateRef: RefObject<ChatAutoFollowState>,
  active: boolean,
): void {
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    return attachChatAutoFollow(container, stateRef.current, { active });
  }, [containerRef, stateRef, active]);
}
