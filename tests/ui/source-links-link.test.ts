import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const lang = vi.hoisted(() => ({ current: 'en' }));
vi.mock('@/components/providers/language-provider', () => ({
  useLanguage: () => ({ language: lang.current, setLanguage: () => {}, t: (key: string) => key }),
}));

const { SourceFileLink } = await import('@/components/ui/source-file-link');
type Props = import('@/components/ui/source-file-link').SourceFileLinkProps;

const ID = '3f2b8c1a-9d4e-4a7b-8c6d-1e2f3a4b5c6d';
const TITLE = 'Doc alpha.pdf';

const render = (props: Partial<Props> = {}) =>
  renderToStaticMarkup(
    createElement(SourceFileLink, { documentId: ID, page: 12, kind: 'pdf', title: TITLE, variant: 'row', ...props } as Props) as ReactNode as never,
  );

function attr(html: string, name: string): string | null {
  const match = new RegExp(`<a[^>]*\\s${name}="([^"]*)"`).exec(html);
  return match ? match[1] : null;
}

function visibleText(html: string): string {
  return html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '');
}

function findAnchor(node: ReactNode): ReactElement<Record<string, unknown>> | null {
  if (!isValidElement(node)) return null;
  const element = node as ReactElement<Record<string, unknown>>;
  if (element.type === 'a') return element;
  return null;
}

beforeEach(() => {
  lang.current = 'en';
});

describe('SourceFileLink row variant', () => {
  test('pdf with a page: one anchor to the page, new tab, open text, labelled, icon hidden', () => {
    const html = render();
    expect(html.match(/<a\s/g)).toHaveLength(1);
    expect(attr(html, 'href')).toBe(`/api/documents/${ID}/original?page=12`);
    expect(attr(html, 'target')).toBe('_blank');
    expect(attr(html, 'rel')).toBe('noopener noreferrer');
    expect(visibleText(html)).toBe('Open at page 12');
    expect(attr(html, 'aria-label')).toBe('Open at page 12 – Doc alpha.pdf (opens in a new tab)');
    expect(attr(html, 'title')).toBe('Open at page 12 – Doc alpha.pdf (opens in a new tab)');
    expect(html.match(/<svg/g)).toHaveLength(1);
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html).toContain('lucide-external-link');
  });

  test('pdf without a page: href without a query, open file text', () => {
    const html = render({ page: null });
    expect(attr(html, 'href')).toBe(`/api/documents/${ID}/original`);
    expect(visibleText(html)).toBe('Open file');
    expect(attr(html, 'aria-label')).toBe('Open file – Doc alpha.pdf (opens in a new tab)');
  });

  test('other file with a page: no page in the href, download text and label, download icon', () => {
    const html = render({ kind: 'file' });
    expect(attr(html, 'href')).toBe(`/api/documents/${ID}/original`);
    expect(visibleText(html)).toBe('Download file');
    expect(attr(html, 'aria-label')).toBe('Download file – Doc alpha.pdf');
    expect(html).toContain('lucide-download');
    expect(visibleText(html)).not.toContain('12');
    expect(attr(html, 'aria-label')).not.toContain('12');
  });

  test('zh and it give the contract strings; an unknown language gives en', () => {
    lang.current = 'zh';
    let html = render();
    expect(visibleText(html)).toBe('打开第 12 页');
    expect(attr(html, 'aria-label')).toBe('打开第 12 页 – Doc alpha.pdf（在新标签页打开）');
    expect(visibleText(render({ page: null }))).toBe('打开文件');
    expect(visibleText(render({ kind: 'file' }))).toBe('下载文件');
    lang.current = 'it';
    html = render();
    expect(visibleText(html)).toBe('Apri a pagina 12');
    expect(attr(html, 'aria-label')).toBe('Apri a pagina 12 – Doc alpha.pdf (si apre in una nuova scheda)');
    expect(visibleText(render({ kind: 'file' }))).toBe('Scarica il file');
    lang.current = 'ja';
    expect(visibleText(render())).toBe('Open at page 12');
  });

  test('a markup title is escaped inside the attribute and never becomes an element', () => {
    const html = render({ title: '<img src=x onerror=alert(1)>' });
    expect(html).not.toContain('<img');
    expect(attr(html, 'aria-label')).toBe('Open at page 12 – &lt;img src=x onerror=alert(1)&gt; (opens in a new tab)');
    expect(visibleText(html)).toBe('Open at page 12');
  });

  test('an empty title gives the visible string as the accessible name', () => {
    expect(attr(render({ title: '' }), 'aria-label')).toBe('Open at page 12');
    expect(attr(render({ title: '', page: null }), 'aria-label')).toBe('Open file');
    expect(attr(render({ title: '', kind: 'file' }), 'aria-label')).toBe('Download file');
  });

  test('row classes carry the contract tokens: accent ink, underline, focus ring, hit area, reduced motion', () => {
    const cls = attr(render(), 'class') ?? '';
    for (const token of [
      'inline-flex', 'items-center', 'gap-2', 'py-1', 'text-sm', 'font-medium', 'text-chat-accent-ink', 'underline',
      'decoration-1', 'underline-offset-2', 'hover:decoration-2', 'rounded-sm', 'relative', 'after:absolute', 'after:-inset-2',
      'touch-manipulation', 'focus-visible:outline-none', 'focus-visible:ring-2', 'focus-visible:ring-chat-accent-ink',
      'motion-reduce:transition-none',
    ]) {
      expect(cls.split(/\s+/)).toContain(token);
    }
  });
});

