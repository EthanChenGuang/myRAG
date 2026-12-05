# Quick 261205-mad: machine adjudication script (plan 08.1-27 task 3, plan 08.1-28 queue)

Spec: `plan/08.1-machine-review` @ b83aa743, `08.1-GATES.md` paragraphs 53 part B and 54, `08.1-27-PLAN.md` task 3, `08.1-28-PLAN.md`.

## Delivered
- `eval-medical/phase-08.1/scripts/machine_adjudicate.py` (commit 96eb467d), sha256 `9a80ebb98d4efd725d3c2875052281ef778591219035a137fa3589d62392d5a4`; instruction sha256 `39ea25b4201dce72664073f432c547b93e5bdcaa6e4a59a2daaac3959425bd41`; schema sha256 `73d029cd236ee7cdd907a10bba8e44f85ce7fd12329089debf9fc2a5d3aa610a`.
- `eval-medical/phase-08.1/scripts/test_machine_adjudicate.py`: 26 offline tests (23 functions, one parametrized over 3 key variables).

## Behaviour
- Sends only queue entries without an audit kind (the mixed items; for 08.1-28 also the incomplete ones); `--expect-mixed 28` refuses another count. Audit items are never sent.
- Owner decision files of the same `queue_sha256` (a local directory the session downloads from `medical/phase-08.1/review/decisions/`) count first; an owner `skip` does not; files of another queue are not read; two owner files that disagree are refused.
- `claude-fable-5-2`, Message Batches, effort `medium`, `max_tokens` 800, structured output (closed choice accept|drop|fix + judge/index, no free text), no temperature or fallback. One second pass at `max_tokens` 2000 only for technical failures (truncated, errored, schema-invalid, model mismatch, a fix that names no offered correction); refusals are not resent; a choice is never resent; no choice reads `skip`.
- Merged `OwnerDecisionFile`: one decision per queue entry in queue order, no `decided_at`; validated by the tool's `import_decisions`; `decide` imports it unchanged (tested through `pipeline.run_decide`, the fix round and `run_assemble`, undecided=0).
- Prints the lines `XREV-A step 7 estimate:` (basis 1.3 x 0.0340 per item: 28 items = $1.24), `XREV-A step 7 actual:` (provider usage at the batch price, rounded up), `adjudication: machine (...)` or `adjudication: owner only`, `decisions by source: owner= machine= skip=`.
- Pin: `PINNED_GATES_COMMIT = 79851af78c74b6dc9a55efba4f97c3f3023fae93` (paragraph 54; no plan names another). Updatable constant; the script refuses unless the record's last `gates commit:` line is exactly that full hash.
- Limit: `--limit` at most 5.00; each pass refused (exit 3) before submission when its reservation plus the settled cost is above the limit. Reservation per request = max(basis $0.0442, its own ceiling at the batch price). Unknown price in the config is refused.
- Key: live client only through `rag_eval.golden_review.anthropic_client.build_client` (`MYRAG_EVAL_ANTHROPIC_KEY`); ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN, FT_ANTHROPIC_API_KEY refused in every mode (presence only). Nothing prints or stores a key or item text (out dir holds ids, choices, usage).
- `--dry-run`: no client, nothing written. `--fake FILE`: table-driven fake batches, no network.

## Deviations
- The upload of the merged file to the bucket is left to the session's existing R0-11 upload step (the script writes no bucket or DB object).

## Gates run
- `uv run --frozen python -I -m pytest -q -p no:cacheprovider eval-medical/phase-08.1/scripts/test_machine_adjudicate.py` from `eval/`: 26 passed.
- `ruff check --line-length 130` on both files: clean.
- No paid call, no real API call, no DB, no product path changed.
