import { describe, expect, test } from 'vitest';
import { sourceLineTargets } from '@/lib/source-links/message-targets';

/** Phase 5.5 (05.5-10): the documents a message refers to, with the names only one of them carries. Synthetic names only. */
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';

function byId(list: ReturnType<typeof sourceLineTargets>) {
  return Object.fromEntries(list.map((t) => [t.documentId, t]));
}

describe('sourceLineTargets', () => {
  test('collects ids from metadata usedDocuments, query_documents results, document_reference parts and citations', () => {
    const content = [
      { type: 'text', text: 'x' },
      { type: 'metadata', usedDocuments: [{ id: A, name: 'Doc alpha.pdf' }] },
      { type: 'tool_result', toolName: 'query_documents', result: { documents: [{ documentId: B, title: 'Doc beta.pdf' }] } },
      { type: 'tool-result', toolName: 'query_documents', output: { documents: [{ id: C, filename: 'Doc gamma.txt' }] } },
    ];
    const ids = sourceLineTargets(content, []).map((t) => t.documentId).sort();
    expect(ids).toEqual([A, B, C]);
    const fromRef = sourceLineTargets([{ type: 'document_reference', documents: [{ id: A, name: 'Doc alpha.pdf' }] }], []);
    expect(fromRef.map((t) => t.documentId)).toEqual([A]);
    const fromCitation = sourceLineTargets([], [{ documentId: B, documentName: 'Doc beta.pdf', page: null }]);
    expect(fromCitation).toEqual([{ documentId: B, names: ['Doc beta.pdf'], page: null }]);
  });

  test('ids are compared lower-case and appear once', () => {
    const content = [
      { type: 'metadata', usedDocuments: [{ id: A.toUpperCase(), name: 'Doc alpha.pdf' }] },
      { type: 'document_reference', documents: [{ id: A, name: 'Doc alpha.pdf' }] },
    ];
    expect(sourceLineTargets(content, [{ documentId: A.toUpperCase(), documentName: 'Doc alpha.pdf' }])).toEqual([
      { documentId: A, names: ['Doc alpha.pdf'], page: null },
    ]);
  });

  test('an id that is not a UUID is ignored', () => {
    const content = [{ type: 'document_reference', documents: [{ id: 'Doc alpha.pdf', name: 'Doc alpha.pdf' }, { id: 'k3j9x', name: 'Doc beta.pdf' }] }];
    expect(sourceLineTargets(content, [{ documentId: 'doc-alpha', documentName: 'Doc alpha.pdf' }])).toEqual([]);
  });

  test('names are the distinct, trimmed, non-empty title, name, filename and citation document name', () => {
    const content = [
      { type: 'metadata', usedDocuments: [{ id: A, name: '  Doc alpha.pdf ', filename: 'alpha-file.pdf', title: '' }] },
      { type: 'tool_result', toolName: 'query_documents', result: { documents: [{ documentId: A, title: 'Alpha title', name: 'Doc alpha.pdf' }] } },
    ];
    const [target] = sourceLineTargets(content, [{ documentId: A, documentName: 'Alpha cited' }]);
    expect([...target.names].sort()).toEqual(['Alpha cited', 'Alpha title', 'Doc alpha.pdf', 'alpha-file.pdf'].sort());
  });

  test('a name two documents carry is removed from both; an entry left without a name is dropped', () => {
    const content = [
      { type: 'metadata', usedDocuments: [{ id: A, name: 'Shared.pdf', filename: 'alpha.pdf' }, { id: B, name: 'Shared.pdf' }] },
    ];
    const targets = byId(sourceLineTargets(content, []));
    expect(targets[A].names).toEqual(['alpha.pdf']);
    expect(targets[B]).toBeUndefined();
  });

  test('page: the valid page of a payload entry, else the page all citations share, else none', () => {
    const content = [
      { type: 'metadata', usedDocuments: [{ id: A, name: 'Doc alpha.pdf', page: 7 }, { id: B, name: 'Doc beta.pdf', page: 0 }, { id: C, name: 'Doc gamma.pdf' }] },
    ];
    const citations = [
      { documentId: A, documentName: 'Doc alpha.pdf', page: 3 },
      { documentId: B, documentName: 'Doc beta.pdf', page: 5 },
      { documentId: B, documentName: 'Doc beta.pdf', page: 5 },
      { documentId: C, documentName: 'Doc gamma.pdf', page: 2 },
      { documentId: C, documentName: 'Doc gamma.pdf', page: 9 },
    ];
    const targets = byId(sourceLineTargets(content, citations));
    expect(targets[A].page).toBe(7);
    expect(targets[B].page).toBe(5);
    expect(targets[C].page).toBeNull();
    const oneMissing = byId(sourceLineTargets([], [
      { documentId: A, documentName: 'Doc alpha.pdf', page: 4 },
      { documentId: A, documentName: 'Doc alpha.pdf', page: null },
    ]));
    expect(oneMissing[A].page).toBeNull();
  });

  test('string, null or malformed content gives an empty list and throws nothing', () => {
    expect(sourceLineTargets('**Source:** Doc alpha.pdf', null)).toEqual([]);
    expect(sourceLineTargets(null, undefined)).toEqual([]);
    expect(sourceLineTargets([null, 3, 'x', { type: 'metadata', usedDocuments: 'x' }, { type: 'metadata', usedDocuments: [null, { id: 5 }] },
      { type: 'tool_result', toolName: 'query_documents', result: null }, { type: 'document_reference', documents: {} }], [null, 'x', { documentId: 7 }])).toEqual([]);
  });
});
