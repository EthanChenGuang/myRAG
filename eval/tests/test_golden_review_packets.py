"""Packets, candidates, the near-duplicate filter, the estimate and the guards (plan 08.1-25 task 3)."""

import json
from pathlib import Path

import pytest
from rag_sidecar.contracts.golden_review import (
    DOCUMENT_KEY_MAX,
    JudgeRecord,
    PrepareReport,
    ReviewPacket,
)

from rag_eval.golden_review import cli, credentials, pipeline
from rag_eval.golden_review import estimate as review_estimate
from rag_eval.golden_review.config import load_config
from rag_eval.golden_review.fixture import FIXTURE_DIR, LANGUAGE_TOKEN, fixture_language
from rag_eval.golden_review.packets import (
    SECTION_ELLIPSIS,
    SECTION_JOIN,
    fit_section,
    prepare,
)

CONFIG = load_config(FIXTURE_DIR / "config.json")
LANGUAGE = fixture_language()

CHUNKS = [
    ("k-a1", "00000000-0000-4000-8000-00000000a001", "Kettle-Book.md", "The copper kettle boils in nine minutes."),
    ("k-a2", "00000000-0000-4000-8000-00000000a001", "Kettle-Book.md", "Again: the copper kettle boils in nine minutes."),
    ("k-c1", "00000000-0000-4000-8000-00000000c001", "spindle-notes.md", "A spindle turns twelve times a minute."),
    ("k-c2", "00000000-0000-4000-8000-00000000c001", "spindle-notes.md", "The spindle rests on an oak stand."),
    ("k-c3", "00000000-0000-4000-8000-00000000c001", "spindle-notes.md", "Spindles are oiled each spring."),
    ("k-c4", "00000000-0000-4000-8000-00000000c002", "bellows-log.md", "The bellows hang beside the forge."),
    ("k-c5", "00000000-0000-4000-8000-00000000c002", "bellows-log.md", "Bellows leather is replaced every winter."),
    ("k-c6", "00000000-0000-4000-8000-00000000c003", "anvil-sheet.md", "The anvil weighs ninety kilos."),
    ("k-c7", "00000000-0000-4000-8000-00000000c003", "anvil-sheet.md", "The anvil horn faces the window."),
]


def _item(item_id: str, question: str, *, quote: str | None = None, document: str = "kettle-book.md", split: str = "dev") -> dict:
    answerable = quote is not None
    return {
        "id": item_id,
        "question": question,
        "language": LANGUAGE,
        "category": "general" if answerable else "no_answer",
        "answerable": answerable,
        "expected_answer": "Nine minutes." if answerable else None,
        "gold_evidence": [{"document": document, "section": "Boiling", "quote": quote}] if answerable else [],
        "review_status": "draft",
        "provenance": "claude_draft",
        "split": split,
    }


ITEMS = [
    _item("it-001", "How long does the copper kettle take to boil?", quote="copper kettle boils in nine minutes"),
    _item("it-002", "Where is the brass trumpet kept?", quote="a phrase written in no chunk at all"),
    _item("it-003", "What colour is the forge door?"),
    _item("it-004", "How heavy is the anvil on the bench?", quote="The anvil weighs ninety kilos", document="anvil-sheet.md", split="test"),
    _item("it-005", "Which way does the anvil horn point?", quote="anvil horn faces the window", document="ANVIL-SHEET.md"),
]

POOL_1 = {"it-001": ["k-a1", "k-c1", "k-c2", "k-c3"], "it-003": ["k-c4"], "it-004": ["k-c1"]}
POOL_2 = {"it-001": ["k-c2", "k-a2", "k-c5"], "it-004": ["k-c2"]}
LEXICAL = {"it-001": ["k-c6", "k-c1", "k-c7"], "it-003": ["k-c1"], "it-004": ["k-c3"]}


def _jsonl(path: Path, rows: list[dict]) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(json.dumps(row) + "\n" for row in rows), encoding="utf-8")
    return path


def _chunks(path: Path, texts: dict[str, str] | None = None) -> Path:
    texts = texts or {}
    rows = [
        {"id": cid, "document_id": did, "document": doc, "section_path": ["Part"], "text": texts.get(cid, text)}
        for cid, did, doc, text in CHUNKS
    ]
    return _jsonl(path, rows)


