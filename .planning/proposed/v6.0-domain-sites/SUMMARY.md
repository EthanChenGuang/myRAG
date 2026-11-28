# Planning summary: Legal domain site and the "Domain sites" milestone

**Branch:** `plan/legal-domain`, cut from `main` at `8433fdfb`. **Date:** 2026-11-28. **Status:** everything is PROPOSED and waits for the owner. Not merged; the orchestrator merges after approval.

Documents only. No product code, no migration, no eval run, no Supabase or Vercel project created or touched. The current milestone's files (`PROJECT.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `STATE.md`, `phases/`) are unchanged.

## What is on the branch

| Path | Content |
|---|---|
| `.planning/research/legal/CORPUS.md` | Sources with licences and evidence, selection, size against Supabase Pro, download plan, cost cap |
| `.planning/research/legal/GAP-ANALYSIS.md` | Nine legal needs against today's switches; three missing generic capabilities |
| `.planning/research/legal/EMBEDDING-EVAL.md` | Arms, metrics, the in-memory first experiment, later experiments |
| `.planning/research/legal/GOLDEN-SET.md` | Split by document group, 600 items, refusal kinds, human review, freeze |
| `.planning/research/legal/OWNER-STEPS.md` | The owner's exact steps, environment variable names, 18 decisions with recommendations, later staging steps |
| `.planning/proposed/v6.0-domain-sites/MILESTONE.md` | Text for the PROJECT.md milestone section; why a milestone |
| `.planning/proposed/v6.0-domain-sites/REQUIREMENTS.md` | ENV-01..07, CAP-01..12, SITE-01..12, all PROPOSED |
| `.planning/proposed/v6.0-domain-sites/ROADMAP.md` | Phase 8 Environment topology, Phase 9 capabilities, Phase 10 Legal, Phase 11 Finance slot |
| `.planning/proposed/v6.0-domain-sites/ENVIRONMENT-TOPOLOGY.md` | Environment roles, domain lifecycle, go-live checklist, staging isolation, cost model, transition note, proposed runbook wording |
| `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/` | Context, pre-registered gates, plan index, plans 10-01 to 10-07, plan-check record |

## Main conclusions

- **Corpus v1:** Normattiva open data (legislation with per-article validity dates), EUR-Lex in Italian, Corte Costituzionale open data. About 677 document groups and 14.8 M tokens (±40% until measured), about 45,000 chunks, about 0.9 GB with the baseline profile and about 3 GB with every arm: inside the 8 GB of Pro. Download is free; the baseline ingest is about $0.30 with a $3 cap. Cassazione and administrative-court full texts are left out pending an owner decision.
- **Gaps:** the baseline ingest needs no new code, because the corpus scripts convert sources to Markdown outside the repository. Three generic capabilities are missing: unit locators inside a section, import-supplied validity dates with point-in-time retrieval, canonical reference keys. They form the optional Phase 9, whose priorities the Legal baseline failure report confirms.
- **First experiment:** seven retrievers in memory on TRAIN-split questions, $0.79 expected, hard cap $1. `voyage-law-2` makes no Italian claim and the repository declares it for `en` and `zh` only.
- **Golden set:** 600 items (480 answerable, 120 no-answer in four kinds), split 60/20/20 by document group, at least 150 items reviewed by an Italian-reading reviewer with legal training.
- **Environment model (owner, 2026-11-28):** domain sites are future production sites. The legal project created now is legal's pre-launch environment; a clean production project is built at go-live and the first becomes legal-staging. Code-level checks move to a shared `myrag-staging` in the production account's Free organisation.

## Plan check

`gsd-plan-checker` on opus, three iterations: 3 blockers and 6 warnings, then 2 warnings, then VERIFICATION PASSED. Record: `phases/10-legal-domain-site/10-PLAN-CHECK.md`.

## Open points the owner should see first

1. Normattiva's CC BY 4.0 licence is confirmed only by a secondary source; the portal's own page must be read in a browser (plan 10-02 task 1 does this before any download).
2. A database connection string cannot be a network secret; staging schema access is proposed through a token scoped to the staging project, in a cloud environment used only for staging (decision 16).
3. The Free plan allows two active projects per account, not per organisation; production plus staging use the whole allowance.
4. General production is on a Free project: no backups, pause after a week idle (decision 17, outside this milestone).
5. The medical precedent's Vercel setup is not recorded in the ledger or the runbook; OWNER-STEPS writes every step out.
6. Phases 8 and 9 have roadmap entries and requirements, no plans; later waves of Phase 10 are planned after plan 10-07.

## Not verified

- Corpus size and chunk counts are estimates until plan 10-02 measures them.
- Whether the Normattiva API needs registration or enforces limits in production.
- Whether re-ingesting a new version under the same `source_key` through the backfill creates a version of the same lineage; plan 10-05 probes it with one file before relying on it.
- Vendor prices and licence wordings marked V2 or U in the research notes.

## Next steps

Owner approves or changes the milestone and answers the decisions → orchestrator closes v5.0, runs `/gsd-new-milestone` and moves the proposed files → owner does OWNER-STEPS Part 1 → plan 10-01.
