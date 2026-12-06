#!/usr/bin/env python3.12
"""Warm median of 5 per (query, size) for one variant. Needs python3-psycopg2 (apt) on python3.12; each call is its own transaction
(hybrid_search_chunks creates a temp table that lives to the end of the transaction)."""
import os, statistics, sys, time
import psycopg2

scale, var, sizes = int(sys.argv[1]), sys.argv[2], [int(x) for x in sys.argv[3].split(',')]
tmo = int(sys.argv[4]) if len(sys.argv) > 4 else 300
qids = [int(x) for x in sys.argv[5].split(",")] if len(sys.argv) > 5 else list(range(5))
TENANT, PROFILE = 's:default', 'openai-3-small-1536'
con = psycopg2.connect(host='/var/run/postgresql', port=int(os.environ.get('PGPORT', 5544)), user='postgres', dbname=os.environ.get('PGDB', 'bench'))
con.autocommit = True
cur = con.cursor()
cur.execute('SET random_page_cost = 1.1')
cur.execute(f"SET statement_timeout = {tmo * 1000}")
cur.execute("SET rag.lexical_candidate_limit = %s", ('0' if var == 'a' else '',))
if var in ('a', 'b'):
    sql = ("SELECT count(*) FROM public.hybrid_search_chunks(p_tenant_key => %s, p_profile_id => %s, p_query_embedding => NULL, "
           "p_lexical_tokens => %s, p_dense_limit => 0, p_lexical_limit => 75) WHERE leg = 'lexical'")
    extra = ()
else:
    sql = ("SELECT count(*) FROM public.rag_bm25_search_chunks(p_tenant_key => %s, p_profile_id => %s, p_query_embedding => NULL, "
           "p_lexical_tokens => %s, p_lexical_limit => 75, p_k1 => 1.2, p_b => 0.75, p_candidate_limit => " + ('1' if var == 'c' else '500') + ")")
for n in sizes:
    for qid in qids:
        toks = [f'wlbk{(2 * qid + x) % 20}' for x in range(n)]
        cur.execute("SET statement_timeout = 0")
        cur.execute("SELECT count(*) FROM public.document_chunks c WHERE c.tenant_key = %s AND c.is_current AND c.lexical_tsv @@ public.rag_lexical_tsquery(%s)", (TENANT, toks))
        matches = cur.fetchone()[0]
        cur.execute(f"SET statement_timeout = {tmo * 1000}")
        runs, note = [], None
        try:
            for r in range(6):
                t0 = time.perf_counter()
                cur.execute(sql, (TENANT, PROFILE, toks))
                cur.fetchall()
                if r:
                    runs.append(round((time.perf_counter() - t0) * 1000, 1))
        except Exception as e:  # timeout or refusal is a result
            note = (getattr(e, 'pgcode', '') or '') + ' ' + str(e).strip().splitlines()[0][:80]
            runs = []
        med = round(statistics.median(runs), 1) if runs else None
        cur.execute("SET statement_timeout = 0")
        cur.execute("INSERT INTO bench_results VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)", (scale, var, n, qid, toks, matches, med, runs, note))
        print(scale, var, n, qid, matches, med, note or '', flush=True)
