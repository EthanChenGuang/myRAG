#!/usr/bin/env python3.12
"""Warm median per (query, size) for one variant. Needs python3-psycopg2 (apt) on python3.12; each call is its own transaction
(hybrid_search_chunks creates a temp table that lives to the end of the transaction).
Variants: a = hybrid 1026 text (rag.lexical_candidate_limit 0), b = hybrid 1035 default cap, c = bm25 pass 1 only (p_candidate_limit 1),
d = bm25 full call (1026 text), e = bm25 with rag.bm25_first_pass_limit 1 (1036 bounded), f = b plus rag.lexical_gather_limit GATHER (1043),
g = e plus rag.lexical_gather_limit GATHER. Env: WORK_MEM (default 4MB), REPS (timed runs after one warm-up, default 5), GATHER (default 50000).
The warm-up call's chunk ids and scores (ordered by rank) and the cell's Sigma hits (sum over its tokens of the chunks matching that token)
are stored with the timings."""
import json, os, statistics, sys, time
import psycopg2


def cutoff_main(argv):
    """Plan 08.1-34 (G34-5): cutoff <scale> <TSR|BM25> <G0|G50K> <side> <mix.json>. side is off or a registered share (0.10, 0.20,
    0.30): off sends each query's full token array, a share its cut array from the mix file. One warm-up and REPS timed calls per query,
    the median kept; the warm-up's top ids and the query's Sigma hits (sum over its tokens of the chunks matching that token) are stored.
    rag.bm25_first_pass_limit is 1 on the BM25 leg exactly when the gather limit is set (G50K)."""
    scale, leg, gather, side, mix_path = int(argv[0]), argv[1], argv[2], argv[3], argv[4]
    assert leg in ('TSR', 'BM25') and gather in ('G0', 'G50K'), (leg, gather)
    reps = int(os.environ.get('REPS', '5'))
    mix = json.load(open(mix_path))
    con = psycopg2.connect(host='/var/run/postgresql', port=int(os.environ.get('PGPORT', 5544)), user='postgres', dbname=os.environ.get('PGDB', 'bench'))
    con.autocommit = True
    cur = con.cursor()
    cur.execute("""CREATE TABLE IF NOT EXISTS bench_cutoff (scale bigint, leg text, gather text, side text, qid int, ntok int, median_ms numeric,
      runs_ms numeric[], hits bigint, ids uuid[], note text, seq bigserial)""")
    for setting, value in (('random_page_cost', '1.1'), ('max_parallel_workers_per_gather', '0'), ('jit', 'off'), ('work_mem', os.environ.get('WORK_MEM', '4MB'))):
        cur.execute(f'SET {setting} = %s', (value,))
    cur.execute("SET rag.lexical_gather_limit = %s", ('50000' if gather == 'G50K' else '',))
    cur.execute("SET rag.bm25_first_pass_limit = %s", ('1' if gather == 'G50K' and leg == 'BM25' else '',))
    if leg == 'TSR':
        sql = ("SELECT chunk_id FROM public.hybrid_search_chunks(p_tenant_key => %s, p_profile_id => %s, p_query_embedding => NULL, "
               "p_lexical_tokens => %s, p_dense_limit => 0, p_lexical_limit => 75) WHERE leg = 'lexical' ORDER BY rank")
    else:
        sql = ("SELECT chunk_id FROM public.rag_bm25_search_chunks(p_tenant_key => %s, p_profile_id => %s, p_query_embedding => NULL, "
               "p_lexical_tokens => %s, p_lexical_limit => 75, p_k1 => 1.2, p_b => 0.75, p_candidate_limit => 500) ORDER BY rank")
    pred = "c.tenant_key = %s AND c.is_current AND c.lexical_tsv @@ "
    for query in mix['queries']:
        toks = query['tokens'] if side == 'off' else query['cut'][side]
        cur.execute("SET statement_timeout = 0")
        cur.execute("SELECT sum((SELECT count(*) FROM public.document_chunks c WHERE " + pred + "quote_literal(t.tok)::tsquery))::bigint"
                    " FROM (SELECT DISTINCT u AS tok FROM unnest(%s::text[]) AS u) AS t", (TENANT, toks))
        hits = cur.fetchone()[0]
        cur.execute("SET statement_timeout = 300000")
        runs, ids, note = [], None, None
        try:
            for r in range(reps + 1):
                t0 = time.perf_counter()
                cur.execute(sql, (TENANT, PROFILE, toks))
                rows = cur.fetchall()
                if r:
                    runs.append(round((time.perf_counter() - t0) * 1000, 1))
                else:
                    ids = [row[0] for row in rows]
        except Exception as e:
            note = (getattr(e, 'pgcode', '') or '') + ' ' + str(e).strip().splitlines()[0][:80]
            runs = []
        med = round(statistics.median(runs), 1) if runs else None
        cur.execute("SET statement_timeout = 0")
        cur.execute("INSERT INTO bench_cutoff (scale, leg, gather, side, qid, ntok, median_ms, runs_ms, hits, ids, note) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::uuid[],%s)",
                    (scale, leg, gather, side, query['qid'], len(toks), med, runs, hits, ids, note))
    print(scale, leg, gather, side, 'done', flush=True)


