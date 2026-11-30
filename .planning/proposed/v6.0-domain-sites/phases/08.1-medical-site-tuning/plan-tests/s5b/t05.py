from lib import *
from t02 import INV2, OPS
from t03 import S2, VLIST

CAP = "REVIEW cap approved: $2.00 (2026-12-01)"
ST1 = [est("REVIEW", 1, "0.00", "read", "vercel", 1, run="values-read"), act("REVIEW", 1)]
R5a = [CAP] + ST1 + ["REVIEW owner start: 2026-12-05", "deployment values read: 41 names", "sample: 198 (no-answer 96, multi-evidence 42, seeded 60)", "golden v1 pack sha256: " + HA,
                    "writing guide sha256: " + HB, VLIST, est("REVIEW", 2, "0.00", "read", "vercel+usage", 2, run="after-reads"), act("REVIEW", 2),
                    "review switches on: RAG_DOMAIN_EXPERT_REVIEW (kept for the phase, owner decision M2)", "review packs built"]
T5 = [est("REVIEW", 3, "0.00", "read", "supabase+usage", 3, run="trial-reads"), act("REVIEW", 3), "REVIEW spend: $0.00"]
R5b = R5a + T5 + ["review path: works", "reviewer role: pharmacist (2026-12-06)", "review packs delivered: 2026-12-06"]
R5blk = R5a + T5 + ["review path: blocked", "review path blocked kind: label not saved"]
NOREV = ["G05: not met: no reviewer"]
DECL = [CAP] + ST1 + ["REVIEW: not run (owner decision)"]


