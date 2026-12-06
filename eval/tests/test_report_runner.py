import json
from pathlib import Path

import pytest
from rag_sidecar.contracts.eval_run import RagTrace, RunManifest
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.report import EvalReport

from rag_eval.golden_io import golden_sha256, load_golden, write_golden
from rag_eval.metrics import score_items
from rag_eval.report import build_report, write_report
from rag_eval.runner import main

QUOTE = "refunds are accepted within thirty days"


def _item(item_id: str, language: str, *, answerable: bool, category: str | None = None) -> GoldenItem:
    return GoldenItem(
        id=item_id,
        question="question",
        language=language,
        category=category or ("general" if answerable else "no_answer"),
        answerable=answerable,
        expected_answer="answer" if answerable else None,
        gold_evidence=[{"document": f"doc.{language}.md", "section": "s", "quote": QUOTE}] if answerable else [],
        review_status="approved",
        provenance="synthetic_fixture",
        split="dev",
    )


def _trace(item_id: str | None, kept: list[tuple[str, str]], *, refused: bool = False) -> RagTrace:
    return RagTrace.model_validate(
        {
            "item_id": item_id,
            "query": "q",
            "query_context": {
                "is_temporal_query": False,
                "is_financial_query": False,
                "required_precision": "low",
                "suggested_threshold": 0.3,
                "search_strategy": "semantic_only",
            },
            "retrieval_strategy": "standard",
            "candidates": [],
            "kept": [
                {
                    "rank": index,
                    "chunk_id": f"c{index}",
                    "document_id": f"d-{doc}",
                    "document_name": doc,
                    "content": content,
                    "similarity": 0.5,
                    "kept_by": "similarity",
                }
                for index, (doc, content) in enumerate(kept, start=1)
            ],
            "used_documents": [],
            "context": "",
            "refused": refused,
            "refusal_reason": "no_relevant_context" if refused else None,
            "citations": [],
            "stage_latency_ms": {},
            "effective_config": {
                "rag_env": {},
                "rag_prompt_sha256": {},
                "deployment_mode": "single",
                "embedding_model": "fixture",
                "endpoint_version": "1",
            },
            "config_hash": "0" * 64,
        }
    )


def _manifest(golden_hash: str = "g" * 64) -> RunManifest:
    return RunManifest.model_validate(
        {
            "run_id": "run-test",
            "tier": "smoke",
            "created_at": "2026-01-01T00:00:00Z",
            "git_sha": None,
            "deployment_mode": "single",
            "embedder": {"id": "fixture-embedder", "version": "3", "source_sha256": "e" * 64},
            "corpus_sha256": "c" * 64,
            "golden_path": "eval/fixtures/golden.jsonl",
            "golden_sha256": golden_hash,
            "golden_filter": {"review_statuses": ["approved"], "gate_split": "dev"},
            "sql_sha256": {},
            "request_options": {"max_results": 10},
            "effective_config_hash": "h" * 64,
            "run_config_hash": "r" * 64,
            "item_count": 4,
            "edge_errors": 0,
        }
    )


def _four_items() -> tuple[list[GoldenItem], list[RagTrace]]:
    golden = [
        _item("zh-general-001", "zh", answerable=True),
        _item("it-general-001", "it", answerable=True),
        _item("en-no_answer-001", "en", answerable=False),
        _item("en-general-001", "en", answerable=True),
    ]
    traces = [
        _trace("zh-general-001", [("doc.zh.md", f"intro {QUOTE} outro")]),
        _trace("it-general-001", [("doc.it.md", "unrelated text")]),
        _trace("en-no_answer-001", [], refused=True),
        _trace("en-general-001", [], refused=True),
    ]
    return golden, traces


def _report(golden: list[GoldenItem] | None = None, traces: list[RagTrace] | None = None) -> EvalReport:
    if golden is None or traces is None:
        golden, traces = _four_items()
    return build_report(_manifest(), score_items(traces, golden), golden)


