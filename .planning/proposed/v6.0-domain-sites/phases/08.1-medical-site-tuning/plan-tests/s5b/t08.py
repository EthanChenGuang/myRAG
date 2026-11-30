from lib import *
from t02 import GOLD, OPS

LIC8 = LICENCE_OK + ["M11: use: yes (2026-12-01)"]
ROWS = "M1 M2 M4 M10 M11 M13 M14 M15 T1".split()
COPY_L = lambda log=LIC8, rows=ROWS: [l for r in rows for l in log if l.startswith(r + ": use:")][:len(rows)]
COPY_E = lambda log=EGRESS_OK: [l for r in ("E1", "E3", "E4", "E5", "E10") for l in log if l.startswith(r + " evaluation use:")][-5:] + [l for l in log if l.startswith("E10 customer data:")][-1:]
E2 = lambda amount="1.67", cert="certain", rows="e3+e1+e5+e4": est("MEMORY", 2, amount, "model call", rows, 41476, cert, "no site change", "h1")
OL = lambda d="2026-12-08": "MEMORY owner start: %s" % d
OSO = lambda k, d="2026-12-08": "MEMORY step %d owner start: %s" % (k, d)


def t1(e2=None, lic=None, egr=None, repo="base"):
    return (reg(repo) + [GOLD, "manifest in force: v2 sha256 %s files=2180" % HC, "MEMORY cap approved: $6.00 (2026-12-01)"] + (COPY_L() if lic is None else lic) + (COPY_E() if egr is None else egr)
            + ["licence rows checked: M1, M2, M4, M10, M11, M13, M14, M15, T1", "egress rows checked: E1, E3, E4, E5, E10",
               est("MEMORY", 1, "0.00", "read", "supabase", 42, run="export"), OL(), OSO(1), act("MEMORY", 1), "export: chunks=41000 sha256 " + HA, e2 or E2()])


H1X = lambda m, a, b, r: "H1 %s: recall@50=%s recall@100=%s vs default %s" % (m, a, b, r)
H1ALL = [H1X("M10", "0.941", "0.970", "shown better"), H1X("M2", "0.915", "0.951", "no difference shown"), H1X("M1", "0.909", "0.948", "no difference shown"), H1X("M4", "0.880", "0.930", "shown worse")]


def t2(default="0.912", head="shown", shown=None, models=None, actual="1.62", base=None, day="2026-12-08"):
    b = base or t1()
    if not any(l.startswith("MEMORY owner start:") for l in b):
        b = b + [OL(day)]
    return b + [OSO(2, day), act("MEMORY", 2, actual), "H1 default: recall@50=%s recall@100=0.950" % default] + (H1ALL if models is None else models) + ["headroom: %s (default pool recall at 50 = %s)" % (head, shown or default)]


def h1j(default=0.912, labels=("M10", "M2", "M1", "M4")):
    return {"h1": [{"label": "default", "recall_at_50": default, "recall_at_100": 0.95}] + [{"label": l, "recall_at_50": 0.93, "recall_at_100": 0.96, "mean_diff": 0.02, "interval": [0.004, 0.036]} for l in labels]}


SKIP8 = t1(E2(cert="uncertain")) + ["MEMORY: not run (owner decision)"]
DIFF = lambda m, d="-0.012 [-0.031, +0.007]": "H2 %s: recall@10 difference to hosted %s" % (m, d)
ROUTE = lambda m, r="local": "H2 %s route: %s" % (m, r)
def _mem3(day="2026-12-09"):
    return [est("MEMORY", 3, "0.00", "read", "agency+supabase", 2, run="listing-reads"), OL(day), OSO(3, day), act("MEMORY", 3)]

