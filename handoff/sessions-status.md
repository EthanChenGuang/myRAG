# Sessions status (orchestrator session_01Jf64a4whAqBZZohmEdvkMm, new account) — 2026-11-29 23:31Z

| Session | Work | Branch | State |
|---|---|---|---|
| session_01Jf64a3rEEkZotLkkLzTae8 | /gsd-plan-phase Medical 8.1 (iter-5 fixes, D-38 FT rule, iter 6) | plan/v6-domain-tuning | running |
| session_01Jf64a41kiQ92ygV2Hh5goX | /gsd-debug documents list pagination (max_rows 1000) | debug/documents-list-pagination (from f42acf94) | running |
| session_01Jf64a5BnF6pxwFxCtAL9Uo | /gsd-plan-phase clickable sources (open file at page) | plan/source-links | running |
| (archived) | /gsd-plan-phase Legal 10 v2 | plan/legal-phase10-v2 1dba22ea | PASSED; owner approval list pending |
| (archived) | /gsd-debug documents chunk count (mig 1017) | debug/documents-chunk-count f42acf94 | done -> train 57 |
| (archived) | /gsd-quick google select_account | quick/google-select-account ae84a88f | done -> train 57 |

Open PRs: #166 (04.4 idf owner signature, docs only).
Next: train 57 = chunk-count + pagination + google; merge on green; apply 1017 (and 1018 if used) to medical then PROD; deploy medical then PROD with the interim gate.
Sites: PROD dpl_GxXMEfLyvY5rgVgUibzqVxCky7Go (ed1a6d7d), rollback dpl_5pjB46B4. Medical dpl_CBJifpHjEjSBrXm9EtdgAKkxubue (ed1a6d7d), rollback dpl_8TYpA42P. 1017 applied on both.
