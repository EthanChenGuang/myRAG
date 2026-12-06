import { describe, expect, it } from 'vitest';
import { hasPendingAssistantMedia, type ComposerChatMessage } from '@/lib/chat-composer-state';

const user = (content: unknown): ComposerChatMessage => ({ role: 'user', content });
const assistant = (content: unknown): ComposerChatMessage => ({ role: 'assistant', content });

describe('send button lock from assistant media', () => {
  it('does not lock on answer text that mentions processing, loading or generating', () => {
    const messages = [
      user('How are vectors made?'),
      assistant('The model is used for generating semantic embeddings.'),
      assistant('Batch loading and processing run every night.'),
    ];
    expect(hasPendingAssistantMedia(messages, false)).toBe(false);
  });

  it('does not lock on finished generated images and videos', () => {
    const messages = [
      assistant([{ type: 'generated_image', generated_images: ['https://example.invalid/a.png'] }]),
      assistant([{ type: 'generated_video', video_url: 'https://example.invalid/a.mp4' }]),
    ];
    expect(hasPendingAssistantMedia(messages, false)).toBe(false);
  });

  it('locks while a loading placeholder or an image without its result is in the chat', () => {
    expect(hasPendingAssistantMedia([assistant([{ type: 'loading_image' }])], false)).toBe(true);
    expect(hasPendingAssistantMedia([assistant([{ type: 'loading_video' }])], false)).toBe(true);
    expect(hasPendingAssistantMedia([assistant([{ type: 'generated_image' }])], false)).toBe(true);
    expect(hasPendingAssistantMedia([assistant([{ type: 'generated_image', generated_images: [] }])], false)).toBe(true);
  });

  it('locks while media loading is signalled, whatever the messages', () => {
    expect(hasPendingAssistantMedia([], true)).toBe(true);
    expect(hasPendingAssistantMedia(undefined, true)).toBe(true);
  });

  it('ignores placeholders in user messages and an empty chat', () => {
    expect(hasPendingAssistantMedia([user([{ type: 'loading_image' }])], false)).toBe(false);
    expect(hasPendingAssistantMedia(undefined, false)).toBe(false);
  });
});
