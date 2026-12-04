from lib import *
from t02 import INV2, OPS


def grants(objects=None):
    rows = []
    for name, kind in objects or [("hybrid_search_chunks", "function"), ("rag_bm25_search_chunks", "function"), ("rag_term_lookup(text)", "function"), ("rag_table_one", "table"), ("rag_table_two", "table")]:
        for role in ("anon", "authenticated", "service_role"):
            row = {"object": name, "kind": kind, "role": role, "privilege": "granted" if role == "service_role" else "refused"}
            if kind == "function":
                row["search_path_empty"] = True
            rows.append(row)
    return rows


CAP = "READINESS cap approved: $5.00 (2026-12-01)"
R4a = [CAP, "READINESS owner start: 2026-12-03", est("READINESS", 1, "0.00", "read", "supabase", 1, run="grants-query"), act("READINESS", 1), "trunk commit: c5308abc",
       "migrations applied: 0900-0906, 1001-1009", "re-apply: no error", "G04-1: pass", "G04-2: pass", "grants coverage: objects=5 applied names=3 applied names missing=0", "phase 9 request 15: met in G04-2"]
R4b = R4a + [est("READINESS", 2, "0.00", "read", "supabase+usage", 5, run="readiness-reads"), "ready before the batch: 1500 of 2000", "READINESS owner start: 2026-12-04", act("READINESS", 2),
             "G04-3: pass (1990 of 2000 ready)", "stale chunks: 0", "lexstats check: exit 0", "G04-4: pass"]
R4c = R4b + [est("READINESS", 3, "0.00", "read", "vercel+usage", 2, run="switch-read"), act("READINESS", 3), "G04-5: pass", "G04-6: pass (0 candidates in 5 items)", "G04-7: pass", "READINESS spend: $1.20", "eval route ready"]
NOTRUN = [CAP, "READINESS: not run (owner decision)"]


