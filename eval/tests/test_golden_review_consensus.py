"""Consensus rules, pair agreement, the audit draw and outcome, the queue order (plan 08.1-25 task 2)."""

import itertools

import pytest
from rag_sidecar.contracts.golden_review import JudgeRecord, ReviewQueueEntry

from rag_eval.golden_review.config import load_config
from rag_eval.golden_review.consensus import (
    audit_outcome,
    build_queue,
    classify,
    draw_audit,
    draw_drop_audit,
    draw_second_audit,
    drop_audit_outcome,
    pair_agreement,
    queue_order,
    wilson_interval,
)
from rag_eval.golden_review.judges import fake_verdict
from rag_eval.golden_review.ledger import fix_kept
from rag_eval.paths import REPO_ROOT

CONFIG = load_config(REPO_ROOT / "eval" / "tests" / "fixtures" / "golden_review" / "config.json")
JUDGES = CONFIG.judges
UNANIMOUS = CONFIG.consensus
MAJORITY = CONFIG.consensus.model_copy(update={"rule": "two_of_three"})
SHA = "a" * 64
INDEPENDENT = "J-G"


def record(judge: str, outcome: str, *, item: str = "rv-item-001") -> JudgeRecord:
    base = {"item_id": item, "judge_key": judge, "prompt_sha256": SHA, "packet_sha256": SHA, "attempt": 1}
    if outcome in ("accept", "reject"):
        return JudgeRecord(**base, model="m", verdict=fake_verdict("answerable", outcome))
    return JudgeRecord(**base, error=outcome)


def triple(outcomes: tuple[str, str, str]) -> dict[str, JudgeRecord | None]:
    return {
        judge.key: (None if outcome == "missing" else record(judge.key, outcome))
        for judge, outcome in zip(JUDGES, outcomes)
    }


def klass(outcomes, consensus=UNANIMOUS) -> str:
    return classify(triple(outcomes), JUDGES, consensus, item_id="rv-item-001", packet_sha256=SHA).consensus_class


def test_the_fixture_panel_has_two_judges_of_the_drafter_vendor_and_one_independent():
    vendors = {judge.key: judge.vendor for judge in JUDGES}
    assert vendors["J-A"] == vendors["J-B"] == UNANIMOUS.drafter_vendor
    assert vendors[INDEPENDENT] != UNANIMOUS.drafter_vendor
    assert UNANIMOUS.min_independent_accepts == 1


def test_unanimous_rule():
    assert klass(("accept", "accept", "accept")) == "consensus_keep"
    assert klass(("reject", "reject", "reject")) == "consensus_drop"
    for outcomes in itertools.product(("accept", "reject"), repeat=3):
        if len(set(outcomes)) > 1:
            assert klass(outcomes) == "owner_queue"


@pytest.mark.parametrize("gap", ["http", "refusal", "truncated", "invalid_output", "model_mismatch", "policy_unavailable", "missing"])
@pytest.mark.parametrize("pair", [("accept", "accept"), ("reject", "reject"), ("accept", "reject")])
@pytest.mark.parametrize("position", [0, 1, 2])
def test_two_valid_verdicts_and_a_gap_go_to_the_owner_with_the_gap_kind(gap, pair, position):
    outcomes = list(pair)
    outcomes.insert(position, gap)
    for consensus in (UNANIMOUS, MAJORITY):
        row = classify(triple(tuple(outcomes)), JUDGES, consensus, item_id="rv-item-001", packet_sha256=SHA)
        assert row.consensus_class == "owner_queue"
        assert row.gap == gap
        assert row.valid == 2


def test_two_of_three_rule():
    assert klass(("accept", "accept", "accept"), MAJORITY) == "consensus_keep"
    assert klass(("accept", "reject", "accept"), MAJORITY) == "consensus_keep"
    assert klass(("reject", "accept", "accept"), MAJORITY) == "consensus_keep"
    assert klass(("accept", "accept", "reject"), MAJORITY) == "owner_queue"
    assert klass(("reject", "reject", "accept"), MAJORITY) == "consensus_drop"
    assert klass(("reject", "accept", "reject"), MAJORITY) == "consensus_drop"
    assert klass(("reject", "reject", "reject"), MAJORITY) == "consensus_drop"
    assert klass(("accept", "accept", "http"), MAJORITY) == "owner_queue"
    assert klass(("accept", "missing", "accept"), MAJORITY) == "owner_queue"


