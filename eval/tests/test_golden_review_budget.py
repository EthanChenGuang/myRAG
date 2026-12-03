"""The review tool's own budget: no import of the fine-tune budget or concurrency modules, cumulative limit, stop."""

import ast
from dataclasses import dataclass
from pathlib import Path

import pytest
from rag_sidecar.contracts.finetune import TokenPrice

from rag_eval.finetune.llm import Usage
from rag_eval.golden_review import budget as gb
from rag_eval.golden_review.dispatch import DollarBudget

PACKAGE = Path(gb.__file__).resolve().parent
FORBIDDEN = ("rag_eval.finetune.budget", "rag_eval.finetune.concurrency")
PRICE = TokenPrice(input_usd_per_mtok=1.0, output_usd_per_mtok=2.0)


@dataclass(frozen=True)
class _Result:
    item: int
    usage: Usage


def _imported_modules(path: Path) -> list[str]:
    names: list[str] = []
    for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"), filename=str(path))):
        if isinstance(node, ast.Import):
            names.extend(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom) and node.module:
            names.append(node.module)
            names.extend(f"{node.module}.{alias.name}" for alias in node.names)
    return names


def test_no_golden_review_module_imports_the_finetune_budget_or_concurrency():
    files = sorted(PACKAGE.rglob("*.py"))
    assert files
    offenders = [
        f"{path.relative_to(PACKAGE)}: {name}"
        for path in files
        for name in _imported_modules(path)
        if any(name == forbidden or name.startswith(forbidden + ".") for forbidden in FORBIDDEN)
    ]
    assert offenders == []


def test_budget_limit_counts_prior_spend():
    budget = gb.Budget(1.0, PRICE)
    budget.prior_usd = 0.9
    assert budget.cumulative_usd == pytest.approx(0.9)
    assert budget.remaining_usd == pytest.approx(0.1)
    assert not budget.try_reserve(Usage(200_000, 0))
    assert budget.try_reserve(Usage(50_000, 0))
    assert budget.reserved_usd == pytest.approx(0.05)
    budget.settle(Usage(50_000, 0), Usage(100_000, 0))
    assert budget.reserved_usd == 0.0
    assert budget.cumulative_usd == pytest.approx(1.0)
    assert budget.exhausted
    assert not budget.overcommitted()
    budget.charge(Usage(1, 0))
    assert budget.overcommitted()


def test_budget_refuses_unknown_prices_and_bad_limits():
    with pytest.raises(gb.BudgetUnenforceable):
        gb.Budget(1.0, TokenPrice(input_usd_per_mtok=None, output_usd_per_mtok=2.0))
    with pytest.raises(ValueError):
        gb.Budget(float("nan"), PRICE)
    with pytest.raises(ValueError):
        gb.Budget(-1.0, PRICE)


def test_dollar_budget_reserves_against_the_cumulative_limit():
    budget = DollarBudget(1.0, PRICE)
    budget.prior_usd = 0.6
    assert budget.reserve_usd(0.4)
    assert not budget.reserve_usd(0.01)
    budget.release_usd(0.4)
    budget.charge_usd(0.3)
    assert budget.cumulative_usd == pytest.approx(0.9)


@pytest.mark.parametrize("max_concurrency", [1, 4])
def test_budgeted_calls_stop_when_the_next_estimate_does_not_fit(max_concurrency):
    budget = gb.Budget(0.25, PRICE)
    calls = gb.BudgetedCalls(
        list(range(5)),
        call=lambda item: _Result(item, Usage(100_000, 0)),
        estimate=lambda _item: Usage(100_000, 0),
        budget=budget,
        max_concurrency=max_concurrency,
    )
    assert [done.result.item for done in calls] == [0, 1]
    assert calls.budget_stopped
    assert budget.reserved_usd == 0.0
    assert budget.spent_usd == pytest.approx(0.2)


def test_budgeted_calls_end_budget_stopped_when_a_call_raises_budget_stop():
    budget = gb.Budget(10.0, PRICE)
    started: list[int] = []

    def call(item: int) -> int:
        started.append(item)
        if item == 1:
            raise gb.BudgetStop()
        return item

    calls = gb.BudgetedCalls([0, 1, 2], call=call, estimate=lambda _item: Usage(1, 0), budget=budget)
    assert [done.result for done in calls] == [0]
    assert calls.budget_stopped
    assert started == [0, 1]
    assert budget.reserved_usd == 0.0


def test_budgeted_calls_release_the_reservation_and_reraise_other_errors():
    budget = gb.Budget(10.0, PRICE)

    def call(_item: int) -> int:
        raise RuntimeError("boom")

    with pytest.raises(RuntimeError):
        list(gb.BudgetedCalls([0], call=call, estimate=lambda _item: Usage(1_000, 0), budget=budget))
    assert budget.reserved_usd == 0.0
    assert budget.spent_usd == 0.0