def test_build_report_validates_and_copies_manifest_fields():
    report = _report()
    EvalReport.model_validate(report.model_dump(mode="json"))
    assert report.k_values == [5, 10]
    assert (report.run_id, report.tier, report.deployment_mode) == ("run-test", "smoke", "single")
    assert report.run_config_hash == "r" * 64
    assert report.corpus_sha256 == "c" * 64
    assert report.embedder_id == "fixture-embedder"
    assert report.embedder_version == 3
    assert report.embedder_source_sha256 == "e" * 64
    assert report.request_options.max_results == 10
    assert len(report.items) == 4
    assert set(report.by_language) == {"zh", "it", "en"}
    assert set(report.by_language_category) == {"zh/general", "it/general", "en/no_answer", "en/general"}
    assert report.overall.recall_at_5.n == 3
    assert report.overall.recall_at_5.value == pytest.approx(1 / 3)


def test_build_report_without_embedder_leaves_embedder_fields_empty():
    golden, traces = _four_items()
    manifest = _manifest().model_copy(update={"embedder": None})
    report = build_report(manifest, score_items(traces, golden), golden)
    assert report.embedder_id is None
    assert report.embedder_version is None


def test_write_report_json_is_sorted_unrounded_and_valid(tmp_path: Path):
    json_path, md_path = write_report(_report(), tmp_path / "out")
    assert json_path.name == "report.json" and md_path.name == "report.md"
    text = json_path.read_text(encoding="utf-8")
    data = json.loads(text)
    assert list(data) == sorted(data)
    assert data["overall"]["recall_at_5"]["value"] == 1 / 3
    assert "0.3333333333333333" in text
    EvalReport.model_validate(data)


def test_write_report_markdown_has_tables_rounding_and_na(tmp_path: Path):
    _, md_path = write_report(_report(), tmp_path)
    md = md_path.read_text(encoding="utf-8")
    assert "## Overall" in md and "## By language" in md and "## By category" in md
    assert "## By language and category" in md
    assert "0.333 (n=3)" in md
    assert "1.000 (n=1)" in md
    assert "n/a (n=0)" in md
    assert "0.3333333" not in md
    assert "categories are report-only" in md.lower()
    assert "only overall, per-language, cross_lingual and per-language-pair slices gate" in md.lower()


def test_write_report_is_byte_identical_across_two_writes(tmp_path: Path):
    report = _report()
    first = write_report(report, tmp_path / "a")
    second = write_report(report, tmp_path / "b")
    assert first[0].read_bytes() == second[0].read_bytes()
    assert first[1].read_bytes() == second[1].read_bytes()


def test_notes_carry_the_chinese_empty_term_quirk_only_with_zh_items(tmp_path: Path):
    with_zh = _report()
    assert any("Filter 1" in note and "empty" in note for note in with_zh.notes)
    _, md_path = write_report(with_zh, tmp_path)
    assert "Filter 1" in md_path.read_text(encoding="utf-8")

    golden = [_item("en-general-001", "en", answerable=True)]
    traces = [_trace("en-general-001", [("doc.en.md", QUOTE)])]
    without_zh = build_report(_manifest(), score_items(traces, golden), golden)
    assert not any("Filter 1" in note for note in without_zh.notes)


def _write_inputs(
    tmp_path: Path, traces: list[RagTrace], golden: list[GoldenItem] | None = None
) -> tuple[Path, Path, Path, Path]:
    if golden is None:
        golden, _ = _four_items()
    golden_path = tmp_path / "golden.jsonl"
    write_golden(golden_path, golden)
    traces_path = tmp_path / "traces.jsonl"
    traces_path.write_text(
        "".join(json.dumps(t.model_dump(mode="json"), sort_keys=True) + "\n" for t in traces), encoding="utf-8"
    )
    manifest_path = tmp_path / "run.json"
    manifest_path.write_text(_manifest(golden_sha256(golden_path)).model_dump_json(), encoding="utf-8")
    return traces_path, golden_path, manifest_path, tmp_path / "out"


def _score_args(traces: Path, golden: Path, manifest: Path, out: Path) -> list[str]:
    return ["score", "--traces", str(traces), "--golden", str(golden), "--manifest", str(manifest), "--out", str(out)]


