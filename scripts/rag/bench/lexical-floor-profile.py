#!/usr/bin/env python3.12
"""Plan 04-57 profile (registration lexical-floor-gate.json, key `profile`): one search call of each leg decomposed into named parts.

  lexical-floor-profile.py <db> <cell> [H]      (local PG16 bench only; PGPORT default 5544, PGRESULTS default lsx_results, PGLOG the server log)

Timing pass: pg_stat_statements (track = all, track_utility = off in the session), reset before each call; per leg, token count and query one
warm-up and 5 timed calls. Each call's nested statements are grouped by role from their text: stats_reads, gather (one per gathered term),
final (first pass / rescoring, scoring and projection in one statement), other_setup; plpgsql = the top-level time minus the nested total.
Split pass: auto_explain (nested statements, ANALYZE, BUFFERS, timing, JSON), one call per token count and query, read back from the server
log by application_name; it gives only the ratios that split gather (bitmap, heap, rest) and final (first_pass, scoring, projection), and the
heap blocks per gathered row. Rows go to table floor_profile; the markdown tables are printed (header `| role | ...`). Synthetic tokens only."""
import json, os, re, statistics, sys, time
import psycopg2

HERE = os.path.dirname(os.path.abspath(__file__))
REG = json.load(open(os.path.join(HERE, 'lexical-floor-gate.json')))
CALLER = 'o:00000000-0000-4000-a000-000000000000'
PROFILE = 'openai-3-small-1536'
PORT = int(os.environ.get('PGPORT', 5544))
LOG = os.environ.get('PGLOG', '/var/log/postgresql/postgresql-16-bench.log')
TAG = os.environ.get('FLOOR_TAG', 'base')
SQL = {
    'TSR': ("SELECT chunk_id, lexical_score FROM public.hybrid_search_chunks(p_tenant_key => %s, p_profile_id => %s, p_query_embedding => NULL, "
            "p_lexical_tokens => %s, p_dense_limit => 0, p_lexical_limit => 75) WHERE leg = 'lexical' ORDER BY rank"),
    'BM25': ("SELECT chunk_id, lexical_score FROM public.rag_bm25_search_chunks(p_tenant_key => %s, p_profile_id => %s, p_query_embedding => NULL, "
             "p_lexical_tokens => %s, p_lexical_limit => 75, p_k1 => 1.2, p_b => 0.75, p_candidate_limit => 500) ORDER BY rank"),
}
GATHER_PREFIX = '/* lexical-gather-bounded */ WITH q AS MATERIALIZED (SELECT pg_catalog.quote_literal('
FINAL_PREFIX = {'BM25': 'WITH q AS MATERIALIZED (SELECT u.tok, u.idf', 'TSR': '/* lexical-gather-bounded */ WITH hits AS MATERIALIZED'}
STATS_TABLES = ('rag_lexical_stats_state', 'rag_lexical_corpus', 'rag_lexical_df')
FIRST_PASS_CTES = {'hit', 'pre0', 'pre', 'cand'}
SCORING_CTES = {'scored', 'top', 'hits'}
ROLES = ['stats_reads', 'gather.bitmap', 'gather.heap', 'gather.rest', 'first_pass', 'scoring', 'projection', 'other_setup', 'plpgsql']


def role_of(leg, q):
    if q.startswith(GATHER_PREFIX):
        return 'gather'
    if q.startswith(FINAL_PREFIX[leg]):
        return 'final'
    if any(t in q for t in STATS_TABLES):
        return 'stats_reads'
    return 'other_setup'


def tokens(n, qid):
    return [f'wlbk{(2 * qid + x) % 20}' for x in range(n)]


