# verify: document dashboard on phones

- Found by: verify-myrag signed-in suite, check `documents-list-and-delete`, Pixel 7 and iPhone 15 profiles, local Supabase stack (2026-12-07).
- Symptom: Stored Documents shows every name as `verify-s....txt`; the full name is only in a hover tooltip, so on a touch screen documents with a shared prefix cannot be told apart. The icon-only trigger that opens the dashboard has no accessible name.
- Cause: `formatDocumentName` cut names in JavaScript to `columnWidths.name / 8` characters (~12 on a phone) and showed the rest only through `PortalTooltip`.
- Fix: render the full name with `whitespace-normal break-all` (no line clamp: the phone column is ~60px) and `title`; both trigger buttons get `aria-label` (tooltip text, else viewDocuments / uploadDocument).
- Test: `tests/ui/document-dashboard-phone.test.ts` (RED commit first).
