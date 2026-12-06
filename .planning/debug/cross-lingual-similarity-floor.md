---
status: resolved
trigger: "prod v2 strict: zh/it questions about an English CV document refuse with below_similarity_floor, candidates 0"
orchestrator: session_01Jf64a4whAqBZZohmEdvkMm
---

# Debug: cross-lingual questions refused by the similarity floor

## Symptom (owner desk, prod, read-only)
`RAG_PIPELINE=v2`, strict mode. Chinese or Italian questions about an English CV document ("first job", "who is X",
"where did I go to high school", the bachelor degree) answer "information not available"; log
`[Document Search] Retrieval finished: status 'empty', reason 'below_similarity_floor', candidates 0`.
`candidates 0` is the result after the refusal (`resolveCandidates`), not an empty search.

## Spend estimate (written before any paid call)
Root-cause probe: one OpenAI embeddings request (`text-embedding-3-small`, the legacy profile model) over a synthetic CV-like
fixture (6 chunks, about 3,000 characters) and 15 short questions: about 1,500 input tokens, about $0.00003 at $0.02 per 1M tokens.
No query-LLM or generator call. Synthetic text only: an invented person and invented companies; never the owner's CV.

Second probe (written before the call): every answerable fixture golden question (277) against its gold-evidence section,
`text-embedding-3-small` through OpenRouter: about 26,000 tokens, about $0.0005. Actual: $0.000519.

Live query-LLM latency run (written before the call): `npm run test-rag -- --run-config <a+d, expand/decompose off>
--live-query-llm --live-query-llm-cap 1500`, query model `openai/gpt-4.1-nano` (synthetic fixture questions only, corpus,
embedder and generator stay fixtures). At most 1,500 calls x about 600 input tokens = 0.9M input tokens x $0.10/1M = $0.09,
plus at most 60,000 output tokens x $0.40/1M = $0.024: at most about $0.12, under the $3 cap.

Actual live run: 99 calls (76 translate, 23 condense), 24,543 input and 3,039 output tokens, about $0.004.

## Root cause (numbers)
`similarity` floor (the v2 default, `RAG_REFUSAL_FLOOR=similarity`) with `RAG_RERANKER=none`: the rerank gate is not applied, so
`applyRefusal` compares the best candidate's plain cosine (`1 - (embedding <=> query)`) with the profile's `context_threshold`.
With `RAG_EMBEDDING_PROFILES=off` that is the `LEGACY_PROFILE` constant 0.65 (`src/lib/rag/embeddings/active-profile.ts`); no
tool writes a production profile's `score_calibration` (`calibrate refusal` writes only the eval fixture floor).

1. Synthetic CV probe (`cv-probe.py`, `cv-cosines.json`; invented person and companies), `text-embedding-3-small`:

| question | zh | it | en | en translation of zh/it | target chunk |
|---|---|---|---|---|---|
| first job | 0.120 | 0.255 | 0.218 | 0.218 | experience + certifications chunk, 825 chars (prod: about 1,300) |
| first job | 0.280 | 0.414 | 0.348 | 0.348 | (c) one chunk per job |
| who is <name> | 0.615 | 0.560 | 0.555 | - | profile chunk |
| high school | 0.289 | 0.445 | 0.324 | 0.344 | education chunk |
| bachelor degree | 0.330 | 0.456 | 0.374 | 0.362 | education chunk |

No question in any language clears 0.65, English included. Short questions against a list-heavy chunk sit at 0.2 to 0.45.
Chunk dilution (cause 3) costs about 0.13 on "first job" (0.218 mixed chunk vs 0.348 one-job chunk); a one-job chunk is still
far below 0.65. "First job" needs date comparison (cause 2) only after retrieval; it is not what refuses.

2. Fixture golden probe (`golden-probe.py`, `golden-cosines.json`): 277 answerable fixture questions against their gold section.

| question -> evidence | n | median cosine | > 0.65 | with translated variant (max), > 0.65 |
|---|---|---|---|---|
| en->en | 81 | 0.670 | 46/81 | - |
| it->it | 89 | 0.692 | 57/89 | - |
| zh->zh | 83 | 0.705 | 57/83 | - |
| cross-lingual, all 6 pairs | 24 | 0.42 to 0.68 | 6/24 | 12/24 |

Same-language questions sit right on the 0.65 floor (about 30% of answerable ones below it); cross-lingual pairs lose about 0.1 to
0.25 and fall under it (cause 1). Reading the translated variant (a+d) halves the cross-lingual misses but leaves 12/24.

Conclusion: the legacy 0.65 `context_threshold` is uncalibrated for `text-embedding-3-small` question-to-passage similarity. The
cross-lingual drop makes it fail for zh/it first, but on short questions against long list chunks it refuses English too. No code
bug: the floor reads the standalone variant by design (D-06), the translated value only while `RAG_REFUSAL_FLOOR_TRANSLATED` is
effective, and both behave as specified. `RAG_LEXICAL_SEARCH` cannot change the decision: lexical rows carry their exact dense
cosine (0936), so the floor's maximum is unchanged.

