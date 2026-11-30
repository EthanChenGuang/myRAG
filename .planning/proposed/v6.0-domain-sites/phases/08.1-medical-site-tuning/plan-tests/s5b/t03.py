from lib import *
from t02 import INV2, MAN

S1 = [MAN, "split record sha256: " + HA, "groups: TRAIN=64 SELECT=16 VERDICT=20", "documents: TRAIN=1280 SELECT=320 VERDICT=400", "no group in two roles: yes",
      "every file in one group: yes", "split record fixed before any new item: yes"]
VLIST = "verdict document list: 400 documents sha256 " + HC
S2 = S1 + ["golden v1 items by evidence role: train-only=250 select=60 verdict=70 none=96 unmatched=0", "selection-clean subset: 226 items sha256 " + HB,
           "selection-clean in the selection population: 158", VLIST, "train document list: 1280 documents sha256 " + HA, "split record recorded"]
REVIEW = {"05-review-setup.md": ["REVIEW cap approved: $2.00 (2026-12-01)"]}


def history(name, order):
    """A copy of the base repository in which the records are committed in the order given (plan 03 before plan 05, or the reverse)."""
    root = REPOS / name
    shutil.rmtree(root, ignore_errors=True)
    shutil.copytree(REPOS / "base", root, symlinks=True)
    g = ["git", "-C", str(root), "-c", "user.name=s5b", "-c", "user.email=s5b@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null"]
    for record in order:
        target = root / D / record
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text("fixture\n")
        subprocess.run(g + ["add", "-f", str(target)], check=True)
        subprocess.run(g + ["commit", "-q", "-m", "record " + record], check=True)


def run():
    history("rev5a", ["03-split-record.md", "05-review-setup.md"])
    history("rev5b", ["05-review-setup.md", "03-split-record.md"])
    c = command("03", 1)
    f = lambda s: {"02-inventory.md": INV2, "03-split-record.md": s}
    scenario("03.1-t", "PASS", "ok committed-before (the later file does not exist", "truthful split record, no review record yet", c, files=f(S1))
    scenario("03.1-t2", "PASS", "ok committed-before ", "a later re-run: the split record was committed before the review record", c, repo="rev5a", files={**f(S1), **REVIEW})
    scenario("03.1-man", "FAIL", "differs from its source", "a manifest line that differs from the inventory's", c, files=f([S1[0].replace("files=2000", "files=1999")] + S1[1:]))
    scenario("03.1-A3", "FAIL", "a private file is tracked", "A3: a private file tracked", c, repo="priv", files=f(S1))
    # check 3, A9
    scenario("03.1-A9a", "FAIL", "does not hold: tr + se + ve == files", "A9: documents that sum to 1000 against files=2000", c, files=f(swap(S1, "documents: TRAIN=1280 SELECT=320 VERDICT=400", "documents: TRAIN=600 SELECT=200 VERDICT=200")))
    other = "manifest v1 sha256: %s files=2000 groups=90 (train 70, test 20)" % HB
    scenario("03.1-A9b", "FAIL", "manifest v1 sha256", "A9: a manifest that is not 80 train and 20 test groups", c, files={"02-inventory.md": swap(INV2, MAN, other), "03-split-record.md": [other] + S1[1:]})
    scenario("03.1-A9c", "FAIL", "05-review-setup.md exists and is in no commit", "A9: 'fixed before any new item: yes' with the review record present and nothing committed", c, files={**f(S1), **REVIEW})
    scenario("03.1-A9d", "FAIL", "03-split-record.md was not first committed before 05-review-setup.md", "A9: the review record was committed before the split record", c, repo="rev5b", files={**f(S1), **REVIEW})
    scenario("03.1-A9e", "FAIL", "does not hold: ve >= 20", "fewer VERDICT documents than VERDICT groups", c, files=f(swap(S1, "documents: TRAIN=1280 SELECT=320 VERDICT=400", "documents: TRAIN=1670 SELECT=320 VERDICT=10")))

    c = command("03", 2)
    f = lambda s: {"02-inventory.md": INV2, "03-split-record.md": s}
    scenario("03.2-t", "PASS", "ok committed-before (the later file does not exist", "truthful exposure and lists", c, files=f(S2))
    scenario("03.2-t2", "PASS", "ok committed-before ", "a later re-run with the review record committed afterwards", c, repo="rev5a", files={**f(S2), **REVIEW})
    scenario("03.2-A4", "FAIL", "a product path differs", "A4: a committed product change", c, repo="prod", files=f(S2))
    scenario("03.2-A9f", "FAIL", "does not hold: trainonly + select + verdict + noev + unmatched == n", "A9: role sums of 600 against 476 items", c, files=f(swap(S2, "train-only=250", "train-only=374")))
    scenario("03.2-A9g", "FAIL", "does not hold: vdocs == ve", "A9: a verdict document list of another size than the VERDICT documents", c, files=f(swap(S2, "verdict document list: 400 documents", "verdict document list: 50 documents")))
    scenario("03.2-A9h", "FAIL", "does not hold: tdocs == tr", "a train document list of another size than the TRAIN documents", c, files=f(swap(S2, "train document list: 1280 documents", "train document list: 1000 documents")))
    scenario("03.2-A9i", "FAIL", "does not hold: clean <= n - trainonly", "a selection-clean subset that would hold train-only items", c, files=f(swap(S2, "selection-clean subset: 226 items", "selection-clean subset: 400 items")))
    scenario("03.2-A9j", "FAIL", "does not hold: cleansel <= clean", "more clean selection items than the clean subset holds", c, files=f(swap(S2, "selection population: 158", "selection population: 340")))
    scenario("03.2-A9l", "FAIL", "03-split-record.md was not first committed before 05-review-setup.md", "the review record was committed before the split record", c, repo="rev5b", files={**f(S2), **REVIEW})
    scenario("03.2-A9k", "FAIL", "05-review-setup.md exists and is in no commit", "the review record exists and nothing is committed", c, files={**f(S2), **REVIEW})


