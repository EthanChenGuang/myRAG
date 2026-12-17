#!/usr/bin/env bash
# Paged lexical statistics bench (plan 04-55 Task 2; gate pre-registered in 04-54-PLAN.md, migration 1057). Native PostgreSQL 16 with
# pgvector from the distribution packages, local socket only; synthetic neutral tokens of the 04-53 harness (lexical-scale-*.{sh,sql}).
# Subcommands (run from the repo root; PGPORT default 5544; OUT default /var/tmp/lexstats-paged-bench):
#   build <chunks> [single|multi]   database lpb_<mode>_<chunks>: schema (setup file + every migration), pool, load, GIN, VACUUM ANALYZE.
#                                   multi loads the chunks for tenant A and the same number again for a second tenant B.
#   run <chunks> [page_size] [tag]  single-tenant: one-shot reference rebuild, paged rebuild (every call timed), equality both ways,
#                                   paged check, EXPLAIN of the page read at a mid-run cursor (custom and generic plan). tag main is gated.
#   cluster <chunks>                report only: clusters added, cluster run against the one-shot cluster rebuild (equality, times),
#                                   EXPLAIN of the dirty-cluster reconciliation read.
#   multi <chunks>                  report only: page read EXPLAIN and paged rebuild times of tenant A next to tenant B, without and with
#                                   an index on (tenant_key, id).
#   (run) BENCH_PLAN_CACHE_MODE=force_generic_plan runs every page and final call under that plan_cache_mode (quick 04-56, 1058).
#   gate                            G1-G6 from the CSV and JSON files; one verdict line; exit 0 PASS, 1 FAIL, 2 VOID.
# Output: tenant-key hashes, counts and milliseconds only; no lexeme, key, host name or tenant data.
set -euo pipefail

for v in PGHOST PGHOSTADDR; do
  val="${!v:-}"
  if [ -n "$val" ] && ! [[ "$val" =~ ^(/.*|127\.0\.0\.1|localhost)$ ]]; then echo "refused: $v names a non-local host" >&2; exit 2; fi
done
if [ -n "${DATABASE_URL:-}" ] && ! [[ "$DATABASE_URL" =~ @(127\.0\.0\.1|localhost)(:[0-9]+)?/ || "$DATABASE_URL" =~ host=/ ]]; then
  echo "refused: DATABASE_URL names a non-local host" >&2; exit 2
fi
unset DATABASE_URL

export PGPORT=${PGPORT:-5544}
OUT=${OUT:-/var/tmp/lexstats-paged-bench}
HERE="$(cd "$(dirname "$0")" && pwd)"
SOCK=/var/run/postgresql
mkdir -p "$OUT"
Q() { local db=$1; shift; psql -X -q -v ON_ERROR_STOP=1 -h "$SOCK" -p "$PGPORT" -U postgres -d "$db" "$@"; }

