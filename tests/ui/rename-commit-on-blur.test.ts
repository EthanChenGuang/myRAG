import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { renameInputHandlers } from '@/lib/rename-commit';

const root = path.resolve(__dirname, '../..');

const key = (k: string, extra: Record<string, unknown> = {}) => ({ key: k, preventDefault: vi.fn(), nativeEvent: {}, ...extra });
const blur = () => ({ preventDefault: vi.fn() });

function setup(value: string) {
  const settled = { current: false };
  const submit = vi.fn();
  const cancel = vi.fn();
  return { settled, submit, cancel, handlers: renameInputHandlers(settled, value, submit, cancel) };
}

// Verify 2026-12-08 (medical): clicking away from the rename field threw the typed name away.
describe('rename commits on blur; only Escape cancels', () => {
  it('blur with a name submits it once', () => {
    const { handlers, submit, cancel } = setup('Quarterly widget notes');
    handlers.onBlur(blur() as never);
    handlers.onBlur(blur() as never);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(cancel).not.toHaveBeenCalled();
  });

  it('Escape cancels and the blur that follows does not submit', () => {
    const { handlers, submit, cancel } = setup('Quarterly widget notes');
    handlers.onKeyDown(key('Escape') as never);
    handlers.onBlur(blur() as never);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(submit).not.toHaveBeenCalled();
  });

  it('Enter submits and the blur that follows does not submit again', () => {
    const { handlers, submit } = setup('Quarterly widget notes');
    handlers.onKeyDown(key('Enter') as never);
    handlers.onBlur(blur() as never);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('blur with an empty name cancels instead of leaving the field open', () => {
    const { handlers, submit, cancel } = setup('   ');
    handlers.onBlur(blur() as never);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(submit).not.toHaveBeenCalled();
  });

  it('the Enter that confirms an IME candidate does nothing', () => {
    const { handlers, submit, cancel } = setup('名称');
    handlers.onKeyDown(key('Enter', { nativeEvent: { isComposing: true } }) as never);
    expect(submit).not.toHaveBeenCalled();
    expect(cancel).not.toHaveBeenCalled();
  });

  it('the chat and folder rename fields both use the handlers with onBlur', () => {
    const sidebar = readFileSync(path.join(root, 'src/components/ui/sidebar.tsx'), 'utf8');
    expect(sidebar.match(/renameInputHandlers\(/g)?.length).toBe(2);
    expect(sidebar.match(/onBlur=\{rename\.onBlur\}/g)?.length).toBe(2);
  });
});
