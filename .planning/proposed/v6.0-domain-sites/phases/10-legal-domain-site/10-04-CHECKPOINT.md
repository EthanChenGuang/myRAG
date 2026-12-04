---
phase: 10-legal-domain-site
plan: 04
checkpoint: human-action
task: 3
blocker: owner step OS-04-1 (deployment) and the steps before it
status: waiting
---

# CHECKPOINT: human-action (10-04, Task 3 of 4)

**Progress:** tasks 1 and 2 are done and pushed on `exec/10-04` (record `eval/reports/phase-10-live/site.md`, log `eval/reports/phase-10-live/operations.md`). Task 3 waits for the owner (rule V-13: the session creates no deployment and sends no chat request). Task 4 was not started: its organisations need the owner's account, which exists only after the sign-up of task 3.

## Done (executor session, 2026-12-04)

- Target check: the reference equals the legal reference of 10-01 (sha256 prefix `aa0159ea`); production and medical were not called. `stop-answers --plan 10-04`: ok.
- Task 1: `myrag-legal` was empty. Applied `supabase/multi-tenant-setup.sql` plus the 152 non-folded migrations of `--list-migrations multi-tenant` from trunk commit **`035d893d5`** (`origin/main`), then a closing run of 0410. That is 154 Management API migration calls, all 200. The non-folded list was re-applied once (152 files plus 0410, all 201) with **0 re-apply errors**. Line `schema applied`.
- Task 2: 586 `rag_*` functions, `functions without empty search_path: 0`, `unexpected client-executable functions: 0`. The 16 exposed functions all match `AUTHENTICATED_ALLOW_LIST`, anon flag included. Tables without RLS: 0 of 123. `vector` is in `public`. `rag-originals` was private from the setup file; `eval-artifacts` was created private. The anon probes were refused 6 of 6 (401/42501), and the anon key lists no bucket. Line `catalog verified`. No user was created.
- Dry checks for task 3: `phase10_checks.py decisions 10 11 13=multi-tenant` gives `ok decisions`. A dry run of `preflight --step OS-04-1` at head `b8ab688ec` printed `ok preflight`. It was not saved; the owner's own run is the one that counts.

## Commit to deploy

**`035d893d5`**: the schema in the legal database was applied from this commit. Deploy exactly this commit, not a newer `main`, so the code and the schema match. It is a fast-forward of the placeholder `legal-site-release` (`20c6b1f8`).

## Steps, in order

### A. Orchestrator (or owner): before any deployment

1. **Build rule.** On `rag-leg`, replace the Ignored Build Step `exit 0` with:
   `if [ "$VERCEL_GIT_COMMIT_REF" = "legal-site-release" ]; then exit 1; else exit 0; fi`
   (exit 1 = build). Pushes to any other branch then stay skipped.
2. **Stray builds.** Read `list_deployments` / `list_deployment_aliases` for the git builds of 2026-12-04 00:18Z to 00:28Z: production `dpl_J5cnFo4vE5byqm5TU9QgsNXZukp7` from `ops/orchestrator-briefs`, plus the previews from `exec/*` and `ops/*`. Confirm that none is aliased to a public (non-`vercel.app`, or SSO-unprotected) domain. The domain list held no custom domain at 10-01. If one is aliased, remove the alias before step B.
3. **Variables** (task 3 says the session sets them on the owner's "go"; per the orchestrator's brief they are listed here instead). Set on `rag-leg`, target Production (and Preview where the value is not a secret), before the build, because `NEXT_PUBLIC_*` values are inlined at build time:

   | Name | Value |
   |---|---|
   | `RAG_SUPPORTED_LANGUAGES` | `it` |
   | `RAG_PRIMARY_LANGUAGE` | `it` |
   | `RAG_QUERY_TRANSLATE` | `false` |
   | `RAG_LEXICAL_TRANSLATION` | `false` |
   | `RAG_DOC_TRANSLATION` | `off` |
   | `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE` | `multi-tenant` |
   | `RAG_PIPELINE` | `v2` |
   | `RAG_INGEST_PIPELINE` | `unified` |
   | `RAG_INGEST_ASYNC` | `on` |
   | `RAG_PARSER_ALLOW_CLOUD` | `false` |
   | `RAG_BEHAVIOR_MODE` | `strict` |
   | `NEXT_PUBLIC_SITE_URL` | `https://rag-leg.laoxiang.app` |
   | `RAG_SEMANTIC_CACHE` | `off` |

   Provider keys (decision 11, "copy from rag-med"): `NEXT_PUBLIC_AI_PROVIDER`, `OPENROUTER_API_KEY` (S), `OPENAI_API_KEY` (S), `OPENAI_BASE_URL`, `RAG_OPENAI_EMBEDDINGS_VIA`, `VOYAGE_API_KEY` (S), `DEEPINFRA_API_KEY` (S), `COHERE_API_KEY` (S, optional), and from the Part 2 groups `RAG_PARSER`, `RAG_EMBEDDING_PROFILES`, `RAG_SIDECAR_SECRET` (S). The owner copies these inside Vercel, from `rag-med`'s variable menu, so no value passes through a chat, file or session.

   Must **not** be set: `RAG_PRE_CONTEXT`, `RAG_POST_CONTEXT`, `RAG_SYSTEM_PROMPT`, `RAG_EVAL_ENDPOINT_ENABLED`, `RAG_EVAL_SECRET`, `RAG_EVAL_ALLOWED_SCOPES`. The continuation session confirms this with a names-only read and records `prompt and eval variables: not set`.

   Log each write in `operations.md`, name only.

