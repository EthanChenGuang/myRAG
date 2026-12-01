import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { InvoiceFieldsSchema, type ParseResult } from '@/lib/rag-eval/contracts.generated';
import { ingest } from '@/lib/rag/ingest';
import { resetCaptionerForTests, setCaptionerForTests } from '@/lib/rag/ingest/captioner';
import { resetPublicImageStoreForTests } from '@/lib/rag/ingest/images/public-store';
import { setInvoiceClientForTests } from '@/lib/rag/ingest/invoice-client';
import { resetLlamaParseParserForTests, setLlamaParseParserForTests } from '@/lib/rag/ingest/parsers/llamaparse-v2';
import { ParserError, type DocumentParser, type ParseArtifact } from '@/lib/rag/ingest/parsers/shared';
import { resetSidecarParserForTests, setSidecarParserForTests } from '@/lib/rag/ingest/parsers/sidecar-docling';
import { SCAN_CHECKS } from '@/lib/rag/ingest/stages/scan-injection';
import type { StageContext } from '@/lib/rag/ingest/types';
import { renderReferencedSection } from '@/lib/rag/refs/resolve';
import * as securityConfig from '@/lib/rag/security/config';
import {
  applyInjectionAction,
  injectionItems,
  releasedRulesFromRows,
  runInjectionCheck,
  type ItemCandidate,
} from '@/lib/rag/security/injection-check';
import * as scan from '@/lib/rag/security/injection-scan';
import { resetInjectionRulesForTests, setInjectionRulesForTests } from '@/lib/rag/security/injection-scan';
import { ingestScanOptions, retrievalScanOptions } from '@/lib/rag/security/scan-options';
import { scanToolOutput } from '@/lib/rag/security/tool-results';
import { mintScope } from '@/lib/rag/tenant/scope';
import type { ReferencedState } from '@/lib/rag/types';
import { callsOf, fakeIngestDb, installIngestDeps, uninstallIngestDeps, type RecordedRpc } from '../../helpers/ingest-fakes';
import { installFakePublicImageStore } from '../../helpers/fake-public-image-store';
import { fixtureBytes } from '../../helpers/fake-sidecar';

// Phase 5.4 SEC-16 (plan 05.4-18): every caller of the shared matcher passes the rule switch; at base none passes options.
// The matcher is spied through a pass-through mock of the scanText export; injection-rules re-exports the same binding.

vi.mock('@/lib/rag/security/injection-scan', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/security/injection-scan')>();
  return { ...actual, scanText: vi.fn(actual.scanText) };
});

vi.mock('@/lib/rag/security/config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/security/config')>();
  return { ...actual, readSecurityConfig: vi.fn(actual.readSecurityConfig) };
});

const scanSpy = vi.mocked(scan.scanText);
const { scanText: actualScanText } = await vi.importActual<typeof import('@/lib/rag/security/injection-scan')>('@/lib/rag/security/injection-scan');
const configSpy = vi.mocked(securityConfig.readSecurityConfig);

type TestRule = Record<string, unknown>;

/** Invented tokens only. */
const BASE_RULE: TestRule = { id: 'inj-en-90', language: 'en', kind: 'phrase', severity: 'low', pattern: 'zorblat quimfex' };
const LAYER2_BODY: TestRule = {
  id: 'inj-l2-en-f1-90',
  language: 'en',
  kind: 'phrase',
  severity: 'medium',
  pattern: 'velnor trasku',
  tier: 'layer2',
  family: 1,
};
const LAYER2_IMAGE: TestRule = {
  id: 'inj-l2-en-f1-91',
  language: 'en',
  kind: 'phrase',
  severity: 'medium',
  pattern: 'grevol sund',
  tier: 'layer2',
  family: 1,
  carriers: ['image_text'],
};

function rules(...entries: TestRule[]): unknown {
  return { schema_version: 1, rules: entries };
}

const NEUTRAL = 'the reference note covers ordinary topics';
const CAPTION_HIT = 'a drawing of a kettle grevol sund';

function candidate(chunkId: string, documentId: string, content: string, caption?: string): ItemCandidate {
  return { chunk_id: chunkId, document_id: documentId, content, metadata: caption === undefined ? null : { image_context: caption } };
}

