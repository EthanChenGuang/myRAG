from lib import *
from t02 import GOLD, OPS

LIC8 = LICENCE_OK + ["M11: use: yes (2026-12-01)"]
ROWS = "M1 M2 M4 M10 M11 M13 M14 M15 T1".split()
COPY_L = lambda log=LIC8, rows=ROWS: [l for r in rows for l in log if l.startswith(r + ": use:")][:len(rows)]
COPY_E = lambda log=EGRESS_OK: [l for r in ("E1", "E3", "E4", "E5", "E10") for l in log if l.startswith(r + " evaluation use:")][-5:] + [l for l in log if l.startswith("E10 customer data:")][-1:]
E2 = lambda amount="1.67", cert="certain", rows="e3+e1+e5+e4": est("MEMORY", 2, amount, "model call", rows, 41476, cert, "no site change", "h1")
OL = lambda d="2026-12-08": "MEMORY owner start: %s" % d
OSO = lambda k, d="2026-12-08": "MEMORY step %d owner start: %s" % (k, d)
PROV = "results: provisional (no reviewer)"  # amendment paragraph 20: the default decisions record reads 'M2: pending'
STATUS = ["headroom status: provisional (formal reading: plan 08.1-21)", "provisional headroom recorded"]


def t1(e2=None, lic=None, egr=None, repo="base"):
    return (reg(repo) + [GOLD, "manifest in force: v1 sha256 %s files=2180" % HC, "MEMORY cap approved: $6.00 (2026-12-01)", PROV] + (COPY_L() if lic is None else lic) + (COPY_E() if egr is None else egr)
            + ["licence rows checked: M1, M2, M4, M10, M11, M13, M14, M15, T1", "egress rows checked: E1, E3, E4, E5, E10",
               est("MEMORY", 1, "0.00", "read", "supabase", 42, run="export"), OL(), OSO(1), act("MEMORY", 1), "export: chunks=41000 sha256 " + HA, e2 or E2()])


H1X = lambda m, a, b, r: "H1 %s: recall@50=%s recall@100=%s vs default %s" % (m, a, b, r)
H1ALL = [H1X("M10", "0.941", "0.970", "shown better"), H1X("M2", "0.915", "0.951", "no difference shown"), H1X("M1", "0.909", "0.948", "no difference shown"), H1X("M4", "0.880", "0.930", "shown worse")]


def t2(default="0.912", head="shown", shown=None, models=None, actual="1.62", base=None, day="2026-12-08"):
    b = base or t1()
    if not any(l.startswith("MEMORY owner start:") for l in b):
        b = b + [OL(day)]
    return b + [OSO(2, day), act("MEMORY", 2, actual), "H1 default: recall@50=%s recall@100=0.950" % default] + (H1ALL if models is None else models) + ["headroom: %s (default pool recall at 50 = %s)" % (head, shown or default)] + STATUS


def h1j(default=0.912, labels=("M10", "M2", "M1", "M4")):
    return {"screen": SCRJ, "h1": [{"label": "default", "recall_at_50": default, "recall_at_100": 0.95}] + [{"label": l, "recall_at_50": 0.93, "recall_at_100": 0.96, "mean_diff": 0.02, "interval": [0.004, 0.036]} for l in labels]}


SKIP8 = t1(E2(cert="uncertain")) + ["MEMORY: not run (owner decision)"]
DIFF = lambda m, d="-0.012 [-0.031, +0.007]": "H2 %s: recall@10 difference to hosted %s" % (m, d)
ROUTE = lambda m, r="local": "H2 %s route: %s" % (m, r)
def _mem3(day="2026-12-09"):
    return [est("MEMORY", 3, "0.00", "read", "agency+supabase", 2, run="listing-reads"), OL(day), OSO(3, day), act("MEMORY", 3)]

