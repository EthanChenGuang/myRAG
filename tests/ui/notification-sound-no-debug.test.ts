import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

/** verify-legal (2026-12-07): the always-mounted listener must not put debug text on customer pages. */
describe('NotificationSoundListener', () => {
  test('renders no debug text on a page', async () => {
    const { NotificationSoundListener } = await import('@/components/ui/notification-sound');
    const html = renderToStaticMarkup(createElement(NotificationSoundListener));
    expect(html).not.toMatch(/NotificationSound|Debug Info/);
  });
});
