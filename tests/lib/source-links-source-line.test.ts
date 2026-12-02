import { describe, expect, test } from 'vitest';
import { linkSourceLines, sourceFileIdFromHref, SOURCE_FILE_HREF_PREFIX, type SourceLineTarget } from '@/lib/source-links/source-line';

const A = '3f2b8c1e-5d4a-4b6f-9a7c-1e2d3c4b5a69';
const B = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const ALPHA: SourceLineTarget = { documentId: A, names: ['Doc alpha.pdf'] };
const BETA: SourceLineTarget = { documentId: B, names: ['Doc beta.docx'] };
const link = (name: string, id: string) => `[${name}](${SOURCE_FILE_HREF_PREFIX}${id})`;

describe('linkSourceLines', () => {
  test('returns the very same string with no target', () => {
    const text = '**Source:** Doc alpha.pdf';
    expect(linkSourceLines(text, [])).toBe(text);
  });

  test('links a name on a bold Source line and keeps every other character', () => {
    const text = 'Answer text.\n\n**Source:** Doc alpha.pdf\n';
    expect(linkSourceLines(text, [ALPHA])).toBe(`Answer text.\n\n**Source:** ${link('Doc alpha.pdf', A)}\n`);
  });

  test('works for a label in another script', () => {
    expect(linkSourceLines('**来源：** Doc alpha.pdf', [ALPHA])).toBe(`**来源：** ${link('Doc alpha.pdf', A)}`);
    expect(linkSourceLines('**Fonte:** Doc alpha.pdf', [ALPHA])).toBe(`**Fonte:** ${link('Doc alpha.pdf', A)}`);
  });

  test('works with the colon right after the bold', () => {
    expect(linkSourceLines('**Source**: Doc alpha.pdf', [ALPHA])).toBe(`**Source**: ${link('Doc alpha.pdf', A)}`);
  });

  test('works in a list item', () => {
    expect(linkSourceLines('- **Source:** Doc alpha.pdf', [ALPHA])).toBe(`- ${'**Source:** '}${link('Doc alpha.pdf', A)}`);
    expect(linkSourceLines('1. **Source:** Doc alpha.pdf', [ALPHA])).toBe(`1. **Source:** ${link('Doc alpha.pdf', A)}`);
  });

  test('works with an emoji before the label', () => {
    expect(linkSourceLines('📄 **Source:** Doc alpha.pdf', [ALPHA])).toBe(`📄 **Source:** ${link('Doc alpha.pdf', A)}`);
  });

  test('keeps square brackets around the link', () => {
    expect(linkSourceLines('**Source:** [Doc alpha.pdf]', [ALPHA])).toBe(`**Source:** [${link('Doc alpha.pdf', A)}]`);
  });

  test('links two names separated by a comma', () => {
    expect(linkSourceLines('**Sources:** Doc alpha.pdf, Doc beta.docx', [ALPHA, BETA])).toBe(
      `**Sources:** ${link('Doc alpha.pdf', A)}, ${link('Doc beta.docx', B)}`,
    );
  });

  test('a target with two names links either one to the same document', () => {
    const target: SourceLineTarget = { documentId: A, names: ['Alpha handbook', 'Doc alpha.pdf'] };
    expect(linkSourceLines('**Source:** Alpha handbook; Doc alpha.pdf', [target])).toBe(
      `**Source:** ${link('Alpha handbook', A)}; ${link('Doc alpha.pdf', A)}`,
    );
  });

  test('prefers the longer name', () => {
    const shortName: SourceLineTarget = { documentId: B, names: ['Doc alpha'] };
    expect(linkSourceLines('**Source:** Doc alpha.pdf', [shortName, ALPHA])).toBe(`**Source:** ${link('Doc alpha.pdf', A)}`);
  });

  test('upper-case ids are written lower-case in the href', () => {
    expect(linkSourceLines('**Source:** Doc alpha.pdf', [{ documentId: A.toUpperCase(), names: ['Doc alpha.pdf'] }])).toBe(
      `**Source:** ${link('Doc alpha.pdf', A)}`,
    );
  });

  test('matches a name in another Unicode normal form', () => {
    const nfc = 'Résumé file.pdf'.normalize('NFC');
    const nfd = nfc.normalize('NFD');
    const out = linkSourceLines(`**Source:** ${nfd}`, [{ documentId: A, names: [nfc] }]);
    expect(out).toBe(`**Source:** [${nfd}](${SOURCE_FILE_HREF_PREFIX}${A})`);
  });

  test('escapes markdown characters in the link text', () => {
    const name = 'Doc_a*b[c]`d\\e.pdf';
    const out = linkSourceLines(`**Source:** ${name}`, [{ documentId: A, names: [name] }]);
    expect(out).toBe(`**Source:** [Doc\\_a\\*b\\[c\\]\\\`d\\\\e.pdf](${SOURCE_FILE_HREF_PREFIX}${A})`);
  });

  describe('no link', () => {
    test('when the name is part of a longer name before it', () => {
      const text = '**Source:** Annual Doc alpha.pdf';
      expect(linkSourceLines(text, [{ documentId: A, names: ['Annual Doc alpha.pdf'.slice(7)] }])).toBe(text);
    });
    test('when the name is part of a longer name after it', () => {
      const text = '**Source:** Doc alpha.pdf.bak';
      expect(linkSourceLines(text, [ALPHA])).toBe(text);
    });
    test('when two targets share the name', () => {
      const text = '**Source:** Doc alpha.pdf';
      expect(linkSourceLines(text, [ALPHA, { documentId: B, names: ['Doc alpha.pdf'] }])).toBe(text);
    });
    test('when the name is shorter than three characters', () => {
      const text = '**Source:** ab';
      expect(linkSourceLines(text, [{ documentId: A, names: ['ab'] }])).toBe(text);
    });
    test('when the line does not start with a bold label', () => {
      for (const text of ['Source: Doc alpha.pdf', 'See **Source:** Doc alpha.pdf', 'The file Doc alpha.pdf says so.', '*Source:* Doc alpha.pdf']) {
        expect(linkSourceLines(text, [ALPHA])).toBe(text);
      }
    });
    test('when the bold label has no colon', () => {
      const text = '**Source** Doc alpha.pdf';
      expect(linkSourceLines(text, [ALPHA])).toBe(text);
    });
    test('when the bold label is longer than 40 characters', () => {
      const text = `**${'x'.repeat(41)}:** Doc alpha.pdf`;
      expect(linkSourceLines(text, [ALPHA])).toBe(text);
    });
    test('when the name stands in inline code', () => {
      const text = '**Source:** `Doc alpha.pdf`';
      expect(linkSourceLines(text, [ALPHA])).toBe(text);
    });
    test('when the line stands in a fenced block', () => {
      const text = '```\n**Source:** Doc alpha.pdf\n```\n';
      expect(linkSourceLines(text, [ALPHA])).toBe(text);
    });
    test('when the name already stands inside a markdown link', () => {
      const text = '**Source:** [Doc alpha.pdf](https://example.invalid/x)';
      expect(linkSourceLines(text, [ALPHA])).toBe(text);
    });
    test('when the name is the label itself', () => {
      const text = '**Doc alpha.pdf:** something else';
      expect(linkSourceLines(text, [ALPHA])).toBe(text);
    });
    test('when the target id is not a UUID', () => {
      const text = '**Source:** Doc alpha.pdf';
      expect(linkSourceLines(text, [{ documentId: 'doc-1', names: ['Doc alpha.pdf'] }])).toBe(text);
    });
    test('when the case differs', () => {
      const text = '**Source:** doc alpha.pdf';
      expect(linkSourceLines(text, [ALPHA])).toBe(text);
    });
  });
});

describe('sourceFileIdFromHref', () => {
  test('reads the id back, lower-case', () => {
    expect(sourceFileIdFromHref(`${SOURCE_FILE_HREF_PREFIX}${A.toUpperCase()}`)).toBe(A);
    expect(sourceFileIdFromHref(`${SOURCE_FILE_HREF_PREFIX}${A}`)).toBe(A);
  });
  test.each([`#cite-S1`, `/api/documents/${A}/original`, `${SOURCE_FILE_HREF_PREFIX}not-a-uuid`, `${SOURCE_FILE_HREF_PREFIX}${A}x`, '', `x${SOURCE_FILE_HREF_PREFIX}${A}`])(
    'returns null for %j',
    (href) => {
      expect(sourceFileIdFromHref(href)).toBeNull();
    },
  );
  test('returns null for a non-string', () => {
    expect(sourceFileIdFromHref(undefined)).toBeNull();
    expect(sourceFileIdFromHref(42)).toBeNull();
  });
});
