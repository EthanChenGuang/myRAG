from __future__ import annotations

import json
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path

import pytest
from rag_sidecar.contracts.latency import LatencyBudgets
from test_report_runner import QUOTE, _trace

from rag_eval.report import compute_latency, load_latency_budgets
from rag_eval.runtime_latency import (
    MIN_ROWS,
    RowRejected,
    RuntimeGroup,
    UsageError,
    build_report,
    classify,
    fallback_reason,
    load_rows,
    main,
    parse_row,
)

FIXTURE = Path(__file__).parent / "fixtures" / "runtime-latency-rows.jsonl"
BUDGETS = Path(__file__).resolve().parents[1] / "config" / "latency-budgets.json"
MARKER = "zz-planted-marker-7f3a"


def _row(**extra: object) -> dict[str, object]:
    return {
        "created_at": "2026-11-01T00:00:00Z",
        "channel": "chat",
        "stage_latency": {"search": 10.0},
        **extra,
    }


def _budgets() -> LatencyBudgets:
    return load_latency_budgets(BUDGETS)


# --- Task 1: row model and classifier ---------------------------------------------------------------------------------


def test_fixture_groups_have_expected_counts() -> None:
    rows = load_rows(FIXTURE)
    counts = Counter((row.profile, classify(row)) for row in rows)
    assert counts == {
        ("chat", RuntimeGroup.TS_ONLY): 32,
        ("chat", RuntimeGroup.PYTHON_SERVED): 32,
        ("chat", RuntimeGroup.PYTHON_FALLBACK): 32,
        ("chat", RuntimeGroup.PYTHON_UNSUPPORTED): 3,
        ("embed", RuntimeGroup.TS_ONLY): 8,
        ("embed", RuntimeGroup.PYTHON_SERVED): 8,
        ("embed", RuntimeGroup.PYTHON_FALLBACK): 8,
        ("embed", RuntimeGroup.PYTHON_UNSUPPORTED): 3,
    }


def test_fallback_reasons_come_from_the_derived_key() -> None:
    rows = load_rows(FIXTURE)
    reasons = Counter(
        fallback_reason(row)
        for row in rows
        if classify(row) is RuntimeGroup.PYTHON_FALLBACK
    )
    assert reasons == {
        "timeout": 10,
        "http_500": 10,
        "unreachable": 10,
        "invalid_reply": 10,
    }


def test_derived_keys_decide_the_group() -> None:
    # Plan 08-28 discriminator: the writer's derived keys beside python_runtime (no migration, D-06).
    served = parse_row(_row(stage_latency={"search": 1.0, "python_runtime": 5.0}), 1)
    fallback = parse_row(
        _row(
            stage_latency={
                "search": 1.0,
                "python_runtime": 5.0,
                "python_runtime_fallback_http_503": 5.0,
            }
        ),
        1,
    )
    bare = parse_row(
        _row(
            stage_latency={
                "search": 1.0,
                "python_runtime": 5.0,
                "python_runtime_fallback": 5.0,
            }
        ),
        1,
    )
    unsupported = parse_row(
        _row(
            stage_latency={
                "search": 1.0,
                "python_runtime": 0.0,
                "python_runtime_unsupported": 0.0,
            }
        ),
        1,
    )
    assert classify(served) is RuntimeGroup.PYTHON_SERVED
    assert classify(fallback) is RuntimeGroup.PYTHON_FALLBACK
    assert fallback_reason(fallback) == "http_503"
    assert classify(bare) is RuntimeGroup.PYTHON_FALLBACK
    assert fallback_reason(bare) == "unspecified"
    assert classify(unsupported) is RuntimeGroup.PYTHON_UNSUPPORTED
    assert fallback_reason(served) is None


def test_scheme_none_never_guesses_rows_written_before_the_derived_keys() -> None:
    row = parse_row(_row(stage_latency={"search": 10.0, "python_runtime": 5.0}), 1)
    assert classify(row, "none") is RuntimeGroup.PYTHON_UNRESOLVED
    assert fallback_reason(row, "none") is None
    assert classify(parse_row(_row(), 1), "none") is RuntimeGroup.TS_ONLY


def test_no_python_key_is_ts_only() -> None:
    assert classify(parse_row(_row(), 1)) is RuntimeGroup.TS_ONLY


def test_an_explicit_marker_block_wins() -> None:
    served = parse_row(_row(python_runtime={"status": "ok"}), 1)
    fallback = parse_row(
        _row(python_runtime={"status": "skipped", "detail": "http_503"}), 1
    )
    unsupported = parse_row(
        _row(
            python_runtime={
                "status": "disabled",
                "detail": "runtime_unsupported:exact_id_lookup",
            }
        ),
        1,
    )
    assert classify(served) is RuntimeGroup.PYTHON_SERVED
    assert classify(fallback, "none") is RuntimeGroup.PYTHON_FALLBACK
    assert fallback_reason(fallback) == "http_503"
    assert classify(unsupported) is RuntimeGroup.PYTHON_UNSUPPORTED


