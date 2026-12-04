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
  scrollTo(_options: ScrollToOptions): void;
}

export const AUTO_FOLLOW_INTERVAL_MS = 400;
export const AUTO_FOLLOW_BOTTOM_SLACK_PX = 10;
const SCROLL_UP_KEYS = new Set(['ArrowUp', 'PageUp', 'Home']);

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function scrollContainerToBottom(container: ChatScrollContainer): void {
  container.scrollTo({ top: container.scrollHeight, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

const touchingByContainer = new WeakMap<ChatScrollContainer, boolean>();

/** Ends a response: resets following for the next one and says whether the list was still following the bottom. */
export function finishAutoFollow(state: ChatAutoFollowState): boolean {
  const wasFollowing = state.shouldAutoScroll && !state.userBrokeFromAutoScroll;
  state.userBrokeFromAutoScroll = false;
  state.shouldAutoScroll = true;
  return wasFollowing;
}

function atBottom(container: ChatScrollContainer): boolean {
  return container.scrollHeight - container.clientHeight - container.scrollTop <= AUTO_FOLLOW_BOTTOM_SLACK_PX;
}

/**
 * While a response is in flight (`active`), keeps the message list pinned to the bottom unless the user scrolls away.
 * A user scroll always wins: a touch drag, an upward wheel or a scroll-up key stops following, and no programmatic
 * scroll runs while a finger is on the list (a smooth scrollTo there cancels the drag on WebKit and Chromium).
 * Following resumes once the user brings the list back to the bottom. Returns the cleanup.
 */
export function attachChatAutoFollow(
  container: ChatScrollContainer,
  stateOrGetter: ChatAutoFollowState | (() => ChatAutoFollowState),
  { active, intervalMs = AUTO_FOLLOW_INTERVAL_MS }: { active: boolean; intervalMs?: number },
): () => void {
  const read = typeof stateOrGetter === 'function' ? stateOrGetter : () => stateOrGetter;
  const isTouching = () => touchingByContainer.get(container) === true;
  const setTouching = (value: boolean) => touchingByContainer.set(container, value);

  const breakFree = () => {
    if (!active) return;
    const state = read();
    state.userBrokeFromAutoScroll = true;
    state.shouldAutoScroll = false;
  };
  const handleWheel = (e: Event) => {
    if ((e as WheelEvent).deltaY < 0) breakFree();
  };
  const handleKeyDown = (e: Event) => {
    if (SCROLL_UP_KEYS.has((e as KeyboardEvent).key)) breakFree();
  };
  const handleTouchStart = () => setTouching(true);
  const handleTouchMove = () => {
    setTouching(true);
    breakFree();
  };
  const resumeAtBottom = () => {
    const state = read();
    if (active && !isTouching() && state.userBrokeFromAutoScroll && atBottom(container)) {
      state.userBrokeFromAutoScroll = false;
      state.shouldAutoScroll = true;
    }
  };
  const handleTouchEnd = () => {
    setTouching(false);
    resumeAtBottom();
  };
  const handleScroll = resumeAtBottom;

  const passive = { passive: true } as const;
  container.addEventListener('wheel', handleWheel, passive);
  container.addEventListener('keydown', handleKeyDown);
  container.addEventListener('touchstart', handleTouchStart, passive);
  container.addEventListener('touchmove', handleTouchMove, passive);
  container.addEventListener('touchend', handleTouchEnd, passive);
  container.addEventListener('touchcancel', handleTouchEnd, passive);
  container.addEventListener('scroll', handleScroll, passive);

  let interval: ReturnType<typeof setInterval> | null = null;
  if (active) {
    interval = setInterval(() => {
      const state = read();
      if (!isTouching() && state.shouldAutoScroll && !state.userBrokeFromAutoScroll) {
        scrollContainerToBottom(container);
      }
    }, intervalMs);
  }

  return () => {
    container.removeEventListener('wheel', handleWheel);
    container.removeEventListener('keydown', handleKeyDown);
    container.removeEventListener('touchstart', handleTouchStart);
    container.removeEventListener('touchmove', handleTouchMove);
    container.removeEventListener('touchend', handleTouchEnd);
    container.removeEventListener('touchcancel', handleTouchEnd);
    container.removeEventListener('scroll', handleScroll);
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
    return attachChatAutoFollow(container, () => stateRef.current, { active });
  }, [containerRef, stateRef, active]);
}
