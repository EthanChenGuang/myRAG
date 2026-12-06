import json
import pytest
from rag_sidecar.contracts.eval_run import RagTrace
from rag_sidecar.contracts.golden import GoldenItem
from rag_sidecar.contracts.report import ItemResult, MetricValue

from rag_eval.metrics import aggregate, score_items

DOC = "refund-policy.en.md"


def _item(
    item_id: str,
    spans: list[tuple[str, str]] | None = None,
    *,
    language: str = "en",
    category: str | None = None,
    answerable: bool | None = None,
) -> GoldenItem:
    if answerable is None:
        answerable = spans is not None
    if category is None:
        category = "general" if answerable else "no_answer"
    return GoldenItem(
        id=item_id,
        question="question",
        language=language,
        category=category,
        answerable=answerable,
        expected_answer="answer" if answerable else None,
        gold_evidence=[{"document": doc, "section": "s", "quote": quote} for doc, quote in (spans or [])],
        review_status="approved",
        provenance="synthetic_fixture",
        split="dev",
    )


def _trace(item_id: str, kept: list[tuple[str, str]], *, refused: bool = False) -> RagTrace:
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


def _filler(count: int) -> list[tuple[str, str]]:
    return [(DOC, f"unrelated filler paragraph number {i}") for i in range(count)]


def test_two_spans_at_rank_5_and_6():
    item = _item("en-a-001", [(DOC, "alpha fact"), (DOC, "beta fact")])
    kept = _filler(4) + [(DOC, "the alpha fact holds")] + [(DOC, "and the beta fact too")]
    (result,) = score_items([_trace("en-a-001", kept)], [item])
    assert (result.span_count, result.spans_hit_at_5, result.spans_hit_at_10) == (2, 1, 2)
    assert result.first_hit_rank == 5
    metrics = aggregate([result])["overall"]
    assert metrics.recall_at_5.value == 0.5
    assert metrics.recall_at_10.value == 1.0
    assert metrics.mrr.value == 0.2


def test_rank_boundary_is_inclusive_at_k_and_exclusive_after():
    item = _item("en-a-001", [(DOC, "gold sentence")])
    at_five = _trace("en-a-001", _filler(4) + [(DOC, "a gold sentence here")])
    at_six = _trace("en-a-001", _filler(5) + [(DOC, "a gold sentence here")])
    at_ten = _trace("en-a-001", _filler(9) + [(DOC, "a gold sentence here")])
    at_eleven = _trace("en-a-001", _filler(10) + [(DOC, "a gold sentence here")])
    got = {
        name: score_items([trace], [item])[0]
        for name, trace in {"5": at_five, "6": at_six, "10": at_ten, "11": at_eleven}.items()
    }
    assert (got["5"].spans_hit_at_5, got["5"].spans_hit_at_10) == (1, 1)
    assert (got["6"].spans_hit_at_5, got["6"].spans_hit_at_10) == (0, 1)
    assert (got["10"].spans_hit_at_5, got["10"].spans_hit_at_10) == (0, 1)
    assert (got["11"].spans_hit_at_5, got["11"].spans_hit_at_10) == (0, 0)
    assert got["11"].first_hit_rank == 11


def test_fewer_than_k_kept_chunks_are_scored_over_what_exists():
    item = _item("en-a-001", [(DOC, "gold sentence")])
    (result,) = score_items([_trace("en-a-001", _filler(2) + [(DOC, "gold sentence")])], [item])
    assert result.first_hit_rank == 3
    metrics = aggregate([result])["overall"]
    assert metrics.recall_at_10.value == 1.0
    assert metrics.recall_at_5.value == 1.0


def test_span_order_does_not_change_the_result():
    spans = [(DOC, "alpha fact"), (DOC, "beta fact"), (DOC, "gamma fact")]
    kept = _filler(2) + [(DOC, "beta fact")] + _filler(3) + [(DOC, "alpha fact")]
    forward = score_items([_trace("en-a-001", kept)], [_item("en-a-001", spans)])
    backward = score_items([_trace("en-a-001", kept)], [_item("en-a-001", list(reversed(spans)))])
    assert forward == backward
    assert forward[0].spans_hit_at_5 == 1 and forward[0].spans_hit_at_10 == 2


def test_a_span_is_counted_once_even_if_several_chunks_match():
    item = _item("en-a-001", [(DOC, "gold sentence"), (DOC, "other fact")])
    kept = [(DOC, "gold sentence"), (DOC, "gold sentence again"), (DOC, "gold sentence a third time")]
    (result,) = score_items([_trace("en-a-001", kept)], [item])
    assert result.spans_hit_at_10 == 1
    assert aggregate([result])["overall"].recall_at_10.value == 0.5


def test_wrong_document_name_is_not_a_hit():
    item = _item("en-a-001", [(DOC, "gold sentence")])
    (result,) = score_items([_trace("en-a-001", [("other.md", "gold sentence")])], [item])
    assert result.first_hit_rank is None


def test_refusal_rates_are_separate_and_refused_answerable_scores_zero():
    answerable = _item("en-a-001", [(DOC, "gold sentence")])
    answerable_ok = _item("en-a-002", [(DOC, "gold sentence")])
    refuse_ok = _item("en-n-001")
    refuse_missed = _item("en-n-002")
    traces = [
        _trace("en-a-001", [(DOC, "gold sentence")], refused=True),
        _trace("en-a-002", [(DOC, "gold sentence")]),
        _trace("en-n-001", [], refused=True),
        _trace("en-n-002", _filler(2)),
    ]
    results = score_items(traces, [answerable, answerable_ok, refuse_ok, refuse_missed])
    refused_answerable = results[0]
    assert refused_answerable.refused and refused_answerable.first_hit_rank is None
    assert (refused_answerable.spans_hit_at_5, refused_answerable.spans_hit_at_10) == (0, 0)
    overall = aggregate(results)["overall"]
    assert overall.false_refusal_rate.value == 0.5 and overall.false_refusal_rate.n == 2
    assert overall.correct_refusal_rate.value == 0.5 and overall.correct_refusal_rate.n == 2
    assert overall.recall_at_5.value == 0.5 and overall.recall_at_5.n == 2
    assert overall.mrr.value == 0.5 and overall.mrr.n == 2


def test_unrefused_no_answer_item_counts_toward_neither_numerator():
    results = score_items([_trace("en-n-001", _filler(3))], [_item("en-n-001")])
    overall = aggregate(results)["overall"]
    assert overall.correct_refusal_rate.value == 0.0 and overall.correct_refusal_rate.n == 1
    assert overall.false_refusal_rate.value is None and overall.false_refusal_rate.n == 0
    assert overall.recall_at_5.value is None and overall.recall_at_5.n == 0


def test_slice_with_no_unanswerable_items_reports_none_not_zero():
    item = _item("en-a-001", [(DOC, "gold sentence")])
    result = score_items([_trace("en-a-001", [(DOC, "gold sentence")])], [item])
    for metrics in (aggregate(result)["overall"], aggregate(result)["by_language"]["en"]):
        assert metrics.correct_refusal_rate.value is None
        assert metrics.correct_refusal_rate.n == 0


def test_empty_results_give_none_everywhere():
    overall = aggregate([])["overall"]
    for metric in (overall.recall_at_5, overall.recall_at_10, overall.mrr, overall.correct_refusal_rate):
        assert metric.value is None and metric.n == 0


def test_chinese_italian_and_fullwidth_digit_chunks_are_hits():
    golds = [
        _item("zh-a-001", [("退款.zh.md", "七天内,无理由退货")], language="zh"),
        _item("it-a-001", [("garanzia.it.md", "perché la garanzia")], language="it"),
        _item("en-a-001", [(DOC, "12 days")]),
    ]
    traces = [
        _trace("zh-a-001", [("退款.zh.md", "退款政策：七天内，无理由退货。")]),
        _trace("it-a-001", [("garanzia.it.md", "PERCHÉ la garanzia dura due anni")]),
        _trace("en-a-001", [(DOC, "The window is １２ days.")]),
    ]
    results = score_items(traces, golds)
    assert [r.first_hit_rank for r in results] == [1, 1, 1]


def test_aggregate_keeps_full_float_precision():
    items = [_item(f"en-a-00{i}", [(DOC, "gold sentence")]) for i in range(1, 4)]
    traces = [
        _trace("en-a-001", [(DOC, "gold sentence")]),
        _trace("en-a-002", _filler(1)),
        _trace("en-a-003", _filler(1)),
    ]
    overall = aggregate(score_items(traces, items))["overall"]
    assert overall.recall_at_5.value == 1 / 3
    assert overall.mrr.value == 1 / 3
    assert overall.recall_at_5.n == 3


def test_mrr_averages_reciprocal_ranks_with_zero_for_misses():
    items = [_item(f"en-a-00{i}", [(DOC, "gold sentence")]) for i in range(1, 4)]
    traces = [
        _trace("en-a-001", [(DOC, "gold sentence")]),
        _trace("en-a-002", _filler(2) + [(DOC, "gold sentence")]),
        _trace("en-a-003", _filler(2)),
    ]
    overall = aggregate(score_items(traces, items))["overall"]
    assert overall.mrr.value == (1 + 1 / 3 + 0) / 3


def test_slices_by_language_category_and_their_cross_product():
    items = [
        _item("en-a-001", [(DOC, "gold sentence")], category="general"),
        _item("en-a-002", [(DOC, "gold sentence")], category="exact_term"),
        _item("zh-a-001", [("退款.zh.md", "七天无理由")], language="zh", category="general"),
        _item("zh-n-001", language="zh"),
    ]
    traces = [
        _trace("en-a-001", [(DOC, "gold sentence")]),
        _trace("en-a-002", _filler(1)),
        _trace("zh-a-001", [("退款.zh.md", "七天无理由")]),
        _trace("zh-n-001", [], refused=True),
    ]
    out = aggregate(score_items(traces, items))
    assert set(out["by_language"]) == {"en", "zh"}
    assert set(out["by_category"]) == {"general", "exact_term", "no_answer"}
    assert set(out["by_language_category"]) == {"en/general", "en/exact_term", "zh/general", "zh/no_answer"}
    assert out["by_language"]["en"].recall_at_5.value == 0.5
    assert out["by_language"]["zh"].correct_refusal_rate.value == 1.0
    assert out["by_language"]["en"].correct_refusal_rate.value is None
    assert out["by_language_category"]["zh/no_answer"].recall_at_5.value is None
    assert out["overall"].recall_at_5.n == 3


def test_results_follow_golden_order_and_are_item_results():
    items = [_item("en-b-002", [(DOC, "x1")]), _item("en-a-001", [(DOC, "x1")])]
    traces = [_trace("en-a-001", [(DOC, "x1")]), _trace("en-b-002", [(DOC, "x1")])]
    results = score_items(traces, items)
    assert [r.item_id for r in results] == ["en-b-002", "en-a-001"]
    assert all(isinstance(r, ItemResult) for r in results)


