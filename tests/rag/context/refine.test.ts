import { describe, expect, it, vi } from 'vitest';
import { assembleContext, type AssembleInput, type AssemblyCandidate, type AssemblyDocumentRow } from '@/lib/rag/context/assemble';
import { countContextTokens } from '@/lib/rag/context/budget';
import { assertQuestionLast, finalizePromptBudget, planPromptBudget, type BudgetMessage } from '@/lib/rag/context/prompt-budget';
import { promptBudgetConfig } from '@/lib/rag/context/prompt-budget-config';
import {
  prepareRefine,
  refineContextShape,
  renderRefineContext,
  runRefine,
  splitIntoBatches,
  type RefineRequest,
} from '@/lib/rag/context/refine';
import { buildAliasMap, createCitationLabeler } from '@/lib/rag/generation/citations/blocks';
import { fixedText } from '@/lib/rag/lang/texts';
import type { ContextBlock } from '@/lib/rag/types';

const QUESTION = 'What does the sample record say about item seven?';

function block(n: number, overrides: Partial<ContextBlock> = {}): ContextBlock {
  return {
    documentId: `doc-${n}`,
    documentName: `note-${n}.txt`,
    documentVersion: null,
    chunkIds: [`chunk-${n}`],
    page: null,
    sectionPath: null,
    title: `note-${n}.txt`,
    text: `Sample passage ${n}.`,
    isImage: false,
    alias: `S${n}`,
    ...overrides,
  };
}

function ten(): ContextBlock[] {
  return Array.from({ length: 10 }, (_, i) => block(i + 1));
}

const flat = (b: { text: string }) => (b.text.startsWith('LONG') ? 1000 : 100);

function messagesWith(documents: string): BudgetMessage[] {
  return [
    { role: 'system', content: `You answer from the documents.\n${documents}` },
    { role: 'user', content: QUESTION },
  ];
}

function requestFor(documents: string): RefineRequest {
  return { messages: messagesWith(documents), documents };
}

describe('splitIntoBatches (05.2.1-26)', () => {
  it('ten ranked blocks with a batch budget fitting four give [1-4], [5-8], [9-10]', () => {
    const split = splitIntoBatches(ten(), 400, 4, { estimate: flat });
    expect(split.batches.map((batch) => batch.map((b) => b.alias))).toEqual([
      ['S1', 'S2', 'S3', 'S4'],
      ['S5', 'S6', 'S7', 'S8'],
      ['S9', 'S10'],
    ]);
    expect(split.droppedDocuments).toBe(0);
  });

  it('with refine_max_calls the batches stop at the limit; lower-ranked blocks beyond them are dropped and counted', () => {
    const split = splitIntoBatches(ten(), 200, 4, { estimate: flat });
    expect(split.batches).toHaveLength(4);
    expect(split.batches.flat().map((b) => b.alias)).toEqual(['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8']);
    expect(split.droppedDocuments).toBe(2);
    expect(promptBudgetConfig().refine_max_calls).toBe(4);
  });

  it('keeps the aliases assigned once over all blocks: a final citation to a block of batch 1 stays valid', () => {
    const all = ten();
    const split = splitIntoBatches(all, 400, 4, { estimate: flat });
    const aliases = buildAliasMap(all).aliases;
    expect(split.batches[0]![1]).toBe(all[1]);
    for (const b of split.batches.flat()) expect(aliases.has(b.alias!)).toBe(true);
    const finalCitations = ['S2', 'S9'];
    expect(finalCitations.every((alias) => aliases.has(alias))).toBe(true);
    expect(split.batches.at(-1)!.map((b) => b.alias)).not.toContain('S2');
  });

  it('a first-ranked block larger than one batch is truncated to fit; a lower-ranked one is dropped', () => {
    const blocks = [block(1, { text: `LONG ${'alpha '.repeat(3000)}` }), block(2), block(3, { text: `LONG ${'beta '.repeat(3000)}` }), block(4)];
    const split = splitIntoBatches(blocks, 400, 4);
    expect(split.batches[0]).toHaveLength(1);
    expect(split.batches[0]![0]!.alias).toBe('S1');
    expect(countContextTokens(split.batches[0]![0]!.text)).toBeLessThanOrEqual(400);
    expect(split.batches.flat().map((b) => b.alias)).toEqual(['S1', 'S2', 'S4']);
    expect(split.droppedDocuments).toBe(1);
  });
});

