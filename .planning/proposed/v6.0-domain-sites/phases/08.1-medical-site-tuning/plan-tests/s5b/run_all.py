"""Stage 5b: every <automated> command of plans 08.1-01..10 and 08.1-21..23, read from the plan files, against truthful and false records.

    cd <phase directory>/plan-tests/s5b && python3 run_all.py [-v] [-j<N>] [<scenario id prefix>...]

0. the scratch repositories are rebuilt from the phase directory (build_repos.sh), outside every git working tree:
   under $S5B_WORK when it is set, else under the system's temporary directory. The ten plan modules run in up to N
   worker processes at a time (default: the number of processors, at most 4; -j1 runs them one after the other in
   this process), each worker on its own copy of the scratch repositories; the output is printed in plan order;
1. the scratch repositories hold the CURRENT gates, configs and registers of the phase directory;
2. every scenario of t01..t10 (a truthful record passes, a false record fails with the expected text);
3. every annotated command carries the stamp of the commit that last changed the gates file or configs, and fails in
   the real tree at HEAD, where no record exists (the stamp [HEAD=absent ...]);
4. every <automated> command of the ten plan files was run by at least one scenario that passed and one that failed,
   and by at least one scenario on a finished record of its plan (C5-2: after the last task every command is run again);
5. every plan carries the two uniform sentences of plan check iteration 5 word for word: the last bullet of its
   <verification> section, and the sentence on titles, sentences and table cells in a task action.
"""
import filecmp
import importlib
import json
import os
import subprocess
import sys

import lib

REAL = lib.pathlib.Path(subprocess.run(["git", "-C", str(lib.PD), "rev-parse", "--show-toplevel"], capture_output=True, text=True, check=True).stdout.strip())
if (REAL / lib.P).resolve() != lib.PD:
    sys.exit("the phase directory %s is not %s of its repository: the plans' commands name that path" % (lib.PD, lib.P))
if REAL in lib.WORK.parents or lib.WORK == REAL:
    sys.exit("the scratch directory %s lies inside the working tree; set S5B_WORK to a directory outside it" % lib.WORK)
GATES = subprocess.run(["git", "-C", str(REAL), "log", "-1", "--format=%H", "--", lib.P + "/08.1-GATES.md", lib.P + "/configs"], capture_output=True, text=True, check=True).stdout.strip()
STAMP = "# [HEAD=absent EXPECT==present @%s]" % GATES[:8]
problems = []
PLANS = list(range(1, 11)) + [21, 22, 23]  # plan 08.1-21 holds the task that moved out of plan 08.1-08 (gates amendment paragraph 20); plan 08.1-22 is the in-memory closing and plan 08.1-23 the embedder screen (paragraph 29)
WORKER = int(os.environ.get("S5B_PLAN", "0"))  # set by the parent for a worker process: the one plan it runs

# 0. the scratch repositories
lib.WORK.mkdir(parents=True, exist_ok=True)
built = subprocess.run(["bash", str(lib.HERE / "build_repos.sh"), str(lib.PD), str(lib.WORK)], capture_output=True, text=True)
if built.returncode != 0:
    sys.exit("build_repos.sh failed: " + (built.stdout + built.stderr)[-2000:])
if not WORKER:
    print("scratch repositories: %s (gates commit of the real tree: %s)" % (lib.REPOS, GATES[:8]))

# 1. fixtures are current
base = lib.REPOS / "base" / lib.P
for name in ["08.1-GATES.md"] + sorted(str(p.relative_to(lib.PD)) for p in (lib.PD / "configs").rglob("*") if p.is_file() and "__pycache__" not in p.parts):
    if not (base / name).is_file() or not filecmp.cmp(lib.PD / name, base / name, shallow=False):
        problems.append("scratch copy differs from the phase directory: " + name)
committed = subprocess.run(["git", "-C", str(lib.REPOS / "base"), "show", "HEAD:%s/08.1-EGRESS-REGISTER.md" % lib.P], capture_output=True, text=True).stdout
if committed != lib.ORIGINAL["egress"]:
    problems.append("scratch egress register differs from the phase directory's")
committed = subprocess.run(["git", "-C", str(lib.REPOS / "base"), "show", "HEAD:%s/08.1-LICENCE-REGISTER.md" % lib.P], capture_output=True, text=True).stdout
if committed != lib.ORIGINAL["licence"]:
    problems.append("scratch licence register differs from the phase directory's")
if not WORKER:
    print("fixtures current: %s" % ("yes" if not problems else "NO"))

# 2. scenarios; the commands each scenario ran are collected by wrapping lib.scenario
ran, again = {}, set()
inner = lib.scenario


def scenario(ident, want, text, what, cmd, *args, **kwargs):
    before = len(lib.results)
    inner(ident, want, text, what, cmd, *args, **kwargs)
    if len(lib.results) > before and lib.results[-1]:
        ran.setdefault(cmd, set()).add(want)
        if want == "PASS" and ident.startswith("F"):  # lib.finished: the command on a finished record of its plan
            again.add(cmd)


lib.scenario = scenario
counts = {}


