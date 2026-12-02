from lib import *
from t02 import OPS
from t08 import *

# Plan 08.1-23 (gates amendment paragraph 29 as revised on 2026-12-02, owner decision D-53): the steps of the embedder
# screen (11 to 14 of label MEMORY), after plan 08.1-21, and the usage read with the one spend line of the label.
BENCH = {"06-benchmark.md": ["manifest in force: v1 sha256 %s files=2180" % HC]}
B = t3(tail=False)  # the record as plan 08.1-21 leaves it: no line of the screen, no usage read, no spend line
LIMIT = "screen latency limit: p95 200 ms (chat embed stage)"
S12 = lambda rows="e3+e1+e5", n=813: [ES(12, "screen-latency", rows, "0.01", n), OSO(12, "2026-12-09")]


def run():
    f = lambda r, j=None: {"08-in-memory.md": r, "08-in-memory.json": h1j() if j is None else j, **OPS("08"), **BENCH}
    k = dict(licence=LIC8)
    no_e1r = [l for l in EGRESS_OK if not l.startswith("E1 evaluation")] + ["E1 evaluation use: refused (2026-12-02)"]
    c = command("23", 1)
    scenario("23.1-t", "PASS", "ok calc", "the screen of three candidates, the latency with its hosts, the challenger M10 inside 200 ms and the runner-up M2, both backbone readings", c, files=f(B + SCR), **k)
    scenario("23.1-t2", "PASS", "ok skipped", "the owner did not start step 11: the one not-run line", c, files=f(B + NOSCR()), **k)
    scenario("23.1-skip", "PASS", "ok skipped", "plan 08.1-08 ended without a run: nothing is added", c, files={"08-in-memory.md": SKIP8, **OPS("08"), **BENCH}, **k)
    slow = screen(lat=S12() + [LAT("default", 260), LAT("M10", 300), LAT("M2", 1500, 550), LIMIT, act("MEMORY", 12, "0.01")], challenger="none", runner="none")
    scenario("23.1-t3", "PASS", "ok calc", "M10 shown better and slower than 200 ms: no challenger, no runner-up", c, files=f(B + slow), **k)
    rel = screen(lat=S12() + [LAT("default", 260), LAT("M10", 240), LAT("M2", 1500, 550), LIMIT, act("MEMORY", 12, "0.01")], challenger="none", runner="none")
    scenario("23.1-t7", "PASS", "ok calc", "M10 at 240 ms beside a default model at 260 ms: above the registered 200 ms, so no challenger (the limit is relative to no other model)", c, files=f(B + rel), **k)
    scenario("23.1-lim1", "FAIL", "does not hold: (ch == 1) == (b == 1 and w == 0", "M10 at 240 ms named challenger because the default model's own p95 is 260", c, files=f(B + swap(rel, "screen challenger: none", "screen challenger: M10")), **k)
    nolat = screen(lat=NOLAT(), challenger="none", runner="none")
    scenario("23.1-t4", "PASS", "ok calc", "the owner did not start the latency step: no limit line, no challenger", c, files=f(B + nolat), **k)
    nom2 = screen(m2="screen M2: not run (cap)", lat=S12("e3+e1", 542) + [LAT("default", 260), LAT("M10", 190), LIMIT, act("MEMORY", 12, "0.01")], runner="none")
    scenario("23.1-t5", "PASS", "ok calc", "M2 left out by the cap: no latency line of M2, no runner-up", c, files=f(B + nom2), **k)
    short = screen(lite=["backbone lite: not run (owner decision)"], k75=["backbone K75: not run (cap)"])
    scenario("23.1-t6", "PASS", "ok calc", "the lighter reranker not started and depth 75 stopped by the cap: their not-run lines, no step line", c, files=f(B + short), **k)
    worse = screen(m10=SCRX("M10", "0.905", "0.800", "0.700", "0.941", VS("shown better", NDS, "shown worse")))
    scenario("23.1-ch1", "FAIL", "does not hold: (ch == 1) == (b == 1 and w == 0", "the challenger named although one reading of M10 reads shown worse", c, files=f(B + worse), **k)
    scenario("23.1-ch2", "FAIL", "does not hold: (ch == 1) == (b == 1 and w == 0", "no challenger although M10 is shown better, never worse and inside 200 ms", c, files=f(B + screen(challenger="none", runner="none")), **k)
    scenario("23.1-ch3", "FAIL", "does not hold: (ch == 1) == (b == 1 and w == 0", "the challenger named although M10 is slower than 200 ms", c, files=f(B + swap(slow, "screen challenger: none", "screen challenger: M10")), **k)
    scenario("23.1-ch4", "FAIL", "does not hold: (ch == 1) == (b == 1 and w == 0", "the challenger named although the latency of M10 was not measured", c, files=f(B + swap(nolat, "screen challenger: none", "screen challenger: M10")), **k)
    far = screen(m2=SCRX("M2", "0.880", "0.795", "0.750", "0.915", VS(NDS, NDS, "shown better")))
    scenario("23.1-ru1", "FAIL", "does not hold: (ru == 1) == (ch == 1 and r2 >= 0 and r2 >= r10 - 0.02)", "the runner-up named although M2 is 0.025 below M10", c, files=f(B + far), **k)
    scenario("23.1-ru2", "FAIL", "does not hold: (ru == 1) == (ch == 1 and r2 >= 0 and r2 >= r10 - 0.02)", "no runner-up although M2 is within the band of the challenger", c, files=f(B + screen(runner="none")), **k)
    scenario("23.1-lim2", "FAIL", "found 0 line(s): screen latency limit", "a limit line with another number than the registered 200", c, files=f(B + swap(SCR, LIMIT, "screen latency limit: p95 260 ms (chat embed stage)")), **k)
    scenario("23.1-lim3", "FAIL", "found 0 line(s): screen latency limit", "the limit line in the form of the first registration (no word of the budget)", c, files=f(B + swap(SCR, LIMIT, "screen latency limit: p95 200 ms")), **k)
    scenario("23.1-host1", "FAIL", "needs a line in 08-in-memory.md: screen latency M10", "the latency of M10 measured against another host than its registered row", c, files=f(B + swap(SCR, LAT("M10", 190), LAT("M10", 190).replace("host=E1", "host=E3"))), **k)
    scenario("23.1-host2", "FAIL", "found 0 line(s): screen latency default", "a latency line that names no host", c, files=f(B + swap(SCR, LAT("default", 260), LAT("default", 260).replace(" host=E3", ""))), **k)
    scenario("23.1-R11", "FAIL", "an actual line without the step's own line", "D-39: the rerank requests of the screen with no MEMORY step 11 owner start", c, files=f(B + drop(SCR, "MEMORY step 11 owner start")), **k)
    scenario("23.1-A3", "FAIL", "a line of the full branch is present", "the screen not run, with a screen line beside it", c, files=f(B + NOSCR("cap") + [SCRX("default", "0.880", "0.790", "0.720", "0.912")]), **k)
    scenario("23.1-E14", "FAIL", "absent: found 1 line", "the screen recorded next to its not-run line", c, files=f(B + SCR + NOSCR()), **k)
    nostep = screen(k75=[BB("K75", "K50"), RCALLS("K75", 30600)])
    scenario("23.1-k75", "FAIL", "MEMORY step 14: no estimate line", "depth 75 with numbers and no line of step 14", c, files=f(B + nostep), **k)
    scenario("23.1-k75b", "FAIL", "a line of the full branch is present", "depth 75 not run, with its requests line", c, files=f(B + screen(k75=["backbone K75: not run (cap)", RCALLS("K75", 30600)])), **k)
    scenario("23.1-json", "FAIL", "does not hold: jd == rd", "the number file's default recall is not the record's", c, files=f(B + SCR, dict(h1j(), screen=[dict(SCRJ[0], recall_at_10=0.5)] + SCRJ[1:])), **k)
    scenario("23.1-nojson", "FAIL", "screen", "the screen recorded without its entries in the number file", c, files=f(B + SCR, {"h1": h1j()["h1"]}), **k)
    m4 = t3(tail=False, base=t2(models=["H1 M10: not run (egress decision)"] + H1ALL[1:]))
    scenario("23.1-h1", "FAIL", "needs a line in 08-in-memory.md: H1 M10:", "M10 has numbers in the screen although it did not run in H1", c, files=f(m4 + SCR, h1j(labels=("M2", "M1", "M4"))), **k)
    scenario("23.1-lat", "FAIL", "needs a line in 08-in-memory.md: screen latency M2", "M2 has numbers and no latency line", c, files=f(B + drop(SCR, "screen latency M2")), **k)
    scenario("23.1-two", "FAIL", KEYED, "two challenger lines", c, files=f(B + SCR + ["screen challenger: none"]), **k)
    scenario("23.1-ord", "FAIL", "order: a line of", "the screen written above the closing line of plan 08.1-21", c, files=f(B[:-1] + SCR + B[-1:]), **k)
    scenario("23.1-egr", "FAIL", "does not read 'evaluation use: allowed'", "the screen ran although row E1 reads refused", c, files=f(t3(tail=False, base=t2(base=t1(egr=COPY_E(no_e1r)))) + SCR), egress=no_e1r, **k)
    scenario("23.1-A4", "FAIL", "a product path differs", "A4: a committed product change", c, repo="prod", files=f(t3(tail=False, base=t2(base=t1(repo="prod"))) + SCR), **k)

    # task 2: the usage read (step 8), the one spend line of the label, the closing line
    c = command("23", 2)
    scenario("23.2-t", "PASS", "ok order", "the screen recorded, the usage read started by the owner, one spend line below every actual line, the record closed", c, files=f(t3()), **k)
    scenario("23.2-t2", "PASS", "ok order", "the screen was not run: the label is closed all the same", c, files=f(t3(scr=NOSCR(), spend="1.86")), **k)
    scenario("23.2-skip", "PASS", "ok skipped", "MEMORY not run (owner decision): no usage read, no spend line", c, files={"08-in-memory.md": SKIP8, **OPS("08"), **BENCH}, **k)
    full = t3()
    at = full.index(E7L[0])
    raised = full[:at] + ["MEMORY cap approved: $8.00 (2026-12-09)"] + swap(full[at:], "MEMORY spend: $1.90", "MEMORY spend: $6.50")
    scenario("23.2-t3", "PASS", "ok order", "a higher cap line from the owner's dated word above the usage read: the spend is read against the last cap line", c, files=f(raised), **k)
    scenario("23.2-cap", "FAIL", "above the cap", "MEMORY spend above the cap", c, files=f(t3(spend="6.01")), **k)
    scenario("23.2-sum", "FAIL", "add up to more than the spend line", "MEMORY spend below the sum of the label's actual lines", c, files=f(t3(spend="1.00")), **k)
    moved = [l for l in full if l != "MEMORY spend: $1.90"]
    cut = moved.index(E7L[0])
    scenario("23.2-E10", "FAIL", "lies above", "E10: the spend line written before the usage read", c, files=f(moved[:cut] + ["MEMORY spend: $1.90"] + moved[cut:]), **k)
    scenario("23.2-R14", "FAIL", "above the cap", "a rental in plan 08.1-21 took the label above its cap", c, files=f(swap(swap(t3(**RENT), act("MEMORY", 6, "1.20"), act("MEMORY", 6, "4.90")), "MEMORY spend: $3.20", "MEMORY spend: $6.90")), **k)
    scenario("23.2-F3", "FAIL", "add up to more than the spend line", "the spend line leaves out the formal H1 run of step 10", c, files=f(t3(conf=formal(actual="0.50"), spend="1.90"), h1fj()), **k)
    scenario("23.2-two", "FAIL", "needs a cap line and exactly one spend line", "a second spend line", c, files=f(full + ["MEMORY spend: $9.90"]), **k)
    scenario("23.2-R11", "FAIL", "an actual line without the step's own line", "D-39: the usage read with no MEMORY step 8 owner start", c, files=f(drop(full, "MEMORY step 8 owner start")), **k)
    scenario("23.2-end", "FAIL", "found 0 line(s): in-memory record closed", "the spend line without the closing line", c, files=f(full[:-1]), **k)
    scenario("23.2-nospend", "FAIL", "needs a cap line and exactly one spend line", "the record closed without a spend line", c, files=f(drop(full, "MEMORY spend")), **k)
    early = [l for l in full if l not in E7L]
    here = early.index("embedder screen recorded")
    scenario("23.2-early", "FAIL", "order: a line of", "the usage read made before the screen had ended", c, files=f(early[:here] + E7L + early[here:]), **k)
    scenario("23.2-21", "FAIL", "found 0 line(s): in-memory checks recorded", "the label closed although plan 08.1-21 has not ended", c, files=f(drop(full, "in-memory checks recorded")), **k)
    scenario("23.2-A3", "FAIL", "a line of the full branch is present", "class A3: not run, with a spend line", c, files={"08-in-memory.md": SKIP8 + ["MEMORY spend: $0.00"], **OPS("08"), **BENCH}, **k)
    scenario("23.2-A3b", "FAIL", "absent: found 1 line", "class A3: the closed record next to 'MEMORY: not run (owner decision)'", c, files=f(full + ["MEMORY: not run (owner decision)"]), **k)