def run():
    c = command("04", 1)
    f = lambda r, g=None: {"02-inventory.md": INV2, "04-readiness.md": r, "04-grants.json": grants() if g is None else g, **OPS("04")}
    scenario("04.1-t", "PASS", "ok calc", "migrations applied under the owner's start; grants complete", c, files=f(R4a))
    none = swap(swap(R4a, "migrations applied: 0900-0906, 1001-1009", "migrations applied: none"), "applied names=3", "applied names=0")
    scenario("04.1-t2", "PASS", "ok calc", "nothing to apply: the inventory lists no missing block", c, files={**f(none), "02-inventory.md": swap(INV2, "missing migration blocks: 0900-0906, 1001-1009", "missing migration blocks: none")})
    scenario("04.1-skip", "PASS", "ok skipped", "READINESS not run (owner decision)", c, files={"04-readiness.md": NOTRUN})
    scenario("04.1-skip0", "PASS", "ok skipped", "READINESS not run: the cap was never approved", c, files={"04-readiness.md": NOTRUN[1:]})
    only_service = [{"object": "fn_%d" % i, "kind": "function", "role": "service_role", "privilege": "granted", "search_path_empty": True} for i in range(15)]
    scenario("04.1-B1", "FAIL", "not exactly one entry", "B1: fifteen service-role rows, no client-role row", c, files=f(R4a, only_service))
    anon = grants()
    anon[6]["privilege"] = "granted"
    scenario("04.1-B1b", "FAIL", "a client role holds a privilege", "B1: anon may execute one function", c, files=f(R4a, anon))
    scenario("04.1-R11", "FAIL", "no 'READINESS owner start:", "R0-11: migrations recorded with no owner start", c, files=f(drop(R4a, "READINESS owner start")))
    scenario("04.1-R11c", "FAIL", "no cap line", "R0-11: the cap approved after the owner's start", c, files=f([R4a[0].replace("2026-12-01", "2026-12-09")] + R4a[1:]))
    scenario("04.1-st", "FAIL", "no estimate line", "st4: the catalog query with no step lines", c, files=f(drop(R4a, "READINESS step 1")))
    as_owner = swap(R4a, "(read; supabase; items=1; certain; read-only; run=grants-query)", "(migration; supabase; items=1; certain; site change; run=grants-query)")
    scenario("04.1-pin", "FAIL", "READINESS step 1 estimate", "st4: the catalog query's line names a kind the plan does not register for it", c, files=f(as_owner))
    # check 3: A3 (skip class) and A10
    scenario("04.1-A3a", "FAIL", "a line of the full branch is present", "A3: not run, with 'migrations applied: 1001'", c, files={"04-readiness.md": NOTRUN + ["migrations applied: 1001"]})
    scenario("04.1-A3b", "FAIL", "a line of the full branch is present", "A3: not run, with 're-apply: no error'", c, files={"04-readiness.md": NOTRUN + ["re-apply: no error"]})
    scenario("04.1-A3c", "FAIL", "a line of the full branch is present", "A3: not run, with 'trunk commit:'", c, files={"04-readiness.md": NOTRUN + ["trunk commit: c5308abc"]})
    scenario("04.1-A3d", "FAIL", "absent: found 1 line", "A3: the full set next to the not-run line", c, files=f(R4a + ["READINESS: not run (owner decision)"]))
    scenario("04.1-A3e", "FAIL", "a line of the full branch is present", "A3: not run, with a step line of the label", c, files={"04-readiness.md": NOTRUN + [est("READINESS", 1, "0.00", "read", "supabase", 1, run="grants-query"), act("READINESS", 1)]})
    scenario("04.1-A3f", "FAIL", "a line of the full branch is present", "S6: not run, with an indented result line of other spacing", c, files={"04-readiness.md": NOTRUN + ["   migrations applied:1001"]})
    scenario("04.1-A10a", "FAIL", "needs a line", "A10: 'migrations applied: none' while the inventory lists missing blocks", c, files=f(none))
    scenario("04.1-A10b", "FAIL", "does not hold: rows == 3 * objects", "A10: a grants file with fewer objects than the coverage line counts", c, files=f(swap(R4a, "objects=5", "objects=9")))
    scenario("04.1-A10c", "FAIL", "grants coverage", "A10: an applied name the grants file does not hold", c, files=f(swap(R4a, "applied names missing=0", "applied names missing=2")))
    scenario("04.1-A10d", "FAIL", "needs a line", "A10: files applied, no applied name counted", c, files=f(swap(R4a, "applied names=3", "applied names=0")))
    scenario("04.1-A10e", "FAIL", "grants coverage", "A10: no coverage line", c, files=f(drop(R4a, "grants coverage")))
    scenario("04.1-trunk", "FAIL", "differs from its source", "another trunk commit than the inventory's", c, files=f(swap(R4a, "trunk commit: c5308abc", "trunk commit: deadbeef")))

    c = command("04", 2)
    f = lambda r: {"02-inventory.md": INV2, "04-readiness.md": r}
    scenario("04.2-t", "PASS", "ok calc", "ingest complete, lexical current", c, files=f(R4b))
    scenario("04.2-skip", "PASS", "ok skipped", "READINESS not run (owner decision)", c, files=f(NOTRUN))
    scenario("04.2-st", "FAIL", "no actual line", "st4: the readiness reads without their actual line", c, files=f([l for l in R4b if l != act("READINESS", 2)]))
    scenario("04.2-st2", "FAIL", "lies above the estimate line", "st4: the ready count written above the estimate of the reads", c, files=f(R4a + [R4b[len(R4a) + 1], R4b[len(R4a)]] + R4b[len(R4a) + 2:]))
    scenario("04.2-g3", "FAIL", "G04-3", "G04-3 recorded as fail", c, files=f(swap(R4b, "G04-3: pass (1990", "G04-3: fail (1500")))
    scenario("04.2-99", "FAIL", "is below 0.99", "A9: 'G04-3: pass' next to a share below 99%", c, files=f(swap(R4b, "1990 of 2000", "1900 of 2000")))
    scenario("04.2-R05", "FAIL", "not a copy of the decisions record's cap line", "A2: the READINESS cap of the record is not the decisions record's", c, files={**f(R4b), "01-decisions.md": ["READINESS cap approved: $1.00 (2026-12-01)"]})
    # check 3
    scenario("04.2-A10f", "FAIL", "does not hold: t2 == files", "A10: 'G04-3: pass (299 of 299 ready)' against a manifest of 2000 files", c, files=f(swap(R4b, "G04-3: pass (1990 of 2000 ready)", "G04-3: pass (299 of 299 ready)")))
    scenario("04.2-A10g", "FAIL", "does not hold: t1 == files", "A10: 'ready before the batch: 290 of 300' against a manifest of 2000 files", c, files=f(swap(R4b, "ready before the batch: 1500 of 2000", "ready before the batch: 290 of 300")))
    scenario("04.2-A10h", "FAIL", "does not hold: ready >= before", "fewer ready documents after the batch than before", c, files=f(swap(R4b, "ready before the batch: 1500 of 2000", "ready before the batch: 1999 of 2000")))
    scenario("04.2-A3a", "FAIL", "a line of the full branch is present", "A3: not run, with 'ready before the batch:' and 'stale chunks: 0'", c, files=f(NOTRUN + ["ready before the batch: 1500 of 2000", "stale chunks: 0"]))
    scenario("04.2-A3b", "FAIL", "a line of the full branch is present", "A3: not run, with 'lexstats check: exit 0'", c, files=f(NOTRUN + ["lexstats check: exit 0"]))
    scenario("04.2-A3c", "FAIL", "absent: found 1 line", "A3: the full set next to the not-run line", c, files=f(R4b + ["READINESS: not run (owner decision)"]))

    c = command("04", 3)
    f = lambda r: {"04-readiness.md": r, **OPS("04")}
    scenario("04.3-t", "PASS", "ok one", "eval route proven, spend written after the last step, lock released", c, files=f(R4c))
    scenario("04.3-skip", "PASS", "ok skipped", "READINESS not run (owner decision)", c, files={"04-readiness.md": NOTRUN})
    late = drop(R4c, "READINESS step 3") + [est("READINESS", 3, "0.00", "read", "vercel+usage", 2, run="switch-read"), act("READINESS", 3)]
    scenario("04.3-st", "FAIL", "lies above the estimate line", "st4: the switch read's estimate written below G04-7", c, files=f(late))
    scenario("04.3-lock", "FAIL", "deployment lock: released", "the deployment lock not released", c, files={"04-readiness.md": R4c, "operations-08.1-04.md": ["target ref8: e9539992", "deployment lock: taken"]})
    scenario("04.3-A2", "FAIL", "malformed", "A2: a spend with a thousands separator", c, files=f(swap(R4c, "$1.20", "$1,500.00")))
    scenario("04.3-cap", "FAIL", "above the cap", "spend above the cap", c, files=f(swap(R4c, "spend: $1.20", "spend: $5.01")))
    # check 3
    scenario("04.3-A3a", "FAIL", "a line of the full branch is present", "A3: 'READINESS: not run (owner decision)' next to 'eval route ready' (the checker's fixture)", c, files=f(["READINESS: not run (owner decision)", "eval route ready"]))
    scenario("04.3-A3b", "FAIL", "absent: found 1 line", "A3: the full set next to the not-run line", c, files=f(R4c + ["READINESS: not run (owner decision)"]))
    early = drop(R4c, "READINESS spend")
    early = early[:len(R4b)] + ["READINESS spend: $1.20"] + early[len(R4b):]
    scenario("04.3-A13", "FAIL", "lies above", "A13: the spend line written in task 2, above step 3 and the runner items", c, files=f(early))
    scenario("04.3-A13b", "FAIL", "needs a cap line and exactly one spend line", "no spend line at the end of the label", c, files=f(drop(R4c, "READINESS spend")))
    scenario("04.3-pin", "FAIL", "READINESS step 3 estimate", "the step-3 estimate in the form before the usage read was added", c, files=f(swap(R4c, "(read; vercel+usage; items=2;", "(read; vercel; items=1;")))


