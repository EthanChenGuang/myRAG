"""Decisions import, the fix round, the ledger and the split scope (plan 08.1-25 task 2)."""

import json
from collections import Counter
from pathlib import Path

import pytest
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.golden_review import (
    ConsensusRecord,
    FixReference,
    OwnerDecision,
    OwnerDecisionFile,
    PacketPassage,
    ProposedCorrection,
    ReviewLedgerEntry,
    ReviewQueue,
    ReviewQueueEntry,
    queue_digest,
)

from rag_eval.golden_review import cli, pipeline
from rag_eval.golden_review.config import load_config
from rag_eval.golden_review.fixture import FIXTURE_DIR, LANGUAGE_TOKEN, fixture_language
from rag_eval.golden_review.judges import FakeJudge
from rag_eval.golden_review.ledger import (
    DecisionsRefused,
    FixRefused,
    FixResult,
    apply_fix,
    golden_line,
    import_decisions,
    settle,
)
from rag_eval.golden_review.packets import make_packet
from rag_eval.golden_review.store import write_json

CONFIG = load_config(FIXTURE_DIR / "config.json")
SHA = "b" * 64


def _queue(*entries: ReviewQueueEntry) -> ReviewQueue:
    return ReviewQueue(queue_sha256=queue_digest([entry.model_dump(mode="json") for entry in entries]), entries=list(entries))


QUEUE = _queue(
    ReviewQueueEntry(item_id="rv-item-001", audit="keep", accepts=3, packet_sha256=SHA, verdicts_sha256=SHA),
    ReviewQueueEntry(item_id="rv-item-002", accepts=2, packet_sha256=SHA, verdicts_sha256=SHA),
    ReviewQueueEntry(item_id="rv-item-003", accepts=1, packet_sha256=SHA, verdicts_sha256=SHA),
)
CORRECTIONS = {"rv-item-002": {"J-A": 1, "J-B": 0}, "rv-item-003": {"J-G": 2}}


def _file(decisions: list[dict], sha: str = QUEUE.queue_sha256) -> str:
    return json.dumps({"schema_version": 1, "queue_sha256": sha, "decisions": decisions})


def test_import_decisions_accepts_a_valid_file():
    decisions = import_decisions(
        QUEUE,
        _file(
            [
                {"item_id": "rv-item-001", "choice": "accept", "decided_at": "2026-12-02T10:00:00Z"},
                {"item_id": "rv-item-002", "choice": "fix", "fix": {"judge": "J-A", "index": 0}},
                {"item_id": "rv-item-003", "choice": "fix", "fix": {"judge": "J-G", "index": 1}},
            ]
        ),
        CORRECTIONS,
    )
    assert [decision.choice for decision in decisions] == ["accept", "fix", "fix"]


@pytest.mark.parametrize(
    "payload",
    [
        _file([{"item_id": "rv-item-001", "choice": "accept"}], sha="c" * 64),
        _file([{"item_id": "rv-item-009", "choice": "accept"}]),
        _file([{"item_id": "rv-item-001", "choice": "accept"}, {"item_id": "rv-item-001", "choice": "drop"}]),
        _file([{"item_id": "rv-item-002", "choice": "fix", "fix": {"judge": "J-A", "index": 1}}]),
        _file([{"item_id": "rv-item-002", "choice": "fix", "fix": {"judge": "J-B", "index": 0}}]),
        _file([{"item_id": "rv-item-001", "choice": "fix", "fix": {"judge": "J-G", "index": 0}}]),
        _file([{"item_id": "rv-item-001", "choice": "accept", "note": "free text"}]),
        json.dumps({"schema_version": 1, "queue_sha256": QUEUE.queue_sha256, "decisions": [], "comment": "x"}),
        _file([{"item_id": "rv-item-001", "choice": "approve"}]),
        _file([{"item_id": "rv-item-001", "choice": "fix"}]),
    ],
    ids=["other-queue", "unknown-id", "twice", "index-out-of-range", "judge-without-corrections", "item-without-corrections", "unknown-field", "unknown-top-field", "unknown-choice", "fix-without-reference"],
)
def test_import_decisions_refuses(payload):
    with pytest.raises(DecisionsRefused):
        import_decisions(QUEUE, payload, CORRECTIONS)


