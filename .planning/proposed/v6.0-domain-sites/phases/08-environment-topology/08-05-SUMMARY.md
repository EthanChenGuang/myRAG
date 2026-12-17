---
phase: 08-environment-topology
plan: 05
id: v6-08-05
requirements: [ENV-02, ENV-07]
status: complete
---

# v6-08-05 SUMMARY: environment costs and owner steps

## Result

- `.planning/ENVIRONMENT-COSTS.md`: every price re-read and dated 2026-12-16 (Supabase pricing, billing, compute, backups docs; Vercel pricing, Hobby, Pro, limits docs; compute and PITR prices also confirmed by the Management API add-on list).
- **Today: $50 per month** (Pro $25 + medical Small ~$15 + legal Micro ~$10 + finance Micro ~$10 − $10 credit). The research's $45 assumed medical on Micro; it runs on Small. Vercel taken as Hobby $0 (plan not returned by the connector; Pro upgrade is an open owner item, +$20 per deploying seat).
- After each creation: staging $0 → $50; legal clean prod +$10 → $60; finance clean prod +$10 → $70; medical clean prod (open) +$10/$15 → $80/$85. Options: PITR +$100 per project per 7 days; size up Micro→Small +$5, Small→Medium +$45; Vercel Pro +$20.
- No listed price changed since 2026-11-28; what changed is the project count and medical's compute size.
- Free plan limits re-read; production account has 1 active free project of 2 (myRAG; 3 others paused). `staging can be created: yes`.
- `08-OWNER-STEPS.md`: Part 1 decisions E-1 to E-5 with reply lines and `E: all as recommended`; Part 2 seven owner steps with links and reply lines; Parts 3 and 4.

## Commits

- b5c6ed2dc docs(v6-08-05): environment cost model (tasks 1 and 2)
- docs(v6-08-05): owner steps and decisions E-1 to E-5 (task 3)
- this SUMMARY and the progress file

## Operations (outside calls, all reads)

| Time (UTC) | Target | Operation |
|---|---|---|
| 2026-12-16 ~22:00 | supabase.com and vercel.com public pages (10 pages) | web fetch, via read-only sub-agents |
| 2026-12-16T22:00:12Z to 22:00:16Z | fsgaeysipkukqoocgzbx, qxtrsysycjypvnamozzt, muqcvcufvtfwhmrhqdjc | GET billing/addons (selected and available add-ons) |
| 2026-12-16 ~22:00 | api.supabase.com | GET organizations (token account; plan field null) |
| 2026-12-16 ~22:01 | Supabase connector (production account) | list projects, list organizations, get organization (plan `free`) |
| 2026-12-16 ~22:01 | Vercel connector | get team (plan not returned) |

No database was queried; no write anywhere. The general production reference appears only in the connector's project list.

## Gates

- Task 1, 2 and 3 verifies: pass. Documents only; no code gates apply.

## Deviations

- The Free organisation's display name contains an email address; it is not written anywhere (referred to as "the production account's Free organisation").
- Vercel Hobby commercial use: not stated on the pages read; marked `not re-read` (terms page not fetched).
- Vercel team plan not readable; recorded as Hobby per the hand-over.

## Deferred

- 08-RESEARCH.md section 5 ($45, all Micro) is superseded by the observed $50; plan 08-01 should cite ENVIRONMENT-COSTS.md.
