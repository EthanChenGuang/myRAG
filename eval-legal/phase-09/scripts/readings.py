"""Plan 09-25 free readings (Task 2): structure and association of A (G9A-2 to G9A-4), the BM25 lead-in simulation,
the token counts of step S25-1, R9-B (all rows when the cached vectors are present), R9-C, and the numbers file.
No network. Reads the pattern files at run time. Writes private outputs under $P/work/readings/ and the numbers file."""
import sys, os, json, argparse, collections, csv, re, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument('--fake', action='store_true')
ap.add_argument('--numbers', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--rules', required=True); ap.add_argument('--inline', required=True); ap.add_argument('--reference', required=True)
ap.add_argument('--alias', required=True); ap.add_argument('--created', required=True)
ap.add_argument('--p', type=int, nargs=2, metavar=('AGREE', 'FALSE'))
a = ap.parse_args()
from common import *
import bm25, struct9 as S9
os.makedirs(a.out, exist_ok=True)
head = start(a.out, fake=True)          # free readings: run head only, no preflight
log = lambda *x: print('[readings]', *x, flush=True)
items = load_items(check_sha=not a.fake); C = Corpus()
ans = [it for it in items if it['answerable']]
RES = {it['id']: C.resolve(it) for it in ans}
pat = S9.Patterns(a.rules, a.inline, a.reference)
runs, fact = S9.analyse(C, pat)
TOK = np.load(E2 + '/tokens-cl100k.npy') if os.path.isfile(E2 + '/tokens-cl100k.npy') else np.array([S9.ntok(c['content']) for c in C.chunks])
tier = [C.dmap[c['document_id']]['tier'] for c in C.chunks]
REC = []   # record lines (counts only)
def rec(*x): REC.append(' '.join(str(y) for y in x))
f3 = lambda x: f'{x:.3f}' if x is not None else 'n/a'
share = lambda a_, b_: (a_ / b_) if b_ else None

def pct(v):
    v = np.asarray(v, float)
    return '/'.join(str(int(np.percentile(v, q))) if len(v) else '-' for q in (50, 90, 99, 100))

# ---------------- G9A-2 ----------------
unit_runs = [r for r in runs if r['unit']]
multi = [r for r in unit_runs if len(r['tops']) >= 2]
ordered_n = sum(1 for r in multi if S9.ordered(r['tops'], pat))
g2 = 'PASS' if multi and ordered_n * 100 >= 95 * len(multi) else 'FAIL'
pattern_order = {'sections': len(multi), 'ordered': ordered_n}

# ---------------- G9A-3: S1..S8 ----------------
def scope_ok(r, scope, t):
    i0 = r['chunks'][0]
    return (scope == 'all' or C.cur[i0]) and (t == 'all' or tier[i0] == t)
rec('### G9A-3 structure (S1 to S8)')
rec('')
rec('| scope | tier | unit sections | other runs | S1 split share | S2 later/unit chunks | S2 later/all chunks | S3 L1 non-empty (split) | S3 L2 non-empty (later) | S4 L1 absent | S4 L2 absent | S6 multi-unit chunks | S7 mid-unit start | S8 sections with a marker | S8 other runs share |')
rec('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|')
S6_current = None; S5 = {}
for scope in ('current', 'all'):
    for t in ['all'] + sorted(set(tier)):
        U = [r for r in unit_runs if scope_ok(r, scope, t)]
        O = [r for r in runs if not r['unit'] and scope_ok(r, scope, t)]
        split = [r for r in U if len(r['chunks']) >= 2]
        later = [i for r in split for i in r['chunks'][1:]]
        uch = [i for r in U for i in r['chunks']]
        allch = [i for i in range(C.N) if (scope == 'all' or C.cur[i]) and (t == 'all' or tier[i] == t)]
        l1ne = [i for i in later if fact[i]['l1_nonempty']]; l2ne = [i for i in later if fact[i]['l2_nonempty']]
        s6 = share(sum(1 for i in uch if fact[i].get('multi_top')), len(uch))
        if scope == 'current' and t == 'all': S6_current = s6
        rec(f"| {scope} | {t} | {len(U)} | {len(O)} | {f3(share(len(split), len(U)))} | {f3(share(len(later), len(uch)))} | {f3(share(len(later), len(allch)))} | "
            f"{f3(share(sum(1 for r in split if r['l1']['nonempty']), len(split)))} | {f3(share(len(l2ne), len(later)))} | "
            f"{f3(share(sum(1 for i in l1ne if fact[i]['l1_absent']), len(l1ne)))} | {f3(share(sum(1 for i in l2ne if fact[i]['l2_absent']), len(l2ne)))} | "
            f"{f3(s6)} | {f3(share(sum(1 for i in later if not fact[i]['first_marker']), len(later)))} | "
            f"{f3(share(sum(1 for r in U if r['has_marker']), len(U)))} | {f3(share(len(O), len(U) + len(O)))} |")
        if t == 'all':
            l1t = [r['l1']['tokens'] for r in split if r['l1']['tokens']]
            l2t = [x for r in split for x in r.get('l2_tok', [])]
            S5[scope] = (pct(TOK[allch]), pct([int(TOK[r['chunks']].sum()) for r in U]), pct([len(r['chunks']) for r in split]),
                         pct(l1t), pct(l2t), f3(share(sum(1 for x in l1t if x > S9.N9_9_CAP), len(l1t))), f3(share(sum(1 for x in l2t if x > S9.N9_9_CAP), len(l2t))))
rec('')
rec('S5 token distributions (cl100k_base, p50/p90/p99/max):'); rec('| scope | chunk | unit section | pieces per split section | L1 before cut | L2 before cut | L1 share cut at 128 | L2 share cut at 128 |')
rec('|---|---|---|---|---|---|---|---|')
for scope, v in S5.items():
    rec('| ' + scope + ' | ' + ' | '.join(v) + ' |')
rec('')
later_all = [i for i in fact if fact[i].get('later')]
later_pieces_l1 = sum(1 for i in later_all if fact[i]['l1_nonempty'])
later_pieces_l2 = sum(1 for i in later_all if fact[i]['l2_nonempty'])
send_l1 = [i for i in later_all if fact[i]['l1_absent']]
send_l2 = [i for i in later_all if fact[i]['l2_absent']]
send_ctl = sorted(set(send_l1) | set(send_l2))
rec(f'later pieces (all versions): {len(later_all)}; with a non-empty L1 lead-in: {later_pieces_l1}; with a non-empty L2 lead-in: {later_pieces_l2}')
rec(f'later pieces whose lead-in is absent and would be inserted (the texts step S25-1 sends): L1 {len(send_l1)}, L2 {len(send_l2)}, control {len(send_ctl)}; of them current: L1 {sum(1 for i in send_l1 if C.cur[i])}, L2 {sum(1 for i in send_l2 if C.cur[i])}')

# ---------------- G9A-4 and the citation need ----------------
cls_order = ['whole', 'first piece', 'later piece without lead-in', 'later piece with lead-in']
def klass(i, var):
    f = fact.get(i, {'run_len': 1, 'pos': 0})
    if f['run_len'] == 1: return 'whole'
    if f['pos'] == 0: return 'first piece'
    return 'later piece with lead-in' if f.get(var + '_nonempty') else 'later piece without lead-in'
SAVED = collections.defaultdict(dict)
for l in open(E2 + '/rankings.jsonl'):
    o = json.loads(l)
    if o['arm'] in ('arm0', 'arm1', 'rrf:arm1+arm0'):
        SAVED[o['arm']][o['item_id']] = o['order']
PER0 = {it['id']: item_metrics(SAVED['arm0'][it['id']], RES[it['id']], C, it)[0] for it in ans}
def item_class(it, var):
    cs = []
    for r in RES[it['id']]:
        if r['gold']:
            cs.append(klass(min(r['gold']), var))
    return max(cs, key=cls_order.index) if cs else 'whole'
rec(''); rec('### G9A-4 DEV association (R1 to R5, arm 0 saved rankings; association, not cause)')
rec('')
for var in ('l1', 'l2'):
    rec(f'R1/R2 by gold position class ({var.upper()}):'); rec('| class | n | Recall@10 [95% interval] | unit@10 [95% interval] | doc@10 | MRR | miss rate | report only |')
    rec('|---|---|---|---|---|---|---|---|')
    for k in cls_order:
        ids = [it['id'] for it in ans if item_class(it, var) == k]
        if not ids:
            rec(f'| {k} | 0 | - | - | - | - | - | yes |'); continue
        def ci_s(m):
            v = [PER0[i][m] for i in ids]; c = bootstrap_ci(v)
            return f'{c[0]:.3f} [{c[1]:.3f}, {c[2]:.3f}]'
        mr = np.mean([PER0[i]['Recall@10'] < 1 and not any(set(SAVED['arm0'][i][:10]) & r['gold'] for r in RES[i]) for i in ids])
        rec(f"| {k} | {len(ids)} | {ci_s('Recall@10')} | {ci_s('unit@10')} | {np.mean([PER0[i]['doc@10'] for i in ids]):.3f} | {np.mean([PER0[i]['MRR'] for i in ids]):.3f} | {mr:.3f} | {'yes' if len(ids) < 30 else 'no'} |")
    rec('')
gap = [it for it in ans if PER0[it['id']]['doc@10'] == 1 and PER0[it['id']]['unit@10'] == 0]
rec('R3 items with doc@10 = 1 and unit@10 = 0, by class (L1): ' + ', '.join(f'{k} {sum(1 for it in gap if item_class(it, "l1") == k)}' for k in cls_order) + f' (total {len(gap)})')
mu = [it for it in ans if tag(it, 'type') == 'multi_unit']
grp = collections.defaultdict(list)
for it in mu:
    golds = [min(r['gold']) for r in RES[it['id']] if r['gold']]
    secs = {tuple(S9.fold_path(C.chunks[g]['section_path'])) + (C.chunks[g]['document_id'],) for g in golds}
    g = 'one chunk' if len(set(golds)) <= 1 else 'pieces of one section' if len(secs) == 1 else 'different sections'
    grp[g].append(PER0[it['id']]['Recall@10'])
rec(f'R4 multi_unit items ({len(mu)}): ' + '; '.join(f'{g} {len(v)} (Recall@10 {np.mean(v):.3f})' for g, v in sorted(grp.items())))
misses = [it for it in ans if not any(set(SAVED['arm0'][it['id']][:10]) & r['gold'] for r in RES[it['id']])]
r5 = sum(1 for it in misses if item_class(it, 'l1') == 'later piece with lead-in')
rec(f'R5 arm-0 misses: {len(misses)}; with the gold chunk in a later piece with an L1 lead-in: {r5}; under L2: {sum(1 for it in misses if item_class(it, "l2") == "later piece with lead-in")}')
gold_chunks = sorted({min(r['gold']) for it in ans for r in RES[it['id']] if r['gold']})
dev_multi = share(sum(1 for i in gold_chunks if fact.get(i, {}).get('multi_top')), len(gold_chunks))
rec('')
rec(f'A-citation need: {S6_current:.3f}, {dev_multi:.3f}')
rec(f'(S6 for current versions; share of the {len(gold_chunks)} distinct DEV gold chunks that hold two or more top-level units; report only, D-44)')

# ---------------- BM25 simulation of the lead-in (free, report only) ----------------
contents = [c['content'] for c in C.chunks]
def bm25_rank(texts, its, mask_fn):
    B = bm25.BM25(texts); out = {}
    for it in its:
        s = B.scores(it['question']); s[~mask_fn(it)] = -np.inf
        top = np.argpartition(-s, 100)[:100]; top = top[np.argsort(-s[top])]; out[it['id']] = top.tolist()
    return out
log('bm25 control')
BMc = bm25_rank(contents, items, C.candidate_mask)
same = sum(1 for it in items if BMc[it['id']][:10] == SAVED['arm1'][it['id']][:10])
rec(''); rec('### BM25 simulation of the lead-in (free, report only)'); rec('')
rec(f'control reproduces arm 1 (same top 10): {same} of {len(items)} items')
BMT = {}
for var in ('l1', 'l2'):
    t = list(contents)
    for i in (send_l1 if var == 'l1' else send_l2):
        t[i] = S9.content_with_lead_in(C.chunks[i]['section_path'], contents[i], fact[i][var])
    log('bm25', var); BMT[var] = bm25_rank(t, items, C.candidate_mask)
def pair_lines(R_t, R_c, label):
    pt = {it['id']: item_metrics(R_t[it['id']], RES[it['id']], C, it)[0] for it in ans}
    pc = {it['id']: item_metrics(R_c[it['id']], RES[it['id']], C, it)[0] for it in ans}
    out = []
    for m in ('Recall@10', 'unit@10', 'doc@1'):
        ci = bootstrap_ci([pt[i][m] - pc[i][m] for i in pc])
        out.append(f'{m} {ci[0]:+.3f} [{ci[1]:+.3f}, {ci[2]:+.3f}] {reading(ci)}')
    rec(f'{label} (n {len(ans)}): ' + '; '.join(out))
pair_lines(BMT['l1'], BMc, 'BM25 with L1 minus BM25 without')
pair_lines(BMT['l2'], BMc, 'BM25 with L2 minus BM25 without')

# ---------------- token counts of step S25-1 ----------------
ctl_t = [S9.embedding_text(C.chunks[i]['section_path'], contents[i]) for i in send_ctl]
l1_t = [S9.with_lead_in(C.chunks[i]['section_path'], contents[i], fact[i]['l1']) for i in send_l1]
l2_t = [S9.with_lead_in(C.chunks[i]['section_path'], contents[i], fact[i]['l2']) for i in send_l2]
E = S9.enc()
tok = {'control': sum(len(x) for x in E.encode_batch(ctl_t)), 'L1': sum(len(x) for x in E.encode_batch(l1_t)), 'L2': sum(len(x) for x in E.encode_batch(l2_t))}
json.dump({'texts': {'control': len(ctl_t), 'L1': len(l1_t), 'L2': len(l2_t)}, 'tokens': tok}, open(a.out + '/s25-1-tokens.json', 'w'), indent=1)
rec(''); rec(f"token counts of step S25-1 (cl100k_base, exact): control {tok['control']} ({len(ctl_t)} texts), L1 {tok['L1']} ({len(l1_t)} texts), L2 {tok['L2']} ({len(l2_t)} texts); superseded chunk texts and questions: 0 (cached vectors present)")
json.dump({'send_ctl': send_ctl, 'send_l1': send_l1, 'send_l2': send_l2}, open(a.out + '/s25-1-plan.json', 'w'))

# ---------------- dense matrix of arm 0 (stored + cached history), as exp2 builds it ----------------
log('arm0 matrix')
V0 = np.load(E2 + '/vectors-baseline.npy', mmap_mode='r'); has = np.load(E2 + '/vectors-baseline-mask.npy')
uniq = list(dict.fromkeys(contents))
cur_vec = {}
for i in np.where(has)[0]: cur_vec.setdefault(contents[i], int(i))
need = [t for t in uniq if t not in cur_vec]
z = np.load(E2 + '/cache-arm0-hist.npz'); HV = {int(k): v for k, v in zip(z['idx'], z['V'])}
hpos = {t: k for k, t in enumerate(need)}
M0 = np.zeros((C.N, V0.shape[1]), np.float32)
for i in range(C.N):
    t = contents[i]; M0[i] = V0[cur_vec[t]] if t in cur_vec else HV[hpos[t]]
M0 /= np.linalg.norm(M0, axis=1, keepdims=True) + 1e-12
zq = np.load(E2 + '/cache-arm0-q.npz'); QV = dict(zip((int(x) for x in zq['idx']), zq['V']))
Q0 = np.stack([QV[k] for k in range(len(items))])
np.save(a.out + '/m0-built.npy', np.array([C.N, len(need)]))
D0 = {}
for it, q in zip(items, Q0):
    s = M0 @ q; s[~C.candidate_mask(it)] = -np.inf
    top = np.argpartition(-s, 100)[:100]; D0[it['id']] = top[np.argsort(-s[top])].tolist()
same0 = sum(1 for it in items if D0[it['id']][:10] == SAVED['arm0'][it['id']][:10])
rec(f'arm-0 matrix rebuilt from the stored and cached vectors reproduces the saved arm-0 top 10: {same0} of {len(items)} items')

# ---------------- R9-B ----------------
created = {d['id']: d['created_at'][:10] for d in json.load(open(a.created))}
dm = C.dmap
lin = collections.defaultdict(list)
for d in dm.values(): lin[d['lineage_id']].append(d)
start_of = {d['document_id']: (d.get('effective_from') or created[d['document_id']][:10]) for d in dm.values()}
end_of = {}
for L in lin.values():
    L.sort(key=lambda d: d['version'])
    for k, d in enumerate(L):
        if d.get('effective_to'):
            end_of[d['document_id']] = d['effective_to']
        elif k + 1 < len(L):
            nxt = datetime.date.fromisoformat(start_of[L[k + 1]['document_id']]) - datetime.timedelta(days=1)
            end_of[d['document_id']] = nxt.isoformat()
        else:
            end_of[d['document_id']] = '9999-12-31'
doc_of = [c['document_id'] for c in C.chunks]
valid_cache = {}
def valid_mask(date):
    if date not in valid_cache:
        ok = {d for d in dm if start_of[d] <= date <= end_of[d]}
        valid_cache[date] = np.array([x in ok for x in doc_of])
    return valid_cache[date]
pit = [it for it in ans if tag(it, 'type') == 'point_in_time']
undated = sum(1 for d in dm.values() if not d.get('effective_from'))
Bn = {'n': len(pit), 'undated_versions': undated}
A_in, multi_v, sup = 0, 0, 0
causes = collections.Counter()
for it in pit:
    res = RES[it['id']]; vd = tag(it, 'version_date'); mask = valid_mask(vd)
    asked = res[0]['version']; lin0 = {C.lineage[i] for i in res[0]['unit'] | res[0]['gold']}
    asked_docs = {doc_of[i] for i in range(C.N) if C.lineage[i] in lin0 and C.version[i] == asked}
    in_set = any(start_of[d] <= vd <= end_of[d] for d in asked_docs)
    A_in += in_set
    vs = {C.version[i] for i in np.where(mask)[0] if C.lineage[i] in lin0}
    multi_v += len(vs) > 1
    sup += any(not dm[d]['is_current'] for d in asked_docs)
    if not in_set:
        d0 = next(iter(asked_docs)) if asked_docs else None
        if d0 is None: causes['asked version not found'] += 1
        elif not dm[d0].get('effective_from'): causes['no dates'] += 1
        elif len(vs) > 1: causes['overlapping periods'] += 1
        else: causes['date outside every period of the asked version'] += 1
Bn.update({'asked_in_candidates': A_in, 'multi_version_sets': multi_v, 'asked_superseded': sup})
def restrict_rank(scores_fn, it, extra=None):
    s = scores_fn(it).copy(); m = valid_mask(tag(it, 'version_date'))
    if extra is not None: m = m & extra
    s[~m] = -np.inf
    k = int(min(100, np.isfinite(s).sum()))
    if k == 0: return []
    top = np.argpartition(-s, k - 1)[:k] if k < len(s) else np.arange(len(s))
    top = top[np.argsort(-s[top])]
    return [int(x) for x in top if np.isfinite(s[x])][:100]
Bfull = bm25.BM25(contents)
qpos = {it['id']: k for k, it in enumerate(items)}
R1 = {it['id']: restrict_rank(lambda x: Bfull.scores(x['question']), it) for it in pit}
R2 = {it['id']: restrict_rank(lambda x: M0 @ Q0[qpos[x['id']]], it) for it in pit}
R2cur = {it['id']: restrict_rank(lambda x: M0 @ Q0[qpos[x['id']]], it, C.cur) for it in pit}
def rrf_lists(*Ls, k=60, w=None):
    sc = collections.defaultdict(float)
    for j, L in enumerate(Ls):
        for r, c in enumerate(L[:100], 1): sc[c] += (w[j] if w else 1.0) / (k + r)
    return sorted(sc, key=lambda c: -sc[c])[:100]
R3 = {i: rrf_lists(R1[i], R2cur[i]) for i in R1}; R4 = {i: rrf_lists(R1[i], R2[i]) for i in R1}
rows = {}; perB = {}
for name, R in (('R1', R1), ('R2', R2), ('R3', R3), ('R4', R4)):
    per = {it['id']: item_metrics(R[it['id']], RES[it['id']], C, it)[0] for it in pit}; perB[name] = per
    rows[name] = {'version@1_hits': int(sum(per[i]['version@1'] for i in per)), 'Recall@10': float(np.mean([per[i]['Recall@10'] for i in per])),
                  'unit@10': float(np.mean([per[i]['unit@10'] for i in per])), 'MRR': float(np.mean([per[i]['MRR'] for i in per]))}
Bn['rows'] = rows
r43 = {}
for m in ('Recall@10', 'unit@10', 'MRR'):
    ci = bootstrap_ci([perB['R4'][i][m] - perB['R3'][i][m] for i in perB['R3']]); r43[m] = {'diff': ci[0], 'lo': ci[1], 'hi': ci[2]}
Bn['r4_minus_r3'] = r43
un = {}
for arm, key in (('arm0', 'arm0'), ('arm1', 'bm25')):
    per = {it['id']: item_metrics(SAVED[arm][it['id']], RES[it['id']], C, it)[0] for it in pit}
    un[f'{key}_version@1'] = float(np.mean([per[i]['version@1'] for i in per])); un[f'{key}_Recall@10'] = float(np.mean([per[i]['Recall@10'] for i in per]))
Bn['unrestricted'] = un
REG_B = {'arm0_version@1': 0.115, 'bm25_version@1': 0.462, 'arm0_Recall@10': 0.673, 'bm25_Recall@10': 0.712}
repro_b = all(round(un[k], 3) == v for k, v in REG_B.items())
as_of = 'limited by dates' if A_in < 21 else 'effective' if rows['R1']['version@1_hits'] * 100 >= 80 * len(pit) else 'limited by retrieval'
RB = []
RB.append(f'as_of: {as_of} ({rows["R1"]["version@1_hits"]} of {len(pit)} items with version@1 in row R1)')
RB.append(f'asked version in the candidate set: {A_in} of {len(pit)}')
w43 = reading((r43['Recall@10']['diff'], r43['Recall@10']['lo'], r43['Recall@10']['hi']))
RB.append(f'history vectors: {w43}')
RB.append('R9-B registered values reproduced: ' + ('yes' if repro_b else 'no (' + ', '.join(f'{k} {un[k]:.3f}' for k in REG_B) + ')'))
RB.append(f'R9-B counts: n {len(pit)}; asked version in the candidate set {A_in}; candidate sets with more than one version of the gold lineage {multi_v}; asked version superseded {sup}; versions without effective_from {undated} of {len(dm)} (their period starts at the creation date, UTC)' + (('; not in the set by cause: ' + ', '.join(f'{k} {v}' for k, v in sorted(causes.items()))) if causes else ''))
RB.append('| row | version@1 hits | Recall@10 | unit@10 | MRR |'); RB.append('|---|---|---|---|---|')
for k, v in rows.items(): RB.append(f"| {k} | {v['version@1_hits']} of {len(pit)} | {v['Recall@10']:.3f} | {v['unit@10']:.3f} | {v['MRR']:.3f} |")
RB.append('R4 minus R3 (n %d): ' % len(pit) + '; '.join(f"{m} {r43[m]['diff']:+.3f} [{r43[m]['lo']:+.3f}, {r43[m]['hi']:+.3f}] {reading((r43[m]['diff'], r43[m]['lo'], r43[m]['hi']))}" for m in r43))
RB.append('unrestricted single-arm values on the same items: ' + ', '.join(f'{k} {un[k]:.3f}' for k in REG_B))
RB.append('Weight: 26 items, below the floor of 30, machine-read, a type with a high machine error rate; every number is recorded with its interval and this sentence.')

# ---------------- R9-C ----------------
alias = []
for row in csv.DictReader(open(a.alias, encoding='utf-8')):
    forms = [row['doc_key']] + [s.strip() for s in (row.get('short_citations') or '').split(' | ') if s.strip()] + ([row['customary_name']] if row.get('customary_name') else [])
    for f_ in forms:
        if len(f_) >= 4: alias.append((f_.casefold(), row['doc_key']))
alias.sort(key=lambda x: -len(x[0]))
numyear = collections.defaultdict(set)
for f_, k in alias:
    for m in re.finditer(r'(?<![0-9])([0-9]{1,4})/((?:18|19|20)[0-9]{2})(?![0-9])', f_): numyear[(m.group(1), m.group(2))].add(k)
    m = re.search(r':((?:18|19|20)[0-9]{2})-[0-9]{2}-[0-9]{2};([0-9]{1,4})', f_)
    if m: numyear[(m.group(2), m.group(1))].add(k)
key_chunks = collections.defaultdict(list)
for i, c in enumerate(C.chunks):
    if not C.cur[i]: continue
    path = c.get('section_path') or []
    u = next((pat.unit_key(e) for e in reversed(path) if pat.is_unit_heading(e) and pat.unit_key(e)), None)
    if u: key_chunks[(c['source_key'], u)].append(i)
for v in key_chunks.values(): v.sort(key=lambda i: C.chunks[i]['chunk_index'])
def resolve_ref(q):
    qf = q.casefold()
    units = [(m.start(), m.group(1)) for p in pat.ref_units for m in p.finditer(q)]
    docs = []
    taken = []
    for f_, k in alias:
        for m in re.finditer(re.escape(f_), qf):
            if not any(s <= m.start() < e for s, e in taken):
                docs.append((m.start(), k)); taken.append((m.start(), m.end()))
    for p in pat.ref_docs:
        for m in p.finditer(q):
            for k in numyear.get((m.group(1), m.group(2)), ()):
                docs.append((m.start(), k))
    for pos, u in units:
        uk = pat.unit_key('Art. ' + u) if u.lower() != 'unico' else 'unico'
        after = sorted([d for d in docs if d[0] > pos]); before = sorted([d for d in docs if d[0] < pos], reverse=True)
        for d in after[:1] + before[:1]:
            if (d[1], uk) in key_chunks:
                return (d[1], uk)
    return None
nr = [it for it in ans if tag(it, 'type') == 'norm_reference']
resolved, leg_per, arm_per = 0, {}, {}
for it in nr:
    key = resolve_ref(it['question'])
    leg = [i for i in key_chunks.get(key, []) if C.candidate_mask(it)[i]][:100] if key else []
    resolved += bool(key)
    base = SAVED['arm0'][it['id']]
    fused = rrf_lists(leg, base, w=[2.0, 1.0]) if leg else base
    leg_per[it['id']] = item_metrics(fused, RES[it['id']], C, it)[0]; arm_per[it['id']] = PER0[it['id']]
Cn = {'n': len(nr), 'resolved': resolved,
      'arm0': {m: float(np.mean([arm_per[i][m] for i in arm_per])) for m in ('ref_exact@1', 'Recall@10')},
      'leg': {m: float(np.mean([leg_per[i][m] for i in leg_per])) for m in ('ref_exact@1', 'Recall@10')}, 'paired': {}}
for m in ('ref_exact@1', 'Recall@10'):
    ci = bootstrap_ci([leg_per[i][m] - arm_per[i][m] for i in arm_per]); Cn['paired'][m] = {'diff': ci[0], 'lo': ci[1], 'hi': ci[2]}
REG_C = {'ref_exact@1': 0.741, 'Recall@10': 0.889}
repro_c = all(round(Cn['arm0'][k], 3) == v for k, v in REG_C.items())
wd = lambda p: reading((p['diff'], p['lo'], p['hi']))
RC = [f'references resolved: {resolved} of {len(nr)}',
      f"reference leg ref_exact@1: {wd(Cn['paired']['ref_exact@1'])}",
      f"reference leg Recall@10: {wd(Cn['paired']['Recall@10'])}",
      'R9-C registered values reproduced: ' + ('yes' if repro_c else 'no (' + ', '.join(f'{k} {Cn["arm0"][k]:.3f}' for k in REG_C) + ')'),
      f"R9-C values (n {len(nr)}): arm 0 ref_exact@1 {Cn['arm0']['ref_exact@1']:.3f}, Recall@10 {Cn['arm0']['Recall@10']:.3f}; arm 0 with the leg (RRF k 60, leg weight 2.0, arm 0 weight 1.0) ref_exact@1 {Cn['leg']['ref_exact@1']:.3f}, Recall@10 {Cn['leg']['Recall@10']:.3f}; paired " +
      '; '.join(f"{m} {p['diff']:+.3f} [{p['lo']:+.3f}, {p['hi']:+.3f}]" for m, p in Cn['paired'].items()),
      'Weight: 27 items, below the floor of 30, machine-read; every number is recorded with its interval and this sentence.',
      'R9-C: report only; no gain is promised (D-11)']

# ---------------- numbers file ----------------
num = {'schema': 1,
       'a': {'pattern_order': pattern_order, 'later_pieces_l1': later_pieces_l1, 'later_pieces_l2': later_pieces_l2, 'simulation_run': 0,
             'primary': None, 'l2': None, 'citation_need': {'s6_current': round(S6_current, 6), 'dev_gold_multi_unit': round(dev_multi, 6)}},
       'b': Bn, 'c': Cn}
if a.p: num['p'] = {'agree': a.p[0], 'false': a.p[1]}
json.dump(num, open(a.numbers, 'w'), indent=1); open(a.numbers, 'a').write('\n')
G2 = f'G9A-2: {g2} ({ordered_n} of {len(multi)})'
with open(a.out + '/record-lines.md', 'w') as f:
    f.write('\n'.join([G2, 'G9A-3: reported', 'G9A-4: reported', ''] + REC + ['', '### R9-B', ''] + RB + ['', '### R9-C', ''] + RC) + '\n')
log('done', G2, 'later L1', later_pieces_l1, 'L2', later_pieces_l2, 'tokens', tok)
