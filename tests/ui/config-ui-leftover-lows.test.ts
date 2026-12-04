import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { FakeDocument, FakeElement } from './helpers/html-fake-dom';

const require = createRequire(import.meta.url);
const repoRoot = path.resolve(import.meta.dirname, '../..');
const panels = path.join(repoRoot, 'scripts/config-ui/rag-panels');
const indexHtml = fs.readFileSync(path.join(repoRoot, 'scripts/config-ui/index.html'), 'utf8');
type Locale = 'en' | 'zh' | 'it';
const LOCALES: Locale[] = ['en', 'zh', 'it'];

function section(id: string): string {
  const start = indexHtml.indexOf(`<section id="${id}"`);
  const end = indexHtml.indexOf('</section>', start);
  expect(start, id).toBeGreaterThan(-1);
  return indexHtml.slice(start, end);
}

describe('UI-REVIEW LOW leftovers (quick-batch-leftovers)', () => {
  it('injection-defense: a failed load shows a fixed sentence with a next step, the code only as <code>', async () => {
    const mod = require(path.join(panels, 'injection-defense.js')) as {
      loadInjectionDefenseSummary: (c: FakeElement, o: Record<string, unknown>) => Promise<void>;
      PROMPT_GUARD_LANGUAGE_NOTE: string;
      INJECTION_DEFENSE_LABELS: Record<Locale, Record<string, string>>;
    };
    const doc = new FakeDocument();
    const container = new FakeElement('div');
    const fetcher = async () => ({ ok: false, status: 500, json: async () => ({ error: 'Detector configuration is invalid', code: 'injection_detectors_invalid' }) });
    await mod.loadInjectionDefenseSummary(container, { fetcher, doc });
    expect(container.textContent).toContain('The detector summary could not be loaded. Check that the Config UI server is running, then reload the page.');
    expect(container.textContent).not.toContain('Detector configuration is invalid');
    const code = container.querySelector('code');
    expect(code?.textContent).toBe('injection_detectors_invalid');
    expect(code?.getAttribute('translate')).toBe('no');
    for (const locale of LOCALES) expect(mod.INJECTION_DEFENSE_LABELS[locale]['error.load'], locale).toBeTruthy();
    expect(mod.PROMPT_GUARD_LANGUAGE_NOTE.endsWith('.')).toBe(true);
  });

  it('injection-defense: the summary container is not a live region (only the status line announces)', () => {
    const tag = indexHtml.match(/<div id="injection-defense-summary"[^>]*>/)![0];
    expect(tag).not.toContain('aria-live');
  });

  it('source sync: a failed Dismiss says the run was not dismissed, in en, zh and it', () => {
    const mod = require(path.join(panels, 'source-sync.js')) as {
      mapSourceSyncError: (r: unknown, l: Locale, c?: string) => { key: string; message: string; code?: string };
    };
    for (const locale of LOCALES) {
      const mapped = mod.mapSourceSyncError({ ok: false, status: 500, body: { error: 'internal_error' } }, locale, 'dismiss');
      expect(mapped.key).toBe('dismiss.failed');
      expect(mapped.message).not.toBe('dismiss.failed');
      expect(mapped.code).toBeUndefined();
    }
  });

  it('refusal: a set reranker without a known score type reads "Unknown", never "No reranker"', () => {
    const mod = require(path.join(panels, 'refusal-calibration.js')) as {
      REFUSAL_LABELS: Record<Locale, Record<string, string>>;
      refusalSummary: (s: unknown, l: Locale, p: unknown) => { items: Array<{ key: string; value: string }> };
    };
    for (const locale of LOCALES) {
      const summary = mod.refusalSummary({ pipeline: 'v2', reranker: { provider: 'cohere' } }, locale, null);
      const scores = summary.items.find((i) => i.key === 'summary.scores')!;
      expect(scores.value).toBe(mod.REFUSAL_LABELS[locale]['scores.unknown']);
      const none = mod.refusalSummary({ pipeline: 'v2', reranker: { provider: 'none' } }, locale, null);
      expect(none.items.find((i) => i.key === 'summary.scores')!.value).toBe(mod.REFUSAL_LABELS[locale]['scores.none']);
    }
  });

  it('refusal: model ids break only when needed', () => {
    const source = fs.readFileSync(path.join(panels, 'refusal-calibration.js'), 'utf8');
    expect(source).not.toMatch(/'font-mono text-xs break-all', text: row\.model/);
  });

  it('query layer: Fitted is a <time> formatted with Intl, and the calibration table scrolls in its own wrapper', () => {
    const mod = require(path.join(panels, 'query-layer.js')) as { renderQueryLayerStatus: (c: FakeElement, s: unknown, d: FakeDocument) => void };
    const doc = new FakeDocument();
    const container = doc.createElement('div');
    mod.renderQueryLayerStatus(
      container,
      {
        framework: 'llamaindex',
        langchain_installed: false,
        warnings: [],
        calibration: { calibrated: true, profiles: [{ embedding_profile_id: 'profile-a', max_distance: 0.05, source: 'calibrated', fitted_at: '2026-11-20T10:00:00Z' }] },
      },
      doc,
    );
    const time = container.querySelector('time');
    expect(time?.getAttribute('datetime')).toBe('2026-11-20T10:00:00Z');
    expect(time?.textContent).not.toBe('2026-11-20');
    const table = container.querySelector('table')!;
    expect((table.parentNode as FakeElement).className).toContain('overflow-x-auto');
  });

  it('identifier patterns: the regex placeholder carries no ellipsis', () => {
    const mod = require(path.join(panels, 'identifier-patterns.js'));
    const labels = (mod.IDENTIFIER_PATTERNS_LABELS || mod.IDENTIFIER_LABELS) as Record<Locale, Record<string, string>>;
    for (const locale of LOCALES) expect(labels[locale]['form.patternPlaceholder'], locale).not.toMatch(/…$/);
  });

  it('review queue: the search placeholder fits its field', () => {
    const mod = require(path.join(panels, 'review-labelling.js'));
    const labels = (mod.REVIEW_LABELLING_LABELS || mod.REVIEW_LABELS) as Record<Locale, Record<string, string>>;
    expect(labels.en['search.placeholder']).toBe('A term from the question…');
    for (const locale of LOCALES) expect(labels[locale]['search.placeholder'].length, locale).toBeLessThanOrEqual(26);
  });

  it('quarantine and red-team hosts match their sibling sections', () => {
    const quarantine = section('rag-administration-quarantine');
    expect(quarantine).toContain('aria-labelledby="rag-quarantine-title"');
    expect(quarantine).toMatch(/<h3 id="rag-quarantine-title"[^>]*tabindex="-1"/);
    expect(quarantine).toContain('scroll-mt-4');
    expect(quarantine).not.toContain('data-rag-quarantine-refresh');
    const redTeam = section('rag-administration-red-team');
    expect(redTeam).toMatch(/<h3 id="rag-red-team-title" class="[^"]*text-balance/);
    expect(redTeam).toMatch(/data-red-team-status[^>]*tabindex="-1"/);
  });

  it('semantic cache: the Redis reveal button is an icon with aria-pressed, and the help sentence starts upper-case', () => {
    const button = indexHtml.match(/<button[^>]*data-for="REDIS_URL"[^>]*>[\s\S]*?<\/button>/)![0];
    expect(button).toContain('aria-pressed="false"');
    expect(button).toMatch(/<i class="bi [^"]*" aria-hidden="true"><\/i>/);
    expect(button).not.toContain('👁');
    expect(indexHtml).toContain('Embed widget answers are only read from the cache unless this is on.');
    expect(indexHtml).toMatch(/setAttribute\('aria-pressed', isPassword \? 'true' : 'false'\)/);
  });

  it('languages: the Use checkbox and Primary radio sit in a label at least 24px tall', () => {
    const source = fs.readFileSync(path.join(panels, 'languages.js'), 'utf8');
    expect(source).toContain("'data-languages-hit': 'use'");
    expect(source).toContain("'data-languages-hit': 'primary'");
    expect(source).toMatch(/min-h-6 min-w-6/);
  });
});
