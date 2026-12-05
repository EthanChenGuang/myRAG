"""Offline tests of machine_adjudicate.py on a synthetic run built from the review tool's committed fixture (invented
items, fake judges). No network call, no key, no database.

  cd eval && uv run --frozen python -I -m pytest -q -p no:cacheprovider ../eval-medical/phase-08.1/scripts/test_machine_adjudicate.py
"""

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

import machine_adjudicate as ma
from rag_sidecar.contracts.golden_review import OwnerDecision, OwnerDecisionFile, ReviewQueue

from rag_eval.golden_io import write_private_atomic
from rag_eval.golden_review import fixture, pipeline
from rag_eval.golden_review.config import load_config
from rag_eval.golden_review.judges import FakeJudge
from rag_eval.golden_review.store import read_json, write_json

FD = fixture.FIXTURE_DIR


@pytest.fixture(autouse=True)
def _clean_env(monkeypatch):
    for name in ("MYRAG_EVAL_ANTHROPIC_KEY", *ma.REFUSED_VARIABLES, "ANTHROPIC_BASE_URL"):
        monkeypatch.delenv(name, raising=False)


@pytest.fixture
def run(tmp_path):
    """A run directory up to `queue`, with J-A's model set to the adjudicator's (the price is read from it)."""
    raw = json.loads((FD / "config.json").read_text(encoding="utf-8"))
    raw["judges"][0]["model"] = ma.MODEL
    raw["judges"][0]["price"] = {"input_usd_per_mtok": 8.0, "output_usd_per_mtok": 40.0}
    config_path = tmp_path / "config.json"
    config_path.write_text(json.dumps(raw), encoding="utf-8")
    config = load_config(config_path)
    run_dir = pipeline.ensure_run_dir(tmp_path / "run")
    source = run_dir / fixture.SOURCE
    template = (FD / "golden.template.jsonl").read_text(encoding="utf-8")
    write_private_atomic(source, template.replace(fixture.LANGUAGE_TOKEN, fixture.fixture_language()).encode("utf-8"))
    lists = [(label, FD / rel) for label, rel in fixture.FIXTURE_LISTS]
    pipeline.run_prepare(run_dir, source, FD / "chunks.jsonl", lists, FD / fixture.FIXTURE_LEXICAL, config)
    table = json.loads((FD / "judges.json").read_text(encoding="utf-8"))
    pipeline.run_judges(run_dir, config, [FakeJudge(judge, table) for judge in config.judges])
    pipeline.run_consensus(run_dir, config)
    queue = pipeline.run_queue(run_dir, config)
    record = tmp_path / "27-cross-review.md"
    record.write_text(f"registered before run\ngates commit: 0123456789abcdef0123456789abcdef01234567\n"
                      f"gates commit: {ma.PINNED_GATES_COMMIT}\n", encoding="utf-8")
    return {"dir": run_dir, "config": config_path, "cfg": config, "queue": queue, "record": record,
            "source": source, "out": tmp_path / "adjudication", "tmp": tmp_path}


def _mixed(run):
    return [e for e in run["queue"].entries if e.audit is None]


def _audit(run):
    return [e for e in run["queue"].entries if e.audit is not None]


def _args(run, *extra):
    return ["run", "--run", str(run["dir"]), "--config", str(run["config"]), "--record", str(run["record"]),
            "--out", str(run["out"]), *extra]


def _fake(run, table):
    path = run["tmp"] / "fake.json"
    path.write_text(json.dumps(table), encoding="utf-8")
    return path


def _no_client():
    raise AssertionError("a real client was built")


def _reply(entry):
    if entry.corrections:
        c = entry.corrections[0]
        return {"choice": "fix", "fix_judge": c.judge, "fix_index": c.index}
    return {"choice": "accept"}


def _merged(run) -> tuple[Path, OwnerDecisionFile]:
    files = sorted((run["out"] / ma.MERGED_DIR).glob("*.json"))
    assert len(files) == 1
    return files[0], OwnerDecisionFile.model_validate_json(files[0].read_bytes())