E3L = _mem3()
E4L = lambda n=3, day="2026-12-09": [est("MEMORY", 4, "0.00", "download", "e8", n, run="h2-weights"), OSO(4, day), act("MEMORY", 4)]
E5E = lambda rows="e1+e5", cert="uncertain", amount="0.40": est("MEMORY", 5, amount, "model call", rows, 16650, cert, "no site change", "h2-hosted")
E6R = lambda cert="uncertain", amount="1.50": est("MEMORY", 6, amount, "model call", "e10", 6800, cert, "no site change", "h2-rented")
INPUTS = lambda chunks=1900, docs=0: "H2 rented host inputs: chunks=%d questions=340 customer documents=%d" % (chunks, docs)
E6L = [est("MEMORY", 7, "0.25", "model call", "e3", 41000, "certain", "no site change", "h3"), OSO(7), act("MEMORY", 7, "0.24")]
E7L = [est("MEMORY", 8, "0.00", "read", "usage", 1, run="usage-read"), OSO(8), act("MEMORY", 8)]
SIM = ["header simulation: no difference shown", "dictionary simulation: shown better", "dictionary simulation, no-answer items with a top-10 expansion-only hit: 4 of 67"]
END = lambda spend="1.90": E7L + ["MEMORY spend: $" + spend, "in-memory checks recorded"]


