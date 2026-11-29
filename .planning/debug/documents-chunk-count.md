---
status: investigating
trigger: "medical (rag-med.laoxiang.app, dpl_8TYpA42PirYrQBDAgndwZVJqyExu): owner opens Medical Team 1 (about 1054 documents, 167k chunks); /api/documents logs dozens of `Error counting chunks for document <id>: { message: '' }` in the same second"
created: 2026-11-29
updated: 2026-11-29
mode: find_and_fix
evidence_sources: "code at a41aac37; node_modules/@supabase/postgrest-js 2.76.1 (PostgrestBuilder.js); reproduction in tests/rag/documents-chunk-count.test.ts. No live system was queried."
---

# Debug: document list shows 0 chunks / status unknown on a large workspace

## Symptom

`src/app/api/documents/route.ts` (`listDocuments`) mapped every listed entry through `Promise.all`, and each entry sent its own
`document_chunks` `select('*', { count: 'exact', head: true })` request. For about 1054 documents that is about 1054 HEAD requests
fired at once from one function instance. Dozens came back with `{ message: '' }`; those documents were listed with
`chunk_count: 0` and `status: 'unknown'`.

## Reproduction

`tests/rag/documents-chunk-count.test.ts` wraps the PGlite admin so a count request beyond a pool of 8 in-flight requests answers
the way PostgREST does when it cannot serve one: an error status with an empty body. On a41aac37 the 60-document case lists most
documents as `chunk_count: 0, status: 'unknown'`, in both deployment modes.