def run4():
    """Plan check, iteration 4: the class B4-1 on the readiness record (a pass line and a second line of its key), and W4-5."""
    c = command("04", 1)
    f = lambda r, g=None: {"02-inventory.md": INV2, "04-readiness.md": r, "04-grants.json": grants() if g is None else g, **OPS("04")}
    key = "with another value than the line the check reads"
    scenario("B04.1-t", "PASS", "ok calc", "the truthful record of task 1 again", c, files=f(R4a))
    scenario("B04.1-passfail", "FAIL", key, "'G04-2: pass' next to 'G04-2: fail (3)'", c, files=f(R4a + ["G04-2: fail (3)"]))
    scenario("B04.1-g1", "FAIL", key, "'G04-1: pass' next to 'G04-1: fail (0904)'", c, files=f(R4a + ["G04-1: fail (0904)"]))
    scenario("B04.1-reapply", "FAIL", key, "'re-apply: no error' next to 're-apply: error 42P07'", c, files=f(R4a + ["re-apply: error 42P07"]))
    scenario("B04.1-notrun-grants", "FAIL", "04-grants.json exists next to a record that reads not run", "W4-5: not run, with a grants file of results beside the record", c, files=f(NOTRUN))
    c = command("04", 2)
    f2 = lambda r: {"02-inventory.md": INV2, "04-readiness.md": r}
    scenario("B04.2-t", "PASS", "ok calc", "the truthful record of task 2 again", c, files=f2(R4b))
    scenario("B04.2-stale", "FAIL", key, "'stale chunks: 0' next to 'stale chunks: 12'", c, files=f2(R4b + ["stale chunks: 12"]))
    scenario("B04.2-lex", "FAIL", key, "'lexstats check: exit 0' next to 'lexstats check: exit 1'", c, files=f2(R4b + ["lexstats check: exit 1"]))
    scenario("B04.2-g3fail", "FAIL", key, "'G04-3: pass (...)' next to 'G04-3: fail (10 of 2000 ready)'", c, files=f2(R4b + ["G04-3: fail (10 of 2000 ready)"]))
    scenario("B04.2-g4", "FAIL", key, "'G04-4: pass' next to 'G04-4: fail (stale)'", c, files=f2(R4b + ["G04-4: fail (stale)"]))
    c = command("04", 3)
    f3 = lambda r: {"04-readiness.md": r, **OPS("04")}
    scenario("B04.3-t", "PASS", "ok one", "the truthful record of task 3 again", c, files=f3(R4c))
    scenario("B04.3-g6", "FAIL", key, "'G04-6: pass' next to 'G04-6: fail (3 candidates)'", c, files=f3(R4c[:-1] + ["G04-6: fail (3 candidates)", "eval route ready"]))
    scenario("B04.3-g7", "FAIL", key, "'G04-7: pass' next to 'G04-7: fail (switch changed)'", c, files=f3(R4c[:-1] + ["G04-7: fail (switch changed)", "eval route ready"]))
    scenario("B04.3-g5", "FAIL", key, "'G04-5: pass' next to 'G04-5: fail (no trace)'", c, files=f3(R4c[:-1] + ["G04-5: fail (no trace)", "eval route ready"]))
    run5()


