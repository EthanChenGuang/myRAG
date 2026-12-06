"""Offline tests of machine_review.py (fake mode only; no network, no key, no database).

  env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY \
    uv run --directory eval python -I <abs path>/test_machine_review.py      (all tests)
  python3 -I <abs path>/test_machine_review.py                              (the tests that need no eval package)

Synthetic neutral data only.
"""
import contextlib
import importlib.util
import io
import json
import os
import shutil
import sys
import tempfile
import unittest
import uuid
from decimal import Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("machine_review", HERE / "machine_review.py")
mr = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mr)

HAS_EVAL = importlib.util.find_spec("rag_eval") is not None and importlib.util.find_spec("rag_sidecar") is not None
NEEDS_EVAL = unittest.skipUnless(HAS_EVAL, "needs the eval environment (rag_eval, rag_sidecar)")

for _name in mr.REFUSED_VARS:
    os.environ.pop(_name, None)

WORDS = ("amber basil cedar delta ember fjord grove harbor island jasper kettle lantern meadow nectar orchid pebble "
         "quarry river saddle timber umber valley willow yarrow zephyr").split()


def sentence(n, k=12):
    return " ".join(WORDS[(n * 7 + i * 3) % len(WORDS)] for i in range(k)) + "."


def docs_and_chunks(n_docs=4, per_doc=3):
    docs = [str(uuid.UUID(int=1000 + d)) for d in range(n_docs)]
    chunks = []
    for d, doc in enumerate(docs):
        for c in range(per_doc):
            text = f"Section {d}-{c}. " + " ".join(sentence(d * 31 + c * 5 + j) for j in range(4))
            chunks.append({"id": str(uuid.UUID(int=50000 + d * 100 + c)), "document_id": doc,
                           "section_path": [f"part {c}"], "text": text, "embedding": [0.0, 0.1]})
    return docs, chunks


def golden_items(docs, chunks, n_single=70, n_multi=3, n_none=3):
    items = []
    by_doc = {}
    for c in chunks:
        by_doc.setdefault(c["document_id"], []).append(c)
    for n in range(n_single + n_multi + n_none):
        doc = docs[n % len(docs)]
        cs = by_doc[doc]
        q = "Item " + "".join(chr(97 + ((n * 13 + i * 7) % 26)) for i in range(10)) + " " + " ".join(WORDS[(n + i) % len(WORDS)] for i in range(5)) + "?"
        if n < n_none:
            items.append({"id": f"gold-{n:03d}", "question": q, "answerable": False, "gold_evidence": [],
                          "expected_answer": None, "split": "dev"})
            continue
        spans = [{"document": doc, "section": "s", "quote": cs[0]["text"][:30], "document_id": doc}]
        if n < n_none + n_multi:
            spans.append({"document": doc, "section": "s", "quote": cs[1]["text"][:30], "document_id": doc})
        items.append({"id": f"gold-{n:03d}", "question": q, "answerable": True, "gold_evidence": spans,
                      "expected_answer": "an answer", "split": "dev"})
    return items


def run(*argv):
    out = io.StringIO()
    code = 0
    with contextlib.redirect_stdout(out):
        try:
            mr.main(list(argv))
        except SystemExit as error:
            code = error.code if isinstance(error.code, int) else 1
            if not isinstance(error.code, int) and error.code:
                print(error.code)
    return code, out.getvalue()


class Fixture(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="mrev-test-"))
        self.work = self.tmp / "work"
        self.docs, self.chunks = docs_and_chunks()
        self.items = golden_items(self.docs, self.chunks)
        self.chunks_path = self.tmp / "formal.jsonl"
        self.golden_path = self.tmp / "golden.jsonl"
        self.bench_path = self.tmp / "bench.jsonl"
        self.notice_path = self.tmp / "notice.json"
        self.verdict_path = self.tmp / "verdict-docs.txt"
        mr.write_jsonl(self.chunks_path, self.chunks)
        mr.write_jsonl(self.golden_path, self.items)
        mr.write_jsonl(self.bench_path, [{"id": f"b{n:02d}", "question": f"Bench {WORDS[n % len(WORDS)]} {WORDS[(n * 5) % len(WORDS)]} {n}?"}
                                         for n in range(30)])
        self.notice_path.write_text(json.dumps({"purpose": "A neutral purpose statement.",
                                                "sentence": "Una frase neutra di prova."}), encoding="utf-8")
        self.verdict_path.write_text("\n".join(self.docs) + "\n", encoding="utf-8")

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def packets(self):
        code, out = run("packets", "--work", str(self.work), "--golden", str(self.golden_path), "--chunks",
                        str(self.chunks_path), "--notice", str(self.notice_path), "--benchmark-pack", str(self.bench_path))
        self.assertEqual(code, 0, out)
        return out

    def plan(self, mapping):
        path = self.tmp / f"plan-{len(list(self.tmp.glob('plan-*')))}.json"
        path.write_text(json.dumps(mapping), encoding="utf-8")
        return str(path)

    def step(self, step, *extra, cap="60.00"):
        return run("run", "--work", str(self.work), "--step", step, "--fake", "--cap", cap, *extra)

    def pilot_pids(self):
        packets = [p for p in mr.read_jsonl(self.work / "packets.jsonl") if p["kind"] == "sample"]
        return [p["pid"] for p in sorted(packets, key=lambda p: p["order"])[:20]]


