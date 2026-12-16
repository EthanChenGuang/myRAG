#!/usr/bin/env bash
# Record checks of Phase 8.1 (08.1-GATES.md, section "Record checks"). Read-only: prints "ok ..." and exits 0, or
# "FAIL: <check>" and exits 1; a skip branch that does not hold prints "no skip: <why>" and exits 1.
# Works from any directory: git paths start at the repository top level; the gates file and the two registers are
# found next to configs/. Needs git and python3 (standard library only). A PATTERN is a regular expression that must
# match a WHOLE line. A LABEL is matched literally.
#
# A registered line is written in its form or not at all (gates amendment paragraphs 16 and 18). Every check reads a
# line of a record as written. A line that the check's pattern, label or prefix does not match as written, but matches
# in the line's normal form and without regard to case, fails the check, with its line number; an absence check counts
# it as present. The normal form (function nf, used by every read of a record line) resolves character references,
# folds Unicode compatibility forms, takes out format characters, control characters and combining marks, reads every
# dash (category Pd, the minus signs, the horizontal lines of the Box Drawing block) as a hyphen, the listed colon
# look-alikes as a colon, every blank-like character as a blank, every character of the arrow blocks as an arrow, every
# bracket of the categories Ps and Pe as a round bracket and every quote mark of the categories Pi and Pf as a plain
# quote, splits the line at a carriage return or another line break inside it, takes out markup (HTML tags and comment
# marks, markdown links, backslash escapes, emphasis and code marks) and what stands in front of the first letter or
# digit (indent, list bullet, ordered marker, bare number, task box, quote mark, heading mark, cell boundary) and
# brackets or quotes around a key, reads a table row ('|' or tabs) as its cells with the first cell boundary as the
# colon behind a key, reads '=', an arrow, dot leaders or a run of dashes between blanks behind a key as that colon,
# and reads a line of a record also from behind a label ("Correction: G04-2: fail (3)"). One registered pair of keys
# differs by case alone, TRACER and tracer: a line written exactly as "TRACER: not run (<reason>)" is read only as
# written.
#
# A keyed line is read alone (amendment paragraphs 15 and 16). The key of a line is its text up to the first colon that
# a blank follows; a line without such a colon ("structure arm recorded") is its own key. Where a check reads a line
# by a pattern ("one", "line", "each", "share", "skipped --line", the copy and the source of "copied", the family and
# the "has" lines of "implies", "calc --line", and every mode that reads a line of a record), no other line of that
# record may begin, in its normal form, with that key and a key separator (a colon, a cell boundary, '=', an arrow,
# dot leaders, a run of dashes between blanks) unless the pattern matches it as written: a record that holds "G04-2: pass" fails with
# "G04-2: fail (3)", "- g04-2: fail" or "| G04-2 | fail |" beside it. Not bound by this: the lines the rules register
# as repeating ("<LABEL> cap approved:", "<LABEL> owner start:", "gates commit:", "gates file sha256:",
# "SHA256SUMS sha256:", "deployment lock:", "slice below 51:", one line per category).
#
# The two registers and the gates file are not records: their tables and prose are not read as lines. A decisions log
# keeps every line of a row, and the last one counts; a register line that reads as a line of the log (or as one of the
# two lines of G09-3) only in its normal form fails every check that reads the register; a register's sentence that
# names such a line behind other words stays prose.
#
# What these checks cannot see: they read forms. A record that states the opposite in a sentence, under another key,
# behind other words without a colon or without a key separator,
# numbers that are invented and agree, a line written by another hand than it says, and characters made to look like
# others beyond the folded classes are outside a text check; the reader of the record is the control (gates file,
# section "Record checks", "What the record checks cannot see").
#
#   guards                              R0-9: no private file tracked; no product path differs from the commit that
#                                       last changed the gates file or configs (committed, staged, unstaged,
#                                       untracked); a git-ignored file under a product path lies in a directory named
#                                       __pycache__, .venv or .pytest_cache; that commit itself changes no product path
#   registration <record>               R0-3: the block; the last "gates commit:" line is well formed, an ancestor of
#                                       HEAD and that same commit; the files under configs are SHA256SUMS and exactly
#                                       its entries, on disk and at that commit, hashes equal; a hash line of the
#                                       record for the gates file or SHA256SUMS is true; then "guards"
#   start <record> <LABEL>... [--decisions <01 record>] [--before <PATTERN>...]
#                                       R0-11: "<LABEL> owner start: <date>" lies above the label's spend line, above
#                                       every run line of the record and above every line a pattern names; an
#                                       experiment label has its cap line above it; --decisions as for "spend".
#                                       Label FT-DATA (amendment paragraph 18): the own owner start lines of its four
#                                       commands without a step number, as "step" states them
#   step <record> <LABEL> <k>... --of <n> [--decisions <01 record>] [--before <PATTERN>...]
#                                       R0-11, one label: every "<LABEL> step" line is well formed and carries a number
#                                       from 1 to n (a step that was not reached has no line);
#                                       each listed step has one estimate line, above its one actual line, above every
#                                       line a pattern names and, for a paid step, above the label's spend line. A step is automatic
#                                       only with: certain; kind read, dry run, download or model call; class read-only
#                                       ($0.00) or no site change; the estimates of its run under $3.00 together; no
#                                       earlier automatic step of the label over the limit. An automatic step: free under a
#                                       LIVE label; a paid one has a cap line above its estimate; an actual of $3.00
#                                       or more has its report line. Any other step needs the owner start as "start"
#                                       checks it: above every run line of the record, above the lines a pattern names
#                                       and above the step's actual line. --decisions: the label's first cap
#                                       line equals the decisions record's last one, whatever the step costs.
#                                       Labels FT-DATA, FT-TRAIN and MEMORY (owner decisions D-38 and D-39, amendment
#                                       paragraphs 17 and 18): no step is automatic; a step with an actual line has its
#                                       own line "<LABEL> step <k> owner start: <date>" below its estimate, above its
#                                       actual and above the lines a pattern names, dated on or after the label's
#                                       owner start; the day of an own line is the day of a line
#                                       "<LABEL> owner start: <date>" above it (one line for each day).
#                                       Label FT-DATA (amendment paragraph 18): the four commands without a step
#                                       number have each their own line "FT-DATA command <organisation|ingest dry
#                                       run|ingest batch|consent grant> owner start: <date>", once, in this order, the
#                                       batch only with the dry run, the dry run only with the organisation, each
#                                       under the same rule of days; "training guard: training tenant (...)" has
#                                       the first three above it, "consent recorded: ..." the fourth
#                                       Label FT-DATA (amendment paragraph 21, owner decision D-45): an estimate
#                                       or actual line may end " paid from credit" or " paid in cash"; "step" and
#                                       "spend" read the payer as "spend" states it below.
#   spend <record> <LABEL>... [--decisions <01 record>]
#                                       R0-5: well-formed cap line(s) before the one spend line; spend <= last cap;
#                                       the label's "step <k> actual" lines add up to at most the spend, and each
#                                       such step of FT-DATA, FT-TRAIN or MEMORY has its own owner start line (D-38,
#                                       D-39); the step and command lines of the label as "step" states them;
#                                       --decisions: the label's first cap line equals the decisions record's last
#                                       cap line of that label
#                                       Label FT-DATA (amendment paragraph 21, D-45): the one line "FT-DATA credit
#                                       allowance approved: $100.00 until 2026-12-03 (2026-11-30)" lets a step be
#                                       paid from credit. A line without an ending is cash. The actual lines paid in
#                                       cash add up to at most the spend line, which is at most the cap; those paid
#                                       from credit to at most the one line "FT-DATA credit spend: $<n>.<nn>", which
#                                       is at most the allowance and lies below its line. With the allowance on
#                                       record both lines of a paid step name the payer, and the two agree. A credit
#                                       step is a model call to anthropic alone, estimated below the allowance line
#                                       and started by the owner before 2026-12-03; credit estimates add up to at
#                                       most the allowance. The allowance line is registered whole in
#                                       the gates and is written in the record from the owner's dated word (R0-5).
#   run|arm [--valid] [--injection] [--same] [--probed] [--same-as <record> <LABEL>] <record> <LABEL>...
#                                       one run line or one not-run line per label, never both; valid=no needs its
#                                       "<LABEL> invalid: <kind>" line; "arm" needs both reading lines of a valid run;
#                                       no reading line otherwise; --valid refuses not-run and valid=no; --injection
#                                       needs the injection count line of a run; --same: one golden hash and count;
#                                       --same-as: every run line carries the golden hash and the item count of that
#                                       label's run line in the other record (R0-8 across records); --probed: the last
#                                       "<STATE> probe:" line above each run line is the one of the label's deployment
#                                       state, the label up to its first point (R0-6)
#   egress <record> <ROW>... [--arms <LABEL>...] [--no-customer-data <ROW>...]
#                                       R0-4: for each row the record's "<ROW> evaluation use:" line is the last one
#                                       of the egress register's decisions log (none when the log has none); every
#                                       row reads "allowed", or, with --arms, no listed label has a run line;
#                                       --no-customer-data (G08-3): the register's last "<ROW> customer data:" line
#                                       of each such listed row reads "refused", and the record carries its copy
#   runs <record> <json> <LABEL>...     the number file's "runs" holds exactly the listed labels that ran, each equal
#                                       to its run line; the entry of one of the sixteen arms with valid=yes carries
#                                       the seven figures of G13-3
#   calc (--line|--first|--last <NAMES> <file> <PATTERN> | --count|--distinct <NAME> <file> <PATTERN> | --json <NAME> <json> <PATH>)...
#        --assert <EXPR>...             numbers and dates taken from record lines and number files, and what must hold
#                                       between them: comparisons, sums, products, shares, "and", "or", "not";
#                                       --distinct counts the different texts of the pattern's first group; an
#                                       expression may call abs(x), wilson_low(part, total), wilson_high(part, total)
#                                       (the 95% Wilson score interval, z = 1.959964)
#   licence <record> [<ROW>...] [--training <ROW>...]
#                                       G01-1: the licence register's decisions log is well formed; no row the register
#                                       marks "not used:" reads "use: yes" there or in the record; every "<ROW>: use:"
#                                       line of the record is the register's last one; each listed row reads yes; each
#                                       --training row carries the ending " condition names training". A row whose
#                                       last line has that ending carries, in its cell "Decision and status", the
#                                       words "training use: owner decision (<the date of that line>)", at the start
#                                       of the cell or of one of its clauses. A row is closed when the register marks
#                                       it "not used:" on disk or at the gates commit. Row B1 never names training
#   finetune <15 record> <ROW>...       G15-1: the outcome of the fine-tune arm follows from the headroom line (or
#                                       from "MEMORY: not run (owner decision)" where the record holds none), from
#                                       the training decision of the listed licence rows, from the host line
#                                       "fine-tune host: <cloud GPU per run|none> (<date>)" (precondition 3), from
#                                       the train-role check (G15-3) and from the line of the mining audit (G15-6).
#                                       Amendment paragraph 20: "headroom overturned" exactly next to the copied line
#                                       "headroom confirmation: overturned (re-measured)", in a record that started on
#                                       "headroom: shown" and holds no bundle reading; "subset too small" exactly when
#                                       the projected pairs of "training subset: ..." or the kept pairs of
#                                       "kept pairs: ..." are below the registered minimum of 1280; the subset line in
#                                       its form, with the registered seed; a training tenant needs the subset line
#                                       Amendment paragraph 21 (D-45, D-42): at most one line "training subset
#                                       limit: $<n>.<nn> (60 percent of cap $<n>.<nn>[ + credit $<n>.<nn>]; <date>)",
#                                       next to the subset line; the cap is the last FT-DATA cap line above it; the
#                                       credit is counted exactly when the line is dated before 2026-12-03 and the
#                                       allowance line stands above it; the amount is 60 percent, rounded down; the
#                                       local estimate of the subset line is at most it; a record with the
#                                       allowance line and a subset line has the limit line; the limit line is not
#                                       dated after the first "FT-DATA owner start:" line
#   uploads <operations log>...         R0-11, owner decision D-46 (amendment paragraph 21): every table row that
#                                       names the eval-artifacts bucket, the prefix medical/phase-08.1 or a storage
#                                       object path, with a method other than GET or HEAD (a header row apart), reads "| <UTC time> | POST | <object path> | <sha256> | <HTTP status> |",
#                                       its path under eval-artifacts/medical/phase-08.1/; no object has two rows
#                                       with a 2xx status, in one log or across the logs given. Amendment paragraph
#                                       34: the method may also read "PUT (signed, x-upsert false)", the upload
#                                       through a signed upload URL, when the same log holds above the row the line
#                                       "signed upload probe: second write to an existing name refused (409)"
#   provisional <record> --decisions <01 record>
#                                       amendment paragraph 20: at most one line "results:", and it reads
#                                       "results: provisional (no reviewer)"; the record holds it while the decisions
#                                       record's last "M2:" line reads pending
#   refb <02 record> [--decisions <01 record>]
#                                       G02-4: the twelve lines of reference (b), and "confirmed by the owner desk: yes"
#                                       only when none is pending and the registered files hold every value given;
#                                       --decisions: each line carries what the last "N10:" line of that record gives
#   items <json> <KEY> <MIN> [<FIELD>[=<number>]...]   the value at KEY ("." is the top level) is an array of at
#                                       least MIN (1 or more) objects, each with every FIELD as a number (equal to
#                                       the number given)
#   inventory <02 record> [--log <operations log>...]
#                                       G02-2, R0-10: each "deployment value RAG_<NAME>: <value>" line in its form and
#                                       each name once; a name of the secret class (it ends _SECRET, _KEY, _TOKEN,
#                                       _PASSWORD or _URL, or holds SECRET, PASSWORD or CREDENTIAL) reads "set" or
#                                       "not set" and no other name does, in any case; a name that ends _PROMPT reads
#                                       "unset", "empty" or "sha256:<64 hex>"; any other name reads "unset", "empty",
#                                       "withheld", "sha256:<64 hex> (<line break|blank|length <n>|reads as a form>)"
#                                       with n above 64, or its value, which holds no blank and at most 64 characters
#                                       and is none of the registered words in another case. A name of the secret
#                                       class stands nowhere else in the record, whatever its prefix, its case or its
#                                       spelling ('-' for '_'; behind the word RAG also blanks). --log: no line of an
#                                       operations log names a variable of the secret class or reads as a
#                                       "deployment value" line. A failure names a line number and, for a RAG_ name
#                                       written with '_', the variable; never a line or a value
#   line|one|absent <file> <PATTERN>... each pattern matches at least one | exactly one | no line. "absent", the
#                                       --absent patterns of "skipped" and "lacks" of "implies" also count a line that
#                                       matches only in its normal form; "line" and "one" fail on such a line
#   each <file> <PATTERN with %L> <LABEL>...   exactly one line per label
#   copied [--last] <copy> <source> <PATTERN>...   one line in the copy, equal to the source's one (or last) line;
#                                       each stands alone for its key (the source's unless --last is given)
#                                       Every read of exactly one line ("one", "copied", ...): two lines of the key
#                                       "baseline ref-a sha256" or "baseline ref-b sha256" count as the lower one
#                                       when the one line "baselines rebuilt: REBASE (amendment paragraph 64)" stands
#                                       between them; any other repeat of those keys fails (amendment paragraph 64)
#   order <file> <PATTERN> <PATTERN>... each pattern matches a line, and every line of a pattern lies above every
#                                       line of the next pattern
#   committed-before [--last] <file> <later file>   the later file exists nowhere (working tree, history of HEAD),
#                                       or each file was first added by a commit and the first file's lies before the
#                                       other's; --last: the LAST commit that changed the first file lies before the
#                                       commit that first added the later file (an amendment before the records)
#   share <file> <PATTERN> <MIN>        exactly one line matches; its two groups are whole numbers "part" and "total",
#                                       part <= total, total >= 1 and part / total >= MIN (a decimal from 0 to 1)
#   skipped <record> --line <PATTERN>... [--none-ran <LABEL>...] [--absent <PATTERN>...]
#                                       a skip branch holds: reason line(s) once each, no listed arm ran, no listed line
#   implies <file> <FAMILY> <IF> (has|lacks <file> <PATTERN> | valid <file> <LABEL>)...
#                                       exactly one FAMILY line; when it matches IF, every consequence must hold
#   grants <json>                       G04-2
#   stability <record> <REF>...         G07-8: the lines exist, the spread values have six places, and the stability
#                                       line follows from the spread line
#   composition <13 record> <13 json> <run record>... --numbers <json>...   G13-1
#   selection <13 record> <13 json> <run record>... --numbers <json>...     G13-1 and G13-3 (the tracer record is one
#                                       of the run records; the number files are those of the arm plans)
#   calibration <13 record>             G13-4
#   candidate <18 record> <17 record> <14 record>   G17-2, against the egress register
#   scorecard decision|no-read|read <18 record> [<18 json>]   G17-3, S-0 roles against the egress register
#   ledger before <18 record> | ledger after <18 record> <18 json>   S-0, S-6
#   verdict <18 record> <18 json> <07 record>   G18: the verdict follows from the rule lines, and the lines of S-3,
#                                       S-4, S-5, S-6, K2 and K3 follow from the figures of the number file's "reads"
#                                       entries, the record's "latency limit registered:" line and the ledger
#   settings <19 record> <18 record>    G19-1 (the copied customer-data lines), G19-2, G19-4
#   version <19 record> <18 record> <16 record>   G19-3
#   preconditions <20 record>           G20-1, P1 against the licence register, P6 against the seven SITE lines;
#                                       "closed by <rule>" only for a requirement the rule's subject covers
#   oneway <20 record> <19 record> <address>   G20-4
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
command -v python3 >/dev/null 2>&1 || { echo "FAIL: python3 not found"; exit 1; }
command -v git >/dev/null 2>&1 || { echo "FAIL: git not found"; exit 1; }
CHECK_RECORD_HERE="$here" exec python3 -I - "$@" <<'PYTHON'
import ast
import datetime
import hashlib
import html
import json
import os
import re
import subprocess
import sys
import unicodedata
from decimal import ROUND_DOWN, Decimal


class Fail(Exception):
    pass


def fail(message):
    raise Fail(message)


