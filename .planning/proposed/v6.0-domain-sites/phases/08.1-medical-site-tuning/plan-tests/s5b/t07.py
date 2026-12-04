from lib import *
from t02 import readme, GOLD, OPS


def stab(ref, same="identical", r10="0.000000", n=0, line="stable"):
    return [
        "%s run-to-run: %s" % (ref, same),
        "%s spread: recall_at_5=0.000000 recall_at_10=%s mrr=0.000000 correct_refusal_rate=0.000000 false_refusal_rate=0.000000" % (ref, r10),
        "%s items differing between runs: %s of 476" % (ref, n),
        "%s stability: %s" % (ref, line),
    ]


DEP7 = [probe("DEP"), run_line("DEP")] + readings("DEP", "shown better", "shown worse")
DEPN = num("DEP", figures=False)  # the control's run entry: the five fields, no figures of G13-3


def no_dep(lines, reason="owner decision"):
    """The record with the control not run: its one not-run line in place of its probe, run, reading and latency lines."""
    return [l for l in lines if not l.startswith(("DEP ", "latency DEP"))] + ["DEP: not run (%s)" % reason]


def tracer(repo="base"):
    lines = reg(repo) + [GOLD, "manifest in force: v2 sha256 %s files=2180" % HC, "TRACER cap approved: $5.00 (2026-12-01)", "E1 evaluation use: allowed (2026-11-29)", "E3 evaluation use: allowed (2026-12-01)",
                         est("TRACER", 1, "0.00", "read", "vercel", 1, run="values-read"), act("TRACER", 1), "TRACER owner start: 2026-12-08", "deployment values recorded: 41 names sha256 " + HA]
    for ref in ("REF-A", "REF-B", "V0"):
        lines.append(probe(ref))
        for label in R7:
            if label.split(".")[0] == ref:
                lines.append(run_line(label))
                if ref != "REF-A":
                    lines.append(inj(label))
    lines += DEP7  # the control (G07-9; gates amendment paragraph 29): one run after V0, no injection line
    lines += stab("REF-A") + stab("REF-B", "differs", "0.004000", 3) + ["baseline ref-a sha256: " + HA, "baseline ref-b sha256: " + HB] + readings("V0", "shown better", "no difference shown")
    return lines + ["deployment restored: yes", est("TRACER", 2, "0.00", "read", "usage", 1, run="usage-read"), act("TRACER", 2), "measured cost per run: embeddings $0.01 rerank $0.70", "TRACER spend: $3.10"]


T7 = tracer()
IDENT = {"mean_diff_recall_at_5": 0.01, "mean_diff_mrr": -0.005, "mean_diff_correct_refusal_rate": 0.0, "mean_diff_false_refusal_rate": 0.012}  # G07-5: the four other overall mean paired differences of V0
J7 = {"runs": [dict(num(label), **(IDENT if label == "V0" else {})) for label in R7] + [DEPN]}
J7N = {"runs": J7["runs"][:-1]}  # the number file when the control did not run
README7 = {"README.md": readme()}
VERDICT7 = ["stable manifest: yes", "V0 identity with REF-B: equal within band", "latency REF-A: inside budgets", "latency REF-B: inside budgets", "latency V0: inside budgets", "latency DEP: inside budgets",
            "REF-B.1 vs REF-A recall_at_10: shown better", "tracer: pass"]
SKIP7 = reg("base") + ["TRACER cap approved: $5.00 (2026-12-01)", est("TRACER", 1, "0.00", "read", "vercel", 1, run="values-read"), act("TRACER", 1), "TRACER: not run (owner decision)"] + ["%s: not run (owner decision)" % l for l in R7 + ["DEP"]]
JEMPTY = {"runs": []}


