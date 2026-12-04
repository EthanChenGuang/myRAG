---
quick_id: 261202-rlr
slug: medical-reimport-35
status: complete
completed: 2026-12-02
---
# Medical project: 1022 applied, 33 of the 35 files imported, compute back on Micro

- 1022 applied on fsgaeysipkukqoocgzbx only (index CONCURRENTLY first, then the file). The function has the new body, is VOLATILE and only service_role can execute it.
- Large from 19:53:29Z to 22:22:30Z (about 2.5 h, about $0.38). Micro is ACTIVE_HEALTHY since 22:23:15Z.
- Added files ready: 226 of 228. bcd4c601 brought 28 and the catch-up batch 6f0a214c brought 5. Not ready: 045318_RCP.pdf and 048946_RCP.pdf (lease_expired again).
- Stale chunks 0. Relex rebuilt 0 rows. Lexstats compact and check are clean.
- Issues: the Ray runner leaves its MapWorker processes behind when it exits. They held about 7 GB, and the first catch-up batch 73c513af then lost both sample dry runs to the memory limit. The CLI refused a $0 projection ("fits: no" with 0 ≤ budget), so nothing was enqueued; that batch stays pending and empty. A second catch-up batch ran after the leftovers were stopped.
- Log: eval/reports/phase-08.1-live/operations-medical-reimport-35.md
