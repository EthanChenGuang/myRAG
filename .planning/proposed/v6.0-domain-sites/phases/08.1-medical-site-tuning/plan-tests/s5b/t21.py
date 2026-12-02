from lib import *
from t02 import OPS
from t08 import *

BENCH = {"06-benchmark.md": ["manifest in force: v1 sha256 %s files=2180" % HC]}


def run():
    f = lambda r, j=None: {"08-in-memory.md": r, **({"08-in-memory.json": j} if j is not None else {}), **OPS("08"), **BENCH}
    k = dict(licence=LIC8)
    no_e5 = [l for l in EGRESS_OK if not l.startswith("E5 evaluation")]
    no_e4 = [l for l in EGRESS_OK if not l.startswith("E4 evaluation")] + ["E4 evaluation use: refused (2026-12-02)"]
    no_e10 = [l for l in EGRESS_OK if not l.startswith("E10 ")]
    no_e1r = [l for l in EGRESS_OK if not l.startswith("E1 evaluation")] + ["E1 evaluation use: refused (2026-12-02)"]

    # task 1: the formal headroom reading and the confirmation line (amendment paragraph 20, owner decision D-41)
    c = command("21", 1)
    p = t2()
    scenario("21.1-t", "PASS", "ok calc", "the formal export has the hash of the first one: confirmed, nothing sent or computed again", c, files=f(p + SAME, h1j()), **k)
    scenario("21.1-t2", "PASS", "ok calc", "another hash, H1 computed again, both lines read shown: confirmed (re-measured)", c, files=f(p + formal(), h1fj()), **k)
    over = formal("0.975", "not shown", conf="overturned")
    scenario("21.1-t3", "PASS", "ok calc", "another hash, the formal line reads not shown at 0.975: overturned (re-measured)", c, files=f(p + over, h1fj(0.975)), **k)
    pn = t2("0.981", "not shown")
    up = formal("0.930", "shown", conf="overturned")
    scenario("21.1-t4", "PASS", "ok calc", "the provisional line read not shown, the formal one reads shown: overturned (re-measured)", c, files=f(pn + up, h1fj(base=h1j(0.981))), **k)
    scenario("21.1-t5", "PASS", "ok absent", "the owner did not start the formal export: not made (owner decision), no line of step 9", c, files=f(p + [CONF("not made (owner decision)")], h1j()), **k)
    scenario("21.1-t6", "PASS", "ok calc", "the export differs and the owner did not start the H1 run: not made (owner decision)", c, files=f(p + F9(HB, 41500) + [CONF("not made (owner decision)")], h1j()), **k)
    scenario("21.1-t7", "PASS", "ok calc", "the export differs and the formal run would cross the cap: not made (cap)", c, files=f(p + F9(HB, 41500) + [CONF("not made (cap)")], h1j()), **k)
    scenario("21.1-skip", "PASS", "ok skipped", "plan 08.1-08 ended without a run: nothing is added", c, files=f(SKIP8), **k)
    nothing = formal(step10=[E10E("0.00", items=0), OSO(10, "2026-12-09"), act("MEMORY", 10, "0.00")])
    scenario("21.1-t8", "PASS", "ok calc", "another hash, every text has its vector: step 10 with nothing sent, started by the owner", c, files=f(p + nothing, h1fj()), **k)
    scenario("21.1-same", "FAIL", "does not hold: d == 1", "'confirmed (same export)' although the two export lines carry different hashes", c, files=f(p + F9(HB, 41500) + [CONF("confirmed (same export)")], h1j()), **k)
    scenario("21.1-same2", "FAIL", "does not hold: d == 2", "a re-measured line although the two export lines carry one hash", c, files=f(p + swap(formal(), HB, HA), h1fj()), **k)
    scenario("21.1-conf", "FAIL", "does not hold: (cf == 1) == (fs == ps)", "'confirmed (re-measured)' although the formal line reads not shown and the provisional one shown", c, files=f(p + swap(over, "overturned", "confirmed"), h1fj(0.975)), **k)
    scenario("21.1-over", "FAIL", "does not hold: (cf == 1) == (fs == ps)", "'overturned (re-measured)' although both lines read shown", c, files=f(p + swap(formal(), "confirmed (re-", "overturned (re-"), h1fj()), **k)
    scenario("21.1-G082a", "FAIL", "does not hold: (fs == 1) == (fd < 0.97 and fb >= 1)", "G08-2: formal headroom shown with a default pool at 0.975", c, files=f(p + formal("0.975"), h1fj(0.975)), **k)
    nobetter = [FX("M10", "0.925", "0.955", "no difference shown")] + FALL[1:]
    scenario("21.1-G082b", "FAIL", "does not hold: (fs == 1) == (fd < 0.97 and fb >= 1)", "G08-2: formal headroom shown although no catalog model reads shown better on its formal line", c, files=f(p + formal(models=nobetter), h1fj()), **k)
    scenario("21.1-G082c", "FAIL", "does not hold: (fs == 1) == (fd < 0.97 and fb >= 1)", "G08-2: formal headroom not shown although both conditions hold", c, files=f(p + formal(head="not shown", conf="overturned"), h1fj()), **k)
    scenario("21.1-num", "FAIL", "does not hold: fx == fd", "the number on the formal headroom line is not the recall of the formal default line", c, files=f(p + formal(shown="0.800"), h1fj()), **k)
    scenario("21.1-json", "FAIL", "does not hold: fj == fd", "the number file's formal default recall is not the record's", c, files=f(p + formal(), h1fj(0.5)), **k)
    scenario("21.1-nojson", "FAIL", "h1_formal", "a re-measured line without the formal entries of the number file", c, files=f(p + formal(), h1j()), **k)
    scenario("21.1-R11", "FAIL", "an actual line without the step's own line", "D-39: the formal H1 run with no MEMORY step 10 owner start", c, files=f(drop(p + formal(), "MEMORY step 10 owner start"), h1fj()), **k)
    scenario("21.1-R11b", "FAIL", "an actual line without the step's own line", "D-39: the formal export with no MEMORY step 9 owner start", c, files=f(drop(p + SAME, "MEMORY step 9 owner start"), h1j()), **k)
    scenario("21.1-no10", "FAIL", "found 0 line(s): MEMORY step 10 estimate", "a re-measured line with no step 10: where did the new vectors come from", c, files=f(drop(p + formal(), "MEMORY step 10"), h1fj()), **k)
    m4 = t2(models=H1ALL[:3] + ["H1 M4: not run (egress decision)"])
    scenario("21.1-model", "FAIL", "needs a line in 08-in-memory.md: H1 M4:", "a model has formal numbers although it did not run in H1", c, files=f(m4 + formal(), h1fj(base=h1j(labels=("M10", "M2", "M1")))), **k)
    scenario("21.1-t9", "PASS", "ok calc", "a model that did not run in H1 has its formal not-run line", c, files=f(m4 + formal(models=FALL[:3] + ["formal H1 M4: not run (egress decision)"]), h1fj(labels=("M10", "M2", "M1"), base=h1j(labels=("M10", "M2", "M1")))), **k)
    scenario("21.1-each", "FAIL", "M1 in formal H1 %L", "a model with neither formal numbers nor a formal not-run line", c, files=f(drop(p + formal(), "formal H1 M1:"), h1fj()), **k)
    scenario("21.1-two", "FAIL", KEYED, "two confirmation lines", c, files=f(p + SAME + [CONF("overturned (re-measured)")], h1j()), **k)
    scenario("21.1-list", "FAIL", "found 0 line(s): headroom confirmation", "a confirmation outside its closed list", c, files=f(p + F9() + [CONF("confirmed")], h1j()), **k)
    scenario("21.1-none", "FAIL", "found 0 line(s): headroom confirmation", "no confirmation line at all", c, files=f(p + F9(), h1j()), **k)
    scenario("21.1-nm", "FAIL", "a line of the full branch is present: formal headroom", "'not made' next to a formal headroom line", c, files=f(p + F9(HB, 41500) + ["formal headroom: shown (default pool recall at 50 = 0.930)", CONF("not made (owner decision)")], h1j()), **k)
    scenario("21.1-nm2", "FAIL", "does not hold: d == 2", "'not made (cap)' although the export did not change: nothing had to be sent", c, files=f(p + F9() + [CONF("not made (cap)")], h1j()), **k)
    scenario("21.1-nm3", "FAIL", "MEMORY step 9", "'not made (cap)' without the formal export it rests on", c, files=f(p + [CONF("not made (cap)")], h1j()), **k)
    scenario("21.1-ord", "FAIL", "order: a line of", "the confirmation written above the closing line of plan 08.1-08", c, files=f(p[:-1] + SAME + p[-1:], h1j()), **k)
    scenario("21.1-b06", "FAIL", "found 0 line(s)", "the record of plan 08.1-06 holds none of its closing forms: the manifest in force is not fixed yet", c, files={**f(p + SAME, h1j()), "06-benchmark.md": ["benchmark downloaded"]}, **k)
    scenario("21.1-prov", "FAIL", "so the record holds the line 'results: provisional (no reviewer)'", "no reviewer yet, and the record lost its provisional line", c, files=f(drop(p + SAME, "results:"), h1j()), **k)
    scenario("21.1-A3", "FAIL", "a line of the full branch is present: headroom confirmation", "class A3: MEMORY not run, with a confirmation line", c, files=f(SKIP8 + [CONF("confirmed (same export)")]), **k)
    scenario("21.1-A3b", "FAIL", "a line of the full branch is present: MEMORY step (9|10)", "class A3: MEMORY not run, with a line of step 9", c, files=f(SKIP8 + F9()[:1]), **k)
    scenario("21.1-A4", "FAIL", "a product path differs", "A4: a committed product change", c, repo="prod", files=f(t2(base=t1(repo="prod")) + SAME, h1j()), **k)

    # task 2 (gates amendment paragraph 29, owner decision D-53): the backbone in memory and the embedder screen after rerank
    c = command("21", 2)
    p = t2()
    fs = lambda r, j=None: f(r, h1j() if j is None else j)
    scenario("21.2s-t", "PASS", "ok calc", "the screen of three candidates, the latency, the challenger M10 and the runner-up M2, both backbone readings", c, files=fs(p + SAME + SCR), **k)
    scenario("21.2s-t2", "PASS", "ok skipped", "the owner did not start step 11: the one not-run line", c, files=fs(p + SAME + NOSCR()), **k)
    scenario("21.2s-skip", "PASS", "ok skipped", "plan 08.1-08 ended without a run: nothing is added", c, files=f(SKIP8), **k)
    slow = screen(lat=[ES(12, "screen-latency", "e3+e1+e5", "0.01", 813), OSO(12, "2026-12-09"), LAT("default", 260), LAT("M10", 300), LAT("M2", 1500, 550), "screen latency limit: p95 260 ms", act("MEMORY", 12, "0.01")], challenger="none", runner="none")
    scenario("21.2s-t3", "PASS", "ok calc", "M10 shown better and slower than the limit: no challenger, no runner-up", c, files=fs(p + SAME + slow), **k)
    nolat = screen(lat=NOLAT(), challenger="none", runner="none")
    scenario("21.2s-t4", "PASS", "ok calc", "the owner did not start the latency step: no limit line, no challenger", c, files=fs(p + SAME + nolat), **k)
    nom2 = screen(m2="screen M2: not run (cap)", lat=[ES(12, "screen-latency", "e3+e1", "0.01", 542), OSO(12, "2026-12-09"), LAT("default", 260), LAT("M10", 240), "screen latency limit: p95 260 ms", act("MEMORY", 12, "0.01")], runner="none")
    scenario("21.2s-t5", "PASS", "ok calc", "M2 left out by the cap: no latency line of M2, no runner-up", c, files=fs(p + SAME + nom2), **k)
    short = screen(lite=["backbone lite: not run (owner decision)"], k75=["backbone K75: not run (cap)"])
    scenario("21.2s-t6", "PASS", "ok calc", "the lighter reranker not started and depth 75 stopped by the cap: their not-run lines, no step line", c, files=fs(p + SAME + short), **k)
    fast = screen(lat=[ES(12, "screen-latency", "e3+e1+e5", "0.01", 813), OSO(12, "2026-12-09"), LAT("default", 120, 90), LAT("M10", 190), LAT("M2", 1500, 550), "screen latency limit: p95 200 ms", act("MEMORY", 12, "0.01")])
    scenario("21.2s-t7", "PASS", "ok calc", "the default model under 200 ms: the limit is 200", c, files=fs(p + SAME + fast), **k)
    worse = screen(m10=SCRX("M10", "0.905", "0.800", "0.700", "0.941", VS("shown better", NDS, "shown worse")))
    scenario("21.2s-ch1", "FAIL", "does not hold: (ch == 1) == (b == 1 and w == 0", "the challenger named although one reading of M10 reads shown worse", c, files=fs(p + SAME + worse), **k)
    scenario("21.2s-ch2", "FAIL", "does not hold: (ch == 1) == (b == 1 and w == 0", "no challenger although M10 is shown better, never worse and inside the limit", c, files=fs(p + SAME + screen(challenger="none", runner="none")), **k)
    scenario("21.2s-ch3", "FAIL", "does not hold: (ch == 1) == (b == 1 and w == 0", "the challenger named although M10 is slower than the limit", c, files=fs(p + SAME + swap(slow, "screen challenger: none", "screen challenger: M10")), **k)
    far = screen(m2=SCRX("M2", "0.880", "0.795", "0.750", "0.915", VS(NDS, NDS, "shown better")))
    scenario("21.2s-ru1", "FAIL", "does not hold: (ru == 1) == (ch == 1 and r2 >= 0 and r2 >= r10 - 0.02)", "the runner-up named although M2 is 0.025 below M10", c, files=fs(p + SAME + far), **k)
    scenario("21.2s-ru2", "FAIL", "does not hold: (ru == 1) == (ch == 1 and r2 >= 0 and r2 >= r10 - 0.02)", "no runner-up although M2 is within the band of the challenger", c, files=fs(p + SAME + screen(runner="none")), **k)
    scenario("21.2s-lim", "FAIL", "does not hold: (pd == -1 and lim == -1)", "a limit line that is not the larger of 200 and the default model's p95", c, files=fs(p + SAME + screen(limit="400")), **k)
    scenario("21.2s-R11", "FAIL", "an actual line without the step's own line", "D-39: the rerank requests of the screen with no MEMORY step 11 owner start", c, files=fs(p + SAME + drop(SCR, "MEMORY step 11 owner start")), **k)
    scenario("21.2s-A3", "FAIL", "a line of the full branch is present", "the screen not run, with a screen line beside it", c, files=fs(p + SAME + NOSCR("cap") + [SCRX("default", "0.880", "0.790", "0.720", "0.912")]), **k)
    scenario("21.2s-E14", "FAIL", "absent: found 1 line", "the screen recorded next to its not-run line", c, files=fs(p + SAME + SCR + NOSCR()), **k)
    nostep = screen(k75=[BB("K75", "K50"), RCALLS("K75", 30600)])
    scenario("21.2s-k75", "FAIL", "MEMORY step 14: no estimate line", "depth 75 with numbers and no line of step 14", c, files=fs(p + SAME + nostep), **k)
    scenario("21.2s-k75b", "FAIL", "a line of the full branch is present", "depth 75 not run, with its requests line", c, files=fs(p + SAME + screen(k75=["backbone K75: not run (cap)", RCALLS("K75", 30600)])), **k)
    scenario("21.2s-json", "FAIL", "does not hold: jd == rd", "the number file's default recall is not the record's", c, files=fs(p + SAME + SCR, dict(h1j(), screen=[dict(SCRJ[0], recall_at_10=0.5)] + SCRJ[1:])), **k)
    scenario("21.2s-nojson", "FAIL", "screen", "the screen recorded without its entries in the number file", c, files=fs(p + SAME + SCR, {"h1": h1j()["h1"]}), **k)
    m4 = t2(models=["H1 M10: not run (egress decision)"] + H1ALL[1:])
    scenario("21.2s-h1", "FAIL", "needs a line in 08-in-memory.md: H1 M10:", "M10 has numbers in the screen although it did not run in H1", c, files=fs(m4 + SAME + SCR, h1j(labels=("M2", "M1", "M4"))), **k)
    scenario("21.2s-lat", "FAIL", "needs a line in 08-in-memory.md: screen latency M2", "M2 has numbers and no latency line", c, files=fs(p + SAME + drop(SCR, "screen latency M2")), **k)
    scenario("21.2s-two", "FAIL", KEYED, "two challenger lines", c, files=fs(p + SAME + SCR + ["screen challenger: none"]), **k)
    scenario("21.2s-ord", "FAIL", "order: a line of", "the screen written above the confirmation line of task 1", c, files=fs(p + SCR + SAME), **k)
    scenario("21.2s-egr", "FAIL", "does not read 'evaluation use: allowed'", "the screen ran although row E1 reads refused", c, files=fs(t2(base=t1(egr=COPY_E(no_e1r))) + SAME + SCR), egress=no_e1r, **k)

    c = command("21", 3)
    # the command of this task (task 3 of plan 08.1-08 before amendment paragraph 20; task 3 of this plan since paragraph 29) ends with the calls of tasks 1 and 2 of plan
    # 08.1-08 (plan check iteration 5, C5-2), so the finished record is
    # checked with the number file of task 2 beside it
    f3 = lambda r, j=None: f(r, h1j() if j is None else j)
    scenario("21.2-t", "PASS", "ok calc", "three open rerankers run locally on downloaded weights against reused lists; one within 0.02", c, files=f3(t3()), **k)
    scenario("21.2-t2", "PASS", "ok calc", "M13 local, M14 on a hosted party with an allowed row, M15 served by neither route; lists computed again; the owner started the hosted call", c, files=f3(t3(**MIXED)), **k)
    no_e1 = [l for l in EGRESS_OK if not l.startswith("E1 evaluation")]
    nolists = t3(scr=NOSCR("egress decision"), lists="not available", weights="none", step4=[], h2=NONE3, close="no", met=False, spend="1.90", base=t2(base=t1(E2(rows="e3+e5+e4"), egr=COPY_E(no_e1)), head="not shown", models=["H1 M10: not run (egress decision)"] + H1ALL[1:]))
    scenario("21.2-t3", "PASS", "ok calc", "no hosted lists (row E1 holds no decision): no model read, the line reads 'no', no Phase 9 line", c, files=f3(nolists, h1j(labels=("M2", "M1", "M4"))), egress=no_e1, **k)
    refused = t3(lists="not available", weights="M13", step4=E4L(1), step5=[E5E("e1")], h2=[NOT(m, "owner decision") for m in ("M13", "M14", "M15")], close="no", met=False)
    scenario("21.2-t4", "PASS", "ok calc", "the owner did not start the hosted call for the lists: weights downloaded, no model read", c, files=f3(refused), **k)
    two = t3(weights="M13, M15", step4=E4L(2), h2=[ROUTE("M13"), DIFF("M13", "-0.030 [-0.052, -0.008]"), NOT("M14", "owner decision"), ROUTE("M15"), DIFF("M15", "-0.055 [-0.081, -0.029]")], close="no")
    scenario("21.2-t5", "PASS", "ok calc", "two models ran locally, both more than 0.02 below: 'no', and the Phase 9 line stands", c, files=f3(two), **k)
    scenario("21.2-skip", "PASS", "ok skipped", "MEMORY not run (owner decision)", c, files=f3(SKIP8), **k)
    low = [ROUTE("M13"), DIFF("M13", "-0.030 [-0.052, -0.008]"), ROUTE("M14"), DIFF("M14", "-0.040 [-0.066, -0.014]"), ROUTE("M15"), DIFF("M15", "-0.055 [-0.081, -0.029]")]
    scenario("21.2-E7a", "FAIL", "does not hold: (yes == 1) == (a >= -0.02 or b >= -0.02 or c >= -0.02)", "E7: 'yes' although every difference is below -0.02", c, files=f3(t3(h2=low)), **k)
    scenario("21.2-E7b", "FAIL", "does not hold: (met == 1) == (ran >= 1)", "E7: all three not run, and 'phase 9 request 9: met in H2'", c, files=f3(t3(lists="not available", weights="none", step4=[], h2=NONE3, close="no", met=True)), **k)
    scenario("21.2-E7c", "FAIL", "does not hold: (yes == 1) == (a >= -0.02 or b >= -0.02 or c >= -0.02)", "E7: 'no' although one model is within 0.02", c, files=f3(t3(close="no")), **k)
    scenario("21.2-E7d", "FAIL", "does not hold: (met == 1) == (ran >= 1)", "E7: models ran, the Phase 9 line is missing", c, files=f3(t3(met=False)), **k)
    scenario("21.2-E7e", "FAIL", "does not hold: (yes == 1) == (a >= -0.02 or b >= -0.02 or c >= -0.02)", "E7: 'yes' with all three not run", c, files=f3(t3(lists="not available", weights="none", step4=[], h2=NONE3, close="yes", met=False)), **k)
    scenario("21.2-P5a", "FAIL", "needs a line in 08-in-memory.md: H2 M13 route", "P5: a route line that names a rented host without its egress row", c, files=f3(swap(t3(), ROUTE("M13"), ROUTE("M13", "rented host"))), **k)
    # D-36: the rented host (row E10)
    scenario("21.2-R1", "PASS", "ok calc", "M13 local, M14 on the host the owner rented: owner start, the two E10 copies, inputs without customer documents", c, files=f3(t3(**RENT)), **k)
    scenario("21.2-R2", "FAIL", "found 0 line(s): H2 rented host inputs", "D-36: the inputs line names two customer documents on the rented host", c, files=f3(swap(t3(**RENT), INPUTS(), INPUTS(docs=2))), **k)
    scenario("21.2-R3", "FAIL", "an actual line without the step's own line", "D-39: a rental with no MEMORY step 6 owner start", c, files=f3([l for l in t3(**RENT) if not l.startswith("MEMORY step 6 owner start")]), **k)
    scenario("21.2-R4", "FAIL", "an actual line without the step's own line", "D-39: a rental with no step 6 owner start even when estimated certain", c, files=f3(drop(swap(t3(**RENT), E6R(), E6R("certain")), "MEMORY step 6 owner start")), **k)
    scenario("21.2-R5", "FAIL", "E10: the egress register does not read 'evaluation use: allowed'", "R0-4: a rented route although the register holds no E10 decision", c, files=f3(t3(**RENT, base=t2(base=t1(egr=COPY_E(no_e10))))), egress=no_e10, **k)
    named = EGRESS_OK + ["E10 customer data: allowed (2026-12-03)"]
    scenario("21.2-R6", "FAIL", "E10: the egress register does not read 'customer data: refused'", "D-36: the register itself names customer data on the rented host", c, files=f3(t3(**RENT, base=t2(base=t1(egr=COPY_E(named))))), egress=named, **k)
    scenario("21.2-R7", "FAIL", "the record's 'E10 customer data:' line is not the last one", "D-36: the record names customer data on the host, the register refuses it", c, files=f3(swap(t3(**RENT), "E10 customer data: refused (2026-11-29)", "E10 customer data: allowed (2026-11-29)")), **k)
    scenario("21.2-R8", "FAIL", "absent: found 1 line(s): H2 rented host: none", "a route 'rented E10' next to 'H2 rented host: none'", c, files=f3(t3(**dict(RENT, rented="none"))), **k)
    scenario("21.2-R9", "FAIL", "does not hold: n14 <= r14", "a rented route for a row the line 'H2 rented host:' does not name", c, files=f3(t3(**dict(RENT, rented="M15"))), **k)
    scenario("21.2-R10", "FAIL", "does not hold: hc <= ex or hc <= fx", "more chunks on the rented host than the export holds", c, files=f3(swap(t3(**RENT), INPUTS(), INPUTS(chunks=99999))), **k)
    declined = dict(RENT, rented="none", step6=[E6R()], h2=[ROUTE("M13"), DIFF("M13"), NOT("M14", "owner decision"), NOT("M15")], spend="1.90")
    scenario("21.2-R11", "PASS", "ok calc", "the owner did not start the rental: its estimate stays, no actual, the model reads not run (owner decision)", c, files=f3(t3(**declined)), **k)
    late = [l for l in t3(**RENT) if l != INPUTS()]
    at = late.index(E6R())
    scenario("21.2-R12", "FAIL", "lies above the estimate line", "the inputs line written above the rental's estimate", c, files=f3(late[:at] + [INPUTS()] + late[at:]), **k)
    scenario("21.2-R13", "FAIL", "found 0 line(s): H2 rented host: ", "the record lacks the line 'H2 rented host:'", c, files=f3(drop(t3(), "H2 rented host:")), **k)
    scenario("21.2-R14", "FAIL", "above the cap", "the rental took the label above its cap", c, files=f3(swap(swap(t3(**RENT), act("MEMORY", 6, "1.20"), act("MEMORY", 6, "4.90")), "MEMORY spend: $3.20", "MEMORY spend: $6.90")), **k)
    scenario("21.2-P5b", "FAIL", "needs a line in 08-in-memory.md: H2 M14 route", "P5: a model that ran has no route line", c, files=f3([l for l in t3() if l != ROUTE("M14")]), **k)
    hosted_e5 = dict(MIXED, step5=[E5E(), "MEMORY owner start: 2026-12-09", OSO(5, "2026-12-09"), act("MEMORY", 5, "0.38")])
    scenario("21.2-P5c", "FAIL", "does not hold: h5 == 0 or e5ok == 1", "P5: a hosted route on row E5, whose log holds no decision", c, files=f3(t3(**hosted_e5, base=t2(base=t1(E2(rows="e3+e1+e4"), egr=COPY_E(no_e5)), models=[H1ALL[0], "H1 M2: not run (egress decision)", "H1 M1: not run (egress decision)", H1ALL[3]]))), egress=no_e5, **k)
    scenario("21.2-P5d", "FAIL", "needs a line in 08-in-memory.md: H2 M14 route", "P5: a hosted route on a row that is no hosted party of the rule (E7)", c, files=f3(swap(t3(**MIXED), ROUTE("M14", "hosted E5"), ROUTE("M14", "hosted E7"))), **k)
    scenario("21.2-P5e", "FAIL", "excludes a line in 08-in-memory.md: H2 M15 route", "a model that did not run has a route line", c, files=f3(t3(**MIXED) + [ROUTE("M15")]), **k)
    scenario("21.2-P5f", "FAIL", "does not hold: l14 <= w14", "a route 'local' for a row whose weights were not downloaded", c, files=f3(t3(weights="M13, M15", step4=E4L(2))), **k)
    scenario("21.2-P5g", "FAIL", "absent: found 1 line(s): H2 local weights: none", "'H2 local weights: none' next to a local route", c, files=f3(t3(weights="none", step4=[])), **k)
    scenario("21.2-P5h", "FAIL", "does not hold: rec == 0 or (e1ok == 1 and m11 == 1)", "R0-4: lists computed again although the licence log holds no M11 line", c, files=f3(t3(**MIXED, base=t2(base=t1(lic=COPY_L(LICENCE_OK))))), licence=LICENCE_OK)
    scenario("21.2-P5i", "FAIL", "absent: found 1 line(s): H2 hosted calls: none", "'H2 hosted calls: none' next to the actual line of a hosted call", c, files=f3(t3(step5=[E5E("e5", "certain", "0.10"), OL("2026-12-09"), OSO(5, "2026-12-09"), act("MEMORY", 5, "0.10")])), **k)
    scenario("21.2-P5j", "FAIL", "does not hold: (hcm == 1) == (hos >= 1)", "a hosted route while the hosted call names the reference lists only", c, files=f3(t3(**dict(MIXED, calls="reference lists"))), **k)
    scenario("21.2-P5k", "FAIL", "does not hold: na == 0 or ran == 0", "a model has a difference although the hosted lists read 'not available'", c, files=f3(t3(lists="not available")), **k)
    scenario("21.2-P5l", "FAIL", "does not hold: hcl == rec", "lists read 'recomputed' while the hosted call names models only", c, files=f3(t3(**dict(MIXED, calls="models"))), **k)
    scenario("21.2-dl", "FAIL", "does not hold: w13 + w14 + w15 == dl", "the download counts two models, the weights line names three", c, files=f3(t3(step4=E4L(2))), **k)
    scenario("21.2-dl2", "FAIL", "found 0 line(s): MEMORY step 4 estimate", "the weights download recorded as a paid model call", c, files=f3(t3(step4=[est("MEMORY", 4, "0.10", "model call", "e8", 3, "certain", "no site change", "h2-weights"), OSO(4, "2026-12-09"), act("MEMORY", 4, "0.10")])), **k)
    scenario("21.2-R11", "FAIL", "an actual line without the step's own line", "D-39: a hosted call with no MEMORY step 5 owner start", c, files=f3([l for l in t3(**MIXED) if not l.startswith("MEMORY step 5 owner start")]), **k)
    cheap = dict(MIXED, step5=[E5E(cert="certain"), OL("2026-12-09"), OSO(5, "2026-12-09"), act("MEMORY", 5, "0.38")])
    scenario("21.2-unc", "FAIL", "does not hold: hos == 0 or e5unc == 1", "a hosted call that serves an open reranker estimated 'certain', though the table holds no price for it", c, files=f3(t3(**cheap)), **k)
    lists_only = t3(lists="recomputed", calls="reference lists", step5=[E5E("e1", "certain", "0.02"), OL("2026-12-09"), OSO(5, "2026-12-09"), act("MEMORY", 5, "0.02")], spend="1.92")  # the four steps of task 2 add 0.04 to the label's actual lines
    scenario("21.2-t6", "PASS", "ok calc", "the hosted reranker's lists recomputed after the owner started step 5; three open models local", c, files=f3(lists_only), **k)
    scenario("21.2-one5", "FAIL", "does not hold: e5any == e5form", "an estimate line of step 5 that is not the registered hosted call", c, files=f3(t3(step5=[est("MEMORY", 5, "0.40", "model call", "e5", 100, "uncertain", "no site change", "h2")])), **k)
    full = t3()
    at = full.index("MEMORY spend: $1.90")
    moved = [l for l in full if l != "MEMORY spend: $1.90"]
    cut = moved.index(E7L[0])
    scenario("21.2-E10", "FAIL", "lies above", "E10: the spend line written before the usage read", c, files=f3(moved[:cut] + ["MEMORY spend: $1.90"] + moved[cut:]), **k)
    scenario("21.2-f", "FAIL", "found 0 line(s): header simulation", "a reading outside its closed list", c, files=f3(swap(t3(), "header simulation: no difference shown", "header simulation: improved")), **k)
    scenario("21.2-cap", "FAIL", "above the cap", "MEMORY spend above the cap", c, files=f3(t3(spend="6.01")), **k)
    scenario("21.2-sum", "FAIL", "add up to more than the spend line", "MEMORY spend below the sum of the label's actual lines", c, files=f3(t3(spend="1.00")), **k)
    scenario("21.2-h2", "FAIL", "M13 in H2 %L", "an H2 difference that is not a signed number", c, files=f3(swap(t3(), "-0.012 [-0.031, +0.007]", "small")), **k)
    scenario("21.2-st", "FAIL", "MEMORY step 7: no actual line", "the H3 pass with no actual line", c, files=f3(drop(t3(), "MEMORY step 7 actual")), **k)
    scenario("21.2-st3", "FAIL", "MEMORY step 3: no estimate line", "the listing reads with no step lines", c, files=f3(drop(t3(), "MEMORY step 3")), **k)
    scenario("21.2-h3", "FAIL", "found 0 line(s): MEMORY step 7 estimate", "the H3 pass sent to another row than E3", c, files=f3(swap(t3(), "(model call; e3; items=41000;", "(model call; e4; items=41000;")), **k)
    no_t1 = [l for l in LIC8 if not l.startswith("T1:")]
    scenario("21.2-T1", "FAIL", "T1: the record holds no copied 'use: yes'", "the listing used although the licence log holds no T1 line", c, files=f3(t3(base=t2(base=t1(lic=COPY_L(no_t1))))), licence=no_t1)
    no_e3 = [l for l in EGRESS_OK if not l.startswith("E3 evaluation")]
    scenario("21.2-E3", "FAIL", "E3: the egress register does not read 'evaluation use: allowed'", "R0-4: the H3 pass although row E3 holds no decision", c, files=f3(t3(base=t2(base=t1(egr=COPY_E(no_e3))))), egress=no_e3, **k)
    scenario("21.2-A3a", "FAIL", "absent: found 1 line", "class A3: the readings next to 'MEMORY: not run (owner decision)'", c, files=f3(t3() + ["MEMORY: not run (owner decision)"]), **k)
    scenario("21.2-A3b", "FAIL", "a line of the full branch is present: in-memory checks recorded", "class A3: not run, with the closing line", c, files=f3(SKIP8 + ["in-memory checks recorded"]), **k)
    scenario("21.2-A3c", "FAIL", "a line of the full branch is present: H2 ", "class A3: not run, with an H2 route line", c, files=f3(SKIP8 + [ROUTE("M13")]), **k)
    scenario("21.2-A3d", "FAIL", "a line of the full branch is present: (header|dictionary) simulation", "class A3: not run, with a simulation reading", c, files=f3(SKIP8 + SIM[:1]), **k)
    scenario("21.2-A3e", "FAIL", "a line of the full branch is present: phase 9 request 9", "class A3: not run, with the Phase 9 line", c, files=f3(SKIP8 + ["phase 9 request 9: met in H2"]), **k)
    scenario("21.2-A4", "FAIL", "a product path differs", "A4: a committed product change", c, repo="prod", files=f3(t3(base=t2(base=t1(repo="prod")))), **k)

    scenario("21.2-F1", "PASS", "ok calc", "the readings of H2 to H4 after a re-measured, confirmed headroom reading (steps 9 and 10 before step 3)", c, files=f3(t3(conf=formal(), spend="1.95"), h1fj()), **k)
    scenario("21.2-F2", "PASS", "ok calc", "the same after an overturned reading: this task does not depend on the word", c, files=f3(t3(conf=formal("0.975", "not shown", conf="overturned"), spend="1.95"), h1fj(0.975)), **k)
    scenario("21.2-F3", "FAIL", "add up to more than the spend line", "the spend line leaves out the formal H1 run of step 10", c, files=f3(t3(conf=formal(actual="0.50"), spend="1.90"), h1fj()), **k)
    big = swap(swap(t3(**RENT, conf=formal()), INPUTS(), INPUTS(chunks=41400)), "MEMORY spend: $3.20", "MEMORY spend: $3.25")
    scenario("21.2-F4", "PASS", "ok calc", "more chunks on the rented host than the first export held, and not more than the formal export holds", c, files=f3(big, h1fj()), **k)


