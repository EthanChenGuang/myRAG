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

One read-only query (`/database/query`, `read_only: true`): `id` and `created_at` of the 699 document rows, for the 36 versions without `effective_from` (purpose `09-25 read`).
Downloads (free reads, private bucket `eval-artifacts`): `legal-eval/10-07/MANIFEST.json` and 12 files of `exp2/` (chunks, document map, misses, rankings, ranks, results, run head, token counts, cl100k token array, baseline vector mask, `cache-arm0-hist.npz`, `cache-arm0-q.npz`), `vectors-baseline.npy` in its 9 stored parts joined in order; the DEV half `legal-golden/v1/dev/golden-v1.dev.jsonl`; the tenant archive and `SHA256SUMS.tenant`.
cached vector files: present (`cache-arm0-hist.npz`, `cache-arm0-q.npz`); no fallback vectors are needed
tenant archive sha256: 8786610b2d344d42dff12528daaf2c87aa2dabf1475c0e82966a4493b20c20ae (equals `tenant-files.md`); after extraction `rules.json`, `alias-seed.csv` and `unit-addresses.jsonl` equal their recorded hashes
`phase9_checks.py inputs`: ok inputs (DEV half frozen; rank and miss files equal the 10-07 record)
`phase9_checks.py export`: FAIL. The helper reads manifest entries by `name`, `path` or `file`; the 10-07 `MANIFEST.json` is a list of entries keyed `key` (`legal-eval/10-07/exp2/<file>`), `sha256`, `bytes`, `source`, `parts`, so the helper finds no entry and names every file "not named". A check by the session outside the helper (each downloaded file's SHA-256 against the manifest entry with the same full key) found all 13 equal; that check is not the registered command and does not stand for it.

plan 09-25 stopped: inputs
(G9A-1: the registered `export` command could not read the 10-07 manifest form; no count existed and no pattern file was written; the stop line was shortened to its registered form `plan <id> stopped: <rule or check>` before preflight, so that `exits` pairs it with the resume line)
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

operations lines: 64 of 64
resume point R25-2: pattern hashes pushed 2026-12-07T09:48Z

## Free readings (in memory, after the pattern hashes were pushed)

run head readings.py: c625f7e95d19e0e9d46ffd14e626db78e4c8052f
run head date_count.mts: c625f7e95d19e0e9d46ffd14e626db78e4c8052f

G9A-2: PASS (10792 of 10931)
G9A-3: reported
G9A-4: reported

### G9A-3 structure (S1 to S8)

| scope | tier | unit sections | other runs | S1 split share | S2 later/unit chunks | S2 later/all chunks | S3 L1 non-empty (split) | S3 L2 non-empty (later) | S4 L1 absent | S4 L2 absent | S6 multi-unit chunks | S7 mid-unit start | S8 sections with a marker | S8 other runs share |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| current | all | 21187 | 6677 | 0.108 | 0.257 | 0.175 | 0.186 | 0.383 | 0.995 | 0.997 | 0.319 | 0.460 | 0.507 | 0.240 |
| current | A | 9937 | 2514 | 0.111 | 0.176 | 0.143 | 0.189 | 0.379 | 0.997 | 0.999 | 0.364 | 0.073 | 0.435 | 0.202 |
| current | A-hist | 0 | 0 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| current | B | 6352 | 1471 | 0.134 | 0.411 | 0.323 | 0.186 | 0.338 | 0.992 | 0.998 | 0.343 | 0.645 | 0.853 | 0.188 |
| current | C | 4898 | 1391 | 0.071 | 0.136 | 0.105 | 0.176 | 0.652 | 0.997 | 0.990 | 0.178 | 0.455 | 0.204 | 0.221 |
| current | D | 0 | 1301 | n/a | n/a | 0.000 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | 1.000 |
| all | all | 36786 | 9942 | 0.089 | 0.199 | 0.145 | 0.179 | 0.377 | 0.995 | 0.997 | 0.298 | 0.386 | 0.430 | 0.213 |
| all | A | 9937 | 2514 | 0.111 | 0.176 | 0.143 | 0.189 | 0.379 | 0.997 | 0.999 | 0.364 | 0.073 | 0.435 | 0.202 |
| all | A-hist | 15599 | 3265 | 0.062 | 0.102 | 0.085 | 0.161 | 0.355 | 1.000 | 1.000 | 0.263 | 0.084 | 0.327 | 0.173 |
| all | B | 6352 | 1471 | 0.134 | 0.411 | 0.323 | 0.186 | 0.338 | 0.992 | 0.998 | 0.343 | 0.645 | 0.853 | 0.188 |
| all | C | 4898 | 1391 | 0.071 | 0.136 | 0.105 | 0.176 | 0.652 | 0.997 | 0.990 | 0.178 | 0.455 | 0.204 | 0.221 |
| all | D | 0 | 1301 | n/a | n/a | 0.000 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | 1.000 |

S5 token distributions (cl100k_base, p50/p90/p99/max):
| scope | chunk | unit section | pieces per split section | L1 before cut | L2 before cut | L1 share cut at 128 | L2 share cut at 128 |
|---|---|---|---|---|---|---|---|
| current | 180/662/736/754 | 141/741/2823/42717 | 2/5/17/2196 | 25/596/703/715 | 168/2378/8907/10165 | 0.301 | 0.530 |
| all | 156/649/732/754 | 139/635/2510/42717 | 2/5/15/2196 | 26/651/710/715 | 101/1911/8907/10165 | 0.325 | 0.475 |

later pieces (all versions): 9121; with a non-empty L1 lead-in: 1510; with a non-empty L2 lead-in: 3442
later pieces whose lead-in is absent and would be inserted (the texts step S25-1 sends): L1 1503, L2 3433, control 3563; of them current: L1 1282, L2 2800

### G9A-4 DEV association (R1 to R5, arm 0 saved rankings; association, not cause)

R1/R2 by gold position class (L1):
| class | n | Recall@10 [95% interval] | unit@10 [95% interval] | doc@10 | MRR | miss rate | report only |
|---|---|---|---|---|---|---|---|
| whole | 153 | 0.859 [0.804, 0.912] | 0.889 [0.837, 0.935] | 0.941 | 0.703 | 0.124 | no |
| first piece | 56 | 0.839 [0.750, 0.920] | 0.946 [0.875, 1.000] | 0.946 | 0.672 | 0.089 | no |
| later piece without lead-in | 23 | 0.913 [0.783, 1.000] | 0.913 [0.783, 1.000] | 0.957 | 0.629 | 0.087 | yes |
| later piece with lead-in | 1 | 1.000 [1.000, 1.000] | 1.000 [1.000, 1.000] | 1.000 | 0.500 | 0.000 | yes |

R1/R2 by gold position class (L2):
| class | n | Recall@10 [95% interval] | unit@10 [95% interval] | doc@10 | MRR | miss rate | report only |
|---|---|---|---|---|---|---|---|
| whole | 153 | 0.859 [0.804, 0.912] | 0.889 [0.837, 0.935] | 0.941 | 0.703 | 0.124 | no |
| first piece | 56 | 0.839 [0.750, 0.920] | 0.946 [0.875, 1.000] | 0.946 | 0.672 | 0.089 | no |
| later piece without lead-in | 7 | 1.000 [1.000, 1.000] | 1.000 [1.000, 1.000] | 1.000 | 0.679 | 0.000 | yes |
| later piece with lead-in | 17 | 0.882 [0.706, 1.000] | 0.882 [0.706, 1.000] | 0.941 | 0.601 | 0.118 | yes |

R3 items with doc@10 = 1 and unit@10 = 0, by class (L1): whole 8, first piece 0, later piece without lead-in 1, later piece with lead-in 0 (total 9)
R4 multi_unit items (30): different sections 30 (Recall@10 0.900)
R5 arm-0 misses: 26; with the gold chunk in a later piece with an L1 lead-in: 0; under L2: 2

A-citation need: 0.319, 0.487
(S6 for current versions; share of the 240 distinct DEV gold chunks that hold two or more top-level units; report only, D-44)

### BM25 simulation of the lead-in (free, report only)

control reproduces arm 1 (same top 10): 292 of 293 items
BM25 with L1 minus BM25 without (n 233): Recall@10 -0.002 [-0.013, +0.006] no difference shown; unit@10 +0.000 [+0.000, +0.000] no difference shown; doc@1 +0.009 [+0.000, +0.021] no difference shown
BM25 with L2 minus BM25 without (n 233): Recall@10 +0.004 [-0.009, +0.019] no difference shown; unit@10 -0.004 [-0.021, +0.009] no difference shown; doc@1 +0.009 [+0.000, +0.021] no difference shown

token counts of step S25-1 (cl100k_base, exact): control 2042430 (3563 texts), L1 968159 (1503 texts), L2 2252450 (3433 texts); superseded chunk texts and questions: 0 (cached vectors present)
arm-0 matrix rebuilt from the stored and cached vectors reproduces the saved arm-0 top 10: 293 of 293 items

### R9-B

as_of: effective (24 of 26 items with version@1 in row R1)
asked version in the candidate set: 26 of 26
history vectors: shown better
R9-B registered values reproduced: yes
R9-B counts: n 26; asked version in the candidate set 26; candidate sets with more than one version of the gold lineage 0; asked version superseded 26; versions without effective_from 36 of 699 (their period starts at the creation date, UTC)
| row | version@1 hits | Recall@10 | unit@10 | MRR |
|---|---|---|---|---|
| R1 | 24 of 26 | 0.442 | 0.885 | 0.646 |
| R2 | 24 of 26 | 0.404 | 0.808 | 0.649 |
| R3 | 24 of 26 | 0.192 | 0.462 | 0.089 |
| R4 | 24 of 26 | 0.442 | 0.885 | 0.710 |
R4 minus R3 (n 26): Recall@10 +0.250 [+0.154, +0.346] shown better; unit@10 +0.423 [+0.231, +0.615] shown better; MRR +0.621 [+0.480, +0.755] shown better
unrestricted single-arm values on the same items: arm0_version@1 0.115, bm25_version@1 0.462, arm0_Recall@10 0.673, bm25_Recall@10 0.712
Weight: 26 items, below the floor of 30, machine-read, a type with a high machine error rate; every number is recorded with its interval and this sentence.

### R9-C

references resolved: 15 of 27
reference leg ref_exact@1: no difference shown
reference leg Recall@10: no difference shown
R9-C registered values reproduced: yes
R9-C values (n 27): arm 0 ref_exact@1 0.741, Recall@10 0.889; arm 0 with the leg (RRF k 60, leg weight 2.0, arm 0 weight 1.0) ref_exact@1 0.852, Recall@10 0.963; paired ref_exact@1 +0.111 [-0.037, +0.259]; Recall@10 +0.074 [+0.000, +0.185]
Weight: 27 items, below the floor of 30, machine-read; every number is recorded with its interval and this sentence.
R9-C: report only; no gain is promised (D-11)

Note on R9-B rows: the asked version and the gold chunks are resolved as in plan 10-07, where only the first evidence of a point_in_time item is resolved at its date; later evidences resolve to the current version, which the period rule leaves out of the candidate set, so Recall@10 of the restricted rows is bounded below 1 on such items. version@1 is read on the first evidence.

### R9-P

proposal agreement: 4 of 26
false proposals: 32 of 267
(product date parser `findDateSpans` of `src/lib/rag/ingest/extractors/dates.ts`, read-only through `npx tsx`; a question counts when its full dates are exactly one distinct date)

## Task 3: step S25-1

What step S25-1 sends: G9A-2 reads PASS and 1510 later pieces carry a non-empty L1 lead-in, so the simulation runs; the cached vector files are present, so no fallback vectors are sent. The texts are the control, L1 and L2 texts of the later pieces whose lead-in is non-empty and absent (all versions, so that the candidate sets of plan 10-07 are served), built by one text builder.
embedding access: held
(checked 2026-12-07T10:00Z with a free authenticated read of the OpenRouter key endpoint through the proxy: HTTP 200; no key read or printed)
egress E-01: allowed
egress E-02: allowed
(the lines `decision 32 (i) E-01` and `decision 32 (i) E-02` of `eval/reports/phase-10-live/README.md` read `yes`, and rows E-01 and E-02 of `egress.md` are verified on 2026-12-04; the step sends chunk text of the same corpus to the same vendor route and model for a private evaluation)

preflight S25-1: ok head=ab4c34cfd6a0e4169e48976064974361c419f240 at=2026-12-07T10:00

run head simulate.py: 570f68f8b8c535f0fb4f36168525a3bfa1972798
paid step S25-1: run (68 calls, one usage line each from the response)
actual S25-1: $0.11
(5,263,039 tokens reported by the responses x USD 0.00000002 = USD 0.10526; the estimate total was USD 0.11, so no over-estimate line)

### Simulation of A (G9A-5 to G9A-7)

S25-1 texts embedded: control 3563, L1 1503, L2 3433; reported tokens are in the usage file
primary pair, RRF with L1 minus RRF without (n 233): control misses 32, gained 0, lost 0, net 0 (needed 4)
| scope | n | Recall@10 | unit@10 | doc@1 |
|---|---|---|---|---|
| overall | 233 | +0.000 [+0.000, +0.000] no difference shown | +0.009 [+0.000, +0.021] no difference shown | +0.000 [+0.000, +0.000] no difference shown |
| type:decision | 30 | +0.000 [+0.000, +0.000] no difference shown | +0.000 [+0.000, +0.000] no difference shown | +0.000 [+0.000, +0.000] no difference shown |
| type:definition | 30 | +0.000 [+0.000, +0.000] no difference shown | +0.000 [+0.000, +0.000] no difference shown | +0.000 [+0.000, +0.000] no difference shown |
| type:multi_unit | 30 | +0.000 [+0.000, +0.000] no difference shown | +0.000 [+0.000, +0.000] no difference shown | +0.000 [+0.000, +0.000] no difference shown |
| type:norm_reference | 27 | +0.000 [+0.000, +0.000] no difference shown | +0.000 [+0.000, +0.000] no difference shown | +0.000 [+0.000, +0.000] no difference shown |
| type:paraphrase | 30 | +0.000 [+0.000, +0.000] no difference shown | +0.033 [+0.000, +0.100] no difference shown | +0.000 [+0.000, +0.000] no difference shown |
| type:point_in_time | 26 | +0.000 [+0.000, +0.000] no difference shown | +0.000 [+0.000, +0.000] no difference shown | +0.000 [+0.000, +0.000] no difference shown |
| type:rule_lookup | 60 | +0.000 [+0.000, +0.000] no difference shown | +0.017 [+0.000, +0.050] no difference shown | +0.000 [+0.000, +0.000] no difference shown |
L2 pair, RRF with L2 minus RRF without (n 233): Recall@10 -0.002 [-0.013, +0.006] no difference shown; unit@10 -0.004 [-0.013, +0.000] no difference shown
dense-only pair L1 (report only): Recall@10 +0.004 [+0.000, +0.013] no difference shown; unit@10 +0.013 [+0.000, +0.030] no difference shown; doc@1 +0.000 [+0.000, +0.000] no difference shown
bm25-only pair L1 (report only): Recall@10 -0.002 [-0.013, +0.006] no difference shown; unit@10 +0.000 [+0.000, +0.000] no difference shown; doc@1 +0.009 [+0.000, +0.021] no difference shown
dense-only pair L2 (report only): Recall@10 +0.000 [+0.000, +0.000] no difference shown; unit@10 +0.000 [+0.000, +0.000] no difference shown; doc@1 +0.000 [-0.013, +0.013] no difference shown
bm25-only pair L2 (report only): Recall@10 +0.004 [-0.009, +0.019] no difference shown; unit@10 -0.004 [-0.021, +0.009] no difference shown; doc@1 +0.009 [+0.000, +0.021] no difference shown
pair on items whose gold chunk is a later piece with an L1 lead-in (n 1, report only): Recall@10 +0.000 [+0.000, +0.000] no difference shown; unit@10 +0.000 [+0.000, +0.000] no difference shown
pair on items whose gold chunk is a later piece with an L2 lead-in (n 17, report only): Recall@10 -0.059 [-0.176, +0.000] no difference shown; unit@10 -0.059 [-0.176, +0.000] no difference shown
consistency: median cosine of the fresh control vector against the stored vector of the same current chunk 1.0000 over 2894 chunks; share at or above 0.99 1.000
control RRF Recall@10 0.837; control dense Recall@10 0.861 (arm 0 of plan 10-07: 0.861)

A: not confirmed by the measurement
lead-in variant L2: no difference shown
A later planning run writes the build plans of A only on `A: confirmed` (G9A-8); the build of CAP-01, CAP-02 and CAP-03 stays unplanned.
G9A-9: PASS

## Step S25-2: upload of the result files (owner go)

Private result files (17; sizes in bytes; paths under `eval/golden/private/legal/`):

| file | bytes | SHA-256 |
|---|---|---|
| `tenant/phase9/inline-markers.json` | 1202 | `8f300e10d50cbaa551a41015b5b2d5448939fe91e46f7742ba3d1c71c1574324` |
| `tenant/phase9/reference-patterns.json` | 1264 | `271b3118853a32519ef1fcb9515ed063f1590c18a661d062562567716098219b` |
| `phase9/private-scripts/make_patterns.py` | 2324 | `aec4e64d74d050294a58e6f3a1f12b067e4474647bceb0ea99d6c5feeb2765e6` |
| `phase9/preflight/preflight-S25-1.txt` | 95 | `ef5aa2829f5ba5bbe23635d02bfea205b12a79846b3fbd9d4ed8bab6db4bc9d8` |
| `phase9/calls.jsonl` | 5667 | `0927c5481050f04b84f272b0c5e195d6d98793b06ba9733559ebcae2e66bfef4` |
| `phase9/work/doc-created.json` | 63543 | `d2bf81a4d8b0977a83aae29b8cb730a35439040719cc22e76edd43620785dcb5` |
| `phase9/work/date-count-run-head.txt` | 41 | `33daac76d4484f412711cfedcae1953be1e01790bc0cd62ecc919ea7abf30e5e` |
| `phase9/work/readings/m0-built.npy` | 144 | `cc14cb3fe6cab8249589170c59677cb135d28097b80e09876ed4f27471782e0f` |
| `phase9/work/readings/record-lines.md` | 6728 | `2fbce508a19ae057f339f821b1ed04aee9e1744312009a76e3b90abbb2b3e328` |
| `phase9/work/readings/run-head.txt` | 41 | `33daac76d4484f412711cfedcae1953be1e01790bc0cd62ecc919ea7abf30e5e` |
| `phase9/work/readings/s25-1-plan.json` | 58048 | `5dd36880b445328491385d46f7222084159eb6e845c3991384106b3b3c1addaf` |
| `phase9/work/readings/s25-1-tokens.json` | 135 | `5e2b0f7203c5817b5a34474b685fd3bf01b9e1769e056b3a9b4f8f91be6fa456` |
| `phase9/work/sim/record-lines.md` | 3127 | `513729f5806d4f0eb303a89d8dff588181d73bae421b6bc8e6e6ca6f5cd36829` |
| `phase9/work/sim/run-head.txt` | 41 | `de565fa0a66f57a7696485c14f7bc9fa940c343107583f2870cc039431f1356b` |
| `phase9/work/sim/vec-L1.npz` | 9246950 | `79ba592601b324408c5a9f67a49e6cc816994f44b7e2b8edbc2afe953232e600` |
| `phase9/work/sim/vec-L2.npz` | 21120310 | `f5613057eca26ad34b03d8eadd8f06e0355cd80244cbb9b0c654a72d230dec34` |
| `phase9/work/sim/vec-control.npz` | 21920070 | `e90bc39176593938731d65c924fef3318c558ff5698a3cc8b2087b51a58b8c1d` |

The downloads of plan 10-07 (already in the bucket under `legal-eval/10-07/`) and the DEV half are not listed; they are re-downloaded for free.
waiting for the owner: go S25-2

## What the result cannot show

Whether naming the unit in a citation matters to a reader (no answer is generated and no reader is asked); the effect behind a reranker; the effect of re-cutting (a real lead-in takes room in the chunk); the ordering of inserted numbers (CAP-01); anything on another corpus; anything the machine-read golden set gets wrong. Gold quotes are under 60 words and never span pieces, so an answer that needs two pieces is not in the set. The DEV association of G9A-4 is an association, not a cause: long sections are split and long sections are also harder.

R9-B: 26 items, below the floor of 30, machine-read, a type with a high machine error rate; every number is recorded with its interval and this sentence.
R9-C: 27 items, below the floor of 30, machine-read; no gain is promised (capability C is confirmed by the baseline on 3 misses only, D-11).

answered: go S25-2 (owner, 2026-12-07T10:10Z)
target check before the upload: passed 2026-12-07T10:10Z (sha256 prefix aa0159ea); the prefix `legal-eval/09-25/` was empty before the upload
upload: made (17 files, owner go 2026-12-07T10:10)
The 17 files of the table above and `MANIFEST.json` (key, SHA-256, bytes, source per file) went to `eval-artifacts/legal-eval/09-25/` with no upsert: 18 uploads, all HTTP 200, one operations row each (purpose `09-25 upload`). Round-trip check: the 14 files under 5 MB were downloaded again; 13 equal their manifest SHA-256. The fourteenth is `phase9/calls.jsonl`: the private call log is appended by every call, so the uploaded copy holds the log as it stood during the upload, not the state hashed into the manifest just before it. The 3 vector files (over 5 MB) were not downloaded again.
