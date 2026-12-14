# Phase 12 measurement record (VEC-01, D-02)

Numbers only: no row text, no chunk id, no tenant key. Every free-space number is **derived** (formulas in `12-RUNSHEET-MEASURE.md`, "Formulas"); `pgstattuple` was not run (it needs `CREATE EXTENSION`, a write). Executed by plan 12-01 on branch `exec/12-01` (base `plan/halfvec` @ `4bc710ad`).

## medical 2026-12-08

target check medical: passed 2026-12-08T12:26:03Z (myrag-medical)

Management API (not SQL): compute `ci_small` (Small), 2 vCPU shared, **memory 2 GB**; disk gp3 **18 GB provisioned**, 3,000 IOPS, 125 MiB/s; filesystem used **9,548,664,832** bytes, free **9,436,151,808** bytes (2026-12-08T12:27:04Z).

### M-1 versions and settings

| pgvector | default offered | PostgreSQL | maintenance_work_mem | shared_buffers | work_mem | effective_cache_size | max_parallel_maintenance_workers | max_parallel_workers | statement_timeout |
|---|---|---|---|---|---|---|---|---|---|
| 0.8.2 | 0.8.2 | 17.12 | 128MB | 512MB | 5MB | 1536MB | 1 | 2 | 2min |

### M-2 relation sizes (bytes)

| relation | heap | table | indexes | total | TOAST | TOAST index | reltuples | n_live_tup | n_dead_tup | last_autovacuum | last_vacuum | reloptions |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| document_chunks | 1,133,887,488 | 7,408,689,152 | 582,172,672 | 7,990,861,824 | 6,173,646,848 | 99,074,048 | 42,550 | 42,550 | 0 | 2026-12-07 14:09 UTC | 2026-12-06 14:35 UTC | fillfactor=50 |
| chunk_embeddings | 0 | 8,192 | 180,224 | 188,416 | 0 | 8,192 | -1 | 0 | 0 | – | – | – |
| chunk_translation_embeddings | 0 | 8,192 | 114,688 | 122,880 | 0 | 8,192 | -1 | 0 | 0 | – | – | – |
| rag_semantic_cache | 0 | 8,192 | 16,384 | 24,576 | 0 | 8,192 | -1 | 0 | 0 | – | – | – |
| rag_scope_centroids | 0 | 8,192 | 8,192 | 16,384 | 0 | 8,192 | -1 | 0 | 0 | – | – | – |
| document_parents | 0 | 1,859,584 | 12,132,352 | 13,991,936 | 0 | 1,826,816 | 0 | 0 | 0 | 2026-12-07 13:33 UTC | 2026-12-06 13:06 UTC | – |
| rag_chunk_halfvec | null | null | null | null | null | null | null | null | null | – | – | – |

(`reltuples` and `n_live_tup` 42,550 are stale against the 50,604 rows M-4 counts.)

### M-3 indexes

| table | index | method | opclass | bytes | valid | ready | names is_current/status |
|---|---|---|---|---|---|---|---|
| document_chunks | idx_document_chunks_embedding | hnsw | vector_cosine_ops | 307,322,880 | true | true | false |
| document_chunks | 20 other indexes (btree 12, gin 8) | – | – | 274,849,792 in total (largest 35,905,536) | all true | all true | all false |
| chunk_embeddings | 10 partial HNSW (bge_m3_1024, voyage_4_large_1024/2048, voyage_4_large_1024_domain, voyage_law_2_1024, voyage_finance_2_1024, qwen3_8b_1024/2048, ft_a_1024, ft_b_1024) | hnsw | halfvec_cosine_ops | 16,384 each | all true | all true | all false |
| chunk_embeddings | pkey, profile_tenant_idx | btree | – | 8,192 each | true | true | false |

### M-4 vectors by row class (`document_chunks`)

| is_current | status | embedding null | chunking profile legacy | rows |
|---|---|---|---|---|
| true | ready | false | true | 45,033 |
| false | failed | false | true | 5,088 |
| false | deleted | true | true | 425 |
| false | processing | false | true | 58 |

Total 50,604 rows; **50,179 with a float4 vector**; all rows on the legacy chunking profile.

### M-5 stored size per value (TABLESAMPLE SYSTEM (1), rows with a vector)

