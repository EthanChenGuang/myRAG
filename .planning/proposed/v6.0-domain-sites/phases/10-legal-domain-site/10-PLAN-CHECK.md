# Phase 10 (Legal Domain Site) — Plan Check

**Result:** VERIFICATION PASSED after revision 2 (iteration 3 of 3), 2026-11-28. Checker: `gsd-plan-checker` on opus, independent of the planning session, read-only. Iteration 1 checked `c86a98d2` (plans then numbered 09-xx), iteration 2 checked `632ea909`, iteration 3 checked `a74f8e4a`.

## Iteration 1 (ISSUES FOUND: 3 blockers, 6 warnings, 4 info)

| # | Severity | Plan(s) | Finding | Fix applied |
|---|----------|---------|---------|-------------|
| 1 | blocker | 02, 01 | The corpus plan used the owner's answers to decisions 3, 4 and 6 but did not depend on the plan that records them | 10-02 depends on 10-01 and stops unless the record has the three decision lines; 10-03 reads decision 8; waves re-laid |
| 2 | blocker | 07, GATES | A failure cause was decided by a private pattern file that no plan creates | G4-7 is an ordered first-match rule list using the golden tag `norm_reference` and a quote-in-single-chunk flag computed in 10-07 task 1 |
| 3 | blocker | GATES G3-3, GOLDEN-SET, SITE-08 | The design's counts could not meet "at least 30 per type in each half" | 600 items (480 answerable, 120 no-answer in four kinds of 30); floors 30 per answerable type and 15 per refusal kind per half; review at least 150; drafting cap $15; every document aligned |
| 4 | warning | 05 | A manifest refuses a repeated `source_key`; version creation on a second batch was assumed | One manifest per version rank; a one-file probe before rank 2 checks that a new version of the same lineage is created; versions-per-lineage check |
| 5 | warning | 02 | Verify read manifest columns the action named only in prose | Exact CSV header fixed in the action and used by the verify |
| 6 | warning | 01, 04–07 | `git diff --quiet HEAD` misses untracked files | `git status --porcelain` on the product paths in every plan |
| 7 | warning | 02 | The manifest with the split column would be on a shared branch | `manifest-public.csv` without `split` goes to the ops branch; the full manifest stays private; the cross-branch write is declared |
| 8 | warning | 05, 03 | 10-05 uploaded exp1 files without depending on 10-03 | Upload moved to 10-07 |
| 9 | warning | SITE-02 | Requirement named "two RLS helpers"; the repository allows more | Requirement refers to the grant tests' allow-list |
| 10–13 | info | REQUIREMENTS, GATES, 02, 03 | SITE-09 traceability; "stored text" in G3-2; licence column; answerable count in the exp1 record | All applied |

## Iteration 2 (ISSUES FOUND: 0 blockers, 2 warnings, 3 info)

All iteration-1 items confirmed fixed; renumbering to 10-xx left nothing stale; lifecycle framing and the cost arithmetic consistent.

| # | Severity | Plan(s) | Finding | Fix applied |
|---|----------|---------|---------|-------------|
| W1 | warning | 06, GATES | Counts equalled the floors, so one review rejection failed G3-3 | 15% surplus draft per type, kind and half; one follow-up review round; seeded trim at freeze that reads no result |
| W2 | warning | 06 | Four tasks | Machine checks merged into task 1; three tasks |
| I1 | info | 05 | Wave later than its dependencies need | 10-05 in wave 3; 10-07 in wave 4; 4 waves |
| I2 | info | 05 | The probe row would be submitted twice; byte-identical versions | Probe row left out of `rank-2.jsonl`; 10-02 drops identical consecutive versions |
| I3 | info | 03 | Question count check loose | The record carries `questions requested: 150`; fewer kept is the registered "underpowered" case |

## Iteration 3 (VERIFICATION PASSED: 0 blockers, 0 warnings, 0 info)

All five items fixed; no regression from the edits; the trim cannot tune results; G3-3 and G3-5 stay coherent with the surplus draft.

## Clean dimensions

- Requirement coverage: SITE-01 to SITE-08 and SITE-10 each have a task with an automated verify; SITE-09 is partial in wave 4; SITE-11 and SITE-12 are declared later waves.
- Waves and `depends_on` agree with the plan index; no same-wave file overlap; shared record files have a dependency path.
- Code grounding at `8433fdfb`: backfill flags, manifest schema and duplicate-key refusal, plain-text parser for Markdown, `--list-migrations`, the drafter's flags, the golden contract's fields, categories, provenance values and two-valued `split`, the `contract_legal@1` profile, the language declaration of `voyage-law-2`, every switch name, the quality-gate shares, storage buckets in the setup file, the git-ignore of the private path.
- Owner constraints: production and medical excluded by the target check; the owner creates projects; no corpus or golden text in git; Italian only; no product-code edit; Management API operations logged; gates registered before runs; spend caps enforced before each paid call.
- Every plan has a threat model whose high-severity threats are tied to a step or a verify.

## Not covered by this check

Phases 8 and 9 have roadmap entries and requirements only; they are planned and checked when `/gsd-plan-phase` runs for them.