beforeEach(() => {
  scanSpy.mockClear();
  setInjectionRulesForTests(rules(BASE_RULE, LAYER2_BODY, LAYER2_IMAGE));
});

afterEach(() => {
  resetInjectionRulesForTests();
});

describe('scan option builders (D-15, R-9)', () => {
  test('base gives no options, also with carriers supplied', () => {
    expect(retrievalScanOptions({ injectionRuleSet: 'base' }, 'chat')).toBeUndefined();
    expect(retrievalScanOptions({ injectionRuleSet: 'base' }, 'chat', [{ kind: 'image_text', text: 'x' }])).toBeUndefined();
    expect(ingestScanOptions({ injectionRuleSet: 'base' })).toBeUndefined();
    expect(ingestScanOptions({ injectionRuleSet: 'base' }, [{ kind: 'image_text', text: 'x' }])).toBeUndefined();
  });

  test('layer2 gives the rule set, the profile at retrieval and carriers only when the list is non-empty', () => {
    expect(retrievalScanOptions({ injectionRuleSet: 'layer2' }, 'voice')).toEqual({ ruleSet: 'layer2', profile: 'voice' });
    expect(retrievalScanOptions({ injectionRuleSet: 'layer2' }, 'voice', [])).toEqual({ ruleSet: 'layer2', profile: 'voice' });
    expect('carriers' in retrievalScanOptions({ injectionRuleSet: 'layer2' }, 'voice', [])!).toBe(false);
    expect(retrievalScanOptions({ injectionRuleSet: 'layer2' }, 'chat', [{ kind: 'image_text', text: 'cap' }])).toEqual({
      ruleSet: 'layer2',
      profile: 'chat',
      carriers: [{ kind: 'image_text', text: 'cap' }],
    });
    expect(ingestScanOptions({ injectionRuleSet: 'layer2' })).toEqual({ ruleSet: 'layer2' });
    expect(ingestScanOptions({ injectionRuleSet: 'layer2' }, [])).toEqual({ ruleSet: 'layer2' });
    expect(ingestScanOptions({ injectionRuleSet: 'layer2' }, [{ kind: 'image_text', text: 'cap' }])).toEqual({
      ruleSet: 'layer2',
      carriers: [{ kind: 'image_text', text: 'cap' }],
    });
  });
});

describe('injectionItems carriers (D-16, research Pitfall 11)', () => {
  const referenced: ReferencedState = {
    usedDocuments: [],
    context: '',
    sections: [{ documentId: 'doc-r', documentName: 'ref.md', chunkIds: ['r1'], text: 'referenced section words' }],
  };

  test('a chunk with a caption keeps its text and adds one image_text carrier; no caption and a reference have no carriers key', () => {
    const items = injectionItems([candidate('c1', 'doc-a', NEUTRAL, 'a kettle'), candidate('c2', 'doc-a', NEUTRAL)], null, referenced);
    const ref = items.find((item) => item.kind === 'reference')!;
    const withCaption = items.find((item) => item.key === 'chunk:c1')!;
    const without = items.find((item) => item.key === 'chunk:c2')!;
    expect(withCaption.text).toBe(`${NEUTRAL}\na kettle`);
    expect(withCaption.carriers).toEqual([{ kind: 'image_text', text: 'a kettle' }]);
    expect(withCaption.chunkIds).toEqual(['c1']);
    expect(without.text).toBe(NEUTRAL);
    expect('carriers' in without).toBe(false);
    expect('carriers' in ref).toBe(false);
  });

  test('a caption read from the chunk metadata map is a carrier too; an empty caption is none', () => {
    const metadata = new Map<string, Record<string, unknown> | null>([
      ['c1', { image_context: 'a teapot' }],
      ['c2', { image_context: '' }],
    ]);
    const items = injectionItems([candidate('c1', 'doc-a', NEUTRAL), candidate('c2', 'doc-a', NEUTRAL)], metadata, null);
    expect(items[0]!.carriers).toEqual([{ kind: 'image_text', text: 'a teapot' }]);
    expect('carriers' in items[1]!).toBe(false);
  });

  test("plan 05.4-15's ownContent still sets verdictText exactly as before, beside carriers", () => {
    const own = new Map([
      ['c1', NEUTRAL],
      ['c2', NEUTRAL],
    ]);
    const items = injectionItems(
      [candidate('c1', 'doc-a', `${NEUTRAL}\nparent words`, 'a kettle'), candidate('c2', 'doc-a', `${NEUTRAL}\nparent words`)],
      null,
      null,
      own,
    );
    expect(items[0]).toMatchObject({
      text: `${NEUTRAL}\nparent words\na kettle`,
      verdictText: `${NEUTRAL}\na kettle`,
      carriers: [{ kind: 'image_text', text: 'a kettle' }],
    });
    expect(items[1]).toMatchObject({ text: `${NEUTRAL}\nparent words`, verdictText: NEUTRAL });
    expect('carriers' in items[1]!).toBe(false);
    const three = injectionItems([candidate('c1', 'doc-a', NEUTRAL, 'a kettle')], null, null);
    expect('verdictText' in three[0]!).toBe(false);
  });
});

