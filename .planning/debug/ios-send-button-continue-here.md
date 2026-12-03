---
context: debug
phase: ios-send-button (debug session, not a roadmap phase)
task: 3
total_tasks: 4
status: paused
last_updated: 2026-12-03T23:19:00Z
---

<current_state>
Debug session for the owner's iPhone bug: send button does nothing while the keyboard is open (Edge on iOS,
Wispr Flow keyboard, rag-med.laoxiang.app). Branch `fix/ios-send-button`, pushed head 463e802f
(3 code commits plus this handoff commit on top), PR #179 open from it. Working tree clean. No dev server or
background process running. Paused for an account handover; no work in flight.
</current_state>

<completed_work>
- Task 1: first-tap touch fix - Done (8a10501f). Send on touchend decided from touch deltas, not rect geometry;
  composer button tooltips only under (hover: hover).
- Task 2: Edge/Firefox iOS address-bar clearance - Done (35097869, 48px), raised to 88px in 463e802f after the
  owner's 23:27 screenshot (dock measured 75pt below Edge's bar with a 3-line paste).
- Task 3: tests + docs - Done. tests/ui/chat-send-tap.test.ts, tests/ui/chat-viewport-chrome.test.ts,
  tests/ui/chat-shell-layout.test.ts; tests/ui 129 files / 2608 pass; tsc clean.
  Full write-up with measurements: .planning/debug/ios-send-button-SUMMARY.md (rounds 1-3).
</completed_work>

<remaining_work>
- Task 4: merge PR #179 when CI is green (orchestrator / next account), deploy, then the owner's device check.
</remaining_work>

<decisions_made>
- Fixed 88px clearance (only while a text field is focused, UA EdgiOS/ or FxiOS/) over a pan-aware value:
  a pan-aware value hides the row again if Edge overstates the viewport while the page is panned.
- Chrome for iOS (CriOS) deliberately excluded: no evidence it docks a bar above the keyboard.
- Accepted cost: up to ~107pt gap above Edge's bar in states where Edge reports correctly (e.g. 23:26 shot).
</decisions_made>

<blockers>
- None technical. Human: owner device check after deploy (below).
</blockers>

## Required Reading (in order)
1. .planning/debug/ios-send-button-SUMMARY.md — root cause, measurements, limits
2. src/lib/hooks/use-chat-viewport.ts and src/app/chat-shell.css (.chat-dock) — the clearance
3. Owner evidence: branch ops/orchestrator-briefs, handoff/evidence/ios-edge-composer-2026-12-03-2326.jpg and -2327-with-text.png

## Critical Anti-Patterns
| Pattern | Description | Severity | Prevention Mechanism |
|---------|-------------|----------|---------------------|
| Trusting Chromium emulation for iOS chrome | Chromium hit-tests and reports visualViewport faithfully; Edge on iOS does not report its docked address bar | advisory | Calibrate against owner screenshots (3x, measure in pt); never claim device proof from emulation |
| Committing AGENTS.md drift | `next dev` appends a nextjs-agent-rules block to AGENTS.md | advisory | `git checkout AGENTS.md` after stopping the dev server |

## Infrastructure State
- No servers running. Local repro scripts lived in the session scratchpad (not committed): run `next dev` with dummy
  env (OPENAI_API_KEY, NEXT_PUBLIC_SUPABASE_URL/ANON_KEY, SUPABASE_SERVICE_ROLE_KEY placeholders,
  NEXT_PUBLIC_AUTH_ENABLED=false) and Playwright iPhone 15 with visualViewport.height/offsetTop overridden.
- No secrets needed; no paid calls made.

<context>
If the owner still sees the toolbar hidden in Edge after deploy, the next lever is the value of
IOS_KEYBOARD_CHROME_PX (measure the new screenshot: Edge bar top vs send-button bottom). If a gap in Safari is
reported, check that the UA test did not match Safari (it should not).
</context>

<next_action>
Start with: check CI on PR #179 (head 463e802f or the handoff commit), merge when green, and after deploy ask the
owner for the check: Edge + Wispr Flow, paste the 3-line question; the whole toolbar row including send is above
Edge's address bar and one tap sends; in Safari no extra gap above the keyboard.
</next_action>
