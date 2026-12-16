---
status: awaiting_human_verify
trigger: "verify-finance: after switching team -> Default Workspace and sending a message in a new chat, the sidebar lists the team workspace's chats again"
created: 2026-12-07T00:00:00Z
updated: 2026-12-07T00:00:00Z
---

## Current Focus

bug_class: Bohrbug (deterministic: stale closure, reproduces on every switch made after the sidebar mounted)
hypothesis: CONFIRMED - the sidebar's `debouncedFetch` captures `orgId` from the render it was created in (deps `[fetchChats, updateCache]`); after a switch the CHAT_CREATED / CHAT_UPDATED refresh calls `fetchChats(<team id>)` and the store writes the team list
next_action: after deploy, repeat the live sequence on rag-fin (team -> Default Workspace, new chat, send, wait 4 s) and confirm only personal chats are listed

reasoning_checkpoint:
  hypothesis: "debouncedFetch passes the orgId of an earlier render because orgId is missing from its useCallback deps and React Compiler skips Sidebar; chat-store.fetchChats writes any list it receives, so the team list replaces the personal one after the CHAT_CREATED/CHAT_UPDATED refresh"
  confirming_evidence:
    - "React Compiler log: Sidebar skipped; debouncedFetch inferred dep orgId vs source deps [fetchChats, updateCache]"
    - "RED test: fetchChats(TEAM) with personal selected replaces the list; fetchChats() in team mode sends no organization_id"
    - "Only debouncedFetch among fetchChats callers passes a value that is not the current render's workspace; it runs exactly on chat create/update (send) and the poll, matching 'after sending a message, 4 s after the answer'; reload rebuilds closures and shows the right list"
  falsification_test: "if the stale list came from the server, GET /api/chats?organization_id=null would return team chats; the route filters .is('organization_id', null), so it cannot"
  fix_rationale: "debouncedFetch calls fetchChats() which resolves the selected workspace at call time; the store drops any list whose workspace is no longer the selected one, which also closes the in-flight switch race and stale callers elsewhere"
  blind_spots: "not reproduced in a live browser here (no prod access); the 10-of-11 count (one team chat presumably in a folder or pinned section) not explained"
  candidate_causes:
    - "code: stale closure in sidebar debouncedFetch (confirmed)"
    - "code/data: store fetchChats has no stale-answer guard; no-argument callers default to personal (contributing)"
    - "environment: sessionStorage sidebar cache not keyed by workspace (ruled out as source: cleared on switch, and only read when the list is empty)"
  and_gate: "yes - the symptom needs the stale caller (debouncedFetch) AND the store accepting a list of a non-selected workspace; fixing either removes the symptom, both are fixed"

## Symptoms

expected: with "Default Workspace" (personal, organization_id NULL) selected, the sidebar lists only personal chats, also after starting a new chat and sending a message
actual: right after the switch the list is correct (1 chat); after a new chat + one message, 4 s after the answer the sidebar lists 10 of the team workspace's 11 chats; the new chat is stored with organization_id NULL; a reload shows the correct list
errors: none
reproduction: live https://rag-fin.laoxiang.app (multi-tenant, branch finance-site-release sha 90de6d37): select a team workspace (11 chats), switch to Default Workspace, start a new chat, send one message, wait for the answer + 4 s
started: present on finance-site-release 90de6d37

## Eliminated

## Evidence

- timestamp: 2026-12-07T00:00:00Z
  checked: src/app/api/chats/route.ts GET
  found: no organization_id param or 'null' -> `.is('organization_id', null)` (personal); otherwise `.eq('organization_id', id)`
  implication: the server scopes correctly; team chats can only come back when the client sends the team id

