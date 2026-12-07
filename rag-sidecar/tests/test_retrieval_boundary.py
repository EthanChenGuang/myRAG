"""Boundary scan for the Phase 8 Python retrieval path (PYR-02, D-18), the twin of the `python-retrieval-rpc` checker rule.

The database is reached through the two RPC client modules only; under `retrieval/` only `token.py` uses `hmac`; the eval worker is
referenced by no other module (so `main.py` cannot serve it); no module under `retrieval/` reads the environment, settings come
through `SidecarSettings`. Plan 08-20: only `retrieval/router.py` (the verified `/v1/retrieve` route) constructs the RPC client
with `allow_remote=True`; every other construction stays loopback-only.

Stage-2 WR-04 adds structural checks under `retrieval/`; plan 08-22b (owner answer rerank-client-module) widens the first one to
exactly two modules: only `rpc_client.py` (the database) and `rerank_client.py` (the rerank vendors) import an HTTP client (httpx, requests, urllib,
urllib3, aiohttp, http.client, also through __import__ or import_module), no module imports another Supabase client module
(`ingest/ledger_client.py`, `ingest/storage_client.py`), no module names the storage or auth API (`storage/v1`, `auth/v1`), and
outside `rpc_client.py` no string literal is a bare `rest`, `storage` or `auth` path segment ("/rest/", "storage/", "/auth"). Plan
08-22b: a vendor rerank path (`/rerank`, `/v2/rerank`) appears only in `rerank_client.py`, which names no `rpc_client`,
`supabase_headers` or `supabase_url`.
The PostgREST check matches `rest/v1` with no surrounding slash. Limit: the scan reads text, so a path built from finer pieces
("/re" "st/v1", "/".join(["rest", "v1"]), chr() or decoded bytes), an HTTP client reached through a module outside these names,
or a client object passed in from elsewhere is not detected; a vendor path built from pieces or a vendor host passed to rpc_client.py
is not detected either; review catches those.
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
ALLOW_REMOTE_MODULES = frozenset({"retrieval/router.py"})
EVAL_APP_MODULE = "retrieval/eval_app.py"
RETRIEVAL_DIR = "retrieval/"

POSTGREST_PREFIX = "rest/v1"
# Plan 08-22b (owner answer rerank-client-module, 2026-12-06): exactly two HTTP modules under retrieval/. rpc_client.py reaches the
# database; rerank_client.py reaches the rerank vendors and nothing else (no Supabase name, no API path segment literal).
HTTP_CLIENT_MODULES = frozenset({"retrieval/rpc_client.py", "retrieval/rerank_client.py"})
PATH_SEGMENT_EXEMPT_MODULES = frozenset({"retrieval/rpc_client.py"})
VENDOR_RERANK_MODULES = frozenset({"retrieval/rerank_client.py"})
VENDOR_RERANK_PATH_RE = re.compile(r"/(?:v2/)?rerank\b")
RERANK_CLIENT_DATABASE_RE = re.compile(r"\b(?:rpc_client|supabase_headers|supabase_url)\b")
_HTTP_CLIENTS = r"(?:httpx|requests|urllib3?|aiohttp|http\.client)"
HTTP_CLIENT_IMPORT_RE = re.compile(
    rf"^[ \t]*import[ \t]+[^\n#]*\b{_HTTP_CLIENTS}\b"
    rf"|^[ \t]*from[ \t]+{_HTTP_CLIENTS}\b[\w.]*[ \t]+import\b"
    r"|^[ \t]*from[ \t]+http[ \t]+import[ \t]+[^\n#]*\bclient\b"
    rf"|\b(?:__import__|import_module)\s*\(\s*['\"]{_HTTP_CLIENTS}\b",
    re.MULTILINE,
)
SUPABASE_CLIENT_MODULE_RE = re.compile(r"\b(?:ledger_client|storage_client)\b")
STORAGE_AUTH_PATH_RE = re.compile(r"(?:storage|auth)/v1")
PATH_SEGMENT_LITERAL_RE = re.compile(r"""["'](?:/(?:rest|storage|auth)/?|(?:rest|storage|auth)/)["']""")
HMAC_RE = re.compile(r"\bhmac\b|\bcompare_digest\b")
EVAL_APP_RE = re.compile(r"eval_app\b")
# Plan 08-20 (T-08-45): the remote-database opt-in of RetrievalRpcClient, as a keyword argument or a dict key.
ALLOW_REMOTE_TRUE_RE = re.compile(r"""\ballow_remote\s*=\s*True\b|["']allow_remote["']\s*:\s*True\b""")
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
        if in_retrieval and rel not in HTTP_CLIENT_MODULES and HTTP_CLIENT_IMPORT_RE.search(text):
            violations.append(f"{rel}: HTTP client import under {RETRIEVAL_DIR} only allowed in {', '.join(sorted(HTTP_CLIENT_MODULES))}")
        if in_retrieval and SUPABASE_CLIENT_MODULE_RE.search(text):
            violations.append(f"{rel}: another Supabase client module under {RETRIEVAL_DIR}; the database is reached through rpc_client.py")
        if in_retrieval and STORAGE_AUTH_PATH_RE.search(text):
            violations.append(f"{rel}: storage or auth API path under {RETRIEVAL_DIR}")
        if in_retrieval and rel not in PATH_SEGMENT_EXEMPT_MODULES and PATH_SEGMENT_LITERAL_RE.search(text):
            violations.append(f"{rel}: API path segment literal under {RETRIEVAL_DIR} (a split rest, storage or auth path)")
        if in_retrieval and rel not in VENDOR_RERANK_MODULES and VENDOR_RERANK_PATH_RE.search(text):
            violations.append(f"{rel}: vendor rerank path under {RETRIEVAL_DIR} only allowed in {', '.join(sorted(VENDOR_RERANK_MODULES))}")
        if rel in VENDOR_RERANK_MODULES and RERANK_CLIENT_DATABASE_RE.search(text):
            violations.append(f"{rel}: the rerank client reaches the database; only rpc_client.py does")
        if in_retrieval and rel not in HMAC_MODULES and HMAC_RE.search(text):
            violations.append(f"{rel}: hmac under {RETRIEVAL_DIR} only allowed in {', '.join(sorted(HMAC_MODULES))}")
        if rel != EVAL_APP_MODULE and EVAL_APP_RE.search(text):
            violations.append(f"{rel}: references the eval worker {EVAL_APP_MODULE}")
        if in_retrieval and ENV_READ_RE.search(text):
            violations.append(f"{rel}: reads the environment; {RETRIEVAL_DIR} takes settings through SidecarSettings")
        if rel not in ALLOW_REMOTE_MODULES and ALLOW_REMOTE_TRUE_RE.search(text):
            violations.append(f"{rel}: allow_remote=True only allowed in {', '.join(sorted(ALLOW_REMOTE_MODULES))} (the verified retrieve route)")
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
    assert HTTP_CLIENT_MODULES == frozenset({"retrieval/rpc_client.py", "retrieval/rerank_client.py"})
    assert PATH_SEGMENT_EXEMPT_MODULES == frozenset({"retrieval/rpc_client.py"})
    assert VENDOR_RERANK_MODULES == frozenset({"retrieval/rerank_client.py"})
    assert ALLOW_REMOTE_MODULES == frozenset({"retrieval/router.py"})
    assert (SIDECAR_SRC / EVAL_APP_MODULE).is_file()
    for rel in sorted(RPC_CLIENTS):
        assert POSTGREST_PREFIX in (SIDECAR_SRC / rel).read_text(encoding="utf-8"), rel


# --- Stage-2 WR-04: structural checks beside the literal ones -------------------------------------------------------------


@pytest.mark.parametrize(
    "line",
    [
        "import httpx",
        "import os, httpx",
        "from httpx import AsyncClient",
        "import requests",
        "from requests.adapters import HTTPAdapter",
        "import urllib.request",
        "from urllib.parse import urljoin",
        "import urllib3",
        "import aiohttp",
        "from aiohttp import ClientSession",
        "import http.client",
        "from http import client",
        'httpx = __import__("httpx")',
        'client = importlib.import_module("aiohttp")',
    ],
)
def test_an_http_client_import_under_retrieval_outside_rpc_client_is_reported(line: str):
    with copied_tree() as root:
        plant(root, "retrieval/core.py", line)
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1, violations
    assert violations[0].startswith("retrieval/core.py:") and "HTTP client" in violations[0]


def test_the_eval_worker_gets_no_http_client_exemption():
    with copied_tree() as root:
        plant(root, "retrieval/eval_app.py", "import httpx")
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1 and violations[0].startswith("retrieval/eval_app.py:") and "HTTP client" in violations[0]


def test_rpc_client_may_import_httpx_and_urllib_and_other_packages_are_not_this_rule():
    with copied_tree() as root:
        plant(root, "retrieval/rpc_client.py", "import httpx\nfrom urllib.parse import urljoin")
        plant(root, "ingest/other_client.py", "import httpx")
        assert scan_retrieval_boundary(root) == []


@pytest.mark.parametrize(
    "line",
    ["from rag_sidecar.ingest.storage_client import StorageClient", "from rag_sidecar.ingest import ledger_client"],
)
def test_another_supabase_client_module_under_retrieval_is_reported(line: str):
    with copied_tree() as root:
        plant(root, "retrieval/core.py", line)
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1 and violations[0].startswith("retrieval/core.py:") and "Supabase client" in violations[0]


@pytest.mark.parametrize(
    "line",
    [
        'URL = f"{base}/storage/v1/object/rag-originals/x"',
        'URL = base + "/auth/v1/admin/users"',
        'URL = urljoin(base, "storage/v1/object/x")',
    ],
)
@pytest.mark.parametrize("rel", ["retrieval/core.py", "retrieval/rpc_client.py"])
def test_storage_and_auth_api_paths_under_retrieval_are_reported(rel: str, line: str):
    with copied_tree() as root:
        plant(root, rel, line)
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1, violations
    assert violations[0].startswith(f"{rel}:") and "storage or auth API" in violations[0]


def test_the_ingest_storage_client_keeps_its_storage_path():
    assert "storage/v1" in (SIDECAR_SRC / "ingest" / "storage_client.py").read_text(encoding="utf-8")
    assert scan_retrieval_boundary(SIDECAR_SRC) == []


@pytest.mark.parametrize(
    "line",
    [
        'URL = urljoin(base, "rest/v1/rpc/x")',
        'URL = base + "/rest/v1" + "/rpc/x"',
    ],
)
def test_a_postgrest_path_without_surrounding_slashes_is_reported(line: str):
    with copied_tree() as root:
        plant(root, "retrieval/core.py", line)
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1, violations
    assert violations[0].startswith("retrieval/core.py:") and POSTGREST_PREFIX in violations[0]


@pytest.mark.parametrize(
    "line",
    [
        'URL = "/rest/" "v1/rpc/hybrid_search_chunks"',
        'URL = base + "/storage" + "/v1/object/x"',
        "URL = base + 'auth/' + 'v1/admin/users'",
    ],
)
def test_a_split_api_path_segment_under_retrieval_is_reported(line: str):
    with copied_tree() as root:
        plant(root, "retrieval/core.py", line)
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1, violations
    assert violations[0].startswith("retrieval/core.py:") and "path segment" in violations[0]


# --- Plan 08-20 (T-08-45): the remote-database opt-in of the retrieval RPC client belongs to the /v1/retrieve router -------------


@pytest.mark.parametrize(
    "rel",
    ["retrieval/core.py", "retrieval/eval_app.py", "retrieval/rpc_client.py", "main.py", "ingest/worker.py", "retrieval/extra.py"],
)
@pytest.mark.parametrize(
    "line",
    [
        'client = RetrievalRpcClient(base_url=url, service_key=key, allow_remote=True)',
        "client = RetrievalRpcClient(base_url=url, service_key=key, allow_remote = True)",
        'client = RetrievalRpcClient(**{"base_url": url, "service_key": key, "allow_remote": True})',
    ],
)
def test_the_remote_opt_in_outside_the_router_is_reported(rel: str, line: str):
    with copied_tree() as root:
        plant(root, rel, line)
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1, violations
    assert violations[0].startswith(f"{rel}:") and "allow_remote" in violations[0]


def test_the_router_is_the_one_module_that_opts_in():
    opting_in = sorted(
        path.relative_to(SIDECAR_SRC).as_posix()
        for path in SIDECAR_SRC.rglob("*.py")
        if re.search(r"\ballow_remote\s*=\s*True\b", path.read_text(encoding="utf-8"))
    )
    assert opting_in == sorted(ALLOW_REMOTE_MODULES)
    with copied_tree() as root:
        plant(root, "retrieval/router.py", "again = RetrievalRpcClient(base_url=url, service_key=key, allow_remote=True)")
        assert scan_retrieval_boundary(root) == []


def test_the_default_construction_and_an_explicit_false_are_not_reported():
    with copied_tree() as root:
        plant(root, "retrieval/core.py", "client = RetrievalRpcClient(base_url=url, service_key=key, allow_remote=False)")
        plant(root, "ingest/worker.py", "client = RetrievalRpcClient(base_url=url, service_key=key)")
        assert scan_retrieval_boundary(root) == []


# --- plan 08-22b (owner answer rerank-client-module): the second HTTP module and the vendor rerank path ------------------------------


def test_rerank_client_may_import_httpx_and_name_the_vendor_paths():
    with copied_tree() as root:
        plant(root, "retrieval/rerank_client.py", 'import httpx\nURL = f"{base}/v2/rerank"\nURL2 = f"{base}/rerank"')
        assert scan_retrieval_boundary(root) == []


@pytest.mark.parametrize("rel", ["retrieval/rerank.py", "retrieval/core.py", "retrieval/refusal.py"])
def test_httpx_in_the_pure_rank_modules_is_reported(rel: str):
    with copied_tree() as root:
        plant(root, rel, "import httpx")
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1 and violations[0].startswith(f"{rel}:") and "HTTP client" in violations[0], violations


@pytest.mark.parametrize(
    "rel, line",
    [
        ("retrieval/core.py", 'URL = f"{base}/v2/rerank"'),
        ("retrieval/core.py", 'URL = base + "/rerank"'),
        ("retrieval/rerank.py", 'PATH = "/v2/rerank"'),
    ],
)
def test_a_vendor_rerank_path_outside_rerank_client_is_reported(rel: str, line: str):
    with copied_tree() as root:
        plant(root, rel, line)
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1 and violations[0].startswith(f"{rel}:") and "rerank path" in violations[0], violations


@pytest.mark.parametrize(
    "line",
    [
        "from rag_sidecar.retrieval.rpc_client import RetrievalRpcClient",
        "headers = supabase_headers(key)",
        "base = settings.supabase_url",
    ],
)
def test_rerank_client_reaching_the_database_is_reported(line: str):
    with copied_tree() as root:
        plant(root, "retrieval/rerank_client.py", line)
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1 and violations[0].startswith("retrieval/rerank_client.py:"), violations


def test_the_path_segment_rule_still_applies_to_rerank_client():
    with copied_tree() as root:
        plant(root, "retrieval/rerank_client.py", 'URL = base + "/rest/" + "v1"')
        violations = scan_retrieval_boundary(root)
    assert len(violations) == 1 and "path segment" in violations[0], violations


def test_the_word_rerank_alone_is_not_a_vendor_path():
    with copied_tree() as root:
        plant(root, "retrieval/core.py", 'reranked = rerank_scores\nstatus = "rerank"')
        assert scan_retrieval_boundary(root) == []