E3L = _mem3()
# Plan 08.1-23 task 1 (gates amendment paragraph 29 as revised, owner decision D-53): the backbone readings and the embedder screen.
NDS = "no difference shown"
ES = lambda k, run, rows="e1", amount="0.02", items=39900, cert="uncertain": est("MEMORY", k, amount, "model call", rows, items, cert, "no site change", run)
SCRX = lambda m, r10, mrr, d1, pool, tail="": "screen %s: recall_at_10=%s mrr_at_10=%s doc_at_1=%s pool recall@50=%s%s" % (m, r10, mrr, d1, pool, tail)
VS = lambda a, b, c: " vs default recall_at_10 %s mrr_at_10 %s doc_at_1 %s" % (a, b, c)
LAT = lambda m, p95, p50=150: "screen latency %s: p50 %d ms p95 %d ms calls=266 host=%s" % (m, p50, p95, {"default": "E3", "M10": "E1", "M2": "E5"}[m])
NOLAT = lambda why="owner decision", labels=("default", "M10", "M2"): ["screen latency %s: not measured (%s)" % (m, why) for m in labels]
RCALLS = lambda what, tok=20400: "rerank calls %s: p50 180 ms p95 320 ms tokens per question=%d calls=266" % (what, tok)
BB = lambda what, ref: "backbone %s: recall_at_10=0.885 mrr_at_10=0.792 doc_at_1=0.722 vs %s recall_at_10 %s mrr_at_10 %s doc_at_1 %s" % (what, ref, NDS, NDS, NDS)
M10S = SCRX("M10", "0.905", "0.800", "0.760", "0.941", VS("shown better", NDS, "shown better"))
M2S = SCRX("M2", "0.890", "0.795", "0.750", "0.915", VS(NDS, NDS, "shown better"))
NOSCR = lambda why="owner decision": ["embedder screen: not run (%s)" % why]


def screen(day="2026-12-09", m10=M10S, m2=M2S, lat=None, limit="200", challenger="M10", runner="M2", lite=None, k75=None, pool="0.912", s11=None):
    """The lines task 1 of plan 08.1-23 adds: step 11 and the screen lines, step 12 and the latency lines, the challenger and the
    runner-up, steps 13 and 14 with the two backbone readings, the closing line."""
    lat = [ES(12, "screen-latency", "e3+e1+e5", "0.01", 813), OSO(12, day), LAT("default", 260), LAT("M10", 190), LAT("M2", 1500, 550), "screen latency limit: p95 %s ms (chat embed stage)" % limit, act("MEMORY", 12, "0.01")] if lat is None else lat
    lite = [ES(13, "backbone-lite"), OSO(13, day), act("MEMORY", 13, "0.01"), BB("lite", "rerank-3"), RCALLS("lite")] if lite is None else lite
    k75 = [ES(14, "backbone-k75", items=59850), OSO(14, day), act("MEMORY", 14, "0.01"), BB("K75", "K50"), RCALLS("K75", 30600)] if k75 is None else k75
    s11 = [ES(11, "screen-rerank"), OL(day), OSO(11, day), act("MEMORY", 11, "0.01")] if s11 is None else s11
    return (s11 + [SCRX("default", "0.880", "0.790", "0.720", pool), m10, m2, RCALLS("K50")] + lat + ["screen challenger: " + challenger, "screen runner-up: " + runner] + lite + k75 + ["embedder screen recorded"])


SCR = screen()
SCRJ = [{"label": "default", "recall_at_10": 0.88, "mrr_at_10": 0.79, "doc_at_1": 0.72}, {"label": "M10", "recall_at_10": 0.905, "mrr_at_10": 0.8, "doc_at_1": 0.76}, {"label": "M2", "recall_at_10": 0.89, "mrr_at_10": 0.795, "doc_at_1": 0.75}]
E4L = lambda n=3, day="2026-12-09": [est("MEMORY", 4, "0.00", "download", "e8", n, run="h2-weights"), OSO(4, day), act("MEMORY", 4)]
E5E = lambda rows="e1+e5", cert="uncertain", amount="0.40": est("MEMORY", 5, amount, "model call", rows, 16650, cert, "no site change", "h2-hosted")
E6R = lambda cert="uncertain", amount="1.50": est("MEMORY", 6, amount, "model call", "e10", 6800, cert, "no site change", "h2-rented")
INPUTS = lambda chunks=1900, docs=0: "H2 rented host inputs: chunks=%d questions=340 customer documents=%d" % (chunks, docs)
E6L = [est("MEMORY", 7, "0.25", "model call", "e3", 41000, "certain", "no site change", "h3"), OSO(7), act("MEMORY", 7, "0.24")]
E7L = [est("MEMORY", 8, "0.00", "read", "usage", 1, run="usage-read"), OSO(8), act("MEMORY", 8)]
SIM = ["header simulation: no difference shown", "dictionary simulation: shown better", "dictionary simulation, no-answer items with a top-10 expansion-only hit: 4 of 67"]
# plan 08.1-23 task 2: the usage read (step 8), the one spend line of the label and the closing line
END = lambda spend="1.90": E7L + ["MEMORY spend: $" + spend, "in-memory record closed"]


