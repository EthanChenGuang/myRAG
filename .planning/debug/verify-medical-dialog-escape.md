---
status: awaiting_human_verify
trigger: "Live verification of the medical site (https://rag-med.laoxiang.app, desktop Chromium, release 1b1333d8): the Share chat dialog cannot be dismissed with Escape and has no close button; only an outside mouse click closes it."
created: 2026-12-07T00:00:00Z
updated: 2026-12-07T12:30:00Z
---

## Current Focus

hypothesis: confirmed. DialogContent (src/components/ui/dialog.tsx) called e.preventDefault() unconditionally in its onEscapeKeyDown; Radix DismissableLayer skips onDismiss when the Escape event is defaultPrevented.
test: tests/ui/dialog-escape.test.ts (committed) + scratch real-DOM run (happy-dom outside the repo)
expecting: confirmed (RED before, GREEN after, mutants killed)
next_action: owner presses Escape in the Share chat dialog on the medical site after the next deploy
reasoning_checkpoint:
  hypothesis: "The unconditional e.preventDefault() in DialogContent's onEscapeKeyDown cancels Radix's Escape dismissal, so dialogs that pass no onEscapeKeyDown never close on Escape."
  confirming_evidence:
    - "Radix dismissable-layer index.mjs:62-63 dismisses only when !event.defaultPrevented"
    - "Real-DOM run: Escape leaves a plain DialogContent open before the fix, closes it after; only the dialog.tsx change differs"
    - "Settings closes on Escape because it passes its own onEscapeKeyDown, which `{...props}` puts in place of the wrapper handler"
  falsification_test: "With the preventDefault removed, Escape would still leave the dialog open (it does not: real-DOM test closes)."
  fix_rationale: "Prevent only while a nested select portal is open; otherwise let Radix dismiss, after handing the event to the caller."
  blind_spots: "Real-DOM proof runs on happy-dom, not Chromium; the committed test stubs Radix Content and applies Radix's documented escape rule."
  candidate_causes:
    - "code: wrapper preventDefault in dialog.tsx (confirmed)"
    - "config/environment: browser or extension swallowing Escape (eliminated: same failure in happy-dom, and Settings closes on Escape in the same browser)"
  and_gate: "no: the preventDefault alone is sufficient; the missing close button only removes the fallback."

## Symptoms

expected: Escape closes the Share chat dialog (WAI-ARIA dialog pattern); keyboard users can leave it
actual: Escape does nothing; no close button; only an outside mouse click closes it
errors: none
reproduction: open a chat, click Share, press Escape
started: present on release 1b1333d8 and on origin/main cc89e562 (identical dialog.tsx)

## Eliminated

- hypothesis: browser or environment swallows Escape
  evidence: reproduced in happy-dom with real Radix; Settings dialog closes on Escape in the same browser
  timestamp: 2026-12-07

## Evidence

- timestamp: 2026-12-07
  checked: src/components/ui/dialog.tsx DialogContent onEscapeKeyDown
  found: after the hasActivePortal guard it runs `e.preventDefault()` unconditionally, then calls props.onEscapeKeyDown. `{...props}` is spread after the wrapper handlers, so a caller's own onEscapeKeyDown replaces the wrapper handler entirely; the wrapper handler (and its preventDefault) runs only for callers that pass none.
  implication: every DialogContent without its own onEscapeKeyDown cannot be dismissed by Escape.
- timestamp: 2026-12-07
  checked: Settings dialog (src/components/ui/settings/SettingsModal.tsx, used by user-menu.tsx)
  found: passes onEscapeKeyDown={handleEscapeKeyDown}, which calls onOpenChange(false) itself
  implication: explains why Settings closes on Escape while Share does not; it bypasses the wrapper handler.
- timestamp: 2026-12-07
  checked: share-chat-button.tsx
  found: `<DialogContent className=...>` with no onEscapeKeyDown and no close control
  implication: Share chat hits the wrapper preventDefault.