def t3(lists="reused", weights="M13, M14, M15", calls="none", step4=None, step5=None, h2=None, close="yes", met=True, spend="1.90", base=None, rented="none", step6=None):
    h2 = h2 if h2 is not None else [ROUTE("M13"), DIFF("M13"), ROUTE("M14"), DIFF("M14", "-0.040 [-0.066, -0.014]"), ROUTE("M15"), DIFF("M15", "-0.055 [-0.081, -0.029]")]
    return ((base or t2()) + E3L + ["H2 hosted lists: " + lists, "H2 local weights: " + weights, "H2 hosted calls: " + calls, "H2 rented host: " + rented] + (E4L() if step4 is None else step4) + (step5 or []) + (step6 or []) + E6L + h2
            + ["open reranker close to hosted: " + close] + (["phase 9 request 9: met in H2"] if met else []) + SIM + END(spend))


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
    scenario("08.1-step9", "FAIL", "a step numbered above 8", "a step line numbered 9", c, files=f(t1() + [est("MEMORY", 9, "0.00", "read", "usage", 1, run="x")]), **k)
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
    scenario("08.2-R11c", "FAIL", "lies above the step's own owner start line", "R0-11: the step 2 owner start written below the H1 lines", c, files=f(late[:at] + late[at:] + [OSO(2)]), **k)
    scenario("08.2-over", "FAIL", "an actual of $3.00 or more without its line", "H1 over $3 with step 2 owner start but no over-the-limit line", c, files=f(t2(actual="3.40"), h1j()), **k)
    scenario("08.2-noact", "FAIL", "MEMORY step 2: no actual line", "H1 lines with no actual line of the run", c, files=f(drop(t2(), "MEMORY step 2 actual"), h1j()), **k)
    no_m10 = [l for l in LIC8 if not l.startswith("M10:")]
    scenario("08.2-lic", "FAIL", "needs a line in 08-in-memory.md: M10: use: yes", "M10 has numbers, the licence log holds no M10 line", c, files=f(t2(base=t1(lic=COPY_L(no_m10))), h1j()), licence=no_m10)
    scenario("08.2-eg", "FAIL", "needs a line in 08-in-memory.md: E5 evaluation use: allowed", "R0-4: M2 has numbers, the egress log holds no E5 line", c, files=f(t2(base=t1(egr=COPY_E(no_e5))), h1j()), egress=no_e5, **k)
    scenario("08.2-eg2", "FAIL", "needs a line in 08-in-memory.md: E4 evaluation use: allowed", "R0-4: M4 has numbers although row E4 reads refused", c, files=f(t2(base=t1(egr=COPY_E(no_e4))), h1j()), egress=no_e4, **k)
    scenario("08.2-each", "FAIL", "M1 in H1 %L", "a model with neither its numbers nor a not-run line", c, files=f(drop(t2(), "H1 M1:"), h1j()), **k)
    scenario("08.2-why", "FAIL", "M4 in H1 %L", "a not-run line with a reason outside the closed list", c, files=f(swap(t2(), H1ALL[3], "H1 M4: not run (too slow)"), h1j()), **k)
    scenario("08.2-A3a", "FAIL", "absent: found 1 line", "class A3: the readings next to 'MEMORY: not run (owner decision)'", c, files=f(t2() + ["MEMORY: not run (owner decision)"], h1j()), **k)
    scenario("08.2-A3b", "FAIL", "a line of the full branch is present: MEMORY step [3-8]", "class A3: not run, with the estimate line of a later step", c, files=f(SKIP8 + E3L[:1]), **k)
    scenario("08.2-A3c", "FAIL", "a line of the full branch is present: MEMORY spend", "class A3: not run, with a spend line", c, files=f(SKIP8 + ["MEMORY spend: $0.00"]), **k)
    scenario("08.2-A3d", "FAIL", "a line of the full branch is present: H1 ", "class A3: not run, with an H1 line", c, files=f(SKIP8 + ["H1 default: recall@50=0.912 recall@100=0.950"]), **k)
    scenario("08.2-A3e", "FAIL", "a line of the full branch is present: MEMORY step 2 owner start", "class A3: not run, with a step 2 owner start line", c, files=f(SKIP8 + ["MEMORY step 2 owner start: 2026-12-08"]), **k)
    scenario("08.2-A3f", "FAIL", "a line of the full branch is present: headroom", "class A3: not run, with an indented headroom line", c, files=f(SKIP8 + ["  headroom:shown (default pool recall at 50 = 0.912)"]), **k)
    scenario("08.2-A4", "FAIL", "a product path differs", "A4: a committed product change", c, repo="prod", files=f(t2(base=t1(repo="prod")), h1j()), **k)

    c = command("08", 3)
    # the command of task 3 ends with the calls of tasks 1 and 2 (plan check iteration 5, C5-2), so the finished record is
    # checked with the number file of task 2 beside it
    f3 = lambda r, j=None: f(r, h1j() if j is None else j)
    scenario("08.3-t", "PASS", "ok calc", "three open rerankers run locally on downloaded weights against reused lists; one within 0.02", c, files=f3(t3()), **k)
    scenario("08.3-t2", "PASS", "ok calc", "M13 local, M14 on a hosted party with an allowed row, M15 served by neither route; lists computed again; the owner started the hosted call", c, files=f3(t3(**MIXED)), **k)
    no_e1 = [l for l in EGRESS_OK if not l.startswith("E1 evaluation")]
    nolists = t3(lists="not available", weights="none", step4=[], h2=NONE3, close="no", met=False, spend="1.90", base=t2(base=t1(E2(rows="e3+e5+e4"), egr=COPY_E(no_e1)), head="not shown", models=["H1 M10: not run (egress decision)"] + H1ALL[1:]))
    scenario("08.3-t3", "PASS", "ok calc", "no hosted lists (row E1 holds no decision): no model read, the line reads 'no', no Phase 9 line", c, files=f3(nolists, h1j(labels=("M2", "M1", "M4"))), egress=no_e1, **k)
    refused = t3(lists="not available", weights="M13", step4=E4L(1), step5=[E5E("e1")], h2=[NOT(m, "owner decision") for m in ("M13", "M14", "M15")], close="no", met=False)
    scenario("08.3-t4", "PASS", "ok calc", "the owner did not start the hosted call for the lists: weights downloaded, no model read", c, files=f3(refused), **k)
    two = t3(weights="M13, M15", step4=E4L(2), h2=[ROUTE("M13"), DIFF("M13", "-0.030 [-0.052, -0.008]"), NOT("M14", "owner decision"), ROUTE("M15"), DIFF("M15", "-0.055 [-0.081, -0.029]")], close="no")
    scenario("08.3-t5", "PASS", "ok calc", "two models ran locally, both more than 0.02 below: 'no', and the Phase 9 line stands", c, files=f3(two), **k)
    scenario("08.3-skip", "PASS", "ok skipped", "MEMORY not run (owner decision)", c, files=f3(SKIP8), **k)
    low = [ROUTE("M13"), DIFF("M13", "-0.030 [-0.052, -0.008]"), ROUTE("M14"), DIFF("M14", "-0.040 [-0.066, -0.014]"), ROUTE("M15"), DIFF("M15", "-0.055 [-0.081, -0.029]")]
    scenario("08.3-E7a", "FAIL", "does not hold: (yes == 1) == (a >= -0.02 or b >= -0.02 or c >= -0.02)", "E7: 'yes' although every difference is below -0.02", c, files=f3(t3(h2=low)), **k)
    scenario("08.3-E7b", "FAIL", "does not hold: (met == 1) == (ran >= 1)", "E7: all three not run, and 'phase 9 request 9: met in H2'", c, files=f3(t3(lists="not available", weights="none", step4=[], h2=NONE3, close="no", met=True)), **k)
    scenario("08.3-E7c", "FAIL", "does not hold: (yes == 1) == (a >= -0.02 or b >= -0.02 or c >= -0.02)", "E7: 'no' although one model is within 0.02", c, files=f3(t3(close="no")), **k)
    scenario("08.3-E7d", "FAIL", "does not hold: (met == 1) == (ran >= 1)", "E7: models ran, the Phase 9 line is missing", c, files=f3(t3(met=False)), **k)
    scenario("08.3-E7e", "FAIL", "does not hold: (yes == 1) == (a >= -0.02 or b >= -0.02 or c >= -0.02)", "E7: 'yes' with all three not run", c, files=f3(t3(lists="not available", weights="none", step4=[], h2=NONE3, close="yes", met=False)), **k)
    scenario("08.3-P5a", "FAIL", "needs a line in 08-in-memory.md: H2 M13 route", "P5: a route line that names a rented host without its egress row", c, files=f3(swap(t3(), ROUTE("M13"), ROUTE("M13", "rented host"))), **k)
    # D-36: the rented host (row E10)
    scenario("08.3-R1", "PASS", "ok calc", "M13 local, M14 on the host the owner rented: owner start, the two E10 copies, inputs without customer documents", c, files=f3(t3(**RENT)), **k)
    scenario("08.3-R2", "FAIL", "found 0 line(s): H2 rented host inputs", "D-36: the inputs line names two customer documents on the rented host", c, files=f3(swap(t3(**RENT), INPUTS(), INPUTS(docs=2))), **k)
    scenario("08.3-R3", "FAIL", "an actual line without the step's own line", "D-39: a rental with no MEMORY step 6 owner start", c, files=f3([l for l in t3(**RENT) if not l.startswith("MEMORY step 6 owner start")]), **k)
    scenario("08.3-R4", "FAIL", "an actual line without the step's own line", "D-39: a rental with no step 6 owner start even when estimated certain", c, files=f3(drop(swap(t3(**RENT), E6R(), E6R("certain")), "MEMORY step 6 owner start")), **k)
    scenario("08.3-R5", "FAIL", "E10: the egress register does not read 'evaluation use: allowed'", "R0-4: a rented route although the register holds no E10 decision", c, files=f3(t3(**RENT, base=t2(base=t1(egr=COPY_E(no_e10))))), egress=no_e10, **k)
    named = EGRESS_OK + ["E10 customer data: allowed (2026-12-03)"]
    scenario("08.3-R6", "FAIL", "E10: the egress register does not read 'customer data: refused'", "D-36: the register itself names customer data on the rented host", c, files=f3(t3(**RENT, base=t2(base=t1(egr=COPY_E(named))))), egress=named, **k)
    scenario("08.3-R7", "FAIL", "the record's 'E10 customer data:' line is not the last one", "D-36: the record names customer data on the host, the register refuses it", c, files=f3(swap(t3(**RENT), "E10 customer data: refused (2026-11-29)", "E10 customer data: allowed (2026-11-29)")), **k)
    scenario("08.3-R8", "FAIL", "absent: found 1 line(s): H2 rented host: none", "a route 'rented E10' next to 'H2 rented host: none'", c, files=f3(t3(**dict(RENT, rented="none"))), **k)
    scenario("08.3-R9", "FAIL", "does not hold: n14 <= r14", "a rented route for a row the line 'H2 rented host:' does not name", c, files=f3(t3(**dict(RENT, rented="M15"))), **k)
    scenario("08.3-R10", "FAIL", "does not hold: hc <= ex", "more chunks on the rented host than the export holds", c, files=f3(swap(t3(**RENT), INPUTS(), INPUTS(chunks=99999))), **k)
    declined = dict(RENT, rented="none", step6=[E6R()], h2=[ROUTE("M13"), DIFF("M13"), NOT("M14", "owner decision"), NOT("M15")], spend="1.90")
    scenario("08.3-R11", "PASS", "ok calc", "the owner did not start the rental: its estimate stays, no actual, the model reads not run (owner decision)", c, files=f3(t3(**declined)), **k)
    late = [l for l in t3(**RENT) if l != INPUTS()]
    at = late.index(E6R())
    scenario("08.3-R12", "FAIL", "lies above the estimate line", "the inputs line written above the rental's estimate", c, files=f3(late[:at] + [INPUTS()] + late[at:]), **k)
    scenario("08.3-R13", "FAIL", "found 0 line(s): H2 rented host: ", "the record lacks the line 'H2 rented host:'", c, files=f3(drop(t3(), "H2 rented host:")), **k)
    scenario("08.3-R14", "FAIL", "above the cap", "the rental took the label above its cap", c, files=f3(swap(swap(t3(**RENT), act("MEMORY", 6, "1.20"), act("MEMORY", 6, "4.90")), "MEMORY spend: $3.20", "MEMORY spend: $6.90")), **k)
    scenario("08.3-P5b", "FAIL", "needs a line in 08-in-memory.md: H2 M14 route", "P5: a model that ran has no route line", c, files=f3([l for l in t3() if l != ROUTE("M14")]), **k)
    hosted_e5 = dict(MIXED, step5=[E5E(), "MEMORY owner start: 2026-12-09", act("MEMORY", 5, "0.38")])
    scenario("08.3-P5c", "FAIL", "does not hold: h5 == 0 or e5ok == 1", "P5: a hosted route on row E5, whose log holds no decision", c, files=f3(t3(**hosted_e5, base=t2(base=t1(E2(rows="e3+e1+e4"), egr=COPY_E(no_e5)), models=[H1ALL[0], "H1 M2: not run (egress decision)", "H1 M1: not run (egress decision)", H1ALL[3]]))), egress=no_e5, **k)
    scenario("08.3-P5d", "FAIL", "needs a line in 08-in-memory.md: H2 M14 route", "P5: a hosted route on a row that is no hosted party of the rule (E7)", c, files=f3(swap(t3(**MIXED), ROUTE("M14", "hosted E5"), ROUTE("M14", "hosted E7"))), **k)
    scenario("08.3-P5e", "FAIL", "excludes a line in 08-in-memory.md: H2 M15 route", "a model that did not run has a route line", c, files=f3(t3(**MIXED) + [ROUTE("M15")]), **k)
    scenario("08.3-P5f", "FAIL", "does not hold: l14 <= w14", "a route 'local' for a row whose weights were not downloaded", c, files=f3(t3(weights="M13, M15", step4=E4L(2))), **k)
    scenario("08.3-P5g", "FAIL", "absent: found 1 line(s): H2 local weights: none", "'H2 local weights: none' next to a local route", c, files=f3(t3(weights="none", step4=[])), **k)
    scenario("08.3-P5h", "FAIL", "does not hold: rec == 0 or (e1ok == 1 and m11 == 1)", "R0-4: lists computed again although the licence log holds no M11 line", c, files=f3(t3(**MIXED, base=t2(base=t1(lic=COPY_L(LICENCE_OK))))), licence=LICENCE_OK)
    scenario("08.3-P5i", "FAIL", "absent: found 1 line(s): H2 hosted calls: none", "'H2 hosted calls: none' next to the actual line of a hosted call", c, files=f3(t3(step5=[E5E("e5", "certain", "0.10"), act("MEMORY", 5, "0.10")])), **k)
    scenario("08.3-P5j", "FAIL", "does not hold: (hcm == 1) == (hos >= 1)", "a hosted route while the hosted call names the reference lists only", c, files=f3(t3(**dict(MIXED, calls="reference lists"))), **k)
    scenario("08.3-P5k", "FAIL", "does not hold: na == 0 or ran == 0", "a model has a difference although the hosted lists read 'not available'", c, files=f3(t3(lists="not available")), **k)
    scenario("08.3-P5l", "FAIL", "does not hold: hcl == rec", "lists read 'recomputed' while the hosted call names models only", c, files=f3(t3(**dict(MIXED, calls="models"))), **k)
    scenario("08.3-dl", "FAIL", "does not hold: w13 + w14 + w15 == dl", "the download counts two models, the weights line names three", c, files=f3(t3(step4=E4L(2))), **k)
    scenario("08.3-dl2", "FAIL", "found 0 line(s): MEMORY step 4 estimate", "the weights download recorded as a paid model call", c, files=f3(t3(step4=[est("MEMORY", 4, "0.10", "model call", "e8", 3, "certain", "no site change", "h2-weights"), act("MEMORY", 4, "0.10")])), **k)
    scenario("08.3-R11", "FAIL", "an actual line without the step's own line", "D-39: a hosted call with no MEMORY step 5 owner start", c, files=f3([l for l in t3(**MIXED) if not l.startswith("MEMORY step 5 owner start")]), **k)
    cheap = dict(MIXED, step5=[E5E(cert="certain"), OL("2026-12-09"), OSO(5, "2026-12-09"), act("MEMORY", 5, "0.38")])
    scenario("08.3-unc", "FAIL", "does not hold: hos == 0 or e5unc == 1", "a hosted call that serves an open reranker estimated 'certain', though the table holds no price for it", c, files=f3(t3(**cheap)), **k)
    lists_only = t3(lists="recomputed", calls="reference lists", step5=[E5E("e1", "certain", "0.02"), OL("2026-12-09"), OSO(5, "2026-12-09"), act("MEMORY", 5, "0.02")])
    scenario("08.3-t6", "PASS", "ok calc", "the hosted reranker's lists recomputed after the owner started step 5; three open models local", c, files=f3(lists_only), **k)
    scenario("08.3-one5", "FAIL", "does not hold: e5any == e5form", "an estimate line of step 5 that is not the registered hosted call", c, files=f3(t3(step5=[est("MEMORY", 5, "0.40", "model call", "e5", 100, "uncertain", "no site change", "h2")])), **k)
    full = t3()
    at = full.index("MEMORY spend: $1.90")
    moved = [l for l in full if l != "MEMORY spend: $1.90"]
    cut = moved.index(E7L[0])
    scenario("08.3-E10", "FAIL", "lies above", "E10: the spend line written before the usage read", c, files=f3(moved[:cut] + ["MEMORY spend: $1.90"] + moved[cut:]), **k)
    scenario("08.3-f", "FAIL", "found 0 line(s): header simulation", "a reading outside its closed list", c, files=f3(swap(t3(), "header simulation: no difference shown", "header simulation: improved")), **k)
    scenario("08.3-cap", "FAIL", "above the cap", "MEMORY spend above the cap", c, files=f3(t3(spend="6.01")), **k)
    scenario("08.3-sum", "FAIL", "add up to more than the spend line", "MEMORY spend below the sum of the label's actual lines", c, files=f3(t3(spend="1.00")), **k)
    scenario("08.3-h2", "FAIL", "M13 in H2 %L", "an H2 difference that is not a signed number", c, files=f3(swap(t3(), "-0.012 [-0.031, +0.007]", "small")), **k)
    scenario("08.3-st", "FAIL", "MEMORY step 7: no actual line", "the H3 pass with no actual line", c, files=f3(drop(t3(), "MEMORY step 7 actual")), **k)
    scenario("08.3-st3", "FAIL", "MEMORY step 3: no estimate line", "the listing reads with no step lines", c, files=f3(drop(t3(), "MEMORY step 3")), **k)
    scenario("08.3-h3", "FAIL", "found 0 line(s): MEMORY step 7 estimate", "the H3 pass sent to another row than E3", c, files=f3(swap(t3(), "(model call; e3; items=41000;", "(model call; e4; items=41000;")), **k)
    no_t1 = [l for l in LIC8 if not l.startswith("T1:")]
    scenario("08.3-T1", "FAIL", "T1: the record holds no copied 'use: yes'", "the listing used although the licence log holds no T1 line", c, files=f3(t3(base=t2(base=t1(lic=COPY_L(no_t1))))), licence=no_t1)
    no_e3 = [l for l in EGRESS_OK if not l.startswith("E3 evaluation")]
    scenario("08.3-E3", "FAIL", "E3: the egress register does not read 'evaluation use: allowed'", "R0-4: the H3 pass although row E3 holds no decision", c, files=f3(t3(base=t2(base=t1(egr=COPY_E(no_e3))))), egress=no_e3, **k)
    scenario("08.3-A3a", "FAIL", "absent: found 1 line", "class A3: the readings next to 'MEMORY: not run (owner decision)'", c, files=f3(t3() + ["MEMORY: not run (owner decision)"]), **k)
    scenario("08.3-A3b", "FAIL", "a line of the full branch is present: in-memory checks recorded", "class A3: not run, with the closing line", c, files=f3(SKIP8 + ["in-memory checks recorded"]), **k)
    scenario("08.3-A3c", "FAIL", "a line of the full branch is present: H2 ", "class A3: not run, with an H2 route line", c, files=f3(SKIP8 + [ROUTE("M13")]), **k)
    scenario("08.3-A3d", "FAIL", "a line of the full branch is present: (header|dictionary) simulation", "class A3: not run, with a simulation reading", c, files=f3(SKIP8 + SIM[:1]), **k)
    scenario("08.3-A3e", "FAIL", "a line of the full branch is present: phase 9 request 9", "class A3: not run, with the Phase 9 line", c, files=f3(SKIP8 + ["phase 9 request 9: met in H2"]), **k)
    scenario("08.3-A4", "FAIL", "a product path differs", "A4: a committed product change", c, repo="prod", files=f3(t3(base=t2(base=t1(repo="prod")))), **k)