def _run_file(path: Path, rows: dict[str, list[str]]) -> Path:
    return _jsonl(path, [{"item": item_id, "ids": ids, "scores": [0.5] * len(ids)} for item_id, ids in rows.items()])


@pytest.fixture
def inputs(tmp_path):
    return {
        "golden": _jsonl(tmp_path / "golden.jsonl", ITEMS),
        "chunks": _chunks(tmp_path / "chunks.jsonl"),
        "lists": [("p1", _run_file(tmp_path / "p1.jsonl", POOL_1)), ("p2", _run_file(tmp_path / "p2.jsonl", POOL_2))],
        "lexical": _run_file(tmp_path / "lexical.jsonl", LEXICAL),
    }


def _config(cap: int = 8, pool_top_k: int = 3, lexical_top_k: int = 2):
    rule = CONFIG.candidates.model_copy(update={"cap": cap, "pool_top_k": pool_top_k, "lexical_top_k": lexical_top_k})
    return CONFIG.model_copy(update={"candidates": rule})


def _prepared(inputs, config=None, **kwargs):
    return prepare(inputs["golden"], inputs["chunks"], inputs["lists"], inputs["lexical"], config or _config(), **kwargs)


def _by_id(packets: list[ReviewPacket]) -> dict[str, ReviewPacket]:
    return {packet.item_id: packet for packet in packets}


# --- evidence ----------------------------------------------------------------------------------------------------


def test_prepare_resolves_quotes_and_drops_an_item_whose_quote_is_in_no_chunk(inputs):
    result = _prepared(inputs)
    packets = _by_id(result.packets)
    assert set(packets) == {"it-001", "it-003", "it-005"}
    assert [(row.item_id, row.mechanical_reason) for row in result.report.mechanical] == [("it-002", "quote_not_found")]
    assert result.report.quote_not_found == 1
    first = packets["it-001"]
    assert [(passage.label, passage.chunk_id, passage.document) for passage in first.evidence] == [("E1", "k-a1", "Kettle-Book.md")]
    assert first.kind == "answerable"
    assert packets["it-003"].kind == "no_answer" and packets["it-003"].evidence == []
    assert packets["it-005"].evidence[0].chunk_id == "k-c7"


def test_only_split_writes_no_packet_for_another_split(inputs):
    result = _prepared(inputs)
    assert "it-004" not in _by_id(result.packets)
    assert all(row.item_id != "it-004" for row in result.report.mechanical)
    assert result.report.other_split == 1


# --- candidates --------------------------------------------------------------------------------------------------


def test_candidates_are_the_union_in_pool_order_without_evidence_chunks_or_repeats(inputs):
    packet = _by_id(_prepared(inputs).packets)["it-001"]
    assert [(p.label, p.chunk_id, p.pools) for p in packet.candidates] == [
        ("C1", "k-c1", ["p1", "lexical"]),
        ("C2", "k-c2", ["p1", "p2"]),
        ("C3", "k-c5", ["p2"]),
        ("C4", "k-c6", ["lexical"]),
    ]
    assert packet.pools_served == ["p1", "p2", "lexical"]
    assert {"k-a1", "k-a2"}.isdisjoint(p.chunk_id for p in packet.candidates)


def test_a_section_path_longer_than_the_contract_limit_is_cut_and_the_packets_are_written(inputs, tmp_path):
    parts = [f"Heading {number:03d} " + "x" * 40 for number in range(20)]
    assert len(SECTION_JOIN.join(parts)) > DOCUMENT_KEY_MAX
    rows = [
        {"id": cid, "document_id": did, "document": doc, "section_path": parts if cid == "k-c1" else ["Part"], "text": text}
        for cid, did, doc, text in CHUNKS
    ]
    inputs = {**inputs, "chunks": _jsonl(tmp_path / "long-chunks.jsonl", rows)}
    first = _prepared(inputs)
    second = _prepared(inputs)
    passage = next(p for p in _by_id(first.packets)["it-001"].candidates if p.chunk_id == "k-c1")
    assert len(passage.section) <= DOCUMENT_KEY_MAX
    assert passage.section.startswith(SECTION_ELLIPSIS + SECTION_JOIN)
    assert passage.section.endswith(SECTION_JOIN + parts[-1])
    assert [p.packet_sha256 for p in first.packets] == [p.packet_sha256 for p in second.packets]
    assert first.report.quote_not_found == 1


