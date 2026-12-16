import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const html = fs.readFileSync(path.join(__dirname, '../../scripts/config-ui/index.html'), 'utf8');

function card(): string {
  const start = html.indexOf('<!-- Query layer -->');
  const end = html.indexOf('<!-- Ingestion and embedding profiles -->', start);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end);
}

function scopeGate(): string {
  const start = html.indexOf('<section id="rag-administration-scope-gate"');
  expect(start, 'scope gate section').toBeGreaterThan(-1);
  const end = html.indexOf('</section>', start);
  return html.slice(start, end + '</section>'.length);
}

function control(section: string, id: string): string {
  const match = new RegExp(`<(?:input|select)[^>]*\\bid="${id}"[^>]*>`).exec(section);
  expect(match, id).not.toBeNull();
  return match![0];
}

function attr(tag: string, name: string): string | undefined {
  return new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];
}

function at(section: string, needle: string): number {
  const index = section.indexOf(needle);
  expect(index, needle).toBeGreaterThan(-1);
  return index;
}

/** The div.form-control block that holds the control with this id. */
function block(section: string, id: string): string {
  const controlAt = at(section, `id="${id}"`);
  const open = section.lastIndexOf('<div class="form-control', controlAt);
  const close = section.indexOf('</div>', controlAt);
  return section.slice(open, close + '</div>'.length);
}

const CARD_SWITCHES: Array<[string, boolean]> = [
  ['RAG_QUERY_HISTORY_FALLBACK', true],
  ['RAG_QUERY_DECOMPOSE_COMPLETENESS', true],
  ['RAG_QUERY_SUBQ_FILTERS', false],
  ['RAG_DECOMPOSED_ANSWER', true],
  ['RAG_WHATSAPP_HISTORY', false],
  ['RAG_TRANSLATION_GLOSSARY', false],
  ['RAG_LANGID_SIDECAR', false],
  ['RAG_SPECULATIVE_RETRIEVAL', false],
];
const CARD_SELECTS = ['RAG_MODEL_ROUTING', 'RAG_ROUTING_FAST_MODEL', 'RAG_ROUTING_QUALITY_MODEL'];

describe('Query layer card: Phase 6.2 env controls', () => {
  it('writes the eleven controls with id and name equal to the env name, once each', () => {
    const section = card();
    for (const id of [...CARD_SWITCHES.map(([name]) => name), ...CARD_SELECTS]) {
      const tag = control(section, id);
      expect(attr(tag, 'name'), id).toBe(id);
      expect(html.split(`id="${id}"`).length - 1, id).toBe(1);
    }
  });

  it('gives every switch its D-28 default, the env name in span[translate=no] and a wired help line', () => {
    const section = card();
    for (const [id, checked] of CARD_SWITCHES) {
      const tag = control(section, id);
      expect(tag, id).toMatch(/type="checkbox"/);
      expect(/\bchecked\b/.test(tag), id).toBe(checked);
      const helpId = attr(tag, 'aria-describedby');
      expect(helpId, id).toBeTruthy();
      expect(section, id).toMatch(new RegExp(`<span class="label-text-alt min-w-0" id="${helpId}">[^<]`));
      expect(block(section, id), id).toContain(`(<span translate="no">${id}</span>)`);
    }
  });

  // Plan 07-20: RAG_QUERY_CONDENSE, RAG_QUERY_DECOMPOSE, the voice transforms and the translate profiles are rows of the generated
  // RAG pipeline section now; the Phase 6.2 switches stay hand-written in this card (the hand-written control wins).
  it('keeps the four nested switches in the Transforms box as div.form-control.pl-8, in parent order', () => {
    const section = card();
    const children = ['RAG_QUERY_HISTORY_FALLBACK', 'RAG_QUERY_DECOMPOSE_COMPLETENESS', 'RAG_QUERY_SUBQ_FILTERS', 'RAG_DECOMPOSED_ANSWER'];
    for (const moved of ['RAG_QUERY_CONDENSE', 'RAG_QUERY_DECOMPOSE', 'RAG_QUERY_VOICE_TRANSFORMS', 'RAG_QUERY_TRANSLATE_DISABLED_PROFILES']) {
      expect(section, moved).not.toMatch(new RegExp(`<(?:input|select)[^>]*\\bid="${moved}"`));
    }
    const transforms = section.slice(at(section, '>Transforms</h4>'), at(section, 'id="RAG_WHATSAPP_HISTORY"'));
    let cursor = 0;
    for (const child of children) {
      const childBlock = block(section, child);
      expect(childBlock.startsWith('<div class="form-control pl-8"'), child).toBe(true);
      const position = transforms.indexOf(`id="${child}"`);
      expect(position, child).toBeGreaterThan(cursor);
      cursor = position;
    }
  });

  it('places WhatsApp history after the Transforms box, then the Languages and Speed boxes before the Semantic cache box', () => {
    const section = card();
    const order = [
      '>Transforms</h4>',
      'id="RAG_WHATSAPP_HISTORY"',
      '>Languages</h4>',
      'id="RAG_TRANSLATION_GLOSSARY"',
      'id="RAG_LANGID_SIDECAR"',
      '>Speed</h4>',
      'id="RAG_SPECULATIVE_RETRIEVAL"',
      'id="RAG_MODEL_ROUTING"',
      'id="RAG_ROUTING_FAST_MODEL"',
      'id="RAG_ROUTING_QUALITY_MODEL"',
      '>Semantic cache</h4>',
    ].map((needle) => at(section, needle));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(block(section, 'RAG_WHATSAPP_HISTORY').startsWith('<div class="form-control mb-4"')).toBe(true);
    const languages = section.slice(order[2], order[5]);
    const speed = section.slice(order[5], order[10]);
    expect(languages.match(/No effect while the query layer is off\./g)).toHaveLength(1);
    expect(speed.match(/No effect while the query layer is off\./g)).toHaveLength(1);
  });

  it('offers routing off (selected) and auto, and the two model selects hold only "Not set"', () => {
    const section = card();
    expect(section).toMatch(/<select id="RAG_MODEL_ROUTING"[^>]*>\s*<option value="off" selected>off<\/option>\s*<option value="auto">auto<\/option>\s*<\/select>/);
    expect(attr(control(section, 'RAG_MODEL_ROUTING'), 'aria-describedby')).toBeTruthy();
    expect(section).toMatch(/<label class="label" for="RAG_MODEL_ROUTING"><span class="label-text">Model routing for the Auto entry \(<span translate="no">RAG_MODEL_ROUTING<\/span>\)<\/span><\/label>/);
    for (const id of ['RAG_ROUTING_FAST_MODEL', 'RAG_ROUTING_QUALITY_MODEL']) {
      const tag = control(section, id);
      expect(tag, id).toMatch(/translate="no"/);
      expect(section, id).toMatch(new RegExp(`<select id="${id}"[^>]*>\\s*<option value="">Not set</option>\\s*</select>`));
    }
    const pair = section.slice(at(section, 'id="RAG_SPECULATIVE_RETRIEVAL"'), at(section, 'id="RAG_ROUTING_QUALITY_MODEL"'));
    expect(pair).toContain('<div class="grid grid-cols-1 md:grid-cols-2 gap-4">');
  });

  it('carries no domain example words in the new labels and help lines', () => {
    const start = at(card(), 'id="RAG_QUERY_HISTORY_FALLBACK"');
    const text = card().slice(start).replace(/<[^>]+>/g, ' ').toLowerCase();
    for (const word of ['travel', 'hotel', 'lodging', 'leave day', 'salary', 'restaurant', 'vpn', 'password', 'branch']) {
      expect(text).not.toContain(word);
    }
  });
});