def run():
    ca, cb = command("07", 1, 0), command("07", 1, 1)
    fa = lambda r: {"07-tracer.md": r, **OPS("07")}
    fb = lambda r, j=J7: {"07-tracer.md": r, "07-tracer.json": j, **README7, **OPS("07")}
    scenario("07.1a-t", "PASS", "ok calc", "seven valid runs under the owner's start, each below its state's probe", ca, files=fa(T7))
    scenario("07.1b-t", "PASS", "ok one", "stability lines, number file with V0's seven figures, baselines, restore", cb, files=fb(T7))
    scenario("07.1a-skip", "PASS", "ok run", "TRACER not run (owner decision): seven not-run lines", ca, files=fa(SKIP7))
    scenario("07.1b-skip", "PASS", "ok runs", "TRACER not run: the number file exists and is empty", cb, files=fb(SKIP7, JEMPTY))
    scenario("07.1a-B6a", "FAIL", "REF-A.2: no run line", "B6: the REF-A.2 run line missing", ca, files=fa(drop(T7, "REF-A.2 run")))
    scenario("07.1a-B6b", "FAIL", "REF-B.2: no well-formed", "B6: REF-B.2 without its injection count line", ca, files=fa(drop(T7, "REF-B.2 injection")))
    scenario("07.1a-B6c", "FAIL", "manifest_mismatch", "R0-8: REF-B.2 with another item count", ca, files=fa([l.replace("items=476", "items=475") if l.startswith("REF-B.2 run") else l for l in T7]))
    scenario("07.1a-inj", "FAIL", "absent: found 1", "an injection line for a REF-A run", ca, files=fa(T7 + [inj("REF-A.1")]))
    t_a7 = [l.replace("valid=yes", "valid=no") if l.startswith("V0 run") else l for l in T7 if not l.startswith("V0 vs")] + ["V0 invalid: stage not served"]
    scenario("07.1a-A7", "FAIL", "valid=yes is required", "A7: V0 valid=no with its registered invalid line", ca, files=fa(t_a7))
    scenario("07.1a-R11", "FAIL", "no 'TRACER owner start:", "R0-11: runs recorded with no owner start", ca, files=fa(drop(T7, "TRACER owner start")))
    moved = drop(T7, "TRACER owner start") + ["TRACER owner start: 2026-12-08"]
    scenario("07.1a-R11b", "FAIL", "lies above the owner start line", "R0-11: the owner start written after the runs", ca, files=fa(moved))
    scenario("07.1a-R04", "FAIL", "not the last one of the egress register", "R0-4: the register's last E1 line reads refused", ca, files=fa(T7), egress=EGRESS_OK + ["E1 evaluation use: refused (2026-12-07)"])
    scenario("07.1a-A3", "FAIL", "a private file is tracked", "A3: truthful tracer record, a private file tracked", ca, repo="priv", files=fa(T7))
    scenario("07.1a-st", "FAIL", "no estimate line", "st4: the usage read with no step lines", ca, files=fa(drop(T7, "TRACER step 2")))
    caps4 = swap(DEFAULT_FILES["01-decisions.md"], "TRACER cap approved: $5.00", "TRACER cap approved: $4.00")
    scenario("07.1a-R05", "FAIL", "not a copy of the decisions record's cap line", "A2: the TRACER cap of the record is not the decisions record's", ca, files={**fa(T7), "01-decisions.md": caps4})
    scenario("07.1a-R04b", "FAIL", "does not read 'evaluation use: allowed'", "A3: the record copies a refused E1 line and the tracer ran", ca,
             files=fa(swap(T7, "E1 evaluation use: allowed (2026-11-29)", "E1 evaluation use: refused (2026-12-07)")), egress=EGRESS_OK + ["E1 evaluation use: refused (2026-12-07)"])
    scenario("07.1b-W3a", "FAIL", "spread line", "W3: no spread line for REF-B", cb, files=fb(drop(T7, "REF-B spread")))
    scenario("07.1b-W3b", "FAIL", "'identical' with a spread above zero", "W3: REF-B built 'identical' with a spread above zero", cb, files=fb(swap(T7, "REF-B run-to-run: differs", "REF-B run-to-run: identical")))
    unst = [l.replace("recall_at_10=0.004000", "recall_at_10=0.010000") if l.startswith("REF-B spread") else l for l in T7]
    scenario("07.1b-W3c", "FAIL", "does not follow from the spread line", "W3: a spread of 0.010000 recorded stable", cb, files=fb(unst))
    unst_ok = swap(unst, "REF-B stability: stable", "REF-B stability: unstable (recall_at_10)")
    scenario("07.1b-t2", "PASS", "ok one", "REF-B recorded unstable: a measured property, not a failure", cb, files=fb(unst_ok))
    scenario("07.1b-json", "FAIL", "does not equal the run line", "the number file lacks the REF-A.2 run", cb, files=fb(T7, {"runs": [num(l) for l in R7 if l != "REF-A.2"] + [DEPN]}))
    scenario("07.1b-rest", "FAIL", "deployment restored: yes", "the deployment not restored", cb, files=fb(drop(T7, "deployment restored")))
    # check 3: class A3/E14 (skip), E5 (probe order), S7 (six places), C6 (figures, number file in every end state), E13
    scenario("07.1a-A3a", "FAIL", "a line of the full branch is present", "class A3: not run, with a probe line and 'deployment values recorded:'", ca, files=fa(SKIP7 + ["deployment values recorded: 41 names sha256 " + HA, probe("REF-A")]))
    scenario("07.1a-A3b", "FAIL", "absent: found 1 line", "class E14: the full set next to the not-run line", ca, files=fa(T7 + ["TRACER: not run (owner decision)"]))
    scenario("07.1a-A3c", "FAIL", "no run line and no not-run line", "not run, without the not-run lines of the seven labels", ca, files=fa(SKIP7[:-8]))
    scenario("07.1a-A3d", "FAIL", "a line of the full branch is present", "class A3: not run, with 'tracer: pass'", ca, files=fa(SKIP7 + ["tracer: pass"]))
    scenario("07.1a-A3e", "FAIL", "a line of the full branch is present", "class A3: not run, with a spend line and the measured cost", ca, files=fa(SKIP7 + ["measured cost per run: embeddings $0.01 rerank $0.70", "TRACER spend: $0.00"]))
    above = [l for l in T7 if l != probe("REF-B")]
    at = above.index(run_line("REF-B.2"))
    above = above[:at] + [probe("REF-B")] + above[at:]
    scenario("07.1a-E5a", "FAIL", "REF-B.1: the run line does not lie below the probe line", "E5: REF-B.1 run above the probe line of its own state", ca, files=fa(above))
    scenario("07.1a-E5b", "FAIL", "V0: the run line does not lie below the probe line", "E5: the V0 probe line missing", ca, files=fa([l for l in T7 if l != probe("V0")]))
    allfirst = [l for l in T7 if " probe: " not in l]
    at = allfirst.index(run_line("REF-A.1"))
    allfirst = allfirst[:at] + [probe("REF-A"), probe("REF-B"), probe("V0")] + allfirst[at:]
    scenario("07.1a-E5c", "FAIL", "the run line does not lie below the probe line", "E5: the three probe lines written together above all runs", ca, files=fa(allfirst))
    scenario("07.1a-E5d", "FAIL", "malformed 'REF-A probe:", "a probe line without its hash and stages", ca, files=fa(swap(T7, probe("REF-A"), "REF-A probe: done")))
    scenario("07.1a-E13a", "FAIL", "does not hold: spend >= emb", "E13: spend $0.00 against a measured cost per run of $0.01", ca, files=fa(swap(swap(T7, "rerank $0.70", "rerank $0.00"), "TRACER spend: $3.10", "TRACER spend: $0.00")))
    scenario("07.1a-E13b", "FAIL", "does not hold: spend >= 7 * emb + 4 * rr - 0.11", "E13: a spend below the seven runs' measured cost", ca, files=fa(swap(T7, "TRACER spend: $3.10", "TRACER spend: $1.00")))
    early = drop(T7, "TRACER spend")
    at = early.index("TRACER owner start: 2026-12-08")
    scenario("07.1a-E10", "FAIL", "lies above", "E10: the spend line written before the usage read", ca, files=fa(early[:at + 1] + ["TRACER spend: $3.10"] + early[at + 1:]))
    scenario("07.1b-S7a", "FAIL", "exactly six decimal places", "S7: spread values with three places", cb, files=fb([l.replace("0.000000", "0.000").replace("0.004000", "0.004") if " spread: " in l else l for l in T7]))
    s7 = [l.replace("recall_at_10=0.004000", "recall_at_10=0.007") if l.startswith("REF-B spread") else l for l in T7]
    scenario("07.1b-S7b", "FAIL", "exactly six decimal places", "S7: a spread of 0.007 (three places) written next to 'stable'", cb, files=fb(s7))
    scenario("07.1b-S7c", "FAIL", "does not follow from the spread line", "S7: a spread of 0.006667 recorded stable (3 x 0.006667 is above 0.02)", cb, files=fb([l.replace("recall_at_10=0.004000", "recall_at_10=0.006667") if l.startswith("REF-B spread") else l for l in T7]))
    scenario("07.1b-S7d", "PASS", "ok one", "a spread of 0.006666 is stable (3 x 0.006666 is at most 0.02)", cb, files=fb([l.replace("recall_at_10=0.004000", "recall_at_10=0.006666") if l.startswith("REF-B spread") else l for l in T7]))
    scenario("07.1b-C6a", "FAIL", "lacks one of recall_at_10", "C6: the V0 entry without the seven figures", cb, files=fb(T7, {"runs": [num(l, figures=False) for l in R7] + [DEPN]}))
    bad = [num(l) for l in R7]
    bad[-1] = dict(bad[-1], p50_ms=2500)
    bad.append(DEPN)
    scenario("07.1b-C6b", "FAIL", "holds a figure outside its range", "C6: p50 above p95 in the V0 entry", cb, files=fb(T7, {"runs": bad}))
    scenario("07.1b-C6c", "FAIL", "number file missing", "C6: not run, and no number file", cb, files=fb(SKIP7, None))
    scenario("07.1b-C6d", "FAIL", "not run, but the number file holds an entry", "not run, with a run entry in the number file", cb, files=fb(SKIP7, {"runs": [num("V0")]}))
    scenario("07.1b-E5", "FAIL", "the run line does not lie below the probe line", "E5 through the second command", cb, files=fb(above))
    scenario("07.1b-E13c", "FAIL", "does not hold: ta == tb", "E13: the two references count their differing items over different totals", cb, files=fb(swap(T7, "REF-B items differing between runs: 3 of 476", "REF-B items differing between runs: 3 of 300")))
    scenario("07.1b-E13d", "FAIL", "does not hold: ta <= items", "E13: more items compared than were sent", cb, files=fb([l.replace(" of 476", " of 900") if "items differing" in l else l for l in T7]))

    # the control DEP (G07-9; gates amendment paragraph 29, owner decision D-53)
    scenario("07.1a-dep-nr", "PASS", "ok calc", "the seven runs made and the control not started: its one not-run line", ca, files=fa(no_dep(T7)))
    scenario("07.1b-dep-nr", "PASS", "ok one", "the control not run: the number file holds the seven entries", cb, files=fb(no_dep(T7), J7N))
    scenario("07.1a-dep-read", "FAIL", "DEP: a valid run needs one reading against REF-A and one against REF-B", "the control ran and has no reading against REF-B", ca, files=fa(drop(T7, "DEP vs REF-B")))
    scenario("07.1a-dep-inj", "FAIL", "absent: found 1", "an injection line for the control, which runs no injection check", ca, files=fa(T7 + [inj("DEP")]))
    scenario("07.1a-dep-man", "FAIL", "DEP", "R0-8: the control ran on another item count than REF-B.1", ca, files=fa([l.replace("items=476", "items=470") if l.startswith("DEP run") else l for l in T7]))
    scenario("07.1a-dep-probe", "FAIL", "DEP: the run line does not lie below the probe line", "the control's run without its own probe line", ca, files=fa(drop(T7, "DEP probe")))
    scenario("07.1a-dep-both", "FAIL", "DEP", "the control with a run line and a not-run line", ca, files=fa(T7 + ["DEP: not run (cap)"]))
    scenario("07.1a-dep-none", "FAIL", "DEP: no run line and no not-run line", "no line of the control at all", ca, files=fa(drop(T7, "DEP ")))
    scenario("07.1b-dep-json", "FAIL", "DEP", "the control ran and the number file lacks its entry", cb, files=fb(T7, J7N))

    c = command("07", 2)
    f2 = lambda r, j=J7: {"07-tracer.md": r, "07-tracer.json": j}
    scenario("07.2-dep-nr", "PASS", "ok calc", "tracer: pass with the control not run (cap): it gates nothing", c, files=f2(no_dep(T7 + VERDICT7, "cap"), J7N))
    scenario("07.2-dep-lat", "FAIL", "needs a line in 07-tracer.md: latency DEP", "the control ran valid and has no latency line", c, files=f2(drop(T7 + VERDICT7, "latency DEP")))
    scenario("07.2-dep-lat2", "FAIL", "latency DEP", "the control not run, with a latency line of its own", c, files=f2(no_dep(T7 + VERDICT7) + ["latency DEP: inside budgets"], J7N))
    scenario("07.2-t", "PASS", "ok calc", "tracer: pass with everything G07-7 asks", c, files=f2(T7 + VERDICT7))
    differs = swap(T7 + VERDICT7, "V0 identity with REF-B: equal within band", "V0 identity with REF-B: differs")
    JD = {"runs": [dict(r, mean_diff_recall_at_10=-0.08, worst_slice_diff=-0.09, mean_diff_mrr=-0.03) if r["label"] == "V0" else r for r in J7["runs"]]}
    scenario("07.2-t2", "PASS", "ok calc", "identity 'differs' with its metric line: a result, not a failure", c, files=f2(after(differs, "V0 identity with REF-B", "V0 identity differing metrics: recall_at_10, mrr"), JD))
    scenario("07.2-skip", "PASS", "ok runs", "TRACER not run (owner decision)", c, files=f2(SKIP7, JEMPTY))
    bad = [l.replace("valid=yes", "valid=no") if l.startswith("REF-B.3 run") else l for l in T7] + ["REF-B.3 invalid: incomplete run"] + VERDICT7
    scenario("07.2-A7", "FAIL", "valid=yes is required", "tracer: pass although REF-B.3 reads valid=no", c, files=f2(bad))
    scenario("07.2-two", "FAIL", "found 2 line", "tracer: fail and tracer: pass together", c, files=f2(T7 + ["tracer: fail (baseline)"] + VERDICT7))
    scenario("07.2-G078", "FAIL", "items line", "tracer: pass without the items line of G07-8", c, files=f2([l for l in T7 if "items differing" not in l or not l.startswith("REF-A")] + VERDICT7))
    scenario("07.2-E14", "FAIL", "absent: found 1 line", "class E14: 'tracer: pass' next to 'TRACER: not run (owner decision)'", c, files=f2(T7 + VERDICT7 + ["TRACER: not run (owner decision)"]))
    scenario("07.2-A3", "FAIL", "a line of the full branch is present", "class A3: not run, with 'stable manifest: yes' and a latency line", c, files=f2(SKIP7 + ["stable manifest: yes", "latency V0: inside budgets"], JEMPTY))
    scenario("07.2-E5", "FAIL", "the run line does not lie below the probe line", "E5: tracer: pass with a run above its probe", c, files=f2(above + VERDICT7))
    scenario("07.2-id", "FAIL", "does not hold: named == differs", "identity 'differs' without its metric line", c, files=f2(differs))


