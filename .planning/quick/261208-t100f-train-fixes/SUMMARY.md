# Train 100f: merge resolutions and train fixes

Base: main @ a8d8defe. Branch: ci/merge-train-100f.

## #1 exec/quick-batch-verify-4 @ 126b2eb3 (merge 0bcdadcc)

Main (train 100e) and this branch fixed several of the same re-verify findings independently, so seven files conflicted.
Resolutions, recorded in the merge commit:

| File | Resolution |
| --- | --- |
| `src/lib/hooks/use-voice-available.ts` | Branch version (one GET `/api/livekit/status`, any failure = unavailable, hidden until confirmed), with `enabled` defaulting to `true` so main's `useVoiceAvailable()` call keeps working. Both routes stay: main's `/api/livekit/availability` (its test `tests/api/voice-availability.test.ts`) and the branch's `/api/livekit/status`; they answer the same boolean. The hook calls `/status`. |
| `src/components/ui/chat-input.tsx` | Main's form kept: `const voiceAvailable = useVoiceAvailable(); const showVoiceMode = VOICE_MODE_ENABLED && voiceAvailable;` and `{showVoiceMode && (` on the button and overlay; the branch's duplicate `useVoiceAvailable(VOICE_MODE_ENABLED)` declaration dropped. |
| `tests/voice/livekit-unconfigured.test.ts` | Source-text assertion follows the merged names: it now requires `showVoiceMode = VOICE_MODE_ENABLED && voiceAvailable` and `showVoiceMode && (<VoiceEndButton` (same property, not loosened). |
| `src/components/providers/auth-provider.tsx` | Main kept (both sides call `signOut({ scope: 'local' })`; the branch only added a comment). |
| `src/components/providers/language-provider.tsx` | Main's initializer (stored choice, then `pickBrowserLanguage`, then operator default) plus the branch's `<html lang>` effect (N6). |
| `src/components/ui/chat-message.tsx` | Main's gate (`!sourceSignalOn` returns early) plus the branch's `signalTraceId` (`sourceSignalTrace`) as the registered trace. The chat route keeps both markings: stream metadata (`sourceSignalField`, main) and persisted metadata (`sourceSignalAvailable`, branch). |
| `src/components/ui/mobile-toolbar-fixed.tsx` | Both: `<div inert aria-hidden="true" style={{ ..., visibility: 'hidden' }}>`. |
| `tests/ui/sidebar-focus-and-hidden-triggers.test.ts` | Exact-match regex updated to the combined attributes (still exact). |
| `src/components/organization-switcher.tsx` | Both: branch's `ref`, `aria-controls` and focus ring with main's `aria-label`. |

Train-only code fixes: none.

Environment note: `tests/rag/embeddings/finetune-probe-parity.test.ts` failed until `uv sync --directory eval --locked --all-extras` (numpy missing locally); passes after, no code change.

## #2 exec/quick-batch-verify-5 @ c2a1f9af (merge d37cf5df)

Clean merge, no conflicts. Train fixes: none.

## #3 exec/09-34 @ 61deac8c (merge d4bc0f30)

Clean merge, no conflicts. Train fixes: none. `tests/rag-db/eval-v2-overlay.test.mts` runs single-tenant only by design (its fixture
runs pin `deploymentMode: 'single-tenant'`); the three version-dense files run both modes in child processes.
