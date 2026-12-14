"""Plan 06-59: the eval-only query_deadline_profile option and the translate stage timeout."""

import pytest
from pydantic import ValidationError

from rag_sidecar.contracts.eval_run import RagRunOptions, RagRunRequest


def test_absent_option_serializes_as_before() -> None:
    options = RagRunOptions()
    dumped = options.model_dump(mode="json")
    assert "query_deadline_profile" not in dumped
    request = RagRunRequest(query="q", options=RagRunOptions(stage_timeouts_ms={"condense": 600}))
    assert "translate" not in request.model_dump(mode="json")["options"]["stage_timeouts_ms"]


def test_option_with_both_numbers_is_accepted() -> None:
    options = RagRunOptions(
        query_deadline_profile="chat",
        query_params={"group_deadline_ms": 2000, "query_budget_ms": {"chat": 2400}},
        stage_timeouts_ms={"translate": 1750},
    )
    assert options.query_deadline_profile == "chat"
    assert options.stage_timeouts_ms is not None and options.stage_timeouts_ms.translate == 1750


@pytest.mark.parametrize(
    "params",
    [
        None,
        {"group_deadline_ms": 1050},
        {"query_budget_ms": {"chat": 1200}},
        {"group_deadline_ms": 1050, "query_budget_ms": {"embed": 1200}},
    ],
)
def test_option_without_both_numbers_is_refused(params: dict | None) -> None:
    with pytest.raises(ValidationError):
        RagRunOptions(query_deadline_profile="chat", query_params=params)


def test_unknown_profile_is_refused() -> None:
    with pytest.raises(ValidationError):
        RagRunOptions(
            query_deadline_profile="voice",
            query_params={"group_deadline_ms": 1050, "query_budget_ms": {"voice": 300}},
        )
