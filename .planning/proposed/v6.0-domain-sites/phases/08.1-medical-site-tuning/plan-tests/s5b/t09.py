from lib import *
from t02 import GOLD, OPS
from t07 import T7, VERDICT7

ST1 = [est("QUERY", 1, "0.00", "read", "vercel", 1, run="values-read"), act("QUERY", 1)]
ST2 = [est("QUERY", 2, "0.00", "read", "usage", 1, run="usage-read"), act("QUERY", 2)]
HEAD = lambda e1=True: reg() + [GOLD, "manifest in force: v2 sha256 %s files=2180" % HC, "baseline ref-a sha256: " + HA, "baseline ref-b sha256: " + HB, "QUERY cap approved: $3.00 (2026-12-01)",
                               "E3 evaluation use: allowed (2026-12-01)"] + (["E1 evaluation use: allowed (2026-11-29)"] if e1 else [])


def query(arms, e1=True):
    return HEAD(e1) + ST1 + ["QUERY owner start: 2026-12-10", "deployment values recorded: 41 names sha256 " + HA] + arms + ["deployment restored: yes"] + ST2 + ["QUERY spend: $2.10"]


def arm_ok(label, b="no difference shown"):
    return [probe(label), run_line(label), inj(label)] + readings(label, "shown better", b)


Q_ALL = query(arm_ok("V1") + arm_ok("L0", "shown worse") + arm_ok("L1", "shown worse"))
Q_MIX = query(arm_ok("V1") + [probe("L0"), run_line("L0", "no"), inj("L0"), "L0 first run invalid: stage not served", "L0 invalid: stage not served", "L1: not run (cap)"])
NOTS = ["%s: not run (owner decision)" % a for a in ("V1", "L0", "L1")]
Q_SKIP = HEAD() + ST1 + ["QUERY: not run (owner decision)"] + NOTS
Q_EGRESS = HEAD(False)[:-1] + ["QUERY: not run (egress decision)"] + ["%s: not run (egress decision)" % a for a in ("V1", "L0", "L1")]
NO_E3 = [l for l in EGRESS_OK if not l.startswith("E3 evaluation") and not l.startswith("E1 evaluation")]
T9 = {"07-tracer.md": T7 + VERDICT7}
J9 = {"runs": [num("V1"), num("L0"), num("L1")]}
JMIX = {"runs": [num("V1"), num("L0", False)]}
JEMPTY = {"runs": []}
PRICE = "L0 price of no egress: recall_at_10 -0.031 [-0.058, -0.004] mrr -0.022 [-0.047, +0.003]"
NM = "L0 price of no egress: not measured (invalid run)"
LAT = ["latency %s: inside budgets" % a for a in ("V1", "L0", "L1")]


