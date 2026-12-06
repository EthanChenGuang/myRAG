export type ComposerState = 'collapsed' | 'expanded';

export interface ComposerStateInput {
  focused: boolean;
  text: string;
  hasAttachment: boolean;
  hasActiveTool: boolean;
  menuOpen: boolean;
  isRecording: boolean;
}

/**
 * Phones show a one-line capsule while the composer is idle and a multi-line card while it is in use.
 * Anything the user is still working with (focus, text, an attachment, an active tool, an open menu,
 * dictation) keeps the card expanded.
 */
export function getComposerState(input: ComposerStateInput): ComposerState {
  const inUse =
    input.focused ||
    input.text.trim().length > 0 ||
    input.hasAttachment ||
    input.hasActiveTool ||
    input.menuOpen ||
    input.isRecording;
  return inUse ? 'expanded' : 'collapsed';
}

export interface ComposerTextareaLockInput {
  isResponding: boolean;
  isProcessingDoc: boolean;
  isRecording: boolean;
  isTranscribing: boolean;
  isMediaLoading: boolean;
}

/**
 * The textarea locks only while something else writes into it (dictation, transcription, document processing, media
 * loading). A pending or streaming response does not lock it: a disabled field drops focus, closes the iOS keyboard
 * and offers no Paste callout, so the next question could not be typed or pasted. Sending stays blocked elsewhere.
 */
export function isComposerTextareaDisabled(input: ComposerTextareaLockInput): boolean {
  return input.isProcessingDoc || input.isRecording || input.isTranscribing || input.isMediaLoading;
}

export const SUBMIT_DEDUPE_WINDOW_MS = 2000;

export interface DuplicateSubmitInput {
  now: number;
  last: { at: number; text: string } | null;
  text: string;
}

/**
 * A second submit of the same text inside the window is a double click or a double Enter, so it is dropped. A
 * different text is a new question: a fast answer (a cache hit, a refusal, a short reply) can finish well inside the
 * window, and dropping the follow-up loses it, because the send button has already cleared the box.
 */
export function isDuplicateSubmit({ now, last, text }: DuplicateSubmitInput): boolean {
  if (!last) return false;
  return now - last.at < SUBMIT_DEDUPE_WINDOW_MS && last.text === text;
}
