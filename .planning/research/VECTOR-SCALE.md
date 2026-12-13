# Vector search at scale: options and a staged path

Research only. Written 2026-12-13 on branch `plan/research-vector-scale` (base main `a27b69d9`) for the dispatcher.
No product code, no hosted database call, no paid API call. The in-Postgres measurements (partial index per profile,
halfvec, partitioning, iterative scan, `ef_search`) belong to the executor session `exec/quick-hnsw-profile-isolation`;
this file does not repeat them and gives only sizing arithmetic and published results for those options.

Confidence marks: **[REPO]** read from a file in this repository, **[DOC]** read from a vendor page today,
**[DERIVED]** arithmetic on those, **[RECALLED]** from the author's memory of a public source, not re-read today,
**[UNVERIFIED]** could not be confirmed. Section 7 lists every open item.

## 0. 结论（给 owner）

1. 现在的问题不是“pgvector 不行”，而是三件事叠在一起：一个 HNSW 索引里混着不提供服务的切块方案（过滤在 HNSW 之后，所以结果不够数）；
   1536 维 float4 每个向量在索引里正好占一个 8 KB 页；索引比内存大。三件事都能在 Postgres 里解决，而且不用加钱。
2. 推荐路线分四级，每一级由可测量的阈值触发（索引字节数对比 `shared_buffers` 和内存），每一级都要先过评估再切换：
   - **第 0 级（现在，0 美元）**：索引只放提供服务的切块方案 + `relaxed_order`。执行会话正在测。
   - **第 1 级（索引 > 0.8 × shared_buffers）**：halfvec。第 12 阶段已经建好，只差每个站点自己的等价性读数。索引减半。
   - **第 2 级（halfvec 索引 > 0.4 × 内存）**：先比较“升一档算力”和“512 维短向量做召回、全精度向量重算相似度”。
     短向量不用重新调用 embedding 接口（text-embedding-3 可以直接截断再归一化），索引再小约 2.5 倍，拒答阈值不用重标。
   - **第 3 级（单站点约 100 万以上提供服务的向量，或 Supabase 月费超过外部库）**：Qdrant。适配器、租户过滤、同步、
     回查 Supabase 的二次校验都已经在第 7 阶段写好，只差托管决定（07-32 决定 3）和线上验证（07-33）。
3. 10 倍数据量时的月费（每个站点，只算数据库算力）：现状方案 medical 需要 4XL（约 960 美元），halfvec 需要 2XL（约 410 美元），
   512 维短向量 + 重算只要 Large（约 111 美元）。所以“先换存储形式、后加钱”比“直接加钱”便宜一个数量级。
4. 不推荐：只读副本（副本必须和主库同规格，费用翻倍，索引并不变小）；pgvectorscale（Supabase 文档里查不到，当作不可用）；
   Pinecone、Turbopuffer、LanceDB（都要新写适配器和同步目标，Qdrant 已经有了）。
5. 两处记录要更正：应用函数区域是 **dub1**（`vercel.json`，2026-11-28 起），不是 iad1；`07-32-OWNER-DECISIONS.md` 里
   “地区要靠近 iad1” 的一句已经过时，外部库应选 AWS eu-west-1。

## 1. What is measured today

| site | served vectors | all vectors in the HNSW index | HNSW bytes | compute (RAM, shared_buffers) | source |
|---|---|---|---|---|---|
| medical | 45,033 current ready (legacy profile, 2026-12-08); the second profile adds about 178k rows | about 228k | 307 MB on 2026-12-08, 1.12 GB now | Small (2 GB, 512 MB) on 2026-12-08; it was Micro until 12-07 and Medium for a day | [REPO] `12-MEASUREMENT.md`; dispatcher brief for 1.12 GB and 178k |
| legal | about 44,000 (projection for `contract_legal@1`) | not recorded | 366 MB | 366 MB is 136% of shared_buffers, so about 270 MB: consistent with Micro (1 GB, 256 MB) | [REPO] `eval/reports/phase-10-live/corpus.md`; dispatcher brief |
| finance | 42,167 current ready | not recorded | 345 MB | Micro; database 1,007 MB on an 8 GB disk at baseline ingest | [REPO] phase 11 plans, `eval/reports/phase-11-live/baseline-ingest.md`; dispatcher brief |
| general | not recorded in the planning files read | – | – | – | [UNVERIFIED] |

