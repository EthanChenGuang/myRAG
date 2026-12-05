# 10-05 checkpoint: OS-05-2 (isolation probes) waits for the owner

waiting for the owner: OS-05-2 (owner-started step, rule V-13)

Branch `exec/10-05-resume`. Record: `eval/reports/phase-10-live/baseline-ingest.md` (tasks 2 and 3), operations in `eval/reports/phase-10-live/operations.md`.

## Done

- Task 2 (OS-05-1) complete, verify passes: G2-3 PASS (694 of 699 ready), version route PASS, `actual OS-05-1: $2.31` (V-11 upper bound), stack stopped.
- Task 3 without paid calls: G2-1 PASS, G2-2 PASS so far, G2-4 PASS (697/697 hashes), G2-5 rows PASS (one tenant key), G2-6 recorded (chunk tokens median 163, 4.15% above 700, headings 86.6%), database 1.29 GB, backup of the corpus archive and the full manifest in `eval-artifacts`.
- Not ingested or not ready: A09 x3 (owner's exclusion: chunk explosion, 33,488 chunks from 480 KB), B161 (`embed_failed` three times), A02 version 3 (`publish_failed`: publish with two superseded versions exceeds 1031's 60 s). Three product defects for the trunk.

## OS-05-2: what is missing

Rule V-13: the ten probe requests (five answers in R through the answer model) are started by the owner, in the owner's own terminal; a session-started result is not accepted (`owner-start breach OS-05-2`). This session runs in a cloud container the owner cannot type into, and the scratch (`env.sh`, `stack.sh`, the corpus) lives only here. The plan's route is a terminal on the prepared checkout with the Management API access and the model keys. Before `probe_g25.py` is written and the commands are printed, the owner picks one:

- (1) The owner's own machine: check out `exec/10-05-resume`, `npm ci`, `rag-sidecar` `uv sync --frozen --extra chunking --extra hidden-text`, `SUPABASE_ACCESS_TOKEN` and `OPENROUTER_API_KEY` in the environment (`P10_KEYS_FROM_API=1`). The session then writes `env.sh`, `stack.sh` and `probe_g25.py` for that machine, and prints the preflight and the four commands.
- (2) A remote-control attach of a folder on the owner's machine to this session, so the owner's own terminal command starts the step.
- (3) End the plan's isolation check differently: an owner decision (the gates then need an amendment).

Cost of the step: about $0.13 (10 question embeddings, 5 short answers), inside the $3.00 of G2-2 ($2.31 used).
