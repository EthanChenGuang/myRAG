---
status: resolved
trigger: "Medical re-import (quick 261202-rlr): 045318_RCP.pdf and 048946_RCP.pdf ended lease_expired in every round. Find the cause at code level; re-running them writes the medical database, so it is an owner action only."
created: 2026-12-04
updated: 2026-12-04
---

## Symptoms

- expected: both files ingest like the other 226 added files.
- actual: in bcd4c601 and 6f0a214c both ingest jobs ended `failed`, `error_class = lease_expired`, dead-lettered; the sample dry runs of 73c513af ended the same way (retries 4).
- error: `lease expired` (written by the claim function, not by the runner).
- timeline: every round of 08.1-06 and the 2026-12-02 re-import, always under `--runner ray`.
- repro: not reproducible here (medical data and database are out of bounds for this session); analysed from code and the operations log.

## Current Focus
- hypothesis: resolved (code-level cause; data-level confirmation is the owner re-run below).
- next_action: none in code.

## Evidence

- timestamp: 2026-12-04 — `lease_expired` is written only by `rag_claim_ingestion_job` (0423): a job whose `lease_until` passed while not terminal is reclaimed with `retries + 1`, and dead-lettered once `retries > max_retries`. A lease is 120 s and the runner beats every 40 s (`HEARTBEAT_SECONDS`, `rag_heartbeat_ingestion_job`). So each round, the process holding the job stopped beating for more than 120 s without failing the job: it died or hung.
- timestamp: 2026-12-04 — the parse work of the runner does not block its event loop (tiered parsing runs through `asyncio.to_thread`/the pool in `tiered.py`; the fixed chain awaits app callbacks), so a long parse alone keeps beating.
- timestamp: 2026-12-04 — operations log: the 73c513af sample jobs "were killed by the container's memory limit again and again" while about 50 leaked MapWorkers held about 7 GB; 6f0a214c ran with about 30 leaked MapWorkers by its end. The two failing files are the ones still running late in each batch, when the leftovers of earlier passes (one or two Docling-loaded processes per pass, see ray-mapworker-leak) filled memory; an OOM kill of the actor parsing them stops its heartbeat, the lease runs out, the next pass reclaims, and after four retries the claim dead-letters the job.
- timestamp: 2026-12-04 — the leak is reproduced and fixed in ray-mapworker-leak (uv-run worker wrapper and the `__del__` hang in `ProcessJobActor.close`).

## Eliminated

- hypothesis: the heartbeat cannot run during a long synchronous parse. Eliminated: the blocking parse steps run off the event loop.
- hypothesis: the files are refused or fail parsing. Eliminated: a refusal or parse failure is recorded as its own error class (`refused`, `parse_failed`, …), never as `lease_expired`.

## Resolution

- root_cause: the Ray runner's actor processes did not exit (ray-mapworker-leak). Within a batch the leftovers accumulated pass by pass until the container hit its memory limit; the actor working on these two large PDFs was killed, its lease expired, and after the retries the claim function dead-lettered them as `lease_expired`. No separate defect in the claim, heartbeat or parse code was found.
- fix: the runner fix in ray-mapworker-leak (commits 81b10c7e, 4a30b39c). No further code change.
- verification: code-level only; the owner re-run below is the confirmation.
- files_changed: none (see ray-mapworker-leak).

## Owner actions (not executed: writes the medical database)

After the fix is on main, with the owner's go and the compute size the owner chooses:
1. In a fresh operator container, start the sidecar and app as in the 2026-12-02 log, then run one catch-up batch for the same manifest: `npm run rag:backfill -- --tenant <eval tenant> --source manifest:<v2 addition manifest> --root <restored dir> --budget 1.00 --concurrency 1 --runner ray`. The inventory skips the 226 ready files and enqueues the two failed ones.
2. While it runs, record peak memory and the count of `ray::` processes (`ps -eo rss,args | grep 'ray::'`); after it ends the count must be 0.
3. If either file again ends `lease_expired` with no leftover Ray process, record its peak RSS and page count and open a new debug: then the file alone exceeds the container and needs a smaller page slice or a larger container.
4. Close batch 73c513af first (steps in backfill-orphan-batch).
