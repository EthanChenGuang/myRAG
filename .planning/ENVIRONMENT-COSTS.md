# Environment costs

Cost model of the environment topology (v6.0 Phase 8, ENV-02 and ENV-07). Written by plan v6-08-05 on 2026-12-16. Every price below was read on 2026-12-16 from the page named in its row; nothing was created, paused or changed to write it. It replaces the cost table of `.planning/proposed/v6.0-domain-sites/ENVIRONMENT-TOPOLOGY.md` section 5 (read 2026-11-28), which described one domain project.

The Supabase pricing page itself says "Pricing may change in the future": re-read before an owner decision that spends money.

## Prices

| Item | Value | Quoted phrase | Page | Date |
|---|---|---|---|---|
| Supabase Pro plan | $25 per month per organisation | "from $25/month"; "Supabase uses organization-based billing." | https://supabase.com/pricing | read on 2026-12-16 |
| Pro compute credit | $10 per month, compute only, resets monthly | "$10 in Compute Credits, which cover one project running on Nano or Micro Compute size or portions of other Compute sizes" | https://supabase.com/docs/guides/platform/manage-your-usage/compute | read on 2026-12-16 |
| Additional project | full compute cost of its size | "Additional projects add their full compute cost."; example "$25 (plan) + $10 (project 1) + $10 (project 2) - $10 (credits) = $35/month" | https://supabase.com/pricing | read on 2026-12-16 |
| Compute Micro | $0.01344/hour, ~$10 per month | "~$10" | https://supabase.com/docs/guides/platform/compute-and-disk; also the Management API add-on list (`ci_micro`, "$0.01344/hour (~$10/month)") | read on 2026-12-16 |
| Compute Small | $0.0206/hour, ~$15 per month | "~$15" | https://supabase.com/docs/guides/platform/compute-and-disk; API `ci_small` | read on 2026-12-16 |
| Compute Medium | $0.0822/hour, ~$60 per month | "~$60" | https://supabase.com/docs/guides/platform/compute-and-disk; API `ci_medium` | read on 2026-12-16 |
| Compute Large | $0.1517/hour, ~$110 to ~$111 per month | pricing page $110, compute docs ~$111 | https://supabase.com/pricing, https://supabase.com/docs/guides/platform/compute-and-disk | read on 2026-12-16 |
| Nano on a paid plan | billed as Micro; cannot be launched on paid plans | "billed at the same price as Micro" | https://supabase.com/docs/guides/platform/compute-and-disk | read on 2026-12-16 |
| Disk | 8 GB per project included, then $0.125 per GB per month (gp3) | "8 GB disk size per project"; "$0.125 per GB" | https://supabase.com/pricing | read on 2026-12-16 |
| Daily backups (Pro) | included, kept 7 days | "Daily backups stored for 7 days" | https://supabase.com/pricing; https://supabase.com/docs/guides/platform/backups | read on 2026-12-16 |
| Point-in-time recovery | $100 per month per project for 7 days ($200 for 14, $400 for 28); replaces daily backups | "$100 per month per 7 days retention"; "If you enable PITR, we will no longer take Daily Backups." | https://supabase.com/pricing; https://supabase.com/docs/guides/platform/backups; API `pitr_7` "$100/month" | read on 2026-12-16 |
| Pro egress and storage | 250 GB egress then $0.09 per GB; 100 GB file storage then $0.0213 per GB | "250 GB" | https://supabase.com/pricing | read on 2026-12-16 |
| Pro pausing | paid projects are not paused | "Projects on paid plans aren't paused for inactivity." | https://supabase.com/pricing | read on 2026-12-16 |
| Free plan: active projects | 2 active projects per account, across every organisation where the account is Owner or Administrator; paused projects do not count | "Limit of 2 active projects"; "The project limit applies across all organizations where you are an Owner or Administrator"; "Paused projects do not count towards your free project limit." | https://supabase.com/pricing; https://supabase.com/docs/guides/platform/billing-on-supabase | read on 2026-12-16 |
| Free plan: database size | 500 MB per project | "500 MB" | https://supabase.com/pricing | read on 2026-12-16 |
| Free plan: inactivity pause | after one week | "Free projects are paused after 1 week of inactivity." | https://supabase.com/pricing | read on 2026-12-16 |
| Free plan: backups | none | "Automatic backups: Not included" | https://supabase.com/pricing | read on 2026-12-16 |
| Free plan: storage and egress | 1 GB file storage, 5 GB egress (5 GB cached) | "1 GB", "5 GB" | https://supabase.com/pricing | read on 2026-12-16 |
| Vercel Hobby | $0 per month; 200 projects; 100 deployments per day; functions up to 300 s; one Hobby team per account; no Git organisation repositories | "$0/mo"; "Projects | 200"; "Deployments per day | 100" | https://vercel.com/pricing; https://vercel.com/docs/plans/hobby; https://vercel.com/docs/limits | read on 2026-12-16 |
| Vercel Hobby commercial use | not stated on the pages read | not found | https://vercel.com/pricing, https://vercel.com/docs/plans/hobby, https://vercel.com/docs/limits/fair-use-guidelines | not re-read (not on the pages read; the terms at https://vercel.com/legal/terms were not fetched) |
| Vercel Pro | $20 per month platform fee with 1 deploying seat and $20 monthly usage credit; each further Owner or Member seat $20 per month; viewer seats free; projects unlimited | "$20/month Pro platform fee"; "$20/month in usage credit"; "Seats with Owner or Member roles: $20/month each" | https://vercel.com/pricing; https://vercel.com/docs/plans/pro-plan | read on 2026-12-16 |
| Vercel further project | no per-project fee on Hobby or Pro; it uses the shared usage pool (per-project fees exist only for add-ons, e.g. password protection $20 per project on Pro) | none stated | https://vercel.com/pricing; https://vercel.com/docs/plans/pro-plan | read on 2026-12-16 |

