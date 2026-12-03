import { citeAliasFromHref } from '@/lib/chat/citation-markers';

interface HastNode {
  type: string;
  value?: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

interface HastText extends HastNode {
  type: 'text';
  value: string;
}

interface HastElement extends HastNode {
  type: 'element';
  tagName: string;
  children: HastNode[];
}

export const CITATION_GLUE_CLASS = 'whitespace-nowrap';

const TRAILING_WORD = /\S+$/u;
const LEADING_PUNCTUATION = /^[\p{Pe}\p{Pf}\p{Po}]+/u;

function isElement(node: HastNode | undefined): node is HastElement {
  return Boolean(node && node.type === 'element');
}

function isText(node: HastNode | undefined): node is HastText {
  return Boolean(node && node.type === 'text' && typeof (node as HastText).value === 'string');
}

function isCiteLink(node: HastNode | undefined): boolean {
  return isElement(node) && node.tagName === 'a' && citeAliasFromHref(node.properties?.href) !== null;
}

function textOf(node: HastNode): string {
  if (isText(node)) return node.value;
  return (node.children ?? []).map(textOf).join('');
}

function glue(children: HastNode[]): HastElement {
  return { type: 'element', tagName: 'span', properties: { className: [CITATION_GLUE_CLASS], dataCitationGlue: true }, children };
}

/** Splits off what must stay on the line before the first chip: the trailing word of a text node, or a whitespace-free inline element. */
function takeLead(node: HastNode | undefined): { keep: HastNode[]; lead: HastNode } | null {
  if (isText(node)) {
    const match = TRAILING_WORD.exec(node.value);
    if (!match) return null;
    const before = node.value.slice(0, match.index);
    return { keep: before ? [{ type: 'text', value: before }] : [], lead: { type: 'text', value: match[0] } };
  }
  if (isElement(node) && !isCiteLink(node)) {
    const text = textOf(node);
    if (text.length === 0 || /\s/u.test(text)) return null;
    return { keep: [], lead: node };
  }
  return null;
}

/** Splits off closing punctuation right after the last chip, so it never starts a line on its own. */
function takeTail(node: HastNode | undefined): { tail: HastNode; rest: HastNode[] } | null {
  if (!isText(node)) return null;
  const match = LEADING_PUNCTUATION.exec(node.value);
  if (!match) return null;
  const after = node.value.slice(match[0].length);
  return { tail: { type: 'text', value: match[0] }, rest: after ? [{ type: 'text', value: after }] : [] };
}

function glueChildren(children: HastNode[]): HastNode[] {
  if (!children.some(isCiteLink)) return children;
  const out: HastNode[] = [];
  let i = 0;
  while (i < children.length) {
    if (!isCiteLink(children[i])) {
      out.push(children[i]);
      i++;
      continue;
    }
    let end = i;
    while (isCiteLink(children[end + 1])) end++;
    const group = children.slice(i, end + 1);
    const lead = takeLead(out[out.length - 1]);
    if (lead) out.splice(out.length - 1, 1, ...lead.keep);
    const tail = takeTail(children[end + 1]);

    if (group.length === 1) {
      const parts = [...(lead ? [lead.lead] : []), group[0], ...(tail ? [tail.tail] : [])];
      out.push(parts.length > 1 ? glue(parts) : group[0]);
    } else {
      out.push(lead ? glue([lead.lead, group[0]]) : group[0]);
      out.push(...group.slice(1, -1));
      const last = group[group.length - 1];
      out.push(tail ? glue([last, tail.tail]) : last);
    }

    i = end + 1;
    if (tail) {
      out.push(...tail.rest);
      i++;
    }
  }
  return out;
}

function walk(node: HastNode): void {
  if (!node.children) return;
  if (isElement(node) && (node.tagName === 'pre' || node.tagName === 'code' || node.properties?.dataCitationGlue)) return;
  node.children = glueChildren(node.children);
  for (const child of node.children) walk(child);
}

/**
 * Rehype plugin for citation-aware answers: keeps the first chip of a `#cite-S<k>` group on the same line as the word
 * before it (and closing punctuation on the line of the last chip), so a chip group never opens a line on its own.
 * Chips inside a group can still wrap between each other.
 */
export function rehypeCitationGlue() {
  return (tree: HastNode) => {
    walk(tree);
  };
}
