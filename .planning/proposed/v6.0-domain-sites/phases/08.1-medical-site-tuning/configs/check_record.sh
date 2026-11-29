#!/usr/bin/env bash
# Record checks of Phase 8.1 (08.1-GATES.md). Read-only: prints "ok ..." and exits 0, or "FAIL: <check>" and exits 1.
# Works from any directory: git paths start at the repository top level; the gates file is found next to configs/.
# Needs git and python3 (standard library only). A PATTERN is a regular expression that must match a WHOLE line.
# A LABEL is matched literally.
#
#   guards                              R0-9: no private file tracked; no product path differs from the commit that
#                                       last changed the gates file or configs (committed, staged, unstaged, untracked)
#   registration <record>               R0-3: the block; the last "gates commit:" line is well formed, an ancestor of
#                                       HEAD and that same commit; the files under configs are SHA256SUMS and exactly
#                                       its entries, on disk and at that commit, hashes equal; then "guards"
#   spend <record> <LABEL>...           R0-5: well-formed cap line(s) before the one spend line; spend <= last cap
#   run|arm [--valid] [--injection] [--same] <record> <LABEL>...
#                                       one run line or one not-run line per label, never both; valid=no needs its
#                                       "<LABEL> invalid: <kind>" line; "arm" needs both reading lines of a valid run
#                                       and none otherwise; --valid refuses not-run and valid=no; --injection needs
#                                       the injection count line of a run; --same: one golden hash and count (R0-8)
#   line|one|absent <file> <PATTERN>... each pattern matches at least one | exactly one | no line
#   each <file> <PATTERN with %L> <LABEL>...   exactly one line per label
#   copied [--last] <copy> <source> <PATTERN>...   one line in the copy, equal to the source's one (or last) line
#   skipped <record> --line <PATTERN>... [--none-ran <LABEL>...] [--absent <PATTERN>...]
#                                       a skip branch holds: reason line(s) once each, no listed arm ran, no listed line
#   implies <file> <FAMILY> <IF> (has|lacks <file> <PATTERN> | valid <file> <LABEL>)...
#                                       exactly one FAMILY line; when it matches IF, every consequence must hold
#   grants <json>                       G04-2
#   stability <record> <REF>...         G07-8: the stability line follows from the spread line
#   selection <13 record> <13 json> [<run record>...]   G13-3, and the subject line of G13-4 once it is written
#   candidate <18 record> <17 record>   G17-2
#   scorecard decision|no-read|read <18 record> [<18 json>]   G17-3
#   ledger before <18 record> | ledger after <18 record> <18 json>   S-0, S-6
#   verdict <18 record> <18 json>       G18
#   version <19 record> <18 record> <16 record>   G19-3
#   preconditions <20 record>           G20-1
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
from decimal import Decimal


class Fail(Exception):
    pass


def fail(message):
    raise Fail(message)


HERE = os.environ.get("CHECK_RECORD_HERE", "")
PRODUCT = ["src", "rag-sidecar", "eval/src", "eval/config", "scripts", "tests", "config", "supabase"]
PRIVATE = "eval/golden/private"
LEDGER = "eval/decisions/test-split-ledger.jsonl"
DATE = r"20[0-9]{2}-[0-9]{2}-[0-9]{2}"
CAND = r"(none|[VL][0-9]C?)"
NOT_RUN = ["cap", "egress decision", "owner decision", "precondition", "in-memory reading"]
INVALID = ["stage not served", "no expansion", "incomplete run"]
READINGS = ["shown better", "shown worse", "no difference shown"]
ARMS = ["V0", "V1", "V2C", "V2", "V3", "V4", "V5", "V9", "L0", "L1", "L2C", "L2", "L3", "L4", "L5", "L9"]
METRICS = ["recall_at_5", "recall_at_10", "mrr", "correct_refusal_rate", "false_refusal_rate"]
ROLES = {"reranker": "E1", "query embedding": "E3", "generator": "E4", "judge model": "E4", "judge embeddings": "E[34]"}
READS = ["CAND.K1", "REF-B.K1", "REF-A.K1", "CAND.K2", "REF-B.K2", "REF-A.K2"]
RULES = ["S-1", "S-2", "S-2s", "S-3", "S-4", "S-5", "S-6", "K2", "K3"]
LABEL = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]*\Z")
RUN_TAIL = re.compile(r"id=(\S+) golden_sha256=([a-f0-9]{64}) run_config_hash=\S+ effective_config_hash=\S+ items=([0-9]+) valid=(yes|no)\Z")
INJECTION_TAIL = re.compile(r"traces checked=[0-9]+ chunks flagged=[0-9]+ chunks dropped=[0-9]+ traces with a drop=[0-9]+ refused injection_filtered=[0-9]+\Z")
MONEY = r" \$([0-9]+)\.([0-9]{2})"
_ctx = {}


