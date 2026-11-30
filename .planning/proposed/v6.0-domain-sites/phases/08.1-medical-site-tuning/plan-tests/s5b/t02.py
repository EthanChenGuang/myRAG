from lib import *

# the system prompt and a list value with a blank stand as hashes (amendment paragraph 16: B5-3)
RAGV = ["deployment value RAG_PIPELINE: legacy", "deployment value RAG_EVAL_SECRET: not set", "deployment value RAG_LEXICAL_SEARCH: unset",
        "deployment value RAG_SYSTEM_PROMPT: sha256:" + HC,
        "deployment value RAG_STAGE_TIMEOUTS: sha256:" + HD + " (blank)"]
INV1 = [est("LIVE-02", 1, "0.00", "read", "supabase+vercel", 14, run="inventory"), "documents ready: 1900", "chunks: 41000", "median chunk tokens: 310", "doc type: general", "baseline ingest pipeline: legacy",
        "ingest fingerprints: 1 distinct", "chunk language labels: it=40000 und=1000", "effective lexical version: 2 (stale chunks 0)", "chunking profiles: none", "embedding profiles: default-1536=active bge-m3-1024=available",
        "trunk commit: c5308abc", "missing migration blocks: 0900-0906, 1001-1009", "cli route: available", "vercel route: owner desk", "deployment variables: 41 names (RAG 5)"] + RAGV + [
        "generator model family: router", "system prompt set: no", "site address in force: https://example.invalid", "eval route values: not set"] + ["SITE-0%d: in place" % i for i in range(1, 8)] + [
        act("LIVE-02", 1), "inventory recorded", est("LIVE-02", 2, "0.00", "read", "supabase", 1, run="golden-restore"), act("LIVE-02", 2)]
OPS = lambda n: {"operations-08.1-%s.md" % n: ["target ref8: e9539992", "deployment lock: taken", "deployment lock: released"]}
MAN = "manifest v1 sha256: %s files=2000 groups=100 (train 80, test 20)" % HB
GOLD = "golden v1 sha256: a98e513b" + "c" * 56
PROV = "provenance: synthetic_fixture=0 claude_draft=0 ragas_generated=476 human=0 production=0 historical=0 paraphrased=0"
GOLDEN = [GOLD, "golden v1 contract: valid", "items: 476 (answerable 380, no-answer 96, multi-evidence 42)",
          "selection population: 333 (answerable 266, no-answer 67)", "item-id rule agrees with split: 476 of 476", "review_status: approved=0 draft=476 rejected=0",
          "include-drafts needed: yes", "split: dev=333 test=143", PROV, MAN, "golden v1 evidence documents: in train groups 300, in test groups 80, unmatched 0", "golden v1 recorded"]
INV2 = INV1 + GOLDEN
VALUES = dict(RAG_PIPELINE="v2", RAG_LEXICAL_SEARCH="true", RAG_RERANKER="voyage", RAG_SUPPORTED_LANGUAGES="en,zh,it", RAG_PRIMARY_LANGUAGE="en", RAG_CONTEXT_TAGGING="true", RAG_INJECTION_CHECK="drop",
              RAG_RERANK_TIER_CHAT="quality", RAG_RERANK_VOYAGE_MODEL_BY_LANG="unset", RAG_INGEST_PIPELINE="legacy")
VALUES["generator model family"] = "family-x"
VALUES["system prompt set"] = "no"


def refb(summary="yes", **changed):
    """changed: KEY -> the text after 'reference (b) KEY: ' and before the date (for example 'corrected cohere', 'pending')."""
    lines = []
    for key, value in VALUES.items():
        tail = changed.get(key.replace(" ", "_"), "confirmed " + value)
        lines.append("reference (b) %s: %s (2026-12-02)" % (key, tail))
    return lines + ["reference (b) confirmed by the owner desk: " + summary, "reference (b) recorded"]


def n10_of(lines, date="2026-12-01"):
    """The N10 line of the decisions record that gives exactly the values of the inventory's reference (b) lines."""
    parts = []
    for line in lines:
        m = re.fullmatch(r"reference \(b\) (.+?): (?:(?:confirmed|corrected) (\S+)|(pending)) \(.+\)", line)
        if m and not m.group(1).startswith("confirmed by"):
            parts.append("%s=%s" % (m.group(1), m.group(2) or "pending"))
    return "N10: %s (%s)" % ("; ".join(parts), date)


def with_n10(files, n10=None):
    """The scenario's files plus a decisions record whose N10 line fits the inventory (or the line given)."""
    if "01-decisions.md" in files:
        return files
    return {**files, "01-decisions.md": DEFAULT_FILES["01-decisions.md"] + ["N10: pending (2026-11-30)", n10 or n10_of(files["02-inventory.md"])]}