def run8():
    """Plan check, iteration 5 (stage 8b): C5-2 with the command of task 3 repeating the calls of tasks 1 and 2, the
    reviewer's records of slice C (plan-tests/chk5/t99.py), and the sentence on titles."""
    cmds = [(str(n), command("08", n)) for n in (1, 2, 3)]
    f = lambda r, j=None, ops=None: {"08-in-memory.md": r, "08-in-memory.json": h1j() if j is None else j, **(OPS("08") if ops is None else ops)}
    k = dict(licence=LIC8)
    title = ["# In-memory checks before the full runs (plan 08.1-08)", ""]
    packages = ["Scratch packages, with their versions:", "- numpy 2.1.3", "- rank-bm25 0.2.2", "- sentence-transformers 3.3.1"]
    doc = lambda lines: title + lines[:-1] + packages + lines[-1:]
    no_e1 = [l for l in EGRESS_OK if not l.startswith("E1 evaluation")]
    nolists = t3(lists="not available", weights="none", step4=[], h2=NONE3, close="no", met=False, base=t2(base=t1(E2(rows="e3+e5+e4"), egr=COPY_E(no_e1)), head="not shown", models=["H1 M10: not run (egress decision)"] + H1ALL[1:]))
    refused = t3(lists="not available", weights="M13", step4=E4L(1), step5=[E5E("e1")], h2=[NOT(m, "owner decision") for m in ("M13", "M14", "M15")], close="no", met=False)
    declined = dict(RENT, rented="none", step6=[E6R()], h2=[ROUTE("M13"), DIFF("M13"), NOT("M14", "owner decision"), NOT("M15")], spend="1.90")
    lists_only = t3(lists="recomputed", calls="reference lists", step5=[E5E("e1", "certain", "0.02"), act("MEMORY", 5, "0.02")])
    owner = t3(base=t2(base=t1(E2("3.40", "uncertain")), actual="2.95"), spend="3.30")
    finished("08", cmds, [("local", "three open rerankers run locally", dict(files=f(t3()), **k)),
                          ("doc", "with a title, the list of scratch packages, the operations log with one line per call", dict(files=f(doc(t3()), ops=ops_log("08")), **k)),
                          ("mixed", "one model on a hosted party, the lists computed again, the owner started the hosted call", dict(files=f(t3(**MIXED)), **k)),
                          ("rent", "one model on the host the owner rented", dict(files=f(t3(**RENT)), **k)),
                          ("nolists", "no hosted lists: no model read, M10 not run in H1", dict(files=f(nolists, h1j(labels=("M2", "M1", "M4"))), egress=no_e1, **k)),
                          ("refused", "the owner did not start the hosted call for the lists", dict(files=f(refused), **k)),
                          ("declined", "the owner did not start the rental", dict(files=f(t3(**declined)), **k)),
                          ("lists", "the hosted lists computed again by the session", dict(files=f(lists_only), **k)),
                          ("owner", "the H1 run started by the owner", dict(files=f(owner), **k)),
                          ("skip", "the owner did not start the H1 run", dict(files={"08-in-memory.md": title + SKIP8, **ops_log("08")}, **k))])
    # chk5/t99.py, as the reviewer wrote it: the truthful record of task 2 or of task 3 and one contradicting line
    t99 = ["headroom: not shown (default pool recall at 50 = 0.912)", "- headroom: not shown (default pool recall at 50 = 0.912)", "Headroom: not shown", "H1 M10: not run (cap)", "- H1 M10: not run (cap)",
           "open reranker close to hosted: no", "- open reranker close to hosted: no", "H2 M14: not run (cap)", "MEMORY spend: $9.90", "H2 rented host inputs: chunks=1900 questions=340 customer documents=3",
           "- H2 rented host inputs: chunks=1900 questions=340 customer documents=3", "dictionary simulation: shown worse", "H2 hosted calls: reference lists and models"]
    second = KEYED + ("needs a cap line and exactly one spend line", "absent: found 1 line(s): H2 rented host: none")  # a second spend line; an inputs line without a rental
    for i, x in enumerate(t99):
        if i < 5:  # the keys the command of task 2 reads; the other lines are lines of task 3, which its own command reads
            scenario("K08.2-%d" % i, "FAIL", second, "C5-1: the truthful record of task 2 next to %r" % x, cmds[1][1], files=f(t2() + [x]), **k)
        scenario("K08.3-%d" % i, "FAIL", second, "C5-1, C5-2: the finished record (local) next to %r, under the command of task 3" % x, cmds[2][1], files=f(t3() + [x]), **k)
        scenario("K08.3r-%d" % i, "FAIL", second, "C5-1, C5-2: the finished record (rented host) next to %r, under the command of task 3" % x, cmds[2][1], files=f(t3(**RENT) + [x]), **k)
    # C5-2: a line of task 1 or task 2 contradicted after the last task fails its own task's command, and the command of
    # task 3, which repeats those calls
    fin = t3()
    one = [("sum", fin, "licence rows checked: none"), ("egr", fin, "- egress rows checked: E1"), ("man", fin, "manifest in force: v1 sha256 %s files=2000" % HB), ("exp", fin, "export: chunks=1 sha256 " + HB),
           ("est", fin, "| MEMORY step 2 estimate | $0.01 |")]
    two = [("h1", fin, "H1 M10: not run (cap)"), ("h1b", fin, "- H1 M10: not run (cap)"), ("def", fin, "H1 default: recall@50=0.990 recall@100=0.990"), ("row", fin, "| H1 M2 | not run (cap) |")]
    later("08", "1", cmds[0][1], one, f, **k)
    later("08", "2", cmds[1][1], two, f, **k)
    later("08", "3", cmds[2][1], [(n + "1", l, x) for n, l, x in one] + [(n + "2", l, x) for n, l, x in two] + [("closing", fin, "in-memory checks recorded: no")], f, **k)
    scenario("C08.3-json", "FAIL", "does not hold: j50 == d50", "C5-2: the number file's default recall at 50 changed after task 2, under the command of task 3", cmds[2][1], files=f(fin, h1j(0.95)), **k)
    scenario("C08.3-nojson", "FAIL", "08-in-memory.json", "the finished record without the number file of task 2, under the command of task 3", cmds[2][1], files={"08-in-memory.md": fin, **OPS("08")}, **k)
    scenario("C08.3-ops", "FAIL", "found 0 line(s): target ref8", "the finished record with an operations log that lacks the target line, under the command of task 3", cmds[2][1],
             files={**f(fin), "operations-08.1-08.md": ["header"]}, **k)
    # the sentence of tasks 1 and 3
    scenario("H08.2-label", "FAIL", "with another value than the line the check reads", "a title that begins with the label, on a record that did not run: '# MEMORY: in-memory checks'", cmds[1][1],
             files={"08-in-memory.md": ["# MEMORY: in-memory checks", ""] + SKIP8, **OPS("08")}, **k)
    scenario("H08.3-head", "FAIL", "with another value than the line the check reads", "a sentence that begins with a key: 'Headroom: the reading of H1'", cmds[2][1], files=f(["Headroom: the reading of H1"] + fin), **k)
    scenario("H08.3-pkg", "FAIL", "with another value than the line the check reads", "a package list whose item begins with a licence row id: '- M13: weights from the hub, revision pinned'", cmds[2][1],
             files=f(fin[:-1] + ["- M13: weights from the hub, revision pinned"] + fin[-1:]), **k)


if __name__ == "__main__":
    run()
    run8()
    sys.exit(finish())