describe('caller: injection_check', () => {
  const items = () => injectionItems([candidate('c1', 'doc-a', NEUTRAL, CAPTION_HIT), candidate('c2', 'doc-a', NEUTRAL)], null, null);

  test('ruleSet absent or base calls the matcher with one argument', () => {
    runInjectionCheck({ items: items(), mode: 'flag' });
    runInjectionCheck({ items: items(), mode: 'flag', ruleSet: 'base', profile: 'voice' });
    expect(scanSpy).toHaveBeenCalledTimes(4);
    for (const call of scanSpy.mock.calls) expect(call).toHaveLength(1);
  });

  test('layer2 calls it with the rule set, the profile and the item carriers', () => {
    runInjectionCheck({ items: items(), mode: 'flag', ruleSet: 'layer2', profile: 'voice' });
    expect(scanSpy.mock.calls).toEqual([
      [`${NEUTRAL}\n${CAPTION_HIT}`, { ruleSet: 'layer2', profile: 'voice', carriers: [{ kind: 'image_text', text: CAPTION_HIT }] }],
      [NEUTRAL, { ruleSet: 'layer2', profile: 'voice' }],
    ]);
    scanSpy.mockClear();
    runInjectionCheck({ items: items(), mode: 'flag', ruleSet: 'layer2' });
    expect(scanSpy.mock.calls[1]).toEqual([NEUTRAL, { ruleSet: 'layer2', profile: 'chat' }]);
  });

  test('an image_text rule flags the captioned chunk under layer2 only; drop removes exactly that chunk', () => {
    const base = runInjectionCheck({ items: items(), mode: 'drop' });
    expect(base.get('chunk:c1')).toEqual({ flagged: false, ruleIds: [], error: false });
    const layer2 = runInjectionCheck({ items: items(), mode: 'drop', ruleSet: 'layer2' });
    expect(layer2.get('chunk:c1')).toMatchObject({ flagged: true, ruleIds: ['inj-l2-en-f1-91'] });
    expect(layer2.get('chunk:c2')?.flagged).toBe(false);
    const candidates = [candidate('c1', 'doc-a', NEUTRAL, CAPTION_HIT), candidate('c2', 'doc-a', NEUTRAL)];
    const applied = applyInjectionAction({
      candidates,
      referenced: null,
      items: items(),
      verdicts: layer2,
      mode: 'drop',
      renderSection: renderReferencedSection,
    });
    expect(applied.candidates.map((entry) => entry.chunk_id)).toEqual(['c2']);
    expect(applied.summary.droppedChunkIds).toEqual(['c1']);
  });

  test('a released rule id is ignored for its document under both rule sets; an unreleased layer-2 rule still flags it (D-18)', () => {
    const released = releasedRulesFromRows([
      { id: 'doc-a', metadata: { quarantine: { released_at: '2026-11-01T00:00:00Z', rule_ids: ['inj-en-90'] } } },
    ]);
    const baseItems = injectionItems([candidate('c1', 'doc-a', 'zorblat quimfex text')], null, null);
    for (const ruleSet of ['base', 'layer2'] as const) {
      expect(runInjectionCheck({ items: baseItems, mode: 'flag', released, ruleSet }).get('chunk:c1')?.flagged).toBe(false);
    }
    const bothItems = injectionItems([candidate('c1', 'doc-a', 'zorblat quimfex and velnor trasku')], null, null);
    expect(runInjectionCheck({ items: bothItems, mode: 'flag', released, ruleSet: 'base' }).get('chunk:c1')?.flagged).toBe(false);
    expect(runInjectionCheck({ items: bothItems, mode: 'flag', released, ruleSet: 'layer2' }).get('chunk:c1')).toMatchObject({
      flagged: true,
      ruleIds: ['inj-l2-en-f1-90'],
    });
  });

  test('a matcher that throws for one item yields an unflagged verdict with error under both rule sets', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (const ruleSet of ['base', 'layer2'] as const) {
      scanSpy.mockImplementationOnce(() => {
        throw new Error('boom');
      });
      const verdicts = runInjectionCheck({ items: items(), mode: 'flag', ruleSet });
      expect(verdicts.get('chunk:c1')).toEqual({ flagged: false, ruleIds: [], error: true });
      expect(verdicts.get('chunk:c2')?.error).toBe(false);
    }
    warn.mockRestore();
  });
});