Side note (legacy parity, not changed): `legacyQueryTerms` strips a long non-Latin word to `''`, and `''` matches every text, so
under `RAG_REFUSAL_FLOOR=legacy_rule` (and the legacy pipeline) any zh question with a run of more than three characters is
answered. That is why zh questions answered before v2.

## Fixture comparison ($0, `npm run test-rag -- --run-config <arm> --no-gate`, prechunked, dev split)
cross_lingual slice by question language: FR = false refusal, R@5 = recall@5. Fixture embedder is hashed n-grams and the query
LLM is the scripted fake, so these prove wiring only (cross-lingual "similarity" there is token overlap).

| arm | zh FR | it FR | en FR | zh R@5 | it R@5 | en R@5 | overall FR | overall R@5 | correct refusal | retrieval p50/p95 ms |
|---|---|---|---|---|---|---|---|---|---|---|
| v2 baseline | 0.200 (n=5) | 0.091 (n=11) | 0.400 (n=10) | 0.600 (n=5) | 0.364 (n=11) | 0.200 (n=10) | 0.049 (n=264) | 0.841 (n=264) | 1.000 (n=72) | 21/29 |
| a layer (all transforms) | 0.200 (n=5) | 0.091 (n=11) | 0.400 (n=10) | 0.600 (n=5) | 0.455 (n=11) | 0.200 (n=10) | 0.049 (n=264) | 0.844 (n=264) | 1.000 (n=72) | 18/42 |
| a layer, no decompose | 0.200 (n=5) | 0.091 (n=11) | 0.400 (n=10) | 0.600 (n=5) | 0.455 (n=11) | 0.200 (n=10) | 0.049 (n=264) | 0.844 (n=264) | 1.000 (n=72) | 17/34 |
| a+d translated floor | 0.200 (n=5) | 0.000 (n=11) | 0.100 (n=10) | 0.600 (n=5) | 0.545 (n=11) | 0.400 (n=10) | 0.038 (n=264) | 0.852 (n=264) | 1.000 (n=72) | 21/37 |
| b lexical | 0.200 (n=5) | 0.091 (n=11) | 0.400 (n=10) | 0.600 (n=5) | 0.364 (n=11) | 0.200 (n=10) | 0.049 (n=264) | 0.860 (n=264) | 1.000 (n=72) | 24/35 |
| a+b+d | 0.200 (n=5) | 0.000 (n=11) | 0.100 (n=10) | 0.600 (n=5) | 0.545 (n=11) | 0.500 (n=10) | 0.038 (n=264) | 0.871 (n=264) | 1.000 (n=72) | 24/41 |

Live query LLM (a+d, expand and decompose off, real `openai/gpt-4.1-nano` translations, fixture embedder): cross_lingual zh 0.200,
it 0.091, en 0.400 FR, equal to the baseline: real translations share fewer n-grams with the fixture corpus than the scripted ones,
so the fixture cannot show the semantic gain; the real-embedding probe above is the evidence. Latency added on the request path:
translate p50 839 ms, p95 1,132 ms (n=76), condense p50 826 ms, p95 1,473 ms (n=23); retrieval_total p95 957 ms vs 29 ms off.

## Recommendation (each needs the owner and the ship check; no default changed here)
1. (d) Calibrate the similarity floor for the active profile on the real domain set: `python -m rag_eval.calibrate refusal` on a
   live run reports a fitted `context_threshold`, but there is no path that writes it to a production profile
   (`RAG_EMBEDDING_PROFILES=off` serves the `LEGACY_PROFILE` constant). This is the fix for the whole class (en included) and needs
   a plan: a calibrated `score_calibration` writer for the active profile through `rag:embedding` evidence, gated like EMB-05.
2. Until then, the fastest lever that needs no new code is a calibrated rerank gate (`RAG_RERANKER=cohere` with
   `RAG_REFUSAL_THRESHOLD=true` and a live-calibrated cell): a multilingual cross-encoder scores zh/it questions against English
   text directly, and the gate decides before the floor. Needs a live calibration run.
3. (a)+(d translated) `RAG_QUERY_LAYER=true` with `RAG_REFUSAL_FLOOR_TRANSLATED=true`: halves cross-lingual misses (6/24 -> 12/24
   above 0.65) at about +0.84 s p50 / +1.1 s p95, but does not fix the CV case (0.22 to 0.36 after translation). (a) alone changes
   no refusal (the floor reads the standalone variant).
4. (b) `RAG_LEXICAL_SEARCH=true`: recall only (+1.9 points R@5 overall on fixtures), no refusal change. Not a fix.
5. (c) one job per chunk: +0.13 cosine on the CV case, still under 0.65. Worth it only together with 1 or 2.

## Resolution
Diagnosis only: no code change (no request-path bug found). Artefacts in `.planning/debug/cross-lingual-similarity-floor/`.

## Owner decision (2026-12-06)
Owner approved the diagnosis and recommendation. Follow-up: a plan for a calibrated `score_calibration` writer for the active
embedding profile (recommendation 1). Turning on any switch in a deployment (recommendations 2 and 3) stays an owner action
through the ship check; nothing changed here.
