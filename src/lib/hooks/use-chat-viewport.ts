'use client';

import { useEffect, type RefObject } from 'react';

/** A visual-viewport gap smaller than this is browser chrome (toolbar collapse), not an on-screen keyboard. */
export const KEYBOARD_MIN_INSET_PX = 80;

/**
 * iOS browsers other than Safari (Edge, Firefox) dock a compact address bar above the keyboard and can report a
 * visual viewport that still includes it (owner screenshots, Edge + tall keyboard: the dock landed up to ~75 pt
 * below the bar's top edge, depending on whether iOS had panned the page). No viewport API exposes the bar, so
 * while a text field is focused there the dock keeps this much extra clearance and the toolbar row (send button)
 * stays above the bar in every state; the cost is a gap above the bar in states where nothing was hidden.
 */
export const IOS_KEYBOARD_CHROME_PX = 88;
const IOS_DOCKED_BAR_BROWSER = /\b(EdgiOS|FxiOS)\//;

export function keyboardChromeClearance(userAgent: string, editableFocused: boolean): number {
  return editableFocused && IOS_DOCKED_BAR_BROWSER.test(userAgent) ? IOS_KEYBOARD_CHROME_PX : 0;
}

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

    apply();
    vv?.addEventListener('resize', schedule);
    vv?.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    document.addEventListener('focusin', schedule);
    document.addEventListener('focusout', schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      vv?.removeEventListener('resize', schedule);
      vv?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      document.removeEventListener('focusin', schedule);
      document.removeEventListener('focusout', schedule);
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