def run8():
    """C5-2 for plan 08.1-21: both commands on the finished record of the label, the reviewer's contradicting lines of
    plan check iteration 5 (plan-tests/chk5/t99.py) under the command of the task that moved here, and the sentence
    on titles."""
    cmds = [(str(n), command("21", n)) for n in (1, 2, 3)]
    f = lambda r, j=None, ops=None: {"08-in-memory.md": r, "08-in-memory.json": h1j() if j is None else j, **(OPS("08") if ops is None else ops), **BENCH}
    k = dict(licence=LIC8)
    title = ["# In-memory checks before the full runs (plans 08.1-08 and 08.1-21)", ""]
    packages = ["Scratch packages, with their versions:", "- numpy 2.1.3", "- rank-bm25 0.2.2", "- sentence-transformers 3.3.1"]
    doc = lambda lines: title + lines[:-1] + packages + lines[-1:]
    no_e1 = [l for l in EGRESS_OK if not l.startswith("E1 evaluation")]
    nolists = t3(scr=NOSCR("egress decision"), lists="not available", weights="none", step4=[], h2=NONE3, close="no", met=False, base=t2(base=t1(E2(rows="e3+e5+e4"), egr=COPY_E(no_e1)), head="not shown", models=["H1 M10: not run (egress decision)"] + H1ALL[1:]))
    refused = t3(lists="not available", weights="M13", step4=E4L(1), step5=[E5E("e1")], h2=[NOT(m, "owner decision") for m in ("M13", "M14", "M15")], close="no", met=False)
    declined = dict(RENT, rented="none", step6=[E6R()], h2=[ROUTE("M13"), DIFF("M13"), NOT("M14", "owner decision"), NOT("M15")], spend="1.90")
    owner = t3(base=t2(base=t1(E2("3.40", "uncertain")), actual="2.95"), spend="3.30")
    finished("21", cmds, [("local", "confirmed by the same export; three open rerankers run locally", dict(files=f(t3()), **k)),
                          ("doc", "with a title, the list of scratch packages, the operations log with one line per call", dict(files=f(doc(t3()), ops=ops_log("08")), **k)),
                          ("mixed", "one model on a hosted party, the lists computed again, the owner started the hosted call", dict(files=f(t3(**MIXED)), **k)),
                          ("rent", "one model on the host the owner rented", dict(files=f(t3(**RENT)), **k)),
                          ("nolists", "no hosted lists: no model read, M10 not run in H1", dict(files=f(nolists, h1j(labels=("M2", "M1", "M4"))), egress=no_e1, **k)),
                          ("refused", "the owner did not start the hosted call for the lists", dict(files=f(refused), **k)),
                          ("declined", "the owner did not start the rental", dict(files=f(t3(**declined)), **k)),
                          ("owner", "the H1 run with an uncertain estimate", dict(files=f(owner), **k)),
                          ("formal", "the headroom computed again and confirmed", dict(files=f(t3(conf=formal(), spend="1.95"), h1fj()), **k)),
                          ("overturned", "the headroom computed again and overturned", dict(files=f(t3(conf=formal("0.975", "not shown", conf="overturned"), spend="1.95"), h1fj(0.975)), **k)),
                          ("notmade", "the owner did not start the formal export", dict(files=f(t3(conf=[CONF("not made (owner decision)")])), **k)),
                          ("skip", "the owner did not start the H1 run", dict(files={"08-in-memory.md": title + SKIP8, **ops_log("08"), **BENCH}, **k))])
    t99 = ["headroom: not shown (default pool recall at 50 = 0.912)", "- headroom: not shown (default pool recall at 50 = 0.912)", "Headroom: not shown", "H1 M10: not run (cap)", "- H1 M10: not run (cap)",
           "open reranker close to hosted: no", "- open reranker close to hosted: no", "H2 M14: not run (cap)", "MEMORY spend: $9.90", "H2 rented host inputs: chunks=1900 questions=340 customer documents=3",
           "- H2 rented host inputs: chunks=1900 questions=340 customer documents=3", "dictionary simulation: shown worse", "H2 hosted calls: reference lists and models"]
    second = KEYED + ("needs a cap line and exactly one spend line", "absent: found 1 line(s): H2 rented host: none")  # a second spend line; an inputs line without a rental
    for i, x in enumerate(t99):
        scenario("K21.2-%d" % i, "FAIL", second, "C5-1, C5-2: the finished record (local) next to %r, under the command of task 2" % x, cmds[2][1], files=f(t3() + [x]), **k)
        scenario("K21.2r-%d" % i, "FAIL", second, "C5-1, C5-2: the finished record (rented host) next to %r, under the command of task 2" % x, cmds[2][1], files=f(t3(**RENT) + [x]), **k)
    fin = t3()
    one = [("sum", fin, "licence rows checked: none"), ("egr", fin, "- egress rows checked: E1"), ("man", fin, "manifest in force: v1 sha256 %s files=2000" % HB), ("exp", fin, "export: chunks=1 sha256 " + HB),
           ("est", fin, "| MEMORY step 2 estimate | $0.01 |")]
    two = [("h1", fin, "H1 M10: not run (cap)"), ("h1b", fin, "- H1 M10: not run (cap)"), ("def", fin, "H1 default: recall@50=0.990 recall@100=0.990"), ("row", fin, "| H1 M2 | not run (cap) |")]
    later("21", "3", cmds[2][1], [(n + "1", l, x) for n, l, x in one] + [(n + "2", l, x) for n, l, x in two] + [("closing", fin, "in-memory checks recorded: no")], f, **k)
    conf = [("conf", fin, CONF("overturned (re-measured)")), ("confb", fin, "- headroom confirmation: not made (cap)"), ("fexp", fin, "formal export: chunks=2 sha256 " + HB), ("status", fin, "| headroom status | confirmed |")]
    later("21", "1", cmds[0][1], conf, f, text=KEYED + ("does not hold: d == 1",), **k)
    scenario("C21.2-json", "FAIL", "does not hold: j50 == d50", "C5-2: the number file's default recall at 50 changed after plan 08.1-08, under the command of task 2", cmds[2][1], files=f(fin, h1j(0.95)), **k)
    scenario("C21.2-nojson", "FAIL", "08-in-memory.json", "the finished record without the number file, under the command of task 2", cmds[2][1], files={"08-in-memory.md": fin, **OPS("08"), **BENCH}, **k)
    scenario("C21.2-ops", "FAIL", "found 0 line(s): target ref8", "the finished record with an operations log that lacks the target line, under the command of task 2", cmds[2][1],
             files={**f(fin), "operations-08.1-08.md": ["header"]}, **k)
    scenario("H21.2-head", "FAIL", "with another value than the line the check reads", "a sentence that begins with a key: 'Headroom: the reading of H1'", cmds[2][1], files=f(["Headroom: the reading of H1"] + fin), **k)
    scenario("H21.2-pkg", "FAIL", "with another value than the line the check reads", "a package list whose item begins with a licence row id: '- M13: weights from the hub, revision pinned'", cmds[2][1],
             files=f(fin[:-1] + ["- M13: weights from the hub, revision pinned"] + fin[-1:]), **k)
    scenario("H21.1-conf", "FAIL", "with another value than the line the check reads", "a sentence that begins with the key of the confirmation line", cmds[0][1], files=f(["Headroom confirmation: see below"] + fin), **k)


if __name__ == "__main__":
    run()
    run8()
    sys.exit(finish())