# amendment paragraph 20: the formal headroom reading of plan 08.1-21 (steps 9 and 10 of the label) and its confirmation line
F9 = lambda h=HA, n=41000, day="2026-12-09": [est("MEMORY", 9, "0.00", "read", "supabase", 42, run="export-formal"), OL(day), OSO(9, day), "formal export: chunks=%d sha256 %s" % (n, h), act("MEMORY", 9)]
CONF = lambda what: "headroom confirmation: " + what
SAME = F9() + [CONF("confirmed (same export)")]
E10E = lambda amount="0.06", cert="certain", rows="e3+e1+e5+e4", items=500: est("MEMORY", 10, amount, "model call", rows, items, cert, "no site change", "h1-formal")
FX = lambda m, a, b, r: "formal " + H1X(m, a, b, r)
FALL = [FX("M10", "0.951", "0.975", "shown better"), FX("M2", "0.925", "0.955", "no difference shown"), FX("M1", "0.921", "0.950", "no difference shown"), FX("M4", "0.890", "0.935", "shown worse")]


def formal(default="0.930", head="shown", shown=None, models=None, conf="confirmed", actual="0.05", step10=None, day="2026-12-09"):
    """The lines plan 08.1-21 task 1 adds after an export with another hash: step 9, step 10, the formal H1 lines, the formal headroom line, the confirmation."""
    return (F9(HB, 41500, day) + ([E10E(), OSO(10, day), act("MEMORY", 10, actual)] if step10 is None else step10) + ["formal H1 default: recall@50=%s recall@100=0.960" % default] + (FALL if models is None else models)
            + ["formal headroom: %s (default pool recall at 50 = %s)" % (head, shown or default), CONF(conf + " (re-measured)")])


def h1fj(default=0.93, labels=("M10", "M2", "M1", "M4"), base=None):
    return {**(h1j() if base is None else base), "h1_formal": [{"label": "default", "recall_at_50": default, "recall_at_100": 0.96}] + [{"label": l, "recall_at_50": 0.94, "recall_at_100": 0.97} for l in labels]}


def t3(lists="reused", weights="M13, M14, M15", calls="none", step4=None, step5=None, h2=None, close="yes", met=True, spend="1.90", base=None, rented="none", step6=None, conf=None, scr=None, tail=True):
    """The in-memory record. tail=False: as plan 08.1-21 leaves it (the formal reading, H2 to H4, `in-memory checks recorded`).
    tail=True: with the lines of plan 08.1-23 below (the screen or its not-run line, the usage read, the spend line, the closing line)."""
    h2 = h2 if h2 is not None else [ROUTE("M13"), DIFF("M13"), ROUTE("M14"), DIFF("M14", "-0.040 [-0.066, -0.014]"), ROUTE("M15"), DIFF("M15", "-0.055 [-0.081, -0.029]")]
    p21 = ((base or t2()) + (SAME if conf is None else conf) + E3L + ["H2 hosted lists: " + lists, "H2 local weights: " + weights, "H2 hosted calls: " + calls, "H2 rented host: " + rented] + (E4L() if step4 is None else step4) + (step5 or []) + (step6 or []) + E6L + h2
           + ["open reranker close to hosted: " + close] + (["phase 9 request 9: met in H2"] if met else []) + SIM + ["in-memory checks recorded"])
    return p21 + ((SCR if scr is None else scr) + END(spend) if tail else [])


NOT = lambda m, why="egress decision": "H2 %s: not run (%s)" % (m, why)
# M13 local, M14 on the host the owner rents (row E10, D-36), M15 served by no route
RENT = dict(weights="M13", step4=E4L(1), rented="M14", step6=[E6R(), OL("2026-12-09"), OSO(6, "2026-12-09"), INPUTS(), act("MEMORY", 6, "1.20")],
            h2=[ROUTE("M13"), DIFF("M13"), ROUTE("M14", "rented E10"), DIFF("M14", "-0.040 [-0.066, -0.014]"), "H2 M15: not run (egress decision)"], spend="3.20")