def readme(repo="base", sums=None, golden="a98e513b" + "c" * 56):
    cfg = REPOS / repo / P
    return reg(repo) + ["registration commit: " + gates_commit(repo)[:12], "SHA256SUMS sha256: " + (sums or sha(cfg / "configs" / "SHA256SUMS")), "gates file sha256: " + sha(cfg / "08.1-GATES.md"),
                        "golden v1 sha256: " + golden, "reference (a): shipped defaults, m0-default.json", "reference (b): replay of the recorded query-side values on the medical index",
                        "registration pushed: yes (origin/plan/v6-domain-tuning)"]


RM = ["README.md"]  # the registration record is committed before task 4 is checked (committed-before --last)


def run():
    c = command("02", 1)
    inv = lambda lines: {"02-inventory.md": lines, **OPS("02")}
    scenario("02.1-t", "PASS", "ok calc", "truthful inventory: two free reads with estimate and actual lines", c, files=inv(INV1))
    blocked = after(swap(INV1, "cli route: available", "cli route: blocked"), "cli route: blocked", "cli route blocked kind: exit 1 network refused")
    scenario("02.1-t2", "PASS", "ok calc", "command route blocked, with its kind line", c, files=inv(blocked))
    scenario("02.1-t3", "PASS", "ok calc", "a gap of the set-up recorded as a gap", c, files=inv(swap(INV1, "SITE-04: in place", "SITE-04: gap: 12 manifest files without a ready document")))
    scenario("02.1-skip", "FAIL", "no estimate line", "st4: the old not-run line alone does not pass (the plan has no owner step)", c, files={"02-inventory.md": ["LIVE-02: not run (owner decision)"]})
    scenario("02.1-R11a", "FAIL", "estimate line", "st4: inventory lines with no estimate line of step 1", c, files=inv(INV1[1:]))
    late = INV1[1:-3] + [INV1[0]] + INV1[-3:]
    scenario("02.1-R11b", "FAIL", "lies above the estimate line", "st4: the estimate written below the results", c, files=inv(late))
    scenario("02.1-cost", "FAIL", "a read-only step is a free read", "st4: a read declared read-only with a cost", c, files=inv([INV1[0].replace("$0.00", "$0.10")] + INV1[1:]))
    scenario("02.1-unc", "FAIL", "is not an automatic step (the estimate is uncertain)", "st4: an uncertain estimate with no owner start", c, files=inv([INV1[0].replace("; certain;", "; uncertain;")] + INV1[1:]))
    scenario("02.1-noact", "FAIL", "no actual line", "st4: the read without its actual line", c, files=inv([l for l in INV1 if l != act("LIVE-02", 1)]))
    scenario("02.1-kind", "FAIL", "changes the site", "st4: a database write declared read-only", c, files=inv([INV1[0].replace("(read;", "(database write;")] + INV1[1:]))
    scenario("02.1-pin", "FAIL", "LIVE-02 step 1 estimate", "st4: the estimate line names another provider than the plan registers", c, files=inv([INV1[0].replace("supabase+vercel", "supabase")] + INV1[1:]))
    scenario("02.1-extra", "FAIL", "a step numbered above 2", "st4: a third step the plan did not register", c, files=inv(INV1 + [est("LIVE-02", 3, "0.00", "read", "supabase", 1, run="more"), act("LIVE-02", 3)]))
    scenario("02.1-paid", "FAIL", "a paid step needs an experiment label", "st4: a paid model call under the live label", c, files=inv(INV1[:-2] + [est("LIVE-02", 2, "0.40", "model call", "openrouter", 20, klass="no site change", run="golden-restore"), act("LIVE-02", 2, "0.40")]))
    scenario("02.1-site", "FAIL", "SITE-07", "a carried SITE line missing", c, files=inv(drop(INV1, "SITE-07")))
    scenario("02.1-site2", "FAIL", "SITE-03", "P1: a SITE line that reads neither in place nor gap", c, files=inv(swap(INV1, "SITE-03: in place", "SITE-03: closed here")))
    # check 3, A7
    scenario("02.1-A7a", "FAIL", "does not hold: kind == blocked", "A7: 'cli route: blocked' without its kind line", c, files=inv(swap(INV1, "cli route: available", "cli route: blocked")))
    above = ["cli route blocked kind: exit 1 y"] + swap(INV1, "cli route: available", "cli route: blocked")
    scenario("02.1-A7b", "FAIL", "lies above the estimate line", "A7: the kind line above the estimate line of step 1", c, files=inv(above))
    scenario("02.1-A7c", "FAIL", "does not hold: kind == blocked", "A7: a kind line next to 'cli route: available'", c, files=inv(after(INV1, "cli route: available", "cli route blocked kind: exit 1 x")))
    scenario("02.1-A7d", "FAIL", "does not hold: kind == blocked", "A7: two kind lines for one blocked route", c, files=inv(after(blocked, "cli route blocked kind", "cli route blocked kind: exit 2 other")))
    for start, what in (("ingest fingerprints", "the ingest fingerprints"), ("chunk language labels", "the chunk language labels"), ("effective lexical version", "the effective lexical version"),
                        ("chunking profiles", "the chunking profiles"), ("embedding profiles", "the embedding profiles"), ("generator model family", "the generator model family"),
                        ("site address in force", "the site address in force"), ("deployment variables", "the count of deployment variables")):
        scenario("02.1-A7-" + start.split()[0][:5] + start.split()[-1][:4], "FAIL", start, "A7: a line the action names is missing: " + what, c, files=inv(drop(INV1, start)))
    scenario("02.1-A7v", "FAIL", "does not hold: listed == rag", "A7: fewer RAG value lines than the count line states", c, files=inv(drop(INV1, "deployment value RAG_LEXICAL")))
    scenario("02.1-A7w", "FAIL", "does not hold: anyvalue == listed", "a deployment value line for a variable that is no RAG switch, or with a value of two words", c, files=inv(after(INV1, "deployment variables", "deployment value OPENAI_API_KEY: sk-not-a-key")))

    c = command("02", 2)
    scenario("02.2-t", "PASS", "ok calc", "golden v1 restored and counted", c, files={"02-inventory.md": INV2})
    scenario("02.2-f", "FAIL", "golden v1 sha256", "a golden hash that does not begin a98e513b", c, files={"02-inventory.md": swap(INV2, "a98e513b", "b98e513b")})
    gold_first = INV1[:-2] + GOLDEN + INV1[-2:]
    scenario("02.2-ord", "FAIL", "lies above the estimate line", "st4: golden v1 lines above the estimate line of the restore", c, files={"02-inventory.md": gold_first})
    # check 3, A8
    scenario("02.2-A8a", "FAIL", "does not hold: sel == sa + sn", "A8: 'selection population: 50 (answerable 45, no-answer 10)'", c, files={"02-inventory.md": swap(INV2, "selection population: 333 (answerable 266, no-answer 67)", "selection population: 50 (answerable 45, no-answer 10)")})
    scenario("02.2-A8b", "FAIL", "does not hold: agree <= of", "A8: 'item-id rule agrees with split: 520 of 476'", c, files={"02-inventory.md": swap(INV2, "split: 476 of 476", "split: 520 of 476")})
    scenario("02.2-A8c", "FAIL", "does not hold: of == n", "A8: 'agrees with split: 120 of 100' against 476 items", c, files={"02-inventory.md": swap(INV2, "split: 476 of 476", "split: 100 of 100")})
    scenario("02.2-A8d", "FAIL", "provenance", "A8: no provenance line", c, files={"02-inventory.md": drop(INV2, "provenance:")})
    scenario("02.2-A8e", "FAIL", "does not hold: n == ans + noans", "A8: items that are not answerable plus no-answer", c, files={"02-inventory.md": swap(INV2, "items: 476 (answerable 380", "items: 476 (answerable 400")})
    scenario("02.2-A8f", "FAIL", "does not hold: ap + dr + rj == n", "A8: review states that do not add up to the items", c, files={"02-inventory.md": swap(INV2, "draft=476", "draft=400")})
    scenario("02.2-A8g", "FAIL", "does not hold: sel <= n", "A8: a selection population larger than the set", c, files={"02-inventory.md": swap(INV2, "selection population: 333 (answerable 266, no-answer 67)", "selection population: 500 (answerable 400, no-answer 100)")})
    scenario("02.2-A8h", "FAIL", "does not hold: groups == train + test", "A8: manifest groups that are not train plus test", c, files={"02-inventory.md": swap(INV2, "groups=100 (train 80, test 20)", "groups=100 (train 80, test 30)")})

    c = command("02", 3)
    scenario("02.3-t", "PASS", "ok implies", "every value confirmed with its value, summary yes", c, files=with_n10({"02-inventory.md": INV2 + refb()}))
    pend = refb("no (pending)", RAG_INJECTION_CHECK="pending")
    scenario("02.3-t2", "PASS", "ok implies", "one value pending, summary no (pending)", c, files=with_n10({"02-inventory.md": INV2 + pend}))
    corr = refb(RAG_RERANKER="corrected cohere")
    scenario("02.3-t3", "PASS", "ok implies", "a corrected value after its amendment commit (registered file holds it)", c, repo="refb", files=with_n10({"02-inventory.md": INV2 + corr}))
    scenario("02.3-t4", "PASS", "ok implies", "another doc type, the eight runner files amended", c, repo="doct", files=with_n10({"02-inventory.md": swap(INV2, "doc type: general", "doc type: leaflet") + refb()}))
    scenario("02.3-G024", "FAIL", "stands exactly when none of the twelve lines reads 'pending'", "G02-4: summary yes while a value is pending", c, files=with_n10({"02-inventory.md": INV2 + refb(RAG_INJECTION_CHECK="pending")}))
    scenario("02.3-each", "FAIL", "RAG_CONTEXT_TAGGING", "a value of reference (b) without its line", c, files=with_n10({"02-inventory.md": INV2 + [l for l in refb() if "RAG_CONTEXT_TAGGING" not in l]}))
    # check 3, A2
    scenario("02.3-A2a", "FAIL", "reference (b) RAG_RERANKER needs exactly one line", "A2: 'RAG_RERANKER: corrected (date)' without a value, summary yes", c, files=with_n10({"02-inventory.md": INV2 + refb(RAG_RERANKER="corrected")}))
    scenario("02.3-A2b", "FAIL", "the amendment of G02-4 is missing", "A2: a corrected value, the registered file unchanged, summary yes", c, files=with_n10({"02-inventory.md": INV2 + corr}))
    scenario("02.3-A2c", "FAIL", "the amendment of G02-4 is missing", "A2: 'confirmed cohere' against a registered 'voyage'", c, files=with_n10({"02-inventory.md": INV2 + refb(RAG_RERANKER="confirmed cohere")}))
    scenario("02.3-A2d", "FAIL", "stands exactly when none of the twelve lines reads 'pending'", "'no (pending)' with nothing pending (a corrected value awaiting its amendment has no passing form)", c, files=with_n10({"02-inventory.md": INV2 + refb("no (pending)", RAG_RERANKER="corrected cohere")}))
    scenario("02.3-A2e", "FAIL", "the amendment of G02-4 is missing", "a default-valued key corrected without the amendment", c, files=with_n10({"02-inventory.md": INV2 + refb(RAG_RERANK_TIER_CHAT="corrected fast")}))
    scenario("02.3-old", "FAIL", "needs exactly one line", "the old line form without values", c, files=with_n10({"02-inventory.md": INV2 + ["reference (b) %s: confirmed (2026-12-02)" % k for k in VALUES] + ["reference (b) confirmed by the owner desk: yes", "reference (b) recorded"]}))
    scenario("02.3-doc", "FAIL", "excludes a line", "another doc type recorded, the runner files still name 'general'", c, files=with_n10({"02-inventory.md": swap(INV2, "doc type: general", "doc type: leaflet") + refb()}))
    scenario("02.3-doc2", "FAIL", "needs a line", "doc type general, the runner files amended to another type", c, repo="doct", files=with_n10({"02-inventory.md": INV2 + refb()}))
    scenario("02.3-N10a", "FAIL", "the 'reference (b)' line of RAG_RERANKER does not carry what the decisions record's last N10 line gives", "the owner desk gave another reranker than the inventory line says", c, files=with_n10({"02-inventory.md": INV2 + refb()}, n10_of(refb()).replace("RAG_RERANKER=voyage", "RAG_RERANKER=cohere")))
    scenario("02.3-N10b", "FAIL", "holds no well-formed 'N10:", "the decisions record holds no N10 line", c, files={"02-inventory.md": INV2 + refb(), "01-decisions.md": DEFAULT_FILES["01-decisions.md"]})
    scenario("02.3-N10c", "FAIL", "the 'reference (b)' line of RAG_INJECTION_CHECK does not carry", "a line reads confirmed where the owner desk has not answered", c, files=with_n10({"02-inventory.md": INV2 + refb()}, n10_of(pend)))
    scenario("02.3-N10d", "FAIL", "does not give every key of G02-4 once", "an N10 line that leaves a key out", c, files=with_n10({"02-inventory.md": INV2 + refb()}, n10_of(refb()).replace("; system prompt set=no", "")))
    scenario("02.3-prod", "FAIL", "a product path differs", "A4: a committed product change", c, repo="prod", files=with_n10({"02-inventory.md": INV2 + refb()}))

    c = command("02", 4)
    full = lambda repo="base", **kw: {"02-inventory.md": INV2 + refb(), "README.md": readme(repo, **kw)}
    scenario("02.4-t", "PASS", "ok one", "registration record on confirmed values", c, files=with_n10(full()), commit=RM)
    scenario("02.4-t2", "PASS", "ok one", "registration record with one value pending", c, files=with_n10({"02-inventory.md": INV2 + pend, "README.md": readme()}), commit=RM)
    scenario("02.4-t3", "PASS", "ok one", "after the amendment: the record names the amendment commit", c, repo="refb", files=with_n10({"02-inventory.md": INV2 + corr, "README.md": readme("refb")}), commit=RM)
    scenario("02.4-A15", "FAIL", "not the last commit that changed", "A15: the record names the commit before the amendment", c, repo="refb", files=with_n10({"02-inventory.md": INV2 + corr, "README.md": [l if not l.startswith("gates commit") else "gates commit: " + gates_commit("base") for l in readme("refb")]}), commit=RM)
    scenario("02.4-A1", "FAIL", "not exactly SHA256SUMS", "A1: an untracked file under configs", c, repo="extra", files=with_n10(full("extra")), commit=RM)
    scenario("02.4-hash", "FAIL", "is not the hash of that file", "a wrong SHA256SUMS hash line", c, files=with_n10(full(sums=HC)), commit=RM)
    scenario("02.4-gold", "FAIL", "differs from its source", "the registration record's golden hash differs from the inventory's", c, files=with_n10(full(golden="a98e513b" + "d" * 56)), commit=RM)
    scenario("02.4-refb", "FAIL", "the amendment of G02-4 is missing", "A2 through task 4: a corrected value without the amendment", c, files=with_n10({"02-inventory.md": INV2 + corr, "README.md": readme()}), commit=RM)
    scenario("02.4-push", "FAIL", "registration pushed", "no pushed line", c, files=with_n10({"02-inventory.md": INV2 + refb(), "README.md": drop(readme(), "registration pushed")}), commit=RM)