ITEM = GoldenItem.model_validate(
    {
        "id": "rv-item-002",
        "question": "How many cups does the porcelain teapot pour?",
        "language": fixture_language(),
        "category": "general",
        "answerable": True,
        "expected_answer": "Four cups.",
        "gold_evidence": [{"document": "teapot-register.md", "section": "Kitchen", "quote": "The porcelain teapot pours four cups"}],
        "review_status": "draft",
        "provenance": "claude_draft",
        "split": "dev",
    }
)
PACKET = make_packet(
    item_id="rv-item-002",
    kind="answerable",
    language=ITEM.language,
    question=ITEM.question,
    expected_answer=ITEM.expected_answer,
    evidence=[
        PacketPassage(
            label="E1",
            chunk_id="chunk-d1",
            document="teapot-register.md",
            section="Kitchen",
            text="The porcelain teapot pours four cups.",
            quote="The porcelain teapot pours four cups",
        )
    ],
    candidates=[
        PacketPassage(
            label="C1",
            chunk_id="chunk-d2",
            document="teapot-register.md",
            section="Hall",
            text="A second porcelain teapot, kept in the hall, also pours four cups.",
            pools=["pool-a", "lexical"],
        )
    ],
    pools_served=["pool-a", "lexical"],
)
KEPT_FIELDS = ("id", "split", "provenance", "review_status", "language", "category")


def _same_except(fixed: GoldenItem, field: str) -> None:
    before, after = ITEM.model_dump(mode="json"), fixed.model_dump(mode="json")
    assert {key for key in before if before[key] != after[key]} == {field}
    for name in KEPT_FIELDS:
        assert before[name] == after[name]


def test_apply_evidence_add_when_the_quote_is_in_the_named_chunk():
    applied = apply_fix(ITEM, ProposedCorrection(kind="evidence_add", candidate="C1", quote="also pours four cups"), PACKET)
    _same_except(applied.item, "gold_evidence")
    assert applied.item.gold_evidence[-1].document == "teapot-register.md"
    assert applied.pools == ["pool-a", "lexical"]
    assert [passage.chunk_id for passage in applied.evidence] == ["chunk-d1", "chunk-d2"]


def test_apply_evidence_replace():
    correction = ProposedCorrection(kind="evidence_replace", candidate="C1", quote="also pours four cups", replaces="E1")
    applied = apply_fix(ITEM, correction, PACKET)
    _same_except(applied.item, "gold_evidence")
    assert [span.quote for span in applied.item.gold_evidence] == ["also pours four cups"]


def test_apply_text_corrections():
    answer = apply_fix(ITEM, ProposedCorrection(kind="expected_answer", text="Four cups each."), PACKET)
    _same_except(answer.item, "expected_answer")
    assert answer.pools == []
    question = apply_fix(ITEM, ProposedCorrection(kind="question_wording", text="How many cups does the teapot pour?"), PACKET)
    _same_except(question.item, "question")


@pytest.mark.parametrize(
    "correction",
    [
        ProposedCorrection(kind="evidence_add", candidate="C1", quote="pours six cups"),
        ProposedCorrection(kind="evidence_add", candidate="C2", quote="also pours four cups"),
        ProposedCorrection(kind="evidence_replace", candidate="C1", quote="also pours four cups", replaces="E2"),
    ],
)
def test_apply_fix_refuses_what_it_cannot_apply_mechanically(correction):
    with pytest.raises(FixRefused):
        apply_fix(ITEM, correction, PACKET)


