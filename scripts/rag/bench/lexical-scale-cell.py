#!/usr/bin/env python3.12
"""Lexical scale gate plan (section 2): one cell run on a cell database, results into the results database (PGRESULTS, default
lsx_results). Called by `lexical-scale-bench.sh cell`. Synthetic neutral tokens only; every call is its own transaction.

  lexical-scale-cell.py <db> <cell> <scale> <I0|I1> <B0|B1> <acc 0|1> <gated|companion>

Per work_mem (registration), leg (TSR = hybrid_search_chunks lexical leg, BM25 = rag_bm25_search_chunks), token count and query: Sigma hits
over the caller's passing rows, then one warm-up call (ids and scores kept) and REPS timed calls. Around the timed calls of a work_mem and
leg the idx_scan counters of the two lexical GIN indexes are read (forced stats flush), and per token count one more call of the
registered EXPLAIN query runs under auto_explain (nested statements, ANALYZE, BUFFERS, JSON), whose plans are read back from the server
log by application_name."""
import json, os, re, sys, time
import psycopg2

HERE = os.path.dirname(os.path.abspath(__file__))
REG = json.load(open(os.path.join(HERE, 'lexical-scale-gate-cells.json')))
CALLER = 'o:00000000-0000-4000-a000-000000000000'
PROFILE = 'openai-3-small-1536'
LABEL = 'g:00000000-0000-4000-b000-000000000001'
IDX_NEW, IDX_OLD = 'idx_document_chunks_lexical_tenant_profile', 'idx_document_chunks_lexical_tsv'
LOG = os.environ.get('PGLOG', '/var/tmp/lsg-pg/log')
PORT = int(os.environ.get('PGPORT', 5544))

if len(sys.argv) > 1 and sys.argv[1] == 'term-order':
    db, cell, scale, index, bound, acc, kind = None, None, 0, 'I1', 'B1', False, 'gated'
else:
    db, cell, scale, index, bound, acc, kind = sys.argv[1:8]
scale, acc = int(scale), acc == '1'
assert index in ('I0', 'I1') and bound in ('B0', 'B1') and kind in ('gated', 'companion'), sys.argv
reps = int(os.environ.get('REPS', REG['reps_gated'] if kind == 'gated' else REG['reps_companion']))
tmo = REG['statement_timeout_s'][kind]


def connect(name):
    c = psycopg2.connect(host='/var/run/postgresql', port=PORT, user='postgres', dbname=name)
    c.autocommit = True
    return c


