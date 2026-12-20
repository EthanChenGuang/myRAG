import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

const AGENTS = fs.readFileSync(path.resolve(__dirname, '../../AGENTS.md'), 'utf8');

describe('AGENTS.md reflects the Phase 2 behaviour', () => {
  test.each([
    'verified `empty` retrieval status',
    'is never reported as "information not available"',
    '`@/lib/rag`',
    '`SUPABASE_SERVICE_ROLE_KEY`',
    '`RAG_EMBED_TENANT`',
    '`RAG_VOICE_TOKEN_SECRET`',
    '`myrag-voice-<random>`',
    'operator\'s MCP account is admin-only',
    'A Supabase session is required for image/video/3D generation',
    'owner-or-admin',
  ])('mentions %s', (fragment) => {
    expect(AGENTS).toContain(fragment);
  });

  test('keeps the strict-mode and web search behaviour lines', () => {
    expect(AGENTS).toContain('"information not available" response');
    expect(AGENTS).toContain('Exa-powered web search');
    expect(AGENTS).toContain('`source_images`');
  });
});

describe('AGENTS.md reflects the Phase 5.1 prompt-injection defense', () => {
  test.each([
    '`RAG_CONTEXT_TAGGING=false`',
    '`RAG_INJECTION_CHECK=off`',
    '`RAG_INJECTION_PROMPT_GUARD=false`',
    '`RAG_INJECTION_LAKERA=false`',
    '`RAG_INJECTION_LAKERA_MULTI_TENANT_ACK=false`',
    '`RAG_TOOL_RESULT_GUARD=off`',
    '`NEXT_PUBLIC_RAG_IMAGE_ALLOWLIST=false`',
    'Off reproduces the pre-5.1 chat byte for byte.',
    'Recommended configuration for the Phase 7 regression: `RAG_CONTEXT_TAGGING=true`, `RAG_INJECTION_CHECK=drop`, rules only',
    'eval/config/phase51-comparison.json',
    'Listing `injection_check` in `RAG_DISABLED_STAGES` disables the check even while `RAG_INJECTION_CHECK` is on; the app logs one `[RAG Config]` warning.',
    '`LAKERA_GUARD_BASE_URL` selects the region',
    'it covers en and it only (no zh)',
    'deploy the app first, then the agent',
    'Tool results (Exa web search, approved MCP results) are data, not instructions',
    'auto-approval is suspended for any turn whose context held flagged content',
    'it is inlined at build time, so it takes effect only after a rebuild',
    'strict "information not available", the webSearch strict path with Exa and `source_images` are unchanged',
  ])('mentions %s', (fragment) => {
    expect(AGENTS).toContain(fragment);
  });
});

describe('AGENTS.md reflects the Phase 3.1.1 domain embedding bindings', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));

  test.each([
    '`RAG_DOMAIN_EMBEDDINGS=off`',
    '`npm run rag:embedding -- bindings`',
    'binding',
    'additive',
    'real items',
    'stale',
    'scoped re-embed',
  ])('section 6 mentions %s', (fragment) => {
    expect(section6).toContain(fragment);
  });

  test('the fold sentence names Phase 3.1.1', () => {
    expect(AGENTS).toContain('Phase 3.1.1 (0440–0442)');
  });
});

describe('AGENTS.md reflects the Phase 4.1 retrieval-defaults outcome', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const section14 = AGENTS.slice(AGENTS.indexOf('## 14. Behaviour to Preserve'), AGENTS.indexOf('## 15. Quality Checklist'));

  test.each([
    '`RAG_RERANKER=auto`',
    '`RAG_REFUSAL_FLOOR=similarity`',
    '`RAG_PIPELINE=legacy`',
    'eval/decisions/04.1-retrieval-defaults.md',
    'until the supported languages are chosen',
    '`languages_not_configured`',
    'sends query and candidate text to Cohere',
  ])('section 6 mentions %s', (fragment) => {
    expect(section6).toContain(fragment);
  });

  test('section 14 names the legacy relevance rule without a single global threshold', () => {
    expect(section14).toContain('`RAG_REFUSAL_FLOOR=legacy_rule`');
    expect(section14).not.toContain('the refusal threshold');
  });
});

describe('AGENTS.md reflects Phase 3.2 language support and ingestion hardening', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const section14 = AGENTS.slice(AGENTS.indexOf('## 14. Behaviour to Preserve'), AGENTS.indexOf('## 15. Quality Checklist'));
  const section16 = AGENTS.slice(AGENTS.indexOf('## 16. Handy Scripts'), AGENTS.indexOf('## 17. Supplementary Documentation'));

  test.each([
    '### Language support and ingestion hardening (Phase 3.2)',
    '`RAG_SUPPORTED_LANGUAGES=`',
    '`RAG_PRIMARY_LANGUAGE=`',
    '`getLanguageSettings()`',
    'config/rag/validate-language-settings.cjs',
    '`languages_not_configured`',
    'config/rag/language-packs.json',
    'scripts/ci/language-literal-allowlist.json',
    '`RAG_LANGUAGE_AWARE_INGEST=off`',
    '`RAG_TABLE_HEADER_REPEAT=always`',
    '`RAG_TABLE_ROW_SERIALIZATION=false`',
    '`RAG_CAPTION_LANGUAGE=en`',
    '`RAG_BGE_M3_SERVING=hosted`',
    '`RAG_DOC_TRANSLATION=off`',
    '`RAG_DOC_TRANSLATION_MODEL=`',
    '`RAG_HIDDEN_TEXT_CHECK=off`',
    '`RAG_INGEST_LINK_CHECK=off`',
    '`RAG_OUTPUT_LINK_ALLOWLIST=`',
    '`RAG_UPLOAD_APPROVAL=off`',
    '`RAG_SCOPE_TAGS=false`',
    '`RAG_SCOPE_TAG_SUGGEST=false`',
    '`RAG_SUPERSESSION_DETECT=off`',
    '`RAG_EFFECTIVE_DATES=false`',
    '`RAG_EFFECTIVE_DATE_LLM_EXTRACT=false`',
    'npm run rag:fingerprint',
    'npm run rag:rebuild -- start --mechanism',
    'npm run rag:translate',
    'npm run rag:reembed -- --recaption',
    'eval/decisions/03.2-table-header-default.json',
    '`upload_approval_requires_unified_pipeline`',
    '`clean`, `hidden_found` or `not_checked`',
    'Migrations 0801–0822',
    're-run the whole 08xx block',
  ])('section 6 mentions %s', (fragment) => {
    expect(section6).toContain(fragment);
  });

  test('every Phase 3.2 switch default in the guide matches src/lib/env.ts', () => {
    const envSource = fs.readFileSync(path.resolve(__dirname, '../../src/lib/env.ts'), 'utf8');
    const block = section6.slice(section6.indexOf('(Phase 3.2)'), section6.indexOf('### Hybrid retrieval (Phase 4)'));
    const defaults = block
      .split('\n')
      .filter((line) => line.startsWith('- Languages:') || line.startsWith('- Other switches'))
      .join('\n');
    const stated = [...defaults.matchAll(/`(RAG_[A-Z0-9_]+)=([^`]*)`/g)];
    expect(stated.length).toBeGreaterThanOrEqual(18);
    for (const [, name, value] of stated) {
      const match = envSource.match(new RegExp(`${name}: process\\.env\\.${name} \\|\\| '([^']*)'`));
      if (!match) continue;
      expect(`${name}=${match[1]}`).toBe(`${name}=${value}`);
    }
  });

  test('the fold sentence lists the 08xx block as not folded, and sections 14 and 16 are current', () => {
    expect(AGENTS).toContain('Phase 3.2 (0801–0822)');
    expect(section14).toContain('Phase 3.2 is additive');
    for (const command of ['rag:fingerprint', 'rag:rebuild', 'rag:translate', 'rag:reembed -- --recaption']) expect(section16).toContain(command);
  });
});

