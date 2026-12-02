from lib import *
from t02 import OPS
from t08 import PROV, COPY_E, LIC8, SCR, NOSCR, SCRX, VS, NDS, t2, t3, SAME, SKIP8

# Plan 08.1-22 (gates amendment paragraph 29, owner decision D-53): the in-memory closing on the challenger.
L = "CLOSING"
CAP = "CLOSING cap approved: $12.00 (2026-12-10)"
OS = lambda d="2026-12-11": "CLOSING owner start: %s" % d
PROFILES = ["profile site-ctl-a: documents=789 chunks=24000 spend=$0.60", "profile site-rules-a: documents=789 chunks=23000 spend=$0.60", "profile site-rules-header-a: documents=789 chunks=23000 spend=$0.70"]
STRUCT = {"11-structure-arm.md": PROFILES + ["structure arm recorded"]}
COPIES = ["M10: use: yes (2026-12-01)", "M2: use: yes (2026-12-01)", "M11: use: yes (2026-12-01)", "E1 evaluation use: allowed (2026-11-29)", "E5 evaluation use: allowed (2026-12-01)"]
HEAD = lambda repo="base": reg(repo) + [PROV] + COPIES
S1 = [est(L, 1, "0.00", "read", "supabase", 75, run="cut-export"), "cut export ctl: chunks=24000 sha256 " + HA, "cut export rules: chunks=23000 sha256 " + HB, "cut export rules-header: chunks=23000 sha256 " + HC, act(L, 1)]
S2 = lambda rows="e1+e5", amount="5.07": [OS(), est(L, 2, amount, "model call", rows, 70000, "uncertain", "no site change", "closing-embed"), act(L, 2, "4.10")]
CH = lambda c="M10", r="M2": ["screen challenger: " + c, "screen runner-up: " + r]
MEM = lambda scr=None: {"08-in-memory.md": t3(scr=scr)}
CONFIGS = ["ctl", "rules", "rules-header", "rules-dict", "rules-header-dict"]
NAMES = ["chunk structure", "header", "combination", "leave-one-out header", "leave-one-out dictionary"]
DIFFS = {"chunk structure": "+0.031", "header": "+0.012", "combination": "+0.060", "leave-one-out header": "+0.026", "leave-one-out dictionary": "+0.008"}


def task1(models="default, M10, M2", copied=None, step2=None, notrun=(), repo="base"):
    """The record after task 1: the cap, the copied screen lines, the cut export, the embeddings of the other models, the models line."""
    copied = CH() if copied is None else copied
    step2 = (S2() if models != "default" else []) if step2 is None else step2
    return HEAD(repo) + copied + [CAP] + S1 + step2 + ["closing %s: not run (%s)" % (m, why) for m, why in notrun] + ["closing models: " + models]


def cells(models=("default", "M10", "M2"), diffs=None):
    out = []
    for m in models:
        out += ["cell %s %s: recall_at_10=0.880 mrr_at_10=0.790 doc_at_1=0.720" % (m, c) for c in CONFIGS]
        d = dict(DIFFS, **(diffs or {}))
        out += ["%s on %s: %s [-0.010, +0.070] %s" % (n, m, d[n], NDS) for n in NAMES]
    return out