def amended(name, record_first):
    """A copy of the base repository with one amendment of the gates file, and the registration record committed
    before it (record_first), or in the same commit."""
    root = REPOS / name
    shutil.rmtree(root, ignore_errors=True)
    shutil.copytree(REPOS / "base", root, symlinks=True)
    records = root / D
    records.mkdir(parents=True, exist_ok=True)
    (records / "README.md").write_text("fixture\n")
    if record_first:
        git(root, "add", "-f", str(records / "README.md"))
        git(root, "commit", "-q", "-m", "the registration record, too early")
    with open(root / P / "08.1-GATES.md", "a", encoding="utf-8") as handle:
        handle.write("\namendment paragraph (fixture): a value of reference (b)\n")
    git(root, "add", "-f", str(root / P / "08.1-GATES.md"), str(records / "README.md"))
    git(root, "commit", "-q", "-m", "amendment")


def run5(c, inv):
    """Plan check, iteration 5 (amendment paragraph 16): B5-2 (a secret's value under another form of its key), B5-3 (a
    truthful inventory with values that hold a blank), B5-4 (who reads 'set'), and the reviewer's records (chk5/atk2.py)."""
    def more(*lines):  # the truthful inventory with further well-formed value lines, the count line following
        return inv(after(swap(INV1, "(RAG 5)", "(RAG %d)" % (5 + len(lines))), "deployment value RAG_STAGE_TIMEOUTS", *lines))
    one = lambda old, new: inv(swap(INV1, old, new))  # one value line of the truthful inventory written otherwise
    looks = "looks like"
    scenario("B5-2a", "FAIL", looks, "B5-2 as the reviewer wrote it: 'Deployment value RAG_SIDECAR_SECRET: s3cr3tvalue'", c, files=inv(INV1 + ["Deployment value RAG_SIDECAR_SECRET: s3cr3tvalue"]))
    scenario("B5-2b", "FAIL", looks, "B5-2 as the reviewer wrote it: '- deployment value RAG_EVAL_SECRET: s3cr3tvalue'", c, files=inv(INV1 + ["- deployment value RAG_EVAL_SECRET: s3cr3tvalue"]))
    scenario("B5-2c", "FAIL", looks, "the reviewer's probe record chk5/i.md: no blank behind the colon", c, files=one("deployment value RAG_EVAL_SECRET: not set", "deployment value RAG_EVAL_SECRET:s3cret"))
    scenario("B5-2d", "FAIL", looks, "the same in a table row with the key in its first cell", c, files=inv(INV1 + ["| deployment value RAG_EVAL_SECRET | s3cr3tvalue |"]))
    secret = "names RAG_VECTOR_SYNC_SECRET, a variable of the secret class"
    scenario("B5-2e", "FAIL", secret, "a secret's name and value in a table row without the key", c, files=inv(INV1 + ["| RAG_VECTOR_SYNC_SECRET | s3cr3tvalue |"]))
    scenario("B5-2f", "FAIL", secret, "a secret's name in the middle of a sentence", c, files=inv(INV1 + ["The value of RAG_VECTOR_SYNC_SECRET is s3cr3tvalue today."]))
    scenario("B5-2g", "FAIL", secret, "the same in lower case, in a list item, with emphasis", c, files=inv(INV1 + ["- **rag_vector_sync_secret**: s3cr3tvalue"]))
    scenario("B5-2h", "FAIL", "RAG_EVAL_SECRET is a name of the secret class", "'set (value)' under a secret's exact key", c, files=one("deployment value RAG_EVAL_SECRET: not set", "deployment value RAG_EVAL_SECRET: set (s3cr3tvalue)"))
    scenario("B5-2i", "FAIL", "RAG_EVAL_SECRET is a name of the secret class", "'set value' under a secret's exact key", c, files=one("deployment value RAG_EVAL_SECRET: not set", "deployment value RAG_EVAL_SECRET: set s3cr3tvalue"))
    scenario("B5-2j", "FAIL", "RAG_SIDECAR_SECRET_X is a name of the secret class", "a name that holds SECRET and goes on", c, files=more("deployment value RAG_SIDECAR_SECRET_X: abc"))
    scenario("B5-2k", "FAIL", "RAG_MY_SECRETS is a name of the secret class", "a name that holds SECRET inside a longer word", c, files=more("deployment value RAG_MY_SECRETS: abc"))
    scenario("B5-2l", "FAIL", "RAG_VOICE_TOKEN_SECRET_V2 is a name of the secret class", "the reviewer's record S5: 'RAG_VOICE_TOKEN_SECRET_V2: abc'", c, files=more("deployment value RAG_VOICE_TOKEN_SECRET_V2: abc"))
    scenario("B5-3t", "PASS", "ok inventory values=8", "B5-3 truthful: a prompt hash, a hashed list value, a list value without a blank, a switch that holds TOKEN, an unset slot prompt",
             c, files=more("deployment value RAG_QUERY_VOICE_TRANSFORMS: condense_history,normalize_dates", "deployment value RAG_MAX_OUTPUT_TOKENS: off", "deployment value RAG_FT_EMBED_API_KEY: set"))
    scenario("B5-3t2", "PASS", "ok inventory values=5", "B5-3 truthful: no system prompt set", c, files=one("deployment value RAG_SYSTEM_PROMPT: sha256:" + HC, "deployment value RAG_SYSTEM_PROMPT: unset"))
    scenario("B5-3a", "FAIL", "prompt text", "the reviewer's record S1: the prompt text written into the record", c, files=one("deployment value RAG_SYSTEM_PROMPT: sha256:" + HC, "deployment value RAG_SYSTEM_PROMPT: You are a careful assistant. {{context}}"))
    scenario("B5-3b", "FAIL", "RAG_SYSTEM_PROMPT holds prompt text", "a prompt of one word, written out", c, files=one("deployment value RAG_SYSTEM_PROMPT: sha256:" + HC, "deployment value RAG_SYSTEM_PROMPT: Answer"))
    scenario("B5-3c", "FAIL", "holds a blank", "the reviewer's record S2: a value with a blank, written out", c, files=one("deployment value RAG_STAGE_TIMEOUTS: sha256:" + HD, 'deployment value RAG_STAGE_TIMEOUTS: {"embed": 800}'))
    scenario("B5-3d", "FAIL", "holds a blank or is longer than 64 characters", "a value of 65 characters, written out", c, files=one("deployment value RAG_STAGE_TIMEOUTS: sha256:" + HD, "deployment value RAG_STAGE_TIMEOUTS: " + "x" * 65))
    scenario("B5-3e", "FAIL", "sha256:<64 hex>", "a hash form that is no SHA-256", c, files=one("deployment value RAG_STAGE_TIMEOUTS: sha256:" + HD, "deployment value RAG_STAGE_TIMEOUTS: sha256:abc"))
    scenario("B5-3f", "FAIL", "RAG_FT_SLOT_A_QUERY_PROMPT holds prompt text", "a slot prompt of one word, written out", c, files=more("deployment value RAG_FT_SLOT_A_QUERY_PROMPT: query"))
    scenario("B5-4a", "FAIL", "RAG_LEXICAL_SEARCH is no name of the secret class", "B5-4: a switch written 'set' hides its value", c, files=one("deployment value RAG_LEXICAL_SEARCH: unset", "deployment value RAG_LEXICAL_SEARCH: set"))
    scenario("B5-4b", "FAIL", "RAG_LEXICAL_SEARCH is no name of the secret class", "the same with 'not set'", c, files=one("deployment value RAG_LEXICAL_SEARCH: unset", "deployment value RAG_LEXICAL_SEARCH: not set"))
    # the keyed-line rule on this record's lines, as the reviewer of slice B wrote them (chk5/atk.py is in t04.run5)
    for n, line in enumerate(["- chunks: 7", "Chunks: 7", "| chunks | 7 |", "**doc type**: leaflet", "- SITE-02: gap: grants", "inventory recorded: no", "- cli route: blocked"]):
        scenario("B5-1.%d" % n, "FAIL", FORM, "B5-1: the truthful inventory next to %r" % line, c, files=inv(INV1 + [line]))
    header = ["# Inventory (plan 08.1-02)", "", "This record holds counts, names and hashes; a value of the secret class is written set or not set.", "- read calls only", "| section | lines |", "|---------|-------|", "| database | 12 |"]
    scenario("B5-1.t", "PASS", "ok inventory", "truthful: a title, a sentence, a list item and a table that begin with no key of the record", c, files=inv(header + INV1))


