---
phase: 10-legal-domain-site
plan: 04
status: complete
requirements: [SITE-02, SITE-03, ENV-08]
completed: 2026-12-04
---

# 10-04 SUMMARY: legal schema, deployment, organisations, operator account, smoke

## Outcome

`myrag-legal` has the trunk schema from `035d893d5` and a verified catalog. `rag-leg` was deployed from `035d893d5` on the owner's go and serves `https://rag-leg.laoxiang.app`. The owner has an account. Organisations R, L and E exist. The operator account is admin of all three and is shown to be a separate account from the owner's. The smoke on the public address returned the strict refusal in Italian.

## Commits per task

- Task 1 (schema): `666145fa8`
- Task 2 (catalog): `b8ab688ec`
- Checkpoint and step A: `2ba1f6b89`, `409df6518`, `154a6329c`
- Task 3 (deployment, address, sign-up): `21ff7237e`, `a38b3eb3f`
- Task 4 (organisations, W-04-1, smoke): `a918360ab` and the final record commit with this SUMMARY

## Records

- `eval/reports/phase-10-live/site.md`: lines `schema applied`, `catalog verified`, `owner started OS-04-1`, `deployed by owner go: 035d893d5`, `prompt and eval variables: not set`, `public address verified: rag-leg.laoxiang.app`, `re-point at go-live: Phase 8 checklist`, `owner signed up`, `organisations: 3`, `owner go W-04-1`, both operator-account lines, `owner started OS-04-2`, `owner confirmed admin pages` (delegated, see below), `smoke answer: information not available (it)`, `site smoke passed`.
- `eval/reports/phase-10-live/operations.md`: every call, by name and target only.
- Private, not committed: `eval/golden/private/legal/preflight/preflight-OS-04-{1,2}.txt` (both `ok preflight`), and `eval/golden/private/legal/site/operator-account.{request,response}.json` (`operator_rows=1`, `owner_rows=1`, `same_mailbox=0`).

## Deviations

1. **Decision 11 (provider keys).** rag-med's keys are Vercel sensitive variables and cannot be copied. The owner added a new `OPENROUTER_API_KEY` and `OPENAI_API_KEY`. `VOYAGE_API_KEY`, `DEEPINFRA_API_KEY`, `COHERE_API_KEY` and `RAG_SIDECAR_SECRET` are deferred to 10-05. `NEXT_PUBLIC_AI_PROVIDER` and `RAG_PARSER` are unset, so the app defaults apply.
2. **Orchestrator settings.** The orchestrator set `NEXT_PUBLIC_AUTH_ENABLED=true` (the owner may overturn it) and `ONNXRUNTIME_NODE_INSTALL_CUDA=skip`. The second is the build fix: npm install had failed on an onnxruntime CUDA download (404).
3. **Who pushed the deployment.** The session pushed `035d893d5` to `legal-site-release` (fast-forward) at the owner's typed "部署". The checkpoint names this route as the owner's start.
4. **Step OS-04-2 and V-13.** The owner handed the smoke and the admin check to the session in the reply "go W-04-1，你来做冒烟测试". The session ran both as the operator account. The browser sign-in failed in this container ("Forbidden use of secret API key in browser", a proxy effect). The session therefore signed in with a password grant from the shell and gave the cookie to headless Chromium.
5. **Second chat request.** By mistake a second, identical smoke question was sent: a command meant as a no-op re-ran the script. That added one query embedding, under $0.01.
6. **Standing authorization.** At 12:24Z the owner typed: do what you can yourself and stop asking. It was not used as the W-04-1 go, because it came before the report. The owner then typed `go W-04-1` at 12:42Z.
7. **Organisation type.** R, L and E were created collaborative (`is_personal=false`) through `create_organization_safe` as service role, so the operator can join them. The app's own POST route allows only personal projects.
8. **Redirect URL.** Supabase Auth Redirect URLs hold only `https://rag-leg.laoxiang.app/**`. The `.vercel.app` entry suggested in the checkpoint was not added.

## Gates run

- `phase10_checks.py`: `preflight` OS-04-1 and OS-04-2, `decisions 10 11 13=multi-tenant`, `decisions 41=a`, `owner-started` OS-04-1 and OS-04-2, `owner-go --all W-04`, `sql-expect operator-account`, and `stop-answers`. All ok.
- The automated verify blocks of Task 3 and Task 4 exit 0, with no product or package path changed.
- No code changed, so typecheck, vitest and the CI scripts were not run.

## Operator actions and deferred

- 10-05: the provider keys for Voyage, DeepInfra and Cohere, plus `RAG_SIDECAR_SECRET`.
- Optional: add the `rag-leg.vercel.app/**` redirect in Supabase Auth if sign-in on the vercel.app host is wanted.
- Owner: `admin_users` lists only the operator account. If the owner wants the admin area under their own login, add the owner's row; that write was not part of W-04-1.
- The operator account's password is not stored anywhere. Any later use sets a fresh one through the Auth admin API.
