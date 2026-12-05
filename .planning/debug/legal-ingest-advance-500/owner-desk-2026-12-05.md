# Legal owner desk, 2026-12-05 (project qxtrsysycjypvnamozzt, multi-tenant)

Main at 20cafc39 (train 77). Owner's own phrases typed in the desk session: 1028, 1029, 1030 (after train 77 merged), re-queue 21; 1030 re-confirmed by the owner after a tool-permission block. Management API only; no service-role key used.

| UTC | Step | Result |
|---|---|---|
| 08:10:11Z | 1028 (train75-live.sql, one script) | HTTP 201; precondition true x4; setter_skips_unchanged_chunks true, retry_resumes_version true; anon/authenticated no EXECUTE, service_role yes |
| 08:10:24Z | 1029 (1029-live.sql) | HTTP 201; has_1028_setter true; 4 checks true; grants as expected |
| 08:11:30Z | 1030 (migration file verbatim) | HTTP 201; retry refuses deleted, keeps 1028 resume; fail/advance bodies carry deleted guard; 1029 setter guard kept; grants ok |
| 08:11:47Z–08:12:27Z | rag_retry_ingestion_job x21 (actor = operator admin, one statement per job) | all 21 HTTP 201, status queued, retries 0 |

Read-back: batch 0dd25ee0-56ce-4e2c-ac8b-61ca7877c285 non-ready jobs = 21 queued (20 stage images, 1 stage chunk), none dead-lettered; documents processing / processing_status queued; 6,734 chunks back in processing, 0 failed; 21 rag_admin_audit retry rows. Next: backfill --resume (plan 10-05, decision 46 (a)).

## Per-job log
```
2026-12-05T08:11:47Z b92e5d86-aed7-4825-b4bd-7ea30a3c7f51 [{"id":"b92e5d86-aed7-4825-b4bd-7ea30a3c7f51","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:11:48Z 87c04256-423c-4e4e-ad22-763dd05dae27 [{"id":"87c04256-423c-4e4e-ad22-763dd05dae27","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:11:49Z 1d425239-d640-4a5e-ac18-61d81dc4a410 [{"id":"1d425239-d640-4a5e-ac18-61d81dc4a410","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:11:50Z 0e805404-7025-4756-92f3-361698069438 [{"id":"0e805404-7025-4756-92f3-361698069438","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:11:51Z 144d3185-24ba-43e1-9eeb-3e5549b3309f [{"id":"144d3185-24ba-43e1-9eeb-3e5549b3309f","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:15Z 00e52690-569f-47b5-b508-23f43594096c [{"id":"00e52690-569f-47b5-b508-23f43594096c","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:16Z 09900989-bcdd-4daa-96e4-ed2cfa6fce83 [{"id":"09900989-bcdd-4daa-96e4-ed2cfa6fce83","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:17Z 1328a466-791a-487c-a09f-041cb825a549 [{"id":"1328a466-791a-487c-a09f-041cb825a549","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:17Z 18730413-65ec-4e86-a048-a9eed2254031 [{"id":"18730413-65ec-4e86-a048-a9eed2254031","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:18Z 26d84dcd-8d22-4f1c-9c1b-7821a7259ca2 [{"id":"26d84dcd-8d22-4f1c-9c1b-7821a7259ca2","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:19Z 514ee762-6332-4913-93fc-07aab73fd832 [{"id":"514ee762-6332-4913-93fc-07aab73fd832","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:20Z 6b3fcf02-f70b-4c24-b241-b900389a63fd [{"id":"6b3fcf02-f70b-4c24-b241-b900389a63fd","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:21Z 7379ebcf-7852-4500-8bce-fd567aa923c6 [{"id":"7379ebcf-7852-4500-8bce-fd567aa923c6","status":"queued","stage":"chunk","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:21Z 91910016-e417-4bb3-a8d7-f6db0d1fe957 [{"id":"91910016-e417-4bb3-a8d7-f6db0d1fe957","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:22Z 96f41d1b-e823-4bda-b402-a60f341d7f69 [{"id":"96f41d1b-e823-4bda-b402-a60f341d7f69","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:23Z 9ce14d15-458c-4887-a8d9-636619d0e4f3 [{"id":"9ce14d15-458c-4887-a8d9-636619d0e4f3","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:24Z a98a8385-5030-4c02-9e6d-26ff7e037041 [{"id":"a98a8385-5030-4c02-9e6d-26ff7e037041","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:25Z b20f62ee-e961-4fd8-a1f0-871bdca600d0 [{"id":"b20f62ee-e961-4fd8-a1f0-871bdca600d0","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:25Z bb49a50f-fa31-43d3-9b36-3c26bd537975 [{"id":"bb49a50f-fa31-43d3-9b36-3c26bd537975","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:26Z da2465d5-f6ca-4a0d-aff0-8e7dcdcad158 [{"id":"da2465d5-f6ca-4a0d-aff0-8e7dcdcad158","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
2026-12-05T08:12:27Z eb4a5d5d-9503-4acb-95da-65cac0b84f99 [{"id":"eb4a5d5d-9503-4acb-95da-65cac0b84f99","status":"queued","stage":"images","retries":0,"error_class":null}] HTTP 201 
```
