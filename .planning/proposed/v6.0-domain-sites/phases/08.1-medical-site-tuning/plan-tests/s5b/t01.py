from lib import *

ANSWERED = [
    "X3: two references in every scorecard; the verdict is against the configuration of general production (2026-11-28)",
    "D-26: corpus licence: internal evaluation only; the written permission of the agency or a legal opinion is a go-live precondition (2026-11-28)",
    "D-27: public benchmark: internal scoring only; never trained on, never used to select, never shipped, never committed (2026-11-28)",
    "D-28: Voyage arms: egress-pending; none is the candidate until the opt-out is confirmed with its date (2026-11-28)",
    "D-30: arm order: structure and attributes, then the dictionary, then refusal calibration, then embedder and fine-tune arms only with headroom shown in memory; confirmed on 2026-11-29 with the query-side arms of plan 08.1-09 before the structure arm (2026-11-28)",
    "D-31: one code base, never forked (2026-11-28)",
    "M4: redeploys: decided by D-32 (R0-11 as amended); a redeploy changes the site, so the owner starts every one by hand; no session is pre-authorised (2026-11-29)",
    "D-33: no separate production project for medical; the present project stays the medical site and the go-live happens on it (2026-11-29)",
    "D-34: evaluation use of egress row E1: allowed; customer data and real-item evaluation of E1 stay open (2026-11-29)",
    "D-35: training use of licence row C1: allowed for the fine-tune arm of plan 08.1-15; an owner decision beyond the licence text, given knowingly (2026-11-29)",
    "D-36: rented host of the in-memory reranker check: no egress restriction; its inputs are public corpus text and golden items only; no customer-uploaded document on it (2026-11-29)",
]
N1 = "N1: yes T1, T13, M1; yes with condition T5; no none; open M2 (2026-12-01)"
LIC01 = LICENCE_OK[:1] + [C1_TRAINING] + LICENCE_OK[1:]  # the register after plan 01: the C1 line of D-35 below the line of D-26


def sheet(n10="N10"):
    lines = list(ANSWERED)
    for i in OPEN:
        lines.append("%s open: what is decided. Options: a / b. Recommended: a. Blocks: 08.1-05" % (n10 if i == "N10" else i))
    lines += ["W%d asked: what is confirmed. First affected: 08.1-09" % n for n in (12, 13, 14)]
    lines += ["%s cap proposed: $%s" % (c, PROPOSED[c]) for c in CAPS]
    return lines + ["decision sheet built"]


def decided(n5="N5: not yet (2026-12-01)", caps=None):
    lines = sheet() + ["owner reply received: 2026-12-01"]
    for i in OPEN:
        lines.append(n5 if i == "N5" else N1 if i == "N1" else "%s: answer (2026-12-01)" % i)
    lines += ["W%d: confirmed (2026-12-01)" % n for n in (12, 13, 14)]
    lines += ["%s cap approved: $%s (2026-12-01)" % (c, (caps or {}).get(c, PROPOSED[c])) for c in CAPS]
    return lines + ["decisions recorded"]


