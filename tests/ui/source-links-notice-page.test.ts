import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { sourceLinkStrings } from '@/translations/source-links';

/** Phase 5.5 (05.5-10, D-05, D-23, UI-SPEC 5.5): the page a refused source link lands on names nothing. */
const lang = vi.hoisted(() => ({ value: 'en' }));

vi.mock('@/components/providers/language-provider', () => ({
  useLanguage: () => ({ language: lang.value, setLanguage: () => {}, t: (key: string) => key }),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children?: ReactNode } & Record<string, unknown>) =>
    createElement('a', { href, ...rest }, children),
}));

async function renderNotice(language: string): Promise<string> {
  lang.value = language;
  const { SourceUnavailableNotice } = await import('@/components/ui/source-unavailable-notice');
  return renderToStaticMarkup(createElement(SourceUnavailableNotice));
}

function decode(html: string): string {
  return html.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
}

describe('SourceUnavailableNotice', () => {
  test('one h1 with the title, one paragraph with body and kept sentence, a last line with the close sentence and the home link', async () => {
    const html = decode(await renderNotice('en'));
    const s = sourceLinkStrings('en');
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toMatch(new RegExp(`<h1[^>]*>${s.unavailableTitle}</h1>`));
    const paragraphs = html.match(/<p\b[^>]*>[\s\S]*?<\/p>/g) ?? [];
    expect(paragraphs[0]).toContain(s.unavailableBody);
    expect(paragraphs[0]).toContain(s.unavailableKept);
    const last = paragraphs[paragraphs.length - 1];
    expect(last).toContain(s.unavailableClose);
    expect(last).toMatch(new RegExp(`<a[^>]*href="/"[^>]*>${s.unavailableHome}</a>`));
    expect(html.match(/<a\b/g)).toHaveLength(1);
  });

  test.each(['en', 'zh', 'it'])('%s renders its own strings', async (language) => {
    const html = decode(await renderNotice(language));
    const s = sourceLinkStrings(language);
    for (const text of [s.unavailableTitle, s.unavailableBody, s.unavailableKept, s.unavailableClose, s.unavailableHome]) {
      expect(html).toContain(text);
    }
  });

  test('another language renders en', async () => {
    const html = decode(await renderNotice('xx'));
    expect(html).toContain(sourceLinkStrings('en').unavailableTitle);
  });

  test('the icon is aria-hidden and the link is the only interactive element', async () => {
    const html = await renderNotice('en');
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html).not.toMatch(/<(button|input|select|textarea|form)\b/);
    expect(html.match(/<a\b/g)).toHaveLength(1);
  });

  test('the surface carries the UI-SPEC 5.5 classes', async () => {
    const html = await renderNotice('en');
    for (const cls of ['max-w-md', 'px-4', 'py-6', 'text-center']) expect(html).toMatch(new RegExp(`class="[^"]*\\b${cls}\\b`));
  });
});

describe('/source-unavailable page', () => {
  test('search parameters with an id, a filename and a reason never reach the markup', async () => {
    lang.value = 'en';
    const mod = await import('@/app/source-unavailable/page');
    const Page = mod.default as unknown as (_props: Record<string, unknown>) => ReactNode;
    const hostile = {
      id: '11111111-1111-4111-8111-111111111111',
      filename: 'Doc secret-zeta.pdf',
      reason: 'access_denied_marker',
    };
    const html = decode(
      renderToStaticMarkup(createElement(() => Page({ searchParams: Promise.resolve(hostile), params: Promise.resolve({}) }))),
    );
    expect(html).toContain(sourceLinkStrings('en').unavailableTitle);
    for (const value of Object.values(hostile)) expect(html).not.toContain(value);
  });

  test('metadata: title Source unavailable, robots noindex and nofollow', async () => {
    const { metadata } = await import('@/app/source-unavailable/page');
    expect(metadata.title).toBe('Source unavailable');
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
  });

  test('the markup holds no script, no form and the modules no fetch call', async () => {
    const { readFileSync } = await import('node:fs');
    const html = await renderNotice('en');
    expect(html).not.toMatch(/<script\b|<form\b/);
    for (const file of ['src/components/ui/source-unavailable-notice.tsx', 'src/app/source-unavailable/page.tsx']) {
      const src = readFileSync(file, 'utf8');
      expect(src).not.toMatch(/\bfetch\s*\(|searchParams|cookies\s*\(|headers\s*\(/);
    }
  });
});
