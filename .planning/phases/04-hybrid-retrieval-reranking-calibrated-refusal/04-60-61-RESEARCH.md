# Phase 4 follow-ups 04-60 (rescoring cost, migration 1063) and 04-61 (tenant term order cost fix): Research

Researched on Opus (Fable at limit)

**Researched:** 2026-12-18
**Domain:** PostgreSQL 16 plpgsql/dynamic SQL cost of the bounded lexical gather (truncated-call rescoring, tenant term-order helper)
**Confidence:** MEDIUM (cost attribution is measured and cited; the size of the 04-60 gain is ASSUMED until the registered bench runs)

## Summary

The BM25 p95 floor at the PF-5 candidate H 10000 is two statements of equal weight inside `rag_bm25_search_chunks`: the truncated-call
rescoring of `min(H, 4 x cap)` = 2,000 rows (`pre0`/`pre`, `tsvector_to_array` plus `q.tok = ANY (l.lx)`), 40.8% of S1 p95 and 43.0% of
S3 p95, and the exact BM25 scoring of the 500 candidates (`scored`/`top`, `unnest(c.lexical_tsv)` with positions and a window sum),
40.6% / 40.9% [VERIFIED: .planning/proposed/scale-rollout/LEXICAL-FLOOR-BENCH.md, Task 4 tables]. Per row the exact scoring costs about
4x the rescoring (76.9 ms / 500 rows against 77.5 ms / 2,000 rows at S1 p50), so the orchestrator's "merge the rescoring with the exact
scoring" idea makes things worse (scoring all 2,000 rows exactly would cost about 4 x 77 = 308 ms). What can be cut with byte-identical
results is the rescoring's membership test: replace the per-row text array plus linear `= ANY` scans with one `strip()` per row and a
binary-search `@@` per query token. Ordering key, tie-break, pool and arithmetic stay the same, so rows, ranks and scores are identical by
construction. Upper bound of the cut: the whole rescoring share (about 41-43% of BM25 p95 at H 10000); a gate of 10% is attainable if the
change removes at least about a quarter of the rescoring time (ASSUMED, not measured).

Plan B (cost fix of the 1059 helper) cannot reach TO-5. The helper does the same three reads that the BM25 leg already does per call
(state, corpus, per-token LATERAL df sum), and that role measured 0.1 ms at p50 and p95 (`stats_reads`). The TO-5 misses are 2.2 to
174 ms over the limit, and the two largest come from one query whose tenant order reads a different first term. T's p50 was at or below
P's in 16 of 18 readings, so the helper's overhead does not show in the data. Removing the EXCEPTION subtransaction and the per-term
LATERAL can save at most a fraction of a millisecond. No meaningful gate exists for B as framed.

**Primary recommendation:** Write 04-60 (migration 1063, switch `lexical_rescore_match`, default off, rescoring of both lexical legs, gate
RS-1..RS-5 below). Do not write 04-61 as a cost-fix plan; leave 1064 unreserved and give the owner the two alternatives listed under
"Plan B".

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
04-CONTEXT.md holds D-1..D-35; none is changed by these plans. The last one, verbatim (it governs the arm choice and says the TO-5 cost fix
is a separate plan with its own gate):