def run4():
    """Plan check, iteration 4: C4-2 (the identity reading follows from the five numbers of V0's entry)."""
    c = command("07", 2)
    f2 = lambda r, j=J7: {"07-tracer.md": r, "07-tracer.json": j, **README7, **OPS("07")}
    low = {"runs": [dict(r, mean_diff_recall_at_10=-0.08, worst_slice_diff=-0.09) if r["label"] == "V0" else r for r in J7["runs"]]}
    scenario("X07-t", "PASS", "ok calc", "'equal within band' with five differences inside 0.02", c, files=f2(T7 + VERDICT7))
    scenario("X07-id", "FAIL", "does not hold: (equal == 1) == (abs(d5) <= 0.02", "C4-2: 'equal within band' with a mean difference of recall_at_10 of -0.08 in the number file", c, files=f2(T7 + VERDICT7, low))
    differs = after(swap(T7 + VERDICT7, "V0 identity with REF-B: equal within band", "V0 identity with REF-B: differs"), "V0 identity with REF-B", "V0 identity differing metrics: recall_at_10")
    scenario("X07-id2", "PASS", "ok calc", "the same numbers recorded as 'differs'", c, files=f2(differs, low))
    scenario("X07-id3", "FAIL", "does not hold: (equal == 1) == (abs(d5) <= 0.02", "'differs' although every difference is inside the band", c, files=f2(differs))
    edge = {"runs": [dict(r, mean_diff_false_refusal_rate=0.021) if r["label"] == "V0" else r for r in J7["runs"]]}
    scenario("X07-id4", "FAIL", "does not hold: (equal == 1) == (abs(d5) <= 0.02", "'equal within band' with false refusals 0.021 apart", c, files=f2(T7 + VERDICT7, edge))
    nokey = {"runs": [{k: v for k, v in r.items() if k != "mean_diff_mrr"} for r in J7["runs"]]}
    scenario("X07-id5", "FAIL", "no number at 'runs/label=V0/mean_diff_mrr'", "V0's entry lacks one of the five differences", c, files=f2(T7 + VERDICT7, nokey))