class SchemaParsing(unittest.TestCase):
    def test_sample_reply(self):
        self.assertEqual(mr.parse_reply("sample", '{"verdict":"approve","reason_kind":"none"}')[1], None)
        self.assertEqual(mr.parse_reply("sample", '{"verdict":"reject","reason_kind":"wrong_answer"}')[1], None)
        for bad in ('{"verdict":"approve","reason_kind":"other"}', '{"verdict":"reject","reason_kind":"none"}',
                    '{"verdict":"maybe","reason_kind":"none"}', '{"verdict":"approve"}', "not json",
                    '{"verdict":"approve","reason_kind":"none","note":"x"}', None):
            self.assertEqual(mr.parse_reply("sample", bad), (None, "invalid"), bad)

    def test_draft_read_needs_category(self):
        self.assertEqual(mr.parse_reply("draft-read", '{"verdict":"approve","reason_kind":"none"}')[1], "invalid")
        ok = '{"verdict":"approve","reason_kind":"none","category":"colloquial"}'
        self.assertEqual(mr.parse_reply("draft-read", ok)[0]["category"], "colloquial")
        self.assertEqual(mr.parse_reply("draft-read", ok.replace("colloquial", "table"))[1], "invalid")

    def test_draft_and_notice_rules(self):
        item = {"kind": "general", "question": "q", "expected_answer": "a", "evidence": []}
        four = json.dumps({"abstain": False, "items": [item] * 4})
        self.assertEqual(mr.parse_reply("draft", four)[1], "invalid")
        self.assertEqual(mr.parse_reply("draft", json.dumps({"abstain": True, "items": [item]}))[1], "invalid")
        self.assertIsNone(mr.parse_reply("draft", json.dumps({"abstain": False, "items": [item] * 3}))[1])
        self.assertEqual(mr.parse_reply("notice", '{"sentence":"a\\nb","unchanged":false}')[1], "invalid")
        self.assertEqual(mr.parse_reply("benchmark", '{"answerable_alone":"yes"}')[1], None)
        self.assertEqual(mr.parse_reply("benchmark", '{"answerable_alone":"perhaps"}')[1], "invalid")

    def test_schemas_are_closed(self):
        def walk(schema):
            if schema.get("type") == "object":
                self.assertIs(schema.get("additionalProperties"), False)
                self.assertEqual(sorted(schema["required"]), sorted(schema["properties"]))
                for sub in schema["properties"].values():
                    walk(sub)
            if schema.get("type") == "array":
                walk(schema["items"])
        for schema in mr.SCHEMA_OF.values():
            walk(schema)

    def test_instructions_hold_no_domain_term(self):
        text = " ".join(mr.SYSTEM_OF.values()).lower()
        for term in ("medic", "doctor", "pharmac", "patient", "drug", "farmac", "salute"):
            self.assertNotIn(term, text)

    def test_classify(self):
        def msg(stop="end_turn", model=mr.READER_MODEL, text='{"verdict":"approve","reason_kind":"none"}'):
            return {"type": "succeeded", "message": {"stop_reason": stop, "model": model,
                                                     "usage": {"input_tokens": 10, "output_tokens": 5},
                                                     "content": [{"type": "text", "text": text}]}}
        self.assertEqual(mr.classify(msg(), "sample", mr.READER_MODEL)["status"], "ok")
        self.assertEqual(mr.classify(msg(stop="refusal"), "sample", mr.READER_MODEL)["status"], "refusal")
        self.assertEqual(mr.classify(msg(stop="max_tokens"), "sample", mr.READER_MODEL)["status"], "cut")
        self.assertEqual(mr.classify(msg(model="claude-other"), "sample", mr.READER_MODEL)["status"], "mismatch")
        self.assertEqual(mr.classify(msg(text="{"), "sample", mr.READER_MODEL)["status"], "invalid")
        self.assertEqual(mr.classify({"type": "errored"}, "sample", mr.READER_MODEL)["status"], "http")
        self.assertEqual(mr.classify(None, "sample", mr.READER_MODEL)["status"], "http")


class SecondPass(unittest.TestCase):
    def test_selection(self):
        first = {c: {"status": c} for c in ("ok", "refusal", "cut", "http", "invalid", "mismatch")}
        self.assertEqual(sorted(mr.second_pass_ids("reader", first)), ["cut", "http", "invalid"])
        self.assertEqual(sorted(mr.second_pass_ids("drafter", first)), ["cut", "http", "invalid", "refusal"])

    def test_final_states(self):
        first = {"a": {"status": "cut"}, "b": {"status": "ok"}, "c": {"status": "http"}}
        final = mr.final_states(first, {"a": {"status": "ok"}}, {"c"})
        self.assertEqual({k: v["status"] for k, v in final.items()}, {"a": "ok", "b": "ok", "c": "limit"})

    def test_second_pass_bound(self):
        self.assertEqual((mr.READER_MAX_TOKENS, mr.READER_SECOND_MAX_TOKENS, mr.READER_EFFORT), (800, 2000, "medium"))
        self.assertEqual((mr.DRAFTER_EFFORT, mr.READER_MODEL, mr.DRAFTER_MODEL),
                         ("high", "claude-fable-5-2", "claude-opus-5-5"))


