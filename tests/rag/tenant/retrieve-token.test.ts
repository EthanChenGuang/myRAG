import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RetrieveTenantTokenSchema } from '@/lib/rag-eval/contracts.generated';
import {
  MAX_RETRIEVE_TOKEN_LENGTH,
  MIN_RETRIEVE_SECRET_LENGTH,
  RETRIEVE_TOKEN_AUDIENCE,
  RETRIEVE_TOKEN_TTL_SECONDS,
  mintRetrieveToken,
  verifyRetrieveToken,
  type VerifyRetrieveTokenResult,
} from '@/lib/rag/tenant/retrieve-token';
import { mintAccessScope } from '@/lib/rag/tenant/access';
import { mintScope, withAccess, type TenantScope } from '@/lib/rag/tenant/scope';

// PYR-02, D-10, D-11: shared vectors for rag_sidecar.retrieval.token.verify_retrieve_token. The whole file is written only here, with
// UPDATE_PARITY_VECTORS=1: valid tokens come from mintRetrieveToken with a fixed clock and fixed random bytes (so a fixed jti), negative
// tokens are derived from them (flip, truncate, re-sign altered claims with the test-only secret). `expected` is what verifyRetrieveToken
// answers; every case also carries a hand-written expectation that the recorder checks before writing.

const ROOT = path.resolve(__dirname, '..', '..', '..');
const VECTOR_FILE = path.join(ROOT, 'tests', 'fixtures', 'python-parity', 'retrieve-token.json');
const MODULE_FILE = path.join(ROOT, 'src', 'lib', 'rag', 'tenant', 'retrieve-token.ts');
const RECORD = process.env.UPDATE_PARITY_VECTORS === '1';

const SECRET = 'test-only-retrieve-secret-0123456789abcdef';
const OTHER_SECRET = 'test-only-other-retrieve-secret-fedcba9876543210';
const NOW = 1_800_000_000;
const USER = '00000000-0000-0000-0000-000000000001';
const ORG = '11111111-1111-1111-1111-111111111111';
const GROUP = '00000000-0000-0000-0000-000000000010';
const OTHER_USER = '00000000-0000-0000-0000-000000000002';
/** A UUID with hex letters, so a case can tell lower from upper case. */
const HEX_ID = 'abcdef00-0000-0000-0000-0000000000ab';
const HEX_ID_UPPER = HEX_ID.toUpperCase();
const PAYLOAD = '{"request_id":"0123456789abcdef0123456789abcdef","variants":[]}';
const PAYLOAD_ZH = '{"q":"年假有几天？","note":"tab\\tand \\u00e9 and \\"quote\\""}';
const NON_BMP = '\u{1F600}';

type AccessDesc = { mode: 'off' | 'admin_all' | 'keys'; keys: string[] } | 'unattached';

interface MintDesc {
  kind: 'personal' | 'org' | 'single';
  user: string | null;
  org: string | null;
  access: AccessDesc;
  profile: 'chat' | 'embed';
  /** Epoch seconds of the mint. */
  now: number;
  /** The 16 random bytes the jti is made from, as hex. */
  jti_bytes: string;
}

interface VectorInput {
  secret: string;
  /** Epoch seconds of the verification. */
  now: number;
  payload: string;
  token: string;
  mint?: MintDesc;
}

type Expected = { ok: true; claims: Record<string, unknown> } | { ok: false; status: number; reason: string };

interface VectorCase {
  name: string;
  input: VectorInput;
  expected: Expected;
}

interface VectorFile {
  description: string;
  cases: VectorCase[];
}

function b64url(bytes: Buffer | string): string {
  return (typeof bytes === 'string' ? Buffer.from(bytes, 'utf8') : bytes).toString('base64url');
}

function sign(part0: string, secret: string): string {
  return crypto.createHmac('sha256', Buffer.from(secret, 'utf8')).update(Buffer.from(part0, 'ascii')).digest('base64url');
}

function signed(claimsText: string | Buffer, secret = SECRET): string {
  const part0 = b64url(claimsText);
  return `${part0}.${sign(part0, secret)}`;
}

function sha256Hex(text: string): string {
  return crypto.createHash('sha256').update(Buffer.from(text, 'utf8')).digest('hex');
}

function scopeOf(desc: MintDesc): TenantScope {
  const base =
    desc.kind === 'single'
      ? mintScope('single', null, null)
      : desc.kind === 'personal'
        ? mintScope('personal', desc.user, null)
        : mintScope('org', desc.user, desc.org);
  if (desc.access === 'unattached') return base;
  return withAccess(base, mintAccessScope(desc.access.mode, desc.access.keys));
}

function fixedJtiBytes(index: number): string {
  return Buffer.from(Array.from({ length: 16 }, (_, i) => (index * 16 + i) % 256)).toString('hex');
}