def test_fit_section_keeps_a_short_path_and_cuts_one_long_part_at_its_start():
    assert fit_section(["A", "B"]) == "A > B"
    assert fit_section([]) == ""
    assert fit_section(["x" * DOCUMENT_KEY_MAX]) == "x" * DOCUMENT_KEY_MAX
    long_part = "y" * 600 + "END"
    cut = fit_section(["Top", long_part])
    assert len(cut) == DOCUMENT_KEY_MAX and cut.startswith(SECTION_ELLIPSIS) and cut.endswith("END")
    assert fit_section(["a" * 300, "b" * 300], limit=320) == SECTION_ELLIPSIS + SECTION_JOIN + "b" * 300


def test_candidates_are_cut_at_the_cap(inputs):
    packet = _by_id(_prepared(inputs, _config(cap=3)).packets)["it-001"]
    assert [p.chunk_id for p in packet.candidates] == ["k-c1", "k-c2", "k-c5"]


def test_an_item_absent_from_a_run_file_gets_candidates_from_the_files_that_have_it(inputs):
    packets = _by_id(_prepared(inputs).packets)
    no_answer = packets["it-003"]
    assert [(p.chunk_id, p.pools) for p in no_answer.candidates] == [("k-c4", ["p1"]), ("k-c1", ["lexical"])]
    assert no_answer.pools_served == ["p1", "lexical"]
    absent = packets["it-005"]
    assert absent.candidates == [] and absent.pools_served == []


# --- packet hash -------------------------------------------------------------------------------------------------


def test_packet_hash_is_stable_across_runs(inputs, private_runs_root):
    first = private_runs_root / "review" / "hash-a"
    second = private_runs_root / "review" / "hash-b"
    for run_dir in (first, second):
        pipeline.run_prepare(run_dir, inputs["golden"], inputs["chunks"], inputs["lists"], inputs["lexical"], _config())
    assert (first / "packets.jsonl").read_bytes() == (second / "packets.jsonl").read_bytes()


@pytest.mark.parametrize("changed", ["k-a1", "k-c5"])
def test_packet_hash_changes_when_a_text_in_it_changes(inputs, tmp_path, changed):
    before = _by_id(_prepared(inputs).packets)
    original = {chunk_id: text for chunk_id, _doc_id, _doc, text in CHUNKS}[changed]
    altered = dict(inputs, chunks=_chunks(tmp_path / "chunks-altered.jsonl", {changed: f"{original} Extra."}))
    after = _by_id(_prepared(altered).packets)
    assert after["it-001"].packet_sha256 != before["it-001"].packet_sha256
    assert after["it-003"].packet_sha256 == before["it-003"].packet_sha256


def test_packet_hash_changes_when_the_question_changes(inputs, tmp_path):
    before = _by_id(_prepared(inputs).packets)
    items = [dict(row, question=row["question"] + " Exactly?") if row["id"] == "it-003" else row for row in ITEMS]
    after = _by_id(_prepared(dict(inputs, golden=_jsonl(tmp_path / "golden-altered.jsonl", items))).packets)
    assert after["it-003"].packet_sha256 != before["it-003"].packet_sha256
    assert after["it-001"].packet_sha256 == before["it-001"].packet_sha256


# --- near duplicates ---------------------------------------------------------------------------------------------


def _near_dup_inputs(tmp_path, inputs):
    items = [
        _item("nd-001", "How long does the copper kettle take to boil?", quote="copper kettle boils in nine minutes"),
        _item("nd-002", "How long does the copper kettle take to boil ?", quote="copper kettle boils in nine minutes"),
        _item("nd-003", "What colour is the forge door today?"),
        _item("nd-004", "Which way does the anvil horn point?", quote="anvil horn faces the window", document="anvil-sheet.md"),
    ]
    earlier = [_item("old-001", "What colour is the forge door today, then?")]
    return dict(inputs, golden=_jsonl(tmp_path / "new.jsonl", items)), _jsonl(tmp_path / "earlier.jsonl", earlier)


