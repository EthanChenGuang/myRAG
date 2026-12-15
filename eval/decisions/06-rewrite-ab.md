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
