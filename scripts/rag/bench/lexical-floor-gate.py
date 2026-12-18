#!/usr/bin/env python3.12
"""Plan 04-57 pre-registered bench gate (PF-1..PF-7, registration lexical-floor-gate.json) over tables floor_runs, floor_meta, floor_profile and
floor_split of the results database (PGRESULTS, default lsx_results); called by `lexical-scale-gate.py floor`. Prints an inputs line, the PF-4
table, `PF-5: <H|none>`, one `PF-7@<H>: ...` line per registered H, the PF-6 readings, `04-57 floor@50000: ...`, `04-57 floor: ...` and exactly
one verdict line `04-57 gate: PASS|FAIL (<ids>)|VOID (<reason>)`; exit 0 PASS, 1 FAIL, 2 VOID. Per (tag, cell, phase, work_mem, leg, H, ntok,
qid) the latest row counts. Env: PGPORT, PGRESULTS, REG_SHA (the registering commit), CUT (none or 1060; with 1060 the PF-1/PF-2 rows of tag
`cut` are read)."""
import importlib.util, json, os, statistics, subprocess, sys
import psycopg2

HERE = os.path.dirname(os.path.abspath(__file__))
REG_PATH = os.path.join(HERE, 'lexical-floor-gate.json')


def pct(xs, p):
    xs = sorted(xs)
    return xs[max(0, -(-p * len(xs) // 100) - 1)] if xs else None


def main(_argv):
    reg = json.load(open(REG_PATH))
    reg_sha = os.environ.get('REG_SHA', '')
    cut = os.environ.get('CUT', 'none')
    root = subprocess.run(['git', 'rev-parse', '--show-toplevel'], capture_output=True, text=True).stdout.strip()
    rel_reg = os.path.relpath(REG_PATH, root)
    head = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    HS, NTOK, QIDS, REPS, WMS = reg['H'], reg['ntok'], reg['qids'], reg['reps'], reg['work_mem']
    CELLS = [c['id'] for c in reg['cells']]
    con = psycopg2.connect(host='/var/run/postgresql', port=int(os.environ.get('PGPORT', 5544)), user='postgres',
                           dbname=os.environ.get('PGRESULTS', 'lsx_results'))
    cur = con.cursor()
    cur.execute("SELECT DISTINCT ON (cell, phase, work_mem, leg, h, ntok, qid) cell, phase, work_mem, leg, h, ntok, qid, hits,"
                " runs_ms::float8[], ids::text[], scores::float8[], note FROM floor_runs WHERE tag = 'base'"
                " ORDER BY cell, phase, work_mem, leg, h, ntok, qid, seq DESC")
    rows = {r[:7]: r for r in cur.fetchall()}
    cur.execute("SELECT DISTINCT ON (cell, key) cell, key, value FROM floor_meta WHERE tag = 'base' ORDER BY cell, key, seq DESC")
    meta = {(a, b): c for a, b, c in cur.fetchall()}
    present = sorted({k[0] for k in rows}, key=CELLS.index)
    print(f'inputs: H={HS} work_mem={WMS} ntok={NTOK} reps={REPS} cells={",".join(present)} cut={cut} reg@{reg_sha[:12] or "unset"}'
          f' head@{head[:12]}')

    void = []
    if not reg_sha:
        void.append('REG_SHA unset')
    else:
        diff = subprocess.run(['git', 'diff', f'{reg_sha}..HEAD', '--', reg['plan'], rel_reg], capture_output=True, text=True, cwd=root)
        if diff.returncode != 0:
            void.append('registering commit not found')
        elif diff.stdout.strip():
            void.append('plan or registration changed since registration')
    for c in CELLS:
        for leg in ('TSR', 'BM25'):
            for n in NTOK:
                for q in QIDS:
                    if (c, 'B0', '4MB', leg, 0, n, q) not in rows:
                        void.append(f'missing {c}/B0/{leg}/{n}/q{q}')
                    for wm in WMS:
                        for h in HS:
                            r = rows.get((c, 'sweep', wm, leg, h, n, q))
                            if r is None:
                                void.append(f'missing {c}/{wm}/{leg}/H{h}/{n}/q{q}')
                            elif r[11] is None and len(r[8] or []) < REPS:
                                void.append(f'{len(r[8] or [])} timed runs in {c}/{wm}/{leg}/H{h}/{n}/q{q}')
        if (c, 'N') not in meta:
            void.append(f'missing {c} prep')
    if void:
        for v in void[:20]:
            print('void:', v)
        print(f'04-57 gate: VOID ({void[0]}' + (f'; +{len(void) - 1} more' if len(void) > 1 else '') + ')')
        return 2

    def ov(a, b):
        ia, ib = a[9] or [], b[9] or []
        return len(set(ia) & set(ib)) / max(1, min(75, len(ib)))

    fails = []
    # PF-3: the committed 1060 leaves both function texts as they were in every cell database (header-only file).
    pf3 = []
    for c in CELLS:
        if meta[(c, 'prosrc_before')] != meta[(c, 'prosrc_after')]:
            pf3.append(c)
    if cut == 'none':
        print(f'PF-3: {"FAIL " + ",".join(pf3) if pf3 else "pass"} (md5(prosrc) of both functions before and after the committed 1060 file, '
              f'{len(CELLS)} cells; 1060 header-only)')
        if pf3:
            fails.append('PF-3')
        print('PF-1: n/a (1060 not written: cuts none)')
        print('PF-2: n/a (1060 not written: cuts none)')
    else:
        print('PF-3: see the PGlite pins (1060 has a body)')

    # PF-4
    print('\nPF-4 (report-only)\n')
    print('| cell | N | work_mem | leg | H | H/N | ntok | p50 ms | p95 ms | overlap@75 vs B0 mean | min | queries above H |')
    print('|---|---|---|---|---|---|---|---|---|---|---|---|')
    p95s = {}
    for c in CELLS:
        N = int(meta[(c, 'N')])
        for wm in WMS:
            for leg in ('TSR', 'BM25'):
                for h in HS:
                    for n in NTOK:
                        xs = [x for q in QIDS for x in (rows[(c, 'sweep', wm, leg, h, n, q)][8] or [])]
                        notes = [rows[(c, 'sweep', wm, leg, h, n, q)][11] for q in QIDS if rows[(c, 'sweep', wm, leg, h, n, q)][11]]
                        o = [ov(rows[(c, 'sweep', wm, leg, h, n, q)], rows[(c, 'B0', '4MB', leg, 0, n, q)]) for q in QIDS]
                        above = sum(1 for q in QIDS if (rows[(c, 'sweep', wm, leg, h, n, q)][7] or 0) > h)
                        a, b = pct(xs, 50), pct(xs, 95)
                        p95s[(c, wm, leg, h, n)] = b if not notes else None
                        print(f'| {c} | {N} | {wm} | {leg} | {h} | {h / N:.3f} | {n} | {a} | {b}{" (" + notes[0] + ")" if notes else ""} |'
                              f' {statistics.mean(o):.3f} | {min(o):.3f} | {above}/5 |')
    # PF-5
    budget = reg['gates']['PF-5']['budget_ms']
    cand = 'none'
    for h in HS:
        if all(p95s.get((c, '4MB', leg, h, n)) is not None and p95s[(c, '4MB', leg, h, n)] <= budget
               for c in ('S1', 'S3') for leg in ('TSR', 'BM25') for n in NTOK):
            cand = h
            break
    print(f'\nPF-5: {cand}')
    # PF-7
    for h in HS:
        xs = []
        for c in ('B3', 'C3'):
            for n in NTOK:
                for q in QIDS:
                    r = rows[(c, 'sweep', '4MB', 'TSR', h, n, q)]
                    if (r[7] or 0) > h:
                        xs.append(ov(r, rows[('S3', 'sweep', '4MB', 'TSR', h, n, q)]))
        print(f'PF-7@{h}: ' + (f'min {min(xs):.3f} median {statistics.median(xs):.3f} ({len(xs)} queries)' if xs else 'min n/a median n/a (0 queries)'))

    # PF-6
    spec = importlib.util.spec_from_file_location('lexical_floor_profile', os.path.join(HERE, 'lexical-floor-profile.py'))
    prof = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(prof)
    thr = reg['gates']['PF-6']['threshold']

    def reading(h):
        per = {}
        for c in ('S1', 'S3'):
            calls, _ = prof.per_call_roles(cur, c, h, 'BM25', 'base')
            if not calls:
                return None, f'no profile at H {h} for {c}'
            t50 = pct([x['total'] for x in calls], 50)
            share = {r: pct([x[r] for x in calls], 50) / t50 for r in prof.ROLES}
            fixed = share['stats_reads'] + share['scoring'] + share['projection']
            per[c] = ('heap_bound' if share['gather.heap'] >= thr else 'fixed_cost' if fixed >= thr else 'mixed',
                      share['gather.heap'], fixed)
        rd = per['S1'][0] if per['S1'][0] == per['S3'][0] else 'mixed'
        return rd, '; '.join(f'{c} {v[0]} (gather.heap {v[1]:.1%}, stats_reads+scoring+projection {v[2]:.1%})' for c, v in per.items())

    r50, d50 = reading(50000)
    hc = cand if cand != 'none' else 20000
    rc, dc = reading(hc)
    print(f'PF-6@50000: {d50}')
    print(f'PF-6@{hc}: {dc}')
    if r50:
        print(f'04-57 floor@50000: {r50}')
    if rc:
        print(f'04-57 floor: {rc}')
    if fails:
        print('04-57 gate: FAIL (' + ','.join(fails) + ')')
        return 1
    print('04-57 gate: PASS')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
