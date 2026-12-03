import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { FakeElement } from './helpers/html-fake-dom';
import { flush, indexHtml, loadPipelinePage } from './helpers/rag-pipeline-harness';

interface ManifestVar {
  name: string;
  status?: string;
  ragAffecting?: boolean;
  knownGaps?: string[];
  group?: string;
  label?: string;
  type?: string;
  options?: string[];
  requires?: string[];
  default?: string;
  help?: string;
}

const MANIFEST_VARS = (JSON.parse(fs.readFileSync('scripts/rag/env-manifest.json', 'utf8')) as { vars: ManifestVar[] }).vars;
const MANAGED = MANIFEST_VARS.filter((v) => v.status === 'managed');
const REAL_ENTRIES = MANAGED.map((v) => (v.type === 'secret' ? { ...v, default: '', secret: { state: 'unset' } } : { ...v, value: null }));
const BODY = indexHtml.slice(indexHtml.indexOf('<body'), indexHtml.lastIndexOf('</body>'));

const NAMES = ['RAG_INJECTION_RULE_SET', 'RAG_INJECTION_SEMANTIC', 'RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK'] as const;
const EXPECTED: Record<(typeof NAMES)[number], Partial<ManifestVar>> = {
  RAG_INJECTION_RULE_SET: { type: 'enum', options: ['base', 'layer2'], default: 'base', requires: [] },
  RAG_INJECTION_SEMANTIC: { type: 'bool', default: 'false', requires: [] },
  RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: { type: 'bool', default: 'false', requires: ['RAG_INJECTION_SEMANTIC=true'] },
};

function text(el: FakeElement | null | undefined): string {
  return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
}

async function realPage() {
  const page = loadPipelinePage({ entries: REAL_ENTRIES, page: BODY });
  await flush(20);
  return page;
}

describe('Phase 5.4 switches as generated rows of the RAG pipeline settings section (05.4-05, D-28)', () => {
  it('each variable is a managed, RAG-affecting security entry with its default and options', () => {
    for (const name of NAMES) {
      const entry = MANAGED.find((v) => v.name === name);
      expect(entry, name).toBeDefined();
      expect(entry, name).toMatchObject({ group: 'security', ragAffecting: true, knownGaps: [], ...EXPECTED[name] });
      expect(entry!.label, name).toBeTruthy();
      expect(entry!.help, name).toBeTruthy();
    }
  });

  it('the detector and its acknowledgement carry the third-party warning sign', () => {
    for (const name of ['RAG_INJECTION_SEMANTIC', 'RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK']) {
      expect(MANAGED.find((v) => v.name === name)!.help!.startsWith('⚠️'), name).toBe(true);
    }
    expect(MANAGED.find((v) => v.name === 'RAG_INJECTION_RULE_SET')!.help).toContain('rescan');
  });

  it('the generated section renders exactly one row and one control per variable, in the security group', async () => {
    const { doc, section, row, control } = await realPage();
    const controls = doc.querySelectorAll('input').concat(doc.querySelectorAll('select'), doc.querySelectorAll('textarea'));
    for (const name of NAMES) {
      expect(section().querySelectorAll(`[data-rag-pipeline-row="${name}"]`), name).toHaveLength(1);
      expect(controls.filter((el) => el.id === name), name).toHaveLength(1);
      const group = section().querySelector('[data-rag-pipeline-group="security"]')!;
      expect(group.querySelectorAll(`[data-rag-pipeline-row="${name}"]`), `${name} in security`).toHaveLength(1);
      expect(row(name)!.querySelector(`#${name}`), name).not.toBeNull();
      expect(control(name)!.getAttribute('name'), name).toBe(name);
    }
  });

  it('the rule set is a select with base and layer2 in that order, showing base; the two booleans are unchecked checkboxes', async () => {
    const { control } = await realPage();
    const select = control('RAG_INJECTION_RULE_SET')!;
    expect(select.tagName).toBe('select');
    expect(select.querySelectorAll('option').map((o) => o.getAttribute('value'))).toEqual(['base', 'layer2']);
    expect(select.value).toBe('base');
    for (const name of ['RAG_INJECTION_SEMANTIC', 'RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK']) {
      const box = control(name)!;
      expect(box.tagName, name).toBe('input');
      expect(box.getAttribute('type'), name).toBe('checkbox');
      expect(box.checked, name).toBe(false);
    }
  });

  it('help renders from the manifest and the control references it', async () => {
    const { doc, control } = await realPage();
    for (const name of NAMES) {
      const help = doc.getElementById(`rag-pipeline-help-${name}`);
      expect(text(help), name).toBe(MANAGED.find((v) => v.name === name)!.help);
      expect(control(name)!.getAttribute('aria-describedby'), name).toContain(`rag-pipeline-help-${name}`);
    }
  });

  it('index.html holds no hand-written field for the three variables', () => {
    for (const name of NAMES) {
      expect(indexHtml, name).not.toMatch(new RegExp(`<(input|select|textarea)\\b[^>]*\\bid="${name}"`));
      expect(indexHtml, name).not.toContain(name);
    }
  });
});