class PinAndLimits(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="mrev-pin-"))

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def record(self, body):
        path = self.tmp / "05-review-setup.md"
        path.write_text(body, encoding="utf-8")
        return str(path)

    def test_pin(self):
        full = mr.GATES_COMMIT
        self.assertIsNone(mr.pin_check(self.record(f"gates commit: {full}\n")))
        self.assertIsNone(mr.pin_check(self.record(f"gates commit: {full[:12]}\n")))
        self.assertIsNotNone(mr.pin_check(self.record("gates commit: ec13860ab377\n")))
        self.assertIsNotNone(mr.pin_check(self.record(f"gates commit: {full}\ngates commit: ec13860ab377\n")))
        self.assertIsNone(mr.pin_check(self.record(f"gates commit: ec13860ab377\ngates commit: {full}\n")))
        self.assertIsNotNone(mr.pin_check(self.record("no line\n")))
        self.assertEqual(run("pin-check", "--record", self.record("gates commit: 1234567\n"))[0], 1)
        self.assertEqual(run("pin-check", "--record", self.record(f"gates commit: {full}\n"))[0], 0)

    def test_record_cap_and_limits(self):
        r = self.record("MREV cap approved: $60.00 (2026-12-06)\nMREV owner start: 2026-12-06\n"
                        "MREV cap approved: $50.00 (2026-12-07)\n")
        self.assertEqual(mr.record_cap(r), Decimal("50.00"))
        self.assertEqual(mr.role_limits(Decimal("60.00")), {"reader": Decimal("40.00"), "drafter": Decimal("20.00")})
        self.assertEqual(mr.role_limits(Decimal("50.00")), {"reader": Decimal("33.33"), "drafter": Decimal("16.66")})
        self.assertIsNone(mr.record_cap(self.record("MREV cap approved: $60.00 (2026-12-06)\n")))

    def test_env_guard(self):
        for name in mr.REFUSED_VARS:
            with self.assertRaises(SystemExit):
                mr.guard_env({name: ""})
        with self.assertRaises(SystemExit):
            mr.guard_env({"ANTHROPIC_BASE_URL": "https://proxy.invalid"})
        mr.guard_env({"ANTHROPIC_BASE_URL": "https://api.anthropic.com/"})
        mr.guard_env({})

    def test_paid_run_needs_record(self):
        a = type("A", (), {"record": None, "fake": False, "dry_run": False, "cap": "60"})()
        with self.assertRaises(SystemExit):
            mr.limits_for(a)
        rec = self.record(f"gates commit: ec13860ab377\nMREV cap approved: $60.00 (2026-12-06)\nMREV owner start: 2026-12-06\n")
        a.record = rec
        with self.assertRaises(SystemExit):
            mr.limits_for(a)