describe('runRefine (05.2.1-26)', () => {
  const shape = { tagged: true, links: '' };
  const label = fixedText('labels.earlier_draft', 'en');

  function build(part: { blocks: readonly ContextBlock[]; drafts: readonly string[] }): RefineRequest {
    return requestFor(renderRefineContext(part.blocks, shape, part.drafts.length > 0 ? { label, texts: part.drafts } : null));
  }

  it('two drafts, then one streamed final call with the last batch and one block labelled earlier_draft holding both drafts', async () => {
    const batches = splitIntoBatches(ten(), 400, 4, { estimate: flat }).batches;
    const generateDraft = vi.fn(async (_request: RefineRequest, index: number) => `Draft ${index + 1} cites [S${index * 4 + 1}].`);
    const streamFinal = vi.fn(async (_request: RefineRequest) => 'stream');
    const outcome = await runRefine({ batches, question: QUESTION, buildRequest: build, fits: () => true, generateDraft, streamFinal });

    expect(outcome).toMatchObject({ mode: 'refine', calls: 3, droppedDocuments: 0, stream: 'stream' });
    expect(generateDraft).toHaveBeenCalledTimes(2);
    expect(streamFinal).toHaveBeenCalledTimes(1);
    const draftDocs = generateDraft.mock.calls.map(([request]) => request.documents);
    expect(draftDocs[0]).toContain('Sample passage 4.');
    expect(draftDocs[0]).not.toContain('Sample passage 5.');
    expect(draftDocs[1]).toContain('Sample passage 8.');
    expect(draftDocs.every((docs) => !docs.includes(label))).toBe(true);
    const final = streamFinal.mock.calls[0]![0].documents;
    expect(final).toContain('Sample passage 9.');
    expect(final).toContain('Sample passage 10.');
    expect(final).not.toContain('Sample passage 1.');
    expect(final.split(label)).toHaveLength(2);
    expect(final).toContain('Draft 1 cites [S1].');
    expect(final).toContain('Draft 2 cites [S5].');
    expect(final.indexOf('<documents>')).toBeLessThan(final.indexOf(label));
    expect(final.indexOf(label)).toBeLessThan(final.indexOf('</documents>'));
  });

  it('generateDraft throwing on batch 2: fallback truncate and nothing else is called', async () => {
    const batches = splitIntoBatches(ten(), 400, 4, { estimate: flat }).batches;
    const generateDraft = vi.fn(async (_request: RefineRequest, index: number) => {
      if (index === 1) throw new Error('provider failure');
      return 'Draft one.';
    });
    const streamFinal = vi.fn(async () => 'stream');
    const outcome = await runRefine({ batches, question: QUESTION, buildRequest: build, fits: () => true, generateDraft, streamFinal });

    expect(outcome.mode).toBe('fallback_truncate');
    expect(outcome).toMatchObject({ reason: 'draft_failed', calls: 2 });
    expect(generateDraft).toHaveBeenCalledTimes(2);
    expect(streamFinal).not.toHaveBeenCalled();
    expect(outcome).not.toHaveProperty('stream');
  });

  it('at most four calls, whatever the number of batches', async () => {
    const batches = splitIntoBatches(ten(), 100, 10, { estimate: flat }).batches;
    expect(batches).toHaveLength(10);
    const generateDraft = vi.fn(async () => 'Draft.');
    const streamFinal = vi.fn(async () => 'stream');
    const outcome = await runRefine({ batches, question: QUESTION, buildRequest: build, fits: () => true, generateDraft, streamFinal });

    expect(generateDraft.mock.calls.length + streamFinal.mock.calls.length).toBe(4);
    expect(outcome).toMatchObject({ mode: 'refine', calls: 4, droppedDocuments: 6 });
  });

  it('every request built passes assertQuestionLast and fits the window; the final drops its lowest-ranked blocks to fit', async () => {
    const blocks = Array.from({ length: 9 }, (_, i) => block(i + 1, { text: `Sample passage ${i + 1}. ${'word '.repeat(400)}` }));
    const plan = planPromptBudget({
      window: 4000,
      family: null,
      parts: { system: 'You answer from the documents.', rules: '', tools: '', question: QUESTION },
      history: [],
      answerReserve: 500,
      documentTarget: 6000,
    });
    expect(plan.status).toBe('ok');
    const fits = (request: RefineRequest) =>
      finalizePromptBudget(plan, { builtParts: { documents: request.documents }, droppedDocuments: 0 }).action === 'confirmed';
    const estimate = (b: ContextBlock) => countContextTokens(renderRefineContext([b], shape, null));
    const batches = splitIntoBatches(blocks, plan.packingBudget, 4, { estimate }).batches;
    expect(batches.length).toBeGreaterThan(1);
    const seen: RefineRequest[] = [];
    const lastBatch = batches.at(-1)!;
    let draftWords = 25;
    const draftOf = (words: number) => `Long draft. ${'word '.repeat(words)}`;
    const draftsWith = (first: string) => [first, ...Array.from({ length: batches.length - 2 }, () => 'Short draft.')];
    while (fits(build({ blocks: lastBatch, drafts: draftsWith(draftOf(draftWords)) }))) draftWords += 25;
    const longDraft = draftOf(draftWords);
    expect(fits(build({ blocks: lastBatch.slice(0, -1), drafts: draftsWith(longDraft) }))).toBe(true);
    const outcome = await runRefine({
      batches,
      question: QUESTION,
      buildRequest: (part) => {
        const request = build(part);
        seen.push(request);
        return request;
      },
      fits,
      generateDraft: async (_request, index) => (index === 0 ? longDraft : 'Short draft.'),
      streamFinal: async (request) => request,
    });

    expect(outcome.mode).toBe('refine');
    const sentRequests = [...seen.filter((r) => !r.documents.includes(label)), ...(outcome.mode === 'refine' ? [outcome.stream] : [])];
    for (const request of sentRequests) {
      expect(() => assertQuestionLast(request.messages, QUESTION)).not.toThrow();
      expect(fits(request)).toBe(true);
    }
    expect(outcome.droppedDocuments).toBeGreaterThan(0);
  });

  it('a request whose question is not last is never sent: fallback with no call', async () => {
    const batches = splitIntoBatches(ten(), 400, 4, { estimate: flat }).batches;
    const generateDraft = vi.fn(async () => 'Draft.');
    const streamFinal = vi.fn(async () => 'stream');
    const outcome = await runRefine({
      batches,
      question: QUESTION,
      buildRequest: (part) => {
        const request = build(part);
        return { ...request, messages: [...request.messages, { role: 'assistant', content: 'trailing text' }] };
      },
      fits: () => true,
      generateDraft,
      streamFinal,
    });
    expect(outcome).toMatchObject({ mode: 'fallback_truncate', calls: 0 });
    expect(generateDraft).not.toHaveBeenCalled();
    expect(streamFinal).not.toHaveBeenCalled();
  });

  it('an intermediate request over the window falls back before any call', async () => {
    const batches = splitIntoBatches(ten(), 400, 4, { estimate: flat }).batches;
    const generateDraft = vi.fn(async () => 'Draft.');
    const outcome = await runRefine({
      batches,
      question: QUESTION,
      buildRequest: build,
      fits: (request) => !request.documents.includes('Sample passage 5.'),
      generateDraft,
      streamFinal: async () => 'stream',
    });
    expect(outcome).toMatchObject({ mode: 'fallback_truncate', reason: 'request_too_large', calls: 0 });
    expect(generateDraft).not.toHaveBeenCalled();
  });

  it('drafts carrying the no-answer sentinel or calculation tags are neutralized before the final call', async () => {
    const batches = splitIntoBatches(ten(), 400, 4, { estimate: flat }).batches;
    const streamFinal = vi.fn(async (request: RefineRequest) => request.documents);
    await runRefine({
      batches,
      question: QUESTION,
      buildRequest: build,
      fits: () => true,
      generateDraft: async (_r, index) => (index === 0 ? '%%NO_ANSWER_IN_CONTEXT%%' : 'Partial answer [S5]. %%NO_ANSWER_IN_CONTEXT%%'),
      streamFinal,
    });
    const final = streamFinal.mock.calls[0]![0].documents;
    expect(final).not.toContain('%%NO_ANSWER_IN_CONTEXT%%');
    expect(final).toContain('Partial answer [S5].');
  });
});