describe('Query layer card: translated refusal floor (Phase 6 D-06 revision 1)', () => {
  const ID = 'RAG_REFUSAL_FLOOR_TRANSLATED';

  it('writes one unchecked checkbox with id and name equal to the env name, a label and a wired help line', () => {
    const section = card();
    const tag = control(section, ID);
    expect(attr(tag, 'name')).toBe(ID);
    expect(tag).toMatch(/type="checkbox"/);
    expect(tag).toMatch(/class="checkbox checkbox-primary"/);
    expect(/\bchecked\b/.test(tag)).toBe(false);
    expect(html.split(`id="${ID}"`).length - 1).toBe(1);
    const helpId = attr(tag, 'aria-describedby');
    expect(helpId).toBe('rag-refusal-floor-translated-help');
    expect(block(section, ID)).toContain(`(<span translate="no">${ID}</span>)`);
    const help = new RegExp(`<span class="label-text-alt min-w-0" id="${helpId}">([^<]+)</span>`).exec(section);
    expect(help).not.toBeNull();
    expect(help![1]).toMatch(/refusal floor/i);
    expect(help![1]).toMatch(/translated question/i);
    expect(help![1]).toMatch(/off by default/i);
  });

  it('sits in the Transforms box as a div.form-control.pl-8 after the other nested switches', () => {
    const section = card();
    const transforms = section.slice(at(section, '>Transforms</h4>'), at(section, 'id="RAG_WHATSAPP_HISTORY"'));
    expect(block(section, ID).startsWith('<div class="form-control pl-8"')).toBe(true);
    expect(transforms.indexOf(`id="${ID}"`)).toBeGreaterThan(transforms.indexOf('id="RAG_DECOMPOSED_ANSWER"'));
  });
});

