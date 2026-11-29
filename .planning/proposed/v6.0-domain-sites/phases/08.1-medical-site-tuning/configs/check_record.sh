#!/usr/bin/env bash
# Record checks of Phase 8.1. Read-only. Prints "ok ..." and exits 0, or prints "FAIL: <check>" and exits 1.
# Works from any directory: every git path is taken from the repository top level, and the gates file and the
# egress and licence registers are found relative to this script. Needs git and python3 (standard library only).
#
# Patterns are regular expressions matched against a WHOLE line (the script anchors both ends). Labels are literal.
#
#   guards                                    R0-9: no private file tracked; no product path differs from the commit
#                                             that last changed the gates file or configs (committed, staged, unstaged
#                                             or untracked)
#   registration <record>                     R0-3: block present; the last "gates commit:" line is well formed, an
#                                             ancestor of HEAD and the last commit that changed the gates file or
#                                             configs; files under configs are exactly SHA256SUMS plus its entries, on
#                                             disk and at that commit, with matching hashes; then "guards"
#   sealed <record>                           a finished plan's record: when the record was last committed, the gates
#                                             file and configs equalled the recorded gates commit
#   spend <record> <LABEL>...                 R0-5: one well-formed cap line before the one spend line; spend <= cap
#   run [--valid] [--injection] <record> <LABEL>...
#   arm [--valid] [--injection] <record> <LABEL>...
#                                             one run line or one not-run line per label, never both; valid=no needs
#                                             its "<LABEL> invalid: <kind>" line; "arm" also needs both reading lines
#                                             of a valid run; --valid refuses a not-run line and valid=no;
#                                             --injection needs the "<LABEL> injection: ..." count line of a run
#   numbers <record> <json> <key> <LABEL>...  the number file's <key> array has one entry per run line, equal to it
#   manifest <ref record> <REF LABEL> <record> <LABEL>...
#                                             R0-8: every run line carries the reference run's golden hash and count
#   lock <operations log>                     lock lines alternate taken, released and end with released
#   stability <record> <REF>...               G07-8: the three variation lines agree with one another
#   grants <json>                             G04-2
#   line <file> <PATTERN>...                  each pattern matches at least one line
#   one <file> <PATTERN>...                   each pattern matches exactly one line
#   absent <file> <PATTERN>...                no pattern matches a line
#   each <file> <PATTERN with %L> <LABEL>...  for every label exactly one line
#   copied <copy> <source> <PATTERN>...       exactly one line in each file, and the two are equal
#   skipped <record> --line <PATTERN>... [--none-ran <LABEL>...] [--absent <PATTERN>...]
#                                             a skip branch: its reason line(s) present once, no listed arm ran,
#                                             no listed line present
#   implies <file> <FAMILY> <IF> (has|lacks <file> <PATTERN> | valid <file> <LABEL>)...
#                                             exactly one FAMILY line; when it matches IF every consequence holds
#   selection <13 record> <13 json> <run record>...     G13-3
#   calibration <13 record> <run record>...             G13-4
#   candidate <18 record> <17 record>                   G17-2
#   scorecard decision|no-read|read <18 record> [<18 json>]   G17-3, S-0
#   ledger before|after <18 record>                      S-0, S-6
#   verdict <18 record> <18 json>                        G18
#   version <19 record> <18 record> <16 record>          G19-3
#   settings draft|decided <19 record> <18 record>       G19-2, G19-4
#   preconditions <20 record>                            G20-1
#   golive <20 record> <19 record>                       G20-2, G20-3
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
command -v python3 >/dev/null 2>&1 || { echo "FAIL: python3 not found"; exit 1; }
command -v git >/dev/null 2>&1 || { echo "FAIL: git not found"; exit 1; }
CHECK_RECORD_HERE="$here" exec python3 -I - "$@" <<'PYTHON'
import hashlib
import json
import os
import re
import subprocess
import sys
from decimal import Decimal, InvalidOperation


class Fail(Exception):
    pass


def fail(message):
    raise Fail(message)


HERE = os.environ.get("CHECK_RECORD_HERE", "")
PRODUCT = ["src", "rag-sidecar", "eval/src", "eval/config", "scripts", "tests", "config", "supabase"]
PRIVATE = "eval/golden/private"
LEDGER = "eval/decisions/test-split-ledger.jsonl"
DATE = r"20[0-9]{2}-[0-9]{2}-[0-9]{2}"
NOT_RUN = ["cap", "egress decision", "owner decision", "precondition", "in-memory reading"]
INVALID = ["stage not served", "no expansion", "incomplete run"]
READINGS = ["shown better", "shown worse", "no difference shown"]
ARMS = ["V0", "V1", "V2C", "V2", "V3", "V4", "V5", "V9", "L0", "L1", "L2C", "L2", "L3", "L4", "L5", "L9"]
METRICS = ["recall_at_5", "recall_at_10", "mrr", "correct_refusal_rate", "false_refusal_rate"]
ROLES = {
    "reranker": ["E1"],
    "query embedding": ["E3"],
    "generator": ["E4"],
    "judge model": ["E4"],
    "judge embeddings": ["E3", "E4"],
}
READ_LABELS = ["CAND.K1", "REF-B.K1", "REF-A.K1", "CAND.K2", "REF-B.K2", "REF-A.K2"]
RULES = ["S-1", "S-2", "S-2s", "S-3", "S-4", "S-5", "S-6", "K2", "K3"]
LABEL_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]*\Z")
RUN_TAIL = re.compile(
    r"id=(\S+) golden_sha256=([a-f0-9]{64}) run_config_hash=(\S+) effective_config_hash=(\S+) items=([0-9]+) valid=(yes|no)\Z"
)
INJECTION_TAIL = re.compile(
    r"traces checked=[0-9]+ chunks flagged=[0-9]+ chunks dropped=[0-9]+ traces with a drop=[0-9]+ refused injection_filtered=[0-9]+\Z"
)
CAP_TAIL = re.compile(r" \$([0-9]+)\.([0-9]{2})(?: \(" + DATE + r"\))?\Z")
SPEND_TAIL = re.compile(r" \$([0-9]+)\.([0-9]{2})\Z")

_ctx = {}


def ctx():
    if _ctx:
        return _ctx
    if not HERE or not os.path.isdir(HERE):
        fail("the script directory is unknown")
    probe = subprocess.run(["git", "-C", HERE, "rev-parse", "--show-toplevel"], capture_output=True, text=True)
    top = probe.stdout.strip()
    if probe.returncode != 0 or not top:
        fail("the script is not inside a git repository")
    root = os.path.realpath(top)
    here = os.path.realpath(HERE)
    phase = os.path.dirname(here)
    rel = os.path.relpath(phase, root)
    if rel == "." or rel.startswith(".."):
        fail("the phase directory is not inside the repository")
    if not os.path.isfile(os.path.join(phase, "08.1-GATES.md")):
        fail("the gates file is missing next to configs")
    _ctx.update(root=root, here=here, phase=phase, gates=rel + "/08.1-GATES.md", configs=rel + "/configs")
    return _ctx


def git(*args):
    return subprocess.run(["git", "-C", ctx()["root"], *args], capture_output=True, text=True)