S4 = lambda os=True, actual="4.60": ([OS()] if os else []) + [est(L, 4, "5.67", "model call", "e1", 199500, "uncertain", "no site change", "closing-rerank"), act(L, 4, actual)]
S5 = [est(L, 5, "0.00", "read", "usage", 1, run="usage-read"), act(L, 5)]
RULE = lambda final="M10", s="holds", h="holds", dct="removed", conf="chunk structure, header": ["final model: " + final, "lever chunk structure: " + s, "lever header: " + h, "lever dictionary: " + dct, "closing configuration: " + conf]
NOFT = ["fine-tuned entry: not available (no tuned model)"]
LEAK = lambda v=0, s=0, e=0: "leakage check: training documents=4200 in VERDICT=%d in SELECT=%d evidence documents of the selection population=%d" % (v, s, e)
S3 = [est(L, 3, "0.00", "read", "supabase", 12, run="ft-files"), act(L, 3)]
FT = S3 + [LEAK(), SCRX("FT", "0.895", "0.801", "0.741", "0.930", VS("shown better", NDS, NDS)), "screen latency FT: local p50 40 ms p95 90 ms calls=266 (no endpoint)", "fine-tuned entry: made"]
JS = {"cells": [{"model": m, "configuration": c, "recall_at_10": 0.88, "mrr_at_10": 0.79, "doc_at_1": 0.72} for m in ("default", "M10", "M2") for c in CONFIGS], "readings": [], "method": {"items": 266}}


def task2(t1=None, models=("default", "M10", "M2"), s4=None, rule=None, ft=None, spend="8.70", diffs=None):
    """The finished record: the fine-tuned entry or its line, the rerank step, the cells and readings, the rule lines, the usage read, the spend."""
    ft = NOFT if ft is None else ft
    pre = [l for l in ft if l.startswith(("CLOSING step 3", "leakage check"))]
    post = [l for l in ft if l not in pre]
    return (task1() if t1 is None else t1) + pre + (S4(os=False) if s4 is None else s4) + cells(models, diffs) + (RULE() if rule is None else rule) + post + S5 + ["CLOSING spend: $" + spend, "closing recorded"]