setup_schema() {
  local db=$1 mode=$2 W=/var/tmp/lpb-sql-$2
  rm -rf "$W"; mkdir -p "$W/supabase/migrations"
  cp "supabase/$mode-tenant-setup.sql" "$W/supabase/setup.sql"; cp supabase/migrations/*.sql "$W/supabase/migrations/"
  sed -i 's/halfvec_cosine_ops/vector_cosine_ops/g; s/halfvec/vector/g' "$W"/supabase/setup.sql "$W"/supabase/migrations/*.sql
  perl -0pi -e 's/USING hnsw \(\((\w+)::(?:public\.)?vector\(2048\)\) (?:public\.)?vector_cosine_ops\) WITH \([^)]*\)/USING btree (profile_id)/g' "$W"/supabase/setup.sql "$W"/supabase/migrations/*.sql
  Q "$db" -c 'CREATE EXTENSION IF NOT EXISTS vector; CREATE EXTENSION IF NOT EXISTS pg_trgm; CREATE EXTENSION IF NOT EXISTS pgcrypto;'
  Q "$db" -f "$HERE/lexical-scale-shim.sql"
  Q "$db" -f "$W/supabase/setup.sql" >/dev/null 2>&1
  node -e '
const fs=require("fs");const m=/^(\d{4}_[a-z0-9_]+)(?:\.(single-tenant|multi-tenant))?\.sql$/;const d=process.argv[1]+"/supabase/migrations";const e=[];
for(const n of fs.readdirSync(d)){const x=m.exec(n);if(!x)continue;if(x[2]&&x[2]!==process.argv[2]+"-tenant")continue;e.push([x[1],x[2]?1:0,d+"/"+n]);}
e.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]);console.log(e.map(x=>x[2]).join("\n"))' "$W" "$mode" | while read -r f; do
    Q "$db" -f "$f" >/dev/null 2>"$OUT/mig.err" || { echo "FAIL $(basename "$f")"; head -3 "$OUT/mig.err"; exit 1; }
  done
}

# load <db> <from> <to> <doc_offset>: the 04-53 batch generator, documents (doc_offset + 1 .. doc_offset + 30), four parallel loaders.
load_chunks() {
  local db=$1 from=$2 to=$3 off=$4 L="$OUT/load-$4.sql"
  sed "s/lpad((1 + g % 30)::text, 12, '0')/lpad(($off + 1 + g % 30)::text, 12, '0')/" "$HERE/lexical-scale-load.sql" > "$L"
  grep -q "($off + 1 + g % 30)" "$L"
  local step=$(( (to - from + 3) / 4 )) w a b
  for w in 0 1 2 3; do
    a=$(( from + w * step )); b=$(( a + step )); [ "$b" -gt "$to" ] && b=$to; [ "$a" -ge "$to" ] && continue
    ( s=$a; while [ "$s" -lt "$b" ]; do e=$(( s + 25000 )); [ "$e" -gt "$b" ] && e=$b
        Q "$db" -v a="$s" -v b="$e" -f "$L"; s=$e; done ) &
  done
  wait
}

cmd=${1:-}
case "$cmd" in
build)
  N=$2; MODE=${3:-single}; DB="lpb_${MODE}_$N"
  Q postgres -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
  setup_schema "$DB" "$MODE"
  Q "$DB" <<'SQL'
DROP TABLE IF EXISTS bench_pool; CREATE TABLE bench_pool (id int PRIMARY KEY, txt text);
INSERT INTO bench_pool SELECT p, (SELECT string_agg('wlb' || ((p * 7919::bigint + i * 104729 + (i * i) % 613) % 60000), ' ' ORDER BY i)
  FROM generate_series(1, 40) i) FROM generate_series(1, 40000) p;
INSERT INTO auth.users (id, email) VALUES ('00000000-0000-4000-8000-0000000000aa', 'fixture-user@example.invalid'),
  ('00000000-0000-4000-8000-0000000000bb', 'second-user@example.invalid') ON CONFLICT DO NOTHING;
INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version)
  SELECT ('00000000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'lpb-' || g || '.txt', 'neutral sample', '{}'::jsonb,
    (CASE WHEN g <= 30 THEN '00000000-0000-4000-8000-0000000000aa' ELSE '00000000-0000-4000-8000-0000000000bb' END)::uuid,
    'general', 'en', 'chat_upload', 'ready', true, 1 FROM generate_series(1, 60) g
  ON CONFLICT DO NOTHING;
SQL
  Q "$DB" -c "DROP INDEX IF EXISTS public.idx_document_chunks_lexical_tsv"
  load_chunks "$DB" 0 "$N" 0
  if [ "$MODE" = multi ]; then
    # tenant B: chunk numbers above N (distinct ids), documents 31..60 (the second user)
    load_chunks "$DB" "$N" $(( 2 * N )) 30
  fi
  Q "$DB" -c "SET maintenance_work_mem='2GB'" -c "CREATE INDEX idx_document_chunks_lexical_tsv ON public.document_chunks USING gin (lexical_tsv)" \
    -c "VACUUM ANALYZE public.document_chunks" -c "ANALYZE public.documents"
  Q "$DB" -tAc "SELECT 'chunks ' || count(*) || ' tenants ' || count(DISTINCT tenant_key) FROM public.document_chunks"
  ;;
run|cluster|multi)
  N=$2
  exec /usr/bin/python3.12 -I - "$@" "$OUT" "$PGPORT" <<'PY'
import csv, hashlib, json, os, sys, time
import psycopg2

cmd, n = sys.argv[1], int(sys.argv[2])
rest = sys.argv[3:-2]
out, port = sys.argv[-2], int(sys.argv[-1])
mode = 'multi' if cmd == 'multi' else 'single'
db = f'lpb_{mode}_{n}'
con = psycopg2.connect(host='/var/run/postgresql', port=port, user='postgres', dbname=db)
con.autocommit = True
cur = con.cursor()
for k, v in (('random_page_cost', '1.1'), ('max_parallel_workers_per_gather', '0'), ('jit', 'off')):
    cur.execute(f'SET {k} = %s', (v,))
PLAN_MODE = os.environ.get('BENCH_PLAN_CACHE_MODE') or 'auto'
cur.execute('SET plan_cache_mode = %s', (PLAN_MODE,))
TENANT = 's:default' if mode == 'single' else 'u:00000000-0000-4000-8000-0000000000aa'
TENANT_B = 'u:00000000-0000-4000-8000-0000000000bb'
H = lambda t: hashlib.sha256(t.encode()).hexdigest()[:12]

def one(sql, args=()):
    cur.execute(sql, args)
    return cur.fetchone()[0]

def timed(sql, args=()):
    t0 = time.perf_counter()
    cur.execute(sql, args)
    v = cur.fetchone()[0]
    return v, (time.perf_counter() - t0) * 1000.0

def oneshot_reference(tag):
    """disable, enable (cluster enable for a cluster run), the one-shot rebuild with no statement timeout, copies of the live rows."""
    cur.execute('SELECT public.rag_lexstats_disable(%s)', (TENANT,))
    cur.execute('SELECT public.rag_lexstats_enable(%s)', (TENANT,))
    if tag == 'cluster':
        cur.execute('SELECT public.rag_lexstats_cluster_enable(%s)', (TENANT,))
    cur.execute('SET statement_timeout = 0')
    r, ms = timed('SELECT public.rag_lexstats_rebuild(%s)', (TENANT,))
    c, cms = timed('SELECT public.rag_lexstats_check(%s)', (TENANT,))
    cur.execute('RESET statement_timeout')
    for t in ('df', 'corpus', 'units'):
        cur.execute(f'DROP TABLE IF EXISTS bench_ref_{t}')
    cur.execute("CREATE TABLE bench_ref_df AS SELECT corpus, lexeme, chunking_profile_id, language, df FROM public.rag_lexical_df WHERE tenant_key = %s", (TENANT,))
    cur.execute("CREATE TABLE bench_ref_corpus AS SELECT corpus, chunking_profile_id, language, chunk_count, total_len FROM public.rag_lexical_corpus WHERE tenant_key = %s", (TENANT,))
    cur.execute("CREATE TABLE bench_ref_units AS SELECT dup_cluster_id, chunking_profile_id, language, chunk_id, lexemes, dl FROM public.rag_lexical_cluster_units WHERE tenant_key = %s", (TENANT,))
    return {'oneshot_rebuild_ms': round(ms, 1), 'oneshot_check_ms': round(cms, 1), 'oneshot_check_clean': c.get('clean'), 'df_rows': r.get('lexeme_rows'), 'corpus_rows': r.get('corpus_rows'), 'chunk_count': r.get('chunk_count')}

def compare():
    q = {
        'df': ("SELECT corpus, lexeme, chunking_profile_id, language, df FROM public.rag_lexical_df WHERE tenant_key = %s", 'bench_ref_df'),
        'corpus': ("SELECT corpus, chunking_profile_id, language, chunk_count, total_len FROM public.rag_lexical_corpus WHERE tenant_key = %s", 'bench_ref_corpus'),
        'units': ("SELECT dup_cluster_id, chunking_profile_id, language, chunk_id, lexemes, dl FROM public.rag_lexical_cluster_units WHERE tenant_key = %s", 'bench_ref_units'),
    }
    res = {}
    for k, (live, ref) in q.items():
        res[f'{k}_live_minus_ref'] = one(f'SELECT count(*) FROM ({live} EXCEPT ALL SELECT * FROM {ref}) x', (TENANT,))
        res[f'{k}_ref_minus_live'] = one(f'SELECT count(*) FROM (SELECT * FROM {ref} EXCEPT ALL {live}) x', (TENANT,))
    return res

def paged(kind, page_size, calls, label, explain_at=None):
    """One paged run: start, every page call timed, the final timed (re-paged on more, compacted on compact_first)."""
    run = one('SELECT public.rag_lexstats_run_start(%s, %s, %s, true)', (TENANT, kind, page_size))
    rid, i, explained = run['run_id'], 0, None
    t_run = time.perf_counter()
    while True:
        i += 1
        p, ms = timed('SELECT public.rag_lexstats_run_page(%s, %s::uuid)', (TENANT, rid))
        calls.append([label, kind, page_size, i, p['outcome'], round(ms, 1)])
        if explain_at is not None and explained is None and p.get('pages', 0) >= explain_at:
            explained = explain_page(page_size)
        if p['outcome'] == 'final':
            break
        if p['outcome'] == 'gone':
            raise SystemExit('run gone')
    fin = f'public.rag_lexstats_run_finish_{kind}'
    finals = []
    for _ in range(25):
        r, ms = timed(f'SELECT {fin}(%s, %s::uuid)', (TENANT, rid))
        finals.append(round(ms, 1))
        calls.append([label, kind, page_size, 0, 'finish:' + r['outcome'], round(ms, 1)])
        if r['outcome'] == 'done':
            break
        if r['outcome'] == 'compact_first':
            while one('SELECT public.rag_lexstats_compact(%s, 5000)', (TENANT,)) > 0:
                pass
        else:
            timed('SELECT public.rag_lexstats_run_page(%s, %s::uuid)', (TENANT, rid))
    total = (time.perf_counter() - t_run) * 1000.0
    return r, finals, total, explained, p.get('pages')

PAGE_READ = """
WITH q AS MATERIALIZED (
  SELECT EXISTS (SELECT 1 FROM public.rag_lexical_stats_run_queue x WHERE x.tenant_key = $1) AS busy
), page AS MATERIALIZED (
  SELECT c.id, c.dup_cluster_id, c.chunking_profile_id, c.language, c.lexical_tsv, c.is_current, c.status
    FROM public.document_chunks c
   WHERE c.tenant_key = $1
     AND c.id >= COALESCE($2::uuid, '00000000-0000-0000-0000-000000000000'::uuid)
     AND c.id IS DISTINCT FROM $2::uuid
     AND NOT (SELECT q.busy FROM q)
   ORDER BY c.id
   LIMIT $3
)
SELECT count(*) FROM page"""

def explain_page(page_size):
    """EXPLAIN (COSTS OFF) of the 1058 page read at the stored cursor: custom plan (values) and generic plan (as a PL/pgSQL statement can run)."""
    cursor = one('SELECT cursor_id FROM public.rag_lexical_stats_runs WHERE tenant_key = %s', (TENANT,))
    plans = {}
    cur.execute('DEALLOCATE ALL')
    cur.execute('PREPARE lpb_page(text, uuid, integer) AS ' + PAGE_READ)
    for pm in ('force_custom_plan', 'force_generic_plan'):
        cur.execute('SET plan_cache_mode = %s', (pm,))
        cur.execute('EXPLAIN (COSTS OFF) EXECUTE lpb_page(%s, %s, %s)', (TENANT, cursor, page_size))
        plans[pm] = '\n'.join(r[0] for r in cur.fetchall())
    cur.execute('SET plan_cache_mode = %s', (PLAN_MODE,))
    cur.execute('DEALLOCATE lpb_page')
    return plans

def g6_ok(plan):
    return ('Index Scan' in plan or 'Index Only Scan' in plan) and 'Sort' not in plan and 'Seq Scan on document_chunks' not in plan and 'Bitmap' not in plan

def cursor_cond(plan):
    return any('Index Cond' in l and 'id >=' in l for l in plan.splitlines())

def write(name, obj):
    with open(f'{out}/{name}', 'w') as f:
        json.dump(obj, f, indent=1, sort_keys=True)

if cmd == 'run':
    page_size = int(rest[0]) if rest else 5000
    tag = rest[1] if len(rest) > 1 else 'main'
    calls = []
    summary = {'chunks': n, 'page_size': page_size, 'tag': tag, 'tenant': H(TENANT), 'pg': one('SHOW server_version')}
    summary.update(oneshot_reference('raw'))
    cur.execute('SELECT public.rag_lexstats_disable(%s)', (TENANT,))
    cur.execute('SELECT public.rag_lexstats_enable(%s)', (TENANT,))
    total_chunks = one('SELECT count(*) FROM public.document_chunks WHERE tenant_key = %s', (TENANT,))
    mid = max(1, (total_chunks // page_size) // 2)
    r, finals, total, plans, pages = paged('rebuild', page_size, calls, f'{tag}:rebuild', explain_at=mid)
    summary.update({'rebuild_result': r, 'rebuild_final_ms': finals, 'rebuild_total_ms': round(total, 1), 'rebuild_pages': pages,
                    'state_after': one('SELECT status FROM public.rag_lexical_stats_state WHERE tenant_key = %s', (TENANT,))})
    summary['equality'] = compare()
    summary['compacted'] = 0
    while (k := one('SELECT public.rag_lexstats_compact(%s, 5000)', (TENANT,))) > 0:
        summary['compacted'] += k
    rc, cfinals, ctotal, _, cpages = paged('check', page_size, calls, f'{tag}:check')
    summary.update({'check_result': {k: rc.get(k) for k in ('clean', 'df_mismatch_with_pending', 'chunk_count_diff_with_pending', 'total_len_diff_with_pending')},
                    'check_final_ms': cfinals, 'check_total_ms': round(ctotal, 1), 'check_pages': cpages})
    summary['explain'] = plans
    summary['g6_custom'] = g6_ok(plans['force_custom_plan']) if plans else None
    summary['g6_generic'] = g6_ok(plans['force_generic_plan']) if plans else None
    summary['plan_cache_mode'] = PLAN_MODE
    summary['cursor_index_cond'] = [cursor_cond(plans[m]) for m in ('force_custom_plan', 'force_generic_plan')] if plans else None
    with open(f'{out}/{n}-{tag}-calls.csv', 'w', newline='') as f:
        w = csv.writer(f); w.writerow(['label', 'kind', 'page_size', 'call', 'outcome', 'ms']); w.writerows(calls)
    write(f'{n}-{tag}-summary.json', summary)
    pm = [c[5] for c in calls if c[1] == 'rebuild' and c[3] > 0]
    print(json.dumps({'chunks': n, 'tag': tag, 'plan_cache_mode': PLAN_MODE, 'cursor_index_cond': summary['cursor_index_cond'],
                      'page_p50_ms': sorted(pm)[len(pm) // 2], 'pages': pages, 'page_max_ms': max(pm), 'final_ms': finals, 'check_final_ms': cfinals,
                      'equality': summary['equality'], 'clean': summary['check_result']['clean'], 'g6': [summary['g6_custom'], summary['g6_generic']],
                      'oneshot_ms': summary['oneshot_rebuild_ms'], 'total_ms': summary['rebuild_total_ms']}))

elif cmd == 'cluster':
    # clusters: every chunk whose number is divisible by 7 joins cluster (number mod 2,000); about 1/7 of the chunks, 2,000 clusters
    cur.execute('SELECT public.rag_lexstats_disable(%s)', (TENANT,))
    cur.execute("UPDATE public.document_chunks SET dup_cluster_id = NULL WHERE dup_cluster_id IS NOT NULL")
    cur.execute("DELETE FROM public.rag_dup_clusters WHERE tenant_key = %s", (TENANT,))
    cur.execute("""INSERT INTO public.rag_dup_clusters (id, tenant_key, embedding_profile_id)
      SELECT ('00000000-0000-4000-a000-' || lpad(k::text, 12, '0'))::uuid, %s, 'openai-3-small-1536' FROM generate_series(0, 1999) k""", (TENANT,))
    cur.execute("""UPDATE public.document_chunks c SET dup_cluster_id = ('00000000-0000-4000-a000-' || lpad((c.chunk_index %% 2000)::text, 12, '0'))::uuid
      WHERE c.tenant_key = %s AND c.chunk_index %% 7 = 0""", (TENANT,))
    cur.execute('ANALYZE public.document_chunks')
    calls = []
    summary = {'chunks': n, 'tag': 'cluster', 'clustered_chunks': one('SELECT count(*) FROM public.document_chunks WHERE dup_cluster_id IS NOT NULL')}
    summary.update(oneshot_reference('cluster'))
    cur.execute('SELECT public.rag_lexstats_disable(%s)', (TENANT,))
    cur.execute('SELECT public.rag_lexstats_enable(%s)', (TENANT,))
    cur.execute('SELECT public.rag_lexstats_cluster_enable(%s)', (TENANT,))
    r, finals, total, _, pages = paged('rebuild', 5000, calls, 'cluster:rebuild')
    summary.update({'rebuild_result': r, 'rebuild_final_ms': finals, 'rebuild_total_ms': round(total, 1), 'rebuild_pages': pages})
    summary['equality'] = compare()
    while one('SELECT public.rag_lexstats_compact(%s, 5000)', (TENANT,)) > 0:
        pass
    rc, cfinals, _, _, _ = paged('check', 5000, calls, 'cluster:check')
    summary.update({'check_clean': rc.get('clean'), 'check_final_ms': cfinals})
    # dirty-cluster reconciliation read (1057 page drain): 200 clusters, every chunk scanned (v_all)
    clusters = [r[0] for r in (cur.execute("SELECT id FROM public.rag_dup_clusters WHERE tenant_key = %s ORDER BY id LIMIT 200", (TENANT,)) or cur.fetchall())]
    cur.execute("""EXPLAIN (COSTS OFF) SELECT DISTINCT ON (c.dup_cluster_id, c.chunking_profile_id, COALESCE(c.language, 'und'))
           c.dup_cluster_id, c.chunking_profile_id, COALESCE(c.language, 'und') AS language, c.id AS chunk_id,
           pg_catalog.tsvector_to_array(c.lexical_tsv) AS lexemes, public.rag_lexical_dl(c.lexical_tsv) AS dl
      FROM public.document_chunks c
     WHERE c.tenant_key = %s AND c.dup_cluster_id = ANY (%s::uuid[])
       AND c.is_current AND c.status IN ('ready', 'variant')
       AND c.lexical_tsv IS NOT NULL AND c.lexical_tsv <> ''::pg_catalog.tsvector
     ORDER BY c.dup_cluster_id, c.chunking_profile_id, COALESCE(c.language, 'und'), c.id""", (TENANT, clusters))
    summary['explain_dirty_new_u'] = '\n'.join(r[0] for r in cur.fetchall())
    cur.execute("EXPLAIN (COSTS OFF) SELECT u.dup_cluster_id FROM public.rag_lexical_stats_run_units u WHERE u.tenant_key = %s AND u.dup_cluster_id = ANY (%s::uuid[])", (TENANT, clusters))
    summary['explain_dirty_old_u'] = '\n'.join(r[0] for r in cur.fetchall())
    with open(f'{out}/{n}-cluster-calls.csv', 'w', newline='') as f:
        w = csv.writer(f); w.writerow(['label', 'kind', 'page_size', 'call', 'outcome', 'ms']); w.writerows(calls)
    write(f'{n}-cluster-summary.json', summary)
    print(json.dumps({k: summary[k] for k in ('equality', 'rebuild_final_ms', 'check_final_ms', 'check_clean', 'rebuild_total_ms', 'oneshot_rebuild_ms')}))

elif cmd == 'multi':
    summary = {'chunks_per_tenant': n, 'tenants': one('SELECT count(DISTINCT tenant_key) FROM public.document_chunks')}
    for variant in ('without_index', 'with_index'):
        if variant == 'with_index':
            cur.execute('CREATE INDEX IF NOT EXISTS idx_document_chunks_tenant_id ON public.document_chunks (tenant_key, id)')
            cur.execute('ANALYZE public.document_chunks')
        else:
            cur.execute('DROP INDEX IF EXISTS public.idx_document_chunks_tenant_id')
        cur.execute('SELECT public.rag_lexstats_disable(%s)', (TENANT,))
        cur.execute('SELECT public.rag_lexstats_enable(%s)', (TENANT,))
        calls = []
        mid = max(1, (n // 5000) // 2)
        r, finals, total, plans, pages = paged('rebuild', 5000, calls, f'multi:{variant}', explain_at=mid)
        pm = sorted(c[5] for c in calls if c[3] > 0)
        summary[variant] = {'pages': pages, 'page_p50_ms': pm[len(pm) // 2], 'page_max_ms': pm[-1], 'final_ms': finals,
                            'total_ms': round(total, 1), 'explain': plans,
                            'index_scan_in_id_order': [g6_ok(plans['force_custom_plan']), g6_ok(plans['force_generic_plan'])] if plans else None}
        with open(f'{out}/{n}-multi-{variant}-calls.csv', 'w', newline='') as f:
            w = csv.writer(f); w.writerow(['label', 'kind', 'page_size', 'call', 'outcome', 'ms']); w.writerows(calls)
    cur.execute('DROP INDEX IF EXISTS public.idx_document_chunks_tenant_id')
    write(f'{n}-multi-summary.json', summary)
    print(json.dumps({v: {k: summary[v][k] for k in ('pages', 'page_p50_ms', 'page_max_ms', 'final_ms', 'index_scan_in_id_order')} for v in ('without_index', 'with_index')}))
PY
  ;;
gate)
  exec /usr/bin/python3.12 -I - "$OUT" <<'PY'
import csv, json, os, sys
out = sys.argv[1]
def load(n):
    s = f'{out}/{n}-main-summary.json'
    c = f'{out}/{n}-main-calls.csv'
    if not (os.path.exists(s) and os.path.exists(c)):
        return None, None
    return json.load(open(s)), list(csv.DictReader(open(c)))
s63, _ = load(63000)
s630, c630 = load(630000)
if s63 is None or s630 is None:
    print('04-54 gate: VOID readings missing (63000 or 630000 main run)'); sys.exit(2)
def eq(s):
    e = s['equality']
    return all(e[k] == 0 for k in ('df_live_minus_ref', 'df_ref_minus_live', 'corpus_live_minus_ref', 'corpus_ref_minus_live'))
pages = [float(r['ms']) for r in c630 if r['kind'] == 'rebuild' and int(r['call']) > 0]
fin_rebuild = max(s630['rebuild_final_ms'])
fin_check = max(s630['check_final_ms'])
res = {
    'G1': (eq(s63), f"63k differences {s63['equality']}"),
    'G2': (eq(s630), f"630k differences {s630['equality']}"),
    'G3': (max(pages) <= 10000, f'630k page calls {len(pages)}, max {max(pages):.1f} ms (limit 10000)'),
    'G4': (fin_rebuild <= 60000, f'630k finish_rebuild {s630["rebuild_final_ms"]} ms (limit 60000)'),
    'G5': (fin_check <= 60000 and s630['check_result']['clean'] is True, f'630k finish_check {s630["check_final_ms"]} ms, clean={s630["check_result"]["clean"]} (limit 60000)'),
    'G6': (bool(s630['g6_custom']) and bool(s630['g6_generic']), f'630k page read EXPLAIN index scan in id order, no Sort, no Seq Scan: custom={s630["g6_custom"]} generic={s630["g6_generic"]}'),
}
for k, (ok, why) in res.items():
    print(f"{k}: {'PASS' if ok else 'FAIL'} - {why}")
failed = [k for k, (ok, _) in res.items() if not ok]
print('04-54 gate: PASS' if not failed else '04-54 gate: FAIL ' + ' '.join(failed))
sys.exit(0 if not failed else 1)
PY
  ;;
*) sed -n 2,18p "$0"; exit 2;;
esac
