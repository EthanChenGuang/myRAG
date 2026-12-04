# 261203-dsp CONTEXT: Docling sidecar in production

Owner request (2026-12-02): 「想让线上也能解析 PDF，需要部署 Docling 侧车并配上 RAG_SIDECAR_URL、RAG_SIDECAR_SECRET。」
Investigation: [FINDINGS.md](FINDINGS.md). Handoff: [HANDOFF.md](HANDOFF.md).

Planning only. Executors later write code; this planning session changes `.planning/` only, runs no paid step, touches no production system.

## Decision record

The orchestrator made these decisions under the owner's standing authorization (2026-12-04). They are **not the owner's signature**: the owner can overturn any of them. Each owner action stays a `checkpoint:human-action`.

| ID | Decision | Status | Owner start phrase |
|---|---|---|---|
| D1 | Host: **Railway, EU West (Amsterdam), 4 GB RAM / 2 vCPU, always-on, ~US$22–26/month** (plus Hobby plan US$5 incl. US$5 credit). Fly.io (lhr/ams, ~US$22) is the documented alternative. Creating the account/project, paying, and setting `RAG_SIDECAR_SECRET*` / `RAG_SIDECAR_URL` are owner human-action checkpoints; the plan gives steps and links, agents do not execute them. | Recommended (orchestrator) | 「开始部署 Docling 侧车 Railway 每月上限 30 美元」 |
| D2 | Order: **medical site (Vercel `rag-med`) first**, production (`myrag`) second, after the medical proof passes. | Recommended (orchestrator) | 「先医疗站接侧车」, then 「正式站接侧车」 |
| D3 | **One shared sidecar** for all four sites (one codebase, no fork), **each site authenticates with its own secret**. A leaked or rotated secret of one site does not affect the others, and a parse job created with one site's secret can be read only with that same secret. | Recommended (orchestrator) | 「共用一个侧车」 |
| D4 | Production: **Docling first, existing parser chain as fallback**, controlled by a switch; with the switch off the behaviour is byte-for-byte today's (LlamaParse first, Docling only as fallback once the sidecar is configured). | Recommended (orchestrator) | 「正式站改用 Docling 优先」 |

## Implications for planning (locked unless research disproves them)

- D3 needs a sidecar code change: today the sidecar reads a single `RAG_SIDECAR_SECRET` (`rag-sidecar/src/rag_sidecar/settings.py`). The shared sidecar must accept several per-site secrets (names only; values set by the owner on the host), compare them in constant time, keep the single-secret behaviour unchanged when only `RAG_SIDECAR_SECRET` is set, and bind each parse job to the site credential that created it (cross-site job reads answer as not found). The app side is unchanged: each Vercel project keeps sending its own `RAG_SIDECAR_SECRET` in `x-sidecar-secret`. No secret value is logged; logs carry a site label at most.
- D4: research must confirm whether the existing `RAG_PARSER=docling` (chain: docling → llamaparse) already is that switch. If it is, D4 is config-only (ingestion-side setting, classified `reparse`; impact dialog shows affected documents, nothing rebuilds automatically) and no new switch is added. Only if it is not sufficient may the plan add a new switch, whose off state equals today.
- Sidecar worker stays off (`RAG_INGEST_WORKER` unset): the sidecar holds no Supabase credentials.
- Legal (`rag-leg`) and finance sites are out of scope until they have a full site setup; the multi-secret design must let them be added by setting one more secret, without code change.
- Rollback: remove `RAG_SIDECAR_URL`/`RAG_SIDECAR_SECRET` from the Vercel project and redeploy (and unset `RAG_PARSER` on prod); stop the host service. No data migration.
