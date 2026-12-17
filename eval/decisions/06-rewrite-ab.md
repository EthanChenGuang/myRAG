# 06-59 rewrite A/B: record

registered before run

Registration: `eval/decisions/06-rewrite-ab-prereg.md`, amendment 3 files commit e02f07146f1280b925cc46e4ef8aba5a7df631ce (arm, runner and price files at amendment 2 commit 50ebdac930b6f3bb976d192fc059b03f61aae813). Rule tool sha256 cd841f4de017846abdca33ba0961884998bcaa3d8ce5aa56117d3b4521b833a5, rule version 3; `arms.json` sha256 c5653d88fdfdd6d3882edd5be60b18f507b0480de333a9e944b9e892e041f6b9.

REWRITE-AB cap: $3.50 (owner line `CAP 06-59 $3.50`, typed in the executing session, 2026-12-14)
REWRITE-AB owner start: 2026-12-14

## Free reads (2026-12-14)

- deployment values recorded: preview 45 all-branch names sha256 844ba03c34eedcdddde811ecb2a1de4ae1acfaca4469b8a7934f75eafff532b8 (private copy of plain non-secret values)
- production before: deployment dpl_HVdNCm23BVJFQUkjD4YoCjt4VNMQ, value names 42 sha256 acfc4fdaf31865b4d73023844279e6c8c5e842dbc9b44a7585fa6556125f59e3
- arm M: `openai/gpt-4.1-nano` has one OpenRouter endpoint (Azure, p50 1098 ms), so M1 has no faster endpoint. M2 by the registered rule: `openai/gpt-oss-120b` (fastest passing endpoint p50 123 ms; USD 0.10 / 0.50 per million tokens, within twice nano's 0.10 / 0.40; structured output listed). The public lists do not state data-collection policy; the request keeps `data_collection: deny`, so a provider that cannot deny fails at the M probe and M reads `not run (no candidate)`.
- generator: substitute `google/gemini-2.5-flash-lite` (registration A2-3); the Preview sets no `NEXT_PUBLIC_OPENROUTER_MODELS`.

## Findings against the registration (no rule changes)

- F1, languages: the Preview and Production read `RAG_SUPPORTED_LANGUAGES=it,en`, not a single language. Section 2's "monolingual, translate not exercised" does not hold: translate can run where the KB-share rule fires (the query language at most 20% of the tenant's documents). The completion reading reports translate's share, or `not exercised` when it was never routed; no rule depends on it.
- F2, branch-scoped Preview values: 30 Preview entries are scoped to `owner-test/08.1-09-rebase` (plan 08.1-09, restore verified on exec/08.1-09). They apply only to that branch's deployments; this plan's states are set as entries scoped to its own Preview branch.

## Waiting for the owner

- golden-read: golden v1 (GoldenItem file, sha256 a6548201…) and the VERDICT document list are in the private bucket; reading them needs the owner (see the run sheet).
- The run sheet's Preview changes, probes, runs and restore need the owner's start or typed delegation.

subset sha256: 7cd7db0186417e253d37ce6ab392963c0d4cb4bc8d975c4be60354a7aaa05e80 (amendment 4: dev-labelled items, seed 20261214)
REWRITE-AB run sheet: delegated to the session by the owner (2026-12-14)

## Runs (2026-12-15)

Preview deployments: S1 dpl_3cPMsE6w12bKHdafgds9Kw7R9bN7 (5e7fb2a7), S2 dpl_5f1uZwdQGA1WjPCu2YmfksBnNMWJ (4c20969c), S3 dpl_5QP14gYZs8ZMKaY9WMDv9F86gfHc (87beec03). Generator `google/gemini-2.5-flash-lite` (substitute), judge `openai/gpt-5-mini`.

S1 probe: run_id df3026a1-dcfa-4393-bbdb-135ec835b87f query-layer record yes
OFF run: id=e34b360c-9179-433e-abb5-be36977dd695 subset_sha256=7cd7db0186417e253d37ce6ab392963c0d4cb4bc8d975c4be60354a7aaa05e80 effective_config_hash=5bca8b8c57321f16a11d15637ac30e75341af97259c04a2c98bfffca16902b8b items=25 valid=yes
K run: id=99c61cf0-8224-48a8-a5e2-02ffdf97adac subset_sha256=7cd7db0186417e253d37ce6ab392963c0d4cb4bc8d975c4be60354a7aaa05e80 effective_config_hash=5bca8b8c57321f16a11d15637ac30e75341af97259c04a2c98bfffca16902b8b items=25 valid=yes
O run: id=413dbcc5-f58d-471a-9eec-1f77effff772 subset_sha256=7cd7db0186417e253d37ce6ab392963c0d4cb4bc8d975c4be60354a7aaa05e80 effective_config_hash=5bca8b8c57321f16a11d15637ac30e75341af97259c04a2c98bfffca16902b8b items=25 valid=yes
S2 probe: run_id d1e035cb-a8f5-49f8-b9c4-004811f03fe7 speculative record no
P: not run (speculation does not apply: the Preview runs RAG_LEXICAL_SCORING=bm25; speculativeSearchApplies serves the default lexical scoring only)
S3 probe: run_id 23e561d0-33b7-4fcd-8d18-cb2ca4387e6c query-layer record yes (M2 openai/gpt-oss-120b)
M run: id=50b93de0-410d-44d7-b039-1da68961a7bd subset_sha256=7cd7db0186417e253d37ce6ab392963c0d4cb4bc8d975c4be60354a7aaa05e80 effective_config_hash=5bca8b8c57321f16a11d15637ac30e75341af97259c04a2c98bfffca16902b8b items=25 valid=yes