HERE = os.environ.get("CHECK_RECORD_HERE", "")
PRODUCT = ["src", "rag-sidecar", "eval/src", "eval/config", "scripts", "tests", "config", "supabase"]
PRIVATE = "eval/golden/private"
LEDGER = "eval/decisions/test-split-ledger.jsonl"
EGRESS, LICENCE = "08.1-EGRESS-REGISTER.md", "08.1-LICENCE-REGISTER.md"
EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904"
DATE = r"20[0-9]{2}-[0-9]{2}-[0-9]{2}"
CAND = r"(none|[VL][0-9]C?)"
NOT_RUN = ["cap", "egress decision", "owner decision", "precondition", "in-memory reading"]
INVALID = ["stage not served", "no expansion", "incomplete run"]
READINGS = ["shown better", "shown worse", "no difference shown"]
ARMS = ["V0", "V1", "V2C", "V2", "V3", "V4", "V5", "V9", "L0", "L1", "L2C", "L2", "L3", "L4", "L5", "L9"]
COMPONENTS = {"0": 0, "2C": 0, "1": 1, "2": 1, "3": 1, "4": 1, "5": 1}  # F9: the number of stacked components
ARM_NUMBERS = ["recall_at_10", "correct_refusal_rate", "false_refusal_rate", "mean_diff_recall_at_10", "worst_slice_diff", "p50_ms", "p95_ms"]
IGNORED_OK = ["__pycache__", ".venv", ".pytest_cache"]  # directories a git-ignored file may lie in under a product path (R0-9)
FT_REASONS = ["headroom not measured", "no headroom", "no licensed training corpus", "owner decision", "egress decision", "cap", "training guard", "mining audit", "headroom overturned", "subset too small"]
# Amendment paragraph 20 (owner decisions D-41 and D-42 of 08.1-CONTEXT.md). The fine-tune arm may start on the
# provisional headroom reading of plan 08.1-08; the formal reading of plan 08.1-21 confirms or overturns it. The
# training tenant holds a seeded draw of whole TRAIN document groups, sized before anything is ingested.
FT_OVERTURN = "headroom confirmation: overturned (re-measured)"  # the copy of the in-memory record's line (G08-2, G15-1)
FT_SUBSET_SEED = 20261130  # the registered seed of the draw (G15-3)
FT_MIN_PAIRS = 1280  # the registered minimum of pairs: five batches of the recipe's 256 (G15-3)
FT_SUBSET = re.compile(r" seed=([0-9]+) groups=([0-9]+) of ([0-9]+) documents=([0-9]+) chunks=([0-9]+) local estimate=\$([0-9]+\.[0-9]{2}) projected pairs=([0-9]+) minimum pairs=([0-9]+)\Z")
FT_KEPT = re.compile(r" ([0-9]+) of ([0-9]+)\Z")  # 'kept pairs: <kept> of <generated>'
FT_TENANT = "training guard: training tenant"  # G15-3, the preferred route: the tenant holds the subset
PROVISIONAL = "results: provisional (no reviewer)"  # owner decision of 2026-11-30 on M2 and X2 (amendment paragraph 20)
FT_MEMORY = "MEMORY: not run (owner decision)"  # the in-memory record without a headroom line (G08, G15-1)
FT_GUARD = "train-role check:"  # G15-3
FT_AUDIT = "mining audit: above its limit (exit 6)"  # G15-6
TRAINING = " condition names training"
OWNER_TRAINING = re.compile(r"(?:\A|[;.] )training use: owner decision \((" + DATE + r")\)")  # the words of the row's cell, at the start of the cell or of a clause (G01-1)
NEVER_TRAINING = ["B1"]  # G06-1, D-27: the benchmark row is never trained on
FT_HOST = re.compile(r" (cloud GPU per run|none) \(" + DATE + r"\)\Z")  # 'fine-tune host:' (G15-1, precondition 3)
FT_EARLY = ["headroom not measured", "no headroom", "no licensed training corpus"]  # preconditions (1) and (2): before the host question
FT_EGRESS = ["E7", "E6"]  # precondition (4) of G15-1
REFB_ENV = [
    "RAG_PIPELINE", "RAG_LEXICAL_SEARCH", "RAG_RERANKER", "RAG_SUPPORTED_LANGUAGES", "RAG_PRIMARY_LANGUAGE", "RAG_CONTEXT_TAGGING",
    "RAG_INJECTION_CHECK", "RAG_RERANK_TIER_CHAT", "RAG_RERANK_VOYAGE_MODEL_BY_LANG", "RAG_INGEST_PIPELINE",
]
REFB_OTHER = {"generator model family": r"\S+", "system prompt set": "(?:yes|no)"}
REFB_DEFAULT = {"RAG_RERANK_TIER_CHAT": "quality", "RAG_RERANK_VOYAGE_MODEL_BY_LANG": "unset"}  # a key the file leaves at its default
SITE_IDS = ["SITE-0%d" % n for n in range(1, 8)]
# G20-1 with G02-2: the requirement a rule's subject covers. G04-1 (migrations) and G04-2 (grants) are the database of
# SITE-02; G04-3 (ingest completeness) is the ingest of SITE-07; G06-4 (a corpus addition) is recorded again for
# SITE-04, SITE-05 and SITE-07. No rule of the phase covers a gap of SITE-01, SITE-03 or SITE-06.
SITE_RULES = {"G04-1": ["SITE-02"], "G04-2": ["SITE-02"], "G04-3": ["SITE-07"], "G06-4": ["SITE-04", "SITE-05", "SITE-07"]}
PROBE = re.compile(r"([A-Za-z0-9][A-Za-z0-9_-]*) probe: effective_config_hash=\S+ stages=\S+\Z")
METRICS = ["recall_at_5", "recall_at_10", "mrr", "correct_refusal_rate", "false_refusal_rate"]
ROLES = {"reranker": "E1", "query embedding": "E3", "generator": "E4", "judge model": "E4", "judge embeddings": "E[34]"}
READS = ["CAND.K1", "REF-B.K1", "REF-A.K1", "CAND.K2", "REF-B.K2", "REF-A.K2"]
RULES = ["S-1", "S-2", "S-2s", "S-3", "S-4", "S-5", "S-6", "K2", "K3"]
P_NAMES = ["corpus licence", "scorecard verdict on record", "owner decision recorded", "third parties", "notice", "checklist inputs complete"]
BAND, SPREAD_FACTOR, BUDGET_P50, BUDGET_P95 = Decimal("0.02"), 3, 1000, 2000
FALSE_ANSWER_MAX = Decimal("0.05")  # S-4
WILSON_Z = Decimal("1.959964")  # the 95% Wilson score interval (G16-1)
K1_ANSWERS = ["faithfulness", "answer_relevance"]  # S-3: the means of the run's judge.json, field 'overall'
K2_HIGHER, K2_LOWER = ["recall_at_5", "recall_at_10", "mrr"], "false_refusal_rate"  # K2
NO_ANSWER_REGRESSION = "slice_regression_category_no_answer"  # the ship check's reason code of the slice category:no_answer (K3)
# Keys the rules register as repeating: a cap may be approved again (R0-5), a label has one owner start line per day
# (R0-11), a record gets a new gates commit and hash line after an amendment (R0-3), an operations log holds the lock
# taken and released (R0-6).
KEY_REPEATS = re.compile(r"(?:[A-Za-z0-9][A-Za-z0-9._-]* (?:cap approved|owner start)|gates commit|gates file sha256|SHA256SUMS sha256|deployment lock|slice below 51)\Z")
# Keys whose last line counts after a rebuild of the baselines (amendment paragraph 64): a record may hold two lines of
# such a key only with the one marker line between them; the line below the marker is the one every check reads.
LAST_COUNTS = re.compile(r"baseline ref-[ab] sha256\Z")
REBUILT = "baselines rebuilt: REBASE (amendment paragraph 64)"
_logs = []  # the line lists of the two registers: a decisions log keeps every line of a row (G01-1, G01-2)
# The normal form of a line (amendment paragraph 16). Registered keys that differ by case alone: the experiment label
# of the tracer, whose not-run line is 'TRACER: not run (<reason>)', and the key of its result line 'tracer: pass'.
TWINS = {"TRACER": "tracer"}
TWIN_LINES = frozenset("%s: not run (%s)" % (label, reason) for label in TWINS for reason in NOT_RUN)
BREAKS = "\r\x0b\x0c\x1c\x1d\x1e\x85"  # characters that end a line inside a line (beside the categories Zl and Zp)
BLANKS = "\x1f\u2800\u3164\u115f\u1160"  # characters that show as a blank (beside the category Zs)
TAB = "\ue000"  # what a tab reads as: a blank, and a cell boundary of a row written with tabs
# The classes of look-alike characters (amendment paragraphs 16 and 18). A class is a Unicode category or block where one
# exists; the gates file states each class (section "Record checks", step (1) of the normal form).
DASHES = "\u2212\u02d7\u2796\u2043\u23af"  # the minus signs, the hyphen bullet and the line extension, beside every character of the category Pd and every horizontal line of the Box Drawing block
COLONS = "\u2236\ua789\u02d0\u02f8\u0589\u05c3\u0703\u0704\u16ec\u1803\u1809\u205a\u2982\ua4fd\ua6f4"
BARS = "\u2502\u2503\u2551\u00a6\u2223\u01c0\u23d0"
EQUALS = "\u2550\ua78a"
# Arrows: the blocks Arrows, Supplemental Arrows-A, Supplemental Arrows-B, Miscellaneous Symbols and Arrows and
# Supplemental Arrows-C, and the arrows of the Dingbats block.
ARROW_BLOCKS = ((0x2190, 0x21FF), (0x27F0, 0x27FF), (0x2900, 0x297F), (0x2B00, 0x2BFF), (0x1F800, 0x1F8FF), (0x2794, 0x2794), (0x2798, 0x27AF), (0x27B1, 0x27BE))
BOX_BLOCK = (0x2500, 0x257F)  # Box Drawing: a horizontal line reads as a dash, a vertical one as a cell boundary
SINGLE_QUOTES = "\u2018\u2019\u201a\u201b"  # read as the plain single quote; every other quote mark reads as the plain double quote
BOX = re.compile(r"[^\w\[]*\[(?:[ xX]?|![A-Za-z]+)\][+-]?\s*")  # a task box or a callout tag, behind any marks
ORDERED = re.compile(r"(?:[0-9]{1,3}|[A-Za-z]|[ivxIVX]{1,4})[.)](?:\s+|\Z)")  # the marker of an ordered list
NUMBER = re.compile(r"#?[0-9]{1,3}:?\s+(?=[^\W\d_])")  # a bare number in front of a line (not of a cell: a cell may be a number)
# A key in brackets or quotes, in front of a key separator or alone in a cell: "key": value. Step 1 has folded every
# bracket of the categories Ps and Pe and every quote mark of the categories Pi and Pf to the plain ones.
WRAP = re.compile(r"""((?:[^\w(\[{"']|_)*)[(\[{"']([^:]*?)[)\]}"'](?=\s*(?::|=|[-=]+>|\.{2,}|-+(?:\s|\Z)|\Z))""")
MARKS = re.compile(r"(?:[^\w]|_)+")  # characters in front of the first letter or digit: indent, bullet, quote, heading, cell boundary, emphasis
# What stands for the colon behind a key: '=', an arrow (a run of '-' or '=' with '>' behind it or '<' in front; step 1
# has folded the arrow characters to '->'), dot leaders, a run of dashes between blanks.
ALT = re.compile(r"\s*(?:<[-=]+>?|[-=]+>|=+|\.{2,})\s*|(?:\s+-+)+(?:\s+|\Z)")
# A pair of angle brackets is an HTML tag and is taken out (step 2); the line is also read with the pair as brackets.
ANGLE = re.compile(r"<(?!!--|https?://|[-=])([^<>]*)>")
COMMENT = re.compile(r"<!--.*?-->")  # a line with an HTML comment is read with the comment's words and without them
VALUE_WRAP = re.compile(r"""(.*?: )[(\[{"'](.+)[)\]}"']\Z""")  # a value wrapped whole in brackets or quotes
END = re.compile("[\\s.;,!?\"']+\\Z")  # sentence punctuation and quotes at the end of a reading
NOT_FORM = "is not written in that form (indent, case, spacing, markup or look-alike characters)"
# The forms of the register lines a check reads (the last line of a row counts): how a line begins in its normal form,
# and how it begins as written (G01-1, G01-2, G09-3, G20-1).
REGISTER_FORMS = [
    (re.compile(r"[a-z]+[0-9]+ (?:evaluation use|customer data|go-live precondition):"), re.compile(r"[A-Z][0-9]+ (?:evaluation use|customer data|go-live precondition): ")),
    (re.compile(r"[a-z]+[0-9]+ real-item evaluation ?\("), re.compile(r"[A-Z][0-9]+ real-item evaluation \(")),
    (re.compile(r"[a-z]+[0-9]+:use:"), re.compile(r"[A-Z][0-9]+: use: ")),
    (re.compile(r"l0 (?:price of no egress|against ref-b):"), re.compile(r"L0 (?:price of no egress|against REF-B): ")),
]
SECRET_ENDS, SECRET_HOLDS = ("_SECRET", "_KEY", "_TOKEN", "_PASSWORD", "_URL"), ("SECRET", "PASSWORD", "CREDENTIAL")  # G02-2, R0-10
VALUE_MAX = 64  # a longer value of a deployment variable is written as its hash (G02-2)
VALUE_HASH = re.compile(r"sha256:[a-f0-9]{64}\Z")
# Amendment paragraph 18: the hash of a name that is neither of the secret class nor a prompt carries its ground.
VALUE_GROUND = re.compile(r"sha256:[a-f0-9]{64} \((?:line break|blank|length ([1-9][0-9]*)|reads as a form)\)\Z")
VALUE_WORDS = ("set", "not set", "unset", "empty", "withheld")  # the registered words of a 'deployment value' line
VALUE_LINE = re.compile(r"deployment value\b", re.I)
SECRET_LINE = re.compile(r"deployment value (RAG_[A-Z0-9_]+): (?:set|not set)\Z")
NAME_RUN = re.compile(r"[A-Za-z0-9]+(?:[_-]+[A-Za-z0-9]+)+")  # words joined by '_', or by '-' when in capitals
RAG_RUN = re.compile(r"(?<![A-Za-z0-9])rag(?:[\s_-]+[A-Za-z0-9]+){1,6}", re.I)  # behind the word RAG also by '-' or blanks
_nf = {}
LABEL = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]*\Z")
LIVE_LABEL = re.compile(r"LIVE-[0-9]{2}\Z")
RUN_LINE = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]* run: ")
RUN_TAIL = re.compile(r"id=(\S+) golden_sha256=([a-f0-9]{64}) run_config_hash=\S+ effective_config_hash=\S+ items=([0-9]+) valid=(yes|no)\Z")
INJECTION_TAIL = re.compile(r"traces checked=[0-9]+ chunks flagged=[0-9]+ chunks dropped=[0-9]+ traces with a drop=[0-9]+ refused injection_filtered=[0-9]+\Z")
MONEY = r"\$(0|[1-9][0-9]*)\.([0-9]{2})"  # no leading zero, two places (R0-5)
CAP_TAIL = re.compile(" " + MONEY + r" \((" + DATE + r")\)\Z")
SPEND_TAIL = re.compile(" " + MONEY + r"\Z")
AUTO_KINDS = ["read", "dry run", "download", "model call"]
SITE_KINDS = ["deploy", "env change", "migration", "database write", "bucket write"]
STEP_KINDS = AUTO_KINDS + ["runner", "training"] + SITE_KINDS
STEP_LIMIT = 300  # cents: an automatic step, and the steps of one run together, stay under it (R0-11)
STEP_HEAD = re.compile(r"([1-9][0-9]*) (estimate|actual|over the limit|owner start):(.*)\Z")
STEP_START = re.compile(" (" + DATE + r")\Z")
# Owner decisions D-38 (amendment paragraph 17) and D-39 (amendment paragraph 18): the fine-tune arm, plan 08.1-15, and
# the in-memory checks, plan 08.1-08, run no step automatically. Each step of these labels is started by the owner, one
# at a time, and has its own line '<LABEL> step <k> owner start: <date>'.
OWNER_STEP_LABELS = ["FT-DATA", "FT-TRAIN", "MEMORY"]
OWNER_STEP_RULE = "the owner starts each step of this label, a free read included (R0-11; owner decisions D-38 and D-39)"
# Amendment paragraph 18: the four commands of plan 08.1-15 that have no step number (they write to the medical database
# or project its cost) are steps of label FT-DATA too. Each has its own line '<LABEL> command <name> owner start: <date>',
# in this order. A line that reports commands stands below the own lines of those commands (prefix of the line: names).
OWNER_COMMANDS = {"FT-DATA": ["organisation", "ingest dry run", "ingest batch", "consent grant"]}
COMMAND_NEEDS = {"ingest dry run": "organisation", "ingest batch": "ingest dry run"}  # a command made only after another
COMMAND_REPORTS = {"FT-DATA": [("training guard: training tenant (", ["organisation", "ingest dry run", "ingest batch"]), ("consent recorded:", ["consent grant"])]}
COMMAND_HEAD = re.compile(r"([a-z]+(?: [a-z]+)*) owner start: (" + DATE + r")\Z")
STEP_EST = re.compile(" " + MONEY + r" \(([a-z]+(?: [a-z]+)*); ([a-z0-9][a-z0-9+._-]*); items=([0-9]+); (certain|uncertain); (read-only|no site change|site change); run=([a-z0-9][a-z0-9._-]*)\)\Z")
STEP_OVER = re.compile(r" reported to the owner \(" + DATE + r"\)\Z")
# Amendment paragraph 21 (owner decision D-45 of 08.1-CONTEXT.md, given on 2026-11-30): beside its cash cap, label
# FT-DATA has a credit allowance. A step paid from the provider's promotional credit (egress row E6) counts against the
# allowance, a step paid in cash against the cap. Credit pays only a model call to that provider, in a step the owner
# started before the day the allowance ends; it never becomes cash, in a step or in a sum.
CREDIT_LABEL = "FT-DATA"
CREDIT_KEY = "FT-DATA credit allowance approved:"
CREDIT_LINE = "FT-DATA credit allowance approved: $100.00 until 2026-12-03 (2026-11-30)"
CREDIT_CENTS, CREDIT_UNTIL = 10000, datetime.date(2026, 12, 3)
CREDIT_KIND, CREDIT_PARTY = "model call", "anthropic"
PAYER = re.compile(r"(.*) paid (from credit|in cash)\Z")
FT_SHARE = Decimal("0.60")  # the share of the sizing amount the local estimate of the draw may reach (G15-3, D-42)
FT_LIMIT = re.compile(r" \$([0-9]+\.[0-9]{2}) \(60 percent of cap \$([0-9]+\.[0-9]{2})(?: \+ credit \$([0-9]+\.[0-9]{2}))?; (" + DATE + r")\)\Z")
# Amendment paragraph 21 (owner decision D-46): a row of an operations log that records an upload to the private
# eval-artifacts bucket of the medical site, under the one prefix the decision names.
UPLOAD_BUCKET, UPLOAD_PREFIX = "eval-artifacts/", "eval-artifacts/medical/phase-08.1/"
UPLOAD_NAMES = ["eval-artifacts", "medical/phase-08.1", "/object/"]  # what makes a line name an object of the bucket
UPLOAD_TIME = re.compile(r"20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z\Z")
UPLOAD_PATH = re.compile(r"eval-artifacts/medical/phase-08\.1/[A-Za-z0-9][A-Za-z0-9._-]*(?:/[A-Za-z0-9][A-Za-z0-9._-]*)*\Z")
READ_METHODS = ["GET", "HEAD"]
SIGNED_PUT = "PUT (signed, x-upsert false)"  # amendment paragraph 34: the create-only upload through a signed upload URL
SIGNED_PROBE = "signed upload probe: second write to an existing name refused (409)"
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
        _ctx.update(root=root, here=here, phase=rel, gates=rel + "/08.1-GATES.md", configs=rel + "/configs")
    return _ctx


def git(*args):
    return subprocess.run(["git", "-C", ctx()["root"], *args], capture_output=True, text=True)


def lines_of(path, what="file"):
    if not path or not os.path.isfile(path):
        fail("%s missing: %s" % (what, path or "(empty path)"))
    try:
        with open(path, encoding="utf-8") as handle:
            lines = handle.read().split("\n")
    except UnicodeDecodeError:
        fail("%s is not UTF-8: %s" % (what, path))
    if HERE and os.path.realpath(path) in [os.path.realpath(os.path.join(os.path.dirname(os.path.realpath(HERE)), name)) for name in (EGRESS, LICENCE)]:
        _logs.append(lines)
        register_forms(lines, os.path.basename(path))
    return lines


def bad_constant(name):
    fail("a number file holds %s" % name)


def json_of(path):
    try:
        return json.loads("\n".join(lines_of(path, "number file")), parse_float=Decimal, parse_constant=bad_constant)
    except ValueError:
        fail("not valid JSON: %s" % path)


def number(value):
    return isinstance(value, (int, Decimal)) and not isinstance(value, bool)


def whole(pattern, flags=0):
    if not pattern:
        fail("an empty pattern was given")
    try:
        return re.compile(r"(?:%s)\Z" % pattern, flags)
    except re.error:
        fail("bad pattern: %s" % pattern)


def date_of(text):
    try:
        return datetime.date.fromisoformat(text)
    except ValueError:
        fail("'%s' is no calendar date" % text)


def sound(line):
    """A line a check reads: every date in it is a calendar date, and no amount has a leading zero."""
    for token in re.findall(r"(?<![0-9])" + DATE + r"(?![0-9])", line):
        date_of(token)
    if re.search(r"\$0[0-9]", line):
        fail("an amount with a leading zero: '%s'" % line[:60])
    return line


# ---- the normal form of a line (amendment paragraph 16) ------------------------------------------------------------------
#
# A registered line is written in its form or not at all. Every check that reads a line of a record reads it as written;
# a line that the check's pattern, label or prefix does not match as written, but matches in the line's normal form and
# without regard to case, fails that check (an absence check counts it as present). The normal form of a line:
#   1. HTML character references are resolved; Unicode compatibility forms are folded (NFKC); format characters
#      (zero-width blanks and joiners, the soft hyphen, direction marks, the byte order mark), other control characters
#      and combining marks are taken out; every dash is a hyphen (category Pd, the minus signs U+2212, U+02D7 and
#      U+2796, U+2043, U+23AF, the horizontal lines of the Box Drawing block), every listed colon look-alike a colon,
#      every blank-like character and the tab a blank, every character of the arrow blocks an arrow '->', every bracket
#      of the categories Ps and Pe a round bracket, every quote mark of the categories Pi and Pf a plain quote; a
#      carriage return or another line-break character inside the line splits it into pieces, and each piece is read.
#   2. Markup is taken out: HTML tags and comment marks, markdown links (the link text stays), backslash escapes,
#      emphasis and code marks ('*', '`', '~~', an underscore that does not stand between two letters or digits).
#   3. What stands in front of the first letter or digit is taken off, as often as it applies: indent, list bullets,
#      the marker of an ordered list, a bare number in front of the line, a task box, a quote mark with its callout
#      tag, a heading mark, a definition colon, a cell boundary. A trailing cell boundary or backslash goes too, and
#      blanks are collapsed.
#      Brackets or quotes around a key go, in front of a key separator or around a whole cell ('"G04-2": fail',
#      '(G04-2): fail', '[G04-2] = fail', and after step 1 every pair of the categories Ps/Pe and Pi/Pf). A line
#      with a pair of angle brackets is read twice: with the pair taken out as a tag, and with it as brackets. A line
#      with an HTML comment is read twice too: with the words of the comment, and without them.
#   4. A line with a cell boundary ('|', or a tab) is also read as its cells: each cell, each run of cells from one
#      cell to the end of the row, and that run with its first cell boundary as the colon behind a key
#      ('| G04-2 | fail |' reads 'G04-2: fail').
#   5. Behind a key, '=', an arrow (also one built from a run of '-' or '=' and '>' or '<'), dot leaders or a run of
#      dashes between blanks reads as the colon when no colon stands before it. A line of a record is also read from behind each of its first three colons that a blank follows:
#      'Correction: G04-2: fail (3)' reads 'G04-2: fail (3)'.
#   6. A reading is tried with its colons as written, with the spacing of every colon or of the first colon put right,
#      without sentence punctuation, quotes or an unpaired closing bracket at its end, and without brackets or quotes
#      that wrap the whole value behind its first colon. Keys and prefixes are compared with the spacing around colons taken
#      out and without case.
# One exception to "without case": a line written exactly as 'TRACER: not run (<one of the five reasons>)' is the
# not-run line of the experiment label and never a look-alike (TWINS: the label and the result key 'tracer' differ by
# case alone). The two registers and the gates file are not records: of a register, the lines of its decisions log and
# the two lines of G09-3 are held to their forms (REGISTER_FORMS); its tables and its prose are not read as lines.


def box(ch):
    """A character of the Box Drawing block: '-' for a horizontal line, '|' for a vertical one, else itself. The Unicode
    name tells which: HORIZONTAL, LEFT or RIGHT against VERTICAL, UP or DOWN; a corner, a crossing, a diagonal or an arc
    is neither."""
    words = set(unicodedata.name(ch, "").split())
    flat, upright = words & {"HORIZONTAL", "LEFT", "RIGHT"}, words & {"VERTICAL", "UP", "DOWN"}
    if words & {"DIAGONAL", "ARC"} or bool(flat) == bool(upright):
        return ch
    return "-" if flat else "|"


