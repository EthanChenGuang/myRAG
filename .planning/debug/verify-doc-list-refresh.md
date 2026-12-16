# verify: document dashboard shows a stale list

- Found by: verify-myrag signed-in suite, `documents-list-and-delete`, Pixel 7 and iPhone 15 profiles, local Supabase stack.
- Symptom: a document added after the page loaded (here: a row written after sign-in; in use: a connector sync, an upload from another tab or device) is missing from Stored Documents until the page is reloaded. On phones the mobile toolbar mounts the dashboard at page load, so the list is as old as the page.
- Cause: `DocumentDashboard` fetched `/api/documents` in an effect keyed only on the workspace.
- Fix: the effect also runs when the dialog opens (`open` in its dependencies); it still fetches once on mount.
- Test: `tests/ui/document-list-refresh.test.ts` (RED commit first).
