#!/usr/bin/env python3.12
"""Plan 04-56 pre-registered bench gate (TO-1..TO-6, registration lexical-term-order-gate.json) over table term_order_runs of the results
database (PGRESULTS, default lsx_results); called by `lexical-scale-gate.py term-order`. Prints an inputs line, one row per gate and exactly
one verdict line `04-56 gate: PASS|FAIL (<ids>)|VOID (<reason>)`; exit 0 PASS, 1 FAIL, 2 VOID. Per (cell, phase, arm, ntok, qid) the latest
row counts. Env: PGPORT, PGRESULTS, REG_SHA (the registering commit)."""
import json, os, subprocess, sys
import psycopg2

HERE = os.path.dirname(os.path.abspath(__file__))
REG_PATH = os.path.join(HERE, 'lexical-term-order-gate.json')


def main(_argv):
    reg = json.load(open(REG_PATH))
    reg_sha = os.environ.get('REG_SHA', '')
    root = subprocess.run(['git', 'rev-parse', '--show-toplevel'], capture_output=True, text=True).stdout.strip()
    rel_reg = os.path.relpath(REG_PATH, root)
    head = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    H, NTOK, QIDS, REPS = reg['H'], reg['ntok'], reg['qids'], reg['reps']
    con = psycopg2.connect(host='/var/run/postgresql', port=int(os.environ.get('PGPORT', 5544)), user='postgres',
                           dbname=os.environ.get('PGRESULTS', 'lsx_results'))
    cur = con.cursor()
    cur.execute('SELECT DISTINCT ON (cell, phase, arm, ntok, qid) cell, phase, arm, ntok, qid, hits, runs_ms::float8[], ids::text[],'
                ' scores::float8[], note FROM term_order_runs ORDER BY cell, phase, arm, ntok, qid, seq DESC')
    rows = {(r[0], r[2], r[3], r[4]): r for r in cur.fetchall()}
    present = sorted({k[0] for k in rows})
    print(f'inputs: H={H} work_mem={reg["work_mem"]} ntok={NTOK} reps={REPS} cells={",".join(present)} reg@{reg_sha[:12] or "unset"} head@{head[:12]}')

    void = []
    if not reg_sha:
        void.append('REG_SHA unset')
    else:
        diff = subprocess.run(['git', 'diff', f'{reg_sha}..HEAD', '--', reg['plan'], rel_reg], capture_output=True, text=True, cwd=root)
        if diff.returncode != 0:
            void.append('registering commit not found')
        elif diff.stdout.strip():
            void.append('plan or registration changed since registration')
    cells = [c['id'] for c in reg['cells'] if not c.get('optional') or c['id'] in present]
    if 'C5' in cells and 'S5' not in cells:
        void.append('C5 without its reference S5')
    need = {c: ['HEAD', 'P', 'T', 'U'] + (['F'] if c in ('S3', 'B3') else []) for c in cells}
    for c, arms in need.items():
        for a in arms:
            for n in NTOK:
                for q in QIDS:
                    r = rows.get((c, a, n, q))
                    if r is None:
                        void.append(f'missing {c}/{a}/{n}/q{q}')
                    elif a in ('P', 'T', 'U') and r[9] is None and len(r[6] or []) < REPS:
                        void.append(f'{len(r[6] or [])} timed runs in {c}/{a}/{n}/q{q}')
    if void:
        for v in void[:20]:
            print('void:', v)
        print(f'04-56 gate: VOID ({void[0]}' + (f'; +{len(void) - 1} more' if len(void) > 1 else '') + ')')
        return 2

    fails = {}

    def fail(g, why):
        fails.setdefault(g, []).append(why)

    def same(a, b):
        return a[7] == b[7] and a[8] == b[8] and a[9] is None and b[9] is None

    def ov(a, b):
        return len(set(a[7] or []) & set(b[7] or [])) / 75

    def p95(xs):
        xs = sorted(xs)
        return xs[max(0, -(-95 * len(xs) // 100) - 1)] if xs else None

    counts = {'TO-1': 0, 'TO-2': 0, 'TO-3': 0, 'TO-6': 0}
    report, cost, worst3 = [], [], None
    for c in cells:
        for n in NTOK:
            for q in QIDS:
                head_, p, t, u = (rows[(c, a, n, q)] for a in ('HEAD', 'P', 'T', 'U'))
                counts['TO-1'] += 1
                if not same(p, head_):
                    fail('TO-1', f'{c}/{n}/q{q}')
                if t[5] is not None and t[5] <= H:
                    counts['TO-2'] += 1
                    if not same(t, u):
                        fail('TO-2', f'{c}/{n}/q{q} (hits {t[5]})')
                elif c in reg['reference']:
                    ref = rows[(reg['reference'][c], 'T', n, q)]
                    counts['TO-3'] += 1
                    x = ov(t, ref)
                    worst3 = x if worst3 is None else min(worst3, x)
                    if t[9] or ref[9] or x < reg['gates']['TO-3']['overlap_at_75_min']:
                        fail('TO-3', f'{c}/{n}/q{q} overlap {x:.3f}' + (f' ({t[9] or ref[9]})' if t[9] or ref[9] else ''))
                elif c.startswith('S'):
                    report.append(f'{c}/{n}/q{q} hits {t[5]}: T~P {ov(t, p):.3f}, T~U {ov(t, u):.3f}')
                if c in ('S3', 'B3'):
                    counts['TO-6'] += 1
                    if not same(rows[(c, 'F', n, q)], p):
                        fail('TO-6', f'{c}/{n}/q{q}')
            pt = p95([x for q in QIDS for x in (rows[(c, 'T', n, q)][6] or [])])
            pp = p95([x for q in QIDS for x in (rows[(c, 'P', n, q)][6] or [])])
            pu = p95([x for q in QIDS for x in (rows[(c, 'U', n, q)][6] or [])])
            lim = reg['gates']['TO-5']['factor'] * pp + reg['gates']['TO-5']['plus_ms'] if pp is not None else None
            cost.append(f'{c}/{n}: p95 P {pp} T {pt} U {pu} ms (limit {lim:.1f})' if lim is not None else f'{c}/{n}: no timing')
            if pt is None or lim is None or pt > lim:
                fail('TO-5', f'{c}/{n} T {pt} > {lim}')
    print(f'TO-1: {"FAIL " + "; ".join(fails["TO-1"]) if "TO-1" in fails else "pass"} ({counts["TO-1"]} queries)')
    print(f'TO-2: {"FAIL " + "; ".join(fails["TO-2"]) if "TO-2" in fails else "pass"} ({counts["TO-2"]} queries with Sigma hits <= H)')
    print(f'TO-3: {"FAIL " + "; ".join(fails["TO-3"]) if "TO-3" in fails else "pass"} ({counts["TO-3"]} queries above H, min overlap '
          f'{"n/a" if worst3 is None else f"{worst3:.3f}"})')
    print('TO-4 (report-only): ' + ('; '.join(report) if report else 'no S-cell query above H'))
    print('TO-5: ' + ('FAIL ' + '; '.join(fails['TO-5']) if 'TO-5' in fails else 'pass') + ' [' + '; '.join(cost) + ']')
    print(f'TO-6: {"FAIL " + "; ".join(fails["TO-6"]) if "TO-6" in fails else "pass"} ({counts["TO-6"]} queries)')
    order = ['TO-1', 'TO-2', 'TO-3', 'TO-5', 'TO-6']
    if fails:
        print('04-56 gate: FAIL (' + ','.join(g for g in order if g in fails) + ')')
        return 1
    print('04-56 gate: PASS')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