NONE3 = [NOT(m) for m in ("M13", "M14", "M15")]
# M13 local, M14 on a hosted party (row E5), M15 served by neither route; the hosted reranker's lists are computed again (row M11 on row E1)
MIXED = dict(lists="recomputed", weights="M13", calls="reference lists and models", step4=E4L(1), step5=[E5E(), OL("2026-12-09"), OSO(5, "2026-12-09"), act("MEMORY", 5, "0.38")],
             h2=[ROUTE("M13"), DIFF("M13"), ROUTE("M14", "hosted E5"), DIFF("M14", "-0.040 [-0.066, -0.014]"), NOT("M15")], spend="2.30")


def run():
    f = lambda r, j=None: {"08-in-memory.md": r, **({"08-in-memory.json": j} if j is not None else {}), **OPS("08")}
    k = dict(licence=LIC8)

    c = command("08", 1)
    scenario("08.1-t", "PASS", "ok one", "the export and the estimate of the H1 run, licence and egress copies", c, files=f(t1()), **k)
    no_e5 = [l for l in EGRESS_OK if not l.startswith("E5 evaluation")]
    scenario("08.1-t2", "PASS", "ok one", "the egress log holds no E5 line, so the record holds none", c, files=f(t1(E2(rows="e3+e1+e4"), egr=COPY_E(no_e5))), egress=no_e5, **k)
    scenario("08.1-R11", "FAIL", "MEMORY step 1: no estimate line", "R0-11: the export with no step lines", c, files=f(drop(t1(), "MEMORY step 1")), **k)
    early = drop(t1(), "MEMORY step 2")
    at = early.index("export: chunks=41000 sha256 " + HA)
    scenario("08.1-ord", "FAIL", "order: a line of", "the H1 estimate written before the export whose token count it rests on", c, files=f(early[:at] + [E2()] + early[at:]), **k)
    scenario("08.1-kind", "FAIL", "one: found 0 line(s): MEMORY step 2 estimate", "the H1 estimate names no egress row", c, files=f(t1(E2(rows="hosts"))), **k)
    scenario("08.1-lic", "FAIL", "M10: the record's 'use:' line is not the last one", "a licence copy that is not the register's last line", c, files=f(t1()), licence=LIC8 + ["M10: use: no (2026-12-05)"])
    scenario("08.1-lic2", "FAIL", "marks the row 'not used:'", "G01-1: a 'use: yes' line for a row the register marks 'not used:'", c, files=f(t1(lic=COPY_L() + ["M6: use: yes (2026-12-01)"])), **k)
    scenario("08.1-eg", "FAIL", "not the last one of the egress register", "an E5 copy that reads allowed while the register's last line reads refused", c, files=f(t1()), egress=EGRESS_OK + ["E5 evaluation use: refused (2026-12-06)"], **k)
    scenario("08.1-eg2", "FAIL", "not the last one of the egress register", "an E4 copy left out although the register holds a line", c, files=f(t1(egr=[l for l in COPY_E() if not l.startswith("E4")])), **k)
    scenario("08.1-step11", "FAIL", "a step numbered above 10", "a step line numbered 11 (the label has ten steps since amendment paragraph 20)", c, files=f(t1() + [est("MEMORY", 11, "0.00", "read", "usage", 1, run="x")]), **k)
    scenario("08.1-prov", "FAIL", "so the record holds the line 'results: provisional (no reviewer)'", "no reviewer yet, and the record does not say that its results are provisional", c, files=f(drop(t1(), "results:")), **k)
    decided = DEFAULT_FILES["01-decisions.md"] + ["M2: (a) a pharmacist who reads Italian (2026-12-05)"]
    scenario("08.1-prov2", "PASS", "ok one", "a reviewer is named: a record begun afterwards needs no such line", c, files={**f(drop(t1(), "results:")), "01-decisions.md": decided}, **k)
    scenario("08.1-prov3", "FAIL", "at most one line 'results:'", "the line in another wording", c, files=f(swap(t1(), PROV, "results: provisional")), **k)
    no_e10 = [l for l in EGRESS_OK if not l.startswith("E10 ")]
    scenario("08.1-t3", "PASS", "ok one", "the egress log holds no E10 line (the owner took D-36 back), so the record holds none", c, files=f(t1(egr=COPY_E(no_e10))), egress=no_e10, **k)
    scenario("08.1-eg3", "FAIL", "the record's 'E10 evaluation use:' line is not the last one", "an E10 copy the register does not hold", c, files=f(t1()), egress=no_e10, **k)
    caps = swap(DEFAULT_FILES["01-decisions.md"], "MEMORY cap approved: $6.00", "MEMORY cap approved: $4.00")
    scenario("08.1-R05", "FAIL", "not a copy of the decisions record's cap line", "R0-5: the MEMORY cap of the record is not the decisions record's", c, files={**f(t1()), "01-decisions.md": caps}, **k)
    scenario("08.1-ops", "FAIL", "found 0 line(s): target ref8", "no target line in the operations log", c, files={**f(t1()), "operations-08.1-08.md": ["header"]}, **k)
    scenario("08.1-A4", "FAIL", "a product path differs", "A4: a committed product change", c, repo="prod", files=f(t1(repo="prod")), **k)

    c = command("08", 2)
    scenario("08.2-t", "PASS", "ok calc", "H1 started by the owner (D-39); headroom shown by a catalog model", c, files=f(t2(), h1j()), **k)
    scenario("08.2-t2", "PASS", "ok calc", "headroom not shown: the default pool reads 0.981", c, files=f(t2("0.981", "not shown"), h1j(0.981)), **k)
    owner = t2(base=t1(E2("3.40", "uncertain")), actual="2.95")
    scenario("08.2-t3", "PASS", "ok calc", "H1 started by the owner: the estimate reads uncertain", c, files=f(owner, h1j()), **k)
    no_e4 = [l for l in EGRESS_OK if not l.startswith("E4 evaluation")] + ["E4 evaluation use: refused (2026-12-02)"]
    m4out = t2(base=t1(E2(rows="e3+e1+e5"), egr=COPY_E(no_e4)), head="not shown", models=[H1X("M10", "0.915", "0.951", "no difference shown")] + H1ALL[1:3] + ["H1 M4: not run (egress decision)"])
    scenario("08.2-t4", "PASS", "ok calc", "M4 not run (egress decision): row E4 reads refused; no catalog model better, headroom not shown", c, files=f(m4out, h1j(labels=("M10", "M2", "M1"))), egress=no_e4, **k)
    scenario("08.2-skip", "PASS", "ok skipped", "the owner did not start the H1 run: the lines of task 1 and the not-run line", c, files=f(SKIP8), **k)
    scenario("08.2-E6a", "FAIL", "does not hold: hx == d50", "E6: headroom shown with 0.990 on the line while the H1 default reads 0.950", c, files=f(t2("0.950", shown="0.990"), h1j(0.95)), **k)
    scenario("08.2-E6b", "FAIL", "does not hold: (shown == 1) == (d50 < 0.97 and better >= 1)", "E6: 'not shown' while both G08-2 conditions hold", c, files=f(t2(head="not shown"), h1j()), **k)
    scenario("08.2-G082a", "FAIL", "does not hold: (shown == 1) == (d50 < 0.97 and better >= 1)", "G08-2: headroom shown with a default pool at 0.981", c, files=f(t2("0.981"), h1j(0.981)), **k)
    only_m4 = [H1X("M10", "0.915", "0.951", "no difference shown")] + H1ALL[1:3] + [H1X("M4", "0.950", "0.970", "shown better")]
    scenario("08.2-G082b", "FAIL", "does not hold: (shown == 1) == (d50 < 0.97 and better >= 1)", "G08-2: headroom shown, only a model outside the catalog reads shown better", c, files=f(t2(models=only_m4), h1j()), **k)
    scenario("08.2-json", "FAIL", "does not hold: j50 == d50", "the number file's default recall at 50 is not the record's", c, files=f(t2(), h1j(0.95)), **k)
    scenario("08.2-B8a", "FAIL", "H1 default", "B8: a reading that is only a point", c, files=f(swap(t2(), "recall@50=0.912 recall@100=0.950", "recall@50=. recall@100=."), h1j()), **k)
    scenario("08.2-B8b", "FAIL", "not an array", "B8: h1 is a string", c, files=f(t2(), {"h1": "0.912"}), **k)
    scenario("08.2-B8c", "FAIL", "has no number", "B8: a reading in the number file that is a word", c, files=f(t2(), {"h1": [{"label": "default", "recall_at_50": "high", "recall_at_100": 0.95}]}), **k)
    scenario("08.2-R11", "FAIL", "an actual line without the step's own line", "D-39: H1 run with no MEMORY step 2 owner start", c, files=f(drop(t2(base=t1(E2(cert="uncertain"))), "MEMORY step 2 owner start"), h1j()), **k)
    scenario("08.2-R11b", "FAIL", "an actual line without the step's own line", "D-39: H1 run estimated at $3.20 with no step 2 owner start", c, files=f(drop(t2(base=t1(E2("3.20"))), "MEMORY step 2 owner start"), h1j()), **k)
    late = drop(t2(base=t1(E2(cert="uncertain"))), "MEMORY step 2 owner start")
    at = next(i for i, line in enumerate(late) if line.startswith("H1 default:"))
    scenario("08.2-R11c", "FAIL", "the step's own owner start line lies below its estimate line and above its actual line", "R0-11: the step 2 owner start written below the H1 lines", c, files=f(late[:at] + late[at:] + [OSO(2)]), **k)
    scenario("08.2-over", "PASS", "ok calc", "H1 over $3 on a step the owner started: the script asks the report line of an automatic step only (carry T08-5: the plan still asks the session to write it)", c, files=f(t2(actual="3.40"), h1j()), **k)
    scenario("08.2-noact", "FAIL", "MEMORY step 2: no actual line", "H1 lines with no actual line of the run", c, files=f(drop(t2(), "MEMORY step 2 actual"), h1j()), **k)
    no_m10 = [l for l in LIC8 if not l.startswith("M10:")]
    scenario("08.2-lic", "FAIL", "needs a line in 08-in-memory.md: M10: use: yes", "M10 has numbers, the licence log holds no M10 line", c, files=f(t2(base=t1(lic=COPY_L(no_m10))), h1j()), licence=no_m10)
    scenario("08.2-eg", "FAIL", "needs a line in 08-in-memory.md: E5 evaluation use: allowed", "R0-4: M2 has numbers, the egress log holds no E5 line", c, files=f(t2(base=t1(egr=COPY_E(no_e5))), h1j()), egress=no_e5, **k)
    scenario("08.2-eg2", "FAIL", "needs a line in 08-in-memory.md: E4 evaluation use: allowed", "R0-4: M4 has numbers although row E4 reads refused", c, files=f(t2(base=t1(egr=COPY_E(no_e4))), h1j()), egress=no_e4, **k)
    scenario("08.2-each", "FAIL", "M1 in H1 %L", "a model with neither its numbers nor a not-run line", c, files=f(drop(t2(), "H1 M1:"), h1j()), **k)
    scenario("08.2-why", "FAIL", "M4 in H1 %L", "a not-run line with a reason outside the closed list", c, files=f(swap(t2(), H1ALL[3], "H1 M4: not run (too slow)"), h1j()), **k)
    scenario("08.2-A3a", "FAIL", "absent: found 1 line", "class A3: the readings next to 'MEMORY: not run (owner decision)'", c, files=f(t2() + ["MEMORY: not run (owner decision)"], h1j()), **k)
    scenario("08.2-A3b", "FAIL", "a line of the full branch is present: MEMORY step ([3-9]|10)", "class A3: not run, with the estimate line of a later step", c, files=f(SKIP8 + E3L[:1]), **k)
    scenario("08.2-A3c", "FAIL", "a line of the full branch is present: MEMORY spend", "class A3: not run, with a spend line", c, files=f(SKIP8 + ["MEMORY spend: $0.00"]), **k)
    scenario("08.2-A3d", "FAIL", "a line of the full branch is present: H1 ", "class A3: not run, with an H1 line", c, files=f(SKIP8 + ["H1 default: recall@50=0.912 recall@100=0.950"]), **k)
    scenario("08.2-A3e", "FAIL", "a line of the full branch is present: MEMORY step 2 owner start", "class A3: not run, with a step 2 owner start line", c, files=f(SKIP8 + ["MEMORY step 2 owner start: 2026-12-08"]), **k)
    scenario("08.2-A3f", "FAIL", "a line of the full branch is present: headroom", "class A3: not run, with an indented headroom line", c, files=f(SKIP8 + ["  headroom:shown (default pool recall at 50 = 0.912)"]), **k)
    scenario("08.2-st", "FAIL", "found 0 line(s): headroom status", "the reading without its status line: nothing says it is provisional", c, files=f(drop(t2(), "headroom status:"), h1j()), **k)
    scenario("08.2-st2", "FAIL", "found 0 line(s): headroom status", "the status line calls the reading confirmed", c, files=f(swap(t2(), STATUS[0], "headroom status: confirmed"), h1j()), **k)
    scenario("08.2-close", "FAIL", "found 0 line(s): provisional headroom recorded", "no closing line of the plan", c, files=f(drop(t2(), "provisional headroom recorded"), h1j()), **k)
    scenario("08.2-A3g", "FAIL", "a line of the full branch is present: headroom status", "class A3: not run, with the status line", c, files=f(SKIP8 + STATUS[:1]), **k)
    scenario("08.2-A3h", "FAIL", "a line of the full branch is present: headroom confirmation", "class A3: not run, with a confirmation line of plan 08.1-21", c, files=f(SKIP8 + ["headroom confirmation: confirmed (same export)"]), **k)
    scenario("08.2-A4", "FAIL", "a product path differs", "A4: a committed product change", c, repo="prod", files=f(t2(base=t1(repo="prod")), h1j()), **k)


