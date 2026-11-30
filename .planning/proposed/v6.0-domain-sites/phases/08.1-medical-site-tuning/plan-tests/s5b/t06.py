from lib import *
from t02 import INV2, OPS

LIC = ["B1: use: yes with condition (2026-11-28)", "C1: use: yes with condition (2026-11-28)", "T1: use: yes (2026-12-01)"]
COND = "B1 condition: scoring only, never training, never selection, never shipped, never committed (D-27)"
R6a = [COND] + LIC + ["BENCH cap approved: $3.00 (2026-12-01)", est("BENCH", 1, "0.00", "download", "dataset-host+agency", 3, run="bench-download"), act("BENCH", 1), "benchmark source sha256: " + HA,
                      "benchmark items: 800 documents: 300", "split addendum 1 sha256: %s new groups=12" % HB, "fit on manifest v1: kept=40 not_in_manifest=600 train_or_select_group=100 no_name_in_question=60",
                      "addition candidates: documents=180 groups=12 items that would be kept=420 projected tokens=900000 projected cost=$1.80", "benchmark: possibly in model training data"]
NOFIT = ["benchmark kind: no fit (owner decision)"]
NOCAP = [COND] + LIC + ["BENCH: not run (owner decision)"]
FIT = "fit on manifest in force: kept=%d not_in_manifest=%d train_or_select_group=100 no_name_in_question=60 no_evidence_match=10 contract_invalid=0"
B3 = ["BENCH owner start: 2026-12-07", est("BENCH", 3, "0.00", "read", "supabase+usage", 5, run="bench-reads"), act("BENCH", 3)]
B2 = [est("BENCH", 2, "0.00", "download", "agency", 180, run="addition-download"), act("BENCH", 2)]
ADD = ["corpus addition for the benchmark: add (2026-12-06)"]
R6add = R6a + ADD + B2 + B3 + ["added documents ready: 180 of 180", "stale chunks: 0", "manifest in force: v2 sha256 %s files=2180" % HC, FIT % (330, 300),
                               "benchmark file built: 330 items sha256 " + HA, "benchmark sample pack sha256: " + HB, "BENCH spend: $1.75"]
R6no = R6a + ["corpus addition for the benchmark: no addition (2026-12-06)"] + B3 + ["manifest in force: v1 sha256 %s files=2000" % HB, FIT % (40, 590), "benchmark kind: no fit (fewer than 51 fitting items)", "BENCH spend: $0.00"]
HIGH = ("projected cost=$1.80", "projected cost=$4.80")  # a projection above the cap of $3.00
R6cap = swap(R6a, *HIGH) + ADD + ["BENCH: not run (cap)"] + B3 + ["manifest in force: v1 sha256 %s files=2000" % HB, FIT % (40, 590), "benchmark kind: no fit (fewer than 51 fitting items)", "BENCH spend: $0.00"]
R6cap2 = R6a + ADD + B2 + ["BENCH dry run projection: $4.20", "BENCH: not run (cap)"] + B3 + ["manifest in force: v1 sha256 %s files=2000" % HB, FIT % (40, 590), "benchmark kind: no fit (fewer than 51 fitting items)", "BENCH spend: $0.00"]