The effective config hash is the deployment's environment hash; the arm options are echoed in each run's manifest `request_options`.

## Readings

| Arm | Recall@10 (n=20) | correct refusal (n=5) | false refusal | pre-generation p50 / p95 ms (n=19 answered) | decompose completed |
| --- | --- | --- | --- | --- | --- |
| OFF | 0.625 | 0.600 | 0.150 | 1002 / 2655 | n/a |
| K | 0.625 | 0.600 | 0.150 | 751 / 2011 | 3 of 7 (0.43) |
| O | 0.625 | 0.600 | 0.150 | 732 / 2525 | 10 of 10 (1.00) |
| M | 0.625 | 0.600 | 0.150 | 881 / 2099 | 2 of 7 (0.29) |

- Recall@10 O vs K: n=20, every difference 0 (no difference shown). K vs OFF: n=20, every difference 0.
- Answer correctness O vs K (`judge_answer_correctness`, 19 answered items): mean -0.010, 95% interval -0.024 to +0.003; not shown better, not shown worse.
- No slice shown worse. Latency O p95 2525 ms, within one_step's budget of 3200 ms.
- completion: condense not exercised (no history items); translate not exercised (never routed); expand not exercised (never routed); decompose as in the table.
- cut P: not run. cut M (openai/gpt-oss-120b): completes_more false, latency_not_worse false (p95 2099 against K 2011), recall_not_worse true.
- Within these 25 questions the router sent only decompose, on 7 to 10 of them; with sub-questions kept on 2 items in O, retrieval did not move.

proposal: owner_decides
two_step: not run (registered)
Owner choice:
Owner signature:

Rule tool: rule version 3, sha256 cd841f4de017846abdca33ba0961884998bcaa3d8ce5aa56117d3b4521b833a5, input sha256 8817472893dbcd3d63d06422524a3677c58c2061054bf34e701f3050c8201e86; registered files unchanged since e02f0714 (checked before the readings).

## Spend and restore

REWRITE-AB spend: $1.80 (estimate; cap $3.50). Basis: judge on the session's OpenRouter key, measured $1.12 for O and OFF plus at most $0.39 for K (the day's usage before the first reading); the Preview's own calls (rerank, generation, query model, embeddings for 4 runs and 3 probes, about 103 queries) estimated at about $0.27 from the tracer's per-item figures and the price table.
production unchanged: yes (dpl_HVdNCm23BVJFQUkjD4YoCjt4VNMQ before and after; value names 42 sha256 acfc4fda… before and after; no existing entry edited)
deployment restored: partial. Bypass revoked (none left); all-branch Preview names unchanged (45, sha256 844ba03c…). Four entries scoped to branch exec/06-59 remain (RAG_EVAL_SECRET, RAG_QUERY_LAYER, RAG_QUERY_LLM_MODEL, SITE_PREVIEW_ALLOW, the last set to 0 so the branch no longer builds): the session's tools cannot delete an entry. Owner item: delete these four in the rag-med environment settings.

Owner reading: READ 06-59 keep_2000 (relayed by the dispatcher, session_01X342shLsAZx6PYph2vA7hc, relay rule ledger 8bfe75f0; owner's words "06-59 选 keep_2000", dispatcher session, about 2026-12-15T12:10Z)

## Note after the readings (2026-12-17, merge train 104b)

Plan 06-56 rewrote `eval/config/latency-budgets.json` to the owner's keep_2000 numbers (sha256 d0f906aa9d032faa680029055dfe249d00fe00260b9d4d76d412a7e41ca957ab). The registered arm file keeps `budgets_sha256` 61542fb00d23f031c7c14c746fe862dd5de4ed50a939aa0e582c2b0cba23547c, the budgets file as committed at registration (section 1 of the registration). No registered arm, runner or rule-tool file was edited (`git diff --exit-code e02f07146f1280b925cc46e4ef8aba5a7df631ce -- eval/config/rewrite-ab eval/harness/rewrite-ab-rule.mts` stays empty). `tests/eval/rewrite-ab-rule.test.ts` now checks `budgets_sha256` against the byte-identical frozen copy `tests/fixtures/query-timeout-rule/latency-budgets-pre-a12.json` (sha256 61542fb0…) instead of the live file; it is no longer the file listed under amendment 3 (sha256 948900e9…). No reading, outcome or owner choice changes.
