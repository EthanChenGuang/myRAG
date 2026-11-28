---
phase: "10"
slug: "legal-domain-site"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-11-28"
---

# Phase 10 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `10-RESEARCH.md`, section "Validation Architecture".

This phase writes no product code. Its checks are on record files, registration files, hashes, tracked paths and tool exit codes.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | shell checks (`grep`, `git`, `sha256sum`, `python3 -c`) and the repository's own contract validators, run read-only |
| **Config file** | none; the checks are the `<verify>` commands of each plan |
| **Quick run command** | the task's own `<automated>` line |
| **Full suite command** | every plan's `<automated>` lines in wave order, then the registration re-check and the ledger validation |
| **Estimated runtime** | under 60 seconds without the live reads |

---

## Sampling Rate

- **After every task commit:** the task's `<automated>` line, `test -z "$(git ls-files eval/golden/private)"` and `test -z "$(git status --porcelain -- src scripts supabase config eval/src eval/config rag-sidecar tests package.json package-lock.json eval/pyproject.toml eval/uv.lock)"`
- **After every plan wave:** all record-line checks of the wave, `git diff --quiet <registered commit> -- 10-GATES.md configs/`, validation of the configuration files
- **Before the scorecard verdict is recorded (plan 10-23):** registration re-check, hashes of both frozen sets, ledger validation, every report equal to the manifest of plan 10-21, both `ship_check` result files present with `gate_population: real`
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

The planner fills one row per task from the kinds below; every task has an automated command.

| Kind of task | Requirement | Threat | Automated check | Status |
|--------------|-------------|--------|-----------------|--------|
| Record line written | all | — | fixed line or `Gn-m: (PASS\|FAIL)` present in the record file | ⬜ pending |
| Rules registered before the run | DOM-04 | rules changed after results | gates file and `configs/` unchanged since the commit named in the record | ⬜ pending |
| Configuration files valid and hashed | DOM-02 | wrong reference | each file validates against its contract; hash equals the recorded one | ⬜ pending |
| Private data not tracked | DOM-07 | text committed | `git ls-files` on private paths is empty | ⬜ pending |
| No product edit | DOM-07 | domain string in code | product paths clean | ⬜ pending |
| No package change (revision 1) | all | T-10-SC-NN: a package added or a lock file changed | the product-path check of each plan's final verify lists `package.json`, `package-lock.json`, `eval/pyproject.toml`, `eval/uv.lock` | ⬜ pending |
| Operations logged (revision 1) | D-02 | a call to the legal project that leaves no trace, or a call to an off-limits project | the plan's operations file is not empty and names no off-limits reference | ⬜ pending |
| Frozen sets | DOM-06 | set changed after a read | SHA-256 equals the recorded hash | ⬜ pending |
| Kept count (D-50, D-55) | DOM-01 | items silently dropped | count scored equals count written; non-zero exit on a difference | ⬜ pending |
| Arm ran its configuration (live) | DOM-11 | arm silently ran the default | trace switches and prompt hash equal the registered file | ⬜ pending |
| TRAIN-only pairs | DOM-13 | leakage into training | record line `pairs outside TRAIN: 0` from the script's assertion | ⬜ pending |
| Verdict and ledger | DOM-01, DOM-04 | unregistered test read | `ship_check` result files; every ledger line validates | ⬜ pending |
| Spend | DOM-14 | overspend | one spend line per capped activity, within its cap | ⬜ pending |
| Registers | DOM-08, DOM-10 | unlicensed resource | every resource and vendor used by an arm has a dated row | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

### Filled by the planner (v2, 2026-11-28; revision 1 the same day): one row per plan, every task has an automated command with a stated failure signal

Besides the threats listed, every plan has its own supply-chain row `T-10-SC-NN` (NN the plan number), tied to the package-file part of its final verify. Threat ids are unique in the phase.

Each task's `<automated>` line greps a fixed record line that its action names, so it fails at HEAD (the record does not exist yet). "T1 to T3" are the plan's tasks in order; the marker shown is the one the last task checks.