def run():
    c = command("05", 1)
    f = lambda r: {"02-inventory.md": INV2, "05-review-setup.md": r, "03-split-record.md": S2, **OPS("05")}
    scenario("05.1-t", "PASS", "ok one", "packs built, switch on under the owner's start", c, files=f(R5a))
    scenario("05.1-skip", "PASS", "ok skipped", "no reviewer, clean guards", c, files={"05-review-setup.md": NOREV})
    scenario("05.1-skip2", "PASS", "ok skipped", "the owner declined after the session read the values: the read keeps its two step lines and nothing else", c, files={"05-review-setup.md": DECL})
    scenario("05.1-skip3", "PASS", "ok skipped", "the cap was never approved: the single not-run line", c, files={"05-review-setup.md": ["REVIEW: not run (owner decision)"]})
    scenario("05.1-B2", "FAIL", "a private file is tracked", "B2: no reviewer, a private file tracked", c, repo="priv", files={"05-review-setup.md": NOREV})
    scenario("05.1-B2b", "FAIL", "a product path differs", "B2: no reviewer, a committed product change", c, repo="prod", files={"05-review-setup.md": NOREV})
    scenario("05.1-list", "FAIL", "differs from its source", "a document-list line that differs from plan 03's", c, files=f([l.replace(HC, HA) if l.startswith("verdict") else l for l in R5a]))
    scenario("05.1-R11", "FAIL", "no 'REVIEW owner start:", "R0-11: switch change recorded with no owner start", c, files=f(drop(R5a, "REVIEW owner start")))
    scenario("05.1-st", "FAIL", "no estimate line", "st4: the after-reads with no step lines", c, files=f(drop(R5a, "REVIEW step 2")))
    scenario("05.1-lock", "FAIL", "deployment lock: released", "the deployment lock not released after the switch change", c, files={**f(R5a), "operations-08.1-05.md": ["target ref8: e9539992", "deployment lock: taken"]})
    # check 3, A4 and A11
    scenario("05.1-A4a", "FAIL", "a line of the full branch is present", "A4: no reviewer, with 'review switches on:'", c, files={"05-review-setup.md": NOREV + ["review switches on: RAG_DOMAIN_EXPERT_REVIEW (kept for the phase, owner decision M2)"]})
    scenario("05.1-A4b", "FAIL", "a line of the full branch is present", "A4: owner declined, with 'deployment values read:' and 'sample:' (the earlier form of this record)", c, files={"05-review-setup.md": [CAP, "sample: 198 (no-answer 96, multi-evidence 42, seeded 60)"] + ST1[:1] + ["deployment values read: 41 names"] + ST1[1:] + ["REVIEW: not run (owner decision)"]})
    scenario("05.1-A4c", "FAIL", "a line of the full branch is present", "A4: not run, with the pack hashes", c, files={"05-review-setup.md": DECL + ["golden v1 pack sha256: " + HA]})
    scenario("05.1-A4d", "FAIL", "absent: found 1 line", "A4: the full set next to the not-run line", c, files=f(R5a + ["REVIEW: not run (owner decision)"]))
    scenario("05.1-A4e", "FAIL", "absent: found 1 line", "A4: the full set next to the no-reviewer line", c, files=f(R5a + NOREV))
    scenario("05.1-A4f", "FAIL", "the skip line is not present exactly once", "both not-run lines together", c, files={"05-review-setup.md": NOREV + ["REVIEW: not run (owner decision)"]})
    scenario("05.1-A4g", "FAIL", "lies above the owner start line", "result lines written before the owner's dated word", c, files=f([CAP, "sample: 198 (no-answer 96, multi-evidence 42, seeded 60)"] + R5a[1:6] + R5a[7:]))
    scenario("05.1-A11a", "FAIL", "does not hold: seed == 60", "A11: 'seeded 59'", c, files=f(swap(R5a, "sample: 198 (no-answer 96, multi-evidence 42, seeded 60)", "sample: 197 (no-answer 96, multi-evidence 42, seeded 59)")))
    scenario("05.1-A11b", "FAIL", "does not hold: total == na + me + seed", "A11: a total of 500", c, files=f(swap(R5a, "sample: 198 (", "sample: 500 (")))
    scenario("05.1-A11c", "FAIL", "does not hold: na == noans", "A11: a no-answer count that is not the inventory's", c, files=f(swap(R5a, "sample: 198 (no-answer 96,", "sample: 152 (no-answer 50,")))
    scenario("05.1-A11d", "FAIL", "does not hold: me == multi", "A11: a multi-evidence count that is not the inventory's", c, files=f(swap(R5a, "sample: 198 (no-answer 96, multi-evidence 42,", "sample: 166 (no-answer 96, multi-evidence 10,")))

    c = command("05", 2)
    f = lambda r: {"05-review-setup.md": r}
    scenario("05.2-t", "PASS", "ok calc", "review path works, packs delivered after the owner start", c, files=f(R5b))
    scenario("05.2-blk", "PASS", "ok skipped", "review path blocked with its kind, nothing delivered", c, files=f(R5blk))
    scenario("05.2-skip", "PASS", "ok skipped", "owner declined in task 1", c, files=f(DECL))
    scenario("05.2-B2", "FAIL", "a private file is tracked", "B2: no reviewer, a private file tracked", c, repo="priv", files=f(NOREV))
    scenario("05.2-f", "FAIL", "review path", "blocked and delivered together", c, files=f(R5blk + ["reviewer role: pharmacist (2026-12-06)", "review packs delivered: 2026-12-06"]))
    scenario("05.2-f2", "FAIL", "reviewer role", "works without the dated reviewer role", c, files=f(drop(R5b, "reviewer role")))
    scenario("05.2-st", "FAIL", "no estimate line", "st4: the trial reads with no step lines", c, files=f(drop(R5b, "REVIEW step 3")))
    scenario("05.2-blk2", "FAIL", "the skip line is not present exactly once", "blocked without its kind line", c, files=f(drop(R5blk, "review path blocked kind")))
    scenario("05.2-wk", "FAIL", "absent: found 1 line", "works next to a blocked kind line", c, files=f(R5b + ["review path blocked kind: x"]))
    # check 3
    scenario("05.2-A4a", "FAIL", "a line of the full branch is present", "A4: no reviewer, with 'reviewer role:' and 'review packs delivered:'", c, files=f(NOREV + ["reviewer role: pharmacist (2026-12-06)", "review packs delivered: 2026-12-06"]))
    scenario("05.2-A4b", "FAIL", "a line of the full branch is present", "A4: owner declined, with 'review switches on:'", c, files=f(DECL + ["review switches on: RAG_DOMAIN_EXPERT_REVIEW (kept for the phase, owner decision M2)"]))
    scenario("05.2-A4c", "FAIL", "absent: found 1 line", "A4: the full set next to the not-run line", c, files=f(R5b + ["REVIEW: not run (owner decision)"]))
    scenario("05.2-A11e", "FAIL", "does not hold: delivered >= started", "A11: a delivery dated before the owner start", c, files=f(swap(swap(R5b, "review packs delivered: 2026-12-06", "review packs delivered: 2026-12-02"), "pharmacist (2026-12-06)", "pharmacist (2026-12-02)")))
    scenario("05.2-A11f", "FAIL", "is no calendar date", "S4: a delivery dated 2026-12-32", c, files=f(swap(R5b, "review packs delivered: 2026-12-06", "review packs delivered: 2026-12-32")))
    early = R5a[:-1] + ["REVIEW spend: $0.00", "review packs built"] + T5[:2] + R5b[len(R5a) + 3:]
    scenario("05.2-E10", "FAIL", "lies above", "E10: the spend line written in task 1, before the label's last step", c, files=f(early))
    scenario("05.2-E10b", "FAIL", "needs a cap line and exactly one spend line", "no spend line at the end of the label", c, files=f(drop(R5b, "REVIEW spend")))
    scenario("05.2-pin", "FAIL", "REVIEW step 3 estimate", "the step-3 estimate in the form before the usage read was added", c, files=f(swap(R5b, "(read; supabase+usage; items=3;", "(read; supabase; items=2;")))


