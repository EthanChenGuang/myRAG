# 06-52 source anchor, request pin, wire pin and builder corrections (amendment of 2026-12-14)

Status: registered on 2026-12-14, before any run of plan 06-52. Section 1 says what "before any run" rests on.

Who decided: the orchestrator session, under the owner's standing authority for technical decisions. It is not an owner decision. The owner reads it in the text of plan 06-52 Task 4 before the paid start words, and an objection there is a decline.

Scope: this file is the record behind the amended checks of plans 06-52 and 06-55. It changes no metric, threshold, cap or cost estimate. The rule, its parameters, the two registered tools, the sample plan (214 calls per transform, 856 in all), the 900-call cap, the 1 USD key limit, the estimate, the stop rule and both owner start phrases are as they were. `eval/decisions/06-query-timeouts-prereg.md` is not edited, so the commit that last touched it is still e8a40cc1.

Names used below:
- the registration commit: e8a40cc13b66e4064014affe005ed07266945bd8 (2026-12-04), the last commit that touched the registration;
- the anchor: f39932c5b707543319afea757cf696e5bf7ad59c, the tip of `main` on 2026-12-14;
- the manifest: `06-52-source-anchor.sha256` in this directory.

## 1. Why, and what "before any run" rests on

Plan 06-52 required, in its Task 1 precondition and in its Task 5 check, that `src` (without the resolver file of plan 06-58) and `rag-sidecar` have no difference from the registration commit. The check was written for a quiet branch. Between the registration commit and the anchor, 1,541 commits reached `main` with the merges of Phases 8, 9 and 12: 268 files under `src` and 119 under `rag-sidecar` changed, and `eval/config/latency-budgets.json` gained six stage entries. The check cannot pass on `main` any more, and the executor of plan 06-52 stopped at the Task 1 precondition, before anything was built.

The check had one purpose (threat T-06-164): no source change between the registration and the measurement may change what is measured. What is measured is two things: the 856 requests, and the client code that sends them from `dub1`. Instead of comparing every source file, the amendment pins the request list, tests what the client code puts on the wire (both in section 6) and compares the files they are made from with a named commit (section 2).

On 2026-12-14, when this file was written:
- none of `06-52-SUMMARY.md`, `eval/reports/phase-06-live/dub1-query-llm-latency.json`, `eval/reports/phase-06-live/query-timeout-proposal.json` and `eval/decisions/06-query-timeouts.md` exists at the anchor;
- no branch of the product remote has `06-52` in its name, and it holds no `probe` and no `measure/*` branch;
- the executor reported that it stopped at the Task 1 precondition, so no probe file was built or pushed and neither start phrase was asked for.

The plan makes the order checkable afterwards: the commit that last touched the manifest must be on the remote before the build and must be an ancestor of the commit that adds the statistics file (Tasks 1 and 5).

## 2. The source anchor

The comparison with the registration commit is replaced by a comparison of the probe-relevant set with the anchor. The set is the 40 files of the manifest, each with its sha256 as it stands at the anchor. The manifest's own sha256 is `2f33afe5455a1c5a07fc71389dd91c0c0b370c8c491509384c618cf2fae802d4`.

The check, run from the repository root:
- the manifest has that sha256;
- `sha256sum -c --quiet --strict` passes on it;
- the anchor is an ancestor of HEAD;
- the commit that last touched the manifest is on a remote branch.

The set, and why each part is in it:

