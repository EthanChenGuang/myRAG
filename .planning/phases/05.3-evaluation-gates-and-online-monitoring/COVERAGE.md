# API Coverage — Voyage AI reranker (existing integration), GitHub REST and Vercel REST (CI scripts)

> Full coverage by default. Opt-outs are explicit, reasoned decisions.
>
> Written 2026-11-28 with plans 05.3-53 to 05.3-59. The detector fires on those plans because their prohibitions name APIs an agent must not call (the Voyage API, the Actions API). They add no client, endpoint or SDK. What they do is reach the product's existing Voyage reranker client (`src/lib/rag/rerank/voyage.ts`, unchanged) from the release-gate tier with a real key (plans 05.3-53, 05.3-54, 05.3-57). The Voyage rows below record that use.
>
> The GitHub and Vercel rows record what plans 05.3-30, 05.3-38 and 05.3-39 already built (`eval/src/rag_eval/release_gate.py`, `scripts/ci/post-release-status.mjs`, `scripts/ci/promote-production.mjs`, `scripts/ci/check-branch-protection.mjs`), read from the code on this branch. No plan of 53 to 59 changes them. The owner's `gh workflow run` (the release gate starts only when the owner dispatches it by hand), and the `gh run list`, `gh api` listing of a run's artifacts and `gh run download` of checkpoints H-14 and H-15, are manual steps, not an integration.

| capability | decision | reason |
|---|---|---|
| voyage.rerank (POST `/rerank`) from the release-gate tier | INTEGRATE | |
| voyage.rerank model by tier and query language, as PROD resolves it | INTEGRATE | |
| voyage.rerank bearer key from the repository secret `VOYAGE_API_KEY` | INTEGRATE | |
| voyage.rerank usage.total_tokens recorded per tier run | OPT-OUT | not needed yet: the cost of one run is an estimate in the registration (05.3-57-GATES.md); no run record stores billed tokens |
| voyage.rerank retry or backoff on HTTP 429 or 5xx inside the tier | OPT-OUT | explicitly out of scope: a skipped rerank fails the tier (`reranker_skipped`) by the owner's rule (D-62); no retry is added |
| voyage.rerank top_k | OPT-OUT | not needed: the existing client keeps every score and the pipeline applies its own cut |
| voyage.embeddings (text, contextualized, multimodal) in the tier | OPT-OUT | explicitly out of scope: the tier keeps the fixture embedder (D-62); a real embedding profile is a later plan after the owner names PROD's profile |
| github.repos.statuses create (commit status `rag-release-gate`) | INTEGRATE | |
| github.repos.commits statuses list (read by the promotion script) | INTEGRATE | |
| github.repos.commits check-runs list (the `pr-smoke` part of the release gate) | INTEGRATE | |
| github.repos.collaborators permission get (admin check) | INTEGRATE | |
| github.actions.runs get and github.repos get (status origin check) | INTEGRATE | |
| github.repos branch protection and rulesets read (`check-branch-protection.mjs`) | INTEGRATE | |
| github.repos branch protection, rulesets, secrets and required checks write | OPT-OUT | explicitly out of scope: repository settings and secrets are owner actions (D-38, O-7, H-1, H-2, H-12) |
| github.checks create (a check run instead of a commit status) | OPT-OUT | explicitly out of scope: a check run named like the context would shadow the commit status (O-5) |
| github.actions workflow runs list for `rag-release-gate.yml` (anchor lookup of release-gate carry-forward, plans 05.3-64 and 05.3-65) | INTEGRATE | |
| github.actions run jobs list (whether the `gate` job of a run was skipped) | INTEGRATE | |
| github.actions run artifacts list, and the artifact download through `gh run download` (the anchor's result) | INTEGRATE | |
| github.actions workflow dispatch, run re-run and run cancel from the decision code | OPT-OUT | explicitly out of scope: every run is started by the owner by hand; the decision job is read-only (D-77, D-78) |
| github.actions artifacts delete and any other write from the decision code | OPT-OUT | explicitly out of scope: the decision job holds read permissions only; the two status jobs stay the only writers (D-77) |
| vercel.deployments list (the READY production deployment of a sha) | INTEGRATE | |
| vercel.projects promote | INTEGRATE | |
| vercel.projects settings, environment variables and deployment checks write | OPT-OUT | explicitly out of scope: Vercel project settings and PROD variables are owner actions (D-38, H-3, D-65) |
