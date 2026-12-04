import { describe, expect, test } from 'vitest';
import * as provider from '@/components/providers/sources-provider';
import type { Source } from '@/components/providers/sources-provider';
import type { AnswerRecord } from '@/lib/rag-eval/contracts.generated';

/** D-06.3-06: a purged document's citation quote must not stay in the browser's cached sources. */

const HASH = 'a'.repeat(64);

const citedEntry = (documentId: string, quote: string, withLink = true): Source => ({
  title: `Doc ${documentId}`,
  type: 'document',
  provider: 'Document Database',
  cited: true,
  ...(withLink ? { documentId } : {}),
  citation: { n: 1, alias: 'S1', quote, page: 2, sectionPath: null, unavailable: false, withdrawn: false, withdrawnAt: null, documentId, messageId: 'msg-1' },
});

const plainEntry = (documentId: string): Source => ({
  title: `Doc ${documentId}`,
  type: 'document',
  provider: 'Document Database',
  documentId,
  snippet: 'neutral snippet text',
  content: 'neutral content text',
  url: '/doc',
});

const WEB: Source = { title: 'Web page', type: 'web', url: 'https://example.com/a', provider: 'Exa', snippet: 'web snippet' };

function memoryStorage(seed: Record<string, string> = {}) {
  const data = new Map(Object.entries(seed));
  return {
    data,
    getItem: (key: string) => (data.has(key) ? data.get(key)! : null),
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

function record(documents: Record<string, 'current' | 'unavailable' | 'withdrawn'>, citations: Array<Record<string, unknown>> = []): AnswerRecord {
  return { answerId: '7d4a2c8e-1f3b-4c5d-9e6f-0a1b2c3d4e5f', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', documents, citations } as unknown as AnswerRecord;
}

describe('withdrawn sources in the browser cache (D-06.3-06)', () => {
  test('the provider exports the scrub helpers', () => {
    expect(typeof provider.scrubWithdrawnSources).toBe('function');
    expect(typeof provider.withdrawnDocumentIds).toBe('function');
    expect(typeof provider.scrubStoredSources).toBe('function');
  });

  test('citation entries carry the cited document id even without the availability map', () => {
    const entries = provider.citationSourcesFor(
      { answerId: '7d4a2c8e-1f3b-4c5d-9e6f-0a1b2c3d4e5f', citationStrategy: 'chunk-alias', citations: [{ n: 1, alias: 'S1', chunkIds: ['c1'], documentId: 'doc-a', documentName: 'Doc A', documentVersion: 1, page: null, quote: 'The neutral sample sentence describes a widget.', quoteHash: HASH, sectionPath: null, strategy: 'chunk-alias' }] },
      undefined,
    );
    expect(entries[0].citation?.documentId).toBe('doc-a');
    expect(entries[0].documentId).toBeUndefined();
  });

  test('withdrawnDocumentIds reads the availability map and withdrawn citations of every record', () => {
    const ids = provider.withdrawnDocumentIds({
      a: record({ 'doc-a': 'withdrawn', 'doc-b': 'current' }),
      b: record({}, [{ documentId: 'doc-c', withdrawn: true }, { documentId: 'doc-d' }]),
    });
    expect([...ids].sort()).toEqual(['doc-a', 'doc-c']);
  });

  test('scrubWithdrawnSources replaces the quote, text and link of a withdrawn document and keeps every other entry', () => {
    const sources = [citedEntry('doc-a', 'secret quote'), citedEntry('doc-b', 'kept quote'), plainEntry('doc-a'), WEB];
    const scrubbed = provider.scrubWithdrawnSources(sources, new Set(['doc-a']));
    const text = JSON.stringify(scrubbed);
    expect(text).not.toContain('secret quote');
    expect(text).not.toContain('neutral snippet text');
    expect(text).not.toContain('neutral content text');
    expect(scrubbed[0]).toMatchObject({ withdrawn: true, citation: { quote: '', withdrawn: true, n: 1 } });
    expect(scrubbed[0].documentId).toBeUndefined();
    expect(scrubbed[1]).toEqual(sources[1]);
    expect(scrubbed[2]).toMatchObject({ withdrawn: true, title: 'Doc doc-a' });
    expect(scrubbed[2].url).toBeUndefined();
    expect(scrubbed[3]).toEqual(WEB);
  });

  test('an entry already marked withdrawn never keeps a quote, whatever the id set', () => {
    const stale = citedEntry('doc-x', 'old quote', false);
    stale.citation = { ...stale.citation!, withdrawn: true };
    const scrubbed = provider.scrubWithdrawnSources([stale], new Set());
    expect(JSON.stringify(scrubbed)).not.toContain('old quote');
  });

  test('scrubStoredSources rewrites the cached list of the chat and leaves it untouched when nothing is withdrawn', () => {
    const storage = memoryStorage({ sources_chat: JSON.stringify([citedEntry('doc-a', 'secret quote'), WEB]) });
    const before = storage.getItem('sources_chat');
    expect(provider.scrubStoredSources(storage, 'sources_chat', new Set(['doc-z']))).toBeNull();
    expect(storage.getItem('sources_chat')).toBe(before);

    const next = provider.scrubStoredSources(storage, 'sources_chat', new Set(['doc-a']));
    expect(next).not.toBeNull();
    expect(storage.getItem('sources_chat')).not.toContain('secret quote');
    expect(JSON.parse(storage.getItem('sources_chat')!)).toHaveLength(2);
  });

  test('scrubStoredSources ignores a missing or unreadable cache', () => {
    const storage = memoryStorage({ broken: '{not json' });
    expect(provider.scrubStoredSources(storage, 'absent', new Set(['doc-a']))).toBeNull();
    expect(provider.scrubStoredSources(storage, 'broken', new Set(['doc-a']))).toBeNull();
    expect(storage.getItem('broken')).toBe('{not json');
  });
});
