# Debug: anyone can set the embed window's title and welcome text through the URL (verify-embed-preview-overrides)

status: resolved (decision: owner, 2026-12-06: limit the overrides to the admin preview)
found by: customer-site verification, reading src/app/api/config/embed/live/route.ts

## Symptom
`/embed/window?title=...&welcomeMessage=...&primaryColor=...&autoOpen=true` showed the attacker's title and welcome
message (markdown links included) inside the customer's own chat window on the customer's domain: content spoofing
and a phishing vector.

## Root cause
The live config route applied every URL override for every caller (meant for the live preview).

## Fix
Overrides are applied only when `checkAdmin` verifies an admin; everyone else gets the server configuration. Nothing
in the app passes overrides today (the demo preview iframe loads `/embed/window` bare), so visitors see no change.

## Test
`tests/api/embed-live-overrides.test.ts` (RED commit: anonymous override applied).

## Merge note
fix/verify-embed-error-text edits the end of the same route (removes the debug block, [Embed] logs); keep both.
