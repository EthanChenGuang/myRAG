---
phase: 06-query-layer-llamaindex-langchain
plan: 55
status: complete
---

# 06-55 SUMMARY

## Task 1: probe closed

- Pre-check on 2026-12-14, before the owner's confirmation: the recorded probe host still answers POST on the probe path with HTTP 401 and the header `x-dub1-probe`, so the Vercel project myrag-dub1-probe is not yet deleted. `git ls-remote` on the throwaway repository's address fails from this session (no credentials for it), which proves nothing about its deletion.
- Waiting for the owner to delete the Vercel project myrag-dub1-probe, the repository myrag-dub1-probe and the OpenRouter key dub1-probe, and to type `DONE 06-55 PROBE DELETED` in the executing session.
- After the owner typed `DONE 06-55 PROBE DELETED` in this session: re-checks at about 14:35Z and 14:45Z still got 401 with `x-dub1-probe` (edge cache draining after the project deletion); the re-check at 14:56Z got 404 `DEPLOYMENT_NOT_FOUND` without the header. `git ls-remote` on the repository's address fails (rc 128). The key's deletion rests on the owner's confirmation.

06-55 probe closed: probe_answers=no; url_status=404; repo_reachable=no; key=owner_confirmed

## Task 2: owner choice

- The proposal's `selected` is null and the record's status is `awaiting_decision`; the owner was shown the proposal's table and the four options.
- The owner asked several questions in this session (which site, the waits, what the two steps are, the case of a monolingual Italian site). Answering the last one, the executor corrected an earlier statement: under `one_step` a follow-up's whole group (translate, decompose, expand) gets only what condense left, not translate alone; the table's pair share covers condense then translate only.
- Deviation, recorded as it happened: the plan says the executor does not recommend. The owner asked for a recommendation and, in this session, waived that rule for this choice. The registration was not edited (Task 3 checks it unchanged). The executor recommended `one_step`; the owner then typed `one_step` in this session. The decision file says `selected_by: owner` because the owner's own typed answer selected it.

06-55 owner choice: one_step

## Task 3: decision

- Pre-checks passed before `decide`: registration and both tools unchanged since edbe7adb, both tool sha256 values in the registration, edbe7adb an ancestor of the statistics commit fcccf01e, proposal and statistics last touched by fcccf01e (sha256 d249d0e8... and c76634a1..., as the record names them), `eval/config/query-params.json` and `eval/baselines` unchanged, source-anchor manifest sha256 2f33afe5... with `sha256sum -c --strict` passing, anchor f39932c5 an ancestor of HEAD, no diff under `src`, `rag-sidecar` or `eval/config` from the merge base with `origin/main`, resolver sha256 equal to the `06-58 resolver:` line.
- `npx tsx eval/harness/query-timeout-rule.mts decide --proposal eval/reports/phase-06-live/query-timeout-proposal.json --option one_step --selected-by owner --out eval/reports/phase-06-live/query-timeout-decision.json`: exit 0. Apply: timeouts condense 2250, translate 1750, decompose 1950, expand 2000 ms; group cap 2000 ms; query budget 2400 ms for chat and embed; pre-generation p95 3200 ms; HyDE 900 ms; language-share cap 600 ms; no voice key.
- Record: only the status line (`decided_by_owner`) and the "Owner choice: " line (`one_step (2026-12-14)`) changed; the owner's signature line is left for the owner.
- Environment note: `node_modules` was absent; `npm ci --ignore-scripts` installed the locked packages (git-ignored, nothing tracked changed) so the tool could run under `tsx`. No package was added. $0 spent, no paid call, no Vercel or Supabase tool, no key read.

06-55 decision: decided_by_owner
