# 261203-dsp Docling sidecar in production: investigation findings

Planning only. Nothing deployed, no env var changed, no DB write, no secret read. Env vars below are NAMES (values only where plain, non-secret switches).

## Sites (Vercel team chenguangregis-gmailcoms-projects)
| Site | Vercel project | Supabase | RAG_INGEST_PIPELINE | RAG_PARSER_ALLOW_CLOUD | RAG_PARSE_ROUTING / RAG_INGEST_ASYNC | RAG_SIDECAR_URL/SECRET | PDF parse today |
|---|---|---|---|---|---|---|---|
| prod | myrag | ppvywaxrycaxrtrrditl (eu-west-1) | unified | unset (default true) | unset (fixed / off) | not set | LlamaParse (LLAMA_CLOUD_API_KEY set, RAG_PARSER unset = llamaparse). DB: 1 PDF, parser_used=llamaparse, ready |
| medical | rag-med | fsgaeysipkukqoocgzbx (eu-west-1) | unified | false | unset (fixed / off) | not set | NONE on the live site: llamaparse refused by cloud guard, docling `not_configured` -> `no_parser_available`. Corpus (1,387 ready PDFs, parser_used=docling) was bulk-ingested from a session container with a local Docling, not via the site |
| legal | rag-leg | (none yet) | no env vars at all | - | - | - | not live |
| finance | no Vercel project | - | - | - | - | - | not live |

Medical DB PDF failures (read-only counts): embed_failed 121, aborted 30, null reason/parser 22, publish_failed 3 -- these are batch-ingest failures, not parse failures. Vercel runtime logs: Hobby plan keeps 1 h, so no historical log evidence.

## Root cause of "online PDF parsing fails"
Medical site: unified pipeline + RAG_PARSER_ALLOW_CLOUD=false + no RAG_SIDECAR_URL/RAG_SIDECAR_SECRET => parser chain (src/lib/rag/ingest/parsers/chain.ts) has no usable parser for PDF => run fails `no_parser_available`.

## Config-only or pipeline switch?
CONFIG-ONLY for myrag and rag-med (both already unified). Docling is used only by the unified chain (legacy writers never call the sidecar). No async/worker needed: with RAG_INGEST_ASYNC=off a parse polls up to RAG_PARSE_POLL_BUDGET_MS (default 45000, max 55000) then yields `parse_pending`; the browser client (src/components/ui/ingest-resume.ts) calls POST /api/rag/ingest/{id}/resume until settled; the sidecar keeps the job (TTL 3600 s, in-process temp dir). Vercel maxDuration 60 s fits.
- myrag: adding the sidecar makes Docling only a FALLBACK (chain = RAG_PARSER (llamaparse) -> llamaparse -> docling; profiles invoice_receipt/scanned_image prefer docling). Making Docling primary needs RAG_PARSER=docling (ingestion-side setting, classified `reparse`) -> owner decision.
- rag-leg/finance: need full site setup first (out of scope).

## Sidecar facts (rag-sidecar/)
- Image: `docker build --target docling rag-sidecar` (models baked, offline), port 8000, non-root, HEALTHCHECK /health. /ready returns 503 if secret missing (<32 chars) or docling artifacts missing.
- Auth: header x-sidecar-secret == RAG_SIDECAR_SECRET (min 32 chars) on all /v1 routes. App sends file as `input.bin` (filename never sent).
- Parse-only env (worker off): RAG_SIDECAR_SECRET; optional RAG_SIDECAR_PARSE_WORKERS (1), RAG_SIDECAR_PARSE_QUEUE (8), RAG_SIDECAR_PARSE_TTL_SECONDS (3600), RAG_SIDECAR_MAX_UPLOAD_MB (20), RAG_SIDECAR_PAGE_CAP (300). Keep RAG_INGEST_WORKER off -> sidecar holds NO Supabase credentials.
- Sizing: ~4 GB RAM, 2 vCPU, 1 parse worker. Must be always-on (jobs in process memory; scale-to-zero loses pending jobs and adds model-load cold start).
- App side: RAG_SIDECAR_URL (query-side in settings-classification -> no fingerprint change), RAG_SIDECAR_SECRET.
- App upload limit 10 MB (src/app/api/upload/route.ts); uploads pass through the Vercel function body (no signed upload), so the Vercel 4.5 MB body limit is a pre-existing limit to check in verification.

## Region / hosting
Vercel functions: dub1 (vercel.json), not iad1. Both Supabase projects eu-west-1. Host in Western Europe.
| Option | Region | Monthly (verify at decision time) | Notes |
|---|---|---|---|
| Railway (recommended) | EU West (Amsterdam) | ~$22-26 (usage: $10/GB-mo RAM, $20/vCPU-mo; idle ~2 GB) + Hobby $5 incl. $5 credit | Railway MCP attached to sessions; account has 0 projects. TLS + domain auto |
| Fly.io | lhr/ams | ~$22 (shared-cpu-2x 4 GB) | prior 03.1-53 recommendation; needs owner's Fly account |
| Render | Frankfurt | ~$85 (4 GB plan) | expensive |
One-time: $0 (build in host). Shared sidecar for all sites = one secret on all sites, no DB credentials, files deleted after fetch/TTL 1 h; per-site = cost x N. Recommend one shared for medical + prod now; split later if a customer site needs isolation.

## Fingerprint (Phase 3.2)
RAG_SIDECAR_URL/SECRET are query-side: no fingerprint change, existing documents untouched, only new uploads parse with Docling. RAG_PARSER=docling (if chosen for prod) is ingestion-side: impact dialog shows affected docs (1 on prod); nothing rebuilds unless an admin starts `rag:rebuild`.
