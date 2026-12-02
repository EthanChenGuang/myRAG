"""Rebuild the rows of the per-task verification map of 08.1-VALIDATION.md from the plan files as they stand."""
import pathlib
import re
import sys

PD = pathlib.Path(sys.argv[1])
MODES = ["guards", "registration", "start", "step", "spend", "run", "arm", "runs", "items", "calc", "licence", "finetune", "refb", "inventory", "line", "one", "absent", "each",
         "copied", "order", "committed-before", "share", "egress", "skipped", "implies", "grants", "stability", "composition", "selection", "calibration", "candidate", "provisional",
         "scorecard", "ledger", "verdict", "settings", "version", "preconditions", "oneway", "uploads"]
CALL = re.compile(r'bash "\$(?:C|0)" ([a-z-]+)((?: (?:decision|no-read|read|before|after)\b)?)')


def threats(text):
    ids = sorted({int(n) for n in re.findall(r"^\| T-08\.1-([0-9]+) \|", text, re.M)})
    out, i = [], 0
    while i < len(ids):
        j = i
        while j + 1 < len(ids) and ids[j + 1] == ids[j] + 1:
            j += 1
        out.append("T-08.1-%02d" % ids[i] if i == j else "T-08.1-%02d to T-08.1-%02d" % (ids[i], ids[j]))
        i = j + 1
    return ", ".join(out)


def summary(commands):
    parts = []
    for cmd in commands:
        if "validate_configs.py" in cmd and "check_record.sh" not in cmd:
            parts.append("`validate_configs.py` prints `ok`")
            continue
        seen, count = [], {}
        for mode, sub in CALL.findall(cmd):
            name = mode + sub if mode in ("scorecard", "ledger") else mode
            if mode not in MODES:
                raise SystemExit("unknown mode %r in a command" % mode)
            if name not in count:
                seen.append(name)
            count[name] = count.get(name, 0) + 1
        parts.append("; ".join("`%s`" % n if count[n] == 1 else "`%s` ×%d" % (n, count[n]) for n in seen))
    return "; then ".join(parts)


rows, total = [], 0
for n in range(1, 24):  # plans 08.1-01 to 08.1-22 (plan 08.1-22 since gates amendment paragraph 29)
    text = (PD / ("08.1-%02d-PLAN.md" % n)).read_text(encoding="utf-8")
    wave = re.search(r"^wave: (\d+)", text, re.M).group(1)
    reqs = re.search(r"^requirements: \[(.*?)\]", text, re.M).group(1)
    refs = threats(text)
    for k, task in enumerate(re.findall(r"<task\b[^>]*>.*?</task>", text, re.S), 1):
        total += 1
        kind = re.match(r'<task type="([^"]+)"', task).group(1)
        name = re.search(r"<name>(?:Task \d+: )?(.*?)</name>", task, re.S).group(1).strip()
        files = [f.strip().rsplit("/", 1)[-1] for f in re.search(r"<files>(.*?)</files>", task, re.S).group(1).split(",")]
        shown = ", ".join("`%s`" % f for f in files[:4]) + (" and %d more" % (len(files) - 4) if len(files) > 4 else "")
        commands = [c.strip() for c in re.findall(r"<automated>(.*?)</automated>", task, re.S)]
        if not commands:
            raise SystemExit("task %02d-%d has no automated command" % (n, k))
        rows.append("| 08.1-%02d-T%d | %s | %s | %s | %s | %s | %s | %s | ⬜ |" % (n, k, name, wave, reqs, refs, kind, shown, summary(commands)))
print("\n".join(rows))
print("TOTAL %d" % total, file=sys.stderr)