/** Mints through the public function with a fixed clock and fixed random bytes; returns the token. */
function mintFixed(desc: MintDesc, payload: string, secret = SECRET): string {
  const spy = vi.spyOn(crypto, 'randomBytes').mockImplementation(((size: number) => {
    expect(size).toBe(16);
    return Buffer.from(desc.jti_bytes, 'hex');
  }) as unknown as typeof crypto.randomBytes);
  try {
    const result = mintRetrieveToken({ scope: scopeOf(desc), profile: desc.profile, payload, secret, now: desc.now * 1000 });
    if (!result.ok) throw new Error(`mint refused: ${result.reason}`);
    return result.token;
  } finally {
    spy.mockRestore();
  }
}

function claimsTextOf(token: string): string {
  return Buffer.from(token.split('.')[0]!, 'base64url').toString('utf8');
}

function claimsOf(token: string): Record<string, unknown> {
  return JSON.parse(claimsTextOf(token)) as Record<string, unknown>;
}

function resign(token: string, edit: (claims: Record<string, unknown>) => void): string {
  const claims = claimsOf(token);
  edit(claims);
  return signed(JSON.stringify(claims));
}

function resignText(token: string, edit: (text: string) => string): string {
  const before = claimsTextOf(token);
  const after = edit(before);
  if (after === before) throw new Error('text edit changed nothing');
  return signed(after);
}

function flipChar(text: string, index: number): string {
  const ch = text[index]!;
  return `${text.slice(0, index)}${ch === 'A' ? 'B' : 'A'}${text.slice(index + 1)}`;
}

function run(input: VectorInput): Expected {
  const result: VerifyRetrieveTokenResult = verifyRetrieveToken(input.token, {
    secret: input.secret,
    now: input.now * 1000,
    payload: input.payload,
  });
  if (result.ok) return { ok: true, claims: { ...result.claims } };
  return { ok: false, status: result.status, reason: result.reason };
}

interface CaseDef {
  name: string;
  input: VectorInput;
  /** Hand-written: 'ok' or the reason code. */
  want: string;
}

const PERSONAL_KEYS: MintDesc = {
  kind: 'personal',
  user: USER,
  org: null,
  access: { mode: 'keys', keys: ['all', `g:${GROUP}`, `u:${USER}`] },
  profile: 'chat',
  now: NOW,
  jti_bytes: fixedJtiBytes(1),
};