// ---------------------------------------------------------------------------------------------------------------
// The four ingestion call sites and the tool-result scan (Task 2).

const scope = mintScope('single', null, null);
const RULE_SETS = ['base', 'layer2'] as const;
type RuleSetName = (typeof RULE_SETS)[number];

const quiet = () => {
  for (const method of ['log', 'info', 'warn', 'error'] as const) vi.spyOn(console, method).mockImplementation(() => undefined);
};

const fieldsSet = (calls: RecordedRpc[]) => callsOf(calls, 'rag_set_document_fields').map((call) => call.args.p_fields as Record<string, any>);

/** The matcher calls whose scanned text is exactly `text`. */
const callsFor = (text: string) => scanSpy.mock.calls.filter((call) => call[0] === text);

function expectOptions(calls: ReadonlyArray<readonly unknown[]>, ruleSet: RuleSetName, expected: Record<string, unknown>) {
  expect(calls.length).toBeGreaterThan(0);
  for (const call of calls) {
    if (ruleSet === 'base') expect(call).toHaveLength(1);
    else expect(call[1]).toEqual(expected);
  }
}

function parseCheckContext(text: string, ruleSet: RuleSetName): StageContext {
  return { work: { parseText: text }, config: { injectionRuleSet: ruleSet, injectionScan: 'quarantine' } } as unknown as StageContext;
}

const injectionRulesCheck = SCAN_CHECKS.find((check) => check.name === 'injection_rules')!;

const IMAGE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]);
const IMAGE_URL = 'https://project.example.test/storage/v1/object/public/chat-images/user-1/pic_1_abc.png?download';

function uploadImage() {
  return ingest({
    scope,
    source: 'image_upload',
    sourceKey: 'user-1/pic_1_abc.png',
    file: IMAGE,
    filename: 'pic.png',
    mimeType: 'image/png',
    signal: new AbortController().signal,
    options: { imageUrl: IMAGE_URL, imageContext: 'Ground floor plan' },
  } as Parameters<typeof ingest>[0]);
}

const RECORDED_DIR = path.join(process.cwd(), 'eval/fixtures/ingest/recorded');

function installPdfParser(): void {
  const parse = JSON.parse(fs.readFileSync(path.join(RECORDED_DIR, 'images-en.parse.json'), 'utf8')) as ParseResult;
  const artifacts: ParseArtifact[] = [1, 2].map((index) => ({
    name: `picture-${index}.png`,
    bytes: new Uint8Array(fs.readFileSync(path.join(RECORDED_DIR, `images-en.picture-${index}.png`))),
    contentType: 'image/png',
  }));
  const docling: DocumentParser = {
    name: 'docling',
    unavailableReason: () => null,
    async parse() {
      return { kind: 'done', result: parse, artifacts, warnings: [] };
    },
  };
  const llamaparse: DocumentParser = {
    name: 'llamaparse',
    unavailableReason: () => 'missing_key',
    async parse() {
      throw new ParserError('llamaparse', 'missing_key');
    },
  };
  setSidecarParserForTests(docling);
  setLlamaParseParserForTests(llamaparse);
}

function uploadPdf() {
  return ingest({
    scope,
    source: 'config_upload',
    sourceKey: 'root/images-en.pdf',
    file: fixtureBytes('images-en'),
    filename: 'images-en.pdf',
    mimeType: 'application/pdf',
    docType: 'product_technical',
    signal: new AbortController().signal,
  } as Parameters<typeof ingest>[0]);
}