def _sent(run) -> list[str]:
    return [json.loads(line)["item_id"] for line in (run["out"] / ma.RESULTS).read_text().splitlines()]


# --- selection ---------------------------------------------------------------------------------------------------


def test_fixture_queue_has_audit_and_mixed_items(run):
    assert _mixed(run) and _audit(run)
    assert any(e.corrections for e in _mixed(run))


def test_selection_is_the_entries_without_an_audit_kind():
    from rag_sidecar.contracts.golden_review import ReviewQueueEntry, queue_digest
    entries = []
    for n in range(73):
        audit = "keep" if n < 40 else "drop" if n < 45 else None
        entries.append(ReviewQueueEntry(item_id=f"rv-{n:03d}", audit=audit, accepts=2, packet_sha256="a" * 64,
                                        verdicts_sha256="b" * 64).model_dump(mode="json"))
    queue = ReviewQueue(queue_sha256=queue_digest(entries), entries=entries)
    picked = ma.mixed_entries(queue)
    assert len(picked) == 28
    assert all(e.audit is None for e in picked)
    assert [e.item_id for e in picked] == [f"rv-{n:03d}" for n in range(45, 73)]


def test_expect_mixed_refuses_a_different_count(run, capsys):
    assert ma.main(_args(run, "--dry-run", "--expect-mixed", "28")) == ma.EXIT_USAGE
    assert "mixed items, not 28" in capsys.readouterr().out


def test_audit_items_are_never_sent(run):
    table = {e.item_id: {"first": _reply(e)} for e in run["queue"].entries}
    assert ma.main(_args(run, "--fake", str(_fake(run, table))), client_factory=_no_client) == 0
    sent = _sent(run)
    assert sorted(sent) == sorted(e.item_id for e in _mixed(run))
    assert not set(sent) & {e.item_id for e in _audit(run)}
    _, merged = _merged(run)
    audit_ids = {e.item_id for e in _audit(run)}
    assert all(d.choice == "skip" for d in merged.decisions if d.item_id in audit_ids)


# --- merge with and without owner decisions ------------------------------------------------------------------------


def test_merge_without_owner_decisions(run, capsys):
    table = {e.item_id: {"first": _reply(e)} for e in _mixed(run)}
    assert ma.main(_args(run, "--fake", str(_fake(run, table))), client_factory=_no_client) == 0
    out = capsys.readouterr().out
    _, merged = _merged(run)
    assert merged.queue_sha256 == run["queue"].queue_sha256
    assert [d.item_id for d in merged.decisions] == [e.item_id for e in run["queue"].entries]
    assert all(d.decided_at is None for d in merged.decisions)
    by_id = {d.item_id: d for d in merged.decisions}
    for e in _mixed(run):
        assert by_id[e.item_id].choice == table[e.item_id]["first"]["choice"]
    n = len(_mixed(run))
    assert f"decisions by source: owner=0 machine={n} skip={len(_audit(run))}" in out
    assert "adjudication: machine (claude-fable-5-2; Message Batches; mixed items only" in out
    assert "XREV-A step 7 actual: $" in out