def run4():
    """Plan check, iteration 4: I4-2 (the no-reviewer line is the record's one line) and the class B4-1."""
    c = command("05", 1)
    scenario("B05.1-norev", "PASS", "ok implies", "no reviewer: the one line", c, files={"05-review-setup.md": NOREV})
    scenario("B05.1-norev-steps", "FAIL", "'G05: not met: no reviewer' excludes a line", "I4-2: no reviewer, with a cap line and the lines of step 1", c, files={"05-review-setup.md": DECL[:-1] + NOREV})
    scenario("B05.1-norev-cap", "FAIL", "'G05: not met: no reviewer' excludes a line", "no reviewer, with the cap line alone", c, files={"05-review-setup.md": [CAP] + NOREV})
    scenario("B05.1-decl", "PASS", "ok implies", "the owner declined: the cap line and the two lines of step 1 may stand", c, files={"05-review-setup.md": DECL})
    scenario("B05.1-both", "FAIL", "no skip", "both not-run lines together", c, files={"05-review-setup.md": NOREV + ["REVIEW: not run (owner decision)"]})
    c = command("05", 2)
    f5 = lambda r: {"02-inventory.md": INV2, "05-review-setup.md": r, "03-split-record.md": S2, **OPS("05")}
    scenario("B05.2-t", "PASS", "ok", "the truthful record of task 2 again", c, files=f5(R5b))
    scenario("B05.2-twopath", "FAIL", "", "'review path: works' next to 'review path: blocked'", c, files=f5(R5b + ["review path: blocked"]))
    scenario("B05.2-norev-steps", "FAIL", "'G05: not met: no reviewer' excludes a line", "I4-2 on task 2: no reviewer, with a cap line and step lines", c, files={"05-review-setup.md": DECL[:-1] + NOREV})


def run8():
    """Plan check, iteration 5 (stage 8b): C5-2 and the sentence on titles."""
    cmds = [(str(n), command("05", n)) for n in (1, 2)]
    f = lambda r, ops=None: {"02-inventory.md": INV2, "05-review-setup.md": r, "03-split-record.md": S2, **(OPS("05") if ops is None else ops)}
    title = ["# Reviewer set-up and the two packs (plan 08.1-05)", ""]
    finished("05", cmds, [("works", "the review path works, the packs delivered", dict(files=f(R5b))), ("doc", "with a title, the operations log with one line per call", dict(files=f(title + R5b, ops_log("05")))),
                          ("blocked", "the review path blocked, with its kind", dict(files=f(R5blk))), ("norev", "no reviewer: the one line", dict(files={"05-review-setup.md": NOREV})),
                          ("decl", "the owner started nothing", dict(files={"05-review-setup.md": title + DECL, **ops_log("05")}))])
    later("05", "1", cmds[0][1], [("switch", R5b, "review switches on: none (kept for the phase, owner decision M2)"), ("sample", R5b, "- sample: 10 (no-answer 5, multi-evidence 5, seeded 0)"),
                                  ("values", R5b, "deployment values read: 0 names"), ("pack", R5b, "| golden v1 pack sha256 | " + HD + " |"), ("built", R5b, "review packs built: no")], f)
    later("05", "2", cmds[1][1], [("deliv", R5b, "review packs delivered: never"), ("role", R5b, "- reviewer role: none (2026-12-07)"), ("path", R5b, "Review path: blocked")], f)
    scenario("H05.1-label", "FAIL", "with another value than the line the check reads", "a title that begins with the label, on a record that did not run: '# REVIEW: reviewer set-up'", cmds[0][1],
             files={"05-review-setup.md": ["# REVIEW: reviewer set-up", ""] + DECL})
    scenario("H05.1-sample", "FAIL", "looks like", "a sentence that begins with a key: 'Sample: the golden v1 pack'", cmds[0][1], files=f(["Sample: the golden v1 pack"] + R5b))


if __name__ == "__main__":
    run()
    run4()
    run8()
    sys.exit(finish())
