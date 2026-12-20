---
status: root-cause-found
trigger: "04-56 bench gate FAIL (TO-5). D-37, 04-56-SUMMARY and 04-56-REVIEW I-2 attribute the two largest misses (S3/13, S5/13) to q4 at 13 tokens: under tenant_df it reads another first term and another cut point. Question: is that by design or a bug?"
base: plan/04-lexical-rescoring 084ae1a16 (branch fix/04-56-to5-q4)
classification: neither a bug nor a cost the design adds. On q4/13 the tenant order runs the same gather as pg_stats (same 13 terms, same cut term, same cut budget, same buffers); the S3/S5 q4 gap in the bench came from how the measurement was taken, not from the order
fix_applied: false (read-only investigation; no product code, gate, registration or threshold changed)
cost: USD 0 (local PG16 16.15 on this container, pgvector from apt; no hosted database, no paid call)
measurements: diagnostic only. They are not a gate run and do not change the registered verdict. `04-56 gate: FAIL (TO-5)` stands.
---

# Debug: 04-56 TO-5, q4 at 13 tokens under tenant_df

## Symptom (as recorded)
`.planning/proposed/scale-rollout/LEXICAL-TERM-ORDER-BENCH.md`: TO-5 (p95 T <= 1.10 x P + 5 ms) misses in 5 of 18 readings. The record and D-37
say S3/13 and S5/13 "come from the same query (q4 at 13 tokens) ... the tenant order reads a different term first, so the gather and the
rescoring visit other rows" (S3: T 575-658 ms against P 350-398 ms). The other three misses (B3/13, C3/9, S5/3) are called tail drift.

## Setup (reproduction)
- PG16 cluster on port 5544 with the bench settings (shared_buffers 2GB, fsync off, jit off, no parallel workers, random_page_cost 1.1,
  work_mem 4MB). Template `MODE=multi-tenant SKIP_MIGRATIONS=1059 lexical-scale-setup.sh lsx_tmpl`, cell
  `lexical-scale-bench.sh mt-build lto_s3 135000 1 0 1` (S3), then the `stats` loop of `lexical-term-order-run.sh` (one tenant, which mt-build
  already builds), then 1059. The cell is 1,726,766,103 bytes, against 1,726,782,487 in the bench record (same shape).
- Query q4 at 13 tokens: `wlbk{(8 + x) % 20}`, x = 0..12, i.e. wlbk8..wlbk19 and wlbk0. H = 50000, TSR leg, p_lexical_limit 75.

## Evidence

### 1. Per-term numbers (S3, caller tenant, legacy profile)
| term | pg_stats freq (most_common_elems) | tenant df (helper) | rows |
|---|---|---|---|
| wlbk19 | not listed (0) | 155 | 155 |
| wlbk18 | not listed | 222 | 222 |
| wlbk17 | not listed | 306 | 306 |
| wlbk16 | not listed | 420 | 420 |
| wlbk15 | not listed | 589 | 589 |
| wlbk14 | not listed | 811 | 811 |
| wlbk13 | not listed | 1136 | 1136 |
| wlbk12 | not listed | 1569 | 1569 |
| wlbk11 | not listed | 2186 | 2186 |
| wlbk10 | 0.02273 | 3032 | 3032 |
| wlbk9 | 0.03003 | 4208 | 4208 |
| wlbk8 | 0.04333 | 5854 | 5854 |
| wlbk0 | 0.6008 | 80995 | 80995 |

reltuples 134,995; tenant N 135,000. The tenant df equals the true row count for every term (one tenant, one profile, one language).
- pg_stats order: the nine unlisted terms (frequency 0) in lexeme order (wlbk11, wlbk12, ..., wlbk19), then wlbk10, wlbk9, wlbk8, wlbk0.
- tenant order: wlbk19, wlbk18, ..., wlbk11, wlbk10, wlbk9, wlbk8, wlbk0.

So the first term differs (wlbk11 against wlbk19), as the record says. But the first twelve terms are the same set and sum to 20,488, below H,
so in both orders all twelve are read complete and the cut falls on wlbk0 with the same budget left (50000 - 20488 = 29512, LIMIT 29513).
The cut term and the cut point are the same. The only order-dependent number is wlbk0's estimate for the rescoring weights:
0.6008 x 134995 = 81,105 (P) against 80,995 (T), a 0.14 % difference.

