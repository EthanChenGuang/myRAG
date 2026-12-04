from lib import *
from t02 import OPS
from t08 import PROV, LIC8, SCR, NOSCR, SCRX, VS, NDS, t3

# Plan 08.1-22 (gates amendment paragraph 29 as revised on 2026-12-02, owner decision D-53): the in-memory closing reads
# the candidate of plan 08.1-13 on the default model and the challenger; the leakage check comes first and needs no cap.
L = "CLOSING"
CAP = "CLOSING cap approved: $10.00 (2026-12-10)"
OS = lambda d="2026-12-11": "CLOSING owner start: %s" % d
PROFILES = ["profile site-ctl-a: documents=789 chunks=24000 spend=$0.60", "profile site-rules-a: documents=789 chunks=23000 spend=$0.60", "profile site-rules-header-a: documents=789 chunks=23000 spend=$0.70"]
STRUCT = {"11-structure-arm.md": PROFILES + ["structure arm recorded"]}
COPIES = ["M10: use: yes (2026-12-01)", "M2: use: yes (2026-12-01)", "M11: use: yes (2026-12-01)", "E1 evaluation use: allowed (2026-11-29)", "E5 evaluation use: allowed (2026-12-01)"]
LEAK = lambda v=0, s=0, e=0: "leakage check: training documents=4200 in VERDICT=%d in SELECT=%d evidence documents of the selection population=%d" % (v, s, e)
LEAKS = lambda v=0, s=0, e=0: [LEAK(v, s, e), "leakage: " + ("none found" if v + s + e == 0 else "found")]
NOLEAK = lambda why="no bundle": ["leakage check: not made (%s)" % why, "leakage: not checked"]
FT15 = {"15-finetune.md": ["train-role check: non-train documents in bundle train split = 0"]}  # a bundle was exported
S3 = [est(L, 3, "0.00", "read", "supabase", 2, run="ft-list"), act(L, 3)]
HEAD = lambda repo="base", leak=None: reg(repo) + [PROV] + COPIES + (LEAKS() if leak is None else leak)
COMP = "bm25, structure (V3), terminology"


def cand(label="V9", comp=COMP):
    """The record of plan 08.1-13 as far as this plan reads it."""
    v9 = comp if label == "V9" else "none"
    l9 = comp if label == "L9" else "none"
    return {"13-candidate.md": ["V9 composition: " + v9, "L9 composition: " + l9, "candidate if E1 confirmed: " + label, "candidate if E1 pending: none", "candidate recorded"]}


def subj(label="V9", cells="rules-header-dict", notc="bm25 component", comp=COMP):
    if label == "none":
        return ["candidate if E1 confirmed: none", "closing subject: none (no candidate)"]
    return (["candidate if E1 confirmed: " + label] + (["%s composition: %s" % (label, comp)] if label in ("V9", "L9") else [])
            + ["closing subject: " + label, "closing cells: " + cells, "closing not carried: " + notc])


S1 = [est(L, 1, "0.00", "read", "supabase", 75, run="cut-export"), "cut export ctl: chunks=24000 sha256 " + HA, "cut export rules: chunks=23000 sha256 " + HB, "cut export rules-header: chunks=23000 sha256 " + HC, act(L, 1)]
S2 = lambda rows="e1+e5", amount="4.81": [OS(), est(L, 2, amount, "model call", rows, 70000, "uncertain", "no site change", "closing-embed"), act(L, 2, "4.10")]
CH = lambda c="M10", r="M2": ["screen challenger: " + c, "screen runner-up: " + r]
MEM = lambda scr=None: {"08-in-memory.md": t3(scr=scr)}
NOCH = [l.replace("challenger: M10", "challenger: none").replace("runner-up: M2", "runner-up: none") for l in SCR]
NORU = [l.replace("runner-up: M2", "runner-up: none") for l in SCR]


def task1(models="default, M10, M2", copied=None, step2=None, notrun=(), sub=None, repo="base", leak=None):
    """The record after task 1: the leakage lines, the cap, the subject, the copied screen lines, the cut export, the embeddings, the models line."""
    copied = CH() if copied is None else copied
    step2 = (S2() if models != "default" else []) if step2 is None else step2
    return HEAD(repo, leak) + [CAP] + (subj() if sub is None else sub) + copied + S1 + step2 + ["closing %s: not run (%s)" % (m, why) for m, why in notrun] + ["closing models: " + models]