def term_order(argv):
    """Plan 04-56 arms (registration lexical-term-order-gate.json): lexical-scale-cell.py term-order <db> <cell> <scale> <head|arms|fallback>.
    head: before 1059, gather H, one warm-up call per query (arm HEAD); arms: P, T, U per query (one warm-up and REPS timed calls each);
    fallback: the caller's statistics state set to building, one tenant_df call per query (arm F), then back to ready. TSR leg only."""
    reg = json.load(open(os.path.join(HERE, 'lexical-term-order-gate.json')))
    tdb, tcell, tscale, phase = argv[0], argv[1], int(argv[2]), argv[3]
    assert phase in ('head', 'arms', 'fallback'), argv
    out = connect(os.environ.get('PGRESULTS', 'lsx_results')).cursor()
    out.execute("""CREATE TABLE IF NOT EXISTS term_order_runs (cell text, scale int, phase text, arm text, ntok int, qid int, tokens text[],
      hits bigint, runs_ms numeric[], ids uuid[], scores real[], note text, at timestamptz DEFAULT now(), seq bigserial)""")
    c = connect(tdb).cursor()
    for k, v in (('random_page_cost', '1.1'), ('max_parallel_workers_per_gather', '0'), ('jit', 'off'), ('work_mem', reg['work_mem']),
                 ('rag.lexical_candidate_limit', ''), ('rag.bm25_first_pass_limit', '')):
        c.execute(f'SET {k} = %s', (v,))
    sql = ("SELECT chunk_id, lexical_score FROM public.hybrid_search_chunks(p_tenant_key => %s, p_profile_id => %s, p_query_embedding => NULL, "
           "p_lexical_tokens => %s, p_dense_limit => 0, p_lexical_limit => 75) WHERE leg = 'lexical' ORDER BY rank")
    arms = {'HEAD': (str(reg['H']), ''), 'P': (str(reg['H']), ''), 'T': (str(reg['H']), 'tenant_df'), 'U': ('', ''), 'F': (str(reg['H']), 'tenant_df')}
    plan = {'head': ['HEAD'], 'arms': ['P', 'T', 'U'], 'fallback': ['F']}[phase]
    reps = int(os.environ.get('REPS', reg['reps'])) if phase == 'arms' else 0
    passing = ("c.tenant_key = %s AND c.is_current AND c.status IN ('ready', 'variant') AND c.chunking_profile_id = 'legacy'"
               " AND c.lexical_tsv @@ quote_literal(t.tok)::tsquery")
    if phase == 'fallback':
        c.execute("UPDATE public.rag_lexical_stats_state SET status = 'building' WHERE tenant_key = %s", (CALLER,))
    try:
        for n in reg['ntok']:
            for qid in reg['qids']:
                toks = [f'wlbk{(2 * qid + x) % 20}' for x in range(n)]
                c.execute('SET statement_timeout = 0')
                c.execute("SELECT sum((SELECT count(*) FROM public.document_chunks c WHERE " + passing + "))::bigint"
                          " FROM (SELECT DISTINCT u AS tok FROM unnest(%s::text[]) AS u) AS t", (CALLER, toks))
                hits = c.fetchone()[0]
                for arm in plan:
                    gather, order = arms[arm]
                    c.execute('SET rag.lexical_gather_limit = %s', (gather,))
                    c.execute('SET rag.lexical_gather_term_order = %s', (order,))
                    c.execute(f"SET statement_timeout = {reg['statement_timeout_s'] * 1000}")
                    runs, ids, scores, note = [], None, None, None
                    try:
                        for r in range(reps + 1):
                            t0 = time.perf_counter()
                            c.execute(sql, (CALLER, PROFILE, toks))
                            rows = c.fetchall()
                            if r:
                                runs.append(round((time.perf_counter() - t0) * 1000, 1))
                            else:
                                ids, scores = [x[0] for x in rows], [x[1] for x in rows]
                    except Exception as e:  # a timeout or a refusal is a result
                        note = (getattr(e, 'pgcode', '') or '') + ' ' + str(e).strip().splitlines()[0][:100]
                    out.execute('INSERT INTO term_order_runs (cell, scale, phase, arm, ntok, qid, tokens, hits, runs_ms, ids, scores, note)'
                                ' VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::uuid[],%s,%s)',
                                (tcell, tscale, phase, arm, n, qid, toks, hits, runs, ids, scores, note))
                    print(tcell, phase, arm, n, qid, hits, sorted(runs)[len(runs) // 2] if runs else None, note or '', flush=True)
    finally:
        c.execute('SET statement_timeout = 0')
        if phase == 'fallback':
            c.execute("UPDATE public.rag_lexical_stats_state SET status = 'ready' WHERE tenant_key = %s", (CALLER,))
    print(tcell, phase, 'done', flush=True)


if len(sys.argv) > 1 and sys.argv[1] == 'term-order':
    term_order(sys.argv[2:])
    sys.exit(0)

res = connect(os.environ.get('PGRESULTS', 'lsx_results')).cursor()
res.execute("""CREATE TABLE IF NOT EXISTS scale_runs (cell text, scale int, idx text, bound text, kind text, work_mem text, leg text, ntok int,
  qid int, tokens text[], hits bigint, runs_ms numeric[], ids uuid[], scores real[], note text, at timestamptz DEFAULT now(), seq bigserial)""")
res.execute("""CREATE TABLE IF NOT EXISTS scale_explain (cell text, scale int, idx text, bound text, kind text, work_mem text, leg text, ntok int,
  qid int, scans int, index_names text[], exact_blocks bigint, lossy_blocks bigint, rows_out bigint, removed_filter bigint,
  removed_recheck bigint, waste numeric, total_ms numeric, at timestamptz DEFAULT now(), seq bigserial)""")
res.execute("""CREATE TABLE IF NOT EXISTS scale_index_use (cell text, scale int, idx text, bound text, kind text, work_mem text, leg text,
  d_new bigint, d_old bigint, at timestamptz DEFAULT now(), seq bigserial)""")
res.execute("""CREATE TABLE IF NOT EXISTS scale_shape (cell text, scale int, idx text, tenant_key_hash text, profile text, is_current boolean,
  status text, labelled boolean, n bigint, heap_bytes bigint, total_bytes bigint, at timestamptz DEFAULT now(), seq bigserial)""")

con = connect(db)
cur = con.cursor()
for k, v in (('random_page_cost', '1.1'), ('max_parallel_workers_per_gather', '0'), ('jit', 'off')):
    cur.execute(f'SET {k} = %s', (v,))
gather = str(REG['H']) if bound == 'B1' else ''
cur.execute('SET rag.lexical_candidate_limit = %s', ('',))
cur.execute('SET rag.lexical_gather_limit = %s', (gather,))

if kind == 'gated':
    cur.execute("""SELECT left(md5(c.tenant_key), 8), c.chunking_profile_id, c.is_current, c.status, NOT (c.access_groups @> ARRAY['all']),
      count(*) FROM public.document_chunks c GROUP BY 1, 2, 3, 4, 5 ORDER BY 1, 2, 3, 4, 5""")
    shape = cur.fetchall()
    cur.execute("SELECT pg_relation_size('public.document_chunks'), pg_total_relation_size('public.document_chunks')")
    hb, tb = cur.fetchone()
    for r in shape:
        res.execute('INSERT INTO scale_shape (cell, scale, idx, tenant_key_hash, profile, is_current, status, labelled, n, heap_bytes, total_bytes)'
                    ' VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)', (cell, scale, index, *r, hb, tb))

ACC = ", p_access_keys => ARRAY['all'], p_access_all => false" if acc else ''
SQL = {
    'TSR': ("SELECT chunk_id, lexical_score FROM public.hybrid_search_chunks(p_tenant_key => %s, p_profile_id => %s, p_query_embedding => NULL, "
            "p_lexical_tokens => %s, p_dense_limit => 0, p_lexical_limit => 75" + ACC + ") WHERE leg = 'lexical' ORDER BY rank"),
    'BM25': ("SELECT chunk_id, lexical_score FROM public.rag_bm25_search_chunks(p_tenant_key => %s, p_profile_id => %s, p_query_embedding => NULL, "
             "p_lexical_tokens => %s, p_lexical_limit => 75, p_k1 => 1.2, p_b => 0.75, p_candidate_limit => 500" + ACC + ") ORDER BY rank"),
}
PASS = ("c.tenant_key = %s AND c.is_current AND c.status IN ('ready', 'variant') AND c.chunking_profile_id = 'legacy'"
        + (" AND c.access_groups && ARRAY['all']" if acc else '') + " AND c.lexical_tsv @@ ")


def tokens(n, qid):
    return [f'wlbk{(2 * qid + x) % 20}' for x in range(n)]


hits_cache = {}


def sigma_hits(toks):
    key = tuple(sorted(set(toks)))
    if key not in hits_cache:
        cur.execute('SET statement_timeout = 0')
        cur.execute("SELECT sum((SELECT count(*) FROM public.document_chunks c WHERE " + PASS + "quote_literal(t.tok)::tsquery))::bigint"
                    " FROM (SELECT DISTINCT u AS tok FROM unnest(%s::text[]) AS u) AS t", (CALLER, list(key)))
        hits_cache[key] = cur.fetchone()[0]
    return hits_cache[key]


def index_counts():
    cur.execute('SELECT pg_stat_force_next_flush()')
    cur.execute('SELECT 1')
    time.sleep(1.2)
    cur.execute('SELECT pg_stat_clear_snapshot()')
    cur.execute('SELECT indexrelname, idx_scan FROM pg_stat_user_indexes WHERE indexrelname IN (%s, %s)', (IDX_NEW, IDX_OLD))
    d = dict(cur.fetchall())
    return d.get(IDX_NEW, 0), d.get(IDX_OLD, 0)


def walk(node, acc_):
    if node.get('Node Type') == 'Bitmap Heap Scan' and node.get('Relation Name') == 'document_chunks' and 'lexical_tsv' in (node.get('Recheck Cond') or ''):
        loops = node.get('Actual Loops', 1) or 1
        names = []

        def idx(n):
            if n.get('Node Type') == 'Bitmap Index Scan':
                names.append(n.get('Index Name'))
            for ch in n.get('Plans', []):
                idx(ch)
        for ch in node.get('Plans', []):
            idx(ch)
        acc_['scans'] += 1
        acc_['names'].update(names)
        acc_['exact'] += node.get('Exact Heap Blocks', 0) or 0
        acc_['lossy'] += node.get('Lossy Heap Blocks', 0) or 0
        acc_['rows'] += (node.get('Actual Rows', 0) or 0) * loops
        acc_['filt'] += node.get('Rows Removed by Filter', 0) or 0
        acc_['recheck'] += node.get('Rows Removed by Index Recheck', 0) or 0
    for ch in node.get('Plans', []):
        walk(ch, acc_)


def explain(leg, toks, app):
    start = os.path.getsize(LOG)
    cur.execute('SET application_name = %s', (app,))
    cur.execute("LOAD 'auto_explain'")
    for k, v in (('auto_explain.log_min_duration', '0'), ('auto_explain.log_analyze', 'on'), ('auto_explain.log_buffers', 'on'),
                 ('auto_explain.log_nested_statements', 'on'), ('auto_explain.log_format', 'json'), ('auto_explain.log_timing', 'on')):
        cur.execute(f'SET {k} = %s', (v,))
    t0 = time.perf_counter()
    cur.execute(SQL[leg], (CALLER, PROFILE, toks))
    cur.fetchall()
    ms = round((time.perf_counter() - t0) * 1000, 1)
    cur.execute('SET auto_explain.log_min_duration = -1')
    cur.execute('SET application_name = %s', ('lsg',))
    time.sleep(0.3)
    with open(LOG, 'rb') as f:
        f.seek(start)
        text = f.read().decode('utf-8', 'replace')
    acc_ = {'scans': 0, 'names': set(), 'exact': 0, 'lossy': 0, 'rows': 0, 'filt': 0, 'recheck': 0}
    for m in re.finditer(r'@@' + re.escape(app) + r'@@ LOG:  duration: [0-9.]+ ms  plan:\n(.*?)(?=\n\S|\Z)', text, re.S):
        body = m.group(1)
        try:
            plan = json.loads(body)
        except ValueError:
            continue
        walk(plan.get('Plan', {}), acc_)
    waste = round((acc_['rows'] + acc_['filt'] + acc_['recheck']) / acc_['rows'], 3) if acc_['rows'] else None
    return acc_, waste, ms


for wm in REG['work_mem']:
    cur.execute('SET work_mem = %s', (wm,))
    for leg in ('TSR', 'BM25'):
        cur.execute('SET rag.bm25_first_pass_limit = %s', (str(REG['bm25_first_pass_limit']) if bound == 'B1' and leg == 'BM25' else '',))
        plan_rows = []
        for n in REG['ntok']:
            for qid in REG['qids']:
                toks = tokens(n, qid)
                plan_rows.append((n, qid, toks, sigma_hits(toks)))
        n0, o0 = index_counts()
        for n, qid, toks, hits in plan_rows:
            cur.execute(f'SET statement_timeout = {tmo * 1000}')
            runs, ids, scores, note = [], None, None, None
            try:
                for r in range(reps + 1):
                    t0 = time.perf_counter()
                    cur.execute(SQL[leg], (CALLER, PROFILE, toks))
                    rows = cur.fetchall()
                    if r:
                        runs.append(round((time.perf_counter() - t0) * 1000, 1))
                    else:
                        ids, scores = [x[0] for x in rows], [x[1] for x in rows]
            except Exception as e:  # a timeout or a refusal is a result
                note = (getattr(e, 'pgcode', '') or '') + ' ' + str(e).strip().splitlines()[0][:100]
            res.execute('INSERT INTO scale_runs (cell, scale, idx, bound, kind, work_mem, leg, ntok, qid, tokens, hits, runs_ms, ids, scores, note)'
                        ' VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::uuid[],%s,%s)',
                        (cell, scale, index, bound, kind, wm, leg, n, qid, toks, hits, runs, ids, scores, note))
            print(cell, kind, bound, wm, leg, n, qid, hits, sorted(runs)[len(runs) // 2] if runs else None, note or '', flush=True)
        cur.execute('SET statement_timeout = 0')
        n1, o1 = index_counts()
        res.execute('INSERT INTO scale_index_use (cell, scale, idx, bound, kind, work_mem, leg, d_new, d_old) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)',
                    (cell, scale, index, bound, kind, wm, leg, n1 - n0, o1 - o0))
        if kind == 'gated' or os.environ.get('EXPLAIN_COMPANION') == '1':
            for n in REG['ntok']:
                qid = REG['explain_qid']
                cur.execute(f'SET statement_timeout = {tmo * 1000}')
                try:
                    a, waste, ms = explain(leg, tokens(n, qid), f'lsgx{os.getpid()}{n}{leg}{wm}')
                except Exception as e:
                    print('explain failed', e, flush=True)
                    cur.execute("SET auto_explain.log_min_duration = -1")
                    continue
                cur.execute('SET statement_timeout = 0')
                res.execute('INSERT INTO scale_explain (cell, scale, idx, bound, kind, work_mem, leg, ntok, qid, scans, index_names, exact_blocks,'
                            ' lossy_blocks, rows_out, removed_filter, removed_recheck, waste, total_ms) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)',
                            (cell, scale, index, bound, kind, wm, leg, n, qid, a['scans'], sorted(x for x in a['names'] if x), a['exact'], a['lossy'],
                             a['rows'], a['filt'], a['recheck'], waste, ms))
                print('explain', cell, wm, leg, n, a['scans'], sorted(x for x in a['names'] if x), 'lossy', a['lossy'], 'W', waste, ms, flush=True)
print(cell, kind, bound, 'done', flush=True)