| Part | Files | Why |
| --- | --- | --- |
| The bundle | `src/lib/rag/query/llm.ts`, `src/lib/env.ts`, `src/lib/logger.ts`, `src/lib/rag-eval/contracts.generated.ts` | The only product files the bundle may hold (the build fails with `bundle_too_wide` otherwise). They are the client code that runs in `dub1`. |
| Hand-over of the capturing client | `src/lib/rag/query/transformer.ts`, `src/lib/rag/deps.ts` | The builder loads the transforms through the first and hands its client over through the second. |
| The text of a request | `src/lib/rag/query/llamaindex/call.ts`, `condense.ts`, `decompose.ts`, `expand.ts`, `translate.ts`; `src/lib/rag/query/prompts/render.ts` and the nine prompt files it and the transforms load (`llamaindex.condense.v1.json`, `llamaindex.fusion.v1.json`, `llamaindex.subq.v2.json`, `shared.decompose-rules.v1.json`, `shared.glossary.v1.json`, `shared.subq-filters.v2.json`, `shared.suffix.v1.json`, `shared.terminology.v1.json`, `shared.translate.v1.json`); `src/lib/rag/query/glossary.ts`, `src/lib/rag/query/subq-filters.ts` | The four native transforms, the renderer and every template and addendum they can put into a prompt. |
| Language, protected tokens and limits | `src/lib/rag/query/rewrite-gate.ts`, `rewrite-gate.lexicon.json`, `gate-language.ts`, `protected.ts`, `rewrite-language.ts`, `post-checks.ts`, `completeness.ts`; `src/lib/rag/lang/detect.ts`, `script-language.ts`, `registry.ts`, `settings.ts`; `config/rag/language-packs.json`, `config/rag/validate-language-settings.cjs` | They give each request its language, its protected tokens, its item limit and the enabled languages. |
| Inputs | `eval/fixtures/golden.jsonl`, `tests/setup-env.ts`, `eval/config/query-params.json` | The fixture items, the placeholder environment and the committed query parameters the builder reads. |
| Input of the rule tool | `eval/config/latency-budgets.json` | The `--budgets` file of `query-timeout-rule.mts propose`. |

The set is wider than the list the orchestrator named (the bundle files; transformer, rewrite-gate, rewrite-language, post-checks, lang/settings and deps; the fixtures and setup-env). The planner added the files that write the text of a request and choose its language. Without them the check would pass after a change to a prompt template.

What leaves the check, and why that is safe:
- The other files under `src`. None of them can be in the bundle. They can reach a request only through the local builder, and section 6 pins the request list itself.
- `rag-sidecar`. Nothing under it is bundled, imported by the builder or read by the registered tools. The four output schemas reach the probe through `src/lib/rag-eval/contracts.generated.ts`, which is in the set.

What stays as it was: the comparison of the two registered tools and of the registration with the registration commit, the two sha256 values of section 8 of the registration, the sha256 of the resolver file of plan 06-58 against the line `06-58 resolver:`, and the comparison of `eval/config/query-params.json` and `eval/baselines` with the registration commit (both are unchanged).

## 3. The six files of the set that differ between the registration commit and the anchor

Thirty-four of the 40 files are byte-identical at both commits. Among them are every file of the parts "The text of a request" and "Language, protected tokens and limits" except the language packs, plus `llm.ts`, `logger.ts`, the fixture file and the placeholder environment. In `src/lib/rag/query/` and `src/lib/rag/lang/` five files changed in all: `filters.ts`, `plan.ts`, `python-transformer.ts` (new), `run-layer.ts` and `transformer.ts`.

The six files that differ:

**`src/lib/env.ts` (in the bundle; 30 lines added, 5 removed).**
- Added keys with defaults for later phases (`RAG_RETRIEVAL_RUNTIME`, `RAG_REFUSAL_FLOOR_HISTORY_FALLBACK`, `RAG_REFUSAL_FLOOR_CALIBRATED`, four `RAG_LEXICAL_DF_CUTOFF*` keys, `RAG_REFERENCE_KEYS`, `RAG_REFERENCE_EXPANSION`, `RAG_AS_OF_FILTER`, `RAG_AS_OF_PROPOSE`, `RAG_VERSION_SCOPE_DENSE`, `RAG_DENSE_STORAGE`, `RAG_RETRIEVE_TOKEN_SECRET`, `RAG_KEEP_WARM`, `RAG_KEEP_WARM_SECRET`, `RAG_ENTITY_MISMATCH_REFUSAL`, `RAG_SECTION_OUTLINES`, `RAG_SECTION_PATH_FIT`, `RAG_IMPORT_VALIDITY`), a new default for `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS` and a new helper `getEmbedTitle`. The client reads none of them.
- The default application name changed from `myRAG` to `Proof` (`NEXT_PUBLIC_APP_NAME`, `getAppName`, and the two defaults derived from it).
- The client reads three things from this file: the OpenRouter key, the site URL and `getAppName()`. Only the last one changed. **Left alone, this would change one thing in what the probe sends: the attribution header `X-Title` of each call would read `Proof` where the registration's source sent `myRAG`**, because the throwaway project sets no application name. Section 5 shows that nothing else in the outgoing request differs. The header is the application name OpenRouter shows for a call; it is not part of the prompt. Whether OpenRouter treats two application names differently cannot be checked from here, so the difference is removed and not only reported: the probe sets `NEXT_PUBLIC_APP_NAME` to `myRAG` when it loads (`probe/app-name.ts`, plan 06-52 Task 1 step 3). `getAppName()` reads that variable first, so each call carries the header the registration's source sent, and the wire pin of section 6 checks it. The plan still tells the owner about the changed default before the paid start words, and the measurement record names it.

