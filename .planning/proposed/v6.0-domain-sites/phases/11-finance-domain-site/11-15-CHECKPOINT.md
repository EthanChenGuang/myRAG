# Plan 11-15 (2026-12-13): closed with `terminology build recorded`

The owner's words, relayed by the orchestrator at 2026-12-13T17:48Z, were "所有的都按你的推荐来" and "通知子任务，所有的按你的推荐来做。" They choose route (c) for the operator sign-in, so the record reads `dry run: not run (owner's reply no sign-in)`. No Auth call and no call to rag-fin were made.

Other lines in the record:
- `terminology candidate status: DEV only (owner decision 26 (a))`
- `terminology build recorded`

The final automated verify of task 3 passes in full. Task 1's checks pass, and task 2 passes on its not-run branch.

Left open:
- The bucket copies under `terminology/11-15/` were not made, because hosted writes are not allowed. The build files exist only in this container. They can be rebuilt deterministically from the bucket's IATE zip (11c19b38...), the corpus and `terms_build.py` at fa0bf614.
- No SUMMARY.md was written, per the orchestrator's brief.

The sections below record the history of the run.

# Plan 11-15 checkpoint (2026-12-13): build recorded; waiting for the operator sign-in (task 3 step 4)

**State 2026-12-13.** Task 1 is complete (`sources recorded`; `K terms --stage sources` ok). Task 2 is not run (decision 23 (b)). Task 3 steps 1 to 3 are done:
- The owner made the export on the Download IATE page and uploaded the zip. The file was taken with the owner's signed URL: `IATE: file sha256: 11c19b38...`, `IATE closed: 2026-12-13T16:46Z`.
- The corpus was restored from the owner's archive, with a second signed URL. Only the corpus, its checksums and `organisations.json` were taken out; the golden and results files were not extracted. `md-tables` ok; the manifest hash equals the record.
- The owner amended rule G8-3 (2), words "领域选(i)": the export's own domain filter stands for the codes 24/16/40, which the file does not carry.
- Build: 794 Italian-English sets in `s1-iate.csv` (sha256 afc3bc47...). TRAIN only: en 38, it 35, 0 outside TRAIN, 0 golden.
- `K terms --stage build` ok, with the composition and cannot-act lines.
- `build recorded`.

Open:
- (1) Step 4, the operator sign-in. The plan's route needs an Auth admin password reset, and that interface needs the service-role key, which the orchestrator ruled is never used. A route without that key, plus the owner's explicit words, is needed before any call to rag-fin.
- (2) The bucket copies under `terminology/11-15/` are writes and were not made (the brief forbids hosted writes).
- (3) Steps 5 to 7 (dry runs, `G8-8`, candidate status line `DEV only (owner decision 26 (a))`, `terminology build recorded`) follow the sign-in.

The sections below are the earlier state of 2026-12-12, kept for the history.

# Plan 11-15 checkpoint (2026-12-12): waiting for the IATE export (task 3 step 1) and for a read path to the corpus

Branch `exec/11-15`, started from `main` at d18eb8fd463ce1707636472d3b65a88551af59ed (it holds `exec/11-25` at fe7d3464, `exec/11-24` and `exec/11-10`). Record: `eval/reports/phase-11-live/terminology.md`, `prices-11-15.md`, `operations-11-15.md`.

## Owner's answer (verbatim)

Relayed by the orchestrator (session_01X342shLsAZx6PYph2vA7hc) at 2026-12-12T21:38Z; said by the owner in the dispatcher session on 2026-12-12 at about 21:35Z:

> 11-15 决定 23 选 (b)，其余用默认值

Read as: decision 23 (b) (official entries only, no paid call); decision 24 (a) (the owner exports from IATE once); decision 26 (a) (DEV only). Decision 25 is asked only under 23 (a) and is not recorded.

Resume permissions given by the orchestrator under standing authority (the owner may overturn them): read-only access to the finance bucket; pushes of the three scripts to `ops/orchestrator-briefs` (fetch, detached at FETCH_HEAD, commit, push; no force). Still forbidden: hosted writes, spending, deploys, migrations, committing customer data.

## Done in this run

- Decisions 23, 24 and 26 recorded in `terminology.md` with provenance; the four earlier waits taken out. `K decisions --later` ok.
- Target check (`target ok sha256 prefix aac7c337`, saved project list), then three read-only calls, all logged (`11-15 calls logged: 3 of 3`, `K ops-rows` ok).
- `K register --use serve T-07` ok. Lines `source 2: not built (owner decision 23 (b))`, `source 2 reviewed: not used (owner decision 23 (b))`, `IATE export asked: 2026-12-12T21:43Z`.
- `prices-11-15.md`: no price line; `estimate total OS-15-1: $0.00 (owner decision 23 (b): no paid call)`.
- Task 2: not run, by the source 2 line (`K owner-started` accepts it).
- Task 3 step 1: bucket prefix `terminology/` empty at 21:43Z, so `waiting for the owner: IATE export`.
- Scripts on `ops/orchestrator-briefs` at cf68f8d2, under `eval-finance/` (`K on-branch` ok):
  - `terms_build.py`: `iate` and `assemble`, smoke-tested on a synthetic TBX and corpus; its output passed the structural checks of `K terms --stage build`.
  - `terms_route.py`: `versions`, `export` and `dry-run`; it has no apply path.
  - `terms_llm.py`: no provider code; under 23 (b) every command refuses with exit 3. `terms_build.py anchors` and `filter` refuse in the same way.

## What the owner does next (step O-27, a computer, about 20 minutes)

Sign in to IATE (iate.europa.eu) with EU Login. Export once with these filters: languages Italian and English; term type Term; reliability 3 and 4 stars; format TBX. Upload the file in the Supabase dashboard of `myrag-finance`: **Storage**, bucket `eval-artifacts`, folder `terminology/`. Then reply `export uploaded`, or reply `no export`. Never send the file or a password through a chat. If nothing arrives by 2026-12-14T21:43Z, the plan records `IATE: not used (export not received within 48 hours)`. With decision 23 (b) that leaves no importable source, so the plan closes with `terminology build: not built (no source)` and `dry run: not run (no importable source)`.

## Blocked: no read path to bucket objects

The Management API returns object names only. Earlier ops scripts reached object contents with a service-role key revealed through `api-keys?reveal=true`. This session did not fetch one: it grants writes and goes beyond a read-only permission. Two downloads need a read path:

1. The corpus of plan 11-02 (Task 1 step 1, rule G5-13), needed for `md-tables` and the TRAIN counts of `assemble`: `finance-corpus/2026-12-05/carry/corpus-carry.tar.gz` with `finance-corpus/2026-12-05/SHA256SUMS`, or the owner's archive `handoff/1117-inputs.tar.part00`, which also holds the manifest. Plan 11-17 read that archive with a signed URL from the owner.
2. The IATE file under `terminology/`, once it is uploaded.

Either the owner creates signed download URLs for these objects (dashboard: Storage, the object, "Get URL", which the session keeps in process only), or the orchestrator explicitly approves an in-process service-role read for downloads.

## Deviation to note: Task 1 verify under decision 24 (a)

Task 1's automated verify runs `K terms --stage sources`. That check needs an `IATE:` line, either `file sha256: ...` or `not used (...)`, and the `TRAIN documents read` lines. Under 24 (a) both exist only after task 3 steps 1 and 2. Task 1's verify therefore cannot pass before task 3, so `sources recorded` is held back and is not written yet. It is written once the IATE line and the TRAIN lines stand.

## What resumes the plan

1. The owner's reply `export uploaded` or `no export`, or the passing of 2026-12-14T21:43Z.
2. A read path for the two downloads above.
3. With an IATE file taken, the next owner step is the operator sign-in for the dry run (task 3 step 4): the owner approves the permission prompt or types `sign in operator`; `no sign-in` skips the dry run. This needs an Auth admin password reset of the operator account (a logged write the plan lists) and calls to the deployment `rag-fin.laoxiang.app`. Both fall outside the current brief and need the orchestrator's permission.