def fold(text):
    """Step 1 of the normal form."""
    out = []
    for ch in unicodedata.normalize("NFKD", html.unescape(text)):
        kind, code = unicodedata.category(ch), ord(ch)
        if ch == "\n" or ch in BREAKS or kind in ("Zl", "Zp"):
            out.append("\n")
        elif ch == "\t":
            out.append(TAB)
        elif ch in BLANKS or kind == "Zs":
            out.append(" ")
        elif kind in ("Cf", "Cc", "Mn", "Me"):
            continue
        elif code < 0x80:
            out.append(ch)
        elif kind == "Pd" or ch in DASHES:
            out.append("-")
        elif ch in COLONS:
            out.append(":")
        elif ch in BARS:
            out.append("|")
        elif ch in EQUALS:
            out.append("=")
        elif BOX_BLOCK[0] <= code <= BOX_BLOCK[1]:
            out.append(box(ch))
        elif any(low <= code <= high for low, high in ARROW_BLOCKS):
            out.append("->")
        elif ch in SINGLE_QUOTES:
            out.append("'")
        elif kind in ("Pi", "Pf") or (kind in ("Ps", "Pe") and "QUOTATION MARK" in unicodedata.name(ch, "")):
            out.append('"')
        elif kind in ("Ps", "Pe"):
            out.append("(" if kind == "Ps" else ")")
        else:
            out.append(ch)
    return unicodedata.normalize("NFKC", "".join(out))


def trim(form):
    """A reading without what stands at its end beside the line: sentence punctuation, quotes, and a closing bracket
    whose opening bracket was taken off in front (the reading holds more closing than opening brackets)."""
    while True:
        short = END.sub("", form)
        if short and short[-1] in ")]}" and sum(short.count(ch) for ch in ")]}") > sum(short.count(ch) for ch in "([{"):
            short = short[:-1]
        if short == form:
            return form
        form = short


def plain(text, cell=False):
    """Steps 2 and 3 of the normal form, for a piece of a line or a cell."""
    text = re.sub(r"<!--(.*?)-->", r" \1 ", text).replace("<!--", " ")  # a '-->' without its '<!--' is an arrow
    text = re.sub(r"<(https?://[^<>\s]+)>", r"\1", text)
    text = re.sub(r"<br\s*/?>", " ", text, flags=re.I)
    text = re.sub(r"</?[A-Za-z][^<>]*>", "", text)
    text = re.sub(r"!?\[([^\]\[]*)\]\([^()]*\)", r"\1", text)
    text = re.sub(r"\[([^\]\[]*)\]\[[^\]\[]*\]", r"\1", text)
    text = re.sub(r"\\([!-/:-@\[-`{-~])", r"\1", text)
    text = re.sub(r"[*`]|~~", "", text)
    text = re.sub(r"(?<![0-9A-Za-z])_+|_+(?![0-9A-Za-z])", "", text)
    text = re.sub(r":(?:\s*:)+", ":", text)
    for _ in range(3):  # brackets or quotes around a key, also one pair inside another
        m = WRAP.match(text)
        if not m:
            break
        text = m.group(1) + m.group(2) + text[m.end():]
    while True:
        m = BOX.match(text) or ORDERED.match(text) or (None if cell else NUMBER.match(text)) or MARKS.match(text)
        if not m or not m.end():
            break
        text = text[m.end():]
    return re.sub(r"\s+", " ", re.sub(r"[\s\\|]+\Z", "", text))


def readings(line, record):
    """Steps 1 to 4 of the normal form: what a line reads as, piece by piece and cell by cell. In a record a line is also
    read from behind each of its first three colons that a blank follows, so a registered line behind a label
    ('Correction: G04-2: fail (3)') is read as that line; a register's sentences are not read so."""
    out = []
    pieces = fold(line).split("\n")
    pieces += [COMMENT.sub(" ", piece) for piece in pieces if COMMENT.search(piece)]
    for piece in pieces + [ANGLE.sub(r"(\1)", piece) for piece in pieces if ANGLE.search(piece)]:
        found = [plain(piece.replace(TAB, " "))]
        if "|" in piece or TAB in piece:
            cells = [cell for cell in (plain(cell, True) for cell in re.split("[|%s]" % TAB, piece)) if cell]
            for at in range(len(cells)):
                rest = " ".join(cells[at + 1:])
                found.append(" ".join(cells[at:]))
                if rest:
                    found.append(cells[at])
                    if ":" not in cells[at]:
                        found.append("%s: %s" % (cells[at], rest))
        if record:
            for text in list(found):
                for cut in [m.end() for m in re.finditer(r": ", text)][:3]:
                    found.append(plain(text[cut:]))
        out += [text for text in found if text and text not in out]
    return out


def nf(line, record=True):
    """The normal form of a line: the readings a pattern is tried on, and the same readings as keys and prefixes are
    compared with them (the spacing around colons taken out, without case). record=False: a line of a register."""
    if (line, record) not in _nf:
        forms, short = [], []
        for text in readings(line, record):
            sep, colon = ALT.search(text), text.find(":")
            other = [text[:sep.start()] + ": " + text[sep.end():]] if sep and sep.start() and (colon < 0 or sep.start() < colon) else []
            for one in [text] + other:
                spaced = [one, re.sub(r"\s*:\s*", ": ", one).strip(), re.sub(r"\s*:\s*", ": ", one, count=1).strip(), re.sub(r":(?=\S)", ": ", one)]
                spaced += [trim(form) for form in spaced]
                spaced += [m.group(1) + m.group(2) for m in map(VALUE_WRAP.match, spaced) if m]
                forms += [form for at, form in enumerate(spaced) if form and form not in forms and form not in spaced[:at]]
                key = re.sub(r"\s*:\s*", ":", one).casefold()
                short += [key] * (key not in short)
        _nf[line, record] = (tuple(forms), tuple(short))
    return _nf[line, record]


def is_register(lines):
    return any(lines is log for log in _logs)


def like(line, rx):
    """A line that a form matches in its normal form (rx is compiled without regard to case)."""
    return line not in TWIN_LINES and any(rx.match(form) for form in nf(line)[0])


def begins(line, key):
    """A line whose normal form begins with a key or prefix (given as squash gives it)."""
    return line not in TWIN_LINES and any(form.startswith(key) for form in nf(line)[1])


def register_forms(lines, name):
    """A register is no record, but a line of its decisions log is read with 'the last one counts': a line that reads as
    one in its normal form and is not written in that form fails every check that reads the register."""
    for index, line in enumerate(lines):
        for folded, written in REGISTER_FORMS:
            if not written.match(line) and any(folded.match(form) for form in nf(line, False)[1]):
                fail("line %d of %s looks like a line of the register's log but %s: the last line of a row counts, so a line of the log is written in its form or not at all" % (index + 1, name, NOT_FORM))


def stray(lines, pattern):
    """Written in its form or not at all: a line of a record that the pattern does not match as written, and matches in
    its normal form without regard to case, fails the check that reads the pattern."""
    if is_register(lines):
        return
    rx, loose = whole(pattern), whole(pattern, re.I)
    for index, line in enumerate(lines):
        if not rx.match(line) and like(line, loose):
            fail("line %d looks like a line the check reads (%s) but %s" % (index + 1, pattern[:80], NOT_FORM))


def hits(lines, pattern):
    rx = whole(pattern)
    found = [sound(line) for line in lines if rx.match(line)]
    stray(lines, pattern)
    return found


def effective(lines, pattern, found):
    """The lines a check reads (amendment paragraph 64). Two lines of one key of LAST_COUNTS count as the lower one when
    the marker line REBUILT stands once in the file, below the first and above the second; any other repeat of such a
    key fails. Every other pattern reads what it found."""
    keys = {keyform(line.partition(": ")[0]) for line in found}
    if len(found) < 2 or len(keys) != 1 or not LAST_COUNTS.match(next(iter(keys))):
        return found
    rows, marks = hit_rows(lines, pattern), [index for index, line in enumerate(lines) if line == REBUILT]
    if len(found) != 2 or len(marks) != 1 or not rows[0] < marks[0] < rows[1]:
        fail("'%s' repeats without the one line '%s' between its two lines (amendment paragraph 64)" % (next(iter(keys)), REBUILT))
    return found[1:]


def hit_rows(lines, pattern):
    rx = whole(pattern)
    found = [index for index, line in enumerate(lines) if rx.match(line)]
    stray(lines, pattern)
    return found


def form_rows(lines, rx, what, like_form=None):
    """Rows of the lines that begin in a form (a compiled expression). A line that begins so only in its normal form
    fails; like_form narrows what counts as such a line (a run line goes on with 'id=': the words 'not run: <reason>'
    behind a key are none)."""
    found, loose = [], re.compile(like_form or rx.pattern, re.I)
    for index, line in enumerate(lines):
        if rx.match(line):
            found.append(index)
        elif not is_register(lines) and like(line, loose):
            fail("line %d looks like %s but %s" % (index + 1, what, NOT_FORM))
    return found


def tidy(line):
    """A line with its spacing put right: no indent, no trailing blank, one blank between words and after a colon."""
    return re.sub(r":(?=\S)", ": ", re.sub(r"\s+", " ", line.strip()))


def present(lines, pattern):
    """The lines an absence check counts: a match as written, or a match of the line's normal form without regard to
    case. The pattern itself is never rewritten, so a pattern with a look-ahead keeps its meaning."""
    rx, loose, record = whole(pattern), whole(pattern, re.I), not is_register(lines)
    return [line for line in lines if rx.match(line) or rx.match(tidy(line)) or (record and like(line, loose))]


def squash(text):
    return re.sub(r"\s*:\s*", ":", re.sub(r"\s+", " ", text.lstrip())).casefold()


def prefixed(lines, prefix):
    """(row, line) of every line that starts with the prefix. A line that starts with it only in its normal form fails:
    a registered line is written in its form or not at all."""
    key, found, record = squash(prefix), [], not is_register(lines)
    for index, line in enumerate(lines):
        if line.startswith(prefix):
            found.append((index, sound(line)))
        elif squash(line).startswith(key) or (record and begins(line, key)):
            fail("line %d looks like '%s' but %s" % (index + 1, prefix.strip(), NOT_FORM))
    return found


def keyform(text):
    """A line or a key with its spacing put right, also around its colons. Case stays as written."""
    return re.sub(r"\s*:\s*", ":", re.sub(r"\s+", " ", text.strip()))


def alone(lines, pattern, found):
    """A keyed line is read alone (amendment paragraphs 15 and 16). The key of a line is its text up to the first colon
    that a blank follows; a line without such a colon is its own key. No other line of the file begins, in its normal
    form and without regard to case, with the key of a line the pattern matched and a key separator (a colon, '=', an
    arrow, a run of dashes between blanks, a cell boundary), unless the pattern matches that line as written: 'G04-2: pass' next
    to 'G04-2: fail (3)', '- g04-2: fail' or '| G04-2 | fail |' fails. A line written exactly as the not-run line of
    the label TRACER is read only as written and is not bound by the key 'tracer' (TWINS). Not bound: the keys the
    rules register as repeating, and the two registers."""
    if is_register(lines):
        return found
    keys = sorted(key for key in {line.partition(": ")[0] for line in found} if key.strip() and not KEY_REPEATS.match(keyform(key)))
    if keys:
        rx = whole(pattern)
        for index, line in enumerate(lines):
            if rx.match(line):
                continue
            for key in keys:
                if keyform(line).startswith(keyform(key) + ":") or begins(line, (nf(key)[1] or (squash(key),))[0] + ":"):
                    fail("line %d carries the key '%s' with another value than the line the check reads (%s): a keyed line stands alone" % (index + 1, key, pattern[:80]))
    return found


def matched(lines, pattern):
    """The lines a pattern matches, each standing alone for its key."""
    return alone(lines, pattern, hits(lines, pattern))


def one_line(lines, pattern, what=None):
    found = effective(lines, pattern, hits(lines, pattern))
    if len(found) != 1:
        fail("%s: expected exactly one line, found %d" % (what or pattern, len(found)))
    return alone(lines, pattern, found)[0]


def field(lines, pattern, what=None):
    """Group 1 of the one line that matches."""
    return whole(pattern).match(one_line(lines, pattern, what)).group(1)


def label_of(text):
    if not text or not LABEL.match(text):
        fail("bad label: %r" % text)
    return text


def need(args, count, usage, exact=False):
    if len(args) < count or (exact and len(args) != count) or "" in args:
        fail("usage: " + usage)
    return args


def sha256_file(path):
    with open(path, "rb") as handle:
        return hashlib.sha256(handle.read()).hexdigest()


def register(name):
    return lines_of(os.path.join(ctx()["root"], ctx()["phase"], name), name)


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
    parents = git("rev-list", "--parents", "-n", "1", force)
    if parents.returncode != 0 or not parents.stdout.split():
        fail("git rev-list failed")
    before = (parents.stdout.split()[1:] or [EMPTY_TREE])[0]
    code = git("diff", "--quiet", before, force, "--", *PRODUCT).returncode
    if code != 0:
        fail("the gates commit %s itself changes a product path" % force[:12] if code == 1 else "git diff failed")
    for extra in ([], ["--cached"]):
        code = git("diff", "--quiet", *extra, force, "--", *PRODUCT).returncode
        if code != 0:
            fail("a product path differs from the gates commit %s (committed, staged or in the working tree)" % force[:12] if code == 1 else "git diff failed")
    status = git("status", "--porcelain", "--untracked-files=all", "--", *PRODUCT)
    if status.returncode != 0 or any(line.startswith("??") for line in status.stdout.splitlines()):
        fail("an untracked file lies under a product path")
    ignored = git("ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--", *PRODUCT)
    if ignored.returncode != 0:
        fail("git ls-files failed")
    stray = [name for name in ignored.stdout.split("\0") if name and not set(IGNORED_OK) & set(name.split("/")[:-1])]
    if stray:
        fail("a git-ignored file lies under a product path outside %s: %s" % (", ".join(IGNORED_OK), stray[0]))
    return force


def mode_guards(args):
    if args:
        fail("usage: guards")
    print("ok guards %s" % guards()[:12])


def mode_registration(args):
    need(args, 1, "registration <record>", exact=True)
    c, lines = ctx(), lines_of(args[0], "record")
    if "registered before run" not in lines or not matched(lines, "registered before run"):
        fail("no 'registered before run' line")
    named = [line for line in lines if line.strip().lower().startswith("gates commit")]
    prefixed(lines, "gates commit:")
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
    for number_, line in enumerate(lines_of(os.path.join(c["here"], "SHA256SUMS"), "SHA256SUMS"), 1):
        m = re.fullmatch(r"([a-f0-9]{64})  (\S+)", line)
        if line and (not m or m.group(2) in listed or m.group(2).startswith("/") or ".." in m.group(2).split("/")):
            fail("SHA256SUMS line %d is malformed or repeats a path" % number_)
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
    for prefix, path in (("gates file sha256:", os.path.join(c["root"], c["gates"])), ("SHA256SUMS sha256:", os.path.join(c["here"], "SHA256SUMS"))):
        named = [line for _, line in prefixed(lines, prefix)]
        if named and named[-1] != "%s %s" % (prefix, sha256_file(path)):
            fail("the record's last '%s' line is not the hash of that file" % prefix)
    guards()
    print("ok registration %s" % full)


# ---- R0-5, R0-11 ----------------------------------------------------------------------------------------------------


def money_rows(lines, label, kind, rx):
    """(row, cents, date or None) of every '<LABEL> <kind>:' line; a malformed one fails."""
    prefix, rows = "%s %s:" % (label, kind), []
    for index, line in prefixed(lines, prefix):
        m = rx.match(line[len(prefix):])
        if not m:
            fail("%s: malformed line '%s'" % (label, prefix))
        rows.append((index, int(m.group(1)) * 100 + int(m.group(2)), m.group(3) if rx is CAP_TAIL else None))
    return rows


def take_decisions(args, usage):
    """Split off '--decisions <record>'; returns the other arguments and the lines of that record, or None."""
    if "--decisions" not in args:
        return args, None
    at = args.index("--decisions")
    if at + 1 >= len(args) or "--decisions" in args[at + 2:]:
        fail("usage: " + usage)
    return args[:at] + args[at + 2:], lines_of(args[at + 1], "decisions record")


def cap_copy(lines, label, decisions):
    """R0-5: the label's first cap line is a copy of the decisions record's last cap line of that label."""
    prefix = label + " cap approved:"
    theirs = [line for _, line in prefixed(decisions, prefix)]
    money_rows(decisions, label, "cap approved", CAP_TAIL)
    mine = [line for _, line in prefixed(lines, prefix)]
    if not theirs:
        fail("%s: the decisions record holds no cap line" % label)
    if not mine or mine[0] != theirs[-1]:
        fail("%s: the first cap line is not a copy of the decisions record's cap line" % label)


def mode_spend(args):
    usage = "spend <record> <LABEL>... [--decisions <01 record>]"
    args, decisions = take_decisions(args, usage)
    need(args, 2, usage)
    lines = lines_of(args[0], "record")
    for label in map(label_of, args[1:]):
        caps, spends = money_rows(lines, label, "cap approved", CAP_TAIL), money_rows(lines, label, "spend", SPEND_TAIL)
        if not caps or len(spends) != 1:
            fail("%s: needs a cap line and exactly one spend line (found %d and %d)" % (label, len(caps), len(spends)))
        if caps[-1][0] > spends[0][0]:
            fail("%s: a cap line follows the spend line" % label)
        if spends[0][1] > caps[-1][1]:
            fail("%s: spend is above the cap" % label)
        steps = step_rows(lines, label)
        if sum(step["actual"][1] for step in steps.values() if step["actual"] and not by_credit(step)) > spends[0][1]:
            fail("%s: the 'step <k> actual' lines add up to more than the spend line" % label)
        if label == CREDIT_LABEL:
            credit_spend(lines, label, steps)
        if decisions is not None:
            cap_copy(lines, label, decisions)
    print("ok spend %s" % " ".join(args[1:]))


def owner_start(lines, label, decisions, below):
    """R0-11: the label's first owner start line is well formed, has its cap above it, and lies above the rows given.
    Returns its date."""
    prefix = label + " owner start:"
    rows = [index for index, _ in prefixed(lines, prefix)]
    if not rows:
        fail("%s: no '%s <date>' line" % (label, prefix))
    dates = [re.fullmatch(" (" + DATE + ")", lines[index][len(prefix):]) for index in rows]
    if None in dates:
        fail("%s: malformed line '%s <date>'" % (label, prefix))
    first, started = rows[0], date_of(dates[0].group(1))
    if not LIVE_LABEL.match(label):
        if not any(cap[0] < first and date_of(cap[2]) <= started for cap in money_rows(lines, label, "cap approved", CAP_TAIL)):
            fail("%s: no cap line, dated on or before the start, lies above the owner start line" % label)
        if decisions is not None:
            cap_copy(lines, label, decisions)
    late = [what for index, what in below + [(row[0], "the spend line") for row in money_rows(lines, label, "spend", SPEND_TAIL)] if index < first]
    if late:
        fail("%s: %s lies above the owner start line" % (label, late[0]))
    return started


def pattern_rows(lines, patterns):
    return [(index, "a line of the step (%s)" % pattern) for pattern in patterns for index in hit_rows(lines, pattern)]


def mode_start(args):
    usage = "start <record> <LABEL>... [--decisions <01 record>] [--before <PATTERN>...]"
    need(args, 2, usage)
    cut = args.index("--before") if "--before" in args else len(args)
    head, decisions = take_decisions(args[:cut], usage)
    labels, patterns = head[1:], args[cut + 1:]
    if not labels or (cut < len(args) and not patterns):
        fail("usage: " + usage)
    lines = lines_of(args[0], "record")
    below = [(index, "a run line") for index in form_rows(lines, RUN_LINE, "a run line", RUN_LINE.pattern + "id=")] + pattern_rows(lines, patterns)
    for label in map(label_of, labels):
        owner_start(lines, label, decisions, below)
        own_day(lines, label, owner_commands(lines, label))
    print("ok start %s" % " ".join(labels))


