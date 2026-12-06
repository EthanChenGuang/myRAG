import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isComposerTextareaDisabled, type ComposerTextareaLockInput } from '@/lib/chat-composer-state';

const root = path.resolve(__dirname, '../..');
const src = readFileSync(path.join(root, 'src/components/ui/chat-input.tsx'), 'utf8');

const idle: ComposerTextareaLockInput = {
  isResponding: false,
  isProcessingDoc: false,
  isRecording: false,
  isTranscribing: false,
  isMediaLoading: false,
};

describe('composer textarea while a response is pending or streaming', () => {
  it('stays enabled, so a paste (and the iOS Paste callout) reaches it', () => {
    expect(isComposerTextareaDisabled({ ...idle, isResponding: true })).toBe(false);
  });

  it('still locks while dictation, transcription, document processing or media loading write into it', () => {
    expect(isComposerTextareaDisabled(idle)).toBe(false);
    for (const key of ['isProcessingDoc', 'isRecording', 'isTranscribing', 'isMediaLoading'] as const) {
      expect(isComposerTextareaDisabled({ ...idle, [key]: true })).toBe(true);
    }
  });

  it('wires the textarea through the helper, not through the loading flag', () => {
    const textarea = src.slice(src.indexOf('<textarea\n'), src.indexOf('/>', src.indexOf('<textarea\n')));
    expect(textarea).toMatch(/disabled=\{isComposerTextareaDisabled\(/);
    expect(textarea).not.toMatch(/disabled=\{parentIsLoading/);
  });

  it('never submits while a response is in flight: Enter and the form submit both bail out', () => {
    const keydown = src.slice(src.indexOf('const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>)'), src.indexOf('const handleDocumentSelect'));
    expect(keydown).toMatch(/isResponding: parentIsLoading/);
    expect(keydown).toMatch(/enterAction === 'block'\) \{\s*e\.preventDefault\(\);\s*return;/);
    const submit = src.slice(src.indexOf('const handleFormSubmit = async'), src.indexOf('document.body.classList.add(\'form-submitting\')'));
    expect(submit).toMatch(/if \(parentIsLoading\) return;/);
  });

  it('keeps text paste native: only image clipboard items call preventDefault', () => {
    const paste = src.slice(src.indexOf('const handlePaste = (e: ClipboardEvent)'), src.indexOf("textarea.addEventListener('paste', handlePaste)"));
    const prevents = paste.match(/e\.preventDefault\(\)/g) ?? [];
    expect(prevents.length).toBe(1);
    expect(paste).toMatch(/type\.startsWith\('image\/'\)\) \{\s*e\.preventDefault\(\)/);
  });

  it('keeps text typed or pasted during the stream when the awaited submit returns', () => {
    const after = src.slice(src.indexOf('await wrappedParentHandleSubmit(event);'), src.indexOf('// Clear the temporary document after submission'));
    expect(after).not.toMatch(/^\s*clearInputField\(\);/m);
    expect(after).toMatch(/if \(textareaRef\.current\?\.value === submittedText\) clearInputField\(\)/);
  });
});