### 2. Statement-level work (auto_explain, nested, ANALYZE, BUFFERS; one call per arm)
| | P (pg_stats) | T (tenant_df) |
|---|---|---|
| gather statements | 13 | 13 |
| gather shared hits | 153,131 | 153,131 |
| wlbk0 gather (LIMIT 29513) | 131,511 hits, 190 ms | 131,511 hits, 175 ms |
| final rescoring statement | 21,136 hits, 172 ms | 21,136 hits, 160 ms |
| order statements | pg_stats 3,519 hits, 1.6 ms | pg_stats 3,519 hits, 1.6 ms + helper reorder 411 hits, 1.2 ms |
| whole call | 182,968 hits, 575 ms (under auto_explain) | 183,344 hits, 526 ms |

Each term's gather has the same buffer count in both arms. The gather for a complete term does not depend on its position, because
`LIMIT left + 1` never binds when left >= df. The cut term's LIMIT is equal. The work differs only by the helper (+376 buffers, about 1 ms).

### 3. Helper cost (rag_lexical_gather_term_order, 13 terms)
3.4 ms on the first call, 0.4 ms warm. Its df sum is an index scan on `rag_lexical_df_pkey` (4 buffers a term). D-37 took its 0.1 ms
figure from the BM25 `stats_reads` role, not from the helper. The direct reading here is the same order of size.

### 4. Timing (diagnostic, S3, 13 tokens)
- P and T alternated per call, 11 rounds x 5 queries, the first round dropped (50 timed calls per arm), arm order flipped each round and query:

| query | P p50 | P p95 | T p50 | T p95 | distinct results |
|---|---|---|---|---|---|
| q0 | 267 | 319 | 267 | 315 | 1 |
| q1 | 276 | 299 | 276 | 313 | 1 |
| q2 | 282 | 370 | 288 | 334 | 1 |
| q3 | 193 | 261 | 186 | 234 | 1 |
| q4 | 380 | 441 | 382 | 437 | 1 |
| pooled | 278 | 414 | 276 | 395 | |

  "distinct results" counts the distinct md5 values of (chunk_id, lexical_score) in rank order across every P and T call, so the results
  are byte-identical.
- The bench's blocked order replayed (per query P x 6, then T x 6, then U x 6, first call a warm-up): q4 P 362-366, T 359-401, U 596-664 ms.
  This did not reproduce T 575-658 either. That range sits inside this container's U range for q4, but that is a coincidence of numbers and
  proves nothing about the bench run.

## Root cause
The order does not cause the q4/13 misses.
- On the bench's solo shape (S3, and S5 by the same argument: one tenant, one profile, monotone marker frequencies), the pg_stats order and the
  tenant order differ only inside the set of terms that are read complete. The cut term (the commonest, wlbk0) and its budget are the same,
  so the gathered (term, row) pairs, the candidate pool and the rescoring are the same rows with the same buffer counts. "Another cut" in
  D-37 and the SUMMARY is not what happens. "Another first term" is true, but it costs nothing.
- The T time cannot exceed P by more than the helper (about 0.4-3.4 ms). A gap of 180-260 ms in the bench must come from the measurement:
  the arms ran in blocks (P x 6, then T x 6, then U x 6), T always ran right after P for the same query, the five readings for one
  (cell, tokens, query) fall into one short time window, and arm order was never alternated. Anything else on the host during that window
  (the U arm's heavier neighbours, autovacuum after the stats rebuild, checkpointing, a noisy shared VM; not identifiable without the raw
  rows, which are not in the repository) lands on one arm only. Spread inside one arm shows how big that drift is: the record's own
  C3/9/q2 T runs are 303-456 ms for identical calls.
- The same applies to B3/13 (the B3 caller and the second tenant have the same marker frequencies, rot 0, so whole-table and tenant order
  agree on the cut). C3/9 and S5/3 were already called drift in the record.

So this is neither a bug nor a cost the design adds. The candidate causes the brief names were checked and none applies to q4:
- Statistics population: tenant df = true rows for every q4 term (table 1).
- Language array: q4 passes `p_lexical_languages` NULL, so the helper counts every language, and the gather has no language filter.
- `und` count: no `und` rows in the cell.
- Cut estimate formula: GREATEST(count + 1, tenant df) over GREATEST(tenant N, 1). The three arrays stay aligned, because they are reordered
  in one statement with the same ORDER BY. The estimate differs from pg_stats by 0.14 %, and the results are identical.

### Side findings (order-only, not causes of TO-5; no action asked)
- I-1 of the review confirmed in code: the helper counts `und` rows for every listed language, while the gather admits an `und` chunk only
  when its document's language is listed (`c.language = 'und' AND d.language = ANY($14)`). Where `und` chunks are many, the tenant df
  overcounts terms that are common in `und` chunks of unlisted-language documents. That changes only the order, and identity at or below H
  holds whatever the order. `p_lexical_languages = '{}'` makes the gather match nothing, so the helper's `und`-only count is irrelevant.