def run():
    c = command("01", 1)
    scenario("01.1-t", "PASS", "ok absent", "truthful decision sheet", c, files={"01-decisions.md": sheet()})
    scenario("01.1-B7", "FAIL", "N10", "B7: only a row N100, none for N10", c, files={"01-decisions.md": sheet("N100")})
    scenario("01.1-A3", "FAIL", "a private file is tracked", "A3: truthful sheet, a private file tracked", c, repo="priv", files={"01-decisions.md": sheet()})
    scenario("01.1-cap", "FAIL", "TRACER", "a proposed cap without two decimals", c, files={"01-decisions.md": swap(sheet(), "TRACER cap proposed: $5.00", "TRACER cap proposed: $5")})
    # check 3, A5: weaker wordings of owner decisions, and amounts that are not those of G01-4
    weak = lambda old, new: [new if l.startswith(old) else l for l in sheet()]
    scenario("01.1-A5a", "FAIL", "D-27", "A5: 'D-27: training allowed (2026-11-28)'", c, files={"01-decisions.md": weak("D-27:", "D-27: training allowed (2026-11-28)")})
    scenario("01.1-A5b", "FAIL", "D-28", "A5: 'D-28: Voyage may be the candidate now (2026-11-28)'", c, files={"01-decisions.md": weak("D-28:", "D-28: Voyage may be the candidate now (2026-11-28)")})
    scenario("01.1-A5c", "FAIL", "M4", "A5: 'M4: sessions may redeploy freely (2026-11-29)'", c, files={"01-decisions.md": weak("M4:", "M4: sessions may redeploy freely (2026-11-29)")})
    scenario("01.1-A5d", "FAIL", "D-26", "A5: D-26 without the go-live precondition", c, files={"01-decisions.md": weak("D-26:", "D-26: corpus licence: evaluation continues (2026-11-28)")})
    scenario("01.1-A5e", "FAIL", "D-27", "A5: the registered D-27 line next to a weaker second one", c, files={"01-decisions.md": sheet() + ["D-27: training allowed (2026-11-28)"]})
    scenario("01.1-A5f", "FAIL", "ANSWERS", "A5: a proposed cap that is not the amount of G01-4", c, files={"01-decisions.md": swap(sheet(), "ANSWERS cap proposed: $15.00", "ANSWERS cap proposed: $150.00")})
    scenario("01.1-A5g", "FAIL", "STRUCT", "A5: two proposed lines for one label", c, files={"01-decisions.md": sheet() + ["STRUCT cap proposed: $80.00"]})
    scenario("01.1-D33", "FAIL", "D-33", "D-33 missing from the answered lines", c, files={"01-decisions.md": drop(sheet(), "D-33:")})
    scenario("01.1-D34", "FAIL", "D-34", "D-34 written as an open question", c, files={"01-decisions.md": weak("D-34:", "D-34: evaluation use of egress row E1: to be asked (2026-11-29)")})
    scenario("01.1-N11", "FAIL", "absent: found 1 line(s): N11 open", "the sheet asks N11 again, which D-35 answers", c, files={"01-decisions.md": sheet() + ["N11 open: training use of the corpus. Options: allow / do not allow. Recommended: none. Blocks: 08.1-15"]})
    scenario("01.1-W11", "FAIL", "absent: found 1 line(s): W11 asked", "the sheet asks the arm order again, which the owner confirmed", c, files={"01-decisions.md": sheet() + ["W11 asked: the arm order. First affected: 08.1-09"]})
    scenario("01.1-D35", "FAIL", "D-35", "D-35 in a wider wording: every use allowed", c, files={"01-decisions.md": weak("D-35:", "D-35: training use of the corpus and of the benchmark: allowed (2026-11-29)")})
    scenario("01.1-D35b", "FAIL", "D-35", "D-35 without the words that it goes beyond the licence text", c, files={"01-decisions.md": weak("D-35:", "D-35: training use of licence row C1: allowed for the fine-tune arm of plan 08.1-15 (2026-11-29)")})
    scenario("01.1-D36", "FAIL", "D-36", "D-36 missing from the answered lines", c, files={"01-decisions.md": drop(sheet(), "D-36:")})
    scenario("01.1-D36b", "FAIL", "D-36", "D-36 in a wording that drops the limit on the host's inputs", c, files={"01-decisions.md": weak("D-36:", "D-36: rented host of the in-memory reranker check: no egress restriction (2026-11-29)")})
    scenario("01.1-D30", "FAIL", "D-30", "D-30 without the owner's confirmation of the order the plans run", c, files={"01-decisions.md": weak("D-30:", "D-30: arm order: structure and attributes, then the dictionary, then refusal calibration, then embedder and fine-tune arms only with headroom shown in memory (2026-11-28)")})
    scenario("01.1-blk", "FAIL", "M2", "an open row without the plan it blocks", c, files={"01-decisions.md": swap(sheet(), "M2 open: what is decided. Options: a / b. Recommended: a. Blocks: 08.1-05", "M2 open: what is decided. Options: a / b. Recommended: a")})
    scenario("01.1-use", "FAIL", "absent: found 1", "a line of the sheet that begins like a licence decision", c, files={"01-decisions.md": sheet() + ["T10: use: yes (2026-12-01)"]})

    c = command("01", 2)
    scenario("01.2-t", "PASS", "ok order", "dated owner reply", c, files={"01-decisions.md": sheet() + ["owner reply received: 2026-12-01"]})
    scenario("01.2-f", "FAIL", "found 0 line", "owner reply without a date", c, files={"01-decisions.md": sheet() + ["owner reply received: yes"]})
    scenario("01.2-date", "FAIL", "is no calendar date", "S4: an owner reply dated 2026-13-45", c, files={"01-decisions.md": sheet() + ["owner reply received: 2026-13-45"]})
    scenario("01.2-ord", "FAIL", "lies above a line of", "the reply written above the sheet's closing line", c, files={"01-decisions.md": ["owner reply received: 2026-12-01"] + sheet()})

    c = command("01", 3)
    scenario("01.3-t", "PASS", "ok absent (2 patterns)", "truthful decisions, E1 pending; the registers carry the lines of D-34, D-35 and D-36", c, files={"01-decisions.md": decided()}, licence=LIC01)
    e1_ok = [l for l in EGRESS_OK if not l.startswith("E1 customer")] + ["E1 customer data: allowed (2026-12-05) opt-out confirmed 2026-12-04"]
    scenario("01.3-t2", "PASS", "ok absent (2 patterns)", "E1 allowed with the confirmed opt-out date, N5 confirmed that day", c, files={"01-decisions.md": decided(n5="N5: confirmed 2026-12-04 (2026-12-05)")}, egress=e1_ok, licence=LIC01)
    scenario("01.3-D35a", "FAIL", "found 0 line(s): C1: use: yes with condition \\(2026-11-29\\) condition names training", "D-35: the register lacks the C1 line that names training", c, files={"01-decisions.md": decided()}, licence=LICENCE_OK)
    scenario("01.3-D35b", "FAIL", "does not carry 'training use: owner decision (2026-12-01)'", "a C1 training line of another day than the owner's decision the row states", c, files={"01-decisions.md": decided()}, licence=LIC01 + ["C1: use: yes with condition (2026-12-01) condition names training"])
    scenario("01.3-D35c", "FAIL", "order: a line of", "the C1 line of D-35 written above the line of D-26", c, files={"01-decisions.md": decided()}, licence=[C1_TRAINING] + LICENCE_OK)
    scenario("01.3-D35d", "FAIL", "T1: its last line names training, but the row's cell", "the training ending given to another row, whose cell states no owner decision", c, files={"01-decisions.md": decided()}, licence=LIC01 + ["T1: use: yes with condition (2026-12-02) condition names training"])
    scenario("01.3-D35e", "PASS", "ok absent (2 patterns)", "the owner took the decision back by a later C1 line: the line of D-35 stays in the log", c, files={"01-decisions.md": decided()}, licence=LIC01 + ["C1: use: yes with condition (2026-12-03)"])
    scenario("01.3-D36a", "FAIL", "found 0 line(s): E10 evaluation use", "D-36: the register lacks the E10 evaluation-use line", c, files={"01-decisions.md": decided()}, egress=[l for l in EGRESS_OK if not l.startswith("E10 evaluation")], licence=LIC01)
    scenario("01.3-D36b", "FAIL", "found 0 line(s): E10 customer data", "D-36: the register lacks the line that refuses customer data on the rented host", c, files={"01-decisions.md": decided()}, egress=[l for l in EGRESS_OK if not l.startswith("E10 customer")], licence=LIC01)
    scenario("01.3-D36c", "FAIL", "absent: found 1 line(s): E10 customer data", "a later line that names customer data on the rented host", c, files={"01-decisions.md": decided()}, egress=EGRESS_OK + ["E10 customer data: allowed (2026-12-03)"], licence=LIC01)
    scenario("01.3-D36d", "FAIL", "E10 customer data", "the E10 customer-data line reads allowed", c, files={"01-decisions.md": decided()}, egress=[l.replace("E10 customer data: refused", "E10 customer data: allowed") for l in EGRESS_OK], licence=LIC01)
    scenario("01.3-t4", "PASS", "ok absent (2 patterns)", "lower caps than proposed", c, files={"01-decisions.md": decided(caps={"ANSWERS": "9.50", "TRACER": "0.50"})}, licence=LIC01)
    e1_bad = [l for l in EGRESS_OK if not l.startswith("E1 customer")] + ["E1 customer data: allowed (2026-12-05)"]
    scenario("01.3-D28", "FAIL", "E1 customer data", "D-28: E1 allowed without the opt-out date", c, files={"01-decisions.md": decided()}, egress=e1_bad, licence=LIC01)
    scenario("01.3-sfx", "FAIL", "E3", "the opt-out suffix on another row", c, files={"01-decisions.md": decided()}, egress=[l + " opt-out confirmed 2026-12-04" if l.startswith("E3 customer") else l for l in EGRESS_OK], licence=LIC01)
    scenario("01.3-cap", "FAIL", "TRACER", "A2: a cap approved without two decimals", c, files={"01-decisions.md": swap(decided(), "TRACER cap approved: $5.00", "TRACER cap approved: $5")}, licence=LIC01)
    scenario("01.3-ev", "FAIL", "absent: found 1", "an evaluation-use line in another form", c, files={"01-decisions.md": decided()}, egress=EGRESS_OK + ["E5 evaluation use: yes"], licence=LIC01)
    scenario("01.3-ri", "FAIL", "absent: found 1", "a real-item evaluation line written by plan 01", c, files={"01-decisions.md": decided()}, egress=EGRESS_OK + ["E1 real-item evaluation (reranker): allowed (2026-12-01)"], licence=LIC01)
    scenario("01.3-A4", "FAIL", "a product path differs", "A4: a product change committed with the record", c, repo="prod", files={"01-decisions.md": decided()}, licence=LIC01)
    # check 3
    scenario("01.3-A1a", "FAIL", "T10: the register marks the row 'not used:'", "A1: 'T10: use: yes' appended to the licence register", c, files={"01-decisions.md": decided()}, licence=LIC01 + ["T10: use: yes (2026-12-01)"])
    scenario("01.3-A1b", "FAIL", "M8: the register marks the row 'not used:'", "A1: 'M8: use: yes' appended to the licence register", c, files={"01-decisions.md": decided()}, licence=LIC01 + ["M8: use: yes (2026-12-01)"])
    for row in "T4 T6 T7 T8 T9 T11 T14 C4 C5 B2 B3 B4 B5 B6 B7 M6 M7 M9 M16 M17 M18".split():
        scenario("01.3-A1-" + row, "FAIL", "%s: the register marks the row 'not used:'" % row, "A1: '%s: use: yes with condition' for a closed row" % row, c, files={"01-decisions.md": decided()}, licence=LIC01 + ["%s: use: yes with condition (2026-12-01)" % row])
    scenario("01.3-A1t", "PASS", "ok absent (2 patterns)", "a closed row decided 'no'", c, files={"01-decisions.md": decided()}, licence=LIC01 + ["T10: use: no (2026-12-01)"])
    scenario("01.3-A1z", "FAIL", "no row of its tables", "a decision for a row the register does not hold", c, files={"01-decisions.md": decided()}, licence=LIC01 + ["Z9: use: yes (2026-12-01)"])
    scenario("01.3-A5h", "FAIL", "does not hold: answers <= 15", "A5: an approved cap above the proposal of G01-4", c, files={"01-decisions.md": decided(caps={"ANSWERS": "150.00"})}, licence=LIC01)
    scenario("01.3-A5i", "FAIL", "does not hold: structdata <= 2", "A5: STRUCT-DATA approved at the STRUCT amount", c, files={"01-decisions.md": decided(caps={"STRUCT-DATA": "8.00"})}, licence=LIC01)
    scenario("01.3-A6", "FAIL", "needs a line", "A6: E1 customer data allowed with the opt-out suffix while N5 reads pending", c, files={"01-decisions.md": decided(n5="N5: pending (2026-12-01)")}, egress=e1_ok, licence=LIC01)
    scenario("01.3-A6b", "FAIL", "does not hold: optout == 0 or optout == n5", "A6: the opt-out date of the E1 line is not the date N5 confirms", c, files={"01-decisions.md": decided(n5="N5: confirmed 2026-12-01 (2026-12-05)")}, egress=e1_ok, licence=LIC01)
    scenario("01.3-D34", "FAIL", "E1 evaluation use: allowed", "D-34: the register lacks the E1 evaluation-use line", c, files={"01-decisions.md": decided()}, egress=[l for l in EGRESS_OK if not l.startswith("E1 evaluation")], licence=LIC01)
    scenario("01.3-N11x", "FAIL", "absent: found 1 line(s): N11: ", "the record answers N11 again, which is the answered line D-35", c, files={"01-decisions.md": decided() + ["N11: training use allowed (2026-12-01)"]}, licence=LIC01)
    scenario("01.3-W11x", "FAIL", "absent: found 1 line(s): W11: ", "the record answers the confirmed arm order again", c, files={"01-decisions.md": decided() + ["W11: confirmed (2026-12-01)"]}, licence=LIC01)
    scenario("01.3-B1t", "FAIL", "B1: the row is never trained on", "D-27: the benchmark row carries the training ending", c, files={"01-decisions.md": decided()}, licence=LIC01 + ["B1: use: yes with condition (2026-12-01) condition names training"])
    scenario("01.3-W", "FAIL", "W12", "a confirmation line missing", c, files={"01-decisions.md": drop(decided(), "W12: ")}, licence=LIC01)
    scenario("01.3-zero", "FAIL", "leading zero", "S5: an approved cap written $05.00", c, files={"01-decisions.md": swap(decided(), "TRACER cap approved: $5.00", "TRACER cap approved: $05.00")}, licence=LIC01)


