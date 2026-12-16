---
status: awaiting_human_verify
trigger: "verify-finance: folders are not scoped to the workspace; every folder shows in every workspace and a team chat can be moved into a folder listed in the personal workspace"
created: 2026-12-07T00:00:00Z
updated: 2026-12-07T00:00:00Z
---

## Current Focus

bug_class: Bohrbug (deterministic: no workspace in folder create, list or move)
hypothesis: CONFIRMED - createFolder inserts no organization_id, GET /api/folders filters only by user_id, and no move path compares the folder's workspace with the chat's
next_action: after deploy, on rag-fin: create a folder in a team workspace, switch to Default Workspace (folder not listed), try to file a team chat into a personal folder (refused), check team chats filed before the fix are listed unfiled in the team

reasoning_checkpoint:
  hypothesis: "folders get no workspace on create and are listed without a workspace filter, and moves never compare workspaces, so every folder shows everywhere and cross-workspace filing succeeds"
  confirming_evidence:
    - "RED: GET lists both folders for personal and team; createFolder in team writes no organization_id; move-chats returns 200 for a team chat into a personal folder"
    - "schema has folders.organization_id, idx_folders_personal and membership-checked RLS on insert: the per-workspace model exists in the DB, only the app ignores it"
  falsification_test: "if folders were scoped by RLS, the GET for a team would not return personal rows; RLS SELECT allows both personal and member-org rows of the user, so the app filter is required"
  fix_rationale: "mirror chats: write organization_id on create, filter by the requested workspace on list, and refuse a move across workspaces in every move path"
  blind_spots: "PostgREST behaviour checked only through an in-memory fake; RLS/live DB not exercised here"
  candidate_causes:
    - "code: app never sets or filters organization_id (confirmed)"
    - "config/data: RLS or schema missing the column (ruled out: column, index and policies exist)"
  and_gate: "no - each gap (create, list, move) is independent; all three fixed" 

## Symptoms

expected: in multi-tenant mode each workspace (personal "Default Workspace" = organization_id NULL, or a team) lists only its own folders; a new folder belongs to the workspace it was created in; a chat can only be moved into a folder of its own workspace
actual: every folder shows in every workspace; a team workspace chat can be moved into a folder listed in the personal workspace
errors: none
reproduction: live https://rag-fin.laoxiang.app (multi-tenant, finance-site-release 90de6d37): create a folder in one workspace, switch workspace, the folder is still listed; move a team chat into it
started: present on finance-site-release 90de6d37

## Eliminated

## Evidence

- timestamp: 2026-12-07T00:00:00Z
  checked: supabase/multi-tenant-setup.sql folders table (~236-253) and policies (~1749-1790)
  found: folders.organization_id UUID REFERENCES organizations ON DELETE CASCADE; idx_folders_personal ON folders(user_id) WHERE organization_id IS NULL; RLS SELECT/INSERT/UPDATE/DELETE allow user_id = auth.uid() with organization_id NULL or is_org_member
  implication: per-workspace folders are the intended model and RLS already accepts organization_id on insert; no migration is needed

- timestamp: 2026-12-07T00:00:00Z
  checked: src/lib/chat-store.ts createFolder (~813), fetchFolders (~310); src/app/api/folders/route.ts GET/POST
  found: createFolder inserts {...input, user_id} (no organization_id); fetchFolders GETs /api/folders; GET selects * where user_id = user only; POST inserts no organization_id
  implication: all folders are personal rows and every one is listed in every workspace

- timestamp: 2026-12-07T00:00:00Z
  checked: chat-store moveChatToFolder / moveChatsToFolder, src/app/api/folders/move-chats/route.ts, move_chats_to_folder (multi-tenant-setup.sql ~17490)
  found: moveChatToFolder updates chats.folder_id by id + user_id; the RPC only checks the folder belongs to auth.uid(); the route forwards to the RPC
  implication: nothing compares the folder's workspace with the chat's

