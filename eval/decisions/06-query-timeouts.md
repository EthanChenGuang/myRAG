# 06 query timeouts: dub1 measurement record (plan 06-52)

status: decided_by_owner

This record holds the measurement and the registered rule's proposal. It decides nothing. Plan 06-55 writes the decision file: by the rule when the proposal selects an option, by the owner otherwise. Here `fit` is false and `selected` is none, so the choice is the owner's.

## Registration

- Registration: `eval/decisions/06-query-timeouts-prereg.md`, registered by plan 06-51 in commit `6f6e0e64`. It reached `main` with e8a40cc13b66e4064014affe005ed07266945bd8, the last commit that touched the file.
- It was amended three times, each before any measurement:
  1. **Sample plan.** 214 calls per transform instead of 203, so the allowed 5% of failed calls can be used. The rule and its parameters are unchanged.
  2. **Stats tool sha256 after plan 06-57.** Commit `8999ce791e23163d1d9ba713c2c5fa84e0605f62`. Only the decompose and expand block of the stats tool changed.
  3. **Amendment after the review fixes of plan 06-57.** Commit `430a6032a84df7862b7391bda597fbb0b4611aa7`, authorised by the orchestrator session, not the owner. It records the corrected language rule and registers the stats tool as changed to follow it.
- The stats tool's sha256, as the last amendment names it: `7f5af7bf80e89a871c172f591c9be76935a3866f11f4c95e1e8559f3d715f5b9`. The rule tool's sha256: `8d959daa8b3c9b0f2e659626f290f8817861cf73098fe20e0f483085dacc6e3d`.
- The last amendment was on the remote (`origin/main`) before the build and before the measurement.
- The rule and the rule tool are unchanged since the registration commit. The stats tool and the sample plan are unchanged since their last amendment. `git diff --exit-code` from e8a40cc1 on the registration and both tools was empty, before the build and again before the calls.
- **Corrected language rule.** After the code review of plan 06-57 (WR-01, WR-02, IN-02), the orchestrator corrected the language rule. This is the orchestrator's decision, not an owner decision. It changed none of the 856 requests.
- **Source anchor** (amendment of 2026-12-14; orchestrator decision under standing authority, not an owner decision):
  - The probe-relevant set was compared, as 40 files by sha256, with anchor f39932c5b707543319afea757cf696e5bf7ad59c. Manifest sha256: `2f33afe5455a1c5a07fc71389dd91c0c0b370c8c491509384c618cf2fae802d4`. It replaces the comparison of all of `src` and `rag-sidecar`.
  - Request pin: combined sha256 `9c0dff4c0e7918eaf2078492ae43f5472949fabc22180291c6c64ddd9892bcc4`, equal to what the source at the registration renders.
  - Wire pin: all four request bodies equal.
- **Application name.** The app's default name is `Proof` since the registration. The probe set `NEXT_PUBLIC_APP_NAME` to `myRAG`, so the `X-Title` header of each call was the one the registration's source sent.
- **The one source file that changed between the last amendment and the measurement:** `src/lib/rag/lang/resolve-query-language.ts` (plan 06-58, owner decision A-20), sha256 `9e8f4b9574d6426e409b3573b4541175ec13dc894605e0edcfd53674fc6588c3`, as the line `06-58 resolver:` records. Neither the probe bundle nor the request builder uses it.

## Measurement

- Region: `dub1`, function region named by `x-vercel-id`. The probe ran in the throwaway Vercel project `myrag-dub1-probe`.
- Model: `openai/gpt-4.1-nano` through OpenRouter, `data_collection: deny`, temperature 0, no retries.
- Calls: 856 sent (214 per transform), cap 900, no stop. Outcomes before the warm-up drop: 855 ok, 1 timeout (condense), 0 error.
- Tokens over all calls: 253205 input, 23699 output.
- Bundle sha256: `2b4942b3469d038dbe898f5d999c5d188cf0dbae1a15ab50ef70a83938af0555`. Commit pushed to the throwaway repository: `446b63d281c5f3b96f61dfcd6afc249deb91cc10`.
- Statistics file: `eval/reports/phase-06-live/dub1-query-llm-latency.json` (sha256 `c76634a14ea4b51dc6b4f4c87aa6458e98c1df49330fa2106a061f35d874154b`).
- Proposal file: `eval/reports/phase-06-live/query-timeout-proposal.json` (sha256 `d249d0e8705c9e1dee2ee61954bcb351cee16b8fd136f34d2d83a98a889f0418`).

After dropping the first 3 calls of each transform (n = 211):

| Transform | ok | timeout | p50 ms (dub1) | p95 ms (dub1) | 06-46 container p50/p95 | Today's limit ms | Share within today's limit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| condense | 210 | 1 | 985 | 2016 | ~950 / 1750 | 600 | 0 |
| translate | 211 | 0 | 1100 | 1579 | ~900 / 1650 | 600 | 0 |
| decompose | 211 | 0 | 1004 | 1768 | ~1250 / 1990 | 800 | 0.156 |
| expand | 211 | 0 | 1111 | 1779 | ~1100 / 1370 (n ≤ 8) | 700 | 0 |

## Proposal (registered rule, `propose` only)

- Timeouts: condense 2250 ms, translate 1750 ms, decompose 1950 ms, expand 2000 ms.
- Group cap: 2000 ms.

| Option | Query budget ms | Group deadline cap ms | Pre-generation p95 ms | Completion condense / translate / decompose / expand | Condense then translate |
| --- | --- | --- | --- | --- | --- |
| keep_2000 | 1200 | 1050 | 2000 | 0.583 / 0.365 / 0.545 / 0.346 | 0 |
| one_step | 2400 | 2000 | 3200 | 0.976 / 0.981 / 0.957 / 0.962 | 0.584 |
| two_step | 4400 | 2000 | 5200 | 0.976 / 0.981 / 0.957 / 0.962 | 0.958 |

- `fit`: false. `selected`: none. The owner chooses in plan 06-55.
- The registered rule tool also requires `--calls`. The call record was passed with it; it stays untracked under `eval/out/`.

## Unchanged

Voice, HyDE at 900 ms, the default query model and every switch default. No timeout, budget, default or config file was changed by this plan.

## Owner

Owner choice: keep_2000 (2026-12-15, the owner reading of plan 06-59: "06-59 选 keep_2000", written by the owner in the dispatcher session at about 2026-12-15T12:10Z and relayed under the relay rule, ledger 8bfe75f0; `06-59-SUMMARY.md` line `06-59 owner reading: keep_2000`). It replaces the earlier choice one_step (2026-12-14, plan 06-55). The decision file was rewritten by `eval/harness/query-timeout-rule.mts decide --option keep_2000 --selected-by owner` from the same proposal.
Owner signature: keep_2000, signed by the owner (2026-12-17, typed by the owner in the executing session of branch `fix/latency-budgets-pins`: "我本人签署 eval/decisions/06-query-timeouts.md：keep_2000。")