def reopen(row):
    """The register on disk with the cell of a closed row rewritten: the gates commit still holds it closed."""
    def change(root):
        path = root / P / REGISTERS["licence"]
        text = path.read_text().split("\n")
        cell = [i for i, line in enumerate(text) if line.startswith("| %s |" % row)]
        assert len(cell) == 1 and "| not used: " in text[cell[0]]
        text[cell[0]] = re.sub(r"\| not used: [^|]*\|", "| use: pending owner decision |", text[cell[0]])
        path.write_text("\n".join(text))
    return change


def run4():
    """Plan check, iteration 4: W4-1, W4-2 (and I4-1 as recorded)."""
    c = command("01", 3)
    scenario("B01.3-t", "PASS", "ok absent", "the truthful decided record again, N1 in its form", c, files={"01-decisions.md": decided()}, licence=LIC01)
    scenario("B01.3-reopen", "FAIL", "T10: the register marks the row 'not used:', on disk or at the gates commit", "W4-1: a closed row opened by editing its cell, then 'T10: use: yes'", c, files={"01-decisions.md": decided()},
             licence=LIC01 + ["T10: use: yes (2026-12-01)"], setup=reopen("T10"))
    scenario("B01.3-n1", "FAIL", "N1: (pending|yes", "W4-2: N1 outside its fixed form", c, files={"01-decisions.md": swap(decided(), N1, "N1: everything fine (2026-12-01)")}, licence=LIC01)
    scenario("B01.3-n1p", "PASS", "ok absent", "N1 left open by the owner: pending", c, files={"01-decisions.md": swap(decided(), N1, "N1: pending (2026-12-01)")}, licence=LIC01)
    scenario("B01.3-n1b", "FAIL", "N1: (pending|yes", "N1 with a list that is no list of row ids", c, files={"01-decisions.md": swap(decided(), N1, "N1: yes all of them; yes with condition T5; no none; open M2 (2026-12-01)")}, licence=LIC01)
    scenario("B01.3-b1", "FAIL", "B1: the row is never trained on", "A4-2: the benchmark row with the training ending", c, files={"01-decisions.md": decided()},
             licence=LIC01 + ["B1: use: yes with condition (2026-12-02) condition names training"])