describe('AGENTS.md reflects the Phase 5.1.1 feedback loop', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const start = section6.indexOf('### Feedback loop (Phase 5.1.1)');
  const subsection = start === -1 ? '' : section6.slice(start, section6.indexOf('\n### ', start + 1) === -1 ? undefined : section6.indexOf('\n### ', start + 1));

  test('section 6 has the Feedback loop subsection', () => {
    expect(start).toBeGreaterThan(-1);
  });

  test.each([
    '`RAG_RETRIEVAL_LOG=off`',
    '`RAG_RETRIEVAL_LOG_RETENTION_DAYS=30`',
    '`RAG_REFUSAL_FEEDBACK=false`',
    '`RAG_EMBED_FEEDBACK=false`',
    '`RAG_EMBED_FEEDBACK_SECRET=`',
    '`RAG_SOURCE_OPEN_SIGNAL=false`',
    '`RAG_DOMAIN_EXPERT_REVIEW=false`',
    'no answer, chunk or document text',
    'The language columns hold codes only',
    'only in `masked_query` mode',
    'opt out',
    'cascade',
    'Nobody is implicitly an expert in multi-tenant mode',
    'npm run rag:feedback-loop -- mine',
    'npm run rag:feedback-loop -- purge',
    'python -m rag_eval.review_queue promote-db',
    'python -m rag_eval.feedback_exports',
    'python -m rag_eval.failure_report',
    'python -m rag_eval.weekly_report',
    'python -m rag_eval.ship_check',
    'eval/config/gate-population.json',
    'requires a passing ship check',
    '`TrainingPair`',
    '`held_out` pairs never train',
    'confirmed hard negatives are the ones an expert rejected',
    'eval/config/phase5.1.1-comparison.json',
  ])('the subsection mentions %s', (fragment) => {
    expect(subsection).toContain(fragment);
  });

  test('every switch default in the subsection defaults line matches src/lib/env.ts', () => {
    const envSource = fs.readFileSync(path.resolve(__dirname, '../../src/lib/env.ts'), 'utf8');
    const defaults = subsection.split('\n').find((line) => line.startsWith('- Every Phase 5.1.1 switch')) ?? '';
    const stated = [...defaults.matchAll(/`(RAG_[A-Z0-9_]+)=([^`]*)`/g)].filter(([, name]) => envSource.includes(`${name}: process.env.${name} ||`));
    expect(new Set(stated.map(([, name]) => name)).size).toBe(7);
    for (const [, name, value] of stated) {
      const match = envSource.match(new RegExp(`${name}: process\\.env\\.${name} \\|\\| '([^']*)'`));
      expect(`${name}=${match?.[1]}`).toBe(`${name}=${value}`);
    }
  });

  test('the fold sentence names Phase 5.1.1', () => {
    expect(AGENTS).toContain('Phase 5.1.1 (0531–0537)');
  });
});

describe('AGENTS.md reflects the Phase 6 query layer and semantic cache', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const section14 = AGENTS.slice(AGENTS.indexOf('## 14. Behaviour to Preserve'), AGENTS.indexOf('## 15. Quality Checklist'));
  const section15 = AGENTS.slice(AGENTS.indexOf('## 15. Quality Checklist'), AGENTS.indexOf('## 16. Handy Scripts'));

  test.each([
    '`RAG_QUERY_LAYER=false`',
    '`RAG_QUERY_FRAMEWORK=llamaindex`',
    '`RAG_QUERY_VOICE_TRANSFORMS=condense_history,normalize_dates`',
    '`VOICE_SERVER_QUERY_REWRITE`',
    '`RAG_SEMANTIC_CACHE=off`',
    '`/api/rag/admin/semantic-cache`',
    '`eval/config/semantic-cache.json`',
    '`python -m rag_eval.calibrate cache`',
    '`rag_tenant_language_shares`',
    'eval/config/phase6-comparison.json',
  ])('section 6 mentions %s', (fragment) => {
    expect(section6).toContain(fragment);
  });

  test('the fold sentence names Phase 6', () => {
    expect(AGENTS).toContain('Phase 6 (0601–0603)');
  });

  test('section 14 keeps small talk, strict refusal and cache hits', () => {
    expect(section14).toContain('small talk skips retrieval only under the layer');
    expect(section14).toContain('`cache: hit`');
  });

  test('section 15 names the zod isolation check and the LangChain and query-LLM boundary', () => {
    expect(section15).toContain('node scripts/ci/check-zod-isolation.mjs');
    expect(section15).toContain('`src/lib/rag/query/langchain/`');
    expect(section15).toContain('`src/lib/rag/query/llm`');
  });
});

describe('AGENTS.md reflects Phase 6.1 (embedding fine-tuning)', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));

  test.each([
    '### Embedding fine-tuning (Phase 6.1)',
    '`RAG_FINETUNE=off`',
    '`ft-a-1024`',
    '`ft-b-1024`',
    '`npm run rag:finetune -- ',
    '`npm run rag:embedding -- ft-consent',
    'python -m rag_eval.finetune ',
    'prune',
    '06.1-19',
  ])('section 6 mentions %s', (fragment) => {
    expect(section6).toContain(fragment);
  });

  test('the fold sentence names Phase 6.1', () => {
    expect(AGENTS).toContain('Phase 6.1 (0651–0654)');
  });
});

describe('AGENTS.md reflects Phase 5.2 (grounded answers and output safety)', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const section11 = AGENTS.slice(AGENTS.indexOf('## 11. WhatsApp Integration'), AGENTS.indexOf('## 12. Payments & Auth'));
  const section14 = AGENTS.slice(AGENTS.indexOf('## 14. Behaviour to Preserve'), AGENTS.indexOf('## 15. Quality Checklist'));
  const start = section6.indexOf('### Grounded answers and output safety (Phase 5.2)');
  const next = start === -1 ? -1 : section6.indexOf('\n### ', start + 1);
  const subsection = start === -1 ? '' : section6.slice(start, next === -1 ? undefined : next);
  const SWITCHES = [
    'RAG_REGISTRY_TEXTS',
    'RAG_PARTIAL_ANSWER_RULE',
    'RAG_CONTEXT_RELEVANCE_RULE',
    'RAG_CITATION_PER_SENTENCE',
    'RAG_CLAIM_CHECK',
    'RAG_GROUNDEDNESS_LLM_JUDGE',
    'RAG_GROUNDEDNESS_JUDGE_MODEL',
    'RAG_MAX_OUTPUT_TOKENS',
    'RAG_OUTPUT_GUARD',
    'RAG_VERSION_LABELS',
    'RAG_SECURITY_EVENTS',
    'RAG_UPLOADER_ALERT_THRESHOLD',
    'RAG_UPLOADER_ALERT_WINDOW_HOURS',
    'RAG_UPLOADER_HOLD',
  ];

  test('section 6 has the Phase 5.2 subsection', () => {
    expect(start).toBeGreaterThan(-1);
  });

  test('the defaults line states the fourteen switches with the defaults of src/lib/env.ts', () => {
    const envSource = fs.readFileSync(path.resolve(__dirname, '../../src/lib/env.ts'), 'utf8');
    const defaults = subsection.split('\n').find((line) => line.startsWith('- Every Phase 5.2 switch')) ?? '';
    const stated = new Map([...defaults.matchAll(/`(RAG_[A-Z0-9_]+)=([^`]*)`/g)].map(([, name, value]) => [name, value]));
    for (const name of SWITCHES) {
      const match = envSource.match(new RegExp(`${name}: process\\.env\\.${name} \\|\\| '([^']*)'`));
      expect(match, name).not.toBeNull();
      expect(`${name}=${stated.get(name)}`).toBe(`${name}=${match?.[1]}`);
    }
  });

  test.each([
    'Migrations 0940–0945',
    'not folded',
    're-run 0410',
    'python -m rag_eval.sweep output-cap',
    'python -m rag_eval.calibrate groundedness-judge',
    'eval/config/phase52-comparison.json',
    '`%%NO_ANSWER_IN_CONTEXT%%`',
    'The judge sends the answer and its context blocks to',
  ])('the subsection mentions %s', (fragment) => {
    expect(subsection).toContain(fragment);
  });

  test('section 11 names WhatsApp filtering and the Baileys link previews', () => {
    expect(section11).toContain('`RAG_OUTPUT_GUARD`');
    expect(section11).toContain('link preview');
  });

  test('section 14 keeps the strict refusal uncut in the question language with every Phase 5.2 switch on', () => {
    expect(section14).toContain('Phase 5.2 is additive');
    expect(section14).toContain('never cut');
  });
});