def test_golden_line_matches_the_golden_writer(tmp_path):
    from rag_eval.golden_io import write_golden

    target = tmp_path / "one.jsonl"
    write_golden(target, [ITEM])
    assert target.read_bytes() == golden_line(ITEM) + b"\n"


def _consensus(item_id: str, klass: str) -> ConsensusRecord:
    if klass == "mechanical_drop":
        return ConsensusRecord(item_id=item_id, consensus_class=klass, rule="unanimous", mechanical_reason="quote_not_found")
    return ConsensusRecord(item_id=item_id, consensus_class=klass, rule="unanimous", packet_sha256=SHA)


def test_settle_statuses():
    order = ["rv-k-001", "rv-k-002", "rv-k-003", "rv-d-001", "rv-d-002", "rv-q-001", "rv-q-002", "rv-q-003", "rv-q-004", "rv-m-001"]
    rows = {
        "rv-k-001": _consensus("rv-k-001", "consensus_keep"),
        "rv-k-002": _consensus("rv-k-002", "consensus_keep"),
        "rv-k-003": _consensus("rv-k-003", "consensus_keep"),
        "rv-d-001": _consensus("rv-d-001", "consensus_drop"),
        "rv-d-002": _consensus("rv-d-002", "consensus_drop"),
        "rv-q-001": _consensus("rv-q-001", "owner_queue"),
        "rv-q-002": _consensus("rv-q-002", "owner_queue"),
        "rv-q-003": _consensus("rv-q-003", "owner_queue"),
        "rv-q-004": _consensus("rv-q-004", "owner_queue"),
        "rv-m-001": _consensus("rv-m-001", "mechanical_drop"),
    }
    queue = _queue(
        ReviewQueueEntry(item_id="rv-k-001", audit="keep", accepts=3, packet_sha256=SHA, verdicts_sha256=SHA),
        ReviewQueueEntry(item_id="rv-k-002", audit="keep", accepts=3, packet_sha256=SHA, verdicts_sha256=SHA),
        ReviewQueueEntry(item_id="rv-d-001", audit="drop", accepts=0, packet_sha256=SHA, verdicts_sha256=SHA),
        ReviewQueueEntry(item_id="rv-q-001", accepts=2, packet_sha256=SHA, verdicts_sha256=SHA),
        ReviewQueueEntry(item_id="rv-q-002", accepts=2, packet_sha256=SHA, verdicts_sha256=SHA),
        ReviewQueueEntry(item_id="rv-q-003", accepts=1, packet_sha256=SHA, verdicts_sha256=SHA),
        ReviewQueueEntry(item_id="rv-q-004", accepts=0, packet_sha256=SHA, verdicts_sha256=SHA),
    )
    fix = FixReference(judge="J-A", index=0)
    decisions = {
        "rv-k-001": OwnerDecision(item_id="rv-k-001", choice="drop"),
        "rv-k-002": OwnerDecision(item_id="rv-k-002", choice="skip"),
        "rv-d-001": OwnerDecision(item_id="rv-d-001", choice="accept"),
        "rv-q-001": OwnerDecision(item_id="rv-q-001", choice="accept"),
        "rv-q-002": OwnerDecision(item_id="rv-q-002", choice="fix", fix=fix),
        "rv-q-003": OwnerDecision(item_id="rv-q-003", choice="drop"),
    }
    fixes = {"rv-q-002": FixResult(correction=ProposedCorrection(kind="expected_answer", text="x"), applied=None, kept=False)}
    ledger = {entry.item_id: entry for entry in settle(order, rows, queue, decisions, fixes)}
    assert [entry for entry in ledger] == order
    assert ledger["rv-k-001"].status == "dropped_owner"
    assert ledger["rv-k-002"].status == "kept_consensus"
    assert ledger["rv-k-003"].status == "kept_consensus"
    assert ledger["rv-d-001"].status == "dropped_consensus" and ledger["rv-d-001"].decision == "accept"
    assert ledger["rv-d-002"].status == "dropped_consensus"
    assert ledger["rv-q-001"].status == "kept_owner"
    assert ledger["rv-q-002"].status == "dropped_fix_failed" and ledger["rv-q-002"].correction_kind == "expected_answer"
    assert ledger["rv-q-003"].status == "dropped_owner"
    assert ledger["rv-q-004"].status == "undecided"
    assert ledger["rv-m-001"].status == "mechanical_drop"


