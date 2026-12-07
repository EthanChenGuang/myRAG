/** Translation keys of the reasons the composer shows when a temporary document fails. */
export type TempDocFailureKey = 'tempDocCloudParsingDisabled' | 'tempDocProcessingFailed';

/** A failed temporary document upload, carrying the reason to show. */
export class TempDocFailure extends Error {
  readonly key: TempDocFailureKey;

  constructor(key: TempDocFailureKey) {
    super(key);
    this.name = 'TempDocFailure';
    this.key = key;
  }
}

/** The reason for a failed /api/process-document answer; any other failure is the generic reason, never the server text. */
export function tempDocFailureKey(status: number, body: unknown): TempDocFailureKey {
  const code = body !== null && typeof body === 'object' ? (body as { error?: unknown }).error : undefined;
  return status === 503 && code === 'cloud_parsing_disabled' ? 'tempDocCloudParsingDisabled' : 'tempDocProcessingFailed';
}
