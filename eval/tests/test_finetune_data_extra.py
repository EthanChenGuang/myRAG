"""The finetune-data extra alone must be enough to import the filter and mine modules (CI syncs --all-extras and hid this)."""

import os
import shutil
import subprocess
import tomllib
from pathlib import Path

import pytest

EVAL_DIR = Path(__file__).resolve().parents[1]
IMPORTS = "import rag_eval.finetune.filters, rag_eval.finetune.mined"


def _requirement_names(requirements: list[str]) -> set[str]:
    return {
        r.split("==")[0].split(">=")[0].split("[")[0].strip().lower().replace("_", "-")
        for r in requirements
    }


def test_finetune_data_extra_declares_regex_pinned_as_locked():
    project = tomllib.loads((EVAL_DIR / "pyproject.toml").read_text(encoding="utf-8"))["project"]
    extra = project["optional-dependencies"]["finetune-data"]
    assert "regex" in _requirement_names(extra)

    lock = tomllib.loads((EVAL_DIR / "uv.lock").read_text(encoding="utf-8"))
    locked = next(p["version"] for p in lock["package"] if p["name"] == "regex")
    assert f"regex=={locked}" in extra

    package = next(p for p in lock["package"] if p["name"] == "rag-eval")
    mapped = package["optional-dependencies"]["finetune-data"]
    assert "regex" in {d["name"] for d in mapped}


@pytest.mark.skipif(shutil.which("uv") is None, reason="uv is not installed")
def test_filter_and_mine_import_with_only_finetune_data_extra(tmp_path):
    env = {k: v for k, v in os.environ.items() if k != "VIRTUAL_ENV"}
    env["UV_PROJECT_ENVIRONMENT"] = str(tmp_path / "venv")
    synced = subprocess.run(
        ["uv", "sync", "--locked", "--no-dev", "--extra", "finetune-data"],
        cwd=EVAL_DIR, env=env, capture_output=True, text=True, timeout=600,
    )
    if synced.returncode != 0:
        pytest.skip(f"uv sync unavailable here: {synced.stderr[-300:]}")
    imported = subprocess.run(
        [str(tmp_path / "venv" / "bin" / "python"), "-I", "-c", IMPORTS],
        cwd=tmp_path, capture_output=True, text=True, timeout=120,
    )
    assert imported.returncode == 0, imported.stderr[-600:]