def test_near_duplicates_are_dropped_and_counted_keeping_the_first(inputs, tmp_path):
    new_inputs, earlier = _near_dup_inputs(tmp_path, inputs)
    result = _prepared(new_inputs, near_dup_against=[earlier])
    assert set(_by_id(result.packets)) == {"nd-001", "nd-004"}
    assert sorted((row.item_id, row.mechanical_reason) for row in result.report.mechanical) == [
        ("nd-002", "near_duplicate"),
        ("nd-003", "near_duplicate"),
    ]
    assert result.report.near_duplicate == 2


def test_without_the_option_no_item_is_dropped_as_a_near_duplicate(inputs, tmp_path):
    new_inputs, _earlier = _near_dup_inputs(tmp_path, inputs)
    result = _prepared(new_inputs)
    assert result.report.near_duplicate == 0
    assert len(result.packets) == 4


def test_the_near_duplicate_threshold_comes_from_the_configuration(inputs, tmp_path):
    new_inputs, earlier = _near_dup_inputs(tmp_path, inputs)
    strict = _config().model_copy(update={"near_duplicate_threshold": 1.0})
    result = _prepared(new_inputs, strict, near_dup_against=[earlier])
    assert result.report.near_duplicate == 1
    assert [row.item_id for row in result.report.mechanical] == ["nd-002"]


def test_prepare_command_takes_the_near_duplicate_option(inputs, tmp_path, private_runs_root, capsys):
    new_inputs, earlier = _near_dup_inputs(tmp_path, inputs)
    run_dir = private_runs_root / "review" / "near-dup"
    argv = [
        "prepare",
        "--golden", str(new_inputs["golden"]),
        "--chunks", str(new_inputs["chunks"]),
        "--lists", *(f"{label}={path}" for label, path in new_inputs["lists"]),
        "--lexical", str(new_inputs["lexical"]),
        "--config", str(FIXTURE_DIR / "config.json"),
        "--out", str(run_dir),
        "--near-dup-against", str(earlier),
    ]  # fmt: skip
    assert cli.main(argv) == 0
    report = PrepareReport.model_validate_json((run_dir / "prepare.json").read_bytes())
    assert report.near_duplicate == 2
    assert "near duplicate=2" in capsys.readouterr().out


# --- estimate ----------------------------------------------------------------------------------------------------


def _fixture_run(private_runs_root, name: str) -> Path:
    run_dir = private_runs_root / "review" / name
    assert cli.main(["run", "--fixture", str(run_dir)]) == 0
    return run_dir


def _snapshot(root: Path) -> dict[str, bytes]:
    """The run directory's files; the lock files under `.locks/` are control files, not output."""
    return {
        path.relative_to(root).as_posix(): path.read_bytes()
        for path in sorted(root.rglob("*"))
        if path.is_file() and not path.relative_to(root).as_posix().startswith(".locks/")
    }


def _priced(config, input_price: float | None = 3.0, output_price: float | None = 15.0):
    price = {"input_usd_per_mtok": input_price, "output_usd_per_mtok": output_price}
    judges = [judge.model_copy(update={"price": judge.price.model_copy(update=price)}) for judge in config.judges]
    translator = config.translator.model_copy(update={"price": config.translator.price.model_copy(update=price)})
    return config.model_copy(update={"judges": judges, "translator": translator})


def test_estimate_without_records_assumes_the_configured_output_ceiling(inputs, private_runs_root):
    run_dir = private_runs_root / "review" / "estimate-fresh"
    config = _priced(_config(), None, None)
    pipeline.run_prepare(run_dir, inputs["golden"], inputs["chunks"], inputs["lists"], inputs["lexical"], config)
    lines = {line.name: line for line in review_estimate.estimate(run_dir, config)}
    assert set(lines) == {*(judge.key for judge in config.judges), "translator"}
    for judge in config.judges:
        line = lines[judge.key]
        assert line.items == 3 and line.pending == 3
        assert line.output_source == "config"
        assert line.output_tokens_per_item == judge.max_output_tokens
        assert line.output_tokens == 3 * judge.max_output_tokens
        assert line.input_tokens > 0
        assert line.cost_usd is None