# --- pipeline level: one fix round, never a second fix, the split scope -----------------------------------------------


def _source(run_dir: Path, extra: list[dict] = ()) -> Path:
    text = (FIXTURE_DIR / "golden.template.jsonl").read_text(encoding="utf-8").replace(LANGUAGE_TOKEN, fixture_language())
    text += "".join(json.dumps({**row, "language": fixture_language()}) + "\n" for row in extra)
    source = run_dir / "source.jsonl"
    pipeline.ensure_run_dir(run_dir)
    source.write_text(text, encoding="utf-8")
    return source


def _through_queue(run_dir: Path, source: Path, config=CONFIG):
    lists = [("pool-a", FIXTURE_DIR / "lists" / "pool-a.jsonl"), ("pool-b", FIXTURE_DIR / "lists" / "pool-b.jsonl")]
    pipeline.run_prepare(run_dir, source, FIXTURE_DIR / "chunks.jsonl", lists, FIXTURE_DIR / "lists" / "lexical.jsonl", config)
    table = json.loads((FIXTURE_DIR / "judges.json").read_text(encoding="utf-8"))
    clients = [FakeJudge(judge, table) for judge in config.judges]
    pipeline.run_judges(run_dir, config, clients)
    pipeline.run_consensus(run_dir, config)
    return pipeline.run_queue(run_dir, config), clients


def test_a_second_decisions_file_cannot_fix_an_item_another_way(private_runs_root):
    run_dir = private_runs_root / "review" / "twice"
    source = _source(run_dir)
    queue, _ = _through_queue(run_dir, source)
    first = OwnerDecisionFile(
        queue_sha256=queue.queue_sha256,
        decisions=[OwnerDecision(item_id="rv-fixture-005", choice="fix", fix=FixReference(judge="J-A", index=0))],
    )
    write_json(run_dir / "decisions" / "a.json", first)
    pipeline.run_decide(run_dir, CONFIG, source, run_dir / "decisions" / "a.json")
    assert len(pipeline.load_packets(run_dir, "fix")) == 1
    second = OwnerDecisionFile(queue_sha256=queue.queue_sha256, decisions=[OwnerDecision(item_id="rv-fixture-005", choice="drop")])
    write_json(run_dir / "decisions" / "b.json", second)
    with pytest.raises(DecisionsRefused):
        pipeline.run_decide(run_dir, CONFIG, source, run_dir / "decisions" / "b.json")


def test_assemble_refuses_an_unjudged_fix_round(private_runs_root):
    run_dir = private_runs_root / "review" / "unjudged"
    source = _source(run_dir)
    queue, _ = _through_queue(run_dir, source)
    decisions = OwnerDecisionFile(
        queue_sha256=queue.queue_sha256,
        decisions=[OwnerDecision(item_id="rv-fixture-005", choice="fix", fix=FixReference(judge="J-A", index=0))],
    )
    write_json(run_dir / "decisions" / "a.json", decisions)
    pipeline.run_decide(run_dir, CONFIG, source, run_dir / "decisions" / "a.json")
    assert cli.main(["assemble", "--run", str(run_dir), "--config", str(FIXTURE_DIR / "config.json"), "--golden", str(source)]) == 2


