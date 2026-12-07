---
context: verify (legal signed-in, rag-leg)
status: paused (orchestrator handover)
last_updated: 2026-12-07
---

# BLOCKING CONSTRAINTS
- [ ] Never save Playwright storage state from a probe that changed UI state (drawer open, voice): it poisons every
      later check on that device. Only `live-signed-in.cjs sign-in` writes `state-<device>.json`.
- [ ] Row lookups must stay scoped to sidebar rows (`rowByTitle` in live-signed-in.cjs): a bare text match hits the
      user's message bubble, whose group ends with "Use voice mode".
- [ ] Do not click "Activate Admin Access" without the user's approval in that session (classifier refused it).
- [ ] Paid questions used: 15/25; the orchestrator said no more paid questions in this run.

<current_state>
Cleanup done and proven (0 chats, 0 folders in every workspace). Report: `.planning/verify/legal-signed-in-VERIFICATION.md`.
No local servers or background jobs running.
</current_state>

<remaining_work>
- Sign-out + protected-route check on the 3 devices (`live-signed-in.cjs sign-out-and-protected-routes`; it revokes the
  session, run last).
- iPhone 15 `chat-composer.cjs` (stopped at handover).
- Admin rows read-only after approval.
- Fix G (fix/verify-legal-sidebar-chats-race 29997923): running-app proof (local multi-tenant build; stub /api/chats
  per scope, unscoped answer delayed), full tsc, full vitest, CI check scripts.
- Fix F (fix/verify-legal-row-menu-tap-through 7087dd78): full vitest run.
</remaining_work>

## Required reading
1. `.planning/verify/legal-signed-in-VERIFICATION.md`
2. `.planning/progress/verify-legal-signed-in.md`
3. `.claude/skills/verify-myrag/SKILL.md` and `scripts/live-signed-in.cjs`

<next_action>
Start with: `supabase-proxy-check.sh qxtrsysycjypvnamozzt` (must print OK), then `live-signed-in.cjs sign-in` per device.
</next_action>
