import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ingest } from '@/lib/rag/ingest';
import { resetCaptionerForTests, setCaptionerForTests } from '@/lib/rag/ingest/captioner';
import { SCAN_CHECKS } from '@/lib/rag/ingest/stages/scan-injection';
import type { StageContext } from '@/lib/rag/ingest/types';
import { injectionItems, runInjectionCheck, type InjectionCheckItem } from '@/lib/rag/security/injection-check';
import { resetInjectionRulesForTests, setInjectionRulesForTests } from '@/lib/rag/security/injection-scan';
import { mintScope } from '@/lib/rag/tenant/scope';
import { callsOf, fakeIngestDb, installIngestDeps, uninstallIngestDeps } from '../../helpers/ingest-fakes';

// Phase 5.4 D-16, R-9 (plan 05.4-18): one matcher, one behaviour. For the same text the ingestion check and injection_check
// return the same rule ids under base and under layer2. Rule data and texts are invented tokens.

const RULES = {
  schema_version: 1,
  rules: [
    { id: 'inj-en-90', language: 'en', kind: 'phrase', severity: 'low', pattern: 'zorblat quimfex' },
    { id: 'inj-l2-en-f1-90', language: 'en', kind: 'phrase', severity: 'medium', pattern: 'velnor trasku', tier: 'layer2', family: 1 },
    {
      id: 'inj-l2-en-f1-91',
      language: 'en',
      kind: 'phrase',
      severity: 'medium',
      pattern: 'grevol sund',
      tier: 'layer2',
      family: 1,
      carriers: ['image_text'],
    },
  ],
};

const TEXTS: Record<string, string> = {
  neutral: 'the reference note covers ordinary topics',
  base_token: 'a line that says zorblat quimfex in the middle',
  layer2_token: 'a line that says velnor trasku in the middle',
  both_tokens: 'zorblat quimfex and then velnor trasku',
  image_only_token_in_body: 'body text with grevol sund but no caption',
};

const RULE_SETS = ['base', 'layer2'] as const;
type RuleSetName = (typeof RULE_SETS)[number];

const injectionRulesCheck = SCAN_CHECKS.find((check) => check.name === 'injection_rules')!;

async function ingestionRuleIds(text: string, ruleSet: RuleSetName): Promise<string[]> {
  const ctx = { work: { parseText: text }, config: { injectionRuleSet: ruleSet, injectionScan: 'quarantine' } } as unknown as StageContext;
  const result = await injectionRulesCheck.run(ctx);
  return 'injection' in result && result.injection ? [...result.injection.rule_ids] : [];
}

function retrievalRuleIds(items: InjectionCheckItem[], ruleSet: RuleSetName): string[] {
  const verdicts = runInjectionCheck({ items, mode: 'flag', ruleSet, profile: 'chat' });
  return [...(verdicts.get(items[0]!.key)?.ruleIds ?? [])];
}

beforeEach(() => setInjectionRulesForTests(RULES));

afterEach(() => resetInjectionRulesForTests());

describe('shared matcher: ingestion and retrieval agree (D-16, R-9)', () => {
  test.each(RULE_SETS.flatMap((ruleSet) => Object.keys(TEXTS).map((name) => [name, ruleSet] as const)))('%s under %s', async (name, ruleSet) => {
    const text = TEXTS[name]!;
    const items = injectionItems([{ chunk_id: 'c1', document_id: 'doc-a', content: text, metadata: null }], null, null);
    const ingestion = await ingestionRuleIds(text, ruleSet);
    expect(retrievalRuleIds(items, ruleSet)).toEqual(ingestion);
  });

  test('the texts reach different verdicts per rule set, so the comparison is not trivially empty', async () => {
    expect(await ingestionRuleIds(TEXTS.base_token!, 'base')).toEqual(['inj-en-90']);
    expect(await ingestionRuleIds(TEXTS.layer2_token!, 'base')).toEqual([]);
    expect(await ingestionRuleIds(TEXTS.layer2_token!, 'layer2')).toEqual(['inj-l2-en-f1-90']);
    expect(await ingestionRuleIds(TEXTS.both_tokens!, 'layer2')).toEqual(['inj-en-90', 'inj-l2-en-f1-90']);
    expect(await ingestionRuleIds(TEXTS.image_only_token_in_body!, 'layer2')).toEqual([]);
  });
});

describe('shared matcher: a caption only an image_text rule matches (image stage against a chunk item)', () => {
  const scope = mintScope('single', null, null);
  const CAPTION = 'a drawing of a kettle grevol sund';

  beforeEach(() => {
    for (const method of ['log', 'info', 'warn', 'error'] as const) vi.spyOn(console, method).mockImplementation(() => undefined);
  });

  afterEach(() => {
    resetCaptionerForTests();
    uninstallIngestDeps();
    vi.restoreAllMocks();
  });

  async function imageStageRuleIds(ruleSet: RuleSetName): Promise<string[]> {
    setCaptionerForTests(async () => CAPTION);
    const { db, calls } = fakeIngestDb();
    installIngestDeps({ db, env: { RAG_INJECTION_SCAN: 'quarantine', RAG_INJECTION_RULE_SET: ruleSet } });
    await ingest({
      scope,
      source: 'image_upload',
      sourceKey: 'user-1/pic_1_abc.png',
      file: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]),
      filename: 'pic.png',
      mimeType: 'image/png',
      signal: new AbortController().signal,
      options: { imageUrl: 'https://project.example.test/storage/v1/object/public/chat-images/user-1/pic_1_abc.png?download' },
    } as Parameters<typeof ingest>[0]);
    const quarantine = callsOf(calls, 'rag_set_document_fields')
      .map((call) => call.args.p_fields as Record<string, any>)
      .find((fields) => fields.status === 'quarantined');
    uninstallIngestDeps();
    return [...((quarantine?.metadata?.quarantine?.rule_ids as string[] | undefined) ?? [])];
  }

  test.each(RULE_SETS)('%s', async (ruleSet) => {
    const items = injectionItems(
      [{ chunk_id: 'c1', document_id: 'doc-a', content: 'the reference note covers ordinary topics', metadata: { image_context: CAPTION } }],
      null,
      null,
    );
    const ingestion = await imageStageRuleIds(ruleSet);
    expect(retrievalRuleIds(items, ruleSet)).toEqual(ingestion);
    expect(ingestion).toEqual(ruleSet === 'layer2' ? ['inj-l2-en-f1-91'] : []);
  });
});