def pct(xs, p):
    xs = sorted(xs)
    return xs[max(0, -(-p * len(xs) // 100) - 1)] if xs else None


def excl_walk(node, label, acc, cte_total):
    """Exclusive time per node (total x loops minus non-CTE children), attributed to the nearest enclosing CTE label; CTE subplans are
    walked under their own label; an inlined `top` (first Limit under the main query) is labelled top; a CTE Scan's time minus its CTE's own time (the pull that computed it) is its exclusive part."""
    loops = node.get('Actual Loops', 1) or 1
    tot = (node.get('Actual Total Time', 0) or 0) * loops
    if label == 'main' and node.get('Node Type') == 'Limit':
        label = 'top'  # BM25: the inlined top/scored CTEs (LIMIT $13 over the per-candidate BM25 SubPlan) under the projection
    kids = node.get('Plans', [])
    sub = 0.0
    for ch in kids:
        name = ch.get('Subplan Name') or ''
        if name.startswith('CTE '):
            excl_walk(ch, name[4:], acc, cte_total)
            continue
        sub += (ch.get('Actual Total Time', 0) or 0) * (ch.get('Actual Loops', 1) or 1)
        excl_walk(ch, label, acc, cte_total)
    e = tot - sub
    if node.get('Node Type') == 'CTE Scan':
        e = max(0.0, e - cte_total.pop(node.get('CTE Name'), 0.0))
    nt = node.get('Node Type')
    key = label
    if nt in ('Bitmap Index Scan', 'BitmapOr', 'BitmapAnd'):
        key = label + ':bitmap'
    elif nt == 'Bitmap Heap Scan' and node.get('Relation Name') == 'document_chunks':
        key = label + ':heap'
        acc['blocks'] = acc.get('blocks', 0) + (node.get('Exact Heap Blocks', 0) or 0) + (node.get('Lossy Heap Blocks', 0) or 0)
        acc['rows'] = acc.get('rows', 0) + (node.get('Actual Rows', 0) or 0) * loops
        acc['removed'] = acc.get('removed', 0) + (node.get('Rows Removed by Filter', 0) or 0)
    acc[key] = acc.get(key, 0.0) + max(0.0, e)


def cte_totals(node, out):
    for ch in node.get('Plans', []):
        name = ch.get('Subplan Name') or ''
        if name.startswith('CTE '):
            out[name[4:]] = (ch.get('Actual Total Time', 0) or 0) * (ch.get('Actual Loops', 1) or 1)
        cte_totals(ch, out)
    return out


def main(argv):
    db, cell = argv[0], argv[1]
    h = int(argv[2]) if len(argv) > 2 else 50000
    res = psycopg2.connect(host='/var/run/postgresql', port=PORT, user='postgres', dbname=os.environ.get('PGRESULTS', 'lsx_results'))
    res.autocommit = True
    out = res.cursor()
    out.execute("""CREATE TABLE IF NOT EXISTS floor_profile (tag text, cell text, h int, leg text, ntok int, qid int, rep int, total_ms float8,
      stats_ms float8, gather_ms float8, gather_calls int, final_ms float8, other_ms float8, at timestamptz DEFAULT now(), seq bigserial)""")
    out.execute("""CREATE TABLE IF NOT EXISTS floor_split (tag text, cell text, h int, leg text, ntok int, qid int, split jsonb,
      at timestamptz DEFAULT now(), seq bigserial)""")
    out.execute('DELETE FROM floor_profile WHERE tag = %s AND cell = %s AND h = %s', (TAG, cell, h))
    out.execute('DELETE FROM floor_split WHERE tag = %s AND cell = %s AND h = %s', (TAG, cell, h))
    con = psycopg2.connect(host='/var/run/postgresql', port=PORT, user='postgres', dbname=db)
    con.autocommit = True
    c = con.cursor()
    c.execute('CREATE EXTENSION IF NOT EXISTS pg_stat_statements')
    for k, v in (('random_page_cost', '1.1'), ('max_parallel_workers_per_gather', '0'), ('jit', 'off'), ('work_mem', '4MB'),
                 ('rag.lexical_candidate_limit', ''), ('rag.lexical_gather_term_order', ''), ('rag.lexical_gather_limit', str(h)),
                 ('pg_stat_statements.track', 'all'), ('pg_stat_statements.track_utility', 'off'), ('statement_timeout', '300000')):
        c.execute(f'SET {k} = %s', (v,))
    c.execute("SELECT coalesce(current_setting('rag.lexical_gather_term_order', true), ''),"
              " (SELECT count(*) FROM public.rag_runtime_settings WHERE key = 'lexical_gather_term_order')")
    if c.fetchone() != ('', 0):
        raise SystemExit('arm P assertion failed')
    if os.environ.get('RESCORE_ARM'):
        c.execute("SELECT coalesce(current_setting('rag.lexical_rescore_match', true), ''),"
                  " (SELECT count(*) FROM public.rag_runtime_settings WHERE key = 'lexical_rescore_match')")
        if c.fetchone() != (os.environ['RESCORE_ARM'], 0):
            raise SystemExit('rescoring arm assertion failed')
    c.execute("SELECT avg(pg_column_size(c.*))::int FROM public.document_chunks c WHERE c.tenant_key = %s AND c.is_current", (CALLER,))
    rowsize = c.fetchone()[0]
    c.execute("SELECT pg_relation_size('public.document_chunks'), reltuples FROM pg_class WHERE oid = 'public.document_chunks'::regclass")
    rel, tup = c.fetchone()
    reps = int(os.environ.get('REPS', 5))
    for leg in ('BM25', 'TSR'):
        c.execute('SET rag.bm25_first_pass_limit = %s', (str(REG['bm25_first_pass_limit']) if leg == 'BM25' else '',))
        for n in REG['ntok']:
            for qid in REG['qids']:
                toks = tokens(n, qid)
                c.execute(SQL[leg], (CALLER, PROFILE, toks))
                c.fetchall()
                for r in range(1, reps + 1):
                    c.execute('SELECT pg_stat_statements_reset()')
                    c.execute(SQL[leg], (CALLER, PROFILE, toks))
                    c.fetchall()
                    c.execute("SELECT toplevel, query, calls, total_exec_time FROM pg_stat_statements WHERE dbid = (SELECT oid FROM pg_database"
                              " WHERE datname = current_database())")
                    total, parts, gcalls = None, {'stats_reads': 0.0, 'gather': 0.0, 'final': 0.0, 'other_setup': 0.0}, 0
                    for top, q, calls, ms in c.fetchall():
                        if top:
                            if 'search_chunks(' in q:
                                total = ms
                            continue
                        rl = role_of(leg, q)
                        parts[rl] += ms
                        if rl == 'gather':
                            gcalls += calls
                    out.execute('INSERT INTO floor_profile (tag, cell, h, leg, ntok, qid, rep, total_ms, stats_ms, gather_ms, gather_calls, final_ms,'
                                ' other_ms) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)',
                                (TAG, cell, h, leg, n, qid, r, total, parts['stats_reads'], parts['gather'], gcalls, parts['final'],
                                 parts['other_setup']))
        print(cell, h, leg, 'timing pass done', time.strftime('%H:%M:%S'), flush=True)
    c.execute("SET pg_stat_statements.track = 'none'")
    c.execute("LOAD 'auto_explain'")
    for k, v in (('auto_explain.log_analyze', 'on'), ('auto_explain.log_buffers', 'on'), ('auto_explain.log_nested_statements', 'on'),
                 ('auto_explain.log_format', 'json'), ('auto_explain.log_timing', 'on')):
        c.execute(f'SET {k} = %s', (v,))
    for leg in ('BM25', 'TSR'):
        c.execute('SET rag.bm25_first_pass_limit = %s', (str(REG['bm25_first_pass_limit']) if leg == 'BM25' else '',))
        for n in REG['ntok']:
            for qid in REG['qids']:
                app = f'lflp{os.getpid()}{leg}{n}q{qid}'
                start = os.path.getsize(LOG)
                c.execute('SET application_name = %s', (app,))
                c.execute('SET auto_explain.log_min_duration = 0')
                c.execute(SQL[leg], (CALLER, PROFILE, tokens(n, qid)))
                c.fetchall()
                c.execute('SET auto_explain.log_min_duration = -1')
                c.execute("SET application_name = 'lflp'")
                time.sleep(0.3)
                with open(LOG, 'rb') as f:
                    f.seek(start)
                    text = f.read().decode('utf-8', 'replace')
                split = {'gather_total': 0.0, 'gather_heap': 0.0, 'gather_bitmap': 0.0, 'blocks': 0, 'rows': 0, 'removed': 0,
                         'final_total': 0.0, 'first_pass': 0.0, 'scoring': 0.0, 'projection': 0.0}
                for m in re.finditer(r'@@' + re.escape(app) + r'@@ LOG:  duration: [0-9.]+ ms  plan:\n(.*?)(?=\n\S|\Z)', text, re.S):
                    try:
                        plan = json.loads(m.group(1))
                    except ValueError:
                        continue
                    q = plan.get('Query Text', '') or ''
                    rl = role_of(leg, q.lstrip())
                    root = plan.get('Plan', {})
                    tot = (root.get('Actual Total Time', 0) or 0) * (root.get('Actual Loops', 1) or 1)
                    acc = {}
                    excl_walk(root, 'main', acc, cte_totals(root, {}))
                    if rl == 'gather':
                        split['gather_total'] += tot
                        split['gather_heap'] += sum(v for k, v in acc.items() if k.endswith(':heap'))
                        split['gather_bitmap'] += sum(v for k, v in acc.items() if k.endswith(':bitmap'))
                        for k in ('blocks', 'rows', 'removed'):
                            split[k] += acc.get(k, 0)
                    elif rl == 'final':
                        split['final_total'] += tot
                        for k, v in acc.items():
                            if k in ('blocks', 'rows', 'removed'):
                                continue
                            base = k.split(':')[0]
                            if base in FIRST_PASS_CTES:
                                split['first_pass'] += v
                            elif base in SCORING_CTES:
                                split['scoring'] += v
                            else:
                                split['projection'] += v
                out.execute('INSERT INTO floor_split (tag, cell, h, leg, ntok, qid, split) VALUES (%s,%s,%s,%s,%s,%s,%s)',
                            (TAG, cell, h, leg, n, qid, json.dumps(split)))
        print(cell, h, leg, 'split pass done', time.strftime('%H:%M:%S'), flush=True)
    print(report(out, cell, h, rowsize, rel, tup))


def per_call_roles(out, cell, h, leg, tag=TAG):
    """Per call: role -> ms, with gather and final split by the median ratios of the split pass of the same (leg, ntok, qid)."""
    out.execute('SELECT DISTINCT ON (ntok, qid) ntok, qid, split FROM floor_split WHERE tag = %s AND cell = %s AND h = %s AND leg = %s'
                ' ORDER BY ntok, qid, seq DESC', (tag, cell, h, leg))
    sp = {(a, b): s for a, b, s in out.fetchall()}
    out.execute('SELECT ntok, qid, total_ms, stats_ms, gather_ms, final_ms, other_ms, gather_calls FROM floor_profile WHERE tag = %s AND cell = %s'
                ' AND h = %s AND leg = %s ORDER BY seq', (tag, cell, h, leg))
    calls = []
    for n, q, tot, st, ga, fi, ot, gc in out.fetchall():
        s = sp.get((n, q)) or {}
        gt, ft = s.get('gather_total') or 0, s.get('final_total') or 0
        gh = ga * (s['gather_heap'] / gt) if gt else 0.0
        gb = ga * (s['gather_bitmap'] / gt) if gt else 0.0
        fp = fi * (s['first_pass'] / ft) if ft else 0.0
        sc = fi * (s['scoring'] / ft) if ft else 0.0
        calls.append({'ntok': n, 'total': tot, 'stats_reads': st, 'gather.bitmap': gb, 'gather.heap': gh, 'gather.rest': max(0.0, ga - gh - gb),
                      'first_pass': fp, 'scoring': sc, 'projection': max(0.0, fi - fp - sc), 'other_setup': ot,
                      'plpgsql': max(0.0, tot - st - ga - fi - ot), 'gather_calls': gc})
    return calls, sp


def report(out, cell, h, rowsize, rel, tup):
    lines = []
    for leg in ('BM25', 'TSR'):
        calls, sp = per_call_roles(out, cell, h, leg)
        if not calls:
            continue
        tot50, tot95 = pct([x['total'] for x in calls], 50), pct([x['total'] for x in calls], 95)
        blocks = sum(s.get('blocks', 0) for s in sp.values())
        grows = sum(s.get('rows', 0) for s in sp.values())
        lines.append(f'\n{cell} {leg}, H {h}, 4MB, {len(calls)} calls (3 token counts x 5 queries x 5), server time p50 {tot50:.1f} ms,'
                     f' p95 {tot95:.1f} ms; gathered terms per call median {statistics.median(x["gather_calls"] for x in calls)};'
                     f' heap blocks per gathered row {blocks / grows if grows else 0:.3f} ({blocks} blocks / {grows} rows, split pass)\n')
        lines.append('| role | p50 ms | share of p50 | p95 ms | share of p95 |')
        lines.append('|---|---|---|---|---|')
        for r in ROLES:
            xs = [x[r] for x in calls]
            a, b = pct(xs, 50), pct(xs, 95)
            lines.append(f'| {r} | {a:.1f} | {a / tot50:.1%} | {b:.1f} | {b / tot95:.1%} |')
    lines.append(f'\n{cell}: avg(pg_column_size(c.*)) over the caller\'s live rows {rowsize} bytes; pg_relation_size / reltuples '
                 f'{rel / tup if tup else 0:.0f} bytes ({rel} / {tup:.0f})')
    return '\n'.join(lines)


if __name__ == '__main__':
    main(sys.argv[1:])
