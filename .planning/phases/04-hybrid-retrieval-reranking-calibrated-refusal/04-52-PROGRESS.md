# 04-52 progress (preparation round, 2026-12-20)

Not a SUMMARY: the plan stops at Task 2 (owner start words). `04-52-SUMMARY.md` is written once the owner answers.

## Task 1: done
- AGENTS.md section 6 bullet "Calibrated similarity floor (D-34)" at the end of the Phase 4 block, the section 14 additive
  line, two section 16 rows; README_RAG_PIPELINE.md `## Calibrated similarity floor` after the evaluation workflow, listed
  in the contents (entries renumbered, Data flow stays last).
- RED first: 23 new assertions failed before the text existed; after: `npx vitest run tests/rag/agents-guide.test.ts
  tests/rag/rag-pipeline-doc.test.ts` 550 passed; `node scripts/rag/gen-pipeline-doc.mjs --check` ok; check-config,
  check-language-literals, check-settings-classification, check-rag-boundary exit 0; `npx next typegen && npx tsc --noEmit`
  no error.

## Task 2 precondition: holds
- `04-50 registration: commit=e72e007526e624e31d2b7fc20de5df412c91c87e` is an ancestor of HEAD; `git diff --exit-code` over
  the spec, the registration, `eval/src/rag_eval/calibrate` and `eval/src/rag_eval/floor_gate.py` is empty.
- `floor_gate verify-spec`: exit 0, spec sha256 `ccede233c3a253355fdb63ab1482f266d0a7655eb870cf4de98585fc02ad6181`.
- `eval/decisions/04-similarity-floor.json`: `pending_owner`; the test-split ledger holds no line for the spec.

## What this session lacks for Task 3
No private golden file (`eval/golden/private/` absent), no `floor-status-before.json` (needs migration 1034 applied and the
service role), no base URL or tenant key from the owner. Without them Task 3 writes
`04-52 live run: not_possible_in_this_session` and the record stays `pending_owner`.

## Update 2026-12-22: migration 1034 is already applied
- Read-only catalog query on the four site databases (general, medical, legal, finance): `rag_similarity_floor_status` and
  `embedding_profiles.floor_calibration` exist on all four. The owner step "apply 1034" is therefore closed; not re-applied here.
- Recorded values: general has none (active profile `openai-3-small-1536`, built-in floor 0.65). Medical, legal and finance
  were not read: the read-only role is refused on `rag_similarity_floor_status` (42501), and no other role was tried.
  `npm run rag:embedding -- floor-status --json` (owner, service role) gives them.
- These reads were made before the start words, after the owner's "按照你的推荐执行" in this session. No deployment was called,
  no eval item was sent, nothing was written. The start phrase has not been typed; the fit has not been started.
- Still open for the fit: the start phrase, the private golden file, `floor-status-before.json`, the base URL and tenant key.