@pytest.mark.parametrize(
    "field", ["masked_query", "query_masked", "query", "answer", "content"]
)
def test_text_fields_are_refused_without_echoing_the_value(field: str) -> None:
    with pytest.raises(RowRejected) as caught:
        parse_row(_row(**{field: MARKER}), 3)
    assert field in str(caught.value)
    assert MARKER not in str(caught.value)


@pytest.mark.parametrize(
    "field", ["tenant_key", "user_id", "trace_id", "candidates", "organization_id"]
)
def test_any_other_field_is_refused(field: str) -> None:
    with pytest.raises(RowRejected) as caught:
        parse_row(_row(**{field: MARKER}), 4)
    assert MARKER not in str(caught.value)


def test_marker_detail_must_be_a_code() -> None:
    with pytest.raises(RowRejected) as caught:
        parse_row(
            _row(python_runtime={"status": "skipped", "detail": f"Free text {MARKER}"}),
            5,
        )
    assert MARKER not in str(caught.value)


def test_stage_names_must_be_stage_keys() -> None:
    with pytest.raises(RowRejected):
        parse_row(_row(stage_latency={"Some Text": 1.0}), 6)


def test_a_file_with_a_text_row_is_refused(tmp_path: Path) -> None:
    path = tmp_path / "rows.jsonl"
    path.write_text(
        json.dumps(_row()) + "\n" + json.dumps(_row(masked_query=MARKER)) + "\n",
        encoding="utf-8",
    )
    with pytest.raises(RowRejected) as caught:
        load_rows(path)
    assert "line 2" in str(caught.value)
    assert MARKER not in str(caught.value)


def test_fixture_rows_carry_no_text_field() -> None:
    for text in FIXTURE.read_text(encoding="utf-8").splitlines():
        assert set(json.loads(text)) <= {"created_at", "channel", "stage_latency"}


# --- Task 2: percentiles, budgets, fallback rate ----------------------------------------------------------------------


def _group(report, profile: str, runtime: RuntimeGroup):  # type: ignore[no-untyped-def]
    return next(
        group
        for group in report.groups
        if group.profile == profile and group.runtime is runtime
    )


def test_percentiles_equal_compute_latency_on_the_same_numbers() -> None:
    rows = [
        row
        for row in load_rows(FIXTURE)
        if row.profile == "chat" and classify(row) is RuntimeGroup.PYTHON_FALLBACK
    ]
    report = build_report(load_rows(FIXTURE), _budgets(), profiles=("chat",))
    group = _group(report, "chat", RuntimeGroup.PYTHON_FALLBACK)
    traces = [
        _trace(f"item-{index}", [("doc.en.md", QUOTE)]).model_copy(
            update={
                "stage_latency_ms": {
                    stage: float(value)
                    for stage, value in row.stage_latency.items()
                    if value is not None and not stage.startswith("python_runtime_")
                }
            }
        )
        for index, row in enumerate(rows)
    ]
    expected = compute_latency(traces)
    assert expected is not None
    for stage in group.stages:
        assert (stage.p50_ms, stage.p95_ms) == (
            expected[stage.stage].p50_ms,
            expected[stage.stage].p95_ms,
        )
    total = group.retrieval_total
    assert total is not None
    assert (total.p50_ms, total.p95_ms, total.n) == (
        expected["retrieval_total"].p50_ms,
        expected["retrieval_total"].p95_ms,
        expected["retrieval_total"].n,
    )


def test_marker_keys_are_never_stages_and_python_runtime_has_its_own_row() -> None:
    report = build_report(load_rows(FIXTURE), _budgets(), profiles=("chat",))
    fallback = _group(report, "chat", RuntimeGroup.PYTHON_FALLBACK)
    names = [stage.stage for stage in fallback.stages]
    assert "python_runtime" in names
    assert not any(name.startswith("python_runtime_") for name in names)
    runtime_row = next(
        stage for stage in fallback.stages if stage.stage == "python_runtime"
    )
    assert runtime_row.mark == "no_budget"


def test_stage_p95_is_marked_against_its_budget() -> None:
    report = build_report(load_rows(FIXTURE), _budgets(), profiles=("chat",))
    served = _group(report, "chat", RuntimeGroup.PYTHON_SERVED)
    search = next(stage for stage in served.stages if stage.stage == "search")
    assert search.budget_p95_ms == 400
    assert search.mark == "within"
    tight = _budgets().model_copy(deep=True)
    tight.profiles["chat"].stages["search"] = 1
    over = next(
        stage
        for stage in _group(
            build_report(load_rows(FIXTURE), tight, profiles=("chat",)),
            "chat",
            RuntimeGroup.PYTHON_SERVED,
        ).stages
        if stage.stage == "search"
    )
    assert over.mark == "over"
    assert served.retrieval_total is not None
    assert served.retrieval_total.budget_p95_ms == 2000


