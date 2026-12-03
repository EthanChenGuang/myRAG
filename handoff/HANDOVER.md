# Orchestrator handover: move to a new Claude cloud account

Updated: 2026-12-03 23:25Z by orchestrator session_01X342shLsAZx6PYph2vA7hc (old account).
Reason: the owner asked for /gsd-pause-work on every session and a handover to another cloud account, because this account's usage is almost used up.
Old-account sessions cannot be messaged from the new account. Everything below lives on GitHub (repo EthanChenGuang/myRAG).

## 1. Start here (new account)
1. Connect GitHub to the new claude.ai account and install the Claude GitHub App on EthanChenGuang/myRAG.
2. Create a cloud environment named `myRAG`, with the secrets in section 2. Enter the values through the environment settings or the secure credential form, never in chat.
3. Start an orchestrator session on main. Read, in order:
   - `handoff/standing-rules.md` on branch `ops/orchestrator-briefs` (the owner's rules, verbatim);
   - this file;
   - the tail of `handoff/ledger/cloud-sessions.md` and `handoff/ledger/owner-queue.md`;
   - `.claude/skills/gsd-orchestrator` on main.
4. For each row in section 4, read the handoff file on its branch, then `/gsd-resume-work` in a new session on that branch.

## 2. Secrets and accounts the new account needs (NAMES only, never values)
Old environment `myRAG` (env_01MCUJJReK5Q4usa1kuUfeUS) had:

**Environment variables**
| Name | Used for | Notes |
|---|---|---|
| `MYRAG_EVAL_ANTHROPIC_KEY` | Anthropic API for eval judges (golden review J-A Fable, J-B Opus) and any session needing Anthropic | Shared $200 promo credit (owner 12-03). About $189 left before round 1 finished; round 1 used about $17.7 of Anthropic credit in total. The Anthropic console org monthly limit was raised from $10 to $100 (owner, 22:18Z). Each session logs its spend. |
| `ANTHROPIC_API_KEY` | old key | Do NOT set it in the new environment. The golden tooling refuses to run if it is set, and the same holds for `ANTHROPIC_AUTH_TOKEN` and `FT_ANTHROPIC_API_KEY`. |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL for scripts | |
| `SUPABASE_SERVICE_ROLE_KEY` | server-side retrieval and scripts | Owner rule: never read or print it in chat, and never try to obtain it. |

**Network secrets** (header injected by the proxy)
| Name | Host | Header |
|---|---|---|
| OpenRouter API key | openrouter.ai | Authorization |
| Cohere | api.cohere.com | Authorization |
| Voyage | api.voyageai.com | Authorization |
| DeepInfra API key | api.deepinfra.com | Authorization |
| Supabase access token (EVAL desk) | api.supabase.com | Authorization |
| EVAL run route secret (rag-med) | myrag-medical-eval.vercel.app | x-rag-eval-secret |

Network: unrestricted in the old environment. With limited network, allow these hosts plus GitHub and the package registries.

**Connectors used by the old orchestrator** (connect them on the new account): Vercel (team `team_tHRDIP8AtALXIH4nKvMjUBwg`, slug `chenguangregis-gmailcoms-projects`), Supabase, GitHub.

**Projects**
- Medical Supabase DB `fsgaeysipkukqoocgzbx` ("myrag-medical"; never call it "EVAL"). Compute: Micro.
- Vercel rag-med project `prj_IT8cHCr5fWy1BpxF0eHUlaUFAxL1`, domain rag-med.laoxiang.app.
- Four sites share one codebase. Never fork it.

## 3. Production state right now
- main = `20c6b1f82`: PR #178 (citation chip layout) and PR #180 (stream commit throttle) merged; earlier PR #177 (05.4).
- rag-med PRODUCTION = `dpl_DAdXmej3Bq93j7TW5iKf6JSGLP7g`, from branch `deploy/rag-med-stream-fix` d0ae5430 (live ed1a6d7d + the stream fix only). Rollback: promote `dpl_kXLuZhK8`.
- rag-med env: RAG_CITATIONS=true for Production, and now for Preview too (owner approved in session sks7RpXsSGJDjkUpPe).
- Combined rag-med PREVIEW (in progress at handover): branch `preview/rag-med-combined` = main + citation glue (9762f747 from `claude/kind-turing-93ajay`) + `fix/ios-send-button` 463e802f. The owner tests it on iPhone (Edge + Wispr Flow, Safari, a long answer in a long chat).

## 4. Work in flight (branch, head, next step)
| Area | Branch | Head | Next |
|---|---|---|---|
| iOS send button / Edge toolbar | fix/ios-send-button | e506f97f (code 463e802f + handoff docs) | PR #179 open; handoff .planning/debug/ios-send-button-continue-here.md. CI on e506f97f: 1 red shard from a time-dependent test bug (review-export-access.test.ts:404, timestamp contained "5521"), not caused by the PR. Re-run run 47226252426 once from the Actions page (the API re-run was refused, 403), then merge. Follow-up quick task: make that assertion check label fields only. Merge (merge commit) when all green, then redeploy rag-med production from main after the owner's preview check. |
| Citation glue delta + combined preview | claude/kind-turing-93ajay | dd9afa58 (preview dpl_56ruEfe9jFtkUzCeJzmScu18JjFM) | After the owner OKs the preview, open a PR to main with only the delta on top of #178. |
| Latency follow-ups | fix/rag-med-chat-latency | bd445a5b (docs only after #180; handoff .planning/handoffs/rag-med-chat-latency-HANDOFF.md) | Owner decisions in section 5. The docs commit goes in a docs train. |
| Medical golden review (08.1-27) | plan/medical-golden-review 5c454efb + quick/golden-cross-review c10fe58c | handoff .planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/.continue-here.md; run dir archived at eval-artifacts/medical/phase-08.1/review/run-v1/run-v1-20261203.tar.gz | Round 1 done: 3 judges 307/307, consensus 274/5/28, +13 mechanical. Spend about $24.5 (XREV-A 17.67/45, XREV-R 5.80/15, XREV-V 1.07/1.50). Waiting on owner: download owner-queue-0ab4ad79.html (Supabase Storage eval-artifacts/medical/phase-08.1/review), decide at least 30 of 40 keep-audit + all 5 drop-audit, return decisions-ee6a7241.json into .../review/decisions/, and type the console spend. Then task 3 and the C-X7 enlargement go/no-go. |
| Citations S4 (24 h check) | ops/citations-readiness | see READINESS.md §10 | Old-account trigger at 2026-12-04 22:05Z will not reach the new account. Run the §10 SQL by hand in a new session. |
| Docling sidecar prod | plan/docling-sidecar-prod | 3fe1a41f | Handoff .planning/quick/261203-dsp-docling-sidecar-prod/HANDOFF.md; PLAN not written yet. Owner D1 host/budget (Railway EU West 4 GB about $22-26/mo), D2 medical first, D3 shared vs per-site, D4 prod Docling-first. Needs RAG_SIDECAR_SECRET + RAG_SIDECAR_URL in the host and in Vercel. |
| Phase 8 Python retrieval | exec/08-python-retrieval | ee8f0404 | Handoff .planning/phases/08-python-retrieval-service/.continue-here.md. Stage 3 gate PASS; owner go-ahead for stage 4 (08-17/08-19). Stage 4 needs new secret RAG_RETRIEVE_TOKEN_SECRET (32+ chars). |
| 08.1 embedder screen | exec/08.1-embed-screen | 08f73686 | Done; merge with the 08.1 train. |
| 06 gap | exec/06-gap-46 | 78069b9d3 | 06-52 (dub1 owner setup), 06-53/55/56. |
| Medical re-import | exec/medical-reimport-35 | 0f0049ed | Done; 2 lease_expired files plus a free debug ticket. |

All sub-sessions paused 23:21Z with nothing unpushed (owner asked). The combined preview session sks7RpXsSGJDjkUpPe finishes the preview and then stops.
Sub-session handoff replies are appended to `handoff/ledger/cloud-sessions.md`.

## 5. Owner decisions waiting
1. **Medical DB compute:** Micro to Medium (about $60/month, recommended) or Large (about $110/month). This removes the 3-15 s cold searches (HNSW index 2.2 GB vs 1 GB RAM; 101k non-current chunks embedded). Free code follow-ups afterwards: halfvec index, drop non-current embeddings.
2. **Latency options:**
   - (1) default model Sonnet instead of Opus 5.5 for the medical workspace (about 2.5 s faster first token);
   - (2) = the compute decision above;
   - (3) show "searching…" before retrieval (route change);
   - (4) drop MCP/Gmail/Drive/CTA system messages when no tool is offered (needs eval).
3. **Golden review:** the owner review and decisions file above.
4. **Turning on sec-layer2 (05.4):** owner action.
5. **Turn off the medical eval endpoint after 08.1.**
6. **Backlog:** rag-med should default to the team workspace (owner was in the personal workspace with 0 docs).

## 6. Rules to keep (summary; verbatim in standing-rules.md)
- The orchestrator only dispatches. It merges on all-green CI with a merge commit. No force-push, no skipped tests.
- Only the owner's own words in the executing session count for paid, live or guard-relaxing steps.
- Never ask for keys in chat; never read the Supabase service role key.
- Do not run release gate or nightly.
- Spend < $3 with a clear estimate may run automatically; ≥ $3 or unclear, ask the owner.
- Fable is unavailable until 2026-12-08 07:00Z; use Opus meanwhile, then go back to Fable.
- Report to the owner in plain Simplified Chinese.