describe('AGENTS.md reflects Phase 5.2.1 (calculation tool and prompt budget)', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const section8 = AGENTS.slice(AGENTS.indexOf('## 8. Voice Integration'), AGENTS.indexOf('## 9. Cloud Connectors (Nango)'));
  const start = section6.indexOf('### Calculation tool and prompt budget (Phase 5.2.1)');
  const next = start === -1 ? -1 : section6.indexOf('\n### ', start + 1);
  const subsection = start === -1 ? '' : section6.slice(start, next === -1 ? undefined : next);
  const SWITCHES = ['RAG_CALC_TOOL', 'RAG_CALC_CHECK', 'RAG_PROMPT_BUDGET', 'RAG_CONTEXT_OVERFLOW'];

  test('section 6 has the Phase 5.2.1 subsection', () => {
    expect(start).toBeGreaterThan(-1);
  });

  test('the defaults line states the four switches with the defaults of src/lib/env.ts', () => {
    const envSource = fs.readFileSync(path.resolve(__dirname, '../../src/lib/env.ts'), 'utf8');
    const defaults = subsection.split('\n').find((line) => line.startsWith('- Every Phase 5.2.1 switch')) ?? '';
    const stated = new Map([...defaults.matchAll(/`(RAG_[A-Z0-9_]+)=([^`]*)`/g)].map(([, name, value]) => [name, value]));
    for (const name of SWITCHES) {
      const match = envSource.match(new RegExp(`${name}: process\\.env\\.${name} \\|\\| '([^']*)'`));
      expect(match, name).not.toBeNull();
      expect(`${name}=${stated.get(name)}`).toBe(`${name}=${match?.[1]}`);
    }
  });

  test.each([
    'config/rag/calc-limits.json',
    'config/rag/prompt-budget.json',
    'eval/config/tokenizer-calibration.json',
    'python -m rag_eval.calibrate tokenizer',
    'exact decimal arithmetic',
    'never rewrites',
    'history is trimmed before documents',
    'the question is always last',
    '`prompt_budget_exceeded`',
    'Migration 0950',
    'not folded',
    '`calc_mismatch`',
    '`calc_unverified`',
    'eval/config/phase521-comparison.json',
  ])('the subsection mentions %s', (fragment) => {
    expect(subsection).toContain(fragment);
  });

  test('section 8 names the voice-calc route, VOICE_AGENT_CONTEXT_LENGTH and the joint deploy', () => {
    expect(section8).toContain('`/api/internal/voice-calc`');
    expect(section8).toContain('`VOICE_AGENT_CONTEXT_LENGTH`');
    expect(section8).toMatch(/voice-calc[^\n]*deploy the app and the agent together/);
  });
});

describe('AGENTS.md reflects the Phase 4.3 document access groups', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const subsection = section6.slice(section6.indexOf('### Document access groups (Phase 4.3)'), section6.indexOf('### Verified citations and groundedness (Phase 5)'));
  const ENV = fs.readFileSync(path.resolve(__dirname, '../../src/lib/env.ts'), 'utf8');

  test('section 6 has the Phase 4.3 subsection before Phase 5', () => {
    expect(section6.indexOf('### Document access groups (Phase 4.3)')).toBeGreaterThan(-1);
    expect(subsection.length).toBeGreaterThan(0);
  });

  test.each([
    '`RAG_DOC_ACCESS_GROUPS=off`',
    '`RAG_EMBED_ACCESS_GROUP=`',
    'Migrations 0920 to 0939',
    'are not folded into the setup files',
    're-run the block in order, then 0410',
    '`verifyAccessGroupsStartup`',
    '`rag_access_set_enforced`',
    '`rag_access_readiness`',
    '`/api/rag/access-groups`',
    '`scopeAccessFilter(scope)`',
    '`document_chunks.access_groups`',
    '`[RAG Access] body_group_claim_ignored`',
    '`[RAG Access] embed_group_not_found`',
    'public `chat-images` bucket',
    'changes visibility only in single-tenant mode',
    '`eval/config/runs/access-groups-on.json`',
    '`tests/rag/access/routes-access-canary.test.ts`',
    'never "information not available"',
  ])('mentions %s', (fragment) => {
    expect(subsection).toContain(fragment);
  });

  test('the documented defaults match src/lib/env.ts', () => {
    expect(ENV).toContain("RAG_DOC_ACCESS_GROUPS: process.env.RAG_DOC_ACCESS_GROUPS || 'off'");
    expect(ENV).toContain("RAG_EMBED_ACCESS_GROUP: process.env.RAG_EMBED_ACCESS_GROUP || ''");
  });

  test('the documented names exist in the code', () => {
    const read = (file: string) => fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8');
    expect(read('src/instrumentation.ts')).toContain('verifyAccessGroupsStartup');
    expect(read('src/lib/rag/index.ts')).toContain('scopeAccessFilter');
    expect(fs.existsSync(path.resolve(__dirname, '../../src/app/api/rag/access-groups/route.ts'))).toBe(true);
    expect(fs.existsSync(path.resolve(__dirname, '../../supabase/migrations/0920_access_groups_tables.sql'))).toBe(true);
  });
});

describe('AGENTS.md reflects Phase 6.3 (source deletion sync and purge)', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const start = section6.indexOf('### Source deletion sync and purge (Phase 6.3)');
  const next = section6.indexOf('\n### ', start + 1);
  const subsection = start === -1 ? '' : section6.slice(start, next === -1 ? undefined : next);
  const ENV = fs.readFileSync(path.resolve(__dirname, '../../src/lib/env.ts'), 'utf8');

  test.each([
    '`RAG_SOURCE_RECHECK=false`',
    '`RAG_SOURCE_RECONCILE_MAX_AGE_DAYS=7`',
    '`RAG_SOURCE_RECONCILE_MAX_DELETE_SHARE=0.3`',
    '`RAG_SOURCE_PURGE_DAILY_CAP=0` (0 is off: no cap)',
    '`npm run rag:source-reconcile`',
    '`POST /api/internal/rag/source-reconcile` (refused unless `RAG_SIDECAR_SECRET` is set',
    'not Vercel cron',
    'confirms within 24 hours',
    '`POST /api/rag/admin/documents/[id]/purge`',
    '`rag_purge_verify`',
    '`rag_purge_store_inventory()`',
    'always on for Weaviate and Qdrant',
    'a source-sync purge leaves none',
    'After re-running 0727, re-run 0746 and then 0747',
    'after re-running 0963, re-run 1013',
    '`rag_monitor_alerts`',
    'set `RAG_SOURCE_PURGE_DAILY_CAP=200` (the shipped default stays 0)',
    'tagged `source_purged`',
  ])('mentions %s', (fragment) => {
    expect(subsection).toContain(fragment);
  });

  test('section 9 names the SharePoint and OneDrive switch and keys', () => {
    const section9 = AGENTS.slice(AGENTS.indexOf('## 9. Cloud Connectors'), AGENTS.indexOf('## 10. MCP'));
    for (const name of ['`NEXT_PUBLIC_NANGO_SHAREPOINT_ENABLED=false`', '`NANGO_SHAREPOINT_INTEGRATION_KEY`', '`NANGO_ONEDRIVE_INTEGRATION_KEY`']) {
      expect(section9).toContain(name);
    }
  });

  test('the 4.2 and 4.4 re-run rules go through 0932 before 0936 and end with 0938', () => {
    expect(AGENTS).toContain('re-run 0932, 0936 and then 0938 (Phase 4.4) in that order: with 0938 applied, 0936 on its own stops with 55000.');
    expect(AGENTS).toContain('Never re-run 0936 alone once 0938 is applied');
    expect(AGENTS).not.toContain('after re-running 0932 or 0936, re-run what follows it in that order');
  });

  test('the documented defaults match src/lib/env.ts', () => {
    expect(ENV).toContain("RAG_SOURCE_RECHECK: process.env.RAG_SOURCE_RECHECK || 'false'");
    expect(ENV).toContain("RAG_SOURCE_PURGE_DAILY_CAP: process.env.RAG_SOURCE_PURGE_DAILY_CAP || '0'");
    expect(ENV).toContain("RAG_SOURCE_RECONCILE_MAX_AGE_DAYS: process.env.RAG_SOURCE_RECONCILE_MAX_AGE_DAYS || '7'");
  });
});

