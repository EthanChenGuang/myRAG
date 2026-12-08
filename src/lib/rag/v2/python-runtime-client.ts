import type { z } from 'zod/v3';
import capabilities from '../../../../config/rag/python-runtime-capabilities.json';
import { RetrieveResultSchema, type RetrieveResult, type RetrieveSearchPayloadSchema } from '../../rag-eval/contracts.generated';
import { mintRetrieveToken, type RetrieveTokenProfile } from '../tenant/retrieve-token';
import type { TenantScope } from '../tenant/scope';

// PYR-04 (D-02, D-10, D-18, D-34 retrieve-only): the only TS caller of the sidecar's POST /v1/retrieve and the only importer of the
// retrieve token minter. The payload is serialised once; the token is minted from the request's TenantScope for that exact string,
// and that string is what the request carries. Never throws: every failure is { ok: false, reason }. Nothing here logs; the caller
// records the outcome as a stage (D-35). No env variable is read here: the caller passes the URL and both secrets.

const RETRIEVE_PATH = '/v1/retrieve';
const SECRET_HEADER = 'x-sidecar-secret';
const CONTRACT_VERSION = 1;
/** Plan 08-24: the sidecar answers 409 capability_mismatch, before reading the body, when this differs from its own copy's version. */
export const CAPABILITY_VERSION_HEADER = 'x-rag-capability-version';
const CAPABILITY_VERSION = String(capabilities.version);

/** The env variable that holds the token secret, for callers that must hand it to a sidecar process (the eval worker). */
export const RETRIEVE_TOKEN_SECRET_ENV = 'RAG_RETRIEVE_TOKEN_SECRET';

/** The search payload of a retrieve request (rag_sidecar.contracts.retrieve.RetrieveSearchPayload). */
export type PythonRetrievePayload = z.input<typeof RetrieveSearchPayloadSchema>;

export type PythonRetrieveFailure =
  | 'not_configured'
  | 'token_too_long'
  | 'invalid_request'
  | 'timeout'
  | 'aborted'
  | 'unreachable'
  | 'invalid_reply'
  | 'capability_mismatch'
  | `http_${number}`;

export type PythonRetrieveOutcome = { ok: true; result: RetrieveResult } | { ok: false; reason: PythonRetrieveFailure };

export interface CallPythonRetrieveInput {
  /** The request's scope: the token's tenant, user, organization and access come from it and from nothing else. */
  scope: TenantScope;
  profile: RetrieveTokenProfile;
  payload: PythonRetrievePayload;
  /** The sidecar base URL (RAG_SIDECAR_URL). */
  baseUrl: string | undefined;
  /** The shared secret (RAG_SIDECAR_SECRET). */
  sidecarSecret: string | undefined;
  /** The token secret, 32 or more characters. */
  tokenSecret: string | undefined;
  signal?: AbortSignal;
  /** Deadline of the whole hop. */
  timeoutMs: number;
  fetch?: typeof fetch;
}

class Failure extends Error {
  constructor(readonly reason: PythonRetrieveFailure) {
    super(reason);
  }
}

async function postOnce(
  endpoint: string,
  sidecarSecret: string,
  body: string,
  requestId: string,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
): Promise<RetrieveResult> {
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', [SECRET_HEADER]: sidecarSecret, [CAPABILITY_VERSION_HEADER]: CAPABILITY_VERSION },
    body,
    signal,
  });
  if (response.status !== 200) {
    await response.body?.cancel().catch(() => undefined);
    // Plan 08-25: the retrieve route's only 409 is capability_mismatch (plan 08-24), answered before the body is read.
    throw new Failure(response.status === 409 ? 'capability_mismatch' : `http_${response.status}`);
  }
  let raw: unknown;
  try {
    raw = await response.json();
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Failure('invalid_reply');
  }
  const parsed = RetrieveResultSchema.safeParse(raw);
  if (!parsed.success || parsed.data.request_id !== requestId) throw new Failure('invalid_reply');
  return parsed.data;
}

/** The three server settings the production hand-off (plan 08-25) reads, as RagEnvInput carries them. */
export interface PythonRetrieveEnv {
  RAG_SIDECAR_URL?: string;
  RAG_SIDECAR_SECRET?: string;
  RAG_RETRIEVE_TOKEN_SECRET?: string;
}

/** The URL and both secrets of a call, from the server settings; only this module names the token secret's variable (D-18). */
export function pythonRetrieveSettings(env: PythonRetrieveEnv): Pick<CallPythonRetrieveInput, 'baseUrl' | 'sidecarSecret' | 'tokenSecret'> {
  return { baseUrl: env.RAG_SIDECAR_URL, sidecarSecret: env.RAG_SIDECAR_SECRET, tokenSecret: env.RAG_RETRIEVE_TOKEN_SECRET };
}

/** POST /v1/retrieve with a token minted for this payload; { ok: true, result } only for a 200 whose body the generated schema accepts. */
export async function callPythonRetrieve(input: CallPythonRetrieveInput): Promise<PythonRetrieveOutcome> {
  const baseUrl = (input.baseUrl ?? '').trim().replace(/\/+$/, '');
  const sidecarSecret = (input.sidecarSecret ?? '').trim();
  if (!baseUrl || !sidecarSecret) return { ok: false, reason: 'not_configured' };
  if (input.signal?.aborted) return { ok: false, reason: 'aborted' };

  let payload: string;
  let token: string;
  try {
    payload = JSON.stringify(input.payload);
    const minted = mintRetrieveToken({ scope: input.scope, profile: input.profile, payload, secret: input.tokenSecret });
    if (!minted.ok) return { ok: false, reason: minted.reason === 'too_long' ? 'token_too_long' : 'not_configured' };
    token = minted.token;
  } catch {
    return { ok: false, reason: 'invalid_request' };
  }
  const body = JSON.stringify({ contract_version: CONTRACT_VERSION, token, payload });

  const timeoutMs = Number.isFinite(input.timeoutMs) && input.timeoutMs > 0 ? input.timeoutMs : 1;
  const deadline = AbortSignal.timeout(timeoutMs);
  const signal = input.signal ? AbortSignal.any([input.signal, deadline]) : deadline;
  try {
    const result = await postOnce(`${baseUrl}${RETRIEVE_PATH}`, sidecarSecret, body, input.payload.request_id, signal, input.fetch ?? fetch);
    // runStage's deadline rule: a value that resolves after the deadline fired is a timeout, as signal.throwIfAborted() makes it there.
    signal.throwIfAborted();
    return { ok: true, result };
  } catch (error) {
    if (input.signal?.aborted) return { ok: false, reason: 'aborted' };
    if (deadline.aborted) return { ok: false, reason: 'timeout' };
    if (error instanceof Failure) return { ok: false, reason: error.reason };
    return { ok: false, reason: 'unreachable' };
  }
}