def ctx():
    if not _ctx:
        if not HERE or not os.path.isdir(HERE):
            fail("the script directory is unknown")
        top = subprocess.run(["git", "-C", HERE, "rev-parse", "--show-toplevel"], capture_output=True, text=True)
        if top.returncode != 0 or not top.stdout.strip():
            fail("the script is not inside a git repository")
        root, here = os.path.realpath(top.stdout.strip()), os.path.realpath(HERE)
        rel = os.path.relpath(os.path.dirname(here), root)
        if rel == "." or rel.startswith("..") or not os.path.isfile(os.path.join(root, rel, "08.1-GATES.md")):
            fail("the gates file is not next to configs inside the repository")
        _ctx.update(root=root, here=here, gates=rel + "/08.1-GATES.md", configs=rel + "/configs")
    return _ctx


def git(*args):
    return subprocess.run(["git", "-C", ctx()["root"], *args], capture_output=True, text=True)


def lines_of(path, what="file"):
    if not path or not os.path.isfile(path):
        fail("%s missing: %s" % (what, path or "(empty path)"))
    try:
        with open(path, encoding="utf-8") as handle:
            return handle.read().split("\n")
    except UnicodeDecodeError:
        fail("%s is not UTF-8: %s" % (what, path))


def json_of(path):
    try:
        return json.loads("\n".join(lines_of(path, "number file")))
    except ValueError:
        fail("not valid JSON: %s" % path)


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


def one_line(lines, pattern, what=None):
    found = hits(lines, pattern)
    if len(found) != 1:
        fail("%s: expected exactly one line, found %d" % (what or pattern, len(found)))
    return found[0]


def field(lines, pattern, what=None):
    """Group 1 of the one line that matches."""
    return whole(pattern).match(one_line(lines, pattern, what)).group(1)


def label_of(text):
    if not text or not LABEL.match(text):
        fail("bad label: %r" % text)
    return text


def need(args, count, usage):
    if len(args) < count or "" in args:
        fail("usage: " + usage)
    return args


def sha256_file(path):
    with open(path, "rb") as handle:
        return hashlib.sha256(handle.read()).hexdigest()


# ---- R0-3, R0-9 ---------------------------------------------------------------------------------------------------


def force_commit():
    out = git("log", "-1", "--format=%H", "--", ctx()["gates"], ctx()["configs"])
    if out.returncode != 0 or not re.fullmatch(r"[0-9a-f]{40}", out.stdout.strip()):
        fail("no commit holds the gates file")
    return out.stdout.strip()


def guards():
    force = force_commit()
    tracked = git("ls-files", "-z", "--", PRIVATE)
    if tracked.returncode != 0 or tracked.stdout.strip("\0"):
        fail("a private file is tracked")
    for extra in ([], ["--cached"]):
        code = git("diff", "--quiet", *extra, force, "--", *PRODUCT).returncode
        if code != 0:
            fail("a product path differs from the gates commit %s (committed, staged or in the working tree)" % force[:12] if code == 1 else "git diff failed")
    status = git("status", "--porcelain", "--untracked-files=all", "--", *PRODUCT)
    if status.returncode != 0 or any(line.startswith("??") for line in status.stdout.splitlines()):
        fail("an untracked file lies under a product path")
    return force


def mode_guards(args):
    if args:
        fail("usage: guards")
    print("ok guards %s" % guards()[:12])


