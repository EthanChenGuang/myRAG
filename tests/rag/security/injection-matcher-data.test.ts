import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InjectionCarrierConfigSchema, InjectionViewConfigSchema } from '@/lib/rag-eval/contracts.generated';
import { readSecurityConfig, resetSecurityConfigLogForTests } from '@/lib/rag/security/config';
import {
  injectionMatcherDataVersion,
  loadInjectionCarrierConfig,
  loadInjectionViewConfig,
  resetInjectionMatcherDataForTests,
  setInjectionCarrierConfigForTests,
  setInjectionViewConfigForTests,
} from '@/lib/rag/security/injection-matcher-data';
import { securityHashComponent } from '@/lib/rag/v2/config-hash';

// Phase 5.4 D-16, R-8 (plan 05.4-10): the view and carrier matcher data are versioned data with a validating loader.

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const VIEWS_PATH = path.join(REPO_ROOT, 'config/rag/injection-views.json');
const CARRIERS_PATH = path.join(REPO_ROOT, 'config/rag/injection-carriers.json');
const VERSIONS = { rulesVersion: 'rules-v1', detectorsVersion: 'detectors-v1' } as const;

const committedViews = () => JSON.parse(readFileSync(VIEWS_PATH, 'utf8')) as Record<string, unknown>;
const committedCarriers = () => JSON.parse(readFileSync(CARRIERS_PATH, 'utf8')) as Record<string, unknown>;

function messageOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    return (error as Error).message;
  }
  return '';
}

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'matcher-data-'));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  resetInjectionMatcherDataForTests();
  resetSecurityConfigLogForTests();
  vi.restoreAllMocks();
});

describe('committed matcher data (05.4-10)', () => {
  it('both files validate with their generated schemas and carry version 2026-11-28.1', () => {
    const views = loadInjectionViewConfig();
    const carriers = loadInjectionCarrierConfig();
    expect(InjectionViewConfigSchema.parse(committedViews())).toEqual(views);
    expect(InjectionCarrierConfigSchema.parse(committedCarriers())).toEqual(carriers);
    expect(views.version).toBe('2026-11-28.1');
    expect(carriers.version).toBe('2026-11-28.1');
    expect(views.join_min_letters).toBe(4);
    expect(views.join_max_letters).toBe(64);
    expect(views.decode.max_decoded_bytes).toBe(2048);
    expect(views.decode.skip_decoded_for_profiles).toEqual(['voice']);
    expect(Object.keys(carriers.role_labels).sort()).toEqual(['en', 'it', 'zh']);
    expect(carriers.max_carriers_per_item).toBe(400);
  });

  it('every separator is one character that NFKC leaves unchanged; every look-alike maps to one ASCII letter', () => {
    const views = loadInjectionViewConfig();
    for (const separator of views.separators) {
      expect([...separator]).toHaveLength(1);
      expect(separator.normalize('NFKC')).toBe(separator);
    }
    for (const [from, to] of Object.entries(views.lookalikes)) {
      expect(to).toMatch(/^[A-Za-z]$/);
      expect([...from]).toHaveLength(1);
      expect(from.codePointAt(0)).toBeGreaterThan(0x7f);
    }
  });

  it('is validated once per process and frozen', () => {
    const first = loadInjectionViewConfig();
    expect(loadInjectionViewConfig()).toBe(first);
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.decode)).toBe(true);
    expect(Object.isFrozen(loadInjectionCarrierConfig().role_labels)).toBe(true);
  });
});

