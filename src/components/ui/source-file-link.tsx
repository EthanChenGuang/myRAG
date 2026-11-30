'use client';

import type { ReactNode } from 'react';

export interface SourceFileLinkProps {
  documentId: string;
  page?: number | null;
  kind: 'pdf' | 'file';
  title?: string;
  variant?: 'row' | 'inline';
  handlers?: Pick<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'onClick' | 'onAuxClick'>;
  children?: ReactNode;
  className?: string;
}

export function SourceFileLink(_props: SourceFileLinkProps): ReactNode {
  return null;
}