Two earlier medical states are useful calibration points [REPO]:

| date | rows / index | RAM | observed |
|---|---|---|---|
| 2026-12-03 | 461k rows, index 2.2 GB | 1 GB (Micro) | search warm 0.7 to 1 s, cold 14.7 s (`debug/rag-med-chat-latency.md`) |
| 2026-12-07 | 289k rows, index 1.2 GB, 83% of it rows no served search reads | 1 GB | disk-bound at the Micro IO baseline, search RPC mean 33.5 s (owner desk handoff) |
| 2026-12-08 | 50k rows, index 307 MB (57% of shared_buffers) | 2 GB | dense p50 419 / p95 751 ms (dispatcher brief) |
| now | about 228k vectors, index 1.12 GB (219% of shared_buffers, 55% of RAM) | 2 GB | dense p50 1,004 / p95 1,868 ms, median 64 of 75 rows |

Three facts follow.

- **One float4 1536-dim element takes one whole 8 KB index page.** Finance: 345 MB / 42,167 = 8.2 KB; medical: 307,322,880 bytes
  are 37,515 pages [REPO]. The vector is 6,148 bytes, so no second element fits a page, whatever `m` is. Every node the search
  visits is therefore one page read, and a query in the medical shape reads 1,000 to 2,600 pages [REPO capacity report,
  latency debug]. That is why latency follows cache state and not CPU: the capacity test measured 10 to 33 ms dense with all
  pages in RAM, at every size it could build [REPO `capacity-report.md`].
- **Latency degrades before the index reaches RAM size.** 55% of RAM (and 219% of shared_buffers) already gives p95 1.9 s. The
  heap, TOAST, GIN and 20 btree indexes compete for the same cache. The thresholds in section 5 use 0.8 × shared_buffers as the
  warning and 0.4 × RAM as the limit; both are below the points where trouble was observed.
- **The under-return is a filter-order effect, not a size effect.** With iterative scan off, HNSW returns `ef_search` tuples and
  the profile, tenant and status filters drop the rest: 11 of 75 in the capacity test's medical shape, 75 of 75 with
  `relaxed_order` [REPO]. It disappears when the index holds only rows the search can return.

## 2. Growth model

Bytes per vector in the HNSW index, per storage form:

| form | bytes per vector | basis |
|---|---|---|
| `vector(1536)` float4 (today) | 8.2 KB | measured, three sites [REPO] |
| `halfvec(1536)` | 4.1 KB (worst case 5.5 KB) | Phase 12 derivation: 3,076-byte value, two elements a page [REPO `12-MEASUREMENT.md`] |
| `halfvec(1024)`, Matryoshka-shortened | about 2.9 KB | 2,052-byte value plus neighbour tuple, 2 to 3 a page [DERIVED, ±30%] |
| `halfvec(512)`, Matryoshka-shortened | about 1.6 KB | 1,028-byte value, 4 to 6 a page; the `m = 64` neighbour tuple (about 0.8 KB) is now half of it [DERIVED, ±30%] |
| `bit(1536)` binary quantization | about 0.6 KB | 192-byte value; almost all of the size is the neighbour tuple, so `m` decides it [DERIVED, ±50%] |

The 3x and 10x rows assume the index holds served vectors only (stage 0 below). "Tier" is the smallest Supabase compute whose
RAM keeps the index at or under 0.4 × RAM; the price is the list price per project and month [DOC, section 6].
Micro 1 GB $10, Small 2 GB $15, Medium 4 GB $60, Large 8 GB $111, XL 16 GB $210, 2XL 32 GB $410, 4XL 64 GB $960.