ALL_TRIPLES = list(itertools.product(("accept", "reject", "http"), repeat=3))


def test_exhaustive_no_keep_without_the_independent_accept():
    assert len(ALL_TRIPLES) == 27
    for consensus in (UNANIMOUS, MAJORITY):
        for outcomes in ALL_TRIPLES:
            if klass(outcomes, consensus) == "consensus_keep":
                assert outcomes[2] == "accept", (consensus.rule, outcomes)


@pytest.mark.parametrize("proposer", ["J-A", "J-B", "J-G"])
def test_exhaustive_no_fixed_keep_without_the_independent_accept(proposer):
    consensus = UNANIMOUS.model_copy(update={"uncounted_proposer_on_fix": True})
    kept = 0
    for outcomes in ALL_TRIPLES:
        if fix_kept(triple(outcomes), proposer, JUDGES, consensus):
            kept += 1
            assert outcomes[2] == "accept", (proposer, outcomes)
    assert kept >= 1


def test_fix_rule_counts_every_judge_but_the_proposer():
    consensus = UNANIMOUS.model_copy(update={"uncounted_proposer_on_fix": True})
    assert fix_kept(triple(("reject", "accept", "accept")), "J-A", JUDGES, consensus)
    assert not fix_kept(triple(("reject", "accept", "accept")), "J-B", JUDGES, consensus)
    assert fix_kept(triple(("accept", "accept", "accept")), "J-G", JUDGES, consensus)
    assert not fix_kept(triple(("accept", "accept", "reject")), "J-G", JUDGES, consensus)
    assert not fix_kept(triple(("accept", "accept", "http")), "J-G", JUDGES, consensus)
    counted = UNANIMOUS.model_copy(update={"uncounted_proposer_on_fix": False})
    assert not fix_kept(triple(("reject", "accept", "accept")), "J-A", JUDGES, counted)
    assert fix_kept(triple(("accept", "accept", "accept")), "J-A", JUDGES, counted)


# Hand-checked table: n=6 items with every verdict valid, one item with a gap left out.
# J-A/J-B: p_o=5/6, p_e=0.5, kappa=2/3; J-A/J-G: p_o=4/6, p_e=20/36, kappa=0.25; J-B/J-G: p_o=0.5, p_e=0.5, kappa=0.
AGREEMENT_TABLE = {
    "rv-item-001": {"J-A": "accept", "J-B": "accept", "J-G": "accept"},
    "rv-item-002": {"J-A": "accept", "J-B": "accept", "J-G": "reject"},
    "rv-item-003": {"J-A": "reject", "J-B": "reject", "J-G": "reject"},
    "rv-item-004": {"J-A": "accept", "J-B": "accept", "J-G": "accept"},
    "rv-item-005": {"J-A": "reject", "J-B": "reject", "J-G": "accept"},
    "rv-item-006": {"J-A": "accept", "J-B": "reject", "J-G": "accept"},
    "rv-item-007": {"J-A": "accept", "J-B": "accept", "J-G": None},
}


def test_pair_agreement_hand_checked():
    pairs, correlated = pair_agreement(AGREEMENT_TABLE, JUDGES, 0.2)
    by_pair = {(pair.a, pair.b): pair for pair in pairs}
    assert {key: pair.items for key, pair in by_pair.items()} == {("J-A", "J-B"): 6, ("J-A", "J-G"): 6, ("J-B", "J-G"): 6}
    assert by_pair[("J-A", "J-B")].kappa == pytest.approx(2 / 3)
    assert by_pair[("J-A", "J-B")].agreement == pytest.approx(5 / 6)
    assert by_pair[("J-A", "J-B")].same_vendor is True
    assert by_pair[("J-A", "J-G")].kappa == pytest.approx(0.25)
    assert by_pair[("J-B", "J-G")].kappa == pytest.approx(0.0)
    assert by_pair[("J-B", "J-G")].same_vendor is False
    assert correlated is True