def mode_registration(args):
    if len(need(args, 1, "registration <record>")) != 1:
        fail("usage: registration <record>")
    c, lines = ctx(), lines_of(args[0], "record")
    if "registered before run" not in lines:
        fail("no 'registered before run' line")
    named = [line for line in lines if line.startswith("gates commit:")]
    m = re.fullmatch(r"gates commit: ([0-9a-f]{7,40})", named[-1]) if named else None
    if not m:
        fail("the last 'gates commit: <sha>' line is missing or malformed")
    full = git("rev-parse", "--verify", "--quiet", m.group(1) + "^{commit}").stdout.strip()
    if not re.fullmatch(r"[0-9a-f]{40}", full):
        fail("the gates commit is not a commit of this repository")
    if git("merge-base", "--is-ancestor", full, "HEAD").returncode != 0:
        fail("the gates commit is not an ancestor of HEAD")
    force = force_commit()
    if full != force:
        fail("the recorded gates commit is not the last commit that changed the gates file or configs (%s)" % force[:12])
    listed = {}
    for number, line in enumerate(lines_of(os.path.join(c["here"], "SHA256SUMS"), "SHA256SUMS"), 1):
        m = re.fullmatch(r"([a-f0-9]{64})  (\S+)", line)
        if line and (not m or m.group(2) in listed or m.group(2).startswith("/") or ".." in m.group(2).split("/")):
            fail("SHA256SUMS line %d is malformed or repeats a path" % number)
        if line:
            listed[m.group(2)] = m.group(1)
    expected = set(listed) | {"SHA256SUMS"}
    disk = set()
    for folder, subfolders, names in os.walk(c["here"]):
        if any(os.path.islink(os.path.join(folder, name)) for name in subfolders + names):
            fail("a symbolic link lies under configs")
        disk.update(os.path.relpath(os.path.join(folder, name), c["here"]) for name in names)
    tree = git("ls-tree", "-r", "-z", "--name-only", "--full-name", force, "--", c["configs"])
    committed = {os.path.relpath(path, c["configs"]) for path in tree.stdout.split("\0") if path}
    if not listed or disk != expected or committed != expected:
        fail(
            "the files under configs are not exactly SHA256SUMS and its entries (only on disk: %s; not on disk: %s; at the gates commit: %s)"
            % (", ".join(sorted(disk - expected)) or "none", ", ".join(sorted(expected - disk)) or "none", "equal" if committed == expected else "different")
        )
    for name, digest in sorted(listed.items()):
        if sha256_file(os.path.join(c["here"], name)) != digest:
            fail("a registered file differs from SHA256SUMS: %s" % name)
    for extra in ([], ["--cached"]):
        if git("diff", "--quiet", *extra, force, "--", c["gates"], c["configs"]).returncode != 0:
            fail("the gates file or configs changed since the gates commit")
    guards()
    print("ok registration %s" % full)


# ---- R0-5 -----------------------------------------------------------------------------------------------------------


def mode_spend(args):
    need(args, 2, "spend <record> <LABEL>...")
    lines = lines_of(args[0], "record")
    cap_rx, spend_rx = re.compile(MONEY + r"(?: \(" + DATE + r"\))?\Z"), re.compile(MONEY + r"\Z")
    for label in map(label_of, args[1:]):
        found = {"cap approved": [], "spend": []}
        for index, line in enumerate(lines):
            for kind, rx in (("cap approved", cap_rx), ("spend", spend_rx)):
                prefix = "%s %s:" % (label, kind)
                if line.startswith(prefix):
                    m = rx.match(line[len(prefix):])
                    if not m:
                        fail("%s: malformed line '%s $<n>.<nn>'" % (label, prefix))
                    found[kind].append((index, int(m.group(1)) * 100 + int(m.group(2))))
        caps, spends = found["cap approved"], found["spend"]
        if not caps or len(spends) != 1:
            fail("%s: needs a cap line and exactly one spend line (found %d and %d)" % (label, len(caps), len(spends)))
        if caps[-1][0] > spends[0][0]:
            fail("%s: a cap line follows the spend line" % label)
        if spends[0][1] > caps[-1][1]:
            fail("%s: spend is above the cap" % label)
    print("ok spend %s" % " ".join(args[1:]))


# ---- run and arm lines (R0-7, R0-8, uniform record lines) ---------------------------------------------------------------


def arm_state(lines, label):
    label_of(label)
    runs = [line for line in lines if line.startswith(label + " run: ")]
    nots = [line for line in lines if line.startswith(label + ": not run")]
    parsed = [RUN_TAIL.match(line[len(label + " run: "):]) for line in runs]
    if None in parsed:
        fail("%s: malformed run line" % label)
    if any(line not in [label + ": not run (%s)" % reason for reason in NOT_RUN] for line in nots):
        fail("%s: a not-run line with an unregistered reason" % label)
    if (runs and nots) or len(runs) > 1 or len(nots) > 1:
        fail("%s: a run line and a not-run line together, or one of them twice" % label)
    if parsed:
        m = parsed[0]
        return {"ran": True, "id": m.group(1), "golden": m.group(2), "items": int(m.group(3)), "valid": m.group(4) == "yes"}
    return {"ran": False, "valid": False, "reason": nots[0][len(label + ": not run ("):-1]} if nots else None


def tails(lines, prefix):
    return [line[len(prefix):] for line in lines if line.startswith(prefix)]


