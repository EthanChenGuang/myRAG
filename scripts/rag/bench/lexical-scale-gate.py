#!/usr/bin/env python3.12
"""The pre-registered bench gate of plan 04-53 (G1-G6, or G4-PA/G5-PA with APPROACH=PA50) over bench_results; called by
`lexical-scale-bench.sh gate` (`term-order`: the plan 04-56 gate, lexical-term-order-gate.py; `floor`: the plan 04-57 gate, lexical-floor-gate.py; `rescore`: the plan 04-62 gate, lexical-rescore-gate.py). Prints an inputs line, one row per gate and exactly one verdict line; exit 0 PASS, 1 FAIL, 2 VOID.
Per cell the latest row (largest seq) counts. Env: PGPORT, PGDB, REG_SHA (the registered plan commit), APPROACH (A+R or PA50)."""
import os, statistics, subprocess, sys
import psycopg2

if len(sys.argv) > 1 and sys.argv[1] == 'term-order':
    import importlib.util
    spec = importlib.util.spec_from_file_location('lexical_term_order_gate', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lexical-term-order-gate.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    sys.exit(mod.main(sys.argv[2:]))

if len(sys.argv) > 1 and sys.argv[1] == 'floor':
    import importlib.util
    spec = importlib.util.spec_from_file_location('lexical_floor_gate', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lexical-floor-gate.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    sys.exit(mod.main(sys.argv[2:]))

if len(sys.argv) > 1 and sys.argv[1] == 'rescore':
    import importlib.util
    spec = importlib.util.spec_from_file_location('lexical_rescore_gate', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lexical-rescore-gate.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    sys.exit(mod.main(sys.argv[2:]))

if len(sys.argv) > 1 and sys.argv[1] == 'scale':
    import importlib.util
    spec = importlib.util.spec_from_file_location('lexical_scale_gate_scale', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lexical-scale-gate-scale.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    sys.exit(mod.main(sys.argv[2:]))

PLAN = '.planning/phases/04-hybrid-retrieval-reranking-calibrated-refusal/04-53-PLAN.md'
REG_SHA = os.environ.get('REG_SHA', 'aaee7262f6a244442ef1372b83f22169c8927e07')
H, WMS, SCALES, NTOKS, QIDS = 50000, ('4MB', '7MB'), (63000, 630000), (3, 9, 13), tuple(range(5))
PA = os.environ.get('APPROACH', 'A+R') == 'PA50'

con = psycopg2.connect(host='/var/run/postgresql', port=int(os.environ.get('PGPORT', 5544)), user='postgres', dbname=os.environ.get('PGDB', 'bench'))
cur = con.cursor()
cur.execute(
    'SELECT DISTINCT ON (scale, variant, work_mem, ntok, qid) scale, variant, work_mem, ntok, qid, median_ms::float8, reps, gather, hits,'
    ' ids::text[], scores::float8[] FROM bench_results WHERE work_mem IS NOT NULL ORDER BY scale, variant, work_mem, ntok, qid, seq DESC')
cells = {(r[0], r[1], r[2], r[3], r[4]): r for r in cur.fetchall()}
head = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
plan_diff = subprocess.run(['git', 'diff', f'{REG_SHA}..HEAD', '--', PLAN], capture_output=True, text=True).stdout
reps = {v: sorted({c[6] for k, c in cells.items() if k[1] == v}) for v in 'abdefg'}
print(f'inputs: H={H} work_mem={",".join(WMS)} reps per variant={reps} plan@{REG_SHA[:12]} head@{head[:12]} approach={"PA50" if PA else "A+R"}')

void = []
if plan_diff.strip():
    void.append('plan file changed since registration')
for wm in WMS:
    for sc in SCALES:
        for v in ('f', 'g') + (('b', 'e') if sc == 63000 else ()):
            for n in NTOKS:
                for q in QIDS:
                    c = cells.get((sc, v, wm, n, q))
                    if c is None:
                        void.append(f'missing {v}/{sc}/{wm}/{n}/q{q}')
                    elif v in 'fg' and c[7] != H:
                        void.append(f'gather {c[7]} in {v}/{sc}/{wm}/{n}/q{q}')
                    elif v in 'fg' and c[5] is not None and c[6] < 5:
                        void.append(f'{c[6]} timed runs in {v}/{sc}/{wm}/{n}/q{q}')
if any(k[2] not in WMS for k in cells):
    void.append('work_mem outside the registration')
if void:
    for v in void[:20]:
        print('void:', v)
    print(f'04-53 gate: VOID {void[0]}' + (f' (+{len(void) - 1} more)' if len(void) > 1 else ''))
    sys.exit(2)

fails: dict[str, list[str]] = {}


def fail(g: str, why: str) -> None:
    fails.setdefault(g, []).append(why)


def med(sc, v, wm, n, q):
    c = cells.get((sc, v, wm, n, q))
    return None if c is None else c[5]


def overlap(sc, v, ref, wm, n, q) -> int:
    a, b = cells.get((sc, v, wm, n, q)), cells.get((sc, ref, wm, n, q))
    if a is None or b is None or a[9] is None or b[9] is None:
        return 0
    return len(set(a[9]) & set(b[9]))


for wm in WMS:
    for gid, v in (('G1', 'f'), ('G3', 'g')):
        meds = [med(630000, v, wm, 13, q) for q in QIDS]
        if any(m is None for m in meds):
            fail(gid, f'{wm}: a 13-token cell has no timing')
        else:
            if statistics.median(meds) > 1000:
                fail(gid, f'{wm}: 13-token median of medians {statistics.median(meds):.0f} ms > 1000')
            for q, m in zip(QIDS, meds):
                if m > 2000:
                    fail(gid, f'{wm}: 13 tokens q{q} {m:.0f} ms > 2000')
    for gid, v in (('G2', 'f'), ('G3', 'g')):
        for n in NTOKS:
            for q in QIDS:
                m = med(630000, v, wm, n, q)
                if m is None or m > 3000:
                    fail(gid, f'{wm}: {n} tokens q{q} {"no timing" if m is None else f"{m:.0f} ms"} > 3000')
    for gid, v, ref in ((('G4-PA', 'f', 'b'), ('G5-PA', 'g', 'e')) if PA else (('G4', 'f', 'b'), ('G5', 'g', 'e'))):
        o = {(n, q): overlap(63000, v, ref, wm, n, q) for n in NTOKS for q in QIDS}
        if not PA:
            for (n, q), x in o.items():
                if x < 68:
                    fail(gid, f'{wm}: {n} tokens q{q} overlap {x}/75')
        elif gid == 'G4-PA':
            if statistics.median(o.values()) < 68 or sum(x >= 68 for x in o.values()) < 10:
                fail(gid, f'{wm}: median {statistics.median(o.values())}, cells >= 68: {sum(x >= 68 for x in o.values())}')
        elif statistics.median(o.values()) < 68 or min(o.values()) < 45:
            fail(gid, f'{wm}: median {statistics.median(o.values())}, min {min(o.values())}')
g6 = 0
for (sc, v, wm, n, q), c in sorted(cells.items()):
    if v not in 'fg' or c[8] is None or c[8] > H:
        continue
    ref = 'b' if v == 'f' else 'e'
    r = cells.get((sc, ref, wm, n, q))
    if r is None:
        continue
    g6 += 1
    if c[9] != r[9] or c[10] != r[10]:
        fail('G6', f'{v} vs {ref} at {sc}/{wm}/{n}/q{q} (hits {c[8]})')
order = ['G1', 'G2', 'G3'] + (['G4-PA', 'G5-PA'] if PA else ['G4', 'G5']) + ['G6']
for g in order:
    print(f'{g}: {"FAIL " + "; ".join(fails[g]) if g in fails else "pass"}' + (f' ({g6} cells with Sigma hits <= H compared)' if g == 'G6' else ''))
if fails:
    print('04-53 gate: FAIL ' + ','.join(g for g in order if g in fails))
    sys.exit(1)
print('04-53 gate: PASS')