describe('SourceFileLink row label in name (WCAG 2.5.3)', () => {
  test('in en, zh and it the accessible name of every row starts with its visible text', () => {
    for (const language of ['en', 'zh', 'it']) {
      lang.current = language;
      for (const props of [{}, { page: null }, { kind: 'file' as const }]) {
        const html = render(props);
        const label = attr(html, 'aria-label') ?? '';
        expect(label.startsWith(visibleText(html))).toBe(true);
        expect(label).toContain('Doc alpha.pdf');
        expect(attr(html, 'title')).toBe(label);
      }
    }
    lang.current = 'en';
  });
});

describe('SourceFileLink inline variant', () => {
  test('the anchor text is exactly its children, no icon, inline classes', () => {
    const html = render({ variant: 'inline', children: 'Annual-report.pdf' });
    expect(html).not.toContain('<svg');
    expect(html).toMatch(/^<a\s[^>]*>Annual-report\.pdf<\/a>$/);
    expect(attr(html, 'href')).toBe(`/api/documents/${ID}/original?page=12`);
    expect(attr(html, 'target')).toBe('_blank');
    expect(attr(html, 'rel')).toBe('noopener noreferrer');
    const cls = (attr(html, 'class') ?? '').split(/\s+/);
    for (const token of [
      'text-chat-accent-ink', 'underline', 'decoration-1', 'underline-offset-2', 'hover:decoration-2', 'rounded-sm',
      'focus-visible:outline-none', 'focus-visible:ring-2', 'focus-visible:ring-chat-accent-ink',
    ]) {
      expect(cls).toContain(token);
    }
    expect(cls).not.toContain('inline-flex');
    expect(cls).not.toContain('text-sm');
    expect(attr(html, 'translate')).toBe('no');
    expect(attr(render(), 'translate')).toBeNull();
  });
});

describe('SourceFileLink without a valid href', () => {
  test('a non-UUID id: row renders nothing, inline renders its children without an anchor', () => {
    expect(render({ documentId: 'doc-a' })).toBe('');
    const html = render({ documentId: 'doc-a', variant: 'inline', children: 'Annual-report.pdf' });
    expect(html).toBe('Annual-report.pdf');
  });
});

describe('SourceFileLink handlers and href hygiene', () => {
  test('the anchor carries the given onClick and onAuxClick, and none without the prop', () => {
    const onClick = vi.fn();
    const onAuxClick = vi.fn();
    const withHandlers = findAnchor(
      SourceFileLink({ documentId: ID, page: 12, kind: 'pdf', title: TITLE, variant: 'row', handlers: { onClick, onAuxClick } }),
    );
    expect(withHandlers).not.toBeNull();
    expect(withHandlers?.props.onClick).toBe(onClick);
    expect(withHandlers?.props.onAuxClick).toBe(onAuxClick);
    const without = findAnchor(SourceFileLink({ documentId: ID, page: 12, kind: 'pdf', title: TITLE, variant: 'row' }));
    expect(without).not.toBeNull();
    expect(without?.props.onClick).toBeUndefined();
    expect(without?.props.onAuxClick).toBeUndefined();
  });

  test('the markup never contains a token', () => {
    for (const props of [{}, { page: null }, { kind: 'file' as const }, { variant: 'inline' as const, children: 'x' }]) {
      expect(render(props)).not.toContain('token=');
    }
  });
});
