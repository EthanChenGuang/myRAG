'use client';

import { useEffect, type RefObject } from 'react';

/** A visual-viewport gap smaller than this is browser chrome (toolbar collapse), not an on-screen keyboard. */
export const KEYBOARD_MIN_INSET_PX = 80;

/**
 * iOS browsers other than Safari dock their own bar over the page above the keyboard, and the visual viewport still
 * includes it (no viewport API exposes the bar). Edge shows a compact URL strip: owner screenshots (2026-12-04, Edge +
 * Wispr Flow) put the reported viewport bottom 10-31px below the strip's top edge, so Edge gets 40px, which clears
 * the worst measured case with ~9px to spare instead of the earlier fixed 88px that left a 65-86px gap. Firefox docks
 * its full-height address bar (~56px), so it keeps more. Safari and Chrome for iOS report the keyboard exactly: 0.
 */
export const IOS_EDGE_STRIP_CLEARANCE_PX = 40;
export const IOS_FIREFOX_BAR_CLEARANCE_PX = 64;

export function keyboardChromeClearance(userAgent: string, editableFocused: boolean): number {
  if (!editableFocused) return 0;
  if (/\bEdgiOS\//.test(userAgent)) return IOS_EDGE_STRIP_CLEARANCE_PX;
  if (/\bFxiOS\//.test(userAgent)) return IOS_FIREFOX_BAR_CLEARANCE_PX;
  return 0;
}

/** Third-party keyboards and docked browser bars can settle after the last viewport event; re-measure then. */
const SETTLE_REMEASURE_MS = [150, 450] as const;

function isEditable(el: Element | null): boolean {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) return !['button', 'checkbox', 'radio', 'submit', 'reset', 'file', 'range', 'color'].includes(el.type);
  return (el as HTMLElement).isContentEditable === true;
}

export interface ViewportSample {
  innerHeight: number;
  visualHeight: number;
  visualOffsetTop: number;
}

/**
 * Height of the strip between the bottom of the visual viewport and the bottom of the layout viewport.
 * iOS keeps the layout viewport when the keyboard opens and only shrinks the visual one, so this is the
 * keyboard height there. With `interactive-widget=resizes-content` (Chrome on Android) both shrink together
 * and the result is 0: the fixed dock already sits on the keyboard.
 */
export function computeKeyboardInset({ innerHeight, visualHeight, visualOffsetTop }: ViewportSample): number {
  const gap = Math.round(innerHeight - visualHeight - visualOffsetTop);
  return gap >= KEYBOARD_MIN_INSET_PX ? gap : 0;
}

export interface KeyboardSample extends ViewportSample {
  baselineHeight: number;
  editableFocused: boolean;
}

export interface KeyboardState {
  open: boolean;
  inset: number;
}

export function resolveKeyboardState(sample: KeyboardSample): KeyboardState {
  const inset = computeKeyboardInset(sample);
  return { open: inset > 0, inset };
}

/**
 * Keeps `--chat-kb-inset`, `--chat-vv-top` and `data-chat-keyboard` on <html> in step with the on-screen keyboard, and
 * `--chat-dock-h` with the composer dock's height, so the dock rides on the keyboard and the message list
 * always clears the dock.
 */
export function useChatViewport(dockRef: RefObject<HTMLElement | null>, dockKey?: unknown): void {
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    let frame = 0;
    let settleTimers: number[] = [];

    const apply = () => {
      frame = 0;
      const inset = vv
        ? computeKeyboardInset({ innerHeight: window.innerHeight, visualHeight: vv.height, visualOffsetTop: vv.offsetTop })
        : 0;
      root.style.setProperty('--chat-kb-inset', `${inset}px`);
      root.style.setProperty('--chat-vv-top', `${inset > 0 && vv ? Math.max(0, Math.round(vv.offsetTop)) : 0}px`);
      root.dataset.chatKeyboard = inset > 0 ? 'open' : 'closed';
      root.style.setProperty('--chat-kb-chrome', `${keyboardChromeClearance(navigator.userAgent, isEditable(document.activeElement))}px`);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(apply);
    };
    const settle = () => {
      schedule();
      settleTimers.forEach((t) => window.clearTimeout(t));
      settleTimers = SETTLE_REMEASURE_MS.map((ms) => window.setTimeout(schedule, ms));
    };

    apply();
    vv?.addEventListener('resize', settle);
    vv?.addEventListener('scroll', schedule);
    window.addEventListener('resize', settle);
    document.addEventListener('focusin', settle);
    document.addEventListener('focusout', settle);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      settleTimers.forEach((t) => window.clearTimeout(t));
      vv?.removeEventListener('resize', settle);
      vv?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', settle);
      document.removeEventListener('focusin', settle);
      document.removeEventListener('focusout', settle);
      root.style.removeProperty('--chat-kb-inset');
      root.style.removeProperty('--chat-kb-chrome');
      root.style.removeProperty('--chat-vv-top');
      delete root.dataset.chatKeyboard;
    };
  }, []);

  useEffect(() => {
    const dock = dockRef.current;
    if (!dock || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.borderBoxSize?.[0];
      const height = box ? box.blockSize : dock.getBoundingClientRect().height;
      root.style.setProperty('--chat-dock-h', `${Math.round(height)}px`);
    });
    observer.observe(dock);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--chat-dock-h');
    };
  }, [dockRef, dockKey]);
}
