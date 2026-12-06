import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

describe('model list semantics', () => {
  const selector = read('src/components/ui/model-selector.tsx');
  const option = selector.slice(selector.indexOf('{availableModels.map((option) => ('), selector.indexOf('onMouseEnter={(e) => e.currentTarget.style.backgroundColor = hoverColor}'));

  it('each model is a menuitemradio with its checked state, inside the pill role=menu', () => {
    expect(option).toMatch(/role="menuitemradio"/);
    expect(option).toMatch(/aria-checked=\{selectedModel\?\.id === option\.id\}/);
  });

  it('keeps focus on the composer (no Radix item that focuses on hover)', () => {
    expect(option).not.toMatch(/DropdownMenu(Radio)?Item/);
  });
});

describe('incognito toggle state', () => {
  it('exposes on/off with aria-pressed', () => {
    const header = read('src/components/ui/header.tsx');
    const button = header.slice(header.indexOf("<PortalTooltip content={t('useIncognitoChat')}>"), header.indexOf("<span className=\"sr-only\">{t('useIncognitoChat')}</span>"));
    expect(button).toMatch(/aria-pressed=\{isGhostMode\}/);
  });
});

describe('long input diagnostics', () => {
  const input = read('src/components/ui/chat-input.tsx');

  it('does not log an error with a stack on every keystroke past 10,000 characters', () => {
    const diag = input.slice(input.indexOf('// Diagnostic: Monitor input prop for suspicious content'), input.indexOf('const [isMountAutofocused'));
    expect(diag).not.toMatch(/stack: new Error\(\)\.stack/);
    expect(diag).toMatch(/longInputLoggedRef/);
    const handler = input.slice(input.indexOf('const optimizedHandleInputChange'), input.indexOf('// Check if input is long for UI layout purposes'));
    expect(handler).not.toMatch(/console\.error\('\[ChatInput\] Attempted to set extremely long input value:'/);
  });
});
