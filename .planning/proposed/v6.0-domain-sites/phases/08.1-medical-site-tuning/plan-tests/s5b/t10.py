from lib import *
from t02 import OPS

L = "STRUCT-DATA"
S = "STRUCT-DATA: not run (owner decision)"
LIC = ["T1: use: yes (2026-12-01)", "T5: use: yes with condition (2026-12-01)", "T13: use: yes (2026-12-01)"]
RULES = "rule file sha256: %s rule sets=4 headings=96 max headings per set=31 boilerplate rules=22" % HA
ST1 = [est(L, 1, "0.00", "download", "ema+agency", 7, run="source-download"), act(L, 1)]
ST2 = [est(L, 2, "0.00", "read", "supabase", 40, run="sample-export"), act(L, 2)]
ST3 = [est(L, 3, "0.00", "dry run", "supabase", 1, run="rules-dry-run"), act(L, 3)]
ST4 = [est(L, 4, "0.00", "read", "supabase", 10, run="residue-reads"), act(L, 4)]
ST5 = [est(L, 5, "0.00", "read", "vercel", 1, run="values-read"), act(L, 5)]
ST6 = [est(L, 6, "0.00", "dry run", "supabase", 1, run="attributes-dry-run"), act(L, 6)]
ST7 = [est(L, 7, "0.00", "read", "supabase+usage", 81, run="a3-reads"), act(L, 7)]
DATA = [RULES, "attribute schema sha256: %s definitions=7" % HB, "attribute file sha256: %s rows=2000 unmatched documents=3" % HC, "header template sha256: " + HD, "rules dry run: exit 2 invalid=0", "conformance sample: 33 of 40"]


def head(repo="base", lic=None, cap=True):
    return reg(repo) + (["STRUCT-DATA cap approved: $2.00 (2026-12-01)"] if cap else []) + ["licence rows checked: T1, T5, T13"] + (LIC if lic is None else lic)


def t1(repo="base"):
    return head(repo) + ST1 + ST2 + ST3 + DATA


def t2(repo="base", verdict="trusted"):
    return t1(repo) + ["STRUCT-DATA owner start: 2026-12-11"] + ST4 + ["residue recorded: " + verdict]


A2OK = ["A2: holds", "A2 numbers: trigger_ms_per_1000_rows=12.5 share_of_insert_time=0.04"]
A3OK = ["A3: holds", "A3 numbers: status=200 p95_2000_ms=180 p95_100_ms=110"]
A2BAD = ["A2: fails", "A2 numbers: trigger_ms_per_1000_rows=400 share_of_insert_time=0.60"]
A3BAD = ["A3: fails", "A3 numbers: status=500 p95_2000_ms=900 p95_100_ms=110", "A3 consequence: arms V4 and L4 are not run (precondition)"]
STEPT = ["step T header comparison: read by plan 08.1-11 (V3 against V2)", "step T near-miss items: not run: tool not on trunk", "phase 9 request 15: met in step T"]


def t3(a2=None, a3=None, spend="0.60", repo="base"):
    return (t2(repo) + ST5 + ["deployment values recorded: 41 names sha256 " + HA, "schema and header template set: yes"] + ST6 + ["attributes dry run: exit 2 invalid=0", "deployment restored: yes"] + ST7
            + (A2OK if a2 is None else a2) + (A3OK if a3 is None else a3) + STEPT + ["STRUCT-DATA spend: $" + spend, "import recorded"])


def residue(n=5, false_removals=0, true_removals=20, missed=2):
    return [{"index": i, "pages": 12, "lines_removed": true_removals + (false_removals if i == 0 else 0), "tokens_removed": 310, "share": 0.04, "true_removals": true_removals,
             "false_removals": false_removals if i == 0 else 0, "missed": missed, "pages_unavailable": 0, "parser": "x 1.0"} for i in range(n)]


