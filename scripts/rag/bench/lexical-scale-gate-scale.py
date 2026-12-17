"""The registered lexical scale gate (LEXICAL-SCALE-GATE-PLAN.md section 2, LS-1..LS-8) over the results database (PGRESULTS, default
lsx_results). Called by `lexical-scale-bench.sh scale-gate` (lexical-scale-gate.py scale [--report]). Prints an inputs line, one row per
gate and exactly one verdict line `lexical scale gate: PASS` or `FAIL (<ids>)` (or VOID); exit 0 PASS, 1 FAIL, 2 VOID. Per cell, leg,
token count, query and work_mem the latest row counts. REG_SHA names the registering commit: the plan file and the registration must be
unchanged since then."""
import json, os, subprocess, sys
import psycopg2

HERE = os.path.dirname(os.path.abspath(__file__))
REG_PATH = os.path.join(HERE, 'lexical-scale-gate-cells.json')
REG_SHA = os.environ.get('REG_SHA', '268d790dc')


def pctl(vals, q):
    v = sorted(vals)
    k = max(1, -(-int(q * 100) * len(v) // 100))
    return v[k - 1]


def restricted(chunk_id: str) -> bool:
    g = int(chunk_id.split('-')[-1])
    return (1 + g % 30) % 2 == 0


def main(argv):
    report = '--report' in argv
    reg = json.load(open(REG_PATH))
    H, WMS, NTOK, QIDS, REPS = reg['H'], reg['work_mem'], reg['ntok'], reg['qids'], reg['reps_gated']
    cells = {c['id']: c for c in reg['cells']}
    rel_plan, rel_reg = reg['plan'], os.path.relpath(REG_PATH, subprocess.run(['git', 'rev-parse', '--show-toplevel'], capture_output=True, text=True).stdout.strip())
    head = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    diff = subprocess.run(['git', 'diff', f'{REG_SHA}..HEAD', '--', rel_plan, rel_reg], capture_output=True, text=True)
    con = psycopg2.connect(host='/var/run/postgresql', port=int(os.environ.get('PGPORT', 5544)), user='postgres',
                           dbname=os.environ.get('PGRESULTS', 'lsx_results'))
    cur = con.cursor()
    cur.execute("""SELECT DISTINCT ON (cell, kind, bound, idx, work_mem, leg, ntok, qid) cell, kind, bound, idx, work_mem, leg, ntok, qid, hits,
      runs_ms::float8[], ids::text[], scores::float8[], note FROM scale_runs ORDER BY cell, kind, bound, idx, work_mem, leg, ntok, qid, seq DESC""")
    runs = {r[:8]: r for r in cur.fetchall()}
    cur.execute("""SELECT DISTINCT ON (cell, kind, bound, idx, work_mem, leg, ntok) cell, kind, bound, idx, work_mem, leg, ntok, scans, index_names,
      exact_blocks, lossy_blocks, rows_out, removed_filter, removed_recheck, waste::float8, total_ms::float8 FROM scale_explain
      ORDER BY cell, kind, bound, idx, work_mem, leg, ntok, seq DESC""")
    expl = {r[:7]: r for r in cur.fetchall()}
    cur.execute("""SELECT DISTINCT ON (cell, kind, bound, idx, work_mem, leg) cell, kind, bound, idx, work_mem, leg, d_new, d_old FROM scale_index_use
      ORDER BY cell, kind, bound, idx, work_mem, leg, seq DESC""")
    use = {r[:6]: r for r in cur.fetchall()}
    print(f'inputs: H={H} work_mem={",".join(WMS)} cells={",".join(cells)} registration@{REG_SHA} head@{head[:12]}')

    void = []
    if diff.returncode != 0 or diff.stdout.strip():
        void.append('plan or registration changed since registration' if diff.returncode == 0 else 'registering commit not found')

    def g(cell, wm, leg, n, q):
        c = cells[cell]
        return runs.get((cell, 'gated', 'B1', c['I'], wm, leg, n, q))

    for cid in cells:
        for wm in WMS:
            for leg in ('TSR', 'BM25'):
                for n in NTOK:
                    for q in QIDS:
                        r = g(cid, wm, leg, n, q)
                        if r is None:
                            void.append(f'missing {cid}/{wm}/{leg}/{n}/q{q}')
                        elif r[12] is None and len(r[9] or []) < REPS:
                            void.append(f'{len(r[9] or [])} timed runs in {cid}/{wm}/{leg}/{n}/q{q}')
    if void:
        for v in void[:20]:
            print('void:', v)
        print(f'lexical scale gate: VOID {void[0]}' + (f' (+{len(void) - 1} more)' if len(void) > 1 else ''))
        return 2

    def p95(cell, wm, leg, n):
        vals, failed = [], False
        for q in QIDS:
            r = g(cell, wm, leg, n, q)
            if r[12] is not None or not r[9]:
                failed = True
            vals += list(r[9] or [])
        return None if failed else pctl(vals, 0.95), (None if failed else pctl(vals, 0.5))

    ref = {c['id']: f"S{c['scale']}" for c in reg['cells']}
    fails, notes = {}, {}

    def fail(gid, why):
        fails.setdefault(gid, []).append(why)

    i1 = [c for c in cells if cells[c]['I'] == 'I1']
    # LS-1
    compared = 0
    for cid in cells:
        if cid[0] not in 'BCDE':
            continue
        for wm in WMS:
            for leg in ('TSR', 'BM25'):
                for n in NTOK:
                    for q in QIDS:
                        r, s = g(cid, wm, leg, n, q), g(ref[cid], wm, leg, n, q)
                        if r[8] is None or r[8] > H or r[10] is None or s[10] is None:
                            continue
                        compared += 1
                        if cid[0] == 'E':
                            keep = [(i, sc) for i, sc in zip(s[10], s[11]) if not restricted(i)]
                            ok = list(zip(r[10], r[11]))[:len(keep)] == keep
                        else:
                            ok = r[10] == s[10] and r[11] == s[11]
                        if not ok:
                            fail('LS-1', f'{cid}/{wm}/{leg}/{n}/q{q} (hits {r[8]})')
    notes['LS-1'] = f'{compared} queries with Sigma hits <= H compared'
    # LS-2
    for cid in i1:
        for wm in WMS:
            for leg in ('TSR', 'BM25'):
                u = use.get((cid, 'gated', 'B1', 'I1', wm, leg))
                if u is None or not (u[6] > 0 and u[7] == 0):
                    fail('LS-2', f'{cid}/{wm}/{leg} idx_scan delta 1045={u and u[6]} 0401={u and u[7]}')
                for n in NTOK:
                    e = expl.get((cid, 'gated', 'B1', 'I1', wm, leg, n))
                    if e is None or e[7] == 0 or list(e[8]) != ['idx_document_chunks_lexical_tenant_profile']:
                        fail('LS-2', f'{cid}/{wm}/{leg}/{n} plan indexes {e and e[8]}')
    # LS-3, LS-4, LS-5, LS-8
    table = []
    for cid in cells:
        for wm in WMS:
            for leg in ('TSR', 'BM25'):
                for n in NTOK:
                    p, p50 = p95(cid, wm, leg, n)
                    sp = p95(ref[cid], wm, leg, n)[0]
                    table.append((cid, wm, leg, n, p50, p, sp))
                    if cid[0] in 'BC':
                        lim = reg['gates']['LS-3']['factor'] * sp + reg['gates']['LS-3']['plus_ms'] if sp is not None else None
                        if p is None or lim is None or p > lim:
                            fail('LS-3', f'{cid}/{wm}/{leg}/{n} p95 {p} > {lim and round(lim, 1)}')
                    if cid[0] in 'DE':
                        lim = reg['gates']['LS-4']['factor'] * sp + reg['gates']['LS-4']['plus_ms'] if sp is not None else None
                        if p is None or lim is None or p > lim:
                            fail('LS-4', f'{cid}/{wm}/{leg}/{n} p95 {p} > {lim and round(lim, 1)}')
                    if cells[cid]['I'] == 'I1':
                        budget = reg['gates']['LS-5']['p95_max_ms'][str(cells[cid]['scale'])]
                        if p is None or p > budget:
                            fail('LS-5', f'{cid}/{wm}/{leg}/{n} p95 {p} > {budget}')
    # LS-6
    for cid in i1:
        for leg in ('TSR', 'BM25'):
            for n in NTOK:
                e = expl.get((cid, 'gated', 'B1', 'I1', '4MB', leg, n))
                if cells[cid]['scale'] in (1, 3):
                    if e is None or e[10] != 0:
                        fail('LS-6', f'{cid}/4MB/{leg}/{n} lossy {e and e[10]}')
    # LS-7
    o7 = []
    for cid in cells:
        if cid[0] not in 'BC':
            continue
        for wm in WMS:
            for n in NTOK:
                for q in QIDS:
                    r, s = g(cid, wm, 'TSR', n, q), g(ref[cid], wm, 'TSR', n, q)
                    if r[8] is None or r[8] <= H or not r[10] or not s[10]:
                        continue
                    ov = len(set(r[10]) & set(s[10])) / 75
                    o7.append(ov)
                    if ov < reg['gates']['LS-7']['overlap_at_75_min']:
                        fail('LS-7', f'{cid}/{wm}/{n}/q{q} overlap {ov:.3f}')
    notes['LS-7'] = f'{len(o7)} queries above H, min overlap {min(o7):.3f}' if o7 else 'no query above H'
    # LS-8 (report-only)
    f8 = []
    for cid in cells:
        if cid[0] != 'A':
            continue
        b = 'B' + cid[1:]
        for wm in WMS:
            for leg in ('TSR', 'BM25'):
                for n in NTOK:
                    pa, pb = p95(cid, wm, leg, n)[0], p95(b, wm, leg, n)[0]
                    if pa and pb:
                        f8.append(f'{cid}/{wm}/{leg}/{n} {pa / pb:.2f}')
    notes['LS-8'] = 'report-only; A/B p95 factor: ' + ', '.join(f8)
    order = ['LS-1', 'LS-2', 'LS-3', 'LS-4', 'LS-5', 'LS-6', 'LS-7']
    for gid in order + ['LS-8']:
        status = 'report' if gid == 'LS-8' else ('FAIL ' + '; '.join(fails[gid][:12]) + (f' (+{len(fails[gid]) - 12} more)' if len(fails[gid]) > 12 else '')
                                                 if gid in fails else 'pass')
        print(f'{gid}: {status}' + (f' ({notes[gid]})' if gid in notes else ''))
    if report:
        print('\n| cell | work_mem | leg | tokens | p50 ms | p95 ms | S p95 ms |\n|---|---|---|---|---|---|---|')
        for row in table:
            print('| ' + ' | '.join('n/m' if x is None else (f'{x:.1f}' if isinstance(x, float) else str(x)) for x in row) + ' |')
        print('\n| cell | work_mem | leg | tokens | scans | indexes | exact blocks | lossy blocks | rows out | removed by filter | W | ms |\n|---|---|---|---|---|---|---|---|---|---|---|---|')
        for k in sorted(expl):
            e = expl[k]
            if e[1] != 'gated':
                continue
            print(f'| {e[0]} | {e[4]} | {e[5]} | {e[6]} | {e[7]} | {",".join(e[8])} | {e[9]} | {e[10]} | {e[11]} | {e[12]} | {e[14]} | {e[15]} |')
    if fails:
        print('lexical scale gate: FAIL (' + ','.join(g_ for g_ in order if g_ in fails) + ')')
        return 1
    print('lexical scale gate: PASS')
    return 0