| sample rows | embedding | content | lexical_tsv | metadata | content > 2 KB | tsv > 2 KB | metadata > 2 KB |
|---|---|---|---|---|---|---|---|
| 540 | 6,148 | 892 | 1,541 | 917 | 0 | 129 | 0 |

### M-6 tenants with vectors (counts only)

| tenants | largest | median |
|---|---|---|
| 3 | 34,552 | 14,877 |

### M-7 database

| pg_database_size |
|---|
| 8,254,125,747 |

### M-8 phase stores

| rag_halfvec_state | rag_chunk_halfvec | copy rows |
|---|---|---|
| null | null | null |

S12-0 medical: read 8 statements, read_only, 2026-12-08T12:26:44Z

research read reproduced: yes

(M-4 equals the research's Q4 row for row; M-5 `embedding` 6,148 equals Q5, the other columns differ by under 1% on a different 1% sample (540 rows against 516); M-1 to M-3 equal Q1 to Q3. The research's `shared_buffers` 512 MB and RAM 2 GB are confirmed.)

### Savings (medical)

| item | value | formula |
|---|---|---|
| vectors with a value | 50,179 | M-4 |
| bytes on disk per float4 value (derived) | 6,276 | 6,148 + 4 chunks x 32 |
| live float4 TOAST (derived) | 314,923,404 (0.31 GB, 5.1% of the TOAST file) | 50,179 x 6,276 |
| out-of-line share of other columns (derived) | 0 by the rule (no average above 2 KB); at most ~0.05 GB (129 of 540 sampled tsv values above 2 KB) | rule / 50,604 x 129/540 x 4,096 |
| reclaimable TOAST (derived) | **5,858,723,444 (5.86 GB)**; ≥ 5.81 GB with the sensitivity | 6,173,646,848 - 314,923,404 - 0 |
| live heap at fillfactor 50 (derived) | 0.21 to 0.41 GB | 50,604 x 4,096 to 50,604 x 8,192 |
| reclaimable heap (derived) | **0.72 to 0.93 GB** | 1,133,887,488 - live heap |
| live data of the table, placement-independent (derived) | ~0.50 GB; table file 7.41 GB, so ~6.9 GB of heap+TOAST is free space | 50,604 x (6,148 + 892 + 1,541 + 917 + 300) |
| distinct HNSW elements (derived) | 37,515 | 307,322,880 / 8,192 |
| halfvec HNSW (derived) | 153,661,440 (147 MiB); worst case 204,881,920 | 37,515 x 4,096; x 8,192 / 1.5 |
| copy table (derived) | 170,608,600 (0.17 GB) | 50,179 x 3,400 |
| float4 HNSW against memory | 57% of shared_buffers, 14% of 2 GB RAM | 307,322,880 / 512 MiB; / 2 GiB |
| halfvec HNSW against memory (derived) | 29% of shared_buffers, 7% of RAM | 153,661,440 / 512 MiB; / 2 GiB |
| shared_buffers fill point (derived) | float4 at 65,536 distinct vectors (1.75x today); halfvec at 131,072 (3.5x today) | 512 MiB / 8,192; / 4,096 |
| disk needed by a rewrite (derived) | ~1.1 GB plus HNSW temporary files of up to a few GB; 9.4 GB free | 0.50 GB live data + 0.58 GB rebuilt indexes |

Most of the TOAST of document_chunks is reclaimable space, not live vectors (derived): 314,923,404 of 6,173,646,848 bytes.

说明（中文）：TOAST 文件 6.17 GB 里只有约 0.31 GB 是现存的 float4 向量，约 5.86 GB 是之前删除切块方案变体后留下的空闲页（n_dead_tup 为 0，说明已被 VACUUM 标记为可复用，但没有还给操作系统）。这些空间会被以后写入的行复用，所以它们不拖慢检索；它们占的是磁盘和备份。halfvec 在今天的规模下只省索引约 146 MiB、向量约 0.16 GB（后者要等延后的第 2 步和一次表重写）；它的长期价值是索引内存余量：float4 索引在约 65.5k 个不同向量时会占满 512 MB 的 shared_buffers，halfvec 要到约 131k。

## Options side by side

