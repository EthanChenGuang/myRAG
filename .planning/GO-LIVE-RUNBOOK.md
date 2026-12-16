# Go-live runbook (per domain)

**When it is used.** Once per domain, when that domain moves from its pre-launch project to production. The same steps hold for every domain; nothing in this file is specific to one.

**Who decides.** The owner. The owner creates every project, approves every write on a production project and every production deploy, and says the word that starts each paid step.

**What must exist first.**
- The domain's scorecard verdict on record (SITE-12): `better`, or `no_gain` with the default configuration.
- One named trunk commit (`<sha>`) that every step below uses.
- The deployment mode of the domain (`single-tenant` or `multi-tenant`) and the decision record that lists the production variable names.
- `.planning/ENVIRONMENTS.md` read; the domain's subdomain is in its domain map.

**Nothing is copied from the pre-launch database.** Tenant data (rule sets, attributes, terminology, patterns, reference data) reaches production only through the import commands, from their files; the corpus only through the ingest from its manifest; users only by sign-up.

Every step that touches a Supabase project starts with the reference guard and stops on a non-zero exit:

```bash
node scripts/ops/env-guard.mjs assert --env <slug> --ref <ref> --op <word> --log <go-live dir>/operations.log
```

Management API calls follow `.claude/rules/supabase-access.md`: `POST https://api.supabase.com/v1/projects/<ref>/database/query` with body `{"query": "...", "read_only": true}` for reads; `read_only` is dropped only for the schema files of step 1, under the owner's approval in the executing session.

## Step 1. Clean build

Who: the owner creates the project; a session applies the schema.
Do: the owner creates a new project in the Pro organisation, region eu-west-1, at https://supabase.com/dashboard/new and adds it to `scripts/ops/environments.json` as slug `<domain>-production` with role `pre-launch` through a small pull request. Then the session runs `env-guard.mjs assert` with op `schema-apply`, sends the setup file of the mode (`supabase/single-tenant-setup.sql` or `supabase/multi-tenant-setup.sql`) as one query, then each file printed by `bash scripts/setup-database.sh --list-migrations <mode>` at `<sha>` as one query each, in that order, stopping at the first failure; then the whole list once more.
Closes when: both passes finish without an error and every statement of `scripts/ops/go-live-catalog-checks.json` with step 1 returns its `expect` value, each sent with `"read_only": true`.
Record line: `step 1 clean build: passed <UTC time> (<session>)`, or `failed at <file>`.

Detail:
- The guard refuses every entry whose role is `production`, so the new project is registered as `pre-launch` while it holds no users and serves no subdomain (steps 1 to 4); its role becomes `production` in step 5. From then on the guard refuses it, and any further write on it happens only under the owner's explicit word in the session.
- The checks that take a list (`params`) read it from `tests/helpers/security-definer-allow-list.ts` at `<sha>`: `authenticated_allow_list` is every key of `AUTHENTICATED_ALLOW_LIST`, `anon_allow_list` the keys whose entry has `anon: true`. The same definition is used by the tests; there is no second list.
- The dry run of this step and of the catalog checks on a throwaway database is `tests/rag-db/go-live-clean-build.test.mts` (record: `08-GO-LIVE-DRY-RUN.md` in the Phase 8 directory).

## Step 2. Migration history equal to trunk

Who: the session that ran step 1.
Do: `bash scripts/setup-database.sh --list-migrations <mode> | sha256sum` at `<sha>`, and the same hash of the list actually sent in step 1.
Closes when: the two hashes are equal, and no file outside the list was sent (no `eval_*` or ad hoc migration).
Record line: `step 2 migration history: equal <list sha256> <UTC time> (<session>)`.

## Step 3. No test data

Who: the session, before the ingest.
Do: send checks C-5 and C-6 of `scripts/ops/go-live-catalog-checks.json` (read-only).
Closes when: both return 0. Users then come only by sign-up; tenant data only through the import commands, from their files.
Record line: `step 3 no test data: users 0, documents 0, chunks 0 <UTC time> (<session>)`.

## Step 4. Fresh ingest with a cap

Who: the session runs the commands; the owner approves the budget.
Do: `npm run rag:backfill -- --tenant <key> --source manifest:<ref>` first (the sample dry run and cost projection; it stops after the report with exit 2), then, after the owner names the cap, the same command with `--budget <USD>`; then the domain phase's completeness and isolation checks.
Closes when: the batch finished within the approved budget, completeness and isolation checks pass.
Record line: `step 4 ingest: <documents> documents, <chunks> chunks, spend <USD> of cap <USD> <UTC time> (<session>, cap by owner)`.

