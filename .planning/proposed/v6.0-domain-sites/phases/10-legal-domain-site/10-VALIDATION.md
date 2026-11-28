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

- **After every task commit:** the task's `<automated>` line, `test -z "$(git ls-files eval/golden/private)"` and `test -z "$(git status --porcelain -- src scripts supabase config eval/src eval/config rag-sidecar tests)"`
- **After every plan wave:** all record-line checks of the wave, `git diff --quiet <registered commit> -- 10-GATES.md configs/`, validation of the configuration files
- **Before the scorecard verdict is recorded:** registration re-check, hashes of both frozen sets, ledger validation, both `ship_check` result files present with `gate_population: real`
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
| Frozen sets | DOM-06 | set changed after a read | SHA-256 equals the recorded hash | ⬜ pending |
| Kept count (D-50, D-55) | DOM-01 | items silently dropped | count scored equals count written; non-zero exit on a difference | ⬜ pending |
| Arm ran its configuration (live) | DOM-11 | arm silently ran the default | trace switches and prompt hash equal the registered file | ⬜ pending |
| TRAIN-only pairs | DOM-13 | leakage into training | record line `pairs outside TRAIN: 0` from the script's assertion | ⬜ pending |
| Verdict and ledger | DOM-01, DOM-04 | unregistered test read | `ship_check` result files; every ledger line validates | ⬜ pending |
| Spend | DOM-14 | overspend | one spend line per capped activity, within its cap | ⬜ pending |
| Registers | DOM-08, DOM-10 | unlicensed resource | every resource and vendor used by an arm has a dated row | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `configs/` in the phase directory: Reference A, Reference B, the gate-population file, the registered plan file
- [ ] `10-GATES.md` v2 groups registered and pushed before any governed run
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