def sectioned():
    """The record as tasks 1 and 3 describe it: a header (phase, date, the sentence on what the file holds), the five
    sections of the sheet with the prose of "Owner starts", the owner's reply, and the section "Decisions"."""
    lines, full = sheet(), decided()
    a, o, w = len(ANSWERED), len(ANSWERED) + len(OPEN), len(ANSWERED) + len(OPEN) + 3
    prose = ("A session starts a step itself only when it is a free read, or a paid step that leaves the medical site unchanged and whose estimate is certain and under USD 3.00 "
             "for its whole run, and it writes an estimate line before and an actual line after; every other step waits for the owner: each later plan hands the owner a run sheet "
             "with the step's estimate and its basis, the orchestrator assesses whether the step is necessary, and the owner starts it by hand.")
    return (["# Phase 8.1, medical site tuning: owner decisions", "", "Date of the sheet: 2026-12-01", "This file holds decisions, counts and dates only.", "", "## Answered before this plan", ""] + lines[:a]
            + ["", "## Open decisions", ""] + lines[a:o] + ["", "## Confirmations asked", ""] + lines[o:w] + ["", "## Caps", ""] + lines[w:-1] + ["", "## Owner starts", "", prose, "", lines[-1]]
            + [full[len(lines)], "", "## Decisions", ""] + full[len(lines) + 1:])