class FakeFlow(Fixture):
    def test_sample_counts(self):
        out = self.packets()
        self.assertIn("sample: 66 (no-answer 3, multi-evidence 3, seeded 60)", out)
        self.assertRegex(out, r"reader packets: golden=66 benchmark=30 notice=1 sha256 [0-9a-f]{64}")
        order1 = [p["item_id"] for p in mr.read_jsonl(self.work / "packets.jsonl") if p["kind"] == "sample"]
        shutil.rmtree(self.work)
        self.packets()
        order2 = [p["item_id"] for p in mr.read_jsonl(self.work / "packets.jsonl") if p["kind"] == "sample"]
        self.assertEqual(order1, order2)
        self.assertNotIn("Item ", out)

    def test_limits_refusal(self):
        self.packets()
        code, out = self.step("pilot", cap="0.03")
        self.assertEqual(code, 5, out)
        self.assertIn("refused: the estimate", out)
        self.assertFalse((self.work / "run" / "pilot" / "state.json").exists())
        self.assertEqual(mr.read_jsonl(mr.spend_path(self.work)), [])

    def test_dry_run_makes_no_client(self):
        self.packets()
        original = mr.make_client
        mr.make_client = lambda a: (_ for _ in ()).throw(AssertionError("client built in a dry run"))
        try:
            code, out = run("run", "--work", str(self.work), "--step", "pilot", "--dry-run", "--cap", "60")
        finally:
            mr.make_client = original
        self.assertEqual(code, 0, out)
        self.assertRegex(out, r"MREV step 4 estimate: \$[0-9]+\.[0-9]{2} \(model call; anthropic; items=20; uncertain; "
                              r"no site change; run=pilot\)")
        self.assertFalse((self.work / "run" / "pilot").exists())

    def test_pilot_second_pass_and_blocked(self):
        self.packets()
        pids = self.pilot_pids()
        plan = self.plan({pids[0]: ["cut", "ok"], pids[1]: ["errored", "ok"], pids[2]: ["invalid", "ok"]})
        code, out = self.step("pilot", "--fake-plan", plan)
        self.assertEqual(code, 0, out)
        self.assertIn("pilot: items=20 valid=20 second pass=3 unread=0", out)
        self.assertIn("review path: works", out)
        self.assertRegex(out, r"pilot cost per item: \$[0-9]+\.[0-9]{4}")
        reqs2 = mr.read_jsonl(self.work / "run" / "pilot" / "requests-2.jsonl")
        self.assertEqual(sorted(r["custom_id"] for r in reqs2), sorted(pids[:3]))
        self.assertTrue(all(r["params"]["max_tokens"] == 2000 for r in reqs2))
        self.assertTrue(all(r["params"]["output_config"]["effort"] == "medium" for r in reqs2))
        first = mr.read_jsonl(self.work / "run" / "pilot" / "requests-1.jsonl")[0]["params"]
        self.assertEqual(first["max_tokens"], 800)
        for forbidden in ("temperature", "tool_choice", "tools", "thinking", "top_p", "top_k"):
            self.assertNotIn(forbidden, first)

    def test_pilot_refusal_not_resent_and_blocks(self):
        self.packets()
        pids = self.pilot_pids()
        plan = self.plan({pids[4]: ["refusal"], pids[2]: ["cut", "cut"]})
        code, out = self.step("pilot", "--fake-plan", plan)
        self.assertEqual(code, 0, out)
        self.assertIn("pilot: items=20 valid=18 second pass=1 unread=2", out)
        self.assertIn("review path: blocked", out)
        self.assertIn("review path blocked kind: truncated", out)
        reqs2 = mr.read_jsonl(self.work / "run" / "pilot" / "requests-2.jsonl")
        self.assertEqual([r["custom_id"] for r in reqs2], [pids[2]])
        code, out = self.step("sample-rest")
        self.assertNotEqual(code, 0)

    def test_fake_and_real_spend_never_mix(self):
        self.packets()
        mr.write_jsonl(mr.spend_path(self.work), [{"step": "pilot", "role": "reader", "usd": "0.1", "fake": False}])
        code, out = self.step("pilot")
        self.assertNotEqual(code, 0)
        self.assertIn("mixes fake and real", out)

    @NEEDS_EVAL
    def test_full_flow_unread_never_kept_and_split(self):
        self.packets()
        self.assertEqual(self.step("pilot")[0], 0)
        code, out = self.step("sample-rest")
        self.assertEqual(code, 0, out)
        self.assertIn("sample marks: items=66 approved=66 rejected=0 unread=0", out)
        self.assertIn("benchmark marks: questions=30 yes=30 no=0 unread=0", out)
        self.assertRegex(out, r"notice wording: machine-checked sha256 [0-9a-f]{64} \(20[0-9]{2}-[0-9]{2}-[0-9]{2}\)")
        code, out = self.step("draft", "--verdict-docs", str(self.verdict_path))
        self.assertEqual(code, 0, out)
        self.assertIn("drafts: documents=4 answered=4 abstained=0 items=12", out)
        self.assertIn("draft checks: items=12 quote_not_found=0 near_duplicate=0 personal_data=0 invalid=0 passed=12", out)
        passed = mr.read_jsonl(self.work / "draft-passed-round.jsonl")
        answerable = [p for p in passed if p["answerable"]]
        refuse = [p for p in passed if not p["answerable"]]
        rid = lambda it: mr.pid_of("round-read", it["id"])
        plan = self.plan({rid(answerable[0]): ["refusal"], rid(answerable[1]): ["cut", "cut"],
                          rid(answerable[2]): ["reject"], rid(answerable[3]): ["approve:no_answer"],
                          rid(answerable[4]): ["approve:colloquial"], rid(refuse[0]): ["approve:general"]})
        code, out = self.step("draft-read", "--fake-plan", plan)
        self.assertEqual(code, 0, out)
        self.assertIn("draft read: items=12 approved=7 rejected=3 unread=2", out)
        self.assertRegex(out, r"round verdict population \(projected\): items=[0-9]+ general=[0-9]+ colloquial=[0-9]+ "
                              r"no_answer=[0-9]+")
        self.assertIn("top-up projection:", out)
        self.assertIn("top-up: made (general, colloquial, no_answer)", out)
        code, out = run("handover", "--work", str(self.work))
        self.assertEqual(code, 0, out)
        kept = mr.read_jsonl(self.work / "kept.jsonl")
        self.assertEqual(len(kept), 7)
        ids = {k["id"] for k in kept}
        for unread in (answerable[0], answerable[1], answerable[2], answerable[3], refuse[0]):
            self.assertNotIn(unread["id"], ids)
        for k in kept:
            self.assertEqual((k["review_status"], k["provenance"]), ("approved", "claude_draft"))
            self.assertIn("machine_reviewed", k["tags"])
            self.assertIn(k["category"], mr.CATEGORIES)
        self.assertEqual({k["category"] for k in kept if k["id"] == answerable[4]["id"]}, {"colloquial"})
        # top-up: one more round for the short categories, seed 20261129
        code, out = self.step("topup-draft")
        self.assertEqual(code, 0, out)
        self.assertIn("top-up drafts: documents=4 answered=4 abstained=0 items=12", out)
        code, out = self.step("topup-read")
        self.assertEqual(code, 0, out)
        self.assertIn("top-up read: items=", out)
        code, out = run("handover", "--work", str(self.work))
        self.assertEqual(code, 0, out)
        self.assertRegex(out, r"kept items: 19 \(general [0-9]+, colloquial [0-9]+, no_answer [0-9]+\) sha256 [0-9a-f]{64}")
        code, out = run("status", "--work", str(self.work), "--cap", "60.00")
        actual = {}
        for row in mr.read_jsonl(mr.spend_path(self.work)):
            actual[row["step"]] = actual.get(row["step"], Decimal(0)) + Decimal(row["usd"])
        rs = sum(mr.usd(v) for k, v in actual.items() if mr.STEPS[k][0] == "reader")
        ds = sum(mr.usd(v) for k, v in actual.items() if mr.STEPS[k][0] == "drafter")
        self.assertIn(f"MREV role spend: reader ${rs:.2f} drafter ${ds:.2f}", out)
        self.assertIn(f"MREV spend: ${rs + ds:.2f}", out)
        self.assertIn("MREV role limits: reader $40.00 drafter $20.00 (cap $60.00)", out)
        # plan 08.1-16: the split
        real = self.tmp / "real"
        code, out = run("split", "--kept", str(self.work / "kept.jsonl"), "--manifest", str(real / "split-manifest.json"),
                        "--out-dir", str(real), "--verdict-docs", str(self.verdict_path))
        self.assertEqual(code, 0, out)
        self.assertIn("promoted: items=19", out)
        self.assertIn("provenance: claude_draft=19 other=0", out)
        self.assertIn("machine-reviewed tag: 19 of 19", out)
        self.assertIn("categories outside the three: 0", out)
        self.assertIn("answerable items on non-verdict documents: 0", out)
        dev = mr.read_jsonl(real / "verdict" / "verdict.jsonl")
        test = mr.read_jsonl(real / "reserve" / "reserve.jsonl")
        self.assertEqual(len(dev) + len(test), 19)
        self.assertTrue(all(r["split"] == "dev" for r in dev) and all(r["split"] == "test" for r in test))
        self.assertIn(f"verdict population: items={len(dev)} ", out)
        by_doc = {}
        for r in dev + test:
            for s in r["gold_evidence"]:
                by_doc.setdefault(s["document_id"], set()).add(r["split"])
        self.assertTrue(all(len(v) == 1 for v in by_doc.values()), "a document's items fall in one split")
        code, out = run("split", "--kept", str(self.work / "kept.jsonl"), "--manifest", str(real / "split-manifest.json"),
                        "--out-dir", str(real))
        self.assertNotEqual(code, 0)
        self.assertIn("manifest exists", out)

    @NEEDS_EVAL
    def test_topup_read_over_cap_counts_unread(self):
        self.packets()
        self.assertEqual(self.step("pilot")[0], 0)
        self.assertEqual(self.step("draft", "--verdict-docs", str(self.verdict_path))[0], 0)
        self.assertEqual(self.step("draft-read")[0], 0)
        self.assertEqual(self.step("topup-draft")[0], 0)
        spent = mr.settled(self.work)
        code, out = self.step("topup-read", cap=f"{mr.usd(spent) + Decimal('0.01')}")
        self.assertEqual(code, 5, out)
        self.assertRegex(out, r"top-up read: items=([0-9]+) approved=0 rejected=0 unread=\1 general=0 colloquial=0 no_answer=0")
        code, out = run("handover", "--work", str(self.work))
        kept = mr.read_jsonl(self.work / "kept.jsonl")
        self.assertTrue(all("mrev:topup" not in k["tags"] for k in kept))

    def _to_topup_decision(self, after_collect=None):
        self.packets()
        self.assertEqual(self.step("pilot")[0], 0)
        self.assertEqual(self.step("draft", "--verdict-docs", str(self.verdict_path))[0], 0)
        original = mr.collect

        def wrapped(*args, **kw):
            out = original(*args, **kw)
            if after_collect:
                after_collect()
            return out
        mr.collect = wrapped
        try:
            return self.step("draft-read")
        finally:
            mr.collect = original

    def _add_spend(self, role, amount):
        mr.write_jsonl(mr.spend_path(self.work), [{"step": "draft" if role == "drafter" else "sample-rest", "role": role,
                                                   "usd": str(amount), "fake": True}], mode="a")

    @NEEDS_EVAL
    def test_topup_not_made_above_drafter_limit(self):
        def fill_drafter():
            limit = mr.role_limits(Decimal("60.00"))["drafter"]
            self._add_spend("drafter", limit - mr.settled(self.work, "drafter") - mr.DRAFT_UNIT_UPPER * 4 + Decimal("0.01"))
        code, out = self._to_topup_decision(fill_drafter)
        self.assertEqual(code, 0, out)
        self.assertLessEqual(mr.settled(self.work) + Decimal(out.split("top-up projection: $")[1].split()[0]), Decimal("60.00"))
        self.assertIn("top-up: not made (cap)", out)
        self.assertEqual(mr.read_json(self.work / "topup.json"), {"short": [], "not_made": "cap"})

    @NEEDS_EVAL
    def test_topup_not_made_above_reader_limit(self):
        def fill_reader():
            unit = Decimal(mr.read_json(self.work / "pilot.json")["unit"])
            limit = mr.role_limits(Decimal("60.00"))["reader"]
            self._add_spend("reader", limit - mr.settled(self.work, "reader") - unit * Decimal("1.5") * 3 * 4 + Decimal("0.01"))
        code, out = self._to_topup_decision(fill_reader)
        self.assertEqual(code, 0, out)
        self.assertLessEqual(mr.settled(self.work) + Decimal(out.split("top-up projection: $")[1].split()[0]), Decimal("60.00"))
        self.assertIn("top-up: not made (cap)", out)

    @NEEDS_EVAL
    def test_topup_made_at_role_limits(self):
        def fill_drafter():
            limit = mr.role_limits(Decimal("60.00"))["drafter"]
            self._add_spend("drafter", limit - mr.settled(self.work, "drafter") - mr.DRAFT_UNIT_UPPER * 4)
        code, out = self._to_topup_decision(fill_drafter)
        self.assertEqual(code, 0, out)
        self.assertIn("top-up: made (general, colloquial, no_answer)", out)

    @NEEDS_EVAL
    def test_split_refuses_unapproved(self):
        kept = self.tmp / "kept.jsonl"
        mr.write_jsonl(kept, [{"id": "med-mrev-r-0001", "question": "Neutral question one?", "language": "it",
                               "category": "no_answer", "answerable": False, "review_status": "draft",
                               "provenance": "claude_draft", "split": "dev", "tags": []}])
        code, out = run("split", "--kept", str(kept), "--manifest", str(self.tmp / "m.json"), "--out-dir", str(self.tmp / "o"))
        self.assertNotEqual(code, 0)
        self.assertFalse((self.tmp / "m.json").exists())

    @NEEDS_EVAL
    def test_checks_drop_bad_drafts(self):
        self.packets()
        self.assertEqual(self.step("pilot")[0], 0)
        mr.record_inputs(self.work, verdict_docs=str(self.verdict_path))
        doc = self.docs[0]
        chunk = next(c for c in self.chunks if c["document_id"] == doc)
        labels = {"C1": chunk["id"]}
        good_q = "Zqxv wplm trny kfds ghjb?"
        drafts = [
            {"document_id": doc, "labels": labels, "asked": ["general", "colloquial", "must_refuse"], "n": 0,
             "kind": "general", "question": "Quid nunc frabjous?", "expected_answer": "x",
             "evidence": [{"chunk": "C1", "quote": "not a verbatim quote at all"}]},
            {"document_id": doc, "labels": labels, "asked": ["general", "colloquial", "must_refuse"], "n": 1,
             "kind": "colloquial", "question": self.items[10]["question"], "expected_answer": "x",
             "evidence": [{"chunk": "C1", "quote": chunk["text"][:20]}]},
            {"document_id": doc, "labels": labels, "asked": ["general", "colloquial", "must_refuse"], "n": 2,
             "kind": "must_refuse", "question": "Write to someone@example.org about it?", "expected_answer": "",
             "evidence": []},
            {"document_id": doc, "labels": labels, "asked": ["general", "colloquial", "must_refuse"], "n": 3,
             "kind": "must_refuse", "question": good_q, "expected_answer": "",
             "evidence": [{"chunk": "C1", "quote": chunk["text"][:20]}]},
        ]
        a = type("A", (), {"work": str(self.work), "language": "it"})()
        counts, passed = mr.run_checks(a, drafts, "round")
        self.assertEqual((counts["quote_not_found"], counts["near_duplicate"], counts["personal_data"], counts["invalid"]),
                         (1, 1, 1, 1))
        self.assertEqual(passed, [])


