# Finance, Revision 7: what the owner does (plans 11-12, 11-13, 11-14, 11-16, 11-18, 11-21)

Short version of `11-REVISION-7-LEDGER.md` and step O-19a of `11-OWNER-STEPS.md`. Plan 11-11 has its own list in `11-REVISION-6-LEDGER.md`, section 7. Nothing below is a secret; never paste a key or the eval secret into the chat.

## Once, for all six plans

- [ ] Reply `preview route approved`. It lets the sessions change the **Preview** environment of `rag-fin` for their runs and put it back. Production is not touched by a run.

## Each time a plan's session says it is ready for its runs

One plan uses the Preview at a time. Each plan removes what it set when it ends.

- [ ] Vercel → `rag-fin` → Settings → Environment Variables: add `RAG_EVAL_SECRET` (random, 32 characters or more, Sensitive, **Preview only**).
- [ ] Enter the same value in the secure form the session opens for that plan's preview host (header `x-rag-eval-secret`).
- [ ] Add the vendor keys the session names (Sensitive, **Preview only**), see the table.
- [ ] Sign one address per object the session names in the bucket `eval-artifacts`, see the table.
- [ ] Only if the session reports the preview behind Vercel protection: reply `domain added` or `bypass in the proxy`.

| Plan | Vendor keys on Preview | Signed downloads | Signed uploads |
|---|---|---|---|
| 11-12 | `VOYAGE_API_KEY`; `DEEPINFRA_API_KEY` (optional: without it OpenRouter serves) | `golden/11-06/` (DEV half), `site/11-04/`, `site-ladder/11-11/` | `site-embedding/11-12/` |
| 11-13 | `VOYAGE_API_KEY`; `DEEPINFRA_API_KEY` (optional) | the three above, `site-embedding/11-12/` | `site-embedding-arms/11-13/` |
| 11-14 | `VOYAGE_API_KEY` (for the BM25-pool arm and the cap arms) | `golden/11-06/`, `site/11-04/`, `site-ladder/11-11/` | `site-settings/11-14/` |
| 11-16 | `VOYAGE_API_KEY` only if the ladder's leader uses a Voyage reranker | the three above, `terminology/11-15/` | `terms-arms/11-16/` |
| 11-18 | `VOYAGE_API_KEY` only if the base arm uses a Voyage reranker | `golden/11-06/`, `site/11-04/`, `site-ladder/11-11/` | `exp/11-18/` |
| 11-21 | `VOYAGE_API_KEY` only if the equivalence arm uses a Voyage reranker | the three above, `backup/11-05/backup-11-05.tar.gz` | `site-l/11-21/` |

Expected on Preview already (plans 11-01 and 11-04); confirm by name only if a session reports one missing: `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, the anon key, `OPENROUTER_API_KEY`.

## Database commands: the desk sheet and `执行`

No session may use the finance service-role key. A command that writes the database, or needs that key, comes as a sheet: the counts of a read-only check, then one SQL statement or one command line. The registered go or word comes first, as before. Then reply `执行`.

- A sheet with **one SQL statement**: after `执行` the session sends it itself and shows the state read again.
- A sheet with **a command line**: you run it at your desk, in a checkout of the commit the sheet names, with your own keys, and send the output back unedited.

| Plan | Your registered words, as before | Desk sheets (each needs `执行`) | Kind |
|---|---|---|---|
| 11-12 | decisions 19, 20, the caps; `start finance re-embed` and `go W-12-1` | per profile: `rag:reembed --dry-run` (before the word), `rag:reembed` (20 to 60 minutes each), a `--resume` or `--rollback` if needed; `rag:embedding` bind, bind-status, set-status | command lines; the `rag:embedding` lines may come as SQL. Your desk needs the keys of Voyage and of DeepInfra or OpenRouter. At most $6.00 |
| 11-13 | none | none | — |
| 11-14 | decision 21 (with `c`: decision 22, `voyage key set, opt-out on`), `go W-14-1`, `redeploy finance`, `smoke done`; on the restore path `restore finance`, `go W-14-2` | none | the site change is unchanged and is yours as before |
| 11-16 | the cap line; `sign in operator` **with the admin account the session may use**; `go W-16-1` to `go W-16-5`; `start terminology arms` | for a BM25 leader: `rag:lexstats check` for L; for W-16-5: `rag:relex --dry-run`, `rag:relex`, `rag:relex` back | the check may come as SQL; the relex lines are command lines. No vendor key |
| 11-18 | decisions 27, 28, 29, the caps; the admin account for the sign-in; `go W-18-1` to `go W-18-3`; `start finance translation`, later `start finance translation zh` | `rag:translate --dry-run`; `rag:translate` per target (many hours; you resume it); the same for `zh` | command lines. Your desk uses the key `rag-fin-translation`. At most $15.00, and $15.00 for `zh` |
| 11-21 | decision 30, the cap line, `start finance index L`; `go W-21-1` or `skip W-21-1`; `go W-21-2` if jobs failed | the ingest: stack start, sample dry run, each rank run, a resume, stack stop (about 4.5 hours; application, sidecar and worker on your machine); each retry of W-21-2; `rag:lexstats` status, enable, check | the ingest lines are command lines; a retry is SQL; the statistics lines may come as SQL. At most $3.00. **Still held by the proposed Revision 5** |

When your last desk command of a plan has ended, reply `desk stopped`.

## What you can leave

- Removing `RAG_EVAL_SECRET` from Preview: each session does it at its end. It also removes a vendor key it asked for, unless you write that the key stays.
- The plain switches of each arm on Preview: the session sets and removes them.

## Open points that need your answer

1. Can you run the ingest of organisation L at your desk (about 4.5 hours)? Without it plans 11-21, 11-16 and 11-18 wait.
2. Which admin account may the sessions of plans 11-16 and 11-18 sign in with? No session resets a password any more.
3. Paid desk commands are billed to your own desk keys. The caps are unchanged.
