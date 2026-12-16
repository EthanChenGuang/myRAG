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

const EXPECTED: Record<string, Partial<ManifestVar>> = {
  RAG_REFERENCE_KEYS: { group: 'retrieval', type: 'bool', default: 'false', requires: ['RAG_PIPELINE=v2'] },
  RAG_REFERENCE_EXPANSION: { group: 'retrieval', type: 'enum', options: ['off', 'on'], default: 'off', requires: ['RAG_REFERENCE_KEYS=true'] },
  RAG_AS_OF_FILTER: { group: 'retrieval', type: 'bool', default: 'false', requires: ['RAG_VERSION_SCOPE=true'] },
  RAG_AS_OF_PROPOSE: {
    group: 'retrieval',
    type: 'bool',
    default: 'false',
    requires: ['RAG_AS_OF_FILTER=true', 'RAG_QUERY_LAYER=true', 'RAG_QUERY_DATE_NORMALIZE=true'],
  },
  RAG_IMPORT_VALIDITY: { group: 'data', type: 'bool', default: 'false', requires: ['RAG_INGEST_PIPELINE=unified'] },
};
const NAMES = Object.keys(EXPECTED);

function text(el: FakeElement | null | undefined): string {
  return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
}

async function realPage() {
  const page = loadPipelinePage({ entries: REAL_ENTRIES, page: BODY });
  await flush(20);
  return page;
}

describe('Phase 9 switches as generated rows of the RAG pipeline settings section (09-02, D-30, D-42)', () => {
  it('each variable is a managed, RAG-affecting entry with its type, default and prerequisites', () => {
    for (const name of NAMES) {
      const entry = MANAGED.find((v) => v.name === name);
      expect(entry, name).toBeDefined();
      expect(entry, name).toMatchObject({ ragAffecting: true, knownGaps: [], ...EXPECTED[name] });
      expect(entry!.label, name).toBeTruthy();
      expect(entry!.help, name).toBeTruthy();
      expect(entry!.help!.includes('\n'), name).toBe(false);
    }
  });

  it('the generated section renders exactly one row and one control per variable, in its group', async () => {
    const { doc, section, row, control } = await realPage();
    const controls = doc.querySelectorAll('input').concat(doc.querySelectorAll('select'), doc.querySelectorAll('textarea'));
    for (const name of NAMES) {
      expect(section().querySelectorAll(`[data-rag-pipeline-row="${name}"]`), name).toHaveLength(1);
      expect(controls.filter((el) => el.id === name), name).toHaveLength(1);
      const group = section().querySelector(`[data-rag-pipeline-group="${EXPECTED[name].group}"]`)!;
      expect(group.querySelectorAll(`[data-rag-pipeline-row="${name}"]`), name).toHaveLength(1);
      expect(row(name)!.querySelector(`#${name}`), name).not.toBeNull();
      expect(control(name)!.getAttribute('name'), name).toBe(name);
    }
  });

  it('booleans are unchecked checkboxes; enums are selects showing the default', async () => {
    const { control } = await realPage();
    for (const name of NAMES) {
      const el = control(name)!;
      if (EXPECTED[name].type === 'bool') {
        expect(el.getAttribute('type'), name).toBe('checkbox');
        expect(el.checked, name).toBe(false);
      } else {
        expect(el.tagName, name).toBe('select');
        expect(el.querySelectorAll('option').map((o) => o.getAttribute('value')), name).toEqual(EXPECTED[name].options);
        expect(el.value, name).toBe(EXPECTED[name].default);
      }
    }
  });

  it('help renders from the manifest and the control references it', async () => {
    const { doc, control } = await realPage();
    for (const name of NAMES) {
      expect(text(doc.getElementById(`rag-pipeline-help-${name}`)), name).toBe(MANAGED.find((v) => v.name === name)!.help);
      expect(control(name)!.getAttribute('aria-describedby'), name).toContain(`rag-pipeline-help-${name}`);
    }
  });

  it('index.html holds no hand-written field for the variables', () => {
    for (const name of NAMES) expect(indexHtml, name).not.toContain(name);
  });
});