class Inputs(Fixture):
    def test_gates_commit_is_the_last_gates_change(self):
        self.assertEqual(mr.GATES_COMMIT, "f694c327aa750b1f118217f548e5732d0b9e2dd0")

    def write_csv(self, path, rows):
        import csv
        with open(path, "w", encoding="utf-8", newline="") as fh:
            w = csv.writer(fh)
            w.writerow(["id", "question", "document", "section", "fits"])
            for r in rows:
                w.writerow(r)

    def csv_rows(self):
        return [[f"q{n:02d}", f"Bench {WORDS[n % len(WORDS)]}, {WORDS[(n * 5) % len(WORDS)]} \"{n}\"?",
                 f"{n:06d}_X.pdf", "part 1", "yes" if n % 2 else "no"] for n in range(30)]

    def test_benchmark_csv(self):
        path = self.tmp / "pack.csv"
        rows = self.csv_rows()
        self.write_csv(path, rows)
        got = mr.load_benchmark(path)
        self.assertEqual([(q["qid"], q["question"]) for q in got], [(r[0], r[1]) for r in rows])

    def test_benchmark_csv_detected_by_header(self):
        path = self.tmp / "pack.txt"
        rows = self.csv_rows()
        self.write_csv(path, rows)
        self.assertEqual(len(mr.load_benchmark(path)), 30)
        path.write_text("\ufeff" + path.read_text(encoding="utf-8"), encoding="utf-8")
        self.assertEqual(mr.load_benchmark(path)[0]["qid"], "q00")

    def test_benchmark_jsonl_still_read(self):
        got = mr.load_benchmark(self.bench_path)
        self.assertEqual(len(got), 30)
        self.assertEqual(got[0]["qid"], "b00")

    def test_benchmark_csv_refuses_missing_question(self):
        path = self.tmp / "pack.csv"
        path.write_text("id,document\nq1,a.pdf\n", encoding="utf-8")
        with self.assertRaises(SystemExit):
            mr.load_benchmark(path)
        path.write_text("id,question\nq1,\n", encoding="utf-8")
        with self.assertRaises(SystemExit):
            mr.load_benchmark(path)

    def test_packets_with_csv_pack(self):
        path = self.tmp / "pack.csv"
        self.write_csv(path, self.csv_rows())
        code, out = run("packets", "--work", str(self.work), "--golden", str(self.golden_path), "--chunks",
                        str(self.chunks_path), "--notice", str(self.notice_path), "--benchmark-pack", str(path))
        self.assertEqual(code, 0, out)
        self.assertRegex(out, r"reader packets: golden=66 benchmark=30 notice=1 sha256 [0-9a-f]{64}")

    def test_verdict_file_names_refused_with_count(self):
        self.packets()
        self.assertEqual(self.step("pilot")[0], 0)
        names = self.tmp / "verdict-names.txt"
        names.write_text("000101_FI.pdf\n000101_RCP.pdf\n000102_FI.pdf\n" + self.docs[0] + "\n", encoding="utf-8")
        code, out = run("run", "--work", str(self.work), "--step", "draft", "--dry-run", "--cap", "60.00",
                        "--verdict-docs", str(names))
        self.assertNotEqual(code, 0, out)
        self.assertIn("3 of 4 VERDICT entries are file names, not document ids", out)
        self.assertIn("unmapped file names: 3", out)
        self.assertNotIn("have no chunk in the formal export", out)



