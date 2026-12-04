# Phase 10 (Legal): tenant-file record (plan 10-10)

No corpus text, key value, title, heading wording, pattern text or attribute value is in this file: counts and SHA-256 only. The tenant files live under `eval/golden/private/legal/tenant/` (git-ignored) and in the private bucket `eval-artifacts` of the legal project. Nothing in this plan was saved to any organisation.

Corpus: `legal-corpus/2026-12-04/` from the private bucket, both checksum levels OK (md/ 699 files, manifest 699 rows, 677 distinct `source_key`).

## Task 1: attribute schema and attribute import file

Registration proof (rule V-12): `phase10_checks.py pushed` ok, 2026-12-04, gates commit `b4d3d73c`.
registered before run

Built by `tenant_files.py attributes` (script on `ops/orchestrator-briefs` under `eval-legal/`) from the side files `meta/<group>.json` of plan 10-02, every document (a key is the identifier of a public act, not a fitted value). Definitions: the 11 of TERMINOLOGY.md 6.3 (four `code` keys with `in_identifier_index`; `act_type`, `act_year`, `issuer`, `source` filterable; `act_type`, `act_date`, `short_title` in the header). Values cut to 200 characters. Validated with `AttributeDefinition` and `AttributeImportRow` of `rag-sidecar/src/rag_sidecar/contracts/templated.py` (check helper `attributes`).

| File | Rows | SHA-256 |
|---|---|---|
| `attribute-schema.json` | 11 | `9a0f0e15cdb5318d0cfe02394a06c3270f64bf3cd94c96b81d1ecddea6ea8bf8` |
| `attributes.jsonl` | 677 | `020b900a1b0139f49f386bd557c64b84c7f6987f34babf18c47a8a1f467d1424` |

attribute definitions: 11
attribute rows: 677 of 677 source keys
attribute rows invalid: 0

## Task 2: identifier patterns (partial: route calls waiting)

`identifier-patterns.json` written in the shape of `eval/fixtures/identifier-patterns.json` with the six candidates of TERMINOLOGY.md 6.4, names `key form 1` to `key form 6`, SHA-256 `9f07c61c83fd52c8be5e017fd212a508a0f09c7602c7cb6506f60500751b96aa`. Five seeded samples (seed 20261128, at most 10,000 characters each) of TRAIN-split Markdown: samples 1 and 2 national acts (tier B), sample 3 an EU act, samples 4 and 5 Constitutional Court decisions; kept under `tenant/samples/`.

Decision 41: `phase10_checks.py decisions 41=a` ok. Start check (rule G16-12): `stop-answers --plan 10-10` ok, output saved as `tenant/start-check.txt` (`ok stop-answers`).

Local pre-check (not the route, no network): the application's own `checkIdentifierPattern` (static checks and probe worker of `src/lib/rag/identifiers/`) accepted all six patterns with no finding, and `runPatternInWorker` gave these match counts on samples 1 to 5. "Not an act of the corpus" counts matches whose number and year are not those of any act in the side files (an act cited from outside the corpus is counted there too).

| Pattern | Local check | Matches per sample (1-5) | Not an act of the corpus (1-5) |
|---|---|---|---|
| key form 1 | accepted | 0, 0, 0, 0, 0 | n/a |
| key form 2 | accepted | 0, 0, 0, 0, 0 | n/a |
| key form 3 | accepted | 0, 0, 0, 0, 0 | n/a |
| key form 4 | accepted | 1, 0, 0, 0, 0 | 1, 0, 0, 0, 0 |
| key form 5 | accepted | 0, 0, 1, 0, 0 | 0, 0, 1, 0, 0 |
| key form 6 | accepted | 0, 0, 0, 1, 27 | 0, 0, 0, 1, 24 |

Earlier attempt (2026-12-04T13:57Z): the deployed site did not serve the route yet (405, `x-matched-path` `[id]`); one call, no answer kept. The orchestrator then put train 69 (main `036062be`) live on the site (deployment `dpl_B4QZK257`, READY), after which the route answered 401 without a session.

Route tests 2026-12-04T15:36Z on `https://rag-leg.laoxiang.app` (the deployed site, same code; no local process), organisation L, operator account signed in with a fresh password set through the Auth admin interface (owner approved at the permission prompt) and a password grant; the token was held in a 0600 scratch file and deleted after the calls. 30 calls (6 patterns x 5 samples), each answer saved unedited as `tenant/pattern-tests/<p>-<s>.response.json`; all 30 answered HTTP 200 with `success` true, `truncated` false, and no saved pattern of the workspace was tested (`tested.pattern_ids` empty).

pattern tests made by: session, operator account (test route only, nothing saved)