def check_arm(lines, label, readings=False, need_valid=False, injection=False):
    state = arm_state(lines, label)
    if state is None:
        fail("%s: no run line and no not-run line" % label)
    if need_valid and not state["valid"]:
        fail("%s: a run with valid=yes is required" % label)
    invalid = tails(lines, label + " invalid: ")
    reading = [tails(lines, "%s vs %s recall_at_10: " % (label, ref)) for ref in ("REF-A", "REF-B")]
    inj = tails(lines, label + " injection: ")
    if not state["ran"]:
        if invalid or reading[0] or reading[1] or inj:
            fail("%s: not run, but the record holds a reading, invalid-run or injection line for it" % label)
    elif state["valid"] and invalid:
        fail("%s: valid=yes together with an invalid-run line" % label)
    elif not state["valid"] and (len(invalid) != 1 or invalid[0] not in INVALID):
        fail("%s: valid=no without its line '%s invalid: <%s>'" % (label, label, "|".join(INVALID)))
    if readings and state["ran"]:
        for found in reading:
            if (state["valid"] and (len(found) != 1 or found[0] not in READINGS)) or (not state["valid"] and found):
                fail("%s: a valid run needs one reading against REF-A and one against REF-B; an invalid run has none" % label)
    if injection and state["ran"] and (len(inj) != 1 or not INJECTION_TAIL.match(inj[0])):
        fail("%s: no well-formed '%s injection: ...' count line" % (label, label))
    return state


def mode_arm(mode, args):
    flags = set()
    while args and args[0] in ("--valid", "--injection", "--same"):
        flags.add(args[0])
        args = args[1:]
    need(args, 2, "%s [--valid] [--injection] [--same] <record> <LABEL>..." % mode)
    lines = lines_of(args[0], "record")
    states = [check_arm(lines, label, mode == "arm", "--valid" in flags, "--injection" in flags) for label in args[1:]]
    if "--same" in flags and len({(s["golden"], s["items"]) for s in states if s["ran"]}) > 1:
        fail("manifest_mismatch: the run lines carry different golden hashes or item counts")
    print("ok %s %s" % (mode, " ".join(args[1:])))


# ---- generic line checks ------------------------------------------------------------------------------------------------


def mode_line(mode, args):
    need(args, 2, "%s <file> <PATTERN>..." % mode)
    lines = lines_of(args[0])
    for pattern in args[1:]:
        count = len(hits(lines, pattern))
        if (mode == "line" and count < 1) or (mode == "one" and count != 1) or (mode == "absent" and count):
            fail("%s: found %d line(s): %s" % (mode, count, pattern))
    print("ok %s (%d patterns)" % (mode, len(args) - 1))


def mode_each(args):
    need(args, 3, "each <file> <PATTERN with %L> <LABEL>...")
    lines = lines_of(args[0])
    if "%L" not in args[1]:
        fail("the pattern has no %L")
    for label in map(label_of, args[2:]):
        one_line(lines, args[1].replace("%L", re.escape(label)), "%s in %s" % (label, args[1]))
    print("ok each %s" % " ".join(args[2:]))


def mode_copied(args):
    last = bool(args) and args[0] == "--last"
    args = need(args[1:] if last else args, 3, "copied [--last] <copy> <source> <PATTERN>...")
    copy, source = lines_of(args[0], "copy"), lines_of(args[1], "source")
    for pattern in args[2:]:
        found = hits(source, pattern)
        if not found or (len(found) != 1 and not last):
            fail("the source holds %d line(s): %s" % (len(found), pattern))
        if one_line(copy, pattern, "copy, " + pattern) != found[-1]:
            fail("the copied line differs from its source: %s" % pattern)
    print("ok copied (%d patterns)" % (len(args) - 2))


def mode_skipped(args):
    usage = "skipped <record> --line <PATTERN>... [--none-ran <LABEL>...] [--absent <PATTERN>...]"
    if len(args) < 3 or args[1] != "--line" or "" in args:
        fail("usage: " + usage)
    lines, groups, current = lines_of(args[0], "record"), {"--line": [], "--none-ran": [], "--absent": []}, None
    for arg in args[1:]:
        if arg in groups:
            current = arg
        else:
            groups[current].append(arg)
    if not groups["--line"]:
        fail("usage: " + usage)
    why = ["the skip line is not present exactly once: " + p for p in groups["--line"] if len(hits(lines, p)) != 1]
    why += ["%s has a run line" % x for x in groups["--none-ran"] if any(line.startswith(label_of(x) + " run: ") for line in lines)]
    why += ["a line of the full branch is present: " + p for p in groups["--absent"] if hits(lines, p)]
    if why:
        print("no skip: " + "; ".join(why))
        sys.exit(1)
    print("ok skipped")


