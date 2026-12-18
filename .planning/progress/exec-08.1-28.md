# Progress: exec/08.1-28 (medical golden enlargement + judges, cap $25)

Session resumed 2026-12-17 (session_01X342smdEHDyCondQo6U7mq). Branch from origin/exec/08.1-28 @ d025e35e (built on exec/08.1-28-r @ 79b46c60).

## State
- Owner rule F2 typed 2026-12-17; gates paragraph 69 registers it (58 at commit c1273356; renumbered at merge train 104h).
- Kept new items 216 (184 answerable, 32 no-answer); population 247 + 184 = 431 answerable vs target 500 (shortfall 69); smallest true difference 0.0215 at design effect 0.92.
- Spend today: $0. Totals unchanged: XEXP-A 32.64, XEXP-R 6.48, XEXP-V 0.69.

## Remaining steps (all free, no model call)
1. Download and verify the two objects below (stop on any sha256 mismatch).
2. Rebuild the kept file from the packets in slot01.bin + slim consensus/choices of 79b46c60; record `reviewed new items (rebuilt, F2): items=216 answerable=184 no-answer=32 sha256 <hex>`.
3. Rebuild the merged decisions file as a check; sha256 must be `f4242bc516d988f71cfde66bc64f8c81654a6ebd36e4621fdc1375b18db58578` (stop and report on mismatch).
4. Freeze (G28-8): join v1r + 216 new, `golden_set bump --set-id medical-v2r`, freeze lines, spend lines.
5. Uploads of the freeze outputs: ask the owner for signed UPLOAD URLs, naming each object path at that time.

## Waiting on the owner: two signed DOWNLOAD URLs
Supabase project fsgaeysipkukqoocgzbx (the medical site), bucket `eval-artifacts`:
| Object | Expected sha256 |
| --- | --- |
| `medical/phase-08.1/review/v2/slot01.bin` (a tar) | `2fe9c937542372746077d4e4ba8534a3e2e792797e32892ae7510496c52e1e46` |
| `medical/phase-08.1/review/golden-v1r/golden-v1r-655d8142.jsonl` | `655d8142c2d735bcf8b5fbb6c976ffcf075f5cd98f55cef428ddb80849e6781b` |
Paste them in this session; they are never printed or committed.

## Open owner question (record only, take no action)
- Remove `MYRAG_EVAL_ANTHROPIC_KEY`? It now holds a key of organization ending 346499, which plan 08.1-28 never used. Line to write later: `anthropic credential removal: confirmed|kept by the owner (<date>)`.

## Log
- 2026-12-17: resumed, read PLAN/GATES/CHECKPOINT/record; wrote this file; stopped for the two download URLs.
- 2026-12-17: owner pasted both download URLs; sha256 of both OK; merged decisions rebuilt = f4242bc5 (match); kept file rebuilt d61a35d0 (216/184/32), quotas met. Next: freeze (join with v1r, golden_set bump).
- 2026-12-17: freeze done locally: golden v2r 515 items (431 answerable) sha256 ecf184f4…, manifest v2r 1a98b6b1…, spend lines written ($0 today). check_record registration/guards/spend ok; `uploads` already failed at d025e35e (line 25, old slot01 rows), not changed here.
- Uploads: no signed URLs (orchestrator 2026-12-17); wait for the proxy storage credential for fsgaeysipkukqoocgzbx.supabase.co.
- 2026-12-17 22:27Z: orchestrator: keep MYRAG_EVAL_ANTHROPIC_KEY (orchestrator's decision under the owner's standing authority; the owner may overturn it). Not written as `... kept by the owner` yet: that line form names the owner, who has not typed it. Uploads: no signed URLs; wait for the orchestrator's notice that the proxy storage credential for fsgaeysipkukqoocgzbx.supabase.co is in place, then upload the 5 files (no upsert), read back and check sha256, write `enlargement recorded`, SUMMARY, push.
- 2026-12-18: owner decision relayed (owner 07:35Z, orchestrator session, checked in its transcript): key kept; record line written. Still waiting for the medical storage credential; then the 5 uploads, read-back, `enlargement recorded`, SUMMARY.
- 2026-12-18 21:16Z: credential probe ok; 5 uploads 200 (no upsert), read-back sha256 match; `enlargement recorded`; SUMMARY written. Plan done, with one open check (uploads rule, old slot01 rows).
