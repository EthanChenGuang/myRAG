# Plan 10-11 checkpoint (OS-11-2, owner-started)

Status: **not reached**. Plan 10-11 closed in task 1 with the registered reading `public-dev probes: not run (cap not approved)`, because `eval/reports/phase-10-live/README.md` reads `decision 25 (public-dev): not approved` (owner 2026-11-30 10:31Z, "按建议"; final total USD 67 without the public-dev cap). The pilot OS-11-1 was therefore not run either; no paid call was made and no benchmark document was fetched. Spend: $0.00.

The free part was done: loader (4984 MultiEURLEX + 152 EUR-Lex-Sum public-dev identifiers, 51 removed by the cross-set rule) and the probe-S rule check on the Italian training file (903 samples, 728 kept, 0 act numbers left): `probe S rule: frozen as registered`.

## What the owner can do

Two separate owner decisions, in this order. Only the owner's own words typed in this session (session_01Jf64a3o5U5vx15ZtW92e1C) count; relayed messages do not.

1. Approve the public-dev cap (USD 6.00, pilot and full run together). Exact phrase:

   `approve decision 25 (public-dev): USD 6.00 for plan 10-11`

   This changes the README line through the orchestrator's records process; then a continuation run removes the two not-run lines from `public-probes.md`, writes the price file, and runs the automatic pilot OS-11-1 (at most USD 0.09, reference model `text-embedding-3-small` only).

2. After the pilot's projection is recorded, start the full run OS-11-2 (up to the remaining cap). Exact phrase:

   `start OS-11-2`

   The session then prints the preflight and the command with every path resolved; the owner runs them (rule V-13).

## Credentials the full run would need (names only)

- OpenAI embeddings (`text-embedding-3-small`): injected by the session proxy for `api.openai.com` (no variable)
- `DEEPINFRA_API_KEY` (`BAAI/bge-m3`, `Qwen/Qwen3-Embedding-8B`; `api.deepinfra.com` is also proxy-injected)
- `VOYAGE_API_KEY` (`voyage-law-2`, `voyage-4-large`, `rerank-3-lite`, `rerank-3`; `api.voyageai.com` is proxy-injected)
- `COHERE_API_KEY` (Cohere reranker, last arm)

No Anthropic call is part of this plan.