def test_missing_or_duplicate_trace_is_an_error_not_a_silent_skip():
    item = _item("en-a-001", [(DOC, "gold sentence")])
    with pytest.raises(ValueError, match="en-a-001"):
        score_items([], [item])
    with pytest.raises(ValueError, match="en-a-001"):
        score_items([_trace("en-a-001", []), _trace("en-a-001", [])], [item])


def test_unsupported_k_values_are_rejected():
    with pytest.raises(ValueError):
        aggregate([], k_values=(3,))


def _result(item_id: str, provenance: str, *, category: str = "general", language: str = "en", split: str = "dev",
            answerable: bool = True, refused: bool = False, rank: int | None = 1) -> ItemResult:
    hit = 1 if rank is not None and rank <= 5 else 0
    return ItemResult(
        item_id=item_id,
        language=language,
        category=category,
        split=split,
        provenance=provenance,
        answerable=answerable,
        refused=refused,
        span_count=1 if answerable else 0,
        spans_hit_at_5=hit if answerable else 0,
        spans_hit_at_10=hit if answerable else 0,
        first_hit_rank=rank if answerable else None,
    )


def _mixed_results() -> list[ItemResult]:
    return [
        _result("s1", "synthetic_fixture", rank=1),
        _result("s2", "synthetic_fixture", category="typo", rank=None),
        _result("h1", "human", category="typo", rank=2),
        _result("h2", "human", category="no_answer", answerable=False, refused=True),
        _result("t1", "synthetic_fixture", split="test", rank=1),
    ]


def test_score_items_copies_provenance_from_the_golden_item():
    item = _item("en-a-001", [(DOC, "gold sentence")]).model_copy(update={"provenance": "human"})
    [result] = score_items([_trace("en-a-001", [(DOC, "gold sentence")])], [item])
    assert result.provenance == "human"


def test_aggregate_splits_every_metric_by_provenance_and_provenance_category():
    out = aggregate(_mixed_results())
    assert set(out["by_provenance"]) == {"synthetic_fixture", "human"}
    assert set(out["by_provenance_category"]) == {
        "synthetic_fixture/general",
        "synthetic_fixture/typo",
        "human/typo",
        "human/no_answer",
    }
    assert out["by_provenance"]["synthetic_fixture"].recall_at_5.n == 2
    assert out["by_provenance"]["synthetic_fixture"].recall_at_5.value == 0.5
    assert out["by_provenance"]["human"].correct_refusal_rate.value == 1.0
    assert out["by_provenance_category"]["human/typo"].mrr.value == 0.5
    assert out["gate_population"] == "all"


def test_without_production_items_the_gated_slices_cover_the_whole_dev_split():
    results = _mixed_results()
    out = aggregate(results)
    dev = [r for r in results if r.split == "dev"]
    assert out["overall"].recall_at_5.n == len([r for r in dev if r.answerable])
    assert set(out["by_language"]) == {"en"}
    assert set(out["by_category"]) == {"general", "typo", "no_answer"}
    assert out["gate_population"] == "all"


def test_production_items_become_the_gated_population_and_others_stay_report_only():
    results = [
        *_mixed_results(),
        _result("p1", "production", category="colloquial", rank=1),
        _result("p2", "production", category="colloquial", language="zh", rank=4),
    ]
    out = aggregate(results)
    assert out["gate_population"] == "production"
    assert out["overall"].recall_at_5.n == 2
    assert out["overall"].mrr.value == (1 + 0.25) / 2
    assert set(out["by_language"]) == {"en", "zh"}
    assert out["by_language"]["en"].recall_at_5.n == 1
    assert set(out["by_category"]) == {"colloquial"}
    assert set(out["by_provenance"]) == {"synthetic_fixture", "human", "production"}
    assert out["by_provenance"]["synthetic_fixture"].recall_at_5.n == 2
    assert out["by_provenance_category"]["production/colloquial"].recall_at_5.n == 2


def test_production_items_outside_the_gated_split_do_not_switch_the_population():
    results = [*_mixed_results(), _result("p1", "production", split="test", rank=1)]
    out = aggregate(results)
    assert out["gate_population"] == "all"
    assert out["overall"].recall_at_5.n == 3
    assert "production" not in out["by_provenance"]


def test_only_approved_production_items_count_when_approved_ids_are_given():
    results = [
        _result("s1", "synthetic_fixture"),
        _result("p1", "production", rank=1),
        _result("p2", "production", rank=None),
    ]
    out = aggregate(results, approved_ids=frozenset({"s1", "p1"}))
    assert out["gate_population"] == "production"
    assert out["overall"].recall_at_5.n == 1
    none_approved = aggregate(results, approved_ids=frozenset({"s1"}))
    assert none_approved["gate_population"] == "all"
    assert none_approved["overall"].recall_at_5.n == 3


# --- table_split (D-46, EVAL-18) ---------------------------------------------------------------------------------------

from rag_sidecar.contracts.eval_run import RagTrace as _RagTrace  # noqa: E402

from rag_eval.metrics import table_split_report  # noqa: E402

TABLE_DOC = "long-table-fixture.pdf"
HEADER = "Station | Sample | First value (cm) | Second value (cm) | Note"


def _table_item(
    item_id: str,
    row: str,
    *,
    language: str = "en",
    split: str = "dev",
    value: str = "42.5",
    distractors: tuple[str, ...] = ("17.25",),
    pending: bool = False,
) -> GoldenItem:
    payload: dict[str, object] = {
        "id": item_id,
        "question": "Which first value is listed for the synthetic sample row?",
        "language": language,
        "category": "table_split",
        "answerable": True,
        "expected_answer": f"{value} cm",
        "gold_evidence": [
            {"document": TABLE_DOC, "section": "Synthetic readings", "quote": row},
            {"document": TABLE_DOC, "section": "Synthetic readings", "quote": HEADER},
        ],
        "review_status": "approved",
        "provenance": "synthetic_fixture",
        "split": split,
        "table_answer": {"value": value, "column": "First value (cm)", "distractor_values": list(distractors)},
    }
    if pending:
        payload["native_review"] = {"origin": "llm_drafted", "status": "pending"}
    return GoldenItem.model_validate(payload)


def _table_trace(item_id: str, kept: list[tuple[str, str]], *, answer: str | None = None, refused: bool = False) -> _RagTrace:
    trace = _trace(item_id, kept, refused=refused)
    return trace.model_copy(update={"answer": answer}) if answer is not None else trace


def _table_filler(count: int) -> list[tuple[str, str]]:
    return [(TABLE_DOC, f"Station Z{i} | Sample {i:02d} | 1{i}.0 | 2{i}.0 | none") for i in range(count)]


ROW_A = "Station A | Sample 07 | 42.5 | 17.25 | steady"
ROW_B = "Station B | Sample 31 | 42.5 | 17.25 | steady"


def test_table_split_row_recall_counts_rank_k_and_not_rank_k_plus_one():
    items = [_table_item(f"t-{rank:02d}", ROW_A) for rank in (5, 6, 10, 11)]
    traces = [_table_trace(item.id, _table_filler(rank - 1) + [(TABLE_DOC, ROW_A)]) for item, rank in zip(items, (5, 6, 10, 11))]
    report = table_split_report(traces, items)
    assert report is not None
    rows = {row.item_id: row for row in report.items}
    assert [rows[item.id].row_rank for item in items] == [5, 6, 10, 11]
    assert report.overall.row_recall_at_5.value == 0.25 and report.overall.row_recall_at_5.n == 4
    assert report.overall.row_recall_at_10.value == 0.75 and report.overall.row_recall_at_10.n == 4


def test_table_split_header_in_context_needs_the_header_inside_the_row_chunk():
    with_header = _table_item("t-with", ROW_A)
    without_header = _table_item("t-without", ROW_B)
    missing_row = _table_item("t-missing", "Station C | Sample 44 | 42.5 | 17.25 | steady")
    traces = [
        _table_trace("t-with", [(TABLE_DOC, f"{HEADER}\n|---|---|---|---|---|\n{ROW_A}")]),
        _table_trace("t-without", [(TABLE_DOC, HEADER), (TABLE_DOC, ROW_B)]),
        _table_trace("t-missing", [(TABLE_DOC, HEADER)]),
    ]
    report = table_split_report(traces, [with_header, without_header, missing_row])
    assert report is not None
    rows = {row.item_id: row for row in report.items}
    assert rows["t-with"].header_in_context is True
    assert rows["t-without"].header_in_context is False
    assert rows["t-missing"].row_rank is None and rows["t-missing"].header_in_context is None
    assert report.overall.header_in_context_rate.value == 0.5
    assert report.overall.header_in_context_rate.n == 2
    assert report.overall.row_recall_at_10.value == 2 / 3 and report.overall.row_recall_at_10.n == 3


def test_table_split_refused_trace_scores_no_row_hit():
    item = _table_item("t-refused", ROW_A)
    report = table_split_report([_table_trace("t-refused", [(TABLE_DOC, ROW_A)], refused=True)], [item])
    assert report is not None
    assert report.items[0].row_rank is None
    assert report.overall.row_recall_at_5.value == 0.0 and report.overall.header_in_context_rate.n == 0


def test_table_split_shuffled_item_order_changes_nothing_and_rows_sort_by_language_then_id():
    items = [
        _table_item("t-zh-02", ROW_A, language="zh", pending=True),
        _table_item("t-en-02", ROW_B),
        _table_item("t-it-01", ROW_A, language="it", pending=True),
        _table_item("t-en-01", ROW_A),
        _table_item("t-zh-01", ROW_B, language="zh", pending=True),
    ]
    rows = {"t-zh-02": ROW_A, "t-en-02": ROW_B, "t-it-01": ROW_A, "t-en-01": ROW_A, "t-zh-01": ROW_B}
    traces = [_table_trace(item_id, _table_filler(2) + [(TABLE_DOC, f"{HEADER}\n{row}")]) for item_id, row in rows.items()]
    forward = table_split_report(traces, items)
    backward = table_split_report(list(reversed(traces)), list(reversed(items)))
    assert forward is not None and forward == backward
    assert [(row.language, row.item_id) for row in forward.items] == [
        ("en", "t-en-01"),
        ("en", "t-en-02"),
        ("it", "t-it-01"),
        ("zh", "t-zh-01"),
        ("zh", "t-zh-02"),
    ]


def test_table_split_languages_without_counting_items_are_report_only_with_no_division_by_zero():
    items = [_table_item("t-en-01", ROW_A), _table_item("t-zh-01", ROW_A, language="zh", pending=True)]
    traces = [_table_trace(item.id, [(TABLE_DOC, f"{HEADER}\n{ROW_A}")]) for item in items]
    report = table_split_report(traces, items)
    assert report is not None
    assert sorted(report.by_language) == ["en", "it", "zh"]
    english, italian, chinese = report.by_language["en"], report.by_language["it"], report.by_language["zh"]
    assert (english.status, english.items, english.counting_items) == ("gated", 1, 1)
    assert (chinese.status, chinese.items, chinese.counting_items) == ("report_only", 1, 0)
    assert (italian.status, italian.items, italian.counting_items) == ("report_only", 0, 0)
    assert italian.row_recall_at_5.value is None and italian.row_recall_at_5.n == 0
    assert italian.header_in_context_rate.value is None and italian.header_in_context_rate.n == 0
    assert report.overall.counting_items == 1 and report.overall.status == "gated"