def run_plan(n):
    """The scenarios of one plan, in this process."""
    module = importlib.import_module("t%02d" % n)
    module.scenario = scenario
    before = len(lib.results)
    module.run()
    getattr(module, "run4", lambda: None)()
    getattr(module, "run8", lambda: None)()
    counts[n] = (len(lib.results) - before, sum(lib.results[before:]))


jobs = next((int(a[2:]) for a in sys.argv[1:] if a.startswith("-j") and a[2:].isdigit()), min(4, os.cpu_count() or 1))
if WORKER:
    # a worker: one plan on this process's own scratch repositories; the parent prints the output and adds up the summary
    run_plan(WORKER)
    with open(os.environ["S5B_SUMMARY"], "w", encoding="utf-8") as handle:
        json.dump({"counts": counts[WORKER], "failures": lib.failures, "ran": {cmd: sorted(wants) for cmd, wants in ran.items()}, "again": sorted(again)}, handle)
    sys.exit(0)
if jobs <= 1:
    for n in PLANS:
        run_plan(n)
else:
    waiting, running, done = list(PLANS), {}, {}
    while waiting or running:
        while waiting and len(running) < jobs:
            n = waiting.pop(0)
            home = lib.WORK / ("worker-%02d" % n)
            home.mkdir(parents=True, exist_ok=True)
            env = dict(os.environ, S5B_WORK=str(home), S5B_PLAN=str(n), S5B_SUMMARY=str(home / "summary.json"))
            log = open(home / "output.log", "w", encoding="utf-8")
            running[n] = (subprocess.Popen([sys.executable, str(lib.HERE / "run_all.py")] + sys.argv[1:], cwd=str(lib.HERE), env=env, stdout=log, stderr=subprocess.STDOUT), log, home)
        for n, (process, log, home) in list(running.items()):
            try:
                process.wait(timeout=0.2)
            except subprocess.TimeoutExpired:
                continue
            log.close()
            done[n] = (process.returncode, home)
            del running[n]
    for n in PLANS:
        code, home = done[n]
        sys.stdout.write((home / "output.log").read_text(encoding="utf-8"))
        if code != 0 or not (home / "summary.json").is_file():
            problems.append("plan %02d: its worker did not finish (exit %s); see %s" % (n, code, home / "output.log"))
            continue
        summary = json.loads((home / "summary.json").read_text(encoding="utf-8"))
        made, good = summary["counts"]
        counts[n] = (made, good)
        lib.results.extend([True] * good + [False] * (made - good))
        lib.failures.extend(summary["failures"])
        for cmd, wants in summary["ran"].items():
            ran.setdefault(cmd, set()).update(wants)
        again.update(summary["again"])

# 3 and 4. every command of the plan files
total = annotated = 0
for n in PLANS:
    for ti, autos in enumerate(lib.commands("%02d" % n), 1):
        for ai, cmd in enumerate(autos):
            total += 1
            name = "plan %02d task %d command %d" % (n, ti, ai + 1)
            if "check_record.sh" in cmd:
                annotated += 1
                if not cmd.endswith(STAMP):
                    problems.append(name + ": does not end with the stamp " + STAMP)
                out = subprocess.run(["bash", "-c", cmd], cwd=REAL, capture_output=True, text=True)
                if out.returncode == 0:
                    problems.append(name + ": passes in the real tree at HEAD, where no record exists")
                if ran.get(cmd, set()) != {"PASS", "FAIL"}:
                    problems.append(name + ": not covered by a passing and a failing scenario (%s)" % sorted(ran.get(cmd, set())))
                if cmd not in again and not lib.ONLY:
                    problems.append(name + ": not run again on a finished record of its plan (C5-2)")
            elif "validate_configs.py" not in cmd:
                problems.append(name + ": an <automated> command no scenario knows")

# 5. the uniform sentences
for n in PLANS:
    text = (lib.PD / ("08.1-%02d-PLAN.md" % n)).read_text(encoding="utf-8")
    blocks = lib.re.findall(r"\n<verification>\n((?:- .*\n)+)</verification>\n", text)
    if len(blocks) != 1 or blocks[0].rstrip("\n").split("\n")[-1] != lib.UNIFORM_V or text.count(lib.UNIFORM_V) != 1:
        problems.append("plan %02d: the last bullet of <verification> is not the uniform sentence (C5-2)" % n)
    actions = "".join(lib.re.findall(r"<action>.*?</action>", text, lib.re.S))
    if lib.UNIFORM_T not in actions or text.count(lib.UNIFORM_T) != actions.count(lib.UNIFORM_T):
        problems.append("plan %02d: no task action carries the uniform sentence on titles, sentences and table cells" % n)

print()
for n, (made, good) in counts.items():
    print("plan %02d: %3d scenarios, %3d as expected" % (n, made, good))
print("commands in the thirteen plan files (08.1-01 to 08.1-10 and 08.1-21 to 08.1-23): %d (%d read records through check_record.sh; %d run validate_configs.py)" % (total, annotated, total - annotated))
print("problems: %d%s" % (len(problems), "".join("\n  - " + p for p in problems)))
sys.exit(1 if lib.finish() or problems else 0)