No price used by the 2026-11-28 model changed:
- Pro $25, credit $10, Micro $10, disk 8 GB and $0.125 per GB, daily backups 7 days, point-in-time recovery $100 per 7 days, and the Free limits read the same on 2026-12-16.
- What changed is what exists: changed since 2026-11-28: medical compute size Micro (assumed) → Small (observed, ~$15 per month); domain projects in the Pro organisation 1 → 3.

## Today

Observed on 2026-12-16 (operations in `08-05-SUMMARY.md`).

Pro organisation (token account; the API returned no plan field for it, Pro per the legal owner steps and the hand-over). Compute sizes from `GET /v1/projects/<ref>/billing/addons`; none has point-in-time recovery or another paid add-on selected:

| Project | Reference | Compute | Per month |
|---|---|---|---|
| myrag-medical | `fsgaeysipkukqoocgzbx` | Small | ~$15 |
| myrag-legal | `qxtrsysycjypvnamozzt` | Micro | ~$10 |
| myrag-finance | `muqcvcufvtfwhmrhqdjc` | Micro | ~$10 |

Monthly Pro bill = $25 (plan) + $15 + $10 + $10 (compute) − $10 (credit) = **$50 per month**, before disk above 8 GB per project, egress above 250 GB or storage above 100 GB (usage-billed, not read here).

Free organisation of the production account: $0 (general production `myRAG` on the Free plan; see the limits section).

Vercel: the team `chenguangregis-gmailcoms-projects` holds the four site projects. The connector did not return its plan; the hand-over lists the Vercel Pro upgrade as an open owner item, so it is taken as Hobby, $0. If it is or becomes Pro: $20 per month for one deploying seat.

Total today: **$50 per month** (Supabase), Vercel $0.

## After each creation

Each row adds to the row above. Micro compute, no add-ons, unless stated. The three existing domain projects stay where they are (whether a domain's existing project is kept, renamed or retired at its go-live is that domain's decision, not this phase's).

| Step | What is created | Where | Added per month | Monthly total |
|---|---|---|---|---|
| 0 | today | | | $50 |
| 1 | `myrag-staging` | production account, Free organisation | $0 | $50 |
| 2 | legal clean production project, at legal's go-live | Pro organisation | +$10 | $60 |
| 3 | finance clean production project, at finance's go-live | Pro organisation | +$10 | $70 |
| 4 | medical clean production project, only if the owner decides one is built (open since 2026-11-28) | Pro organisation | +$10 (Micro) or +$15 (Small, as medical runs today) | $80 or $85 |

Options, priced separately (per project, per month):

| Option | Price |
|---|---|
| Point-in-time recovery, 7 days | +$100 (14 days $200, 28 days $400); daily backups stop while it is on |
| One compute size up | Micro → Small +$5; Small → Medium +$45; Medium → Large +$50 to $51 |
| Retiring a domain's pre-launch project after its go-live | −$10 (Micro) or −$15 (Small) |
| Vercel Pro | +$20 (one deploying seat, includes $20 usage credit); +$20 per further deploying seat |

## Just-in-time creation order

1. `myrag-staging` (Supabase, Free organisation of the production account, eu-west-1; Vercel project of the same name) when plan v6-08-06 starts. $0.
2. Nothing else up front.
3. A domain's clean production project only at that domain's go-live, through the go-live runbook: legal, then finance, in the order their go-lives happen.
4. Medical's clean production project only if the owner decides to build one.
5. Add-ons (point-in-time recovery, larger compute, Vercel Pro) only on an owner decision, priced from this file.

owner approval: pending (decision E-1, plan 08-06)

## Free-plan limits and staging

Limits (read on 2026-12-16, rows above): 2 active free projects per account across every organisation where the account is Owner or Administrator; paused projects do not count; 500 MB database; paused after 1 week of inactivity; no automatic backups; 1 GB file storage; 5 GB egress.

Observed on 2026-12-16 through the Supabase connector (production account, one organisation, plan `free`):

| Project | Status |
|---|---|
| myRAG (general production) | ACTIVE_HEALTHY |
| by-luggage | INACTIVE (paused) |
| PaperPro | INACTIVE (paused) |
| Ai Automator's RAG Masterclass | INACTIVE (paused) |

Active free projects: 1 of 2.

staging can be created: yes

Consequences:
- Staging takes the second active slot. Restoring any of the three paused projects afterwards would need staging paused first.
- After one week without activity Supabase pauses staging. The owner restores it at https://supabase.com/dashboard/projects before a release check; the release runbook puts that step first.
- Staging has no backups. It holds no real data, so a lost staging database is rebuilt from the setup file and migrations.
- 500 MB is ample for a staging database with no corpus.

## Not in this model

- Model-provider spend of each site (OpenRouter, OpenAI embeddings, rerankers): usage-billed per site key, read in each provider's dashboard; not recorded here. Staging gets its own keys with a $5 limit each (owner steps, plan 08-06).
- Voice agent host (Fly.io app `myrag-voice-agent`): not recorded here.
- WhatsApp host (Fly.io `baileys-myrag` and/or Koyeb): not recorded here.
- The Python sidecar host: deferred to pre-production (plans 03.1-53/54); not recorded.
- Supabase usage above the included disk, egress and storage: not read; the Supabase usage page of each organisation shows it.
