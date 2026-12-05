/**
 * U+0000 cannot be stored in a PostgreSQL text or jsonb value: a writer call that carries one fails with SQLSTATE 22P05
 * (untranslatable character) and the whole version stops. The character has no meaning in document text, so it is removed where
 * parse output enters the pipeline and again on the content arguments of the chunk and field writers.
 */

const NUL = '\u0000';

/** The text without U+0000; the same string when it holds none. */
export function stripNul(text: string): string {
  return text.includes(NUL) ? text.split(NUL).join('') : text;
}

/** How many U+0000 characters the text holds. */
export function countNul(text: string): number {
  let count = 0;
  for (let at = text.indexOf(NUL); at !== -1; at = text.indexOf(NUL, at + 1)) count += 1;
  return count;
}

/** A copy of a JSON-like value with U+0000 removed from every string, keys included; values without one are returned as they are. */
export function stripNulDeep<T>(value: T): T {
  if (typeof value === 'string') return stripNul(value) as T;
  if (Array.isArray(value)) {
    let changed = false;
    const out = value.map((item) => {
      const next = stripNulDeep(item);
      if (next !== item) changed = true;
      return next;
    });
    return (changed ? out : value) as T;
  }
  if (value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    let changed = false;
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      const nextKey = stripNul(key);
      const next = stripNulDeep(item);
      if (nextKey !== key || next !== item) changed = true;
      out[nextKey] = next;
    }
    return (changed ? out : value) as T;
  }
  return value;
}