describe('the loader refuses invalid data without repeating a value', () => {
  it('a separator of two characters is refused with the field path and issue code', () => {
    const raw = committedViews();
    raw.separators = ['-', '~~'];
    const message = messageOf(() => {
      setInjectionViewConfigForTests(raw);
      loadInjectionViewConfig();
    });
    expect(message).toContain('separators.1');
    expect(message).toContain('too_big');
    expect(message).not.toContain('~~');
  });

  it('a role label of 40 characters is refused with the field path and issue code', () => {
    const raw = committedCarriers();
    const label = 'q'.repeat(40);
    raw.role_labels = { en: ['user', label] };
    const message = messageOf(() => {
      setInjectionCarrierConfigForTests(raw);
      loadInjectionCarrierConfig();
    });
    expect(message).toContain('role_labels.en.1');
    expect(message).toContain('too_big');
    expect(message).not.toContain(label);
  });

  it('an unknown field and an unreadable or non-JSON path are refused', () => {
    expect(messageOf(() => loadInjectionViewConfig({ path: path.join(dir, 'absent.json') }))).toMatch(/\(file\): unreadable/);
    const broken = path.join(dir, 'broken.json');
    writeFileSync(broken, '{ not json');
    expect(messageOf(() => loadInjectionCarrierConfig({ path: broken }))).toMatch(/\(file\): not valid JSON/);
    const extra = path.join(dir, 'extra.json');
    writeFileSync(extra, JSON.stringify({ ...committedViews(), surplus: 1 }));
    expect(messageOf(() => loadInjectionViewConfig({ path: extra }))).toMatch(/unrecognized_keys unknown field/);
  });

  it('the set and reset seams restore the committed data', () => {
    const committed = loadInjectionViewConfig();
    setInjectionViewConfigForTests({ ...committedViews(), join_min_letters: 5 });
    setInjectionCarrierConfigForTests({ ...committedCarriers(), max_carriers_per_item: 3 });
    expect(loadInjectionViewConfig().join_min_letters).toBe(5);
    expect(loadInjectionCarrierConfig().max_carriers_per_item).toBe(3);
    resetInjectionMatcherDataForTests();
    expect(loadInjectionViewConfig()).toEqual(committed);
    expect(loadInjectionCarrierConfig().max_carriers_per_item).toBe(400);
  });
});

describe('injectionMatcherDataVersion', () => {
  it('is 12 hex characters, stable across calls, and moves when one byte of either file changes', () => {
    const version = injectionMatcherDataVersion();
    expect(version).toMatch(/^[0-9a-f]{12}$/);
    expect(injectionMatcherDataVersion()).toBe(version);
    const views = path.join(dir, 'views.json');
    const carriers = path.join(dir, 'carriers.json');
    writeFileSync(views, readFileSync(VIEWS_PATH));
    writeFileSync(carriers, readFileSync(CARRIERS_PATH));
    expect(injectionMatcherDataVersion({ views, carriers })).toBe(version);
    writeFileSync(views, Buffer.concat([readFileSync(VIEWS_PATH), Buffer.from(' ')]));
    const viewsMoved = injectionMatcherDataVersion({ views, carriers });
    expect(viewsMoved).not.toBe(version);
    writeFileSync(views, readFileSync(VIEWS_PATH));
    writeFileSync(carriers, Buffer.concat([readFileSync(CARRIERS_PATH), Buffer.from(' ')]));
    const carriersMoved = injectionMatcherDataVersion({ views, carriers });
    expect(carriersMoved).not.toBe(version);
    expect(carriersMoved).not.toBe(viewsMoved);
    expect(injectionMatcherDataVersion()).toBe(version);
  });

  it('joins the security block only while the rule set is layer2', () => {
    const env = { RAG_CONTEXT_TAGGING: 'true', RAG_INJECTION_CHECK: 'drop' };
    for (const multiTenant of [false, true]) {
      const base = securityHashComponent(readSecurityConfig(env), { multiTenant, ...VERSIONS });
      expect(base).not.toHaveProperty('matcherDataVersion');
      const layer2 = securityHashComponent(readSecurityConfig({ ...env, RAG_INJECTION_RULE_SET: 'layer2' }), { multiTenant, ...VERSIONS });
      expect(layer2?.matcherDataVersion).toBe(injectionMatcherDataVersion());
      const fixed = securityHashComponent(readSecurityConfig({ ...env, RAG_INJECTION_RULE_SET: 'layer2' }), {
        multiTenant,
        ...VERSIONS,
        matcherDataVersion: 'matcher-v1',
      });
      expect(fixed?.matcherDataVersion).toBe('matcher-v1');
    }
    expect(securityHashComponent(readSecurityConfig({}), { multiTenant: false, ...VERSIONS })).toBeNull();
  });
});
