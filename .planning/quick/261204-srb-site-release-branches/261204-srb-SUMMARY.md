---
quick_id: 261204-srb
slug: site-release-branches
branch: exec/quick-site-release-branches
base: main b774228236debb4cf948e0258cb9113e5c96d7ae
date: 2026-12-04
status: complete
migrations: []
key-files:
  created:
    - deploy/vercel-ignore-build.sh
    - tests/vercel-ignore-build.test.mts
    - .planning/quick/261204-srb-site-release-branches/VERCEL-SETTINGS.md
  modified:
    - vercel.json
    - README_DEPLOYMENT_MODES.md
---

# 261204-srb: site release branches

Owner decision: every site deploys only from its own release branch (`prod-site-release`, `medical-site-release`, `legal-site-release`, `finance-site-release`).

## What changed
- `vercel.json` `ignoreCommand`: `exit 1` → `bash deploy/vercel-ignore-build.sh`.
- `deploy/vercel-ignore-build.sh`: with project env var `SITE_RELEASE_BRANCH` unset, builds everything (today). Set: builds the release branch (production and preview); skips production from any other ref; allows previews of other refs only via `SITE_PREVIEW_ALLOW=1` (branch-scoped Preview var) or `SITE_PREVIEW_BRANCHES` globs; skips the rest. One `[Vercel Ignore]` log line per decision. Globs are matched with `set -f` (no filename expansion).
- README_DEPLOYMENT_MODES.md: "Release Branches" section (owner request) plus TOC entry.
- VERCEL-SETTINGS.md: per-project settings and the step order for the orchestrator.

## Commits
- fcd50747 test: script + test (RED for the `vercel.json` assertion: 7 pass, 1 fail on the old `exit 1`)
- 60335337 feat: `vercel.json` ignoreCommand (8/8 pass)
- c19d2643 docs: README section, VERCEL-SETTINGS.md
- this SUMMARY

## Deviations
- Script path is `deploy/` not `scripts/ci/`: `.vercelignore` lists `scripts/`, so the file could be absent from the Vercel build tree. The test asserts `.vercelignore` does not drop it.
- No `.env.local`/env.ts sync: `SITE_*` are Vercel project variables read only by the ignore step; the app never reads them.

## Behaviour
No product code change. Until a project sets `SITE_RELEASE_BRANCH`, builds are identical to today. Fail-safe: missing env var or missing script file → build (today's behaviour), never an accidental skip.

## Open point (documented, procedure does not depend on it)
Vercel docs do not say whether the Ignored Build Step runs for `POST /v13/deployments` with `gitSource`. Owner-test previews on `rag-med` keep working by pushing to `owner-test/<topic>` (glob set on `rag-med` only) or by a branch-scoped `SITE_PREVIEW_ALLOW=1`.

## Gates run
- `node --import tsx --test tests/vercel-ignore-build.test.mts`: 8/8 pass
- shellcheck 0.x (scratch venv `shellcheck-py`, not added to the repo): clean
- `node scripts/check-config.mjs`: ok
- `node scripts/ci/check-vercel-ignore-imports.mjs`: ok
- tsc not run (no TS under src/ touched; the test file is run by tsx).

## Operator actions
See VERCEL-SETTINGS.md (env vars, production branches, release-branch creation order). No Vercel setting changed and no release branch pushed by this session.

## Deferred
- Old branches cut before this merge still carry `exit 1` and keep building previews on every git-linked project until rebased or deleted (rag-leg ERROR previews). Consider deleting stale `exec/*` branches after the train.
- rag-leg dashboard `exit 0` vs `vercel.json` override: the facts (builds stopped after the dashboard change) and the docs (vercel.json wins) disagree; step 6 of the runbook checks the log line before clearing it.