class MapVerdict(Fixture):
    """The local subcommand map-verdict: VERDICT file names to document ids through the documents table."""

    def setUp(self):
        super().setUp()
        self.names = [f"{n:06d}_FI.pdf" for n in range(101, 105)]
        self.rows = [{"id": doc.upper() if n == 0 else doc, "filename": name, "status": "ready"}
                     for n, (doc, name) in enumerate(zip(self.docs, self.names))]
        self.list_path = self.tmp / "verdict-list.txt"
        self.table_path = self.tmp / "documents.json"
        self.out_path = self.work / "verdict-document-ids.txt"

    def write(self, names, rows):
        self.list_path.write_text("# verdict list\n\n" + "".join(n + "\n" for n in names), encoding="utf-8")
        self.table_path.write_text(json.dumps(rows), encoding="utf-8")

    def map(self):
        return run("map-verdict", "--work", str(self.work), "--verdict-list", str(self.list_path),
                   "--documents", str(self.table_path))

    def inputs_bytes(self):
        return (self.work / "inputs.json").read_bytes()

    def assert_no_names_or_ids(self, out, names, rows):
        for n in names:
            self.assertNotIn(n, out)
        for r in rows:
            if isinstance(r, dict) and isinstance(r.get("id"), str) and r["id"]:
                self.assertNotIn(r["id"].lower(), out.lower())

    def refused(self, names, rows, a=0, b=0, c=0, d=0):
        self.write(names, rows)
        before = self.inputs_bytes()
        code, out = self.map()
        self.assertEqual(code, 1, out)
        k = a + b + c + d
        self.assertEqual(out.strip(), f"refused: verdict document map: {k} of {len(names)} entries not mapped "
                                      f"(no row {a}, not in the formal export {b}, ambiguous {c}, duplicate {d})")
        self.assertFalse(self.out_path.exists())
        self.assertEqual(self.inputs_bytes(), before)
        self.assert_no_names_or_ids(out, names, rows)

    def test_maps_in_list_order_and_records(self):
        self.packets()
        order = [self.names[2], self.names[0], self.names[3], self.names[1]]
        self.write(order, self.rows)
        code, out = self.map()
        self.assertEqual(code, 0, out)
        ids = [self.docs[2], self.docs[0], self.docs[3], self.docs[1]]
        expected = "".join(i + "\n" for i in ids).encode("utf-8")
        self.assertEqual(self.out_path.read_bytes(), expected)
        sha = mr.file_sha256(self.out_path)
        self.assertEqual(out.strip(), f"verdict document map: documents=4 mapped=4 sha256 {sha} "
                                      f"(list sha256 {mr.file_sha256(self.list_path)}; "
                                      f"documents table sha256 {mr.file_sha256(self.table_path)})")
        inputs = mr.read_json(self.work / "inputs.json")
        self.assertEqual(inputs["verdict_list"]["sha256"], mr.file_sha256(self.list_path))
        self.assertEqual(inputs["documents_table"]["sha256"], mr.file_sha256(self.table_path))
        self.assertEqual(inputs["verdict_docs"], {"path": os.path.abspath(self.out_path), "sha256": sha})
        self.assertEqual(self.step("pilot")[0], 0)
        code, out = run("run", "--work", str(self.work), "--step", "draft", "--fake", "--dry-run", "--cap", "60.00")
        self.assertEqual(code, 0, out)
        self.assertRegex(out, r"MREV step 6 estimate: \$[0-9]+\.[0-9]{2} \(model call; anthropic; items=4; ")
        code, out2 = run("run", "--work", str(self.work), "--step", "draft", "--fake", "--dry-run", "--cap", "60.00",
                         "--verdict-docs", str(self.out_path))
        self.assertEqual(code, 0, out2)
        self.assertEqual(mr.read_json(self.work / "inputs.json")["verdict_docs"]["sha256"], sha)

    def test_shared_name_maps_to_the_id_with_chunks(self):
        self.packets()
        stray = str(uuid.UUID(int=9999))
        rows = self.rows + [{"id": stray, "filename": self.names[1]}]
        self.write([self.names[1]], rows)
        code, out = self.map()
        self.assertEqual(code, 0, out)
        self.assertEqual(self.out_path.read_bytes(), (self.docs[1] + "\n").encode("utf-8"))
        self.assertIn("documents=1 mapped=1", out)

    def test_refusals_with_counts(self):
        self.packets()
        stray = [str(uuid.UUID(int=8000 + n)) for n in range(2)]
        self.refused(["000999_FI.pdf", self.names[0]], self.rows, a=1)
        self.refused([self.names[0], "000998_RCP.pdf"], self.rows + [{"id": stray[0], "filename": "000998_RCP.pdf"},
                                                                     {"id": stray[1], "filename": "000998_RCP.pdf"}], b=1)
        self.refused([self.names[0]], self.rows + [{"id": self.docs[1], "filename": self.names[0]}], c=1)
        self.refused([self.names[0], self.names[1], self.names[0]], self.rows, d=1)
        self.refused([self.names[0].replace("_FI", "_fi"), self.names[1]], self.rows, a=1)
        self.refused([self.names[0], "000777_FI.pdf", self.names[2], self.names[2]],
                     self.rows + [{"id": stray[0], "filename": "000776_FI.pdf"}], a=1, d=1)

    def test_same_id_twice_is_duplicate(self):
        self.packets()
        rows = self.rows + [{"id": self.docs[0], "filename": "000200_RCP.pdf"}]
        self.refused([self.names[0], "000200_RCP.pdf"], rows, d=1)

    def test_before_packets_refused(self):
        self.write(self.names, self.rows)
        code, out = self.map()
        self.assertEqual(code, 1, out)
        self.assertIn("refused: input chunks not recorded", out)
        self.assertFalse(self.out_path.exists())

    def test_rerun_same_and_other_bytes(self):
        self.packets()
        self.write(self.names, self.rows)
        code, first = self.map()
        self.assertEqual(code, 0, first)
        stat = self.out_path.stat()
        code, second = self.map()
        self.assertEqual(code, 0, second)
        self.assertEqual(first, second)
        self.assertEqual(self.out_path.stat().st_mtime_ns, stat.st_mtime_ns)
        self.assertEqual(self.out_path.stat().st_ino, stat.st_ino)
        self.out_path.write_bytes(b"something else\n")
        before = self.inputs_bytes()
        code, out = self.map()
        self.assertEqual(code, 1, out)
        self.assertEqual(out.strip(), "refused: verdict-document-ids.txt exists with other content")
        self.assertEqual(self.out_path.read_bytes(), b"something else\n")
        self.assertEqual(self.inputs_bytes(), before)

    def test_bad_documents_table_and_empty_list(self):
        self.packets()
        message = "refused: the documents table is not a JSON list of rows with id and filename"
        for rows in ({"id": self.docs[0], "filename": self.names[0]}, [{"filename": self.names[0]}],
                     [{"id": self.docs[0]}], [{"id": "", "filename": self.names[0]}],
                     [{"id": self.docs[0], "filename": 7}], ["a row"]):
            self.write(self.names[:1], rows)
            before = self.inputs_bytes()
            code, out = self.map()
            self.assertEqual(code, 1, out)
            self.assertEqual(out.strip(), message)
            self.assertFalse(self.out_path.exists())
            self.assertEqual(self.inputs_bytes(), before)
        self.write(self.names[:1], self.rows)
        self.table_path.write_text("not json", encoding="utf-8")
        code, out = self.map()
        self.assertEqual((code, out.strip()), (1, message))
        self.write([], self.rows)
        code, out = self.map()
        self.assertEqual(code, 1, out)
        self.assertIn("refused:", out)
        self.assertFalse(self.out_path.exists())


class InstructionsGuard(unittest.TestCase):
    def test_instructions_hash_unchanged(self):
        self.assertEqual(mr.instructions_sha256(), "6ac0e2dc6716a72ba67dc3d6c79f74a68553a4f068f76d12948c0519b089f7cd")


if __name__ == "__main__":
    unittest.main(verbosity=1)