**`src/lib/rag-eval/contracts.generated.ts` (in the bundle; 209 lines added, 12 removed).** Eleven schemas of later phases were added and eleven others changed. The four schemas the probe sends (`CondensedQuerySchema`, `QueryTranslationSchema`, `SubQuestionsSchema`, `QueryVariantsSchema`) are each one self-contained line that names no other schema, and each line is byte-identical at both commits. So are `LanguageRegistrySchema` (which the language registry loads the packs with) and `SubQuestionsWithFiltersSchema` and `QueryParamsSchema`. The larger file means more schema objects are built when the function starts. That is start-up work, and the first three calls of each transform are dropped as warm-up.

**`src/lib/rag/query/transformer.ts` (builder side; 20 lines added, 2 removed).** `getQueryTransformer` takes an optional request and, only for an eval request with `queryTransformerOverride` set by the eval harness, returns that override. The builder calls the four native transforms directly and sets no override.

**`src/lib/rag/deps.ts` (builder side; 62 lines added, 1 removed).** A `documentEmbedder` dependency and its default, three optional eval-harness fields (`retrievalCore`, `retrievalCoreFallback`, `queryTransformerOverride`), more keys in the environment reader and a helper `currentAsOfFilter`. `getRagDeps` and `setRagDepsForTests` are unchanged. The native transforms read one thing from the dependencies: `queryLlm()`, which the builder replaces with its capturing client. No transform reads the environment reader or the pipeline configuration to write a prompt.

**`config/rag/language-packs.json` (builder side; 3 lines changed).** The three changed values are the `partial_answer` answer-rule texts for zh, en and it. With the `texts` blocks removed, the file is identical at both commits. The gate, the language detector and the script test do not read the `texts` block.

**`eval/config/latency-budgets.json` (rule input; 6 lines added).** Three stage entries (`reference_resolve`, `reference_lookup`, `reference_expand`) for chat and for embed. The rule tool reads two values from this file, `pre_generation.<profile>.p95_ms` and `profiles.<profile>.groups.query.p95_ms` for chat and embed, and stops with `budgets_moved` when either is not the registered value (2000 and 1200). Both are unchanged.

## 4. What moved outside the set

`package-lock.json` is identical at both commits, so a locked install gives the bundle the package versions of the registration (`ai` 6.0.3, `@openrouter/ai-sdk-provider` 1.2.0, `zod` 3.25.76 and what they pull in). `package.json` gained four script lines. These packages build the request body and the headers. The lockfile is not in the manifest, for two reasons: it changes whenever any dependency of the app changes, and it says what an install should hold, not what the executing checkout holds. The wire pin of section 6 covers the packages instead: it checks the bytes the installed packages put on the wire.

The builder loads more than the set: loading `transformer.ts` pulls in 197 product files, and 27 of them differ between the two commits (among them `src/lib/rag/config.ts`, which runs once when `transformer.ts` loads, to decide whether to pre-load the LangChain adapter). None of them writes any part of a request. The manifest does not pin them, because they change with almost every phase and the check would fail again on unrelated work. Section 6 covers them instead: a change in any file that altered a request would change the pinned hash.

## 5. Proof by rendering (2026-12-14, no network call)

