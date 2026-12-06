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

export interface ComposerChatMessage {
  role: string;
  content: unknown;
}

interface ComposerMediaPart {
  type?: string;
  generated_images?: unknown;
}

function isPendingMediaPart(part: ComposerMediaPart | null | undefined): boolean {
  if (!part) return false;
  if (part.type === 'loading_image' || part.type === 'loading_video') return true;
  return part.type === 'generated_image' &&
    (!Array.isArray(part.generated_images) || part.generated_images.length === 0);
}

/**
 * Sending is blocked only while media is really being generated: the media-loading signal, a loading placeholder, or
 * a generated image still without its result. Answer text is never inspected (an answer that mentions "generating"
 * must not lock the chat), and finished images and videos do not count.
 */
export function hasPendingAssistantMedia(messages: readonly ComposerChatMessage[] | undefined, isMediaLoading: boolean): boolean {
  if (isMediaLoading) return true;
  return (messages ?? []).some(msg =>
    msg.role === 'assistant' &&
    Array.isArray(msg.content) &&
    msg.content.some((part: ComposerMediaPart | null | undefined) => isPendingMediaPart(part))
  );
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

export const COMPOSER_LONG_VALUE_CHARS = 10000;

const INLINE_BASE64_DATA_URL = /data:[a-z0-9.+-]+\/[a-z0-9.+-]+;base64,/i;

/**
 * A long new composer value is refused only when it carries an inline base64 data URL (image data pasted as text).
 * Long text that merely mentions "base64" or "data:" is accepted, so a long paste is never dropped silently.
 */
export function isRefusedComposerValue(value: string): boolean {
  if (value.length <= COMPOSER_LONG_VALUE_CHARS) return false;
  return INLINE_BASE64_DATA_URL.test(value);
}

export type ComposerEnterAction = 'send' | 'newline' | 'block' | 'ignore';

export interface ComposerEnterInput {
  key: string;
  shiftKey: boolean;
  composing: boolean;
  touchKeyboard: boolean;
  isResponding: boolean;
}

/**
 * Desktop: Enter sends, Shift+Enter is a newline, Enter while a response streams does nothing. A soft (touch) keyboard
 * has no Shift+Enter, so Enter is always a newline there and sending is only through the send button. An Enter that
 * confirms an IME candidate is left to the input method.
 */
export function getComposerEnterAction(input: ComposerEnterInput): ComposerEnterAction {
  if (input.key !== 'Enter' || input.composing) return 'ignore';
  if (input.shiftKey || input.touchKeyboard) return 'newline';
  if (input.isResponding) return 'block';
  return 'send';
}

export interface TouchKeyboardProbe {
  coarsePointer: boolean;
  finePointerAvailable: boolean;
  mobileUserAgent: boolean;
}

/**
 * True when typing happens on an on-screen keyboard: the primary pointer is coarse and either no fine pointer exists
 * or the user agent is a phone or tablet. A tablet with a trackpad and keyboard attached keeps Enter = send.
 */
export function isTouchKeyboardDevice(probe: TouchKeyboardProbe): boolean {
  if (!probe.coarsePointer) return false;
  return !probe.finePointerAvailable || probe.mobileUserAgent;
}

const MOBILE_UA = /iPhone|iPad|iPod|Android|webOS|BlackBerry|Windows Phone|Mobile/i;

export function detectTouchKeyboard(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  const iPadDesktopUa = /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  return isTouchKeyboardDevice({
    coarsePointer: window.matchMedia('(pointer: coarse)').matches,
    finePointerAvailable: window.matchMedia('(any-pointer: fine)').matches,
    mobileUserAgent: MOBILE_UA.test(navigator.userAgent) || iPadDesktopUa,
  });
}