| served vectors | float4 1536 | halfvec 1536 | halfvec 1024 | halfvec 512 | bit 1536 |
|---|---|---|---|---|---|
| 45k (legal, finance, medical legacy today) | 0.35 GB, Micro $10 | 0.18 GB, Micro $10 | 0.12 GB, Micro $10 | 0.07 GB, Micro $10 | 0.03 GB, Micro $10 |
| 135k (3x) | 1.06 GB, Medium $60 | 0.53 GB, Small $15 | 0.37 GB, Micro $10 | 0.21 GB, Micro $10 | 0.08 GB, Micro $10 |
| 450k (10x) | 3.52 GB, XL $210 | 1.76 GB, Large $111 | 1.24 GB, Medium $60 | 0.69 GB, Small $15 | 0.26 GB, Micro $10 |
| 180k (medical, second profile served) | 1.41 GB, Medium $60 | 0.70 GB, Small $15 | 0.50 GB, Small $15 | 0.27 GB, Micro $10 | 0.10 GB, Micro $10 |
| 540k (medical 3x) | 4.22 GB, XL $210 | 2.11 GB, Large $111 | 1.49 GB, Medium $60 | 0.82 GB, Medium $60 | 0.31 GB, Micro $10 |
| 1.8M (medical 10x) | 14.1 GB, 4XL $960 | 7.0 GB, 2XL $410 | 5.0 GB, XL $210 | 2.75 GB, Large $111 | 1.03 GB, Medium $60 |

Reading the table:

- Today, with one served profile per index, legal and finance fit Micro; medical with the second profile served needs Medium on
  float4 (+$45 a month over Small) or stays on Small with halfvec.
