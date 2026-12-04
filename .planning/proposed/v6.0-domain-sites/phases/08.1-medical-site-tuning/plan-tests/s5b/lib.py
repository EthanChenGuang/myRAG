"""Stage 5b: run the <automated> commands of plans 08.1-01..10, as written in the plan files, against fabricated records.

Each scenario: a truthful record that must PASS (exit 0) or a false one that must FAIL (non-zero) with the expected text.
Invented labels, hashes and numbers only. Nothing is written outside the scratch directory. The scratch repositories hold
the CURRENT gates, configs and registers of the phase directory (build_repos.sh); a scenario appends lines to the two
registers' decisions logs and restores them afterwards.
"""
import hashlib
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PD = HERE.parents[1]  # the phase directory this driver lies in (plan-tests/s5b)
# The scratch repositories are built outside every git working tree: under $S5B_WORK when it is set, else under the
# system's temporary directory. run_all.py rebuilds them from the phase directory before it runs a scenario.
WORK = pathlib.Path(os.environ.get("S5B_WORK") or tempfile.gettempdir()).resolve() / "s5b-08.1"
REPOS = WORK / "repos"
P = ".planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning"  # the path the plans' commands name
D = "eval/reports/phase-08.1-live"
TASK = re.compile(r"<task\b[^>]*>.*?</task>", re.S)
AUTO = re.compile(r"<automated>(.*?)</automated>", re.S)
HA, HB, HC, HD = "a" * 64, "b" * 64, "c" * 64, "d" * 64
CAPS = "READINESS REVIEW BENCH TRACER QUERY MEMORY STRUCT-DATA STRUCT TERMS COMBINED ANSWERS FT-DATA FT-TRAIN SCORECARD".split()
PROPOSED = dict(zip(CAPS, "5.00 2.00 3.00 5.00 3.00 6.00 2.00 8.00 3.00 4.00 15.00 10.00 15.00 10.00".split()))
OPEN = "M2 M5 M6 M8 X1 X2 N1 N2 N3 N5 N6 N8 N9 N10".split()
R7 = "REF-A.1 REF-A.2 REF-A.3 REF-B.1 REF-B.2 REF-B.3 V0".split()
REGISTERS = {"egress": "08.1-EGRESS-REGISTER.md", "licence": "08.1-LICENCE-REGISTER.md"}
ORIGINAL = {name: (PD / path).read_text(encoding="utf-8") for name, path in REGISTERS.items()}


def command(plan, task, index=0):
    text = (PD / ("08.1-%s-PLAN.md" % plan)).read_text(encoding="utf-8")
    return AUTO.findall(TASK.findall(text)[task - 1])[index].strip()


def commands(plan):
    text = (PD / ("08.1-%s-PLAN.md" % plan)).read_text(encoding="utf-8")
    return [[c.strip() for c in AUTO.findall(t)] for t in TASK.findall(text)]


def gates_commit(repo):
    out = subprocess.run(["git", "-C", str(REPOS / repo), "log", "-1", "--format=%H", "--", P + "/08.1-GATES.md", P + "/configs"], capture_output=True, text=True)
    return out.stdout.strip()


def sha(path):
    return hashlib.sha256(pathlib.Path(path).read_bytes()).hexdigest()


def reg(repo="base"):
    return ["registered before run", "gates commit: " + gates_commit(repo)]


def run_line(label, valid="yes", golden=HA, items=476):
    return "%s run: id=r-%s golden_sha256=%s run_config_hash=rc1 effective_config_hash=ec1 items=%s valid=%s" % (label, label, golden, items, valid)


def probe(state):
    return "%s probe: effective_config_hash=ec-%s stages=search:ok,rerank:ok" % (state, state)


def inj(label):
    return "%s injection: traces checked=476 chunks flagged=2 chunks dropped=2 traces with a drop=2 refused injection_filtered=0" % label


def readings(label, a="shown better", b="no difference shown"):
    return ["%s vs REF-A recall_at_10: %s" % (label, a), "%s vs REF-B recall_at_10: %s" % (label, b)]


FIGURES = {"recall_at_10": 0.81, "correct_refusal_rate": 0.9, "false_refusal_rate": 0.05, "mean_diff_recall_at_10": 0.0, "worst_slice_diff": -0.01, "p50_ms": 600, "p95_ms": 1500}


