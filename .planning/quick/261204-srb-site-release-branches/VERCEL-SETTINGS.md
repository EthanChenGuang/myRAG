# Vercel settings for site release branches (261204-srb)

For the orchestrator. This branch changes no Vercel setting and pushes no release branch. Production is owner-gated.

## What the code does (once this branch is on a commit Vercel builds)

`vercel.json` `ignoreCommand` = `bash deploy/vercel-ignore-build.sh`. Exit 1 builds, exit 0 skips. The script reads, from the build environment:

| Variable | Kind | Effect |
| --- | --- | --- |
| `SITE_RELEASE_BRANCH` | project env var | unset or empty: build everything (today's behaviour). Set: build only this branch, plus allowed previews. |
| `SITE_PREVIEW_BRANCHES` | project env var (Preview) | space/comma-separated branch globs whose preview builds are allowed. |
| `SITE_PREVIEW_ALLOW` | Preview env var scoped to one git branch | `1` allows preview builds of that branch. |
| `VERCEL_GIT_COMMIT_REF`, `VERCEL_ENV` | system | ref and target. `VERCEL_ENV=production` builds only when the ref equals `SITE_RELEASE_BRANCH`; the preview rules never allow production. |

Every decision prints one build-log line `[Vercel Ignore] ref=… env=… release=… -> build|skip (reason)`.

Fail-safe direction: if a project env var is not visible to the ignore step, or the script file is missing (exit 127, non-zero), the build runs, i.e. today's behaviour. Nothing gets skipped by accident; at worst the switch has no effect. Verify on the first build that the log line shows `release=<branch>`.

Only commits that contain this change obey it: the ignore step runs the `vercel.json` of the commit being built. Branches cut before the merge (old `exec/*`, `plan/*`, `ops/*`) still say `exit 1` and keep building previews on every git-linked project until they are rebased or deleted. Nothing in the dashboard can stop that, because `vercel.json` `ignoreCommand` overrides the dashboard Ignored Build Step.

## Docs facts and the one open point

- `ignoreCommand` in `vercel.json` overrides the project's Ignored Build Step; exit 1 builds, exit 0 skips (vercel.com/docs/project-configuration/vercel-json).
- `VERCEL_GIT_COMMIT_REF` is the branch of the commit; `VERCEL_ENV` is `production | preview | development` (system env vars page).
- Preview env vars can be scoped to one git branch (`vercel env add NAME --environment preview --git-branch <b>`; REST `gitBranch`).
- `git.deploymentEnabled` (branch map in `vercel.json`) can turn git deployments off per branch, but it lives in the same committed file, is the same for every project, and cannot say "only my release branch" per project. Not used.
- Open: the docs do not say whether the Ignored Build Step runs for deployments created through `POST /v13/deployments` with `gitSource` (the orchestrator's owner-test previews). Both cases are covered by the procedure below; it does not depend on the answer.

## Owner-test previews on rag-med (keep working)

Recommended: set `SITE_PREVIEW_BRANCHES=owner-test/*` on `rag-med` (Preview only). For an owner test, push the commit to a branch `owner-test/<topic>`:
- the git push itself builds a preview on `rag-med` (and is skipped on `myrag`, `rag-leg`, `rag-fin`, which do not list the glob), so an API call is no longer needed; or
- if the orchestrator still creates the preview through the API with `gitSource.ref = owner-test/<topic>`, it builds whether or not the ignore step runs for API deployments.

Alternative without renaming the branch: before the API call, add `SITE_PREVIEW_ALLOW=1` on `rag-med`, target Preview, `gitBranch=<that branch>`; delete it after the test. A preview from an arbitrary branch with neither rule is skipped if the ignore step runs for API deployments.

Never use `target: production` through the API from any ref but the release branch: the script skips it (if the step runs), and it would break "the branch names what runs" (if it does not).

## Per-project settings

All three variables apply to the ignore step only; the app never reads them (they are not `.env.local` variables, so the five-place sync rule does not apply).

| Project | Production Branch (Settings → Environments → Production → Branch Tracking) | `SITE_RELEASE_BRANCH` (Production + Preview) | `SITE_PREVIEW_BRANCHES` (Preview) | Dashboard Ignored Build Step |
| --- | --- | --- | --- | --- |
| `myrag` (myrag.laoxiang.app) | `prod-site-release` | `prod-site-release` | unset | leave or clear; `vercel.json` overrides it |
| `rag-med` (rag-med.laoxiang.app) | `medical-site-release` | `medical-site-release` | `owner-test/*` | leave or clear |
| `rag-leg` (rag-leg.laoxiang.app) | `legal-site-release` (already set by the owner) | `legal-site-release` | unset | currently `exit 0`; leave until step 6, then clear |
| `rag-fin` (later, Phase 11) | `finance-site-release` | `finance-site-release` | unset | clear |

Set `SITE_RELEASE_BRANCH` for both Production and Preview so a preview push from another branch reads it too (Development is not needed).

## Order of steps (no accidental production deploy)

1. Now, before this branch merges: add `SITE_RELEASE_BRANCH` (and `SITE_PREVIEW_BRANCHES` on `rag-med`) on each project. Inert: commits on `main` still say `exit 1`. Adding env vars triggers no deployment.
2. Record each site's running commit: the sha of the current production deployment of `myrag` (train 57, 2026-11-30) and of `rag-med` (last API production deploy). `rag-leg`'s `legal-site-release` is the placeholder `20c6b1f8`.
3. Create `prod-site-release` and `medical-site-release` at those recorded shas and push them while each project's Production Branch is still `main` (`myrag`) or unchanged (`rag-med`). Those old commits say `exit 1`, so the push builds a preview of the same sha on every git-linked project: harmless, no production change. Vercel refuses a production branch name until the branch exists (deviation D-03 in eval/reports/phase-10-live), so the branch must exist first.
4. Set the Production Branch of `myrag` to `prod-site-release` and of `rag-med` to `medical-site-release`. Changing the setting does not deploy.
5. Merge train with this branch lands on `main`. From then on pushes to `main` and to new branches are skipped on every project that has `SITE_RELEASE_BRANCH` (and so `myrag` stops building `main`, which it stopped doing anyway after train 57).
6. First release per site (owner-gated): fast-forward the release branch to a `main` commit that contains this change and push. The production build log must show `[Vercel Ignore] ref=<release branch> env=production release=<release branch> -> build (release branch)`. On `rag-leg`, clear the dashboard `exit 0` only after confirming the log line on that build (if the line is missing, the dashboard value is in effect and must be cleared for any build to run).
7. Smoke test of the rule (optional, cheap): push a throwaway branch from new `main`; every project with `SITE_RELEASE_BRANCH` must log `-> skip (not the release branch)` and show the deployment as canceled/ignored.

## Releases and rollbacks after the switch

- Release: `git push origin <main sha>:refs/heads/<site>-site-release` (fast-forward). No API production deploys.
- Rollback: Vercel instant rollback to the previous production deployment for speed, then `git push --force-with-lease origin <previous release sha>:refs/heads/<site>-site-release` so the branch again names what runs. If the previous sha predates this change, its `vercel.json` says `exit 1` and builds anyway, which is correct for a release branch.
- Finance: when Phase 11 creates `rag-fin`, follow steps 1, 3 (branch at the first release commit), 4 and 6 for that project.
