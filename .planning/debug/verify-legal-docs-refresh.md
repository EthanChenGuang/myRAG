---
status: resolved
trigger: legal-site verification 2026-12-07 (signed-in suite, local build of legal-site-release, Pixel 7 / iPhone 15)
branch: fix/verify-legal-docs-refresh (off legal-site-release 022b1a6f)
---

# verify-legal: document dashboard shows a stale list (phones: "No documents found")

## Symptom
Signed in as an admin on a phone, a document that exists for the user (added after the page loaded) is missing from
"Stored Documents": the list says "No documents found" (DB row present, same tenant). Desktop lists it.

## Root cause
`DocumentDashboard` (`src/components/ui/document-dashboard.tsx`) fetches `/api/documents` only in a mount effect
(re-run on workspace change), never when the dialog opens. On phones `mobile-toolbar-fixed.tsx` mounts the dashboard
hidden at page load, so the dialog shows the list as it was then. Desktop mounts the header instance only once admin
mode is active, which hid the problem there. Any document added later (another tab or device, a connector sync, an
ingestion job finishing after the processing poll stopped) is missing until a full reload.

## Evidence (failing test first)
Harness check `documents-list-and-delete` (`.claude/skills/verify-myrag/scripts/signed-in.cjs`, branch verify/legal-site):
a synthetic row is inserted after sign-in, then the dashboard is opened. On 022b1a6f: FAIL on Pixel 7 and iPhone 15
("the new document is not listed (rows before search: 1 ["No documents found"]; db rows for the admin: 1)"), PASS on desktop.
On this branch (local build, same stack): PASS on Pixel 7, iPhone 15 and desktop.

## Fix
`handleOpenChange(true)` calls the existing `refreshDocuments()`, so every open lists the current documents.
No API change; one extra GET per open.

## main
Same defect on origin/main (`document-dashboard.tsx` fetch logic identical).
