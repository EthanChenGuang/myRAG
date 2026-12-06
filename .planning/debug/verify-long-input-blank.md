# Debug: pasting more than 10,000 characters empties the chat box (verify-long-input-blank)

status: resolved
found by: customer-site verification, Playwright check `chat-composer.cjs paste-long-text`

## Symptom
Paste a long document excerpt (over 10,000 characters) into the composer: the box shows nothing, although the text
is held in state. The user sees the paste vanish and cannot review or edit it.

## Root cause
The textarea rendered `value={input.length > 10000 ? "" : input}`, a guard against base64 image data reaching the
field. `optimizedHandleInputChange` already refuses long values that contain `data:image` or `base64`, so the render
guard only ever hid legitimate text.

## Fix
Render `input` as is (the 3D-generation blanking stays). The onChange image-data guard is unchanged.

## Test
`tests/ui/chat-long-input.test.ts` (RED commit failed on the old value expression); Playwright `paste-long-text`
against a build with the fix.

## Related
The open fix/chat-input-send-paste ("paste makes the input scroll and drop the paste") may share this cause for long
pastes; this branch changes one expression only.