def test_correlated_flag_is_exactly_the_margin_rule():
    assert pair_agreement(AGREEMENT_TABLE, JUDGES, 0.66)[1] is True
    assert pair_agreement(AGREEMENT_TABLE, JUDGES, 2 / 3)[1] is False
    assert pair_agreement(AGREEMENT_TABLE, JUDGES, 0.7)[1] is False


def test_correlated_flag_is_not_computable_when_a_kappa_is_undefined():
    table = {f"rv-item-{n:03d}": {"J-A": "accept", "J-B": "accept", "J-G": "accept"} for n in range(1, 5)}
    pairs, correlated = pair_agreement(table, JUDGES, 0.2)
    assert all(pair.kappa is None for pair in pairs)
    assert correlated is None


STRATA = {
    **{f"rv-na-{n:03d}": "no_answer" for n in range(12)},
    **{f"rv-ms-{n:03d}": "multi_span" for n in range(4)},
    **{f"rv-ot-{n:03d}": "other" for n in range(30)},
}
SIZES = UNANIMOUS.audit_strata.model_copy(update={"no_answer": 10, "multi_span": 10, "other": 20})


def test_audit_draw_is_seeded_stratified_and_takes_a_small_stratum_whole():
    first = draw_audit(STRATA, SIZES, 20261202)
    assert first == draw_audit(dict(reversed(list(STRATA.items()))), SIZES, 20261202)
    assert first != draw_audit(STRATA, SIZES, 7)
    counted = {name: sum(1 for item in first if STRATA[item] == name) for name in ("no_answer", "multi_span", "other")}
    assert counted == {"no_answer": 10, "multi_span": 4, "other": 20}
    assert first == sorted(first)


def test_second_and_drop_audit_draws():
    first = draw_audit(STRATA, SIZES, 20261202)
    second = draw_second_audit(sorted(STRATA), first, 8, 20261202)
    assert len(second) == 8 and not set(second) & set(first)
    assert second == draw_second_audit(sorted(STRATA), first, 8, 20261202)
    drops = [f"rv-dr-{n:03d}" for n in range(15)]
    assert len(draw_drop_audit(drops, 10, 20261202)) == 10
    assert draw_drop_audit(drops[:3], 10, 20261202) == drops[:3]


def _row(item_id: str, klass_: str, accepts: int):
    from rag_sidecar.contracts.golden_review import ConsensusRecord

    return ConsensusRecord(item_id=item_id, consensus_class=klass_, rule="unanimous", packet_sha256=SHA, accepts=accepts, valid=3, rejects=3 - accepts)


def test_queue_never_audits_a_queue_item_and_orders_audit_first_then_accepts():
    rows = [
        _row("rv-keep-001", "consensus_keep", 3),
        _row("rv-keep-002", "consensus_keep", 3),
        _row("rv-drop-001", "consensus_drop", 0),
        _row("rv-q-001", "owner_queue", 1),
        _row("rv-q-002", "owner_queue", 2),
        _row("rv-q-003", "owner_queue", 0),
        _row("rv-q-004", "owner_queue", 2),
    ]
    strata = {row.item_id: "other" for row in rows}
    consensus = UNANIMOUS.model_copy(update={"audit_strata": SIZES})
    queue = build_queue(rows, strata, {}, consensus)
    ids = [entry.item_id for entry in queue.entries]
    assert ids == ["rv-drop-001", "rv-keep-001", "rv-keep-002", "rv-q-002", "rv-q-004", "rv-q-001", "rv-q-003"]
    assert {entry.item_id for entry in queue.entries if entry.audit == "keep"} <= {"rv-keep-001", "rv-keep-002"}
    assert all(entry.audit is None for entry in queue.entries if entry.item_id.startswith("rv-q-"))
    assert queue == build_queue(list(reversed(rows)), strata, {}, consensus)
    fixture_sizes = build_queue(rows, strata, {}, UNANIMOUS)
    assert sum(1 for entry in fixture_sizes.entries if entry.audit == "keep") == UNANIMOUS.audit_strata.other