IMPORT = [{"rule_sets": 4, "boilerplate_rules": 22, "definitions": 7, "rows_valid": 2000, "rows_invalid": 0, "documents_changed": 1997, "second_run_changes": 0, "exit_codes": [0, 0, 0],
           "a2": {"trigger_ms_per_1000_rows": 12.5, "share_of_insert_time": 0.04, "verdict": "holds"}, "a3": {"status": 200, "p95_2000_ms": 180, "p95_100_ms": 110, "verdict": "holds"}}]
SKIP_T1 = head(lic=[LIC[0], "T5: use: no (2026-12-03)", LIC[2]]) + [S]
T5_NO = LICENCE_OK + ["T5: use: no (2026-12-03)"]
SKIP_T2 = t1() + [S]


def run():
    c = command("10", 1)
    f = lambda r: {"10-structure-data.md": r, **OPS("10")}
    scenario("10.1-t", "PASS", "ok one", "tenant data built, the rule import's dry run clean", c, files=f(t1()))
    scenario("10.1-skip", "PASS", "ok calc", "not run in task 1: the register's last T5 line reads no; no step line", c, files=f(SKIP_T1), licence=T5_NO)
    nocap = [l for l in DEFAULT_FILES["01-decisions.md"] if not l.startswith("STRUCT-DATA cap")]
    scenario("10.1-skip2", "PASS", "ok calc", "not run in task 1: the decisions record holds no STRUCT-DATA cap line", c, files={**f(head(cap=False) + [S]), "01-decisions.md": nocap})
    scenario("10.1-skip3", "PASS", "ok one", "not run in task 2 (the owner did not start the ingest): the lines of task 1 stay and hold", c, files=f(SKIP_T2))
    scenario("10.1-E12a", "FAIL", "does not hold: t1 + t5 + t13 < 3 or cap == 0", "E12: 'not run' in task 1 although the three licence rows allow the use and the cap is approved", c, files=f(head() + [S]))
    scenario("10.1-E12b", "FAIL", "T5: the record's 'use:' line is not the last one", "E12: 'not run' with a T5 line that is not the register's", c, files=f(SKIP_T1))
    scenario("10.1-E12c", "FAIL", "does not hold: (g13 == 0) == (c13 == 0)", "E12: 'not run' with the T13 copy left out although the register holds a line", c, files=f(head(lic=LIC[:2]) + [S]))
    no_t13 = [l for l in LICENCE_OK if not l.startswith("T13:")]
    scenario("10.1-skip4", "PASS", "ok calc", "not run in task 1: the licence log holds no T13 line, so the record holds no copy", c, files=f(head(lic=LIC[:2]) + [S]), licence=no_t13)
    scenario("10.1-A3a", "FAIL", "STRUCT-DATA step 1: no estimate line", "class A3: 'not run' with a hash line and no step of task 1", c, files=f(SKIP_T1 + [RULES]), licence=T5_NO)
    scenario("10.1-A3b", "FAIL", "absent: found 1 line", "class A3: the not-run line next to a verdict of task 2", c, files=f(t2() + [S]))
    scenario("10.1-A3c", "FAIL", "absent: found 1 line", "class A3: the not-run line next to an owner start line", c, files=f(SKIP_T2 + ["STRUCT-DATA owner start: 2026-12-11"]))
    scenario("10.1-A3d", "FAIL", "a line of the full branch is present: STRUCT-DATA step [1-3]", "class A3: 'not run' in task 1 with a step line", c, files=f(SKIP_T1 + ST1[:1]), licence=T5_NO)
    scenario("10.1-E1a", "FAIL", "does not hold: adr <= sch", "E1: an attribute dry run recorded in task 1, before any schema is stored", c, files=f(t1() + ["attributes dry run: exit 2 invalid=0"]))
    two = swap(t1(), "items=1; certain; read-only; run=rules-dry-run", "items=2; certain; read-only; run=import-dry-runs")
    scenario("10.1-E1b", "FAIL", "found 0 line(s): STRUCT-DATA step 3 estimate", "E1: step 3 recorded as two import dry runs", c, files=f(two))
    scenario("10.1-E15a", "FAIL", "found 0 line(s): rule file sha256", "E15: 61 headings in one rule set", c, files=f(swap(t1(), "max headings per set=31", "max headings per set=61")))
    scenario("10.1-E15b", "FAIL", "does not hold: heads <= sets * maxh", "E15: 300 headings in 4 sets of at most 60", c, files=f(swap(t1(), "headings=96 max headings per set=31", "headings=300 max headings per set=60")))
    scenario("10.1-E15c", "FAIL", "found 0 line(s): rule file sha256", "E15: the rule file line without the largest set", c, files=f(swap(t1(), " max headings per set=31", "")))
    scenario("10.1-E15d", "FAIL", "does not hold: maxh <= heads", "E15: a largest set above the total", c, files=f(swap(t1(), "headings=96 max headings per set=31", "headings=20 max headings per set=31")))
    scenario("10.1-dry", "FAIL", "rules dry run", "a dry run with invalid entries", c, files=f(swap(t1(), "rules dry run: exit 2 invalid=0", "rules dry run: exit 2 invalid=3")))
    scenario("10.1-lim", "FAIL", "rule file sha256", "eleven rule sets (limit 10)", c, files=f(swap(t1(), "rule sets=4", "rule sets=11")))
    scenario("10.1-lic", "FAIL", "T5: the record's 'use:' line is not the last one", "the register's last T5 line reads no, the record's copy reads yes with condition", c, files=f(t1()), licence=T5_NO)
    t1c = [l for l in LICENCE_OK if not l.startswith("T1:")] + ["T1: use: yes with condition (2026-12-01)"]
    scenario("10.1-lic2", "FAIL", "found 0 line(s): T1: use: yes", "row T1 reads 'yes with condition' where the plan needs 'yes'", c, files=f(swap(t1(), LIC[0], "T1: use: yes with condition (2026-12-01)")), licence=t1c)
    scenario("10.1-R11", "FAIL", "STRUCT-DATA step 2: no estimate line", "R0-11: the sample export with no step lines", c, files=f(drop(t1(), "STRUCT-DATA step 2")))
    scenario("10.1-step8", "FAIL", "a step numbered above 7", "a step line numbered 8", c, files=f(t1() + [est(L, 8, "0.00", "read", "usage", 1, run="x")]))
    caps = swap(DEFAULT_FILES["01-decisions.md"], "STRUCT-DATA cap approved: $2.00", "STRUCT-DATA cap approved: $1.00")
    scenario("10.1-R05", "FAIL", "not a copy of the decisions record's cap line", "R0-5: the cap of the record is not the decisions record's", c, files={**f(t1()), "01-decisions.md": caps})
    scenario("10.1-A4", "FAIL", "a product path differs", "A4: a committed product change", c, repo="prod", files=f(t1("prod")))

    c = command("10", 2)
    g = lambda r, j=None: {"10-structure-data.md": r, **({"10-residue.json": j} if j is not None else {}), **OPS("10")}
    scenario("10.2-t", "PASS", "ok line", "residue trusted (no false removal, 91% removed), index files unchanged", c, files=g(t2(), residue()))
    scenario("10.2-t2", "PASS", "ok line", "not_trusted (a false removal) with the amendment commit, the hand-off note and the new gates commit", c, repo="amend", files=g(t2("amend", "not_trusted"), residue(false_removals=1)))
    scenario("10.2-t3", "PASS", "ok line", "not_trusted (23% removed, no false removal) with the amendment", c, repo="amend", files=g(t2("amend", "not_trusted"), residue(true_removals=3, missed=10)))
    scenario("10.2-skip", "PASS", "ok skipped", "not run in task 1", c, files=g(SKIP_T1), licence=T5_NO)
    scenario("10.2-skip2", "PASS", "ok skipped", "not run in task 2: the lines of task 1 and the not-run line", c, files=g(SKIP_T2))
    scenario("10.2-E3a", "FAIL", "does not hold: (trusted == 1) ==", "E3: 'trusted' with 4% of the repeated lines removed", c, files=g(t2(), residue(true_removals=1, missed=24)))
    scenario("10.2-E3b", "FAIL", "does not hold: (trusted == 1) ==", "E3: 'not_trusted' although no file has a false removal and 91% were removed", c, repo="amend", files=g(t2("amend", "not_trusted"), residue()))
    scenario("10.2-E3c", "FAIL", "does not hold: (trusted == 1) ==", "E3: 'trusted' although no repeated line was counted", c, files=g(t2(), residue(true_removals=0, missed=0)))
    scenario("10.2-E3d", "PASS", "ok line", "exactly 80% removed and no false removal: trusted", c, files=g(t2(), residue(true_removals=8, missed=2)))
    scenario("10.2-E3e", "FAIL", "does not hold: (trusted == 1) ==", "79% removed: not trusted", c, files=g(t2(), residue(true_removals=79, missed=21)))
    scenario("10.2-fr", "FAIL", "does not hold: (trusted == 1) ==", "trusted although a document has a false removal", c, files=g(t2(), residue(false_removals=1)))
    scenario("10.2-neg", "FAIL", "does not hold: rmin >= 0", "a negative count of removals", c, files=g(t2(), residue(true_removals=-4)))
    scenario("10.2-four", "FAIL", "not an array of at least 5", "four sampled documents", c, files=g(t2(), residue(n=4)))
    scenario("10.2-nt", "FAIL", "RAG_PAGE_BOILERPLATE", "not_trusted without the amendment of the index files", c, files=g(t2(verdict="not_trusted"), residue(false_removals=1)))
    old_commit = swap(t2("amend", "not_trusted"), "gates commit: " + gates_commit("amend"), "gates commit: " + gates_commit("base"))
    scenario("10.2-A5", "FAIL", "not the last commit that changed", "after the amendment the record still names the old gates commit", c, repo="amend", files=g(old_commit, residue(false_removals=1)))
    scenario("10.2-B5", "FAIL", "a product path differs", "B5: a committed change under config/rag", c, repo="prod", files=g(t2("prod"), residue()))
    scenario("10.2-R11", "FAIL", "no 'STRUCT-DATA owner start:", "R0-11: a verdict with no owner start", c, files=g(drop(t2(), "STRUCT-DATA owner start"), residue()))
    moved = drop(t2(), "STRUCT-DATA owner start")
    scenario("10.2-R11b", "FAIL", "lies above the owner start line", "R0-11: the residue reads recorded before the owner start", c, files=g(moved[:-1] + ["STRUCT-DATA owner start: 2026-12-11", moved[-1]], residue()))
    scenario("10.2-st4", "FAIL", "STRUCT-DATA step 4: no actual line", "the residue reads with no actual line", c, files=g(drop(t2(), "STRUCT-DATA step 4 actual"), residue()))
    scenario("10.2-two", "FAIL", "found 2 line(s): residue recorded", "both verdict lines", c, files=g(t2() + ["residue recorded: not_trusted"], residue()))
    scenario("10.2-A3a", "FAIL", "absent: found 1 line", "class A3: a verdict next to the not-run line", c, files=g(t2() + [S], residue()))
    scenario("10.2-A3b", "FAIL", "a line of the full branch is present: STRUCT-DATA step [4-7]", "class A3: not run, with the estimate line of the residue reads", c, files=g(SKIP_T2 + ST4[:1]))
    scenario("10.2-A3c", "FAIL", "a line of the full branch is present: STRUCT-DATA spend", "class A3: not run, with a spend line", c, files=g(SKIP_T2 + ["STRUCT-DATA spend: $0.00"]))
    scenario("10.2-A3d", "FAIL", "a line of the full branch is present: residue recorded", "class A3: not run, with an indented verdict line", c, files=g(SKIP_T2 + ["  residue recorded:trusted"]))

    c = command("10", 3)
    h = lambda r, j=IMPORT: {"10-structure-data.md": r, "10-import.json": j, **OPS("10")}
    scenario("10.3-t", "PASS", "ok one", "import idempotent, both assumptions hold by their numbers, deployment restored, spend last", c, files=h(t3()))
    scenario("10.3-t2", "PASS", "ok one", "both assumptions fail by their numbers; the consequence line for V4 and L4", c, files=h(t3(A2BAD, A3BAD)))
    edge = t3(["A2: holds", "A2 numbers: trigger_ms_per_1000_rows=50 share_of_insert_time=0.10"], ["A3: holds", "A3 numbers: status=200 p95_2000_ms=220 p95_100_ms=110"])
    scenario("10.3-t3", "PASS", "ok one", "both assumptions exactly at their limits hold", c, files=h(edge))
    scenario("10.3-skip", "PASS", "ok skipped", "not run in task 1", c, files=h(SKIP_T1), licence=T5_NO)
    scenario("10.3-skip2", "PASS", "ok skipped", "not run in task 2", c, files=h(SKIP_T2))
    scenario("10.3-E8a", "FAIL", "does not hold: (a2 == 1) == (ms <= 50 and share <= 0.10)", "E8: 'A2: holds' with 400 ms and 0.60 of the insert time", c, files=h(t3(["A2: holds", A2BAD[1]])))
    scenario("10.3-E8b", "FAIL", "does not hold: (a3 == 1) == (st == 200 and p2000 <= 2 * p100)", "E8: 'A3: holds' with status 500", c, files=h(t3(a3=["A3: holds", "A3 numbers: status=500 p95_2000_ms=180 p95_100_ms=110"])))
    scenario("10.3-E8c", "FAIL", "does not hold: (a3 == 1) == (st == 200 and p2000 <= 2 * p100)", "E8: 'A3: holds' with a p95 at 2,000 ids of four times the p95 at 100", c, files=h(t3(a3=["A3: holds", "A3 numbers: status=200 p95_2000_ms=440 p95_100_ms=110"])))
    scenario("10.3-E8d", "FAIL", "found 0 line(s): A2 numbers", "E8: the numbers as free text", c, files=h(t3(["A2: holds", "A2 numbers: 12.5 ms per 1,000 rows, 0.04 of the insert time"])))
    scenario("10.3-E8e", "FAIL", "does not hold: (a2 == 1) == (ms <= 50 and share <= 0.10)", "E8: 'A2: fails' although both numbers are inside", c, files=h(t3(["A2: fails", A2OK[1]])))
    scenario("10.3-E8f", "FAIL", "does not hold: share <= 1", "E8: the share written as a percentage", c, files=h(t3(["A2: fails", "A2 numbers: trigger_ms_per_1000_rows=12.5 share_of_insert_time=4"])))
    scenario("10.3-E8g", "FAIL", "needs a line in 10-structure-data.md: A3 consequence", "'A3: fails' without the consequence line", c, files=h(t3(a3=A3BAD[:2])))
    scenario("10.3-E8h", "FAIL", "excludes a line in 10-structure-data.md: A3 consequence", "'A3: holds' with the consequence line", c, files=h(t3(a3=A3OK + A3BAD[2:])))
    scenario("10.3-E8i", "FAIL", "does not hold: (a3 == 1) == (st == 200 and p2000 <= 2 * p100)", "E8: 'A3: fails' although the status is 200 and the p95 is inside", c, files=h(t3(a3=["A3: fails", A3OK[1], A3BAD[2]])))
    full = t3()
    adr = "attributes dry run: exit 2 invalid=0"
    early = [l for l in full if l != adr and not l.startswith("STRUCT-DATA step 6")]
    at = early.index("conformance sample: 33 of 40")
    scenario("10.3-E1a", "FAIL", "lies above the owner start line", "E1: the attribute dry run made in task 1, above the line that says the schema is set", c, files=h(early[:at] + ST6 + [adr] + early[at:]))
    at = early.index("schema and header template set: yes")
    scenario("10.3-E1e", "FAIL", "order: a line of", "E1: the attribute dry run made before the owner set the schema", c, files=h(early[:at] + ST6 + [adr] + early[at:]))
    scenario("10.3-E1b", "FAIL", "STRUCT-DATA step 6: no estimate line", "E1: an attribute dry-run line with no step of its own", c, files=h(drop(full, "STRUCT-DATA step 6")))
    scenario("10.3-E1c", "FAIL", "found 0 line(s): attributes dry run", "E1: the dry run refused (exit 3) and recorded as it was", c, files=h(swap(full, adr, "attributes dry run: exit 3 invalid=12")))
    scenario("10.3-E1d", "FAIL", "found 0 line(s): schema and header template set", "E1: no line says the schema was set", c, files=h(drop(full, "schema and header template set")))
    spend = "STRUCT-DATA spend: $0.60"
    nospend = [l for l in full if l != spend]
    at = nospend.index("residue recorded: trusted")
    scenario("10.3-E10a", "FAIL", "lies above", "E10: the spend line written in task 2, before the probe and the usage read", c, files=h(nospend[:at + 1] + [spend] + nospend[at + 1:]))
    scenario("10.3-E10b", "FAIL", "found 0 line(s): STRUCT-DATA spend", "E10: no spend line", c, files=h(nospend))
    scenario("10.3-E10c", "FAIL", "exactly one spend line", "E10: a spend line in task 2 and another in task 3", c, files=h(swap(full, spend, spend + "\n" + spend)))
    scenario("10.3-cap", "FAIL", "above the cap", "spend above the cap", c, files=h(t3(spend="2.50")))
    scenario("10.3-idem", "FAIL", "other than 0", "the second import changed documents", c, files=h(full, [dict(IMPORT[0], second_run_changes=2)]))
    scenario("10.3-inv", "FAIL", "other than 0", "an invalid row in the import", c, files=h(full, [dict(IMPORT[0], rows_invalid=1)]))
    scenario("10.3-a3", "FAIL", "A3", "an A3 line that is not a whole verdict line", c, files=h(swap(full, "A3: holds", "A3: fails (p95 4x)")))
    scenario("10.3-lock", "FAIL", "found 0 line(s): deployment lock: released", "the deployment lock not released", c, files={**h(full), "operations-08.1-10.md": ["target ref8: e9539992", "deployment lock: taken"]})
    rest = [l for l in full if l != "deployment restored: yes"]
    at = rest.index("A2: holds")
    scenario("10.3-rest", "FAIL", "order: a line of", "the restore recorded after the usage read: the probe was not yet paid when the usage was read", c, files=h(rest[:at] + ["deployment restored: yes"] + rest[at:]))
    scenario("10.3-norest", "FAIL", "found 0 line(s): deployment restored", "no restore line", c, files=h(rest))
    scenario("10.3-R11", "FAIL", "no 'STRUCT-DATA owner start:", "R0-11: imports recorded with no owner start", c, files=h(drop(full, "STRUCT-DATA owner start")))
    scenario("10.3-st7", "FAIL", "found 0 line(s): STRUCT-DATA step 7 estimate", "the A3 reads recorded without the usage read (80 items)", c, files=h(swap(full, "(read; supabase+usage; items=81;", "(read; supabase; items=80;")))
    scenario("10.3-A3a", "FAIL", "absent: found 1 line", "class A3: the import lines next to the not-run line", c, files=h(full + [S]))
    scenario("10.3-A3b", "FAIL", "a line of the full branch is present: import recorded", "class A3: not run, with the closing line", c, files=h(SKIP_T2 + ["import recorded"]))
    scenario("10.3-A3c", "FAIL", "a line of the full branch is present: deployment values recorded", "class A3: not run, with the recorded values", c, files=h(SKIP_T2 + ["deployment values recorded: 41 names sha256 " + HA]))
    scenario("10.3-A3d", "FAIL", "a line of the full branch is present: A[23]", "class A3: not run, with an assumption verdict", c, files=h(SKIP_T2 + ["A2: holds"]))
    scenario("10.3-A3e", "FAIL", "a line of the full branch is present: step T", "class A3: not run, with a step T line", c, files=h(SKIP_T2 + STEPT[:1]))
    scenario("10.3-A4", "FAIL", "a product path differs", "A4: a committed product change", c, repo="prod", files=h(t3(repo="prod")))