所有选项都没有直接费用（USD 0）：不需要升级算力，磁盘剩余 9.4 GB 足够一次重写（约需 1.1 GB 加几 GB 的 HNSW 临时文件）。Supabase 不会自动缩小已分配的 18 GB 磁盘，所以回收空间省下的钱只有在 owner 另行缩盘时才出现，按每 GB 每月几美分计，量级很小（未核对账单）。

| option | frees now | frees later | added during the transition | locks and who runs it | risk | what the phase does next |
|---|---|---|---|---|---|---|
| (i) 只回收空闲空间（`pg_repack -k` 或 `VACUUM FULL document_chunks`） | 约 6.6–6.9 GB（derived：TOAST 5.86 + heap 0.72–0.93 + TOAST 索引约 0.09）；数据库从 8.25 GB 降到约 1.4–1.7 GB | 无；索引大小不变（HNSW 会被重建，大小约同） | 重写期间新旧两份文件并存，约 +1.1 GB 和 HNSW 临时文件 | owner 用 psql 直连执行。`VACUUM FULL`：整个重写期间 ACCESS EXCLUSIVE，含 21 个索引重建（HNSW 5 万向量，128MB mwm 下估计 3–15 分钟），medical 检索和写入估计停 5–20 分钟（medical 尚未上线）。`pg_repack -k`：在线，仅开始和结束时短暂排他锁，需要先 `CREATE EXTENSION pg_repack`（写操作）和 1.5.2 以上版本，可用性本次未查询 | `VACUUM FULL` 中断时整笔回滚，旧表原样保留，只是白费时间；`pg_repack` 中断要清理遗留的 repack 触发器和临时表。数据不变，不需要回退 | 第 12 阶段停止；回收作为本阶段之外的 owner 步骤（12-CONTEXT.md 延后项） |
| (ii) 半精度副本（本阶段方案，D-13） | 0 | S12-5 删除 float4 HNSW 后省约 146 MiB 索引（derived）；向量存储要到延后的第 2 步加一次重写才减半，medical 规模下约 0.16 GB | 副本表约 0.17 GB + halfvec HNSW 约 0.15–0.20 GB（derived） | 迁移和批量转换由 owner 按 run sheet 启动；空索引在迁移里建好、逐行填充，每条语句远低于 2 分钟；对 `document_chunks` 只有建触发器时的短锁 | 低：`disable`（即时）、`DROP TABLE` 或开关切回即可回退；pgvector 0.8.2 有已知的 HNSW vacuum 缺陷（0.8.3/0.8.4 修复），副本给第二个 HNSW 带来删除 | 计划 12-02 至 12-13 |
| (iii) 两者都做（先回收、再建副本） | 同 (i)：约 6.6–6.9 GB | 同 (ii)：约 146 MiB 索引，日后约 0.16 GB 向量 | 同 (i) 加同 (ii) | 两次 owner 操作；重写在副本存在之前做更省（不用重写副本） | (i) 与 (ii) 之和；顺序上先回收可减少重写量 | 计划 12-02 至 12-13；回收作为本阶段之外的 owner 步骤 |
| (iv) 只建半精度表达式索引 `(embedding::halfvec(1536)) halfvec_cosine_ops` | 0 | 删除 float4 HNSW 后省约 146 MiB（derived）；存储永不减半 | 新索引约 0.15–0.20 GB | owner 用 psql 在线 `CREATE INDEX CONCURRENTLY`（活表上的批量建索引，图约 154 MB 大于 128MB mwm，需会话内调大 mwm 或走磁盘路径，估计 1–10 分钟，可能超过 API 的 2 分钟）；无副本、无转换、无触发器 | 建索引失败会留下无效索引，需要 `DROP INDEX CONCURRENTLY` 后重建；检索函数要改成表达式分支 | 第 12 阶段退回规划（D-02）；12-03/04/05/07/08 的读开关保留但换分支 |

执行者推荐（不是 owner 决定）：**Q1-iii**，且先回收再建副本。理由：medical 尚未上线，可以在一个短维护窗口里 `VACUUM FULL`（或 owner 想在线就用 pg_repack），立刻把数据库从 8.25 GB 降到约 1.5 GB；副本则为后续增长留出索引内存余量（今天的索引已占 shared_buffers 的 57%）。如果 owner 只在意索引内存，(iv) 最便宜，但会让本阶段重新规划。**Q2-A**（相似度统一用副本，Δcos 约 1e-5，为第 2 步做好准备）。**Q3-A**（medical 只有 5 万向量，远低于 20 万的阈值；增量构建不需要 psql 步骤）。

