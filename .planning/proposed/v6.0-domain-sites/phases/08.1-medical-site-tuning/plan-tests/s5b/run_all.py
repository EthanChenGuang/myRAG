"""Stage 5b: every <automated> command of plans 08.1-01..10, read from the plan files, against truthful and false records.

    cd <phase directory>/plan-tests/s5b && python3 run_all.py [-v] [<scenario id prefix>...]

0. the scratch repositories are rebuilt from the phase directory (build_repos.sh), outside every git working tree:
   under $S5B_WORK when it is set, else under the system's temporary directory;
1. the scratch repositories hold the CURRENT gates, configs and registers of the phase directory;
2. every scenario of t01..t10 (a truthful record passes, a false record fails with the expected text);
3. every annotated command carries the stamp of the commit that last changed the gates file or configs, and fails in
   the real tree at HEAD, where no record exists (the stamp [HEAD=absent ...]);
4. every <automated> command of the ten plan files was run by at least one scenario that passed and one that failed.
"""
import filecmp
import importlib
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

# 0. the scratch repositories
lib.WORK.mkdir(parents=True, exist_ok=True)
built = subprocess.run(["bash", str(lib.HERE / "build_repos.sh"), str(lib.PD), str(lib.WORK)], capture_output=True, text=True)
if built.returncode != 0:
    sys.exit("build_repos.sh failed: " + (built.stdout + built.stderr)[-2000:])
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
print("fixtures current: %s" % ("yes" if not problems else "NO"))

# 2. scenarios; the commands each scenario ran are collected by wrapping lib.scenario
ran = {}
inner = lib.scenario


def scenario(ident, want, text, what, cmd, *args, **kwargs):
    before = len(lib.results)
    inner(ident, want, text, what, cmd, *args, **kwargs)
    if len(lib.results) > before and lib.results[-1]:
        ran.setdefault(cmd, set()).add(want)


lib.scenario = scenario
counts = {}
for n in range(1, 11):
    module = importlib.import_module("t%02d" % n)
    module.scenario = scenario
    before = len(lib.results)
    module.run()
    getattr(module, "run4", lambda: None)()
    counts[n] = (len(lib.results) - before, sum(lib.results[before:]))

# 3 and 4. every command of the plan files
total = annotated = 0
for n in range(1, 11):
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
            elif "validate_configs.py" not in cmd:
                problems.append(name + ": an <automated> command no scenario knows")

print()
for n, (made, good) in counts.items():
    print("plan %02d: %3d scenarios, %3d as expected" % (n, made, good))
print("commands in the ten plan files: %d (%d read records through check_record.sh; %d run validate_configs.py)" % (total, annotated, total - annotated))
print("problems: %d%s" % (len(problems), "".join("\n  - " + p for p in problems)))
sys.exit(1 if lib.finish() or problems else 0)