def mode_implies(args):
    usage = "implies <file> <FAMILY> <IF> (has|lacks <file> <PATTERN> | valid <file> <LABEL>)..."
    if len(args) < 6 or (len(args) - 3) % 3 or "" in args:
        fail("usage: " + usage)
    line = one_line(lines_of(args[0]), args[1], "family " + args[1])
    if not whole(args[2]).match(line):
        print("ok implies (condition does not apply)")
        return
    for op, path, value in zip(args[3::3], args[4::3], args[5::3]):
        other = lines_of(path)
        if op == "valid":
            check_arm(other, value, need_valid=True)
        elif op not in ("has", "lacks"):
            fail("usage: " + usage)
        elif bool(hits(other, value)) is not (op == "has"):
            fail("'%s' %s a line in %s: %s" % (line, "needs" if op == "has" else "excludes", os.path.basename(path), value))
    print("ok implies")


# ---- G04-2, G07-8 ---------------------------------------------------------------------------------------------------------


def mode_grants(args):
    if len(need(args, 1, "grants <json>")) != 1:
        fail("usage: grants <json>")
    rows, roles, objects = json_of(args[0]), ["anon", "authenticated", "service_role"], {}
    if not isinstance(rows, list) or not rows:
        fail("the grants file is not a non-empty array")
    for row in rows:
        ok = isinstance(row, dict) and isinstance(row.get("object"), str) and row["object"]
        if not ok or row.get("kind") not in ("function", "table") or row.get("role") not in roles or row.get("privilege") not in ("granted", "refused"):
            fail("a grants entry lacks an object or has a value outside its list")
        if objects.setdefault(row["object"], {}).setdefault(row["role"], row) is not row:
            fail("two grants entries for %s and role %s" % (row["object"], row["role"]))
    for name, seen in sorted(objects.items()):
        if sorted(seen) != roles or len({row["kind"] for row in seen.values()}) != 1:
            fail("%s: not exactly one entry of one kind for each of anon, authenticated, service_role" % name)
        if [seen[role]["privilege"] for role in roles] != ["refused", "refused", "granted"]:
            fail("%s: a client role holds a privilege, or the service role is not granted" % name)
        if seen["anon"]["kind"] == "function" and any(row.get("search_path_empty") is not True for row in seen.values()):
            fail("%s: the function's search_path is not empty" % name)
    functions = [name for name, seen in objects.items() if seen["anon"]["kind"] == "function"]
    if not {"hybrid_search_chunks", "rag_bm25_search_chunks"} <= set(functions) or not any(name.startswith("rag_term_") for name in functions):
        fail("entries are missing for hybrid_search_chunks, rag_bm25_search_chunks or a rag_term_ function")
    if len(objects) < 5:
        fail("fewer than five objects listed")
    print("ok grants objects=%d functions=%d" % (len(objects), len(functions)))


def mode_stability(args):
    need(args, 2, "stability <record> <REF>...")
    lines = lines_of(args[0], "record")
    for ref in map(label_of, args[1:]):
        r = re.escape(ref)
        same = field(lines, r + r" run-to-run: (identical|differs)", ref + " run-to-run line")
        spread = r + " spread: " + " ".join("%s=([0-9]+\\.[0-9]+)" % metric for metric in METRICS)
        values = [Decimal(value) for value in whole(spread).match(one_line(lines, spread, ref + " spread line")).groups()]
        if same == "identical" and any(values):
            fail("%s: 'identical' with a spread above zero" % ref)
        loud = [metric for metric, value in zip(METRICS, values) if 3 * value > Decimal("0.02")]
        expected = "%s stability: %s" % (ref, "unstable (%s)" % ", ".join(loud) if loud else "stable")
        if one_line(lines, r + r" stability: .+", ref + " stability line") != expected:
            fail("%s: the stability line does not follow from the spread line (expected '%s')" % (ref, expected))
    print("ok stability %s" % " ".join(args[1:]))


# ---- G13-3, G13-4 -----------------------------------------------------------------------------------------------------------


def candidates(lines):
    return field(lines, r"candidate if E1 confirmed: " + CAND, "candidate if E1 confirmed"), field(lines, r"candidate if E1 pending: (none|L[0-9]C?)", "candidate if E1 pending")


