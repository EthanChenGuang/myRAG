"""Plan 08.1-05, label MREV (gates section GM, paragraphs 52 and 54): the machine review in the reviewer's place, and
the local split of plan 08.1-16.

Reader `claude-fable-5-2` (effort medium, max_tokens 800; one technical second pass at 2000 for requests without a
verdict for a technical reason: a reply cut at the bound, a result that did not succeed, a reply that fails its schema;
a refusal is not sent again; a request with a verdict is never sent again). Drafter `claude-opus-5-5` (effort high, the
bound below for whole items; a refusal, a cut reply, a failed result or a schema failure is sent once more in one repeat
batch, GM-1). Both through the Message Batches interface of https://api.anthropic.com only, structured output by JSON
schema, no temperature, no forced tool call, no fallback model. A response whose `model` is not the pinned id is an
error of that request (`model mismatch`) and is not resent. An item without a verdict is `unread`: never approved, never
kept, never frozen.

Run every command from a copy of this file outside the repository, in the eval environment:
  env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY uv run --directory eval python -I <copy> <cmd> ...

  pin-check  --record R                                     the record's last `gates commit:` names GATES_COMMIT
  packets    --work W --golden G --chunks X --notice N [--benchmark-pack B]   local: sample, reader packets
  run        --work W --step S [--record R] [--fake [--fake-plan F] --cap USD] [--dry-run] [--no-wait]
             S: pilot | sample-rest | draft | draft-read | topup-draft | topup-read   (paid unless --fake/--dry-run)
             draft needs --verdict-docs V once (recorded in W/inputs.json)
  handover   --work W                                       local: kept.jsonl and the drop counts
  status     --work W [--record R | --cap USD]              local: spend per role and the limits
  split      --kept K --manifest M --out-dir O [--verdict-docs V]   local, plan 08.1-16: the tool's split, the files
  map-verdict --work W --verdict-list V --documents D   local: VERDICT file names to ids (W/verdict-document-ids.txt)

Every output under W is private (eval/golden/private/medical/review-machine/). The script prints counts, hashes,
amounts and record lines only: never a question, answer, quote, passage, reason text or any part of the key. The key is
read by `rag_eval.golden_review.anthropic_client.build_client` only; this file never reads the key variable. `--fake`
replaces the client by a local stand-in (no network) and `--dry-run` builds and prices the requests without a client.
"""
import argparse
import csv
import datetime
import hashlib
import json
import math
import os
import random
import re
import sys
import time
import unicodedata
from collections import Counter, defaultdict
from decimal import ROUND_DOWN, ROUND_HALF_UP, ROUND_UP, Decimal
from pathlib import Path

# The gates commit that holds paragraph 54 (branch plan/08.1-machine-review). If a trunk merge rewrites it, the plan
# names the new commit and this constant is updated in a new script commit (paragraph 54, "The helper pins").
GATES_COMMIT = "f694c327aa750b1f118217f548e5732d0b9e2dd0"

READER_MODEL, DRAFTER_MODEL = "claude-fable-5-2", "claude-opus-5-5"
READER_EFFORT, READER_MAX_TOKENS, READER_SECOND_MAX_TOKENS = "medium", 800, 2000
DRAFTER_EFFORT, DRAFTER_MAX_TOKENS, DRAFTER_OUTPUT_RESERVE = "high", 16000, 8000
# USD per million tokens, standard rate (GM-12, configs/golden-review.medical.json); a batch pays BATCH_RATE of it.
PRICES = {READER_MODEL: (Decimal("8.00"), Decimal("40.00")), DRAFTER_MODEL: (Decimal("4.00"), Decimal("20.00"))}
BATCH_RATE = Decimal("0.5")
INPUT_MARGIN = Decimal("1.2")            # local token counts are cl100k (or chars/3); the provider counts more
DRAFT_UNIT_UPPER = Decimal("0.116")      # GM-12 upper-bound cost of one draft request

SAMPLE_SEED, SEEDED_N, PILOT_N, CANDIDATES = 20261128, 60, 20, 8
WINDOW_CHARS, WINDOW_SEED_ROUND, WINDOW_SEED_TOPUP = 60000, 20261128, 20261129
EVIDENCE_CHARS, CANDIDATE_CHARS = 4000, 1500
FLOOR_ITEMS, FLOOR_NO_ANSWER, TARGET_PER_CATEGORY = 100, 25, 51
CATEGORIES = ("general", "colloquial", "no_answer")
DRAFT_KIND = {"general": "general", "colloquial": "colloquial", "no_answer": "must_refuse"}
REASONS = ("wrong_answer", "evidence_does_not_support", "ambiguous_question", "answer_present_although_no_answer",
           "other")
REASON_LABEL = {"wrong_answer": "wrong answer", "evidence_does_not_support": "evidence does not support",
                "ambiguous_question": "ambiguous question",
                "answer_present_although_no_answer": "answer present although marked no-answer", "other": "other"}
REFUSED_VARS = ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "FT_ANTHROPIC_API_KEY")
PROVIDER = "https://api.anthropic.com"
MACHINE_TAG = "machine_reviewed"
STEPS = {"pilot": ("reader", 4), "sample-rest": ("reader", 5), "draft": ("drafter", 6), "draft-read": ("reader", 7),
         "topup-draft": ("drafter", 8), "topup-read": ("reader", 9)}
ROLE_MODEL = {"reader": READER_MODEL, "drafter": DRAFTER_MODEL}
BLOCK_KIND = {"refusal": "refusal", "cut": "truncated", "invalid": "invalid output", "http": "http",
              "mismatch": "model mismatch", "limit": "http"}

# ------------------------------------------------------------------ instructions and schemas (fixed before use)

READER_ITEM_SYSTEM = """You check one question-and-answer test item that is used to measure a document search service.
You receive the question, the expected answer (absent when the item is marked as having no answer in the documents),
the evidence quotes with the passage that holds each, and up to eight candidate passages that a local keyword ranking
found for the question. Read only what the request gives you.

Approve the item when all of these hold: the question is clear and has one reading; for an item with an expected
answer, the evidence passages support that answer and the answer is right by them; for an item marked as having no
answer, nothing in the passages you were given answers the question. Otherwise reject it with exactly one reason kind:
- wrong_answer: the expected answer is wrong or incomplete by the evidence;
- evidence_does_not_support: the evidence passages do not support the expected answer;
- ambiguous_question: the question has more than one reasonable reading or cannot be answered as asked;
- answer_present_although_no_answer: the item is marked as having no answer, but a passage you were given answers it;
- other: any other defect that makes the item unfit as a test item.
With approve, the reason kind is none. Judge only; do not rewrite the item. Reply with the JSON object only."""

READER_DRAFT_SYSTEM = READER_ITEM_SYSTEM.replace(
    "Reply with the JSON object only.",
    """Also give the item's category, one of:
- general: a question worded as a professional of the field would word it, answerable from the evidence;
- colloquial: a question worded as a lay person would word it, answerable from the evidence;
- no_answer: a question the service must decline, because the documents do not answer it.
Give the category the item has as written, whatever its marks say. Reply with the JSON object only.""")

READER_BENCHMARK_SYSTEM = """You receive one question taken from a question set that was written against given
documents. The document is not shown. Say whether the question can be understood and answered as a self-contained
question by someone who has never seen that document: yes when it names what it asks about and needs no reference to
a passage, a figure, a table or a text that was given with it; no otherwise. Reply with the JSON object only."""

READER_NOTICE_SYSTEM = """You receive one sentence and the purpose it must serve. Check that the sentence is correct,
natural and plain in its language, and that it says what the purpose states, no more and no less. Return the sentence
unchanged when it is right; otherwise return it with its wording corrected, in the same language, as one sentence.
Reply with the JSON object only."""

DRAFTER_SYSTEM = """You write test items for a document search service from one document, given as numbered chunks.
Write in the language of the document. Write at most one item of each kind the request asks for:
- general: a question a professional of the field would ask, answerable from this document alone;
- colloquial: a question a lay person would ask in everyday words, answerable from this document alone;
- must_refuse: a question the service must decline because no document answers it. It names no document. Ask about a
  matter close to this document's subject that the document does not cover, or about something unlikely to be in any
  document of such a collection. Its answer must not appear in this document.
For general and colloquial items give the expected answer, short and complete, and one or more evidence quotes. Each
quote is copied character for character from one chunk, with that chunk's label, and the quotes together support the
answer. A must_refuse item has an empty expected answer and no evidence. Do not copy a heading as a question. When the
document gives nothing to ask, set abstain to true and give no items. Reply with the JSON object only."""

_REASON_ENUM = list(REASONS) + ["none"]
SAMPLE_SCHEMA = {"type": "object", "additionalProperties": False, "required": ["verdict", "reason_kind"],
                 "properties": {"verdict": {"type": "string", "enum": ["approve", "reject"]},
                                "reason_kind": {"type": "string", "enum": _REASON_ENUM}}}
DRAFT_READ_SCHEMA = {"type": "object", "additionalProperties": False, "required": ["verdict", "reason_kind", "category"],
                     "properties": {"verdict": {"type": "string", "enum": ["approve", "reject"]},
                                    "reason_kind": {"type": "string", "enum": _REASON_ENUM},
                                    "category": {"type": "string", "enum": list(CATEGORIES)}}}