def run4():
    """Plan check, iteration 4: B4-2, W4-3, W4-4, W4-7 and the class B4-1 on this plan's lines."""
    c = command("02", 1)
    inv = lambda lines: {"02-inventory.md": lines, **OPS("02")}
    scenario("B02.1-t", "PASS", "ok inventory values=5", "the truthful inventory: a secret reads 'not set', the prompt and a list value with a blank stand as hashes, each variable once", c, files=inv(INV1))
    leak = swap(INV1, "deployment value RAG_EVAL_SECRET: not set", "deployment value RAG_EVAL_SECRET: s3cretvalue1234567890abcdefghijkl")
    scenario("B02.1-secret", "FAIL", "RAG_EVAL_SECRET is a name of the secret class", "B4-2: a secret's value written into the inventory", c, files=inv(leak))
    scenario("B02.1-key", "FAIL", "RAG_INTERNAL_API_KEY is a name of the secret class", "B4-2: the value of a variable that ends _KEY", c, files=inv(swap(INV1, "deployment value RAG_LEXICAL_SEARCH: unset", "deployment value RAG_INTERNAL_API_KEY: abc123")))
    scenario("B02.1-url", "FAIL", "RAG_MONITOR_WEBHOOK_URL is a name of the secret class", "an address written out: it can carry a credential", c, files=inv(swap(INV1, "deployment value RAG_LEXICAL_SEARCH: unset", "deployment value RAG_MONITOR_WEBHOOK_URL: https://hooks.example.invalid/T0/B0/x")))
    scenario("B02.1-set", "PASS", "ok inventory", "the same three names as 'set'", c, files=inv(swap(swap(INV1, "RAG_EVAL_SECRET: not set", "RAG_EVAL_SECRET: set"), "deployment value RAG_LEXICAL_SEARCH: unset", "deployment value RAG_SIDECAR_URL: set")))
    scenario("B02.1-switch", "PASS", "ok inventory", "a switch whose name holds TOKEN or KEY without ending in it keeps its value", c, files=inv(swap(swap(INV1, "deployment value RAG_LEXICAL_SEARCH: unset", "deployment value RAG_MAX_OUTPUT_TOKENS: off"), "deployment value RAG_PIPELINE: legacy", "deployment value RAG_QUERY_LLM_MODEL: openai/gpt-4.1-nano")))
    dup = swap(INV1, "deployment value RAG_LEXICAL_SEARCH: unset", "deployment value RAG_PIPELINE: v2")
    scenario("B02.1-dup", "FAIL", "does not hold: distinct == listed", "W4-4: one variable listed twice with two values, the count unchanged", c, files=inv(dup))
    run5(c, inv)
    c = command("02", 2)
    g = lambda lines: {"02-inventory.md": lines}
    scenario("B02.2-t", "PASS", "ok calc", "the truthful counts again, with the split and the seven provenance values", c, files=g(INV2))
    scenario("B02.2-contract", "FAIL", "with another value than the line the check reads", "B4-1: 'golden v1 contract: valid' next to 'invalid (3 errors)'", c, files=g(INV2 + ["golden v1 contract: invalid (3 errors)"]))
    scenario("B02.2-prov", "FAIL", "does not hold: p1 + p2 + p3 + p4 + p5 + p6 + p7 == n", "W4-3: provenance counts that do not add up to the items", c, files=g(swap(INV2, "ragas_generated=476", "ragas_generated=3")))
    scenario("B02.2-prov2", "FAIL", "provenance", "the old open form of the provenance line", c, files=g(swap(INV2, PROV, "provenance: ragas_generated=476")))
    scenario("B02.2-split", "FAIL", "does not hold: dv + ts == n", "W4-3: split counts that do not add up to the items", c, files=g(swap(INV2, "split: dev=333 test=143", "split: dev=333 test=100")))
    scenario("B02.2-split2", "FAIL", "does not hold: dv == sel", "the dev count is not the selection population", c, files=g(swap(INV2, "split: dev=333 test=143", "split: dev=300 test=176")))
    scenario("B02.2-split3", "FAIL", "split: dev=", "no split line", c, files=g(drop(INV2, "split: dev=")))
    ev = swap(INV2, "golden v1 evidence documents: in train groups 300, in test groups 80, unmatched 0", "golden v1 evidence documents: in train groups 9999, in test groups 9999, unmatched 9999")
    scenario("B02.2-ev", "FAIL", "does not hold: et + ev <= files", "W4-3: more evidence documents in manifest groups than the manifest has files", c, files=g(ev))
    c = command("02", 4)
    full = lambda repo="base": with_n10({"02-inventory.md": INV2 + refb(), "README.md": readme(repo)})
    scenario("B02.4-nocommit", "FAIL", "README.md exists and is in no commit", "W4-7: the registration record is not committed, so the order cannot be shown", c, files=full())
    amended("early", True)
    scenario("B02.4-early", "FAIL", "08.1-GATES.md was not last changed before README.md was first committed", "W4-7: the registration record committed before the amendment", c, repo="early", files=full("early"), commit=RM)
    amended("same", False)
    scenario("B02.4-same", "FAIL", "the commit that last changed the first file also added the later file", "W4-7: the amendment and the registration record in one commit", c, repo="same", files=full("same"), commit=RM)