def test_items_of_another_split_get_no_packet_and_reach_no_later_step(private_runs_root):
    run_dir = private_runs_root / "review" / "split"
    held_out = {
        "id": "rv-fixture-907",
        "question": "How many wicks does the reserve lantern hold?",
        "category": "general",
        "answerable": True,
        "expected_answer": "Three wicks.",
        "gold_evidence": [{"document": "lantern-guide.md", "section": "Lantern", "quote": "The brass lantern holds three wicks"}],
        "review_status": "draft",
        "provenance": "claude_draft",
        "split": "test",
    }
    source = _source(run_dir, [held_out])
    queue, _clients = _through_queue(run_dir, source)
    assert all(packet.item_id != "rv-fixture-907" for packet in pipeline.load_packets(run_dir))
    prepare = json.loads((run_dir / "prepare.json").read_text(encoding="utf-8"))
    assert prepare["other_split"] == 1 and prepare["items"] == 6
    consensus_ids = {json.loads(line)["item_id"] for line in (run_dir / "consensus.jsonl").read_text(encoding="utf-8").splitlines()}
    assert "rv-fixture-907" not in consensus_ids
    assert all(entry.item_id != "rv-fixture-907" for entry in queue.entries)
    write_json(run_dir / "decisions" / "a.json", OwnerDecisionFile(queue_sha256=queue.queue_sha256, decisions=[]))
    pipeline.run_decide(run_dir, CONFIG, source, run_dir / "decisions" / "a.json")
    pipeline.run_assemble(run_dir, CONFIG, source, run_dir / "reviewed.jsonl")
    ledger = [ReviewLedgerEntry.model_validate_json(line) for line in (run_dir / "ledger.jsonl").read_text(encoding="utf-8").splitlines()]
    assert "rv-fixture-907" not in {entry.item_id for entry in ledger}
    assert b"rv-fixture-907" not in (run_dir / "reviewed.jsonl").read_bytes()
    assert Counter(entry.status for entry in ledger)["undecided"] == 2


def test_the_report_carries_agreement_and_the_audits(private_runs_root):
    run_dir = private_runs_root / "review" / "report"
    assert cli.main(["run", "--fixture", str(run_dir)]) == 0
    report = json.loads((run_dir / "report.json").read_text(encoding="utf-8"))
    assert report["agreement"] == {"all_accept": 2, "all_reject": 1, "mixed": 2, "incomplete": 0}
    rates = {judge["key"]: judge["accept_rate"] for judge in report["judges"]}
    assert rates == {"J-A": pytest.approx(3 / 5), "J-B": pytest.approx(4 / 5), "J-G": pytest.approx(2 / 5)}
    others = {judge["key"]: judge["others_accept_rate_mean"] for judge in report["judges"]}
    assert others["J-G"] == pytest.approx((3 / 5 + 4 / 5) / 2)
    assert {(pair["a"], pair["b"]) for pair in report["pairs"]} == {("J-A", "J-B"), ("J-A", "J-G"), ("J-B", "J-G")}
    assert report["audit"]["outcome"] == "pass" and report["audit"]["shown"] == 2
    assert report["drop_audit"] == {"outcome": "pass", "accepted": 0, "decided": 1, "shown": 1, "needed": 1}
    assert cli.main(["report", "--run", str(run_dir)]) == 0


def _second_sample_config():
    consensus = CONFIG.consensus.model_copy(
        update={
            "audit_strata": CONFIG.consensus.audit_strata.model_copy(update={"other": 0, "multi_span": 1}),
            "audit_second_size": 5,
            "audit_pass_share": 0.0,
            "audit_second_share": 1.0,
            "audit_second_pass_share": 0.5,
        }
    )
    return CONFIG.model_copy(update={"consensus": consensus})