def test_owner_choices_count_first_and_are_not_sent(run, capsys):
    mixed, audit = _mixed(run), _audit(run)
    owner_dir = run["tmp"] / "owner"
    owner_dir.mkdir()
    owner = [OwnerDecision(item_id=mixed[0].item_id, choice="drop"),
             OwnerDecision(item_id=audit[0].item_id, choice="accept")]
    owner += [OwnerDecision(item_id=e.item_id, choice="skip") for e in mixed[1:]]
    write_json(owner_dir / "decisions-owner.json", OwnerDecisionFile(queue_sha256=run["queue"].queue_sha256, decisions=owner))
    other = OwnerDecisionFile(queue_sha256="f" * 64, decisions=[])
    write_json(owner_dir / "decisions-other-queue.json", other)
    table = {e.item_id: {"first": {"choice": "accept"}} for e in mixed}
    args = _args(run, "--owner-decisions", str(owner_dir), "--fake", str(_fake(run, table)))
    assert ma.main(args, client_factory=_no_client) == 0
    out = capsys.readouterr().out
    assert mixed[0].item_id not in _sent(run)
    assert sorted(_sent(run)) == sorted(e.item_id for e in mixed[1:])
    _, merged = _merged(run)
    by_id = {d.item_id: d for d in merged.decisions}
    assert by_id[mixed[0].item_id].choice == "drop"
    assert by_id[audit[0].item_id].choice == "accept"
    assert "read=1 other queue=1 owner choices=2" in out
    assert f"decisions by source: owner=2 machine={len(mixed) - 1} skip={len(audit) - 1}" in out


def test_owner_decided_every_mixed_item_sends_nothing(run, capsys):
    owner_dir = run["tmp"] / "owner"
    owner_dir.mkdir()
    owner = [OwnerDecision(item_id=e.item_id, choice="accept") for e in _mixed(run)]
    write_json(owner_dir / "d.json", OwnerDecisionFile(queue_sha256=run["queue"].queue_sha256, decisions=owner))
    assert ma.main(_args(run, "--owner-decisions", str(owner_dir)), client_factory=_no_client) == 0
    out = capsys.readouterr().out
    assert "adjudication: owner only" in out
    assert "step 7 estimate" not in out
    assert not (run["out"] / ma.RESULTS).exists()
    _merged(run)


def test_conflicting_owner_files_are_refused(run):
    owner_dir = run["tmp"] / "owner"
    owner_dir.mkdir()
    e = _mixed(run)[0]
    sha = run["queue"].queue_sha256
    write_json(owner_dir / "a.json", OwnerDecisionFile(queue_sha256=sha, decisions=[OwnerDecision(item_id=e.item_id, choice="accept")]))
    write_json(owner_dir / "b.json", OwnerDecisionFile(queue_sha256=sha, decisions=[OwnerDecision(item_id=e.item_id, choice="drop")]))
    assert ma.main(_args(run, "--owner-decisions", str(owner_dir), "--dry-run")) == ma.EXIT_USAGE


# --- second pass, refusal, skip ----------------------------------------------------------------------------------


def test_technical_failures_get_one_second_pass_and_refusals_none(run, capsys):
    mixed = _mixed(run)
    assert len(mixed) >= 2
    table = {mixed[0].item_id: {"first": "truncated", "second": {"choice": "drop"}},
             mixed[1].item_id: {"first": "refusal", "second": {"choice": "accept"}}}
    for e in mixed[2:]:
        table[e.item_id] = {"first": "invalid", "second": "errored"}
    assert ma.main(_args(run, "--fake", str(_fake(run, table))), client_factory=_no_client) == 0
    rows = [json.loads(line) for line in (run["out"] / ma.RESULTS).read_text().splitlines()]
    by_item = {}
    for row in rows:
        by_item.setdefault(row["item_id"], []).append(row["attempt"])
    assert by_item[mixed[0].item_id] == [1, 2]
    assert by_item[mixed[1].item_id] == [1]
    for e in mixed[2:]:
        assert by_item[e.item_id] == [1, 2]
    _, merged = _merged(run)
    by_id = {d.item_id: d.choice for d in merged.decisions}
    assert by_id[mixed[0].item_id] == "drop"
    assert by_id[mixed[1].item_id] == "skip"
    assert all(by_id[e.item_id] == "skip" for e in mixed[2:])


def test_a_fix_that_names_no_offered_correction_is_invalid(run):
    e = _mixed(run)[0]
    table = {e.item_id: {"first": {"choice": "fix", "fix_judge": "J-Z", "fix_index": 7}, "second": {"choice": "accept"}}}
    assert ma.main(_args(run, "--fake", str(_fake(run, table))), client_factory=_no_client) == 0
    rows = [json.loads(line) for line in (run["out"] / ma.RESULTS).read_text().splitlines() if e.item_id in line]
    assert [r["outcome"] for r in rows] == ["invalid_output", "choice"]