CUTS = ["ctl", "rules", "rules-header"]
EXTRA = {"base-dict": ["base-dict"], "rules-dict": ["rules-dict"], "rules-header-dict": ["rules-header-dict", "rules-dict"]}
CELL = lambda m, c: "cell %s %s: recall_at_10=0.880 mrr_at_10=0.790 doc_at_1=0.720" % (m, c)
RDG = lambda name, m, d: "%s on %s: %s [-0.010, +0.070] %s" % (name, m, d, NDS)
VSD = lambda m, a="shown better", b=NDS, c=NDS: "closing %s vs default: recall_at_10 %s mrr_at_10 %s doc_at_1 %s" % (m, a, b, c)
DIFFS = {"chunk structure": "+0.031", "header": "+0.012", "combination": "+0.060", "leave-one-out header": "+0.026", "leave-one-out dictionary": "+0.008"}


def cells(models=("default", "M10", "M2"), c="rules-header-dict", diffs=None, vs=None):
    """The cell lines and the reading lines G22-3 and G22-4 give for the configuration c of the subject (None: no subject)."""
    d = dict(DIFFS, **(diffs or {}))
    out = []
    for m in models:
        if m == "M2":
            out += [CELL(m, c)] if c not in (None, "base") else []
            continue
        out += [CELL(m, x) for x in CUTS + EXTRA.get(c, [])]
        out += [RDG("chunk structure", m, d["chunk structure"]), RDG("header", m, d["header"])]
    if c is None:
        return out + ["closing on the candidate: not run (no candidate)"]
    if c != "base":
        out += [RDG("combination", m, d["combination"]) for m in models]
    out += [(vs or {}).get(m, VSD(m)) for m in models if m != "default"]
    for m in models:
        if m != "M2" and c.startswith("rules-header"):
            out.append(RDG("leave-one-out header", m, d["leave-one-out header"]))
        if m != "M2" and c.endswith("-dict"):
            out.append(RDG("leave-one-out dictionary", m, d["leave-one-out dictionary"]))
    return out


S4 = lambda os=True, actual="4.20": ([OS()] if os else []) + [est(L, 4, "4.56", "model call", "e1", 146300, "uncertain", "no site change", "closing-rerank"), act(L, 4, actual)]
S5 = [est(L, 5, "0.00", "read", "usage", 1, run="usage-read"), act(L, 5)]
RULE = lambda final="M10", s="holds", h="holds", dct="removed", conf="chunk structure, header", flag="dictionary on M10": ["final model: " + final, "lever chunk structure: " + s, "lever header: " + h, "lever dictionary: " + dct, "closing configuration: " + conf, "removal flag: " + flag]
NOFT = ["fine-tuned entry: not available (no tuned model)"]
S6 = [est(L, 6, "0.00", "read", "supabase", 12, run="ft-model"), act(L, 6)]
FT = S6 + [SCRX("FT", "0.895", "0.801", "0.741", "0.930", VS("shown better", NDS, NDS)), "screen latency FT: local p50 40 ms p95 90 ms calls=266 (no endpoint)", "fine-tuned entry: made"]
JS = {"cells": [{"model": m, "configuration": c, "recall_at_10": 0.88, "mrr_at_10": 0.79, "doc_at_1": 0.72} for m in ("default", "M10") for c in CUTS], "readings": [], "method": {"items": 266}}


def task2(t1=None, models=("default", "M10", "M2"), c="rules-header-dict", s4=None, rule=None, ft=None, spend="8.40", diffs=None, vs=None):
    """The finished record: the rerank step, the cells and readings, the rule lines, the fine-tuned entry or its line, the usage read, the spend."""
    ft = NOFT if ft is None else ft
    pre = [l for l in ft if l.startswith("CLOSING step 6")]
    post = [l for l in ft if l not in pre]
    rule = ([] if c is None else RULE()) if rule is None else rule
    return (task1() if t1 is None else t1) + pre + (S4(os=False) if s4 is None else s4) + cells(models, c, diffs, vs) + rule + post + S5 + ["CLOSING spend: $" + spend, "closing recorded"]