- timestamp: 2026-12-07
  checked: node_modules/@radix-ui/react-dismissable-layer/dist/index.mjs:62-63 (react-dialog 1.1.15)
  found: `onEscapeKeyDown?.(event); if (!event.defaultPrevented && onDismiss) { ...; onDismiss(); }`
  implication: preventDefault in onEscapeKeyDown cancels the dismissal (confirmed contract).
- timestamp: 2026-12-07
  checked: RED, real DOM (scratch only, happy-dom 20.14.6 installed outside the repo, real Radix + react-dom/client, keydown Escape on the focused element)
  found: "Escape closes a DialogContent without its own onEscapeKeyDown" FAIL (dialog still open); portal case FAIL on the final close after select-portal-closed; caller-preventDefault case PASS. 2 failed | 1 passed.
  implication: reproduces the live symptom outside the browser.
- timestamp: 2026-12-07
  checked: RED, committed tests/ui/dialog-escape.test.ts (Radix Content stubbed, SSR render, Radix escape rule applied to the handler DialogContent hands over)
  found: no-caller case `AssertionError: expected false to be true` (event prevented, not dismissed); the 3 helper cases `handleDialogEscapeKeyDown is not a function` (helper arrives with the fix); 2 caller cases pass. 4 failed | 2 passed.
- timestamp: 2026-12-07
  checked: every DialogContent caller
  found: without own onEscapeKeyDown (now close on Escape, same path as outside click and their X/Cancel buttons; none passes onPointerDownOutside/onInteractOutside): share-chat-button, share-chat-dialog (not imported anywhere), whatsapp-status-modal, whatsapp-qr-modal, mobile-text-size-modal, mcp-tools-button, create-folder-modal, workspace-settings-modal, nango folder-picker, file-picker, notion-page-picker. With own onEscapeKeyDown (unchanged): settings/SettingsModal, settings-modal (not imported), access-edit-dialog, access-groups-admin (2), document-dashboard, replaces-picker.
  implication: no caller relied on Escape being blocked; busy guards (access dialogs) live in the callers' own handlers.

## Resolution

root_cause: src/components/ui/dialog.tsx DialogContent onEscapeKeyDown called e.preventDefault() unconditionally (after the hasActivePortal guard). Radix DismissableLayer dismisses on Escape only when the event is not defaultPrevented, so every DialogContent caller without its own onEscapeKeyDown (Share chat among them) ignored Escape. Callers with their own handler (Settings) were unaffected because `{...props}` replaces the wrapper handler.
fix: Escape logic moved to exported `handleDialogEscapeKeyDown(event, hasActivePortal, onEscapeKeyDown)`: prevent only while a nested select portal is open, else pass the event to the caller and let Radix dismiss. No close button added to Share chat (minimal fix; Escape and outside click now both dismiss).
oracle_type: specified (WAI-ARIA dialog pattern: Escape closes the dialog; Radix documented escape contract)
verification:
  target_test: { result: pass, detail: "tests/ui/dialog-escape.test.ts 6/6; scratch real-DOM 3/3" }
  mutation_check: { result: pass, reason_if_skipped: "Stryker not configured; 3 hand-seeded mutants at the fix site instead", mutant_killed: "re-added unconditional preventDefault (2 tests fail), disabled portal guard (1 fails), dropped caller passthrough (1 fails)" }
  no_op_deletion: { result: pass, deletion_justified_by_rca: true }
  adjacent_tests: { result: pass, detail: "tests/ui 160 files / 2899 tests; tests/brand/app-name 39/39" }
  revert_reconfirm: { result: pass, detail: "unfixed dialog.tsx: committed 4 failed | 2 passed, real-DOM 2 failed | 1 passed; fixed: all pass" }
  gates: "next typegen + tsc --noEmit 0 errors; typecheck:new clean; eslint on touched files equals the baseline (pre-existing unused X import and one any in dialog.tsx); check-rag-boundary, check-language-literals, check-zod-isolation, check-vercel-ignore-imports, check-identifier-domain-words ok"
  guardrail_verdict: accepted
files_changed:
- src/components/ui/dialog.tsx
- tests/ui/dialog-escape.test.ts