def lines_of(path, what="file"):
    if not path:
        fail("%s path is empty" % what)
    if not os.path.isfile(path):
        fail("%s missing: %s" % (what, path))
    try:
        with open(path, encoding="utf-8") as handle:
            return handle.read().split("\n")
    except UnicodeDecodeError:
        fail("%s is not UTF-8: %s" % (what, path))


def json_of(path, what="number file"):
    if not path:
        fail("%s path is empty" % what)
    if not os.path.isfile(path):
        fail("%s missing: %s" % (what, path))
    try:
        with open(path, encoding="utf-8") as handle:
            return json.load(handle)
    except (ValueError, UnicodeDecodeError):
        fail("%s is not valid JSON: %s" % (what, path))


def whole(pattern):
    if not pattern:
        fail("an empty pattern was given")
    try:
        return re.compile(r"(?:%s)\Z" % pattern)
    except re.error:
        fail("bad pattern: %s" % pattern)


def hits(lines, pattern):
    rx = whole(pattern)
    return [line for line in lines if rx.match(line)]


def exactly_one(lines, pattern, what=None):
    found = hits(lines, pattern)
    if len(found) != 1:
        fail("%s: expected exactly one line, found %d" % (what or pattern, len(found)))
    return found[0]


def group_of(lines, pattern, what=None):
    return whole(pattern).match(exactly_one(lines, pattern, what))


def label_of(text):
    if not text or not LABEL_RE.match(text):
        fail("bad label: %r" % text)
    return text


def need(args, count, usage):
    if len(args) < count or any(a == "" for a in args):
        fail("usage: %s" % usage)
    return args