def run8():
    """Plan check, iteration 5 (stage 8b): C5-2, and the header, the table and the sentences of tasks 1 and 2."""
    cmds = [("1a", command("07", 1, 0)), ("1b", command("07", 1, 1)), ("2", command("07", 2))]
    f = lambda r, j=J7, ops=None: {"07-tracer.md": r, "07-tracer.json": j, **README7, **(OPS("07") if ops is None else ops)}
    fin = T7 + VERDICT7
    title = ["# One arm against both references, end to end (plan 08.1-07)", "", "This record holds hashes, counts and metrics only: no question, no answer and no corpus text.", ""]
    head = ["| arm | recall_at_5 | recall_at_10 | mrr | all_evidence_recall_at_10 | correct_refusal_rate | false_answer_rate | false_refusal_rate | p50 ms (1000) | p95 ms (2000) | run-to-run |",
            "|-----|------|------|------|------|------|------|------|------|------|------|"]
    nums = " 0.710 | 0.800 | 0.620 | 0.550 | 0.900 | 0.040 | 0.050 | 600 | 1500 |"
    table = lambda b="stable": head + ["| arm REF-A |" + nums + " stable |", "| arm REF-B (mean of its three runs) |" + nums + " %s |" % b, "| arm V0 |" + nums + " |"]
    said = ["The first expectation written in advance held: the Italian-language arm equals reference (b) within the band.", "The second expectation held as well: reference (b) stands above reference (a)."]

    def doc(lines=T7, b="stable", rows=None, extra=()):
        """The record as tasks 1 and 2 describe it: title and privacy sentence, the lines of task 1, then the table, the
        latency lines below it, the reading of REF-B.1, the two sentences and the verdict."""
        return title + lines + VERDICT7[:2] + (table(b) if rows is None else rows) + VERDICT7[2:5] + list(extra) + VERDICT7[5:6] + said + VERDICT7[6:]

    differs = after(swap(fin, "V0 identity with REF-B: equal within band", "V0 identity with REF-B: differs"), "V0 identity with REF-B", "V0 identity differing metrics: recall_at_10, mrr")
    jd = {"runs": [dict(r, mean_diff_recall_at_10=-0.08, worst_slice_diff=-0.09, mean_diff_mrr=-0.03) if r["label"] == "V0" else r for r in J7["runs"]]}
    unst = swap([l.replace("recall_at_10=0.004000", "recall_at_10=0.010000") if l.startswith("REF-B spread") else l for l in T7], "REF-B stability: stable", "REF-B stability: unstable (recall_at_10)")
    finished("07", cmds, [("fin", "seven valid runs and the verdict", dict(files=f(fin))),
                          ("doc", "with its title, the table, the latency lines below it and the two sentences", dict(files=f(doc(), ops=ops_log("07")))),
                          ("unst", "REF-B unstable, said in words in its row of the table", dict(files=f(doc(unst, "unstable (recall_at_10)")))),
                          ("diff", "the identity reading 'differs' with its metric line", dict(files=f(differs, jd))),
                          ("skip", "the owner started nothing", dict(files=f(title + SKIP7, JEMPTY, ops_log("07"))))])
    later("07", "1a", cmds[0][1], [("cost", fin, "measured cost per run: embeddings $0.00 rerank $0.00"), ("probe", fin, "- V0 probe: effective_config_hash=other stages=search:ok")], f)
    scenario("C07.1a-spend", "FAIL", "needs a cap line and exactly one spend line", "C5-2: the finished record next to a second spend line, under the first command of task 1", cmds[0][1], files=f(fin + ["TRACER spend: $9.90"]))
    later("07", "1b", cmds[1][1], [("values", fin, "deployment values recorded: 0 names sha256 " + HD), ("restore", fin, "- deployment restored: no"), ("base", fin, "| baseline ref-b sha256 | " + HD + " |"),
                                   ("items", fin, "REF-A items differing between runs: 400 of 476")], f)
    later("07", "2", cmds[2][1], [("verdict", fin, "- tracer: fail (restore)"), ("manifest", fin, "stable manifest: no"), ("lat", fin, "Latency V0: outside budgets")], f)
    # the sentences of tasks 1 and 2
    scenario("H07.2-title", "FAIL", "with another value than the line the check reads", "a title that begins with a key: '# Tracer: one arm against both references'", cmds[2][1],
             files=f(["# Tracer: one arm against both references", ""] + doc()[2:]))
    cell = table()[:2] + ["| arm REF-A |" + nums + " REF-A stability: stable |"] + table()[3:]
    scenario("H07.1b-cell", "FAIL", "looks like", "the stability line of G07-8 repeated in a cell of the table", cmds[1][1], files=f(doc(rows=cell)))
    scenario("H07.2-cell", "FAIL", "looks like", "the same under the command of task 2", cmds[2][1], files=f(doc(rows=cell)))
    scenario("H07.2-twice", "FAIL", "REF-A stability line: expected exactly one line, found 2", "the stability line of G07-8 repeated on a line of its own below the table", cmds[2][1], files=f(doc(extra=["REF-A stability: stable"])))
    lat = table()[:2] + ["| arm REF-A |" + nums + " latency REF-A: inside budgets |"] + table()[3:]
    scenario("H07.2-lat", "FAIL", "looks like", "a latency line written in a cell of the table, not on a line of its own", cmds[2][1], files=f(title + T7 + VERDICT7[:2] + lat + VERDICT7[3:5] + VERDICT7[5:6] + said + VERDICT7[6:]))
    row = table()[:2] + ["| REF-A stability | stable |"] + table()[2:]
    scenario("H07.1b-row", "FAIL", "looks like", "a table row that begins with a key: '| REF-A stability | stable |'", cmds[1][1], files=f(doc(rows=row)))


if __name__ == "__main__":
    run()
    run4()
    run8()
    sys.exit(finish())