def step_rows(lines, label):
    """The label's step lines by step number: 'estimate' (row, cents, kind, certain, class, run), 'actual' (row, cents),
    'over' (row), 'start' (row, date; the step's own owner start line, labels of D-38 and D-39 only). A malformed,
    repeated or inconsistent line fails; so does an own owner start line, of a step or of a command, that breaks the
    rule of days (own_day) or the rules of the label's commands (owner_commands)."""
    prefix, steps = label + " step ", {}
    for index, line in prefixed(lines, prefix):
        head = STEP_HEAD.match(line[len(prefix):])
        if not head:
            fail("%s: malformed step line '%s'" % (label, line[:len(prefix) + 24]))
        number, what, rest = int(head.group(1)), head.group(2), head.group(3)
        step = steps.setdefault(number, {"estimate": None, "actual": None, "over": None, "start": None, "pay": {}, "party": None})
        key = {"over the limit": "over", "owner start": "start"}.get(what, what)
        if step[key] is not None:
            fail("%s step %d: two '%s' lines" % (label, number, what))
        paid = PAYER.match(rest) if key in ("estimate", "actual") else None
        if paid:
            if label != CREDIT_LABEL:
                fail("%s step %d: the ending 'paid from credit' or 'paid in cash' is registered for the label %s only (amendment paragraph 21, D-45)" % (label, number, CREDIT_LABEL))
            rest, step["pay"][key] = paid.group(1), paid.group(2).split()[-1]
        if key == "estimate":
            m = STEP_EST.match(rest)
            if not m:
                fail("%s step %d: malformed estimate line" % (label, number))
            cents, kind, klass = int(m.group(1)) * 100 + int(m.group(2)), m.group(3), m.group(7)
            if kind not in STEP_KINDS:
                fail("%s step %d: unregistered command kind '%s'" % (label, number, kind))
            if kind in SITE_KINDS and klass != "site change":
                fail("%s step %d: a step of kind '%s' changes the site" % (label, number, kind))
            if klass == "read-only" and (cents or kind not in ("read", "dry run", "download")):
                fail("%s step %d: a read-only step is a free read, dry run or download" % (label, number))
            step[key], step["party"] = (index, cents, kind, m.group(6) == "certain", klass, m.group(8)), m.group(4)
        elif key == "actual":
            m = SPEND_TAIL.match(rest)
            if not m:
                fail("%s step %d: malformed actual line" % (label, number))
            step[key] = (index, int(m.group(1)) * 100 + int(m.group(2)))
        elif key == "start":
            m = STEP_START.match(rest)
            if label not in OWNER_STEP_LABELS:
                fail("%s step %d: the line 'step <k> owner start' is registered for the labels %s only; another label has its line '%s owner start: <date>' (R0-11, D-38, D-39)" % (label, number, ", ".join(OWNER_STEP_LABELS), label))
            if not m:
                fail("%s step %d: malformed line '%s step %d owner start: <date>'" % (label, number, label, number))
            step[key] = (index, date_of(m.group(1)))
        else:
            if not STEP_OVER.match(rest):
                fail("%s step %d: malformed 'over the limit' line" % (label, number))
            step[key] = index
    for number, step in steps.items():
        if step["estimate"] is None:
            fail("%s step %d: a line without the step's estimate line" % (label, number))
        if step["actual"] is not None and step["actual"][0] < step["estimate"][0]:
            fail("%s step %d: the actual line lies above the estimate line" % (label, number))
        if step["over"] is not None and (step["actual"] is None or step["actual"][1] < STEP_LIMIT or step["over"] < step["actual"][0]):
            fail("%s step %d: an 'over the limit' line without an actual of $3.00 or more above it" % (label, number))
        if step["start"] is not None and (step["start"][0] < step["estimate"][0] or (step["actual"] is not None and step["actual"][0] < step["start"][0])):
            fail("%s step %d: the step's own owner start line lies below its estimate line and above its actual line (R0-11, D-38, D-39)" % (label, number))
        if label in OWNER_STEP_LABELS and step["actual"] is not None and step["start"] is None:
            fail("%s step %d: an actual line without the step's own line '%s step %d owner start: <date>': %s" % (label, number, label, number, OWNER_STEP_RULE))
    own = [(step["start"][0], step["start"][1], "step %d" % number) for number, step in sorted(steps.items()) if step["start"] is not None]
    own_day(lines, label, own + owner_commands(lines, label))
    if label == CREDIT_LABEL:
        payers(lines, label, steps)
    return steps


def credit_allowance(lines):
    """Amendment paragraph 21 (D-45): the row of the one line of the credit allowance, or None. The line is registered
    whole: another amount, another last day or another date fails, and so does a second line."""
    rows = prefixed(lines, CREDIT_KEY)
    if len(rows) > 1 or any(line != CREDIT_LINE for _, line in rows):
        fail("at most one line of the credit allowance, and it reads '%s' (amendment paragraph 21, D-45)" % CREDIT_LINE)
    return rows[0][0] if rows else None


def by_credit(step):
    return step["pay"].get("estimate") == "credit"


def payers(lines, label, steps):
    """Amendment paragraph 21 (D-45): who pays a step of the label. A line without an ending is paid in cash. With the
    allowance line in the record, both lines of a paid step name the payer. The actual line names the payer of the
    estimate line: credit never becomes cash and cash never credit. A step paid from credit is a model call to the
    credit's provider alone, has the allowance line above its estimate line and was started by the owner before the day
    the allowance ends. The estimates paid from credit add up to at most the allowance."""
    allowance = credit_allowance(lines)
    for number, step in sorted(steps.items()):
        name, pay = "%s step %d" % (label, number), step["pay"]
        present = ["estimate"] + ["actual"] * (step["actual"] is not None)
        if "credit" in pay.values() and allowance is None:
            fail("%s: 'paid from credit' without the line '%s' (amendment paragraph 21, D-45)" % (name, CREDIT_LINE))
        costs = step["estimate"][1] or (step["actual"] is not None and step["actual"][1])
        if allowance is not None and costs and any(key not in pay for key in present):
            fail("%s: with the credit allowance on record, the estimate line and the actual line of a paid step end 'paid from credit' or 'paid in cash' (amendment paragraph 21, D-45)" % name)
        if step["actual"] is not None and pay.get("actual", "cash") != pay.get("estimate", "cash"):
            fail("%s: the actual line names another payer than the estimate line; a step estimated on the credit is never paid in cash, and a step estimated in cash never from the credit (amendment paragraph 21, D-45)" % name)
        if not by_credit(step):
            continue
        if allowance > step["estimate"][0]:
            fail("%s: the line of the credit allowance lies above the estimate line of a step paid from credit (amendment paragraph 21, D-45)" % name)
        if step["estimate"][2] != CREDIT_KIND or step["party"] != CREDIT_PARTY:
            fail("%s: the credit pays a step of kind '%s' whose only party is '%s' (egress row E6) and no other step (amendment paragraph 21, D-45)" % (name, CREDIT_KIND, CREDIT_PARTY))
        if step["start"] is not None and step["start"][1] >= CREDIT_UNTIL:
            fail("%s: a step the owner started on %s or later is paid in cash; the credit allowance ends before that day (amendment paragraph 21, D-45)" % (name, CREDIT_UNTIL.isoformat()))
    if sum(step["estimate"][1] for step in steps.values() if by_credit(step)) > CREDIT_CENTS:
        fail("%s: the estimates paid from credit add up to more than the credit allowance (amendment paragraph 21, D-45)" % label)


def credit_spend(lines, label, steps):
    """Amendment paragraph 21 (D-45): the credit side of the label's spend. At most one line '<LABEL> credit spend:',
    below the allowance line and at most the allowance; the actual lines paid from credit add up to at most it; a
    record with such an actual line has the credit spend line."""
    rows, allowance = money_rows(lines, label, "credit spend", SPEND_TAIL), credit_allowance(lines)
    used = [step["actual"][1] for step in steps.values() if by_credit(step) and step["actual"] is not None]
    if len(rows) > 1 or (used and not rows):
        fail("%s: a record with an actual line paid from credit has exactly one line '%s credit spend: $<n>.<nn>' (found %d)" % (label, label, len(rows)))
    if not rows:
        return
    if allowance is None or allowance > rows[0][0]:
        fail("%s: the credit spend line needs the line of the credit allowance above it (amendment paragraph 21, D-45)" % label)
    if rows[0][1] > CREDIT_CENTS:
        fail("%s: credit spend is above the credit allowance" % label)
    if sum(used) > rows[0][1]:
        fail("%s: the 'step <k> actual' lines paid from credit add up to more than the credit spend line" % label)


def label_days(lines, label):
    """(row, date) of every '<LABEL> owner start: <date>' line: a label has one for each day the owner started steps of
    it (R0-11). A malformed one fails."""
    prefix, days = label + " owner start:", []
    for index, line in prefixed(lines, prefix):
        m = re.fullmatch(" (" + DATE + ")", line[len(prefix):])
        if not m:
            fail("%s: malformed line '%s <date>'" % (label, prefix))
        days.append((index, date_of(m.group(1))))
    return days


def own_day(lines, label, own):
    """R0-11, one line for each day: the day of a step's or a command's own owner start line is the day of an
    '<LABEL> owner start: <date>' line that lies above it, and is not before the label's first such line."""
    if not own:
        return
    days = label_days(lines, label)
    for row, day, what in own:
        if not days or days[0][0] > row:
            fail("%s %s: no line '%s owner start: <date>' lies above the own owner start line (R0-11)" % (label, what, label))
        if day < days[0][1]:
            fail("%s %s: the own owner start line is dated before the label's first line '%s owner start: <date>' (R0-11)" % (label, what, label))
        if not any(at < row and date == day for at, date in days):
            fail("%s %s: the own owner start line names a day for which no line '%s owner start: <date>' lies above it; a label has one line for each day the owner started steps of it (R0-11)" % (label, what, label))


def owner_commands(lines, label):
    """Amendment paragraph 18: the commands of a label that have no step number and are started by the owner, each with its
    own line '<LABEL> command <name> owner start: <date>'. The lines are well formed, name registered commands once each
    and stand in the registered order; a command that is made only after another has that one's line above it; a line
    that reports commands has their own lines above it. Returns (row, date, what) of each line."""
    names, prefix, rows = OWNER_COMMANDS.get(label, []), label + " command ", {}
    for index, line in prefixed(lines, prefix):
        m = COMMAND_HEAD.match(line[len(prefix):])
        if not names:
            fail("%s: the line 'command <name> owner start' is registered for the label %s only (amendment paragraph 18)" % (label, " and ".join(OWNER_COMMANDS)))
        if not m or m.group(1) not in names:
            fail("line %d: malformed line '%s command <%s> owner start: <date>'" % (index + 1, label, "|".join(names)))
        if m.group(1) in rows:
            fail("%s: two own owner start lines of the command '%s'" % (label, m.group(1)))
        rows[m.group(1)] = (index, date_of(m.group(2)))
    order = [rows[name][0] for name in names if name in rows]
    if order != sorted(order):
        fail("%s: the own owner start lines of its commands do not stand in the registered order (%s)" % (label, ", ".join(names)))
    for name, other in COMMAND_NEEDS.items():
        if name in rows and other not in rows:
            fail("%s: the command '%s' has its own owner start line and the command '%s', which comes before it, has none" % (label, name, other))
    for head, needed in COMMAND_REPORTS.get(label, []):
        for index, _ in prefixed(lines, head):
            for name in needed:
                if name not in rows or rows[name][0] > index:
                    fail("%s: line %d reports the command '%s', and no line '%s command %s owner start: <date>' lies above it: %s" % (label, index + 1, name, label, name, OWNER_STEP_RULE))
    return [(row, day, "command '%s'" % name) for name, (row, day) in rows.items()]


def mode_step(args):
    usage = "step <record> <LABEL> <k>... --of <n> [--decisions <01 record>] [--before <PATTERN>...]"
    need(args, 5, usage)
    cut = args.index("--before") if "--before" in args else len(args)
    head, decisions = take_decisions(args[:cut], usage)
    patterns = args[cut + 1:]
    if "--of" not in head or (cut < len(args) and not patterns):
        fail("usage: " + usage)
    at = head.index("--of")
    if at < 3 or at + 2 != len(head) or not all(re.fullmatch("[1-9][0-9]*", value) for value in head[2:at] + [head[at + 1]]):
        fail("usage: " + usage)
    label, wanted, last = label_of(head[1]), [int(value) for value in head[2:at]], int(head[at + 1])
    lines = lines_of(args[0], "record")
    steps = step_rows(lines, label)
    if len(set(wanted)) != len(wanted) or [number for number in list(steps) + wanted if number > last]:
        fail("%s: a step numbered above %d, or a step listed twice" % (label, last))
    named = pattern_rows(lines, patterns)
    ran = [(index, "a run line") for index in form_rows(lines, RUN_LINE, "a run line", RUN_LINE.pattern + "id=")]
    spends = [(row[0], "the spend line") for row in money_rows(lines, label, "spend", SPEND_TAIL)]
    caps = money_rows(lines, label, "cap approved", CAP_TAIL)

    def owners(step):
        """Why the step's own estimate line makes it a step the owner starts; empty for an automatic step."""
        _, _, kind, certain, klass, run = step["estimate"]
        together = sum(other["estimate"][1] for other in steps.values() if other["estimate"][5] == run)
        return (["the estimate is uncertain"] * (not certain) + ["a step of kind '%s' is started by the owner" % kind] * (kind not in AUTO_KINDS)
                + ["the step changes the site"] * (klass == "site change") + ["the estimates of run '%s' add up to $3.00 or more" % run] * (together >= STEP_LIMIT))

    over = [step["actual"][0] for step in steps.values() if step["actual"] and step["actual"][1] >= STEP_LIMIT and not owners(step)]
    result = []
    for number in wanted:
        step, name = steps.get(number), "%s step %d" % (label, number)
        if step is None:
            fail("%s: no estimate line" % name)
        if step["actual"] is None:
            fail("%s: no actual line" % name)
        (at_est, cents, kind, certain, klass, run), (at_act, spent) = step["estimate"], step["actual"]
        late = [what for index, what in named + (spends if cents or spent else []) if index < at_est]
        if late:
            fail("%s: %s lies above the estimate line" % (name, late[0]))
        why = owners(step) + ["an earlier automatic step of the label ran over the limit"] * any(row < at_est for row in over)
        why += [OWNER_STEP_RULE] * (label in OWNER_STEP_LABELS)
        if why:
            own = step["start"]  # labels of D-38 and D-39: never None beside an actual line (step_rows)
            try:
                started = owner_start(lines, label, decisions, ran + named + [(at_act, "the step's actual line")] + ([(own[0], "the step's own owner start line")] if own else []))
            except Fail as problem:
                fail("%s is not an automatic step (%s); %s" % (name, why[0], problem))
            if own is not None:
                if own[1] < started:
                    fail("%s: the step's own owner start line is dated before the label's line '%s owner start: <date>' (R0-11, D-38, D-39)" % (name, label))
                late = [what for index, what in named if index < own[0]]
                if late:
                    fail("%s: %s lies above the step's own owner start line (R0-11, D-38, D-39)" % (name, late[0]))
            result.append("%d=owner" % number)
            continue
        if LIVE_LABEL.match(label):
            if cents or spent:
                fail("%s: a paid step needs an experiment label with a cap (R0-5)" % name)
        else:
            if (cents or spent) and not any(cap[0] < at_est for cap in caps):
                fail("%s: no cap line lies above the estimate line of a paid step" % name)
            if decisions is not None:
                cap_copy(lines, label, decisions)
        if klass == "read-only" and spent:
            fail("%s: a read-only step with a cost" % name)
        if spent >= STEP_LIMIT and step["over"] is None:
            fail("%s: an actual of $3.00 or more without its line '%s over the limit: reported to the owner (<date>)'" % (name, name))
        result.append("%d=auto" % number)
    print("ok step %s %s" % (label, " ".join(result)))


# ---- run and arm lines (R0-7, R0-8, uniform record lines) ---------------------------------------------------------------


def arm_state(lines, label):
    label_of(label)
    runs = [line for _, line in prefixed(lines, label + " run: ")]
    nots = [line for _, line in prefixed(lines, label + ": not run")]
    parsed = [RUN_TAIL.match(line[len(label + " run: "):]) for line in runs]
    if None in parsed:
        fail("%s: malformed run line" % label)
    if any(line not in [label + ": not run (%s)" % reason for reason in NOT_RUN] for line in nots):
        fail("%s: a not-run line with an unregistered reason" % label)
    if (runs and nots) or len(runs) > 1 or len(nots) > 1:
        fail("%s: a run line and a not-run line together, or one of them twice" % label)
    if parsed:
        m = parsed[0]
        return {"ran": True, "id": m.group(1), "golden": m.group(2), "items": int(m.group(3)), "valid": m.group(4) == "yes", "reason": None}
    return {"ran": False, "valid": False, "reason": nots[0][len(label + ": not run ("):-1]} if nots else None


def tails(lines, prefix):
    return [line[len(prefix):] for _, line in prefixed(lines, prefix)]


def check_probed(lines, label):
    """R0-6: the last probe line above each run line of the label is the one of its deployment state."""
    state = label.split(".")[0]
    if any(not PROBE.match(line) for _, line in prefixed(lines, state + " probe: ")):
        fail("%s: a malformed '%s probe: effective_config_hash=<value> stages=<value>' line" % (label, state))
    probes = [(index, PROBE.match(lines[index]).group(1)) for index in form_rows(lines, PROBE, "a probe line")]
    for row, _ in prefixed(lines, label + " run: "):
        above = [name for index, name in probes if index < row]
        if not above or above[-1] != state:
            fail("%s: the run line does not lie below the probe line of its deployment state '%s' (R0-6)" % (label, state))


def check_arm(lines, label, readings=False, need_valid=False, injection=False):
    state = arm_state(lines, label)
    if state is None:
        fail("%s: no run line and no not-run line" % label)
    if need_valid and not state["valid"]:
        fail("%s: a run with valid=yes is required" % label)
    invalid, first = tails(lines, label + " invalid: "), tails(lines, label + " first run invalid: ")
    reading = [tails(lines, "%s vs %s recall_at_10: " % (label, ref)) for ref in ("REF-A", "REF-B")]
    inj = tails(lines, label + " injection: ")
    if len(first) > 1 or any(kind not in INVALID for kind in first):
        fail("%s: a malformed or repeated '%s first run invalid: <kind>' line" % (label, label))
    if any(len(found) > 1 or any(value not in READINGS for value in found) for found in reading):
        fail("%s: a malformed or repeated reading line" % label)
    if not state["ran"]:
        if invalid or first or reading[0] or reading[1] or inj:
            fail("%s: not run, but the record holds a reading, invalid-run or injection line for it" % label)
    elif state["valid"] and invalid:
        fail("%s: valid=yes together with an invalid-run line" % label)
    elif not state["valid"] and (len(invalid) != 1 or invalid[0] not in INVALID):
        fail("%s: valid=no without its line '%s invalid: <%s>'" % (label, label, "|".join(INVALID)))
    elif not state["valid"] and (reading[0] or reading[1]):
        fail("%s: a reading line next to a run with valid=no" % label)
    if readings and state["valid"] and (len(reading[0]) != 1 or len(reading[1]) != 1):
        fail("%s: a valid run needs one reading against REF-A and one against REF-B" % label)
    if injection and state["ran"] and (len(inj) != 1 or not INJECTION_TAIL.match(inj[0])):
        fail("%s: no well-formed '%s injection: ...' count line" % (label, label))
    return state


def mode_arm(mode, args):
    usage = "%s [--valid] [--injection] [--same] [--probed] [--same-as <record> <LABEL>] <record> <LABEL>..." % mode
    flags, same_as = set(), None
    while args and args[0] in ("--valid", "--injection", "--same", "--probed", "--same-as"):
        if args[0] == "--same-as":
            if len(args) < 3 or same_as is not None:
                fail("usage: " + usage)
            same_as, args = (args[1], args[2]), args[3:]
        else:
            flags.add(args[0])
            args = args[1:]
    need(args, 2, usage)
    lines = lines_of(args[0], "record")
    states = [check_arm(lines, label, mode == "arm", "--valid" in flags, "--injection" in flags) for label in args[1:]]
    if "--probed" in flags:
        for label in args[1:]:
            check_probed(lines, label)
    ran = {(s["golden"], s["items"]) for s in states if s["ran"]}
    if "--same" in flags and len(ran) > 1:
        fail("manifest_mismatch: the run lines carry different golden hashes or item counts")
    if same_as is not None and ran:
        other = arm_state(lines_of(same_as[0], "reference record"), same_as[1])
        if other is None or not other["ran"]:
            fail("manifest_mismatch: %s has no run line in the reference record" % same_as[1])
        if ran != {(other["golden"], other["items"])}:
            fail("manifest_mismatch: a run line does not carry the golden hash and the item count of %s in the reference record" % same_as[1])
    print("ok %s %s" % (mode, " ".join(args[1:])))


def arm_numbers(row, label, where):
    """The seven figures of an arm with a valid run (G13-3), as numbers inside their ranges."""
    if any(not number(row.get(name)) for name in ARM_NUMBERS):
        fail("%s: %s lacks one of %s as a number" % (label, where, ", ".join(ARM_NUMBERS)))
    rates = [row[name] for name in ARM_NUMBERS[:3]]
    low, worst = row["mean_diff_recall_at_10"], row["worst_slice_diff"]
    if any(not 0 <= rate <= 1 for rate in rates) or not -1 <= worst <= low <= 1 or not 0 <= row["p50_ms"] <= row["p95_ms"]:
        fail("%s: %s holds a figure outside its range (rates 0 to 1; -1 <= worst_slice_diff <= mean_diff_recall_at_10 <= 1; 0 <= p50_ms <= p95_ms)" % (label, where))
    return {name: Decimal(row[name]) for name in ARM_NUMBERS}


def match_rows(lines, rows, labels, key):
    """The number file's entries are exactly the listed labels that ran, each equal to its run line."""
    if not isinstance(rows, list) or any(not isinstance(row, dict) or not isinstance(row.get("label"), str) for row in rows):
        fail("the number file has no array '%s' of entries with a 'label'" % key)
    by = {row["label"]: row for row in rows}
    if len(by) != len(rows):
        fail("the number file's '%s' names a label twice" % key)
    ran = {}
    for label in labels:
        state, row = check_arm(lines, label), by.pop(label, None)
        if not state["ran"] and row is not None:
            fail("%s: not run, but the number file holds an entry for it" % label)
        if state["ran"]:
            same = row is not None and row.get("run_id") == state["id"] and row.get("golden_sha256") == state["golden"]
            if not same or not number(row.get("items")) or row["items"] != state["items"] or row.get("valid") is not state["valid"]:
                fail("%s: the number file's entry does not equal the run line (run_id, golden_sha256, items, valid)" % label)
            if key == "runs" and label in ARMS and state["valid"]:
                arm_numbers(row, label, "the number file's entry")
            ran[label] = state
    if by:
        fail("the number file's '%s' holds entries for labels that were not listed: %s" % (key, ", ".join(sorted(by))))
    return ran