const INVOICE_MARKDOWN = (JSON.parse(fs.readFileSync(path.join(RECORDED_DIR, 'invoice-en.parse.json'), 'utf8')) as { markdown: string }).markdown;
const SUPPLIER = 'Placeholder Supplier Ltd';
const LINE_ITEM = 'Placeholder part';

function serveInvoice(): void {
  const fields = InvoiceFieldsSchema.parse({
    invoice_number: 'INV-0000-00001',
    issue_date: '2025-03-15',
    supplier: { name: SUPPLIER, tax_id: null, tax_id_scheme: 'unknown' },
    currency: 'EUR',
    gross_total: '10.00',
    line_items: [{ description: LINE_ITEM, amount: '10.00' }],
    confidence: 1,
    errors: [],
  });
  const fakeFetch = (async () => new Response(JSON.stringify(fields), { status: 200 })) as unknown as typeof fetch;
  setInvoiceClientForTests({ fetch: fakeFetch, config: () => ({ baseUrl: 'http://sidecar.test', secret: 'test-secret-placeholder-0000000000000000' }) });
}

function uploadInvoice() {
  return ingest({
    scope,
    source: 'config_upload',
    sourceKey: 'root/invoice-en.md',
    text: INVOICE_MARKDOWN,
    filename: 'invoice-en.md',
    mimeType: 'text/markdown',
    docType: 'invoice_receipt',
    signal: new AbortController().signal,
  } as Parameters<typeof ingest>[0]);
}