def mode_selection(args):
    need(args, 2, "selection <13 record> <13 json> [<run record>...]")
    lines = lines_of(args[0], "record")
    files = [lines] + [lines_of(path, "run record") for path in args[2:]]
    data = json_of(args[1])
    table = data.get("selection") if isinstance(data, dict) else None
    if not isinstance(table, list) or any(not isinstance(row, dict) or not isinstance(row.get("kept"), bool) for row in table):
        fail("the number file has no array 'selection' whose rows carry a boolean 'kept'")
    flags = {row.get("label"): row["kept"] for row in table}
    if len(flags) != len(table) or sorted(flags, key=str) != sorted(ARMS):
        fail("the selection table does not hold each of the sixteen arm labels once")
    kept = []
    for arm in ARMS:
        choice = field(lines, re.escape(arm) + r" selection: (kept|not kept \((?:rule 1|rule 2|rule 3|invalid|not run)\))", arm + " selection line")
        if (choice == "kept") is not flags[arm]:
            fail("%s: the selection line and the number file disagree" % arm)
        states = [state for state in (arm_state(found, arm) for found in files) if state is not None]
        if choice == "kept":
            if len(states) != 1 or not states[0]["valid"]:
                fail("%s: kept without exactly one run line with valid=yes" % arm)
            kept.append(arm)
    confirmed, pending = candidates(lines)
    local = [arm for arm in kept if arm.startswith("L")]
    if confirmed != "none" and confirmed not in kept or (confirmed == "none") is not (not kept):
        fail("the 'E1 confirmed' candidate does not follow from the kept arms")
    if pending != "none" and pending not in local or (pending == "none") is not (not local):
        fail("the 'E1 pending' candidate does not follow from the kept L arms")
    subject = hits(lines, r"calibration subject: .+")
    if subject and subject != ["calibration subject: %s" % ("V0 (stand-in)" if confirmed == "none" else confirmed + " (candidate)")]:
        fail("the calibration subject is not the 'E1 confirmed' candidate, or V0 when there is none")
    print("ok selection kept=%s confirmed=%s pending=%s" % (",".join(kept) or "none", confirmed, pending))


# ---- G17, G18 (plan 18) -----------------------------------------------------------------------------------------------------


def mode_candidate(args):
    if len(need(args, 2, "candidate <18 record> <17 record>")) != 2:
        fail("usage: candidate <18 record> <17 record>")
    lines, source = lines_of(args[0], "record"), lines_of(args[1], "candidate record")
    confirmed, pending = candidates(source)
    status = {row: field(lines, row + r" customer data: (allowed|refused|pending) \(" + DATE + r"\)(?: opt-out confirmed " + DATE + ")?", row + " customer data") for row in ("E1", "E3", "E4")}
    expected = "none" if status["E3"] != "allowed" or status["E4"] != "allowed" else confirmed if status["E1"] == "allowed" else pending
    if field(lines, r"candidate for the scorecard: " + CAND, "candidate for the scorecard") != expected:
        fail("the candidate does not follow from the candidate record and the customer-data lines (expected %s)" % expected)
    adopted = expected != "none" and one_line(source, r"prompt with notice: (adopted|not adopted \(.+\))", "prompt with notice") == "prompt with notice: adopted"
    if not whole(r"candidate prompt: with the approved prompt \(sha256 [a-f0-9]{64}\)" if adopted else r"candidate prompt: deployment default").match(one_line(lines, r"candidate prompt: .+", "candidate prompt")):
        fail("the 'candidate prompt:' line does not follow from the prompt rule and the candidate")
    print("ok candidate %s" % expected)


def scorecard_state(lines):
    choice = field(lines, r"owner choice: (read now|later arm first: .+|stop) \(" + DATE + r"\)", "owner choice")
    candidate = field(lines, r"candidate for the scorecard: " + CAND, "candidate for the scorecard")
    answers = [field(lines, row + r" real-item evaluation \(%s\): (allowed|refused|not decided) \(%s\)" % (role, DATE), "real-item evaluation (%s)" % role) for role, row in ROLES.items()]
    if choice.startswith("later arm first"):
        return "scorecard read: waits (later wave)"
    if candidate == "none":
        return "scorecard read: not read (no candidate)"
    if choice == "stop":
        return "scorecard read: waits (owner stop)"
    return None if answers == ["allowed"] * len(ROLES) else "scorecard read: waits (egress decision)"


