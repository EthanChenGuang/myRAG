from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

import pytest

from rag_eval.runtime_latency import (
    RowRejected,
    RuntimeGroup,
    classify,
    fallback_reason,
    load_rows,
    parse_row,
)

FIXTURE = Path(__file__).parent / "fixtures" / "runtime-latency-rows.jsonl"
MARKER = "zz-planted-marker-7f3a"


def _row(**extra: object) -> dict[str, object]:
    return {"created_at": "2026-11-01T00:00:00Z", "channel": "chat", "stage_latency": {"search": 10.0}, **extra}


def test_fixture_groups_have_expected_counts() -> None:
    rows = load_rows(FIXTURE)
    counts = Counter((row.profile, classify(row)) for row in rows)
    assert counts == {
        ("chat", RuntimeGroup.TS_ONLY): 32,
        ("chat", RuntimeGroup.PYTHON_SERVED): 32,
        ("chat", RuntimeGroup.PYTHON_FALLBACK): 32,
        ("chat", RuntimeGroup.PYTHON_UNSUPPORTED): 3,
        ("chat", RuntimeGroup.PYTHON_UNRESOLVED): 4,
        ("embed", RuntimeGroup.TS_ONLY): 8,
        ("embed", RuntimeGroup.PYTHON_SERVED): 8,
        ("embed", RuntimeGroup.PYTHON_FALLBACK): 8,
        ("embed", RuntimeGroup.PYTHON_UNSUPPORTED): 3,
        ("embed", RuntimeGroup.PYTHON_UNRESOLVED): 4,
    }


def test_fallback_reasons_come_from_the_marker_detail() -> None:
    rows = load_rows(FIXTURE)
    reasons = Counter(fallback_reason(row) for row in rows if classify(row) is RuntimeGroup.PYTHON_FALLBACK)
    assert reasons == {"timeout": 10, "http_500": 10, "unreachable": 10, "invalid_reply": 10}


def test_without_the_marker_block_a_python_key_is_unresolved_never_guessed() -> None:
    # A12: the log row stores stage latency only; the python_runtime key cannot tell a served hop from a fallback.
    row = parse_row(_row(stage_latency={"search": 10.0, "python_runtime": 5.0}), 1)
    assert classify(row) is RuntimeGroup.PYTHON_UNRESOLVED
    assert fallback_reason(row) is None


def test_no_python_key_is_ts_only() -> None:
    assert classify(parse_row(_row(), 1)) is RuntimeGroup.TS_ONLY


def test_marker_status_decides_the_group() -> None:
    served = parse_row(_row(python_runtime={"status": "ok"}), 1)
    fallback = parse_row(_row(python_runtime={"status": "skipped", "detail": "http_503"}), 1)
    unsupported = parse_row(
        _row(python_runtime={"status": "disabled", "detail": "runtime_unsupported:exact_id_lookup"}), 1
    )
    assert classify(served) is RuntimeGroup.PYTHON_SERVED
    assert classify(fallback) is RuntimeGroup.PYTHON_FALLBACK
    assert fallback_reason(fallback) == "http_503"
    assert classify(unsupported) is RuntimeGroup.PYTHON_UNSUPPORTED


@pytest.mark.parametrize("field", ["masked_query", "query_masked", "query", "answer", "content"])
def test_text_fields_are_refused_without_echoing_the_value(field: str) -> None:
    with pytest.raises(RowRejected) as caught:
        parse_row(_row(**{field: MARKER}), 3)
    assert field in str(caught.value)
    assert MARKER not in str(caught.value)


@pytest.mark.parametrize("field", ["tenant_key", "user_id", "trace_id", "candidates", "organization_id"])
def test_any_other_field_is_refused(field: str) -> None:
    with pytest.raises(RowRejected) as caught:
        parse_row(_row(**{field: MARKER}), 4)
    assert MARKER not in str(caught.value)


def test_marker_detail_must_be_a_code() -> None:
    with pytest.raises(RowRejected) as caught:
        parse_row(_row(python_runtime={"status": "skipped", "detail": f"Free text {MARKER}"}), 5)
    assert MARKER not in str(caught.value)


def test_stage_names_must_be_stage_keys() -> None:
    with pytest.raises(RowRejected):
        parse_row(_row(stage_latency={"Some Text": 1.0}), 6)


def test_a_file_with_a_text_row_is_refused(tmp_path: Path) -> None:
    path = tmp_path / "rows.jsonl"
    path.write_text(json.dumps(_row()) + "\n" + json.dumps(_row(masked_query=MARKER)) + "\n", encoding="utf-8")
    with pytest.raises(RowRejected) as caught:
        load_rows(path)
    assert "line 2" in str(caught.value)
    assert MARKER not in str(caught.value)


def test_fixture_rows_carry_no_text_field() -> None:
    for text in FIXTURE.read_text(encoding="utf-8").splitlines():
        raw = json.loads(text)
        assert set(raw) <= {"created_at", "channel", "stage_latency", "python_runtime"}