def mode_runs(args):
    need(args, 3, "runs <record> <json> <LABEL>...")
    data = json_of(args[1])
    ran = match_rows(lines_of(args[0], "record"), data.get("runs") if isinstance(data, dict) else None, args[2:], "runs")
    print("ok runs ran=%d of %d" % (len(ran), len(args) - 2))


def mode_items(args):
    usage = "items <json> <KEY> <MIN> [<FIELD>[=<number>]...]"
    need(args, 3, usage)
    if not re.fullmatch(r"[1-9][0-9]*", args[2]):
        fail("usage: " + usage + " (MIN is at least 1)")
    value = json_of(args[0])
    for part in [] if args[1] == "." else args[1].split("."):
        value = value.get(part) if isinstance(value, dict) else None
    if not isinstance(value, list) or len(value) < int(args[2]) or any(not isinstance(entry, dict) for entry in value):
        fail("%s is not an array of at least %s objects" % (args[1], args[2]))
    for wanted in args[3:]:
        name, equals, target = wanted.partition("=")
        if equals and not re.fullmatch(r"-?[0-9]+(\.[0-9]+)?", target):
            fail("usage: " + usage)
        if any(not number(entry.get(name)) for entry in value):
            fail("an entry of %s has no number '%s'" % (args[1], name))
        if equals and any(entry[name] != Decimal(target) for entry in value):
            fail("an entry of %s has a '%s' other than %s" % (args[1], name, target))
    print("ok items %s n=%d" % (args[1], len(value)))


# ---- generic line checks ------------------------------------------------------------------------------------------------


def mode_line(mode, args):
    need(args, 2, "%s <file> <PATTERN>..." % mode)
    lines = lines_of(args[0])
    for pattern in args[1:]:
        count = len(present(lines, pattern) if mode == "absent" else effective(lines, pattern, hits(lines, pattern)) if mode == "one" else hits(lines, pattern))
        if (mode == "line" and count < 1) or (mode == "one" and count != 1) or (mode == "absent" and count):
            fail("%s: found %d line(s): %s" % (mode, count, pattern))
        if mode != "absent":
            matched(lines, pattern)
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
        found = effective(source, pattern, hits(source, pattern))
        if not found or (len(found) != 1 and not last):
            fail("the source holds %d line(s): %s" % (len(found), pattern))
        if not last:
            alone(source, pattern, found)
        if one_line(copy, pattern, "copy, " + pattern) != found[-1]:
            fail("the copied line differs from its source: %s" % pattern)
    print("ok copied (%d patterns)" % (len(args) - 2))


def mode_order(args):
    need(args, 3, "order <file> <PATTERN> <PATTERN>...")
    lines, last, before = lines_of(args[0]), -1, None
    for pattern in args[1:]:
        rows = hit_rows(lines, pattern)
        if not rows:
            fail("order: found 0 line(s): %s" % pattern)
        if rows[0] <= last:
            fail("order: a line of '%s' lies above a line of '%s'" % (pattern, before))
        last, before = rows[-1], pattern
    print("ok order (%d patterns)" % (len(args) - 1))


def repo_path(path):
    """A path as git names it, from the repository top level. A path outside the repository fails."""
    rel = os.path.relpath(os.path.realpath(path), ctx()["root"])
    if rel == "." or rel.startswith(".."):
        fail("%s does not lie inside the repository" % path)
    return rel


def first_commit(rel):
    """The commit of HEAD's history that first added the path, or None."""
    out = git("log", "--diff-filter=A", "--format=%H", "--", rel)
    if out.returncode != 0:
        fail("git log failed")
    return (out.stdout.split() or [None])[-1]


def last_commit(rel):
    """The commit of HEAD's history that last changed the path, or None."""
    out = git("log", "-1", "--format=%H", "--", rel)
    if out.returncode != 0:
        fail("git log failed")
    return out.stdout.strip() or None


def mode_committed_before(args):
    usage = "committed-before [--last] <file> <later file>"
    last = bool(args) and args[0] == "--last"
    args = need(args[1:] if last else args, 2, usage, exact=True)
    first, later = repo_path(args[0]), repo_path(args[1])
    if first == later:
        fail("usage: " + usage)
    a, b = (last_commit(first) if last else first_commit(first)), first_commit(later)
    if b is None and not os.path.lexists(os.path.join(ctx()["root"], later)):
        print("ok committed-before (the later file does not exist: not in the working tree, not in the history)")
        return
    if b is None:
        fail("committed-before: %s exists and is in no commit, so the order cannot be shown" % os.path.basename(later))
    if a is None:
        fail("committed-before: %s is in no commit, and %s is" % (os.path.basename(first), os.path.basename(later)))
    if a == b:
        fail("committed-before: %s (%s)" % ("the commit that last changed the first file also added the later file" if last else "both files were first committed in one commit", a[:12]))
    if git("merge-base", "--is-ancestor", a, b).returncode != 0:
        fail("committed-before: %s was not %s before %s was first committed" % (os.path.basename(first), "last changed" if last else "first committed", os.path.basename(later)))
    print("ok committed-before %s %s" % (a[:12], b[:12]))


def mode_share(args):
    usage = "share <file> <PATTERN with two numbers> <MIN>"
    need(args, 3, usage, exact=True)
    if not re.fullmatch(r"0(\.[0-9]+)?|1(\.0+)?", args[2]) or whole(args[1]).groups != 2:
        fail("usage: " + usage)
    part, total = whole(args[1]).match(one_line(lines_of(args[0]), args[1])).groups()
    if not re.fullmatch(r"[0-9]+", part or "") or not re.fullmatch(r"[0-9]+", total or ""):
        fail("share: the two groups of the pattern are not whole numbers")
    if int(total) < 1 or int(part) > int(total) or Decimal(int(part)) < Decimal(args[2]) * int(total):
        fail("share: %s of %s is below %s, or not a share" % (part, total, args[2]))
    print("ok share %s of %s" % (part, total))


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
    why = []
    for p in groups["--line"]:
        try:
            why += ["the skip line is not present exactly once: " + p] * (len(hits(lines, p)) != 1)
        except Fail as problem:
            why.append(str(problem))
    if not why:
        for p in groups["--line"]:
            try:
                matched(lines, p)
            except Fail as problem:
                why.append(str(problem))
    why += ["%s has a run line" % x for x in groups["--none-ran"] if prefixed(lines, label_of(x) + " run: ")]
    why += ["a line of the full branch is present: " + p for p in groups["--absent"] if present(lines, p)]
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
        elif bool(matched(other, value) if op == "has" else present(other, value)) is not (op == "has"):
            fail("'%s' %s a line in %s: %s" % (line, "needs" if op == "has" else "excludes", os.path.basename(path), value))
    print("ok implies")


# ---- G04-2, G07-8 ---------------------------------------------------------------------------------------------------------


def mode_grants(args):
    need(args, 1, "grants <json>", exact=True)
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
    functions = {name.split("(")[0] for name, seen in objects.items() if seen["anon"]["kind"] == "function"}
    if not {"hybrid_search_chunks", "rag_bm25_search_chunks"} <= functions or not any(name.startswith("rag_term_") for name in functions):
        fail("entries are missing for hybrid_search_chunks, rag_bm25_search_chunks or a rag_term_ function")
    if len(objects) < 5:
        fail("fewer than five objects listed")
    print("ok grants objects=%d functions=%d" % (len(objects), len(functions)))


def spread_of(lines, ref):
    if len(hits(lines, re.escape(ref) + " spread: .+")) != 1:
        fail("%s spread line: expected exactly one line" % ref)
    pattern = re.escape(ref) + " spread: " + " ".join("%s=([0-9]+\\.[0-9]{6})" % metric for metric in METRICS)
    if not hits(lines, pattern):
        fail("%s spread line: the five values are written with exactly six decimal places (G07-8)" % ref)
    return dict(zip(METRICS, map(Decimal, whole(pattern).match(one_line(lines, pattern, ref + " spread line")).groups())))


def stability_of(lines, ref):
    """The spread of each paired metric, and the stability line they give (G07-8)."""
    spread = spread_of(lines, ref)
    loud = [metric for metric in METRICS if SPREAD_FACTOR * spread[metric] > BAND]
    return spread, "%s stability: %s" % (ref, "unstable (%s)" % ", ".join(loud) if loud else "stable")


def mode_stability(args):
    need(args, 2, "stability <record> <REF>...")
    lines = lines_of(args[0], "record")
    for ref in map(label_of, args[1:]):
        r = re.escape(ref)
        same = field(lines, r + r" run-to-run: (identical|differs)", ref + " run-to-run line")
        spread, expected = stability_of(lines, ref)
        if same == "identical" and any(spread.values()):
            fail("%s: 'identical' with a spread above zero" % ref)
        differing = whole(r + r" items differing between runs: ([0-9]+) of ([0-9]+)").match(one_line(lines, r + r" items differing between runs: .+", ref + " items line"))
        if not differing or int(differing.group(1)) > int(differing.group(2)):
            fail("%s: malformed '%s items differing between runs: <n> of <n>' line" % (ref, ref))
        if one_line(lines, r + r" stability: .+", ref + " stability line") != expected:
            fail("%s: the stability line does not follow from the spread line (expected '%s')" % (ref, expected))
    print("ok stability %s" % " ".join(args[1:]))


# ---- G13-3, G13-4 -----------------------------------------------------------------------------------------------------------


def candidates(lines):
    return field(lines, r"candidate if E1 confirmed: " + CAND, "candidate if E1 confirmed"), field(lines, r"candidate if E1 pending: (none|L[0-9]C?)", "candidate if E1 pending")


def pick(pool, rows):
    """G13-3: highest mean recall_at_10; within the band tied; then no third party, fewer components, lower p95."""
    if not pool:
        return {"none"}
    best = max(rows[arm]["recall_at_10"] for arm in pool)
    order = {arm: (arm.startswith("V"), rows[arm]["components"], rows[arm]["p95_ms"]) for arm in pool if best - rows[arm]["recall_at_10"] <= BAND}
    return {arm for arm in order if order[arm] == min(order.values())}


def selection_inputs(args, usage):
    """The plan 13 record, the selection table, the run or not-run line of each of the sixteen arms, and the run entries
    of the arm plans' number files."""
    if "--numbers" not in args:
        fail("usage: " + usage)
    cut = args.index("--numbers")
    head, number_files = need(args[:cut], 3, usage), args[cut + 1:]
    if not number_files or "" in number_files:
        fail("usage: " + usage)
    lines = lines_of(head[0], "record")
    files = [lines] + [lines_of(name, "run record") for name in head[2:]]
    data = json_of(head[1])
    table = data.get("selection") if isinstance(data, dict) else None
    if not isinstance(table, list) or any(not isinstance(row, dict) for row in table):
        fail("the number file has no array 'selection' of rows")
    rows = {row.get("label"): row for row in table}
    if len(rows) != len(table) or sorted(rows, key=str) != sorted(ARMS):
        fail("the selection table does not hold each of the sixteen arm labels once")
    entries = {}
    for name in number_files:
        found = json_of(name)
        runs = found.get("runs") if isinstance(found, dict) else None
        for entry in runs if isinstance(runs, list) else []:
            if isinstance(entry, dict) and entry.get("label") in ARMS:
                if entry["label"] in entries:
                    fail("%s: two run entries in the number files given with --numbers" % entry["label"])
                entries[entry["label"]] = entry
    states, sources = {}, {}
    for arm in ARMS:
        found = [(source, state) for source, state in ((source, arm_state(source, arm)) for source in files) if state is not None]
        if len(found) != 1:
            fail("%s: the given records hold %d run or not-run lines for it, not one" % (arm, len(found)))
        sources[arm], states[arm] = found[0]
        check_arm(sources[arm], arm)
    return lines, files, rows, entries, states, sources


def arm_figures(rows, entries, states, arms):
    """The seven figures of each arm with a valid run: on its selection row, and equal to the run entry of the arm
    plan's number file. An arm without a valid run has none."""
    figures = {}
    for arm in arms:
        if not states[arm]["valid"]:
            if any(name in rows[arm] for name in ARM_NUMBERS):
                fail("%s: no run with valid=yes, but its selection row carries figures" % arm)
            continue
        figures[arm] = arm_numbers(rows[arm], arm, "the selection row")
        entry = entries.get(arm)
        if entry is None:
            fail("%s: no number file given with --numbers holds its run entry" % arm)
        if entry.get("run_id") != states[arm]["id"] or arm_numbers(entry, arm, "the run entry of its number file") != figures[arm]:
            fail("%s: the selection row does not equal the run entry of the arm's number file" % arm)
    return figures


def compositions(family, figures):
    """G13-1: the component lists the rule gives for a family (more than one only when structure arms tie on recall_at_10)."""
    base = figures.get(family + "0")

    def stacked(arm):
        own = figures.get(arm)
        return bool(base and own) and (
            own["recall_at_10"] > base["recall_at_10"] + BAND
            and own["correct_refusal_rate"] >= base["correct_refusal_rate"] - BAND
            and own["false_refusal_rate"] <= base["false_refusal_rate"] + BAND
        )

    structure = [family + digit for digit in "234" if family + digit in figures]
    best = [arm for arm in structure if figures[arm]["recall_at_10"] == max(figures[other]["recall_at_10"] for other in structure)]
    found = []
    for chosen in best or [None]:
        parts = ["bm25"] * stacked(family + "1") + ["structure (%s)" % chosen] * bool(chosen and stacked(chosen)) + ["terminology"] * stacked(family + "5")
        if parts not in found:
            found.append(parts)
    return found


def check_composition(lines, family, figures, state):
    """The family's composition line is one the rule gives from the figures. Fewer than two components: the arm is
    'not run (precondition)' with its note line. Two or more: neither."""
    label = family + "9"
    line = one_line(lines, re.escape(label) + r" composition: .+", label + " composition line")
    allowed = compositions(family, figures)
    parts = [parts for parts in allowed if line == "%s composition: %s" % (label, ", ".join(parts) or "none")]
    if not parts:
        fail("%s: the composition line is not the one G13-1 gives from the figures (%s)" % (label, " or ".join(", ".join(p) or "none" for p in allowed)))
    parts, notes = parts[0], tails(lines, label + " note: ")
    precondition = not state["ran"] and state["reason"] == "precondition"
    if len(parts) >= 2:
        if precondition or notes:
            fail("%s: %d components are stacked, so the arm is not 'not run (precondition)' and has no note line (G13-1)" % (label, len(parts)))
    else:
        equal = {"bm25": family + "1", "terminology": family + "5"}
        want = "equals %s" % (equal.get(parts[0]) or parts[0][len("structure ("):-1]) if parts else "no component beyond the band"
        if not precondition or notes != [want]:
            fail("%s: with fewer than two components the record holds '%s: not run (precondition)' and '%s note: %s' (G13-1)" % (label, label, label, want))
    return parts


def mode_composition(args):
    usage = "composition <13 record> <13 json> <run record>... --numbers <json>..."
    lines, _, rows, entries, states, _ = selection_inputs(args, usage)
    figures = arm_figures(rows, entries, states, [arm for arm in ARMS if not arm.endswith("9")])
    found = ["%s9=%s" % (family, "+".join(check_composition(lines, family, figures, states[family + "9"])) or "none") for family in "VL"]
    print("ok composition %s" % " ".join(found))


def mode_selection(args):
    usage = "selection <13 record> <13 json> <run record>... --numbers <json>..."
    lines, files, rows, entries, states, sources = selection_inputs(args, usage)
    if any(not isinstance(row.get("kept"), bool) for row in rows.values()):
        fail("a row of the selection table lacks a boolean 'kept'")
    figures = arm_figures(rows, entries, states, ARMS)
    stacked = {family + "9": len(check_composition(lines, family, figures, states[family + "9"])) for family in "VL"}
    tracer = [found for found in files if hits(found, r"REF-B stability: .+")]
    if len(tracer) != 1:
        fail("exactly one of the given records must hold the 'REF-B stability:' line (the tracer record)")
    spread, stability = stability_of(tracer[0], "REF-B")
    if one_line(tracer[0], r"REF-B stability: .+") != stability:
        fail("the tracer record's 'REF-B stability:' line does not follow from its spread line")
    minimum = None if stability.endswith(": stable") else SPREAD_FACTOR * spread["recall_at_10"]
    at_selection = one_line(lines, r"REF-B stability at selection: .+", "REF-B stability at selection")
    m = re.fullmatch(r"REF-B stability at selection: unstable \(minimum gain ([0-9]+\.[0-9]+)\)", at_selection)
    if (minimum is None and at_selection != "REF-B stability at selection: stable") or (minimum is not None and (not m or Decimal(m.group(1)) != minimum)):
        fail("the 'REF-B stability at selection:' line does not follow from the tracer record (minimum gain %s)" % ("none" if minimum is None else minimum))
    kept = []
    for arm in ARMS:
        choice = field(lines, re.escape(arm) + r" selection: (kept|not kept \((?:rule 1|rule 2|rule 3|invalid|not run)\))", arm + " selection line")
        if (choice == "kept") is not rows[arm]["kept"]:
            fail("%s: the selection line and the number file disagree" % arm)
        if not states[arm]["ran"]:
            expected = "not kept (not run)"
        elif not states[arm]["valid"]:
            expected = "not kept (invalid)"
        else:
            own, count = figures[arm], stacked.get(arm, COMPONENTS.get(arm[1:]))
            reading = tails(sources[arm], arm + " vs REF-B recall_at_10: ")
            if len(reading) != 1:
                fail("%s: a run with valid=yes needs its one reading against REF-B" % arm)
            gain = own["mean_diff_recall_at_10"]
            if (reading[0] == "shown better" and not gain > 0) or (reading[0] == "shown worse" and not gain < 0):
                fail("%s: the reading against REF-B and the sign of mean_diff_recall_at_10 disagree" % arm)
            if not number(rows[arm].get("components")) or rows[arm]["components"] != count:
                fail("%s: the component count is not the one G13-1 gives (%s)" % (arm, count))
            rules = (
                reading[0] == "shown better" and (minimum is None or gain > minimum),
                own["worst_slice_diff"] >= -BAND,
                own["p50_ms"] <= BUDGET_P50 and own["p95_ms"] <= BUDGET_P95,
            )
            expected = "kept" if all(rules) else "not kept (rule %d)" % (rules.index(False) + 1)
        if choice != expected:
            fail("%s: the selection line is not the one G13-3 gives from its lines and figures (expected '%s selection: %s')" % (arm, arm, expected))
        if choice == "kept":
            kept.append(arm)
    confirmed, pending = candidates(lines)
    if confirmed not in pick(kept, rows):
        fail("the 'E1 confirmed' candidate is not the arm the selection order gives (%s)" % " or ".join(sorted(pick(kept, rows))))
    local = [arm for arm in kept if arm.startswith("L")]
    if pending not in pick(local, rows):
        fail("the 'E1 pending' candidate is not the L arm the selection order gives (%s)" % " or ".join(sorted(pick(local, rows))))
    print("ok selection kept=%s confirmed=%s pending=%s" % (",".join(kept) or "none", confirmed, pending))


def mode_calibration(args):
    need(args, 1, "calibration <13 record>", exact=True)
    lines = lines_of(args[0], "record")
    confirmed = candidates(lines)[0]
    subject = "V0" if confirmed == "none" else confirmed
    if one_line(lines, r"calibration subject: .+", "calibration subject") != "calibration subject: %s" % ("V0 (stand-in)" if confirmed == "none" else confirmed + " (candidate)"):
        fail("the calibration subject is not the 'E1 confirmed' candidate, or V0 when there is none")
    for pattern in (
        r"refusal switch during the run: false",
        r"split_mismatch rows: [0-9]+",
        r"similarity floor fit status: (?:calibrated|uncalibrated|insufficient_data)",
        r"calibration applied: no",
        r"shared thresholds file unchanged: yes",
        r"probe readings used: no",
    ):
        if len(hits(lines, pattern)) != 1 or len(hits(lines, pattern.split(":")[0] + ":.*")) != 1:
            fail("G13-4 needs exactly one line: " + pattern)
    cells = [line for _, line in prefixed(lines, "calibration cell ")]
    count = [line for _, line in prefixed(lines, "calibration cells:")]
    relative = [line for _, line in prefixed(lines, "calibration: not applicable")]
    if subject.startswith("L"):
        if relative != ["calibration: not applicable (relative scores)"] or cells or count:
            fail("an L subject has the line 'calibration: not applicable (relative scores)' and no cell line")
    else:
        well = hits(lines, r"calibration cell (\S+): fit (?:fitted|cap_not_met|no_separation|insufficient_data) cell (?:calibrated|failed_holdout|insufficient_data|uncalibrated)")
        if relative or len(count) != 1 or not re.fullmatch(r"calibration cells: [0-9]+", count[0]) or int(count[0].split(": ")[1]) != len(cells):
            fail("a V subject has 'calibration cells: <n>' with n cell lines, and no 'not applicable' line")
        if len(well) != len(cells) or len({line.split(": fit ")[0] for line in cells}) != len(cells):
            fail("a 'calibration cell <key>: fit <status> cell <status>' line is malformed or repeats a key")
        if any(" fit fitted " not in line and line.endswith((" cell calibrated", " cell failed_holdout")) for line in cells):
            fail("a cell reads calibrated or failed_holdout without a fitted threshold")
    print("ok calibration subject=%s cells=%d" % (subject, len(cells)))


# ---- G17, G18 (plan 18) -----------------------------------------------------------------------------------------------------


def customer_data(row):
    """The last customer-data line of a row in the egress register's decisions log, and its status."""
    prefix = row + " customer data:"
    log = [line for _, line in prefixed(register(EGRESS), prefix)]
    for line in log:
        m = re.fullmatch(r" (allowed|refused|pending) \(" + DATE + r"\)( opt-out confirmed " + DATE + ")?", line[len(prefix):])
        if not m or bool(m.group(2)) is not (row == "E1" and m.group(1) == "allowed"):
            fail("the egress register holds a malformed '%s' line (E1 reads 'allowed' only with 'opt-out confirmed <date>')" % prefix)
    if not log:
        fail("the egress register's decisions log has no '%s' line" % prefix)
    return log[-1], log[-1][len(prefix) + 1:].split(" ")[0]


