"""D-33: the hybrid_search_chunks argument object, held to the shared vectors that the TS builder (the oracle) recorded."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from rag_sidecar.retrieval.args import UnsupportedArgumentError, build_hybrid_args, null_if_empty
from rag_sidecar.retrieval.models import AccessFilter, DenseScan, VariantSearch

REPO_ROOT = Path(__file__).resolve().parents[2]
VECTOR_FILE = REPO_ROOT / "tests" / "fixtures" / "python-parity" / "rpc-args.json"


def _cases() -> list[dict[str, Any]]:
    return json.loads(VECTOR_FILE.read_text(encoding="utf-8"))["cases"]


CASES = _cases()


def assert_same_json(actual: Any, expected: Any, where: str = "$") -> None:
    """Exact equality of parsed JSON values; a bool never equals a number and nothing is rounded."""
    if isinstance(expected, bool) or isinstance(actual, bool):
        assert isinstance(actual, bool) and isinstance(expected, bool) and actual is expected, where
    elif isinstance(expected, (int, float)):
        assert isinstance(actual, (int, float)) and actual == expected, f"{where}: {actual!r} != {expected!r}"
    elif isinstance(expected, list):
        assert isinstance(actual, list) and len(actual) == len(expected), where
        for index, (left, right) in enumerate(zip(actual, expected, strict=True)):
            assert_same_json(left, right, f"{where}[{index}]")
    elif isinstance(expected, dict):
        assert isinstance(actual, dict) and set(actual) == set(expected), f"{where}: {sorted(actual)} != {sorted(expected)}"
        for key, value in expected.items():
            assert_same_json(actual[key], value, f"{where}.{key}")
    else:
        assert actual == expected and type(actual) is type(expected), f"{where}: {actual!r} != {expected!r}"


def _build(case: dict[str, Any]) -> dict[str, Any]:
    source = case["input"]
    return build_hybrid_args(
        source["tenant"],
        VariantSearch.model_validate(source["variant"]),
        AccessFilter.model_validate(source["access"]),
        DenseScan.model_validate(source["scan"]),
    )


def test_the_vector_file_holds_recorded_cases() -> None:
    assert len(CASES) >= 20
    assert len({case["name"] for case in CASES}) == len(CASES)
    for case in CASES:
        assert case["expected"] is not None, f"{case['name']} has no expected value; record it with the TS runner"


@pytest.mark.parametrize("case", CASES, ids=[case["name"] for case in CASES])
def test_build_hybrid_args_equals_the_ts_builder(case: dict[str, Any]) -> None:
    result = _build(case)
    assert list(result.keys()) == case["expected"]["keys"]
    assert_same_json(json.loads(json.dumps(result)), case["expected"]["args"])


def test_null_if_empty_gives_null_for_absent_and_empty_lists() -> None:
    assert null_if_empty(None) is None
    assert null_if_empty([]) is None
    assert null_if_empty(["en"]) == ["en"]


def test_a_keys_filter_without_keys_is_refused_before_anything_is_built() -> None:
    case = next(case for case in CASES if case["name"] == "access_keys")
    source = case["input"]
    with pytest.raises(UnsupportedArgumentError) as raised:
        build_hybrid_args(
            source["tenant"],
            VariantSearch.model_validate(source["variant"]),
            AccessFilter(mode="keys", keys=[]),
            DenseScan.model_validate(source["scan"]),
        )
    assert raised.value.code == "access_keys_missing"
