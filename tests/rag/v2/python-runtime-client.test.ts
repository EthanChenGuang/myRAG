import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { callPythonRetrieve, type CallPythonRetrieveInput, type PythonRetrievePayload } from '@/lib/rag/v2/python-runtime-client';
import { verifyRetrieveToken } from '@/lib/rag/tenant/retrieve-token';
import { PYTHON_RUNTIME_CAPABILITY_VERSION } from '@/lib/rag/v2/python-capabilities';
import { mintAccessScope } from '@/lib/rag/tenant/access';
import { mintScope, scopeKey, withAccess, type TenantScope } from '@/lib/rag/tenant/scope';

// PYR-04 (plan 08-20): the only TS caller of POST /v1/retrieve. Fixture fetches only; no socket, no sidecar.

const ROOT = path.resolve(__dirname, '..', '..', '..');
const SAMPLES = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'contracts', 'samples.json'), 'utf8')) as {
  samples: Record<string, Record<string, unknown>>;
};
const BASE_URL = 'http://127.0.0.1:65535';
const SIDECAR_SECRET = 'placeholder-sidecar-secret-0123456789abcdef';
const TOKEN_SECRET = 'test-only-retrieve-secret-0123456789abcdef';
const USER = '00000000-0000-4000-8000-0000000000a1';
const ORG = '00000000-0000-4000-8000-0000000000b2';
const GROUP = 'g:00000000-0000-4000-8000-0000000000c3';

function payload(): PythonRetrievePayload {
  return structuredClone(SAMPLES.samples.RetrieveSearchPayload) as unknown as PythonRetrievePayload;
}

function reply(requestId: string): Record<string, unknown> {
  return { ...structuredClone(SAMPLES.samples.RetrieveResult), request_id: requestId };
}

interface Sent {
  url: string;
  init: RequestInit;
}

function answering(respond: (sent: Sent) => Response | Promise<Response>): { fetch: typeof fetch; sent: Sent[] } {
  const sent: Sent[] = [];
  const impl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const entry = { url: String(input), init: init ?? {} };
    sent.push(entry);
    return respond(entry);
  });
  return { fetch: impl as unknown as typeof fetch, sent };
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function input(overrides: Partial<CallPythonRetrieveInput> & { fetch: typeof fetch }): CallPythonRetrieveInput {
  return {
    scope: mintScope('single', null, null),
    profile: 'chat',
    payload: payload(),
    baseUrl: BASE_URL,
    sidecarSecret: SIDECAR_SECRET,
    tokenSecret: TOKEN_SECRET,
    timeoutMs: 2_000,
    ...overrides,
  };
}

/** A fetch that answers only when its signal aborts, as a hop that never returns. */
function hanging(): { fetch: typeof fetch; sent: Sent[] } {
  return answering(
    ({ init }) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init.signal as AbortSignal;
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      }),
  );
}

