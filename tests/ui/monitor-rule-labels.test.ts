import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { FakeDocument, FakeText, injectedElements, type FakeNode } from './helpers/html-fake-dom';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
type Locale = 'en' | 'zh' | 'it';
const LOCALES: Locale[] = ['en', 'zh', 'it'];

const monitor = require(path.join(root, 'scripts/config-ui/rag-panels/monitor.js')) as {
  monitorRuleLabel: (rule: string, locale: Locale) => string | null;
  monitorLabel: (key: string, locale: Locale, vars?: Record<string, unknown>) => string;
  MONITOR_LABELS: Record<Locale, Record<string, string>>;
  MONITOR_DROP_METRICS: readonly string[];
};

function configuredRuleIds(): string[] {
  const config = JSON.parse(fs.readFileSync(path.join(root, 'eval/config/monitor-alerts.json'), 'utf8')) as { rules: Array<{ id: string }> };
  return config.rules.map((rule) => rule.id);
}

function sourceReconcileRuleIds(): string[] {
  const source = fs.readFileSync(path.join(root, 'src/lib/rag/monitor/source-alert.ts'), 'utf8');
  const kinds = source.match(/SourceAlertKind\s*=\s*([^;]+);/);
  const listed = kinds ? [...kinds[1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]) : [];
  return listed.map((kind) => `source_reconcile_${kind}`);
}

describe('every monitor rule the app can raise has a label (drift guard)', () => {
  const configured = configuredRuleIds();
  const reconcile = sourceReconcileRuleIds();

  it('reads the rule ids', () => {
    expect(configured).toContain('language_drop');
    expect(configured).toContain('offline_online_gap');
    expect(reconcile.length).toBeGreaterThanOrEqual(4);
  });

  for (const rule of [...configured, ...reconcile]) {
    it.each(LOCALES)(`${rule} has a %s label`, (locale) => {
      const label = monitor.monitorRuleLabel(rule, locale);
      expect(typeof label).toBe('string');
      expect(label).not.toBe('');
      expect(label).not.toBe(rule);
    });
  }

  it('an id in no table still returns null (shown as code)', () => {
    for (const locale of LOCALES) expect(monitor.monitorRuleLabel('not_a_rule_id', locale)).toBeNull();
  });

  it('every rule.* key exists in en, zh and it alike', () => {
    const keysOf = (locale: Locale) => Object.keys(monitor.MONITOR_LABELS[locale]).filter((key) => key.startsWith('rule.')).sort();
    expect(keysOf('zh')).toEqual(keysOf('en'));
    expect(keysOf('it')).toEqual(keysOf('en'));
  });
});

type Message = { text: string };
interface AlertView {
  measure: { text: string; code: boolean };
  meta: Message[];
  measurement: Message | null;
  crossed: Message | null;
  ackAria: string;
  resolveAria: string;
}
const rows = require(path.join(root, 'scripts/config-ui/rag-panels/monitor.js')) as {
  monitorAlertView: (alert: unknown, locale: Locale, ctx?: Record<string, unknown>) => AlertView;
  MonitorPanel: new (
    root: unknown,
    deps: { fetcher: () => Promise<{ ok: boolean; status: number; body?: unknown }>; locale?: Locale; config?: () => Record<string, string>; clipboard?: null },
  ) => { mount: () => Promise<void> };
};

function textOf(node: FakeNode | null | undefined): string {
  if (!node) return '';
  if (node instanceof FakeText) return node.data;
  return node.childNodes.map(textOf).join('');
}

interface DropSample {
  language: string;
  events: number;
  total: number;
  baseline_events: number;
  baseline_total: number;
}

/** The alert row the monitor stores for the LanguageDropAlert contract sample (countCandidate in language-drop.ts). */
function languageDropRow(extra: Record<string, unknown> = {}) {
  const samples = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/contracts/samples.json'), 'utf8')) as Record<string, Record<string, DropSample>>;
  const sample = Object.values(samples).find((group) => group && typeof group === 'object' && 'LanguageDropAlert' in group)?.LanguageDropAlert as DropSample;
  const value = sample.events / sample.total;
  const baseline = sample.baseline_events / sample.baseline_total;
  return {
    id: '00000000-0000-4000-8000-000000000001',
    tenant_key: 's:default',
    rule: 'language_drop',
    kind: 'language_drop',
    language: sample.language,
    day: '2026-11-24',
    window_days: 1,
    severity: 'alert',
    status: 'open',
    observed: { count: sample.events, n: sample.total, value },
    baseline: { count: sample.baseline_events, n: sample.baseline_total, value: baseline },
    band: { min_abs_delta: 0.05, measured_delta: value - baseline, measured_value: value },
    breakdown: {},
    companions: [],
    cluster_ids: [],
    suggestion: null,
    ...extra,
  };
}

