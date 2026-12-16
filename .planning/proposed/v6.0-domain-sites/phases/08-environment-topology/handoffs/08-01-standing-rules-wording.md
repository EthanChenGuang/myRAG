# Hand-off: wording for `handoff/standing-rules.md` (plan v6-08-01)

For the orchestrator. Append the block below, verbatim, to `handoff/standing-rules.md` on branch `ops/orchestrator-briefs`. This plan does not push to that branch.

Note: owner decision E-2 (plan v6-08-06) may reword the first rule; if the owner answers E-2 differently, replace that line with the owner's wording.

---

```markdown
# Environment topology and staging isolation (v6.0 Phase 8, plan v6-08-01)
- No executor session holds an account-level token of the account that owns general production (`ppvywaxrycaxrtrrditl`); writes to general production happen only with the owner's word in the executing session.
- Staging work (`myrag-staging`) runs only in the staging-only cloud environment, whose sole Supabase credentials are the staging-scoped token and the staging service-role key; no production connector and no Pro-organisation token there.
- Before every operation on a non-production Supabase project, run `node scripts/ops/env-guard.mjs assert --env <slug> --ref <ref> --op <word> --log <file>` and stop on a non-zero exit; it refuses the general production reference by name.
- Call the medical project "the medical site" (`rag-med` on `myrag-medical`), never "EVAL"; keep "eval" only for evaluation runs. The medical site is medical's pre-launch environment, not a general test environment.
- The release gate and nightly are not part of the staging path: a release moves `main` -> `staging-release` on `myrag-staging` -> a site release branch, with the owner approving each production deploy. Environments, lifecycle and domain map: `.planning/ENVIRONMENTS.md`.
```
