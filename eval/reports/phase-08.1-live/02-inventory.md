# Phase 8.1 plan 08.1-02: inventory of the medical project, its deployment and golden v1

This record holds counts, names, hashes and switch values only: no corpus text, no question, no answer, no prompt text and no secret value. Secret variables are recorded only as set or not set.

All counts are for the eval tenant, the organisation that the deployment's eval scope names (one of two organisations with documents; the other holds 222 red-team documents and is not counted here). Every call was a read; the operations log `operations-08.1-02.md` has one line per call.

## Step 1: inventory

LIVE-02 step 1 estimate: $0.00 (read; supabase+vercel; items=30; certain; read-only; run=inventory)

documents ready: 789
chunks: 25039
median chunk tokens: 440
doc type: general
baseline ingest pipeline: unified
ingest fingerprints: 2 distinct
chunk language labels: it=25039
effective lexical version: 2 (stale chunks 0)
chunking profiles: legacy=active med-b-fixed2048=building med-b2-fixed2048=ready med-c-struct2048=building med-c2-struct2048=ready med-d-qrd2048=building med-d2-qrd2048=ready
embedding profiles: bge-m3-1024=available ft-a-1024=available ft-b-1024=available openai-3-small-1536=active qwen3-8b-1024=available qwen3-8b-2048=available voyage-4-large-1024=available voyage-4-large-1024-domain=available voyage-4-large-2048=available voyage-finance-2-1024=available voyage-law-2-1024=available
trunk commit: ed1a6d7d94b143ee6709f96ef1ca1895b7d4ea6f
missing migration blocks: none
cli route: blocked
cli route blocked kind: exit 1 missing_server_env
vercel route: session
deployment variables: 31 names (RAG 20)
deployment value RAG_CONTEXT_TAGGING: false
deployment value RAG_DISABLED_STAGES: empty
deployment value RAG_DOC_TRANSLATION: off
deployment value RAG_DOC_TYPE_LLM_DETECT: false
deployment value RAG_DOMAIN_EXPERT_REVIEW: false
deployment value RAG_EMBEDDING_PROFILES: off
deployment value RAG_EVAL_ALLOWED_SCOPES: org:83d6f698-2623-49e5-9188-ad3326198cfa
deployment value RAG_EVAL_ENDPOINT_ENABLED: false
deployment value RAG_EVAL_SECRET: set
deployment value RAG_INGEST_PIPELINE: unified
deployment value RAG_INJECTION_CHECK: off
deployment value RAG_LEXICAL_TRANSLATION: false
deployment value RAG_OPENAI_EMBEDDINGS_VIA: openrouter
deployment value RAG_PARSER_ALLOW_CLOUD: false
deployment value RAG_PDF_IMAGE_CHUNKS: false
deployment value RAG_PIPELINE: v2
deployment value RAG_PRIMARY_LANGUAGE: it
deployment value RAG_QUERY_TRANSLATE: false
deployment value RAG_SOURCE_RECHECK: false
deployment value RAG_SUPPORTED_LANGUAGES: it
generator model family: anthropic
system prompt set: no
site address in force: https://rag-med.laoxiang.app
eval route values: set
SITE-01: in place
SITE-02: gap: grant allow-list not verified
SITE-03: gap: signed-in end-to-end answer not on record
SITE-04: gap: licence column and personal-data screen not on record
SITE-05: in place
SITE-06: gap: first comparison ran on dev questions, not train
SITE-07: gap: ingest incomplete, 789 of 790 files ready

LIVE-02 step 1 actual: $0.00

inventory recorded

## Notes on step 1 (prose; no check reads these sentences)

- Applied migrations were compared with the trunk list of the deployed commit (226 files). Folded setup blocks and migrations applied under bundled history names were matched by number; for the twelve numbers without a history row, the objects each file creates were found in the catalog. Function bodies were not compared; plan 08.1-04 checks grants and ingest completeness.
- All 582 rag functions carry an empty search path.
- The chunking profiles marked building and their variant chunks are left from the set-up of 2026-11-26; the eval tenant's ready chunks are all on the legacy profile.
- The eval route switch reads false, while its scope and secret are set.
- Token counts use the encoding of the ingest code (cl100k_base); chunk text was counted in memory and not kept.
- Lexical switches (dictionary, stemming) are unset on the deployment, so the effective version is 2; every ready chunk is at version 2.
- Step 2 (the restore of golden v1) was first blocked on a credential (see `08.1-02-CHECKPOINT.md`); the owner added it to the session environment on 2026-11-30.

## Step 2: restore of golden v1

LIVE-02 step 2 estimate: $0.00 (read; supabase; items=1; certain; read-only; run=golden-restore)

LIVE-02 step 2 actual: $0.00

## Task 2: counts of golden v1 (stopped at the contract check)

golden v1 sha256: a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f

Notes (prose; no check reads these sentences):

- The restored file is the frozen file of the eval archive, unchanged; it sits in the git-ignored private directory. The corpus manifest was copied unchanged into the same directory.
- Contract validation against the item contract of the repository fails on every line: the frozen file uses the archive's own schema, with no tool label for the split, no provenance and no review state. The counts this task asks for by those three fields cannot be read from the file. See `08.1-02-CHECKPOINT.md`, blocker 3.