function caseDefs(): CaseDef[] {
  const defs: CaseDef[] = [];
  const add = (name: string, want: string, input: VectorInput) => defs.push({ name, want, input });
  const base = mintFixed(PERSONAL_KEYS, PAYLOAD);
  const [part0, signature] = base.split('.') as [string, string];
  const at = (token: string, extra: Partial<VectorInput> = {}): VectorInput => ({ secret: SECRET, now: NOW, payload: PAYLOAD, token, ...extra });

  // Valid tokens, minted by mintRetrieveToken.
  add('mint_personal_keys_chat', 'ok', { ...at(base), mint: PERSONAL_KEYS });
  const orgAdmin: MintDesc = {
    kind: 'org',
    user: USER,
    org: ORG,
    access: { mode: 'admin_all', keys: [] },
    profile: 'embed',
    now: NOW,
    jti_bytes: fixedJtiBytes(2),
  };
  add('mint_org_admin_all_embed', 'ok', { ...at(mintFixed(orgAdmin, PAYLOAD)), mint: orgAdmin });
  const orgOff: MintDesc = { kind: 'org', user: null, org: ORG, access: { mode: 'off', keys: [] }, profile: 'chat', now: NOW, jti_bytes: fixedJtiBytes(3) };
  add('mint_org_without_user_off', 'ok', { ...at(mintFixed(orgOff, PAYLOAD)), mint: orgOff });
  const singleUnattached: MintDesc = { kind: 'single', user: null, org: null, access: 'unattached', profile: 'embed', now: NOW, jti_bytes: fixedJtiBytes(4) };
  add('mint_single_unattached_off', 'ok', { ...at(mintFixed(singleUnattached, PAYLOAD)), mint: singleUnattached });
  const singleKeys: MintDesc = { kind: 'single', user: null, org: null, access: { mode: 'keys', keys: ['all'] }, profile: 'chat', now: NOW, jti_bytes: fixedJtiBytes(5) };
  add('mint_single_keys_chat', 'ok', { ...at(mintFixed(singleKeys, PAYLOAD)), mint: singleKeys });
  const zh: MintDesc = { ...PERSONAL_KEYS, jti_bytes: fixedJtiBytes(6) };
  add('payload_zh_and_escapes', 'ok', { ...at(mintFixed(zh, PAYLOAD_ZH), { payload: PAYLOAD_ZH }), mint: zh });
  const secret32 = 'test-only-secret-0123456789abcde';
  const at32: MintDesc = { ...PERSONAL_KEYS, jti_bytes: fixedJtiBytes(7) };
  add('secret_32_ascii_units', 'ok', { ...at(mintFixed(at32, PAYLOAD, secret32), { secret: secret32 }), mint: at32 });
  const secretNonBmp = `test-only-secret-0123456789abc${NON_BMP}`;
  const atNonBmp: MintDesc = { ...PERSONAL_KEYS, jti_bytes: fixedJtiBytes(8) };
  add('secret_non_bmp_32_units_31_code_points', 'ok', {
    ...at(mintFixed(atNonBmp, PAYLOAD, secretNonBmp), { secret: secretNonBmp }),
    mint: atNonBmp,
  });

  // Clock boundaries on the base token (iat NOW, exp NOW + 60).
  add('exp_is_now_plus_1', 'ok', at(base, { now: NOW + RETRIEVE_TOKEN_TTL_SECONDS - 1 }));
  add('exp_is_now', 'expired', at(base, { now: NOW + RETRIEVE_TOKEN_TTL_SECONDS }));
  add('iat_is_now_plus_30', 'ok', at(base, { now: NOW - 30 }));
  add('iat_is_now_plus_31', 'issued_in_future', at(base, { now: NOW - 31 }));
  add('replay_same_token_and_payload', 'ok', at(base, { now: NOW + 30 }));

  // Secret.
  add('secret_31_ascii_units', 'secret_not_configured', at(base, { secret: 'test-only-secret-0123456789abcd' }));
  add('secret_non_bmp_31_units', 'secret_not_configured', at(base, { secret: `test-only-secret-0123456789ab${NON_BMP}` }));
  add('secret_lone_surrogate', 'secret_not_configured', at(base, { secret: `test-only-secret-0123456789abcde\uD800` }));
  add('secret_empty', 'secret_not_configured', at(base, { secret: '' }));
  add('secret_unusable_before_malformed_token', 'secret_not_configured', at('', { secret: 'short' }));

  // Length and shape.
  add('token_empty', 'malformed', at(''));
  add('token_16384_chars_passes_length', 'bad_signature', at(`${'A'.repeat(MAX_RETRIEVE_TOKEN_LENGTH - 44)}.${'A'.repeat(43)}`));
  add('token_16385_chars', 'too_long', at(`${'A'.repeat(MAX_RETRIEVE_TOKEN_LENGTH - 43)}.${'A'.repeat(43)}`));
  add('token_too_long_before_shape', 'too_long', at('.'.repeat(MAX_RETRIEVE_TOKEN_LENGTH + 1)));
  add('one_part', 'malformed', at(part0));
  add('three_parts', 'malformed', at(`${base}.${signature}`));
  add('empty_first_part', 'malformed', at(`.${signature}`));
  add('empty_second_part', 'malformed', at(`${part0}.`));
  add('padded_signature', 'malformed', at(`${base}=`));
  add('padded_first_part', 'malformed', at(`${part0}=.${signature}`));
  add('standard_base64_character', 'malformed', at(`${part0}.+${signature.slice(1)}`));
  add('non_ascii_first_part', 'malformed', at(`${part0}é.${signature}`));
  add('non_bmp_first_part', 'malformed', at(`${part0}${NON_BMP}.${signature}`));

  // Signature.
  add('flipped_signature_character', 'bad_signature', at(`${part0}.${flipChar(signature, 0)}`));
  add('flipped_last_signature_character', 'bad_signature', at(`${part0}.${signature.slice(0, -1)}${signature.endsWith('A') ? 'B' : 'A'}`));
  add('signature_of_another_secret', 'bad_signature', at(signed(claimsTextOf(base), OTHER_SECRET)));
  add('claims_edited_without_resign', 'bad_signature', at(`${b64url(claimsTextOf(base).replace(USER, ORG))}.${signature}`));
  add('flipped_first_part_character', 'bad_signature', at(`${flipChar(part0, 5)}.${signature}`));

  // Signed but not valid claims.
  add('signed_non_json', 'malformed', at(signed('not json at all')));
  add('signed_json_array', 'malformed', at(signed('[1,2,3]')));
  add('signed_json_null', 'malformed', at(signed('null')));
  const dangling = (() => {
    let text = b64url(claimsTextOf(base));
    while (text.length % 4 !== 1) text += 'A';
    return text;
  })();
  add('signed_dangling_base64_character', 'malformed', at(`${dangling}.${sign(dangling, SECRET)}`));
  const nonCanonical = (() => {
    const text = b64url('{"v":1}');
    const last = text[text.length - 1]!;
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const swapped = text.slice(0, -1) + alphabet[alphabet.indexOf(last) + 1]!;
    return swapped;
  })();
  add('signed_non_canonical_base64_bits', 'malformed', at(`${nonCanonical}.${sign(nonCanonical, SECRET)}`));
  const textWithAud = claimsTextOf(base);
  const invalidUtf8 = Buffer.concat([
    Buffer.from(textWithAud.slice(0, textWithAud.indexOf('"rag-retrieve"') + 13), 'utf8'),
    Buffer.from([0xff]),
    Buffer.from(textWithAud.slice(textWithAud.indexOf('"rag-retrieve"') + 13), 'utf8'),
  ]);
  add('signed_invalid_utf8_in_audience', 'malformed', at(signed(invalidUtf8)));
  add('signed_utf8_bom', 'malformed', at(signed(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(claimsTextOf(base), 'utf8')]))));
  add('signed_nan_exp', 'malformed', at(resignText(base, (t) => t.replace(/"exp":\d+/, '"exp":NaN'))));
  add('signed_infinity_exp', 'malformed', at(resignText(base, (t) => t.replace(/"exp":\d+/, '"exp":1e400'))));
  add('signed_fractional_exp', 'malformed', at(resignText(base, (t) => t.replace(/"exp":\d+/, '"exp":1800000060.5'))));
  add('signed_exp_beyond_safe_integer', 'malformed', at(resignText(base, (t) => t.replace(/"exp":\d+/, '"exp":9007199254740993'))));
  add('signed_integral_float_exp', 'ok', at(resignText(base, (t) => t.replace(/"exp":\d+/, '"exp":1800000060.0'))));
  add('signed_exponent_exp', 'ok', at(resignText(base, (t) => t.replace(/"exp":\d+/, '"exp":1.80000006e9'))));
  add('signed_string_exp', 'malformed', at(resign(base, (c) => (c.exp = String(c.exp)))));
  add('signed_negative_iat', 'malformed', at(resign(base, (c) => (c.iat = -1))));
  add('signed_v_true', 'malformed', at(resign(base, (c) => (c.v = true))));
  add('signed_v_string', 'malformed', at(resign(base, (c) => (c.v = '1'))));
  add('signed_v_missing', 'malformed', at(resign(base, (c) => delete c.v)));
  add('signed_aud_missing', 'malformed', at(resign(base, (c) => delete c.aud)));
  add('signed_aud_number', 'malformed', at(resign(base, (c) => (c.aud = 1))));
  add('signed_v_2', 'bad_version', at(resign(base, (c) => (c.v = 2))));
  add('signed_v_fraction', 'bad_version', at(resignText(base, (t) => t.replace('"v":1', '"v":1.5'))));
  add('signed_v_integral_float', 'ok', at(resignText(base, (t) => t.replace('"v":1', '"v":1.0'))));
  add('signed_v_2_and_missing_tk', 'bad_version', at(resign(base, (c) => ((c.v = 2), delete c.tk))));
  add('signed_other_audience', 'bad_audience', at(resign(base, (c) => (c.aud = 'voice-rag'))));
  add('signed_other_audience_and_expired', 'bad_audience', at(resign(base, (c) => ((c.aud = 'rag-retrieve '), (c.exp = NOW)))));
  add('signed_extra_claim', 'malformed', at(resign(base, (c) => (c.qh = sha256Hex('x')))));
  add('signed_missing_bh', 'malformed', at(resign(base, (c) => delete c.bh)));
  add('signed_missing_ash', 'malformed', at(resign(base, (c) => delete c.ash)));
  add('signed_keys_mode_without_keys', 'malformed', at(resign(base, (c) => (c.ak = []))));
  add('signed_off_mode_with_keys', 'malformed', at(resign(base, (c) => (c.am = 'off'))));
  add('signed_bad_tenant_key', 'malformed', at(resign(base, (c) => (c.tk = `x:${USER}`))));
  add('signed_bad_profile', 'malformed', at(resign(base, (c) => (c.pf = 'voice'))));
  add('signed_short_jti', 'malformed', at(resign(base, (c) => (c.jti = 'abc'))));
  add('signed_uppercase_bh', 'malformed', at(resign(base, (c) => (c.bh = String(c.bh).toUpperCase()))));
  add('signed_expired_and_payload_mismatch', 'expired', at(resign(base, (c) => ((c.iat = NOW - 60), (c.exp = NOW))), { payload: `${PAYLOAD} ` }));
  add('signed_resigned_exp_now_plus_1', 'ok', at(resign(base, (c) => (c.exp = NOW + 1))));

  // Lifetime (stage-2 WR-01): 0 < exp - iat <= 60, checked after the claims schema and before expiry.
  add('lifetime_exp_max_safe_integer', 'malformed', at(resign(base, (c) => (c.exp = Number.MAX_SAFE_INTEGER))));
  add('lifetime_exp_in_milliseconds', 'malformed', at(resign(base, (c) => (c.exp = (NOW + RETRIEVE_TOKEN_TTL_SECONDS) * 1000))));
  add('lifetime_exp_before_iat', 'malformed', at(resign(base, (c) => ((c.iat = NOW + 20), (c.exp = NOW + 10)))));
  add('lifetime_exp_equals_iat', 'malformed', at(resign(base, (c) => ((c.iat = NOW + 10), (c.exp = NOW + 10)))));
  add('lifetime_iat_zero', 'malformed', at(resign(base, (c) => ((c.iat = 0), (c.exp = NOW + RETRIEVE_TOKEN_TTL_SECONDS)))));
  add('lifetime_60s_valid', 'ok', at(resign(base, (c) => ((c.iat = NOW - 5), (c.exp = NOW + 55)))));
  add('lifetime_61s', 'malformed', at(resign(base, (c) => ((c.iat = NOW - 5), (c.exp = NOW + 56)))));
  add('lifetime_61s_and_expired', 'malformed', at(resign(base, (c) => ((c.iat = NOW - 100), (c.exp = NOW - 39)))));
  add('lifetime_61s_and_issued_in_future', 'malformed', at(resign(base, (c) => ((c.iat = NOW + 31), (c.exp = NOW + 92)))));
  add('lifetime_61s_and_payload_mismatch', 'malformed', at(resign(base, (c) => (c.exp = NOW + 61)), { payload: `${PAYLOAD} ` }));
  add('lifetime_61s_and_other_audience', 'bad_audience', at(resign(base, (c) => ((c.aud = 'voice-rag'), (c.exp = NOW + 61)))));

  // Claim consistency (stage-2 WR-02): what mintScope and scopeAccessFilter can produce, and nothing else.
  add('claims_personal_tenant_of_another_user', 'malformed', at(resign(base, (c) => (c.uid = OTHER_USER))));
  add('claims_personal_with_organization', 'malformed', at(resign(base, (c) => (c.oid = ORG))));
  add('claims_personal_without_user', 'malformed', at(resign(base, (c) => (c.uid = null))));
  add('claims_single_with_user', 'malformed', at(resign(base, (c) => ((c.tk = 's:default'), (c.oid = null)))));
  add('claims_single_with_organization', 'malformed', at(resign(base, (c) => ((c.tk = 's:default'), (c.uid = null), (c.oid = ORG)))));
  add('claims_single_resigned_valid', 'ok', at(resign(base, (c) => ((c.tk = 's:default'), (c.uid = null), (c.oid = null)))));
  add('claims_org_without_organization', 'malformed', at(resign(base, (c) => ((c.tk = `o:${ORG}`), (c.oid = null)))));
  add('claims_org_of_another_organization', 'malformed', at(resign(base, (c) => ((c.tk = `o:${ORG}`), (c.oid = OTHER_USER)))));
  add('claims_org_with_other_user_valid', 'ok', at(resign(base, (c) => ((c.tk = `o:${ORG}`), (c.oid = ORG), (c.uid = OTHER_USER)))));
  add('claims_keys_without_set_hash', 'malformed', at(resign(base, (c) => (c.ash = null))));
  add('claims_admin_all_with_set_hash', 'malformed', at(resign(base, (c) => ((c.am = 'admin_all'), (c.ak = [])))));
  add('claims_off_with_set_hash', 'malformed', at(resign(base, (c) => ((c.am = 'off'), (c.ak = [])))));
  add('claims_lowercase_hex_ids_valid', 'ok', at(resign(base, (c) => ((c.tk = `u:${HEX_ID}`), (c.uid = HEX_ID), (c.ak = ['all', `g:${HEX_ID}`])))));
  add('claims_uppercase_personal_tenant', 'malformed', at(resign(base, (c) => ((c.tk = `u:${HEX_ID_UPPER}`), (c.uid = HEX_ID_UPPER)))));
  add('claims_uppercase_user_only', 'malformed', at(resign(base, (c) => ((c.tk = `u:${HEX_ID}`), (c.uid = HEX_ID_UPPER)))));
  add('claims_uppercase_org_tenant', 'malformed', at(resign(base, (c) => ((c.tk = `o:${HEX_ID_UPPER}`), (c.oid = HEX_ID_UPPER)))));
  add('claims_uppercase_access_key', 'malformed', at(resign(base, (c) => (c.ak = ['all', `g:${HEX_ID_UPPER}`]))));

  // Payload binding, byte for byte, no normalisation.
  add('payload_other_string', 'payload_mismatch', at(base, { payload: '{"request_id":"ffffffffffffffffffffffffffffffff","variants":[]}' }));
  add('payload_whitespace_added', 'payload_mismatch', at(base, { payload: JSON.stringify(JSON.parse(PAYLOAD), null, 1) }));
  add('payload_empty', 'payload_mismatch', at(base, { payload: '' }));
  const nfcPayload = '{"q":"café"}';
  const nfc: MintDesc = { ...PERSONAL_KEYS, jti_bytes: fixedJtiBytes(9) };
  const nfcToken = mintFixed(nfc, nfcPayload);
  add('payload_nfc_matches', 'ok', { ...at(nfcToken, { payload: nfcPayload }), mint: nfc });
  add('payload_nfd_differs', 'payload_mismatch', at(nfcToken, { payload: '{"q":"café"}' }));
  add('payload_escaped_form_differs', 'payload_mismatch', at(nfcToken, { payload: '{"q":"caf\\u00e9"}' }));
  const replacementPayload = '{"q":"�"}';
  const repl: MintDesc = { ...PERSONAL_KEYS, jti_bytes: fixedJtiBytes(10) };
  const replToken = mintFixed(repl, replacementPayload);
  add('payload_replacement_character_matches', 'ok', { ...at(replToken, { payload: replacementPayload }), mint: repl });
  add('payload_lone_surrogate_differs', 'payload_mismatch', at(replToken, { payload: '{"q":"\uD800"}' }));
  return defs;
}