def test_rerun_sends_nothing_again(run):
    table = {e.item_id: {"first": _reply(e)} for e in _mixed(run)}
    fake = _fake(run, table)
    assert ma.main(_args(run, "--fake", str(fake)), client_factory=_no_client) == 0
    count = len(_sent(run))
    assert ma.main(_args(run, "--fake", str(fake)), client_factory=_no_client) == 0
    assert len(_sent(run)) == count


# --- decide imports the produced file unchanged ----------------------------------------------------------------------


def test_decide_imports_the_merged_file(run):
    owner_dir = run["tmp"] / "owner"
    owner_dir.mkdir()
    audit = _audit(run)
    write_json(owner_dir / "d.json", OwnerDecisionFile(
        queue_sha256=run["queue"].queue_sha256, decisions=[OwnerDecision(item_id=audit[0].item_id, choice="accept")]))
    table = {e.item_id: {"first": _reply(e)} for e in _mixed(run)}
    args = _args(run, "--owner-decisions", str(owner_dir), "--fake", str(_fake(run, table)))
    assert ma.main(args, client_factory=_no_client) == 0
    path, merged = _merged(run)
    plan = pipeline.run_decide(run["dir"], run["cfg"], run["source"], path)
    stored = pipeline.stored_decisions(run["dir"])
    assert len(stored) == 1 and stored[0].read_bytes() == path.read_bytes()
    queue = read_json(run["dir"] / pipeline.QUEUE, ReviewQueue)
    packets = {p.item_id: p for p in pipeline.load_packets(run["dir"])}
    from rag_eval.golden_review.config import judge_prompt_sha256
    selected = pipeline.selected_records(list(packets.values()), pipeline.records_by_judge(run["dir"], run["cfg"]),
                                         judge_prompt_sha256(run["cfg"]))
    decided = pipeline.merged_decisions(run["dir"], queue, selected)
    assert {k: (v.choice, v.fix) for k, v in decided.items()} == {d.item_id: (d.choice, d.fix) for d in merged.decisions}
    fixes = sum(1 for d in merged.decisions if d.choice == "fix")
    assert len(plan.results) == fixes
    table = json.loads((FD / "judges.json").read_text(encoding="utf-8"))
    pipeline.run_judges(run["dir"], run["cfg"], [FakeJudge(judge, table) for judge in run["cfg"].judges], "fix")
    report = pipeline.run_assemble(run["dir"], run["cfg"], run["source"], run["tmp"] / "reviewed.jsonl")
    assert report.counts.undecided == 0


# --- limit, pin, keys, dry run -----------------------------------------------------------------------------------


def test_limit_above_five_dollars_is_refused(run, capsys):
    assert ma.main(_args(run, "--dry-run", "--limit", "5.01")) == ma.EXIT_USAGE
    assert "at most 5.00" in capsys.readouterr().out


def test_batch_above_the_limit_is_refused_before_any_call(run, capsys):
    table = {e.item_id: {"first": _reply(e)} for e in _mixed(run)}
    assert ma.main(_args(run, "--fake", str(_fake(run, table)), "--limit", "0.01"), client_factory=_no_client) == ma.EXIT_LIMIT
    assert "above the limit $0.01" in capsys.readouterr().out
    assert not (run["out"] / ma.RESULTS).exists()
    assert not (run["out"] / "batches").exists()


def test_second_pass_counts_settled_cost_against_the_limit(run, capsys):
    mixed = _mixed(run)
    table = {e.item_id: {"first": "truncated", "second": {"choice": "accept"}} for e in mixed}
    first_pass = len(mixed) * ma.BASIS_USD
    limit = round(first_pass + 0.005, 3)
    assert ma.main(_args(run, "--fake", str(_fake(run, table)), "--limit", str(limit)), client_factory=_no_client) == ma.EXIT_LIMIT
    assert "pass 2 estimate" in capsys.readouterr().out