Method. The source trees at the registration commit and at the anchor were exported side by side, with one install of the locked packages shared by both. In each tree a script, kept outside the repository, loaded that tree's own modules under the placeholder environment and did three things:
1. It rendered the registered sample plan with that tree's native transforms and a capturing client that records each request and ends the call.
2. It rendered a superset: every fixture item through condense, through translate to all three languages, through decompose and through expand with 1, 2 and 3 items (3,997 requests), and the gate language, protected tokens and reference language of every fixture item.
3. It called that tree's own `createQueryLlm` with the first request of each transform while `fetch` was replaced by a function that records the outgoing request and sends nothing.

Results, the same script on both trees:

| Compared | Registration commit against anchor |
| --- | --- |
| The sample-plan requests, per transform and together | byte-identical |
| The superset of 3,997 requests | byte-identical |
| Gate language, protected tokens and reference language of every fixture item | identical |
| The JSON schema of each of the four generated schemas | identical |
| Outgoing request: URL, method, body (model, messages, response format, `provider` block with `data_collection: deny`, `temperature: 0`) | identical |
| Outgoing request: headers, with no application name set | identical except `x-title` (`myRAG` at the registration commit, `Proof` at the anchor) |
| Outgoing request: headers, with the application name set to `myRAG` as the probe sets it | identical, `x-title` included |
| Prompt-language counts for decompose and expand | 2 and 2 at both (`xl-zh-en-01`, `xl-zh-it-02`) |

The gate takes two inputs the plan does not fix, `hasHistory` and `now`. Rendering with `hasHistory` inverted and another date gave the same request list, so neither enters a request.

## 6. The request pin and the wire pin

### The request pin

The build of plan 06-52 Task 1 proves the same for the list it builds.

Canonical line of a request: `JSON.stringify([transform, item_id, system, prompt, target_language])`, where `target_language` is the request's `targetLanguage` for translate and `null` otherwise.

Per transform: the lines are sorted with JavaScript's `Array.prototype.sort()` without a comparator and joined with one line feed, with none after the last line; the value is the sha256 of the UTF-8 bytes. Sorting makes the value independent of the order in which the requests are sent.

Combined: the sha256 of the four hex values joined with one line feed, in the order condense, translate, decompose, expand.

Pinned values. The source at the registration commit and the source at the anchor both render them:

| Transform | sha256 | Requests | Distinct |
| --- | --- | --- | --- |
| condense | `4baabb7304b88cddf2157a68d72253c77b5348396d7d03e5b0c933b0e5d1d311` | 214 | 27 |
| translate | `36e5780fa7b27ce024c9afe3bfb744a543ce4facceb78551fc7846d492f161b3` | 214 | 214 |
| decompose | `5bce62b6eb5407f2aaf3f6723baa2246cd98eccde5f532a8e570f973ceb1806f` | 214 | 214 |
| expand | `42cade2cc568b4471291788d69ffd6e0c4d17257cfd56a6132ea894445b16675` | 214 | 214 |
| combined | `9c0dff4c0e7918eaf2078492ae43f5472949fabc22180291c6c64ddd9892bcc4` | 856 | |

The inputs behind these values are the ones plan 06-52 Task 1 step (2) names, with the three corrections of section 7. A build that gets another value stops with `requests_differ_from_anchor` before anything is pushed or paid. It means the list is not the registered one: another item set, another input to a transform, or a source file that moved. It goes back to planning; the builder is not adjusted until the value fits.

### The wire pin

The request pin covers the text of the requests. It does not cover what the client code and the packages around it put on the wire. The test of plan 06-52 Task 1 covers that for one request of each transform.

With `fetch` replaced by a function that records its arguments and sends nothing, the test calls the app's own `createQueryLlm` (model `openai/gpt-4.1-nano`) once per transform, with the application name set as the probe sets it and with the schema the handler sends. The request is the one of the item whose id sorts first: `en-multi-turn-001` for condense, `en-ambiguous-001` for translate, decompose and expand. The test requires the URL `https://openrouter.ai/api/v1/chat/completions`, the method POST, the header `x-title` with the value `myRAG`, and this sha256 of the body string as passed to `fetch`:

