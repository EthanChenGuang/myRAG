---
plan: 04-56
reviewed_head: 26e782fedf1d70edb4c18b6c3de6b58fcca5e9c2
base: main ddf4e7c6d37b9b82a823312655d1ea1654a76461
status: final
---

# 04-56 code review: tenant-aware gather term order (migration 1059)

**Verdict: CLEAN.** No Blocker, High or Medium finding. Two Info notes and one Low (pre-existing) documentation note.
Bench gate result `04-56 gate: FAIL (TO-5)` is recorded as registered; not re-judged, thresholds untouched.

## Scope
`git diff origin/main...HEAD` (30 files): `supabase/migrations/1059_lexical_gather_term_order.sql`, the new test
`tests/rag-db/lexical-gather-term-order.test.mts`, re-run chain updates in three rag-db tests, AGENTS.md, bench scripts and records,
plan files.

## Focus checks
| Area | Result |
|---|---|
| Tenant isolation | Pass. `rag_lexical_gather_term_order` reads `rag_lexical_stats_state`, `rag_lexical_corpus` and `rag_lexical_df` only with `tenant_key = p_tenant_key`; it is called from `hybrid_search_chunks` with the caller's `p_tenant_key`, which the body already passed through `rag_assert_tenant_key`. Its output only reorders gather terms and sets the cut estimate; the gathered rows keep every existing tenant/access/profile filter. No row data of another tenant can reach the result. The test covers a second tenant (multi) and a second profile (single). |
| Security mode / search_path / grants | Pass. Helper: plpgsql, STABLE, SECURITY INVOKER, `SET search_path = ''`, schema-qualified names, REVOKE from PUBLIC, anon, authenticated, GRANT service_role only. INVOKER is correct: the caller `hybrid_search_chunks` is SECURITY INVOKER and service-role only (1048), so no privilege is lent. `hybrid_search_chunks` is rewritten from `pg_get_functiondef`, so mode, volatility, empty search_path, 15 s timeout (1046) and grants survive; asserted by the catalog test. |
| Off state byte-identical | Pass. All new code sits inside `IF v_scope_mode = 'current' AND <setting> = 'tenant_df'` within the gathered branch (H set); with no row/session value, or any value other than `tenant_df`, the 1043/1044/1051 statements run unchanged (patches 1 and 3 add declarations / a guarded IF; patch 4 falls back to the original expression when `v_gather_tdf IS NULL`). TO-1 (90 queries) and the PGlite HEAD-equality test confirm. |
| Idempotence | Pass. Constraint DROP IF EXISTS / ADD; CREATE OR REPLACE helper; the rewrite skips a body that already carries the marker; each patched text is counted exactly once before replacing (55000 otherwise). Re-run test passes. |
| Re-run chain position | Pass. Header and AGENTS.md: after 1044 or 1051 re-run 1059; after 1048 (or anything that re-runs it) re-run 1051, 1052, 1059. The three chain tests (identifier-document-filter, ingestion-schema, phase32-migrations-apply) now re-apply 1059. |
| Pre-registered gate | Pass. `scripts/rag/bench/lexical-term-order-gate.json` has one commit (`77cd28762`, before the result commit `a6d3c88b8`); `lexical-scale-gate-cells.json` untouched by 04-56. Recorded TO-5 limits equal 1.10 x P p95 + 5 ms as registered. |

## Findings
### L-1 (Low, pre-existing, docs) — older re-run rules do not name 1051/1052/1059
AGENTS.md "Half-precision vector storage" ("after re-running 1035, 1036, 1043 or 1044, re-run 1048") and the Phase 3.2 08xx-block rule
("... 1044, 1046 and 1048 in that order") end at 1048; an operator following only those lines loses the 1051/1052 patches (pre-existing)
and now also 1059. The 1051/1052/1059 bullets state the follow-on correctly. Fix: append "then 1051, 1052 and 1059" to those two rules
in a docs-only quick task. Not caused by 04-56.

### I-1 (Info) — empty language array
With `p_lexical_languages = '{}'` the helper counts only `und` rows (`= ANY('{}') OR language = 'und'`). Effect is order-only in the
gathered branch; identity at or below H holds whatever the order. No action needed unless 04-57 relies on the order for `{}`.

### I-2 (Info) — helper cost
The helper opens a plpgsql EXCEPTION block (a subtransaction) and one LATERAL df sum per term on every call while `tenant_df` is on. Small
next to the measured p95s, but worth including when 04-57 plans a cost fix for TO-5. Off state pays nothing.

## Gates run in this review
Static gates and the full `tests/rag-db` suite in both tenant modes; see "Test runs" below.

## Test runs
Environment: `npm ci --ignore-scripts` ok; `python3 scripts/ci/fill-tiktoken-cache.py` ok (cl100k_base written); uv sync (sidecar, eval) ok.