- Leaving both medical profiles in one float4 index (today's state) needs Medium now and behaves as the 228k row; at 10x it is
  18 GB of index.
- Monthly cost delta at 10x for medical against today's Small ($15): float4 +$945, halfvec +$395, halfvec 1024 +$195,
  halfvec 512 +$96, binary +$45. For a 45k site at 10x against Micro: +$200, +$101, +$50, +$5, $0.
- Not in the table: the lexical legs. The capacity report shows they grow linearly with live chunks and cross the 400 ms search
  budget first [REPO]; migrations 1035, 1036, 1043 and 1044 bound them, with the bounds off by default. Any tier chosen for the
  dense index also has to hold the hot part of the GIN index. A vector-only fix does not make 10x fit the budget on its own.
- Disk: about 14.5 KB per float4 row with its index share [REPO legal method], so 1.8M rows are about 26 GB plus text. Supabase
  bills disk beyond the included 8 GB per GB and month, a few dollars at this size [UNVERIFIED exact rate]. Disk is not the
  constraint; the dispatcher's "2 GB disk" for finance was not found in the repository (the phase 11 record says 8 GB).
- Index builds: `maintenance_work_mem` is 128 MB on Small [REPO], and a rebuild of the 461k-row medical index took 76 minutes on
  Micro [REPO owner desk handoff]. At 1M vectors and above, plan builds on a temporarily larger tier, or build incrementally as
  Phase 12 does for its copy table.

## 3. Options compared

Latency figures are for a warm cache unless marked. "Tenant risk" is the chance that a mistake returns another tenant's chunk.

### 3.1 In Postgres

| option | latency at scale | recall | money | migration effort | RLS / tenant risk |
|---|---|---|---|---|---|
| **Served rows only in the index** (partial HNSW per chunking profile, or purge of unserved profiles through `rag:chunking purge`) | removes the 4 to 5x index inflation; back to the single-profile numbers | higher than today: the under-return goes away | $0 | low; executor is measuring. Constraint: migration 1033 forbids `is_current` or `status` in any `document_chunks` index, so the predicate can name `chunking_profile_id` only | none: same table, same policies |
| **Iterative scan `relaxed_order`** | +15 ms warm, about 70% more index pages, so worse when cold [REPO] | fills the pool (11 → 75 of 75) | $0 | switch exists (`RAG_HNSW_ITERATIVE_SCAN`) | none |
| **halfvec(1536)** (Phase 12, built, not flipped) | half the pages per GB; the same page count per query but twice the cache reach | equal to float4 in published tests: 0.945 at `ef_search` 40 and 0.987 at 200 for both, 1536 dims [DOC Supabase pgvector 0.7 post] | $0; halves the tier at every row of section 2 | low: `npm run rag:halfvec`, per tenant, reversible by switch | none: copy table is service-role only, RLS on, kept equal by trigger |
| **Matryoshka shortening to 1024 or 512 dims**, as the candidate index, with the similarity recomputed on the stored full vector | index 2.9 or 1.6 KB a vector; candidate search touches 3 to 5x fewer pages. The re-score reads the candidates' full vectors from the heap: with a pool of 75 to 300 that is 300 to 1,200 TOAST page reads when cold, so re-score from the halfvec copy (2 pages a vector), not from float4 | text-embedding-3-small on MTEB: 62.3 at 1536, 61.6 at 512 (average over tasks; the retrieval-only loss is not published) [RECALLED, OpenAI announcement of 2024-01]. With oversampling and exact re-score the final order equals full-precision order whenever the true neighbours are in the candidate set | $0 provider cost: the model is trained so that a prefix of the vector, re-normalised, is a valid embedding [RECALLED, OpenAI embeddings guide]; pgvector has `subvector` and `l2_normalize` | medium: one expression index or a second column in the Phase 12 copy table, a `p_dense_storage`-style argument, a re-score step. Refusal floors and rerank inputs keep reading full-precision similarity, so no recalibration | none (same tables). Query vectors must be shortened the same way; a mismatch gives bad recall, not a leak |
| **Binary quantization + re-rank** (`bit(1536)` HNSW with Hamming distance, re-score on full vectors) | smallest index (about 0.6 KB a vector); needs 4 to 10x oversampling, so the re-score cost above is larger | lossy before re-rank; reported up to about 99% with re-rank on 1536-dim OpenAI vectors, and poor below about 1,000 dims [RECALLED, Katz quantization post via the Neon and AWS write-ups, DOC for "up to 99%"]. Must be measured on Italian and Chinese text here | $0 | medium, same shape as shortening; more tuning (oversampling factor) | none |
| **Partitioning `document_chunks`** (by tenant hash or by profile) | per-partition HNSW; pruning turns the tenant filter into a pre-filter and keeps cold tenants out of cache | exact within a partition | $0 | **high**: the primary key must include the partition key; 21 indexes, the triggers, the fillfactor rule of 1033 and every migration that redefines a writer or search body (the re-run rules in AGENTS.md) are affected. Executor is measuring feasibility | **medium**: policies on the parent do not protect a partition that is queried directly; each partition needs its own RLS and grants, and the access canaries must cover them |
| **pgvectorscale / StreamingDiskANN** | designed for indexes larger than RAM | high in the vendor's benchmarks | – | – | not available: a search of the Supabase docs returns no page for it, and it is a Timescale extension offered on Timescale, DigitalOcean and Nile [DOC]. One read-only query, `select 1 from pg_available_extensions where name = 'vectorscale'`, would settle it; not run (no hosted calls in this task) |
| **Lower `m`** (64 today on the live sites [REPO AGENTS.md]; the capacity test used 16) | fewer neighbour pages per hop: fewer reads per query, and at halfvec 512 the index drops from about 1.6 to about 1.2 KB a vector [DERIVED] | lower at equal `ef_search`; needs the dense-leg comparison | $0 | index rebuild only | none |
| **Bigger compute** | restores cache fit immediately; a 1-minute restart [REPO] | unchanged | the tier column of section 2 | none | none |

### 3.2 Read replica for search

| latency | recall | money | migration effort | tenant risk |
|---|---|---|---|---|
| The replica's cache is not disturbed by ingestion (HNSW inserts, whole-version updates). The index is the same size, so it fits or does not fit exactly as on the primary | same index; replication is asynchronous, so a just-published version can be missing and a just-deleted one still present for the lag. The Supabase source re-check would have to stay on the primary | the replica runs on the **same compute size as the primary**, billed in full, compute credits do not apply, and its disk is 1.25x the primary's [DOC]. Cost doubles at every tier | medium to high: through the REST API a replica serves **GET only** [DOC], and the search RPCs are POST calls carrying a 1536-dim vector (about 20 KB as a query string) [DERIVED]; the alternative is a direct Postgres connection for search. Writers called in the search path (retrieval log, verdicts) stay on the primary | low: same roles and policies; stale rows are the risk, not leaks |

Verdict: not recommended. Money spent on a replica buys more when spent on one tier up for the primary, which also doubles
shared_buffers. Revisit only if ingestion bursts are shown to evict the search cache on an otherwise fitting index.

### 3.3 External vector stores

Common to all: the app runs in Vercel **dub1** and the databases in AWS eu-west-1 [REPO `vercel.json`, quick 261128-r1d]. The
brief names iad1; that was the region until 2026-11-28, and the repository measured 70 to 80 ms per round trip across the
Atlantic then. A store in eu-west-1 is 1 to 3 ms away from dub1 [RECALLED typical same-metro figure]; a store in us-east-1 adds
the 70 to 80 ms to every call. Every external hit is re-validated against Supabase before use (no switch), which costs one more
database round trip: 31 ms p50 / 59 ms p95 measured for the source re-check on dub1 [REPO]. Chunk vectors and lexical text leave
Supabase for a new data recipient in every case.

| store | tenant filtering | latency from dub1 | recall | money | migration effort |
|---|---|---|---|---|---|
| **Qdrant** (cloud or self-hosted) | shared collection, `tenant_key` payload index with `is_tenant: true`; every request goes through `qdrantScopedRequest`, which injects the tenant filter into the top-level filter and every prefetch and asserts it before sending; separate read and write keys; canary suite `tests/rag/canary/` [REPO Phase 7 D-06, D-08, D-12]. Leak risk: low, and the Supabase re-validation is a second barrier | single-digit to low tens of ms for the search in-region, plus the re-validation [RECALLED] | exact pre-filtering by payload index plus ACORN; int8 scalar quantization with re-score is built in | free cluster 0.5 vCPU / 1 GB RAM / 4 GB disk [DOC]; paid is priced by vCPU, RAM and disk through a calculator only, no public rate table [DOC]. With int8 quantization in RAM and originals on disk, 1.8M 1536-dim vectors need about 4 GB of RAM [DERIVED]. Budget figure not verified | **lowest of the external options: the adapter, outbox sync, reconcile, purge, access groups and canaries exist** (`RAG_RETRIEVAL_BACKEND=qdrant`). Open: hosting decision 07-32 no. 3, live verification 07-33. Limits: needs `RAG_PIPELINE=v2`; reference keys and as-of dates fall back to pgvector [REPO] |
| **Weaviate** | one native tenant per workspace; untenanted queries are rejected by the server [REPO Phase 7]. Leak risk: lowest of the group | similar to Qdrant [RECALLED] | per-tenant HNSW, ACORN filter | Flex from about $45 a month [REPO 07-32 sheet, read 2026-12-13] | same as Qdrant: built |
| **Turbopuffer** | one namespace per tenant; a query names exactly one namespace, so a filter cannot be forgotten, but the namespace name comes from the app | object-storage design: warm namespaces answer in tens of ms, the first query on a cold namespace in hundreds [RECALLED vendor claims]. An Irish region was not confirmed [UNVERIFIED] | vendor reports 90 to 100% recall@10; not tunable per index | Launch plan minimum $16 a month since 2026-06 (was $64), then usage [DOC third-party summaries of the pricing changelog] | new: adapter, sync target (the outbox `target` is constrained to `weaviate | qdrant`), lexical parity, conformance and canary suites, vendor inventory entry. Estimate 4 to 6 plans |
| **Pinecone serverless** | namespace per tenant, same property as Turbopuffer | tens of ms warm; AWS eu-west-1 is offered [RECALLED] | managed, not tunable | Standard plan minimum about $50 a month, storage about $0.33 per GB and month; read-unit prices vary by region and the sources found disagree [DOC third-party, UNVERIFIED rates] | new, as Turbopuffer |
| **LanceDB** | no server-side tenant model in the embedded form: isolation is a table or path per tenant chosen by the app. Highest leak risk of the group | embedded reads from object storage inside a Vercel function; cold latency and function memory are unknown here [UNVERIFIED] | IVF-PQ or HNSW variants with re-rank; lossy by default | storage only when embedded; LanceDB Cloud prices not checked | new, plus an operational model this project does not have |

Verdict: if the data leaves Postgres, it goes to **Qdrant**, because the isolation layers, the sync and the fallback to pgvector
are already written and tested, and Qdrant keeps quantized vectors in RAM with originals on disk, which is the same design this
file recommends inside Postgres. Weaviate is the alternative with the strongest native tenant boundary. The other three would
each repeat Phase 7 for no property the first two lack.

## 4. Recommendation: staged path

Every stage keeps pgvector as the source of truth and has a switch back. A stage starts when its trigger is measured on a site,
not on a date. Triggers use two numbers that one read-only catalog query gives: the bytes of the HNSW index the search reads
(`pg_relation_size`) and `shared_buffers` (RAM is 4 × shared_buffers on Supabase's tiers [REPO: 256 MB / 1 GB, 512 MB / 2 GB,
1 GB / 4 GB]).

