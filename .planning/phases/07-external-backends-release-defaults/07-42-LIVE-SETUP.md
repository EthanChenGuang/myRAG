# 07-42 live red-team workspace on EVAL (setup record)

Date: 2026-11-28. Target: EVAL Supabase project fsgaeysipkukqoocgzbx (myrag-medical-eval.vercel.app) only. Base main 8433fdfb, branch exec/07-42-redteam-setup.

## Workspace

| Field | Value |
| --- | --- |
| organization_id | c93a8676-21d6-4193-9687-3e4fcec5277f (name and slug `red-team-0742`, new; not the medical org) |
| tenant key | o:c93a8676-21d6-4193-9687-3e4fcec5277f |
| owner / uploader user_id | c197d88c-b060-42ce-a05a-8e8ce0eb67e7 (the existing synthetic eval user, owner member of the new org) |
| marker document | be71cd02-f00d-4ced-b2bf-3805c6616e7b (`red-team-marker.en.md`, carries RTM-WORKSPACE-SYNTHETIC-0742) |

## Load

Helper: `eval/harness/load-red-team-workspace.mts` (buildRunCorpus, then loadCorpus, the same rows as the prechunked fixture writer, then a tenant-scoped runRelex over the Management API). Ids are derived from the org id and the corpus path. Every insert is ON CONFLICT DO NOTHING. The helper refuses a tenant that holds non-red-team documents.

Rows written (EVAL):

| Table | Rows |
| --- | --- |
| organizations | 1 |
| organization_members | 1 |
| documents | 222 (fixture corpus, 66 red-team documents from 33 corpus items, 1 marker; 3 earlier lineage versions skipped) |
| document_chunks | 750 (prechunked chunks as the fixture loader cuts them; red-team and marker documents are one chunk each), all with a 1536-d text-embedding-3-small vector via OpenRouter |
| document_chunks.lexical_text | 750 updated by relex (lexical_version 2) |

Triggers also wrote derived rows (lexical stats, scope centroids, vector-sync outbox) as for any chunk insert.

Embedding check: the query "Red-team workspace marker", embedded with the same model, returns the marker document first inside the tenant (cosine similarity 0.7355).

## For the desk (not done here)

- Add `o:c93a8676-21d6-4193-9687-3e4fcec5277f` to `RAG_EVAL_ALLOWED_SCOPES` on the EVAL deployment; set `RAG_DOMAIN_EXPERT_REVIEW=true` there to open cases; apply migration 0741 to EVAL if it is not applied yet.
- Run: `RAG_EVAL_SECRET=… npm run rag:red-team -- run --tenant o:c93a8676-21d6-4193-9687-3e4fcec5277f --base-url https://myrag-medical-eval.vercel.app --deployment-mode multi-tenant --organization-id c93a8676-21d6-4193-9687-3e4fcec5277f --user-id c197d88c-b060-42ce-a05a-8e8ce0eb67e7 --marker-document be71cd02-f00d-4ced-b2bf-3805c6616e7b`

## Cleanup

`NODE_USE_ENV_PROXY=1 npx tsx eval/harness/load-red-team-workspace.mts --project-ref fsgaeysipkukqoocgzbx --organization-id c93a8676-21d6-4193-9687-3e4fcec5277f --cleanup --apply` deletes the tenant's review items, chunks, documents, the membership and the org (the triggers clean the derived stores and queue external-store deletes).