describe('callPythonRetrieve (plan 08-20)', () => {
  it.each([
    ['no base URL', { baseUrl: undefined }],
    ['a blank base URL', { baseUrl: '  ' }],
    ['no sidecar secret', { sidecarSecret: undefined }],
    ['a blank sidecar secret', { sidecarSecret: ' ' }],
    ['no token secret', { tokenSecret: undefined }],
    ['a 31-character token secret', { tokenSecret: 's'.repeat(31) }],
  ] as const)('answers not_configured with %s and sends nothing', async (_name, overrides) => {
    const wire = answering(() => json(200, {}));
    expect(await callPythonRetrieve(input({ ...overrides, fetch: wire.fetch }))).toEqual({ ok: false, reason: 'not_configured' });
    expect(wire.sent).toHaveLength(0);
  });

  it('posts once to the retrieve route with the secret header, and the token it mints verifies for the body it sent', async () => {
    const scope = withAccess(mintScope('org', null, ORG), mintAccessScope('keys', ['all', GROUP]));
    const sentPayload = payload();
    const wire = answering(({ init }) => json(200, reply(JSON.parse(JSON.parse(String(init.body)).payload).request_id)));
    const outcome = await callPythonRetrieve(input({ scope, profile: 'embed', payload: sentPayload, baseUrl: `${BASE_URL}/`, fetch: wire.fetch }));
    expect(outcome.ok).toBe(true);
    expect(wire.sent.map((sent) => sent.url)).toEqual([`${BASE_URL}/v1/retrieve`]);
    const { init } = wire.sent[0]!;
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      'content-type': 'application/json',
      'x-sidecar-secret': SIDECAR_SECRET,
      // Plan 08-24: the capability version of the committed file, checked by the sidecar before it reads the body.
      'x-rag-capability-version': String(PYTHON_RUNTIME_CAPABILITY_VERSION),
    });
    const body = JSON.parse(String(init.body)) as { contract_version: number; token: string; payload: string };
    expect(Object.keys(body).sort()).toEqual(['contract_version', 'payload', 'token']);
    expect(body.contract_version).toBe(1);
    // The payload is serialised once and sent as that exact string.
    expect(body.payload).toBe(JSON.stringify(sentPayload));
    const verified = verifyRetrieveToken(body.token, { secret: TOKEN_SECRET, payload: body.payload });
    expect(verified.ok).toBe(true);
    if (!verified.ok) return;
    expect(verified.claims.tk).toBe(scopeKey(scope));
    expect(verified.claims.oid).toBe(ORG);
    expect(verified.claims.pf).toBe('embed');
    expect(verified.claims.am).toBe('keys');
    expect([...verified.claims.ak].sort()).toEqual(['all', GROUP].sort());
    expect(verifyRetrieveToken(body.token, { secret: TOKEN_SECRET, payload: `${body.payload} ` })).toMatchObject({
      ok: false,
      reason: 'payload_mismatch',
    });
    const parsed = JSON.parse(body.payload) as Record<string, unknown>;
    for (const field of ['tenant_key', 'access', 'access_keys', 'profile', 'user_id']) expect(parsed).not.toHaveProperty(field);
  });

  it('answers the reply the generated schema accepts', async () => {
    const sentPayload = payload();
    const expected = reply(sentPayload.request_id);
    const wire = answering(() => json(200, expected));
    const outcome = await callPythonRetrieve(input({ payload: sentPayload, fetch: wire.fetch }));
    expect(outcome).toEqual({ ok: true, result: expected });
  });

  it('answers timeout when the hop exceeds timeoutMs', async () => {
    const wire = hanging();
    const started = Date.now();
    expect(await callPythonRetrieve(input({ timeoutMs: 50, fetch: wire.fetch }))).toEqual({ ok: false, reason: 'timeout' });
    expect(Date.now() - started).toBeLessThan(1_500);
    expect(wire.sent).toHaveLength(1);
  });

  it("answers aborted when the caller's signal ends the hop, and sends nothing when it was already aborted", async () => {
    const wire = hanging();
    const controller = new AbortController();
    const pending = callPythonRetrieve(input({ signal: controller.signal, timeoutMs: 5_000, fetch: wire.fetch }));
    await vi.waitFor(() => expect(wire.sent).toHaveLength(1));
    controller.abort();
    expect(await pending).toEqual({ ok: false, reason: 'aborted' });

    const idle = answering(() => json(200, {}));
    expect(await callPythonRetrieve(input({ signal: AbortSignal.abort(), fetch: idle.fetch }))).toEqual({ ok: false, reason: 'aborted' });
    expect(idle.sent).toHaveLength(0);
  });

  it.each([401, 422, 502, 503, 504])('answers http_%i for a non-200 status', async (status) => {
    const wire = answering(() => json(status, { error: 'fixture' }));
    expect(await callPythonRetrieve(input({ fetch: wire.fetch }))).toEqual({ ok: false, reason: `http_${status}` });
  });

  it.each([
    ['a body that is not JSON', () => new Response('not json', { status: 200 })],
    ['a body without the result fields', () => json(200, { contract_version: 1 })],
    ['a result with an extra tenant field', (id: string) => json(200, { ...reply(id), tenant_key: 's:default' })],
    ['a result with a non-numeric score', (id: string) => {
      const body = reply(id) as { fused_hits: Array<Record<string, unknown>> };
      body.fused_hits[0]!.score = 'high';
      return json(200, body);
    }],
    ['a result for another request id', () => json(200, reply('f'.repeat(32)))],
  ] as const)('answers invalid_reply for %s', async (_name, respond) => {
    const sentPayload = payload();
    const wire = answering(() => respond(sentPayload.request_id));
    expect(await callPythonRetrieve(input({ payload: sentPayload, fetch: wire.fetch }))).toEqual({ ok: false, reason: 'invalid_reply' });
  });

  it('answers unreachable when the transport fails', async () => {
    const wire = answering(() => {
      throw new TypeError('fetch failed');
    });
    expect(await callPythonRetrieve(input({ fetch: wire.fetch }))).toEqual({ ok: false, reason: 'unreachable' });
  });

  it('answers token_too_long when the access keys do not fit in a token, and sends nothing', async () => {
    const keys = Array.from({ length: 400 }, (_, index) => `g:00000000-0000-4000-8000-${index.toString(16).padStart(12, '0')}`);
    const scope = withAccess(mintScope('personal', USER, null), mintAccessScope('keys', keys));
    const wire = answering(() => json(200, {}));
    expect(await callPythonRetrieve(input({ scope, fetch: wire.fetch }))).toEqual({ ok: false, reason: 'token_too_long' });
    expect(wire.sent).toHaveLength(0);
  });

  it('never throws: a value that is not a minted scope answers invalid_request and sends nothing', async () => {
    const wire = answering(() => json(200, {}));
    const forged = { kind: 'single', userId: null, organizationId: null } as unknown as TenantScope;
    expect(await callPythonRetrieve(input({ scope: forged, fetch: wire.fetch }))).toEqual({ ok: false, reason: 'invalid_request' });
    expect(wire.sent).toHaveLength(0);
  });
});