def test_decisions_made_on_the_first_queue_still_count_after_the_second_sample(private_runs_root):
    run_dir = private_runs_root / "review" / "second"
    config = _second_sample_config()
    source = _source(run_dir)
    first, _ = _through_queue(run_dir, source, config)
    assert [entry.item_id for entry in first.entries if entry.audit == "keep"] == ["rv-fixture-002"]
    write_json(
        run_dir / "decisions" / "a.json",
        OwnerDecisionFile(queue_sha256=first.queue_sha256, decisions=[OwnerDecision(item_id="rv-fixture-002", choice="drop")]),
    )
    pipeline.run_decide(run_dir, config, source, run_dir / "decisions" / "a.json")
    second = pipeline.run_queue(run_dir, config, second_sample=True)
    assert second.queue_sha256 != first.queue_sha256
    assert [entry.item_id for entry in second.entries if entry.second_sample] == ["rv-fixture-001"]
    write_json(
        run_dir / "decisions" / "b.json",
        OwnerDecisionFile(queue_sha256=second.queue_sha256, decisions=[OwnerDecision(item_id="rv-fixture-001", choice="accept")]),
    )
    pipeline.run_decide(run_dir, config, source, run_dir / "decisions" / "b.json")
    report = pipeline.run_assemble(run_dir, config, source, run_dir / "reviewed.jsonl")
    assert (report.audit.outcome, report.audit.rejected, report.audit.decided, report.audit.shown) == ("pass", 1, 2, 2)
    assert report.counts.kept_consensus == 1 and report.counts.dropped_owner == 1


def test_the_second_sample_is_kept_by_later_queue_runs_without_the_flag(private_runs_root):
    run_dir = private_runs_root / "review" / "second-kept"
    config = _second_sample_config()
    source = _source(run_dir)
    first, _ = _through_queue(run_dir, source, config)
    write_json(
        run_dir / "decisions" / "a.json",
        OwnerDecisionFile(queue_sha256=first.queue_sha256, decisions=[OwnerDecision(item_id="rv-fixture-002", choice="drop")]),
    )
    pipeline.run_decide(run_dir, config, source, run_dir / "decisions" / "a.json")
    second = pipeline.run_queue(run_dir, config, second_sample=True)
    assert json.loads((run_dir / "audit-second.json").read_text(encoding="utf-8"))["item_ids"] == ["rv-fixture-001"]
    again = pipeline.run_queue(run_dir, config)
    assert again.queue_sha256 == second.queue_sha256
    assert pipeline.run_queue(run_dir, config, second_sample=True).queue_sha256 == second.queue_sha256


def test_second_sample_is_refused_unless_the_first_audit_asks_for_it(private_runs_root, tmp_path, capsys):
    run_dir = private_runs_root / "review" / "second-refused"
    source = _source(run_dir)
    _through_queue(run_dir, source)
    argv = ["queue", "--run", str(run_dir), "--config", str(FIXTURE_DIR / "config.json"), "--second-sample"]
    before = (run_dir / "queue.json").read_bytes()
    assert cli.main(argv) == 2
    assert "second_sample" in capsys.readouterr().err
    assert not (run_dir / "audit-second.json").exists()
    assert (run_dir / "queue.json").read_bytes() == before


def test_a_decisions_file_of_an_unknown_queue_is_refused(private_runs_root, tmp_path):
    run_dir = private_runs_root / "review" / "unknown-queue"
    source = _source(run_dir)
    _through_queue(run_dir, source)
    stray = tmp_path / "stray.json"
    stray.write_text(OwnerDecisionFile(queue_sha256="d" * 64, decisions=[]).model_dump_json(), encoding="utf-8")
    assert cli.main(["decide", "--run", str(run_dir), "--config", str(FIXTURE_DIR / "config.json"), "--golden", str(source), "--decisions", str(stray)]) == 2
    assert not any((run_dir / "decisions").glob("*.json")) if (run_dir / "decisions").exists() else True


# --- CR-01: decisions merge in import order; a refused file is never stored ---------------------------------------------


def _decisions_file(path: Path, queue, item_id: str, choice: str, decided_at: str | None = None) -> Path:
    decision = OwnerDecision(item_id=item_id, choice=choice, decided_at=decided_at)
    path.write_text(OwnerDecisionFile(queue_sha256=queue.queue_sha256, decisions=[decision]).model_dump_json(), encoding="utf-8")
    return path


def _merged(run_dir: Path, source: Path, config=CONFIG):
    return pipeline._review_state(run_dir, config, source)[-1]


