import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTO_FOLLOW_INTERVAL_MS,
  attachChatAutoFollow,
  finishAutoFollow,
  type ChatAutoFollowState,
  type ChatScrollContainer,
} from '@/lib/hooks/use-chat-auto-follow';

class FakeScroller extends EventTarget implements ChatScrollContainer {
  scrollTop = 0;
  scrollHeight = 4000;
  clientHeight = 600;
  programmaticScrolls = 0;
  scrollTo({ top = 0 }: ScrollToOptions): void {
    this.programmaticScrolls += 1;
    this.scrollTop = Math.min(top, this.scrollHeight - this.clientHeight);
  }
  get bottom(): number {
    return this.scrollHeight - this.clientHeight;
  }
  /** A finger drag: the browser moves scrollTop itself, then fires touchmove and scroll. */
  drag(by: number): void {
    this.scrollTop = Math.max(0, this.scrollTop - by);
    this.dispatchEvent(new Event('touchmove'));
    this.dispatchEvent(new Event('scroll'));
  }
  wheel(deltaY: number): void {
    this.scrollTop = Math.max(0, Math.min(this.bottom, this.scrollTop + deltaY));
    this.dispatchEvent(Object.assign(new Event('wheel'), { deltaY }));
    this.dispatchEvent(new Event('scroll'));
  }
}

const freshState = (): ChatAutoFollowState => ({ shouldAutoScroll: true, userBrokeFromAutoScroll: false });

describe('chat auto-follow while a response is in flight (Thinking and streaming)', () => {
  let el: FakeScroller;
  let state: ChatAutoFollowState;
  let detach: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    el = new FakeScroller();
    el.scrollTop = el.bottom;
    state = freshState();
  });
  afterEach(() => {
    detach?.();
    vi.useRealTimers();
  });

  it('follows the bottom while nobody touches the list', () => {
    detach = attachChatAutoFollow(el, state, { active: true });
    el.scrollHeight += 300;
    vi.advanceTimersByTime(AUTO_FOLLOW_INTERVAL_MS + 1);
    expect(el.scrollTop).toBe(el.bottom);
  });

  it('a touch drag up wins over auto-follow and is not pulled back', () => {
    detach = attachChatAutoFollow(el, state, { active: true });
    el.dispatchEvent(new Event('touchstart'));
    el.drag(150);
    vi.advanceTimersByTime(AUTO_FOLLOW_INTERVAL_MS * 3);
    expect(el.scrollTop).toBe(el.bottom - 150);
    el.drag(150);
    el.dispatchEvent(new Event('touchend'));
    vi.advanceTimersByTime(AUTO_FOLLOW_INTERVAL_MS * 5);
    expect(el.scrollTop).toBe(el.bottom - 300);
    expect(state.userBrokeFromAutoScroll).toBe(true);
  });

  it('never scrolls programmatically while a finger is on the list', () => {
    detach = attachChatAutoFollow(el, state, { active: true });
    el.scrollHeight += 200;
    el.dispatchEvent(new Event('touchstart'));
    vi.advanceTimersByTime(AUTO_FOLLOW_INTERVAL_MS * 3);
    expect(el.programmaticScrolls).toBe(0);
    el.dispatchEvent(new Event('touchend'));
    vi.advanceTimersByTime(AUTO_FOLLOW_INTERVAL_MS + 1);
    expect(el.scrollTop).toBe(el.bottom);
  });

  it('resumes following once the user scrolls back to the bottom', () => {
    detach = attachChatAutoFollow(el, state, { active: true });
    el.dispatchEvent(new Event('touchstart'));
    el.drag(200);
    el.dispatchEvent(new Event('touchend'));
    el.dispatchEvent(new Event('touchstart'));
    el.drag(-200);
    el.dispatchEvent(new Event('touchend'));
    el.scrollHeight += 300;
    vi.advanceTimersByTime(AUTO_FOLLOW_INTERVAL_MS + 1);
    expect(el.scrollTop).toBe(el.bottom);
  });

  it('keeps the wheel break-free and keyboard scroll-up break-free', () => {
    detach = attachChatAutoFollow(el, state, { active: true });
    el.wheel(-400);
    vi.advanceTimersByTime(AUTO_FOLLOW_INTERVAL_MS * 3);
    expect(el.scrollTop).toBe(el.bottom - 400);

    detach();
    el.scrollTop = el.bottom;
    state = freshState();
    detach = attachChatAutoFollow(el, state, { active: true });
    el.dispatchEvent(Object.assign(new Event('keydown'), { key: 'PageUp' }));
    el.scrollTop -= 500;
    vi.advanceTimersByTime(AUTO_FOLLOW_INTERVAL_MS * 3);
    expect(el.scrollTop).toBe(el.bottom - 500);
  });

  it('does nothing when no response is in flight', () => {
    detach = attachChatAutoFollow(el, state, { active: false });
    el.scrollHeight += 300;
    vi.advanceTimersByTime(AUTO_FOLLOW_INTERVAL_MS * 3);
    expect(el.programmaticScrolls).toBe(0);
  });

  it('reads the state lazily, so a new chat that swaps the state object is followed again', () => {
    const ref = { current: state };
    detach = attachChatAutoFollow(el, () => ref.current, { active: true });
    el.dispatchEvent(new Event('touchstart'));
    el.drag(300);
    el.dispatchEvent(new Event('touchend'));
    ref.current = freshState();
    el.scrollHeight += 100;
    vi.advanceTimersByTime(AUTO_FOLLOW_INTERVAL_MS + 1);
    expect(el.scrollTop).toBe(el.bottom);
  });
});

describe('end of a response', () => {
  it('resets following and reports whether the user was still following', () => {
    const broke: ChatAutoFollowState = { shouldAutoScroll: false, userBrokeFromAutoScroll: true };
    expect(finishAutoFollow(broke)).toBe(false);
    expect(broke).toEqual({ shouldAutoScroll: true, userBrokeFromAutoScroll: false });
    expect(finishAutoFollow(freshState())).toBe(true);
  });
});