def test_queue_order_function():
    entries = [
        ReviewQueueEntry(item_id="rv-b-001", accepts=1, packet_sha256=SHA, verdicts_sha256=SHA),
        ReviewQueueEntry(item_id="rv-a-001", accepts=2, packet_sha256=SHA, verdicts_sha256=SHA),
        ReviewQueueEntry(item_id="rv-z-001", audit="keep", accepts=3, packet_sha256=SHA, verdicts_sha256=SHA),
        ReviewQueueEntry(item_id="rv-a-002", accepts=1, packet_sha256=SHA, verdicts_sha256=SHA),
        ReviewQueueEntry(item_id="rv-c-001", audit="drop", accepts=0, packet_sha256=SHA, verdicts_sha256=SHA),
    ]
    assert [entry.item_id for entry in queue_order(entries)] == ["rv-c-001", "rv-z-001", "rv-a-001", "rv-a-002", "rv-b-001"]


def test_audit_outcome_first_sample():
    assert audit_outcome(2, 40, 40, UNANIMOUS).outcome == "pass"
    assert audit_outcome(1, 30, 35, UNANIMOUS).outcome == "pass"
    assert audit_outcome(2, 30, 30, UNANIMOUS).outcome == "second_sample"
    assert audit_outcome(3, 40, 40, UNANIMOUS).outcome == "second_sample"
    assert audit_outcome(5, 40, 40, UNANIMOUS).outcome == "second_sample"
    assert audit_outcome(6, 40, 40, UNANIMOUS).outcome == "fail"
    assert audit_outcome(0, 29, 40, UNANIMOUS).outcome == "incomplete"
    assert audit_outcome(0, 0, 0, UNANIMOUS).outcome == "empty"
    small = audit_outcome(0, 12, 12, UNANIMOUS)
    assert (small.outcome, small.needed) == ("pass", 12)


def test_audit_outcome_skip_and_missing_count_neither_way():
    result = audit_outcome(1, 30, 40, UNANIMOUS)
    assert (result.rejected, result.decided, result.shown, result.needed) == (1, 30, 40, 30)


def test_audit_outcome_second_sample():
    assert audit_outcome(3, 40, 40, UNANIMOUS, (3, 40, 40)).outcome == "pass"
    assert audit_outcome(3, 40, 40, UNANIMOUS, (4, 40, 40)).outcome == "fail"
    incomplete = audit_outcome(3, 40, 40, UNANIMOUS, (0, 19, 40))
    assert (incomplete.outcome, incomplete.needed, incomplete.decided) == ("incomplete", 60, 59)
    done = audit_outcome(3, 40, 40, UNANIMOUS, (1, 20, 40))
    assert (done.outcome, done.rejected, done.decided, done.shown) == ("pass", 4, 60, 80)


def test_audit_wilson_interval():
    low, high = wilson_interval(0, 2)
    assert low == pytest.approx(0.0) and high == pytest.approx(0.6576, abs=1e-4)
    low, high = wilson_interval(2, 40)
    assert low == pytest.approx(0.0138, abs=1e-4) and high == pytest.approx(0.1650, abs=1e-4)
    result = audit_outcome(2, 40, 40, UNANIMOUS)
    assert (result.wilson_low, result.wilson_high) == wilson_interval(2, 40)
    assert wilson_interval(0, 0) == (None, None)


def test_drop_audit_outcome():
    assert drop_audit_outcome(3, 10, 10, UNANIMOUS).outcome == "pass"
    assert drop_audit_outcome(4, 10, 10, UNANIMOUS).outcome == "fail"
    assert drop_audit_outcome(0, 7, 10, UNANIMOUS).outcome == "incomplete"
    small = drop_audit_outcome(1, 4, 4, UNANIMOUS)
    assert (small.outcome, small.needed) == ("pass", 4)
    assert drop_audit_outcome(1, 3, 3, UNANIMOUS).outcome == "fail"
    assert drop_audit_outcome(0, 0, 0, UNANIMOUS).outcome == "empty"