def copied_customer_data(lines, rows):
    status = {}
    for row in rows:
        last, status[row] = customer_data(row)
        if [line for _, line in prefixed(lines, row + " customer data:")] != [last]:
            fail("the record's '%s customer data:' line is not the last one of the egress register's decisions log" % row)
    return status


def evaluation_use(row):
    """The last evaluation-use line of a row in the egress register's decisions log (None when it has none), and whether it reads allowed."""
    prefix = row + " evaluation use:"
    log = [line for _, line in prefixed(register(EGRESS), prefix)]
    for line in log:
        if not re.fullmatch(r" (allowed|refused) \(" + DATE + r"\)", line[len(prefix):]):
            fail("the egress register holds a malformed '%s' line" % prefix)
    return (log[-1], log[-1].startswith(prefix + " allowed ")) if log else (None, False)


def mode_egress(args):
    usage = "egress <record> <ROW>... [--arms <LABEL>...] [--no-customer-data <ROW>...]"
    need(args, 2, usage)
    groups, current = {"rows": [], "--arms": None, "--no-customer-data": None}, "rows"
    for arg in args[1:]:
        if arg in ("--arms", "--no-customer-data"):
            if groups[arg] is not None:
                fail("usage: " + usage)
            groups[arg], current = [], arg
        else:
            groups[current].append(arg)
    rows, labels, public = groups["rows"], groups["--arms"], groups["--no-customer-data"]
    if not rows or labels == [] or public == [] or any(not re.fullmatch(r"E[0-9]+", row) for row in rows + (public or [])) or set(public or []) - set(rows):
        fail("usage: " + usage)
    labels, public = labels or [], public or []
    lines, closed = lines_of(args[0], "record"), []
    for row in rows:
        last, allowed = evaluation_use(row)
        if [line for _, line in prefixed(lines, row + " evaluation use:")] != ([last] if last else []):
            fail("the record's '%s evaluation use:' line is not the last one of the egress register's decisions log" % row)
        closed += [] if allowed else [row]
    ran = [label for label in map(label_of, labels) if prefixed(lines, label + " run: ")]
    if closed and not labels:
        fail("%s: the egress register does not read 'evaluation use: allowed' (R0-4)" % ", ".join(closed))
    if closed and ran:
        fail("%s ran although %s does not read 'evaluation use: allowed' in the egress register (R0-4)" % (", ".join(ran), ", ".join(closed)))
    for row in public:
        last, status = customer_data(row)
        if status != "refused":
            fail("%s: the egress register does not read 'customer data: refused'; a host that receives public documents and evaluation items only carries that line (R0-4, G08-3)" % row)
        if [line for _, line in prefixed(lines, row + " customer data:")] != [last]:
            fail("the record's '%s customer data:' line is not the last one of the egress register's decisions log" % row)
    print("ok egress %s%s%s" % (" ".join(rows), " (not allowed: %s; no listed arm ran)" % ", ".join(closed) if closed else "", " (no customer data: %s)" % ", ".join(public) if public else ""))


def mode_candidate(args):
    need(args, 3, "candidate <18 record> <17 record> <14 record>", exact=True)
    lines, source, answers = lines_of(args[0], "record"), lines_of(args[1], "candidate record"), lines_of(args[2], "answers record")
    confirmed, pending = candidates(source)
    status = copied_customer_data(lines, ("E1", "E3", "E4"))
    expected = "none" if status["E3"] != "allowed" or status["E4"] != "allowed" else confirmed if status["E1"] == "allowed" else pending
    candidate = field(lines, r"candidate for the scorecard: " + CAND, "candidate for the scorecard")
    if candidate.startswith("V") and status["E1"] != "allowed":
        fail("a V arm is the candidate while the E1 row does not read 'customer data: allowed' (D-28)")
    if candidate != expected:
        fail("the candidate does not follow from the candidate record and the egress register (expected %s)" % expected)
    adopted = expected != "none" and one_line(answers, r"prompt with notice: (adopted|not adopted \(.+\))", "prompt with notice") == "prompt with notice: adopted"
    prompt = "with the approved prompt (sha256 %s)" % field(answers, r"prompt sha256: ([a-f0-9]{64}) length=[0-9]+", "prompt sha256") if adopted else "deployment default"
    if one_line(lines, r"candidate prompt: .+", "candidate prompt") != "candidate prompt: " + prompt:
        fail("the 'candidate prompt:' line does not follow from the prompt rule, the prompt hash and the candidate")
    print("ok candidate %s" % expected)


def recorded_gates_hash(lines, what):
    """The last 'gates file sha256:' line of a record counts (an amendment adds a new one)."""
    named = [line for _, line in prefixed(lines, "gates file sha256:")]
    m = re.fullmatch(r"gates file sha256: ([a-f0-9]{64})", named[-1]) if named else None
    if not m:
        fail("%s: the last 'gates file sha256: <64 hex>' line is missing or malformed" % what)
    return m.group(1)


def gates_hash(lines):
    plan = sha256_file(os.path.join(ctx()["root"], ctx()["gates"]))
    if recorded_gates_hash(lines, "record") != plan:
        fail("the record's 'gates file sha256:' is not the hash of the gates file")
    return plan


def ledger_lines(plan):
    mine = []
    for number_, line in enumerate(lines_of(os.path.join(ctx()["root"], LEDGER), "ledger"), 1):
        try:
            entry = json.loads(line) if line.strip() else None
        except ValueError:
            fail("ledger line %d is not JSON" % number_)
        if isinstance(entry, dict) and entry.get("plan_sha256") == plan:
            mine.append(entry)
    return mine


def scorecard_state(lines):
    choice = field(lines, r"owner choice: (read now|later arm first: .+|stop) \(" + DATE + r"\)", "owner choice")
    candidate = field(lines, r"candidate for the scorecard: " + CAND, "candidate for the scorecard")
    log, answers = register(EGRESS), []
    for role, row in ROLES.items():
        tail = r" real-item evaluation \(%s\): (allowed|refused|not decided) \(%s\)" % (role, DATE)
        last = [line for line in log if re.match(r"E[0-9] real-item evaluation \(%s\):" % role, line)]
        if not last or not whole(row + tail).match(last[-1]):
            fail("the egress register's decisions log has no well-formed last line for the role '%s'" % role)
        if [lines[index] for index in form_rows(lines, re.compile(r"E[0-9] real-item evaluation \(%s\):" % role), "a real-item line of the role '%s'" % role)] != [last[-1]]:
            fail("the record's real-item line for the role '%s' is not the last one of the egress register's decisions log" % role)
        answers.append(whole(row + tail).match(last[-1]).group(1))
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
    plan = gates_hash(lines)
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
    if any(prefixed(lines, label + " run: ") for label in READS):
        fail("no read applies, but the record holds a read line")
    if ledger_lines(plan):
        fail("no read applies, but the ledger holds a line for this registration")
    if data is not None and (not isinstance(data, dict) or data.get("read") is not False or data.get("verdict") != ("no_gain" if no_candidate else None)):
        fail("the number file must say read: false and the verdict of the state line")
    print("ok scorecard %s: %s" % (sub, expected))


def mode_ledger(args):
    if len(args) not in (2, 3) or args[0] not in ("before", "after") or "" in args or (args[0] == "after") is not (len(args) == 3):
        fail("usage: ledger before <18 record> | ledger after <18 record> <18 json>")
    lines = lines_of(args[1], "record")
    mine = ledger_lines(gates_hash(lines))
    if args[0] == "before":
        if mine:
            fail("the ledger already holds %d line(s) for this registration" % len(mine))
        print("ok ledger before: no line for this registration")
        return
    print("ok ledger after: %d lines" % ledger_after(lines, json_of(args[2]), mine))


def ledger_after(lines, data, mine):
    """S-6: the ledger lines of this registration are exactly one per read of the record and the number file, each as
    the rule states it, and their count is the record's. Returns the count."""
    ran = match_rows(lines, data.get("reads") if isinstance(data, dict) else None, READS, "reads")
    expected = {state["id"]: label for label, state in ran.items()}
    if not ran or len(expected) != len(ran) or sorted(str(entry.get("run_id")) for entry in mine) != sorted(expected):
        fail("the ledger lines of this registration are not exactly one per read of the record and the number file")
    for entry in mine:
        k2 = expected[entry["run_id"]].endswith(".K2")
        if entry.get("golden_set") != "private" or entry.get("registered") is not True or entry.get("split") != "test" or str(entry.get("config_name", "")).endswith(".benchmark") is not k2:
            fail("a ledger line of this registration is not private, registered, test, or its config_name does not fit its read")
        if list(entry) != sorted(entry) or not isinstance(entry.get("used_at"), str) or not entry["used_at"]:
            fail("a ledger line of this registration has unsorted keys or no used_at")
    if int(field(lines, r"ledger lines appended: ([0-9]+)", "ledger lines appended")) != len(mine):
        fail("'ledger lines appended:' differs from the %d line(s) the ledger holds for this registration" % len(mine))
    return len(mine)


def latency_limits(lines):
    """S-5, G17-4: the text-chat budgets, and the limit an amendment added to the gates file before the read. The
    amendment paragraph carries the words 'S-5 latency limit: p50 <n> ms p95 <n> ms' (the last ones count), and the
    record's line 'latency limit registered:' carries the same two numbers, or 'none (budgets apply)' without them."""
    words = re.findall(r"S-5 latency limit: p50 ([0-9]+) ms p95 ([0-9]+) ms", "\n".join(lines_of(os.path.join(ctx()["root"], ctx()["gates"]), "gates file")))
    expected = "latency limit registered: " + ("p50 %s ms p95 %s ms" % words[-1] if words else "none (budgets apply)")
    if one_line(lines, r"latency limit registered: .+", "latency limit registered") != expected:
        fail("the 'latency limit registered:' line is not what the gates file registers (expected '%s'; G17-4: a limit counts only once an amendment has added it)" % expected)
    return [(BUDGET_P50, BUDGET_P95)] + [(int(p50), int(p95)) for p50, p95 in words[-1:]]


def mode_verdict(args):
    need(args, 3, "verdict <18 record> <18 json> <07 record>", exact=True)
    lines, data, tracer = lines_of(args[0], "record"), json_of(args[1]), lines_of(args[2], "tracer record")
    if not isinstance(data, dict) or data.get("read") is not True:
        fail("the number file does not say read: true")
    one_line(lines, r"S-0: pass")
    rule = {name: field(lines, re.escape(name) + r": (pass|fail(?: \(.+\))?|not applicable \(.+\))", name) for name in RULES}
    ship = field(lines, r"ship_check vs REF-B: (exit 0|exit 1|not run \((?:S-1|invalid read)\))", "ship_check vs REF-B")
    verdict = field(lines, r"scorecard verdict: (better|no_gain)", "scorecard verdict")
    state = {label: check_arm(lines, label) for label in READS}
    valid = state["CAND.K1"]["valid"] and state["REF-B.K1"]["valid"]
    result = data.get("ship_check", {}).get("vs_ref_b") if isinstance(data.get("ship_check"), dict) else None
    if (rule["S-2"] == "pass") is not (ship == "exit 0"):
        fail("'S-2: pass' and 'ship_check vs REF-B: exit 0' go together")
    if ship.startswith("exit"):
        if not valid or rule["S-1"] != "pass":
            fail("the ship check ran although S-1 does not pass or a K1 read is not valid")
        if not isinstance(result, dict) or result.get("exit_code") != int(ship[-1]) or result.get("passed") is not (ship == "exit 0"):
            fail("the ship check exit on the record is not the result in the number file")
    elif not ((ship == "not run (invalid read)" and not valid) or (ship == "not run (S-1)" and rule["S-1"] != "pass")):
        fail("the 'ship_check vs REF-B: not run' reason does not fit S-1 and the validity of the K1 reads")
    spread, stability = stability_of(tracer, "REF-B")
    if one_line(tracer, r"REF-B stability: .+", "REF-B stability (tracer record)") != stability:
        fail("the tracer record's 'REF-B stability:' line does not follow from its spread line")
    if stability.endswith(": stable"):
        s2s = "not applicable (REF-B stable)"
    else:
        delta = result.get("target_delta") if ship.startswith("exit") else None
        s2s = "pass" if number(delta) and delta > SPREAD_FACTOR * spread["recall_at_10"] else "fail"
    if rule["S-2s"] != s2s:
        fail("the S-2s line does not follow from the tracer record and the ship check result (expected 'S-2s: %s')" % s2s)
    k2 = [state[label] for label in READS if label.endswith(".K2")]
    no_file = all(not s["ran"] and s["reason"] == "precondition" for s in k2)
    read = state["CAND.K2"]["valid"] and state["REF-B.K2"]["valid"]
    if no_file is not (rule["K2"] == "not applicable (no fit)") or rule["K2"].startswith("not applicable") is not no_file:
        fail("'K2: not applicable (no fit)' and three K2 reads 'not run (precondition)' go together")
    if not no_file and (rule["K2"] == "fail (not read)") is read:
        fail("'K2: fail (not read)' holds exactly when a K2 read of the candidate or of REF-B did not run or is not valid")
    # The lines of S-3, S-4, S-5, S-6, K2 and K3 follow from numbers (amendment paragraph 15). The figures stand in the
    # entries of the number file's 'reads', which equal the run lines; a figure that could not be read is left out, and
    # its rule then does not pass.
    reads = data.get("reads")
    match_rows(lines, reads, READS, "reads")
    entries = {row["label"]: row for row in reads}

    def figures(label, names, rate=True):
        row = entries.get(label) if state[label]["valid"] else None
        if row is None or any(name not in row for name in names):
            return None
        if any(not number(row[name]) or row[name] < 0 or (rate and row[name] > 1) for name in names):
            fail("%s: a figure of its entry under 'reads' is no number inside its range (%s)" % (label, ", ".join(names)))
        return [Decimal(row[name]) for name in names]

    def follows(name, holds, what):
        if (rule[name] == "pass") is not holds:
            fail("the %s line does not follow from the figures (%s): expected %s" % (name, what, "'%s: pass'" % name if holds else "a line that does not pass"))

    cand, refb = figures("CAND.K1", K1_ANSWERS + ["invalid_citation_rate"]), figures("REF-B.K1", K1_ANSWERS)
    follows("S-3", cand is not None and refb is not None and all(ours >= theirs - BAND for ours, theirs in zip(cand, refb)) and cand[2] == 0,
            "the candidate's mean faithfulness and answer_relevance on K1 not below REF-B's by more than 0.02, and its invalid_citation_rate 0")
    cand, refb = figures("CAND.K1", ["false_answer_rate_no_answer"]), figures("REF-B.K1", ["false_answer_rate_no_answer"])
    s4 = cand is not None and (cand[0] <= FALSE_ANSWER_MAX or (refb is not None and cand[0] <= refb[0] + BAND))
    follows("S-4", s4, "the candidate's false-answer rate on category:no_answer at most 0.05, or not above REF-B's by more than 0.02")
    limits, cand = latency_limits(lines), figures("CAND.K1", ["p50_ms", "p95_ms"], rate=False)
    if cand is not None and cand[0] > cand[1]:
        fail("CAND.K1: p50_ms is above p95_ms in its entry under 'reads'")
    follows("S-5", cand is not None and any(cand[0] <= p50 and cand[1] <= p95 for p50, p95 in limits),
            "the candidate's p50_ms and p95_ms of the K1 read inside 1000 and 2000 ms, or inside the limit the gates file registers")
    try:
        ledger_after(lines, data, ledger_lines(gates_hash(lines)))
        s6 = True
    except Fail:
        s6 = False
    follows("S-6", s6, "the check 'ledger after' on the record, the number file and the ledger")
    if read:
        cand, refb = figures("CAND.K2", K2_HIGHER + [K2_LOWER]), figures("REF-B.K2", K2_HIGHER + [K2_LOWER])
        follows("K2", cand is not None and refb is not None and all(ours >= theirs - BAND for ours, theirs in zip(cand[:3], refb[:3])) and cand[3] <= refb[3] + BAND,
                "the candidate's mean recall_at_5, recall_at_10 and mrr on the benchmark file not below REF-B's by more than 0.02, and its false_refusal_rate not above by more than 0.02")
    reasons = result.get("reasons") if isinstance(result, dict) else None
    if ship.startswith("exit") and (not isinstance(reasons, list) or any(not isinstance(code, str) for code in reasons) or bool(reasons) is (ship == "exit 0")):
        fail("the number file's ship_check.vs_ref_b.reasons is the list of the tool's reason codes: empty with exit 0, at least one with exit 1")
    follows("K3", s4 and ship.startswith("exit") and NO_ANSWER_REGRESSION not in reasons,
            "S-4 holds and the ship check ran without the reason code %s" % NO_ANSWER_REGRESSION)
    failing = [name for name in RULES if rule[name] != "pass" and not (name in ("S-2s", "K2") and rule[name].startswith("not applicable"))]
    failing = failing if valid else ["R0-7"] + failing
    if (verdict == "better") is not (not failing):
        fail("the verdict is not what the rule lines give (rules that do not pass: %s)" % (", ".join(failing) or "none"))
    if hits(lines, r"failing rules: .+") != (["failing rules: " + ", ".join(failing)] if failing else []):
        fail("the 'failing rules:' line must name exactly: %s" % (", ".join(failing) or "(no such line with 'better')"))
    if data.get("verdict") != verdict:
        fail("the number file's verdict differs from the record's")
    print("ok verdict %s" % verdict)


# ---- G19, G20 ---------------------------------------------------------------------------------------------------------------


def mode_settings(args):
    need(args, 2, "settings <19 record> <18 record>", exact=True)
    lines, scorecard = lines_of(args[0], "record"), lines_of(args[1], "scorecard record")
    better = field(scorecard, r"scorecard verdict: (better|no_gain)", "scorecard verdict (plan 18 record)") == "better" and not hits(scorecard, r"scorecard read: .+")
    candidate = field(scorecard, r"candidate for the scorecard: " + CAND, "candidate for the scorecard (plan 18 record)")
    hosted = customer_data("E1")[1] == "allowed"
    proposed = field(lines, r"proposed settings: (candidate values|general configuration \((?:reference \(b\) values|reference \(a\) values|owner to choose)\))", "proposed settings")
    values = [proposed.replace("general configuration (", "").rstrip(")")]
    decided = [line for _, line in prefixed(lines, "settings decided:")]
    recorded = [line for _, line in prefixed(lines, "owner decision recorded")]
    if decided or recorded:
        values.append(field(lines, r"settings decided: (candidate values|reference \(b\) values|reference \(a\) values|none) \(" + DATE + r"\)", "settings decided"))
        if len(recorded) != 1 or not re.fullmatch(r"owner decision recorded: " + DATE, recorded[0]):
            fail("'settings decided:' goes with exactly one line 'owner decision recorded: <date>'")
    for value in values:
        if value == "candidate values" and not better:
            fail("candidate values are written only after 'scorecard verdict: better' from a read")
        if (value == "reference (b) values" or (value == "candidate values" and candidate.startswith("V"))) and not hosted:
            fail("settings with the hosted reranker need the E1 row at 'customer data: allowed' (D-28)")
    if any(squash(line).startswith("third party e") or begins(line, "third party e") for line in lines):
        fail("the decision per third party is the copied '<row> customer data:' line of the egress register (G01-2, G19-1), in no other form")
    needs_e1 = any(value == "reference (b) values" or (value == "candidate values" and candidate.startswith("V")) for value in values)
    copied_customer_data(lines, ("E3", "E4") + (("E1",) if needs_e1 or prefixed(lines, "E1 customer data:") else ()))
    print("ok settings proposed=%s decided=%s" % (values[0], values[1] if len(values) == 2 else "not yet"))


def mode_version(args):
    need(args, 3, "version <19 record> <18 record> <16 record>", exact=True)
    lines, scorecard = lines_of(args[0], "record"), lines_of(args[1], "scorecard record")
    real = "unread" if hits(scorecard, r"scorecard read: not read \(.+\)") else field(lines_of(args[2], "real-set record"), r"verdict file sha256: ([a-f0-9]{64})", "verdict file sha256")[:12]
    expected = "scorecard version in force: gates %s real-set %s verdict %s" % (
        recorded_gates_hash(scorecard, "plan 18 record")[:12],
        real,
        field(scorecard, r"scorecard verdict: (better|no_gain)", "scorecard verdict (plan 18 record)"),
    )
    if one_line(lines, r"scorecard version in force: .+", "scorecard version line") != expected:
        fail("the version line does not equal its sources (expected '%s')" % expected)
    print("ok version")


