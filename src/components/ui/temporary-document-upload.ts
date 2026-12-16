import { classifyUploadResponse } from './ingest-document-rows';
import type { TranslationKeys } from '@/translations';
import type { ProcessedDocument } from './permanent-doc-upload-button';

export type TemporaryDocumentFailureKey = Extract<TranslationKeys, 'tempDocPlainTextOnly' | 'tempDocNotAttached'>;

export type TemporaryDocumentResult =
  | { kind: 'attached'; document: ProcessedDocument }
  | { kind: 'queued'; jobId: string }
  | { kind: 'failed'; error: string; messageKey: TemporaryDocumentFailureKey };

/** The text key that tells the user why a temporary document was not attached. */
export function temporaryDocumentFailureKey(error: string): TemporaryDocumentFailureKey {
  return error === 'cloud_parsing_disabled' ? 'tempDocPlainTextOnly' : 'tempDocNotAttached';
}

function failed(error: string): TemporaryDocumentResult {
  return { kind: 'failed', error, messageKey: temporaryDocumentFailureKey(error) };
}

/** Posts a temporary document to /api/process-document; a refusal keeps the server's error code instead of a fixed message. */
export async function postTemporaryDocument(formData: FormData, fetchImpl: typeof fetch = fetch): Promise<TemporaryDocumentResult> {
  let response: Response;
  try {
    response = await fetchImpl('/api/process-document', { method: 'POST', body: formData });
  } catch {
    return failed('network_error');
  }
  const body: unknown = await response.json().catch(() => null);
  const record = body !== null && typeof body === 'object' ? (body as Record<string, unknown>) : null;
  const serverError = typeof record?.error === 'string' && record.error ? record.error : null;
  if (serverError) return failed(serverError);
  if (!response.ok || !record) return failed(`http_${response.status}`);
  const outcome = classifyUploadResponse(response.status, record);
  if (outcome.kind === 'queued') return { kind: 'queued', jobId: outcome.jobId };
  return { kind: 'attached', document: record as unknown as ProcessedDocument };
}
