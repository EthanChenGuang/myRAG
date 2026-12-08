import crypto from 'node:crypto';
import { RetrieveTenantTokenSchema, type RetrieveTenantToken } from '@/lib/rag-eval/contracts.generated';
import { scopeAccessFilter } from './access';
import { assertTenantScope, scopeKey, type TenantScope } from './scope';

// PYR-02, D-10, D-11 (owner choice body-hash, plan 08-07): the signed tenant token of a Python retrieval. Wire format as the voice
// token: base64url(JSON claims) "." base64url(HMAC-SHA256(secret as UTF-8, the first part as ASCII)), both unpadded. The Python
// verifier (rag_sidecar/retrieval/token.py) runs the same vectors (tests/fixtures/python-parity/retrieve-token.json).

export const RETRIEVE_TOKEN_AUDIENCE = 'rag-retrieve';
export const MIN_RETRIEVE_SECRET_LENGTH = 32;
export const RETRIEVE_TOKEN_TTL_SECONDS = 60;
export const MAX_RETRIEVE_TOKEN_LENGTH = 16384;
const CLOCK_SKEW_SECONDS = 30;
const JTI_BYTES = 16;

export type RetrieveTokenProfile = 'chat' | 'embed';

export type RetrieveTokenReason =
  | 'secret_not_configured'
  | 'malformed'
  | 'too_long'
  | 'bad_signature'
  | 'bad_version'
  | 'bad_audience'
  | 'expired'
  | 'issued_in_future'
  | 'payload_mismatch';

export type MintRetrieveTokenResult =
  | { ok: true; token: string; claims: RetrieveTenantToken }
  | { ok: false; status: 503; reason: 'secret_not_configured' | 'too_long' };

export type VerifyRetrieveTokenResult =
  | { ok: true; claims: RetrieveTenantToken }
  | { ok: false; status: 401 | 503; reason: RetrieveTokenReason };

export interface MintRetrieveTokenInput {
  scope: TenantScope;
  profile: RetrieveTokenProfile;
  /** The exact JSON string that is sent as the request payload; its UTF-8 bytes are hashed into `bh`. */
  payload: string;
  secret: string | undefined;
  /** Epoch milliseconds; defaults to the current time. */
  now?: number;
}

export interface VerifyRetrieveTokenOptions {
  secret: string | undefined;
  /** The payload string as received. */
  payload: string;
  /** Epoch milliseconds; defaults to the current time. */
  now?: number;
}

const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;
const LONE_SURROGATE_RE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

/** Well-formed text only: a lone surrogate has no UTF-8 form, so both runtimes would have to guess one. */
function wellFormed(text: string): boolean {
  return !LONE_SURROGATE_RE.test(text);
}

/** At least 32 UTF-16 code units (String length), counted the same way by the Python verifier. */
function hasUsableSecret(secret: string | undefined): secret is string {
  return typeof secret === 'string' && secret.length >= MIN_RETRIEVE_SECRET_LENGTH && wellFormed(secret);
}

function sha256(value: Buffer): Buffer {
  return crypto.createHash('sha256').update(value).digest();
}

function hmac(secret: string, part0: string): string {
  return crypto.createHmac('sha256', Buffer.from(secret, 'utf8')).update(Buffer.from(part0, 'ascii')).digest('base64url');
}

function payloadHash(payload: string): string {
  return crypto.createHash('sha256').update(Buffer.from(payload, 'utf8')).digest('hex');
}

function seconds(now: number | undefined): number {
  return Math.floor((now ?? Date.now()) / 1000);
}

/**
 * Stage-2 WR-02: the part of the claims rule JSON Schema cannot state, so the generated schema does not hold it. The uuid after "u:" is
 * uid, the uuid after "o:" is oid. RetrieveTenantToken._claims_rule (Python) holds the same rule.
 */
function tenantKeyNamesItsIds(claims: RetrieveTenantToken): boolean {
  if (claims.tk.startsWith('u:')) return claims.uid === claims.tk.slice(2);
  if (claims.tk.startsWith('o:')) return claims.oid === claims.tk.slice(2);
  return true;
}