def sha256_file(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for block in iter(lambda: handle.read(1 << 16), b""):
            digest.update(block)
    return digest.hexdigest()


# ---- registration ---------------------------------------------------------------------------------------------


def force_commit():
    c = ctx()
    out = git("log", "-1", "--format=%H", "--", c["gates"], c["configs"])
    sha = out.stdout.strip()
    if out.returncode != 0 or not re.fullmatch(r"[0-9a-f]{40}", sha):
        fail("no commit holds the gates file")
    return sha


def private_guard():
    out = git("ls-files", "-z", "--", PRIVATE)
    if out.returncode != 0:
        fail("git ls-files failed")
    if out.stdout.strip("\0"):
        fail("a private file is tracked")


def guards():
    force = force_commit()
    private_guard()
    for extra in ([], ["--cached"]):
        out = git("diff", "--quiet", *extra, force, "--", *PRODUCT)
        if out.returncode == 1:
            fail("a product path differs from the gates commit %s (committed, staged or in the working tree)" % force[:12])
        if out.returncode != 0:
            fail("git diff failed")
    out = git("status", "--porcelain", "--untracked-files=all", "--", *PRODUCT)
    if out.returncode != 0:
        fail("git status failed")
    if any(line.startswith("??") for line in out.stdout.splitlines()):
        fail("an untracked file lies under a product path")
    return force


def recorded_commit(lines):
    if "registered before run" not in lines:
        fail("no 'registered before run' line")
    found = [line for line in lines if line.startswith("gates commit:")]
    if not found:
        fail("no 'gates commit: <sha>' line")
    m = re.fullmatch(r"gates commit: ([0-9a-f]{7,40})", found[-1])
    if not m:
        fail("the last 'gates commit:' line is malformed")
    out = git("rev-parse", "--verify", "--quiet", m.group(1) + "^{commit}")
    full = out.stdout.strip()
    if out.returncode != 0 or not re.fullmatch(r"[0-9a-f]{40}", full):
        fail("the gates commit is not a commit of this repository")
    return full


def file_set(force):
    c = ctx()
    cdir = c["here"]
    listed = {}
    for number, line in enumerate(lines_of(os.path.join(cdir, "SHA256SUMS"), "SHA256SUMS"), 1):
        if line == "":
            continue
        m = re.fullmatch(r"([a-f0-9]{64})  (\S+)", line)
        if not m:
            fail("SHA256SUMS line %d is malformed" % number)
        name = m.group(2)
        if name.startswith("/") or ".." in name.split("/") or name == "SHA256SUMS" or name in listed:
            fail("SHA256SUMS line %d names a bad or repeated path" % number)
        listed[name] = m.group(1)
    if not listed:
        fail("SHA256SUMS lists no file")
    disk = set()
    for folder, subfolders, names in os.walk(cdir):
        for name in subfolders + names:
            if os.path.islink(os.path.join(folder, name)):
                fail("a symbolic link lies under configs")
        for name in names:
            disk.add(os.path.relpath(os.path.join(folder, name), cdir))
    expected = set(listed) | {"SHA256SUMS"}
    if disk != expected:
        fail(
            "the files under configs are not the files of SHA256SUMS (only on disk: %s; only listed: %s)"
            % (", ".join(sorted(disk - expected)) or "none", ", ".join(sorted(expected - disk)) or "none")
        )
    out = git("ls-tree", "-r", "-z", "--name-only", "--full-name", force, "--", c["configs"])
    if out.returncode != 0:
        fail("git ls-tree failed")
    committed = {os.path.relpath(path, c["configs"]) for path in out.stdout.split("\0") if path}
    if committed != expected:
        fail("the files under configs at the gates commit are not the files of SHA256SUMS")
    for name, digest in sorted(listed.items()):
        if sha256_file(os.path.join(cdir, name)) != digest:
            fail("a registered file differs from SHA256SUMS: %s" % name)


def mode_guards(args):
    if args:
        fail("usage: guards")
    print("ok guards %s" % guards()[:12])


def mode_registration(args):
    (record,) = need(args, 1, "registration <record>")[:1]
    if len(args) != 1:
        fail("usage: registration <record>")
    c = ctx()
    full = recorded_commit(lines_of(record, "record"))
    if git("merge-base", "--is-ancestor", full, "HEAD").returncode != 0:
        fail("the gates commit is not an ancestor of HEAD")
    force = force_commit()
    if full != force:
        fail("the recorded gates commit is not the last commit that changed the gates file or configs (%s)" % force[:12])
    file_set(force)
    for extra in ([], ["--cached"]):
        if git("diff", "--quiet", *extra, force, "--", c["gates"], c["configs"]).returncode != 0:
            fail("the gates file or configs changed since the gates commit")
    guards()
    print("ok registration %s" % full)


def mode_sealed(args):
    if len(need(args, 1, "sealed <record>")) != 1:
        fail("usage: sealed <record>")
    c = ctx()
    record = args[0]
    full = recorded_commit(lines_of(record, "record"))
    rel = os.path.relpath(os.path.realpath(record), c["root"])
    if rel.startswith(".."):
        fail("the record is outside the repository")
    if git("status", "--porcelain", "--", rel).stdout.strip():
        fail("the record has uncommitted changes")
    last = git("log", "-1", "--format=%H", "--", rel).stdout.strip()
    if not re.fullmatch(r"[0-9a-f]{40}", last):
        fail("the record is not committed")
    if git("merge-base", "--is-ancestor", full, last).returncode != 0:
        fail("the gates commit is not an ancestor of the record's last commit")
    if git("diff", "--quiet", full, last, "--", c["gates"], c["configs"]).returncode != 0:
        fail("the gates file or configs changed between the gates commit and the record's last commit")
    private_guard()
    print("ok sealed %s" % full)


# ---- spend ----------------------------------------------------------------------------------------------------


def mode_spend(args):
    need(args, 2, "spend <record> <LABEL>...")
    lines = lines_of(args[0], "record")
    for label in map(label_of, args[1:]):
        caps, spends = [], []
        for index, line in enumerate(lines):
            if line.startswith(label + " cap approved:"):
                m = CAP_TAIL.match(line[len(label + " cap approved:"):])
                if not m:
                    fail("%s: malformed cap line (form: '%s cap approved: $<n>.<nn> (<date>)')" % (label, label))
                caps.append((index, int(m.group(1)) * 100 + int(m.group(2))))
            if line.startswith(label + " spend:"):
                m = SPEND_TAIL.match(line[len(label + " spend:"):])
                if not m:
                    fail("%s: malformed spend line (form: '%s spend: $<n>.<nn>')" % (label, label))
                spends.append((index, int(m.group(1)) * 100 + int(m.group(2))))
        if not caps:
            fail("%s: no '%s cap approved: $<n>.<nn>' line" % (label, label))
        if len(spends) != 1:
            fail("%s: expected exactly one spend line, found %d" % (label, len(spends)))
        at, spent = spends[0]
        if any(index > at for index, _ in caps):
            fail("%s: a cap line follows the spend line" % label)
        cap = caps[-1][1]
        if spent > cap:
            fail("%s: spend $%d.%02d is above the cap $%d.%02d" % (label, spent // 100, spent % 100, cap // 100, cap % 100))
    print("ok spend %s" % " ".join(args[1:]))


# ---- run and arm lines ----------------------------------------------------------------------------------------


def arm_state(lines, label):
    label_of(label)
    run_prefix = label + " run: "
    runs = [line for line in lines if line.startswith(run_prefix)]
    nots = [line for line in lines if line.startswith(label + ": not run")]
    parsed = []
    for line in runs:
        m = RUN_TAIL.match(line[len(run_prefix):])
        if not m:
            fail("%s: malformed run line" % label)
        parsed.append(m)
    allowed = [label + ": not run (%s)" % reason for reason in NOT_RUN]
    for line in nots:
        if line not in allowed:
            fail("%s: a not-run line with an unregistered reason" % label)
    if runs and nots:
        fail("%s: the record holds a run line and a not-run line" % label)
    if len(runs) > 1 or len(nots) > 1:
        fail("%s: more than one run line or not-run line" % label)
    if parsed:
        m = parsed[0]
        return {"kind": "run", "id": m.group(1), "golden": m.group(2), "items": int(m.group(5)), "valid": m.group(6) == "yes"}
    if nots:
        return {"kind": "notrun", "reason": nots[0][len(label + ": not run ("):-1]}
    return None


def check_arm(lines, label, readings, need_valid, injection):
    state = arm_state(lines, label)
    if state is None:
        fail("%s: no run line and no not-run line" % label)
    invalid_prefix = label + " invalid: "
    invalid = [line for line in lines if line.startswith(invalid_prefix)]
    reading = {}
    for ref in ("REF-A", "REF-B"):
        prefix = "%s vs %s recall_at_10: " % (label, ref)
        reading[ref] = [line[len(prefix):] for line in lines if line.startswith(prefix)]
    inj_prefix = label + " injection: "
    inj = [line[len(inj_prefix):] for line in lines if line.startswith(inj_prefix)]
    if state["kind"] == "notrun":
        if need_valid:
            fail("%s: not run, but a valid run is required" % label)
        if invalid or reading["REF-A"] or reading["REF-B"] or inj:
            fail("%s: not run, but the record holds a reading, invalid-run or injection line for it" % label)
        return state
    if state["valid"]:
        if invalid:
            fail("%s: valid=yes together with an invalid-run line" % label)
    else:
        if need_valid:
            fail("%s: valid=no, but a valid run is required" % label)
        if len(invalid) != 1 or invalid[0][len(invalid_prefix):] not in INVALID:
            fail("%s: valid=no without its line '%s invalid: <%s>'" % (label, label, "|".join(INVALID)))
    if readings:
        for ref in ("REF-A", "REF-B"):
            if state["valid"]:
                if len(reading[ref]) != 1 or reading[ref][0] not in READINGS:
                    fail("%s: no reading against %s" % (label, ref))
            elif reading[ref]:
                fail("%s: valid=no together with a reading line" % label)
    if injection and (len(inj) != 1 or not INJECTION_TAIL.match(inj[0])):
        fail("%s: no well-formed '%s injection: ...' count line" % (label, label))
    return state


def mode_arm_or_run(mode, args):
    flags = {"--valid": False, "--injection": False}
    while args and args[0] in flags:
        flags[args[0]] = True
        args = args[1:]
    need(args, 2, "%s [--valid] [--injection] <record> <LABEL>..." % mode)
    lines = lines_of(args[0], "record")
    for label in args[1:]:
        check_arm(lines, label, mode == "arm", flags["--valid"], flags["--injection"])
    print("ok %s %s" % (mode, " ".join(args[1:])))


def mode_numbers(args):
    need(args, 4, "numbers <record> <json> <key> <LABEL>...")
    lines = lines_of(args[0], "record")
    data = json_of(args[1])
    entries = data.get(args[2]) if isinstance(data, dict) else None
    if not isinstance(entries, list):
        fail("the number file has no array '%s'" % args[2])
    labels = [label_of(x) for x in args[3:]]
    by_label = {}
    for entry in entries:
        if not isinstance(entry, dict) or not isinstance(entry.get("label"), str):
            fail("an entry of '%s' has no label" % args[2])
        if entry["label"] in by_label:
            fail("two entries for %s" % entry["label"])
        if entry["label"] not in labels:
            fail("an entry for a label this check does not know: %s" % entry["label"])
        by_label[entry["label"]] = entry
    for label in labels:
        state = arm_state(lines, label)
        if state is None:
            fail("%s: no run line and no not-run line" % label)
        entry = by_label.get(label)
        if state["kind"] == "notrun":
            if entry is not None:
                fail("%s: not run, but the number file has an entry for it" % label)
            continue
        if entry is None:
            fail("%s: a run line without an entry in the number file" % label)
        items = entry.get("items")
        if (
            entry.get("run_id") != state["id"]
            or entry.get("golden_sha256") != state["golden"]
            or isinstance(items, bool)
            or items != state["items"]
            or entry.get("valid") is not state["valid"]
        ):
            fail("%s: the number file's entry differs from the run line" % label)
    print("ok numbers %s" % " ".join(labels))


def mode_manifest(args):
    need(args, 4, "manifest <ref record> <REF LABEL> <record> <LABEL>...")
    ref = arm_state(lines_of(args[0], "reference record"), args[1])
    if ref is None or ref["kind"] != "run":
        fail("%s: the reference run line is missing" % args[1])
    lines = lines_of(args[2], "record")
    for label in args[3:]:
        state = arm_state(lines, label)
        if state is None:
            fail("%s: no run line and no not-run line" % label)
        if state["kind"] == "run" and (state["golden"] != ref["golden"] or state["items"] != ref["items"]):
            fail("%s: manifest_mismatch against %s" % (label, args[1]))
    print("ok manifest %s" % " ".join(args[3:]))


def mode_lock(args):
    if len(need(args, 1, "lock <operations log>")) != 1:
        fail("usage: lock <operations log>")
    states = [line for line in lines_of(args[0], "operations log") if line in ("deployment lock: taken", "deployment lock: released")]
    if not states:
        fail("no deployment lock line")
    for index, line in enumerate(states):
        if line != ("deployment lock: taken" if index % 2 == 0 else "deployment lock: released"):
            fail("the lock lines do not alternate taken, released")
    if states[-1] != "deployment lock: released":
        fail("the deployment lock was not released")
    print("ok lock")


def mode_stability(args):
    need(args, 2, "stability <record> <REF>...")
    lines = lines_of(args[0], "record")
    number = r"[0-9]+\.[0-9]+"
    for ref in map(label_of, args[1:]):
        r = re.escape(ref)
        same = group_of(lines, r + r" run-to-run: (identical|differs)", "%s run-to-run line" % ref).group(1)
        m = group_of(lines, r + " spread: " + " ".join("%s=(%s)" % (metric, number) for metric in METRICS), "%s spread line" % ref)
        try:
            spreads = [Decimal(value) for value in m.groups()]
        except InvalidOperation:
            fail("%s: a spread is not a number" % ref)
        if same == "identical" and any(value != 0 for value in spreads):
            fail("%s: 'identical' with a spread above zero" % ref)
        loud = [metric for metric, value in zip(METRICS, spreads) if 3 * value > Decimal("0.02")]
        expected = "%s stability: %s" % (ref, "unstable (%s)" % ", ".join(loud) if loud else "stable")
        found = exactly_one(lines, r + r" stability: (stable|unstable \(.+\))", "%s stability line" % ref)
        if found != expected:
            fail("%s: the stability line does not follow from the spread line (expected '%s')" % (ref, expected))
    print("ok stability %s" % " ".join(args[1:]))


def mode_grants(args):
    if len(need(args, 1, "grants <json>")) != 1:
        fail("usage: grants <json>")
    rows = json_of(args[0], "grants file")
    if not isinstance(rows, list) or not rows:
        fail("the grants file is not a non-empty array")
    roles = ["anon", "authenticated", "service_role"]
    objects = {}
    for row in rows:
        if not isinstance(row, dict) or not isinstance(row.get("object"), str) or not row["object"]:
            fail("a grants entry has no object")
        if row.get("kind") not in ("function", "table") or row.get("role") not in roles or row.get("privilege") not in ("granted", "refused"):
            fail("a grants entry of %s has a value outside its list" % row["object"])
        seen = objects.setdefault(row["object"], {})
        if row["role"] in seen:
            fail("two grants entries for %s and role %s" % (row["object"], row["role"]))
        seen[row["role"]] = row
    for name, seen in sorted(objects.items()):
        if sorted(seen) != roles:
            fail("%s: an entry is missing for one of anon, authenticated, service_role" % name)
        if len({row["kind"] for row in seen.values()}) != 1:
            fail("%s: two kinds" % name)
        if seen["anon"]["privilege"] != "refused" or seen["authenticated"]["privilege"] != "refused":
            fail("%s: a client role holds a privilege" % name)
        if seen["service_role"]["privilege"] != "granted":
            fail("%s: the service role is not granted" % name)
        if seen["anon"]["kind"] == "function" and any(row.get("search_path_empty") is not True for row in seen.values()):
            fail("%s: the function's search_path is not empty" % name)
    functions = [name for name, seen in objects.items() if seen["anon"]["kind"] == "function"]
    for required in ("hybrid_search_chunks", "rag_bm25_search_chunks"):
        if required not in functions:
            fail("no entries for the function %s" % required)
    if not any(name.startswith("rag_term_") for name in functions):
        fail("no entries for a rag_term_ function")
    if len(objects) < 5:
        fail("fewer than five objects listed")
    print("ok grants objects=%d functions=%d" % (len(objects), len(functions)))


# ---- generic line checks ----------------------------------------------------------------------------------------


def mode_line(mode, args):
    need(args, 2, "%s <file> <PATTERN>..." % mode)
    lines = lines_of(args[0])
    for pattern in args[1:]:
        count = len(hits(lines, pattern))
        if mode == "line" and count < 1:
            fail("no line matches: %s" % pattern)
        if mode == "one" and count != 1:
            fail("expected exactly one line, found %d: %s" % (count, pattern))
        if mode == "absent" and count != 0:
            fail("a line that must be absent is present: %s" % pattern)
    print("ok %s (%d patterns)" % (mode, len(args) - 1))


def mode_each(args):
    need(args, 3, "each <file> <PATTERN with %L> <LABEL>...")
    lines = lines_of(args[0])
    if "%L" not in args[1]:
        fail("the pattern has no %L")
    for label in map(label_of, args[2:]):
        count = len(hits(lines, args[1].replace("%L", re.escape(label))))
        if count != 1:
            fail("%s: expected exactly one line, found %d: %s" % (label, count, args[1]))
    print("ok each %s" % " ".join(args[2:]))


def mode_copied(args):
    need(args, 3, "copied <copy> <source> <PATTERN>...")
    copy, source = lines_of(args[0], "copy"), lines_of(args[1], "source")
    for pattern in args[2:]:
        if exactly_one(source, pattern, "source, " + pattern) != exactly_one(copy, pattern, "copy, " + pattern):
            fail("the copied line differs from its source: %s" % pattern)
    print("ok copied (%d patterns)" % (len(args) - 2))


def mode_skipped(args):
    if len(args) < 3 or args[1] != "--line":
        fail("usage: skipped <record> --line <PATTERN>... [--none-ran <LABEL>...] [--absent <PATTERN>...]")
    lines = lines_of(args[0], "record")
    groups = {"--line": [], "--none-ran": [], "--absent": []}
    current = None
    for arg in args[1:]:
        if arg in groups:
            current = arg
        elif arg == "":
            fail("an empty argument was given to skipped")
        else:
            groups[current].append(arg)
    if not groups["--line"]:
        fail("skipped needs at least one --line pattern")
    reasons = []
    for pattern in groups["--line"]:
        if len(hits(lines, pattern)) != 1:
            reasons.append("the skip line is not present exactly once: %s" % pattern)
    for label in groups["--none-ran"]:
        if any(line.startswith(label_of(label) + " run: ") for line in lines):
            reasons.append("%s has a run line" % label)
    for pattern in groups["--absent"]:
        if hits(lines, pattern):
            reasons.append("a line of the full branch is present: %s" % pattern)
    if reasons:
        print("no skip: " + "; ".join(reasons))
        sys.exit(1)
    print("ok skipped")


def mode_implies(args):
    usage = "implies <file> <FAMILY> <IF> (has|lacks <file> <PATTERN> | valid <file> <LABEL>)..."
    if len(args) < 6 or (len(args) - 3) % 3 != 0 or any(a == "" for a in args):
        fail("usage: " + usage)
    line = exactly_one(lines_of(args[0]), args[1], "family " + args[1])
    if not whole(args[2]).match(line):
        print("ok implies (condition does not apply)")
        return
    for index in range(3, len(args), 3):
        op, path, value = args[index:index + 3]
        other = lines_of(path)
        if op == "has":
            if not hits(other, value):
                fail("'%s' needs a line that is missing in %s: %s" % (line, os.path.basename(path), value))
        elif op == "lacks":
            if hits(other, value):
                fail("'%s' excludes a line that is present in %s: %s" % (line, os.path.basename(path), value))
        elif op == "valid":
            check_arm(other, value, False, True, False)
        else:
            fail("usage: " + usage)
    print("ok implies")


# ---- selection and calibration (plan 13) --------------------------------------------------------------------------


def find_run(files, label):
    """The one state of a label across several records, or None."""
    states = [state for state in (arm_state(lines, label) for lines in files) if state is not None]
    if len(states) > 1:
        fail("%s: run or not-run lines in more than one record" % label)
    return states[0] if states else None


def candidate_lines(lines):
    confirmed = group_of(lines, r"candidate if E1 confirmed: (none|[VL][0-9]C?)", "candidate if E1 confirmed").group(1)
    pending = group_of(lines, r"candidate if E1 pending: (none|L[0-9]C?)", "candidate if E1 pending").group(1)
    for value in (confirmed, pending):
        if value != "none" and value not in ARMS:
            fail("a candidate line names something that is not an arm label: %s" % value)
    return confirmed, pending


def mode_selection(args):
    need(args, 2, "selection <13 record> <13 json> <run record>...")
    lines = lines_of(args[0], "record")
    files = [lines] + [lines_of(path, "run record") for path in args[2:]]
    table = json_of(args[1]).get("selection") if isinstance(json_of(args[1]), dict) else None
    if not isinstance(table, list):
        fail("the number file has no array 'selection'")
    flags = {}
    for row in table:
        if not isinstance(row, dict) or row.get("label") in flags or not isinstance(row.get("kept"), bool):
            fail("a selection row has no label, a repeated label or no boolean 'kept'")
        flags[row["label"]] = row["kept"]
    if sorted(flags) != sorted(ARMS):
        fail("the selection table does not hold exactly the sixteen arm labels")
    kept = []
    for arm in ARMS:
        m = group_of(lines, re.escape(arm) + r" selection: (kept|not kept \((?:rule 1|rule 2|rule 3|invalid|not run)\))", arm + " selection line")
        if (m.group(1) == "kept") is not flags[arm]:
            fail("%s: the selection line and the number file disagree" % arm)
        state = find_run(files, arm)
        if m.group(1) == "kept":
            if state is None or state["kind"] != "run" or not state["valid"]:
                fail("%s: kept without a valid=yes run line" % arm)
            kept.append(arm)
        elif m.group(1) == "not kept (not run)" and state is not None and state["kind"] == "run":
            fail("%s: 'not run' in the selection line, but a run line exists" % arm)
        elif m.group(1) == "not kept (invalid)" and (state is None or state["kind"] != "run" or state["valid"]):
            fail("%s: 'invalid' in the selection line without a valid=no run line" % arm)
    confirmed, pending = candidate_lines(lines)
    kept_local = [arm for arm in kept if arm.startswith("L")]
    if (confirmed == "none") is not (not kept) or (confirmed != "none" and confirmed not in kept):
        fail("the 'E1 confirmed' candidate does not follow from the kept arms")
    if (pending == "none") is not (not kept_local) or (pending != "none" and pending not in kept_local):
        fail("the 'E1 pending' candidate does not follow from the kept L arms")
    print("ok selection kept=%s confirmed=%s pending=%s" % (",".join(kept) or "none", confirmed, pending))


def mode_calibration(args):
    need(args, 1, "calibration <13 record> <run record>...")
    lines = lines_of(args[0], "record")
    files = [lines] + [lines_of(path, "run record") for path in args[1:]]
    confirmed, _ = candidate_lines(lines)
    valid = []
    for arm in ARMS:
        state = find_run(files, arm)
        if state is not None and state["kind"] == "run" and state["valid"]:
            valid.append(arm)
    families = [
        r"calibration subject: .+",
        r"similarity floor fit status: .+",
        r"calibration cells: .+",
        r"calibration cell .+",
        r"calibration: not applicable .+",
    ]
    if not valid:
        exactly_one(lines, r"calibration: not run \(precondition\)", "calibration not-run line")
        for pattern in families:
            if hits(lines, pattern):
                fail("no valid arm, but the record holds a calibration reading")
        print("ok calibration not run (no valid arm)")
        return
    if hits(lines, r"calibration: not run .+"):
        fail("a valid arm exists (%s): the calibration reading is required" % valid[0])
    if confirmed != "none":
        subject, role = confirmed, "candidate"
    else:
        subject, role = ("V0" if "V0" in valid else valid[0]), "stand-in"
    if subject not in valid:
        fail("the calibration subject %s has no valid=yes run line" % subject)
    found = exactly_one(lines, r"calibration subject: .+", "calibration subject line")
    if found != "calibration subject: %s (%s)" % (subject, role):
        fail("the calibration subject line does not follow from the rule (expected '%s (%s)')" % (subject, role))
    exactly_one(lines, r"similarity floor fit status: (calibrated|uncalibrated|insufficient_data)", "similarity floor fit status")
    for pattern in (
        r"refusal switch during the run: false",
        r"shared thresholds file unchanged: yes",
        r"probe readings used: no",
        r"calibration applied: no",
        r"split_mismatch rows: [0-9]+",
    ):
        exactly_one(lines, pattern)
    cells = hits(lines, r"calibration cell .+")
    if subject.startswith("L"):
        exactly_one(lines, r"calibration: not applicable \(relative scores\)", "not-applicable line")
        if cells or hits(lines, r"calibration cells: .+"):
            fail("an L subject with rerank-score cell lines")
    else:
        if hits(lines, r"calibration: not applicable .+"):
            fail("a V subject with the not-applicable line")
        count = int(group_of(lines, r"calibration cells: ([0-9]+)", "calibration cells line").group(1))
        if count != len(cells):
            fail("'calibration cells: %d' but %d cell lines" % (count, len(cells)))
        cell_rx = whole(
            r"calibration cell \S+: fit (fitted|cap_not_met|no_separation|insufficient_data) "
            r"cell (calibrated|failed_holdout|insufficient_data|uncalibrated)"
        )
        for line in cells:
            m = cell_rx.match(line)
            if not m:
                fail("a calibration cell line is outside the tool's statuses")
            fit, cell = m.groups()
            allowed = {
                "fitted": ("calibrated", "failed_holdout", "insufficient_data"),
                "insufficient_data": ("insufficient_data",),
            }.get(fit, ("uncalibrated",))
            if cell not in allowed:
                fail("a calibration cell line pairs fit '%s' with cell '%s'" % (fit, cell))
    print("ok calibration subject=%s" % subject)


# ---- scorecard (plans 18 to 20) ----------------------------------------------------------------------------------


def register_lines(name):
    return lines_of(os.path.join(ctx()["phase"], name), name)


def last_customer_data(row):
    found = [line for line in register_lines("08.1-EGRESS-REGISTER.md") if line.startswith(row + " customer data:")]
    if not found:
        fail("the egress register has no '%s customer data:' decision line" % row)
    m = re.fullmatch(
        re.escape(row) + r" customer data: (allowed|refused|pending) \(" + DATE + r"\)(?: opt-out confirmed " + DATE + r")?",
        found[-1],
    )
    if not m:
        fail("the last '%s customer data:' line of the egress register is malformed" % row)
    return m.group(1)


def role_decisions(lines):
    """The five real-item decisions of the record; each must be the last such line of the egress register."""
    register = register_lines("08.1-EGRESS-REGISTER.md")
    decisions = {}
    for role, rows in ROLES.items():
        pattern = r"(E[0-9]+) real-item evaluation \(%s\): (allowed|refused|not decided) \(%s\)" % (re.escape(role), DATE)
        line = exactly_one(lines, pattern, "real-item evaluation (%s)" % role)
        m = whole(pattern).match(line)
        if m.group(1) not in rows:
            fail("real-item evaluation (%s) names row %s, expected %s" % (role, m.group(1), " or ".join(rows)))
        logged = [x for x in register if re.match(r"E[0-9]+ real-item evaluation \(%s\):" % re.escape(role), x)]
        if not logged or logged[-1] != line:
            fail("real-item evaluation (%s): the record's line is not the last such line of the egress register" % role)
        decisions[role] = m.group(2)
    return decisions


def scorecard_state(lines):
    choice = group_of(lines, r"owner choice: (read now|later arm first: .+|stop) \(" + DATE + r"\)", "owner choice").group(1)
    candidate = group_of(lines, r"candidate for the scorecard: (none|[VL][0-9]C?)", "candidate for the scorecard").group(1)
    decisions = role_decisions(lines)
    if choice.startswith("later arm first"):
        return "scorecard read: waits (later wave)", candidate
    if candidate == "none":
        return "scorecard read: not read (no candidate)", candidate
    if choice == "stop":
        return "scorecard read: waits (owner stop)", candidate
    if any(value != "allowed" for value in decisions.values()):
        return "scorecard read: waits (egress decision)", candidate
    return None, candidate


def gates_hash(lines):
    recorded = group_of(lines, r"gates file sha256: ([a-f0-9]{64})", "gates file sha256").group(1)
    actual = sha256_file(os.path.join(ctx()["phase"], "08.1-GATES.md"))
    if recorded != actual:
        fail("the record's 'gates file sha256:' is not the hash of the gates file")
    return actual


def ledger_lines(plan_hash):
    path = os.path.join(ctx()["root"], LEDGER)
    mine = []
    for number, line in enumerate(lines_of(path, "ledger"), 1):
        if not line.strip():
            continue
        try:
            entry = json.loads(line)
        except ValueError:
            fail("ledger line %d is not JSON" % number)
        if isinstance(entry, dict) and entry.get("plan_sha256") == plan_hash:
            mine.append(entry)
    return mine


def read_states(lines):
    return {label: arm_state(lines, label) for label in READ_LABELS}


def mode_scorecard(args):
    usage = "scorecard decision|no-read|read <18 record> [<18 json>]"
    if len(args) < 2 or args[0] not in ("decision", "no-read", "read") or any(a == "" for a in args):
        fail("usage: " + usage)
    sub, lines = args[0], lines_of(args[1], "record")
    data = json_of(args[2]) if len(args) > 2 else None
    expected, candidate = scorecard_state(lines)
    read_lines = hits(lines, r"scorecard read: .+")
    if expected is None:
        if read_lines:
            fail("'read now' with a candidate and every party allowed: a 'scorecard read:' line must not be present")
        if sub == "no-read":
            print("no skip: the owner chose 'read now', a candidate is fixed and every party is allowed: the read branch applies")
            sys.exit(1)
        if sub == "read":
            if not isinstance(data, dict) or data.get("read") is not True:
                fail("the number file does not say read: true")
            for pattern in (
                r"S-0 verdict file: sha256 matches the freeze",
                r"S-0 benchmark file: (sha256 matches|not applicable \(no fit\))",
                r"S-0 ledger: no line for this registration",
                r"S-0 reserve: untouched",
                r"S-0 egress: CAND, REF-B, REF-A",
                r"S-0: pass",
            ):
                exactly_one(lines, pattern)
            first_read = min(
                (i for i, line in enumerate(lines) if any(line.startswith(label + " run: ") for label in READ_LABELS)),
                default=None,
            )
            if first_read is not None and lines.index("S-0: pass") > first_read:
                fail("'S-0: pass' is written after a read line")
            for label in ("CAND.K1", "REF-B.K1", "REF-A.K1"):
                state = arm_state(lines, label)
                if state is not None and state["kind"] == "run" and state["valid"]:
                    gated = int(group_of(lines, re.escape(label) + r" gate_population=real gated=([0-9]+)", label + " gated line").group(1))
                    if gated < 100:
                        fail("%s: fewer than 100 gated items" % label)
        print("ok scorecard %s: read" % sub)
        return
    if sub == "read":
        fail("the read branch does not apply: the record must hold '%s'" % expected)
    if read_lines != [expected]:
        fail("expected exactly the line '%s'" % expected)
    verdicts = hits(lines, r"scorecard verdict: .+")
    failing = hits(lines, r"failing rules: .+")
    if expected.endswith("(no candidate)"):
        if verdicts != ["scorecard verdict: no_gain"] or failing != ["failing rules: no candidate"]:
            fail("no candidate: the record needs 'scorecard verdict: no_gain' and 'failing rules: no candidate', once each")
    elif verdicts or failing:
        fail("no read took place, but the record holds a verdict line")
    for label in READ_LABELS:
        if any(line.startswith(label + " run: ") for line in lines):
            fail("no read applies, but %s has a run line" % label)
    if sub == "no-read" or data is not None:
        want = "no_gain" if expected.endswith("(no candidate)") else None
        if not isinstance(data, dict) or data.get("read") is not False or data.get("verdict") != want:
            fail("the number file must say read: false and verdict: %s" % json.dumps(want))
    if sub == "no-read" and ledger_lines(gates_hash(lines)):
        fail("no read applies, but the ledger holds a line for this registration")
    print("ok scorecard %s: %s" % (sub, expected))


def mode_candidate(args):
    if len(need(args, 2, "candidate <18 record> <17 record>")) != 2:
        fail("usage: candidate <18 record> <17 record>")
    lines, source = lines_of(args[0], "record"), lines_of(args[1], "candidate record")
    confirmed, pending = candidate_lines(source)
    statuses = {row: last_customer_data(row) for row in ("E1", "E3", "E4")}
    if statuses["E3"] != "allowed" or statuses["E4"] != "allowed":
        expected = "none"
    elif statuses["E1"] == "allowed":
        expected = confirmed
    else:
        expected = pending
    found = group_of(lines, r"candidate for the scorecard: (none|[VL][0-9]C?)", "candidate for the scorecard").group(1)
    if found != expected:
        fail("the candidate does not follow from the candidate record and the egress register (expected %s)" % expected)
    prompt = exactly_one(source, r"prompt with notice: (adopted|not adopted \(.+\))", "prompt with notice (candidate record)")
    with_prompt = prompt == "prompt with notice: adopted" and expected != "none"
    exactly_one(
        lines,
        r"candidate prompt: with the approved prompt \(sha256 [a-f0-9]{64}\)" if with_prompt else r"candidate prompt: deployment default",
        "candidate prompt line",
    )
    if len(hits(lines, r"candidate prompt: .+")) != 1:
        fail("more than one 'candidate prompt:' line")
    print("ok candidate %s" % expected)


def mode_ledger(args):
    if len(args) != 2 or args[0] not in ("before", "after") or not args[1]:
        fail("usage: ledger before|after <18 record>")
    lines = lines_of(args[1], "record")
    mine = ledger_lines(gates_hash(lines))
    if args[0] == "before":
        if mine:
            fail("the ledger already holds %d line(s) for this registration" % len(mine))
        print("ok ledger before: no line for this registration")
        return
    expected = {}
    for label, state in read_states(lines).items():
        if state is not None and state["kind"] == "run":
            if state["id"] in expected:
                fail("two reads share one run id")
            expected[state["id"]] = label
    if not expected:
        fail("the record holds no read line")
    seen = set()
    for entry in mine:
        run_id = entry.get("run_id")
        if run_id not in expected or run_id in seen:
            fail("a ledger line of this registration has a run id the record does not hold, or holds twice")
        seen.add(run_id)
        if entry.get("golden_set") != "private" or entry.get("registered") is not True or entry.get("split") != "test":
            fail("a ledger line of this registration is not private, registered, test")
        name = entry.get("config_name")
        if not isinstance(name, str) or name.endswith(".benchmark") is not expected[run_id].endswith(".K2"):
            fail("a ledger line's config_name does not fit its read (%s)" % expected[run_id])
    if seen != set(expected):
        fail("a read of the record has no ledger line")
    count = int(group_of(lines, r"ledger lines appended: ([0-9]+)", "ledger lines appended").group(1))
    if count != len(mine):
        fail("'ledger lines appended: %d' but the ledger holds %d line(s) for this registration" % (count, len(mine)))
    print("ok ledger after: %d lines" % len(mine))


def mode_verdict(args):
    if len(need(args, 2, "verdict <18 record> <18 json>")) != 2:
        fail("usage: verdict <18 record> <18 json>")
    lines, data = lines_of(args[0], "record"), json_of(args[1])
    if not isinstance(data, dict) or data.get("read") is not True:
        fail("the number file does not say read: true")
    exactly_one(lines, r"S-0: pass")
    states = read_states(lines)
    for label, state in states.items():
        if state is None:
            fail("%s: no run line and no not-run line" % label)

    def ran_valid(label):
        return states[label]["kind"] == "run" and states[label]["valid"]

    rule = {}
    rule["S-1"] = group_of(lines, r"S-1: (pass|fail \(manifest_mismatch\))", "S-1").group(1)
    ship = group_of(lines, r"ship_check vs REF-B: (exit 0|exit 1|not run \((?:S-1|invalid read)\))", "ship_check vs REF-B").group(1)
    rule["S-2"] = group_of(lines, r"S-2: (pass|fail)", "S-2").group(1)
    rule["S-2s"] = group_of(lines, r"S-2s: (pass|fail|not applicable \(REF-B stable\))", "S-2s").group(1)
    rule["S-3"] = group_of(lines, r"S-3: (pass|fail \(.+\))", "S-3").group(1)
    for name in ("S-4", "S-5", "S-6"):
        rule[name] = group_of(lines, re.escape(name) + r": (pass|fail)", name).group(1)
    rule["K2"] = group_of(lines, r"K2: (pass|fail \(.+\)|not applicable \(no fit\))", "K2").group(1)
    rule["K3"] = group_of(lines, r"K3: (pass|fail)", "K3").group(1)
    verdict = group_of(lines, r"scorecard verdict: (better|no_gain)", "scorecard verdict").group(1)

    reads_valid = ran_valid("CAND.K1") and ran_valid("REF-B.K1")
    if (rule["S-2"] == "pass") is not (ship == "exit 0"):
        fail("'S-2: pass' and 'ship_check vs REF-B: exit 0' must go together")
    if ship.startswith("exit"):
        if not reads_valid:
            fail("a ship check result without two valid real-set reads")
        result = (data.get("ship_check") or {}).get("vs_ref_b") if isinstance(data.get("ship_check"), dict) else None
        code = int(ship[-1])
        if not isinstance(result, dict) or result.get("exit_code") != code or result.get("passed") is not (code == 0):
            fail("the record's ship check exit differs from the result copied to the number file")
    elif ship == "not run (S-1)" and rule["S-1"] == "pass":
        fail("'ship_check vs REF-B: not run (S-1)' although S-1 passes")
    elif ship == "not run (invalid read)" and reads_valid:
        fail("'ship_check vs REF-B: not run (invalid read)' although both real-set reads are valid")
    k2_reads = [states["CAND.K2"], states["REF-B.K2"]]
    no_file = all(s["kind"] == "notrun" and s["reason"] == "precondition" for s in k2_reads)
    if (rule["K2"] == "not applicable (no fit)") is not no_file:
        fail("'K2: not applicable (no fit)' goes with CAND.K2 and REF-B.K2 'not run (precondition)', and only with them")
    if rule["K2"] == "pass" and not (ran_valid("CAND.K2") and ran_valid("REF-B.K2")):
        fail("'K2: pass' without two valid benchmark reads")
    if rule["K3"] == "pass" and rule["S-4"] != "pass":
        fail("'K3: pass' without 'S-4: pass'")
    if any(value == "pass" for value in rule.values()) and not reads_valid:
        for name in ("S-1", "S-2", "S-3", "S-4", "K3"):
            if rule[name] == "pass":
                fail("'%s: pass' without two valid real-set reads" % name)

    def passed(name):
        return rule[name] == "pass" or (name in ("S-2s", "K2") and rule[name].startswith("not applicable"))

    failing = [name for name in RULES if not passed(name)]
    if not reads_valid:
        failing = ["R0-7"] + failing
    listed = hits(lines, r"failing rules: .+")
    if failing:
        if verdict != "no_gain":
            fail("the verdict reads 'better' although these rules do not pass: %s" % ", ".join(failing))
        if listed != ["failing rules: " + ", ".join(failing)]:
            fail("with no_gain the record needs exactly the line 'failing rules: %s'" % ", ".join(failing))
    else:
        if verdict != "better":
            fail("every rule passes, so the verdict is 'better', not 'no_gain'")
        if listed:
            fail("a 'failing rules:' line next to the verdict 'better'")
    if data.get("verdict") != verdict:
        fail("the number file's verdict differs from the record's")
    print("ok verdict %s" % verdict)


def verdict_of(lines18):
    return group_of(lines18, r"scorecard verdict: (better|no_gain)", "scorecard verdict (plan 18 record)").group(1)


def mode_version(args):
    if len(need(args, 3, "version <19 record> <18 record> <16 record>")) != 3:
        fail("usage: version <19 record> <18 record> <16 record>")
    lines, lines18 = lines_of(args[0], "record"), lines_of(args[1], "scorecard record")
    gates = group_of(lines18, r"gates file sha256: ([a-f0-9]{64})", "gates file sha256 (plan 18 record)").group(1)[:12]
    if hits(lines18, r"scorecard read: not read \(.+\)"):
        real = "unread"
    else:
        real = group_of(lines_of(args[2], "real-set record"), r"verdict file sha256: ([a-f0-9]{64})", "verdict file sha256").group(1)[:12]
    expected = "scorecard version in force: gates %s real-set %s verdict %s" % (gates, real, verdict_of(lines18))
    if exactly_one(lines, r"scorecard version in force: .+", "scorecard version line") != expected:
        fail("the version line does not equal its sources (expected '%s')" % expected)
    print("ok version")


def mode_settings(args):
    if len(args) != 3 or args[0] not in ("draft", "decided") or any(a == "" for a in args):
        fail("usage: settings draft|decided <19 record> <18 record>")
    lines, lines18 = lines_of(args[1], "record"), lines_of(args[2], "scorecard record")
    verdict = verdict_of(lines18)
    candidate = group_of(lines18, r"candidate for the scorecard: (none|[VL][0-9]C?)", "candidate for the scorecard").group(1)
    was_read = not hits(lines18, r"scorecard read: .+")
    choices = [group_of(lines, r"proposed settings: (candidate [VL][0-9]C?|general configuration \((?:reference \(b\) values|reference \(a\) values|owner to choose)\))", "proposed settings").group(1)]
    if args[0] == "decided":
        choices.append(
            group_of(lines, r"settings decided: (candidate [VL][0-9]C?|reference \(b\) values|reference \(a\) values|none) \(" + DATE + r"\)", "settings decided").group(1)
        )
        exactly_one(lines, r"owner decision recorded: " + DATE, "owner decision recorded")
    elif hits(lines, r"settings decided: .+"):
        fail("the draft already holds a 'settings decided:' line")
    proposed = choices[0]
    if verdict == "better" and was_read:
        if proposed != "candidate " + candidate:
            fail("with 'better' the proposed settings are the scorecard candidate's (%s)" % candidate)
    elif proposed.startswith("candidate"):
        fail("an arm's values are proposed without a 'better' verdict from a read")
    for choice in choices:
        if choice.startswith("candidate") and (verdict != "better" or not was_read or choice != "candidate " + candidate):
            fail("an arm's values are decided without a 'better' verdict from a read for that arm")
        if ("reference (b) values" in choice or "owner to choose" in choice) and last_customer_data("E1") != "allowed":
            fail("reference (b)'s values are offered or decided only with 'E1 customer data: allowed' in the egress register")
    print("ok settings %s" % args[0])


P_NAMES = {
    "P1": "corpus licence",
    "P2": "scorecard verdict on record",
    "P3": "owner decision recorded",
    "P4": "third parties",
    "P5": "notice",
    "P6": "checklist inputs complete",
}


def preconditions(lines):
    status = {}
    for key, name in P_NAMES.items():
        status[key] = group_of(lines, "%s %s: (met|not met) \\(.+\\)" % (key, re.escape(name)), key + " line").group(1)
    c1_pattern = r"C1 go-live precondition: (met|not met) \(" + DATE + r"\)"
    c1 = exactly_one(lines, c1_pattern, "C1 line")
    logged = [x for x in register_lines("08.1-LICENCE-REGISTER.md") if x.startswith("C1 go-live precondition:")]
    if not logged or logged[-1] != c1:
        fail("the record's C1 line is not the last C1 line of the licence register")
    if whole(c1_pattern).match(c1).group(1) != status["P1"]:
        fail("P1 does not read what the C1 line reads")
    unmet = [key for key in P_NAMES if status[key] != "met"]
    expected = "go-live preconditions: " + ("not met: " + ", ".join(unmet) if unmet else "all met")
    if exactly_one(lines, r"go-live preconditions: .+", "go-live preconditions line") != expected:
        fail("the summary line does not follow from the six lines (expected '%s')" % expected)
    return not unmet


def mode_preconditions(args):
    if len(need(args, 1, "preconditions <20 record>")) != 1:
        fail("usage: preconditions <20 record>")
    print("ok preconditions %s" % ("all met" if preconditions(lines_of(args[0], "record")) else "not met"))


def mode_golive(args):
    if len(need(args, 2, "golive <20 record> <19 record>")) != 2:
        fail("usage: golive <20 record> <19 record>")
    lines, lines19 = lines_of(args[0], "record"), lines_of(args[1], "decision record")
    all_met = preconditions(lines)
    go = group_of(lines, r"owner go: (apply and move|apply only|move only|neither) \(" + DATE + r"\)", "owner go").group(1)
    v5 = group_of(lines, r"v5\.0 live checks on the deployment: (finished|open) \(" + DATE + r"\)", "v5.0 line").group(1)
    decided = hits(lines19, r"settings decided: (candidate [VL][0-9]C?|reference \(b\) values|reference \(a\) values) \(" + DATE + r"\)")
    settings_ok = len(decided) == 1 and len(hits(lines19, r"owner decision recorded: " + DATE)) == 1 and not hits(lines19, r"settings decided: none .+")
    reasons = r"owner go: neither|owner go: %s|preconditions not met|v5\.0 live checks open|settings not decided"
    applied = group_of(lines, r"applied: (decided settings \([0-9]+ variables\)|nothing \((?:" + reasons % "move only" + r")\))", "applied line").group(1)
    address = group_of(lines, r"address: (moved to https://rag-med\.laoxiang\.app|not moved \((?:" + reasons % "apply only" + r")\))", "address line").group(1)
    allowed = all_met and v5 == "finished" and settings_ok

    def truthful(text, excluded_go):
        reason = text[text.index("(") + 1:-1]
        ok = {
            "owner go: neither": go == "neither",
            "owner go: " + excluded_go: go == excluded_go,
            "preconditions not met": not all_met,
            "v5.0 live checks open": v5 == "open",
            "settings not decided": not settings_ok,
        }[reason]
        if not ok:
            fail("the reason '%s' is not what the record shows" % reason)

    if applied.startswith("decided settings"):
        if go not in ("apply and move", "apply only") or not allowed:
            fail("settings were applied without the owner's go for it, all preconditions met, the v5.0 checks finished and settings decided")
    else:
        truthful(applied, "move only")
    if address.startswith("moved"):
        if go not in ("apply and move", "move only") or not allowed:
            fail("the address was moved without the owner's go for it, all preconditions met, the v5.0 checks finished and settings decided")
    else:
        truthful(address, "apply only")
    if applied.startswith("decided settings") or address.startswith("moved"):
        for pattern in (r"values after: [0-9]+ names sha256 [a-f0-9]{64}", r"probe after: valid", r"pre-launch deployment recorded"):
            exactly_one(lines, pattern)
    print("ok golive applied=%s moved=%s" % (applied.startswith("decided"), address.startswith("moved")))


MODES = {
    "guards": mode_guards,
    "registration": mode_registration,
    "sealed": mode_sealed,
    "spend": mode_spend,
    "run": lambda a: mode_arm_or_run("run", a),
    "arm": lambda a: mode_arm_or_run("arm", a),
    "numbers": mode_numbers,
    "manifest": mode_manifest,
    "lock": mode_lock,
    "stability": mode_stability,
    "grants": mode_grants,
    "line": lambda a: mode_line("line", a),
    "one": lambda a: mode_line("one", a),
    "absent": lambda a: mode_line("absent", a),
    "each": mode_each,
    "copied": mode_copied,
    "skipped": mode_skipped,
    "implies": mode_implies,
    "selection": mode_selection,
    "calibration": mode_calibration,
    "candidate": mode_candidate,
    "scorecard": mode_scorecard,
    "ledger": mode_ledger,
    "verdict": mode_verdict,
    "version": mode_version,
    "settings": mode_settings,
    "preconditions": mode_preconditions,
    "golive": mode_golive,
}


def main(argv):
    if not argv or argv[0] not in MODES:
        fail("unknown mode: %s" % (argv[0] if argv else "(none)"))
    MODES[argv[0]](argv[1:])


try:
    main(sys.argv[1:])
except Fail as problem:
    print("FAIL: %s" % problem)
    sys.exit(1)
except SystemExit:
    raise
except Exception as problem:  # any surprise fails closed
    print("FAIL: internal error (%s: %s)" % (type(problem).__name__, problem))
    sys.exit(1)
PYTHON