describe('Query layer card: history-fallback refusal floor (Phase 6 D-06 revision 2)', () => {
  const ID = 'RAG_REFUSAL_FLOOR_HISTORY_FALLBACK';

  it('writes exactly one unchecked checkbox with id and name equal to the env name, a label and a wired help line', () => {
    const section = card();
    const tag = control(section, ID);
    expect(attr(tag, 'name')).toBe(ID);
    expect(attr(tag, 'autocomplete')).toBe('off');
    expect(tag).toMatch(/type="checkbox"/);
    expect(tag).toMatch(/class="checkbox checkbox-primary"/);
    expect(/\bchecked\b/.test(tag)).toBe(false);
    expect(html.split(`id="${ID}"`).length - 1).toBe(1);
    const helpId = attr(tag, 'aria-describedby');
    expect(helpId).toBe('rag-refusal-floor-history-fallback-help');
    expect(block(section, ID)).toContain(`<span class="label-text min-w-0">`);
    expect(block(section, ID)).toContain(`(<span translate="no">${ID}</span>)`);
    const help = new RegExp(`<span class="label-text-alt min-w-0" id="${helpId}">([^<]+)</span>`).exec(section);
    expect(help).not.toBeNull();
    expect(help![1]).toMatch(/refusal floor/i);
    expect(help![1]).toMatch(/previous question/i);
    expect(help![1]).toMatch(/not voice/i);
    expect(help![1]).toMatch(/off by default/i);
  });

  it('is a div.form-control.pl-8 directly after the RAG_QUERY_HISTORY_FALLBACK row', () => {
    const section = card();
    const parent = block(section, 'RAG_QUERY_HISTORY_FALLBACK');
    const after = section.slice(section.indexOf(parent) + parent.length).trimStart();
    expect(after.startsWith(block(section, ID))).toBe(true);
    expect(block(section, ID).startsWith('<div class="form-control pl-8"')).toBe(true);
  });
});

describe('Query layer card: calibrated refusal floor (D-34)', () => {
  const ID = 'RAG_REFUSAL_FLOOR_CALIBRATED';

  it('writes exactly one unchecked checkbox with id and name equal to the env name, a label and a wired help line', () => {
    const section = card();
    const tag = control(section, ID);
    expect(attr(tag, 'name')).toBe(ID);
    expect(attr(tag, 'autocomplete')).toBe('off');
    expect(tag).toMatch(/type="checkbox"/);
    expect(tag).toMatch(/class="checkbox checkbox-primary"/);
    expect(/\bchecked\b/.test(tag)).toBe(false);
    expect(html.split(`id="${ID}"`).length - 1).toBe(1);
    const helpId = attr(tag, 'aria-describedby');
    expect(helpId).toBe('rag-refusal-floor-calibrated-help');
    expect(block(section, ID)).toContain(`(<span translate="no">${ID}</span>)`);
    const help = new RegExp(`<span class="label-text-alt min-w-0" id="${helpId}">([^<]+)</span>`).exec(section);
    expect(help).not.toBeNull();
    expect(help![1]).toMatch(/refusal floor/i);
    expect(help![1]).toMatch(/similarity refusal floor/i);
    expect(help![1]).toMatch(/off by default/i);
  });

  it('is the row directly after the translated refusal floor row', () => {
    const section = card();
    const translated = block(section, 'RAG_REFUSAL_FLOOR_TRANSLATED');
    const after = section.slice(section.indexOf(translated) + translated.length).trimStart();
    expect(after.startsWith(block(section, ID))).toBe(true);
    expect(block(section, ID).startsWith('<div class="form-control pl-8"')).toBe(true);
  });
});

describe('RAG administration: Scope gate section', () => {
  it('sits directly after the Refusal calibration section', () => {
    const refusal = at(html, '<section id="rag-administration-refusal"');
    const refusalEnd = html.indexOf('</section>', refusal) + '</section>'.length;
    const next = html.indexOf('<section', refusalEnd);
    expect(html.slice(next, next + 50)).toContain('id="rag-administration-scope-gate"');
  });

  it('uses the refusal card classes, the labelled heading and the unchecked switch with its help line', () => {
    const section = scopeGate();
    expect(section).toMatch(/^<section id="rag-administration-scope-gate" class="card bg-base-200 shadow-md min-w-0 scroll-mt-4" aria-labelledby="rag-scope-gate-title">/);
    expect(section).toMatch(/<h3 id="rag-scope-gate-title" class="text-lg font-semibold mb-2 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" tabindex="-1"[^>]*>Scope gate<\/h3>/);
    const tag = control(section, 'RAG_SCOPE_GATE');
    expect(attr(tag, 'name')).toBe('RAG_SCOPE_GATE');
    expect(tag).toMatch(/type="checkbox"/);
    expect(tag).toMatch(/class="checkbox checkbox-primary"/);
    expect(tag).not.toMatch(/\bchecked\b/);
    expect(attr(tag, 'aria-describedby')).toBe('rag-scope-gate-help');
    expect(section).toMatch(/<div class="form-control mb-4">\s*<label class="label cursor-pointer justify-start gap-3">/);
    expect(section).toMatch(/<span class="label-text" data-rag-i18n="switch\.label">Enable the scope gate \(<span translate="no">RAG_SCOPE_GATE<\/span>\)<\/span>/);
    expect(section).toMatch(/<label class="label pl-8">\s*<span class="label-text-alt min-w-0" id="rag-scope-gate-help" data-rag-i18n="switch\.help">Off sends every question to retrieval, as today\. Voice never uses the scope gate\.<\/span>/);
  });

  it('holds no form field other than the switch', () => {
    const fields = scopeGate().match(/<(?:input|select|textarea|button)\b/g) ?? [];
    expect(fields).toHaveLength(1);
    expect(html.split('id="RAG_SCOPE_GATE"').length - 1).toBe(1);
  });
});
