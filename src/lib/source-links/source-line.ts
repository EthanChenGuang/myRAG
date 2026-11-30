export const SOURCE_FILE_HREF_PREFIX = '#source-file-';

export interface SourceLineTarget {
  documentId: string;
  names: readonly string[];
}

export function linkSourceLines(text: string, _targets: readonly SourceLineTarget[]): string {
  return text;
}

export function sourceFileIdFromHref(_href: unknown): string | null {
  return null;
}