def test_missing_or_negative_latency_is_counted_and_skipped_never_zero() -> None:
    report = build_report(load_rows(FIXTURE), _budgets(), profiles=("chat",))
    stages = {
        stage.stage: stage
        for group in report.groups
        if group.status == "ok"
        for stage in group.stages
    }
    assert (
        sum(
            stage.skipped
            for group in report.groups
            if group.status == "ok"
            for stage in group.stages
            if stage.stage == "rerank"
        )
        > 0
    )
    assert stages["rerank"].p50_ms > 0
    assert (
        sum(
            stage.skipped
            for group in report.groups
            if group.status == "ok"
            for stage in group.stages
            if stage.stage == "assemble"
        )
        > 0
    )


def test_fallback_rate_and_reason_counts() -> None:
    report = build_report(load_rows(FIXTURE), _budgets())
    chat = next(item for item in report.fallback if item.profile == "chat")
    assert (
        chat.python_attempted,
        chat.python_served,
        chat.python_fallback,
        chat.python_unsupported,
    ) == (64, 32, 32, 3)
    assert chat.fallback_rate == 0.5
    assert chat.reasons == {
        "http_500": 8,
        "invalid_reply": 8,
        "timeout": 8,
        "unreachable": 8,
    }


def test_no_python_attempt_gives_not_applicable() -> None:
    rows = [parse_row(_row(), index) for index in range(3)]
    report = build_report(rows, _budgets(), profiles=("chat",))
    assert report.fallback[0].fallback_rate == "not_applicable"


def test_groups_under_the_minimum_report_insufficient_data() -> None:
    report = build_report(load_rows(FIXTURE), _budgets())
    embed = [group for group in report.groups if group.profile == "embed"]
    assert embed and all(
        group.status == "insufficient_data" and not group.stages for group in embed
    )
    chat_ts = _group(report, "chat", RuntimeGroup.TS_ONLY)
    assert chat_ts.rows >= MIN_ROWS and chat_ts.status == "ok"


def test_window_filters_rows() -> None:
    rows = load_rows(FIXTURE)
    since = datetime(2026, 11, 10, tzinfo=UTC)
    report = build_report(rows, _budgets(), since=since)
    assert report.rows_in_window == sum(1 for row in rows if row.created_at >= since)
    assert report.rows_in_window < report.rows_read


def test_empty_input_is_a_usage_error() -> None:
    with pytest.raises(UsageError):
        build_report([], _budgets())


def test_cli_writes_both_files_and_prints_counts_only(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    out = tmp_path / "out"
    assert (
        main(
            [
                "--rows",
                str(FIXTURE),
                "--budgets",
                str(BUDGETS),
                "--profile",
                "chat",
                "--out",
                str(out),
            ]
        )
        == 0
    )
    data = json.loads((out / "latency.json").read_text(encoding="utf-8"))
    assert len(data["groups"]) >= 2
    assert (
        (out / "latency.md")
        .read_text(encoding="utf-8")
        .startswith("# Runtime latency report")
    )
    printed = capsys.readouterr().out
    assert "rows 126" in printed


def test_cli_empty_file_exits_2(tmp_path: Path) -> None:
    empty = tmp_path / "rows.jsonl"
    empty.write_text("", encoding="utf-8")
    assert (
        main(
            [
                "--rows",
                str(empty),
                "--budgets",
                str(BUDGETS),
                "--out",
                str(tmp_path / "out"),
            ]
        )
        == 2
    )


def test_cli_refuses_a_text_row_and_writes_nothing_with_the_marker(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    rows = tmp_path / "rows.jsonl"
    rows.write_text(
        FIXTURE.read_text(encoding="utf-8")
        + json.dumps(_row(masked_query=MARKER))
        + "\n",
        encoding="utf-8",
    )
    out = tmp_path / "out"
    assert (
        main(["--rows", str(rows), "--budgets", str(BUDGETS), "--out", str(out)]) == 2
    )
    captured = capsys.readouterr()
    assert MARKER not in captured.out + captured.err
    assert not out.exists()


def test_report_output_holds_no_text_from_a_row(tmp_path: Path) -> None:
    # The model refuses the planted row; the report from the remaining rows contains no marker and no text field name.
    out = tmp_path / "out"
    assert (
        main(["--rows", str(FIXTURE), "--budgets", str(BUDGETS), "--out", str(out)])
        == 0
    )
    for name in ("latency.json", "latency.md"):
        text = (out / name).read_text(encoding="utf-8")
        assert MARKER not in text
        assert "masked_query" not in text and "tenant" not in text