def run4():
    """Plan check, iteration 4: the class B4-1 on the split record."""
    c = command("03", 1)
    f = lambda s: {"02-inventory.md": INV2, "03-split-record.md": s}
    scenario("B03.1-t", "PASS", "ok committed-before", "the truthful split record again", c, files=f(S1))
    scenario("B03.1-two", "FAIL", "with another value than the line the check reads", "'no group in two roles: yes' next to 'no group in two roles: no'", c, files=f(S1 + ["no group in two roles: no"]))
    scenario("B03.1-file", "FAIL", "with another value than the line the check reads", "'every file in one group: yes' next to '...: no'", c, files=f(S1 + ["every file in one group: no"]))
    scenario("B03.1-fixed", "FAIL", "with another value than the line the check reads", "'split record fixed before any new item: yes' next to '...: no'", c, files=f(S1 + ["split record fixed before any new item: no"]))


def run8():
    """Plan check, iteration 5 (stage 8b): C5-2 and the sentence on titles."""
    cmds = [(str(n), command("03", n)) for n in (1, 2)]
    f = lambda s: {"02-inventory.md": INV2, "03-split-record.md": s}
    doc = (["# Split record of the medical corpus (plan 08.1-03)", "", "This record holds counts and hashes only: no group key, no document name, no question and no text.", ""] + S2[:-1]
           + ["Selection on golden v1 has read questions about VERDICT documents (70 items, the count above); the real items are new questions.", S2[-1]])
    finished("03", cmds, [("fin", "both tasks' lines", dict(files=f(S2))), ("doc", "with its header, the privacy sentence and the sentence on golden v1", dict(files=f(doc))),
                          ("later", "a later re-run: the review record was committed after the split record", dict(repo="rev5a", files={**f(S2), **REVIEW}))])
    later("03", "1", cmds[0][1], [("two", doc, "no group in two roles: no"), ("file", doc, "- every file in one group: no"), ("groups", doc, "groups: TRAIN=60 SELECT=20 VERDICT=20"),
                                  ("hash", doc, "| split record sha256 | " + HD + " |")], f)
    later("03", "2", cmds[1][1], [("closing", doc, "split record recorded: no"), ("list", doc, "train document list: 9 documents sha256 " + HD)], f)
    scenario("H03.1-groups", "FAIL", KEYED, "a title that begins with a key: 'Groups: the three roles'", cmds[0][1], files=f(["Groups: the three roles"] + doc))
    scenario("H03.2-docs", "FAIL", KEYED, "a sentence that begins with a key: 'Documents: counted per role'", cmds[1][1], files=f(doc[:-1] + ["Documents: counted per role", doc[-1]]))


if __name__ == "__main__":
    run()
    run4()
    run8()
    sys.exit(finish())