- timestamp: 2026-12-07T00:00:00Z
  checked: all fetchChats callers (rg fetchChats src)
  found: page.tsx mount `fetchChats()` and voice-mode-container `fetchChats()` send no param (personal); sidebar orgId effect, loadFromCacheOrFetch, handleVoiceSessionEnd, handleDeleteChat pass the current render's orgId; sidebar `debouncedFetch` passes `orgId` but its useCallback deps are `[fetchChats, updateCache]`
  implication: only debouncedFetch can send a previous workspace's id; it runs from CHAT_CREATED (createChat), CHAT_UPDATED (updateChat after the answer) and the 30 s poll, matching "after sending a message"

- timestamp: 2026-12-07T00:00:00Z
  checked: babel-plugin-react-compiler 19.1.0-rc.3 (next.config.js reactCompiler: true) run on src/components/ui/sidebar.tsx with a logger
  found: the Sidebar component (line 947) is skipped ("existing memoization could not be preserved"); one reported mismatch is line 1701 debouncedFetch: "The inferred dependency was `orgId`, but the source dependencies were [fetchChats, updateCache]"
  implication: the compiler does not rescue the stale useCallback; production runs it as written, so debouncedFetch keeps the orgId of the render it was created in (the team id when the page was loaded in the team workspace)

- timestamp: 2026-12-07T00:00:00Z
  checked: src/lib/chat-store.ts fetchChats
  found: it writes whatever list comes back, with no check that the requested workspace is still the selected one; `fetchChats()` without argument sends no organization_id (personal) whatever workspace is selected (page.tsx mount, voice-mode-container refresh)
  implication: a stale caller or a switch while a request runs replaces the selected workspace's list; the no-argument callers load the personal list inside a team workspace

- timestamp: 2026-12-07T00:00:00Z
  checked: RED test tests/ui/chat-list-workspace.test.ts on finance-site-release 90de6d37
  found: 4 failed / 2 passed: fetchChats(TEAM) with personal selected replaces the list (line 66), a list arriving after a switch replaces it (line 80), fetchChats() in a team workspace sends no organization_id (line 91, received null), debouncedFetch calls fetchChats(orgId) (line 127); personal and single-tenant cases pass
  implication: reproduces the mechanism at store level and pins the sidebar call

## Resolution

root_cause: "src/components/ui/sidebar.tsx debouncedFetch called fetchChats(orgId) with deps [fetchChats, updateCache]: orgId stayed the value of the render that created the callback (React Compiler skips Sidebar, so the stale useCallback runs as written). After a team -> personal switch, the CHAT_CREATED / CHAT_UPDATED refresh that follows a send asked for the team's chats; src/lib/chat-store.ts fetchChats wrote any list it received, so the team list replaced the personal one until a reload. Contributing: fetchChats() without argument always loaded the personal list (page mount, voice refresh), whatever workspace was selected."
fix: "src/lib/active-organization.ts getListWorkspace() (multi-tenant: selected org id or null; single-tenant: undefined) and isSameListWorkspace(); chat-store fetchChats() without argument loads getListWorkspace() at call time and drops (returns undefined, state untouched) any answer whose workspace is no longer the selected one; sidebar debouncedFetch calls fetchChats() instead of the captured orgId."
verification: "tests/ui/chat-list-workspace.test.ts RED 4/6 on 90de6d37, GREEN 6/6; mutants (guard disabled -> 2 fail, default reverted -> 1 fail) killed; 11 test files touching chat-store/sidebar/org store 87/87; next typegen + tsc --noEmit 0 errors; typecheck:new ok; check-rag-boundary ok; check-zod-isolation ok; eslint on changed files: no new findings (sidebar 91 -> 90, the removed one is the debouncedFetch dependency); React Compiler log no longer reports debouncedFetch. Live browser check on rag-fin pending deploy (no prod access here)."
oracle_type: specified (expected chat ids per selected workspace and the requested organization_id param)
origin_main: "has the defect: origin/main cc89e562 sidebar.tsx line 1721 `await fetchChats(orgId)` with deps [fetchChats, updateCache]; chat-store.ts identical to finance-site-release"
files_changed: [src/lib/active-organization.ts, src/lib/chat-store.ts, src/components/ui/sidebar.tsx, tests/ui/chat-list-workspace.test.ts]