def run8():
    """Plan check, iteration 5 (stage 8b), for the two tasks plan 08.1-08 keeps since amendment paragraph 20: C5-2 on
    the finished record of the plan (the provisional headroom reading), and the sentence on titles. The scenarios of
    the task that moved to plan 08.1-21 are in t21.py."""
    cmds = [(str(n), command("08", n)) for n in (1, 2)]
    f = lambda r, j=None, ops=None: {"08-in-memory.md": r, "08-in-memory.json": h1j() if j is None else j, **(OPS("08") if ops is None else ops)}
    k = dict(licence=LIC8)
    title = ["# In-memory checks before the full runs (plans 08.1-08 and 08.1-21)", ""]
    owner = t2(base=t1(E2("3.40", "uncertain")), actual="2.95")
    finished("08", cmds, [("shown", "the provisional headroom reading, shown", dict(files=f(t2()), **k)),
                          ("doc", "with a title and the operations log with one line per call", dict(files=f(title + t2(), ops=ops_log("08")), **k)),
                          ("notshown", "the provisional reading, not shown", dict(files=f(t2("0.981", "not shown"), h1j(0.981)), **k)),
                          ("owner", "the H1 run with an uncertain estimate", dict(files=f(owner), **k)),
                          ("skip", "the owner did not start the H1 run", dict(files={"08-in-memory.md": title + SKIP8, **ops_log("08")}, **k))])
    fin = t2()
    t99 = ["headroom: not shown (default pool recall at 50 = 0.912)", "- headroom: not shown (default pool recall at 50 = 0.912)", "Headroom: not shown", "H1 M10: not run (cap)", "- H1 M10: not run (cap)",
           "headroom status: confirmed", "- results: final"]
    for i, x in enumerate(t99):
        scenario("K08.2-%d" % i, "FAIL", KEYED + ("at most one line 'results:'",), "C5-1: the truthful record of task 2 next to %r" % x, cmds[1][1], files=f(fin + [x]), **k)
    one = [("sum", fin, "licence rows checked: none"), ("egr", fin, "- egress rows checked: E1"), ("man", fin, "manifest in force: v1 sha256 %s files=2000" % HB), ("exp", fin, "export: chunks=1 sha256 " + HB),
           ("est", fin, "| MEMORY step 2 estimate | $0.01 |")]
    two = [("h1", fin, "H1 M10: not run (cap)"), ("h1b", fin, "- H1 M10: not run (cap)"), ("def", fin, "H1 default: recall@50=0.990 recall@100=0.990"), ("row", fin, "| H1 M2 | not run (cap) |")]
    later("08", "1", cmds[0][1], one, f, **k)
    later("08", "2", cmds[1][1], two, f, **k)
    scenario("H08.2-label", "FAIL", "with another value than the line the check reads", "a title that begins with the label, on a record that did not run: '# MEMORY: in-memory checks'", cmds[1][1],
             files={"08-in-memory.md": ["# MEMORY: in-memory checks", ""] + SKIP8, **OPS("08")}, **k)
    scenario("H08.2-head", "FAIL", FORM, "a sentence that begins with a key: 'Headroom: the reading of H1'", cmds[1][1], files=f(["Headroom: the reading of H1"] + fin), **k)


if __name__ == "__main__":
    run()
    run8()
    sys.exit(finish())