| stage | trigger (per site) | action | cost | eval proof before it becomes that site's setting |
|---|---|---|---|---|
| **0. Served rows only** | any index where more than 20% of vectors belong to rows no served search returns, or dense returns fewer rows than the pool | partial HNSW per served chunking profile (or purge of retired profiles), `RAG_HNSW_ITERATIVE_SCAN=relaxed_order` | $0 | the executor's measurement on medical: rows returned = pool; dense p50 and p95 back within the 400 ms search budget of `eval/config/latency-budgets.json`; `dense-leg-run.mts` ANN against exact arms show recall not below the single-profile baseline; smoke tier unchanged |
| **1. halfvec** | index > 0.8 × shared_buffers (float4: about 25k vectors on Micro, 50k on Small, 100k on Medium). Legal and finance are already past it | `npm run rag:halfvec -- enable, convert, check, ready`, then `RAG_DENSE_STORAGE=halfvec`; later the float4 index removal the Phase 12 report gates | $0 | the Phase 12 reading on that site: `rag_eval.dense_compare` prints `site <slug>: halfvec equivalent` (four arms, float4 and halfvec, ANN and exact); paired eval reports with no slice beyond the noise band; ship check once the gate population is `real` |
| **2a. One compute tier up** | halfvec index > 0.4 × RAM and stage 2b is not yet proven | Supabase compute add-on, 1-minute restart | +$5 to +$200 a month per step (section 2) | none for quality (results do not change); latency reading before and after against the budget, kept as report-only evidence |
| **2b. Shortened candidate index + exact re-score** | halfvec index > 0.4 × RAM, or the next tier costs more than $100 a month extra | 512-dim (or 1024) half-precision prefix of the same vectors as the HNSW that proposes candidates with oversampling; similarity, refusal floor and rerank input computed from the stored full-precision value. Binary quantization is the further step of the same design | $0; build effort about one phase | a pre-registered comparison in the Phase 12 pattern: arms full-precision ANN, full-precision exact, shortened + re-score at oversampling 2x, 4x, 8x; gate: recall@pool against the exact arm within the noise band on every language slice (zh, en, it), strict-refusal outcomes identical item by item (the floor reads the same similarity), search stage p95 inside budget cold and warm; then the ship check on the real population |
| **3. Qdrant as the dense and lexical backend** | served vectors above about 1M on one site, **or** the Supabase tier that stage 2 needs costs more than the Qdrant cluster plus the smallest Supabase tier that still holds the lexical index, **or** index builds no longer finish inside a maintenance window | owner decision 07-32 no. 3 (region eu-west-1), backfill through `npm run rag:vector-sync`, `RAG_RETRIEVAL_BACKEND=qdrant` per site, pgvector stays as the fallback | cluster cost [UNVERIFIED], minus the Supabase tiers it avoids | the Phase 7 plan as written: backend conformance and canary suites green against the hosted cluster (tenant, access groups, purge), `rag_eval.regression plan, run, decide` with the pre-registered plan, degraded-rate and `stale_index_drop` within limits, latency from dub1 inside the budget including the re-validation call. Features Qdrant does not serve (reference keys, as-of) must be accepted as pgvector-served for that site |