## Owner decisions

三个问题（计划 12-01 任务 3，阻塞性检查点），等待 owner 回答；回答后按 `owner decision Q<n>: <id> (<who>, <UTC time>)` 记录在此。

- Q1 存储方案：Q1-i / Q1-ii / Q1-iii / Q1-iv（见上表）。Q1-i 停止本阶段；Q1-iv 退回规划；Q1-ii 或 Q1-iii 放行计划 12-02 至 12-12（D-21）。
- Q2 开关打开时词法命中的相似度来源：Q2-A 来自半精度副本（推荐，D-14）；Q2-B 在 float4 存在期间用 float4（与今天相同，第 2 步前还得再改）。
- Q3 VEC-04 措辞：Q3-A 在迁移和转换中增量构建，CONCURRENTLY 作为恢复路径和 20 万向量以上站点的路径（D-15）；Q3-B 每个站点都以 CONCURRENTLY 批量构建为主路径（需要 psql 步骤，临时文件几 GB）。

owner decision Q1: Q1-iii (owner, 2026-12-08T21:30:22Z)
owner decision Q2: Q2-A (owner, 2026-12-08T21:30:22Z)
owner decision Q3: Q3-A (owner, 2026-12-08T21:30:22Z)

状态：owner 在执行会话中直接回答，选 Q1-iii（两者都做）、Q2-A、Q3-A，三项都按推荐。门槛（D-21）已解除：计划 12-02 至 12-12 放行，按 D-13、D-14、D-15 原样构建，不需要退回规划。Q1-iii 中的“回收空间”是本阶段之外的 owner 步骤（`VACUUM FULL` 或 `pg_repack`，由 owner 用 psql 执行；按推荐，在副本迁移上 medical 之前做）。本会话没有执行任何写操作。

## legal 2026-12-13

Executed by plan 12-13 (branch `exec/12-13`, base `main` @ `e48361dd`). Read-only only; no write, no `CREATE EXTENSION`.

target check legal: passed 2026-12-13T16:52Z (myrag-legal)

Management API (not SQL): compute `ci_micro` (Micro), 2 vCPU shared, **memory 1 GB**; disk gp3 **8 GB provisioned**, 3,000 IOPS, 125 MiB/s; filesystem size 8,416,882,688, used **2,128,601,088** (25%), free **6,288,281,600** bytes (2026-12-13T16:53:14Z).

### M-1 versions and settings

| pgvector | default offered | PostgreSQL | maintenance_work_mem | shared_buffers | work_mem | effective_cache_size | max_parallel_maintenance_workers | max_parallel_workers | statement_timeout |
|---|---|---|---|---|---|---|---|---|---|
| 0.8.2 | 0.8.2 | 17.12 | 64MB | 256MB | 3500kB | 768MB | 1 | 2 | 2min |

### M-2 relation sizes (bytes)

| relation | heap | table | indexes | total | TOAST | TOAST index | reltuples | n_live_tup | n_dead_tup | last_autovacuum | last_vacuum | reloptions |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| document_chunks | 171,220,992 | 778,084,352 | 453,533,696 | 1,231,618,048 | 596,418,560 | 10,182,656 | 62,797 | 62,797 | 0 | 2026-12-05 21:18 UTC | – | fillfactor=50 |
| chunk_embeddings | 0 | 8,192 | 180,224 | 188,416 | 0 | 8,192 | -1 | 0 | 0 | – | – | – |
| chunk_translation_embeddings | 0 | 8,192 | 114,688 | 122,880 | 0 | 8,192 | -1 | 0 | 0 | – | – | – |
| rag_semantic_cache | 0 | 8,192 | 16,384 | 24,576 | 0 | 8,192 | -1 | 0 | 0 | – | – | – |
| rag_scope_centroids | 0 | 8,192 | 8,192 | 16,384 | 0 | 8,192 | -1 | 0 | 0 | – | – | – |
| document_parents | 0 | 8,192 | 40,960 | 49,152 | 0 | 8,192 | -1 | 0 | 0 | – | – | – |
| rag_chunk_halfvec | null | null | null | null | null | null | null | null | null | – | – | – |