The route merges overlapping matches and the built-in rule wins on the same span, so "draft matches" are what a pattern adds beyond the built-in identifier rule. Built-in matches per sample (the same in every call except where a draft span overlaps): 55, 176, 60, 58, 82. Draft spans equal the local pre-check spans, except two that the built-in rule already covers (pattern 4 sample 1, pattern 5 sample 3). "Not an act of the corpus" counts draft matches whose number and year are not those of any act in the side files, as in the pre-check.

| Pattern | Route | Draft matches per sample (1-5) | Not an act of the corpus (1-5) |
|---|---|---|---|
| key form 1 | accepted | 0, 0, 0, 0, 0 | n/a |
| key form 2 | accepted | 0, 0, 0, 0, 0 | n/a |
| key form 3 | accepted | 0, 0, 0, 0, 0 | n/a |
| key form 4 | accepted | 0, 0, 0, 0, 0 | 0, 0, 0, 0, 0 |
| key form 5 | accepted | 0, 0, 0, 0, 0 | 0, 0, 0, 0, 0 |
| key form 6 | accepted | 0, 0, 0, 1, 27 | 0, 0, 0, 1, 24 |

patterns accepted: 6 of 6
patterns saved to a tenant: 0
identifier pattern file sha256: 9f07c61c83fd52c8be5e017fd212a508a0f09c7602c7cb6506f60500751b96aa (unchanged: no pattern rewritten or dropped)

## Task 3: section rule set, header template, Phase 9 files

Written from the heading lines of TRAIN-split Markdown only (heading shapes counted per tier by `tenant_files.py heads`). `rules.json`: one section rule set bound to doc type `contract_legal`, 10 heading patterns (container levels 1 to 5 and the article level 6), flags `u`, `skip_toc` true, no boilerplate rule. `header-template.txt`: 38 characters, the three keys flagged `in_header`.

| File | Rows | SHA-256 |
|---|---|---|
| `rules.json` | 1 rule set, 10 patterns | `76d82f1ada3cffafe9000a4baa8e78c3ee824b1c9baf9ae2018366fb964c2d6b` |
| `header-template.txt` | 1 | `252979b6c41591e4415e48b670f8a993618537c2492bc509062969fe6a969458` |

Target check: tenant key `o:<L>` hashes to `c64e3ce0...f36f` (organisation L of site.md); the project is the legal one, neither off-limits reference. Dry run 2026-12-04T13:24:09Z from this checkout, which holds no `.env*` file, with `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant RAG_SECTION_RULES=on RAG_INGEST_PIPELINE=unified` on the command line, the actor the operator account (admin of L), the legal project's URL and keys in the process only (the service key injected by the session proxy). The command's environment loader also requires `OPENAI_API_KEY` to be set; a placeholder value was given (no model is called by a dry run). Output saved unedited with its exit code as `tenant/rules-dry-run.txt`: `section rule sets: create 1, replace 0, unchanged 0, kept 0`, `report only: nothing was written`, no refusal line.

rule set dry run output sha256: 3fd02605297b079c53ba6fc42c5af2e5664adb73efa8012aecb8f425f5c841b7
rule set dry run: exit 2, invalid entries 0
conformance (scratch estimate): 0.76 (22 of 29 sampled TRAIN documents with article units; 33 of 40 overall, seed 20261128, 10 per tier A to D; tier D has no article units)

Phase 9 files (`tenant/phase9/`; nothing reads them):

| File | Rows | SHA-256 |
|---|---|---|
| `unit-addresses.jsonl` (per document: each unit's address in the Normattiva and NIR spellings, per-article validity where the source gives it, version validity) | 677 | `1b8f5901d101d738e5e0138bd6920e18cb2cccc39cfb79f35af1203135eab9dc` |
| `alias-seed.csv` (document key, short citation forms, customary name) | 677 + header | `3cb7e70cf1103e48a47f65e3080678ef099850cae41f555894a1668f2aac3037` |
| `validity-fields.csv` (per manifest row: which of `version_date`, `version_rank`, `effective_from`, `effective_to` an import would carry) | 699 + header | `a92caa0f4f036fabb80ddfb3d49d65accc14619fc9a62fa27bbcc7d5a33b81c4` |

Phase 9 files prepared: 3
Phase 9 arms run: 0
hand-off note: none

Private bucket: the tenant directory as `eval-artifacts/legal-tenant/2026-12-04/legal-tenant-2026-12-04.tar.gz` with `SHA256SUMS.tenant`; first upload 2026-12-04T13:25Z (SHA-256 `adb26521...4a2f`), replaced after task 2 at 2026-12-04T15:38Z with the 30 route answers added (55 entries, SHA-256 `8786610b2d344d42dff12528daaf2c87aa2dabf1475c0e82966a4493b20c20ae`, download re-checked). Script: `eval-legal/tenant_files.py` on `ops/orchestrator-briefs`.

tenant files recorded