- **D-35 (orchestrator design decision under the owner's standing authorization, 2026-12-18; the owner may overrule it): 04-57 measures
  with the pg_stats term order.** Every 04-57 arm runs with no `rag.lexical_gather_term_order` session setting and no
  `lexical_gather_term_order` row (arm P; 1059's unset path, equal to the 1043 order by TO-1). The PF-5 candidate H is named with arm P.
  Arm T is not run, gated or required.
  - [...] The tenant order's cost fix (TO-5) is a separate follow-up plan, not part of 04-57; this decision does not plan it. When it exists it
    registers its own gate; the 04-57 verdict and floor reading stand.

Orchestrator inputs for this research (standing authorization; owner may overrule): plan 04-60 = A, migration 1063, decision D-36;
plan 04-61 = B, migration 1064, decision D-37. Recorded verdicts that stand and are not re-judged: `04-56 gate: FAIL (TO-5)`,
`04-57 gate: PASS`, `04-57 floor: mixed`, `PF-5: 10000`, `04-58: not run: LC-2 unattainable`.

### Claude's Discretion
Mechanism, switch name, gate thresholds, cells and harness reuse for A; whether B is written at all.

### Deferred Ideas (OUT OF SCOPE)
Narrow lexical copy (04-58, 1061 header-only); C-a..C-c (04-57: below PF-2); tenant-relative bound and `RAG_LEXICAL_DF_CUTOFF`; setting
any H on any site (owner's real-population eval gate).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| RET-02 | Each backend runs hybrid retrieval (lexical + vector, filters applied before search), fused with RRF | 04-60 lowers the lexical-leg latency of a truncated call without changing a row; filters untouched (bm25-filter-parity unaffected) |
| RET-04 | The pgvector hybrid function is callable only by the server role | 1063 rewrites in place from `pg_get_functiondef`: grants, SECURITY INVOKER, empty search_path, 15 s timeout survive (catalog test) |
| LEX-05 | Backend contract carries `lexicalScoring` once per request; pgvector honours it | BM25 arithmetic (`scored`) is untouched; k1, b, avgdl unchanged |
</phase_requirements>

## Project Constraints (from CLAUDE.md / AGENTS.md)
- Every new component has a switch; off reproduces today's behaviour byte for byte (constraint "可回退"). DB-side switches follow 1044/1051/1059:
  a `rag_runtime_settings` row plus a session setting that wins; no row = off. No `RAG_*` env variable, so no init-env/env.ts/config-server sync.
- Retrieval/writer RPCs are service_role only; tenant resolved in SQL (`rag_assert_tenant_key` already in both bodies); `SET search_path = ''`.
- Search RPCs keep `SET statement_timeout = '15s'` (1046); CREATE OR REPLACE drops it, so rewrite from `pg_get_functiondef` (1044/1051/1059 pattern).
- `document_chunks` indexes must not name `is_current` or `status` (1033) — 04-60 adds no index.
- Migrations idempotent, common file for both modes, not folded; re-run rules documented in AGENTS.md (and pinned by `tests/rag/agents-guide.test.ts`).
- Release defaults change only through registered gates; a FAIL is recorded, never rerun with other thresholds. USD 0: local PGlite and local PG16 only;
  Supabase SQL needs owner approval per session (`.claude/rules/supabase-access.md`) — the plans touch no hosted database.
- Logs carry ids and counts only; no domain example strings (bench uses neutral `wlbk*` tokens).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Rescoring of a truncated gather (both legs) | Database (plpgsql dynamic SQL in `hybrid_search_chunks`, `rag_bm25_search_chunks`) | — | Runs inside the search RPCs; the app sends no new argument |
| Switch `lexical_rescore_match` | Database (`rag_runtime_settings` row / session setting) | Owner (psql) | Same pattern as 1044/1051/1059; no app config |
| Bench gate | Local PG16 harness (`scripts/rag/bench/`) | — | Registered JSON, evaluator, VOID check |
| Identity proof | PGlite tests (`tests/rag-db/`), both modes | Bench RS-1 | |

## Plan A (04-60): cost of the truncated-call rescoring

### Where the cost is (current newest bodies)
`rag_bm25_search_chunks` newest body = 1048 (1043 body with the 1044 fallback lines); 1051, 1052 and 1059 do not touch it
[VERIFIED: grep of 1051/1052/1059 for `bm25` finds only the settings-check line in 1051]. Truncated branch, verbatim
[VERIFIED: supabase/migrations/1048_halfvec_search.sql:1215-1220]:

```
        -- A token was cut: the top min(H, 4 x bound) rows by their gathered idf are rescored over every token.
        'pre0 AS MATERIALIZED (SELECT hit.mid FROM hit GROUP BY hit.mid ORDER BY pg_catalog.sum(hit.idf) DESC, hit.mid LIMIT $35), '
        || 'pre AS MATERIALIZED (SELECT pre0.mid FROM pre0 JOIN public.document_chunks c0 ON c0.id = pre0.mid'
        || ' CROSS JOIN LATERAL (SELECT pg_catalog.tsvector_to_array(c0.lexical_tsv) AS lx OFFSET 0) AS l'
        || ' ORDER BY (SELECT pg_catalog.sum(q.idf) FROM q WHERE q.tok = ANY (l.lx)) DESC, pre0.mid LIMIT $32), '
```
`$35` = `v_gather_pool := LEAST(v_gather_limit, 4 * v_pre_cap)` (1048:1140), `$32` = `v_pre_cap`; with the bench's first-pass bound 1 and
candidate cap 500, `v_pre_cap` = 500 and `cand` = `pre` (1048:1222-1223: `CASE WHEN p_candidate_limit > 0 AND v_pre_cap <= p_candidate_limit
THEN 'cand AS MATERIALIZED (SELECT pre.mid AS hid FROM pre), '`), so no `ts_rank` pass runs. `q` carries `tsq` already
(1048:1230-1231: `'WITH q AS MATERIALIZED (SELECT u.tok, u.idf, pg_catalog.quote_literal(u.tok)::pg_catalog.tsquery AS tsq'`).

Exact scoring, verbatim [VERIFIED: 1048_halfvec_search.sql:1233-1237]:
```
      || 'scored AS (SELECT cand.hid, (SELECT pg_catalog.sum(q.idf * u.tf * ($25 + 1) / (u.tf + $25 * (1 - $26 + $26 * u.dl / $30)))'
      || ' FROM (SELECT x.lexeme, pg_catalog.cardinality(x.positions)::double precision AS tf,'
      || ' (pg_catalog.sum(pg_catalog.cardinality(x.positions)) OVER ())::double precision AS dl'
      || ' FROM pg_catalog.unnest(c.lexical_tsv) AS x(lexeme, positions, weights)) u JOIN q ON q.tok = u.lexeme) AS score'
      || ' FROM cand JOIN public.document_chunks c ON c.id = cand.hid), '
```

ts_rank_cd leg (`hybrid_search_chunks`, newest = 1048 + 1051/1052/1059 in-place patches, none of which touches these lines), truncated
rescoring verbatim [VERIFIED: 1048_halfvec_search.sql:638-646]:
```
          ' FROM (WITH q AS MATERIALIZED (SELECT u.term, u.w, pg_catalog.quote_literal(u.term)::pg_catalog.tsquery AS tsq'
          ...
          || 'SELECT pre.mid FROM pre JOIN public.document_chunks c0 ON c0.id = pre.mid'
          || ' CROSS JOIN LATERAL (SELECT pg_catalog.tsvector_to_array(c0.lexical_tsv) AS lx OFFSET 0) AS l'
          || ' ORDER BY (SELECT pg_catalog.sum(q.w) FROM q WHERE q.term = ANY (l.lx)) DESC, pre.mid LIMIT $26) AS cand'
```

Measured at H 10000, 4MB, server time (pg_stat_statements split by auto_explain ratios) [VERIFIED: LEXICAL-FLOOR-BENCH.md Task 4]:

| cell, leg | p50 / p95 ms | first_pass (rescoring) p50 / p95 | scoring (exact) p50 / p95 | gather heap p95 |
|---|---|---|---|---|
| S1 BM25 | 188.1 / 223.2 | 77.5 / 91.1 ms (41.2% / 40.8%) | 76.9 / 90.5 ms (40.9% / 40.6%) | 6.3% |
| S3 BM25 | 178.9 / 222.7 | 77.0 / 95.8 ms (43.0% / 43.0%) | 74.9 / 91.2 ms (41.9% / 40.9%) | 6.4% |
| S1 TSR | 117.3 / 183.6 | 8.1 / 8.6 ms | 75.6 / 99.3 ms (64.4% / 54.1%) | 19.6% |

For TSR the rescoring is not separable: `lexical-floor-profile.py` maps CTE names `{'hit','pre0','pre','cand'}` to first_pass and
`{'scored','top','hits'}` to scoring [VERIFIED: scripts/rag/bench/lexical-floor-profile.py:31-32], and the TSR rescoring ORDER BY sits in
the subquery inside CTE `hits`, so its time lands in "scoring" together with `ts_rank_cd` of the 500 rows. TSR gain is therefore
report-only.

What each statement computes:
- `pre0`: of the gathered (token, row) pairs, the 2,000 rows with the largest sum of gathered idf (no table read).
- `pre`: for those 2,000 rows, read the row (index probe + heap), detoast `lexical_tsv`, build a `text[]` of all its lexemes
  (`tsvector_to_array`, one palloc per lexeme), and for each query token run a linear `= ANY` over that array (T x L text comparisons per
  row); order by the sum of idf over the matched tokens, keep 500.
- `scored`: for the 500 kept rows, read the row again, `unnest` the full tsvector (per lexeme a positions `int2[]` and a weights `text[]`),
  window-sum the positions (dl), join the tokens, sum the BM25 terms.

### Can they be merged? (orchestrator idea) — No
- Exact per-row cost ≈ 154 µs (76.9 ms / 500) against ≈ 39 µs per rescored row (77.5 ms / 2,000) at S1 p50 (arithmetic on the table above).
  Computing the exact score for all 2,000 rows in the rescoring pass ≈ 308 ms instead of 154 ms. Rejected.
- Reusing the 500 winners' detoasted value in `scored` (carry `c0.lexical_tsv` through `pre`/`cand`, skip the join in `scored`): a CTE
  stores the raw datum (a toast pointer or compressed inline value stays so), so `unnest` still detoasts; it saves 500 index probes and
  heap hits only. Upper bound: the gather reads 10,000 heap rows for 12.5 ms (S1 p50), so 500 probes ≈ 1 ms (<1%). Not worth the text
  change. [ASSUMED: CTE tuplestores keep toast pointers]
- Cheaper exact scoring with identical arithmetic: dl needs the position count of every lexeme; core PG has no function returning it
  without `unnest` (which builds the weights `text[]`). Storing dl per chunk is a write-side change plus a relex backfill: out of scope.
- Dropping the re-sort of gathered pairs (1048:1204-1207) or shrinking `$35`: changes the idf summation order or the pool, so results
  change above H. Not identity; excluded.

### Recommended mechanism (identity by construction): `strip()` once, `@@` per token
BM25 `pre`, switch on:
```sql
-- Source: proposed 1063 text; old text is 1048_halfvec_search.sql:1219-1220
|| ' CROSS JOIN LATERAL (SELECT pg_catalog.strip(c0.lexical_tsv) AS sv OFFSET 0) AS l'
|| ' ORDER BY (SELECT pg_catalog.sum(q.idf) FROM q WHERE l.sv @@ q.tsq) DESC, pre0.mid LIMIT $32), '
```
TSR rescoring, switch on: the same two-line replacement with `q.w`, `q.term`-free predicate `l.sv @@ q.tsq`, `pre.mid`, `LIMIT $26`.

Why the results are identical (each point gets a PGlite assertion):
1. Membership: `tok = ANY(tsvector_to_array(tv))` ⇔ `strip(tv) @@ quote_literal(tok)::tsquery` for a plain single-lexeme operand. The
   tokens can hold no quote, backslash or whitespace [VERIFIED: 1048_halfvec_search.sql:948, `u.tok !~ '[''\\[:space:]]'`; TSR terms per
   the comment at 1048:488-489, "rag_lexical_tsquery admits no quote, backslash or space in a token"], and the gather already selects rows
   with `c.lexical_tsv @@ q.tsq` for the same `q.tsq` (1048:1121, 1178), so the gathered set and the rescored set use one membership rule.
   `strip` removes only positions and weights; a plain operand matches regardless of weight. [ASSUMED: lexeme equality in `@@` is byte
   equality, as `texteq` under a deterministic collation; proven by the RS-1 and PGlite identity tests, not by reading PG source]
2. Sum order: `SELECT sum(q.idf) FROM q WHERE <pred>` scans the MATERIALIZED `q` in its stored order and only the predicate differs, so for
   equal membership the same addends arrive in the same order: same double, same ORDER BY, same tie-break (`pre0.mid` / `pre.mid`), same LIMIT.
3. Nothing else moves: `pre0`, `cand`, `scored`, `top`, projection, gather, the complete-gather branch and both unbounded statements keep
   their texts (the 1035 and 1036 blocks pinned by `tests/rag-db/lexical-gather-bounded.test.mts:404-410, 488-497` stay verbatim).

Why it should be cheaper: per row one detoast plus one `strip` copy (one palloc, memcpy per lexeme) instead of one detoast plus a
`text[]` with one palloc per lexeme; per token a binary search (log2 L comparisons) instead of L `texteq` calls. Bench rows hold 280 pool
words plus marker tokens [VERIFIED: scripts/rag/bench/lexical-scale-load.sql:1], so L is in the low hundreds and T x L reaches
thousands of comparisons per row at 13 tokens. The share of the 39 µs/row that goes to the array and the scans versus the probe, heap
and decompression is not measured [ASSUMED]. `strip` result is a plain in-memory varlena, so `@@` detoasts nothing per token; `OFFSET 0`
keeps the lateral subquery from being flattened (existing pattern).

Wave 0 probe (untimed, allowed before registration; it decides nothing but documents the row shape): on a bench cell,
`SELECT avg(length(lexical_tsv)), avg(pg_column_size(lexical_tsv)), count(*) FILTER (WHERE pg_column_compression(lexical_tsv) IS NOT NULL)
FROM public.document_chunks` for the caller.

### Switch
- Row key `lexical_rescore_match` in (`on`, `off`); session `rag.lexical_rescore_match` (any non-empty value) wins; no row = off; any
  other value reads as off. Read only after the gather loop and only when `v_gather_truncated` (so a complete gather, an unset H, or the
  unbounded paths read nothing new).
- `rag_runtime_settings_known` is rebuilt with every current key plus the new one. Current check, verbatim
  [VERIFIED: 1059_lexical_gather_term_order.sql:39-45]:
```
ALTER TABLE public.rag_runtime_settings DROP CONSTRAINT IF EXISTS rag_runtime_settings_known;
ALTER TABLE public.rag_runtime_settings ADD CONSTRAINT rag_runtime_settings_known CHECK (
  (key = 'lexical_gather_limit' AND value ~ '^[1-9][0-9]{0,6}$')
  OR (key = 'bm25_first_pass_limit' AND value ~ '^[1-9][0-9]{0,5}$')
  OR (key = 'dense_profile_scope' AND value IN ('on', 'off'))
  OR (key = 'lexical_gather_term_order' AND value IN ('pg_stats', 'tenant_df'))
);
```
  1063 adds `OR (key = 'lexical_rescore_match' AND value IN ('on', 'off'))` (name [ASSUMED], planner's choice). Re-running 1044, 1051 or
  1059 re-adds the check without the key: with the row present they stop with 23514 (delete the row, re-run, re-run 1063, put it back),
  the same rule 1059 states.

### In-place rewrite (1051/1059 pattern)
- Loop over `pg_proc` for both function names; skip a body that already carries marker `lexical-rescore-match`; precheck (55000): BM25 body
  carries `lexical-gather-bounded`, `rs-fallback:first-pass` and `halfvec-search`; `hybrid_search_chunks` carries `lexical-gather-bounded`,
  `rs-fallback:gather`, `dense-profile-scope` and `lexical-gather-term-order` (so 1063 needs 1059 first); each patched text counted exactly
  once in `prosrc` before `replace` on `pg_get_functiondef`, then `EXECUTE`; final check that every overload carries the marker.
- Patched texts per function: (1) declaration anchor `  v_gather_parallel text;\n` (exactly once per body: 1048:185 and 1048:810; 1059's
  patch keeps it once) gains `  v_rescore_match boolean := false;`; (2) after the gather loop's `PERFORM pg_catalog.set_config(
  'max_parallel_workers_per_gather', v_gather_parallel, true);` (once per body) the guarded read; (3) the two rescoring lines become
  `CASE WHEN v_rescore_match THEN <new> ELSE <old, verbatim> END`. The executor counts every anchor in the real `prosrc` before writing the
  file (1059 did the same; its summary records no pin broke).
- Keep: SECURITY INVOKER, VOLATILE, `search_path = ''`, `statement_timeout = '15s'`, REVOKE/GRANT unchanged (rewrite keeps them),
  `NOTIFY pgrst, 'reload schema'`, `BEGIN/COMMIT`, header with re-run rules and rollback (`DELETE` the row; to remove code re-run 1048,
  1051, 1052, 1059).

### Feasibility against a gate
- Upper bound of the BM25 p95 cut at H 10000: the whole rescoring, 40.8% (S1) and 43.0% (S3) of server p95. At H 50000 first_pass is
  37.7% of S1 p95 and 31.1% of S3 p95 (it also holds `hit`/`pre0`), so the tail there benefits too.
- A 10% cut of p95 needs ≥ 22.3 ms out of 91.1 ms (S1) / 95.8 ms (S3), i.e. removing ≥ 24-25% of the rescoring time. Plausible given the
  T x L scans and per-lexeme pallocs removed, but [ASSUMED].
- Per token count the gain shrinks at 3 tokens (fewer `= ANY` scans), so a per-token 10% gate risks a FAIL at 3 tokens that says nothing
  about the mechanism. Gate pooled p95 and p50 per cell, and guard each token count against regression.
- Value is conditional: no site sets H today; the gain matters when the owner adopts H 10000 after the real-population eval gate. Because
  results are identical, turning 1063 on needs no eval gate of its own, only RS-1..RS-3.

### Proposed registration (new file `scripts/rag/bench/lexical-rescore-gate.json`, committed alone before any timed run)
| Gate | Rule | Kind |
|---|---|---|
| RS-1 | Identity: every cell, leg, H (10000, 50000), ntok, query: arm ON ids in order and scores equal arm OFF, and OFF equals HEAD (template without 1063, `SKIP_MIGRATIONS=1063`): 0 differences | gate |
| RS-2 | Gain: BM25, S1 and S3, H 10000, 4MB, pooled over 3/9/13 tokens (75 timed calls): p95(ON) ≤ 0.90 x p95(OFF) **and** p50(ON) ≤ 0.90 x p50(OFF) | gate |
| RS-3 | No regression: every other reading (both legs, S1/S3/B3/C3, H 10000 and 50000, per token count, 25 calls): p95(ON) ≤ 1.10 x p95(OFF) + 5 ms (TO-5 form) | gate |
| RS-4 | Report: TSR pooled gain at H 10000; profile of ON at H 10000 (S1, S3) with `lexical-floor-profile.py`; PF-5-style budget reading with ON | report |
| RS-5 | Catalog: md5 of the 1035 and 1036 pinned blocks unchanged in `prosrc`; marker present; config/grants equal to before | gate |
Verdict line `04-60 gate: PASS | FAIL (<ids>) | VOID (<reason>)`. Arms OFF and ON alternate per query rep (OFF, ON, OFF, ON...) in one
session, toggled with `SET rag.lexical_rescore_match`, so drift hits both arms alike; the harness asserts no `lexical_rescore_match` row
and no `lexical_gather_term_order` row/setting before every call (arm P as D-35). If RS-2 fails: recorded, not rerun; 1063 ships with the
switch off only if RS-1 and RS-3 pass (04-56 precedent), else the body is reverted to a header-only file.

## Plan B (04-61): cost fix of the tenant term order — do not write as framed

### The cost (1059)
Helper verbatim core [VERIFIED: 1059_lexical_gather_term_order.sql:69-100]: plpgsql STABLE; `BEGIN ... EXCEPTION WHEN OTHERS THEN RETURN;
END;` around three reads: `rag_lexical_stats_state` (status 'ready'), `sum(lc.chunk_count)` over `rag_lexical_corpus`, and
`CROSS JOIN LATERAL (SELECT COALESCE(pg_catalog.sum(d.df), 0)::double precision AS df FROM public.rag_lexical_df d WHERE d.tenant_key =
p_tenant_key AND d.corpus = 'chunks' AND d.lexeme = t.tok AND ...)` per distinct term. Called once per truncated-eligible call from the
1059 block in `hybrid_search_chunks` (patch text at 1059:119-131), inside `IF v_scope_mode = 'current' AND ... = 'tenant_df'`.

### Why a cost fix cannot pass TO-5
- Same read shape is measured: `rag_bm25_search_chunks` reads state, corpus and a per-token LATERAL df sum on every call (1048:962-990),
  and that role, `stats_reads`, is 0.1 ms at p50 and p95 at S1/S3 and H 50000/10000 [VERIFIED: LEXICAL-FLOOR-BENCH.md tables]. The helper
  adds one plpgsql call and one subtransaction (microseconds [ASSUMED]). Addressable cost ≲ 0.2 ms per call.
- TO-5 misses [VERIFIED: LEXICAL-TERM-ORDER-BENCH.md]: S3/13 580.2 > 406.5 (174 ms over), B3/13 564.9 > 496.5 (68), C3/9 455.6 > 396.8
  (59), S5/3 535.9 > 533.7 (2.2), S5/13 557.9 > 481.0 (77). Cause per the record: S3/13 and S5/13 are query q4 at 13 tokens, whose T runs
  read another first term and cut (S3: T 575-658 ms against P 350-398 ms); the other three are tail drift (C3/9/q2 T runs 303-456 ms).
- T p50 ≤ P p50 in 16 of 18 readings (p50 differences from the table: −28.4 to +4.2 ms): the helper overhead is below the noise.
- Conclusion: a rerun of TO-5 unchanged after the fix would predictably fail on q4 again (≥ 170 ms above the limit). A helper-only micro
  gate would be meaningless for the decision TO-5 governs (whether `tenant_df` may be turned on). **DO NOT WRITE 04-61 as a cost-fix plan.**

### If the owner still wants something here (options, not recommendations to write now)
1. I-2 hygiene only, as a `/gsd-quick` (no bench gate, no claim on TO-5): replace the helper by a `LANGUAGE sql STABLE` function (inlinable,
   no subtransaction) whose guards are state checks: `WITH st AS (SELECT 1 FROM rag_lexical_stats_state WHERE tenant_key = $1 AND status =
   'ready'), n AS (... sum(chunk_count) ...), d AS (SELECT d.lexeme, sum(d.df) FROM rag_lexical_df d WHERE d.tenant_key = $1 AND d.corpus =
   'chunks' AND d.lexeme = ANY ($2) AND ... GROUP BY d.lexeme)` with a LEFT JOIN from the distinct terms for missing lexemes (sum 0, as the
   LATERAL's COALESCE). Identity with 1059: same rows when no error occurs; differs only where 1059 swallows an error (then 1059 returns no
   row and the pg_stats order stays; a SQL function would raise). A guard for every error 1059 can swallow is not knowable, so the plan
   must state that the error-swallowing behaviour changes [ASSUMED]. Low value.
2. Measurement plan (no migration): the tenant order matters at the PF-5 candidate H 10000, where PF-7 reads C3 median 0.173 with the
   pg_stats order. A new registration with the TO-5 rule at H 10000 (S1, S3, B3, C3, S5/C5 optional) answers whether `tenant_df` is
   affordable where it would be used. At H 10000 every call truncates and the rescoring pool is fixed at 2,000 rows, so order-driven work
   should vary less than at 50000 [ASSUMED]. Risk of reading as gate shopping: the record must say the H 50000 FAIL stands and why H moved
   (PF-5 named 10000 after 04-56 registered). Owner decision.
3. A `/gsd-debug` of q4 at 13 tokens (EXPLAIN of each gathered term under P and T: bitmap size, lossy pages, rows per term) is the only
   route to the actual TO-5 cost; it may find a gather-side fix that is order-independent.

## Migration numbers
- `supabase/migrations/` holds 1060 and 1061 header-only and 1062 (04-59) as the highest [VERIFIED: ls of supabase/migrations this
  session]. `grep` for `1063|1064` over migrations, `scripts/ci`, AGENTS.md and the phase directory finds only "ok, 1063 files" in
  04-34-SUMMARY.md (a file count, not a migration) [VERIFIED: grep this session]. Orchestrator confirmed no origin ref names 1063-1066.
- 04-60 → 1063 (`1063_lexical_rescore_match.sql`, slug planner's choice). 04-61 → 1064 only if option 1 is ever written; do not reserve it now.
- Reserve 1063 with a pushed header-only placeholder before the body (1059/1060/1061 precedent); `node scripts/ci/check-migration-numbers.mjs`.

## Re-run chain (where 1063 plugs in) and tests to update
1063 patches both functions after 1059, so it is the new last link wherever 1059 ends a chain. AGENTS.md sentences to edit (all in §6):
- 08xx block: "... 1044, 1046, 1048, 1051, 1052 and 1059 in that order" → "... 1052, 1059 and 1063 in that order".
- Phase 4.4 bullets (1035, 1036, 1043): "re-run 1048, 1051, 1052 and then 1059" → "re-run 1048, 1051, 1052, 1059 and then 1063".
- 1059 bullet: "after re-running 1044 or 1051, re-run 1059" → "... re-run 1059 and then 1063"; "re-run 1051, 1052 and then 1059" → "... 1059 and then 1063".
- Halfvec bullet: "after re-running 1046 ..., re-run 1048, 1051, 1052, 1059 and 1049 (then 0410)" → "1048, 1051, 1052, 1059, 1063 and 1049 (then 0410)"; other "1051, 1052 and then 1059" endings likewise.
- 1051/1052 bullets ("re-run 1051, then 1059"; "re-run 1052, then 1059") → "then 1059 and 1063".
- Identifier filter bullet: "re-run 1026, then 1035, 1036, 1043, 1044, 1046, 1048, 1051, 1052 and 1059;" → add "and 1063".
- New bullet after the 1059 bullet: switch, identity statement, re-run rules (after 1048/1059 or anything re-running them, re-run 1063;
  with the row present 1044/1051/1059 stop with 23514).
- Also "a later redefinition of either function keeps the 1063 marker" in the "newest bodies are 1048" sentences.

Tests pinning chains or strings (update in the same commit as AGENTS.md / the migration):
- `tests/rag/agents-guide.test.ts:990-1018` pins exact strings and counts: "re-run 1048, 1051, 1052, 1059 and 1049 (then 0410)",
  "after re-running 1035, 1036, 1043 or 1044, re-run 1048, 1051, 1052 and then 1059", count 2 of "1046, 1048, 1051, 1052 and 1059 in that
  order", "re-run 1026, then 1035, 1036, 1043, 1044, 1046, 1048, 1051, 1052 and 1059;" [VERIFIED: read this session]. 04-56's summary
  does not mention this file, so check whether 04-56 edited it; it will fail on any of the edits above.
- `tests/rag-db/identifier-document-filter.test.mts:393-407` (chain ends `read('1059_lexical_gather_term_order')`), 
  `tests/rag-db/ingestion-schema.test.mts:266-283` (title list and regex `...|1058|1059)_`),
  `tests/rag-db/phase32-migrations-apply.test.mts:235-236` (number list ends 1059): append 1063 (04-56 precedent: these three failed
  until 1059 was added).
- `tests/rag-db/lexical-cluster-df-search.test.mts:414` re-runs 0932..1048 and checks overloads; it should still pass (1063 adds no
  argument) — run it.
- `tests/rag-db/lexical-gather-term-order.test.mts` (re-run 1059 test compares `prosrc` before/after re-applying 1059 with 1063 applied:
  1059 skips on its marker, so equal) — run it.

## Bench harness reuse
- Cells and data: `lexical-scale-bench.sh mt-build`, `lexical-scale-setup.sh` (`SKIP_MIGRATIONS=1063` for the HEAD template),
  `lexical-floor-run.sh` as the runner model (cells s1, s3, b3, c3; per cell build → stats for every tenant → prep → sweep → profile → drop).
- Cell code: add a `rescore` subcommand to `lexical-scale-cell.py` modelled on `floor` (its `assert_p`, `md5s`, `run`, resumable segments)
  with arms HEAD (warm-up only), OFF, ON; evaluator `lexical-rescore-gate.py` dispatched by `lexical-scale-gate.py rescore` (the `floor`
  and `term-order` dispatch pattern) with the VOID check on the plan file and the registration file against `REG_SHA`.
- Queries and parameters as registered before: tokens `wlbk{(2 qid + x) % 20}` for x < ntok, ntok 3/9/13, qids 0-4, reps 5 (25 timed calls
  per token count, one warm-up per query), caller `o:00000000-0000-4000-a000-000000000000`, BM25 k1 1.2, b 0.75, `p_candidate_limit` 500,
  first-pass bound 1, `p_lexical_limit` 75, TSR `p_dense_limit` 0, work_mem 4MB, H 10000 (gated) and 50000 (identity + RS-3)
  [VERIFIED: scripts/rag/bench/lexical-floor-gate.json]. Client wall time p50/p95 nearest rank.
- Machine settings as 04-57 (PG16, shared_buffers 2GB, fsync off, JIT off, no parallel workers, random_page_cost 1.1). One process at a time.
- Registration discipline: registration JSON alone in its own commit, before any timed run; the record
  `.planning/proposed/scale-rollout/LEXICAL-RESCORE-BENCH.md` quotes the evaluator output verbatim; a FAIL is never rerun.

## Dependencies and waves
- 04-60 touches `hybrid_search_chunks` (TSR rescoring line) and `rag_bm25_search_chunks`; its precheck requires the 1059 marker.
- B (if ever written as option 1) touches only the 1059 helper (and, if it changes the call site, the 1059 block of `hybrid_search_chunks`);
  no text overlap with 1063's anchors, but both rewrite `hybrid_search_chunks`, so they must not run concurrently on one branch.
- Recommendation: 04-60 alone, wave 24, `depends_on: [04-57, 04-58]` (needs the 04-57 profile; 04-58 only for the record). No 04-61 plan.

## Common Pitfalls
1. **Identity broken by a "harmless" rewrite**: changing the sum expression, the q scan, or using `ts_rank`/`ts_match_tq` with a multi-term
   query changes float order or membership. Keep `SELECT pg_catalog.sum(q.idf) FROM q WHERE ...` verbatim except the predicate.
2. **Detoast per token**: writing `c0.lexical_tsv @@ q.tsq` directly detoasts the value once per token when it is compressed or external.
   Always `strip()` once in the `OFFSET 0` lateral.
3. **Off path drift**: the switch must be read only when truncated; otherwise every bounded call pays a settings read and PF-3-style
   pins (1035/1036 blocks) can break.
4. **Settings check without the 1059 key**: 1063 must rebuild the check with all four existing keys plus its own.
5. **Chain tests and AGENTS.md pins**: the agents-guide string counts and the three chain tests fail until updated (04-56 lost a session
   to this).
6. **Arm leakage in the bench**: a leftover `lexical_gather_term_order` row or session value makes the TSR arm read the 1059 helper; assert
   arm P before every call as 04-57 did. Alternating OFF/ON per rep is needed: TO-5 showed 30-50% tail drift between runs at H 50000.
7. **TSR attribution**: do not gate a TSR gain using the profile split; it mixes rescoring with `ts_rank_cd`.

## Validation Architecture
| Property | Value |
|---|---|
| Framework | node:test over PGlite (`tests/rag-db/*.test.mts`, both modes per file); local PG16 bench (Python 3.12 + psycopg2) |
| Quick run | `node --import tsx --test tests/rag-db/lexical-rescore-match.test.mts` |
| Verify set | lexical-rescore-match, lexical-gather-bounded, lexical-gather-default, bm25-first-pass-bounded, lexical-gather-term-order, lexical-leg-bounded-rank, bm25-filter-parity, search-rpc-statement-timeout, dense-profile-scope, halfvec-search, halfvec-profile-scope, the three chain tests, `tests/rag/agents-guide.test.ts` |
| Phase gate | full `tests/rag-db/*.test.mts` (sharded, both modes), `npx next typegen && npx tsc --noEmit -p tsconfig.json`, check-rag-boundary, check-config, check-settings-classification, check-migration-numbers, `npm run test-rag` prechunked and ingest ("All paired differences zero: yes") |

New file `tests/rag-db/lexical-rescore-match.test.mts` (Wave 0, RED first): HEAD capture before 1063 (apply all but 1063, seed, capture,
apply 1063, as 1059's test); off = HEAD on truncated and complete calls, both legs; on = off on truncated calls with fixtures that include
lexemes that are prefixes of other lexemes, a token present in some rows only, weighted (`setweight` A-D) tsvectors, a token absent from
all rows, 3 and 13 tokens, ties in the rescoring key; no leak under truncation with on (restricted group, superseded version, other tenant;
reuse lexical-gather-bounded probes); settings check accepts on/off and rejects others (23514); session wins over row; catalog (marker,
invoker, empty search_path, `statement_timeout=15s`, service_role only, anon/authenticated no EXECUTE); re-run idempotent; precheck 55000
without 1059. The test must have teeth: with the new predicate patched to `l.sv @@ q.tsq OR true` the identity case fails.

## Security Domain
| ASVS | Applies | Control |
|---|---|---|
| V4 Access control | yes | functions stay service_role only; tenant asserted in SQL; no new filter, so tenant/access/profile filters of the gather are unchanged |
| V5 Input validation | yes | tokens already filtered (1048:948); the new text adds no bound parameter and no value enters SQL text |
| V2/V3/V6 | no | — |
Threats: cross-tenant leak via rescoring (Information disclosure) — rescoring only reorders rows already admitted by the gather filter;
covered by the no-leak test with on. Settings tampering — `rag_runtime_settings` RLS on, no policy, service_role only (1044).

## Environment Availability
| Dependency | Required by | Available | Version | Fallback |
|---|---|---|---|---|
| PostgreSQL 16 server | bench | ✓ | `/usr/lib/postgresql/16` | — |
| pgvector extension | bench | ✗ | — | `apt install postgresql-16-pgvector` (04-57 did) |
| Python 3.12 + psycopg2 | bench harness | python ✓, psycopg2 ✗ | — | `apt install python3-psycopg2` (04-57 did) |
| Node 22 + node_modules | PGlite tests, tsc | node ✓ v22.23.5, node_modules ✗ | — | `npm ci --ignore-scripts`; `python3 scripts/ci/fill-tiktoken-cache.py` first |
| Disk for C3 (~18.7 GB) | bench | ✓ 60 GB free | — | — |
No package is added to the repository: no Package Legitimacy Audit needed (apt packages are container-only, as in 04-57).

## Assumptions Log
| # | Claim | Section | Risk if wrong |
|---|---|---|---|
| A1 | The `strip` + `@@` rescoring removes ≥ 25% of the rescoring time (RS-2 10%) | Plan A feasibility | RS-2 FAIL; switch stays off, no harm |
| A2 | `@@` with `quote_literal(tok)::tsquery` matches exactly when `tok = ANY(tsvector_to_array(...))` for these tokens | Mechanism | Identity break; caught by RS-1 and PGlite tests |
| A3 | CTE tuplestores keep toast pointers (so carrying the tsvector saves no detoast) | Merge analysis | Small missed gain (<5%) |
| A4 | Helper subtransaction costs microseconds | Plan B | B would still be ≲ 1 ms, far below the 59-174 ms misses |
| A5 | At H 10000 order-driven work varies less than at 50000 | B option 2 | Option 2 measurement could FAIL like TO-5 |
| A6 | Switch name `lexical_rescore_match` and slug | Switch | Cosmetic |

## Open Questions (RESOLVED)
1. Include the TSR rescoring in 1063? Recommended yes: ts_rank_cd is the shipped default lexical scoring, the mechanism is the same, and
   RS-1/RS-3 cover it; its gain is report-only. Narrowing 1063 to BM25 would drop the 1059 precheck dependency.
   **RESOLVED (2026-12-18, D-36):** both legs. 1063 patches `rag_bm25_search_chunks` and the ts_rank_cd leg of `hybrid_search_chunks`
   (04-60-PLAN.md, design point M1 and must_haves; Task 1 BM25, Task 2 ts_rank_cd after 1059); the TSR gain stays report-only (RS-4 in
   04-62-PLAN.md).
2. What does the owner want for the tenant order: nothing (B dropped), I-2 hygiene quick task, the H 10000 measurement, or a q4 debug?
   **RESOLVED (2026-12-18, D-37):** 04-61 is not written and 1064 is not reserved; the three options are listed in D-37 for the owner, and
   nothing is scheduled until the owner picks one. The bench of plan A is plan 04-62 (not 04-61, which stays the unwritten tenant-order
   plan).

## Sources
### Primary (HIGH)
- `supabase/migrations/1048_halfvec_search.sql` (lines 167-185, 488-672, 800-810, 940-990, 1093-1258), `1059_lexical_gather_term_order.sql` (all),
  1051/1052/1044 grep for touched functions and the settings check.
- `.planning/proposed/scale-rollout/LEXICAL-FLOOR-BENCH.md` (profiles at H 50000 and 10000, H sweep), `LEXICAL-TERM-ORDER-BENCH.md` (TO-5).
- 04-56 SUMMARY/REVIEW (I-2), 04-57 SUMMARY, 04-58 SUMMARY, 04-CONTEXT.md D-35, 04-PLAN-INDEX.md.
- `scripts/rag/bench/lexical-floor-gate.json`, `lexical-term-order-gate.json`, `lexical-floor-profile.py`, `lexical-floor-run.sh`,
  `lexical-scale-setup.sh`, `lexical-scale-load.sql`; tests listed above.
### Tertiary (LOW)
- PostgreSQL internals (detoast behaviour, `strip`, `ts_match_vq` binary search, tuplestore toast pointers): training knowledge, [ASSUMED].

## Metadata
- Cost attribution: HIGH (measured, cited). Mechanism identity: MEDIUM (reasoned from the texts; proven only by the planned tests).
  Gain size: LOW ([ASSUMED]). Plan B verdict: HIGH (two independent measured bounds: `stats_reads` 0.1 ms and the TO-5 miss sizes).
- Valid until: the next change to either function body or to the bench data shape.
