/** Build-time browser switch for source links: only the trimmed literal `true` is on. */
export const SOURCE_LINKS_ENABLED = (process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS ?? '').trim() === 'true';
