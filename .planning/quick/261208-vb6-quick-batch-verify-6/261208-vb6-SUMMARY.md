# 261208-vb6 quick batch verify 6 (livekit route dedupe, 09-31 tenant-switch cache)

Base main @ 4b0a88a3. Branch exec/quick-batch-verify-6.

| Item | Commit | Result |
| --- | --- | --- |
| 1 Duplicate livekit routes | 91896258 | `/api/livekit/availability` removed. `/api/livekit/status` returns the same body (`{ available }` from `livekitConfigured()`, same three settings) and the same `Cache-Control: no-store` header. The only caller in src/, voice-agent/ and tests/ was `tests/api/voice-availability.test.ts`, which now imports the status route. `use-voice-available.ts` already called `/status`. |
| 2 Plan 09-31 follow-up: sidebar cache on tenant switch | 91896258 | `chat-store.ts` subscribes to the organization store. When the selected workspace id changes (multi-tenant only) it bumps the list request sequence so in-flight answers are dropped, empties `chats`/`filteredChats` in the same store update (before the next render), and calls the new `clearChatsCache(storage, { keep })`, which removes the session cache entry unless it belongs to the newly selected workspace. If the org object refreshes with the same id, nothing is cleared. |

Deviation: `tests/ui/chat-list-workspace.test.ts` "a list that arrives after the user switched workspace is dropped" seeded a personal list while the team was selected and expected it to survive the switch. That state can't happen under the new rule, so the test now expects an empty list after the switch, and the late team answer still never lands. Two org-store mocks gained a no-op `subscribe`.

## Gates
- `npm ci` ok.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- eslint on touched files: no new errors (chat-store.ts has the same 14 errors as on base; all other files 0).
- vitest tests/ui, tests/api, tests/voice, tests/lib: 269 files, 4212 tests passed, 0 failed. New file `tests/ui/sidebar-cache-tenant-switch.test.ts` has 4 tests (A→B clears memory and cache, A→personal clears, a same-tenant refresh keeps them, `clearChatsCache` keep rule).
- Not verified live: no production, DB or browser run.
