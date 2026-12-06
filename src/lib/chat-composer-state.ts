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

/**
 * Whether an assistant message in the chat still holds media that is being generated, which blocks sending.
 */
export function hasPendingAssistantMedia(messages: readonly ComposerChatMessage[] | undefined, isMediaLoading: boolean): boolean {
  return isMediaLoading ||
    messages?.some(msg => {
      if (msg.role === 'assistant') {
        if (Array.isArray(msg.content)) {
          return msg.content.some((part: { type?: string }) =>
            part.type === 'loading_image' ||
            part.type === 'loading_video' ||
            part.type === 'generated_image' ||
            part.type === 'generated_video'
          );
        } else if (typeof msg.content === 'string') {
          return msg.content.includes('processing') ||
            msg.content.includes('loading') ||
            msg.content.includes('generating');
        }
      }
      return false;
    }) || false;
}