@pytest.mark.parametrize("first_choice", ["skip", "accept"])
def test_decisions_merge_in_import_order_and_a_skip_never_overrides(private_runs_root, tmp_path, first_choice):
    import hashlib

    run_dir = private_runs_root / "review" / f"order-{first_choice}"
    source = _source(run_dir)
    queue, _ = _through_queue(run_dir, source)
    item = next(entry.item_id for entry in queue.entries if entry.audit is None)
    second_choice = "accept" if first_choice == "skip" else "skip"
    later = _decisions_file(tmp_path / f"later-{first_choice}.json", queue, item, second_choice)
    later_hash = hashlib.sha256(later.read_bytes()).hexdigest()
    # the earlier file's hash sorts after the later one's, the order that a name-sorted merge got wrong
    for second in range(60):
        earlier = _decisions_file(tmp_path / f"earlier-{first_choice}.json", queue, item, first_choice, f"2026-12-02T10:00:{second:02d}Z")
        if hashlib.sha256(earlier.read_bytes()).hexdigest()[:12] > later_hash[:12]:
            break
    else:
        pytest.fail("no earlier file whose hash sorts after the later one")
    pipeline.run_decide(run_dir, CONFIG, source, earlier)
    pipeline.run_decide(run_dir, CONFIG, source, later)
    assert _merged(run_dir, source)[item].choice == "accept"
    stored = sorted(path.name for path in (run_dir / "decisions").glob("*.json"))
    assert [name.split("-")[1] for name in stored] == ["0001", "0002"]


def test_a_refused_decisions_file_is_not_stored_and_does_not_block_a_later_decide(private_runs_root, tmp_path):
    run_dir = private_runs_root / "review" / "refused-not-stored"
    source = _source(run_dir)
    queue, _ = _through_queue(run_dir, source)
    item = next(entry.item_id for entry in queue.entries if entry.audit is None)
    good = _decisions_file(tmp_path / "good.json", queue, item, "accept")
    bad = _decisions_file(tmp_path / "bad.json", queue, item, "drop")
    pipeline.run_decide(run_dir, CONFIG, source, good)
    with pytest.raises(DecisionsRefused):
        pipeline.run_decide(run_dir, CONFIG, source, bad)
    assert len(list((run_dir / "decisions").glob("*.json"))) == 1
    pipeline.run_decide(run_dir, CONFIG, source, good)
    assert len(list((run_dir / "decisions").glob("*.json"))) == 1
    assert _merged(run_dir, source)[item].choice == "accept"
    pipeline.run_assemble(run_dir, CONFIG, source, run_dir / "reviewed.jsonl")


# --- WR-02: the queue hash binds the packet and the judges' verdicts shown on the page --------------------------------


def test_the_queue_hash_changes_with_the_packet_or_a_verdict_shown():
    from rag_eval.golden_review.consensus import build_queue

    def row(packet: str) -> ConsensusRecord:
        return ConsensusRecord(item_id="rv-x-001", consensus_class="owner_queue", rule="unanimous", packet_sha256=packet, accepts=2, rejects=1, valid=3)

    corrections = {"rv-x-001": []}
    strata = {"rv-x-001": "other"}
    base = build_queue([row("a" * 64)], strata, corrections, CONFIG.consensus, verdicts={"rv-x-001": "c" * 64})
    other_packet = build_queue([row("b" * 64)], strata, corrections, CONFIG.consensus, verdicts={"rv-x-001": "c" * 64})
    other_verdicts = build_queue([row("a" * 64)], strata, corrections, CONFIG.consensus, verdicts={"rv-x-001": "d" * 64})
    assert len({base.queue_sha256, other_packet.queue_sha256, other_verdicts.queue_sha256}) == 3
    assert base.entries[0].packet_sha256 == "a" * 64 and base.entries[0].verdicts_sha256 == "c" * 64


