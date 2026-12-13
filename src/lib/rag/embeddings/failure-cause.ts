/**
 * Why an embedding call failed, in a form that is safe to log and print: the serving host, the HTTP status, the provider's error code and a
 * short message with anything that looks like a key redacted. Never the texts, the key or an env value.
 */
export interface EmbedFailureCause {
  host: string | null;
  status: number | null;
  code: string | null;
  message: string | null;
}

const MAX_MESSAGE = 200;
const MAX_CODE = 64;

const SECRET_PATTERNS: Array<[RegExp, string]> = [
  [/\bBearer\s+\S+/gi, 'Bearer [redacted]'],
  [/\b(sk|rk|pk|pa)-[^\s"'`,;)]+/gi, '$1-[redacted]'],
  [/\b(api[_-]?key|token|secret|password)(["']?\s*[:=]\s*["']?)[^\s"'`,;)]+/gi, '$1$2[redacted]'],
  [/\b[A-Za-z0-9_-]{32,}\b/g, '[redacted]'],
];

/** Replaces key-like substrings (sk-…, Bearer …, key=…, long opaque tokens) with a marker. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) out = out.replace(pattern, replacement);
  return out;
}

function shortText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const flat = redactSecrets(value.replace(/\s+/g, ' ').trim());
  if (flat === '') return null;
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

function field(value: unknown, key: string): unknown {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined;
}

/** The provider's error code: `code` on the error, or `code`/`type` in the vendor body the SDK keeps on `error`. */
export function providerCodeOf(error: unknown): string | null {
  const body = field(error, 'error');
  const nested = field(body, 'error');
  for (const candidate of [field(error, 'code'), field(body, 'code'), field(nested, 'code'), field(error, 'type'), field(body, 'type')]) {
    if (typeof candidate === 'string' && candidate.trim() !== '') return shortText(candidate, MAX_CODE);
    if (typeof candidate === 'number' && Number.isFinite(candidate)) return String(candidate);
  }
  return null;
}

/** The error's message, flattened, redacted and cut to a short length. */
export function providerDetailOf(error: unknown): string | null {
  const detail = field(error, 'detail');
  if (typeof detail === 'string') return shortText(detail, MAX_MESSAGE);
  return error instanceof Error ? shortText(error.message, MAX_MESSAGE) : null;
}

/** Builds the safe cause of a failed embedding call. `host` names the serving host when the error does not carry one. */
export function embedFailureCause(error: unknown, options: { host?: string | null } = {}): EmbedFailureCause {
  const ownHost = field(error, 'host');
  const status = field(error, 'status');
  return {
    host: options.host ?? (typeof ownHost === 'string' && ownHost !== '' ? ownHost : null),
    status: typeof status === 'number' && Number.isFinite(status) ? status : null,
    code: providerCodeOf(error),
    message: providerDetailOf(error),
  };
}

/** One line for a CLI report: `host=… status=… code=… message="…"`, leaving out what is unknown. */
export function formatEmbedFailureCause(cause: EmbedFailureCause): string {
  const parts: string[] = [];
  if (cause.host) parts.push(`host=${cause.host}`);
  if (cause.status !== null) parts.push(`status=${cause.status}`);
  if (cause.code) parts.push(`code=${cause.code}`);
  if (cause.message) parts.push(`message=${JSON.stringify(cause.message)}`);
  return parts.length > 0 ? parts.join(' ') : 'no detail';
}