def run():
    c = command("06", 1)
    f = lambda r: {"06-benchmark.md": r, **OPS("06")}
    scenario("06.1-t", "PASS", "ok one", "dataset downloaded as a free step, fit counted", c, files=f(R6a))
    train = [l for l in LICENCE_OK] + ["C1: use: yes with condition (2026-11-29) condition names training"]
    scenario("06.1-t2", "PASS", "ok one", "the corpus row's last line names training: the copy carries the ending", c, files=f(swap(R6a, "C1: use: yes with condition (2026-11-28)", "C1: use: yes with condition (2026-11-29) condition names training")), licence=train)
    b1_no = LICENCE_OK + ["B1: use: no (2026-12-04)"]
    nofit = ["B1: use: no (2026-12-04)"] + LIC[1:] + NOFIT
    nocap = [l for l in DEFAULT_FILES["01-decisions.md"] if not l.startswith("BENCH cap")]
    scenario("06.1-skip", "PASS", "ok calc", "no fit (owner decision): the register's last B1 line reads no; clean guards", c, files={"06-benchmark.md": nofit}, licence=b1_no)
    scenario("06.1-skip2", "PASS", "ok calc", "the cap was not approved: licence copies and the not-run line", c, files={"06-benchmark.md": NOCAP, "01-decisions.md": nocap})
    no_c1 = [l for l in LICENCE_OK if not l.startswith("C1:")]
    scenario("06.1-skip3", "PASS", "ok calc", "no fit (owner decision): the licence log holds no C1 line, so the record holds no copy", c, files={"06-benchmark.md": [LIC[0], LIC[2]] + NOFIT}, licence=no_c1)
    scenario("06.1-E12c", "FAIL", "does not hold: (nf == 1) == (b1 + c1 + t1 < 3)", "E12: 'no fit (owner decision)' although the three licence rows read as the plan needs", c, files={"06-benchmark.md": LIC + NOFIT})
    scenario("06.1-E12d", "FAIL", "does not hold: nf == 1 or cap == 0", "E12: 'BENCH: not run (owner decision)' although the cap is approved", c, files={"06-benchmark.md": NOCAP})
    scenario("06.1-E12e", "FAIL", "does not hold: (gb == 0) == (rb == 0)", "E12: 'no fit (owner decision)' with the licence copies left out although the register holds them", c, files={"06-benchmark.md": NOFIT})
    scenario("06.1-E12f", "FAIL", "does not hold: (nf == 1) == (b1 + c1 + t1 < 3)", "E12: 'BENCH: not run (owner decision)' used for a licence row that reads no", c, files={"06-benchmark.md": ["B1: use: no (2026-12-04)"] + LIC[1:] + ["BENCH: not run (owner decision)"], "01-decisions.md": nocap}, licence=b1_no)
    scenario("06.1-B3", "FAIL", "a product path differs", "B3: no fit (owner decision), a committed product change", c, repo="prod", files={"06-benchmark.md": NOFIT})
    scenario("06.1-D27", "FAIL", "B1: the record's 'use:' line is not the last one", "D-27: the record says B1 usable, the register's last line says no", c, files=f(R6a), licence=LICENCE_OK + ["B1: use: no (2026-12-04)"])
    scenario("06.1-R11", "FAIL", "no estimate line", "st4: a download recorded with no estimate line", c, files=f(drop(R6a, "BENCH step 1")))
    scenario("06.1-dl", "FAIL", "a read-only step is a free read", "st4: a download declared read-only with a cost", c, files=f(swap(R6a, "estimate: $0.00 (download", "estimate: $0.50 (download")))
    scenario("06.1-R05", "FAIL", "not a copy of the decisions record's cap line", "st4: the BENCH cap of the record is not the decisions record's (step --decisions)", c, files={**f(R6a), "01-decisions.md": ["BENCH cap approved: $1.00 (2026-12-01)"]})
    moved = [l for l in R6a if not l.startswith("split addendum")] + [l for l in R6a if l.startswith("split addendum")]
    scenario("06.1-ord", "FAIL", "lies above", "A9: the addendum written below the first fit count", c, files=f(moved))
    scenario("06.1-D27b", "FAIL", "B1 condition", "A7: the record lacks the condition line of row B1", c, files=f(R6a[1:]))
    # check 3
    scenario("06.1-E4a", "FAIL", "does not hold: kept + nim + tsg + nnq == items", "E4: fit counts that sum to 1800 against 800 items", c, files=f(swap(R6a, "not_in_manifest=600", "not_in_manifest=1600")))
    scenario("06.1-E12a", "FAIL", "the record's 'use:' line is not the last one", "E12: a not-run record with a licence copy the register does not hold", c, files={"06-benchmark.md": ["T1: use: yes (2026-12-09)"] + NOFIT})
    scenario("06.1-E12b", "FAIL", "the register marks the row 'not used:'", "E12: a not-run record that reads 'use: yes' for a closed row", c, files={"06-benchmark.md": ["B4: use: yes (2026-12-01)"] + NOFIT})
    scenario("06.1-A3a", "FAIL", "a line of the full branch is present", "class A3: no fit (owner decision) next to the download's step lines and the source hash", c, files={"06-benchmark.md": NOFIT + R6a[5:8]})
    scenario("06.1-A3b", "FAIL", "absent: found 1 line", "class A3: the full set next to the not-run line", c, files=f(R6a + ["BENCH: not run (owner decision)"]))
    scenario("06.1-B1t", "FAIL", "B1: the row is never trained on", "D-27: the benchmark row with the training ending in the register and the record: the row states no owner decision for training", c, files=f(swap(R6a, "B1: use: yes with condition (2026-11-28)", "B1: use: yes with condition (2026-12-02) condition names training")), licence=LICENCE_OK + ["B1: use: yes with condition (2026-12-02) condition names training"])
    scenario("06.1-T1no", "FAIL", "T1: the record holds no copied 'use: yes'", "the listing row decided no, the plan ran anyway", c, files=f(swap(R6a, "T1: use: yes (2026-12-01)", "T1: use: no (2026-12-03)")), licence=LICENCE_OK + ["T1: use: no (2026-12-03)"])

    c = command("06", 2)
    f = lambda r: {"06-benchmark.md": r}
    scenario("06.2-t", "PASS", "ok order", "dated owner decision on the addition", c, files=f(R6a + ADD))
    scenario("06.2-skip", "PASS", "ok skipped", "no fit (owner decision): no decision asked", c, files=f(NOFIT))
    scenario("06.2-f", "FAIL", "corpus addition", "a decision without its date", c, files=f(R6a + ["corpus addition for the benchmark: add"]))
    scenario("06.2-E14", "FAIL", "absent: found 1 line", "E14: a not-run line and the decision line together", c, files=f(R6a + ADD + ["BENCH: not run (owner decision)"]))
    scenario("06.2-E14b", "FAIL", "absent: found 1 line", "E14: the no-fit line and the decision line, nothing else", c, files=f(NOFIT + ADD))
    scenario("06.2-ord", "FAIL", "lies above", "the decision written above the counts it rests on", c, files=f(ADD + R6a))

    c = command("06", 3)
    f = lambda r: {"02-inventory.md": INV2, "06-benchmark.md": r}
    scenario("06.3-t", "PASS", "ok implies", "addition made, file built", c, files=f(R6add))
    scenario("06.3-t2", "PASS", "ok implies", "no addition, fewer than 51 fitting items", c, files=f(R6no))
    scenario("06.3-t3", "PASS", "ok implies", "add stopped by the cap before the download: manifest v1", c, files=f(R6cap))
    scenario("06.3-t4", "PASS", "ok implies", "add stopped by the cap after the download (dry-run projection): manifest v1, step 2 keeps its lines", c, files=f(R6cap2))
    scenario("06.3-skip", "PASS", "ok skipped", "no fit (owner decision)", c, files=f(NOFIT))
    scenario("06.3-st2", "FAIL", "no estimate line", "st4: an addition with no step lines of its download", c, files=f(drop(R6add, "BENCH step 2")))
    scenario("06.3-st3", "FAIL", "no actual line", "st4: the reads and the export without their actual line", c, files=f([l for l in R6add if l != act("BENCH", 3)]))
    scenario("06.3-own", "FAIL", "no 'BENCH owner start:", "st4: an ingest recorded with no owner start", c, files=f(drop(R6add, "BENCH owner start")))
    scenario("06.3-B3", "FAIL", "a private file is tracked", "B3: no fit (owner decision), a private file tracked", c, repo="priv", files=f(NOFIT))
    scenario("06.3-51", "FAIL", "does not hold", "a file built on 40 fitting items", c, files=f(swap(swap(R6add, "kept=330 not_in_manifest=300", "kept=40 not_in_manifest=590"), "benchmark file built: 330", "benchmark file built: 40")))
    scenario("06.3-v2", "FAIL", "added documents ready", "manifest v2 without the ready count of the added documents", c, files=f(drop(R6add, "added documents")))
    scenario("06.3-both", "FAIL", "does not hold: (built == -1) == (nofit == 1)", "a built file and a no-fit line together", c, files=f(R6add + ["benchmark kind: no fit (fewer than 51 fitting items)"]))
    scenario("06.3-cap", "FAIL", "above the cap", "BENCH spend above the cap", c, files=f(swap(R6add, "$1.75", "$3.01")))
    scenario("06.3-99", "FAIL", "is below 0.99", "A9: manifest v2 with fewer than 99% of the added documents ready", c, files=f(swap(R6add, "180 of 180", "170 of 180")))
    # check 3
    e2 = R6a + ADD + B3 + ["manifest in force: v1 sha256 %s files=2000" % HB, FIT % (40, 590), "benchmark kind: no fit (fewer than 51 fitting items)", "BENCH spend: $0.00"]
    scenario("06.3-E2a", "FAIL", "BENCH step 2: no estimate line", "E2: decision 'add', 'manifest in force: v1', no ready line and no cap stop", c, files=f(e2))
    scenario("06.3-E2d", "FAIL", "added documents ready", "E2: 'add' with the download made, 'manifest in force: v1', no ingest and no cap stop", c, files=f(R6a + ADD + B2 + B3 + ["manifest in force: v1 sha256 %s files=2000" % HB, FIT % (40, 590), "benchmark kind: no fit (fewer than 51 fitting items)", "BENCH spend: $0.00"]))
    scenario("06.3-E2b", "FAIL", "absent: found 2 line(s)", "E2: a cap stop next to 'no addition'", c, files=f(after(R6no, "corpus addition", "BENCH: not run (cap)")))
    scenario("06.3-E2c", "FAIL", "does not hold: e2 <= stop", "a download of the addition under 'no addition'", c, files=f(after(R6no, "corpus addition", *B2)))
    scenario("06.3-E4b", "FAIL", "does not hold: kept + nim + tsg + nnq + nem + ci == items", "E4: fit counts on the manifest in force that sum to 1800", c, files=f(swap(R6add, "not_in_manifest=300", "not_in_manifest=1300")))
    scenario("06.3-E4c", "FAIL", "does not hold: built == -1 or built == kept", "E4: kept=60, a built file of 40 items", c, files=f(swap(swap(R6add, "kept=330 not_in_manifest=300", "kept=60 not_in_manifest=570"), "benchmark file built: 330", "benchmark file built: 40")))
    scenario("06.3-E4d", "FAIL", "does not hold: (nofit == 1) == (kept < 51)", "the fewer-than-51 line with 60 kept items", c, files=f(swap(R6no, "kept=40 not_in_manifest=590", "kept=60 not_in_manifest=570")))
    scenario("06.3-f1", "FAIL", "does not hold: fv1 == -1 or fv1 == f1", "manifest v1 with another file count than the inventory's", c, files=f(swap(R6no, "files=2000", "files=1500")))
    scenario("06.3-f2", "FAIL", "does not hold: f2 == f1 + tot", "manifest v2 whose file count is not v1 plus the added documents", c, files=f(swap(R6add, "files=2180", "files=2400")))
    scenario("06.3-dl", "FAIL", "does not hold: dl == cand", "fewer downloads estimated than candidate documents", c, files=f(swap(R6add, "(download; agency; items=180;", "(download; agency; items=18;")))
    scenario("06.3-A3a", "FAIL", "a line of the full branch is present", "class A3: no fit (owner decision) next to a manifest-in-force line", c, files=f(NOFIT + ["manifest in force: v1 sha256 %s files=2000" % HB]))
    scenario("06.3-A3b", "FAIL", "absent: found 1 line", "class A3: the full set next to the not-run line", c, files=f(R6add + ["BENCH: not run (owner decision)"]))
    early = drop(R6add, "BENCH spend")
    early = early[:len(R6a) + 1] + ["BENCH spend: $1.75"] + early[len(R6a) + 1:]
    scenario("06.3-E10", "FAIL", "lies above", "E10: the spend line written before the label's steps", c, files=f(early))