def run():
    f = lambda r, j=None, mem=None, struct=None, k13=None, ft15=FT15: {"22-closing.md": r, **({"22-closing.json": j} if j is not None else {}), **OPS("22"), **(MEM() if mem is None else mem), **(STRUCT if struct is None else struct), **(cand() if k13 is None else k13), **(ft15 or {})}
    k = dict(licence=LIC8)
    c = command("22", 1)
    scenario("22.1-t", "PASS", "ok one", "the leakage lines, the cap from the owner's word, the subject V9, three cuts, the challenger and the runner-up embedded", c, files=f(task1()), **k)
    only = task1("default", copied=CH("none", "none"))
    scenario("22.1-t2", "PASS", "ok one", "no challenger: the default model alone, no step 2", c, files=f(only, mem=MEM(NOCH)), **k)
    nos = task1("default", copied=NOSCR())
    scenario("22.1-t3", "PASS", "ok one", "the screen was not run: the copy of its not-run line, the default model alone", c, files=f(nos, mem=MEM(NOSCR())), **k)
    capped = task1("default, M10", step2=S2("e1", "4.68"), notrun=[("M2", "cap")])
    scenario("22.1-t4", "PASS", "ok one", "the runner-up left out by the cap, with its not-run line", c, files=f(capped), **k)
    declined = task1("default", step2=[est(L, 2, "4.81", "model call", "e1+e5", 70000, "uncertain", "no site change", "closing-embed")], notrun=[("M10", "owner decision"), ("M2", "owner decision")])
    scenario("22.1-t5", "PASS", "ok one", "the owner did not start the embeddings: both models not run, the estimate line stays", c, files=f(declined), **k)
    nosub = task1("default, M10", sub=subj("none"), step2=S2("e1", "4.68"))
    scenario("22.1-t6", "PASS", "ok one", "plan 08.1-13 named no candidate: the subject reads none, the simulation still has its models, the runner-up has no line", c, files=f(nosub, k13=cand("none")), **k)
    for n, (label, cl, notc, comp) in enumerate([("V3", "rules-header", "none", None), ("V4", "rules-header", "attribute filter", None), ("V5", "base-dict", "none", None), ("V1", "base", "bm25 component", None),
                                                 ("L0", "base", "in-app reranker", None), ("V2C", "ctl", "none", None), ("V2", "rules", "none", None), ("V9", "rules", "bm25 component", "bm25, structure (V2)"),
                                                 ("V9", "rules-header-dict", "attribute filter", "structure (V4), terminology"), ("L9", "base-dict", "bm25 component, in-app reranker", "bm25, terminology"),
                                                 ("L4", "rules-header", "attribute filter, in-app reranker", None), ("V9", "rules-dict", "none", "structure (V2), terminology")]):
        scenario("22.1-map%d" % n, "PASS", "ok one", "the subject %s%s is carried as %s; not carried: %s" % (label, " (%s)" % comp if comp else "", cl, notc), c,
                 files=f(task1(sub=subj(label, cl, notc, comp or COMP)), k13=cand(label, comp or COMP)), **k)
    for why in ("precondition", "cap", "owner decision"):
        scenario("22.1-skip-" + why.split()[0], "PASS", "ok skipped", "CLOSING not run (%s): the leakage lines, the one line and nothing else of the label" % why, c, files=f(HEAD() + ["CLOSING: not run (%s)" % why]), **k)
    scenario("22.1-skip3", "PASS", "ok skipped", "CLOSING not run (cap) after the free read of the bundle's list (step 3): the leakage check needed no cap", c, files=f(reg() + [PROV] + COPIES + S3 + LEAKS() + ["CLOSING: not run (cap)"]), **k)
    scenario("22.1-nob", "PASS", "ok skipped", "no fine-tune record at all: the leakage line reads not made (no bundle)", c, files=f(HEAD(leak=NOLEAK()) + ["CLOSING: not run (cap)"], ft15=None), **k)
    absent = HEAD(leak=NOLEAK("bundle files absent"))
    scenario("22.1-abs", "PASS", "ok skipped", "a bundle on record whose list is in neither place: not made (bundle files absent), not checked", c, files=f(absent + ["CLOSING: not run (owner decision)"]), **k)
    found = HEAD(leak=LEAKS(0, 0, 3))
    scenario("22.1-found", "PASS", "ok skipped", "three training documents among the evidence documents: leakage found, also in a plan that is not run", c, files=f(found + ["CLOSING: not run (cap)"]), **k)
    scenario("22.1-lk1", "FAIL", "found 0 line(s)", "a record without a leakage line", c, files=f([l for l in task1() if not l.startswith("leakage")]), **k)
    scenario("22.1-lk2", "FAIL", "does not hold: (nf == 1) == (v == 0 and s == 0 and e == 0)", "'none found' although the check counts two SELECT documents", c, files=f(task1(leak=[LEAK(0, 2, 0), "leakage: none found"])), **k)
    scenario("22.1-lk3", "FAIL", "does not hold: (tr == 0) == (nb == 1)", "the fine-tune record holds a bundle and the record reads 'not made (no bundle)'", c, files=f(HEAD(leak=NOLEAK()) + ["CLOSING: not run (cap)"]), **k)
    scenario("22.1-lk4", "FAIL", "found 0 line(s): leakage check: not made", "counts of a bundle although no fine-tune record exists", c, files=f(HEAD() + ["CLOSING: not run (cap)"], ft15=None), **k)
    scenario("22.1-lk5", "FAIL", "does not hold: (nf == 1) == (v == 0", "'not checked' next to a line with counts", c, files=f(task1(leak=[LEAK(), "leakage: not checked"])), **k)
    scenario("22.1-A3", "FAIL", "a line of the full branch is present", "not run, with a cut export line", c, files=f(HEAD() + ["CLOSING: not run (cap)", S1[1]]), **k)
    scenario("22.1-A3b", "FAIL", "a line of the full branch is present", "not run for want of a cap, with a cap line", c, files=f(HEAD() + [CAP, "CLOSING: not run (cap)"]), **k)
    scenario("22.1-A3c", "FAIL", "a line of the full branch is present", "not run, with a subject line", c, files=f(HEAD() + ["closing subject: V9", "CLOSING: not run (owner decision)"]), **k)
    scenario("22.1-E14", "FAIL", "absent: found 1 line", "the full record next to the not-run line", c, files=f(task1() + ["CLOSING: not run (owner decision)"]), **k)
    scenario("22.1-cap", "FAIL", "CLOSING cap approved", "cuts exported and models embedded with no cap line", c, files=f(drop(task1(), "CLOSING cap approved")), **k)
    scenario("22.1-prof", "FAIL", "profile site-rules-header-a", "the structure record lacks the header profile", c, files=f(task1(), struct={"11-structure-arm.md": PROFILES[:2] + ["structure arm recorded"]}), **k)
    scenario("22.1-cut", "FAIL", "rules-header in cut export %L", "one cut export line missing", c, files=f(drop(task1(), "cut export rules-header")), **k)
    scenario("22.1-sub1", "FAIL", "the copied line differs from its source", "the copied candidate line is not the line of plan 08.1-13", c, files=f(task1(sub=subj("V3", "rules-header", "none"))), **k)
    scenario("22.1-sub2", "FAIL", "needs a line in 22-closing.md: closing subject: V3", "the subject is not the arm of the candidate line", c, files=f(swap(task1(sub=subj("V3", "rules-header", "none")), "closing subject: V3", "closing subject: V2"), k13=cand("V3")), **k)
    scenario("22.1-sub3", "FAIL", "does not hold: (kr == 1) == (s2 == 1", "the subject V3 carried as the rule cut without its header", c, files=f(task1(sub=subj("V3", "rules", "none")), k13=cand("V3")), **k)
    scenario("22.1-sub4", "FAIL", "does not hold: (krh == 1) == (s34 == 1", "a combined arm with terminology carried without the dictionary", c, files=f(task1(sub=subj("V9", "rules-header", "bm25 component"))), **k)
    scenario("22.1-sub5", "FAIL", "does not hold: (na == 1) == (s4 == 1", "the subject V4 without the line that the attribute filter is not carried", c, files=f(task1(sub=subj("V4", "rules-header", "none")), k13=cand("V4")), **k)
    scenario("22.1-sub6", "FAIL", "does not hold: nr == sl", "an L arm without the line that the in-app reranker is not carried", c, files=f(task1(sub=subj("L0", "base", "none")), k13=cand("L0")), **k)
    scenario("22.1-sub7", "FAIL", "V9 composition", "the subject V9 without the copy of its composition line", c, files=f(drop(task1(), "V9 composition")), **k)
    scenario("22.1-sub8", "FAIL", "excludes a line in 22-closing.md", "no candidate, and a line of what memory carries", c, files=f(task1("default, M10", sub=subj("none") + ["closing cells: base"], step2=S2("e1", "4.68")), k13=cand("none")), **k)
    scenario("22.1-sub9", "FAIL", "does not hold: q9 == s9", "a composition line copied for a subject that is no combined arm", c, files=f(task1(sub=subj("V3", "rules-header", "none") + ["V9 composition: none"]), k13=cand("V3")), **k)
    scenario("22.1-m10", "FAIL", "does not hold: m10 + n10 == ch", "the challenger is M10 and the record neither reads it nor says why not", c, files=f(task1("default", step2=[])), **k)
    scenario("22.1-m2", "FAIL", "does not hold: m2 + n2 == ru * (1 - sn)", "M2 among the models although the runner-up line reads none", c, files=f(task1(copied=CH("M10", "none")), mem=MEM(NORU)), **k)
    scenario("22.1-m2b", "FAIL", "does not hold: m2 + n2 == ru * (1 - sn)", "no candidate, and the runner-up among the models", c, files=f(task1(sub=subj("none")), k13=cand("none")), **k)
    scenario("22.1-copy", "FAIL", "screen challenger", "the copied challenger line is not the in-memory record's", c, files=f(task1("default", copied=CH("none", "none"), step2=[])), **k)
    scenario("22.1-R11", "FAIL", "no 'CLOSING owner start:", "the embeddings recorded with no owner start", c, files=f(drop(task1(), "CLOSING owner start")), **k)
    scenario("22.1-cert", "FAIL", "found 0 line(s): CLOSING step 2 estimate", "the embeddings estimated 'certain'", c, files=f(swap(task1(), "; uncertain; no site change; run=closing-embed", "; certain; no site change; run=closing-embed")), **k)
    scenario("22.1-prov", "FAIL", "so the record holds the line 'results: provisional (no reviewer)'", "no reviewer yet, and the record has no provisional line", c, files=f(drop(task1(), "results:")), **k)
    scenario("22.1-A4", "FAIL", "a product path differs", "A4: a committed product change", c, repo="prod", files=f(task1(repo="prod")), **k)

    c = command("22", 2)
    f2 = lambda r, j=JS, **kw: f(r, j, **kw)
    scenario("22.2-t", "PASS", "ok one", "the subject on three models: five cells for two of them, one for the runner-up; M10 stays final; the dictionary is flagged", c, files=f2(task2()), **k)
    scenario("22.2-t2", "PASS", "ok one", "the fine-tuned entry made with 'leakage: none found'", c, files=f2(task2(ft=FT)), **k)
    d1 = task2(t1=only, models=("default",), s4=S4(actual="1.80"), rule=RULE("default", flag="dictionary on default"), spend="1.90")
    scenario("22.2-t3", "PASS", "ok one", "the default model alone: it is the final model, and the flag names it", c, files=f2(d1, mem=MEM(NOCH)), **k)
    two = task2(t1=capped, models=("default", "M10"))
    scenario("22.2-t4", "PASS", "ok one", "the default model and the challenger", c, files=f2(two), **k)
    leaked = task2(t1=task1(leak=LEAKS(0, 0, 3)), ft=["fine-tuned entry: not available (leakage check failed)"])
    scenario("22.2-t5", "PASS", "ok one", "leakage found: the entry is not made", c, files=f2(leaked), **k)
    none = task2(rule=RULE("M10", "removed", "removed", "removed", "none", "chunk structure, header, dictionary on M10"), diffs={"chunk structure": "+0.010", "leave-one-out header": "-0.004"})
    scenario("22.2-t6", "PASS", "ok one", "no lever holds on the final model: the configuration reads none and the flag names all three", c, files=f2(none), **k)
    ns = task2(t1=nosub, models=("default", "M10"), c=None)
    scenario("22.2-t7", "PASS", "ok one", "no candidate: the simulation on two models, 'closing on the candidate: not run (no candidate)', no final model and no flag", c, files=f2(ns, k13=cand("none")), **k)
    v3 = task2(t1=task1(sub=subj("V3", "rules-header", "none")), c="rules-header", rule=RULE(dct="not in the subject", conf="chunk structure, header", flag="none"))
    scenario("22.2-t8", "PASS", "ok one", "the subject V3: three cells for two models, the header cut for the runner-up, no dictionary lever", c, files=f2(v3, k13=cand("V3")), **k)
    v0 = task2(t1=task1(sub=subj("V0", "base", "none")), c="base", rule=RULE("M10", "not in the subject", "not in the subject", "not in the subject", "none", "none"))
    scenario("22.2-t9", "PASS", "ok one", "the subject V0 is the backbone: no combination line, the lists of the screen across models, no lever", c, files=f2(v0, k13=cand("V0")), **k)
    v5 = task2(t1=task1(sub=subj("V5", "base-dict", "none")), c="base-dict", rule=RULE("M10", "not in the subject", "not in the subject", "removed", "none", "dictionary on M10"))
    scenario("22.2-t10", "PASS", "ok one", "the subject V5: the baseline chunks with the dictionary, one more cell for each model", c, files=f2(v5, k13=cand("V5")), **k)
    back = task2(vs={"M10": VSD("M10", NDS, NDS, NDS)}, rule=RULE("default", flag="dictionary on default"))
    scenario("22.2-t11", "PASS", "ok one", "the challenger is no longer shown better on the subject's cells: the default model is final", c, files=f2(back), **k)
    scenario("22.2-skip", "PASS", "ok skipped", "CLOSING not run (cap): the leakage lines stand", c, files=f(HEAD() + ["CLOSING: not run (cap)"]), **k)
    scenario("22.2-rule1", "FAIL", "does not hold: (hh == 1) == (krh + krhd == 1 and lh > 0.02)", "the header reads 'holds' with a leave-one-out difference of +0.012", c, files=f2(task2(diffs={"leave-one-out header": "+0.012"})), **k)
    scenario("22.2-rule2", "FAIL", "does not hold: (hd == 1) == (kbd + krd + krhd == 1 and ld > 0.02)", "the dictionary reads 'removed' with a leave-one-out difference of +0.030", c, files=f2(task2(diffs={"leave-one-out dictionary": "+0.030"})), **k)
    scenario("22.2-rule3", "FAIL", "does not hold: (hs == 1) == (kr + krh + krd + krhd == 1 and cs > 0.02)", "the chunk structure reads 'holds' at exactly the band", c, files=f2(task2(diffs={"chunk structure": "+0.020"})), **k)
    scenario("22.2-rule4", "FAIL", "does not hold: nd == 1 - (kbd + krd + krhd)", "the dictionary reads 'not in the subject' although the subject carries it", c, files=f2(task2(rule=RULE(dct="not in the subject", flag="none"))), **k)
    scenario("22.2-conf", "FAIL", "does not hold: c2 == hh", "the configuration leaves out a lever that holds", c, files=f2(task2(rule=RULE(conf="chunk structure"))), **k)
    scenario("22.2-flag1", "FAIL", "does not hold: f3 == rd", "a removed lever with 'removal flag: none'", c, files=f2(task2(rule=RULE(flag="none"))), **k)
    scenario("22.2-flag2", "FAIL", "does not hold: fl10 == fm * (1 - n0)", "the flag names the default model although the final model is M10", c, files=f2(task2(rule=RULE(flag="dictionary on default"))), **k)
    scenario("22.2-final1", "FAIL", "does not hold: (fm == 1) == (b == 1 and w == 0)", "M10 named final although one of its readings on the subject's cells reads shown worse", c, files=f2(task2(vs={"M10": VSD("M10", "shown better", NDS, "shown worse")})), **k)
    scenario("22.2-final2", "FAIL", "does not hold: (fm == 1) == (b == 1 and w == 0)", "the default model named final although the challenger is shown better and nowhere worse", c, files=f2(task2(rule=RULE("default", flag="dictionary on default"))), **k)
    scenario("22.2-cell", "FAIL", "does not hold: c10 == m10 * (3 + kbd + krd + 2 * krhd)", "the leave-one-out cell of the challenger is missing", c, files=f2(drop(task2(), "cell M10 rules-dict")), **k)
    scenario("22.2-cell2", "FAIL", "ctl in cell M10 %L", "one cut cell of the challenger missing", c, files=f2(drop(task2(), "cell M10 ctl")), **k)
    scenario("22.2-cell3", "FAIL", "does not hold: c2 == m2 * (1 - kb)", "two cells for the runner-up", c, files=f2(task2() + [CELL("M2", "ctl")]), **k)
    scenario("22.2-cell4", "FAIL", "does not hold: cd == 3 + kbd + krd + 2 * krhd", "a dictionary cell although the subject V3 carries no dictionary", c, files=f2(v3 + [CELL("default", "rules-dict")], k13=cand("V3")), **k)
    scenario("22.2-extra", "FAIL", "does not hold: c2 == m2 * (1 - kb)", "cells of M2 although the models line does not name it", c, files=f2(task2(t1=capped)), **k)
    scenario("22.2-cmb", "FAIL", "does not hold: cmbd == (1 - sn) * (1 - kb)", "the combination line of the default model is missing", c, files=f2(drop(task2(), "combination on default")), **k)
    scenario("22.2-vs", "FAIL", "does not hold: vsu == m2", "the runner-up has its cell and no line against the default model", c, files=f2(drop(task2(), "closing M2 vs default")), **k)
    scenario("22.2-loo", "FAIL", "does not hold: lhd == krh + krhd", "a leave-one-out of the header for a subject without the header", c, files=f2(v5 + [RDG("leave-one-out header", "default", "+0.030")], k13=cand("V5")), **k)
    scenario("22.2-ns1", "FAIL", "does not hold: afm == 1 - sn", "no candidate, and a final model", c, files=f2(ns + ["final model: M10"], k13=cand("none")), **k)
    scenario("22.2-ns2", "FAIL", "does not hold: nc == sn", "a subject, and 'closing on the candidate: not run (no candidate)'", c, files=f2(task2() + ["closing on the candidate: not run (no candidate)"]), **k)
    scenario("22.2-ft1", "FAIL", "does not hold: made == ft", "the entry reads 'made' without the tuned model's screen line", c, files=f2(drop(task2(ft=FT), "screen FT")), **k)
    scenario("22.2-ft2", "FAIL", "does not hold: made <= nf", "the entry made although the leakage line reads found", c, files=f2(task2(t1=task1(leak=LEAKS(0, 2, 0)), ft=FT)), **k)
    scenario("22.2-ft3", "FAIL", "does not hold: lf <= 1 - nf", "'leakage check failed' although the leakage line reads none found", c, files=f2(task2(ft=["fine-tuned entry: not available (leakage check failed)"])), **k)
    scenario("22.2-R11", "FAIL", "no 'CLOSING owner start:", "the rerank requests recorded with no owner start", c, files=f2(drop(d1, "CLOSING owner start"), mem=MEM(NOCH)), **k)
    scenario("22.2-spend", "FAIL", "above the cap", "a spend above the cap the owner named", c, files=f2(swap(task2(), "CLOSING spend: $8.40", "CLOSING spend: $12.50")), **k)
    scenario("22.2-json", "FAIL", "cells", "the finished record without the cell entries of the number file", c, files=f2(task2(), {"cells": []}), **k)
    scenario("22.2-two", "FAIL", KEYED, "two closing configuration lines", c, files=f2(task2() + ["closing configuration: none"]), **k)


def run8():
    """C5-2 for plan 08.1-22: both commands on finished records."""
    cmds = [(str(n), command("22", n)) for n in (1, 2)]
    f = lambda r, j=JS, k13=None: {"22-closing.md": r, "22-closing.json": j, **OPS("22"), **MEM(), **STRUCT, **(cand() if k13 is None else k13), **FT15}
    k = dict(licence=LIC8)
    nosub = task1("default, M10", sub=subj("none"), step2=S2("e1", "4.68"))
    finished("22", cmds, [("three", "the subject V9 on the default model, the challenger and the runner-up; no tuned model", dict(files=f(task2()), **k)),
                          ("ft", "with the fine-tuned entry made", dict(files=f(task2(ft=FT)), **k)),
                          ("nosub", "plan 08.1-13 named no candidate", dict(files=f(task2(t1=nosub, models=("default", "M10"), c=None), k13=cand("none")), **k)),
                          ("skip", "the owner named no cap", dict(files=f(HEAD() + ["CLOSING: not run (cap)"], None), **k))])