def mode_scorecard(args):
    if len(args) not in (2, 3) or args[0] not in ("decision", "no-read", "read") or "" in args:
        fail("usage: scorecard decision|no-read|read <18 record> [<18 json>]")
    sub, lines = args[0], lines_of(args[1], "record")
    data = json_of(args[2]) if len(args) == 3 else None
    if sub != "decision" and not isinstance(data, dict):
        fail("usage: scorecard %s <18 record> <18 json>" % sub)
    expected, state_lines = scorecard_state(lines), hits(lines, r"scorecard read: .+")
    if expected is None:
        if state_lines:
            fail("'read now' with a candidate and every party allowed: no 'scorecard read:' line may be present")
        if sub == "no-read":
            print("no skip: the owner chose 'read now', a candidate is fixed and every party is allowed: the read branch applies")
            sys.exit(1)
        if sub == "read" and data.get("read") is not True:
            fail("the number file does not say read: true")
        print("ok scorecard %s: read" % sub)
        return
    no_candidate = expected.endswith("(no candidate)")
    verdict_lines = hits(lines, r"(scorecard verdict|failing rules): .+")
    if sub == "read" or state_lines != [expected]:
        fail("the record must hold exactly the state line '%s', and no read" % expected)
    if sorted(verdict_lines) != (["failing rules: no candidate", "scorecard verdict: no_gain"] if no_candidate else []):
        fail("without a read the record holds no verdict, except 'no_gain' with 'failing rules: no candidate' when no candidate exists")
    if any(line.startswith(label + " run: ") for line in lines for label in READS):
        fail("no read applies, but the record holds a read line")
    if data is not None and (not isinstance(data, dict) or data.get("read") is not False or data.get("verdict") != ("no_gain" if no_candidate else None)):
        fail("the number file must say read: false and the verdict of the state line")
    print("ok scorecard %s: %s" % (sub, expected))


def mode_ledger(args):
    if len(args) not in (2, 3) or args[0] not in ("before", "after") or "" in args or (args[0] == "after") is not (len(args) == 3):
        fail("usage: ledger before <18 record> | ledger after <18 record> <18 json>")
    lines = lines_of(args[1], "record")
    plan = sha256_file(os.path.join(ctx()["root"], ctx()["gates"]))
    if field(lines, r"gates file sha256: ([a-f0-9]{64})", "gates file sha256") != plan:
        fail("the record's 'gates file sha256:' is not the hash of the gates file")
    mine = []
    for number, line in enumerate(lines_of(os.path.join(ctx()["root"], LEDGER), "ledger"), 1):
        try:
            entry = json.loads(line) if line.strip() else None
        except ValueError:
            fail("ledger line %d is not JSON" % number)
        if isinstance(entry, dict) and entry.get("plan_sha256") == plan:
            mine.append(entry)
    if args[0] == "before":
        if mine:
            fail("the ledger already holds %d line(s) for this registration" % len(mine))
        print("ok ledger before: no line for this registration")
        return
    data = json_of(args[2])
    reads = data.get("reads") if isinstance(data, dict) else None
    expected = {}
    for label in READS:
        state = arm_state(lines, label)
        if state is not None and state["ran"]:
            entries = [e for e in reads if isinstance(e, dict) and e.get("label") == label] if isinstance(reads, list) else []
            if len(entries) != 1 or entries[0].get("run_id") != state["id"] or state["id"] in expected:
                fail("%s: the number file's 'reads' does not hold exactly one entry with this read's run id" % label)
            expected[state["id"]] = label
    if not expected or sorted(str(e.get("run_id")) for e in mine) != sorted(expected):
        fail("the ledger lines of this registration are not exactly one per read of the record and the number file")
    for entry in mine:
        k2 = expected[entry["run_id"]].endswith(".K2")
        if entry.get("golden_set") != "private" or entry.get("registered") is not True or entry.get("split") != "test" or str(entry.get("config_name", "")).endswith(".benchmark") is not k2:
            fail("a ledger line of this registration is not private, registered, test, or its config_name does not fit its read")
    if int(field(lines, r"ledger lines appended: ([0-9]+)", "ledger lines appended")) != len(mine):
        fail("'ledger lines appended:' differs from the %d line(s) the ledger holds for this registration" % len(mine))
    print("ok ledger after: %d lines" % len(mine))


