"""Stage 5b: every <automated> command of plans 08.1-01..10, read from the plan files, against truthful and false records.

1. the scratch repositories hold the CURRENT gates, configs and registers of the phase directory;
2. every scenario of t01..t10 (a truthful record passes, a false record fails with the expected text);
3. every annotated command fails in the real tree at HEAD, where no record exists (the stamp [HEAD=absent ...]);
4. every <automated> command of the ten plan files was run by at least one scenario that passed and one that failed.
"""
import filecmp
import importlib
import re
import subprocess
import sys

import lib

REAL = lib.pathlib.Path("/home/user/myRAG")
problems = []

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
            stamp = re.search(r"# \[HEAD=absent EXPECT==present @149158dc\]$", cmd)
            if "check_record.sh" in cmd:
                annotated += 1
                if not stamp:
                    problems.append(name + ": no stamp [HEAD=absent EXPECT==present @149158dc]")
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
