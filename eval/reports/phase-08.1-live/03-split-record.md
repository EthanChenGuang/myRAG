# Phase 8.1 plan 08.1-03: document roles of the medical corpus

This record holds counts and hashes only: no group key, no document name, no question and no text. The split record itself and the lists derived from it stay in the git-ignored private directory `eval/golden/private/medical/`; this plan made no call and no copy to the private bucket (R0-11).

## Task 1: roles per document group

manifest v1 sha256: 909431e0dc8a1df5883b932f9ed2c5d63734bac02e5483feb1d35d4e1c6aaf8b files=790 groups=100 (train 80, test 20)
split record sha256: 6a4162cdd8a98f38167fab7d8c1d7c010a201d395046ac6129efc41958988c97
groups: TRAIN=64 SELECT=16 VERDICT=20
documents: TRAIN=504 SELECT=128 VERDICT=158
no group in two roles: yes
every file in one group: yes
split record fixed before any new item: yes

Notes on task 1 (prose; no check reads these sentences):

- The document groups are the manifest's ATC codes, the groups of the corpus split of 2026-11-26; its strata are the ATC first levels. All 20 test groups are `VERDICT`, unchanged.
- The 16 `SELECT` groups were drawn with seed 20261128: per stratum a share of 16 proportional to its train groups (exact fractions), largest remainders first, ties by key order; inside a stratum the sorted keys were sampled with `random.Random(20261128).sample`. Ten strata got a share; the other 64 train groups are `TRAIN`.
- Two runs of the generator on the same manifest gave the same file hash. The review record of plan 08.1-05 did not exist in the working tree or in the branch history when this block was written.
- The record is not a tool input, and no item's split label was edited (G03-5).
