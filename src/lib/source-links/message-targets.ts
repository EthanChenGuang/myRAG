import type { SourceLineTarget } from '@/lib/source-links/source-line';

export interface MessageSourceTarget extends SourceLineTarget {
  page: number | null;
}

export function sourceLineTargets(_content: unknown, _citations: unknown): MessageSourceTarget[] {
  return [];
}
