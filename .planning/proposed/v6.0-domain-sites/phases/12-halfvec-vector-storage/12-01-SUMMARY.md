---
phase: 12-halfvec-vector-storage
plan: 01
status: complete
requirements: [VEC-01]
files:
  - .planning/proposed/v6.0-domain-sites/phases/12-halfvec-vector-storage/12-RUNSHEET-MEASURE.md
  - .planning/proposed/v6.0-domain-sites/phases/12-halfvec-vector-storage/12-MEASUREMENT.md
---

# 12-01 Summary: measurement and owner decision

Medical (`myrag-medical`, `fsgaeysipkukqoocgzbx`) read with eight read-only statements through the Management API, 2026-12-08 12:26 UTC; no write, no paid call, no service-role key.

- Vectors with a value: 50,179 (current+ready 45,033; failed 5,088; processing 58; 425 deleted rows without a vector).
- TOAST of `document_chunks`: 6,173,646,848 bytes; live float4 vectors 0.31 GB (5.1%); reclaimable TOAST about 5.86 GB (derived).
- Heap: 1,133,887,488 bytes; reclaimable heap 0.72 to 0.93 GB (derived).
- HNSW `idx_document_chunks_embedding`: 307,322,880 bytes (about 37.5k distinct elements, 57% of 512 MB shared_buffers); halfvec estimate about 147 MiB (derived).
- pgvector 0.8.2 (default offered 0.8.2), PostgreSQL 17.12, Small instance with 2 GB, disk 18 GB with 9.4 GB free.
- research read reproduced: yes

owner decision Q1: Q1-iii (owner, 2026-12-08T21:30:22Z)
owner decision Q2: Q2-A (owner, 2026-12-08T21:30:22Z)
owner decision Q3: Q3-A (owner, 2026-12-08T21:30:22Z)

Code plans 12-02 to 12-12 are released (D-21 gate met by Q1-iii); they are built to D-13, D-14 and D-15 unchanged. The reclaim half of Q1-iii (`VACUUM FULL` or `pg_repack` on medical's `document_chunks`) is an owner step outside this phase, recommended before the copy's migration reaches medical. Deviation: the plan ran inline in the execution session rather than through a spawned executor; the run sheet's M-1 uses `current_setting(name)` so settings print with their units.
