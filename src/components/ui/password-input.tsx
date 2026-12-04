'use client';

import { forwardRef, useState, type FocusEvent, type InputHTMLAttributes, type PointerEvent, type MouseEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PasswordToggleLabels {
  show: string;
  hide: string;
}

export const DEFAULT_PASSWORD_TOGGLE_LABELS: PasswordToggleLabels = {
  show: 'Show password',
  hide: 'Hide password',
};

export function passwordToggleView(visible: boolean, labels: PasswordToggleLabels = DEFAULT_PASSWORD_TOGGLE_LABELS) {
  return {
    inputType: visible ? 'text' : 'password',
    label: visible ? labels.hide : labels.show,
    pressed: visible,
  } as const;
}

type BaseInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

export interface PasswordInputViewProps extends BaseInputProps {
  visible: boolean;
  onToggleVisible: () => void;
  labels?: PasswordToggleLabels;
  toggleClassName?: string;
}

// Keeps the caret in the input on tap, so the iOS keyboard stays open.
const keepInputFocus = (e: PointerEvent<HTMLButtonElement> | MouseEvent<HTMLButtonElement>) => {
  e.preventDefault();
};

type SelectableInput = Pick<HTMLInputElement, 'value' | 'selectionStart' | 'selectionEnd' | 'setSelectionRange'>;

// A masked value has no visible position to click on, and Edge restores the caret to 0 on return,
// so a collapsed caret is moved to the end once the browser has placed it.
const moveCaretToEndOnFocus = (el: SelectableInput) => {
  setTimeout(() => {
    if (el.selectionStart !== el.selectionEnd) return;
    const end = el.value.length;
    if (el.selectionStart !== end) el.setSelectionRange(end, end);
  }, 0);
};

export const PasswordInputView = forwardRef<HTMLInputElement, PasswordInputViewProps>(function PasswordInputView(
  { visible, onToggleVisible, labels, toggleClassName, className, onFocus, ...inputProps },
  ref,
) {
  const view = passwordToggleView(visible, labels);
  const Icon = visible ? EyeOff : Eye;
  const handleFocus = (e: FocusEvent<HTMLInputElement>) => {
    onFocus?.(e);
    moveCaretToEndOnFocus(e.currentTarget);
  };
  // Some engines reset the selection when the input type changes; put it back after the re-render.
  const handleToggle = (e: MouseEvent<HTMLButtonElement>) => {
    const input = e.currentTarget.parentElement?.querySelector('input') ?? null;
    const start = input?.selectionStart ?? null;
    const end = input?.selectionEnd ?? null;
    onToggleVisible();
    if (!input || start === null || end === null) return;
    requestAnimationFrame(() => {
      if (document.activeElement === input) input.setSelectionRange(start, end);
    });
  };
  return (
    <div className="relative">
      <input
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        {...inputProps}
        ref={ref}
        type={view.inputType}
        onFocus={handleFocus}
        className={cn(className, '!pr-12 [&::-ms-reveal]:hidden [&::-ms-clear]:hidden')}
      />
      <button
        type="button"
        aria-label={view.label}
        aria-pressed={view.pressed}
        aria-controls={inputProps.id}
        title={view.label}
        onPointerDown={keepInputFocus}
        onMouseDown={keepInputFocus}
        onClick={handleToggle}
        className={cn(
          // !absolute: globals.css sets button:not([disabled]) { position: relative } outside the Tailwind layers.
          '!absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-[inherit]',
          'touch-manipulation transition-colors [-webkit-tap-highlight-color:transparent]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500',
          toggleClassName,
        )}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
});

export interface PasswordInputProps extends BaseInputProps {
  labels?: PasswordToggleLabels;
  toggleClassName?: string;
}

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(function PasswordInput(props, ref) {
  const [visible, setVisible] = useState(false);
  return <PasswordInputView {...props} ref={ref} visible={visible} onToggleVisible={() => setVisible((v) => !v)} />;
});