def run():
    DEFAULT_FILES.update(T9)
    c = command("09", 1)
    f = lambda r, j=J9: {"09-query-arms.md": r, "09-query-arms.json": j, **OPS("09")}
    scenario("09.1-t", "PASS", "ok one", "three valid arms with both readings, each below its probe, seven figures each", c, files=f(Q_ALL))
    scenario("09.1-t2", "PASS", "ok one", "valid, invalid with its line, not run (cap)", c, files=f(Q_MIX, JMIX))
    scenario("09.1-skip", "PASS", "ok calc", "QUERY not run (owner decision), three not-run lines, empty number file", c, files=f(Q_SKIP, JEMPTY))
    scenario("09.1-skip2", "PASS", "ok calc", "QUERY not run (egress decision): the register holds no allowed E3 line", c, files=f(Q_EGRESS, JEMPTY), egress=NO_E3)
    scenario("09.1-B4", "FAIL", "valid=no without its line", "B4: L0 valid=no with no reading and no outcome line", c, files=f(drop(Q_MIX, "L0 invalid"), JMIX))
    scenario("09.1-A6", "FAIL", "a run line and a not-run line together", "A6: L1 with a run line and a not-run line", c, files=f(Q_ALL + ["L1: not run (cap)"]))
    scenario("09.1-A6b", "FAIL", "needs one reading", "a valid arm without its reading against REF-A", c, files=f([l for l in Q_ALL if l != "L1 vs REF-A recall_at_10: shown better"]))
    scenario("09.1-skipf", "FAIL", "V1 has a run line", "the not-run outcome claimed while V1 has a run line", c, files=f(HEAD() + ST1 + ["QUERY: not run (owner decision)"] + arm_ok("V1") + NOTS[1:], {"runs": [num("V1")]}))
    scenario("09.1-R11", "FAIL", "no 'QUERY owner start:", "R0-11: runs recorded with no owner start", c, files=f(drop(Q_ALL, "QUERY owner start")))
    scenario("09.1-R04", "FAIL", "E1 evaluation use", "R0-4: V1 ran, the record has no allowed E1 line", c, files=f(query(arm_ok("V1") + arm_ok("L0") + arm_ok("L1"), e1=False)))
    q_eg = query(["V1: not run (egress decision)"] + arm_ok("L0", "shown worse") + arm_ok("L1", "shown worse"), e1=False)
    scenario("09.1-t3", "PASS", "ok one", "V1 not run (egress decision), the two local arms ran", c, files=f(q_eg, {"runs": [num("L0"), num("L1")]}), egress=[l for l in EGRESS_OK if not l.startswith("E1 evaluation")])
    scenario("09.1-base", "FAIL", "differs from its source", "a baseline hash that differs from the tracer's", c, files=f([l.replace(HB, HC) if l.startswith("baseline ref-b") else l for l in Q_ALL]))
    scenario("09.1-st", "FAIL", "no estimate line", "st4: the usage read with no step lines", c, files=f(drop(Q_ALL, "QUERY step 2")))
    other = swap(Q_ALL, "golden_sha256=" + HA, "golden_sha256=" + HC)
    scenario("09.1-R08", "FAIL", "does not carry the golden hash and the item count of REF-B.1", "A1: three arms with one manifest that is not the tracer's", c, files=f(other, {"runs": [num(a, golden=HC) for a in ("V1", "L0", "L1")]}))
    caps4 = swap(DEFAULT_FILES["01-decisions.md"], "QUERY cap approved: $3.00", "QUERY cap approved: $2.00")
    scenario("09.1-R05", "FAIL", "not a copy of the decisions record's cap line", "A2: the QUERY cap of the record is not the decisions record's", c, files={**f(Q_ALL), "01-decisions.md": caps4})
    refused = swap(Q_ALL, "E1 evaluation use: allowed (2026-11-29)", "E1 evaluation use: refused (2026-12-07)")
    scenario("09.1-R04b", "FAIL", "V1 ran although E1 does not read", "A3: V1 ran although the register's last E1 line reads refused", c, files=f(refused), egress=EGRESS_OK + ["E1 evaluation use: refused (2026-12-07)"])
    # check 3: E5, E14, C6, skip class
    swapped = query([probe("V1"), probe("L0"), run_line("V1"), inj("V1")] + readings("V1") + [run_line("L0"), inj("L0")] + readings("L0", "shown better", "shown worse") + arm_ok("L1", "shown worse"))
    scenario("09.1-E5a", "FAIL", "V1: the run line does not lie below the probe line", "E5: the V1 run was made after the deployment moved to L0 (probe order)", c, files=f(swapped))
    noprobe = [l for l in Q_ALL if l != probe("L1")]
    scenario("09.1-E5b", "FAIL", "L1: the run line does not lie below the probe line", "E5: L1 ran with no probe line of its own", c, files=f(noprobe))
    above = [l for l in Q_ALL if l != probe("V1")]
    at = above.index(inj("V1"))
    scenario("09.1-E5c", "FAIL", "V1: the run line does not lie below the probe line", "E5: the V1 run line above its own probe line", c, files=f(above[:at] + [probe("V1")] + above[at:]))
    scenario("09.1-E14a", "FAIL", "absent: found 1 line", "E14: the full run lines next to 'QUERY: not run (owner decision)'", c, files=f(Q_ALL + ["QUERY: not run (owner decision)"]))
    scenario("09.1-E14b", "FAIL", "a line of the full branch is present", "class A3: not run, with a probe line and the recorded values", c, files=f(Q_SKIP + ["deployment values recorded: 41 names sha256 " + HA, probe("V1")], JEMPTY))
    scenario("09.1-E14c", "FAIL", "a line of the full branch is present", "class A3: not run, with a spend line", c, files=f(Q_SKIP + ["QUERY spend: $0.00"], JEMPTY))
    scenario("09.1-E14d", "FAIL", "does not hold: eg == 0 or e3 == 0", "E12 class: 'egress decision' claimed although the register allows E3", c, files=f(HEAD() + ["QUERY: not run (egress decision)"] + ["%s: not run (egress decision)" % a for a in ("V1", "L0", "L1")], JEMPTY))
    scenario("09.1-E14e", "FAIL", "not the last one of the egress register", "'egress decision' with the E3 copy left out although the register allows E3", c, files=f(Q_EGRESS, JEMPTY))
    scenario("09.1-C6a", "FAIL", "lacks one of recall_at_10", "C6: a valid arm's entry without the seven figures", c, files=f(Q_ALL, {"runs": [num(a, figures=False) for a in ("V1", "L0", "L1")]}))
    scenario("09.1-C6b", "FAIL", "number file missing", "C6: not run, and no number file", c, files=f(Q_SKIP, None))
    scenario("09.1-C6c", "FAIL", "does not equal the run line", "B4: the number file lacks the L0 run", c, files=f(Q_ALL, {"runs": [num("V1"), num("L1")]}))
    early = drop(Q_ALL, "QUERY spend")
    at = early.index("QUERY owner start: 2026-12-10")
    scenario("09.1-E10", "FAIL", "lies above", "E10: the spend line written before the runs and the usage read", c, files=f(early[:at + 1] + ["QUERY spend: $2.10"] + early[at + 1:]))

    c = command("09", 2)

    def s9(ident, want, text, what, record, number, price_lines, **kw):
        body = EGRESS_OK + ["L0 against REF-B: 2026-12-10, record eval/reports/phase-08.1-live/09-query-arms.md"] + price_lines
        scenario(ident, want, text, what, c, files={"09-query-arms.md": record, "09-query-arms.json": number}, egress=body, **kw)

    END = LAT + [PRICE, "query-side arms recorded"]
    s9("09.2-t", "PASS", "ok one", "runs match the number file; the price of no egress copied to the register", Q_ALL + END, J9, [PRICE])
    s9("09.2-t2", "PASS", "ok one", "L0 invalid: the price reads not measured", Q_MIX + LAT[:1] + [NM, "query-side arms recorded"], JMIX, [NM])
    s9("09.2-B4a", "FAIL", "does not equal the run line", "B4: the number file lacks the L0 run", Q_ALL + END, {"runs": [num("V1"), num("L1")]}, [PRICE])
    s9("09.2-B4b", "FAIL", "does not equal the run line", "B4: the number file calls an invalid run valid", Q_MIX + LAT[:1] + [NM, "query-side arms recorded"], {"runs": [num("V1"), num("L0", True)]}, [NM])
    s9("09.2-price", "FAIL", "valid=yes is required", "price numbers although L0 is not valid", Q_MIX + LAT[:1] + [PRICE, "query-side arms recorded"], JMIX, [PRICE])
    nr = NM.replace("invalid run", "not run")
    s9("09.2-nm", "FAIL", "excludes a line", "'not measured' although L0 has a reading against REF-B", Q_ALL + LAT + [nr, "query-side arms recorded"], J9, [nr])
    s9("09.2-copy", "FAIL", "differs from its source", "the register's price line differs from the record's", Q_ALL + END, J9, [PRICE.replace("-0.031", "-0.013")])
    scenario("09.2-skip", "PASS", "ok skipped", "QUERY not run (owner decision)", c, files={"09-query-arms.md": Q_SKIP, "09-query-arms.json": JEMPTY})
    s9("09.2-R08", "FAIL", "does not carry the golden hash and the item count of REF-B.1", "A1: the same through task 2", other + END, {"runs": [num(a, golden=HC) for a in ("V1", "L0", "L1")]}, [PRICE])
    s9("09.2-E14", "FAIL", "absent: found 1 line", "E14: the closing line next to 'QUERY: not run (owner decision)'", Q_ALL + END + ["QUERY: not run (owner decision)"], J9, [PRICE])
    s9("09.2-A3", "FAIL", "a line of the full branch is present", "class A3: not run, with a price line and the closing line", Q_SKIP + [NM.replace("invalid run", "not run"), "query-side arms recorded"], JEMPTY, [NM.replace("invalid run", "not run")])
    s9("09.2-lat", "FAIL", "needs a line", "a valid arm without its latency line", Q_ALL + LAT[:2] + [PRICE, "query-side arms recorded"], J9, [PRICE])
    s9("09.2-E5", "FAIL", "the run line does not lie below the probe line", "E5 through task 2", swapped + END, J9, [PRICE])
    s9("09.2-C6", "FAIL", "lacks one of recall_at_10", "C6 through task 2: no figures in the number file", Q_ALL + END, {"runs": [num(a, figures=False) for a in ("V1", "L0", "L1")]}, [PRICE])


if __name__ == "__main__":
    run()
    sys.exit(finish())