- The tenant df ignores the request's other narrowing filters (document ids, doc types, dates, scopes, access groups). The order is then
  rarest for the tenant, not rarest under the filter. That is by design (stored statistics, as 0904).

## When the tenant order can be slower (design, analytic; not measured here)
The gather cost of a term is roughly (a) the GIN bitmap for that term over the whole index plus (b) heap rows up to min(filtered matches,
budget left + 1). Heap work totals about H in either order once a call is cut. The index part (a) is per read term and scales with the term's
posting list in the index used. Under P, terms are read in whole-table rarest order, which is also the cheapest index order. Under T they
are read in tenant rarest order. So T pays more when:
- the caller's rare terms are common in other tenants or other profiles (rotated vocabularies, a small tenant in a large shared table: the
  C cells' shape), and
- the index the gather reads is not tenant-prefixed in its posting lists. The plain `lexical_tsv` GIN index holds whole-table postings.
  With the 1045 composite GIN, the tenant_key and profile keys are separate posting lists that are intersected, not a per-tenant
  lexical_tsv list, so it does not remove this cost either.

In that shape T can read more terms before the cut, each with a large whole-table posting list. In exchange it returns the right rows
(TO-3: overlap 0.973 against 0.000 under pg_stats). On the measured C3 and C5 cells this was not visible in p50 (T at or below P in 16 of 18
readings), and C3/13 T p95 was below P. This is the trade the switch exists for.

## Is the switch worth keeping?
Yes, off by default as now. It fixes the multi-tenant isolation reading above H (LS-7, TO-3), and its own cost on the bench shapes is the
helper (about 1 ms). D-37's option 1 (I-2 hygiene) cannot move TO-5 and is low value, as D-37 says. Option 3 (this debug) finds no
order-dependent cost to fix on q4.

## What would change a future reading (proposals only; nothing is run)
- The TO-5 verdict for 04-56 stays FAIL. Re-running the same registration to get a better number is gate shopping and is not proposed.
- A new, separately registered cost gate for tenant_df (its own registration commit before any run, the FAIL above named as standing)
  should alternate the arms per repetition in one session, as 04-62 already registers for RS-1..RS-3, and assert per call that P and T
  return the same rows on solo cells. The owner decides whether to register one.
- D-37's "Why" and the 04-56 SUMMARY / bench record attribute S3/13 and S5/13 to the order ("another first term and cut"). Measured here,
  the cut is the same and the work is the same. A docs correction to those three files is the owner's or orchestrator's call; this
  investigation does not edit them.

## Test draft (not wired; it passes on the current code, because there is no bug to catch)
It pins the finding: when the cut term and the set before it coincide, tenant_df gathers the same pairs as pg_stats. If a future change
made the order alter the cut on a solo population, this test would fail. Shape for `tests/rag-db/lexical-gather-term-order.test.mts`
(both modes, PGlite):

```ts
// Solo population, one profile: Y1..Y9 rare and absent from pg_stats most_common_elems (below the MCE cutoff), Z in 30 rows,
// X in 600 of N = 1000. H = 400 is below sum(all) and above sum(Y*, Z), so X is the cut term in both orders.
// pg_stats order: Y1..Y9 by lexeme, then Z, X. tenant order: Y by df, then Z, X.
// Assert: same rows and scores; gather statement count equal in both arms; X read with the same LIMIT (H - sum(Y*, Z) + 1).
await setSession(db, { 'rag.lexical_gather_limit': '400', 'rag.lexical_gather_term_order': '' });
const p = await lexicalLeg(db, terms);
await setSession(db, { 'rag.lexical_gather_term_order': 'tenant_df' });
const t = await lexicalLeg(db, terms);
assert.deepEqual(t.map(r => [r.chunk_id, r.lexical_score]), p.map(r => [r.chunk_id, r.lexical_score]));
```

## Reproduction commands (this container)
- Cluster: initdb under `/var/tmp/lsg-pg/data` with the settings above, port 5544, socket `/var/run/postgresql`.
- `MODE=multi-tenant SKIP_MIGRATIONS=1059 bash scripts/rag/bench/lexical-scale-setup.sh lsx_tmpl`, then
  `bash scripts/rag/bench/lexical-scale-bench.sh mt-build lto_s3 135000 1 0 1` (about 2.5 min), then
  `psql -d lto_s3 -f supabase/migrations/1059_lexical_gather_term_order.sql`.
- Per-term table, auto_explain per arm (`LOAD 'auto_explain'`, nested statements, analyze, buffers, JSON), the alternated timing loop
  and the blocked replay were run with psql scripts in the session scratchpad. They are not committed: they are diagnostics, not a harness.
