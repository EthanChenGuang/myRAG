# ingest-variant-profiles — debug report

status: resolved (switch added; default unchanged, owner decision open)
opened: 2026-12-01
branch: debug/ingest-variant-profiles

## Symptom
On the medical deployment, ingesting 386 PDFs into training org `o:71bd9aa6…` (a fresh personal workspace) wrote, per document, the legacy chunks plus children of the six `med-*` chunking profiles (`med-b-fixed2048`, `med-b2`, `med-c-struct2048`, `med-c2`, `med-d-qrd2048`, `med-d2`). Those were built on 11-26 for the structure comparison in eval org `83d6f698` and are `building` or `ready`. About 108k rows in total, about 81k of them variants. On a Micro database, HNSW inserts make one document's write take 40–55 s, which hits the sidecar callback's 55 s limit.

## Where it happens
`dualWriteProfiles` in `src/lib/rag/ingest/stages/embed-write.ts`. Under an effective `RAG_PIPELINE=v2` it lists `chunking_profiles` and writes every profile that `liveProfilesByDocType` returns for the document's type: every non-legacy profile that is `building`, `ready` or `active`. Each one is cut, embedded for every embedding target and written through `rag_write_profile_chunks` before publish. The tenant is not part of the selection.

## (1) Is it by design?
Yes, as Phase 4 designed it:
- `chunking_profiles` (0406) has the key `(id, doc_type)` and no tenant column. Phase 4 CONTEXT D-21: "one active pointer per document type at deployment level". A profile is global per doc type, not per tenant.
- D-21 also says the new profile is built side by side "(dual-write while building, like Phase 3 D-39)", and activation is refused "while any current document of that type lacks chunks in the target profile". The code comment cites D-23/D-21: "so a new upload is complete in every built profile before it is published".
- AGENTS.md ("documents uploaded while `RAG_PIPELINE=legacy` are not written into non-legacy profiles; under v2 they are answered from their legacy chunks and counted as missing … `npm run rag:rechunk -- --profile <id>` repairs") is the other half of the same rule. Under v2 every upload goes into every live profile. Under legacy nothing is written, and rechunk fills the gap.

So the publish path is meant to write `building` and `ready` profiles on every publish. What the design did not plan for is an experiment profile that serves one tenant. Phase 4 has no tenant scope for chunking profiles, while `rag:rechunk` does take `--tenant`. A comparison run for one eval org therefore taxes every other tenant's uploads (here 7× the rows) until the variants are retired.

## (2) Fix: a switch, default unchanged
`RAG_CHUNKING_PUBLISH_WRITE` (ingest config, `src/lib/rag/ingest/config.ts`):
- `live` (default) keeps today's behaviour: every building, ready or active non-legacy profile of the type.
- `active` makes publish write only the doc type's active non-legacy profile. That profile is still written, so retrieval of a new version stays complete. Building and ready profiles are filled only by `npm run rag:rechunk -- --profile <id> [--tenant <key>]`, which repairs ready and active profiles in place and builds building ones from stored parse output with zero parser calls.

Under `active`, the activation completeness check (D-21) still refuses a profile that is missing chunks for documents published since its build. The operator re-runs `rag:rechunk -- --profile <id>` first. This is the existing repair path and needs no new code. The legacy chunks and the `RAG_PIPELINE=legacy` path are unchanged. An invalid value falls back to `live` with one `[Ingest Config]` warning.

Default: AGENTS.md and the executor brief require every new switch's off state to equal today's behaviour, so the default stays `live`. **Owner decision:** for myrag-medical, set `RAG_CHUNKING_PUBLISH_WRITE=active` and fill the `med-*` variants for `83d6f698` with `rag:rechunk -- --tenant`. Alternatively, retire the variants that lost the comparison, which stops the write under either value. Making `active` the shipped default would be a default-path change and is left to the owner.

Not done, recorded as an option: true per-tenant chunking profiles (a tenant column on `chunking_profiles`, a tenant-aware active pointer, tenant-scoped activation and completeness). That is a schema and retrieval change across 0406/0412/0413 and `hybrid_search_chunks`, not a debug fix.

## (3) Reproduction
`tests/rag/ingest/profile-dual-write.test.ts` (fixture fakes, no database):
- `RAG_CHUNKING_PUBLISH_WRITE=active writes no building or ready variant at publish…`: failed on the old code (2 profile writes instead of 0).
- `RAG_CHUNKING_PUBLISH_WRITE=active still writes the active non-legacy profile…`: failed on the old code (`p-active, p-building, p-ready` instead of `p-active`).
- `an unset or invalid RAG_CHUNKING_PUBLISH_WRITE keeps today…`: guards the default.

RED commit `f65d0a47`, fix `16c1d85a`.