def test_estimate_line_uses_the_registered_basis():
    assert abs(ma.BASIS_USD - 0.0442) < 1e-9
    assert round(28 * ma.BASIS_USD, 2) == 1.24
    assert ma.STEP_LIMIT_USD == 5.00
    assert (ma.MODEL, ma.EFFORT, ma.FIRST_MAX_TOKENS, ma.SECOND_MAX_TOKENS) == ("claude-fable-5-2", "medium", 800, 2000)


def test_pin_refuses_another_last_gates_commit(run, capsys):
    run["record"].write_text(f"gates commit: {ma.PINNED_GATES_COMMIT}\ngates commit: {'a' * 40}\n", encoding="utf-8")
    assert ma.main(_args(run, "--dry-run")) == ma.EXIT_PIN
    assert "this script pins 79851af78c74" in capsys.readouterr().out


def test_pin_refuses_a_short_or_missing_line(run):
    run["record"].write_text("gates commit: 79851af7\n", encoding="utf-8")
    assert ma.main(_args(run, "--dry-run")) == ma.EXIT_PIN
    run["record"].write_text("no line\n", encoding="utf-8")
    assert ma.main(_args(run, "--dry-run")) == ma.EXIT_PIN


def test_unknown_adjudicator_price_is_refused(run):
    raw = json.loads(run["config"].read_text(encoding="utf-8"))
    raw["judges"][0]["price"] = {"input_usd_per_mtok": None, "output_usd_per_mtok": None}
    run["config"].write_text(json.dumps(raw), encoding="utf-8")
    assert ma.main(_args(run, "--dry-run")) == ma.EXIT_USAGE


def test_pin_constant_is_the_paragraph_54_commit():
    assert ma.PINNED_GATES_COMMIT == "79851af78c74b6dc9a55efba4f97c3f3023fae93"


@pytest.mark.parametrize("name", ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "FT_ANTHROPIC_API_KEY"])
def test_another_key_variable_is_refused(run, monkeypatch, capsys, name):
    monkeypatch.setenv(name, "placeholder-not-a-key")
    assert ma.main(_args(run, "--dry-run")) == ma.EXIT_USAGE
    out = capsys.readouterr().out
    assert f"{name} is set" in out and "placeholder-not-a-key" not in out


def test_dry_run_builds_no_client_and_writes_nothing(run, capsys):
    assert ma.main(_args(run, "--dry-run"), client_factory=_no_client) == 0
    out = capsys.readouterr().out
    assert "dry run: no client built" in out
    assert f"items={len(_mixed(run))}" in out
    assert not run["out"].exists()


def test_requests_have_the_paragraph_54_shape_and_no_item_text_in_output(run, capsys):
    e = _mixed(run)[0]
    packets = {p.item_id: p for p in pipeline.load_packets(run["dir"])}
    text = ma.render_item(e, packets[e.item_id], {})
    p = ma.params(text, ma.FIRST_MAX_TOKENS)
    assert p["model"] == "claude-fable-5-2" and p["max_tokens"] == 800
    assert p["output_config"]["effort"] == "medium" and p["output_config"]["format"]["type"] == "json_schema"
    assert not {"temperature", "top_p", "top_k", "thinking", "tool_choice"} & set(p)
    assert packets[e.item_id].question in text
    table = {x.item_id: {"first": _reply(x)} for x in _mixed(run)}
    assert ma.main(_args(run, "--fake", str(_fake(run, table))), client_factory=_no_client) == 0
    out = capsys.readouterr().out
    assert packets[e.item_id].question not in out
    assert packets[e.item_id].question not in (run["out"] / ma.RESULTS).read_text()


def test_instruction_holds_no_item_or_domain_text():
    lowered = ma.INSTRUCTION.lower()
    for word in ("medic", "patient", "drug", "dose", "clinic", "farmac", "italian"):
        assert word not in lowered