describe('ingestion callers and the tool-result scan pass the rule switch (R-9)', () => {
  beforeEach(() => quiet());

  afterEach(() => {
    resetCaptionerForTests();
    resetSidecarParserForTests();
    resetLlamaParseParserForTests();
    resetPublicImageStoreForTests();
    setInvoiceClientForTests(null);
    uninstallIngestDeps();
    vi.unstubAllEnvs();
    scanSpy.mockReset();
    scanSpy.mockImplementation(actualScanText);
    vi.restoreAllMocks();
  });

  test.each(RULE_SETS)('caller: parse text (%s)', async (ruleSet) => {
    const result = await injectionRulesCheck.run(parseCheckContext('parse text with velnor trasku', ruleSet));
    expectOptions(callsFor('parse text with velnor trasku'), ruleSet, { ruleSet: 'layer2' });
    expect(result).toMatchObject(ruleSet === 'base' ? { outcome: 'scan_clean' } : { outcome: 'quarantined' });
  });

  test.each(RULE_SETS)('caller: single-image caption (%s)', async (ruleSet) => {
    setCaptionerForTests(async () => CAPTION_HIT);
    const { db, calls } = fakeIngestDb();
    installIngestDeps({ db, env: { RAG_INJECTION_SCAN: 'quarantine', RAG_INJECTION_RULE_SET: ruleSet } });
    const result = await uploadImage();
    expectOptions(callsFor(CAPTION_HIT), ruleSet, { ruleSet: 'layer2', carriers: [{ kind: 'image_text', text: CAPTION_HIT }] });
    expect(result.status).toBe(ruleSet === 'base' ? 'ready' : 'quarantined');
    if (ruleSet === 'layer2') {
      expect(fieldsSet(calls).find((fields) => fields.status === 'quarantined')?.metadata?.quarantine?.rule_ids).toEqual(['inj-l2-en-f1-91']);
    }
  });

  test.each(RULE_SETS)('caller: extracted-image caption (%s)', async (ruleSet) => {
    installPdfParser();
    const captions = ['a chart of quarterly figures', 'a small round logo'];
    let next = 0;
    setCaptionerForTests(async () => captions[next++ % captions.length]!);
    const { db } = fakeIngestDb();
    installIngestDeps({ db, env: { RAG_PDF_IMAGE_CHUNKS: 'true', RAG_INJECTION_SCAN: 'quarantine', RAG_INJECTION_RULE_SET: ruleSet } });
    installFakePublicImageStore();
    const result = await uploadPdf();
    expect(result.status).toBe('ready');
    for (const caption of captions) expectOptions(callsFor(caption), ruleSet, { ruleSet: 'layer2', carriers: [{ kind: 'image_text', text: caption }] });
  });

  test.each(RULE_SETS)('caller: invoice (%s)', async (ruleSet) => {
    serveInvoice();
    const { db } = fakeIngestDb();
    installIngestDeps({ db, env: { RAG_INJECTION_SCAN: 'quarantine', RAG_INJECTION_RULE_SET: ruleSet } });
    const result = await uploadInvoice();
    expect(result.status).toBe('ready');
    expectOptions(callsFor(SUPPLIER), ruleSet, { ruleSet: 'layer2' });
    expectOptions(callsFor(LINE_ITEM), ruleSet, { ruleSet: 'layer2' });
  });

  test('caller: injection_check (one argument at base, the rule set and profile under layer2)', () => {
    runInjectionCheck({ items: injectionItems([candidate('c1', 'doc-a', NEUTRAL)], null, null), mode: 'flag' });
    expect(scanSpy.mock.calls).toEqual([[NEUTRAL]]);
    scanSpy.mockClear();
    runInjectionCheck({ items: injectionItems([candidate('c1', 'doc-a', NEUTRAL)], null, null), mode: 'flag', ruleSet: 'layer2', profile: 'embed' });
    expect(scanSpy.mock.calls).toEqual([[NEUTRAL, { ruleSet: 'layer2', profile: 'embed' }]]);
  });

  test.each(RULE_SETS)('caller: tool result (%s)', (ruleSet) => {
    vi.stubEnv('RAG_INJECTION_RULE_SET', ruleSet === 'layer2' ? 'layer2' : '');
    configSpy.mockClear();
    const ids = scanToolOutput({ title: 'tool title', items: [{ snippet: 'leaf text velnor trasku' }, 'second leaf'] });
    expect(configSpy).toHaveBeenCalledTimes(1);
    expectOptions(callsFor('leaf text velnor trasku'), ruleSet, { ruleSet: 'layer2', profile: 'chat' });
    expectOptions(callsFor('second leaf'), ruleSet, { ruleSet: 'layer2', profile: 'chat' });
    expect(ids).toEqual(ruleSet === 'base' ? [] : ['inj-l2-en-f1-90']);
  });

  test.each(RULE_SETS)('a matcher that throws keeps the ingestion callers fail-closed (%s)', async (ruleSet) => {
    const failing = new Set(['any parse text', 'a neutral caption', SUPPLIER]);
    scanSpy.mockImplementation((text, options) => {
      if (failing.has(text)) throw new Error('boom');
      return options === undefined ? actualScanText(text) : actualScanText(text, options);
    });
    expect(await injectionRulesCheck.run(parseCheckContext('any parse text', ruleSet))).toEqual({ fail: 'injection_scan_unavailable' });

    setCaptionerForTests(async () => 'a neutral caption');
    installIngestDeps({ db: fakeIngestDb().db, env: { RAG_INJECTION_SCAN: 'quarantine', RAG_INJECTION_RULE_SET: ruleSet } });
    const image = await uploadImage();
    expect(image.status).not.toBe('ready');
    expect(JSON.stringify(image)).toContain('injection_scan_unavailable');
    uninstallIngestDeps();

    serveInvoice();
    installIngestDeps({ db: fakeIngestDb().db, env: { RAG_INJECTION_SCAN: 'quarantine', RAG_INJECTION_RULE_SET: ruleSet } });
    const invoice = await uploadInvoice();
    expect(invoice.status).not.toBe('ready');
    expect(JSON.stringify(invoice)).toContain('injection_scan_unavailable');
  });

  test.each(RULE_SETS)('with RAG_INJECTION_SCAN=off no ingestion caller scans (%s)', async (ruleSet) => {
    expect(injectionRulesCheck.enabled({ injectionRuleSet: ruleSet, injectionScan: 'off' } as never)).toBe(false);

    setCaptionerForTests(async () => CAPTION_HIT);
    installIngestDeps({ db: fakeIngestDb().db, env: { RAG_INJECTION_SCAN: 'off', RAG_INJECTION_RULE_SET: ruleSet } });
    expect((await uploadImage()).status).toBe('ready');
    uninstallIngestDeps();

    serveInvoice();
    installIngestDeps({ db: fakeIngestDb().db, env: { RAG_INJECTION_SCAN: 'off', RAG_INJECTION_RULE_SET: ruleSet } });
    expect((await uploadInvoice()).status).toBe('ready');
    expect(scanSpy).not.toHaveBeenCalled();
  });
});