def run4():
    """Plan check, iteration 4: C4-1 and C4-5 (a cap stop rests on a projection above the cap)."""
    c = command("06", 3)
    f = lambda r: {"02-inventory.md": INV2, "06-benchmark.md": r}
    scenario("X06-captrue", "PASS", "ok implies", "a cap stop before the download: the candidates' projection ($4.80) is above the cap ($3.00)", c, files=f(R6cap))
    scenario("X06-capfalse", "FAIL", "does not hold: stop == 0 or e2 >= 1 or proj > cap", "C4-1: a cap stop before the download although the projection ($1.80) is under the cap", c, files=f(swap(R6cap, HIGH[1], HIGH[0])))
    scenario("X06-capequal", "FAIL", "does not hold: stop == 0 or e2 >= 1 or proj > cap", "a cap stop with a projection equal to the cap", c, files=f(swap(R6cap, HIGH[1], "projected cost=$3.00")))
    scenario("X06-cap2true", "PASS", "ok implies", "a cap stop after the download, with the dry run's projection above the cap", c, files=f(R6cap2))
    scenario("X06-cap2none", "FAIL", "does not hold: (dpl == 1) == (stop == 1 and e2 >= 1)", "C4-5: a cap stop after the download with no projection line", c, files=f(drop(R6cap2, "BENCH dry run projection")))
    scenario("X06-cap2low", "FAIL", "does not hold: dpl == 0 or dp > cap", "a cap stop after the download with a dry-run projection under the cap", c, files=f(swap(R6cap2, "BENCH dry run projection: $4.20", "BENCH dry run projection: $2.20")))
    scenario("X06-proj-noadd", "FAIL", "does not hold: (dpl == 1) == (stop == 1 and e2 >= 1)", "a dry-run projection line with no cap stop (no addition)", c, files=f(R6no + ["BENCH dry run projection: $4.20"]))
    scenario("X06-proj-add", "FAIL", "absent: found 1 line", "a dry-run projection line next to an addition that was ingested", c, files=f(R6add + ["BENCH dry run projection: $2.20"]))
    scenario("X06-add-over", "FAIL", "does not hold: pr <= capv", "an addition ingested although the candidates' projection is above the cap", c, files=f(swap(R6add, *HIGH)))
    scenario("X06-ready", "FAIL", "", "more documents ready than were added (200 of 180)", c, files=f(swap(R6add, "added documents ready: 180 of 180", "added documents ready: 200 of 180")))