BENCHMARK_SCHEMA = {"type": "object", "additionalProperties": False, "required": ["answerable_alone"],
                    "properties": {"answerable_alone": {"type": "string", "enum": ["yes", "no"]}}}
NOTICE_SCHEMA = {"type": "object", "additionalProperties": False, "required": ["sentence", "unchanged"],
                 "properties": {"sentence": {"type": "string"}, "unchanged": {"type": "boolean"}}}
DRAFT_SCHEMA = {
    "type": "object", "additionalProperties": False, "required": ["abstain", "items"],
    "properties": {
        "abstain": {"type": "boolean"},
        "items": {"type": "array", "items": {
            "type": "object", "additionalProperties": False,
            "required": ["kind", "question", "expected_answer", "evidence"],
            "properties": {
                "kind": {"type": "string", "enum": ["general", "colloquial", "must_refuse"]},
                "question": {"type": "string"},
                "expected_answer": {"type": "string"},
                "evidence": {"type": "array", "items": {
                    "type": "object", "additionalProperties": False, "required": ["chunk", "quote"],
                    "properties": {"chunk": {"type": "string"}, "quote": {"type": "string"}}}}}}}}}
# limits the script checks itself (kept out of the provider schema)
MAX_DRAFT_ITEMS, MAX_NOTICE_CHARS = 3, 600
SCHEMA_OF = {"sample": SAMPLE_SCHEMA, "draft-read": DRAFT_READ_SCHEMA, "benchmark": BENCHMARK_SCHEMA,
             "notice": NOTICE_SCHEMA, "draft": DRAFT_SCHEMA}
SYSTEM_OF = {"sample": READER_ITEM_SYSTEM, "draft-read": READER_DRAFT_SYSTEM, "benchmark": READER_BENCHMARK_SYSTEM,
             "notice": READER_NOTICE_SYSTEM, "draft": DRAFTER_SYSTEM}


def instructions_sha256():
    body = json.dumps({"system": SYSTEM_OF, "schema": SCHEMA_OF}, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(body.encode("utf-8")).hexdigest()


# ------------------------------------------------------------------ small helpers

def say(*parts):
    print("[machine-review]", *parts, flush=True)


def line(text):
    """A record line, printed as is for the session to copy."""
    print(text, flush=True)


def today():
    return datetime.datetime.now(datetime.timezone.utc).date().isoformat()


def utc_minute():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ")


def read_jsonl(path):
    path = Path(path)
    if not path.exists():
        return []
    with path.open(encoding="utf-8") as fh:
        return [json.loads(x) for x in fh if x.strip()]


def write_jsonl(path, rows, mode="w"):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open(mode, encoding="utf-8") as fh:
        for row in rows:
            fh.write(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n")


def write_json(path, obj):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, sort_keys=True, indent=1) + "\n", encoding="utf-8")
    os.replace(tmp, path)