TENANT, PROFILE = 's:default', 'openai-3-small-1536'
if len(sys.argv) > 1 and sys.argv[1] == 'cutoff':
    cutoff_main(sys.argv[2:])
    sys.exit(0)

scale, var, sizes = int(sys.argv[1]), sys.argv[2], [int(x) for x in sys.argv[3].split(',')]
tmo = int(sys.argv[4]) if len(sys.argv) > 4 else 300
qids = [int(x) for x in sys.argv[5].split(",")] if len(sys.argv) > 5 else list(range(5))
work_mem = os.environ.get('WORK_MEM', '4MB')
reps = int(os.environ.get('REPS', '5'))
gather = int(os.environ.get('GATHER', '50000'))
assert var in 'abcdefg' and len(var) == 1, var
TENANT, PROFILE = 's:default', 'openai-3-small-1536'
con = psycopg2.connect(host='/var/run/postgresql', port=int(os.environ.get('PGPORT', 5544)), user='postgres', dbname=os.environ.get('PGDB', 'bench'))
con.autocommit = True
cur = con.cursor()
cur.execute("""ALTER TABLE bench_results ADD COLUMN IF NOT EXISTS work_mem text, ADD COLUMN IF NOT EXISTS reps int,
  ADD COLUMN IF NOT EXISTS gather int, ADD COLUMN IF NOT EXISTS hits bigint, ADD COLUMN IF NOT EXISTS ids uuid[],
  ADD COLUMN IF NOT EXISTS scores real[], ADD COLUMN IF NOT EXISTS seq bigserial""")
cur.execute('SET random_page_cost = 1.1')
cur.execute('SET max_parallel_workers_per_gather = 0')
cur.execute('SET jit = off')
cur.execute('SET work_mem = %s', (work_mem,))
cur.execute('SHOW work_mem')
work_mem_read = cur.fetchone()[0]
cur.execute("SET rag.lexical_candidate_limit = %s", ('0' if var == 'a' else '',))
cur.execute("SET rag.bm25_first_pass_limit = %s", ('1' if var in ('e', 'g') else '',))
cur.execute("SET rag.lexical_gather_limit = %s", (str(gather) if var in ('f', 'g') else '',))
gather_rec = gather if var in ('f', 'g') else None
if var in ('a', 'b', 'f'):
    sql = ("SELECT chunk_id, lexical_score FROM public.hybrid_search_chunks(p_tenant_key => %s, p_profile_id => %s, p_query_embedding => NULL, "
           "p_lexical_tokens => %s, p_dense_limit => 0, p_lexical_limit => 75) WHERE leg = 'lexical' ORDER BY rank")
else:
    sql = ("SELECT chunk_id, lexical_score FROM public.rag_bm25_search_chunks(p_tenant_key => %s, p_profile_id => %s, p_query_embedding => NULL, "
           "p_lexical_tokens => %s, p_lexical_limit => 75, p_k1 => 1.2, p_b => 0.75, p_candidate_limit => " + ('1' if var == 'c' else '500') + ") ORDER BY rank")
PRED = "c.tenant_key = %s AND c.is_current AND c.lexical_tsv @@ "
for n in sizes:
    for qid in qids:
        toks = [f'wlbk{(2 * qid + x) % 20}' for x in range(n)]
        cur.execute("SET statement_timeout = 0")
        cur.execute("SELECT count(*) FROM public.document_chunks c WHERE " + PRED + "public.rag_lexical_tsquery(%s)", (TENANT, toks))
        matches = cur.fetchone()[0]
        cur.execute("SELECT sum((SELECT count(*) FROM public.document_chunks c WHERE " + PRED + "quote_literal(t.tok)::tsquery))::bigint"
                    " FROM (SELECT DISTINCT u AS tok FROM unnest(%s::text[]) AS u) AS t", (TENANT, toks))
        hits = cur.fetchone()[0]
        cur.execute(f"SET statement_timeout = {tmo * 1000}")
        runs, note, ids, scores = [], None, None, None
        try:
            for r in range(reps + 1):
                t0 = time.perf_counter()
                cur.execute(sql, (TENANT, PROFILE, toks))
                rows = cur.fetchall()
                if r:
                    runs.append(round((time.perf_counter() - t0) * 1000, 1))
                else:
                    ids, scores = [row[0] for row in rows], [row[1] for row in rows]
        except Exception as e:  # timeout or refusal is a result
            note = (getattr(e, 'pgcode', '') or '') + ' ' + str(e).strip().splitlines()[0][:80]
            runs = []
        med = round(statistics.median(runs), 1) if runs else None
        cur.execute("SET statement_timeout = 0")
        cur.execute("INSERT INTO bench_results (scale, variant, ntok, qid, tokens, matches, median_ms, runs_ms, note, work_mem, reps, gather, hits, ids, scores)"
                    " VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::uuid[],%s)",
                    (scale, var, n, qid, toks, matches, med, runs, note, work_mem_read, len(runs), gather_rec, hits, ids, scores))
        print(scale, var, work_mem_read, n, qid, matches, hits, med, note or '', flush=True)