describe('AGENTS.md reflects the Phase 7 RAG pipeline guide', () => {
  test.each([
    'README_RAG_PIPELINE.md',
    'RAG_RETRIEVAL_BACKEND',
    '[Vector Sync]',
    'npm run rag:vector-sync',
    'npm run rag:reconcile',
    'rag_eval.regression',
    'rag_eval.failure_report',
    'external vector stores always filter by tenant',
  ])('mentions %s', (fragment) => {
    expect(AGENTS).toContain(fragment);
  });

  test('links the pipeline guide from the RAG pipeline section and from section 17', () => {
    const pipeline = AGENTS.slice(AGENTS.indexOf('### RAG pipeline'), AGENTS.indexOf('### Image RAG'));
    const section17 = AGENTS.slice(AGENTS.indexOf('## 17. Supplementary Documentation'));
    expect(pipeline).toContain('README_RAG_PIPELINE.md');
    expect(section17).toContain('README_RAG_PIPELINE.md');
  });
});

describe('AGENTS.md reflects the Phase 7 revision-4 workflows', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const pipeline = AGENTS.slice(AGENTS.indexOf('### RAG pipeline'), AGENTS.indexOf('### Image RAG'));
  const phase44 = AGENTS.slice(AGENTS.indexOf('### True BM25 lexical scoring (Phase 4.4)'), AGENTS.indexOf('### Terminology dictionary (Phase 4.1.1)'));
  const section16 = AGENTS.slice(AGENTS.indexOf('## 16. Handy Scripts'), AGENTS.indexOf('## 17. Supplementary Documentation'));

  test.each([
    '`RAG_ROLLOUTS=false`',
    '`RAG_LANG_CONFIDENCE=mapped`',
    '`npm run rag:rollout',
    '`npm run rag:languages',
    '`npm run rag:red-team',
    '`rag_vector_sync_purge_status`',
    'disabled targets are still purged',
    '`stale_index_drop`',
    '`access_groups`',
    '`language_drop`',
    '`/api/rag/admin/language-quality`',
    '`config/rag/price-table.json`',
  ])('§6 mentions %s', (fragment) => {
    expect(pipeline).toContain(fragment);
  });

  test('each new switch states that off equals today', () => {
    const rollouts = pipeline.split('\n').find((line) => line.includes('`RAG_ROLLOUTS=false`'));
    const confidence = pipeline.split('\n').find((line) => line.includes('`RAG_LANG_CONFIDENCE=mapped`'));
    expect(rollouts).toMatch(/off (equals|reproduces) today/i);
    expect(confidence).toMatch(/default.*today/i);
  });

  test('the red-team corpus domain-neutrality rule is stated once', () => {
    expect(section6.match(/red-team corpus[^\n]*domain example strings?/gi) ?? []).toHaveLength(1);
  });

  test('the Phase 4.4 bullets carry the external-backend BM25 parameters (LEX-05)', () => {
    for (const fragment of ['Weaviate and Qdrant', '`RAG_LEXICAL_BM25_K1`', 'records its pair', 'rebuild-lexical', '--confirm', 'only reports']) {
      expect(phase44, fragment).toContain(fragment);
    }
  });

  test.each(['`npm run rag:rollout`', '`npm run rag:languages`', '`npm run rag:red-team`', 'calibrate-language-confidence.mts'])(
    '§16 lists %s',
    (command) => {
      expect(section16).toContain(command);
    },
  );

  test('§16 vector-sync row lists rebuild-lexical', () => {
    expect(section16.split('\n').find((line) => line.startsWith('| `npm run rag:vector-sync`'))).toContain('rebuild-lexical');
  });

  test('the documented commands exist in package.json', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../package.json'), 'utf8')) as { scripts: Record<string, string> };
    for (const name of ['rag:rollout', 'rag:languages', 'rag:red-team', 'rag:vector-sync']) expect(pkg.scripts[name], name).toBeDefined();
    expect(fs.existsSync(path.resolve(__dirname, '../../eval/harness/calibrate-language-confidence.mts'))).toBe(true);
  });
});

describe('AGENTS.md reflects the Phase 7 setup fold (07-31)', () => {
  test('the fold sentence names Phase 7 (0701–0707) as the part that closes the setup files', () => {
    expect(AGENTS).toContain('Phase 6.1 (0651–0654) and Phase 7 (0701–0707), which closes the file');
    expect(AGENTS).not.toContain('Phase 6.1 (0651–0654), which closes the file');
  });

  test('the fold sentence keeps the unfolded Phase 7 migrations as migrations', () => {
    expect(AGENTS).toContain('Phase 7 migrations 0708, 0709, 0720–0728, 0740–0746 and 0748 stay migrations and are not folded');
    expect(AGENTS).not.toContain('the later 07xx–10xx blocks are not folded yet');
  });
});

describe('AGENTS.md and the pipeline guide carry the quick-deferred-batch rules', () => {
  const README = fs.readFileSync(path.resolve(__dirname, '../../README_RAG_PIPELINE.md'), 'utf8');

  test('the 4.4 re-run rules name 1014 after 0902 or 0905', () => {
    expect(AGENTS).toContain('after re-running 0902 or 0905, re-run 1014');
  });

  test('the language-quality cells are documented as API only, with no UI', () => {
    expect(AGENTS).toContain('`/api/rag/admin/language-quality` is offered as an API only');
    expect(README).toContain('offered as an API only: no Config UI panel or app page calls it');
  });
});

describe('AGENTS.md routes the fine-tune slot comparison through the lifecycle harness', () => {
  test('section 6.1 says run-profile-compare has no slot arm and names the lifecycle harness', () => {
    expect(AGENTS).toContain('`eval/harness/run-profile-compare.mts` has no slot arm');
    expect(AGENTS).toContain('`tests/helpers/finetune-lifecycle.mts`');
  });
});

