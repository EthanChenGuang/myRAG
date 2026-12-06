/**
 * Pages a signed-out visitor may open: shared chats (the server decides per share with canViewShared), the embed
 * window and demo that third-party sites load, pricing, and the neutral source-unavailable notice.
 */
const PUBLIC_PREFIXES = ['/shared', '/embed', '/pricing', '/pricing-stripe', '/source-unavailable'] as const;

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** With auth enabled, a signed-out visitor is sent to /auth unless already there or on a public page. */
export function needsSignInRedirect(pathname: string): boolean {
  if (pathname === '/auth' || pathname.startsWith('/auth/')) return false;
  return !isPublicPath(pathname);
}
