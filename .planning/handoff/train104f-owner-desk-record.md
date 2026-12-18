# Train 104f owner desk record (1063)

Branch `ops/owner-desk-104f` (started at the train head `87e2b3a2`, PR #262). Migration file: `supabase/migrations/1063_lexical_rescore_match.sql`
from the train (plans 04-60 / 04-62). Sites (all multi-tenant). General production `ppvywaxrycaxrtrrditl` is not touched.
Nothing in this desk was executed against any database; counts and states only.

## Dependency

1063 rewrites `rag_bm25_search_chunks` (needs the 1048 body) and `hybrid_search_chunks` (needs the 1059 body, which itself needs
1051 and 1052). Its precheck stops with 55000 ("apply 1048, 1051, 1052 and 1059 first") and its BEGIN/COMMIT changes nothing otherwise.
As read by train 104d's probe (2026-12-18), 1051, 1052 and 1059 are not applied on any site yet.

| Site | Ref | 1063 |
| --- | --- | --- |
| legal | `qxtrsysycjypvnamozzt` | apply only after train 104d (1051 → 1052 → 1059 → 1062, `ops/owner-desk-104d`) is applied and its checks pass |
| finance | `muqcvcufvtfwhmrhqdjc` | same as legal |
| medical | `fsgaeysipkukqoocgzbx` | not applicable yet: lacks 1047, 1048, 1051, 1052 and 1059 (`blocked_1047_1048`, as in 104d) |
| general | `ppvywaxrycaxrtrrditl` | not touched |

## Plan for "执行 104f: legal+finance 1063"

Legal, then finance (stop the site at the first failure and report):
1. Run the 1063 pre-check from `train104f-live.sql` (read only). Every column must read true and `rescore_rows_before` 0; if
   `has_1051`, `has_1052` or `has_1059` is false, stop: 104d is not applied there.
2. Apply `1063_lexical_rescore_match.sql` whole (own BEGIN/COMMIT). Impact: settings CHECK constraint swap and two in-place
   function rewrites, then a schema reload. No row, so both lexical legs run the HEAD SQL text byte for byte.
3. Run the 1063 checks (read only).

No `lexical_rescore_match` row is written. Turning it on is a separate owner decision (bench verdict: plan 04-62).

## Step 1: apply (pending the owner's "执行 104f" in a session, after 104d is applied on that site)