def preconditions(lines):
    status = {"P%d" % n: field(lines, "P%d %s: (met|not met) \\(.+\\)" % (n, name), "P%d line" % n) for n, name in enumerate(P_NAMES, 1)}
    licence = [line for _, line in prefixed(register(LICENCE), "C1 go-live precondition:")]
    if not licence or not re.fullmatch(r"C1 go-live precondition: (met|not met) \(" + DATE + r"\)", licence[-1]):
        fail("the licence register has no well-formed last line 'C1 go-live precondition: <met|not met> (<date>)'")
    if [line for _, line in prefixed(lines, "C1 go-live precondition:")] != [licence[-1]]:
        fail("the record's C1 line is not the last one of the licence register")
    if status["P1"] != licence[-1].split(": ")[1].split(" (")[0]:
        fail("P1 does not read what the C1 line of the licence register reads")
    open_gaps = []
    for site in SITE_IDS:
        state = field(lines, re.escape(site) + r": (in place|gap: .+)", site + " line")
        closed = hits(lines, re.escape(site) + r" disposition: (?:closed by [A-Z][A-Za-z0-9-]* \(.+\)|phase 8 checklist \(owner, " + DATE + r"\)|phase 9 request [0-9]+ \(owner, " + DATE + r"\))")
        if len(prefixed(lines, site + " disposition:")) != len(closed) or len(closed) > 1 or (closed and state == "in place"):
            fail("%s: at most one disposition line, in one of its three forms, and only for a gap (G20-1)" % site)
        by_rule = re.match(re.escape(site) + r" disposition: closed by (\S+) \(", closed[0]) if closed else None
        if by_rule and site not in SITE_RULES.get(by_rule.group(1), []):
            fail("%s: 'closed by %s' names no rule whose subject covers a gap of this requirement (G20-1, G02-2: G04-1 and G04-2 close a gap of SITE-02, G04-3 one of SITE-07, G06-4 one of SITE-04, SITE-05 or SITE-07)" % (site, by_rule.group(1)))
        open_gaps += [site] * (state != "in place" and not closed)
    if open_gaps and status["P6"] == "met":
        fail("P6 reads 'met' although %s is a gap without a disposition line (G20-1)" % ", ".join(open_gaps))
    unmet = [key for key in status if status[key] != "met"]
    expected = "go-live preconditions: " + ("not met: " + ", ".join(unmet) if unmet else "all met")
    if one_line(lines, r"go-live preconditions: .+", "go-live preconditions line") != expected:
        fail("the summary line does not follow from the six lines (expected '%s')" % expected)
    return not unmet, expected


def mode_preconditions(args):
    need(args, 1, "preconditions <20 record>", exact=True)
    print("ok preconditions: %s" % preconditions(lines_of(args[0], "record"))[1][len("go-live preconditions: "):])


def mode_oneway(args):
    need(args, 3, "oneway <20 record> <19 record> <address>", exact=True)
    lines, decision = lines_of(args[0], "record"), lines_of(args[1], "decision record")
    if not re.fullmatch(r"https://[a-z0-9.-]+", args[2]):
        fail("the address is not of the form https://<host>")
    met = preconditions(lines)[0]
    go = field(lines, r"owner go: (apply and move|apply only|move only|neither) \(" + DATE + r"\)", "owner go")
    finished = field(lines, r"v5\.0 live checks on the deployment: (finished|open) \(" + DATE + r"\)", "v5.0 live checks") == "finished"
    settings = [line for _, line in prefixed(decision, "settings decided:")]
    decided = len(settings) == 1 and bool(re.fullmatch(r"settings decided: (?:candidate values|reference \(b\) values|reference \(a\) values) \(" + DATE + r"\)", settings[0]))
    decided = decided and len(hits(decision, r"owner decision recorded: " + DATE)) == 1
    common = ["preconditions not met"] * (not met) + ["v5.0 live checks open"] * (not finished) + ["settings not decided"] * (not decided)
    done = []
    for family, made, nothing, wanted, other in (
        ("applied", r"applied: decided settings \([0-9]+ variables\)", "applied: nothing (%s)", "apply only", "owner go: move only"),
        ("address", "address: moved to " + re.escape(args[2]), "address: not moved (%s)", "move only", "owner go: apply only"),
    ):
        line = one_line(lines, family + r": .+", "'%s:' line" % family)
        reasons = common + (["owner go: neither"] if go == "neither" else [] if go in ("apply and move", wanted) else [other])
        if reasons and line not in [nothing % reason for reason in reasons]:
            fail("'%s' is not allowed: the record shows %s" % (line, "; ".join(reasons)))
        if not reasons and not whole(made).match(line):
            fail("every condition of G20-4 holds for '%s': the line records the step, or the plan waits for the owner" % family)
        done += [family] * (not reasons)
    print("ok oneway done=%s" % (",".join(done) or "nothing"))


# ---- calc: numbers and dates of record lines and number files -------------------------------------------------------------------


def calc_value(text, what):
    if re.fullmatch(DATE, text):
        return Decimal(date_of(text).toordinal())
    if re.fullmatch(r"[+-]?[0-9]+(\.[0-9]+)?", text):
        return Decimal(text)
    fail("calc: %s is neither a number nor a date: '%s'" % (what, text))


def calc_json(data, where, what):
    """A number at a path: keys separated by '/'; 'name=value' takes the one entry of an array whose 'name' is that
    text; a last part '@count', '@sum:<field>', '@min:<field>' or '@max:<field>' reads an array of objects."""
    parts = [part for part in where.split("/") if part not in ("", ".")]
    for at, part in enumerate(parts):
        m = re.fullmatch(r"@(count|sum|min|max)(?::([A-Za-z0-9_]+))?", part)
        if m:
            if at != len(parts) - 1 or not isinstance(data, list) or (m.group(1) == "count") is bool(m.group(2)):
                fail("calc: %s: '%s' reads an array, as the last part of the path" % (what, part))
            if m.group(1) == "count":
                return Decimal(len(data))
            values = [entry.get(m.group(2)) if isinstance(entry, dict) else None for entry in data]
            if not values or any(not number(value) for value in values):
                fail("calc: %s: the array is empty or an entry has no number '%s'" % (what, m.group(2)))
            return {"sum": sum, "min": min, "max": max}[m.group(1)](Decimal(value) for value in values)
        if "=" in part:
            name, _, wanted = part.partition("=")
            found = [entry for entry in data if isinstance(entry, dict) and entry.get(name) == wanted] if isinstance(data, list) else []
            if len(found) != 1:
                fail("calc: %s: not exactly one entry with %s" % (what, part))
            data = found[0]
        else:
            data = data.get(part) if isinstance(data, dict) else None
    if not number(data):
        fail("calc: %s: no number at '%s'" % (what, where))
    return Decimal(data)


def wilson(part, total, sign):
    """A bound of the 95% Wilson score interval of part / total (G16-1)."""
    if part != part.to_integral_value() or total != total.to_integral_value() or total < 1 or not 0 <= part <= total:
        fail("calc: a Wilson interval takes whole numbers with 0 <= part <= total and total >= 1")
    share, z2 = part / total, WILSON_Z * WILSON_Z
    half = WILSON_Z * (share * (1 - share) / total + z2 / (4 * total * total)).sqrt()
    return (share + z2 / (2 * total) + sign * half) / (1 + z2 / total)


CALC_FUNCTIONS = {"abs": (1, abs), "wilson_low": (2, lambda part, total: wilson(part, total, -1)), "wilson_high": (2, lambda part, total: wilson(part, total, 1))}


def calc_eval(node, names):
    """Arithmetic on numbers, comparisons, 'and', 'or', 'not' on their results, and the three functions. Nothing else."""
    if isinstance(node, ast.Constant) and type(node.value) in (int, float):
        return Decimal(repr(node.value))
    if isinstance(node, ast.Call):
        if not isinstance(node.func, ast.Name) or node.func.id not in CALC_FUNCTIONS or node.keywords:
            fail("calc: unsupported expression (the functions are %s)" % ", ".join(sorted(CALC_FUNCTIONS)))
        count, function = CALC_FUNCTIONS[node.func.id]
        values = [calc_eval(value, names) for value in node.args]
        if len(values) != count or any(isinstance(value, bool) for value in values):
            fail("calc: %s takes %d number(s)" % (node.func.id, count))
        return function(*values)
    if isinstance(node, ast.Name):
        if node.id not in names:
            fail("calc: unknown name '%s'" % node.id)
        return names[node.id]
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.USub, ast.UAdd, ast.Not)):
        value = calc_eval(node.operand, names)
        if isinstance(value, bool) is not isinstance(node.op, ast.Not):
            fail("calc: 'not' takes a comparison, a sign takes a number")
        return (not value) if isinstance(node.op, ast.Not) else -value if isinstance(node.op, ast.USub) else value
    if isinstance(node, ast.BinOp) and isinstance(node.op, (ast.Add, ast.Sub, ast.Mult, ast.Div)):
        left, right = calc_eval(node.left, names), calc_eval(node.right, names)
        if isinstance(left, bool) or isinstance(right, bool):
            fail("calc: arithmetic takes numbers")
        if isinstance(node.op, ast.Div):
            if right == 0:
                fail("calc: division by zero")
            return left / right
        return left + right if isinstance(node.op, ast.Add) else left - right if isinstance(node.op, ast.Sub) else left * right
    if isinstance(node, ast.BoolOp):
        values = [calc_eval(value, names) for value in node.values]
        if any(not isinstance(value, bool) for value in values):
            fail("calc: 'and' and 'or' take comparisons")
        return all(values) if isinstance(node.op, ast.And) else any(values)
    if isinstance(node, ast.Compare):
        values, result = [calc_eval(node.left, names)] + [calc_eval(value, names) for value in node.comparators], True
        for op, left, right in zip(node.ops, values, values[1:]):
            if isinstance(left, bool) is not isinstance(right, bool) or (isinstance(left, bool) and not isinstance(op, (ast.Eq, ast.NotEq))):
                fail("calc: a comparison takes two numbers, or '==' and '!=' two comparisons")
            if isinstance(op, ast.Eq):
                result = result and left == right
            elif isinstance(op, ast.NotEq):
                result = result and left != right
            elif isinstance(op, ast.Lt):
                result = result and left < right
            elif isinstance(op, ast.LtE):
                result = result and left <= right
            elif isinstance(op, ast.Gt):
                result = result and left > right
            elif isinstance(op, ast.GtE):
                result = result and left >= right
            else:
                fail("calc: unsupported comparison")
        return result
    fail("calc: unsupported expression")


def mode_calc(args):
    usage = "calc (--line|--first|--last <NAMES> <file> <PATTERN> | --count|--distinct <NAME> <file> <PATTERN> | --json <NAME> <json> <PATH>)... --assert <EXPR>..."
    if "--assert" not in args or "" in args:
        fail("usage: " + usage)
    cut = args.index("--assert")
    sources, checks = args[:cut], args[cut + 1:]
    if not checks or len(sources) % 4 or not sources:
        fail("usage: " + usage)
    names, texts = {}, {}

    def bind(name, value, text):
        if not re.fullmatch(r"[a-z][a-z0-9_]*", name) or name in ("and", "or", "not") or name in CALC_FUNCTIONS or name in names:
            fail("calc: a name is lower-case letters, digits and '_', and is given once: '%s'" % name)
        names[name], texts[name] = value, text

    def filled(text):
        """A pattern or path with %{name} put in place by the text an earlier source gave."""
        for name in re.findall(r"%\{([a-z][a-z0-9_]*)\}", text):
            if name not in texts:
                fail("calc: %%{%s} names no earlier source" % name)
        return text

    for kind, wanted, source, where in zip(sources[0::4], sources[1::4], sources[2::4], sources[3::4]):
        if kind == "--json":
            where = re.sub(r"%\{([a-z][a-z0-9_]*)\}", lambda m: texts[m.group(1)], filled(where))
            value = calc_json(json_of(source), where, wanted)
            bind(wanted, value, str(value))
            continue
        if kind not in ("--line", "--first", "--last", "--count", "--distinct"):
            fail("usage: " + usage)
        pattern = re.sub(r"%\{([a-z][a-z0-9_]*)\}", lambda m: re.escape(texts[m.group(1)]), filled(where))
        text = lines_of(source)
        found = hits(text, pattern)
        if kind == "--count":
            bind(wanted, Decimal(len(found)), str(len(found)))
            continue
        if kind == "--distinct":
            if whole(pattern).groups < 1:
                fail("calc: --distinct needs a pattern with a group: %s" % pattern)
            different = {whole(pattern).match(line).group(1) for line in found}
            bind(wanted, Decimal(len(different)), str(len(different)))
            continue
        if kind == "--line" and len(found) == 1:
            alone(text, pattern, found)
        pairs = [item.partition("=") for item in wanted.split(",")]
        defaults = [default if equals else None for _, equals, default in pairs]
        if whole(pattern).groups != len(pairs):
            fail("calc: the pattern has %d groups for %d names: %s" % (whole(pattern).groups, len(pairs), wanted))
        if not found or (kind == "--line" and len(found) != 1):
            if found or None in defaults:
                fail("calc: %s: found %d line(s): %s" % (wanted, len(found), pattern))
            groups = defaults
        else:
            taken = whole(pattern).match(found[0] if kind != "--last" else found[-1]).groups()
            groups = [default if text is None else text for text, default in zip(taken, defaults)]
        for (name, _, _), text in zip(pairs, groups):
            if text is None:
                fail("calc: %s: its group took part in no match" % name)
            bind(name, calc_value(text, name), text)
    for check in checks:
        try:
            tree = ast.parse(check, mode="eval")
        except SyntaxError:
            fail("calc: not an expression: %s" % check)
        result = calc_eval(tree.body, names)
        if result is not True:
            used = sorted({node.id for node in ast.walk(tree) if isinstance(node, ast.Name) and node.id in texts})
            if not isinstance(result, bool):
                fail("calc: an assertion is a comparison: %s" % check)
            fail("calc: does not hold: %s (%s)" % (check, ", ".join("%s=%s" % (name, texts[name]) for name in used)))
    print("ok calc (%d assertions)" % len(checks))


# ---- G01-1, G15-1: the licence register ---------------------------------------------------------------------------------------------

USE_HEAD = re.compile(r"\s*([A-Za-z]+[0-9]+)\s*:\s*use\s*:", re.I)
USE_LINE = re.compile(r"([A-Z][0-9]+): use: (yes|no|yes with condition) \((" + DATE + r")\)(" + TRAINING + r")?\Z")


def use_lines(lines, what):
    """The '<row id>: use:' lines of a file by row, in order. A line that begins like one and is not in the form fails."""
    found, record = {}, not is_register(lines)
    for number_, line in enumerate(lines, 1):
        if USE_HEAD.match(line) or (record and any(USE_HEAD.match(form) for form in nf(line)[0])):
            m = USE_LINE.match(sound(line))
            if not m or (m.group(4) and m.group(2) != "yes with condition"):
                fail("%s, line %d: not in the form '<row id>: use: <yes|no|yes with condition> (<date>)' (the ending '%s' only after 'yes with condition')" % (what, number_, TRAINING.strip()))
            found.setdefault(m.group(1), []).append(line)
    return found


def licence_rows(lines, strict=True):
    """The cell 'Decision and status' of every row of the licence register's tables. A row that cannot be read fails,
    or is left out when the text is an earlier version of the register (strict=False)."""
    status, column, width = {}, None, None
    for line in lines:
        if not line.startswith("|"):
            continue
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if cells[0] == "#":
            if "Decision and status" not in cells:
                if strict:
                    fail("a table of the licence register has no column 'Decision and status'")
                column = None
                continue
            column, width = cells.index("Decision and status"), len(cells)
        elif re.fullmatch(r"[A-Z][0-9]+", cells[0]):
            if column is None or len(cells) != width or cells[0] in status or not cells[column].startswith(("use:", "not used:")):
                if strict:
                    fail("the licence register's row %s cannot be read (cells, a repeated id, or a status that begins neither 'use:' nor 'not used:')" % cells[0])
                continue
            status[cells[0]] = cells[column]
    return status


def closed_at_gates():
    """Rows the licence register marks 'not used:' as the gates commit holds it. G01-1: a closed row is opened only by
    rewriting the row after a new reading of the primary page; the rewritten row counts from the amendment that names
    the reading, so an edit of the cell alone opens nothing."""
    out = git("show", "%s:%s/%s" % (force_commit(), ctx()["phase"], LICENCE))
    if out.returncode != 0:
        return set()
    return {row for row, cell in licence_rows(out.stdout.split("\n"), strict=False).items() if cell.startswith("not used:")}


def licence_register():
    """Rows of the licence register that it marks 'not used:' (on disk or at the gates commit), and the 'use:' lines of
    its decisions log by row."""
    lines = register(LICENCE)
    status = licence_rows(lines)
    if not status:
        fail("the licence register holds no row")
    closed = {row for row, cell in status.items() if cell.startswith("not used:")} | (closed_at_gates() & set(status))
    log = use_lines(lines, "the licence register")
    for row, found in log.items():
        if row not in status:
            fail("the licence register's decisions log names %s, which is no row of its tables" % row)
        if row in closed and any(": use: yes" in line for line in found):
            fail("%s: the register marks the row 'not used:', on disk or at the gates commit, so no 'use: yes' line can stand (G01-1)" % row)
        if row in NEVER_TRAINING and any(line.endswith(TRAINING) for line in found):
            fail("%s: the row is never trained on (G06-1, D-27), so no line of it names training" % row)
        named = USE_LINE.match(found[-1])
        if named.group(4):
            said = OWNER_TRAINING.search(status[row])
            if not said or said.group(1) != named.group(3):
                fail("%s: its last line names training, but the row's cell 'Decision and status' does not carry 'training use: owner decision (%s)' (G01-1: the owner's condition is written in the row)" % (row, named.group(3)))
    return status, closed, {row: found[-1] for row, found in log.items()}


def mode_licence(args):
    usage = "licence <record> [<ROW>...] [--training <ROW>...]"
    need(args, 1, usage)
    cut = args.index("--training") if "--training" in args else len(args)
    rows, training = args[1:cut], args[cut + 1:]
    if (cut < len(args) and not training) or any(not re.fullmatch(r"[A-Z][0-9]+", row) for row in rows + training):
        fail("usage: " + usage)
    status, closed, last = licence_register()
    mine = use_lines(lines_of(args[0], "record"), "the record")
    for row, found in mine.items():
        if row not in status:
            fail("%s: the record names a row the licence register does not hold" % row)
        if row in closed and any(": use: yes" in line for line in found):
            fail("%s: the register marks the row 'not used:', on disk or at the gates commit, so no 'use: yes' line can stand (G01-1)" % row)
        if row in NEVER_TRAINING and any(line.endswith(TRAINING) for line in found):
            fail("%s: the row is never trained on (G06-1, D-27), so no line of it names training" % row)
        if found != [last.get(row)]:
            fail("%s: the record's 'use:' line is not the last one of the licence register's decisions log" % row)
    for row in rows + training:
        if row not in mine or ": use: yes" not in mine[row][0]:
            fail("%s: the record holds no copied 'use: yes' or 'use: yes with condition' line (G01-1)" % row)
    for row in training:
        if row in NEVER_TRAINING:
            fail("%s: the row is never trained on (G06-1, D-27)" % row)
        if not mine[row][0].endswith(TRAINING):
            fail("%s: the row's decision does not name training (the ending '%s'; G15-1, D-14)" % (row, TRAINING.strip()))
    print("ok licence rows=%d not used=%d checked=%s" % (len(status), len(closed), ",".join(rows + training) or "none"))