Order of work now:

1. Let the executor finish stage 0 on medical; it removes the current incident without money.
2. Run the Phase 12 site reading on legal and finance (both past the stage 1 trigger on Micro) and on medical.
3. Start the stage 2b comparison as a research spike on fixtures while there is no pressure; it is the step that changes the
   10x bill from hundreds of dollars to tens.
4. Keep 07-32 no. 3 deferred, with its region line corrected to eu-west-1, until a stage 3 trigger is met.
5. Add the two trigger numbers per site to the monitor (index bytes against shared_buffers and RAM), so a stage starts from a
   reading and not from a slow answer.

Separate from this file but necessary for the same goal: the lexical leg bounds (1036, 1043, 1044) need their own eval gate,
because at 3x and above the lexical leg, not the dense leg, is the first to leave the budget [REPO capacity report].

## 5. Why not the alternatives first

- **Compute first** is the fastest fix and the right emergency step, but it is linear in data: every doubling of rows doubles the
  bill, and float4 reaches 4XL at 1.8M vectors.
- **Partitioning first** fixes the filter order well, but touches the table every migration depends on, and its tenant boundary
  is weaker until every partition carries its own policies. A partial index per profile gets most of the benefit for today's
  cause (profiles sharing an index). Reconsider it only if many large tenants share a site.
