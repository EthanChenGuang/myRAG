import { execFileSync } from 'node:child_process';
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
const NAME = 'RAG_DENSE_STORAGE';

function text(el: FakeElement | null | undefined): string {
  return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
}

async function realPage() {
  const page = loadPipelinePage({ entries: REAL_ENTRIES, page: BODY });
  await flush(20);
  return page;
}

describe('Phase 12 read switch as a generated row of the RAG pipeline settings section (12-03, D-05)', () => {
  it('is one managed, RAG-affecting enum entry with float4 default and no prerequisites', () => {
    const entries = MANAGED.filter((v) => v.name === NAME);
    expect(entries).toHaveLength(1);
    const entry = entries[0];
    expect(entry).toMatchObject({
      ragAffecting: true,
      knownGaps: [],
      group: 'retrieval',
      type: 'enum',
      options: ['float4', 'halfvec'],
      default: 'float4',
    });
    expect(entry.requires ?? []).toEqual([]);
    expect(entry.label).toBeTruthy();
    expect(entry.help).toBeTruthy();
    expect(entry.help!.includes('\n')).toBe(false);
    expect(entry.help).toMatch(/ready/);
    expect(entry.help).toContain('npm run rag:halfvec');
  });

  it('the generated section renders exactly one select row in the retrieval group, showing the default', async () => {
    const { doc, section, row, control } = await realPage();
    const controls = doc.querySelectorAll('input').concat(doc.querySelectorAll('select'), doc.querySelectorAll('textarea'));
    expect(section().querySelectorAll(`[data-rag-pipeline-row="${NAME}"]`)).toHaveLength(1);
    expect(controls.filter((el) => el.id === NAME)).toHaveLength(1);
    const group = section().querySelector('[data-rag-pipeline-group="retrieval"]')!;
    expect(group.querySelectorAll(`[data-rag-pipeline-row="${NAME}"]`)).toHaveLength(1);
    expect(row(NAME)!.querySelector(`#${NAME}`)).not.toBeNull();
    const el = control(NAME)!;
    expect(el.getAttribute('name')).toBe(NAME);
    expect(el.tagName).toBe('select');
    expect(el.querySelectorAll('option').map((o) => o.getAttribute('value'))).toEqual(['float4', 'halfvec']);
    expect(el.value).toBe('float4');
  });

  it('help renders from the manifest and the control references it', async () => {
    const { doc, control } = await realPage();
    expect(text(doc.getElementById(`rag-pipeline-help-${NAME}`))).toBe(MANAGED.find((v) => v.name === NAME)!.help);
    expect(control(NAME)!.getAttribute('aria-describedby')).toContain(`rag-pipeline-help-${NAME}`);
  });

  it('index.html holds no hand-written field and no file under scripts/config-ui/ differs from HEAD', () => {
    expect(indexHtml).not.toContain(NAME);
    const changed = execFileSync('git', ['status', '--porcelain', '--', 'scripts/config-ui'], { encoding: 'utf8' }).trim();
    expect(changed).toBe('');
  });
});
