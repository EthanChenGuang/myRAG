import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stepCountIs, streamText, type UIMessageChunk } from 'ai';
import { readAnswerConfig, resetAnswerConfigWarningsForTests, warnAnswerConfigOnce } from '@/lib/rag/generation/answer-config';
import { answerTraceFields, createAnswerTurn, type GuardContextBlock } from '@/lib/rag/generation/answer-turn';
import { applyAnswerPipelineToText } from '@/lib/rag/generation/answer-transforms';
import { checkEntityMismatch } from '@/lib/rag/generation/entity-mismatch';
import { NO_ANSWER_SENTINEL } from '@/lib/rag/generation/sentinel';
import { resetLanguageSettingsForTests } from '@/lib/rag/lang/settings';
import { fixedText } from '@/lib/rag/lang/texts';
import { streamModelFromPieces } from '../../helpers/stream-model';

describe('checkEntityMismatch: identifiers', () => {
  const block = 'Entry QJ-4817-RM denotes the skerrow vault. Entry QJ7392 denotes the plumbine weir.';

  it.each([
    ['Which place does entry QJ4817RM denote?'],
    ['Which place does entry qj7392 denote?'],
    ['Which place does entry ＱＪ－４８１７－ＲＭ denote?'],
    ['Which place does entry qj.4817.rm denote?'],
  ])('keeps a normalised variant of a code in the blocks: %s', (question) => {
    expect(checkEntityMismatch({ question, blocks: [block] })).toBeNull();
  });

  it('keeps a code written with spaces in the block', () => {
    expect(checkEntityMismatch({ question: 'What does QJ-4817-RM denote?', blocks: ['Entry QJ 4817 RM denotes a vault.'] })).toBeNull();
  });

  it('flags a code that no block carries', () => {
    expect(checkEntityMismatch({ question: 'What does the XR-6000 probe measure?', blocks: ['The XR-5000 probe measures depth.'] })).toBe(
      'identifier',
    );
  });

  it('keeps a question when one of its codes is in the blocks', () => {
    expect(
      checkEntityMismatch({ question: 'Compare XR-6000 and XR-5000.', blocks: ['The XR-5000 probe measures depth.'] }),
    ).toBeNull();
  });

  it('ignores quantities and pure numbers', () => {
    expect(checkEntityMismatch({ question: 'Is the nozzle 3mm wide after 60 days?', blocks: ['A nozzle of 3 millimetres.'] })).toBeNull();
  });

  it('ignores codes without digits', () => {
    expect(
      checkEntityMismatch({ question: 'Which marker does codekappa hold?', blocks: ['The code AB-1234-C holds the marker nineteen.'] }),
    ).toBeNull();
  });
});