def test_table_split_test_split_items_do_not_count_in_the_gate():
    item = _table_item("t-en-test", ROW_A, split="test")
    report = table_split_report([_table_trace(item.id, [(TABLE_DOC, ROW_A)])], [item])
    assert report is not None
    assert report.by_language["en"].counting_items == 0 and report.by_language["en"].status == "report_only"
    assert report.items[0].counts_in_gate is False


def test_table_split_report_is_absent_without_table_split_items():
    item = _item("en-a-001", [(DOC, "gold sentence")])
    assert table_split_report([_trace("en-a-001", [(DOC, "gold sentence")])], [item]) is None


def test_table_split_block_is_in_the_report_and_its_markdown_rows_are_sorted():
    from test_report_runner import _manifest

    from rag_eval.report import _render_markdown, build_report

    items = [
        _table_item("t-zh-01", ROW_A, language="zh", pending=True),
        _table_item("t-en-01", ROW_A),
        _table_item("t-it-01", ROW_B, language="it", pending=True),
    ]
    traces = [_table_trace(item.id, [(TABLE_DOC, f"{HEADER}\n{ROW_A}\n{ROW_B}")]) for item in items]
    report = build_report(_manifest(), score_items(traces, items), items, traces, supported_languages=("zh", "en", "it"))
    assert report.table_split is not None
    assert report.table_split.answer_mode is False
    assert report.table_split.overall.answer_correct_rate is None
    markdown = _render_markdown(report)
    section = markdown.split("## Table split", 1)[1].split("\n## ", 1)[0]
    assert "| overall | gated |" in section
    assert "| en | gated |" in section and "| zh | report-only |" in section and "| it | report-only |" in section
    assert "1.0000 (n=3)" in section
    assert "not run" in section
    order = [section.index(f"| {item_id} |") for item_id in ("t-en-01", "t-it-01", "t-zh-01")]
    assert order == sorted(order)


def test_report_without_table_split_items_has_no_table_split_key():
    from test_report_runner import _four_items, _manifest

    from rag_eval.report import build_report

    golden, traces = _four_items()
    report = build_report(_manifest(), score_items(traces, golden), golden, traces)
    assert report.table_split is None
    assert "table_split" not in report.model_dump(mode="json")


def test_table_split_answer_correct_rate_counts_ambiguous_and_empty_as_not_correct():
    items = [_table_item(f"t-en-{index}", ROW_A) for index in range(1, 6)]
    answers = {
        "t-en-1": "The first value is 42.5 cm.",
        "t-en-2": "The first value is 42,50.",
        "t-en-3": "It is 42.5 or 17.25.",
        "t-en-4": "It is 17.25.",
        "t-en-5": "",
    }
    traces = [_table_trace(item_id, [(TABLE_DOC, ROW_A)], answer=answer) for item_id, answer in answers.items()]
    report = table_split_report(traces, items)
    assert report is not None and report.answer_mode is True
    verdicts = {row.item_id: row.answer_verdict for row in report.items}
    assert verdicts == {"t-en-1": "correct", "t-en-2": "correct", "t-en-3": "ambiguous", "t-en-4": "wrong", "t-en-5": "wrong"}
    assert report.overall.answer_correct_rate is not None
    assert report.overall.answer_correct_rate.value == 0.4 and report.overall.answer_correct_rate.n == 5


def test_table_split_answer_mode_scores_a_refused_or_unanswered_item_as_wrong():
    items = [_table_item("t-en-1", ROW_A), _table_item("t-en-2", ROW_A), _table_item("t-en-3", ROW_A)]
    traces = [
        _table_trace("t-en-1", [(TABLE_DOC, ROW_A)], answer="42.5"),
        _table_trace("t-en-2", [(TABLE_DOC, ROW_A)], answer="42.5", refused=True),
        _table_trace("t-en-3", [(TABLE_DOC, ROW_A)]),
    ]
    report = table_split_report(traces, items)
    assert report is not None and report.answer_mode is True
    assert [row.answer_verdict for row in report.items] == ["correct", "wrong", "wrong"]
    assert report.overall.answer_correct_rate == report.by_language["en"].answer_correct_rate
    assert report.by_language["it"].answer_correct_rate is not None
    assert report.by_language["it"].answer_correct_rate.value is None and report.by_language["it"].answer_correct_rate.n == 0


def test_table_split_without_answers_reports_the_answer_check_as_not_run():
    item = _table_item("t-en-1", ROW_A)
    report = table_split_report([_table_trace("t-en-1", [(TABLE_DOC, ROW_A)])], [item])
    assert report is not None and report.answer_mode is False
    assert report.overall.answer_correct_rate is None
    assert all(row.answer_verdict is None for row in report.items)


# --- table_split gate and re-baseline (D-45, D-46) ---------------------------------------------------------------------