/** Mints the token from a TenantScope only: the tenant key, the user, the organization and the access come from the scope. */
export function mintRetrieveToken(input: MintRetrieveTokenInput): MintRetrieveTokenResult {
  const { scope, profile, payload, secret } = input;
  assertTenantScope(scope);
  if (!hasUsableSecret(secret)) return { ok: false, status: 503, reason: 'secret_not_configured' };
  if (typeof payload !== 'string' || !wellFormed(payload)) {
    throw new Error('[RAG Tenant] retrieve payload is not well-formed text');
  }
  const access = scopeAccessFilter(scope);
  const iat = seconds(input.now);
  const claims: RetrieveTenantToken = {
    v: 1,
    aud: RETRIEVE_TOKEN_AUDIENCE,
    iat,
    exp: iat + RETRIEVE_TOKEN_TTL_SECONDS,
    jti: crypto.randomBytes(JTI_BYTES).toString('base64url'),
    tk: scopeKey(scope),
    uid: scope.userId,
    oid: scope.organizationId,
    pf: profile,
    am: access.mode,
    ak: access.mode === 'keys' ? [...access.keys] : [],
    ash: access.mode === 'keys' ? access.setHash : null,
    bh: payloadHash(payload),
  };
  const part0 = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const token = `${part0}.${hmac(secret, part0)}`;
  if (token.length > MAX_RETRIEVE_TOKEN_LENGTH) return { ok: false, status: 503, reason: 'too_long' };
  const checked = RetrieveTenantTokenSchema.safeParse(claims);
  if (!checked.success) {
    const paths = checked.error.issues.map((issue) => issue.path.join('.') || '$').join(', ');
    throw new Error(`[RAG Tenant] retrieve token claims invalid: ${paths}`);
  }
  if (!tenantKeyNamesItsIds(checked.data)) throw new Error('[RAG Tenant] retrieve token claims invalid: tk');
  return { ok: true, token, claims };
}

function refuse(reason: Exclude<RetrieveTokenReason, 'secret_not_configured'>): { ok: false; status: 401; reason: RetrieveTokenReason } {
  return { ok: false, status: 401, reason };
}

const UTF8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

/** The claims text of a signed first part; null when the base64url is not canonical or the bytes are not UTF-8. */
function decodeClaims(part0: string): string | null {
  const bytes = Buffer.from(part0, 'base64url');
  if (bytes.toString('base64url') !== part0) return null;
  try {
    return UTF8.decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Order: usable secret, string and length, two non-empty base64url parts, signature (constant time, on the received text, before any
 * JSON is parsed), typed `v` and `aud`, version, audience, the claims schema, lifetime (0 < exp - iat <= 60, `malformed`), expiry,
 * issued-in-future, payload hash.
 */
export function verifyRetrieveToken(token: unknown, options: VerifyRetrieveTokenOptions): VerifyRetrieveTokenResult {
  if (!hasUsableSecret(options.secret)) return { ok: false, status: 503, reason: 'secret_not_configured' };
  if (typeof token !== 'string' || token.length === 0) return refuse('malformed');
  if (token.length > MAX_RETRIEVE_TOKEN_LENGTH) return refuse('too_long');
  const parts = token.split('.');
  if (parts.length !== 2) return refuse('malformed');
  const [part0, signature] = parts as [string, string];
  if (!BASE64URL_RE.test(part0) || !BASE64URL_RE.test(signature)) return refuse('malformed');

  const expected = hmac(options.secret, part0);
  if (!crypto.timingSafeEqual(sha256(Buffer.from(signature, 'ascii')), sha256(Buffer.from(expected, 'ascii')))) {
    return refuse('bad_signature');
  }

  const text = decodeClaims(part0);
  if (text === null) return refuse('malformed');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return refuse('malformed');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return refuse('malformed');
  const raw = parsed as Record<string, unknown>;
  if (typeof raw.v !== 'number' || typeof raw.aud !== 'string') return refuse('malformed');
  if (raw.v !== 1) return refuse('bad_version');
  if (raw.aud !== RETRIEVE_TOKEN_AUDIENCE) return refuse('bad_audience');
  const checked = RetrieveTenantTokenSchema.safeParse(raw);
  if (!checked.success || !tenantKeyNamesItsIds(checked.data)) return refuse('malformed');
  const claims = checked.data;
  // WR-01: the verifier holds the 60-second lifetime itself, so a token minted with a distant exp (or exp in milliseconds) is refused.
  if (claims.exp <= claims.iat || claims.exp - claims.iat > RETRIEVE_TOKEN_TTL_SECONDS) return refuse('malformed');

  const now = seconds(options.now);
  if (claims.exp <= now) return refuse('expired');
  if (claims.iat > now + CLOCK_SKEW_SECONDS) return refuse('issued_in_future');

  const payload = options.payload;
  if (typeof payload !== 'string' || !wellFormed(payload)) return refuse('payload_mismatch');
  if (!crypto.timingSafeEqual(Buffer.from(payloadHash(payload), 'ascii'), Buffer.from(claims.bh, 'ascii'))) {
    return refuse('payload_mismatch');
  }

  return {
    ok: true,
    claims: {
      v: 1,
      aud: RETRIEVE_TOKEN_AUDIENCE,
      iat: claims.iat,
      exp: claims.exp,
      jti: claims.jti,
      tk: claims.tk,
      uid: claims.uid,
      oid: claims.oid,
      pf: claims.pf,
      am: claims.am,
      ak: [...claims.ak],
      ash: claims.ash,
      bh: claims.bh,
    },
  };
}