def _records(path: Path) -> list[JudgeRecord]:
    if not path.exists():
        return []
    return [JudgeRecord.model_validate_json(raw) for raw in path.read_text(encoding="utf-8").splitlines() if raw.strip()]


def test_estimate_uses_measured_output_tokens_and_prices(private_runs_root):
    run_dir = _fixture_run(private_runs_root, "estimate-measured")
    for judge in CONFIG.judges:
        path = run_dir / "verdicts" / f"{judge.key}.jsonl"
        path.write_text(path.read_text(encoding="utf-8").splitlines()[0] + "\n", encoding="utf-8")
    config = _priced(CONFIG)
    lines = {line.name: line for line in review_estimate.estimate(run_dir, config)}
    for judge in config.judges:
        records = [*_records(run_dir / "verdicts" / f"{judge.key}.jsonl"), *_records(run_dir / "fixes" / "verdicts" / f"{judge.key}.jsonl")]
        measured = [record.usage.output_tokens for record in records if record.verdict is not None]
        line = lines[judge.key]
        assert line.output_source == "measured"
        assert line.measured_records == len(measured) >= 1
        assert line.output_tokens_per_item == -(-sum(measured) // len(measured))
        assert line.items == 6 and line.pending == 4
        assert line.output_tokens == 4 * line.output_tokens_per_item
        expected = (line.input_tokens * 3.0 + line.output_tokens * 15.0) / 1_000_000
        assert line.cost_usd == pytest.approx(expected) and line.cost_usd > 0


def test_estimate_command_prints_tokens_and_no_dollars_with_a_null_price(private_runs_root, tmp_path, capsys):
    run_dir = _fixture_run(private_runs_root, "estimate-null-price")
    path = tmp_path / "unpriced.json"
    path.write_text(_priced(CONFIG, None, None).model_dump_json(), encoding="utf-8")
    capsys.readouterr()
    before = _snapshot(run_dir)
    assert cli.main(["estimate", "--run", str(run_dir), "--config", str(path)]) == 0
    out = capsys.readouterr().out
    assert _snapshot(run_dir) == before
    judge_lines = [line for line in out.splitlines() if "estimate: judge" in line]
    assert len(judge_lines) == len(CONFIG.judges)
    for line in judge_lines:
        assert "input tokens=" in line and "output tokens=" in line
        assert "usd=not priced" in line
    assert any("estimate: translator" in line for line in out.splitlines())


def test_estimate_command_prints_dollars_with_a_price(private_runs_root, tmp_path, capsys):
    run_dir = _fixture_run(private_runs_root, "estimate-priced")
    path = tmp_path / "priced.json"
    path.write_text(_priced(CONFIG).model_dump_json(), encoding="utf-8")
    capsys.readouterr()
    assert cli.main(["estimate", "--run", str(run_dir), "--config", str(path)]) == 0
    judge_lines = [line for line in capsys.readouterr().out.splitlines() if "estimate: judge" in line]
    assert judge_lines and all("usd=" in line and "not priced" not in line for line in judge_lines)


# --- guards ------------------------------------------------------------------------------------------------------


def _outside(private_runs_root) -> Path:
    return private_runs_root.parent.parent / "tracked-review"


COMMANDS_WITH_RUN = ["consensus", "queue", "report", "estimate", "judge", "translate"]


@pytest.mark.parametrize("command", COMMANDS_WITH_RUN)
def test_every_command_refuses_a_non_private_run_directory(command, private_runs_root):
    outside = _outside(private_runs_root)
    argv = [command, "--run", str(outside)]
    if command in ("judge",):
        argv += ["--judge", "J-A"]
    if command not in ("report",):
        argv += ["--config", str(FIXTURE_DIR / "config.json")]
    assert cli.main(argv) == 6
    assert not outside.exists()


def test_prepare_decide_assemble_and_run_refuse_a_non_private_path(inputs, private_runs_root):
    outside = _outside(private_runs_root)
    prepare_argv = [
        "prepare", "--golden", str(inputs["golden"]), "--chunks", str(inputs["chunks"]),
        "--config", str(FIXTURE_DIR / "config.json"), "--out", str(outside),
    ]  # fmt: skip
    assert cli.main(prepare_argv) == 6
    decide_argv = ["decide", "--run", str(outside), "--golden", str(inputs["golden"]), "--decisions", str(inputs["golden"])]
    assert cli.main(decide_argv) == 6
    assert cli.main(["assemble", "--run", str(outside), "--golden", str(inputs["golden"])]) == 6
    assert cli.main(["run", "--fixture", str(outside)]) == 6
    run_dir = _fixture_run(private_runs_root, "assemble-out")
    assemble_argv = ["assemble", "--run", str(run_dir), "--golden", str(run_dir / "source.jsonl"), "--out", str(outside / "r.jsonl")]
    assert cli.main([*assemble_argv, "--config", str(FIXTURE_DIR / "config.json")]) == 6
    assert not outside.exists()


def _no_client(**kwargs):
    raise AssertionError("a client was built although nothing was pending")


@pytest.mark.parametrize("command", ["judge", "translate"])
def test_judge_and_translate_with_nothing_pending_build_no_client_and_write_nothing(command, private_runs_root, monkeypatch, capsys):
    for name in (*credentials.REFUSED_VARIABLES, credentials.BASE_URL_VARIABLE):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv(credentials.KEY_VARIABLE, "sk-ant-test-only-value")
    monkeypatch.setattr(cli, "ANTHROPIC_CLIENT_FACTORY", _no_client)
    run_dir = _fixture_run(private_runs_root, f"idle-{command}")
    before = _snapshot(run_dir)
    capsys.readouterr()
    argv = [command, "--run", str(run_dir), "--config", str(FIXTURE_DIR / "config.json")]
    if command == "judge":
        argv += ["--judge", "J-A", "--budget-usd", "0", "--limit", "20", "--order-seed", "7", "--fixes"]
    else:
        argv += ["--budget-usd", "0", "--no-wait"]
    assert cli.main(argv) == 0
    assert _snapshot(run_dir) == before


def _fixture_texts() -> list[str]:
    texts: list[str] = []
    for line in (FIXTURE_DIR / "golden.template.jsonl").read_text(encoding="utf-8").splitlines():
        row = json.loads(line.replace(LANGUAGE_TOKEN, LANGUAGE))
        texts.append(row["question"])
        if row["expected_answer"]:
            texts.append(row["expected_answer"])
        texts.extend(span["quote"] for span in row["gold_evidence"])
    for line in (FIXTURE_DIR / "chunks.jsonl").read_text(encoding="utf-8").splitlines():
        texts.append(json.loads(line)["text"])
    return texts


def test_no_command_prints_a_question_an_answer_a_quote_or_a_passage(private_runs_root, capfd, caplog, monkeypatch):
    for name in (*credentials.REFUSED_VARIABLES, credentials.BASE_URL_VARIABLE):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv(credentials.KEY_VARIABLE, "sk-ant-test-only-value")
    monkeypatch.setattr(cli, "ANTHROPIC_CLIENT_FACTORY", _no_client)
    config = str(FIXTURE_DIR / "config.json")
    run_dir = private_runs_root / "review" / "output-grep"
    other = private_runs_root / "review" / "output-grep-prepare"
    outputs: list[str] = []

    def run(argv: list[str], expected: int) -> None:
        assert cli.main(argv) == expected, argv
        captured = capfd.readouterr()
        outputs.extend([captured.out, captured.err])

    run(["run", "--fixture", str(run_dir)], 0)
    source = str(run_dir / "source.jsonl")
    lists = [f"{label}={FIXTURE_DIR / rel}" for label, rel in (("pool-a", "lists/pool-a.jsonl"), ("pool-b", "lists/pool-b.jsonl"))]
    run(
        [
            "prepare", "--golden", source, "--chunks", str(FIXTURE_DIR / "chunks.jsonl"), "--lists", *lists,
            "--lexical", str(FIXTURE_DIR / "lists" / "lexical.jsonl"), "--config", config, "--out", str(other),
            "--near-dup-against", source,
        ],
        0,
    )  # fmt: skip
    run(["consensus", "--run", str(run_dir), "--config", config], 0)
    run(["queue", "--run", str(run_dir), "--config", config], 0)
    decisions = run_dir / "decisions" / "fixture.json"
    run(["decide", "--run", str(run_dir), "--config", config, "--golden", source, "--decisions", str(decisions)], 0)
    run(["assemble", "--run", str(run_dir), "--config", config, "--golden", source], 0)
    run(["report", "--run", str(run_dir)], 0)
    run(["estimate", "--run", str(run_dir), "--config", config], 0)
    run(["estimate", "--run", str(other), "--config", config], 0)
    run(["judge", "--run", str(run_dir), "--config", config, "--judge", "J-A"], 0)
    run(["translate", "--run", str(run_dir), "--config", config], 0)
    run(["collect", "--run", str(run_dir), "--config", config, "--judge", "J-A"], 0)
    run(["prepare", "--golden", str(run_dir / "packets.jsonl"), "--chunks", str(FIXTURE_DIR / "chunks.jsonl"), "--out", str(other)], 2)
    outputs.append(caplog.text)

    text = "\n".join(outputs)
    assert "[Golden Review]" in text
    for fragment in _fixture_texts():
        assert fragment not in text


# --- WR-08: only dev items are reviewed; the option narrows an unset configuration and never contradicts it ---------


def _prepare_argv(inputs, run_dir: Path, config: Path, *extra: str) -> list[str]:
    return [
        "prepare",
        "--golden", str(inputs["golden"]),
        "--chunks", str(inputs["chunks"]),
        "--lists", *(f"{label}={path}" for label, path in inputs["lists"]),
        "--lexical", str(inputs["lexical"]),
        "--config", str(config),
        "--out", str(run_dir),
        *extra,
    ]  # fmt: skip


def _split_config(tmp_path: Path, only_split) -> Path:
    data = json.loads((FIXTURE_DIR / "config.json").read_text(encoding="utf-8"))
    data["consensus"]["only_split"] = only_split
    path = tmp_path / f"split-{only_split}.json"
    path.write_text(json.dumps(data), encoding="utf-8")
    return path


def test_prepare_refuses_only_split_test_and_writes_nothing(inputs, tmp_path, private_runs_root):
    run_dir = private_runs_root / "review" / "split-test"
    assert cli.main(_prepare_argv(inputs, run_dir, FIXTURE_DIR / "config.json", "--only-split", "test")) == 2
    assert not (run_dir / "packets.jsonl").exists()
    assert cli.main(_prepare_argv(inputs, run_dir, _split_config(tmp_path, None), "--only-split", "test")) == 2
    assert not (run_dir / "packets.jsonl").exists()


def test_a_configuration_naming_another_split_than_dev_is_refused(inputs, tmp_path, private_runs_root):
    run_dir = private_runs_root / "review" / "split-config-test"
    assert cli.main(_prepare_argv(inputs, run_dir, _split_config(tmp_path, "test"))) == 2
    assert not (run_dir / "packets.jsonl").exists()


def test_only_split_dev_narrows_an_unset_configuration(inputs, tmp_path, private_runs_root):
    run_dir = private_runs_root / "review" / "split-narrow"
    assert cli.main(_prepare_argv(inputs, run_dir, _split_config(tmp_path, None), "--only-split", "dev")) == 0
    report = PrepareReport.model_validate_json((run_dir / "prepare.json").read_bytes())
    assert report.only_split == "dev" and report.other_split == 1


def test_an_option_that_contradicts_the_configured_split_is_refused(monkeypatch):
    from types import SimpleNamespace

    configured = SimpleNamespace(consensus=SimpleNamespace(only_split="dev"))
    with pytest.raises(cli.InputError):
        cli._only_split(configured, "other")
    assert cli._only_split(configured, "dev") is configured
