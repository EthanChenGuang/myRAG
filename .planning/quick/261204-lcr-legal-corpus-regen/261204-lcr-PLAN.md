---
quick_id: 261204-lcr
slug: legal-corpus-regen
branch: exec/quick-legal-corpus-regen
base: b7742282
---
# Quick 261204-lcr: regenerate the plan 10-02 legal corpus and back it up

Owner request (orchestrator session): rebuild `eval/golden/private/legal/corpus/` (git-ignored), lost with the 10-02 container.

1. Fetch with the 10-02 scripts (`ops/orchestrator-briefs:eval-legal/`): Normattiva collections, Constitution articles,
   Corte costituzionale dump; Tier C at the exact fetched CELEX of `manifest-public.csv`.
2. Pinned selection, no reselection: `pin.py cands` writes `work/candidates.json` from `tier_a.json` and the B/C/D rows of
   `manifest-public.csv` in group order, so `convert.py` emits the same group ids.
3. `convert.py convert`, `convert.py hist`, `finalize.py` (split by the 10-02 rule; stays private).
4. `pin.py verify`: per row sha256_md / sha256_source against `manifest-public.csv`; matched / differ current / differ historic / missing.
5. Archive md/ + meta/ + manifest.csv + sha256 list; upload to the private `eval-artifacts` bucket (named in plan 10-05)
   of the legal project. No DB write, no migration, no deploy; medical project untouched.
