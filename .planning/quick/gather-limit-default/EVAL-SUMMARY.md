# 1044 gather-limit default: eval SUMMARY (EVAL-PLAN.md)

Verdict: **PASS** (main plan and addendum 1). Cost $0: PGlite fixture only, no network, no real database, no paid call.

## Status found

The run had already happened on `exec/quick-gather-limit-default` (merged into main `e48361dd`). Plan registered at `1e846981a`,
addendum at `c369cb21`, script `53539c74` committed before the addendum run, results at `8864a071`. This session re-ran both
once from main `e48361dd`; the re-run output is identical to the committed JSON (`jq -S` diff empty).

## Numbers (both deployment modes, 571 golden items, prechunked, 686 chunks)

- Main (A no row vs B row `lexical_gather_limit = 50000`): 0 of 1142 calls differ per mode. Largest Sigma 467 (< H = 50000).
  Recall@10 / MRR@20: hybrid 0.7387 / 0.6224, BM25 0.7553 / 0.6595, equal in both arms. Unanswerable with lexical rows 120/150.
- Addendum 1 (BM25 leg; C no rows, D rows fp=1 + gather 50000, E same as session settings): D vs E 0/571, D vs C 0/571 per mode.
  Recall@10 0.7553, MRR@20 0.6595 in every arm.

## Evidence (sha256)

| File | sha256 |
| --- | --- |
| eval-result.json | a4f7703343c8826df739c3720aae0ab6a8b3525d202dc509ce89248c2ef8027a |
| eval-result-bm25-addendum.json | 8cdd6eb9e0d81d9fa3c798b0f8db3a030ce15ce3eb0aea6018a0d63da951fc09 |
| eval-gather-default.mts | e0f72bfbc54d496d392f58c12777617280ca079c8dd97a4f8b24050df7480206 |
| EVAL-PLAN.md | bfc5c73e4a2e08d49bc9c02f437b215f0ad0cb9aba9989cfc8c3180f1a073694 |
| supabase/migrations/1043_lexical_gather_bounded.sql | 3016d763cac8ddf9ff2e89976cfe9638bb9e615c5bf0eadfe6567293d763068c |
| supabase/migrations/1044_lexical_gather_default.sql | 6b68296b040b2289db83ad34c780519f776d2599d9d9d85fedd47f64521ab8fc |
| eval/fixtures/golden.jsonl | d49a43cc291670f8fab704a047694c59810a8c962a0491ba771527aa43ba8eb8 |

## Reproduce (repository root)

```bash
E="env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY"
$E node --import tsx .planning/quick/gather-limit-default/eval-gather-default.mts --out /tmp/main.json
$E node --import tsx .planning/quick/gather-limit-default/eval-gather-default.mts --bm25-addendum --out /tmp/add.json
diff <(jq -S . .planning/quick/gather-limit-default/eval-result.json) <(jq -S . /tmp/main.json)
diff <(jq -S . .planning/quick/gather-limit-default/eval-result-bm25-addendum.json) <(jq -S . /tmp/add.json)
```

Run times here: about 2.5 min and 2 min.

## Gates (this session)

- `npm run typecheck:new`: clean.
- `node --import tsx --test tests/rag-db/lexical-gather-default.test.mts tests/rag-db/lexical-gather-bounded.test.mts`: 74 pass, 0 fail.

## Limits

Identity at fixture scale only: every match count is below the candidate cap (500) and below 50000, where 1036 and 1043 guarantee
identity. It says nothing about the effect at production scale.
