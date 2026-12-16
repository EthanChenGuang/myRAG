import { Fragment, createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// The Radix Content is replaced by a stub that records the handlers DialogContent hands to it,
// so the test reads exactly what Radix would receive (no DOM environment is installed).
const captured = vi.hoisted(() => ({ contentProps: null as Record<string, unknown> | null }));

vi.mock('@radix-ui/react-dialog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@radix-ui/react-dialog')>();
  const Portal = ({ children }: { children?: ReactNode }) => createElement(Fragment, null, children);
  const Content = (props: Record<string, unknown>) => {
    captured.contentProps = props;
    return null;
  };
  return { ...actual, Portal, Content };
});

import { DialogContent, handleDialogEscapeKeyDown } from '@/components/ui/dialog';

type EscapeHandler = NonNullable<Parameters<typeof handleDialogEscapeKeyDown>[2]>;

function escapeEvent(): KeyboardEvent {
  const event = {
    key: 'Escape',
    defaultPrevented: false,
    preventDefault() {
      event.defaultPrevented = true;
    },
  };
  return event as unknown as KeyboardEvent;
}

// Escape branch of @radix-ui/react-dismissable-layer: it calls onEscapeKeyDown, then dismisses
// (onOpenChange(false)) unless the handler called preventDefault.
function pressEscape(handler: EscapeHandler | undefined): { dismissed: boolean } {
  const event = escapeEvent();
  handler?.(event);
  return { dismissed: !event.defaultPrevented };
}

function escapeHandlerFor(props: Record<string, unknown> = {}): EscapeHandler | undefined {
  renderToStaticMarkup(createElement(DialogContent, props, 'Share chat'));
  expect(captured.contentProps).not.toBeNull();
  return captured.contentProps?.onEscapeKeyDown as EscapeHandler | undefined;
}

describe('DialogContent Escape (debug verify-medical-dialog-escape)', () => {
  beforeEach(() => {
    captured.contentProps = null;
  });

  it('closes on Escape when the caller passes no onEscapeKeyDown (Share chat dialog)', () => {
    expect(pressEscape(escapeHandlerFor()).dismissed).toBe(true);
  });

  it("keeps the dialog open when the caller's onEscapeKeyDown prevents the event", () => {
    const onEscapeKeyDown = vi.fn((event: KeyboardEvent) => event.preventDefault());
    expect(pressEscape(escapeHandlerFor({ onEscapeKeyDown })).dismissed).toBe(false);
    expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
  });

  it("closes when the caller's onEscapeKeyDown does not prevent the event", () => {
    const onEscapeKeyDown = vi.fn();
    expect(pressEscape(escapeHandlerFor({ onEscapeKeyDown })).dismissed).toBe(true);
    expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
  });
});

describe('handleDialogEscapeKeyDown', () => {
  it('blocks Escape while a nested portal (select) is open, without calling the caller', () => {
    const onEscapeKeyDown = vi.fn();
    expect(pressEscape((event) => handleDialogEscapeKeyDown(event, true, onEscapeKeyDown)).dismissed).toBe(false);
    expect(onEscapeKeyDown).not.toHaveBeenCalled();
  });

  it('lets Escape through when no portal is open', () => {
    expect(pressEscape((event) => handleDialogEscapeKeyDown(event, false)).dismissed).toBe(true);
  });

  it('passes the event to the caller, whose preventDefault keeps the dialog open', () => {
    const onEscapeKeyDown = vi.fn((event: KeyboardEvent) => event.preventDefault());
    expect(pressEscape((event) => handleDialogEscapeKeyDown(event, false, onEscapeKeyDown)).dismissed).toBe(false);
    expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
  });
});