describe('renderRefineContext and prepareRefine (05.2.1-26)', () => {
  function candidate(id: string, documentId: string, similarity: number, content: string): AssemblyCandidate {
    return { chunk_id: id, document_id: documentId, content, similarity };
  }
  function row(id: string, filename: string): AssemblyDocumentRow {
    return { id, filename, created_at: '2026-01-01T00:00:00Z', content: null, metadata: null };
  }
  function assembled(contextTagging: boolean, withLinks: boolean) {
    const candidates = [
      candidate('a1', 'doc-A', 0.9, `alpha first ${'lorem '.repeat(200)}`),
      candidate('b1', 'doc-B', 0.85, `beta only ${'ipsum '.repeat(200)}`),
      candidate('a2', 'doc-A', 0.8, `alpha second ${'dolor '.repeat(200)}`),
      candidate('c1', 'doc-C', 0.7, `gamma only ${'amet '.repeat(200)}`),
    ];
    const input: AssembleInput = {
      queryText: 'sample record item',
      candidates,
      documents: new Map([row('doc-A', 'alpha.pdf'), row('doc-B', 'beta.pdf'), row('doc-C', 'gamma.pdf')].map((doc) => [doc.id, doc])),
      chunkMetadata: new Map(
        withLinks ? [['b1', { urls: [{ url: 'https://example.invalid/page', text: 'page', context: 'page' }] }]] : [],
      ) as AssembleInput['chunkMetadata'],
      referenced: null,
      isGPTModel: false,
      ragMode: 'strict',
      webSearchEnabled: false,
      applyRelevanceFilter: false,
      citationLabeler: createCitationLabeler(),
      ...(contextTagging ? { contextTagging: true } : {}),
    };
    return { out: assembleContext(input), ranked: candidates.map((c) => c.chunk_id) };
  }

  for (const tagged of [false, true]) {
    for (const withLinks of [false, true]) {
      it(`re-renders the assembled context exactly (tagged ${tagged}, links ${withLinks})`, () => {
        const { out } = assembled(tagged, withLinks);
        const shape = refineContextShape(out.context);
        expect(shape.tagged).toBe(tagged);
        expect(shape.links.length > 0).toBe(withLinks);
        expect(renderRefineContext(out.blocks!, shape, null)).toBe(out.context);
      });
    }
  }

  it('evidence fitting one batch: single, the assembled context is used as it is', () => {
    const { out, ranked } = assembled(true, false);
    const prepared = prepareRefine({ context: out.context, blocks: out.blocks!, rankedChunkIds: ranked, packingBudget: 100000 });
    expect(prepared.kind).toBe('single');
  });

  it('evidence over one batch: rank-ordered batches, a truncate context of the first batch, blocks keep their aliases', () => {
    const { out, ranked } = assembled(false, true);
    const budget = Math.ceil(countContextTokens(out.context) / 2);
    const prepared = prepareRefine({ context: out.context, blocks: out.blocks!, rankedChunkIds: ranked, packingBudget: budget });
    expect(prepared.kind).toBe('refine');
    if (prepared.kind !== 'refine') return;
    expect(prepared.batches.length).toBeGreaterThan(1);
    expect(prepared.batches[0]![0]!.chunkIds).toEqual(['a1']);
    expect(prepared.batches.flat().map((b) => b.alias).sort()).toEqual(out.blocks!.map((b) => b.alias).sort());
    expect(countContextTokens(prepared.truncateContext)).toBeLessThanOrEqual(budget);
    expect(prepared.truncateContext).toContain('alpha first');
    expect(prepared.truncateContext).toContain('https://example.invalid/page');
    expect(prepared.render(prepared.batches.at(-1)!, ['A draft.'], 'en')).toContain(fixedText('labels.earlier_draft', 'en'));
  });
});