| Plan | Tasks | Requirements | Threats | Kinds of check used | Closing marker |
|------|-------|--------------|---------|---------------------|----------------|
| 10-01 | T1 to T3 | SITE-01, DOM-14 | T-10-01 to T-10-04 | record line; owner decision lines | `vercel verified` |
| 10-02 | T1 to T4 | SITE-04, SITE-05, DOM-13 | T-10-05 to T-10-10, T-10-40 | record line; private data not tracked; manifest and overlap-file assertions (G5-7) | `corpus recorded` |
| 10-03 | T1 to T3 | SITE-06 | T-10-11 to T-10-15 | rules registered before the run; spend | `exp1 recorded` |
| 10-04 | T1 to T4 | SITE-02, SITE-03, ENV-08 | T-10-16 to T-10-21, T-10-41, T-10-42 | record line; no product edit; off-limits references absent | `site smoke passed` |
| 10-05 | T1 to T3 | SITE-07 | T-10-22 to T-10-27 | record line; spend; private data not tracked | `baseline ingest recorded` |
| 10-06 | T1 to T3 | SITE-08 | T-10-28 to T-10-33, T-10-43, T-10-109 | frozen sets (three hashes); kept count (G3-7); operations logged | `golden v1 frozen` |
| 10-07 | T1 to T4 | SITE-09, SITE-10 | T-10-34 to T-10-39 | rules registered before the run; kept count; spend; operations logged (`10-07 export`, `10-07 upload`) | `owner checkpoint recorded` |
| 10-08 | T1 to T3 | DOM-08, DOM-10, SITE-14 | T-10-44 to T-10-47 | registers (row counts); rules registered before the run; identifier-list shape | `registers recorded` |
| 10-09 | T1 to T2 | SITE-13, DOM-13 | T-10-48 to T-10-51 | TRAIN-only lines; build-file shape; private data not tracked; operations logged | `build recorded` |
| 10-10 | T1 to T3 | SITE-09, DOM-07 | T-10-52 to T-10-55 | tenant-file shape; no product edit | `tenant files recorded` |
| 10-11 | T1 to T3 | SITE-14, DOM-11, DOM-14 | T-10-56 to T-10-59, T-10-107 | rules registered before the run; spend; public-test line; operations logged | `public probes recorded` |
| 10-12 | T1 to T3 | SITE-09, DOM-02, DOM-14 | T-10-60 to T-10-63 | registration hash; arm ran its configuration; kept count; spend | `site ladder recorded` |
| 10-13 | T1 to T3 | DOM-06, DOM-12 | T-10-64 to T-10-67 | frozen sets; composition rules; no-read line | `real set frozen` |
| 10-14 | T1 to T3 | SITE-09, DOM-11 | T-10-68 to T-10-71 | arm files tracked and shaped; arm ran its configuration; spend | `site L index recorded` |
| 10-15 | T1 to T3 | SITE-15, DOM-13, DOM-14 | T-10-72 to T-10-75 | TRAIN-only pairs (A1 to A8 at zero); spend per step; repository config unedited | `fine-tune data recorded` |
| 10-16 | T1 to T3 | SITE-16 | T-10-76 to T-10-79 | prompt hash; placeholder count; identity checks; spend | `prompt arm recorded` |
| 10-17 | T1 to T3 | SITE-13, SITE-09, DOM-11 | T-10-80 to T-10-83 | arm files tracked and shaped; layer version on trace; spend | `terminology arms recorded` |
| 10-18 | T1 to T3 | SITE-15, DOM-11, DOM-14 | T-10-84 to T-10-87, T-10-108 | spend; TEST loaders at zero (A9); no-activation lines; operations logged | `fine-tune recorded` |
| 10-19 | T1 to T3 | SITE-09, DOM-07, DOM-11 | T-10-88 to T-10-91 | arm files tracked and shaped; reference index unchanged; spend | `site structure recorded` |
| 10-20 | T1 to T3 | SITE-11, DOM-02, DOM-08, DOM-10 | T-10-92 to T-10-95 | configuration files valid and hashed; registers closed; rules registered before the run; the owner told about embeddings (record line) | `configuration recorded` |
| 10-21 | T1 to T3 | DOM-01, DOM-04, DOM-12, SITE-14 | T-10-96, T-10-98, T-10-99, T-10-105 | registration re-check; frozen sets; ledger (whole ledger re-read with the tool's reader); arm ran its configuration; spend; environment restored; reports manifest hash | `scorecard runs recorded` |
| 10-22 | T1 to T2 | SITE-13 | T-10-100 to T-10-102 | reviewer reading (G6-8); dry-run lines at zero; private data not tracked; operations logged | `terminology build recorded` |
| 10-23 | T1 to T2 | DOM-01, DOM-03, DOM-04, DOM-05, DOM-09, DOM-12, SITE-11, SITE-12 | T-10-97, T-10-103, T-10-104, T-10-106 | reports equal the manifest; verdict (`ship_check` result files on population `real`); ledger unchanged; decision consistent with the verdict | `scorecard recorded` |

---

## Wave 0 Requirements

- [x] `configs/` in the phase directory, written by the planner on 2026-11-28 and validated against the repository's contracts: Reference A (`l0-default.json`, equal to the incumbent plus strict mode), the gate-population file, the registered DEV plan file (`dev-arms-plan.json`, canonical hash in `10-GATES.md` rule V-6), the ladder arm files and the arm comparison spec. Reference B is a template until the owner supplies its values; plan 10-20 writes and registers `l1-production.json` and `scorecard-plan.json`.
- [ ] `10-GATES.md` v2 groups registered and pushed before any governed run (written by the planner; the orchestrator commits and pushes)
- [ ] A scratch helper kept with the corpus scripts (not in the repository) for salted ids, the kept-count check, the trace configuration check and ledger-line validation

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Projects, environment values, redeploys, caps, vendor decisions | SITE-01, DOM-08, DOM-14 | only the owner may do them | OWNER-STEPS Part 1 and Part 3; the owner's reply is recorded |
| Golden v1 review, the real set, the abbreviation table, the dictionary sample, the prompt and notice | DOM-06, SITE-13, SITE-16 | needs a lawyer | the reviewer's own input through the review path; counts and hashes recorded |
| Reading a `no_gain` verdict and deciding what ships | DOM-05 | owner decision | the scorecard record carries the owner's decision |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