def num(label, valid=True, golden=HA, items=476, figures=True):
    row = {"label": label, "run_id": "r-" + label, "golden_sha256": golden, "items": items, "valid": valid}
    if figures and valid and not label.startswith("REF-"):
        row.update(FIGURES)
    return row


def est(label, k, amount, kind, prov, items, cert="certain", klass="read-only", run="r"):
    return "%s step %d estimate: $%s (%s; %s; items=%s; %s; %s; run=%s)" % (label, k, amount, kind, prov, items, cert, klass, run)


def act(label, k, amount="0.00"):
    return "%s step %d actual: $%s" % (label, k, amount)


def drop(lines, *starts):
    return [l for l in lines if not any(l.startswith(x) for x in starts)]


def swap(lines, old, new):
    return [l.replace(old, new) for l in lines]


def after(lines, start, *new):
    """The lines with the new ones put in below the first line that begins with 'start'."""
    out = []
    for line in lines:
        out.append(line)
        if line.startswith(start) and new:
            out.extend(new)
            new = ()
    return out


EGRESS_OK = [
    "E1 evaluation use: allowed (2026-11-29)", "E3 evaluation use: allowed (2026-12-01)", "E4 evaluation use: allowed (2026-12-01)", "E5 evaluation use: allowed (2026-12-01)",
    "E1 customer data: pending (2026-12-01)", "E3 customer data: allowed (2026-12-01)", "E4 customer data: allowed (2026-12-01)",
    "E5 customer data: pending (2026-12-01)", "E6 customer data: pending (2026-12-01)",
    "E10 evaluation use: allowed (2026-11-29)", "E10 customer data: refused (2026-11-29)",
]
C1_TRAINING = "C1: use: yes with condition (2026-11-29) condition names training"  # decision D-35, written by plan 01
LICENCE_OK = [
    "C1: use: yes with condition (2026-11-28)", "B1: use: yes with condition (2026-11-28)", "T1: use: yes (2026-12-01)",
    "T5: use: yes with condition (2026-12-01)", "T13: use: yes (2026-12-01)", "M1: use: yes (2026-12-01)", "M2: use: yes (2026-12-01)", "M4: use: yes (2026-12-01)",
    "M10: use: yes (2026-12-01)", "M13: use: yes (2026-12-01)", "M14: use: yes (2026-12-01)", "M15: use: yes (2026-12-01)",
]

# what a check prints when a line stands in another form than its registered one, or beside a second line of its key
# (amendment paragraph 16); a scenario that names this tuple passes with any of them
FORM = ("looks like", "with another value than the line the check reads")
# the same, and what a check that counts the lines of a key prints when a second line is written in the registered form
KEYED = FORM + ("expected exactly one line, found 2", "found 2 line(s)")
# Plan check, iteration 5 (stage 8b). The two sentences every plan 08.1-01..10 carries word for word: the last bullet of
# its <verification> section (C5-2), and the sentence of each task that writes a title, prose or a table into a record.
UNIFORM_V = ("- After the last task, every `<automated>` command of this plan is run again, unchanged and in task order, on the finished records; each exits 0. "
             "A line written for a later task that contradicts a line an earlier task's command read fails that earlier command (a keyed line is read alone; gates amendment paragraph 16).")
UNIFORM_T = "No title, sentence or table cell of the record begins with a key that a check of this plan reads; such text begins with another word."
results, failures = [], []
DEFAULT_FILES = {"01-decisions.md": ["M2: pending; a reviewer is being sought (2026-11-30)"] + ["%s cap approved: $%s (2026-12-01)" % (label, PROPOSED[label]) for label in CAPS]}
SHOW = "-v" in sys.argv
ONLY = [a for a in sys.argv[1:] if not a.startswith("-")]


GIT = ["-c", "user.name=s5b", "-c", "user.email=s5b@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null"]


def git(root, *args):
    return subprocess.run(["git", "-C", str(root)] + GIT + list(args), capture_output=True, text=True, check=True).stdout.strip()