- timestamp: 2026-12-07T00:00:00Z
  checked: sidebar renderChats (src/components/ui/sidebar.tsx ~1338) and GET /api/chats
  found: the unfiled list hides every chat with folder_id set; folder sections show getChatsByFolder(listed folder)
  implication: since every existing folder is personal, every team chat already filed in a folder would disappear from the team sidebar once folders are scoped, unless the chats list reports such a chat as unfiled in its own workspace

- timestamp: 2026-12-07T00:00:00Z
  checked: supabase/single-tenant-setup.sql folders
  found: organization_id UUID DEFAULT NULL "always NULL in single-tenant"
  implication: single-tenant keeps today's requests (no organization filter, no organization_id written)

- timestamp: 2026-12-07T00:00:00Z
  checked: RED tests on 90de6d37 (tests/api/folders-workspace-routes.test.ts, tests/ui/folder-workspace-store.test.ts, in-memory table fake tests/helpers/fake-table-client.ts)
  found: 11 failed / 13 passed. Failing: GET personal lists both folders (routes:72), GET team lists both (77), non-uuid organization_id answers 200 (82), POST with organization_id writes none (96), move-chats files a team chat into a personal folder with 200 (116), GET /api/chats reports the team chat in a personal folder as filed (149); store createFolder in team writes no organization (store:62), fetchFolders sends no organization_id (90), a folder list arriving after a switch replaces the list (103), moveChatToFolder files a team chat into a personal folder (118), moveChatsToFolder calls the RPC across workspaces (139). Single-tenant and same-workspace cases pass.
  implication: confirms all three gaps (create, list, move) and the orphan-visibility consequence

## Resolution

root_cause: "Folders were never given a workspace in the app: chat-store createFolder (and POST /api/folders) inserted no organization_id, so every folder became a personal row; GET /api/folders filtered by user_id only, so every folder was listed in every workspace; moveChatToFolder (direct chats update), moveChatsToFolder and POST /api/folders/move-chats (move_chats_to_folder RPC, folder-owner check only) never compared the folder's workspace with the chat's."
fix: "src/lib/folder-workspace.ts (parseWorkspaceParam, folderMoveRefusal, unfileChatsInOtherWorkspaceFolders) and getListWorkspace()/isSameListWorkspace() in src/lib/active-organization.ts (same text as the workspace-switch-stale-chats branch). Multi-tenant only, single-tenant requests unchanged: GET /api/folders filters by organization_id (absent/'null' = personal, non-uuid = 400); POST /api/folders writes organization_id; chat-store createFolder writes the selected workspace, fetchFolders asks for it and drops an answer that arrives after a switch; moveChatToFolder, moveChatsToFolder and the move-chats route refuse a folder of another workspace (route: 409 other_workspace, 404 folder_not_found) before writing; GET /api/chats lists a chat filed in another workspace's folder as unfiled (stored folder_id untouched), so team chats filed in the old personal folders stay visible in their team. No migration: RLS already checks membership on folder insert."
verification: "RED 11 failed / 13 passed on 90de6d37; GREEN 24/24; 8 mutants (each guard/filter switched off) all killed; 13 test files touching chat-store, sidebar, chats/folders routes, org store 119/119; next typegen + tsc --noEmit 0 errors; typecheck:new ok; check-rag-boundary ok; check-zod-isolation ok; eslint on changed files: no new findings. Live check on rag-fin pending deploy (no prod access here)."
oracle_type: specified (folder ids listed per workspace, organization_id written, move refused with no write)
residual_risk: "delete_folder(personal folder, delete_chats=true) still deletes team chats filed there before this fix (RPC, pre-existing); they are no longer shown inside that folder anywhere. A guard needs either an app-side unfile step before the RPC or an RPC change."
origin_main: "has the defect: origin/main cc89e562 src/app/api/folders/route.ts has no organization_id handling and chat-store.ts is identical to finance-site-release"
files_changed: [src/lib/folder-workspace.ts, src/lib/active-organization.ts, src/lib/chat-store.ts, src/app/api/folders/route.ts, src/app/api/folders/move-chats/route.ts, src/app/api/chats/route.ts, src/types/folder.ts, tests/helpers/fake-table-client.ts, tests/api/folders-workspace-routes.test.ts, tests/ui/folder-workspace-store.test.ts]