def read_json(path, default=None):
    path = Path(path)
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def file_sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for block in iter(lambda: fh.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def usd(value):
    return Decimal(value).quantize(Decimal("0.01"), rounding=ROUND_UP)


def floor_cent(value):
    return Decimal(value).quantize(Decimal("0.01"), rounding=ROUND_DOWN)


_ENC = None


def ntok(text):
    """Local token count: cl100k when tiktoken is installed, else one token per three characters."""
    global _ENC
    if _ENC is None:
        try:
            import tiktoken
            _ENC = tiktoken.get_encoding("cl100k_base")
        except Exception:  # noqa: BLE001 - offline fallback
            _ENC = False
    if _ENC is False:
        return max(1, math.ceil(len(text) / 3))
    return len(_ENC.encode(text, disallowed_special=()))


def guard_env(environ=None):
    """GM-2: refuse when another Anthropic key variable is present (presence only) or the base address is another."""
    env = os.environ if environ is None else environ
    found = [name for name in REFUSED_VARS if name in env]
    if found:
        raise SystemExit(f"refused: {found[0]} is set; run under env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN "
                         "-u FT_ANTHROPIC_API_KEY")
    base = env.get("ANTHROPIC_BASE_URL")
    if base is not None and base.rstrip("/") != PROVIDER:
        raise SystemExit("refused: ANTHROPIC_BASE_URL names another address")


# ------------------------------------------------------------------ the record: pin, cap

GATES_LINE = re.compile(r"^gates commit: ([0-9a-f]{7,40})\s*$", re.M)
CAP_LINE = re.compile(r"^MREV cap approved: \$([0-9]+\.[0-9]{2}) \((20[0-9]{2}-[0-9]{2}-[0-9]{2})\)\s*$", re.M)
START_LINE = re.compile(r"^MREV owner start: 20[0-9]{2}-[0-9]{2}-[0-9]{2}\s*$", re.M)


def pin_check(record_path):
    """None when the record's last `gates commit:` line names GATES_COMMIT (full or a prefix of 7+), else a reason."""
    try:
        body = Path(record_path).read_text(encoding="utf-8")
    except OSError:
        return "record not readable"
    found = GATES_LINE.findall(body)
    if not found:
        return "record has no gates commit line"
    if not GATES_COMMIT.startswith(found[-1]):
        return f"record names gates commit {found[-1]}, the script pins {GATES_COMMIT}"
    return None


def record_cap(record_path):
    body = Path(record_path).read_text(encoding="utf-8")
    caps = CAP_LINE.findall(body)
    if not caps or not START_LINE.search(body):
        return None
    return Decimal(caps[-1][0])


def role_limits(cap):
    cap = Decimal(cap)
    return {"reader": floor_cent(cap * 2 / 3), "drafter": floor_cent(cap / 3)}


# ------------------------------------------------------------------ prices, spend

def request_tokens(params):
    text = params["system"] + "".join(m["content"] for m in params["messages"])
    return ntok(text)


def estimate(params_list, model):
    pin, pout = PRICES[model]
    total = Decimal(0)
    for params in params_list:
        reserve = DRAFTER_OUTPUT_RESERVE if model == DRAFTER_MODEL else params["max_tokens"]
        total += Decimal(request_tokens(params)) * INPUT_MARGIN * pin + Decimal(reserve) * pout
    return total * BATCH_RATE / Decimal(1_000_000)


def usage_cost(model, usage):
    pin, pout = PRICES[model]
    tokens_in = int(usage.get("input_tokens") or 0)
    write = int(usage.get("cache_creation_input_tokens") or 0)
    read = int(usage.get("cache_read_input_tokens") or 0)
    tokens_out = int(usage.get("output_tokens") or 0)
    raw = (Decimal(tokens_in) + Decimal(write) * Decimal("1.25") + Decimal(read) * Decimal("0.1")) * pin
    return (raw + Decimal(tokens_out) * pout) * BATCH_RATE / Decimal(1_000_000)


def spend_path(work):
    return Path(work) / "run" / "spend.jsonl"


def settled(work, role=None, step=None):
    total = Decimal(0)
    for row in read_jsonl(spend_path(work)):
        if (role is None or row["role"] == role) and (step is None or row["step"] == step):
            total += Decimal(row["usd"])
    return total


def check_fake_mix(work, fake):
    rows = read_jsonl(spend_path(work))
    if any(bool(r.get("fake")) != bool(fake) for r in rows):
        raise SystemExit("refused: the run directory mixes fake and real spend; use another --work")


# ------------------------------------------------------------------ text, BM25

WORD = re.compile(r"\w+", re.UNICODE)


def norm(text):
    text = unicodedata.normalize("NFKC", text).lower().replace("’", "'").replace("‘", "'")
    return re.sub(r"\s+", " ", text).strip()


def words(text):
    return WORD.findall(norm(text))


class BM25:
    """BM25 k1 1.2, b 0.75 over the export's chunk texts (the lexical leg of mem_common.bm25_index), pure Python."""

    def __init__(self, texts, k1=1.2, b=0.75):
        self.k1, self.b = k1, b
        docs = [Counter(words(t)) for t in texts]
        self.lens = [sum(d.values()) for d in docs]
        self.n = len(docs)
        self.avg = (sum(self.lens) / self.n) if self.n else 1.0
        df = Counter()
        for d in docs:
            df.update(d.keys())
        self.post = defaultdict(list)
        for i, d in enumerate(docs):
            for w, tf in d.items():
                self.post[w].append((i, tf))
        self.idf = {w: math.log(1 + (self.n - c + 0.5) / (c + 0.5)) for w, c in df.items()}

    def search(self, query, depth=CANDIDATES):
        scores = defaultdict(float)
        for w in set(words(query)):
            for i, tf in self.post.get(w, ()):
                scores[i] += self.idf[w] * tf * (self.k1 + 1) / (tf + self.k1 * (1 - self.b + self.b * self.lens[i] / self.avg))
        ranked = sorted(scores.items(), key=lambda kv: (-kv[1], kv[0]))
        return [i for i, _ in ranked[:depth]]


def load_chunks(path):
    """The formal export: {id, document_id, section_path, text, embedding}; the embedding is dropped."""
    chunks = []
    with open(path, encoding="utf-8") as fh:
        for raw in fh:
            if not raw.strip():
                continue
            row = json.loads(raw)
            chunks.append({"id": row["id"], "document_id": str(row["document_id"]).lower(),
                           "section_path": row.get("section_path") or [], "text": row["text"]})
    return chunks


def section_of(chunk):
    path = chunk.get("section_path") or []
    if isinstance(path, str):
        return path
    return " > ".join(str(p) for p in path)


def cut(text, limit):
    return text if len(text) <= limit else text[:limit] + " [...]"


# ------------------------------------------------------------------ inputs

FILE_NAME = re.compile(r"[^/\\\s]+\.[a-z0-9]{2,5}")


def load_verdict_docs(path):
    """One document id per line, a JSON list, or JSON lines with `document_id` (or `id`)."""
    body = Path(path).read_text(encoding="utf-8").strip()
    if body.startswith("["):
        return [str(x).lower() for x in json.loads(body)]
    out = []
    for raw in body.splitlines():
        raw = raw.strip()
        if not raw or raw.startswith("#"):
            continue
        if raw.startswith("{"):
            row = json.loads(raw)
            out.append(str(row.get("document_id") or row["id"]).lower())
        else:
            out.append(raw.split()[0].lower())
    return out


def load_benchmark(path):
    """JSON lines each with `question` and an optional `id`, or CSV with a header naming `question` (and `id`):
    CSV when the file ends in .csv or its first line does not open a JSON object."""
    path = Path(path)
    with path.open(encoding="utf-8-sig") as fh:
        first = next((x for x in fh if x.strip()), "")
    if path.suffix.lower() == ".csv" or (first and not first.lstrip().startswith("{")):
        with path.open(encoding="utf-8-sig", newline="") as fh:
            reader = csv.DictReader(fh)
            if "question" not in (reader.fieldnames or []):
                raise SystemExit("refused: the benchmark CSV has no `question` column")
            rows = [r for r in reader if any((v or "").strip() for v in r.values() if isinstance(v, str))]
    else:
        rows = read_jsonl(path)
    out = []
    for n, r in enumerate(rows):
        question = str(r.get("question") or "").strip()
        if not question:
            raise SystemExit(f"refused: benchmark row {n + 1} has no question")
        out.append({"qid": str(r.get("id") or f"b{n:02d}"), "question": question})
    return out


def record_inputs(work, **paths):
    inputs = read_json(Path(work) / "inputs.json", {})
    for name, path in paths.items():
        if path:
            inputs[name] = {"path": os.path.abspath(path), "sha256": file_sha256(path)}
    write_json(Path(work) / "inputs.json", inputs)
    return inputs


def input_path(work, name, required=True):
    inputs = read_json(Path(work) / "inputs.json", {})
    entry = inputs.get(name)
    if entry is None:
        if required:
            raise SystemExit(f"refused: input {name} not recorded in {work}/inputs.json")
        return None
    if file_sha256(entry["path"]) != entry["sha256"]:
        raise SystemExit(f"refused: input {name} changed since it was recorded")
    return entry["path"]


# ------------------------------------------------------------------ the golden v1 sample (G05-2, GM-4)

def draw_sample(items):
    """Every no-answer item, every item with more than one evidence span, and a seeded 60 of the rest (seed 20261128).
    The seeded order: the drawn ids sorted, then shuffled by the same generator."""
    na = sorted(i["id"] for i in items if not i["answerable"])
    me = sorted(i["id"] for i in items if i["answerable"] and len(i.get("gold_evidence") or []) > 1)
    rest = sorted(i["id"] for i in items if i["answerable"] and len(i.get("gold_evidence") or []) <= 1)
    rng = random.Random(SAMPLE_SEED)
    seeded = rng.sample(rest, min(SEEDED_N, len(rest)))
    group = {**{x: "no-answer" for x in na}, **{x: "multi-evidence" for x in me}, **{x: "seeded" for x in seeded}}
    order = sorted(group)
    rng.shuffle(order)
    return [(x, group[x]) for x in order], (len(na), len(me), len(seeded))


def evidence_chunks(span, chunks, by_doc):
    quote = norm(span["quote"])
    doc = str(span.get("document_id") or "").lower()
    pool = by_doc.get(doc) or range(len(chunks))
    for i in pool:
        if span["quote"] in chunks[i]["text"] or quote in norm(chunks[i]["text"]):
            return chunks[i]["text"]
    return None


def render_item(question, expected, spans, candidates, answerable):
    parts = [f"Item marked: {'has an answer in the documents' if answerable else 'has no answer in the documents'}",
             "", "Question:", question, ""]
    if answerable:
        parts += ["Expected answer:", expected or "", ""]
        for n, (quote, passage) in enumerate(spans, 1):
            parts += [f"Evidence {n}, quote:", quote, f"Evidence {n}, passage that holds it:",
                      cut(passage, EVIDENCE_CHARS) if passage else "(no passage of the export holds this quote)", ""]
    parts.append("Candidate passages (local keyword ranking, best first):")
    for n, text in enumerate(candidates, 1):
        parts += [f"[{n}]", cut(text, CANDIDATE_CHARS)]
    return "\n".join(parts)


def reader_params(kind, user, max_tokens=READER_MAX_TOKENS):
    return {"model": READER_MODEL, "max_tokens": max_tokens, "system": SYSTEM_OF[kind],
            "messages": [{"role": "user", "content": user}],
            "output_config": {"effort": READER_EFFORT, "format": {"type": "json_schema", "schema": SCHEMA_OF[kind]}}}


def drafter_params(user):
    return {"model": DRAFTER_MODEL, "max_tokens": DRAFTER_MAX_TOKENS, "system": DRAFTER_SYSTEM,
            "messages": [{"role": "user", "content": user}],
            "output_config": {"effort": DRAFTER_EFFORT, "format": {"type": "json_schema", "schema": DRAFT_SCHEMA}}}


def pid_of(*parts):
    return "p" + hashlib.sha256("\0".join(parts).encode("utf-8")).hexdigest()[:24]


def cmd_packets(a):
    work = Path(a.work)
    if (work / "packets.jsonl").exists() and not a.force:
        raise SystemExit("refused: packets exist; the sample is drawn once (use --force only before any paid step)")
    if a.force and read_jsonl(spend_path(work)):
        raise SystemExit("refused: a step has spend; packets are not rebuilt")
    record_inputs(work, golden=a.golden, chunks=a.chunks, notice=a.notice, benchmark=a.benchmark_pack)
    items = read_jsonl(a.golden)
    chunks = load_chunks(a.chunks)
    by_doc = defaultdict(list)
    for i, c in enumerate(chunks):
        by_doc[c["document_id"]].append(i)
    index = BM25([c["text"] for c in chunks])
    by_id = {i["id"]: i for i in items}
    order, (n_na, n_me, n_seed) = draw_sample(items)
    packets = []
    for n, (item_id, group) in enumerate(order):
        item = by_id[item_id]
        spans = [(s["quote"], evidence_chunks(s, chunks, by_doc)) for s in item.get("gold_evidence") or []]
        cands = [chunks[i]["text"] for i in index.search(item["question"])]
        user = render_item(item["question"], item.get("expected_answer"), spans, cands, bool(item["answerable"]))
        packets.append({"pid": pid_of("sample", item_id), "kind": "sample", "order": n, "group": group,
                        "item_id": item_id, "user": user})
    bench = load_benchmark(a.benchmark_pack) if a.benchmark_pack else []
    for n, q in enumerate(bench):
        packets.append({"pid": pid_of("benchmark", q["qid"]), "kind": "benchmark", "order": n, "qid": q["qid"],
                        "user": "Question:\n" + q["question"]})
    notice = json.loads(Path(a.notice).read_text(encoding="utf-8"))
    if not str(notice.get("sentence") or "").strip() or not str(notice.get("purpose") or "").strip():
        raise SystemExit("refused: the notice file needs {\"purpose\": ..., \"sentence\": ...}")
    packets.append({"pid": pid_of("notice", "1"), "kind": "notice", "order": 0,
                    "user": "Purpose:\n" + notice["purpose"].strip() + "\n\nSentence:\n" + notice["sentence"].strip()})
    write_jsonl(work / "packets.jsonl", packets)
    line(f"sample: {len(order)} (no-answer {n_na}, multi-evidence {n_me}, seeded {n_seed})")
    line(f"reader packets: golden={len(order)} benchmark={len(bench)} notice=1 sha256 {file_sha256(work / 'packets.jsonl')}")
    line(f"machine review instructions sha256: {instructions_sha256()}")


# ------------------------------------------------------------------ drafting (GM-6)

def doc_window(doc_chunks, seed, doc_id):
    """The document's chunks in export order, cut to WINDOW_CHARS by a seeded contiguous window on chunk bounds."""
    total = sum(len(c["text"]) for c in doc_chunks)
    if total <= WINDOW_CHARS:
        return list(doc_chunks)
    rng = random.Random(f"{seed}:{doc_id}")
    starts = []
    for s in range(len(doc_chunks)):
        if sum(len(c["text"]) for c in doc_chunks[s:]) >= WINDOW_CHARS or s == 0:
            starts.append(s)
    start = rng.choice(starts)
    out, size = [], 0
    for c in doc_chunks[start:]:
        if out and size + len(c["text"]) > WINDOW_CHARS:
            break
        out.append(c if size + len(c["text"]) <= WINDOW_CHARS else dict(c, text=c["text"][:WINDOW_CHARS - size]))
        size += len(out[-1]["text"])
    return out


def draft_user(window, kinds):
    asked = ", ".join(kinds)
    parts = [f"Kinds asked for: {asked}. Write at most one item of each kind asked for.", "", "Document chunks:"]
    for n, c in enumerate(window, 1):
        parts += [f"[C{n}]", c["text"], ""]
    return "\n".join(parts)


def draft_entries(work, round_name):
    chunks = load_chunks(input_path(work, "chunks"))
    docs = load_verdict_docs(input_path(work, "verdict_docs"))
    by_doc = defaultdict(list)
    for c in chunks:
        by_doc[c["document_id"]].append(c)
    if round_name == "round":
        seed, kinds = WINDOW_SEED_ROUND, [DRAFT_KIND[c] for c in CATEGORIES]
    else:
        plan = read_json(Path(work) / "topup.json")
        if not plan or not plan.get("short"):
            raise SystemExit("refused: no top-up is needed (topup.json lists no short category)")
        seed, kinds = WINDOW_SEED_TOPUP, [DRAFT_KIND[c] for c in plan["short"]]
    entries, missing = [], 0
    for doc in docs:
        window = doc_window(by_doc.get(doc, []), seed, doc)
        if not window:
            missing += 1
        labels = {f"C{n}": c["id"] for n, c in enumerate(window, 1)}
        pid = pid_of(round_name, doc)
        entries.append((pid, drafter_params(draft_user(window, kinds)),
                        {"kind": "draft", "document_id": doc, "labels": labels, "kinds": kinds}))
    names = [doc for doc in docs if doc not in by_doc and FILE_NAME.fullmatch(doc)]
    if names:
        raise SystemExit(f"refused: {len(names)} of {len(docs)} VERDICT entries are file names, not document ids; "
                         f"the formal export holds no file name to map them (its rows carry id, document_id, "
                         f"section_path, text); unmapped file names: {len(names)}")
    if missing:
        raise SystemExit(f"refused: {missing} VERDICT documents have no chunk in the formal export")
    return entries


# ------------------------------------------------------------------ schema validation and reply reading

def validate(schema, value, where="$"):
    """The subset of JSON schema the schemas above use; returns an error string or None."""
    t = schema.get("type")
    if t == "object":
        if not isinstance(value, dict):
            return f"{where}: not an object"
        props = schema.get("properties", {})
        for key in schema.get("required", []):
            if key not in value:
                return f"{where}: missing {key}"
        if schema.get("additionalProperties") is False:
            extra = set(value) - set(props)
            if extra:
                return f"{where}: extra keys"
        for key, sub in props.items():
            if key in value:
                err = validate(sub, value[key], f"{where}.{key}")
                if err:
                    return err
        return None
    if t == "array":
        if not isinstance(value, list):
            return f"{where}: not an array"
        for n, v in enumerate(value):
            err = validate(schema.get("items", {}), v, f"{where}[{n}]")
            if err:
                return err
        return None
    if t == "string":
        if not isinstance(value, str):
            return f"{where}: not a string"
    elif t == "boolean":
        if not isinstance(value, bool):
            return f"{where}: not a boolean"
    if "enum" in schema and value not in schema["enum"]:
        return f"{where}: not in the closed list"
    return None


def parse_reply(kind, text):
    """(reply, None) for a reply that passes its schema and the script's own rules, else (None, 'invalid')."""
    try:
        reply = json.loads(text)
    except (TypeError, ValueError):
        return None, "invalid"
    if validate(SCHEMA_OF[kind], reply):
        return None, "invalid"
    if kind in ("sample", "draft-read"):
        if (reply["verdict"] == "approve") != (reply["reason_kind"] == "none"):
            return None, "invalid"
    if kind == "notice":
        s = reply["sentence"].strip()
        if not s or len(s) > MAX_NOTICE_CHARS or "\n" in s:
            return None, "invalid"
    if kind == "draft":
        if len(reply["items"]) > MAX_DRAFT_ITEMS or (reply["abstain"] and reply["items"]):
            return None, "invalid"
    return reply, None


def _get(obj, name, default=None):
    if isinstance(obj, dict):
        return obj.get(name, default)
    return getattr(obj, name, default)


def classify(result, kind, model):
    """One batch result -> {'status': ok|refusal|cut|http|invalid|mismatch, 'reply', 'usage'}."""
    rtype = _get(result, "type", "missing") if result is not None else "missing"
    if rtype != "succeeded":
        return {"status": "http", "reply": None, "usage": None}
    message = _get(result, "message")
    raw_usage = _get(message, "usage") or {}
    usage = {k: int(_get(raw_usage, k, 0) or 0) for k in
             ("input_tokens", "output_tokens", "cache_creation_input_tokens", "cache_read_input_tokens")}
    stop = _get(message, "stop_reason")
    if stop == "refusal":
        return {"status": "refusal", "reply": None, "usage": usage}
    if stop == "max_tokens":
        return {"status": "cut", "reply": None, "usage": usage}
    served = _get(message, "model") or ""
    if not isinstance(served, str) or not served.startswith(model):
        return {"status": "mismatch", "reply": None, "usage": usage}
    text = None
    for block in _get(message, "content") or []:
        if _get(block, "type") == "text" and isinstance(_get(block, "text"), str):
            text = _get(block, "text")
            break
    reply, why = parse_reply(kind, text)
    if why:
        return {"status": "invalid", "reply": None, "usage": usage}
    return {"status": "ok", "reply": reply, "usage": usage}


SECOND_PASS = {"reader": ("cut", "http", "invalid"), "drafter": ("refusal", "cut", "http", "invalid")}


def second_pass_ids(role, first):
    """Requests of the first pass that go to the second pass: reader only for a technical reason (cut, a result that
    did not succeed, a schema failure), never a refusal, never a request with a verdict; drafter also a refusal."""
    return [cid for cid, r in first.items() if r["status"] in SECOND_PASS[role]]


def final_states(first, second, not_sent=()):
    """Per request: the second pass's result where one was sent, else the first; a technical failure not sent again
    (limit) is final as `limit`."""
    out = {}
    for cid, r in first.items():
        if cid in second:
            out[cid] = second[cid]
        elif cid in not_sent:
            out[cid] = {"status": "limit", "reply": None, "usage": None}
        else:
            out[cid] = r
    return out


# ------------------------------------------------------------------ the fake client (no network)

class _NS:
    def __init__(self, **kw):
        self.__dict__.update(kw)


class FakeClient:
    """Local stand-in for anthropic.Anthropic in batch use. Behaviour per custom id and pass from a plan file
    {custom_id: [first, second]}; default `ok`. Values: ok, refusal, cut, errored, invalid, mismatch, reject,
    approve:<category>, abstain."""

    def __init__(self, plan=None):
        self.plan = plan or {}
        self.batches_made = []
        self.messages = _NS(batches=_NS(create=self._create, retrieve=self._retrieve, results=self._results))
        self._store = {}

    def _create(self, requests):
        bid = f"fakebatch_{len(self._store) + 1:04d}"
        self._store[bid] = requests
        self.batches_made.append(bid)
        return _NS(id=bid)

    def _retrieve(self, bid):
        return _NS(processing_status="ended")

    def _results(self, bid):
        out = []
        seen = Counter()
        for n_prev in self.batches_made[: self.batches_made.index(bid)]:
            for r in self._store[n_prev]:
                seen[r["custom_id"]] += 1
        for req in self._store[bid]:
            cid = req["custom_id"]
            behaviours = self.plan.get(cid, [])
            nth = seen[cid]
            how = behaviours[nth] if nth < len(behaviours) else "ok"
            out.append(_NS(custom_id=cid, result=self._result(req["params"], how, cid)))
        return out

    def _result(self, params, how, cid=""):
        if how == "errored":
            return _NS(type="errored")
        model = params["model"]
        usage = _NS(input_tokens=ntok(params["system"] + params["messages"][0]["content"]), output_tokens=120,
                    cache_creation_input_tokens=0, cache_read_input_tokens=0)
        stop = {"refusal": "refusal", "cut": "max_tokens"}.get(how, "end_turn")
        if how == "mismatch":
            model = "claude-other-0"
        text = "{not json" if how == "invalid" else json.dumps(self._reply(params, how, cid))
        msg = _NS(model=model, stop_reason=stop, usage=usage, content=[_NS(type="text", text=text)])
        return _NS(type="succeeded", message=msg)

    def _reply(self, params, how, cid=""):
        schema = params["output_config"]["format"]["schema"]
        user = params["messages"][0]["content"]
        if schema is BENCHMARK_SCHEMA or schema == BENCHMARK_SCHEMA:
            return {"answerable_alone": "no" if how == "reject" else "yes"}
        if schema == NOTICE_SCHEMA:
            sentence = user.split("Sentence:\n", 1)[-1].strip()
            return {"sentence": sentence, "unchanged": True}
        if schema == DRAFT_SCHEMA:
            if how == "abstain":
                return {"abstain": True, "items": []}
            kinds = user.split("Kinds asked for: ", 1)[1].split(".", 1)[0].split(", ")
            texts = dict(re.findall(r"\[(C[0-9]+)\]\n(.*)", user))
            items = []
            for n, k in enumerate(kinds):
                hexes = hashlib.sha256((user + k + cid).encode("utf-8")).hexdigest()
                question = " ".join("".join(chr(97 + int(ch, 16)) for ch in hexes[i:i + 6]) for i in range(0, 48, 6)) + "?"
                label = f"C{min(n + 1, len(texts))}" if texts else "C1"
                if k == "must_refuse":
                    items.append({"kind": k, "question": question, "expected_answer": "", "evidence": []})
                else:
                    items.append({"kind": k, "question": question, "expected_answer": "Synthetic answer.",
                                  "evidence": [{"chunk": label, "quote": texts.get(label, "")[:40]}]})
            return {"abstain": False, "items": items}
        if how == "reject":
            reply = {"verdict": "reject", "reason_kind": "other"}
        else:
            reply = {"verdict": "approve", "reason_kind": "none"}
        if schema == DRAFT_READ_SCHEMA:
            if how.startswith("approve:"):
                reply["category"] = how.split(":", 1)[1]
            else:
                marked_none = "has no answer in the documents" in user.split("\n", 1)[0]
                if marked_none:
                    reply["category"] = "no_answer"
                else:
                    reply["category"] = "colloquial" if "colloquial" in user else "general"
        return reply


# ------------------------------------------------------------------ batch engine

def step_dir(work, step):
    return Path(work) / "run" / step


def make_client(a):
    if a.fake:
        plan = json.loads(Path(a.fake_plan).read_text(encoding="utf-8")) if a.fake_plan else {}
        return FakeClient(plan)
    from rag_eval.golden_review.anthropic_client import build_client
    from rag_eval.golden_review.credentials import CredentialRouteError
    try:
        return build_client()
    except CredentialRouteError as error:
        text = str(error)
        reason = ("another Anthropic variable set" if " is set:" in text else "base address" if "BASE_URL" in text
                  else "key not set")
        raise SystemExit(f"refused: Anthropic route ({reason})")


def http_status(error):
    return getattr(error, "status_code", None) or getattr(getattr(error, "response", None), "status_code", None) or "none"


def submit(client, sd, pass_no, entries, state, a):
    requests = [{"custom_id": cid, "params": params} for cid, params, _ in entries]
    write_jsonl(sd / f"requests-{pass_no}.jsonl", [{"custom_id": c, "params": p, "meta": m} for c, p, m in entries])
    try:
        batch = client.messages.batches.create(requests=requests)
    except Exception as error:  # noqa: BLE001 - reported by class and status only
        raise SystemExit(f"stopped: batch create failed ({type(error).__name__}, HTTP {http_status(error)})")
    state["passes"][str(pass_no)] = {"batch_id": batch.id, "submitted": utc_minute(), "requests": len(entries),
                                     "collected": False}
    write_json(sd / "state.json", state)
    say(f"submitted {state['step']} pass {pass_no}: {len(entries)} requests")


def collect(client, sd, pass_no, kinds, model, role, state, a):
    entry = state["passes"][str(pass_no)]
    while True:
        status = client.messages.batches.retrieve(entry["batch_id"]).processing_status
        if status == "ended":
            break
        if a.no_wait:
            say(f"batch of {state['step']} pass {pass_no} in progress; run the same command again later")
            raise SystemExit(4)
        time.sleep(60)
    results = {}
    for row in client.messages.batches.results(entry["batch_id"]):
        results[_get(row, "custom_id")] = _get(row, "result")
    out, cost, tin, tout = {}, Decimal(0), 0, 0
    for cid, kind in kinds.items():
        r = classify(results.get(cid), kind, model)
        if r["usage"]:
            cost += usage_cost(model, r["usage"])
            tin += r["usage"]["input_tokens"]
            tout += r["usage"]["output_tokens"]
        out[cid] = r
    write_jsonl(spend_path(a.work), [{"step": state["step"], "role": role, "model": model, "pass": pass_no,
                                      "batch_id": entry["batch_id"], "input_tokens": tin, "output_tokens": tout,
                                      "usd": str(cost), "fake": bool(a.fake), "at": utc_minute()}], mode="a")
    write_jsonl(sd / f"results-{pass_no}.jsonl", [{"custom_id": c, **r} for c, r in out.items()])
    entry["collected"] = True
    write_json(sd / "state.json", state)
    counts = Counter(r["status"] for r in out.values())
    say(f"collected {state['step']} pass {pass_no}: " + ", ".join(f"{k}={v}" for k, v in sorted(counts.items())))
    return out


def load_results(sd, pass_no):
    return {r["custom_id"]: {k: r[k] for k in ("status", "reply", "usage")} for r in read_jsonl(sd / f"results-{pass_no}.jsonl")}


def limits_for(a):
    if a.record:
        reason = pin_check(a.record)
        if reason:
            raise SystemExit(f"refused: pin check: {reason}")
        cap = record_cap(a.record)
        if cap is None:
            if not (a.fake or a.dry_run):
                raise SystemExit("refused: the record has no `MREV cap approved:` and `MREV owner start:` line")
            cap = Decimal(a.cap) if a.cap else None
    else:
        if not (a.fake or a.dry_run):
            raise SystemExit("refused: a paid run needs --record (pin check, cap)")
        cap = Decimal(a.cap) if a.cap else None
    if cap is None:
        raise SystemExit("refused: no cap (record line or --cap with --fake/--dry-run)")
    return cap, role_limits(cap)


def fits(work, role, est, cap, limits):
    return settled(work, role) + est <= limits[role] and settled(work) + est <= cap


def run_engine(a, entries):
    """Two passes of one step. Returns the final state per custom id, or None for a dry run."""
    step = a.step
    role, _k = STEPS[step]
    model = ROLE_MODEL[role]
    cap, limits = limits_for(a)
    check_fake_mix(a.work, a.fake)
    sd = step_dir(a.work, step)
    state = read_json(sd / "state.json") or {"step": step, "passes": {}, "not_sent": []}
    kinds = {cid: meta["kind"] for cid, _p, meta in entries}
    by_cid = {cid: (cid, params, meta) for cid, params, meta in entries}
    client = None
    first_state = state["passes"].get("1")
    if not first_state:
        est = estimate([p for _c, p, _m in entries], model)
        say(f"estimate {step}: ${usd(est)} for {len(entries)} requests; {role} settled ${usd(settled(a.work, role))} "
            f"of ${limits[role]}; label settled ${usd(settled(a.work))} of ${cap}")
        line(f"MREV step {STEPS[step][1]} estimate: ${usd(est)} (model call; anthropic; items={len(entries)}; "
             f"uncertain; no site change; run={step})")
        if not fits(a.work, role, est, cap, limits):
            say("refused: the estimate with the settled cost is above the role limit or the cap; the step is not "
                "started (record: MREV: not run (cap))")
            raise SystemExit(5)
        if a.dry_run:
            return None
        sd.mkdir(parents=True, exist_ok=True)
        write_json(sd / "state.json", state)
        client = make_client(a)
        submit(client, sd, 1, entries, state, a)
        first_state = state["passes"]["1"]
    if a.dry_run:
        say("dry run: the step was already submitted; nothing more is done")
        return None
    if not first_state["collected"]:
        client = client or make_client(a)
        first = collect(client, sd, 1, kinds, model, role, state, a)
    else:
        first = load_results(sd, 1)
    again = second_pass_ids(role, first)
    second = {}
    if again and "2" not in state["passes"] and not state.get("second_decided"):
        todo = []
        for cid in again:
            c, params, meta = by_cid[cid]
            if role == "reader":
                params = dict(params, max_tokens=READER_SECOND_MAX_TOKENS)
            todo.append((c, params, meta))
        est = estimate([p for _c, p, _m in todo], model)
        state["second_decided"] = True
        if fits(a.work, role, est, cap, limits):
            client = client or make_client(a)
            submit(client, sd, 2, todo, state, a)
        else:
            state["not_sent"] = [c for c, _p, _m in todo]
            write_json(sd / "state.json", state)
            say(f"second pass not sent: {len(todo)} requests above the limit (estimate ${usd(est)})")
    if "2" in state["passes"]:
        if not state["passes"]["2"]["collected"]:
            client = client or make_client(a)
            second = collect(client, sd, 2, {c: kinds[c] for c in again}, model, role, state, a)
        else:
            second = load_results(sd, 2)
    final = final_states(first, second, set(state.get("not_sent", [])))
    line(f"MREV step {STEPS[step][1]} actual: ${usd(settled(a.work, step=step))}")
    return final, set(second)


# ------------------------------------------------------------------ steps

def load_packets(work):
    return read_jsonl(Path(work) / "packets.jsonl")


def sample_entries(work, which):
    packets = [p for p in load_packets(work) if p["kind"] == "sample"]
    packets.sort(key=lambda p: p["order"])
    if which == "pilot":
        chosen = packets[:PILOT_N]
    else:
        chosen = packets[PILOT_N:] + [p for p in load_packets(work) if p["kind"] in ("benchmark", "notice")]
    return [(p["pid"], reader_params(p["kind"], p["user"]), {"kind": p["kind"]}) for p in chosen]


def mark_of(packet, final):
    r = final.get(packet["pid"])
    if r is None:
        return {"verdict": "unread", "basis": "missing"}
    if r["status"] != "ok":
        return {"verdict": "unread", "basis": r["status"]}
    return {"verdict": r["reply"]["verdict"], "reason": r["reply"]["reason_kind"], "basis": "read"}


def finish_pilot(a, final, second_ids):
    packets = sorted([p for p in load_packets(a.work) if p["kind"] == "sample"], key=lambda p: p["order"])[:PILOT_N]
    marks = []
    for p in packets:
        m = mark_of(p, final)
        marks.append({"item_id": p["item_id"], "group": p["group"], "order": p["order"], **m})
    write_jsonl(Path(a.work) / "marks" / "pilot-marks.jsonl", marks)
    valid = sum(1 for m in marks if m["verdict"] != "unread")
    unread = len(marks) - valid
    cost = settled(a.work, step="pilot")
    unit = (cost / PILOT_N).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
    line(f"pilot: items={len(marks)} valid={valid} second pass={len(second_ids)} unread={unread}")
    line(f"pilot cost per item: ${unit}")
    if valid == PILOT_N:
        line("review path: works")
        rest = len([p for p in load_packets(a.work) if p["kind"] != "sample"]) + max(0, sample_count(a.work) - PILOT_N)
        proj = unit * rest + DRAFT_UNIT_UPPER * len(load_verdict_docs_or_none(a.work, 158)) + unit * 3 * len(
            load_verdict_docs_or_none(a.work, 158))
        line(f"MREV projection after the pilot: steps 5 to 7 ${usd(proj)}")
    else:
        first_bad = next(m for m in marks if m["verdict"] == "unread")
        line("review path: blocked")
        line(f"review path blocked kind: {BLOCK_KIND.get(first_bad['basis'], 'http')}")
    write_json(Path(a.work) / "pilot.json", {"unit": str(unit), "valid": valid, "works": valid == PILOT_N})


def sample_count(work):
    return sum(1 for p in load_packets(work) if p["kind"] == "sample")


def load_verdict_docs_or_none(work, default_n):
    path = input_path(work, "verdict_docs", required=False)
    return load_verdict_docs(path) if path else [None] * default_n


def require_pilot_works(work):
    pilot = read_json(Path(work) / "pilot.json")
    if not pilot or not pilot.get("works"):
        raise SystemExit("refused: the pilot did not record `review path: works`")
    return pilot


def finish_sample_rest(a, final, _second):
    work = Path(a.work)
    packets = load_packets(work)
    pilot = {m["item_id"]: m for m in read_jsonl(work / "marks" / "pilot-marks.jsonl")}
    marks = []
    for p in sorted([p for p in packets if p["kind"] == "sample"], key=lambda p: p["order"]):
        if p["item_id"] in pilot:
            marks.append(pilot[p["item_id"]])
        else:
            marks.append({"item_id": p["item_id"], "group": p["group"], "order": p["order"], **mark_of(p, final)})
    write_jsonl(work / "sample-marks.jsonl", marks)
    c = Counter(m["verdict"] for m in marks)
    line(f"sample marks: items={len(marks)} approved={c['approve']} rejected={c['reject']} unread={c['unread']} "
         f"sha256 {file_sha256(work / 'sample-marks.jsonl')}")
    bench = sorted([p for p in packets if p["kind"] == "benchmark"], key=lambda p: p["order"])
    if bench:
        rows = []
        for p in bench:
            r = final.get(p["pid"])
            ans = r["reply"]["answerable_alone"] if r and r["status"] == "ok" else "unread"
            rows.append({"qid": p["qid"], "answerable_alone": ans})
        write_jsonl(work / "benchmark-marks.jsonl", rows)
        b = Counter(r["answerable_alone"] for r in rows)
        line(f"benchmark marks: questions={len(rows)} yes={b['yes']} no={b['no']} unread={b['unread']} "
             f"sha256 {file_sha256(work / 'benchmark-marks.jsonl')}")
    notice = next(p for p in packets if p["kind"] == "notice")
    r = final.get(notice["pid"])
    if r and r["status"] == "ok":
        (work / "notice.txt").write_text(r["reply"]["sentence"].strip() + "\n", encoding="utf-8")
        line(f"notice wording: machine-checked sha256 {file_sha256(work / 'notice.txt')} ({today()})")
    else:
        say("notice: no sentence returned after the second pass; no notice line")
    reasons = Counter(m.get("reason") for m in marks if m["verdict"] == "reject")
    say("reject reasons: " + "; ".join(f"{REASON_LABEL[k]}={reasons.get(k, 0)}" for k in REASONS))


def item_id_for(round_name, doc, kind, question):
    h = hashlib.sha256("\0".join((round_name, doc, kind, question)).encode("utf-8")).hexdigest()[:16]
    return f"med-mrev-{'r' if round_name == 'round' else 't'}-{h}"


def draft_items(a, final, round_name):
    """Draft lines from the drafter's replies: one per returned item, with its document and chunk labels."""
    entries = {r["custom_id"]: r for r in read_jsonl(step_dir(a.work, a.step) / "requests-1.jsonl")}
    answered = abstained = 0
    drafts = []
    for cid, req in entries.items():
        meta = req["meta"]
        r = final.get(cid)
        if not r or r["status"] != "ok" or r["reply"]["abstain"]:
            abstained += 1
            continue
        answered += 1
        for n, it in enumerate(r["reply"]["items"]):
            drafts.append({"document_id": meta["document_id"], "labels": meta["labels"], "asked": meta["kinds"],
                           "n": n, **it})
    return drafts, answered, abstained, len(entries)


def build_draft_item(d, round_name, language, chunks_by_id):
    from rag_sidecar.contracts.golden import GoldenItem
    from rag_eval.split import assign_split
    kind = d["kind"]
    answerable = kind != "must_refuse"
    category = "no_answer" if not answerable else kind
    item_id = item_id_for(round_name, d["document_id"], kind, d["question"])
    spans = []
    for ev in d.get("evidence") or []:
        cid = d["labels"].get(ev["chunk"])
        chunk = chunks_by_id.get(cid) if cid else None
        spans.append({"document": d["document_id"], "section": section_of(chunk) if chunk else "", "quote": ev["quote"],
                      "document_id": d["document_id"] if re.fullmatch(r"[0-9a-f-]{36}", d["document_id"]) else None})
    raw = {"id": item_id, "question": d["question"], "language": language, "category": category,
           "answerable": answerable, "expected_answer": (d.get("expected_answer") or None) if answerable else None,
           "gold_evidence": spans, "review_status": "draft", "provenance": "claude_draft",
           "split": assign_split(item_id), "tags": [f"mrev:{round_name}"]}
    if not answerable and (d.get("expected_answer") or "").strip():
        raise ValueError("a must-refuse item carries an expected answer")
    return GoldenItem.model_validate(raw)


def run_checks(a, drafts, round_name):
    """GM-6 mechanical checks in the registered order: quote_not_found, near_duplicate, personal_data, invalid."""
    from rag_eval.near_dup import NEAR_DUPLICATE_THRESHOLD, matches
    from rag_eval.review_queue import mask_text
    work = Path(a.work)
    chunks = load_chunks(input_path(work, "chunks"))
    by_doc = defaultdict(list)
    for c in chunks:
        by_doc[c["document_id"]].append(c["text"])
    chunks_by_id = {c["id"]: c for c in chunks}
    existing = [(i["id"], i["question"]) for i in read_jsonl(input_path(work, "golden"))]
    bench_path = input_path(work, "benchmark_file", required=False) or input_path(work, "benchmark", required=False)
    if bench_path:
        existing += [("bench:" + q["qid"], q["question"]) for q in load_benchmark(bench_path)]
    for prior in ("round",) if round_name == "topup" else ():
        existing += [(x["id"], x["question"]) for x in read_jsonl(work / f"draft-passed-{prior}.jsonl")]
    seen_kinds = Counter()
    counts = Counter()
    passed, checked = [], []
    for d in drafts:
        key = (d["document_id"], d["kind"])
        seen_kinds[key] += 1
        status = "passed"
        doc_texts = by_doc.get(d["document_id"], [])
        if d["kind"] != "must_refuse" and any(not any(ev["quote"] in t for t in doc_texts)
                                              for ev in d.get("evidence") or []):
            status = "quote_not_found"
        elif matches(d["question"], existing, NEAR_DUPLICATE_THRESHOLD):
            status = "near_duplicate"
        elif mask_text(d["question"]) != d["question"]:
            status = "personal_data"
        else:
            try:
                if seen_kinds[key] > 1 or d["kind"] not in [DRAFT_KIND[c] for c in CATEGORIES] \
                        or d["kind"] not in d["asked"] or not d["question"].strip():
                    raise ValueError("kind")
                item = build_draft_item(d, round_name, a.language, chunks_by_id)
            except Exception:  # noqa: BLE001 - any contract failure is `invalid`
                status = "invalid"
        counts[status] += 1
        checked.append({"document_id": d["document_id"], "n": d["n"], "kind": d["kind"], "status": status})
        if status == "passed":
            row = json.loads(item.model_dump_json(exclude_none=False))
            row["_document_id"] = d["document_id"]
            row["_labels"] = d["labels"]
            passed.append(row)
            existing.append((item.id, item.question))
    write_jsonl(work / f"draft-checks-{round_name}.jsonl", checked)
    write_jsonl(work / f"draft-passed-{round_name}.jsonl", passed)
    return counts, passed


def finish_draft(a, final, _second, round_name):
    drafts, answered, abstained, docs = draft_items(a, final, round_name)
    work = Path(a.work)
    write_jsonl(work / f"drafts-{round_name}.jsonl", drafts)
    counts, passed = run_checks(a, drafts, round_name)
    prefix = "drafts" if round_name == "round" else "top-up drafts"
    cprefix = "draft checks" if round_name == "round" else "top-up checks"
    line(f"{prefix}: documents={docs} answered={answered} abstained={abstained} items={len(drafts)}")
    line(f"{cprefix}: items={len(drafts)} quote_not_found={counts['quote_not_found']} "
         f"near_duplicate={counts['near_duplicate']} personal_data={counts['personal_data']} "
         f"invalid={counts['invalid']} passed={len(passed)}")


def draft_read_entries(work, round_name):
    passed = read_jsonl(Path(work) / f"draft-passed-{round_name}.jsonl")
    chunks = load_chunks(input_path(work, "chunks"))
    index = BM25([c["text"] for c in chunks])
    by_doc = defaultdict(list)
    for i, c in enumerate(chunks):
        by_doc[c["document_id"]].append(i)
    entries = []
    for it in passed:
        spans = [(s["quote"], evidence_chunks(s, chunks, by_doc)) for s in it["gold_evidence"]]
        cands = [chunks[i]["text"] for i in index.search(it["question"])]
        user = render_item(it["question"], it.get("expected_answer"), spans, cands, bool(it["answerable"]))
        entries.append((pid_of(round_name + "-read", it["id"]), reader_params("draft-read", user),
                        {"kind": "draft-read", "item_id": it["id"]}))
    return entries


def read_outcomes(passed, final, round_name):
    """Reader marks of the passed drafts: approve (kept), reject, or unread. The reader's category is the item's; an
    approve whose category contradicts the draft's answerable state is a reject."""
    marks = []
    for it in passed:
        r = final.get(pid_of(round_name + "-read", it["id"]))
        if not r or r["status"] != "ok":
            marks.append({"item_id": it["id"], "verdict": "unread", "basis": r["status"] if r else "missing"})
            continue
        reply = r["reply"]
        verdict, reason = reply["verdict"], reply["reason_kind"]
        category = reply["category"]
        if verdict == "approve" and (category != "no_answer") != bool(it["answerable"]):
            verdict, reason = "reject", "answerable_state"
        marks.append({"item_id": it["id"], "verdict": verdict, "reason": reason, "category": category, "basis": "read"})
    return marks


def kept_items(work, round_names):
    """The reader-approved items of the given rounds in the item contract: provenance claude_draft, review_status
    approved (from the reader's approve and nothing else), the tag machine_reviewed, the reader's category, the
    provisional split assign_split(id)."""
    from rag_sidecar.contracts.golden import GoldenItem
    out = []
    for rn in round_names:
        passed = {x["id"]: x for x in read_jsonl(Path(work) / f"draft-passed-{rn}.jsonl")}
        for m in read_jsonl(Path(work) / f"draft-marks-{rn}.jsonl"):
            if m["verdict"] != "approve":
                continue
            row = {k: v for k, v in passed[m["item_id"]].items() if not k.startswith("_")}
            row["category"] = m["category"]
            row["review_status"] = "approved"
            row["provenance"] = "claude_draft"
            row["tags"] = sorted(set(row.get("tags") or []) | {MACHINE_TAG})
            out.append(GoldenItem.model_validate(row))
    return out


def projected_population(items):
    from rag_eval.split import plan_group_splits
    probe = Path("/nonexistent-machine-review-manifest/split-manifest.json")
    if probe.exists():
        raise SystemExit("refused: the projection manifest path exists")
    plan = plan_group_splits(items, probe)
    dev = [i for i in plan.items if i.split == "dev"]
    return Counter(i.category for i in dev), len(dev)


def finish_draft_read(a, final, _second, round_name):
    work = Path(a.work)
    passed = read_jsonl(work / f"draft-passed-{round_name}.jsonl")
    marks = read_outcomes(passed, final, round_name)
    write_jsonl(work / f"draft-marks-{round_name}.jsonl", marks)
    c = Counter(m["verdict"] for m in marks)
    cat = Counter(m["category"] for m in marks if m["verdict"] == "approve")
    prefix = "draft read" if round_name == "round" else "top-up read"
    line(f"{prefix}: items={len(marks)} approved={c['approve']} rejected={c['reject']} unread={c['unread']} "
         f"general={cat['general']} colloquial={cat['colloquial']} no_answer={cat['no_answer']}")
    if round_name != "round":
        return
    pop, n_dev = projected_population(kept_items(work, ["round"]))
    line(f"round verdict population (projected): items={n_dev} general={pop['general']} "
         f"colloquial={pop['colloquial']} no_answer={pop['no_answer']}")
    short = [k for k in CATEGORIES if pop[k] < TARGET_PER_CATEGORY]
    below_floor = n_dev < FLOOR_ITEMS or pop["no_answer"] < FLOOR_NO_ANSWER
    if not short and not below_floor:
        write_json(work / "topup.json", {"short": []})
        line("top-up: not needed")
        return
    pilot = require_pilot_works(work)
    n_docs = len(load_verdict_docs(input_path(work, "verdict_docs")))
    proj_role = {"drafter": DRAFT_UNIT_UPPER * n_docs,
                 "reader": Decimal(pilot["unit"]) * Decimal("1.5") * 3 * n_docs}
    proj = proj_role["drafter"] + proj_role["reader"]
    cap = limits = None
    try:
        cap, limits = limits_for(a)
    except SystemExit:
        pass
    line(f"top-up projection: ${usd(proj)}")
    if cap is not None and (settled(work) + proj > cap
                            or any(settled(work, r) + p > limits[r] for r, p in proj_role.items())):
        write_json(work / "topup.json", {"short": [], "not_made": "cap"})
        line("top-up: not made (cap)")
        return
    short = short or list(CATEGORIES)
    write_json(work / "topup.json", {"short": short})
    line(f"top-up: made ({', '.join(short)})")


def cmd_run(a):
    guard_env()
    work = Path(a.work)
    if a.verdict_docs:
        if a.step != "draft":
            raise SystemExit("refused: --verdict-docs is recorded with the draft step only")
        record_inputs(work, verdict_docs=a.verdict_docs)
    if a.benchmark_file:
        record_inputs(work, benchmark_file=a.benchmark_file)
    step = a.step
    if step == "pilot":
        entries = sample_entries(work, "pilot")
    elif step == "sample-rest":
        require_pilot_works(work)
        entries = sample_entries(work, "rest")
    elif step == "draft":
        require_pilot_works(work)
        entries = draft_entries(work, "round")
    elif step == "draft-read":
        entries = draft_read_entries(work, "round")
    elif step == "topup-draft":
        entries = draft_entries(work, "topup")
    else:
        entries = draft_read_entries(work, "topup")
    if not entries:
        raise SystemExit(f"refused: step {step} has no request")
    try:
        out = run_engine(a, entries)
    except SystemExit as error:
        if step == "topup-read" and error.code == 5:
            passed = read_jsonl(work / "draft-passed-topup.jsonl")
            write_jsonl(work / "draft-marks-topup.jsonl",
                        [{"item_id": it["id"], "verdict": "unread", "basis": "not sent (cap)"} for it in passed])
            line(f"top-up read: items={len(passed)} approved=0 rejected=0 unread={len(passed)} general=0 colloquial=0 "
                 "no_answer=0")
        raise
    if out is None:
        return
    final, second = out
    if step == "pilot":
        finish_pilot(a, final, second)
    elif step == "sample-rest":
        finish_sample_rest(a, final, second)
    elif step == "draft":
        finish_draft(a, final, second, "round")
    elif step == "topup-draft":
        finish_draft(a, final, second, "topup")
    elif step == "draft-read":
        finish_draft_read(a, final, second, "round")
    else:
        finish_draft_read(a, final, second, "topup")


# ------------------------------------------------------------------ hand-over, status

def cmd_handover(a):
    work = Path(a.work)
    rounds = ["round"] + (["topup"] if (work / "draft-marks-topup.jsonl").exists() else [])
    items = kept_items(work, rounds)
    if any(i.review_status != "approved" or i.provenance != "claude_draft" or MACHINE_TAG not in i.tags for i in items):
        raise SystemExit("stopped: a kept item is not approved, claude_draft and machine_reviewed")
    write_jsonl(work / "kept.jsonl", [json.loads(i.model_dump_json()) for i in items])
    drops = {}
    for rn in ("round", "topup"):
        rows = read_jsonl(work / f"draft-checks-{rn}.jsonl")
        if rows:
            drops[rn] = dict(Counter(r["status"] for r in rows))
    write_json(work / "drop-counts.json", drops)
    c = Counter(i.category for i in items)
    line(f"kept items: {len(items)} (general {c['general']}, colloquial {c['colloquial']}, no_answer {c['no_answer']}) "
         f"sha256 {file_sha256(work / 'kept.jsonl')}")


def cmd_status(a):
    work = Path(a.work)
    cap = None
    if a.record:
        cap = record_cap(a.record)
    elif a.cap:
        cap = Decimal(a.cap)
    steps = {row["step"] for row in read_jsonl(spend_path(work))}
    per_role = {"reader": Decimal(0), "drafter": Decimal(0)}
    for step in steps:
        per_role[STEPS[step][0]] += usd(settled(work, step=step))
    line(f"MREV role spend: reader ${per_role['reader']:.2f} drafter ${per_role['drafter']:.2f}")
    line(f"MREV spend: ${per_role['reader'] + per_role['drafter']:.2f}")
    if cap is not None:
        lim = role_limits(cap)
        line(f"MREV role limits: reader ${lim['reader']} drafter ${lim['drafter']} (cap ${Decimal(cap):.2f})")


def cmd_pin_check(a):
    reason = pin_check(a.record)
    if reason:
        print(f"pin check: refused ({reason})")
        raise SystemExit(1)
    print(f"pin check: ok ({GATES_COMMIT})")


# ------------------------------------------------------------------ split (plan 08.1-16)

def cmd_split(a):
    from rag_sidecar.contracts.golden import GoldenItem
    from rag_eval.split import freeze_group_splits
    manifest = Path(a.manifest)
    if manifest.exists():
        raise SystemExit("refused: the split manifest exists; the split is made once with a new manifest")
    rows = read_jsonl(a.kept)
    items = [GoldenItem.model_validate(r) for r in rows]
    bad = [i for i in items if i.review_status != "approved" or i.provenance != "claude_draft" or MACHINE_TAG not in i.tags]
    if bad:
        raise SystemExit("stopped: a kept line is not approved, claude_draft and machine_reviewed; no item is edited")
    frozen = freeze_group_splits(items, manifest)
    out = Path(a.out_dir)
    set_path, verdict_path, reserve_path = out / "set.jsonl", out / "verdict" / "verdict.jsonl", out / "reserve" / "reserve.jsonl"
    for p in (set_path, verdict_path, reserve_path):
        if p.exists():
            raise SystemExit(f"refused: {p} exists")
    dump = [json.loads(i.model_dump_json()) for i in frozen]
    write_jsonl(set_path, dump)
    write_jsonl(verdict_path, [r for r in dump if r["split"] == "dev"])
    write_jsonl(reserve_path, [r for r in dump if r["split"] == "test"])
    dev = [i for i in frozen if i.split == "dev"]
    test = [i for i in frozen if i.split == "test"]
    cat = Counter(i.category for i in dev)
    outside = sum(1 for i in frozen if i.category not in CATEGORIES)
    line(f"promoted: items={len(frozen)}")
    line(f"promoted by tool label: dev={len(dev)} test={len(test)}")
    line(f"provenance: claude_draft={sum(1 for i in frozen if i.provenance == 'claude_draft')} "
         f"other={sum(1 for i in frozen if i.provenance != 'claude_draft')}")
    line(f"machine-reviewed tag: {sum(1 for i in frozen if MACHINE_TAG in i.tags)} of {len(frozen)}")
    line(f"categories outside the three: {outside}")
    if a.verdict_docs:
        docs = set(load_verdict_docs(a.verdict_docs))
        off = sum(1 for i in frozen if i.answerable and any((s.document_id or s.document).lower() not in docs
                                                            for s in i.gold_evidence))
        line(f"answerable items on non-verdict documents: {off}")
    line(f"verdict population: items={len(dev)} general={cat['general']} colloquial={cat['colloquial']} "
         f"no_answer={cat['no_answer']}")
    line(f"reserve: items={len(test)}")
    low = [k for k in CATEGORIES if cat[k] < TARGET_PER_CATEGORY]
    if low:
        for k in low:
            line(f"slice below 51: {k} n={cat[k]}")
    else:
        line("slices below 51: none")
    if len(dev) < FLOOR_ITEMS or cat["no_answer"] < FLOOR_NO_ANSWER:
        line("G16: not met: below floor")
    line(f"promoted file sha256: {file_sha256(set_path)}")
    line(f"verdict file sha256: {file_sha256(verdict_path)}")
    line(f"reserve file sha256: {file_sha256(reserve_path)}")
    line(f"split manifest sha256: {file_sha256(manifest)}")


# ------------------------------------------------------------------ main

def cmd_map_verdict(a):
    """VERDICT file names to document ids through the documents table (rows with id and filename); no client."""
    work = Path(a.work)
    live = {c["document_id"] for c in load_chunks(input_path(work, "chunks"))}
    entries = []
    for raw in Path(a.verdict_list).read_text(encoding="utf-8").splitlines():
        entry = raw.strip()
        if entry and not entry.startswith("#"):
            entries.append(entry)
    if not entries:
        raise SystemExit("refused: the verdict list is empty")
    bad_table = "refused: the documents table is not a JSON list of rows with id and filename"
    try:
        rows = json.loads(Path(a.documents).read_text(encoding="utf-8"))
    except ValueError:
        raise SystemExit(bad_table)
    if not isinstance(rows, list) or not all(
            isinstance(r, dict) and isinstance(r.get("id"), str) and r["id"] and isinstance(r.get("filename"), str)
            and r["filename"] for r in rows):
        raise SystemExit(bad_table)
    by_name = defaultdict(list)
    for r in rows:
        doc = r["id"].lower()
        if doc not in by_name[r["filename"]]:
            by_name[r["filename"]].append(doc)
    counts = Counter()
    seen, mapped = set(), []
    for entry in entries:
        candidates = by_name.get(entry, [])
        hits = [doc for doc in candidates if doc in live]
        if entry in seen or (len(hits) == 1 and hits[0] in mapped):
            counts["duplicate"] += 1
        elif not candidates:
            counts["no row"] += 1
        elif not hits:
            counts["not in the formal export"] += 1
        elif len(hits) > 1:
            counts["ambiguous"] += 1
        else:
            mapped.append(hits[0])
        seen.add(entry)
    k = sum(counts.values())
    if k:
        raise SystemExit(f"refused: verdict document map: {k} of {len(entries)} entries not mapped (no row "
                         f"{counts['no row']}, not in the formal export {counts['not in the formal export']}, "
                         f"ambiguous {counts['ambiguous']}, duplicate {counts['duplicate']})")
    out = work / "verdict-document-ids.txt"
    body = "".join(doc + "\n" for doc in mapped).encode("utf-8")
    if out.exists():
        if out.read_bytes() != body:
            raise SystemExit("refused: verdict-document-ids.txt exists with other content")
    else:
        out.write_bytes(body)
    record_inputs(work, verdict_list=a.verdict_list, documents_table=a.documents, verdict_docs=str(out))
    line(f"verdict document map: documents={len(entries)} mapped={len(mapped)} sha256 {file_sha256(out)} "
         f"(list sha256 {file_sha256(a.verdict_list)}; documents table sha256 {file_sha256(a.documents)})")


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    sp = sub.add_parser("pin-check"); sp.add_argument("--record", required=True); sp.set_defaults(fn=cmd_pin_check)
    sp = sub.add_parser("packets")
    for name in ("--work", "--golden", "--chunks", "--notice"):
        sp.add_argument(name, required=True)
    sp.add_argument("--benchmark-pack"); sp.add_argument("--force", action="store_true"); sp.set_defaults(fn=cmd_packets)
    sp = sub.add_parser("run")
    sp.add_argument("--work", required=True); sp.add_argument("--step", required=True, choices=list(STEPS))
    sp.add_argument("--record"); sp.add_argument("--cap"); sp.add_argument("--verdict-docs")
    sp.add_argument("--benchmark-file", help="the whole benchmark file of plan 08.1-06 (near-duplicate check)")
    sp.add_argument("--language", default="it")
    sp.add_argument("--fake", action="store_true"); sp.add_argument("--fake-plan")
    sp.add_argument("--dry-run", action="store_true"); sp.add_argument("--no-wait", action="store_true")
    sp.set_defaults(fn=cmd_run)
    sp = sub.add_parser("handover"); sp.add_argument("--work", required=True); sp.set_defaults(fn=cmd_handover)
    sp = sub.add_parser("status"); sp.add_argument("--work", required=True); sp.add_argument("--record")
    sp.add_argument("--cap"); sp.set_defaults(fn=cmd_status)
    sp = sub.add_parser("split")
    for name in ("--kept", "--manifest", "--out-dir"):
        sp.add_argument(name, required=True)
    sp.add_argument("--verdict-docs"); sp.set_defaults(fn=cmd_split)
    sp = sub.add_parser("map-verdict")
    for name in ("--work", "--verdict-list", "--documents"):
        sp.add_argument(name, required=True)
    sp.set_defaults(fn=cmd_map_verdict)
    a = p.parse_args(argv)
    if getattr(a, "fake_plan", None) and not a.fake:
        raise SystemExit("refused: --fake-plan needs --fake")
    a.fn(a)


if __name__ == "__main__":
    main()