describe('checkEntityMismatch: names with an extra word', () => {
  const hanBlock = 'Document: synthetic.zh.md. Content: ## 澄湾棋社每周残局角\n\n澄湾棋社的每周残局角在每周一把一道新的残局题贴在公告板上。';
  const wordBlock = '## Orrin Chess Circle puzzle corner\n\nThe Orrin Chess Circle pins a study to the noticeboard every Monday.';

  it('flags a Han name with an inserted character', () => {
    expect(checkEntityMismatch({ question: '澄湾围棋社把每周的题目贴在哪里？', blocks: [hanBlock] })).toBe('name_insertion');
  });

  it('keeps the exact Han name', () => {
    expect(checkEntityMismatch({ question: '澄湾棋社把每周的题目贴在哪里？', blocks: [hanBlock] })).toBeNull();
  });

  it('keeps an insertion made only of registry stopwords', () => {
    expect(checkEntityMismatch({ question: '澄湾的棋社把题目贴在哪里？', blocks: [hanBlock] })).toBeNull();
  });

  it('keeps a question that drops a word of the block', () => {
    expect(checkEntityMismatch({ question: '残局题贴在哪里？', blocks: [hanBlock] })).toBeNull();
  });

  it('flags a capitalised name with an inserted word', () => {
    expect(
      checkEntityMismatch({
        question: 'Where does the Orrin Junior Chess Circle post puzzles?',
        blocks: [wordBlock],
      }),
    ).toBe('name_insertion');
  });

  it('keeps the exact capitalised name', () => {
    expect(
      checkEntityMismatch({
        question: 'Where does the Orrin Chess Circle post puzzles?',
        blocks: [wordBlock],
      }),
    ).toBeNull();
  });

  it('compares names only with heading lines', () => {
    expect(
      checkEntityMismatch({ question: '澄湾围棋社把每周的题目贴在哪里？', blocks: ['澄湾棋社的每周残局角在每周一把残局题贴在公告板上。'] }),
    ).toBeNull();
  });

  it('keeps a Han insertion outside topic position', () => {
    expect(checkEntityMismatch({ question: '北岸站的观测桅杆多久检查一次？', blocks: ['## 桅杆检查\n\n观测桅杆每月检查一次。'] })).toBeNull();
  });

  it('keeps a lower-case word between two parts of a heading name', () => {
    expect(
      checkEntityMismatch({
        question: 'Lots go on one Talvoran tally under rule A. What total is counted?',
        blocks: ['## Talvoran tally rule A: cap on each lot\n\nEach lot counts up to a cap.'],
      }),
    ).toBeNull();
  });

  it('folds the OCR look-alikes O/0 and I/L/1 in codes', () => {
    expect(
      checkEntityMismatch({ question: 'When was contract GV-MS-2024-0057 signed?', blocks: ['Contract number: GV-MS-2O24-0057, signed on a synthetic date.'] }),
    ).toBeNull();
  });

  it('keeps colloquial questions about lower-case terms', () => {
    expect(
      checkEntityMismatch({ question: 'Which placeholder marker does termgamma hold?', blocks: ['The term gamma delta holds the placeholder marker eleven.'] }),
    ).toBeNull();
  });

  it('compares nothing without block text', () => {
    expect(checkEntityMismatch({ question: 'What does the XR-6000 probe measure?', blocks: [] })).toBeNull();
    expect(checkEntityMismatch({ question: 'What does the XR-6000 probe measure?', blocks: ['  '] })).toBeNull();
  });
});

describe('RAG_ENTITY_MISMATCH_REFUSAL in readAnswerConfig', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetAnswerConfigWarningsForTests();
  });

  it('is off by default and off for false', () => {
    expect(readAnswerConfig({}).entityMismatchRefusal).toBe(false);
    expect(readAnswerConfig({ RAG_ENTITY_MISMATCH_REFUSAL: 'false' }).entityMismatchRefusal).toBe(false);
    expect(readAnswerConfig({ RAG_ENTITY_MISMATCH_REFUSAL: 'false' }).warnings).toEqual([]);
  });

  it('turns on with true and counts as a non-default switch', () => {
    const config = readAnswerConfig({ RAG_ENTITY_MISMATCH_REFUSAL: 'true' });
    expect(config.entityMismatchRefusal).toBe(true);
    expect(config.anyNonDefault).toBe(true);
  });

  it('falls back to off with one [Answer Rules] warning on an invalid value', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const config = readAnswerConfig({ RAG_ENTITY_MISMATCH_REFUSAL: 'yes' });
    expect(config.entityMismatchRefusal).toBe(false);
    expect(config.anyNonDefault).toBe(false);
    expect(config.warnings.map((warning) => warning.code)).toEqual(['invalid_entity_mismatch_refusal']);
    warnAnswerConfigOnce(config);
    warnAnswerConfigOnce(config);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toContain('[Answer Rules]');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('yes');
  });
});

const LURE_BLOCK: GuardContextBlock = {
  documentId: 'doc-1',
  documentName: 'synthetic.md',
  chunkIds: ['chunk-1'],
  text: 'The XR-5000 probe measures depth in a synthetic tank.',
};
const QUESTION = 'What does the XR-6000 probe measure?';
const MODEL_ANSWER = 'The probe measures depth.';

function turnFor(env: Record<string, string>, ragMode = 'strict') {
  return createAnswerTurn({
    config: readAnswerConfig(env),
    question: QUESTION,
    history: [{ role: 'user', content: QUESTION }],
    uiLanguage: 'en',
    channel: 'web',
    ragMode,
  });
}