def mode_finetune(args):
    usage = "finetune <15 record> <ROW>..."
    need(args, 2, usage)
    if any(not re.fullmatch(r"[A-Z][0-9]+", row) for row in args[1:]):
        fail("usage: " + usage)
    lines = lines_of(args[0], "record")
    status, closed, last = licence_register()
    outcome = [line for _, line in prefixed(lines, "fine-tune arm: not run")]
    if len(outcome) > 1 or any(line not in ["fine-tune arm: not run (%s)" % reason for reason in FT_REASONS] for line in outcome):
        fail("at most one line 'fine-tune arm: not run (<%s>)'" % "|".join(FT_REASONS))
    reason = outcome[0][len("fine-tune arm: not run ("):-1] if outcome else None
    hosts = [FT_HOST.match(line[len("fine-tune host:"):]) for _, line in prefixed(lines, "fine-tune host:")]
    if len(hosts) > 1 or None in hosts:
        fail("at most one line 'fine-tune host: <cloud GPU per run|none> (<date>)' (G15-1)")
    host = hosts[0].group(1) if hosts else None
    memory = [line for _, line in prefixed(lines, "MEMORY: not run")]
    # Amendment paragraph 20: the copied line of an overturned provisional reading, and the outcome that follows it.
    over = [line for _, line in prefixed(lines, "headroom confirmation:")]
    if len(over) > 1 or any(line != FT_OVERTURN for line in over):
        fail("at most one line 'headroom confirmation:' in the fine-tune record, and it is the copy '%s' (G15-1)" % FT_OVERTURN)
    if (reason == "headroom overturned") is not bool(over):
        fail("'fine-tune arm: not run (headroom overturned)' stands exactly next to the copied line '%s' (G15-1)" % FT_OVERTURN)
    if not prefixed(lines, "headroom:"):
        if memory != [FT_MEMORY] or reason != "headroom not measured":
            fail("a record without a 'headroom:' line holds the copied line '%s' once and 'fine-tune arm: not run (headroom not measured)' (G15-1)" % FT_MEMORY)
        if host is not None:
            fail("'fine-tune arm: not run (headroom not measured)' is the outcome of precondition (1), read before the host question: the record holds no 'fine-tune host:' line (G15-1)")
        print("ok finetune: headroom not measured")
        return
    if memory or reason == "headroom not measured":
        fail("'fine-tune arm: not run (headroom not measured)' and the line '%s' stand only in a record without a 'headroom:' line (G15-1)" % FT_MEMORY)
    headroom = field(lines, r"headroom: (shown|not shown) \(default pool recall at 50 = [01]\.[0-9]+\)", "headroom line")
    licensed = all(row in status and row not in closed and last.get(row, "").endswith(TRAINING) for row in args[1:])
    if over and (headroom != "shown" or prefixed(lines, "fine-tune bundle reading:")):
        fail("'%s' is copied only into a record that started on 'headroom: shown' and holds no 'fine-tune bundle reading:' line (G15-1)" % FT_OVERTURN)
    # Amendment paragraph 20: the seeded subset of the training tenant and the minimum of pairs (G15-3).
    subset = [FT_SUBSET.match(line[len("training subset:"):]) for _, line in prefixed(lines, "training subset:")]
    if len(subset) > 1 or None in subset:
        fail("at most one line 'training subset: seed=<n> groups=<k> of <K> documents=<n> chunks=<n> local estimate=$<n>.<nn> projected pairs=<n> minimum pairs=<n>' (G15-3)")
    small = False
    subset_limit(lines, subset)
    if subset:
        seed, groups, of, _, _, _, projected, minimum = [Decimal(value) for value in subset[0].groups()]
        if seed != FT_SUBSET_SEED or minimum != FT_MIN_PAIRS or groups > of:
            fail("'training subset:' carries the registered seed %d and the registered minimum of %d pairs, and draws at most the groups there are (G15-3)" % (FT_SUBSET_SEED, FT_MIN_PAIRS))
        kept = [FT_KEPT.match(line[len("kept pairs:"):]) for _, line in prefixed(lines, "kept pairs:")]
        small = projected < FT_MIN_PAIRS or any(found is not None and int(found.group(1)) < FT_MIN_PAIRS for found in kept)
    elif prefixed(lines, FT_TENANT):
        fail("'%s (...)' needs the line 'training subset:': the training tenant holds the seeded subset (G15-3)" % FT_TENANT)
    if (reason == "subset too small") is not small:
        fail("'fine-tune arm: not run (subset too small)' stands exactly when the projected pairs of 'training subset:' or the kept pairs of 'kept pairs:' are below the minimum of %d (G15-3)" % FT_MIN_PAIRS)
    if (reason == "no headroom") is not (headroom == "not shown"):
        fail("'fine-tune arm: not run (no headroom)' stands exactly next to 'headroom: not shown' (G15-1)")
    if headroom == "shown" and (reason == "no licensed training corpus") is licensed:
        fail("with headroom shown, 'fine-tune arm: not run (no licensed training corpus)' stands exactly while a listed licence row does not name training (G15-1, D-14)")
    guard = [re.fullmatch(r" non-train documents in bundle train split = ([0-9]+)", line[len(FT_GUARD):]) for _, line in prefixed(lines, FT_GUARD)]
    if len(guard) > 1 or None in guard:
        fail("at most one line '%s non-train documents in bundle train split = <n>'" % FT_GUARD)
    if (reason == "training guard") is not bool(guard and int(guard[0].group(1))):
        fail("'fine-tune arm: not run (training guard)' stands exactly next to a train-role check that reads a number other than 0 (G15-3)")
    audit = [line for _, line in prefixed(lines, "mining audit:")]
    if len(audit) > 1 or any(line != FT_AUDIT for line in audit):
        fail("at most one line '%s'" % FT_AUDIT)
    if (reason == "mining audit") is not bool(audit):
        fail("'fine-tune arm: not run (mining audit)' stands exactly next to the line '%s' (G15-6)" % FT_AUDIT)
    # Precondition (3), in the order of G15-1 (amendment paragraph 15).
    if reason in FT_EARLY and host is not None:
        fail("'fine-tune arm: not run (%s)' is the outcome of a precondition read before the host question: the record holds no 'fine-tune host:' line (G15-1)" % reason)
    if host == "none" and reason != "owner decision":
        fail("'fine-tune host: none' stands exactly next to 'fine-tune arm: not run (owner decision)' (G15-1, precondition 3)")
    if host != "cloud GPU per run" and reason not in FT_EARLY + ["owner decision", "headroom overturned"]:
        fail("%s needs the host decision 'fine-tune host: cloud GPU per run (<date>)' (G15-1, precondition 3)" % ("'fine-tune arm: not run (%s)'" % reason if reason else "an arm that runs"))
    if host == "cloud GPU per run" and reason == "owner decision":
        # Precondition (3) held, so this owner decision is a step the owner did not start (R0-11). Such a step lies
        # after precondition (4): the record carries the allowed egress copies of the two hosts that precondition names.
        for row in FT_EGRESS:
            log_last, allowed = evaluation_use(row)
            if not allowed or [line for _, line in prefixed(lines, row + " evaluation use:")] != [log_last]:
                fail("'fine-tune arm: not run (owner decision)' next to 'fine-tune host: cloud GPU per run' is a step the owner did not start (R0-11): it stands only after precondition (4), with the copy of the register's last '%s evaluation use: allowed' line (G15-1)" % row)
    mine = use_lines(lines, "the record")
    for row in args[1:]:
        if (reason is None or row in mine) and mine.get(row) != [last.get(row)]:
            fail("%s: the record's 'use:' line is not the last one of the licence register's decisions log" % row)
    print("ok finetune: %s" % (reason or "the arm runs"))


def subset_limit(lines, subset):
    """Amendment paragraph 21 (D-45, D-42): the line 'training subset limit:' states what the draw was sized to: 60
    percent of the FT-DATA cap, and of the cap and the credit allowance together when the line is dated before the
    day the allowance ends and the allowance line stands above it. The local estimate of 'training subset:' is at
    most the limit. A record with the allowance line and a subset line has the limit line."""
    key = "training subset limit:"
    rows = prefixed(lines, key)
    found = [FT_LIMIT.match(line[len(key):]) for _, line in rows]
    if len(rows) > 1 or None in found:
        fail("at most one line '%s $<n>.<nn> (60 percent of cap $<n>.<nn>[ + credit $<n>.<nn>]; <date>)' (G15-3)" % key)
    allowance = credit_allowance(lines)
    days = label_days(lines, CREDIT_LABEL)
    if rows and days and date_of(found[0].group(4)) > days[0][1]:
        fail("'%s' is dated after the label's first line '%s owner start:': the draw is made and sized before the owner starts anything of the label (G15-3)" % (key, CREDIT_LABEL))
    if not rows:
        if subset and allowance is not None:
            fail("a record with the credit allowance and the line 'training subset:' holds the line '%s' (G15-3; amendment paragraph 21)" % key)
        return
    if not subset:
        fail("'%s' stands only next to the line 'training subset:' (G15-3)" % key)
    at, (limit, cap, credit, day) = rows[0][0], found[0].groups()
    caps = [row for row in money_rows(lines, CREDIT_LABEL, "cap approved", CAP_TAIL) if row[0] < at]
    if not caps or Decimal(cap) * 100 != caps[-1][1]:
        fail("'%s' names as its cap the amount of the last line '%s cap approved:' above it (G15-3)" % (key, CREDIT_LABEL))
    with_credit = allowance is not None and allowance < at and date_of(day) < CREDIT_UNTIL
    if (credit is not None) is not with_credit or (credit is not None and Decimal(credit) * 100 != CREDIT_CENTS):
        fail("'%s' counts the credit of $%d.00 exactly when it is dated before %s and the line of the credit allowance stands above it; from that day the draw is sized to the cash cap alone (G15-3; amendment paragraph 21, D-45)" % (key, CREDIT_CENTS // 100, CREDIT_UNTIL.isoformat()))
    if Decimal(limit) != ((Decimal(cap) + Decimal(credit or 0)) * FT_SHARE).quantize(Decimal("0.01"), rounding=ROUND_DOWN):
        fail("'%s' reads 60 percent of the amounts it names, rounded down to the cent (G15-3)" % key)
    if Decimal(subset[0].group(6)) > Decimal(limit):
        fail("the local estimate of 'training subset:' is above the amount of '%s' (G15-3)" % key)


def mode_uploads(args):
    """Amendment paragraph 21 (owner decision D-46): the upload rows of operations logs. A table row that names an
    object of the private eval-artifacts bucket with a method other than a read is an upload row: UTC time, POST, an
    object path under the one allowed prefix, the sha256 of the file, the HTTP status. No object is written twice."""
    usage = "uploads <operations log>..."
    need(args, 1, usage)
    done, count = {}, 0
    for path in args:
        probed = False
        for index, line in enumerate(lines_of(path, "operations log")):
            probed = probed or line.strip() == SIGNED_PROBE
            cells = [cell.strip() for cell in line.strip().strip("|").split("|")] if line.strip().startswith("|") else []
            where = "%s line %d" % (os.path.basename(path), index + 1)
            if not any(name in line for name in UPLOAD_NAMES):
                continue
            if not cells:
                if re.search(r"\b(POST|PUT|PATCH|DELETE)\b", line):
                    fail("%s: a write to the bucket is recorded as a table row '| <UTC time> | POST | <object path> | <sha256> | <HTTP status> |' (R0-11, D-46)" % where)
                continue
            if set(line.strip()) <= set("|-: ") or cells[0] == "UTC time":
                continue
            if len(cells) > 1 and cells[1] in READ_METHODS:
                continue
            if len(cells) != 5 or not UPLOAD_TIME.match(cells[0]) or not re.fullmatch("[a-f0-9]{64}", cells[3]) or not re.fullmatch("[1-5][0-9]{2}", cells[4]):
                fail("%s: malformed upload row; the form is '| <UTC time> | POST | <object path> | <sha256> | <HTTP status> |' (R0-11, D-46)" % where)
            if cells[1] == SIGNED_PUT and not probed:
                fail("%s: a row '%s' needs the line '%s' above it in the same log (amendment paragraph 34; R0-11, D-46)" % (where, SIGNED_PUT, SIGNED_PROBE))
            if cells[1] not in ("POST", SIGNED_PUT):
                fail("%s: an upload is a POST that creates the object; method '%s' can replace or remove one (R0-11, D-46: no existing object is overwritten)" % (where, cells[1]))
            if not UPLOAD_PATH.match(cells[2]) or ".." in cells[2]:
                fail("%s: the object path lies outside the prefix '%s' or holds a character outside letters, digits, '.', '_', '-' and '/' (R0-11, D-46)" % (where, UPLOAD_PREFIX))
            if cells[4].startswith("2"):
                if cells[2] in done:
                    fail("%s: the object '%s' was already written by %s; no existing object is overwritten (R0-11, D-46)" % (where, cells[2], done[cells[2]]))
                done[cells[2]] = where
            count += 1
    print("ok uploads rows=%d objects=%d" % (count, len(done)))


def mode_provisional(args):
    """Amendment paragraph 20: a record marks its results as provisional while no reviewer exists (decisions M2, X2)."""
    usage = "provisional <record> --decisions <01 record>"
    args, decisions = take_decisions(args, usage)
    need(args, 1, usage, exact=True)
    if decisions is None:
        fail("usage: " + usage)
    mine = [line for _, line in prefixed(lines_of(args[0], "record"), "results:")]
    if len(mine) > 1 or any(line != PROVISIONAL for line in mine):
        fail("at most one line 'results:', and it reads '%s'" % PROVISIONAL)
    reviewer = [line for _, line in prefixed(decisions, "M2:")]
    if not reviewer:
        fail("the decisions record holds no 'M2:' line")
    pending = reviewer[-1].startswith("M2: pending")
    if pending and not mine:
        fail("the decisions record's last 'M2:' line reads pending, so the record holds the line '%s'" % PROVISIONAL)
    print("ok provisional: %s, line %s" % ("reviewer pending" if pending else "reviewer decided", "present" if mine else "absent"))


# ---- G02-4: reference (b) ----------------------------------------------------------------------------------------------------------


def mode_refb(args):
    usage = "refb <02 record> [--decisions <01 record>]"
    args, decisions = take_decisions(args, usage)
    need(args, 1, usage, exact=True)
    lines = lines_of(args[0], "record")
    config = json_of(os.path.join(ctx()["here"], "ref-b-general-production.json"))
    harness = json_of(os.path.join(ctx()["here"], "harness", "ref-b.json"))
    env = config.get("env") if isinstance(config, dict) else None
    if not isinstance(env, dict) or not isinstance(harness, dict):
        fail("the registered reference (b) files cannot be read")
    if config.get("overrides") != harness.get("overrides"):
        fail("harness/ref-b.json does not carry the overrides of ref-b-general-production.json")
    pending, differing, values = [], [], {}
    for key in REFB_ENV + list(REFB_OTHER):
        prefix = "reference (b) %s:" % key
        found = prefixed(lines, prefix)
        tail = r" (?:(confirmed|corrected) (%s)|(pending)) \(%s\)" % (REFB_OTHER.get(key, r"\S+"), DATE)
        m = re.fullmatch(tail, found[0][1][len(prefix):]) if len(found) == 1 else None
        if not m:
            fail("%s needs exactly one line '<confirmed|corrected> <value> (<date>)' or 'pending (<date>)'" % prefix[:-1])
        values[key] = "pending" if m.group(3) else m.group(2)
        if m.group(3):
            pending.append(key)
        elif key in REFB_ENV and m.group(2) != env.get(key, REFB_DEFAULT.get(key)):
            differing.append(key)
    summary = field(lines, r"reference \(b\) confirmed by the owner desk: (yes|no \(pending\))", "reference (b) confirmed by the owner desk")
    if (summary == "yes") is bool(pending):
        fail("'confirmed by the owner desk: yes' stands exactly when none of the twelve lines reads 'pending' (pending: %s)" % (", ".join(pending) or "none"))
    if summary == "yes" and differing:
        fail("the registered reference (b) file does not hold the value the owner desk gave for %s: the amendment of G02-4 is missing" % ", ".join(differing))
    if decisions is not None:
        given = n10_values(decisions, list(values))
        other = [key for key in values if given[key] != values[key]]
        if other:
            fail("the 'reference (b)' line of %s does not carry what the decisions record's last N10 line gives for it (G02-4)" % ", ".join(other))
    print("ok refb %s pending=%d%s" % (summary, len(pending), "" if decisions is None else " n10=equal"))


def n10_values(decisions, keys):
    """The owner desk's value for each key of G02-4, from the last 'N10:' line of the decisions record: '<KEY>=<value>; ...
    (<date>)' with every key once, a value without a blank ('unset', 'pending'), or 'N10: pending (<date>)' for all of them."""
    found = [line for _, line in prefixed(decisions, "N10:")]
    m = re.fullmatch(r" (.+) \(" + DATE + r"\)", found[-1][len("N10:"):]) if found else None
    if not m:
        fail("the decisions record holds no well-formed 'N10: <KEY>=<value>; ... (<date>)' line (G01-3, G02-4)")
    if m.group(1) == "pending":
        return {key: "pending" for key in keys}
    given = {}
    for part in m.group(1).split("; "):
        key, sign, value = part.partition("=")
        if not sign or key not in keys or key in given or not value or re.search(r"\s", value):
            fail("the decisions record's N10 line is not '<KEY>=<value>; ...' over the twelve keys of G02-4 (at '%s')" % part[:40])
        given[key] = value
    if len(given) != len(keys):
        fail("the decisions record's N10 line does not give every key of G02-4 once (missing: %s)" % ", ".join(key for key in keys if key not in given))
    return given


# ---- G02-2, R0-10: the deployment values of the inventory ----------------------------------------------------------------------


def secret_class(name):
    """The fixed secret class (G02-2): a name that ends _SECRET, _KEY, _TOKEN, _PASSWORD or _URL, or holds SECRET,
    PASSWORD or CREDENTIAL. Read without regard to case."""
    name = name.upper()
    return name.endswith(SECRET_ENDS) or any(word in name for word in SECRET_HOLDS)


def secret_names(text):
    """The names of the secret class a text holds, in any spelling the class registers (amendment paragraph 18). A name is
    a run of two or more words of letters and digits joined by '_', read in any case; a run joined also by '-' is read
    as that name when it is written in capitals; behind the word RAG, in any case, up to six words joined by '_', '-'
    or blanks are read as a name, which ends with the first word that puts it in the class. Lower-case words joined by
    '-' without RAG in front ('non-secret') are words of a sentence. Returns the name for a RAG_ name written with '_'
    alone, and None for every other spelling: such a run may hold a value, and a value is never printed."""
    found = []
    for m in NAME_RUN.finditer(text):
        name = re.sub("[_-]+", "_", m.group())
        if "-" in m.group() and re.search("[a-z]", m.group()):
            continue
        if secret_class(name):
            found.append(name.upper() if "-" not in m.group() and name.upper().startswith("RAG_") else None)
    for m in RAG_RUN.finditer(text):
        words = re.split(r"[\s_-]+", m.group())
        if any(secret_class("_".join(words[:end])) for end in range(2, len(words) + 1)):
            found.append(None)
    return found


def secret_scan(lines, what, own):
    """A name of the secret class stands nowhere but on its own line (R0-10): no line of the file, as written or in its
    normal form, names one, whatever the name's prefix, case or spelling and whatever the line looks like. own: whether
    the file has such lines (the inventory record has, an operations log has none). The line is never printed."""
    for index, line in enumerate(lines):
        m = SECRET_LINE.match(line)
        if own and m and secret_class(m.group(1)):
            continue
        for text in (line,) + nf(line)[0]:
            for name in secret_names(text):
                if not own:
                    fail("line %d of %s names a variable of the secret class: such a name stands only on its line 'deployment value RAG_<NAME>: <set|not set>' of the inventory record (R0-10)" % (index + 1, what))
                if name is None:
                    fail("line %d names a variable of the secret class, in another spelling or without the prefix RAG_: only a RAG_ name of the class has a line, 'deployment value RAG_<NAME>: <set|not set>', and no name of the class stands anywhere else (R0-10)" % (index + 1))
                fail("line %d names %s, a variable of the secret class, outside its line 'deployment value %s: <set|not set>' (R0-10)" % (index + 1, name, name))


def mode_inventory(args):
    usage = "inventory <02 record> [--log <operations log>...]"
    need(args, 1, usage)
    if (len(args) > 1 and args[1] != "--log") or len(args) == 2:
        fail("usage: " + usage)
    lines = lines_of(args[0], "record")
    logs = [lines_of(path, "operations log") for path in args[2:]]
    seen, count = set(), dict.fromkeys(["secret class", "unset", "empty", "hashed", "withheld"], 0)
    for index, line in prefixed(lines, "deployment value "):
        m = re.fullmatch(r"deployment value (RAG_[A-Z0-9_]+): (.*)", line)
        if not m:
            fail("line %d is not in the form 'deployment value RAG_<NAME>: <value>'" % (index + 1))
        name, value = m.groups()
        if name in seen:
            fail("line %d: %s has two 'deployment value' lines" % (index + 1, name))
        seen.add(name)
        word = re.sub(r"\s+", " ", value.strip()).casefold()
        if secret_class(name):
            count["secret class"] += 1
            if value not in ("set", "not set"):
                fail("line %d: %s is a name of the secret class and reads 'set' or 'not set', nothing else (R0-10)" % (index + 1, name))
        elif word in ("set", "not set"):
            fail("line %d: %s is no name of the secret class, and only such a name reads 'set' or 'not set', in any case: write what the table of amendment paragraph 18 gives for the name (G02-2)" % (index + 1, name))
        elif value in ("unset", "empty"):
            count[value] += 1
        elif name.endswith("_PROMPT"):
            if not VALUE_HASH.match(value):
                fail("line %d: %s holds prompt text and reads 'unset', 'empty' or 'sha256:<64 hex>', nothing else (R0-10)" % (index + 1, name))
            count["hashed"] += 1
        elif value == "withheld":
            count["withheld"] += 1
        elif word in VALUE_WORDS:
            fail("line %d: the value of %s reads as one of the registered words in another case: a registered word is written as registered, and a value that reads as one is written 'sha256:<64 hex> (reads as a form)' (G02-2)" % (index + 1, name))
        elif word.startswith("sha256:"):
            count["hashed"] += 1
            m = VALUE_GROUND.match(value)
            if not m:
                fail("line %d: the value of %s begins 'sha256:' and is not the form 'sha256:<64 hex> (<line break|blank|length <n>|reads as a form>)': the hash stands only where the value cannot stand on the line, and the line says why (G02-2)" % (index + 1, name))
            if m.group(1) and int(m.group(1)) <= VALUE_MAX:
                fail("line %d: the value of %s is hashed for its length, and a value of at most %d characters stands on the line itself (G02-2)" % (index + 1, name, VALUE_MAX))
        elif not re.fullmatch(r"\S+", value) or len(value) > VALUE_MAX:
            fail("line %d: the value of %s is empty, holds a blank or is longer than %d characters: write 'empty', or 'sha256:<64 hex>' with its ground (G02-2)" % (index + 1, name, VALUE_MAX))
    secret_scan(lines, "the record", True)
    for log in logs:
        if any(like(line, VALUE_LINE) for line in log):
            fail("the operations log holds a line that reads as a 'deployment value' line: such a line stands in the inventory record only (G02-2)")
        secret_scan(log, "the operations log", False)
    print("ok inventory values=%d %s logs=%d" % (len(seen), " ".join("%s=%d" % pair for pair in count.items()), len(logs)))


MODES = {
    "guards": mode_guards,
    "registration": mode_registration,
    "start": mode_start,
    "step": mode_step,
    "spend": mode_spend,
    "run": lambda a: mode_arm("run", a),
    "arm": lambda a: mode_arm("arm", a),
    "runs": mode_runs,
    "items": mode_items,
    "calc": mode_calc,
    "licence": mode_licence,
    "finetune": mode_finetune,
    "provisional": mode_provisional,
    "uploads": mode_uploads,
    "refb": mode_refb,
    "inventory": mode_inventory,
    "line": lambda a: mode_line("line", a),
    "one": lambda a: mode_line("one", a),
    "absent": lambda a: mode_line("absent", a),
    "each": mode_each,
    "copied": mode_copied,
    "order": mode_order,
    "committed-before": mode_committed_before,
    "share": mode_share,
    "egress": mode_egress,
    "skipped": mode_skipped,
    "implies": mode_implies,
    "grants": mode_grants,
    "stability": mode_stability,
    "composition": mode_composition,
    "selection": mode_selection,
    "calibration": mode_calibration,
    "candidate": mode_candidate,
    "scorecard": mode_scorecard,
    "ledger": mode_ledger,
    "verdict": mode_verdict,
    "settings": mode_settings,
    "version": mode_version,
    "preconditions": mode_preconditions,
    "oneway": mode_oneway,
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