describe('AGENTS.md and the pipeline guide name the vector sync access readiness check (07-54)', () => {
  const README = fs.readFileSync(path.resolve(__dirname, '../../README_RAG_PIPELINE.md'), 'utf8');

  test('both guides name the function, the startup reason and the 0742 repair', () => {
    for (const guide of [AGENTS, README]) {
      expect(guide).toContain('rag_vector_sync_access_readiness()');
      expect(guide).toContain('vector_sync_access_not_ready');
      expect(guide).toMatch(/re-run(ning)? (`supabase\/migrations\/)?0742/);
    }
  });
});

describe('AGENTS.md and the pipeline guide carry the scope gate re-run order', () => {
  const README = fs.readFileSync(path.resolve(__dirname, '../../README_RAG_PIPELINE.md'), 'utf8');

  test('after re-running 0983 re-run 0987, and after 0981 re-run 0986', () => {
    expect(AGENTS).toContain('after re-running 0983, re-run 0987');
    expect(AGENTS).toContain('After re-running 0981, re-run 0986');
    expect(README).toContain('## Migration re-run order (scope gate)');
    expect(README).toMatch(/\| 0983 \| 0987 \|/);
    expect(README).toMatch(/\| 0981 \| 0986 \|/);
  });
});

describe('AGENTS.md reflects the Phase 6.2 query layer additions (06.2-32)', () => {
  const start = AGENTS.indexOf('### Query layer additions (Phase 6.2)');
  const end = AGENTS.indexOf('\n### ', start + 1);
  const block = start >= 0 ? AGENTS.slice(start, end) : '';

  test('the block exists once', () => {
    expect(AGENTS.split('### Query layer additions (Phase 6.2)').length - 1).toBe(1);
  });

  test.each([
    '`RAG_QUERY_DECOMPOSE_COMPLETENESS=true`',
    '`RAG_QUERY_SUBQ_FILTERS=false`',
    '`RAG_DECOMPOSED_ANSWER=true`',
    '`RAG_TRANSLATION_GLOSSARY=false`',
    '`RAG_LANGID_SIDECAR=false`',
    '`RAG_SPECULATIVE_RETRIEVAL=false`',
    '`RAG_QUERY_HISTORY_FALLBACK=true`',
    '`RAG_SCOPE_GATE=false`',
    '`RAG_WHATSAPP_HISTORY=false`',
    '`RAG_MODEL_ROUTING=off`',
    '`RAG_ROUTING_FAST_MODEL=anthropic/claude-haiku-5.5`',
    '`RAG_ROUTING_QUALITY_MODEL=anthropic/claude-sonnet-5.5`',
    '`RAG_REFUSAL_FLOOR_TRANSLATED=false`',
    '`RAG_REFUSAL_FLOOR_HISTORY_FALLBACK=false`',
  ])('states %s with its default', (fragment) => {
    expect(block).toContain(fragment);
  });

  test('names the inertness under the query layer, with WhatsApp history standing alone', () => {
    expect(block).toContain('Every switch except `RAG_WHATSAPP_HISTORY` is inert while `RAG_QUERY_LAYER` is off');
    expect(block).toContain('`RAG_WHATSAPP_HISTORY=true` stands alone');
  });

  test('names the seven unfolded migrations and points to the re-run order instead of copying it', () => {
    for (const n of ['0980', '0981', '0982', '0983', '0985', '0986', '0987']) expect(block).toContain(n);
    expect(block).toContain('Migrations 0980, 0981, 0982, 0983, 0985, 0986 and 0987 are not folded into the setup files');
    expect(block).toContain('"Scope gate migration re-run order (Phase 6.2)"');
    expect(block).not.toContain('re-run 0987');
    expect(AGENTS.match(/^### Scope gate migration re-run order \(Phase 6\.2\)$/gm)?.length).toBe(1);
  });

  test('names the centroid command, the profile-flip rule, the calibration and the decision record', () => {
    expect(block).toContain('`npm run rag:scope-centroids -- --tenant <key>`');
    expect(block).toContain('after every embedding-profile flip');
    expect(block).toContain('`python -m rag_eval.calibrate scope`');
    expect(block).toContain('`eval/decisions/06.2-query-additions.json`');
    expect(block).toContain('before Phase 7');
  });

  test('language ID describes the shipped langid extra, its image target and the default-image 503', () => {
    expect(block).toContain('`RAG_LANGID_SIDECAR=false` stays off');
    expect(block).toContain('The sidecar language-ID extra `langid` (`fasttext-predict`, plan 06.2-13, approved) serves `POST /v1/langid`');
    expect(block).toContain('`docker build --target langid rag-sidecar`');
    expect(block).toContain('`lid.176.ftz` baked at a pinned sha256');
    expect(block).toContain('the endpoint answers 503 `langid_unavailable` there');
    expect(block).not.toContain('pending plan 06.2-13');
    expect(block).toContain('never throws');
    expect(block).toContain('falls back (previous turn, UI language) to the primary language');
  });

  test('the translated floor carries its effective rule, its only writer and the voice caveat', () => {
    expect(block).toContain('effective only with `RAG_PIPELINE=v2`, `RAG_QUERY_LAYER=true` and translate on');
    expect(block).toContain("off reproduces today's refusal floor");
    expect(block).toContain('`python -m rag_eval.calibrate refusal --floor-basis translated`');
    expect(block).toContain('the default stays off until Phase 7 and the ship check');
    expect(block).toContain('`RAG_REFUSAL_FLOOR_TRANSLATED` is not recommended for voice deployments');
    expect(block).toContain('`eval/decisions/06.2-voice-refusal.md`');
  });

  test('the history-fallback floor carries its rule, its record, its limits and the Part 2 consequence (06.2-65)', () => {
    const line = block.split('\n').find((l) => l.includes('`RAG_REFUSAL_FLOOR_HISTORY_FALLBACK=false`')) ?? '';
    expect(line).toContain('effective only with `RAG_PIPELINE=v2`, `RAG_QUERY_LAYER=true` and `RAG_QUERY_HISTORY_FALLBACK=true`');
    expect(line).toContain("off reproduces today's refusal floor");
    expect(line).toContain('never voice');
    expect(line).toContain('`runtime_unsupported:refusal_floor_history_fallback`');
    expect(line).toContain('`eval/decisions/06.2-followup-floor.json`');
    expect(line).toContain('`python -m rag_eval.followup_gate evaluate`');
    expect(line).toContain('not eligible');
    expect(line).toContain('the default stays off until Phase 7 and the ship check');
    expect(line).toContain('does not apply to a deployment that refuses through a calibrated rerank gate');
    expect(line).toContain('`RAG_REFUSAL_FLOOR=legacy_rule`');
    expect(line).toContain('the relevance rule still takes its query terms from the bare follow-up');
    expect(line).toContain("when the previous turn's condense was itself skipped");
    expect(AGENTS).not.toContain('stores the fallback text as its standalone query');
    expect(line).not.toMatch(/stored standalone/i);
  });

  test('the commands and the record it names exist', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['rag:scope-centroids']).toBeDefined();
    for (const rel of ['eval/decisions/06.2-query-additions.json', 'eval/decisions/06.2-voice-refusal.md', 'src/lib/rag/lang/langid-client.ts', 'eval/decisions/06.2-followup-floor.json']) {
      expect(fs.existsSync(path.resolve(__dirname, '../..', rel)), rel).toBe(true);
    }
  });
});

describe('AGENTS.md reflects the Phase 4.4 local reranker idf switch (04.4-25)', () => {
  const start = AGENTS.indexOf('### True BM25 lexical scoring (Phase 4.4)');
  const end = AGENTS.indexOf('\n### ', start + 1);
  const block = start >= 0 ? AGENTS.slice(start, end) : '';
  const line = block.split('\n').find((entry) => entry.startsWith('- Local reranker idf:')) ?? '';

  test('the switch sits in the Phase 4.4 block, after the local statistics line', () => {
    expect(line).not.toBe('');
    expect(block.indexOf('- Local reranker statistics:')).toBeGreaterThan(-1);
    expect(block.indexOf('- Local reranker idf:')).toBeGreaterThan(block.indexOf('- Local reranker statistics:'));
  });

  test.each([
    '`RAG_RERANK_LOCAL_IDF=classic` (default; `lucene`',
    'effective only under `RAG_PIPELINE=v2` and only for the `local_bm25` reranker',
    '`ln(1 + (N - df + 0.5) / (df + 0.5))`',
    '`bm25-v4-lucene` (pool)',
    '`bm25-v4-lucene-tenant` (tenant statistics served)',
    'stale for it until `python -m rag_eval.calibrate refusal` recalibrates it',
    'Not flipped: `eval/decisions/04.4-local-rerank-idf.md`',
  ])('states %s', (fragment) => {
    expect(line).toContain(fragment);
  });
});

describe('AGENTS.md reflects Phase 5.5 (source links)', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const section14 = AGENTS.slice(AGENTS.indexOf('## 14. Behaviour to Preserve'), AGENTS.indexOf('## 15. Quality Checklist'));
  const start = section6.indexOf('### Source links (Phase 5.5)');
  const subsection = start === -1 ? '' : section6.slice(start, section6.indexOf('### Prompt-injection defense (Phase 5.1)'));

  test('the Source links block stands after Phase 5 and before Phase 5.1', () => {
    const phase5 = section6.indexOf('### Verified citations and groundedness (Phase 5)');
    const phase51 = section6.indexOf('### Prompt-injection defense (Phase 5.1)');
    expect(phase5).toBeGreaterThan(-1);
    expect(start).toBeGreaterThan(phase5);
    expect(phase51).toBeGreaterThan(start);
  });

  test.each([
    '### Source links (Phase 5.5)',
    '`NEXT_PUBLIC_RAG_SOURCE_LINKS=false`',
    '`sourceLinksEnabled()`',
    '`GET /api/documents/[id]/original`',
    '`POST /api/documents/source-links`',
    '`config/rag/source-links.json`',
    '`signed_url_ttl_seconds`',
    '`/source-unavailable`',
    '`scopeAccessFilter`',
    '`rag-originals`',
    '`[Source Links]`',
    'no stored original',
    'tests/rag/source-links/open-canary.test.ts',
    'only a signed-in user opens a file',
    'embed visitors, anonymous viewers of a shared chat, the voice agent and WhatsApp',
    'get no link',
    'inlined at build time',
    'only after a rebuild',
  ])('section 6 mentions %s', (fragment) => {
    expect(subsection).toContain(fragment);
  });

  test('section 14 has the Source links additive line', () => {
    const line = section14.split('\n').find((l) => l.startsWith('- Source links are additive')) ?? '';
    expect(line).not.toBe('');
    for (const fragment of ['strict "information not available"', 'webSearch with Exa', '`source_images`', '`{{context}}` placeholder', 'voice and embed chat']) {
      expect(line).toContain(fragment);
    }
  });

  test('the documented names match the code', () => {
    const read = (file: string) => fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8');
    expect(read('src/lib/env.ts')).toContain("NEXT_PUBLIC_RAG_SOURCE_LINKS: process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS || 'false'");
    expect(JSON.parse(read('config/rag/source-links.json')).signed_url_ttl_seconds).toBe(120);
    expect(read('src/lib/rag/source-links/config.ts')).toContain('signed_url_ttl_seconds: [30, 600]');
    expect(fs.existsSync(path.resolve(__dirname, '../../src/app/api/documents/[id]/original/route.ts'))).toBe(true);
    expect(fs.existsSync(path.resolve(__dirname, '../../src/app/api/documents/source-links/route.ts'))).toBe(true);
    expect(fs.existsSync(path.resolve(__dirname, '../../src/app/source-unavailable/page.tsx'))).toBe(true);
    expect(fs.existsSync(path.resolve(__dirname, '../../tests/rag/source-links/open-canary.test.ts'))).toBe(true);
  });
});

describe('AGENTS.md reflects Phase 5.4 (prompt-injection defense layer 2)', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const section14 = AGENTS.slice(AGENTS.indexOf('## 14. Behaviour to Preserve'), AGENTS.indexOf('## 15. Quality Checklist'));
  const section16 = AGENTS.slice(AGENTS.indexOf('## 16. Handy Scripts'), AGENTS.indexOf('## 17. Supplementary Documentation'));
  const start = section6.indexOf('### Prompt-injection defense layer 2 (Phase 5.4)');
  const subsection = start === -1 ? '' : section6.slice(start);
  const read = (file: string) => fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8');

  test('the Phase 5.4 block stands directly after Gates and monitoring (Phase 5.3)', () => {
    const phase53 = section6.indexOf('### Gates and monitoring (Phase 5.3)');
    expect(phase53).toBeGreaterThan(-1);
    expect(start).toBeGreaterThan(phase53);
    expect(section6.slice(phase53 + 1, start)).not.toContain('\n### ');
  });

  test.each([
    '`RAG_INJECTION_RULE_SET=base`',
    '`RAG_INJECTION_SEMANTIC=false`',
    '`RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK=false`',
    'eval/config/red-team-gate.json',
    'eval/decisions/red-team-gate-ledger.jsonl',
    'rag_eval.red_team add|check',
    '`npm run rag:injection-verdicts',
    'after re-running 0728 or 0747',
    '`1021_injection_verdicts.sql`',
    '`rag_purge_hook_injection_verdicts`',
    'eval/decisions/05.4-injection-layer2.json',
    'one new retrieval config hash and one cold semantic cache',
    'Shipped defaults stay off',
    '--record-declined',
    'rag_eval.red_team adoption',
    'semantic-detector:input',
    'price_not_provided',
    'no queued publish-time verdict job',
    '`openai/gpt-4.1-mini`',
    '`openrouter_semantic_detector`',
    'eval/config/phase54-comparison.json',
    'No prompt-side arm was built',
    'tests/rag-e2e/defaults-equal-phase54.test.mts',
  ])('section 6 mentions %s', (fragment) => {
    expect(subsection).toContain(fragment);
  });

  test('the rescan command names the third check', () => {
    expect(section6).toContain('--check <hidden_text|links|injection_rules>');
  });

  test('section 14 has the Phase 5.4 additive line', () => {
    const line = section14.split('\n').find((l) => l.startsWith('- Phase 5.4 is additive')) ?? '';
    expect(line).not.toBe('');
    for (const fragment of ['strict "information not available"', 'webSearch with Exa', '`source_images`', '`{{context}}` placeholder', 'voice and embed chat']) {
      expect(line).toContain(fragment);
    }
  });

  test('section 16 lists the new commands', () => {
    for (const fragment of ['npm run rag:injection-verdicts', 'rag_eval.red_team gate', 'eval/harness/red-team-arms.mts', 'rag_eval.layer2_decision']) {
      expect(section16).toContain(fragment);
    }
  });

  test('the documented names and outcome words match the tree and the records', () => {
    const env = read('src/lib/env.ts');
    expect(env).toContain("RAG_INJECTION_RULE_SET: process.env.RAG_INJECTION_RULE_SET || 'base'");
    expect(env).toContain("RAG_INJECTION_SEMANTIC: process.env.RAG_INJECTION_SEMANTIC || 'false'");
    expect(env).toContain("RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: process.env.RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK || 'false'");
    expect(JSON.parse(read('package.json')).scripts['rag:injection-verdicts']).toBeTruthy();
    expect(fs.existsSync(path.resolve(__dirname, '../../supabase/migrations/1021_injection_verdicts.sql'))).toBe(true);
    const record = JSON.parse(read('eval/decisions/05.4-injection-layer2.json'));
    expect(record.shipped_defaults_changed).toBe(false);
    expect(subsection).toContain(`status \`${record.status}\``);
    expect(subsection).toContain(`\`${record.detector.model}\``);
    expect(subsection).toContain(`\`${record.eval_confirmation.status}\``);
    expect(subsection).toContain(`\`${record.recommended_configuration.run_config.path}\``);
  });
});

describe('AGENTS.md describes release-gate carry-forward (Phase 5.3 D-82)', () => {
  const lines = AGENTS.split('\n');
  const index = lines.findIndex((l) => l.startsWith('- Release-gate carry-forward:'));
  const bullet = index >= 0 ? lines[index] : '';

  test('the bullet follows the Release gate bullet', () => {
    expect(index).toBeGreaterThan(0);
    const gate = lines.findIndex((l) => l.startsWith('- Release gate:'));
    expect(gate).toBeGreaterThanOrEqual(0);
    expect(index).toBeGreaterThan(gate);
    expect(lines.slice(gate + 1, index).every((l) => l.startsWith('- '))).toBe(true);
  });

  test.each([
    'eval/config/release-carry-forward.json',
    '`non_affecting`',
    '`always_affecting`',
    '`max_age_days` is `null` by default, which turns carry-forward off',
    'only the owner sets it',
    '`full_run`',
    'carried from <sha12> run <id> <YYYY-MM-DD>',
    '`pr_smoke` is always read on the gated sha',
    'an override or a failed, skipped or carried run is never cited',
    'eval/decisions/05.3-release-gate-carry-forward.md',
    '`sha`, `override_reason`, `full_run`',
  ])('mentions %s', (fragment) => {
    expect(bullet).toContain(fragment);
  });

  test('names no value of max_age_days', () => {
    expect(bullet).not.toMatch(/max_age_days`?\s*(=|:|is)\s*`?\d/);
  });
});

describe('AGENTS.md names the chunking profile retire and purge command (plan 09-01)', () => {
  const section16 = AGENTS.slice(AGENTS.indexOf('## 16. Handy Scripts'), AGENTS.indexOf('## 17. Supplementary Documentation'));

  test.each(['npm run rag:chunking -- purge', 'chunking_profile_retire_purge', '--database-host'])('mentions %s', (fragment) => {
    expect(AGENTS).toContain(fragment);
  });

  test('section 16 holds the npm run rag:chunking row', () => {
    expect(section16).toContain('| `npm run rag:chunking` |');
  });
});

describe('AGENTS.md reflects the Python retrieval runtime (Phase 8)', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const section16 = AGENTS.slice(AGENTS.indexOf('## 16. Handy Scripts'), AGENTS.indexOf('## 17. Supplementary Documentation'));
  const start = section6.indexOf('### Python retrieval runtime (Phase 8)');
  const next = start === -1 ? -1 : section6.indexOf('\n### ', start + 1);
  const subsection = start === -1 ? '' : section6.slice(start, next === -1 ? undefined : next);

  test('section 6 has one Phase 8 block', () => {
    expect(start).toBeGreaterThan(-1);
    expect(AGENTS.split('### Python retrieval runtime (Phase 8)').length - 1).toBe(1);
  });

  test.each([
    '`RAG_RETRIEVAL_RUNTIME=ts`',
    '`RAG_PIPELINE=v2`',
    '`RAG_RETRIEVE_TOKEN_SECRET`',
    'one `[RAG Config]` warning and `ts`',
    'chat and embedded chat only',
    'valid 60 seconds',
    '`config/rag/python-runtime-capabilities.json`',
    '`runtime_unsupported:<code>`',
    '`python_runtime` record with status `skipped`',
    '`[Python Runtime]`',
    'never changes the result status',
    '`eval/config/phase8-stage4-comparison.json`',
    '`python-parity` job',
    '`tests/rag/v2/python-capabilities-coverage.test.ts`',
    'A retrieval change is made on both sides',
    "the owner's signature",
  ])('the Phase 8 block mentions %s', (fragment) => {
    expect(subsection).toContain(fragment);
  });

  test('section 16 lists the parity command', () => {
    expect(section16).toContain('python -m rag_eval.phase_compare --spec eval/config/phase8-stage4-comparison.json');
  });
});

describe('AGENTS.md reflects half-precision vector storage (Phase 12)', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const section16 = AGENTS.slice(AGENTS.indexOf('## 16. Handy Scripts'), AGENTS.indexOf('## 17. Supplementary Documentation'));
  const start = section6.indexOf('### Half-precision vector storage (Phase 12)');
  const next = start === -1 ? -1 : section6.indexOf('\n### ', start + 1);
  const subsection = start === -1 ? '' : section6.slice(start, next === -1 ? undefined : next);

  test('section 6 has one Phase 12 block, directly after the Phase 4.4 block', () => {
    expect(start).toBeGreaterThan(-1);
    expect(AGENTS.split('### Half-precision vector storage (Phase 12)').length - 1).toBe(1);
    expect(section6.indexOf('### True BM25 lexical scoring (Phase 4.4)')).toBeLessThan(start);
    expect(section6.slice(next, next + 50)).toContain('### Terminology dictionary (Phase 4.1.1)');
  });

  test('the RAG_DENSE_STORAGE default in the block equals src/lib/env.ts', () => {
    const envSource = fs.readFileSync(path.resolve(__dirname, '../../src/lib/env.ts'), 'utf8');
    const match = envSource.match(/RAG_DENSE_STORAGE: process\.env\.RAG_DENSE_STORAGE \|\| '([^']*)'/);
    expect(match).not.toBeNull();
    const stated = subsection.match(/`RAG_DENSE_STORAGE=([^`]*)`/);
    expect(stated?.[1]).toBe(match?.[1]);
  });

  test.each([
    '`dense_storage_unavailable`',
    'never a refusal',
    '`npm run rag:halfvec -- status|check (--tenant <key> | --all)`',
    '`--database-host <host>`',
    'Exit codes: 0 done, 1 database error or missing service key, 2 wrong arguments or report only, 3 refused by a gate.',
    '`1047_halfvec_store.sql`',
    '`1048_halfvec_search.sql`',
    '`1049_halfvec_legacy_rpcs.sql`',
    '`1050_halfvec_convert.sql`',
    'after re-running 1046 (search function statement timeouts), re-run 1048, 1051, 1052, 1059, 1063 and 1049 (then 0410)',
    'after re-running 1035, 1036, 1043 or 1044, re-run 1048, 1051, 1052, 1059 and then 1063',
    "`SET statement_timeout = '15s'`",
    '`npm run rag:halfvec -- removal-report`',
    'Clearing the float4 values (step 2) is not offered',
    '`tests/rag-db/halfvec-reach.test.mts`',
    'node --import tsx eval/harness/dense-leg-run.mts',
    'python -m rag_eval.dense_compare',
    '`exact_not_taken`',
    '`halfvec_prepare`',
    '`eval/reports/phase-12/proof.md`',
  ])('the Phase 12 block mentions %s', (fragment) => {
    expect(subsection).toContain(fragment);
  });

  test('no sentence of section 6 names the 1043 body as the newest search body', () => {
    expect(section6).not.toContain('builds on the 1043 body');
    expect(section6.split('builds on the 1048 body').length - 1).toBe(3);
  });

  test('no re-run rule of section 6 stops at 1048 (1051, 1052, 1059 and 1063 patch hybrid_search_chunks after it)', () => {
    expect(section6).not.toContain('1046 and 1048 in that order');
    expect(section6).not.toMatch(/re-run 1048(\)|;| and 1049)/);
    expect(section6).not.toContain('and then 1048;');
    expect(section6.split('1046, 1048, 1051, 1052, 1059 and 1063 in that order').length - 1).toBe(2);
    expect(section6).toContain('re-run 1026, then 1035, 1036, 1043, 1044, 1046, 1048, 1051, 1052, 1059 and 1063;');
  });

  test('the 1063 bullet names the rescoring match switch, and no re-run chain of section 6 stops at 1059', () => {
    const bullet = section6.split('\n').find((line) => line.startsWith('- Rescoring match switch (migration 1063'));
    expect(bullet).toBeDefined();
    for (const fragment of ['`lexical_rescore_match`', '`1063_lexical_rescore_match.sql`', '`tests/rag-db/lexical-rescore-match.test.mts`', '`rag.lexical_rescore_match`']) {
      expect(bullet).toContain(fragment);
    }
    expect(section6.match(/1059( in that order|[);]| and 1049| \(with|, put)/g)).toBeNull();
    expect(section6).not.toMatch(/1052,? (and )?(then )?1059( in that order|;|$)/m);
    expect(fs.existsSync(path.resolve(__dirname, '../../supabase/migrations/1063_lexical_rescore_match.sql'))).toBe(true);
    expect(fs.existsSync(path.resolve(__dirname, '../rag-db/lexical-rescore-match.test.mts'))).toBe(true);
  });

  test('section 16 holds the npm run rag:halfvec row, and the command and the named files exist', () => {
    expect(section16).toContain('| `npm run rag:halfvec` |');
    const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['rag:halfvec']).toBeDefined();
    for (const file of [
      'supabase/migrations/1047_halfvec_store.sql',
      'supabase/migrations/1048_halfvec_search.sql',
      'supabase/migrations/1049_halfvec_legacy_rpcs.sql',
      'supabase/migrations/1049_halfvec_legacy_rpcs.single-tenant.sql',
      'supabase/migrations/1049_halfvec_legacy_rpcs.multi-tenant.sql',
      'supabase/migrations/1050_halfvec_convert.sql',
      'tests/rag-db/halfvec-reach.test.mts',
      'eval/harness/dense-leg-run.mts',
      'eval/src/rag_eval/dense_compare.py',
      'eval/config/runs/halfvec-on.json',
      'eval/config/runs/v2-halfvec-on.json',
      'eval/config/runs/halfvec-not-ready.json',
      'eval/config/phase12-comparison.json',
      'eval/reports/phase-12/proof.md',
    ]) {
      expect(fs.existsSync(path.resolve(__dirname, '../..', file)), file).toBe(true);
    }
  });
});

describe('AGENTS.md reflects the Phase 9 capabilities', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const section14 = AGENTS.slice(AGENTS.indexOf('## 14. Behaviour to Preserve'), AGENTS.indexOf('## 15. Quality Checklist'));
  const section16 = AGENTS.slice(AGENTS.indexOf('## 16. Handy Scripts'), AGENTS.indexOf('## 17. Supplementary Documentation'));
  const start = section6.indexOf('### Structure, time and reference capabilities (Phase 9)');
  const next = start === -1 ? -1 : section6.indexOf('\n### ', start + 1);
  const subsection = start === -1 ? '' : section6.slice(start, next === -1 ? undefined : next);
  const bulletOf = (prefix: string) => section6.split('\n').find((line) => line.startsWith(prefix)) ?? '';

  test('section 6 has one Phase 9 subsection, the last of the section', () => {
    expect(start).toBeGreaterThan(-1);
    expect(AGENTS.split('### Structure, time and reference capabilities (Phase 9)').length - 1).toBe(1);
    expect(next).toBe(-1);
  });

  test.each([
    '`RAG_REFERENCE_KEYS=false`',
    '`RAG_REFERENCE_EXPANSION=off`',
    '`RAG_AS_OF_FILTER=false`',
    '`RAG_AS_OF_PROPOSE=false`',
    '`RAG_IMPORT_VALIDITY=false`',
    '`[RAG Config]` warning',
    '`document_key_attribute`',
    '`unknown_attribute`',
    '`RAG_DOC_ATTRIBUTES`',
    '`without document key`',
    'npm run rag:references -- import',
    'npm run rag:reference-keys -- rebuild',
    'npm run rag:validity',
    '/api/rag/admin/reference-rules',
    '/api/rag/admin/reference-aliases',
    '`ref:0`',
    '`reference_resolve`',
    '`reference_lookup`',
    '`reference_expand`',
    '`as_of_ignored`',
    '`as_of_proposed`',
    '`superseded_dense_unavailable`',
    '`backend_field_unsupported`',
    '`validity_not_admin`',
    'an undated version starts on its creation date',
    'never counted as refusal evidence',
    'a superseded version without a document key has no unit keys',
    '`rag_import_document_attributes`',
    'python -m rag_eval.phase9_gate',
    'eval/config/phase9-comparison.json',
    'eval/config/phase9-gates.json',
    'eval/fixtures/cap-corpus/',
    'eval/reports/phase-09/proof.md',
    '09-HANDOFF-PHASE10.md',
  ])('the Phase 9 subsection mentions %s', (fragment) => {
    expect(subsection).toContain(fragment);
  });

  test('every switch default in the subsection defaults line matches src/lib/env.ts', () => {
    const envSource = fs.readFileSync(path.resolve(__dirname, '../../src/lib/env.ts'), 'utf8');
    const defaults = subsection.split('\n').find((line) => line.startsWith('- Every Phase 9 switch')) ?? '';
    const stated = [...defaults.matchAll(/`(RAG_[A-Z0-9_]+)=([^`]*)`/g)].filter(([, name]) => envSource.includes(`${name}: process.env.${name} ||`));
    expect(new Set(stated.map(([, name]) => name))).toEqual(
      new Set(['RAG_REFERENCE_KEYS', 'RAG_REFERENCE_EXPANSION', 'RAG_AS_OF_FILTER', 'RAG_AS_OF_PROPOSE', 'RAG_IMPORT_VALIDITY']),
    );
    for (const [, name, value] of stated) {
      const match = envSource.match(new RegExp(`${name}: process\\.env\\.${name} \\|\\| '([^']*)'`));
      expect(`${name}=${match?.[1]}`).toBe(`${name}=${value}`);
    }
  });

  test('the migrations line names the five Phase 9 files and no migration below 1037 as one of them', () => {
    const line = subsection.split('\n').find((l) => l.startsWith('- Migrations')) ?? '';
    for (const slug of ['1037_reference_tenant_data', '1038_reference_key_store', '1039_effective_dates_import_origin', '1040_reference_read_functions', '1041_as_of_valid_chunks']) {
      expect(line).toContain(`\`${slug}.sql\``);
      expect(fs.existsSync(path.resolve(__dirname, '../../supabase/migrations', `${slug}.sql`))).toBe(true);
    }
    const slugs = [...subsection.matchAll(/`(\d{4})_[a-z0-9_]+\.sql`/g)].map(([, n]) => Number(n));
    expect(slugs.length).toBeGreaterThanOrEqual(5);
    for (const n of slugs) {
      expect(n).toBeGreaterThanOrEqual(1037);
      expect(n).toBeLessThanOrEqual(1041);
    }
  });

  test('the fold sentence and the 1031 rule name the Phase 9 migrations', () => {
    expect(AGENTS).toContain('Phase 9 (1037–1041)');
    expect(bulletOf('- Large-version writer timeouts (migration 1031')).toMatch(/1030, 1039 or a setup file\), re-run 1031/);
  });

  test('the newest-body sentences name the newest file that defines each search function', () => {
    const dir = path.resolve(__dirname, '../../supabase/migrations');
    const newest = (fn: string) =>
      fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.sql') && fs.readFileSync(path.join(dir, f), 'utf8').includes(`FUNCTION public.${fn}(`))
        .map((f) => f.slice(0, 4))
        .sort()
        .pop() ?? '';
    const hybrid = newest('hybrid_search_chunks');
    const bm25 = newest('rag_bm25_search_chunks');
    expect(hybrid).toBe(bm25);
    for (const prefix of ['- Migrations 0801–0822', '- Identifier filter (D-59)', '- New tables `rag_table_rows`']) {
      const bullet = bulletOf(prefix);
      expect(bullet).toContain(hybrid);
      expect(bullet).toContain('1043');
    }
    expect(AGENTS.match(/then 0930–0933 \(the newest [^)]*\)/g) ?? []).toHaveLength(0);
    for (const clause of AGENTS.match(/the newest search bodies are now [^;]*/g) ?? []) expect(clause).not.toMatch(/0936|0938/);
    expect(AGENTS).not.toContain('rebases on 0936/0938');
    expect(AGENTS).not.toContain('takes a number above 0936 and builds on its body');
    expect(bulletOf('- Migrations 0801–0822')).toContain('0933 holds the newest `hybrid_search_translations` body');
  });

  test('section 14 says Phase 9 is additive and section 16 lists its commands', () => {
    expect(section14).toContain('Phase 9 is additive');
    for (const command of ['`npm run rag:references`', '`npm run rag:reference-keys`', '`npm run rag:validity`', 'python -m rag_eval.phase9_gate']) {
      expect(section16).toContain(command);
    }
  });
});