def test_a_decision_on_an_entry_whose_verdicts_changed_since_is_not_applied(private_runs_root, tmp_path):
    from rag_sidecar.contracts.golden_review import JudgeRecord

    from rag_eval.golden_review.judges import verdict_path

    run_dir = private_runs_root / "review" / "stale-decision"
    source = _source(run_dir)
    first, _ = _through_queue(run_dir, source)
    fix = OwnerDecisionFile(
        queue_sha256=first.queue_sha256,
        decisions=[OwnerDecision(item_id="rv-fixture-005", choice="fix", fix=FixReference(judge="J-A", index=0))],
    )
    (tmp_path / "fix.json").write_text(fix.model_dump_json(), encoding="utf-8")
    pipeline.run_decide(run_dir, CONFIG, source, tmp_path / "fix.json")
    # J-A judges item 005 again (a later attempt) with other reasons: the page would now show other text
    path = verdict_path(run_dir, "J-A")
    rows = [JudgeRecord.model_validate_json(line) for line in path.read_text(encoding="utf-8").splitlines() if line]
    old = next(record for record in rows if record.item_id == "rv-fixture-005")
    criterion = old.verdict.evidence_supports.model_copy(update={"reason": "another reason"})
    newer = old.model_copy(update={"attempt": old.attempt + 1, "verdict": old.verdict.model_copy(update={"evidence_supports": criterion})})
    with path.open("a", encoding="utf-8") as handle:
        handle.write(newer.model_dump_json() + "\n")
    pipeline.run_consensus(run_dir, CONFIG)
    second = pipeline.run_queue(run_dir, CONFIG)
    assert second.queue_sha256 != first.queue_sha256
    assert "rv-fixture-005" not in _merged(run_dir, source)
    selected = pipeline._review_state(run_dir, CONFIG, source)[4]
    assert pipeline.merged_state(run_dir, second, selected).stale == ["rv-fixture-005"]
    unchanged = [entry.item_id for entry in second.entries if entry.item_id != "rv-fixture-005"]
    assert unchanged
    drop = OwnerDecisionFile(queue_sha256=second.queue_sha256, decisions=[OwnerDecision(item_id="rv-fixture-005", choice="drop")])
    (tmp_path / "drop.json").write_text(drop.model_dump_json(), encoding="utf-8")
    plan = pipeline.run_decide(run_dir, CONFIG, source, tmp_path / "drop.json")
    assert _merged(run_dir, source)["rv-fixture-005"].choice == "drop"
    assert plan.stale == 0


# --- IN-05: an empty second sample still resolves the audit ---------------------------------------------------------


def test_an_empty_second_sample_resolves_the_audit_on_the_first_sample(private_runs_root):
    run_dir = private_runs_root / "review" / "second-empty"
    config = _second_sample_config()
    strata = config.consensus.audit_strata.model_copy(update={"no_answer": 5, "multi_span": 5, "other": 5})
    config = config.model_copy(update={"consensus": config.consensus.model_copy(update={"audit_strata": strata})})
    source = _source(run_dir)
    first, _ = _through_queue(run_dir, source, config)
    shown = [entry.item_id for entry in first.entries if entry.audit == "keep"]
    assert shown == ["rv-fixture-001", "rv-fixture-002"]
    choices = [OwnerDecision(item_id="rv-fixture-001", choice="accept"), OwnerDecision(item_id="rv-fixture-002", choice="drop")]
    write_json(run_dir / "decisions" / "a.json", OwnerDecisionFile(queue_sha256=first.queue_sha256, decisions=choices))
    pipeline.run_decide(run_dir, config, source, run_dir / "decisions" / "a.json")
    second = pipeline.run_queue(run_dir, config, second_sample=True)
    assert not any(entry.second_sample for entry in second.entries)
    report = pipeline.run_assemble(run_dir, config, source, run_dir / "reviewed.jsonl")
    assert (report.audit.outcome, report.audit.rejected, report.audit.decided, report.audit.shown) == ("pass", 1, 2, 2)