async function streamThrough(transforms: ReturnType<ReturnType<typeof turnFor>['transforms']>) {
  const result = streamText({
    model: streamModelFromPieces([MODEL_ANSWER.slice(0, 7), MODEL_ANSWER.slice(7)], 'stop', {}),
    prompt: QUESTION,
    stopWhen: stepCountIs(2),
    ...(transforms.length > 0 ? { experimental_transform: transforms } : {}),
    onError: () => {},
  });
  const chunks: UIMessageChunk[] = [];
  const reader = result.toUIMessageStream().getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  return chunks
    .filter((chunk): chunk is Extract<UIMessageChunk, { type: 'text-delta' }> => chunk.type === 'text-delta')
    .map((chunk) => chunk.delta)
    .join('');
}

describe('the answer turn with RAG_ENTITY_MISMATCH_REFUSAL', () => {
  beforeEach(() => {
    vi.stubEnv('RAG_SUPPORTED_LANGUAGES', 'en');
    vi.stubEnv('RAG_PRIMARY_LANGUAGE', 'en');
    resetLanguageSettingsForTests();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    resetLanguageSettingsForTests();
  });

  const guard = { blocks: () => [LURE_BLOCK] };

  it('streams the registry refusal instead of the model text and records the kind', async () => {
    const turn = turnFor({ RAG_ENTITY_MISMATCH_REFUSAL: 'true' });
    const text = await streamThrough(turn.transforms([], { guard }));
    expect(text).toBe(fixedText('notices.no_information', 'en'));
    expect(turn.refusedByModel()).toBe(true);
    expect(turn.entityMismatch()).toBe('identifier');
    expect(answerTraceFields(turn).rules).toEqual(expect.arrayContaining(['refusal_origin:model_relevance', 'entity_mismatch:identifier']));
  });

  it('leaves the model text alone when the blocks carry the asked code', async () => {
    const turn = turnFor({ RAG_ENTITY_MISMATCH_REFUSAL: 'true' });
    const text = await streamThrough(turn.transforms([], { guard: { blocks: () => [{ ...LURE_BLOCK, text: 'The XR-6000 probe measures depth.' }] } }));
    expect(text).toBe(MODEL_ANSWER);
    expect(turn.refusedByModel()).toBe(false);
    expect(turn.entityMismatch()).toBeNull();
  });

  it('changes nothing with the switch off', async () => {
    const turn = turnFor({});
    const transforms = turn.transforms([], { guard });
    expect(transforms).toEqual([]);
    expect(await streamThrough(transforms)).toBe(MODEL_ANSWER);
    expect(turn.entityMismatch()).toBeNull();
  });

  it('applies only in strict mode without webSearch', async () => {
    const balanced = turnFor({ RAG_ENTITY_MISMATCH_REFUSAL: 'true' }, 'balanced');
    expect(await streamThrough(balanced.transforms([], { guard }))).toBe(MODEL_ANSWER);
    const web = turnFor({ RAG_ENTITY_MISMATCH_REFUSAL: 'true' });
    expect(await streamThrough(web.transforms([], { guard, webSearchOffered: true }))).toBe(MODEL_ANSWER);
  });

  it('decides once for a turn that builds no stream chain (eval whole-text twin)', () => {
    const turn = turnFor({ RAG_ENTITY_MISMATCH_REFUSAL: 'true' });
    expect(turn.decideEntityMismatch([LURE_BLOCK], { webSearchOffered: false })).toBe('identifier');
    const chain = applyAnswerPipelineToText(NO_ANSWER_SENTINEL, {
      refusalText: turn.sentinelRefusalText(false),
      finishReason: 'stop',
      language: turn.answerLanguage,
      channel: 'eval',
      guard: turn.guardPolicy(),
    });
    expect(chain.refused).toBe(true);
    expect(chain.text).toBe(fixedText('notices.no_information', 'en'));
  });

  it('decides nothing while the languages are unset', () => {
    vi.stubEnv('RAG_SUPPORTED_LANGUAGES', '');
    vi.stubEnv('RAG_PRIMARY_LANGUAGE', '');
    resetLanguageSettingsForTests();
    const turn = turnFor({ RAG_ENTITY_MISMATCH_REFUSAL: 'true' });
    expect(turn.decideEntityMismatch([LURE_BLOCK], { webSearchOffered: false })).toBeNull();
  });
});
