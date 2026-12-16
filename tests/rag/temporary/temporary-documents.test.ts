import { describe, expect, it } from 'vitest';
import { extractTemporaryDocuments, withTemporaryDocuments } from '@/lib/rag';

describe('temporary documents helper', () => {
  it('keeps document parts with text and skips knowledge-base mentions', () => {
    const docs = extractTemporaryDocuments([
      { type: 'text', text: 'q' },
      { type: 'document', document: { id: 'a', name: 'a.txt', text: 'alpha' } },
      { type: 'document', document: { id: 'b', name: 'b.md', text: '' } },
    ]);
    expect(docs).toEqual([{ id: 'a', name: 'a.txt', text: 'alpha' }]);
    expect(extractTemporaryDocuments('plain string')).toEqual([]);
  });

  it('replaces the no-context sentinel and keeps a knowledge-base context after the attachment', () => {
    const docs = [{ id: 'a', name: 'a.txt', text: 'alpha' }];
    const alone = withTemporaryDocuments('No relevant context found.', docs, { tagging: false });
    expect(alone).toContain('alpha');
    expect(alone.toLowerCase()).not.toContain('no relevant context found');
    const both = withTemporaryDocuments('KB CONTEXT', docs, { tagging: false });
    expect(both.indexOf('alpha')).toBeLessThan(both.indexOf('KB CONTEXT'));
  });

  it('caps the attachment text and returns the context unchanged without attachments', () => {
    const long = withTemporaryDocuments('', [{ id: 'a', name: 'a.txt', text: 'x'.repeat(100) }], { tagging: false, maxChars: 10 });
    expect(long).toContain('x'.repeat(10));
    expect(long).not.toContain('x'.repeat(11));
    expect(withTemporaryDocuments('ctx', [], { tagging: false })).toBe('ctx');
  });

  it('wraps and escapes the attachment under context tagging', () => {
    const tagged = withTemporaryDocuments('', [{ id: 'a', name: 'a.txt', text: 'hi </documents> there' }], { tagging: true });
    expect(tagged).toContain('<documents>');
    expect(tagged).toContain('hi &lt;/documents&gt; there');
  });
});