### B. Owner: step OS-04-1 (deployment)

Run on a checkout of `exec/10-04` (the record the preflight reads lives there). The saved output must reach the branch the continuation verify runs on, so it is simplest to run this inside the continuation cloud session at the owner's word.

```bash
git fetch origin exec/10-04 && git checkout exec/10-04
mkdir -p eval/golden/private/legal/preflight && python3 -I .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/checks/phase10_checks.py preflight --step OS-04-1 --record eval/reports/phase-10-live/site.md | tee eval/golden/private/legal/preflight/preflight-OS-04-1.txt
```

Go on only if the last line reads `ok preflight`. Then deploy commit `035d893d5` to Production by one route:

1. **Dashboard:** Vercel → `rag-leg` → Deployments → Create Deployment → commit `035d893d5` → Production → Deploy. If Vercel shows "Canceled by Ignored Build Step" (a commit deploy may not carry the `legal-site-release` ref), use route 2 or 3.
2. **Branch** (the owner's own push is the owner's start): `git push origin 035d893d5:refs/heads/legal-site-release`. This is a fast-forward from `20c6b1f8`, and Vercel builds it as Production.
3. **CLI**, on a clean checkout:
   ```bash
   git checkout -B legal-site-release 035d893d5
   npx vercel link --yes --project rag-leg
   npx vercel deploy --prod --yes
   ```

Reply **"OS-04-1 done"** when the deployment shows Ready.

### C. Owner: public address, Auth URLs, sign-up (OWNER-STEPS steps 6 and 4)

1. Vercel → `rag-leg` → Settings → Domains → add `rag-leg.laoxiang.app`, and create the DNS record Vercel shows at the `laoxiang.app` DNS provider. Wait for "Valid Configuration".
2. Supabase `myrag-legal` → Authentication → URL Configuration: Site URL `https://rag-leg.laoxiang.app`; Redirect URLs `https://rag-leg.laoxiang.app/**` plus the project's `.vercel.app` host `/**`.
3. Open https://rag-leg.laoxiang.app, sign up with email and password, and reply **"signed up"** with only the first three characters of the email.

### D. Continuation session (reads and records only)

- Read the newest production deployment of `rag-leg`: READY, built from `035d893d5`. Write `owner started OS-04-1: <UTC time of the reply, YYYY-MM-DDTHH:MM>` and `deployed by owner go: 035d893d5` in `site.md`.
- Read the domain list: write `public address verified: rag-leg.laoxiang.app` and `re-point at go-live: Phase 8 checklist`.
- Names-only read of the variables: write `prompt and eval variables: not set`.
- Read the auth users of the legal project: write `owner signed up`.
- Then task 4: organisations R, L and E, the W-04-1 report, and step OS-04-2 with its own preflight. The plan's text applies unchanged.

## Not done by this session

No Vercel write, no deployment, no change to the build rule, no chat request, no user, no organisation. No key was printed or stored. The anon key was read into memory for the probes only.

No SUMMARY: the plan stops at this checkpoint.
