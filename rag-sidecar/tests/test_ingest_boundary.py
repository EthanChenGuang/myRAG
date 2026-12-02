"""Boundary scan: sidecar worker must not write documents/chunks or call RPCs outside the declared RPC client modules."""

from __future__ import annotations

import shutil
import tempfile
from pathlib import Path

SIDECAR_SRC = Path(__file__).resolve().parent.parent / "src" / "rag_sidecar"
RPC_CLIENTS = frozenset({"ingest/ledger_client.py", "retrieval/rpc_client.py"})

FORBIDDEN_DOCUMENT_PATHS = ("/rest/v1/documents", "/rest/v1/document_chunks")
FORBIDDEN_LEDGER_TABLE_PATHS = ("/rest/v1/ingestion_", "/rest/v1/rag_parse")
RPC_PATH = "/rest/v1/rpc/"


def scan_ingest_boundary(root: Path) -> list[str]:
    """Return human-readable violations found under a rag_sidecar source tree."""
    violations: list[str] = []
    if not root.is_dir():
        return [f"{root}: not a directory"]

    for path in sorted(root.rglob("*.py")):
        rel = path.relative_to(root).as_posix()
        text = path.read_text(encoding="utf-8")

        for needle in FORBIDDEN_DOCUMENT_PATHS:
            if needle in text:
                violations.append(f"{rel}: forbidden document write path {needle}")

        for needle in FORBIDDEN_LEDGER_TABLE_PATHS:
            if needle in text:
                violations.append(f"{rel}: forbidden ledger table path {needle}")

        if RPC_PATH in text and rel not in RPC_CLIENTS:
            violations.append(f"{rel}: {RPC_PATH} only allowed in {', '.join(sorted(RPC_CLIENTS))}")

    return violations


def test_real_tree_passes_ingest_boundary_scan():
    assert scan_ingest_boundary(SIDECAR_SRC) == []


def test_scanner_detects_synthetic_violations_in_a_temp_tree():
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp) / "rag_sidecar"
        shutil.copytree(SIDECAR_SRC, root)
        bad = root / "parse" / "evil.py"
        bad.write_text('URL = "/rest/v1/document_chunks"\n', encoding="utf-8")
        violations = scan_ingest_boundary(root)
        assert any("evil.py" in v and "document_chunks" in v for v in violations)


def test_declared_rpc_clients_are_the_only_rpc_callers():
    """Plans 03.1-17 onward: ingest/ledger_client.py; Phase 8: retrieval/rpc_client.py. No other module names the RPC path."""
    assert RPC_CLIENTS == frozenset({"ingest/ledger_client.py", "retrieval/rpc_client.py"})
    for rel in sorted(RPC_CLIENTS):
        allowed = SIDECAR_SRC / rel
        if allowed.exists():
            text = allowed.read_text(encoding="utf-8")
            assert RPC_PATH in text, rel