def scenario(ident, want, text, what, cmd, repo="base", files=None, egress=None, licence=None, extra=None, setup=None, commit=None):
    """files: record name -> list of lines or JSON value, written under the records directory of the repository.
    egress / licence: lines appended to the decisions log of the real register (default: the usual decided set).
    extra: path -> text, written relative to the repository root. setup: a function(root) run before the command.
    commit: record names committed (in one commit) before the command; the repository is reset afterwards."""
    if ONLY and not any(ident.startswith(o) for o in ONLY):
        return
    root = REPOS / repo
    records = root / D
    shutil.rmtree(records, ignore_errors=True)
    shutil.rmtree(root / "eval" / "golden" / "private", ignore_errors=True) if repo != "priv" else None
    records.mkdir(parents=True)
    (root / P / REGISTERS["egress"]).write_text(ORIGINAL["egress"] + "\n" + "\n".join(EGRESS_OK if egress is None else egress) + "\n")
    (root / P / REGISTERS["licence"]).write_text(ORIGINAL["licence"] + "\n" + "\n".join(LICENCE_OK if licence is None else licence) + "\n")
    for name, body in {**DEFAULT_FILES, **(files or {})}.items():
        if body is None:
            continue
        target = records / name
        target.write_text(json.dumps(body) + "\n" if name.endswith(".json") else "\n".join(body) + "\n")
    made = []
    for path, body in (extra or {}).items():
        target = root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(body)
        made.append(target)
    if setup:
        setup(root)
    head = None
    if commit:
        head = git(root, "rev-parse", "HEAD")
        git(root, "add", "-f", *[str(records / name) for name in commit])
        git(root, "commit", "-q", "-m", "records")
    out = subprocess.run(["bash", "-c", cmd], cwd=root, capture_output=True, text=True)
    if head:
        git(root, "reset", "-q", "--hard", head)
    for target in made:
        target.unlink()
    got = "PASS" if out.returncode == 0 else "FAIL"
    printed = (out.stdout + out.stderr).strip()
    ok = got == want and (any(part in printed for part in text) if isinstance(text, tuple) else text in printed)
    results.append(ok)
    if not ok:
        failures.append(ident)
    text = next((part for part in text if part in printed), text[0]) if isinstance(text, tuple) else text
    shown = text if ok else "UNEXPECTED: wanted %s with '%s'; output: %s" % (want, text, printed[-1500:])
    print("%-10s %-4s %s  %s  [%s]" % (ident, got, "as expected" if ok else "**********", what, shown))
    if SHOW and ok:
        print("           " + printed.replace("\n", " | ")[-400:])


def finish():
    print("\n%d scenarios, %d as expected, %d unexpected%s" % (len(results), sum(results), len(results) - sum(results), (": " + ", ".join(failures)) if failures else ""))
    return 0 if all(results) else 1


def ops_log(n, *more):
    """An operations log as the plan index describes it: a title, a sentence, the target line, one line per call, the lock lines."""
    return {"operations-08.1-%s.md" % n: ["# Operations log of plan 08.1-%s" % n, "", "One line per call (owner exception of 2026-11-26 12:05Z): UTC time, method, endpoint kind, purpose, HTTP status.", "",
                                           "target ref8: e9539992", "2026-12-03T10:00:00Z GET management-api read 200", "deployment lock: taken", "2026-12-03T10:05:00Z POST runner probe 200",
                                           "deployment lock: released"] + list(more)}


def finished(prefix, commands, states):
    """C5-2, the truthful direction of the uniform <verification> sentence: after the last task every <automated> command of
    the plan is run again, unchanged, on the finished records, and each exits 0.
    commands: [(task, command)]. states: [(name, what the end state is, keyword arguments of scenario)]."""
    for name, what, kw in states:
        for task, cmd in commands:
            scenario("F%s.%s-%s" % (prefix, task, name), "PASS", "ok ", "C5-2: the finished record (%s) under the command of task %s, run again" % (what, task), cmd, **kw)


def later(prefix, task, cmd, cases, files, text=KEYED, **kw):
    """C5-2, the false direction: a line written after the last task that contradicts a line the command of an earlier task
    read fails that command. cases: [(name, the finished record's lines, the contradicting line)]; files: lines -> files."""
    for name, lines, line in cases:
        scenario("C%s.%s-%s" % (prefix, task, name), "FAIL", text, "C5-2: the finished record next to %r, under the command of task %s" % (line, task), cmd, files=files(lines + [line]), **kw)
