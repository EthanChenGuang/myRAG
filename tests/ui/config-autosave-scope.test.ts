import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { blockFrom } from './helpers/html-fake-dom';
import { indexHtml } from './helpers/rag-pipeline-harness';

type Json = Record<string, unknown>;

/** The page-wide `change` auto-save listener of ConfigManager.setupEventListeners() in index.html. */
function changeListenerSource(): string {
  const marker = indexHtml.indexOf('// Auto-save on field changes');
  expect(marker, 'auto-save listener in index.html').toBeGreaterThan(-1);
  const arrow = indexHtml.indexOf('(e) => {', marker);
  return blockFrom(indexHtml, arrow);
}

function loadManager(loaded: { config: Json; knownEnvNames: string[] }) {
  const posts: Json[] = [];
  const context: Json = {
    console: { log() {}, error() {}, warn() {} },
    localStorage: { setItem() {} },
    BroadcastChannel: undefined,
    document: { getElementById: () => null },
    setTimeout: (fn: () => void) => {
      fn();
      return 0;
    },
    clearTimeout() {},
  };
  context.window = context;
  vm.createContext(context);
  const updateStart = indexHtml.indexOf('updateConfig(key, value) {');
  const loadStart = indexHtml.indexOf('async loadConfig() {');
  const manager = vm.runInContext(
    `({ ${blockSource(updateStart)}, ${blockSource(loadStart)}, saveConfig() { this.posted.push({ config: { ...this.config } }); } })`,
    context,
  ) as Json & { loadConfig: () => Promise<void> };
  manager.posted = posts;
  manager.config = {};
  manager.knownEnvNames = new Set();
  context.fetch = async () => ({ json: async () => loaded });
  const bind = vm.runInContext(`(function () { return ${changeListenerSource()}; })`, context) as { call: (self: unknown) => (e: Json) => void };
  const handle = bind.call(manager);
  return { manager, posts, handle };
}

function blockSource(start: number): string {
  expect(start).toBeGreaterThan(-1);
  return blockFrom(indexHtml, start);
}

function target(id: string, value: string, type = 'text'): Json {
  return { id, value, type, name: '', checked: false, matches: () => true };
}

describe('the page-wide auto-save only saves env names the config server knows (UI-REVIEW BLOCKER 1)', () => {
  it('a RAG panel input is never written into the config or posted', async () => {
    const { manager, posts, handle } = loadManager({ config: { RAG_PIPELINE: 'legacy' }, knownEnvNames: ['RAG_PIPELINE'] });
    await manager.loadConfig();
    for (const field of [
      target('review-expected-1', 'synthetic expected answer'),
      target('rag-question-sources-pilot-input', 'pilot@example.test'),
      target('rag-monitor-workspace-filter', 's:default'),
      target('reviewAdminUserId', '00000000-0000-0000-0000-000000000000'),
      target('SYNTHETIC_PANEL_FIELD', 'synthetic value'),
    ]) {
      handle({ target: field });
    }
    expect(Object.keys(manager.config as Json)).toEqual(['RAG_PIPELINE']);
    for (const post of posts) {
      expect(JSON.stringify(post)).not.toMatch(/synthetic|pilot@|00000000|s:default/);
    }
  });

  it('a known env field still auto-saves', async () => {
    const { manager, posts, handle } = loadManager({ config: { RAG_PIPELINE: 'legacy' }, knownEnvNames: ['RAG_PIPELINE'] });
    await manager.loadConfig();
    handle({ target: target('RAG_PIPELINE', 'v2') });
    expect(posts.at(-1)).toEqual({ config: { RAG_PIPELINE: 'v2' } });
  });

  it('without a known-name list from the server nothing auto-saves (fails closed)', async () => {
    const { manager, posts, handle } = loadManager({ config: {}, knownEnvNames: undefined as unknown as string[] });
    await manager.loadConfig();
    handle({ target: target('RAG_PIPELINE', 'v2') });
    expect(posts).toEqual([]);
  });
});