def run8():
    """C5-2 for plan 08.1-23: both commands on the finished record of the label."""
    cmds = [(str(n), command("23", n)) for n in (1, 2)]
    f = lambda r, j=None: {"08-in-memory.md": r, "08-in-memory.json": h1j() if j is None else j, **OPS("08"), **BENCH}
    k = dict(licence=LIC8)
    finished("23", cmds, [("screen", "the screen recorded and the label closed", dict(files=f(t3()), **k)),
                          ("noscreen", "the owner did not start the screen; the label closed", dict(files=f(t3(scr=NOSCR(), spend="1.86")), **k)),
                          ("rent", "after a rental in plan 08.1-21", dict(files=f(t3(**RENT)), **k)),
                          ("formal", "after a re-measured headroom reading", dict(files=f(t3(conf=formal(), spend="1.95"), h1fj()), **k)),
                          ("skip", "the owner did not start the H1 run", dict(files={"08-in-memory.md": SKIP8, **ops_log("08"), **BENCH}, **k))])
    fin = t3()
    later("23", "1", cmds[0][1], [("ch", fin, "screen challenger: none"), ("lim", fin, "- screen latency limit: p95 260 ms (chat embed stage)"), ("end", fin, "embedder screen: not run (cap)")], f, text=KEYED + ("absent: found 1 line", "a line of the full branch is present"), **k)
    later("23", "2", cmds[1][1], [("spend", fin, "MEMORY spend: $9.90"), ("closed", fin, "in-memory record closed: no")], f, text=KEYED + ("needs a cap line and exactly one spend line",), **k)
