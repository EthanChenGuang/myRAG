#!/usr/bin/env python3
"""Extract every <automated> command of plans 08.1-11..20 into cmds/<plan>-<n>.sh (n = order within the plan)."""
import html
import os
import re
import sys

phase, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
for plan in range(11, 21):
    text = open(os.path.join(phase, "08.1-%d-PLAN.md" % plan), encoding="utf-8").read()
    for n, m in enumerate(re.finditer(r"<automated>(.*?)</automated>", text, re.S), 1):
        cmd = m.group(1)
        path = os.path.join(out, "%d-%d.sh" % (plan, n))
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(cmd + "\n")
        print("%d-%d %5d chars  %s" % (plan, n, len(cmd), cmd[:70].replace("\n", " ")))
