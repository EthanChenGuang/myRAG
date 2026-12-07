# Phase 9 live measurements (plan 09-25)

Live record of plan 09-25 under rules G9A-1 to G9A-9, readings R9-B, R9-C, R9-P and vocabulary rules V9-1 to V9-6 of `09-GATES.md` (phase directory `.planning/proposed/v6.0-domain-sites/phases/09-structure-time-reference-capabilities/`). Counts, metrics, hashes, spend and readings only; no question, quote, corpus text, pattern, alias, key or plain project reference. Downloads, the DEV half, vectors, rankings, pattern files and the private call log stay under `eval/golden/private/legal/phase9/` and `eval/golden/private/legal/tenant/phase9/` (git-ignored), the session scratch directory and, only on the owner's go, the private `eval-artifacts` bucket of the legal pre-launch project.

## Task 1: scratch packages

branch start: 8609f6dcc4686e2db7ec4d3b213e229fde0540e6
registration (`phase9_checks.py registered`): ok registered

Checkpoint (D-48, T-09-SC): the three scratch pins `numpy==2.2.6`, `tiktoken==0.9.0`, `snowballstemmer==2.2.0` wait for a human check before any install.
packages verified: orchestrator (citing plan 10-07, same pins, eval/reports/phase-10-live/baseline-eval.md), 2026-12-07T09:21
answered: packages verified (orchestrator, 2026-12-07T09:21Z)

## Task 2: setup and inputs

target check: passed 2026-12-07T09:22Z (sha256 prefix aa0159ea)
Reference source: the assignment named no environment variable for the plain reference; the session put it in its own process environment as `LEGAL_REF` after matching the SHA-256 prefix of the proxy's storage host to `aa0159ea` locally. It is in no file.

Downloads (free reads, private bucket `eval-artifacts`): `legal-eval/10-07/MANIFEST.json` and 12 files of `exp2/` (chunks, document map, misses, rankings, ranks, results, run head, token counts, cl100k token array, baseline vector mask, `cache-arm0-hist.npz`, `cache-arm0-q.npz`), `vectors-baseline.npy` in its 9 stored parts joined in order; the DEV half `legal-golden/v1/dev/golden-v1.dev.jsonl`; the tenant archive and `SHA256SUMS.tenant`.
cached vector files: present (`cache-arm0-hist.npz`, `cache-arm0-q.npz`); no fallback vectors are needed
tenant archive sha256: 8786610b2d344d42dff12528daaf2c87aa2dabf1475c0e82966a4493b20c20ae (equals `tenant-files.md`); after extraction `rules.json`, `alias-seed.csv` and `unit-addresses.jsonl` equal their recorded hashes
`phase9_checks.py inputs`: ok inputs (DEV half frozen; rank and miss files equal the 10-07 record)
`phase9_checks.py export`: FAIL. The helper reads manifest entries by `name`, `path` or `file`; the 10-07 `MANIFEST.json` is a list of entries keyed `key` (`legal-eval/10-07/exp2/<file>`), `sha256`, `bytes`, `source`, `parts`, so the helper finds no entry and names every file "not named". A check by the session outside the helper (each downloaded file's SHA-256 against the manifest entry with the same full key) found all 13 equal; that check is not the registered command and does not stand for it.

plan 09-25 stopped: inputs (G9A-1: the registered `export` command cannot read the 10-07 manifest form; no count exists, no pattern file is written)
plan 09-25 resumed after: inputs (orchestrator, 2026-12-07T09:47Z)
Helper fix `5d449deb6` (quick session, "phase9_checks export reads the 10-07 manifest key form") merged fast-forward; self-test passes; `registered`: ok.
`phase9_checks.py export --dir <download> --require` (chunks, document map, rankings, ranks, misses, baseline vectors and mask, both cached vector files): ok export
G9A-1: PASS

golden v1 human review: none (Amendment 1, owner decision 47)
G3-5 machine errors: high (point_in_time)

## Pattern hashes (before any count)

section heading patterns sha256: 76d82f1ada3cffafe9000a4baa8e78c3ee824b1c9baf9ae2018366fb964c2d6b
inline marker patterns sha256: 8f300e10d50cbaa551a41015b5b2d5448939fe91e46f7742ba3d1c71c1574324
reference patterns sha256: 271b3118853a32519ef1fcb9515ed063f1590c18a661d062562567716098219b
The two new files are written by a private generator (it holds patterns, so it is not copied to the ops branch) from the tenant rule file (its suffix order) and the alias seed of plan 10-10; a second write is byte-identical. Three inline marker levels, one capture group each; the reference file holds the unit forms and names the alias seed as the document form beside one number-and-year form.

operations lines: 30 of 30
resume point R25-2: pattern hashes pushed 2026-12-07T09:48Z