def test_score_cli_writes_report_and_prints_overall_line(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    _, traces = _four_items()
    traces_path, golden_path, manifest_path, out = _write_inputs(tmp_path, traces)
    assert main(_score_args(traces_path, golden_path, manifest_path, out)) == 0
    assert (out / "report.json").is_file() and (out / "report.md").is_file()
    EvalReport.model_validate_json((out / "report.json").read_text(encoding="utf-8"))
    printed = capsys.readouterr().out
    assert "overall" in printed and "recall@5" in printed
    assert len(load_golden(golden_path)) == 4


def test_score_cli_exits_2_naming_a_golden_item_without_trace(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    _, traces = _four_items()
    traces_path, golden_path, manifest_path, out = _write_inputs(tmp_path, traces[:-1])
    assert main(_score_args(traces_path, golden_path, manifest_path, out)) == 2
    assert "en-general-001" in capsys.readouterr().err
    assert not (out / "report.json").exists()


def test_score_cli_exits_2_naming_a_duplicated_trace(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    _, traces = _four_items()
    traces_path, golden_path, manifest_path, out = _write_inputs(tmp_path, [*traces, traces[0]])
    assert main(_score_args(traces_path, golden_path, manifest_path, out)) == 2
    assert "zh-general-001" in capsys.readouterr().err


def test_score_cli_exits_2_naming_a_trace_with_unknown_item(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    _, traces = _four_items()
    stray = _trace("ghost-item-001", [])
    traces_path, golden_path, manifest_path, out = _write_inputs(tmp_path, [*traces, stray])
    assert main(_score_args(traces_path, golden_path, manifest_path, out)) == 2
    assert "ghost-item-001" in capsys.readouterr().err


def test_score_cli_exits_2_for_a_trace_without_item_id(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    _, traces = _four_items()
    traces_path, golden_path, manifest_path, out = _write_inputs(tmp_path, [*traces, _trace(None, [])])
    assert main(_score_args(traces_path, golden_path, manifest_path, out)) == 2
    assert "item_id" in capsys.readouterr().err


def test_score_cli_exits_2_for_unreadable_inputs(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    missing = tmp_path / "nope.jsonl"
    assert main(_score_args(missing, missing, missing, tmp_path / "out")) == 2
    assert capsys.readouterr().err.strip()


def test_help_lists_the_score_subcommand(capsys: pytest.CaptureFixture[str]):
    with pytest.raises(SystemExit) as exc:
        main(["--help"])
    assert exc.value.code == 0
    assert "score" in capsys.readouterr().out


def test_score_cli_ignores_draft_and_rejected_items_without_traces(tmp_path: Path):
    golden, traces = _four_items()
    extra = [
        _item("en-general-002", "en", answerable=True).model_copy(update={"review_status": "draft"}),
        _item("en-general-003", "en", answerable=True).model_copy(update={"review_status": "rejected"}),
    ]
    traces_path, golden_path, manifest_path, out = _write_inputs(tmp_path, traces, [*golden, *extra])
    assert main(_score_args(traces_path, golden_path, manifest_path, out)) == 0
    report = EvalReport.model_validate_json((out / "report.json").read_text(encoding="utf-8"))
    assert sorted(item.item_id for item in report.items) == sorted(item.id for item in golden)
    assert report.golden_filter.review_statuses == ["approved"]


def test_held_out_test_split_is_reported_but_not_in_gated_slices():
    golden, traces = _four_items()
    golden[0] = golden[0].model_copy(update={"split": "test"})
    report = build_report(_manifest(), score_items(traces, golden), golden)
    assert "zh" not in report.by_language
    assert report.overall.recall_at_5.n == 2
    assert report.by_split["test"].recall_at_5.n == 1
    assert report.by_split["test"].recall_at_5.value == 1.0
    assert report.by_split["dev"].recall_at_5.n == 2
    assert {item.split for item in report.items} == {"dev", "test"}


def _with_production() -> tuple[list[GoldenItem], list[RagTrace]]:
    golden, traces = _four_items()
    golden = [
        *golden,
        _item("it-colloquial-001", "it", answerable=True, category="colloquial").model_copy(update={"provenance": "production"}),
        _item("en-typo-001", "en", answerable=True, category="typo").model_copy(update={"provenance": "production"}),
    ]
    traces = [
        *traces,
        _trace("it-colloquial-001", [("doc.it.md", f"intro {QUOTE} outro")]),
        _trace("en-typo-001", [], refused=True),
    ]
    return golden, traces


def test_report_carries_provenance_slices_and_item_provenance():
    report = _report()
    assert report.gate_population == "all"
    assert set(report.by_provenance) == {"synthetic_fixture"}
    assert set(report.by_provenance_category) == {"synthetic_fixture/general", "synthetic_fixture/no_answer"}
    assert {item.provenance for item in report.items} == {"synthetic_fixture"}
    assert report.by_provenance["synthetic_fixture"] == report.overall


def test_report_gates_on_approved_production_items_only_and_notes_it():
    golden, traces = _with_production()
    report = _report(golden, traces)
    assert report.gate_population == "production"
    assert report.overall.recall_at_5.n == 2
    assert set(report.by_language) == {"it", "en"}
    assert set(report.by_category) == {"colloquial", "typo"}
    assert set(report.by_provenance) == {"synthetic_fixture", "production"}
    assert any("production" in note and "gate" in note.lower() for note in report.notes)


def test_draft_production_items_do_not_switch_the_gate_population():
    golden, traces = _with_production()
    golden = [item.model_copy(update={"review_status": "draft"}) if item.provenance == "production" else item for item in golden]
    report = _report(golden, traces)
    assert report.gate_population == "all"
    assert "production" in report.by_provenance


def test_markdown_has_provenance_tables(tmp_path: Path):
    golden, traces = _with_production()
    _, md_path = write_report(_report(golden, traces), tmp_path)
    md = md_path.read_text(encoding="utf-8")
    assert "## By provenance" in md
    assert "## By provenance and category" in md
    assert "| production |" in md
    assert "production/colloquial" in md
    assert "Gate population: production" in md


def _docgroup_manifest(path: Path, ids: list[str]) -> None:
    path.write_text(
        json.dumps(
            {
                "schema_version": 1,
                "rule": "docgroup-sha256-first8hex-mod100-lt70-dev",
                "assignments": {item_id: "dev" for item_id in ids},
                "group_assignments": {"0" * 64: "dev"},
            }
        ),
        encoding="utf-8",
    )


def test_score_cli_refuses_a_golden_file_missing_an_id_of_its_split_manifest(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    golden, traces = _four_items()
    traces_path, golden_path, manifest_path, out = _write_inputs(tmp_path, traces)
    _docgroup_manifest(golden_path.with_name("split-manifest.json"), [item.id for item in golden] + ["prod-en-deleted01"])
    assert main(_score_args(traces_path, golden_path, manifest_path, out)) == 2
    err = capsys.readouterr().err
    assert "prod-en-deleted01" in err and "split manifest" in err
    assert not (out / "report.json").exists()


def test_score_cli_accepts_a_complete_split_manifest(tmp_path: Path):
    golden, traces = _four_items()
    traces_path, golden_path, manifest_path, out = _write_inputs(tmp_path, traces)
    _docgroup_manifest(golden_path.with_name("split-manifest.json"), [item.id for item in golden])
    assert main(_score_args(traces_path, golden_path, manifest_path, out)) == 0


def test_score_cli_checks_an_explicit_split_manifest_of_either_rule(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    _, traces = _four_items()
    traces_path, golden_path, manifest_path, out = _write_inputs(tmp_path, traces)
    explicit = tmp_path / "other-manifest.json"
    explicit.write_text(
        json.dumps({"schema_version": 1, "rule": "sha256-first8hex-mod100-lt70-dev", "assignments": {"gone-item-001": "dev"}}),
        encoding="utf-8",
    )
    assert main([*_score_args(traces_path, golden_path, manifest_path, out), "--split-manifest", str(explicit)]) == 2
    assert "gone-item-001" in capsys.readouterr().err


def test_score_cli_ignores_a_shared_item_rule_manifest_next_to_the_golden_file(tmp_path: Path):
    _, traces = _four_items()
    traces_path, golden_path, manifest_path, out = _write_inputs(tmp_path, traces)
    golden_path.with_name("split-manifest.json").write_text(
        json.dumps({"schema_version": 1, "rule": "sha256-first8hex-mod100-lt70-dev", "assignments": {"other-file-001": "dev"}}),
        encoding="utf-8",
    )
    assert main(_score_args(traces_path, golden_path, manifest_path, out)) == 0


# D-07, D-46: rag_mode and the golden-set version from the run manifest and the set manifest into report and baseline.


def _set_manifest(golden: list[GoldenItem], stale: tuple[str, ...] = ()):
    import datetime as dt

    from rag_eval.golden_set import _next_version, build_manifest

    manifest = build_manifest("fixture", golden, today=dt.date(2026, 11, 26))
    if not stale:
        return manifest
    entries = [
        entry.model_copy(update={"status": "stale", "stale_reason": "quote_not_found", "stale_since": dt.date(2026, 11, 26)})
        if entry.id in stale
        else entry
        for entry in manifest.items
    ]
    return _next_version(manifest, entries, dt.date(2026, 11, 26), stale=list(stale))


def test_report_copies_rag_mode_from_the_run_manifest():
    golden, traces = _four_items()
    assert build_report(_manifest(), score_items(traces, golden), golden).rag_mode == "strict"
    balanced = _manifest().model_copy(update={"rag_mode": "balanced"})
    assert build_report(balanced, score_items(traces, golden), golden).rag_mode == "balanced"


def test_report_without_a_set_manifest_keeps_the_lifecycle_defaults():
    report = _report()
    assert (report.golden_set_version, report.golden_manifest_sha256, report.stale_count, report.stale_share) == (
        None, None, 0, 0.0,
    )


def test_report_with_a_set_manifest_carries_version_hash_and_stale_share():
    golden, traces = _four_items()
    manifest = _set_manifest(golden, stale=("it-general-001",))
    report = build_report(_manifest(), score_items(traces, golden), golden, golden_manifest=manifest)
    assert report.golden_set_version == 2 and report.golden_manifest_sha256 == manifest.manifest_sha256
    assert report.stale_count == 1 and report.stale_share == pytest.approx(0.25)
    assert "it" not in report.by_language or report.by_language["it"].recall_at_5.n == 0


def test_markdown_prints_set_version_stale_share_and_false_answer_rate(tmp_path: Path):
    golden, traces = _four_items()
    manifest = _set_manifest(golden, stale=("it-general-001",))
    report = build_report(_manifest(), score_items(traces, golden), golden, golden_manifest=manifest)
    _, md_path = write_report(report, tmp_path)
    markdown = md_path.read_text(encoding="utf-8")
    assert f"- Golden set: version 2, manifest {manifest.manifest_sha256[:12]}" in markdown
    assert "- Stale items: 1 (share 0.250)" in markdown
    assert "- Refusals (overall): correct refusal 1.000 (n=1), false answer 0.000 (n=1)" in markdown
    assert "- RAG mode: strict" in markdown
    _, plain = write_report(_report(), tmp_path / "plain")
    assert "- Golden set: version n/a, manifest n/a" in plain.read_text(encoding="utf-8")


def test_score_cli_with_a_golden_manifest_fills_the_lifecycle_fields(tmp_path: Path):
    golden, traces = _four_items()
    traces_path, golden_path, manifest_path, out = _write_inputs(tmp_path, traces)
    set_path = tmp_path / "golden.manifest.json"
    set_path.write_text(_set_manifest(golden, stale=("zh-general-001",)).model_dump_json(), encoding="utf-8")
    assert main([*_score_args(traces_path, golden_path, manifest_path, out), "--golden-manifest", str(set_path)]) == 0
    report = EvalReport.model_validate_json((out / "report.json").read_text(encoding="utf-8"))
    assert (report.golden_set_version, report.stale_count) == (2, 1)


def test_score_cli_refuses_a_golden_file_that_differs_from_its_set_manifest(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    golden, traces = _four_items()
    traces_path, golden_path, manifest_path, out = _write_inputs(tmp_path, traces)
    changed = [item.model_copy(update={"question": "another question"}) if item.id == "zh-general-001" else item for item in golden]
    set_path = tmp_path / "golden.manifest.json"
    set_path.write_text(_set_manifest(changed).model_dump_json(), encoding="utf-8")
    assert main([*_score_args(traces_path, golden_path, manifest_path, out), "--golden-manifest", str(set_path)]) == 2
    assert "zh-general-001" in capsys.readouterr().err
    assert not (out / "report.json").exists()


def test_baseline_record_stores_the_set_version_manifest_hash_and_rag_mode():
    from rag_eval.baseline import NonDeterministicRunError, record_baseline

    golden, traces = _four_items()
    manifest = _set_manifest(golden)
    reports = [build_report(_manifest(), score_items(traces, golden), golden, golden_manifest=manifest) for _ in range(3)]
    baseline = record_baseline(reports)
    assert (baseline.golden_set_version, baseline.golden_manifest_sha256) == (1, manifest.manifest_sha256)
    assert baseline.rag_mode == "strict"
    mixed = [*reports[:2], reports[2].model_copy(update={"golden_set_version": 2})]
    with pytest.raises(NonDeterministicRunError, match="golden_set_version"):
        record_baseline(mixed)


# Quick 261206-f2r: the runner scores under the registered refusal reading


F2R_ANSWER = "The documents do not say the question."


def _f2r_inputs(tmp_path: Path):
    golden, traces = _four_items()
    traces = [
        t.model_copy(update={"refused": False, "refusal_reason": None, "answer": F2R_ANSWER})
        if t.item_id == "en-no_answer-001"
        else t
        for t in traces
    ]
    return _write_inputs(tmp_path, traces, golden)


def test_score_cli_writes_the_registered_reading_and_marks_the_item(tmp_path: Path):
    traces_path, golden_path, manifest_path, out = _f2r_inputs(tmp_path)
    assert main(_score_args(traces_path, golden_path, manifest_path, out)) == 0
    data = json.loads((out / "report.json").read_text(encoding="utf-8"))
    assert data.get("refusal_reading") == "label_only_v1"
    item = next(row for row in data["items"] if row["item_id"] == "en-no_answer-001")
    assert (item["refused"], item["label_only"]) == (True, "refused")
    notes = [note for note in data["notes"] if "label_only_v1" in note]
    assert len(notes) == 1
    assert "eval/config/refusal-reading.json" in notes[0] and "1 refused" in notes[0] and "0 answered" in notes[0]


def test_score_cli_with_reading_o1_writes_todays_report(tmp_path: Path):
    traces_path, golden_path, manifest_path, out = _f2r_inputs(tmp_path)
    assert main([*_score_args(traces_path, golden_path, manifest_path, out), "--refusal-reading", "o1"]) == 0
    data = json.loads((out / "report.json").read_text(encoding="utf-8"))
    assert "refusal_reading" not in data
    assert not any("label_only" in note for note in data["notes"])
    item = next(row for row in data["items"] if row["item_id"] == "en-no_answer-001")
    assert item["refused"] is False and "label_only" not in item


def test_score_cli_exits_2_on_an_invalid_definition_file_unless_o1(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
):
    import rag_eval.refusal_reading as reading

    broken = tmp_path / "broken.json"
    broken.write_text('{"reading": "label_only_v9"}', encoding="utf-8")
    monkeypatch.setattr(reading, "REFUSAL_READING_PATH", broken)
    traces_path, golden_path, manifest_path, out = _f2r_inputs(tmp_path)
    assert main(_score_args(traces_path, golden_path, manifest_path, out)) == 2
    err = capsys.readouterr().err.strip().splitlines()
    assert len(err) == 1 and err[0].startswith("error: refusal reading")
    assert main([*_score_args(traces_path, golden_path, manifest_path, out), "--refusal-reading", "o1"]) == 0


def test_build_report_without_the_argument_writes_no_reading():
    data = _report().model_dump(mode="json")
    assert "refusal_reading" not in data