def run():
    f = lambda r, j=None, mem=None, struct=None: {"22-closing.md": r, **({"22-closing.json": j} if j is not None else {}), **OPS("22"), **(MEM() if mem is None else mem), **(STRUCT if struct is None else struct)}
    k = dict(licence=LIC8)
    c = command("22", 1)
    scenario("22.1-t", "PASS", "ok one", "the cap from the owner's word, three cuts, the challenger and the runner-up embedded", c, files=f(task1()), **k)
    only = task1("default", copied=CH("none", "none"))
    scenario("22.1-t2", "PASS", "ok one", "no challenger: the default model alone, no step 2", c, files=f(only, mem={"08-in-memory.md": t3(scr=[l.replace("challenger: M10", "challenger: none").replace("runner-up: M2", "runner-up: none") for l in SCR])}), **k)
    nos = task1("default", copied=NOSCR())
    scenario("22.1-t3", "PASS", "ok one", "the screen was not run: the copy of its not-run line, the default model alone", c, files=f(nos, mem=MEM(NOSCR())), **k)
    capped = task1("default, M10", step2=S2("e1", "4.68"), notrun=[("M2", "cap")])
    scenario("22.1-t4", "PASS", "ok one", "the runner-up left out by the cap, with its not-run line", c, files=f(capped), **k)
    declined = task1("default", step2=[est(L, 2, "5.07", "model call", "e1+e5", 70000, "uncertain", "no site change", "closing-embed")], notrun=[("M10", "owner decision"), ("M2", "owner decision")])
    scenario("22.1-t5", "PASS", "ok one", "the owner did not start the embeddings: both models not run, the estimate line stays", c, files=f(declined), **k)
    for why in ("precondition", "cap", "owner decision"):
        scenario("22.1-skip-" + why.split()[0], "PASS", "ok skipped", "CLOSING not run (%s): the one line and nothing else of the label" % why, c, files=f(HEAD() + ["CLOSING: not run (%s)" % why]), **k)
    scenario("22.1-A3", "FAIL", "a line of the full branch is present", "not run, with a cut export line", c, files=f(HEAD() + ["CLOSING: not run (cap)", S1[1]]), **k)
    scenario("22.1-A3b", "FAIL", "a line of the full branch is present", "not run for want of a cap, with a cap line", c, files=f(HEAD() + [CAP, "CLOSING: not run (cap)"]), **k)
    scenario("22.1-E14", "FAIL", "absent: found 1 line", "the full record next to the not-run line", c, files=f(task1() + ["CLOSING: not run (owner decision)"]), **k)
    scenario("22.1-cap", "FAIL", "CLOSING cap approved", "cuts exported and models embedded with no cap line", c, files=f(drop(task1(), "CLOSING cap approved")), **k)
    scenario("22.1-prof", "FAIL", "profile site-rules-header-a", "the structure record lacks the header profile", c, files=f(task1(), struct={"11-structure-arm.md": PROFILES[:2] + ["structure arm recorded"]}), **k)
    scenario("22.1-cut", "FAIL", "rules-header in cut export %L", "one cut export line missing", c, files=f(drop(task1(), "cut export rules-header")), **k)
    scenario("22.1-m10", "FAIL", "does not hold: m10 + n10 == ch", "the challenger is M10 and the record neither reads it nor says why not", c, files=f(task1("default", step2=[])), **k)
    scenario("22.1-m2", "FAIL", "does not hold: m2 + n2 == ru", "M2 among the models although the runner-up line reads none", c, files=f(task1(copied=CH("M10", "none")), mem={"08-in-memory.md": t3(scr=[l.replace("runner-up: M2", "runner-up: none") for l in SCR])}), **k)
    scenario("22.1-copy", "FAIL", "screen challenger", "the copied challenger line is not the in-memory record's", c, files=f(task1("default", copied=CH("none", "none"), step2=[])), **k)
    scenario("22.1-R11", "FAIL", "no 'CLOSING owner start:", "the embeddings recorded with no owner start", c, files=f(drop(task1(), "CLOSING owner start")), **k)
    scenario("22.1-cert", "FAIL", "found 0 line(s): CLOSING step 2 estimate", "the embeddings estimated 'certain'", c, files=f(swap(task1(), "; uncertain; no site change; run=closing-embed", "; certain; no site change; run=closing-embed")), **k)
    scenario("22.1-prov", "FAIL", "so the record holds the line 'results: provisional (no reviewer)'", "no reviewer yet, and the record has no provisional line", c, files=f(drop(task1(), "results:")), **k)
    scenario("22.1-A4", "FAIL", "a product path differs", "A4: a committed product change", c, repo="prod", files=f(task1(repo="prod")), **k)

    c = command("22", 2)
    f2 = lambda r, j=JS, **kw: f(r, j, **kw)
    scenario("22.2-t", "PASS", "ok one", "three models, five cells and five readings each, the rule on M10, no tuned model", c, files=f2(task2()), **k)
    scenario("22.2-t2", "PASS", "ok one", "the fine-tuned entry made after a leakage check that reads 0", c, files=f2(task2(ft=FT)), **k)
    d1 = task2(t1=only, models=("default",), s4=S4(actual="1.80"), rule=RULE("default"), spend="1.90")
    scenario("22.2-t3", "PASS", "ok one", "the default model alone: it is the final model", c, files=f2(d1, mem={"08-in-memory.md": t3(scr=[l.replace("challenger: M10", "challenger: none").replace("runner-up: M2", "runner-up: none") for l in SCR])}), **k)
    two = task2(t1=capped, models=("default", "M10"))
    scenario("22.2-t4", "PASS", "ok one", "the default model and the challenger", c, files=f2(two), **k)
    leaked = S3 + [LEAK(0, 0, 3), "fine-tuned entry: not available (leakage check failed)"]
    scenario("22.2-t5", "PASS", "ok one", "three training documents among the evidence documents: the entry is not made", c, files=f2(task2(ft=leaked)), **k)
    none = task2(rule=RULE("M10", "removed", "removed", "removed", "none"), diffs={"chunk structure": "+0.010", "leave-one-out header": "-0.004"})
    scenario("22.2-t6", "PASS", "ok one", "no lever holds on the final model: the configuration reads none", c, files=f2(none), **k)
    scenario("22.2-skip", "PASS", "ok skipped", "CLOSING not run (cap)", c, files=f(HEAD() + ["CLOSING: not run (cap)"]), **k)
    scenario("22.2-rule1", "FAIL", "does not hold: (hh == 1) == (lh > 0.02)", "the header reads 'holds' with a leave-one-out difference of +0.012", c, files=f2(task2(diffs={"leave-one-out header": "+0.012"})), **k)
    scenario("22.2-rule2", "FAIL", "does not hold: (hd == 1) == (ld > 0.02)", "the dictionary reads 'removed' with a leave-one-out difference of +0.030", c, files=f2(task2(diffs={"leave-one-out dictionary": "+0.030"})), **k)
    scenario("22.2-rule3", "FAIL", "does not hold: (hs == 1) == (cs > 0.02)", "the chunk structure reads 'holds' at exactly the band", c, files=f2(task2(diffs={"chunk structure": "+0.020"})), **k)
    scenario("22.2-conf", "FAIL", "does not hold: c2 == hh", "the configuration leaves out a lever that holds", c, files=f2(task2(rule=RULE(conf="chunk structure"))), **k)
    scenario("22.2-final", "FAIL", "final model: M10", "the default model named final although the challenger has cells", c, files=f2(task2(rule=RULE("default"))), **k)
    scenario("22.2-cell", "FAIL", "cell M10", "one cell of the challenger missing", c, files=f2(drop(task2(), "cell M10 rules-dict")), **k)
    scenario("22.2-extra", "FAIL", "a line of the full branch is present", "cells of M2 although the models line does not name it", c, files=f2(task2(t1=capped)), **k)
    scenario("22.2-ft1", "FAIL", "does not hold: made == ft", "the entry reads 'made' without the tuned model's screen line", c, files=f2(drop(task2(ft=FT), "screen FT")), **k)
    scenario("22.2-ft2", "FAIL", "does not hold: (lf == 1) == (v + s + e > 0)", "the entry made although the leakage check counts two SELECT documents", c, files=f2(swap(task2(ft=FT), LEAK(), LEAK(0, 2, 0))), **k)
    scenario("22.2-ft3", "FAIL", "a line of the full branch is present", "no tuned model, with a leakage line", c, files=f2(task2(ft=NOFT + [LEAK()])), **k)
    scenario("22.2-R11", "FAIL", "no 'CLOSING owner start:", "the rerank requests recorded with no owner start", c, files=f2(drop(d1, "CLOSING owner start"), mem={"08-in-memory.md": t3(scr=[l.replace("challenger: M10", "challenger: none").replace("runner-up: M2", "runner-up: none") for l in SCR])}), **k)
    scenario("22.2-spend", "FAIL", "above the cap", "a spend above the cap the owner named", c, files=f2(swap(task2(), "CLOSING spend: $8.70", "CLOSING spend: $12.50")), **k)
    scenario("22.2-json", "FAIL", "cells", "the finished record without the cell entries of the number file", c, files=f2(task2(), {"cells": []}), **k)
    scenario("22.2-two", "FAIL", KEYED, "two closing configuration lines", c, files=f2(task2() + ["closing configuration: none"]), **k)


def run8():
    """C5-2 for plan 08.1-22: both commands on finished records."""
    cmds = [(str(n), command("22", n)) for n in (1, 2)]
    f = lambda r, j=JS: {"22-closing.md": r, "22-closing.json": j, **OPS("22"), **MEM(), **STRUCT}
    k = dict(licence=LIC8)
    finished("22", cmds, [("three", "the default model, the challenger and the runner-up; no tuned model", dict(files=f(task2()), **k)),
                          ("ft", "with the fine-tuned entry made", dict(files=f(task2(ft=FT)), **k)),
                          ("skip", "the owner named no cap", dict(files=f(HEAD() + ["CLOSING: not run (cap)"], None), **k))])
