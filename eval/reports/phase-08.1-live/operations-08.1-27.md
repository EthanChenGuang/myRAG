# Plan 08.1-27 operations log

One line per call. Counts, paths and hashes; no text, no secret. Target: Supabase project of the medical site only (the private bucket `eval-artifacts`, prefix `medical/phase-08.1/`). Purpose: the cross-review of golden v1 (owner decision D-57, 2026-12-03); reads of the private bucket are free reads (R0-11 case (a)); uploads follow the upload rule of R0-11 (owner decision D-46, 2026-11-30).

target ref8: e9539992

Listings of the bucket (read calls, nothing written):

- 2026-12-03T10:12:15Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/ (read call, nothing written), status 200
- 2026-12-03T10:12:16Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/benchmark/ (read call, nothing written), status 200
- 2026-12-03T10:12:16Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/ (read call, nothing written), status 200
- 2026-12-03T10:12:17Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/golden/ (read call, nothing written), status 200
- 2026-12-03T10:12:17Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/ (read call, nothing written), status 200
- 2026-12-03T10:12:17Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review/ (read call, nothing written), status 200
- 2026-12-03T10:12:18Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/benchmark/addition/ (read call, nothing written), status 200
- 2026-12-03T10:12:18Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ (read call, nothing written), status 200
- 2026-12-03T10:12:18Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/host-terms/ (read call, nothing written), status 200
- 2026-12-03T10:12:19Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/logs/ (read call, nothing written), status 200
- 2026-12-03T10:12:19Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/ (read call, nothing written), status 200
- 2026-12-03T10:12:19Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/scripts/ (read call, nothing written), status 200
- 2026-12-03T10:12:19Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/sheets/ (read call, nothing written), status 200
- 2026-12-03T10:12:20Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/step2/ (read call, nothing written), status 200
- 2026-12-03T10:12:20Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/subset/ (read call, nothing written), status 200
- 2026-12-03T10:12:20Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/chunks.v1/ (read call, nothing written), status 200
- 2026-12-03T10:12:21Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/scripts/ (read call, nothing written), status 200
- 2026-12-03T10:12:21Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/vectors.v1/ (read call, nothing written), status 200
- 2026-12-03T10:12:21Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/benchmark/addition/docs/ (read call, nothing written), status 200
- 2026-12-03T10:12:22Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/ (read call, nothing written), status 200
- 2026-12-03T10:12:22Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/denoise/ (read call, nothing written), status 200
- 2026-12-03T10:12:23Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/filter/ (read call, nothing written), status 200
- 2026-12-03T10:12:23Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/ (read call, nothing written), status 200
- 2026-12-03T10:12:23Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/ (read call, nothing written), status 200
- 2026-12-03T10:12:24Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/ (read call, nothing written), status 200
- 2026-12-03T10:12:24Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/ (read call, nothing written), status 200
- 2026-12-03T10:12:25Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/denoise/20261201T210807Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:25Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/filter/20261201T150809Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:25Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T101749Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:25Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T102504Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:26Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T124242Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:26Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T131758Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:26Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T133020Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:27Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T140037Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:27Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T141400Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:27Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T142455Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:27Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T143603Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:28Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T144719Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:28Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T145117Z/ (read call, nothing written), status 200
- 2026-12-03T10:12:28Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-ctl/ (read call, nothing written), status 200
- 2026-12-03T10:12:29Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input-p32/ (read call, nothing written), status 200
- 2026-12-03T10:12:29Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input-p33/ (read call, nothing written), status 200
- 2026-12-03T10:12:29Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input/ (read call, nothing written), status 200
- 2026-12-03T10:12:30Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/ (read call, nothing written), status 200
- 2026-12-03T10:12:30Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/ (read call, nothing written), status 200

Downloads:

| UTC time | call | object | sha256 | status |
|---|---|---|---|---|
| 2026-12-03T10:12:39Z | GET | eval-artifacts/medical/phase-08.1/golden/golden-v1.jsonl | a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f | 200 |
| 2026-12-03T10:12:39Z | GET | eval-artifacts/medical/phase-08.1/golden/golden-v1.goldenitem.jsonl | a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 | 200 |