describe('a language_drop alert row reads as rule, language and measure', () => {
  it.each(LOCALES)('%s: the rule label, not the id in code', (locale) => {
    const v = rows.monitorAlertView(languageDropRow(), locale);
    expect(v.measure).toEqual({ text: monitor.monitorRuleLabel('language_drop', locale), code: false });
  });

  it('en: the language line, the rate sentence and the crossed limit', () => {
    const v = rows.monitorAlertView(languageDropRow(), 'en');
    expect(v.meta[0].text).toBe('Language: English');
    expect(v.measurement?.text).toBe('Measured: 30.0% (12 of 40). Usual: 5.0% (20 of 400, the 30 days before).');
    expect(v.crossed?.text).toBe('Crossed: changed by 25.0 points (limit 5.0)');
  });

  it.each(LOCALES)('%s: the action names hold the rule label and the language name, not the raw id', (locale) => {
    const v = rows.monitorAlertView(languageDropRow(), locale);
    const label = monitor.monitorRuleLabel('language_drop', locale) as string;
    for (const aria of [v.ackAria, v.resolveAria]) {
      expect(aria).toContain(label);
      expect(aria).not.toContain('language_drop');
      expect(aria).not.toMatch(/\ben\b/);
    }
    expect(v.ackAria).toContain(new Intl.DisplayNames([locale === 'zh' ? 'zh-CN' : locale], { type: 'language' }).of('en') as string);
  });

  it('the judge-score half reads as a mean score and a drop', () => {
    const v = rows.monitorAlertView(
      languageDropRow({ observed: { n: 80, value: 0.62 }, baseline: { n: 600, value: 0.81 }, band: { drop: 0.1, measured_delta: -0.19, measured_value: 0.62 } }),
      'en',
    );
    expect(v.measurement?.text).toBe('Mean score: 0.62 (n = 80). Usual: 0.81.');
    expect(v.crossed?.text).toBe('Crossed: dropped by 0.19 (limit 0.10)');
  });

  it.each(LOCALES)('%s: band.metric names the measure that dropped, in the meta lines and the action names', (locale) => {
    const refusal = rows.monitorAlertView(languageDropRow({ band: { metric: 'refusal_rate', min_abs_delta: 0.05, measured_delta: 0.25, measured_value: 0.3 } }), locale);
    const votes = rows.monitorAlertView(languageDropRow({ band: { metric: 'not_helpful_rate', min_abs_delta: 0.1, measured_delta: 0.25, measured_value: 0.3 } }), locale);
    const line = (key: string) => monitor.monitorLabel('alert.meta.metric', locale, { metric: monitor.monitorLabel(`metric.${key}`, locale) });
    expect(refusal.meta[1].text).toBe(line('refusal_rate'));
    expect(votes.meta[1].text).toBe(line('not_helpful_rate'));
    expect(refusal.meta[1].text).not.toBe(votes.meta[1].text);
    expect(refusal.ackAria).toContain(monitor.monitorLabel('metric.refusal_rate', locale));
    expect(refusal.ackAria).not.toBe(votes.ackAria);
    expect(refusal.resolveAria).not.toBe(votes.resolveAria);
    for (const aria of [refusal.ackAria, votes.resolveAria]) expect(aria).not.toMatch(/refusal_rate|not_helpful_rate/);
  });

  it('en: the metric line reads in words', () => {
    const v = rows.monitorAlertView(languageDropRow({ band: { metric: 'not_helpful_rate', min_abs_delta: 0.1, measured_delta: 0.25, measured_value: 0.3 } }), 'en');
    expect(v.meta.map((m) => m.text)).toEqual(['Language: English', 'Measure: Not-helpful votes', expect.stringMatching(/^Day: /)]);
    expect(v.ackAria).toContain('Quality drop in one language (Not-helpful votes)');
  });

  it.each(LOCALES)('%s: a row stored before band.metric existed (absent or null) renders as before, with no metric line', (locale) => {
    const before = rows.monitorAlertView(languageDropRow(), locale);
    const nulled = rows.monitorAlertView(languageDropRow({ band: { metric: null, min_abs_delta: 0.05, measured_delta: 0.25, measured_value: 0.3 } }), locale);
    const noBand = rows.monitorAlertView(languageDropRow({ band: null }), locale);
    for (const v of [before, nulled, noBand]) {
      expect(v.meta).toHaveLength(2);
      expect(v.meta.map((m) => m.text).join(' ')).not.toContain(monitor.monitorLabel('alert.meta.metric', locale, { metric: '' }).trim());
      expect(v.ackAria).toContain(monitor.monitorRuleLabel('language_drop', locale) as string);
    }
    expect(nulled.ackAria).toBe(before.ackAria);
  });

  it('an unknown metric code, or a metric on another kind, shows no metric line (no guess)', () => {
    const unknown = rows.monitorAlertView(languageDropRow({ band: { metric: 'made_up_rate', min_abs_delta: 0.05 } }), 'en');
    const xss = rows.monitorAlertView(languageDropRow({ band: { metric: '<img src=x onerror=PWNED(1)>' } }), 'en');
    const other = rows.monitorAlertView(languageDropRow({ rule: 'refusal_rate', kind: 'rate', band: { metric: 'refusal_rate', min_abs_delta: 0.05 } }), 'en');
    for (const v of [unknown, xss, other]) expect(v.meta.map((m) => m.text).some((t) => t.startsWith('Measure:'))).toBe(false);
  });

  it('every measure the writer can store has a label in en, zh and it (drift guard)', () => {
    const source = fs.readFileSync(path.join(root, 'src/lib/rag/monitor/language-drop.ts'), 'utf8');
    const counts = source.match(/LANGUAGE_COUNT_METRICS:[^=]*=\s*\[([^\]]+)\]/);
    const judge = source.match(/LANGUAGE_JUDGE_METRIC = '([a-z_]+)'/);
    const written = [...(counts ? [...counts[1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]) : []), ...(judge ? [judge[1]] : [])].sort();
    expect(written.length).toBe(5);
    expect([...monitor.MONITOR_DROP_METRICS].sort()).toEqual(written);
    const contract = fs.readFileSync(path.join(root, 'rag-sidecar/src/rag_sidecar/contracts/monitor.py'), 'utf8').match(/MonitorBandMetric = Literal\[([^\]]+)\]/);
    expect(contract ? [...contract[1].matchAll(/"([a-z_]+)"/g)].map((m) => m[1]).sort() : []).toEqual(written);
    for (const locale of LOCALES) {
      for (const metric of written) {
        const label = monitor.MONITOR_LABELS[locale][`metric.${metric}`];
        expect(typeof label).toBe('string');
        expect(label).not.toBe(metric);
      }
      expect(monitor.MONITOR_LABELS[locale]['alert.meta.metric']).toContain('{metric}');
    }
  });

  it('an unknown rule still shows its id as code', () => {
    const v = rows.monitorAlertView(languageDropRow({ rule: 'not_a_rule_id' }), 'en');
    expect(v.measure).toEqual({ text: 'not_a_rule_id', code: true });
  });

  it('rendered: the heading is the label in plain text, and markup in alert fields creates no element', async () => {
    const xss = '<img src=x onerror=PWNED(1)>';
    const doc = new FakeDocument();
    const holder = globalThis as unknown as { document?: unknown };
    const previous = holder.document;
    holder.document = doc;
    try {
      const section = doc.createElement('section');
      section.id = 'rag-administration-monitor';
      for (const attr of ['data-monitor-title', 'data-monitor-description', 'data-monitor-alert', 'data-monitor-summary', 'data-monitor-content', 'data-monitor-status']) {
        const el = doc.createElement(attr === 'data-monitor-title' ? 'h3' : 'div');
        el.setAttribute(attr, '');
        section.appendChild(el);
      }
      doc.body.appendChild(section);
      const plain = languageDropRow();
      const evil = languageDropRow({ id: '00000000-0000-4000-8000-000000000002', language: xss, sample_trace_ids: [xss], tenant_key: xss });
      const body = { monitor: { enabled: true, last_run_day: '2026-11-24', last_run_at: '2026-11-25T02:10:00Z', log_level: 'ids', groups_checked: 4, groups_insufficient: 0 }, counts: { open: 2, acknowledged: 0 }, alerts: [plain, evil], next_cursor: null };
      const fetcher = async () => ({ ok: true, status: 200, body });
      await new rows.MonitorPanel(section, { fetcher, locale: 'en', config: () => ({ RAG_MONITOR: 'true' }), clipboard: null }).mount();
      const articles = section.querySelectorAll('article');
      expect(articles).toHaveLength(2);
      const heading = articles[0].querySelectorAll('h4')[0];
      expect(heading.querySelectorAll('code')).toHaveLength(0);
      expect(textOf(heading)).toBe('Quality drop in one language');
      expect(injectedElements(doc)).toHaveLength(0);
      expect(textOf(section)).toContain(xss);
    } finally {
      holder.document = previous;
    }
  });
});
