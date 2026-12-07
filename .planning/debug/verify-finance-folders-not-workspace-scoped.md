---
status: investigating
trigger: "verify-finance: folders are not scoped to the workspace; every folder shows in every workspace and a team chat can be moved into a folder listed in the personal workspace"
created: 2026-12-07T00:00:00Z
updated: 2026-12-07T00:00:00Z
---

## Current Focus

bug_class: Bohrbug (deterministic: no workspace in folder create, list or move)
hypothesis: chat-store createFolder inserts no organization_id (so every folder is personal, NULL), GET /api/folders filters only by user_id (so every folder of the user is listed in every workspace), and neither moveChatToFolder (direct chats update) nor the move_chats_to_folder RPC / move-chats route compares the folder's workspace with the chat's
test: RED tests on the routes (tests/api/folders-workspace-routes.test.ts) and the store (tests/ui/folder-workspace-store.test.ts)
expecting: GET applies no organization filter, POST/createFolder write no organization_id, a cross-workspace move is accepted
next_action: write RED tests, commit, then fix routes and store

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

root_cause:
fix:
verification:
files_changed: []