### M-3 indexes

| table | index | method | opclass | bytes | valid | ready | names is_current/status |
|---|---|---|---|---|---|---|---|
| document_chunks | idx_document_chunks_embedding | hnsw | vector_cosine_ops | 365,780,992 | true | true | false |
| document_chunks | 20 other indexes (btree 13, gin 7) | – | – | 87,752,704 in total (largest 50,216,960, the lexical GIN) | all true | all true | all false |
| chunk_embeddings | 10 partial HNSW (same set as medical) | hnsw | halfvec_cosine_ops | 16,384 each | all true | all true | all false |
| chunk_embeddings | pkey, profile_tenant_idx | btree | – | 8,192 each | true | true | false |

### M-4 vectors by row class (`document_chunks`)

| is_current | status | embedding null | chunking profile legacy | rows |
|---|---|---|---|---|
| true | ready | false | true | 41,878 |
| false | ready | true | true | 20,919 |

Total 62,797 rows; **41,878 with a float4 vector** (the 20,919 superseded rows lost theirs at publish, D-58); all rows on the legacy chunking profile.

### M-5 stored size per value (TABLESAMPLE SYSTEM (1), rows with a vector)

| sample rows | embedding | content | lexical_tsv | metadata | content > 2 KB | tsv > 2 KB | metadata > 2 KB |
|---|---|---|---|---|---|---|---|
| 460 | 6,148 | 666 | 2,037 | 1,342 | 0 | 169 | 34 |

### M-6 tenants with vectors (counts only)

| tenants | largest | median |
|---|---|---|
| 1 | 41,878 | 41,878 |