## Step 5. Environment sync and re-point

Who: the owner.
Do: attach the domain's subdomain to the production Vercel project and remove it from the pre-launch one at https://vercel.com/chenguangregis-gmailcoms-projects/<project>/settings/domains; set `NEXT_PUBLIC_SITE_URL` to `https://<subdomain>`; set the production Supabase project's Site URL and Redirect URLs to the subdomain at https://supabase.com/dashboard/project/<ref>/auth/url-configuration; set the variable names of the decision record with production values, with model keys that carry their own spend limits; set the production branch and deployment protection. In the same pull request as the re-point record, the registry entry of the new project changes its role to `production`.
Closes when: the domain-map audit of plan 08-02 (`08-DOMAIN-MAP-AUDIT.md`), re-run for this domain, reads `domain map <slug>: follows`.
Record line: `step 5 re-point: domain map <slug>: follows <UTC time> (owner)`.

Detail:
- No variable is copied blindly from pre-launch; each comes from the decision record.
- The pre-launch deployment keeps its `*.vercel.app` address and serves as the domain's staging.
- `NEXT_PUBLIC_SITE_URL` is also the host the link allow-list trusts; it is recorded with the deployment's switch values.

## Step 6. Smoke

Who: the session runs the checks; the owner reads the record.
Do: on the production deployment: sign-in; a question with an answer and a citation; a question without an answer, refused; "knowledge base temporarily unavailable" with the search made to fail; latency against `eval/config/latency-budgets.json`. The red-team run happens on the domain's staging, never on production.
Closes when: each check reads as expected.
Record line: `step 6 smoke: sign-in ok, answer+citation ok, refusal ok, unavailable ok, latency <p50>/<p95> ms <UTC time> (<session>)`.

## Step 7. Backups

Who: the owner.
Do: confirm daily backups at https://supabase.com/dashboard/project/<ref>/database/backups/scheduled; decide on point-in-time recovery, with the price in `.planning/ENVIRONMENT-COSTS.md`.
Closes when: daily backups are on and the point-in-time decision is written.
Record line: `step 7 backups: daily on, PITR <yes|no> <UTC time> (owner)`.

## Step 8. Rollback

Who: the owner, with the session preparing the commands.
Do: before the switch, keep the previous deployment promotable. After the switch, a failed go-live is rolled back by re-pointing the subdomain back (step 5 in reverse); the database is new, so nothing is restored. A later release rolls back by redeploying the previous commit; a migration is rolled back only by a forward fix verified on staging first.
Closes when: the previous deployment id and the re-point-back steps are written in the record.
Record line: `step 8 rollback: previous deployment <id> promotable <UTC time> (owner)`.

## Step 9. Record

Who: the session writes; the owner reads.
Do: fill the template below, commit it under the domain phase's live reports directory, add one ledger line.
Closes when: the record is committed with every step line.
Record line: `step 9 record: <path> <commit> <UTC time> (<session>)`.

## Go-live record template

```text
go-live <slug>
commit: <sha>
mode: <single-tenant|multi-tenant>
supabase ref: <ref>
vercel project: <project>
migration list sha256: <hash> (<count> files)
counts: users <n>, documents <n>, chunks <n>
spend: <USD> of cap <USD>
step 1 clean build: <result> <UTC time> (<who>)
step 2 migration history: <result> <UTC time> (<who>)
step 3 no test data: <result> <UTC time> (<who>)
step 4 ingest: <result> <UTC time> (<who>)
step 5 re-point: <result> <UTC time> (<who>)
step 6 smoke: <result> <UTC time> (<who>)
step 7 backups: <result> <UTC time> (<who>)
step 8 rollback: <result> <UTC time> (<who>)
step 9 record: <result> <UTC time> (<who>)
```

## Rules

- One environment per record.
- Every operation on a project is asserted with `env-guard.mjs assert` first and logged; a refusal stops the step.
- The owner says the word for every write on a production project and for every production deploy.
- Records hold status codes, counts, ids and outcome words; never a key, a token, an email address or a customer detail.
- The release gate and the nightly workflow are parked by the owner and are not a step of this runbook.
- A failed check is recorded as failed and never rewritten to passed.