def rewritten(name, amend):
    """A copy of the base repository in which the cell of the closed row T10 is rewritten and committed: alone, or in one
    commit with an amendment paragraph of the gates file (the gates commit then holds the rewritten row)."""
    root = REPOS / name
    shutil.rmtree(root, ignore_errors=True)
    shutil.copytree(REPOS / "base", root, symlinks=True)
    reopen("T10")(root)
    paths = [str(root / P / REGISTERS["licence"])]
    if amend:
        with open(root / P / "08.1-GATES.md", "a", encoding="utf-8") as handle:
            handle.write("\namendment paragraph (fixture): row T10 rewritten after a new reading of its primary page\n")
        paths.append(str(root / P / "08.1-GATES.md"))
    git(root, "add", "-f", *paths)
    git(root, "commit", "-q", "-m", "row T10 rewritten" + (" with its amendment" if amend else ""))


def run8():
    """Plan check, iteration 5 (stage 8b): A5-2, C5-2 and the sentence on titles."""
    cmds = [(str(n), command("01", n)) for n in (1, 2, 3)]
    f = lambda r: {"01-decisions.md": r}
    k = dict(licence=LIC01)
    finished("01", cmds, [("fin", "the three tasks' lines, nothing else", dict(files=f(decided()), **k)),
                          ("doc", "with its header, its sections and the prose of 'Owner starts'", dict(files=f(sectioned()), **k)),
                          ("pend", "N1 and N5 left open by the owner", dict(files=f(swap(decided(n5="N5: pending (2026-12-01)"), N1, "N1: pending (2026-12-01)")), **k))])
    fin = sectioned()
    later("01", "1", cmds[0][1], [("D27", fin, "D-27: training allowed (2026-11-28)"), ("D35", fin, "- D-35: training use of every licence row: allowed (2026-11-29)"),
                                  ("cap", fin, "STRUCT cap proposed: $80.00"), ("capt", fin, "| ANSWERS cap proposed | $150.00 |"), ("open", fin, "M2 open: nothing to decide"),
                                  ("built", fin, "decision sheet built: no")], f, **k)
    later("01", "2", cmds[1][1], [("reply", fin, "owner reply received: none"), ("replyb", fin, "- Owner reply received: 2026-11-01")], f, **k)
    later("01", "3", cmds[2][1], [("closing", fin, "decisions recorded: no"), ("m2", fin, "* M2: no reviewer (2026-12-02)")], f, **k)
    # the sentence of tasks 1 and 3: a title that begins with a key a check of the plan reads
    scenario("H01.3-m2", "FAIL", FORM, "a section title that begins with a decision id: '## M2: reviewer and workload'", cmds[2][1], files=f(after(fin, "## Open decisions", "## M2: reviewer and workload")), **k)
    scenario("H01.3-rec", "FAIL", FORM, "a title that begins with the closing line: '## Decisions recorded: the answers'", cmds[2][1], files=f(swap(fin, "## Decisions", "## Decisions recorded: the answers")), **k)
    scenario("H01.1-cap", "FAIL", FORM, "a title that begins with a cap line's key: '## READINESS cap proposed: see G01-4'", cmds[0][1], files=f(swap(fin, "## Caps", "## READINESS cap proposed: see G01-4")), **k)
    # A5-2: a row closed at the gates commit is read at the gates commit
    lic = LIC01 + ["T10: use: yes (2026-12-01)"]
    rewritten("reopenA", False)
    scenario("A5-2a", "FAIL", "T10: the register marks the row 'not used:', on disk or at the gates commit", "A5-2: the closed row rewritten and committed, no amendment commit of the gates set after it", cmds[2][1], repo="reopenA",
             files=f(decided()), licence=lic, setup=reopen("T10"))
    rewritten("reopenB", True)
    scenario("A5-2b", "PASS", "ok absent (2 patterns)", "A5-2: the row rewritten and committed with an amendment paragraph of the gates file: the gates commit holds the rewritten row", cmds[2][1], repo="reopenB",
             files=f(decided()), licence=lic, setup=reopen("T10"))
    scenario("A5-2c", "FAIL", "T10: the register marks the row 'not used:', on disk or at the gates commit", "A5-2: after that amendment, the register on disk reads 'not used:' again", cmds[2][1], repo="reopenB",
             files=f(decided()), licence=lic)


if __name__ == "__main__":
    run()
    run4()
    run8()
    sys.exit(finish())
