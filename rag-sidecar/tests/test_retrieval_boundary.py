"""Boundary scan for the Phase 8 Python retrieval path (PYR-02, D-18), the twin of the `python-retrieval-rpc` checker rule.

The database is reached through the two RPC client modules only; under `retrieval/` only `token.py` uses `hmac`; the eval worker is
referenced by no other module (so `main.py` cannot serve it); no module under `retrieval/` reads the environment, settings come
through `SidecarSettings`.
"""

from __future__ import annotations

import re
import shutil
import tempfile
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

import pytest

SIDECAR_SRC = Path(__file__).resolve().parent.parent / "src" / "rag_sidecar"

RPC_CLIENTS = frozenset({"ingest/ledger_client.py", "retrieval/rpc_client.py"})
HMAC_MODULES = frozenset({"retrieval/token.py"})
EVAL_APP_MODULE = "retrieval/eval_app.py"
RETRIEVAL_DIR = "retrieval/"

POSTGREST_PREFIX = "/rest/v1/"
HMAC_RE = re.compile(r"\bhmac\b|\bcompare_digest\b")
EVAL_APP_RE = re.compile(r"eval_app\b")
ENV_READ_RE = re.compile(
    r"\bos\.(?:environ|environb|getenv|getenvb|putenv)\b|\bgetenv\s*\(|\bfrom\s+os\s+import\s+[^\n]*\b(?:environ|getenv)\b"
)


def scan_retrieval_boundary(root: Path) -> list[str]:
    """Return one human-readable violation per file and rule found under a rag_sidecar source tree."""
    if not root.is_dir():
        return [f"{root}: not a directory"]
    violations: list[str] = []
    for path in sorted(root.rglob("*.py")):
        rel = path.relative_to(root).as_posix()
        text = path.read_text(encoding="utf-8")
        in_retrieval = rel.startswith(RETRIEVAL_DIR)

        if POSTGREST_PREFIX in text and rel not in RPC_CLIENTS:
            violations.append(f"{rel}: {POSTGREST_PREFIX} only allowed in {', '.join(sorted(RPC_CLIENTS))}")
        if in_retrieval and rel not in HMAC_MODULES and HMAC_RE.search(text):
            violations.append(f"{rel}: hmac under {RETRIEVAL_DIR} only allowed in {', '.join(sorted(HMAC_MODULES))}")
        if rel != EVAL_APP_MODULE and EVAL_APP_RE.search(text):
            violations.append(f"{rel}: references the eval worker {EVAL_APP_MODULE}")
        if in_retrieval and ENV_READ_RE.search(text):
            violations.append(f"{rel}: reads the environment; {RETRIEVAL_DIR} takes settings through SidecarSettings")
    return violations


@contextmanager
def copied_tree() -> Iterator[Path]:
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp) / "rag_sidecar"
        shutil.copytree(SIDECAR_SRC, root, ignore=shutil.ignore_patterns("__pycache__"))
        yield root


def plant(root: Path, rel: str, line: str) -> None:
    path = root / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    before = path.read_text(encoding="utf-8") if path.exists() else ""
    path.write_text(f"{before}\n{line}\n", encoding="utf-8")


def test_real_tree_passes_retrieval_boundary_scan():
    assert scan_retrieval_boundary(SIDECAR_SRC) == []


def test_rpc_path_outside_the_two_clients_is_reported():
    with copied_tree() as root:
        plant(root, "retrieval/core.py", 'URL = "/rest/v1/rpc/hybrid_search_chunks"')
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1
    assert violations[0].startswith("retrieval/core.py:") and POSTGREST_PREFIX in violations[0]


def test_hmac_under_retrieval_outside_token_py_is_reported():
    with copied_tree() as root:
        plant(root, "retrieval/core.py", "import hmac")
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1
    assert violations[0].startswith("retrieval/core.py:") and "hmac" in violations[0]


def test_token_py_may_use_hmac_whether_or_not_it_exists_yet():
    with copied_tree() as root:
        plant(root, "retrieval/token.py", "import hmac\nOK = hmac.compare_digest(b'a', b'a')")
        assert scan_retrieval_boundary(root) == []


def test_eval_worker_referenced_from_main_is_reported():
    with copied_tree() as root:
        plant(root, "main.py", "from rag_sidecar.retrieval import eval_app  # noqa: F401")
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1
    assert violations[0].startswith("main.py:") and EVAL_APP_MODULE in violations[0]


@pytest.mark.parametrize("line", ['X = os.environ.get("RAG_X")', 'X = os.getenv("RAG_X")'])
def test_environment_read_under_retrieval_is_reported(line: str):
    with copied_tree() as root:
        plant(root, "retrieval/fusion.py", f"import os\n{line}")
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1
    assert violations[0].startswith("retrieval/fusion.py:") and "SidecarSettings" in violations[0]


def test_allow_lists_are_the_declared_modules():
    assert RPC_CLIENTS == frozenset({"ingest/ledger_client.py", "retrieval/rpc_client.py"})
    assert HMAC_MODULES == frozenset({"retrieval/token.py"})
    assert (SIDECAR_SRC / EVAL_APP_MODULE).is_file()
    for rel in sorted(RPC_CLIENTS):
        assert POSTGREST_PREFIX in (SIDECAR_SRC / rel).read_text(encoding="utf-8"), rel