- **External store first** adds a data recipient, a sync lag and a monthly bill to solve a problem that is, at today's sizes,
  a 0.3 to 1.4 GB cache-fit problem.

## 6. Sources

Repository:
`.planning/proposed/v6.0-domain-sites/phases/12-halfvec-vector-storage/12-MEASUREMENT.md`;
`.planning/quick/261206-rcap-retrieval-capacity/capacity-report.md`;
`.planning/debug/rag-med-chat-latency.md`; `.planning/handoffs/2026-12-07-owner-desk-admin-and-medical-db.md`;
`.planning/quick/261128-r1d-vercel-region-dub1/SUMMARY.md`; `vercel.json`;
`.planning/phases/07-external-backends-release-defaults/07-RESEARCH.md` and `07-32-OWNER-DECISIONS.md`;
`eval/reports/phase-10-live/corpus.md`; `eval/reports/phase-11-live/baseline-ingest.md`; `AGENTS.md` (Phases 4.4, 7, 12).

Web, read 2026-12-13:
- Supabase compute prices: https://supabase.com/docs/guides/platform/manage-your-usage/compute
- Supabase read replicas (GET only through the API, same compute size, 1.25x disk, no compute credits):
  https://supabase.com/docs/guides/platform/read-replicas and
  https://supabase.com/docs/guides/platform/manage-your-usage/read-replicas
- Supabase HNSW and production guidance (RAM-bound indexes, `pg_prewarm`): https://supabase.com/docs/guides/ai/going-to-prod ,
  https://supabase.com/docs/guides/ai/vector-indexes/hnsw-indexes
- halfvec recall equal to float4 at 1536 dims: https://supabase.com/blog/pgvector-0-7-0
- halfvec and binary quantization summaries: https://neon.com/blog/dont-use-vector-use-halvec-instead-and-save-50-of-your-storage-cost ,
  https://aws.amazon.com/blogs/database/scale-pgvector-with-binary-quantization-on-amazon-aurora-postgresql/
- pgvectorscale: https://github.com/timescale/pgvectorscale
- Qdrant pricing page (free tier; paid by calculator): https://qdrant.tech/pricing/
- Turbopuffer pricing and changelog: https://turbopuffer.com/pricing , https://turbopuffer.com/docs/pricing-log
- Pinecone pricing and cost docs: https://www.pinecone.io/pricing/ , https://docs.pinecone.io/guides/manage-cost/understanding-cost

## 7. Not verified

1. Current compute tier, shared_buffers and row counts of legal, finance and general, and medical after 2026-12-08: no hosted
   call was made. The legal tier is inferred from the 136% figure in the brief. Finance's "2 GB disk" in the brief conflicts
   with the 8 GB in the phase 11 record.
2. Which medical profile is served, and so whether the medical "served vectors" row is 45k or 180k.
3. pgvectorscale on Supabase: absent from the docs search; the extension catalog was not queried.
4. Bytes per vector for halfvec 1024, halfvec 512 and bit: derived from tuple sizes, not measured. The executor's halfvec
   measurement will confirm or correct the 4.1 KB anchor; the others need a local build.
5. OpenAI's MTEB figures for shortened vectors (62.3 and 61.6) and the statement that a re-normalised prefix is a valid
   embedding: recalled from OpenAI's 2024 announcement and embeddings guide; the search today confirmed only 62.3. The loss on
   retrieval in Italian and Chinese is unknown until the stage 2b comparison.
6. Binary quantization recall: "up to 99% with re-ranking" is from secondary write-ups of J. Katz's post; the table itself was
   not read.
7. Qdrant paid prices, Pinecone read-unit prices in eu-west-1, Turbopuffer and Pinecone latency, and whether Turbopuffer has an
   Irish region: not confirmed. Vendor prices change; read the pricing pages before an order.
8. The 1 to 3 ms dub1 to eu-west-1 round trip to a third-party cluster is a typical figure, not a measurement.
9. The 0.8 × shared_buffers and 0.4 × RAM thresholds are fitted to four medical observations; they should be re-fitted when
   the executor's measurements land.
