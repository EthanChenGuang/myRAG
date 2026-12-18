#!/usr/bin/env python3.12
"""Plan 04-62 pre-registered bench gate (RS-1..RS-5, registration lexical-rescore-gate.json) over tables rescore_calls, rescore_meta and
floor_profile / floor_split (tags rescore-off, rescore-on) of the results database (PGRESULTS, default lsx_results); called by
`lexical-scale-gate.py rescore`. Prints an inputs line, the per-cell p50/p95 tables, RS-1..RS-5, the RS-4 report lines and exactly one
`04-62 gate: PASS|FAIL (<ids>)|VOID (<reason>)` line and one `04-62 ship: body|header-only (<ids>)` line (the ship line is printed only when
the verdict is not VOID); exit 0 PASS, 1 FAIL, 2 VOID. Per (cell, phase, arm, leg, H, ntok, qid, rep) the latest row counts. Env: PGPORT,
PGRESULTS, REG_SHA (the registering commit)."""
import importlib.util, json, os, subprocess, sys
import psycopg2

HERE = os.path.dirname(os.path.abspath(__file__))
REG_PATH = os.path.join(HERE, 'lexical-rescore-gate.json')


def pct(xs, p):
    xs = sorted(xs)
    return xs[max(0, -(-p * len(xs) // 100) - 1)] if xs else None


def main(_argv):
    reg = json.load(open(REG_PATH))
    reg_sha = os.environ.get('REG_SHA', '')
    root = subprocess.run(['git', 'rev-parse', '--show-toplevel'], capture_output=True, text=True).stdout.strip()
    rel_reg = os.path.relpath(REG_PATH, root)
    head = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    HS, NTOK, QIDS, REPS = reg['H'], reg['ntok'], reg['qids'], reg['reps']
    CELLS = [c['id'] for c in reg['cells']]
    LEGS = ['BM25', 'TSR']
    g = reg['gates']
    con = psycopg2.connect(host='/var/run/postgresql', port=int(os.environ.get('PGPORT', 5544)), user='postgres',
                           dbname=os.environ.get('PGRESULTS', 'lsx_results'))
    cur = con.cursor()
    cur.execute("SELECT DISTINCT ON (cell, phase, arm, leg, h, ntok, qid, rep) cell, phase, arm, leg, h, ntok, qid, rep, ms, ids::text[], scores,"
                " note FROM rescore_calls ORDER BY cell, phase, arm, leg, h, ntok, qid, rep, seq DESC")
    calls = {r[:8]: r for r in cur.fetchall()}
    cur.execute("SELECT DISTINCT ON (cell, key) cell, key, value FROM rescore_meta WHERE key <> 'abort' ORDER BY cell, key, seq DESC")
    meta = {(a, b): json.loads(c) for a, b, c in cur.fetchall()}
    cur.execute("SELECT cell, count(*) FROM rescore_meta WHERE key = 'abort' GROUP BY cell")
    aborts = dict(cur.fetchall())
    present = sorted({k[0] for k in calls}, key=lambda x: CELLS.index(x) if x in CELLS else 99)
    print(f'inputs: cells={",".join(present)} legs={LEGS} H={HS} ntok={NTOK} qids={QIDS} reps={REPS} work_mem={reg["work_mem"]}'
          f' aborts={json.dumps(aborts)} reg@{reg_sha[:12] or "unset"} head@{head[:12]}')

    void = []
    if not reg_sha:
        void.append('REG_SHA unset')
    else:
        diff = subprocess.run(['git', 'diff', f'{reg_sha}..HEAD', '--', reg['plan'], rel_reg], capture_output=True, text=True, cwd=root)
        if diff.returncode != 0:
            void.append('registering commit not found')
        elif diff.stdout.strip():
            void.append('plan or registration changed since registration')
    for c, k in aborts.items():
        if k >= 2:
            void.append(f'second abort of cell {c}')
    for c in CELLS:
        for key in ('row_shape', 'sigma_hits', 'catalog_before', 'catalog_after', 'catalog_checks', 'settings_probe'):
            if (c, key) not in meta:
                void.append(f'missing {c} {key}')
        for leg in LEGS:
            for h in HS:
                for n in NTOK:
                    for q in QIDS:
                        if (c, 'head', '', leg, h, n, q, -1) not in calls:
                            void.append(f'missing {c}/head/{leg}/H{h}/{n}/q{q}')
                        for arm in ('off', 'on'):
                            for r in range(-1, REPS):
                                if (c, 'sweep', arm, leg, h, n, q, r) not in calls:
                                    void.append(f'missing {c}/{arm}/{leg}/H{h}/{n}/q{q}/rep{r}')
    if void:
        for v in void[:20]:
            print('void:', v)
        print(f'04-62 gate: VOID ({void[0]}' + (f'; +{len(void) - 1} more' if len(void) > 1 else '') + ')')
        return 2

    def timed(c, arm, leg, h, ns=None):
        return [calls[(c, 'sweep', arm, leg, h, n, q, r)][8] for n in (ns or NTOK) for q in QIDS for r in range(REPS)]

    print('\nPer-cell readings (client wall time, 25 timed calls per arm per row; p50 and p95 nearest rank, ms)\n')
    print('| cell | leg | H | ntok | truncated queries | p50 OFF | p50 ON | p95 OFF | p95 ON | ON/OFF p50 | ON/OFF p95 | RS-3 limit (1.10 x p95 OFF + 5) |')
    print('|---|---|---|---|---|---|---|---|---|---|---|---|')
    rs3_fail = []
    errors = [k for k, v in calls.items() if v[11] is not None or v[8] is None and k[1] == 'sweep']
    for c in CELLS:
        hits = meta[(c, 'sigma_hits')]
        for leg in LEGS:
            for h in HS:
                for n in NTOK:
                    off, on = timed(c, 'off', leg, h, [n]), timed(c, 'on', leg, h, [n])
                    if None in off or None in on:
                        rs3_fail.append(f'{c}/{leg}/H{h}/{n} (error)')
                        print(f'| {c} | {leg} | {h} | {n} | - | error | | | | | | |')
                        continue
                    trunc = sum(1 for q in QIDS if hits[f'{n}/{q}'] > h)
                    p50o, p50n, p95o, p95n = pct(off, 50), pct(on, 50), pct(off, 95), pct(on, 95)
                    lim = g['RS-3']['factor'] * p95o + g['RS-3']['slack_ms']
                    ok = p95n <= lim
                    if not ok:
                        rs3_fail.append(f'{c}/{leg}/H{h}/{n}')
                    print(f'| {c} | {leg} | {h} | {n} | {trunc}/5 | {p50o:.1f} | {p50n:.1f} | {p95o:.1f} | {p95n:.1f} | {p50n / p50o:.3f} |'
                          f' {p95n / p95o:.3f} | {lim:.1f}{"" if ok else " MISSED"} |')

    fails, ship_fails = [], []
    # RS-1
    diffs, vacuous = [], []
    for c in CELLS:
        hits = meta[(c, 'sigma_hits')]
        for leg in LEGS:
            if not any(hits[f'{n}/{q}'] > 10000 for n in NTOK for q in QIDS):
                vacuous.append(f'{c}/{leg}')
            for h in HS:
                for n in NTOK:
                    for q in QIDS:
                        hd = calls[(c, 'head', '', leg, h, n, q, -1)]
                        for arm in ('off', 'on'):
                            for r in range(-1, REPS):
                                x = calls[(c, 'sweep', arm, leg, h, n, q, r)]
                                if hd[11] is not None or x[11] is not None or x[9] != hd[9] or x[10] != hd[10]:
                                    diffs.append(f'{c}/{arm}/{leg}/H{h}/{n}/q{q}/rep{r}')
    ncalls = len(CELLS) * len(LEGS) * len(HS) * len(NTOK) * len(QIDS) * 2 * (REPS + 1)
    rs1 = not diffs and not vacuous
    print(f'\nRS-1: {"pass" if rs1 else "FAIL"} ({len(diffs)} differences over {ncalls} OFF/ON calls against HEAD, ids in order and float8 scores;'
          f' truncated query at H 10000 in every (cell, leg): {"yes" if not vacuous else "no: " + ",".join(vacuous)})')
    for d in diffs[:10]:
        print('  difference:', d)
    if not rs1:
        fails.append('RS-1')
        ship_fails.append('RS-1')
    # RS-2
    f2 = g['RS-2']['factor']
    rs2_ok, parts = True, []
    for c in ('S1', 'S3'):
        off, on = timed(c, 'off', 'BM25', 10000), timed(c, 'on', 'BM25', 10000)
        if None in off or None in on:
            rs2_ok = False
            parts.append(f'{c} error')
            continue
        a50, b50, a95, b95 = pct(off, 50), pct(on, 50), pct(off, 95), pct(on, 95)
        ok = b50 <= f2 * a50 and b95 <= f2 * a95
        rs2_ok &= ok
        parts.append(f'{c} p50 {a50:.1f} -> {b50:.1f} ({b50 / a50:.3f}), p95 {a95:.1f} -> {b95:.1f} ({b95 / a95:.3f}) {"met" if ok else "missed"}')
    print(f'RS-2: {"pass" if rs2_ok else "FAIL"} (BM25, H 10000, 75 timed calls per arm, ON <= {f2} x OFF at p50 and p95: ' + '; '.join(parts) + ')')
    print('  note: the first_pass share of the 04-57 profile also holds the hit pairs and pre0, which 1063 does not change')
    if not rs2_ok:
        fails.append('RS-2')
    # RS-3
    print(f'RS-3: {"pass" if not rs3_fail else "FAIL"} ({48 - len(rs3_fail)}/48 readings with p95(ON) <= 1.10 x p95(OFF) + 5 ms'
          + (f'; missed: {", ".join(rs3_fail)}' if rs3_fail else '') + ')')
    if rs3_fail:
        fails.append('RS-3')
    # RS-4
    print('\nRS-4 (report-only)\n')
    print('| cell | TSR H 10000 p50 OFF | p50 ON | p95 OFF | p95 ON |')
    print('|---|---|---|---|---|')
    for c in CELLS:
        off, on = timed(c, 'off', 'TSR', 10000), timed(c, 'on', 'TSR', 10000)
        if None in off or None in on:
            print(f'| {c} | error | | | |')
            continue
        print(f'| {c} | {pct(off, 50):.1f} | {pct(on, 50):.1f} | {pct(off, 95):.1f} | {pct(on, 95):.1f} |')
    mx = max((pct(timed(c, 'on', leg, 10000, [n]), 95) or 0) for c in ('S1', 'S3') for leg in LEGS for n in NTOK)
    print(f'RS-4 budget@10000: {"met" if mx <= g["RS-4"]["budget_ms"] else "missed"} (max p95 {mx:.1f} ms)')
    for c in CELLS:
        rs = meta[(c, 'row_shape')]
        print(f'row shape {c}: N {rs["N"]}, avg length(lexical_tsv) {rs["avg_length"]:.1f}, avg pg_column_size(lexical_tsv)'
              f' {rs["avg_column_size"]:.0f} bytes, compressed {rs["compressed"]}')
    try:
        spec = importlib.util.spec_from_file_location('lexical_floor_profile', os.path.join(HERE, 'lexical-floor-profile.py'))
        prof = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(prof)
        print('\n| cell | arm | leg | calls | total p50 ms | total p95 ms | first_pass share p50 | share p95 | scoring share p50 | share p95 |')
        print('|---|---|---|---|---|---|---|---|---|---|')
        for c in ('S1', 'S3'):
            for arm in ('off', 'on'):
                for leg in LEGS:
                    pc, _sp = prof.per_call_roles(cur, c, 10000, leg, tag=f'rescore-{arm}')
                    if not pc:
                        print(f'| {c} | {arm} | {leg} | 0 | n/m | | | | | |')
                        continue
                    t50, t95 = pct([x['total'] for x in pc], 50), pct([x['total'] for x in pc], 95)
                    f50, f95 = pct([x['first_pass'] for x in pc], 50), pct([x['first_pass'] for x in pc], 95)
                    s50, s95 = pct([x['scoring'] for x in pc], 50), pct([x['scoring'] for x in pc], 95)
                    print(f'| {c} | {arm} | {leg} | {len(pc)} | {t50:.1f} | {t95:.1f} | {f50 / t50:.1%} | {f95 / t95:.1%} | {s50 / t50:.1%} | {s95 / t95:.1%} |')
    except Exception as e:  # report-only
        print('RS-4 profile: n/m', str(e).splitlines()[0][:120])
    # RS-5
    bad = []
    for c in CELLS:
        b, a = meta[(c, 'catalog_before')], meta[(c, 'catalog_after')]
        if b != a:
            bad.append(f'{c} catalog changed')
        for sig, ck in meta[(c, 'catalog_checks')].items():
            if not ck['marker']:
                bad.append(f'{c} {sig} marker missing')
            if not all(ck['pins']):
                bad.append(f'{c} {sig} pin missing')
        pr = meta[(c, 'settings_probe')]
        for k, v in pr.items():
            want = 'refused 23514' if k == 'lexical_rescore_match=x' else 'accepted'
            if v != want:
                bad.append(f'{c} settings probe {k}: {v}')
    nov = sum(len(meta[(c, 'catalog_checks')]) for c in CELLS)
    print(f'\nRS-5: {"pass" if not bad else "FAIL"} ({len(CELLS)} cells, {nov} overloads: proconfig, prosecdef, provolatile, proacl unchanged;'
          f' marker and 1035/1036 pins in every overload; settings check accepts the five keys and refuses lexical_rescore_match = x'
          + (f'; {"; ".join(bad[:5])}' if bad else '') + ')')
    if bad:
        fails.append('RS-5')
        ship_fails.append('RS-5')
    if errors:
        print(f'calls with an error note: {len(errors)}')
    print()
    print('04-62 gate: ' + (f'FAIL ({",".join(fails)})' if fails else 'PASS'))
    print('04-62 ship: ' + (f'header-only ({",".join(ship_fails)})' if ship_fails else 'body'))
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
