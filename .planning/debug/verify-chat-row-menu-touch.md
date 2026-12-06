# Debug: chat and folder row menus are invisible on phones (verify-chat-row-menu-touch)

status: resolved
found by: signed-in verification on a local Supabase stack, Pixel 7 profile

## Symptom
In the sidebar drawer on a phone, a chat row's menu (rename, delete, pin, move to folder) and a folder row's menu
cannot be seen: the trigger is `opacity-0` until `group-hover`, and touch screens have no hover (measured opacity 0
on the Pixel 7 profile). There is no long-press alternative, so phone users have no visible way to rename or delete
a chat. A keyboard user who tabs to the trigger also sees nothing, and the chat trigger had no accessible name.

## Fix
Both triggers add `[@media(hover:none)]:opacity-100` and `focus-visible:opacity-100`; the chat trigger gets
`type="button"` and `aria-label="More options"` (the folder trigger's existing label). Desktop hover behaviour is
unchanged.

## Test
`tests/ui/chat-row-menu-touch.test.ts` (RED commit: 2 failed). Running app: verify-myrag `signed-in.cjs` rename/delete
on the Pixel 7 and iPhone 15 profiles.
