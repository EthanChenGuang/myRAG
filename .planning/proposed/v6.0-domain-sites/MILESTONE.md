# PROPOSED milestone v6.0: Domain sites (领域站点)

**Status:** PROPOSED. Not started. Written on branch `plan/legal-domain` on 2026-11-28 at the owner's instruction (relayed by the orchestrator, about 19:45Z): Legal is organised as a new milestone, not as a phase of the current one.

**What this directory is.** Draft milestone artifacts in the shape `/gsd-new-milestone` produces: this file is the text for the "Current Milestone" section of `.planning/PROJECT.md`; `REQUIREMENTS.md` and `ROADMAP.md` are the drafts of the new milestone's requirements and roadmap; `phases/` holds the plans already written. Nothing in `.planning/PROJECT.md`, `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`, `.planning/STATE.md` or `.planning/phases/` was changed. The current milestone (v5.0, "RAG 全链路升级") is audited and closed separately by the orchestrator; its pending owner live checks stay listed there.

**How it becomes real.** After the owner approves and v5.0 is closed: run `/gsd-new-milestone` (phase numbering continues, so the first new phase is 8, Environment topology), paste this section into PROJECT.md, take REQUIREMENTS.md and ROADMAP.md from here, move `phases/10-legal-domain-site/` to `.planning/phases/`, and remove this directory. Phase 10's first wave can be executed from here before that move if the owner wants an early start; the plans name their own paths.

## Why a milestone and not a phase

- The work is a different kind from v5.0. v5.0 built pipeline capabilities behind switches and proved each on a synthetic fixture. This milestone stands up real, separate sites on real corpora and decides their settings on real evidence.
- It repeats per domain. Legal and Finance have the same shape (site, corpus, golden set, gated arms, go-live), so they are sibling phases with a shared requirement block, and a shared capabilities phase in front.
- v5.0 must be closed with its own audit; adding phases to it would keep it open.

## Text for PROJECT.md, "Current Milestone"

### v6.0 Domain sites (领域站点)

**Goal:** Each knowledge domain runs as its own site with its own database, and its retrieval settings are chosen from evaluation on a real corpus of that domain, with the same code base and no domain content in the repository.

**Target features:**
- Environment topology (Phase 8): medical, legal and finance are future production sites. One shared code staging (`myrag-staging`, in the production account's Free organisation) for every code-level live check; each domain has a pre-launch project that becomes its staging when a clean production project is built at go-live; a go-live checklist; credential isolation so no executor reaches general production; a cited cost model. See `ENVIRONMENT-TOPOLOGY.md`.
- Generic structure, time and reference capabilities that domain corpora need and v5.0 lacks: addressable numbered units inside a section, validity dates supplied at import with point-in-time retrieval, and canonical reference keys with an exact retrieval leg (Phase 9). All domain-neutral, all behind switches that default to off.
- Legal site (Phase 10): Italian only; its own pre-launch Supabase project (`myrag-legal`, Pro organisation "ChenGuang's Org") and Vercel project (`myrag-legal-eval`), a clean production project at go-live; a licensed corpus of Italian legislation, EU law in Italian and constitutional case law; a reviewed golden set split by document group; embedding, lexical, rerank, structure and binding arms run against pre-registered gates; owner decisions on the site's settings; go-live checks.
- Finance site (Phase 11): slot only. Its projects go in the same Pro organisation. Chinese, Italian and English with cross-lingual retrieval; planned after Legal.

**Constraints carried over from v5.0** (unchanged): configuration sync across the five locations; existing behaviour preserved with every new switch off; tenant isolation never weaker; every component switchable; every change proven against a baseline; latency budgets; no secrets committed; Pydantic contracts with generated Zod.

**Constraints added by this milestone:**
- One standalone site per domain with its own Supabase projects; no in-admin database switcher (owner, 2026-11-26). Domain projects (pre-launch and production) are in the Pro organisation "ChenGuang's Org"; only `myrag-staging` is in the production account's Free organisation (owner, 2026-11-28).
- Domain sites are future production sites: a domain's production database is always a clean build, never a promoted pre-launch database (owner, 2026-11-28).
- Legal and medical are Italian only: `RAG_SUPPORTED_LANGUAGES=it`, `RAG_PRIMARY_LANGUAGE=it`, translation and cross-lingual switches off, the code kept (owner, 2026-11-26).
- Corpora and golden sets are never committed. The repository holds counts, hashes and metric tables; scripts and manifests live on `ops/orchestrator-briefs`; data lives in git-ignored paths and each project's private `eval-artifacts` bucket.
- Eval databases may be operated through the Supabase Management API token, every operation logged in the ledger; production stays connector-only and owner-desk only (owner, 2026-11-26 12:05Z).
- Domain neutrality: no legal or financial vocabulary, pattern, act name or reference style in `src/`, `rag-sidecar/src/`, `eval/src/`, `scripts/`, tests or fixtures. Domain rules are tenant data imported from files outside the repository.

**Key decisions to record at milestone start:** see `.planning/research/legal/OWNER-STEPS.md`, Part 3.

**Research:** `.planning/research/legal/` (CORPUS.md, GAP-ANALYSIS.md, EMBEDDING-EVAL.md, GOLDEN-SET.md, OWNER-STEPS.md).