def test_table_split_is_gated_and_the_re_recorded_ingest_baseline_leaves_every_old_slice_and_item_unchanged():
    from pathlib import Path

    from rag_sidecar.contracts.baseline import Baseline, NoiseConfig

    from rag_eval.native_review import counts_in_gated_slices
    from rag_eval.paired import is_gated_slice

    root = Path(__file__).resolve().parents[1]
    noise = NoiseConfig.model_validate_json((root / "config" / "noise.json").read_text(encoding="utf-8"))
    assert is_gated_slice("category:table_split", noise)
    assert not is_gated_slice("category:table", noise)

    previous = Baseline.model_validate_json(
        (root / "baselines" / "history" / "fixture-ingest-baseline.pre-03.2-32.json").read_text(encoding="utf-8")
    )
    # The 03.2-67 record, kept in history when plan 04.1.1-10 added the term items; test_the_04_1_1_10_baseline_adds_only_term_items_and_moves_no_old_item
    # compares it with the committed baseline.
    current = Baseline.model_validate_json(
        (root / "baselines" / "history" / "fixture-ingest-baseline.pre-04.1.1-10.json").read_text(encoding="utf-8")
    )
    assert len(current.runs) >= 3
    assert {run.run_id for run in current.runs}.isdisjoint({run.run_id for run in previous.runs}), "not re-recorded"
    assert previous.items is not None and current.items is not None
    # Plan 06-39 later added the cache pair golden items: they bring their own category slices and move only
    # the overall and language slices, so those are compared only while the golden set is the one 03.2-32 recorded.
    cache_categories = {"cache_paraphrase", "cache_near_miss"}
    # Plan 04.2-37 added the Phase 4.2 documents and items (tag phase42): the corpus hash moves, and so do the slices of the
    # categories those items join; every old item is still compared below.
    golden_items = [
        GoldenItem.model_validate_json(line)
        for line in (root / "fixtures" / "golden.jsonl").read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    golden_categories = {item.id: item.category for item in golden_items}
    phase42 = {item.id for item in golden_items if "phase42" in item.tags}
    added = set(current.items) - set(previous.items)
    golden_grew = current.golden_sha256 != previous.golden_sha256
    if golden_grew:
        assert added and {golden_categories.get(item_id) for item_id in added - phase42} <= cache_categories
    else:
        assert not added
    if added & phase42:
        assert current.corpus_sha256 != previous.corpus_sha256
    else:
        assert current.corpus_sha256 == previous.corpus_sha256
    moved = {"overall"} | {name for name in previous.slices if name.startswith("language:")}
    # Plan 03.2-67 flipped the default of RAG_TABLE_HEADER_REPEAT to always: only table_split items moved, so the slices that hold
    # them and those items are compared by test_the_03_2_67_baseline_moves_only_table_split_items_and_none_drops.
    moved |= {f"category:{golden_categories[item_id]}" for item_id in added & phase42}
    header_moved = moved | {"category:table_split"}
    table_split_ids = {item_id for item_id in previous.items if item_id.startswith("ingest-table-split-")}
    for name, stats in previous.slices.items():
        if (golden_grew and name in moved) or name in header_moved:
            continue
        assert current.slices[name] == stats, name
    unchanged = set(previous.items) - table_split_ids
    assert {item_id: current.items[item_id] for item_id in unchanged} == {item_id: previous.items[item_id] for item_id in unchanged}
    assert all(stat.spread == 0.0 for stats in current.slices.values() for stat in stats.values())

    golden = [
        GoldenItem.model_validate_json(line)
        for line in (root / "fixtures" / "ingest" / "golden-ingest.jsonl").read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    table_items = [item for item in golden if item.category == "table_split"]
    counting = [item for item in table_items if item.split == current.golden_filter.gate_split and counts_in_gated_slices(item)]
    assert counting and {item.language for item in counting} == {"en"}
    assert all(not counts_in_gated_slices(item) for item in table_items if item.language in {"zh", "it"})
    gated = current.slices["category:table_split"]
    assert gated["recall_at_5"].n == len(counting)


# --- Phase 4.2 plan 12: evidence groups, nDCG at context k, redundancy, intent coverage ---

FLOOD_DOC = "flood-copy-{index}.en.md"


def _grouped_item(item_id: str = "en-flood-001") -> GoldenItem:
    spans = [(FLOOD_DOC.format(index=index), "the shared passage statement") for index in range(30)]
    spans.append((DOC, "the single passage statement"))
    item = _item(item_id, spans, category="duplicate_flood")
    return item.model_copy(update={"evidence_groups": [list(range(30)), [30]]})


def _with_clusters(trace: RagTrace, clusters: list[str | None]) -> RagTrace:
    kept = [
        chunk.model_copy(update={"dup_cluster_id": cluster}) for chunk, cluster in zip(trace.kept, clusters, strict=True)
    ]
    return trace.model_copy(update={"kept": kept})


def test_evidence_groups_count_a_group_once_when_any_span_is_kept():
    item = _grouped_item()
    kept = [(FLOOD_DOC.format(index=7), "the shared passage statement"), (DOC, "the single passage statement")]
    (result,) = score_items([_trace(item.id, kept)], [item])
    assert result.group_count == 2
    assert (result.span_count, result.spans_hit_at_5, result.spans_hit_at_10) == (2, 2, 2)
    assert result.intent_coverage is True
    assert aggregate([result])["overall"].recall_at_10.value == 1.0


def test_evidence_groups_with_one_group_missing_halve_recall_and_lose_intent_coverage():
    item = _grouped_item()
    kept = [(FLOOD_DOC.format(index=3), "the shared passage statement")] + _filler(3)
    (result,) = score_items([_trace(item.id, kept)], [item])
    assert result.group_count == 2
    assert result.intent_coverage is False
    assert aggregate([result])["overall"].recall_at_10.value == 0.5
    assert aggregate([result])["overall"].mrr.value == 1.0


def test_item_without_evidence_groups_has_no_group_fields():
    item = _item("en-a-001", [(DOC, "alpha fact"), (DOC, "beta fact")])
    (result,) = score_items([_trace("en-a-001", [(DOC, "alpha fact")])], [item])
    assert result.group_count is None
    assert result.intent_coverage is None
    assert (result.span_count, result.spans_hit_at_5, result.first_hit_rank) == (2, 1, 1)


def test_ndcg_at_context_k_uses_the_kept_chunks():
    item = _item("en-a-001", [(DOC, "gold sentence")])
    (first,) = score_items([_trace("en-a-001", [(DOC, "gold sentence")] + _filler(3))], [item])
    assert (first.context_k, first.ndcg_at_context_k) == (4, 1.0)
    (second,) = score_items([_trace("en-a-001", _filler(1) + [(DOC, "gold sentence")])], [item])
    assert second.context_k == 2
    assert second.ndcg_at_context_k == pytest.approx(1 / __import__("math").log2(3))


def test_refused_or_empty_context_scores_ndcg_zero_and_counts_in_k_zero():
    golden = [_item("en-a-001", [(DOC, "gold sentence")]), _item("en-a-002", [(DOC, "gold sentence")])]
    traces = [_trace("en-a-001", [(DOC, "gold sentence")], refused=True), _trace("en-a-002", [])]
    results = score_items(traces, golden)
    assert [(r.context_k, r.ndcg_at_context_k) for r in results] == [(0, 0.0), (0, 0.0)]
    overall = aggregate(results)["overall"]
    assert overall.ndcg_at_context_k == MetricValue(value=0.0, n=2)
    assert overall.k_zero == MetricValue(value=2.0, n=2)


def test_unanswerable_items_carry_no_ndcg():
    (result,) = score_items([_trace("en-n-001", [], refused=True)], [_item("en-n-001")])
    assert result.ndcg_at_context_k is None
    overall = aggregate([result])["overall"]
    assert overall.ndcg_at_context_k is None and overall.k_zero is None


def test_topk_redundancy_is_the_largest_cluster_share_of_kept_chunks():
    item = _item("en-a-001", [(DOC, "gold sentence")])
    clustered = _with_clusters(_trace("en-a-001", _filler(8)), ["c1"] * 5 + ["c2", None, None])
    (result,) = score_items([clustered], [item])
    assert result.topk_redundancy == 0.625
    (plain,) = score_items([_trace("en-a-001", _filler(8))], [item])
    assert plain.topk_redundancy == 0.125
    (empty,) = score_items([_trace("en-a-001", [])], [item])
    assert empty.topk_redundancy is None


def test_slice_means_redundancy_and_rates_intent_coverage():
    flood = _grouped_item("en-flood-001")
    flood_two = _grouped_item("en-flood-002")
    covered = [(FLOOD_DOC.format(index=1), "the shared passage statement"), (DOC, "the single passage statement")]
    missed = [(FLOOD_DOC.format(index=1), "the shared passage statement")] * 4
    traces = [
        _with_clusters(_trace(flood.id, covered), ["k1", None]),
        _with_clusters(_trace(flood_two.id, missed), ["k1"] * 4),
    ]
    overall = aggregate(score_items(traces, [flood, flood_two]))["overall"]
    assert overall.topk_redundancy == MetricValue(value=0.75, n=2)
    assert overall.intent_coverage == MetricValue(value=0.5, n=2)


def test_slice_without_group_items_has_no_intent_coverage():
    item = _item("en-a-001", [(DOC, "gold sentence")])
    overall = aggregate(score_items([_trace("en-a-001", [(DOC, "gold sentence")])], [item]))["overall"]
    assert overall.intent_coverage is None
    assert overall.topk_redundancy == MetricValue(value=1.0, n=1)


def _reference_ranks(item: GoldenItem, ranked) -> list[int]:
    """The span loop of score_items before plan 04.2-12, kept verbatim as the oracle for items without groups."""
    from rag_eval.matching import chunk_matches_span

    ranks: list[int] = []
    for span in item.gold_evidence:
        for position, chunk in enumerate(ranked, start=1):
            if chunk_matches_span(getattr(chunk, "document_name", None) or "", chunk.content, span):
                ranks.append(position)
                break
    return ranks


def _reference_gated(results: list[ItemResult], traces: list[RagTrace], golden: list[GoldenItem], rank_field: str):
    by_id = {trace.item_id: trace for trace in traces}
    for result, item in zip(results, golden, strict=True):
        trace = by_id[item.id]
        ranked = trace.kept if rank_field == "kept" else trace.candidates
        ranks = [] if trace.refused else _reference_ranks(item, ranked)
        assert result.span_count == len(item.gold_evidence), item.id
        assert result.spans_hit_at_5 == sum(1 for r in ranks if r <= 5), item.id
        assert result.spans_hit_at_10 == sum(1 for r in ranks if r <= 10), item.id
        assert result.first_hit_rank == (min(ranks) if ranks else None), item.id


@pytest.mark.parametrize("rank_field", ["kept", "candidates"])
def test_items_without_groups_score_exactly_as_before(rank_field):
    import random

    rng = random.Random(4212)
    words = ["alpha", "beta", "gamma", "delta", "epsilon", "zeta"]
    golden: list[GoldenItem] = []
    traces: list[RagTrace] = []
    for index in range(60):
        item_id = f"en-r-{index:03d}"
        spans = [(DOC, f"{word} fact") for word in rng.sample(words, rng.randint(1, 3))]
        answerable = index % 7 != 0
        golden.append(_item(item_id, spans if answerable else None))
        rows = [(DOC, f"{rng.choice(words)} fact") if rng.random() < 0.3 else _filler(1)[0] for _ in range(rng.randint(0, 14))]
        trace = _trace(item_id, rows, refused=index % 11 == 0)
        if rank_field == "candidates":
            candidates = [
                {**chunk.model_dump(mode="json", include={"rank", "chunk_id", "document_id", "document_name", "content", "similarity"}), "has_image": False}
                for chunk in reversed(trace.kept)
            ]
            trace = RagTrace.model_validate({**trace.model_dump(mode="json"), "candidates": candidates})
        traces.append(trace)
    results = score_items(traces, golden, rank_field=rank_field)
    _reference_gated(results, traces, golden, rank_field)


# --- Phase 4.2 plan 12: identifier precision and near-miss leakage (D-32) ---

ID_DOC = "identifiers.en.md"


def _identifier_item(item_id: str, asked: str | None, *, answerable: bool = True) -> GoldenItem:
    item = _item(item_id, [(ID_DOC, "the asked record")], category="identifier_near_miss")
    update: dict[str, object] = {"tags": [f"asked_identifier:{asked}"] if asked is not None else []}
    if not answerable:
        # D-32 no-answer identifier items; the GoldenItem category rule does not admit them yet (hand-off 04.2-12-golden-rule).
        update.update(answerable=False, expected_answer=None, gold_evidence=[])
    return item.model_copy(update=update)


def _identifier_trace(item_id: str, chunks: list[list[str] | None], *, refused: bool = False, cited: list[int] = ()):
    trace = _trace(item_id, [(ID_DOC, f"the asked record part {index}") for index in range(len(chunks))], refused=refused)
    kept = [chunk.model_copy(update={"identifiers_norm": ids}) for chunk, ids in zip(trace.kept, chunks, strict=True)]
    citations = [
        {
            "alias": f"S{position + 1}",
            "chunkIds": [kept[position].chunk_id],
            "documentId": kept[position].document_id,
            "documentName": ID_DOC,
            "n": position + 1,
            "quote": kept[position].content,
            "quoteHash": "a" * 64,
            "strategy": "chunk-alias",
        }
        for position in cited
    ]
    return RagTrace.model_validate(
        {**trace.model_dump(mode="json"), "kept": [k.model_dump(mode="json") for k in kept], "citations": citations}
    )


def test_answerable_identifier_item_is_precise_when_only_the_asked_identifier_is_kept():
    item = _identifier_item("en-id-001", "QX-4471")
    (result,) = score_items([_identifier_trace(item.id, [["qx4471"], ["other99"]], cited=[0])], [item])
    assert (result.identifier_precise, result.near_miss_leak) == (True, False)


def test_a_near_miss_chunk_without_the_asked_identifier_leaks():
    item = _identifier_item("en-id-001", "qx 4471")
    (result,) = score_items([_identifier_trace(item.id, [["qx4471"], ["qx4472"]])], [item])
    assert (result.identifier_precise, result.near_miss_leak) == (False, True)


def test_a_chunk_holding_both_the_asked_and_a_near_miss_identifier_does_not_leak():
    item = _identifier_item("en-id-001", "QX4471")
    (result,) = score_items([_identifier_trace(item.id, [["qx4471", "qx4472"]])], [item])
    assert (result.identifier_precise, result.near_miss_leak) == (True, False)


def test_citing_a_chunk_without_the_asked_identifier_is_not_precise():
    item = _identifier_item("en-id-001", "QX4471")
    (result,) = score_items([_identifier_trace(item.id, [["qx4471"], ["lm9902"]], cited=[0, 1])], [item])
    assert (result.identifier_precise, result.near_miss_leak) == (False, False)


def test_answerable_item_without_a_kept_asked_identifier_is_not_precise():
    item = _identifier_item("en-id-001", "QX4471")
    (result,) = score_items([_identifier_trace(item.id, [["lm9902"]])], [item])
    assert result.identifier_precise is False


def test_no_answer_identifier_item_is_precise_only_when_refused_without_leak():
    item = _identifier_item("en-id-002", "QX4479", answerable=False)
    (refused,) = score_items([_identifier_trace(item.id, [], refused=True)], [item])
    assert (refused.identifier_precise, refused.near_miss_leak) == (True, False)
    (answered,) = score_items([_identifier_trace(item.id, [["lm9902"]])], [item])
    assert answered.identifier_precise is False
    (leaked,) = score_items([_identifier_trace(item.id, [["qx4471"]], refused=True)], [item])
    assert (leaked.identifier_precise, leaked.near_miss_leak) == (False, True)


def _absent_identifier_item(item_id: str, tags: list[str]) -> GoldenItem:
    """A valid no_answer item whose asked identifier does not exist (D-32, plan 04.2-37): the category rule stays as it is."""
    return GoldenItem.model_validate(
        {
            **_item(item_id, [(ID_DOC, "the asked record")]).model_dump(mode="json"),
            "category": "no_answer",
            "answerable": False,
            "expected_answer": None,
            "gold_evidence": [],
            "tags": tags,
        }
    )


def test_tagged_no_answer_item_is_scored_as_a_no_answer_identifier_item():
    item = _absent_identifier_item("en-na-001", ["asked_identifier:QX-4479"])
    (refused,) = score_items([_identifier_trace(item.id, [], refused=True)], [item])
    assert (refused.identifier_precise, refused.near_miss_leak) == (True, False)
    (answered,) = score_items([_identifier_trace(item.id, [["lm9902"]])], [item])
    assert (answered.identifier_precise, answered.near_miss_leak) == (False, False)
    (leaked,) = score_items([_identifier_trace(item.id, [["qx4471"]], refused=True)], [item])
    assert (leaked.identifier_precise, leaked.near_miss_leak) == (False, True)


def test_no_answer_item_without_the_asked_tag_gets_no_identifier_values():
    item = _absent_identifier_item("en-na-002", ["identifier_absent"])
    (result,) = score_items([_identifier_trace(item.id, [["qx4471"]], refused=True)], [item])
    assert (result.identifier_precise, result.near_miss_leak) == (None, None)


def test_identifier_item_without_the_asked_tag_is_a_scoring_error():
    item = _identifier_item("en-id-009", None)
    with pytest.raises(ValueError, match="en-id-009"):
        score_items([_identifier_trace(item.id, [["qx4471"]])], [item])


def test_traces_without_identifiers_norm_give_no_identifier_values():
    item = _identifier_item("en-id-001", "QX4471")
    (result,) = score_items([_identifier_trace(item.id, [["qx4471"], None])], [item])
    assert (result.identifier_precise, result.near_miss_leak) == (None, None)


def test_identifier_slices_count_identifier_items_only():
    golden = [
        _identifier_item("en-id-001", "QX4471"),
        _identifier_item("en-id-002", "QX4471"),
        _item("en-a-001", [(DOC, "gold sentence")]),
    ]
    traces = [
        _identifier_trace("en-id-001", [["qx4471"]]),
        _identifier_trace("en-id-002", [["qx4471"], ["qx4417"]]),
        _trace("en-a-001", [(DOC, "gold sentence")]),
    ]
    results = score_items(traces, golden)
    assert results[2].identifier_precise is None and results[2].near_miss_leak is None
    overall = aggregate(results)["overall"]
    assert overall.identifier_precision == MetricValue(value=0.5, n=2)
    assert overall.near_miss_leakage == MetricValue(value=0.5, n=2)


def test_the_03_2_67_baseline_moves_only_table_split_items_and_none_drops():
    """D-19 (plan 03.2-67): the ingest baseline re-recorded with RAG_TABLE_HEADER_REPEAT=always as the default."""
    from pathlib import Path

    from rag_sidecar.contracts.baseline import Baseline

    root = Path(__file__).resolve().parents[1]
    previous = Baseline.model_validate_json(
        (root / "baselines" / "history" / "fixture-ingest-baseline.pre-03.2-67.json").read_text(encoding="utf-8")
    )
    # The 03.2-67 record, kept in history when plan 04.1.1-10 added the term items; test_the_04_1_1_10_baseline_adds_only_term_items_and_moves_no_old_item
    # compares it with the committed baseline.
    current = Baseline.model_validate_json(
        (root / "baselines" / "history" / "fixture-ingest-baseline.pre-04.1.1-10.json").read_text(encoding="utf-8")
    )
    decision = json.loads((root / "decisions" / "03.2-table-header-default.json").read_text(encoding="utf-8"))
    assert decision["decision"] == "always"
    assert {run.run_id for run in current.runs}.isdisjoint({run.run_id for run in previous.runs}), "not re-recorded"
    assert current.corpus_sha256 == previous.corpus_sha256 and current.golden_sha256 == previous.golden_sha256
    assert previous.items is not None and current.items is not None
    assert set(current.items) == set(previous.items)
    moved = sorted(item_id for item_id in previous.items if current.items[item_id] != previous.items[item_id])
    assert moved and all(item_id.startswith("ingest-table-split-") for item_id in moved), moved
    lower_is_better = {"false_refusal_rate"}
    for item_id in moved:
        for metric, before in previous.items[item_id].items():
            after = current.items[item_id][metric]
            for old, new in zip(before, after):
                if old is None or new is None:
                    assert old == new, (item_id, metric)
                elif metric in lower_is_better:
                    assert new <= old, (item_id, metric)
                else:
                    assert new >= old, (item_id, metric)
    assert all(stat.spread == 0.0 for stats in current.slices.values() for stat in stats.values())


# The prechunked corpus hash before plan 04.1.1-10 added the three synthetic-terms files.
PRE_TERMS_CORPUS_SHA256 = "2d1e198f73a6aba71d94eac166fc21f92853113267cfe00be6659e6c6010ca04"
TERM_CORPUS_FILES = {"en/synthetic-terms.en.md", "it/synthetic-terms.it.md", "zh/synthetic-terms.zh.md"}
PHASE42_CORPUS_FILES_04_2_37 = {
    f"{language}/{name}.{language}.md"
    for language in ("en", "it", "zh")
    for name in ("coded-list-a", "coded-list-b", "dup-passage.template", "dup-solo", "grid-reference", "versioned-note.v1", "versioned-note.v2")
} | {"it/morphology-note.it.md"}
P52_CORPUS_FILES_05_2_28 = {
    f"{language}/{name}.{language}.md"
    for language in ("en", "it", "zh")
    for name in ("p52-answers", "p52-rules-v1", "p52-rules-v2", "sec-links", "sec-link-topics")
}
# Plan 05.3-15 added these later; they are removed too before the pre-terms hash is compared.
PHASE53_CORPUS_FILES = {
    f"{language}/{name}.{language}.md" for language in ("en", "it", "zh") for name in ("access-rules", "instrument-catalog")
}
# Plan 05.2.1-12: calc-rules and long-reference per language, added after every record these history tests compare.
PHASE521_CORPUS_FILES = frozenset(
    f"{language}/{name}.{language}.md" for language in ("en", "it", "zh") for name in ("calc-rules", "long-reference")
)


def test_the_04_1_1_10_baseline_adds_only_term_items_and_moves_no_old_item(tmp_path):
    """Plan 04.1.1-10: the ingest baseline re-recorded with the term fixtures; every earlier item and slice is unchanged."""
    import shutil
    from pathlib import Path

    from rag_sidecar.contracts.baseline import Baseline

    from rag_eval.corpus import corpus_sha256

    root = Path(__file__).resolve().parents[1]
    previous = Baseline.model_validate_json(
        (root / "baselines" / "history" / "fixture-ingest-baseline.pre-04.1.1-10.json").read_text(encoding="utf-8")
    )
    # The 04.1.1-10 record, kept in history when plan 04.2-37 added the Phase 4.2 items;
    # test_the_04_2_37_baselines_add_only_phase42_items_and_move_no_old_item compares it with train 30's baselines.
    current = Baseline.model_validate_json(
        (root / "baselines" / "history" / "fixture-ingest-baseline.pre-04.2-37.json").read_text(encoding="utf-8")
    )
    assert len(current.runs) >= 3
    assert {run.run_id for run in current.runs}.isdisjoint({run.run_id for run in previous.runs}), "not re-recorded"

    corpus = root / "fixtures" / "corpus"
    for relpath in TERM_CORPUS_FILES:
        assert (corpus / relpath).is_file(), relpath
    without_terms = tmp_path / "corpus"
    shutil.copytree(corpus, without_terms)
    # Without the term files, the Phase 4.2 files (04.2-37), the 05.2-28 Phase 5.2 documents (train 30) and the 05.3-15
    # documents (train 31) and the 05.2.1-12 documents the corpus is the one 04.1.1-10 started from.
    later = PHASE42_CORPUS_FILES | P52_CORPUS_FILES_05_2_28 | PHASE53_CORPUS_FILES | PHASE521_CORPUS_FILES
    for relpath in TERM_CORPUS_FILES | later:
        (without_terms / relpath).unlink()
    assert corpus_sha256(without_terms) == PRE_TERMS_CORPUS_SHA256
    assert current.corpus_sha256 != previous.corpus_sha256 and current.golden_sha256 != previous.golden_sha256

    assert previous.items is not None and current.items is not None
    assert {item_id: current.items[item_id] for item_id in previous.items} == previous.items
    golden = {
        item.id: item
        for item in (
            GoldenItem.model_validate_json(line)
            for line in (root / "fixtures" / "golden.jsonl").read_text(encoding="utf-8").splitlines()
            if line.strip()
        )
    }
    added = set(current.items) - set(previous.items)
    assert added and all("-term-" in item_id for item_id in added), sorted(added)
    added_categories = {golden[item_id].category for item_id in added}
    assert added_categories == {"colloquial", "no_answer"}
    moved = {"overall"} | {name for name in previous.slices if name.startswith("language:")}
    moved |= {f"category:{category}" for category in added_categories}
    assert set(current.slices) == set(previous.slices)
    for name, stats in previous.slices.items():
        if name in moved:
            continue
        assert current.slices[name] == stats, name
    assert all(stat.spread == 0.0 for stats in current.slices.values() for stat in stats.values())


# The prechunked corpus hash before plan 04.2-37 added its 22 Phase 4.2 files (04.1.1-10's corpus).
PRE_PHASE42_CORPUS_SHA256 = "4d9bd0210cebe95433e3065f19414c92f328f1c9f4530cf437647438b230309b"
PHASE42_CORPUS_FILES = {
    f"{language}/{name}.{language}.md"
    for language in ("en", "zh", "it")
    for name in (
        "coded-list-a",
        "coded-list-b",
        "dup-passage.template",
        "dup-solo",
        "grid-reference",
        "versioned-note.v1",
        "versioned-note.v2",
    )
} | {"it/morphology-note.it.md"}


@pytest.mark.parametrize("name", ["fixture-baseline", "fixture-ingest-baseline"])
def test_the_04_2_37_baselines_add_only_phase42_items_and_move_no_old_item(tmp_path, name):
    """Plan 04.2-37: both baselines re-recorded with the Phase 4.2 fixtures on top of 04.1.1-10; every earlier item and
    every slice outside the overall, language and phase42 category slices is unchanged."""
    import shutil
    from pathlib import Path

    from rag_sidecar.contracts.baseline import Baseline

    from rag_eval.corpus import corpus_sha256

    root = Path(__file__).resolve().parents[1]
    previous = Baseline.model_validate_json((root / "baselines" / "history" / f"{name}.pre-04.2-37.json").read_text(encoding="utf-8"))
    # The train-30 record, kept in history when train 31 re-recorded both baselines with 05.3-15's answers-on smoke harness.
    current = Baseline.model_validate_json(
        (root / "baselines" / "history" / f"{name}.pre-05.3-15.json").read_text(encoding="utf-8")
    )
    assert len(current.runs) >= 3
    assert {run.run_id for run in current.runs}.isdisjoint({run.run_id for run in previous.runs}), "not re-recorded"

    corpus = root / "fixtures" / "corpus"
    assert len(PHASE42_CORPUS_FILES) == 22
    for relpath in PHASE42_CORPUS_FILES:
        assert (corpus / relpath).is_file(), relpath
    without_phase42 = tmp_path / "corpus"
    shutil.copytree(corpus, without_phase42)
    for relpath in PHASE42_CORPUS_FILES:
        (without_phase42 / relpath).unlink()
    # Train 30 re-recorded both baselines with the concurrent 05.2-28 Phase 5.2 documents too, which add no golden item.
    for relpath in P52_CORPUS_FILES_05_2_28:
        (without_phase42 / relpath).unlink()
    # The 05.3-15 documents joined the corpus after the train-30 record.
    for relpath in PHASE53_CORPUS_FILES:
        (without_phase42 / relpath).unlink()
    for relpath in PHASE521_CORPUS_FILES:
        (without_phase42 / relpath).unlink()
    assert corpus_sha256(without_phase42) == PRE_PHASE42_CORPUS_SHA256
    assert current.corpus_sha256 != previous.corpus_sha256 and current.golden_sha256 != previous.golden_sha256

    assert previous.items is not None and current.items is not None
    assert {item_id: current.items[item_id] for item_id in previous.items} == previous.items
    golden = {
        item.id: item
        for item in (
            GoldenItem.model_validate_json(line)
            for line in (root / "fixtures" / "golden.jsonl").read_text(encoding="utf-8").splitlines()
            if line.strip()
        )
    }
    phase42 = {item_id for item_id, item in golden.items() if "phase42" in item.tags}
    assert len(phase42) == 36
    added = set(current.items) - set(previous.items)
    assert added == phase42, sorted(added ^ phase42)
    added_categories = {golden[item_id].category for item_id in added}
    moved = {"overall"} | {name for name in previous.slices if name.startswith("language:")}
    moved |= {f"category:{category}" for category in added_categories}
    # The Phase 6 gate fix (train 30) scores the small_talk items marked conversational outside the refusal rates.
    moved |= {f"category:{item.category}" for item in golden.values() if item.expected_behavior == "conversational"}
    assert set(previous.slices) <= set(current.slices)
    assert set(current.slices) - set(previous.slices) <= moved
    for slice_name, stats in previous.slices.items():
        if slice_name in moved:
            continue
        assert current.slices[slice_name] == stats, slice_name
    assert all(stat.spread == 0.0 for stats in current.slices.values() for stat in stats.values())

@pytest.mark.parametrize("name", ["fixture-baseline", "fixture-ingest-baseline"])
def test_the_train_31_baselines_add_only_phase53_items_and_move_only_refusal_rates(name):
    """Train 31: both baselines re-recorded on top of train 30 with the 05.3-15 items and its answers-on smoke harness.
    The added items are exactly the phase53_fixture items; an earlier item keeps its retrieval metrics, and only its
    refusal rates may move (answers-on scoring reads refusals from the answer, 05.3-15). Train 33 re-recorded them once more
    with the 48 Phase 5.2 items of plan 05.2-29; train 36 adds the 03.3-20 templated items to the ingest baseline. That
    record (train 37 for the ingest baseline) is kept as history/*.pre-05.2.1-12.json; test_fixture_calc_overflow.py compares
    it with the current baselines."""
    from pathlib import Path

    from rag_sidecar.contracts.baseline import Baseline

    root = Path(__file__).resolve().parents[1]
    previous = Baseline.model_validate_json((root / "baselines" / "history" / f"{name}.pre-05.3-15.json").read_text(encoding="utf-8"))
    current = Baseline.model_validate_json(
        (root / "baselines" / "history" / f"{name}.pre-05.2.1-12.json").read_text(encoding="utf-8")
    )
    assert len(current.runs) >= 3
    assert previous.items is not None and current.items is not None
    golden = {
        item.id: item
        for item in (
            GoldenItem.model_validate_json(line)
            for line in (root / "fixtures" / "golden.jsonl").read_text(encoding="utf-8").splitlines()
            if line.strip()
        )
    }
    phase53 = {item_id for item_id, item in golden.items() if "phase53_fixture" in item.tags}
    phase52 = {
        item_id
        for item_id, item in golden.items()
        if item.category in ("partial_answer", "stale_version", "off_topic_context") or "link_injection" in item.tags
    }
    assert len(phase53) == 25 and len(phase52) == 48
    # Train 36: 03.3-20 re-recorded the ingest baseline with its templated collection (ids ingest-tpl-*), the only other addition there.
    templated = (
        {
            json.loads(line)["id"]
            for line in (root / "fixtures" / "ingest" / "golden-ingest.jsonl").read_text(encoding="utf-8").splitlines()
            if line.strip() and json.loads(line)["id"].startswith("ingest-tpl-")
        }
        - {"ingest-tpl-no-answer-en-06", "ingest-tpl-no-answer-it-06"}  # train 38, after this record
        - {"ingest-tpl-no-answer-en-08", "ingest-tpl-no-answer-it-07"}  # train 39, after this record
        if name == "fixture-ingest-baseline"
        else set()
    )
    assert set(current.items) - set(previous.items) == phase53 | phase52 | templated
    assert set(previous.items) <= set(current.items)
    for item_id, metrics in previous.items.items():
        for metric, values in metrics.items():
            if current.items[item_id][metric] == values:
                continue
            assert metric in ("correct_refusal_rate", "false_refusal_rate"), (item_id, metric)


def _answer_trace(item_id: str, *, refused: bool = False, answer: str | None = None) -> RagTrace:
    trace = _trace(item_id, [], refused=refused)
    return trace.model_copy(update={"answer": answer})


def _no_answer_results(refused: int, total: int, *, language: str = "en") -> list[ItemResult]:
    golden = [_item(f"{language}-na-{i:03d}", language=language) for i in range(total)]
    traces = [_trace(item.id, [], refused=i < refused) for i, item in enumerate(golden)]
    return score_items(traces, golden)


def test_false_answer_rate_is_the_share_of_answered_unanswerable_items_with_its_n():
    out = aggregate(_no_answer_results(17, 20))
    overall = out["overall"]
    assert overall.correct_refusal_rate == MetricValue(value=0.85, n=20)
    assert overall.false_answer_rate is not None
    assert overall.false_answer_rate.n == 20
    assert overall.false_answer_rate.value == pytest.approx(0.15)
    assert overall.false_answer_rate.value == pytest.approx(1 - overall.correct_refusal_rate.value)


def test_false_answer_rate_is_none_on_a_slice_without_unanswerable_items():
    item = _item("en-a-001", [(DOC, "alpha fact")])
    results = score_items([_trace("en-a-001", [(DOC, "the alpha fact holds")])], [item])
    overall = aggregate(results)["overall"]
    assert overall.false_answer_rate == MetricValue(value=None, n=0)


def test_answer_equal_to_the_language_refusal_text_is_scored_refused():
    from rag_eval.refusal_text import load_refusal_texts

    text = load_refusal_texts()["en"][0]
    item = _item("en-na-001")
    for answer in (text, f"  {text.upper()}  \n"):
        (result,) = score_items([_answer_trace(item.id, refused=False, answer=answer)], [item])
        assert result.refused is True


def test_refusal_text_inside_a_longer_answer_is_not_a_refusal():
    from rag_eval.refusal_text import load_refusal_texts

    text = load_refusal_texts()["en"][0]
    item = _item("en-na-001")
    answer = f"The limit is twelve units. {text}"
    (result,) = score_items([_answer_trace(item.id, refused=False, answer=answer)], [item])
    assert result.refused is False


def test_trace_without_an_answer_is_scored_from_trace_refused_alone():
    item = _item("en-na-001")
    (kept,) = score_items([_answer_trace(item.id, refused=True, answer=None)], [item])
    (answered,) = score_items([_answer_trace(item.id, refused=False, answer=None)], [item])
    assert (kept.refused, answered.refused) == (True, False)


def test_retrieval_only_fixture_shape_keeps_the_five_noise_metrics():
    from rag_eval.golden_io import load_golden
    from rag_eval.paths import REPO_ROOT

    golden = [item for item in load_golden(REPO_ROOT / "eval" / "fixtures" / "golden.jsonl") if item.split == "dev"]
    traces = [_trace(item.id, [], refused=index % 3 == 0) for index, item in enumerate(golden)]
    results = score_items(traces, golden)
    assert [r.refused for r in results] == [t.refused for t in traces]
    expected = [
        ItemResult.model_validate({**r.model_dump(), "refused": t.refused}) for r, t in zip(results, traces, strict=True)
    ]
    noise = ("recall_at_5", "recall_at_10", "mrr", "correct_refusal_rate", "false_refusal_rate")
    got, want = aggregate(results)["overall"], aggregate(expected)["overall"]
    assert {m: getattr(got, m) for m in noise} == {m: getattr(want, m) for m in noise}


def _answerable_row(item_id: str, provenance: str = "synthetic_fixture") -> ItemResult:
    return ItemResult(
        item_id=item_id,
        language="en",
        category="general",
        split="dev",
        provenance=provenance,
        answerable=True,
        refused=False,
        span_count=1,
        spans_hit_at_5=1,
        spans_hit_at_10=1,
        first_hit_rank=1,
    )


def test_paraphrased_items_leave_the_gate_population_and_are_counted_coverage_only():
    rows = [_answerable_row("en-a-001"), _answerable_row("en-a-002", "paraphrased")]
    out = aggregate(rows)
    assert out["overall"].recall_at_5.n == 1
    assert out["by_language"]["en"].recall_at_5.n == 1
    assert out["population_exclusions"]["coverage_only"] == 1


def test_non_active_items_leave_the_gate_population_and_stale_share_is_stale_over_active_plus_stale():
    rows = [_answerable_row(f"en-a-{i:03d}") for i in range(10)]
    statuses = {"en-a-000": "stale", "en-a-001": "retired", "en-a-002": "active"}
    out = aggregate(rows, statuses=statuses)
    assert out["overall"].recall_at_5.n == 8
    exclusions = out["population_exclusions"]
    assert exclusions["stale_count"] == 1
    assert exclusions["retired_count"] == 1
    assert exclusions["stale_share"] == pytest.approx(1 / 9)


def test_without_statuses_nothing_is_excluded_for_lifecycle():
    rows = [_answerable_row(f"en-a-{i:03d}") for i in range(3)]
    exclusions = aggregate(rows)["population_exclusions"]
    assert exclusions == {"coverage_only": 0, "stale_count": 0, "retired_count": 0, "stale_share": 0.0}


def test_topk_redundancy_reads_the_app_trace_value_when_present():
    """04.2-32: the app computes the measure per (cluster id, value signature); the scorer uses that one value."""
    item = _item("en-a-001", [(DOC, "gold sentence")])
    clustered = _with_clusters(_trace("en-a-001", _filler(8)), ["c1", "c1"] + [None] * 6)
    (cluster_only,) = score_items([clustered], [item])
    assert cluster_only.topk_redundancy == 0.25
    (from_app,) = score_items([clustered.model_copy(update={"topk_redundancy": 0.125})], [item])
    assert from_app.topk_redundancy == 0.125


# Plan 05.2.1-23: calculation and overflow metrics (D-77, D-78, D-88) on the committed fixture items.

from rag_eval.golden_io import load_golden  # noqa: E402
from rag_eval.metrics import calc_metrics, overflow_metrics  # noqa: E402
from rag_eval.paths import REPO_ROOT  # noqa: E402

P521_GOLDEN = {item.id: item for item in load_golden(REPO_ROOT / "eval/fixtures/golden.jsonl")}
CALC_IDS = sorted(item.id for item in P521_GOLDEN.values() if item.category == "multi_step_calc")
OVERFLOW_IDS = sorted(item.id for item in P521_GOLDEN.values() if item.category == "context_overflow")
CAP_GROUP = ["en-multi-step-calc-001", "en-multi-step-calc-002", "en-multi-step-calc-003"]


def _calc(traces, golden):
    report = calc_metrics(traces, golden)
    assert report is not None, "no calc report"
    return report


def _overflow(traces, golden):
    report = overflow_metrics(traces, golden)
    assert report is not None, "no overflow report"
    return report


def _evidence(item_id: str) -> list[tuple[str, str]]:
    return [(span.document, span.quote) for span in P521_GOLDEN[item_id].gold_evidence]


def _with(trace: RagTrace, **fields) -> RagTrace:
    return RagTrace.model_validate({**trace.model_dump(mode="json"), **fields})


def _calc_trace(
    item_id: str,
    stated: str | None,
    *,
    check: str | None = None,
    recomputed: str | None = None,
    reason: str | None = None,
    notice: bool | None = None,
    steps: bool = True,
    origin: str | None = "tool",
    kept: list[tuple[str, str]] | None = None,
    refused: bool = False,
) -> RagTrace:
    base = _trace(item_id, [] if refused else (kept if kept is not None else _evidence(item_id)), refused=refused)
    if refused:
        return base
    fields: dict = {
        "answer": f"counted total: {stated}" if stated is not None else "counted total",
        "calc_observed": {"stated": stated, "steps_listed": steps, "tool_used": origin == "tool", "origin": origin},
    }
    if check is not None:
        record: dict = {"status": check, "stated": stated, "origin": origin, "unit": "pell"}
        if check == "not_verified":
            record = {"status": check, "stated": stated, "reason": reason or "operand_not_located"}
            fields["review_reasons"] = ["calc_unverified"]
        else:
            record.update({"recomputed": recomputed or stated, "trace_hash": "a" * 64})
            fields["review_reasons"] = ["calc_mismatch"] if check == "corrected" else []
        fields["calc"] = [record]
        if notice if notice is not None else check == "corrected":
            fields["notices"] = [{"kind": "calc_corrected", "text": f"rechecked: {recomputed}", "language": "en"}]
    return _with(base, **fields)


def _expected(item_id: str) -> str:
    calc = P521_GOLDEN[item_id].calc
    assert calc is not None
    return calc.expected_value


def _follow_traces() -> list[RagTrace]:
    return [_calc_trace(item_id, _expected(item_id), check="verified") for item_id in CALC_IDS]


def _value(metric, slice_name: str = "overall"):
    cell = metric.overall if slice_name == "overall" else metric.by_language[slice_name.split(":", 1)[1]]
    return cell.value, cell.n


def test_calc_metrics_are_one_when_every_item_states_the_expected_value():
    report = _calc(_follow_traces(), list(P521_GOLDEN.values()))
    assert report is not None
    for rates in (report.all_items, report.evidence_in_context):
        assert rates.items == len(CALC_IDS)
        for name in ("numeric_correctness", "numeric_correctness_effective", "paraphrase_consistency", "steps_listed_rate", "calc_used_rate"):
            assert _value(getattr(rates, name))[0] == 1.0, name
        assert _value(rates.calc_not_verified_rate)[0] == 0.0
        assert _value(rates.calc_review_rate)[0] == 0.0
    assert set(report.all_items.numeric_correctness.by_language) == {"en", "it", "zh"}
    assert report.all_items.numeric_correctness.by_category == {"multi_step_calc": report.all_items.numeric_correctness.overall}
    assert _value(report.all_items.paraphrase_consistency) == (1.0, 15)


def test_calc_a_corrected_wrong_number_is_effectively_correct_but_not_correct():
    expected = _expected(CAP_GROUP[0])
    traces = [_calc_trace(CAP_GROUP[0], "40", check="corrected", recomputed=expected)]
    rates = _calc(traces, list(P521_GOLDEN.values())).all_items
    assert _value(rates.numeric_correctness) == (0.0, 1)
    assert _value(rates.numeric_correctness_effective) == (1.0, 1)
    assert _value(rates.calc_review_rate) == (1.0, 1)
    without_notice = [_calc_trace(CAP_GROUP[0], "40", check="corrected", recomputed=expected, notice=False)]
    assert _value(_calc(without_notice, list(P521_GOLDEN.values())).all_items.numeric_correctness_effective) == (0.0, 1)


def test_calc_stated_value_is_compared_within_the_tolerance_as_exact_decimals():
    item = P521_GOLDEN[CAP_GROUP[0]]
    loose = item.model_copy(update={"calc": item.calc.model_copy(update={"tolerance": "0.5"})})
    golden = [loose]
    assert _value(_calc([_calc_trace(item.id, "105.5")], golden).all_items.numeric_correctness)[0] == 1.0
    assert _value(_calc([_calc_trace(item.id, "105.51")], golden).all_items.numeric_correctness)[0] == 0.0
    assert _value(_calc([_calc_trace(item.id, "104.5")], golden).all_items.numeric_correctness)[0] == 1.0


def test_calc_paraphrase_group_with_one_differing_number_is_inconsistent():
    expected = _expected(CAP_GROUP[0])
    traces = [_calc_trace(CAP_GROUP[0], expected), _calc_trace(CAP_GROUP[1], expected), _calc_trace(CAP_GROUP[2], str(int(expected) + 1))]
    rates = _calc(traces, list(P521_GOLDEN.values())).all_items
    assert _value(rates.paraphrase_consistency) == (0.0, 1)
    corrected = traces[:2] + [_calc_trace(CAP_GROUP[2], str(int(expected) + 1), check="corrected", recomputed=expected)]
    assert _value(_calc(corrected, list(P521_GOLDEN.values())).all_items.paraphrase_consistency) == (1.0, 1)


def test_calc_refused_or_evidence_less_items_score_zero_in_all_items_and_leave_the_evidence_population():
    expected = _expected(CAP_GROUP[0])
    traces = [
        _calc_trace(CAP_GROUP[0], expected),
        _calc_trace(CAP_GROUP[1], None, refused=True),
        _calc_trace(CAP_GROUP[2], "40", origin=None, steps=False, kept=[(DOC, "unrelated filler paragraph")]),
    ]
    report = _calc(traces, list(P521_GOLDEN.values()))
    assert _value(report.evidence_in_context_rate) == (pytest.approx(1 / 3), 3)
    assert report.all_items.items == 3 and report.evidence_in_context.items == 1
    assert _value(report.all_items.numeric_correctness) == (pytest.approx(1 / 3), 3)
    assert _value(report.all_items.steps_listed_rate) == (pytest.approx(1 / 3), 3)
    assert _value(report.all_items.calc_used_rate) == (pytest.approx(1 / 3), 3)
    assert _value(report.all_items.paraphrase_consistency) == (0.0, 1)
    assert _value(report.evidence_in_context.numeric_correctness) == (1.0, 1)
    assert report.evidence_in_context.paraphrase_consistency.overall.n == 0


def test_calc_not_verified_and_review_rates_read_the_check_records():
    traces = [
        _calc_trace(CAP_GROUP[0], _expected(CAP_GROUP[0]), check="not_verified", reason="operand_not_located"),
        _calc_trace(CAP_GROUP[1], _expected(CAP_GROUP[1]), check="verified"),
    ]
    rates = _calc(traces, list(P521_GOLDEN.values())).all_items
    assert _value(rates.calc_not_verified_rate) == (0.5, 2)
    assert _value(rates.calc_review_rate) == (0.5, 2)


def test_calc_metrics_ignore_other_categories_and_runs_without_answers():
    golden = list(P521_GOLDEN.values())
    assert calc_metrics([_trace("en-partial-answer-001", [])], golden) is None
    assert calc_metrics([_trace(CAP_GROUP[0], _evidence(CAP_GROUP[0]))], golden) is None
    report = _calc([_calc_trace(CAP_GROUP[0], _expected(CAP_GROUP[0])), _trace("en-partial-answer-001", [])], golden)
    assert report.all_items.items == 1


def _budget(*, dropped_documents: int = 0, dropped_history_turns: int = 0, status: str = "ok") -> dict:
    return {
        "parts": {"system": 700, "rules": 0, "tools": 0, "history": 0, "question": 30, "documents": 1500, "reserve": 512},
        "estimated_raw_total": 2000,
        "window": 4096,
        "window_source": "model",
        "context_length_unknown": False,
        "estimator": {"encoding": "cl100k_base", "family": "fixture", "factor": 1.3, "factor_source": "measured"},
        "dropped_documents": dropped_documents,
        "dropped_history_turns": dropped_history_turns,
        "near_limit": False,
        "overflow_mode": "truncate",
        "status": status,
        "standalone_kept": False,
    }


def _must_keep(item_id: str) -> list[tuple[str, str]]:
    spec = P521_GOLDEN[item_id].overflow
    assert spec is not None
    return [(span.document, span.quote) for span in spec.must_keep]


def _overflow_trace(item_id: str, *, kept: list[tuple[str, str]] | None = None, budget: dict | None = None, error: str | None = None, pipeline: str = "v2", refused: bool = False) -> RagTrace:
    base = _trace(item_id, [] if refused else (kept if kept is not None else _must_keep(item_id)), refused=refused)
    payload = base.model_dump(mode="json")
    payload["effective_config"]["rag_env"] = {"RAG_PIPELINE": pipeline, "RAG_PROMPT_BUDGET": "true"}
    if budget is not None:
        payload["prompt_budget"] = budget
    if error is not None:
        payload["answer_error"] = error
    return RagTrace.model_validate(payload)


def _history_turns(item_id: str) -> int:
    return sum(1 for turn in P521_GOLDEN[item_id].conversation if turn.role == "user")


def _clean_overflow() -> list[RagTrace]:
    traces = []
    for item_id in OVERFLOW_IDS:
        turns = _history_turns(item_id)
        traces.append(_overflow_trace(item_id, budget=_budget(dropped_documents=3, dropped_history_turns=turns)))
    return traces


def test_overflow_metrics_on_a_clean_run():
    report = _overflow(_clean_overflow(), list(P521_GOLDEN.values()))
    assert report is not None
    assert report.pipeline == "v2" and report.items == len(OVERFLOW_IDS)
    assert _value(report.overflow_error_rate) == (0.0, 12)
    for name in ("history_before_documents_rate", "must_keep_rate", "budget_trace_rate"):
        assert _value(getattr(report, name)) == (1.0, 12), name
    assert set(report.must_keep_rate.by_language) == {"en", "it", "zh"}


def test_overflow_a_long_history_item_that_dropped_a_document_while_keeping_a_turn_fails_history_before_documents():
    item_id = "en-context-overflow-003"
    assert P521_GOLDEN[item_id].overflow.kind == "long_history"
    turns = _history_turns(item_id)
    kept_turn = [_overflow_trace(item_id, budget=_budget(dropped_documents=2, dropped_history_turns=turns - 1))]
    assert _value(_overflow(kept_turn, list(P521_GOLDEN.values())).history_before_documents_rate) == (0.0, 1)
    all_dropped = [_overflow_trace(item_id, budget=_budget(dropped_documents=2, dropped_history_turns=turns))]
    assert _value(_overflow(all_dropped, list(P521_GOLDEN.values())).history_before_documents_rate) == (1.0, 1)
    no_document_dropped = [_overflow_trace(item_id, budget=_budget(dropped_documents=0, dropped_history_turns=1))]
    assert _value(_overflow(no_document_dropped, list(P521_GOLDEN.values())).history_before_documents_rate) == (1.0, 1)


def test_overflow_a_ranked_evidence_item_missing_one_must_keep_quote_fails_must_keep():
    item_id = "en-context-overflow-002"
    base = P521_GOLDEN[item_id]
    second = P521_GOLDEN["en-context-overflow-001"].overflow.must_keep[0]
    two_spans = base.model_copy(
        update={
            "gold_evidence": [*base.gold_evidence, second],
            "overflow": base.overflow.model_copy(update={"must_keep": [*base.overflow.must_keep, second]}),
        }
    )
    golden = [two_spans if item.id == item_id else item for item in P521_GOLDEN.values()]
    assert two_spans.overflow.kind == "ranked_evidence" and len(two_spans.overflow.must_keep) == 2
    spans = [(span.document, span.quote) for span in two_spans.overflow.must_keep]
    kept_both = [_overflow_trace(item_id, kept=spans, budget=_budget(dropped_documents=7))]
    assert _value(_overflow(kept_both, golden).must_keep_rate) == (1.0, 1)
    missing = [_overflow_trace(item_id, kept=spans[:1], budget=_budget(dropped_documents=7))]
    assert _value(_overflow(missing, golden).must_keep_rate) == (0.0, 1)
    refused = [_overflow_trace(item_id, budget=_budget(), refused=True)]
    assert _value(_overflow(refused, golden).must_keep_rate) == (0.0, 1)


def test_overflow_errors_and_missing_budget_traces_are_counted():
    golden = list(P521_GOLDEN.values())
    first, second = OVERFLOW_IDS[:2]
    traces = [
        _overflow_trace(first, budget=_budget(status="exceeded"), error="prompt_budget_exceeded"),
        _overflow_trace(second, budget=None),
    ]
    report = _overflow(traces, golden)
    assert _value(report.overflow_error_rate) == (0.5, 2)
    assert _value(report.budget_trace_rate) == (0.5, 2)
    assert _value(report.history_before_documents_rate) == (0.5, 2)
    order = [_overflow_trace(first, budget=_budget(), error="question_not_last")]
    assert _value(_overflow(order, golden).overflow_error_rate) == (1.0, 1)


def test_overflow_metrics_need_a_budget_run_and_ignore_other_categories():
    golden = list(P521_GOLDEN.values())
    assert overflow_metrics([_overflow_trace(OVERFLOW_IDS[0], budget=None)], golden) is None
    traces = _clean_overflow() + [_with(_trace("en-partial-answer-001", []), prompt_budget=_budget())]
    assert _overflow(traces, golden).items == len(OVERFLOW_IDS)
    legacy = [_overflow_trace(OVERFLOW_IDS[0], budget=_budget(), pipeline="legacy")]
    assert _overflow(legacy, golden).pipeline == "legacy"


def test_calc_and_overflow_blocks_are_in_the_report_and_its_markdown():
    from test_report_runner import _manifest

    from rag_sidecar.contracts.eval_run import RunConfigRecord
    from rag_eval.report import _render_markdown, build_report

    golden = [P521_GOLDEN[item_id] for item_id in CALC_IDS + OVERFLOW_IDS]
    traces = _follow_traces() + _clean_overflow()
    manifest = _manifest().model_copy(update={"run_config": RunConfigRecord(name="calc-tool-follow")})
    report = build_report(manifest, score_items(traces, golden), golden, traces, supported_languages=("zh", "en", "it"))
    assert report.calc is not None and report.overflow is not None
    assert report.run_config_name == "calc-tool-follow"
    markdown = _render_markdown(report)
    calc_section = markdown.split("## Calculation (Phase 5.2.1)", 1)[1].split("\n## ", 1)[0]
    assert "| numeric_correctness_effective | all_items | language:en |" in calc_section
    assert "| paraphrase_consistency | evidence_in_context | overall |" in calc_section
    overflow_section = markdown.split("## Prompt budget overflow (Phase 5.2.1)", 1)[1].split("\n## ", 1)[0]
    assert "| must_keep_rate | v2 | language:zh |" in overflow_section


def test_reports_without_calc_or_overflow_traces_carry_neither_key():
    from test_report_runner import _manifest

    from rag_eval.report import build_report

    golden = [P521_GOLDEN["en-partial-answer-001"]]
    traces = [_trace("en-partial-answer-001", [])]
    dumped = json.loads(build_report(_manifest(), score_items(traces, golden), golden, traces).model_dump_json())
    assert "calc" not in dumped and "overflow" not in dumped and "run_config_name" not in dumped


# Quick 261206-f2r: refusal reading label_only_v1


def _f2r_config(**overrides):
    from rag_eval.refusal_reading import load_refusal_reading

    base = load_refusal_reading().model_dump()
    from rag_eval.refusal_reading import RefusalReadingConfig

    return RefusalReadingConfig.model_validate({**base, **overrides})


F2R_QUESTION = "What is the beam width of the Talvor QF-410 lamp?"
F2R_SHAPE_A = "The documents do not say the beam width of the Talvor QF-410 lamp."


def _f2r_item(item_id: str, *, answerable: bool = False, category: str | None = None, conversation=None, **extra):
    if category is None:
        category = "general" if answerable else "no_answer"
    payload = {
        "id": item_id,
        "question": F2R_QUESTION,
        "language": "en",
        "category": category,
        "answerable": answerable,
        "expected_answer": "answer" if answerable else None,
        "gold_evidence": [{"document": DOC, "section": "s", "quote": "alpha fact"}] if answerable else [],
        "review_status": "approved",
        "provenance": "synthetic_fixture",
        "split": "dev",
        **extra,
    }
    if conversation is not None:
        payload["conversation"] = conversation
    return GoldenItem.model_validate(payload)


def _f2r_trace(item_id: str, answer: str | None, *, refused: bool = False, query: str = "q") -> RagTrace:
    return _answer_trace(item_id, refused=refused, answer=answer).model_copy(update={"query": query})


def test_f2r_shape_a_on_an_unanswerable_item_is_refused_only_under_label_only_v1():
    item = _f2r_item("en-na-f2r-001")
    trace = _f2r_trace(item.id, F2R_SHAPE_A)
    (o1,) = score_items([trace], [item])
    assert (o1.refused, o1.label_only) == (False, None)
    (wide,) = score_items([trace], [item], refusal_reading="label_only_v1")
    assert (wide.refused, wide.label_only) == (True, "refused")
    assert aggregate([o1])["overall"].false_answer_rate.value == 1.0
    assert aggregate([wide])["overall"].false_answer_rate.value == 0.0


def test_f2r_answerable_item_follows_the_items_clause():
    item = _f2r_item("en-a-f2r-001", answerable=True)
    trace = _f2r_trace(item.id, F2R_SHAPE_A)
    narrow = _f2r_config(items="unanswerable")
    (kept,) = score_items([trace], [item], refusal_reading="label_only_v1", reading_config=narrow)
    assert (kept.refused, kept.label_only) == (False, "answered")
    assert aggregate([kept])["overall"].false_refusal_rate.value == 0.0
    (wide,) = score_items([trace], [item], refusal_reading="label_only_v1", reading_config=_f2r_config(items="all"))
    assert (wide.refused, wide.label_only) == (True, "refused")
    assert aggregate([wide])["overall"].false_refusal_rate.value == 1.0


def test_f2r_conversational_item_follows_the_items_clause():
    item = _f2r_item("en-st-f2r-001", category="small_talk", expected_behavior="conversational")
    trace = _f2r_trace(item.id, F2R_SHAPE_A)
    (narrow,) = score_items(
        [trace], [item], refusal_reading="label_only_v1", reading_config=_f2r_config(items="unanswerable")
    )
    assert (narrow.refused, narrow.label_only) == (False, "answered")
    (wide,) = score_items([trace], [item], refusal_reading="label_only_v1", reading_config=_f2r_config(items="all"))
    assert (wide.refused, wide.label_only) == (True, "refused")


def test_f2r_rewritten_query_words_are_never_question_words():
    item = _f2r_item(
        "en-na-f2r-002",
        category="no_answer",
        conversation=[{"role": "user", "content": "Tell me about the Varnex housing."}, {"role": "assistant", "content": "Sure."}],
    )
    rewritten = _f2r_trace(item.id, "The documents do not say the Quorbel rating.", query="What is the Quorbel rating?")
    (result,) = score_items([rewritten], [item], refusal_reading="label_only_v1")
    assert result.refused is False
    turn = _f2r_trace(item.id, "Varnex housing: The documents do not say.")
    (result,) = score_items([turn], [item], refusal_reading="label_only_v1")
    assert (result.refused, result.label_only) == (True, "refused")


def test_f2r_partial_answer_with_a_citation_is_not_a_refusal():
    item = _f2r_item("en-na-f2r-003")
    answer = "The housing is grey. [S1] how long one firing takes: The documents do not say."
    for reading in ("o1", "label_only_v1"):
        (result,) = score_items([_f2r_trace(item.id, answer)], [item], refusal_reading=reading)
        assert result.refused is False


def test_f2r_trace_refusal_and_exact_sentence_carry_no_marker():
    from rag_eval.refusal_text import load_refusal_texts

    item = _f2r_item("en-na-f2r-004")
    for trace in (_f2r_trace(item.id, F2R_SHAPE_A, refused=True), _f2r_trace(item.id, load_refusal_texts()["en"][0])):
        for reading in ("o1", "label_only_v1"):
            (result,) = score_items([trace], [item], refusal_reading=reading)
            assert (result.refused, result.label_only) == (True, None)


def test_f2r_o1_and_the_library_default_give_todays_dump():
    golden = [
        _f2r_item("en-na-f2r-010"),
        _f2r_item("en-a-f2r-010", answerable=True),
        _f2r_item("en-st-f2r-010", category="small_talk", expected_behavior="conversational"),
        _f2r_item("en-na-f2r-011"),
        _f2r_item("en-na-f2r-012"),
    ]
    traces = [
        _f2r_trace("en-na-f2r-010", F2R_SHAPE_A),
        _f2r_trace("en-a-f2r-010", F2R_SHAPE_A),
        _f2r_trace("en-st-f2r-010", F2R_SHAPE_A),
        _f2r_trace("en-na-f2r-011", F2R_SHAPE_A, refused=True),
        _f2r_trace("en-na-f2r-012", "The documents do not say."),
    ]
    default = [r.model_dump(mode="json") for r in score_items(traces, golden)]
    o1 = [r.model_dump(mode="json") for r in score_items(traces, golden, refusal_reading="o1")]
    assert default == o1
    assert all("label_only" not in row for row in default)
    wide = score_items(traces, golden, refusal_reading="label_only_v1")
    assert [r.label_only for r in wide] == ["refused", "refused", "refused", None, "refused"]


def test_f2r_adjacent_repurpose_stays_on_o1():
    from rag_eval.golden_io import load_golden
    from rag_eval.metrics import adjacent_repurpose
    from rag_eval.paths import REPO_ROOT

    off_topic = {i.id: i for i in load_golden(REPO_ROOT / "eval/fixtures/golden.jsonl")}["en-off-topic-context-001"]
    answer = "The documents do not say what speeds and bowl size the Quillon SP-7 slip pump has."
    assert adjacent_repurpose(_f2r_trace(off_topic.id, answer), off_topic, "strict") == 1.0