function buildVectorFile(): VectorFile {
  const cases = caseDefs().map((def): VectorCase => {
    const expected = run(def.input);
    const got = expected.ok ? 'ok' : expected.reason;
    if (got !== def.want) throw new Error(`${def.name}: verifier answered ${got}, the case expects ${def.want}`);
    return { name: def.name, input: def.input, expected };
  });
  return {
    description:
      'PYR-02 shared retrieve-token vectors. Written only by tests/rag/tenant/retrieve-token.test.ts with UPDATE_PARITY_VECTORS=1; ' +
      'times are epoch seconds; the secrets are test-only placeholders; {{lone-surrogate:xxxx}} in a string stands for that single UTF-16 code unit.',
    cases,
  };
}

/** jq and other strict JSON readers refuse a lone surrogate escape, so the file spells one as this ASCII marker; both runners decode it. */
const LONE_SURROGATE_MARKER = /\{\{lone-surrogate:([0-9a-f]{4})\}\}/g;
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

function writeVectorFile(data: VectorFile): void {
  const text = JSON.stringify(
    data,
    (_key, value: unknown) =>
      typeof value === 'string'
        ? value.replace(LONE_SURROGATE, (unit) => `{{lone-surrogate:${unit.charCodeAt(0).toString(16).padStart(4, '0')}}}`)
        : value,
    2,
  );
  fs.writeFileSync(VECTOR_FILE, `${text}\n`);
}

