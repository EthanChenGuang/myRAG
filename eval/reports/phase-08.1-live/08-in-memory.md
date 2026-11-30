# Phase 8.1 plan 08.1-08: in-memory check H1 (provisional headroom)

This record holds counts, hashes, dates and register copies only: no corpus text, no question, no answer and no secret value.

registered before run
gates commit: 54cd855924e07ae31689b7035cfb8b5a3cbf864a
golden v1 sha256: a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f
manifest in force: v1 sha256 909431e0dc8a1df5883b932f9ed2c5d63734bac02e5483feb1d35d4e1c6aaf8b files=790
MEMORY cap approved: $4.00 (2026-11-30)
results: provisional (no reviewer)

## Register copies

M1: use: yes (2026-11-30)
M2: use: yes (2026-11-30)
M4: use: yes (2026-11-30)
M10: use: yes with condition (2026-11-30)
M11: use: yes with condition (2026-11-30)
M13: use: yes with condition (2026-11-30)
M14: use: yes with condition (2026-11-30)
M15: use: yes with condition (2026-11-30)
T1: use: yes (2026-11-30)
E1 evaluation use: allowed (2026-11-29)
E3 evaluation use: allowed (2026-11-30)
E4 evaluation use: allowed (2026-11-30)
E5 evaluation use: allowed (2026-11-30)
E10 evaluation use: allowed (2026-11-29)
E10 customer data: refused (2026-11-29)
licence rows checked: M1 M2 M4 M10 M11 M13 M14 M15 T1
egress rows checked: E1 E3 E4 E5 E10

## Steps of label MEMORY

Each step was taught first (`08.1-08-CHECKPOINT.md`) and started by the owner (owner decision D-39).

MEMORY step 1 estimate: $0.00 (read; supabase; items=26; certain; read-only; run=export)
MEMORY owner start: 2026-11-30
MEMORY step 1 owner start: 2026-11-30

After the gates amendment of 2026-11-30 that rebuilt the golden v1 conversion (plan 08.1-08):

gates commit: a28c08dc41f532ba032568c5a7a2c60134b09e00

The first run of step 1 (2026-11-30, 19:38Z to about 19:49Z) stopped at the second taught stop point. It filtered on the documents but not on the chunks, so it also read chunk rows that are not current (more than 117000 rows from the 789 ready documents against 25039 in the inventory). The session stopped it, kept nothing (the partial file was deleted) and wrote no export line. Reads only, no write, nothing spent. The corrected script adds the chunk filters every retrieval function applies (current and ready); the rerun of step 1 waits for the owner's word.

Owner report relayed by the orchestrator (2026-11-30, about 19:45Z, original words "OpenRouter 设置好了"), for the account settings that decision N2 attaches to row E4:

M-6: training-use endpoints disabled; ZDR not enabled (shared account serves live sites) (2026-11-30)

The owner started the rerun of step 1 with the corrected script on 2026-11-30 at about 19:55Z (original words "开始这一步", relayed by the orchestrator); the line of step 1 above covers the same step on the same day.
