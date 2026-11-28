import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
type Locale = 'en' | 'zh' | 'it';
const LOCALES: Locale[] = ['en', 'zh', 'it'];

const monitor = require(path.join(root, 'scripts/config-ui/rag-panels/monitor.js')) as {
  monitorRuleLabel: (rule: string, locale: Locale) => string | null;
  MONITOR_LABELS: Record<Locale, Record<string, string>>;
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
