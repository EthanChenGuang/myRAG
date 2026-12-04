from _finetune_guard import pytest_runtest_makereport, set_offline

set_offline()

import pytest
from _private_runs import make_private_root


@pytest.fixture(autouse=True)
def _no_session_eval_key(monkeypatch):
    """The session may hold a real MYRAG_EVAL_ANTHROPIC_KEY; no test sees it (tests that need one set a test value)."""
    monkeypatch.delenv("MYRAG_EVAL_ANTHROPIC_KEY", raising=False)


@pytest.fixture
def private_runs_root(tmp_path, monkeypatch):
    return make_private_root(tmp_path, monkeypatch)


__all__ = ["pytest_runtest_makereport"]