describe('AGENTS.md reflects the calibrated similarity floor (D-34, plan 04-52)', () => {
  const section6 = AGENTS.slice(AGENTS.indexOf('## 6. RAG & Data Pipeline'), AGENTS.indexOf('## 7. AI Model Management'));
  const section14 = AGENTS.slice(AGENTS.indexOf('## 14. Behaviour to Preserve'), AGENTS.indexOf('## 15. Quality Checklist'));
  const section16 = AGENTS.slice(AGENTS.indexOf('## 16. Handy Scripts'), AGENTS.indexOf('## 17. Supplementary Documentation'));
  const hybrid = section6.slice(section6.indexOf('### Hybrid retrieval (Phase 4)'), section6.indexOf('### True BM25 lexical scoring (Phase 4.4)'));
  const bullet = hybrid.split('\n').find((line) => line.startsWith('- Calibrated similarity floor (D-34)')) ?? '';

  test('the Phase 4 block ends with one calibrated-floor bullet', () => {
    expect(bullet).not.toBe('');
    const bullets = hybrid.split('\n').filter((line) => line.startsWith('- '));
    expect(bullets[bullets.length - 1]).toBe(bullet);
  });

  test.each([
    '`RAG_REFUSAL_FLOOR_CALIBRATED=false`',
    '`context_threshold_calibrated`',
    '`context_threshold_translated_calibrated`',
    '`npm run rag:embedding -- record-floor',
    '`rollback-floor',
    '`floor-status',
    '`python -m rag_eval.calibrate refusal --floor-only`',
    '`python -m rag_eval.floor_gate',
    '`eval/config/similarity-floor-gate.json`',
    '`floor_calibration_missing`',
    '`floor_calibration_profile_mismatch`',
    '`floor_calibration_unavailable`',
    '`fixture_evidence`',
    '`1034_similarity_floor_calibration.sql`',
    '`rag_eval.ship_check`',
    '`basis_unverified`',
    '`eval/decisions/04-similarity-floor.json`',
    'not flipped',
  ])('the bullet names %s', (fragment) => {
    expect(bullet).toContain(fragment);
  });

  test('the RAG_REFUSAL_FLOOR_CALIBRATED default in the bullet equals src/lib/env.ts', () => {
    const env = fs.readFileSync(path.resolve(__dirname, '../../src/lib/env.ts'), 'utf8');
    const match = env.match(/RAG_REFUSAL_FLOOR_CALIBRATED[^\n]*?['"`](true|false)['"`]/);
    expect(match?.[1]).toBe('false');
  });

  test('section 14 has the additive line and section 16 the command rows', () => {
    const line = section14.split('\n').find((l) => l.includes('RAG_REFUSAL_FLOOR_CALIBRATED')) ?? '';
    expect(line).toContain('behave as before');
    expect(line).toContain('`source_images`');
    expect(line).toContain('`{{context}}`');
    for (const command of ['record-floor', 'rollback-floor', 'floor-status', 'python -m rag_eval.floor_gate']) {
      expect(section16).toContain(command);
    }
  });
});