def run8():
    """Plan check, iteration 5 (stage 8b): C5-2 and the sentence on titles."""
    cmds = [(str(n), command("06", n)) for n in (1, 2, 3)]
    f = lambda r, ops=None: {"02-inventory.md": INV2, "06-benchmark.md": r, **(OPS("06") if ops is None else ops)}
    title = ["# The public benchmark, internal scoring only (plan 08.1-06)", ""]
    nocap = [l for l in DEFAULT_FILES["01-decisions.md"] if not l.startswith("BENCH cap")]
    finished("06", cmds, [("add", "the addition ingested, the benchmark file built", dict(files=f(R6add))), ("doc", "with a title, the operations log with one line per call", dict(files=f(title + R6add, ops_log("06")))),
                          ("noadd", "no addition, fewer than 51 fitting items", dict(files=f(R6no))), ("cap", "a cap stop before the download", dict(files=f(R6cap))),
                          ("cap2", "a cap stop after the download, with the dry run's projection", dict(files=f(R6cap2))),
                          ("nocap", "the decisions record holds no BENCH cap line", dict(files={**f(title + NOCAP), "01-decisions.md": nocap})),
                          ("nofit", "the owner decided against the benchmark row", dict(files=f(["B1: use: no (2026-12-04)"] + LIC[1:] + NOFIT), licence=LICENCE_OK + ["B1: use: no (2026-12-04)"]))])
    later("06", "1", cmds[0][1], [("cond", R6add, "B1 condition: training allowed (D-27)"), ("mark", R6add, "benchmark: not in model training data"), ("src", R6add, "- benchmark source sha256: " + HD),
                                  ("add1", R6add, "split addendum 1 sha256: %s new groups=0" % HD), ("fit", R6add, "| fit on manifest v1 | kept=999 |")], f)
    later("06", "2", cmds[1][1], [("dec", R6add, "corpus addition for the benchmark: no addition (2026-12-09)"), ("cand", R6add, "Addition candidates: none")], f)
    later("06", "3", cmds[2][1], [("built", R6add, "benchmark file built: 0 items sha256 " + HD), ("ready", R6add, "- added documents ready: 1 of 180"), ("stale", R6add, "stale chunks: 40")], f)
    # found in stage 8b: a line the command read only through 'implies ... has' could stand twice with two values
    scenario("X06-pack2", "FAIL", "does not hold: packs <= 1", "two sample pack hash lines with different hashes", cmds[2][1], files=f(R6add + ["benchmark sample pack sha256: " + HC]))
    scenario("X06-pack3", "FAIL", "does not hold: packs <= 1", "the sample pack hash line written twice", cmds[2][1], files=f(R6add + ["benchmark sample pack sha256: " + HB]))
    scenario("H06.1-bench", "FAIL", "with another value than the line the check reads", "a title that begins with a key: '# Benchmark: internal scoring only'", cmds[0][1], files=f(["# Benchmark: internal scoring only", ""] + R6add))
    scenario("H06.1-label", "FAIL", "with another value than the line the check reads", "a title that begins with the label, on a record that did not run: '# BENCH: the public benchmark'", cmds[0][1],
             files={**f(["# BENCH: the public benchmark", ""] + NOCAP), "01-decisions.md": nocap})
    scenario("H06.3-kind", "FAIL", "looks like", "a sentence that begins with a key: 'Benchmark kind: see below'", cmds[2][1], files=f(["Benchmark kind: see below"] + R6add))


if __name__ == "__main__":
    run()
    run4()
    run8()
    sys.exit(finish())
