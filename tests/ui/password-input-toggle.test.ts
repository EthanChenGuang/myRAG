import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createElement, isValidElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PASSWORD_TOGGLE_LABELS,
  PasswordInput,
  PasswordInputView,
  passwordToggleView,
} from '@/components/ui/password-input';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

type AnyProps = Record<string, unknown> & { children?: unknown };

function renderView(visible: boolean, onToggleVisible = vi.fn()) {
  const render = (PasswordInputView as unknown as { render: (p: AnyProps, r: null) => ReactElement }).render;
  const tree = render({ id: 'pw', name: 'password', autoComplete: 'current-password', visible, onToggleVisible }, null);
  const children = (tree.props as AnyProps).children as ReactElement[];
  const input = children.find((c) => isValidElement(c) && c.type === 'input') as ReactElement<AnyProps>;
  const button = children.find((c) => isValidElement(c) && c.type === 'button') as ReactElement<AnyProps>;
  return { input, button, onToggleVisible };
}

describe('passwordToggleView', () => {
  it('hidden: password type, "Show password", not pressed', () => {
    expect(passwordToggleView(false)).toEqual({ inputType: 'password', label: 'Show password', pressed: false });
  });
  it('visible: text type, "Hide password", pressed', () => {
    expect(passwordToggleView(true)).toEqual({ inputType: 'text', label: 'Hide password', pressed: true });
  });
  it('uses caller labels', () => {
    expect(passwordToggleView(false, { show: 'S', hide: 'H' }).label).toBe('S');
    expect(passwordToggleView(true, { show: 'S', hide: 'H' }).label).toBe('H');
  });
});

describe('PasswordInputView', () => {
  it('flips the input type and the button label and aria-pressed', () => {
    const hidden = renderView(false);
    expect(hidden.input.props.type).toBe('password');
    expect(hidden.button.props['aria-label']).toBe(DEFAULT_PASSWORD_TOGGLE_LABELS.show);
    expect(hidden.button.props['aria-pressed']).toBe(false);

    const shown = renderView(true);
    expect(shown.input.props.type).toBe('text');
    expect(shown.button.props['aria-label']).toBe(DEFAULT_PASSWORD_TOGGLE_LABELS.hide);
    expect(shown.button.props['aria-pressed']).toBe(true);
  });

  it('keeps name, id and autocomplete and pads the input clear of the icon', () => {
    const { input, button } = renderView(false);
    expect(input.props.name).toBe('password');
    expect(input.props.id).toBe('pw');
    expect(input.props.autoComplete).toBe('current-password');
    expect(String(input.props.className)).toMatch(/\bpr-12\b/);
    expect(button.props['aria-controls']).toBe('pw');
    expect(String(button.props.className)).toMatch(/\bw-11\b/);
    expect(String(button.props.className)).toMatch(/focus-visible:ring-2/);
  });

  it('is a type="button" so it never submits, and a tap toggles without submitting', () => {
    const { button, onToggleVisible } = renderView(false);
    expect(button.props.type).toBe('button');
    const requestSubmit = vi.fn();
    const form = { requestSubmit, submit: requestSubmit };
    const pointerDown = { preventDefault: vi.fn() };
    (button.props.onPointerDown as (e: unknown) => void)(pointerDown);
    (button.props.onMouseDown as (e: unknown) => void)({ preventDefault: vi.fn() });
    (button.props.onClick as (e: unknown) => void)({ preventDefault: vi.fn(), currentTarget: { form } });
    expect(pointerDown.preventDefault).toHaveBeenCalled();
    expect(onToggleVisible).toHaveBeenCalledTimes(1);
    expect(requestSubmit).not.toHaveBeenCalled();
  });

  it('server markup: hidden by default, button type=button with label', () => {
    const html = renderToStaticMarkup(createElement(PasswordInput, { id: 'pw', name: 'password', autoComplete: 'new-password' }));
    expect(html).toMatch(/<input[^>]*type="password"/);
    expect(html).toMatch(/autoComplete="new-password"|autocomplete="new-password"/);
    expect(html).toMatch(/<button[^>]*type="button"[^>]*aria-label="Show password"[^>]*aria-pressed="false"/);
  });
});

describe('auth pages use the toggle', () => {
  it('sign-in keeps current-password on a PasswordInput', () => {
    const src = read('src/app/auth/page.tsx');
    expect(src).toMatch(/<PasswordInput\s+id="password"\s+name="password"\s+autoComplete="current-password"/);
    expect(src).not.toMatch(/type="password"/);
  });
  it('sign-up uses new-password on a PasswordInput', () => {
    const src = read('src/app/auth/signup/page.tsx');
    expect(src).toMatch(/<PasswordInput\s+id="password"\s+name="password"\s+autoComplete="new-password"/);
    expect(src).not.toMatch(/type="password"/);
  });
});
