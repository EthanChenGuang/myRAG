# verify: sidebar re-cases chat titles

- Found by: verify-myrag signed-in suite (rename check), all devices, local Supabase stack.
- Symptom: a chat renamed to `重命名测试 mxd4...` showed as `重命名测试 Mxd4...`; "iPhone setup" would show as "IPhone Setup" and "about pricing" as "Pricing". The stored title is correct; only the sidebar display changed it.
- Cause: `sanitizeTitlePure` (used only by the sidebar) applied title case and dropped leading words ("about", "summary of", ...).
- Fix: keep markdown stripping, the 70-character cap and the "New Chat" fallback; drop the re-casing and prefix removal. Bold/italic markers are now removed before the edge-marker strip, so `**Bold** title` reads `Bold title`.
- Test: `tests/ui/sidebar-title-as-typed.test.ts` (RED commit first).
- Not changed: generated titles are still title-cased by the title generator when they are created (stored that way).