function readVectorFile(): VectorFile {
  return JSON.parse(fs.readFileSync(VECTOR_FILE, 'utf8'), (_key, value: unknown) =>
    typeof value === 'string' ? value.replace(LONE_SURROGATE_MARKER, (_m, hex: string) => String.fromCharCode(parseInt(hex, 16))) : value,
  ) as VectorFile;
}

/** At collection time a missing file yields no per-case test; the reproduction test above still fails on it. */
function collectedCases(): VectorCase[] {
  return fs.existsSync(VECTOR_FILE) ? readVectorFile().cases : [];
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('retrieve token vectors (shared with the Python verifier)', () => {
  it('the recorder reproduces the committed vector file', () => {
    const built = buildVectorFile();
    if (RECORD) {
      fs.mkdirSync(path.dirname(VECTOR_FILE), { recursive: true });
      writeVectorFile(built);
    }
    expect(readVectorFile()).toEqual(built);
  });

  it('holds valid tokens and at least twelve negative cases with every reason code', () => {
    const { cases } = readVectorFile();
    expect(new Set(cases.map((c) => c.name)).size).toBe(cases.length);
    expect(cases.filter((c) => c.expected.ok).length).toBeGreaterThanOrEqual(8);
    const negatives = cases.filter((c) => !c.expected.ok);
    expect(negatives.length).toBeGreaterThanOrEqual(12);
    const reasons = new Set(negatives.map((c) => (c.expected.ok ? '' : c.expected.reason)));
    expect([...reasons].sort()).toEqual(
      [
        'bad_audience',
        'bad_signature',
        'bad_version',
        'expired',
        'issued_in_future',
        'malformed',
        'payload_mismatch',
        'secret_not_configured',
        'too_long',
      ].sort(),
    );
  });

  it.each(collectedCases().map((c) => [c.name, c] as const))('%s: verifyRetrieveToken answers the recorded decision', (_name, testCase) => {
    expect(run(testCase.input)).toEqual(testCase.expected);
    if (testCase.expected.ok) expect(RetrieveTenantTokenSchema.safeParse(testCase.expected.claims).success).toBe(true);
    else expect(testCase.expected.status).toBe(testCase.expected.reason === 'secret_not_configured' ? 503 : 401);
  });

  it('every mint case re-mints to the recorded token', () => {
    for (const testCase of readVectorFile().cases) {
      if (!testCase.input.mint) continue;
      expect(mintFixed(testCase.input.mint, testCase.input.payload, testCase.input.secret)).toBe(testCase.input.token);
    }
  });
});

describe('mintRetrieveToken', () => {
  const scopeFor = (kind: 'personal' | 'org' | 'single', access: AccessDesc) =>
    scopeOf({ kind, user: kind === 'single' ? null : USER, org: kind === 'org' ? ORG : null, access, profile: 'chat', now: NOW, jti_bytes: '' });

  it('exposes the token constants', () => {
    expect(RETRIEVE_TOKEN_AUDIENCE).toBe('rag-retrieve');
    expect(MIN_RETRIEVE_SECRET_LENGTH).toBe(32);
    expect(RETRIEVE_TOKEN_TTL_SECONDS).toBe(60);
    expect(MAX_RETRIEVE_TOKEN_LENGTH).toBe(16384);
  });

  it('takes the tenant key, user and organization from the scope', () => {
    const off = { mode: 'off' as const, keys: [] };
    const personal = mintRetrieveToken({ scope: scopeFor('personal', off), profile: 'chat', payload: PAYLOAD, secret: SECRET });
    const org = mintRetrieveToken({ scope: scopeFor('org', off), profile: 'embed', payload: PAYLOAD, secret: SECRET });
    const single = mintRetrieveToken({ scope: scopeFor('single', off), profile: 'chat', payload: PAYLOAD, secret: SECRET });
    if (!personal.ok || !org.ok || !single.ok) throw new Error('mint refused');
    expect([personal.claims.tk, personal.claims.uid, personal.claims.oid]).toEqual([`u:${USER}`, USER, null]);
    expect([org.claims.tk, org.claims.uid, org.claims.oid, org.claims.pf]).toEqual([`o:${ORG}`, USER, ORG, 'embed']);
    expect([single.claims.tk, single.claims.uid, single.claims.oid]).toEqual(['s:default', null, null]);
  });

  it('takes the access mode, keys and set hash from scopeAccessFilter', () => {
    const keys = ['all', `g:${GROUP}`];
    const offResult = mintRetrieveToken({ scope: scopeFor('personal', { mode: 'off', keys: [] }), profile: 'chat', payload: PAYLOAD, secret: SECRET });
    const adminResult = mintRetrieveToken({ scope: scopeFor('personal', { mode: 'admin_all', keys: [] }), profile: 'chat', payload: PAYLOAD, secret: SECRET });
    const keysResult = mintRetrieveToken({ scope: scopeFor('personal', { mode: 'keys', keys }), profile: 'chat', payload: PAYLOAD, secret: SECRET });
    if (!offResult.ok || !adminResult.ok || !keysResult.ok) throw new Error('mint refused');
    expect([offResult.claims.am, offResult.claims.ak, offResult.claims.ash]).toEqual(['off', [], null]);
    expect([adminResult.claims.am, adminResult.claims.ak, adminResult.claims.ash]).toEqual(['admin_all', [], null]);
    expect(keysResult.claims.am).toBe('keys');
    expect(keysResult.claims.ak).toEqual([...keys].sort());
    expect(keysResult.claims.ash).toBe(sha256Hex([...keys].sort().join('\n')));
  });

  it('refuses a secret shorter than 32 UTF-16 code units with the 503 result', () => {
    const scope = scopeFor('single', 'unattached');
    for (const secret of [undefined, '', 'x'.repeat(31), `${'x'.repeat(29)}${NON_BMP}`, `${'x'.repeat(31)}\uDC00`]) {
      expect(mintRetrieveToken({ scope, profile: 'chat', payload: PAYLOAD, secret })).toEqual({ ok: false, status: 503, reason: 'secret_not_configured' });
    }
    expect(mintRetrieveToken({ scope, profile: 'chat', payload: PAYLOAD, secret: 'x'.repeat(32) }).ok).toBe(true);
    expect(mintRetrieveToken({ scope, profile: 'chat', payload: PAYLOAD, secret: `${'x'.repeat(30)}${NON_BMP}` }).ok).toBe(true);
  });

  it('mints claims that pass RetrieveTenantTokenSchema, live 60 seconds and bind the payload', () => {
    const result = mintRetrieveToken({ scope: scopeFor('org', { mode: 'keys', keys: ['all'] }), profile: 'chat', payload: PAYLOAD_ZH, secret: SECRET, now: NOW * 1000 + 999 });
    if (!result.ok) throw new Error('mint refused');
    expect(RetrieveTenantTokenSchema.safeParse(result.claims).success).toBe(true);
    expect(result.claims.iat).toBe(NOW);
    expect(result.claims.exp - result.claims.iat).toBe(60);
    expect(result.claims.bh).toBe(sha256Hex(PAYLOAD_ZH));
    expect(Object.keys(result.claims)).toEqual(['v', 'aud', 'iat', 'exp', 'jti', 'tk', 'uid', 'oid', 'pf', 'am', 'ak', 'ash', 'bh']);
    const [part0, signature] = result.token.split('.') as [string, string];
    expect(part0).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(signature).toBe(sign(part0, SECRET));
    expect(JSON.parse(Buffer.from(part0, 'base64url').toString('utf8'))).toEqual(result.claims);
  });

  it('gives two mints of the same scope and payload different jti values', () => {
    const scope = scopeFor('personal', 'unattached');
    const a = mintRetrieveToken({ scope, profile: 'chat', payload: PAYLOAD, secret: SECRET, now: NOW * 1000 });
    const b = mintRetrieveToken({ scope, profile: 'chat', payload: PAYLOAD, secret: SECRET, now: NOW * 1000 });
    if (!a.ok || !b.ok) throw new Error('mint refused');
    expect(a.claims.jti).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(a.claims.jti).not.toBe(b.claims.jti);
    expect(a.token).not.toBe(b.token);
  });

  it('accepts only a minted TenantScope and a known profile', () => {
    const forged = Object.freeze({ kind: 'single', userId: null, organizationId: null }) as unknown as TenantScope;
    expect(() => mintRetrieveToken({ scope: forged, profile: 'chat', payload: PAYLOAD, secret: SECRET })).toThrow('[RAG Tenant] unminted scope');
    expect(() =>
      mintRetrieveToken({ scope: scopeFor('single', 'unattached'), profile: 'voice' as unknown as 'chat', payload: PAYLOAD, secret: SECRET }),
    ).toThrow();
  });

  it('has no argument for a tenant key, access keys or claims', () => {
    const extra = { scope: scopeFor('personal', { mode: 'off', keys: [] }), profile: 'chat' as const, payload: PAYLOAD, secret: SECRET, tk: 's:default', ak: ['all'], am: 'admin_all' };
    const result = mintRetrieveToken(extra as unknown as Parameters<typeof mintRetrieveToken>[0]);
    if (!result.ok) throw new Error('mint refused');
    expect([result.claims.tk, result.claims.am, result.claims.ak]).toEqual([`u:${USER}`, 'off', []]);
  });

  it('refuses a token longer than the maximum with too_long instead of minting one its verifier rejects', () => {
    const keys = Array.from({ length: 400 }, (_, i) => `g:00000000-0000-0000-0000-${String(i).padStart(12, '0')}`);
    const result = mintRetrieveToken({ scope: scopeFor('personal', { mode: 'keys', keys }), profile: 'chat', payload: PAYLOAD, secret: SECRET });
    expect(result).toEqual({ ok: false, status: 503, reason: 'too_long' });
  });

  it('refuses a payload that is not well-formed text', () => {
    expect(() => mintRetrieveToken({ scope: scopeFor('single', 'unattached'), profile: 'chat', payload: '{"q":"\uD800"}', secret: SECRET })).toThrow(
      '[RAG Tenant] retrieve payload is not well-formed text',
    );
  });
});

describe('verifyRetrieveToken', () => {
  const fresh = () => {
    const result = mintRetrieveToken({ scope: mintScope('personal', USER, null), profile: 'chat', payload: PAYLOAD, secret: SECRET });
    if (!result.ok) throw new Error('mint refused');
    return result;
  };

  it('accepts a fresh token with the same payload and rebuilds the claims field by field', () => {
    const minted = fresh();
    const result = verifyRetrieveToken(minted.token, { secret: SECRET, payload: PAYLOAD });
    if (!result.ok) throw new Error(`refused: ${result.reason}`);
    expect(result.claims).toEqual(minted.claims);
    expect(result.claims).not.toBe(minted.claims);
    expect(Object.keys(result.claims)).toEqual(['v', 'aud', 'iat', 'exp', 'jti', 'tk', 'uid', 'oid', 'pf', 'am', 'ak', 'ash', 'bh']);
  });

  it('keeps no replay cache: the same token and payload verify any number of times', () => {
    const minted = fresh();
    for (let i = 0; i < 5; i += 1) expect(verifyRetrieveToken(minted.token, { secret: SECRET, payload: PAYLOAD }).ok).toBe(true);
  });

  it('checks the signature before any JSON is parsed', () => {
    const minted = fresh();
    const [part0, signature] = minted.token.split('.') as [string, string];
    const parse = vi.spyOn(JSON, 'parse');
    const result = verifyRetrieveToken(`${part0}.${flipChar(signature, 3)}`, { secret: SECRET, payload: PAYLOAD });
    expect(result).toEqual({ ok: false, status: 401, reason: 'bad_signature' });
    expect(parse).not.toHaveBeenCalled();
  });

  it('compares the signature in constant time', () => {
    const spy = vi.spyOn(crypto, 'timingSafeEqual');
    verifyRetrieveToken(fresh().token, { secret: SECRET, payload: PAYLOAD });
    expect(spy).toHaveBeenCalled();
  });

  it('treats a token that is not a string as malformed', () => {
    for (const token of [undefined, null, 42, {}, ['a.b']]) {
      expect(verifyRetrieveToken(token, { secret: SECRET, payload: PAYLOAD })).toEqual({ ok: false, status: 401, reason: 'malformed' });
    }
  });

  it('treats a payload that is not a string as payload_mismatch', () => {
    const minted = fresh();
    expect(verifyRetrieveToken(minted.token, { secret: SECRET, payload: undefined as unknown as string })).toEqual({
      ok: false,
      status: 401,
      reason: 'payload_mismatch',
    });
  });

  it('never logs and never puts the token, the secret or the payload in a result', () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) => vi.spyOn(console, level));
    const { cases } = readVectorFile();
    for (const testCase of cases) {
      const result = verifyRetrieveToken(testCase.input.token, { secret: testCase.input.secret, now: testCase.input.now * 1000, payload: testCase.input.payload });
      if (!result.ok) {
        expect(Object.keys(result).sort()).toEqual(['ok', 'reason', 'status']);
        const text = JSON.stringify(result);
        if (testCase.input.token.length > 0) expect(text).not.toContain(testCase.input.token);
        if (testCase.input.secret.length > 0) expect(text).not.toContain(testCase.input.secret);
        if (testCase.input.payload.length > 2) expect(text).not.toContain(testCase.input.payload);
      }
    }
    fresh();
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });

  it('module reads no environment variable and does not log', () => {
    const source = fs.readFileSync(MODULE_FILE, 'utf8');
    expect(source).not.toMatch(/process\.env/);
    expect(source).not.toMatch(/\bconsole\./);
    expect(source).not.toMatch(/RAG_RETRIEVE_TOKEN_SECRET/);
    expect(source).not.toMatch(/from '@\/lib\/env'/);
  });
});