def run8():
    """Plan check, iteration 5 (stage 8b): C5-2 and the sentence on titles."""
    cmds = [(str(n), command("10", n)) for n in (1, 2, 3)]
    f = lambda r, res=None, ops=None: {"10-structure-data.md": r, "10-residue.json": residue() if res is None else res, "10-import.json": IMPORT, **(OPS("10") if ops is None else ops)}
    title = ["# Tenant data of the structure arm (plan 08.1-10)", ""]
    files_got = ["downloaded source file 1 sha256 %s (2026-12-10)" % HA, "downloaded source file 2 sha256 %s (2026-12-10)" % HB]
    doc = title + after(t3(), act(L, 1), *files_got)
    # not_trusted: the amendment commit, and the new 'gates commit:' line added to the record below the first one
    nt = after(swap(t3(), "residue recorded: trusted", "residue recorded: not_trusted"), "residue recorded: not_trusted", "gates commit: " + gates_commit("amend"))
    finished("10", cmds, [("full", "the tenant data imported, both assumptions hold", dict(files=f(t3()))),
                          ("doc", "with a title, a line for each downloaded file, the operations log with one line per call", dict(files=f(doc, ops=ops_log("10")))),
                          ("a3", "assumption A3 fails, with its consequence line", dict(files=f(t3(a3=A3BAD)))),
                          ("nt", "residue not trusted: the amendment commit and the record's second 'gates commit:' line", dict(repo="amend", files=f(nt, residue(false_removals=1)))),
                          ("skip1", "not run in task 1: the register's last T5 line reads no", dict(files={"10-structure-data.md": title + SKIP_T1, **ops_log("10")}, licence=T5_NO)),
                          ("skip2", "not run in task 2: the owner did not start the test ingest", dict(files={"10-structure-data.md": title + SKIP_T2, **ops_log("10")}))])
    fin = t3()
    later("10", "1", cmds[0][1], [("dry", fin, "rules dry run: exit 1 invalid=3"), ("conf", fin, "- conformance sample: 0 of 40"), ("hash", fin, "| header template sha256 | " + HD + " |"),
                                  ("rows", fin, "licence rows checked: none")], f)
    later("10", "2", cmds[1][1], [("verdict", fin, "residue recorded: not_trusted"), ("est", fin, "- STRUCT-DATA step 4 estimate: $0.00 (read; supabase; items=1; certain; read-only; run=other)")], f)
    later("10", "3", cmds[2][1], [("closing", fin, "import recorded: no"), ("a2", fin, "A2: fails"), ("restore", fin, "- deployment restored: no"), ("dry", fin, "Attributes dry run: exit 3 invalid=12")], f)
    scenario("H10.1-label", "FAIL", "with another value than the line the check reads", "a title that begins with the label, on a record that did not run: '# STRUCT-DATA: tenant data'", cmds[0][1],
             files={"10-structure-data.md": ["# STRUCT-DATA: tenant data", ""] + SKIP_T1, **OPS("10")}, licence=T5_NO)
    scenario("H10.3-a2", "FAIL", "with another value than the line the check reads", "a sentence that begins with a key: 'A2: the trigger cost of the copy'", cmds[2][1], files=f(fin[:-1] + ["A2: the trigger cost of the copy"] + fin[-1:]))
    scenario("H10.1-file", "FAIL", "looks like", "a line for a downloaded file that begins with a key: 'Rule file sha256: see the private directory'", cmds[0][1], files=f(["Rule file sha256: see the private directory"] + fin))


if __name__ == "__main__":
    run()
    run8()
    sys.exit(finish())