| Transform | Item | sha256 of the request body | Bytes |
| --- | --- | --- | --- |
| condense | `en-multi-turn-001` | `08a147f30cd89cc2a277fef7cfc1d968d7613db2ebdfeaa19ed09239fd30d1ea` | 1,802 |
| translate | `en-ambiguous-001` | `721dc54511ca1fd72f7aa3f59785f4adb16c2ffd92fde4d3305fd61f3db8a954` | 1,262 |
| decompose | `en-ambiguous-001` | `a7196496b024aa315897b203aa3d54f810a8fc6159bd0067933cafe15cf19a1a` | 2,297 |
| expand | `en-ambiguous-001` | `e7f8357aad5f15f9290947f59db409ffc46b565253b0c2848869fbb5824077e7` | 1,310 |

The source at the registration commit and the source at the anchor, each with the locked packages, both send these bodies. The body holds the model, the two messages, the response format with the schema, `temperature: 0` and the `provider` block; it holds nothing that depends on the environment. A test that gets another value stops the plan with `wire_differs_from_anchor` before anything is pushed or paid. A likely cause is an install that does not match `package-lock.json`.

## 7. Three corrections to the builder inputs

They were found by rendering. Each holds at the registration commit as well, so none comes from the later merges. They are planner corrections that make the build match the registration and the app. They are not owner decisions.

**(a) Translate: the source language is the fixture item's own.** The plan said the builder takes `language` from the gate. The registered sample plan sorts the items by their fixture language and names the targets by it (zh to en, en to zh, it to zh). Two of the 71 zh items, `xl-zh-en-01` and `xl-zh-it-02`, are read as en by the gate. With the gate's language their registered target would equal the source, the transform would make no call for them, and the build would stop with `sample_plan_mismatch` at 212 requests. With the fixture language the transform renders the registered 214. The translate prompt names only the target language, so the other 212 requests are byte-identical either way. The plan names these two requests to the owner before the paid start words.

**(b) Expand: the item count is the layer's.** `nativeExpand` needs `maxItems`, and the plan did not say which value to pass. The value is the layer's allowance for a turn condense did not rewrite with HyDE off, `expandAllowance(max_llm_variants, false, false)`, with `max_llm_variants` from the committed `eval/config/query-params.json`: 2. The number is part of the prompt.

**(c) Decompose: the probe sends the schema the app sends.** The plan had the probe send the four generated schemas and had the builder fail with `schema_mismatch` when a transform used another one. Condense, translate and expand pass the generated schema. Decompose does not: it passes the generated `SubQuestionsSchema` with its list bound widened from 4 to 16, and cuts surplus sub-questions afterwards. With the plan as written the build would stop with `schema_mismatch`, or the probe would send a response format the app does not send. The probe now sends, for every transform, a schema whose JSON schema equals the one the native transform passed, and the build fails with `schema_mismatch` otherwise. Checked through the same replaced `fetch`: with the generated schema widened to the bound the transform sent, the outgoing request body is byte-identical to the app's; with the plain generated schema it is not.

## 8. Stale fact corrected in the plan text

Plan 06-52 says the product's `vercel.json` has `ignoreCommand: "exit 1"`, so every project connected to the product repository builds every branch. Since 2026-12-08 the command is `bash deploy/vercel-ignore-build.sh`. It skips most branch previews. It still builds a site release branch, an `owner-test/*` branch, any branch a project allows through `SITE_PREVIEW_ALLOW` or `SITE_PREVIEW_BRANCHES`, and a deployment with no git ref. The route does not change: the probe exists only under the git-ignored directory and in the throwaway repository, and the prohibition on putting it on a product ref stands.

## 9. Plan 06-55

Plan 06-55 Task 3 carried the same comparison with the registration commit and would fail in the same way. It now runs the manifest check of section 2. Plan 06-55 should run before another change to a file of the set reaches its branch; otherwise the set has to be compared again and the manifest renewed by a further amendment.

## 10. How to repeat the proof

Export `src`, `config`, `eval/config`, `eval/fixtures`, `tests/setup-env.ts`, `tsconfig.json`, `package.json` and `package-lock.json` at each of the two commits into two directories outside the repository (`git archive <commit> <paths> | tar -x -C <dir>`), install the locked packages once and share them, and run the same script in each directory with `node --import tsx`. The script follows section 5. It is not committed: plan 06-52 keeps every file that renders or sends a probe request out of the product repository.