def run8():
    """Plan check, iteration 5 (stage 8b): C5-2 and the sentence on titles (tasks 1 and 4)."""
    cmds = [("1", command("02", 1)), ("2", command("02", 2)), ("3", command("02", 3, 0)), ("4", command("02", 4, 0))]
    done = lambda inv, repo="base", rm=None, ops=None: dict(repo=repo, commit=RM, files=with_n10({"02-inventory.md": inv, "README.md": readme(repo) if rm is None else rm, **(OPS("02") if ops is None else ops)}))
    title = ["# Inventory of the medical project and its deployment (plan 08.1-02)", "", "This record holds counts, names and hashes only; a value of the secret class is written set or not set.", ""]
    rm = ["# Phase 8.1 live records: the registration", "", "The records of this directory hold counts, names, hashes and dates only.", ""] + readme()
    pend = refb("no (pending)", RAG_INJECTION_CHECK="pending")
    finished("02", cmds, [("fin", "every value confirmed, the registration record committed", done(INV2 + refb())),
                          ("doc", "each record with its header and its privacy sentence, the operations log with one line per call", done(title + INV2 + refb(), rm=rm, ops=ops_log("02"))),
                          ("pend", "one value of reference (b) pending", done(INV2 + pend)),
                          ("corr", "a corrected value after its amendment commit", done(INV2 + refb(RAG_RERANKER="corrected cohere"), "refb")),
                          ("doct", "another doc type, the eight runner files amended", done(swap(INV2, "doc type: general", "doc type: leaflet") + refb(), "doct"))])
    fin = INV2 + refb()
    f = lambda lines: done(lines)["files"]
    later("02", "1", cmds[0][1], [("chunks", fin, "- chunks: 7"), ("site", fin, "SITE-02: gap: grants"), ("closing", fin, "inventory recorded: no"), ("route", fin, "| cli route | blocked |")], f, commit=RM)
    later("02", "2", cmds[1][1], [("contract", fin, "golden v1 contract: invalid (3 errors)"), ("sel", fin, "selection population: 1 (answerable 1, no-answer 0)"), ("closing", fin, "golden v1 recorded: no")], f, commit=RM)
    later("02", "3", cmds[2][1], [("doc", fin, "doc type: leaflet"), ("closing", fin, "- reference (b) recorded: no")], f, commit=RM)
    scenario("C02.3-refb", "FAIL", "reference (b) RAG_RERANKER needs exactly one line", "C5-2: the finished record next to a second line of a value of reference (b), under the command of task 3", cmds[2][1],
             **done(fin + ["reference (b) RAG_RERANKER: pending (2026-12-03)"]))
    later("02", "4", cmds[3][1], [("closing", fin, "reference (b) recorded: no")], f, commit=RM)
    scenario("C02.4-push", "FAIL", KEYED, "the registration record next to 'registration pushed: no'", cmds[3][1], **done(fin, rm=readme() + ["registration pushed: no"]))
    # the sentence of task 4: a title of the registration record that begins with a key the command reads
    scenario("H02.4-commit", "FAIL", KEYED, "a title that begins with a key: '# Registration commit: see below'", cmds[3][1], **done(fin, rm=["# Registration commit: see below", ""] + readme()))
    scenario("H02.4-ref", "FAIL", KEYED, "a sentence that begins with a key: 'Reference (a): and reference (b)'", cmds[3][1], **done(fin, rm=readme() + ["Reference (a): and reference (b)"]))
    scenario("H02.4-block", "FAIL", "looks like", "a title that repeats the first line of the block: '# Registered before run'", cmds[3][1], **done(fin, rm=["# Registered before run", ""] + readme()))


if __name__ == "__main__":
    run()
    run4()
    run8()
    sys.exit(finish())