(every row's tenant key is an organization key: multi-tenant mode.)

### M-7 database

| pg_database_size |
|---|
| 1,309,619,891 |

### M-8 phase stores

| rag_halfvec_state | rag_chunk_halfvec | copy rows |
|---|---|---|
| null | null | null |

S12-0 legal: read 9 statements, read_only, 2026-12-13T16:52:40Z to 16:52:48Z (M-1 to M-8 and the M-4 probe)

research read reproduced: not applicable (first reading of this site; no previous section)

### Savings (legal)

| item | value | formula |
|---|---|---|
| vectors with a value | 41,878 | M-4 |
| bytes on disk per float4 value (derived) | 6,276 | 6,148 + 4 x 32 |
| live float4 TOAST (derived) | 262,826,328 (0.26 GB, 44% of the TOAST file) | 41,878 x 6,276 |
| out-of-line share of other columns (derived) | 127,917,489 (lexical_tsv average 2,037 > 2 KB: counted); sensitivity 94,499,110 | 62,797 x 2,037; 169/460 x 62,797 x 4,096 |
| reclaimable TOAST (derived) | **205,674,743 (0.21 GB)** | 596,418,560 - 262,826,328 - 127,917,489 |
| live heap at fillfactor 50 (derived) | the formula gives 0.26 to 0.51 GB, above the 0.17 GB heap: rows here are narrower inline than medical's (tsv out of line), so the formula does not apply | 62,797 x 4,096 to x 8,192 |
| reclaimable heap (derived) | ~0 (not measurable without pgstattuple) | – |
| live data of the table, placement-independent (derived) | ~0.53 GB; table file 0.78 GB, so ~0.25 GB of heap+TOAST is free space | 41,878 x 6,148 + 62,797 x (666 + 2,037 + 1,342 + 300) |
| distinct HNSW elements (derived) | 44,651 (above the 41,878 vectors: graph nodes of superseded rows not yet vacuumed out) | 365,780,992 / 8,192 |
| halfvec HNSW (derived) | 171,532,288 (164 MiB); worst case 228,709,717 | 41,878 x 4,096 (the copy holds only rows with a value); x 8,192 / 1.5 |
| copy table (derived) | 142,385,200 (0.14 GB) | 41,878 x 3,400 |
| float4 HNSW against memory | **136% of shared_buffers**, 34% of 1 GB RAM | 365,780,992 / 256 MiB; / 1 GiB |
| halfvec HNSW against memory (derived) | 64% of shared_buffers, 16% of RAM | 171,532,288 / 256 MiB; / 1 GiB |
| shared_buffers fill point (derived) | float4 at 32,768 distinct vectors (already passed); halfvec at 65,536 (1.56x today) | 256 MiB / 8,192; / 4,096 |
| disk needed by W12-1 (derived) | 0.31 to 0.37 GB plus WAL of about the same size; 6.29 GB free | copy + halfvec HNSW |

说明（中文）：legal 的 float4 向量索引（约 366 MB）已经比 shared_buffers（256 MB）大，检索时索引不能整体留在缓存里，会读盘；换成 halfvec 后约 164 MB，能放进缓存。可回收的空闲空间不多（TOAST 约 0.21 GB），所以这里回收空间的收益小，主要收益是索引内存。磁盘剩余 6.29 GB，转换需要约 0.3–0.4 GB，足够。

## finance 2026-12-13

Executed by plan 12-13 (branch `exec/12-13`, base `main` @ `e48361dd`). Read-only only; no write, no `CREATE EXTENSION`.

target check finance: passed 2026-12-13T16:52Z (myrag-finance)

Management API (not SQL): compute `ci_micro` (Micro), 2 vCPU shared, **memory 1 GB**; disk gp3 **2 GB provisioned**, 3,000 IOPS, 125 MiB/s; filesystem size 2,077,073,408, used **1,790,529,536** (86.2%), free **286,543,872** bytes (2026-12-13T16:53:16Z).

### M-1 versions and settings

| pgvector | default offered | PostgreSQL | maintenance_work_mem | shared_buffers | work_mem | effective_cache_size | max_parallel_maintenance_workers | max_parallel_workers | statement_timeout |
|---|---|---|---|---|---|---|---|---|---|
| 0.8.2 | 0.8.2 | 17.12 | 64MB | 256MB | 3500kB | 768MB | 1 | 2 | 2min |

### M-2 relation sizes (bytes)

| relation | heap | table | indexes | total | TOAST | TOAST index | reltuples | n_live_tup | n_dead_tup | last_autovacuum | last_vacuum | reloptions |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| document_chunks | 80,404,480 | 548,315,136 | 402,268,160 | 950,583,296 | 460,193,792 | 7,520,256 | 42,994 | 42,994 | 6,927 | 2026-12-05 16:36 UTC | – | fillfactor=50 |
| chunk_embeddings | 0 | 8,192 | 180,224 | 188,416 | 0 | 8,192 | -1 | 0 | 0 | – | – | – |
| chunk_translation_embeddings | 0 | 8,192 | 114,688 | 122,880 | 0 | 8,192 | -1 | 0 | 0 | – | – | – |
| rag_semantic_cache | 0 | 8,192 | 16,384 | 24,576 | 0 | 8,192 | -1 | 0 | 0 | – | – | – |
| rag_scope_centroids | 0 | 8,192 | 8,192 | 16,384 | 0 | 8,192 | -1 | 0 | 0 | – | – | – |
| document_parents | 0 | 8,192 | 40,960 | 49,152 | 0 | 8,192 | -1 | 0 | 0 | – | – | – |
| rag_chunk_halfvec | null | null | null | null | null | null | null | null | null | – | – | – |

### M-3 indexes

| table | index | method | opclass | bytes | valid | ready | names is_current/status |
|---|---|---|---|---|---|---|---|
| document_chunks | idx_document_chunks_embedding | hnsw | vector_cosine_ops | 344,801,280 | true | true | false |
| document_chunks | 20 other indexes (btree 13, gin 7) | – | – | 57,466,880 in total (largest 32,751,616, the lexical GIN) | all true | all true | all false |
| chunk_embeddings | 10 partial HNSW (same set as medical) | hnsw | halfvec_cosine_ops | 16,384 each | all true | all true | all false |
| chunk_embeddings | pkey, profile_tenant_idx | btree | – | 8,192 each | true | true | false |

### M-4 vectors by row class (`document_chunks`)

| is_current | status | embedding null | chunking profile legacy | rows |
|---|---|---|---|---|
| true | ready | false | true | 42,167 |
| false | ready | true | true | 827 |

Total 42,994 rows; **42,167 with a float4 vector**; all rows on the legacy chunking profile.

### M-5 stored size per value (TABLESAMPLE SYSTEM (1), rows with a vector)

| sample rows | embedding | content | lexical_tsv | metadata | content > 2 KB | tsv > 2 KB | metadata > 2 KB |
|---|---|---|---|---|---|---|---|
| 418 | 6,148 | 975 | 1,794 | 992 | 0 | 174 | 1 |

### M-6 tenants with vectors (counts only)

| tenants | largest | median |
|---|---|---|
| 1 | 42,167 | 42,167 |

(every row's tenant key is an organization key: multi-tenant mode.)

### M-7 database

| pg_database_size |
|---|
| 1,006,810,803 |

### M-8 phase stores

| rag_halfvec_state | rag_chunk_halfvec | copy rows |
|---|---|---|
| null | null | null |

S12-0 finance: read 9 statements, read_only, 2026-12-13T16:52:48Z to 16:53:03Z (M-1 to M-8 and the M-4 probe)

research read reproduced: not applicable (first reading of this site; no previous section)

### Savings (finance)

| item | value | formula |
|---|---|---|
| vectors with a value | 42,167 | M-4 |
| bytes on disk per float4 value (derived) | 6,276 | 6,148 + 4 x 32 |
| live float4 TOAST (derived) | 264,640,092 (0.26 GB, 58% of the TOAST file) | 42,167 x 6,276 |
| out-of-line share of other columns (derived) | 0 by the rule (no average above 2 KB); at most 73,306,210 (174 of 418 sampled tsv values above 2 KB) | rule / 174/418 x 42,994 x 4,096 |
| reclaimable TOAST (derived) | **195,553,700 (0.20 GB)**; ≥ 0.12 GB with the sensitivity | 460,193,792 - 264,640,092 - 0 |
| live heap at fillfactor 50 (derived) | the formula gives 0.18 to 0.35 GB, above the 0.08 GB heap: the formula does not apply here | 42,994 x 4,096 to x 8,192 |
| reclaimable heap (derived) | ~0 (not measurable without pgstattuple); n_dead_tup 6,927 | – |
| live data of the table, placement-independent (derived) | ~0.43 GB; table file 0.55 GB, so ~0.11 GB of heap+TOAST is free space | 42,167 x 6,148 + 42,994 x (975 + 1,794 + 992 + 300) |
| distinct HNSW elements (derived) | 42,090 | 344,801,280 / 8,192 |
| halfvec HNSW (derived) | 172,716,032 (165 MiB); worst case 230,288,043 | 42,167 x 4,096; x 8,192 / 1.5 |
| copy table (derived) | 143,367,800 (0.14 GB) | 42,167 x 3,400 |
| float4 HNSW against memory | **128% of shared_buffers**, 32% of 1 GB RAM | 344,801,280 / 256 MiB; / 1 GiB |
| halfvec HNSW against memory (derived) | 64% of shared_buffers, 16% of RAM | 172,716,032 / 256 MiB; / 1 GiB |
| shared_buffers fill point (derived) | float4 at 32,768 distinct vectors (already passed); halfvec at 65,536 (1.55x today) | 256 MiB / 8,192; / 4,096 |
| disk needed by W12-1 (derived) | 0.32 to 0.37 GB plus WAL of about the same size; **only 0.29 GB free**, 79 MB below the 90% autoscale point and 183 MB below the 95% read-only point | copy + halfvec HNSW |

说明（中文）：finance 和 legal 情况相同：float4 索引（约 345 MB）已经超过 256 MB 的 shared_buffers，halfvec 后约 165 MB。但 finance 的磁盘只分配了 2 GB，已用 86%，只剩约 0.29 GB；转换需要约 0.32–0.37 GB 再加 WAL，会把磁盘推过 95%，让数据库进入只读。所以 finance 在做 W12-1（转换）之前，必须先由 owner 把磁盘调大（例如到 4 GB 或 8 GB，按 gp3 每 GB 每月约 0.125 美元，增量每月不到 1 美元，未核对账单）。S12-1（迁移）本身只建空表和空索引，几乎不占磁盘，不受影响。