| Check | Result |
|---|---|
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no Phase 1 type errors |
| `node scripts/ci/check-rag-boundary.mjs` | ok, 3655 files |
| `node scripts/check-config.mjs` | ok, 317 variables |
| `node scripts/ci/check-language-literals.mjs` | ok, 1827 files |
| `node scripts/ci/check-settings-classification.mjs` | ok, 265 variables |

`tests/rag-db/*.test.mts` (417 files), duration-balanced into 40 shards (`scripts/ci/test-shards.mjs --shard=k/40`), each file running
both tenant modes itself; TAP summary counts include subtests:

| Shard | Tests | Pass | Fail | Skipped | Cancelled |
|---|---|---|---|---|---|
| 1/40 | 28 | 28 | 0 | 0 | 0 |
| 2/40 | 17 | 17 | 0 | 0 | 0 |
| 3/40 | 259 | 259 | 0 | 0 | 0 |
| 4/40 | 100 | 99 | 0 | 1 | 0 |
| 5/40 | 87 | 87 | 0 | 0 | 0 |
| 6/40 | 178 | 178 | 0 | 0 | 0 |
| 7/40 | 68 | 67 | 0 | 1 | 0 |
| 8/40 | 151 | 149 | 0 | 2 | 0 |
| 9/40 | 153 | 153 | 0 | 0 | 0 |
| 10/40 | 126 | 125 | 0 | 1 | 0 |
| 11/40 | 150 | 150 | 0 | 0 | 0 |
| 12/40 | 109 | 107 | 0 | 2 | 0 |
| 13/40 | 383 | 382 | 0 | 1 | 0 |
| 14/40 | 212 | 212 | 0 | 0 | 0 |
| 15/40 | 165 | 163 | 0 | 2 | 0 |
| 16/40 | 181 | 181 | 0 | 0 | 0 |
| 17/40 | 158 | 157 | 0 | 1 | 0 |
| 18/40 | 183 | 183 | 0 | 0 | 0 |
| 19/40 | 180 | 179 | 0 | 1 | 0 |
| 20/40 | 193 | 193 | 0 | 0 | 0 |
| 21/40 | 184 | 184 | 0 | 0 | 0 |
| 22/40 | 94 | 94 | 0 | 0 | 0 |
| 23/40 | 164 | 161 | 0 | 3 | 0 |
| 24/40 | 144 | 142 | 0 | 2 | 0 |
| 25/40 | 216 | 213 | 0 | 3 | 0 |
| 26/40 | 230 | 229 | 0 | 1 | 0 |
| 27/40 | 225 | 225 | 0 | 0 | 0 |
| 28/40 | 188 | 188 | 0 | 0 | 0 |
| 29/40 | 158 | 158 | 0 | 0 | 0 |
| 30/40 | 605 | 603 | 0 | 2 | 0 |
| 31/40 | 146 | 146 | 0 | 0 | 0 |
| 32/40 | 236 | 235 | 0 | 1 | 0 |
| 33/40 | 165 | 163 | 0 | 2 | 0 |
| 34/40 | 305 | 304 | 0 | 1 | 0 |
| 35/40 | 194 | 194 | 0 | 0 | 0 |
| 36/40 | 226 | 225 | 0 | 1 | 0 |
| 37/40 | 299 | 298 | 0 | 1 | 0 |
| 38/40 | 151 | 151 | 0 | 0 | 0 |
| 39/40 | 209 | 207 | 0 | 2 | 0 |
| 40/40 | 192 | 191 | 0 | 1 | 0 |
| **total (40 shards)** | **7412** | **7380** | **0** | **32** | **0** |

All 417 files ran (each in both tenant modes); 0 fail, 0 cancelled. Files named in the 04-56 SUMMARY: lexical-gather-term-order (shard 10) 24/24 subtests pass (12 per mode); the re-run chain tests identifier-document-filter (36), ingestion-schema (14), phase32-migrations-apply (9) pass with 1059 in their chains; ingest-identity-async (15) and ingest-mode-routing (23), which failed in the executor's run only for the missing tiktoken cache, pass with the cache filled. The 32 skips are structural and independent of 1059: cross-tenant cases skipped in single-tenant mode (one tenant), QDRANT_URL unset, RAG_DB_TEST_PG_URL unset (the real-Postgres 1046 case), and two cases whose precondition is superseded on this checkout (0740 present, Phase 6.3 inventory present). With no failure there was nothing to re-run alone or compare against main.

Runner: `node --import tsx --test --test-timeout=1800000 --test-reporter=tap <files of shard k/40>` in the foreground, env with SUPABASE_SERVICE_ROLE_KEY, NEXT_PUBLIC_SUPABASE_URL and the Anthropic keys unset; local PGlite only, no hosted database, USD 0. One container restart interrupted shards 16 and 17; both were re-run in full (counts above are the re-runs).