def mode_verdict(args):
    if len(need(args, 2, "verdict <18 record> <18 json>")) != 2:
        fail("usage: verdict <18 record> <18 json>")
    lines, data = lines_of(args[0], "record"), json_of(args[1])
    if not isinstance(data, dict) or data.get("read") is not True:
        fail("the number file does not say read: true")
    one_line(lines, r"S-0: pass")
    rule = {name: field(lines, re.escape(name) + r": (pass|fail(?: \(.+\))?|not applicable \(.+\))", name) for name in RULES}
    ship = field(lines, r"ship_check vs REF-B: (exit 0|exit 1|not run \((?:S-1|invalid read)\))", "ship_check vs REF-B")
    verdict = field(lines, r"scorecard verdict: (better|no_gain)", "scorecard verdict")
    valid = all(check_arm(lines, label)["valid"] for label in ("CAND.K1", "REF-B.K1"))
    if (rule["S-2"] == "pass") is not (ship == "exit 0"):
        fail("'S-2: pass' and 'ship_check vs REF-B: exit 0' go together")
    if ship.startswith("exit"):
        result = data.get("ship_check", {}).get("vs_ref_b") if isinstance(data.get("ship_check"), dict) else None
        if not valid or not isinstance(result, dict) or result.get("exit_code") != int(ship[-1]) or result.get("passed") is not (ship == "exit 0"):
            fail("the ship check exit on the record needs two valid real-set reads and the same result in the number file")
    failing = [name for name in RULES if rule[name] != "pass" and not (name in ("S-2s", "K2") and rule[name].startswith("not applicable"))]
    failing = failing if valid else ["R0-7"] + failing
    if (verdict == "better") is not (not failing):
        fail("the verdict is not what the rule lines give (rules that do not pass: %s)" % (", ".join(failing) or "none"))
    if hits(lines, r"failing rules: .+") != (["failing rules: " + ", ".join(failing)] if failing else []):
        fail("the 'failing rules:' line must name exactly: %s" % (", ".join(failing) or "(no such line with 'better')"))
    if data.get("verdict") != verdict:
        fail("the number file's verdict differs from the record's")
    print("ok verdict %s" % verdict)


# ---- G19-3, G20-1 -----------------------------------------------------------------------------------------------------------


def mode_version(args):
    if len(need(args, 3, "version <19 record> <18 record> <16 record>")) != 3:
        fail("usage: version <19 record> <18 record> <16 record>")
    lines, scorecard = lines_of(args[0], "record"), lines_of(args[1], "scorecard record")
    real = "unread" if hits(scorecard, r"scorecard read: not read \(.+\)") else field(lines_of(args[2], "real-set record"), r"verdict file sha256: ([a-f0-9]{64})", "verdict file sha256")[:12]
    expected = "scorecard version in force: gates %s real-set %s verdict %s" % (
        field(scorecard, r"gates file sha256: ([a-f0-9]{64})", "gates file sha256 (plan 18 record)")[:12],
        real,
        field(scorecard, r"scorecard verdict: (better|no_gain)", "scorecard verdict (plan 18 record)"),
    )
    if one_line(lines, r"scorecard version in force: .+", "scorecard version line") != expected:
        fail("the version line does not equal its sources (expected '%s')" % expected)
    print("ok version")


def mode_preconditions(args):
    if len(need(args, 1, "preconditions <20 record>")) != 1:
        fail("usage: preconditions <20 record>")
    lines = lines_of(args[0], "record")
    names = ["corpus licence", "scorecard verdict on record", "owner decision recorded", "third parties", "notice", "checklist inputs complete"]
    status = {"P%d" % n: field(lines, "P%d %s: (met|not met) \\(.+\\)" % (n, name), "P%d line" % n) for n, name in enumerate(names, 1)}
    if field(lines, r"C1 go-live precondition: (met|not met) \(" + DATE + r"\)", "C1 line") != status["P1"]:
        fail("P1 does not read what the C1 line reads")
    unmet = [key for key in status if status[key] != "met"]
    expected = "go-live preconditions: " + ("not met: " + ", ".join(unmet) if unmet else "all met")
    if one_line(lines, r"go-live preconditions: .+", "go-live preconditions line") != expected:
        fail("the summary line does not follow from the six lines (expected '%s')" % expected)
    print("ok preconditions: %s" % expected[len("go-live preconditions: "):])


MODES = {
    "guards": mode_guards,
    "registration": mode_registration,
    "spend": mode_spend,
    "run": lambda a: mode_arm("run", a),
    "arm": lambda a: mode_arm("arm", a),
    "line": lambda a: mode_line("line", a),
    "one": lambda a: mode_line("one", a),
    "absent": lambda a: mode_line("absent", a),
    "each": mode_each,
    "copied": mode_copied,
    "skipped": mode_skipped,
    "implies": mode_implies,
    "grants": mode_grants,
    "stability": mode_stability,
    "selection": mode_selection,
    "candidate": mode_candidate,
    "scorecard": mode_scorecard,
    "ledger": mode_ledger,
    "verdict": mode_verdict,
    "version": mode_version,
    "preconditions": mode_preconditions,
}

try:
    if len(sys.argv) < 2 or sys.argv[1] not in MODES:
        fail("unknown mode: %s" % (sys.argv[1] if len(sys.argv) > 1 else "(none)"))
    MODES[sys.argv[1]](sys.argv[2:])
except Fail as problem:
    print("FAIL: %s" % problem)
    sys.exit(1)
except Exception as problem:  # any surprise fails closed
    print("FAIL: internal error (%s: %s)" % (type(problem).__name__, problem))
    sys.exit(1)
PYTHON