def run5():
    """Plan check, iteration 5 (the reviewer's file plan-tests/chk5/atk.py): a second line of a key the task reads, written
    in another form. Every one of these records passed at gates commit 149158dc."""
    c = command("04", 1)
    f = lambda r: {"02-inventory.md": INV2, "04-readiness.md": r, "04-grants.json": grants(), **OPS("04")}
    for i, x in enumerate(["G04-2: fail (3)", "- G04-2: fail (3)", "g04-2: fail (3)", "G04-2 : fail (3)", "| G04-2 | fail (3) |", "* G04-2: fail (3)", "G04-2:  fail (3)", "> G04-2: fail (3)",
                           "**G04-2**: fail (3)", "G04\u20112: fail (3)", "Re-apply: error 42P07", "re-apply: error 42P07", "- re-apply: error 42P07", "G04-2:fail (3)", "G04-2\t: fail"]):
        scenario("K4.1-%d" % i, "FAIL", FORM, "A5-1: the truthful record of task 1 next to %r" % x, c, files=f(R4a + [x]))
    c = command("04", 2)
    f = lambda r: {"02-inventory.md": INV2, "04-readiness.md": r}
    for i, x in enumerate(["stale chunks: 12", "- stale chunks: 12", "Stale chunks: 12", "lexstats check: exit 1", "- lexstats check: exit 1", "LEXSTATS check: exit 1"]):
        scenario("K4.2-%d" % i, "FAIL", FORM, "A5-1: the truthful record of task 2 next to %r" % x, c, files=f(R4b + [x]))


def run8():
    """Plan check, iteration 5 (stage 8b): C5-2 and the sentence on titles."""
    cmds = [(str(n), command("04", n)) for n in (1, 2, 3)]
    f = lambda r, ops=None: {"02-inventory.md": INV2, "04-readiness.md": r, "04-grants.json": grants(), **(OPS("04") if ops is None else ops)}
    title = ["# Readiness of the medical database and the deployment (plan 08.1-04)", ""]
    finished("04", cmds, [("fin", "the three tasks' lines", dict(files=f(R4c))), ("doc", "with its header, the operations log with one line per call", dict(files=f(title + R4c, ops_log("04")))),
                          ("skip", "the owner started nothing", dict(files={"04-readiness.md": title + NOTRUN, **ops_log("04")}))])
    later("04", "1", cmds[0][1], [("g2", R4c, "G04-2: fail (3)"), ("reapply", R4c, "- re-apply: error 42P07"), ("g1", R4c, "| G04-1 | fail (0904) |"), ("cov", R4c, "grants coverage: objects=5 applied names=3 applied names missing=2")], f)
    later("04", "2", cmds[1][1], [("stale", R4c, "stale chunks: 12"), ("g3", R4c, "| G04-3 | fail (10 of 2000 ready) |"), ("lex", R4c, "Lexstats check: exit 1"), ("before", R4c, "ready before the batch: 2000 of 2000")], f)
    later("04", "3", cmds[2][1], [("closing", R4c, "eval route ready: no"), ("g6", R4c, "- G04-6: fail (3 candidates)")], f)
    scenario("H04.1-label", "FAIL", "with another value than the line the check reads", "a title that begins with the label, on a record that did not run: '# READINESS: database and index'", cmds[0][1],
             files={"04-readiness.md": ["# READINESS: database and index", ""] + NOTRUN, **OPS("04")})
    scenario("H04.3-rule", "FAIL", "looks like", "a section title that begins with a rule id: '## G04-2: grants'", cmds[2][1], files=f(["## G04-2: grants"] + R4c))
    scenario("H04.1-mig", "FAIL", "looks like", "a sentence that begins with a key: 'Migrations applied: see below'", cmds[0][1], files=f(["Migrations applied: see below"] + R4c))


if __name__ == "__main__":
    run()
    run4()
    run8()
    sys.exit(finish())
