import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { NotificationSoundListener } from '@/components/ui/notification-sound';

const source = readFileSync(path.resolve(__dirname, '../../src/components/ui/notification-sound.tsx'), 'utf8');

describe('notification sound listener renders no debug UI', () => {
  it('renders nothing in its ready state (no invisible box over the page, nothing read by screen readers)', () => {
    expect(renderToStaticMarkup(createElement(NotificationSoundListener))).toBe('');
  });

  it('the activation prompt carries no debug details', () => {
    expect(source).not.toMatch(/NotificationSound: Ready/);
    expect(source).not.toMatch(/Debug Info/);
  });
});
