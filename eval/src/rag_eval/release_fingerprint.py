"""Gate-input fingerprint of a full release-gate run (Phase 5.3 D-74).

`files` holds the sha256 of every path the carry rule lists (the decision recomputes them from git objects);
`recorded` holds the two values only a full run can produce. Names and hashes only; nothing is printed.
"""

import hashlib
import re
from pathlib import Path

from pydantic import ValidationError
from rag_sidecar.contracts.release_gate import (
    GateInputFingerprint,
    ReleaseCarryForwardConfig,
)

from rag_eval.golden_set import load_manifest

RULE_PATH = Path("eval/config/release-carry-forward.json")
GOLDEN_MANIFEST_PATH = Path("eval/fixtures/golden.manifest.json")
JUDGE_RUNNING = "judge_running"
EFFECTIVE_CONFIG = "effective_config"

_SHA256 = re.compile(r"^[a-f0-9]{64}$")


def _inside(root: Path, relative: str | Path) -> Path | None:
    candidate = root / relative
    try:
        resolved = candidate.resolve(strict=False)
        resolved.relative_to(root.resolve())
    except (OSError, ValueError):
        return None
    if candidate.is_symlink() or not candidate.is_file():
        return None
    return candidate


def _read_rule(root: Path) -> ReleaseCarryForwardConfig | None:
    path = _inside(root, RULE_PATH)
    if path is None:
        return None
    try:
        return ReleaseCarryForwardConfig.model_validate_json(path.read_bytes())
    except (OSError, ValueError, ValidationError):
        return None


def _golden_version(root: Path) -> int | None:
    path = _inside(root, GOLDEN_MANIFEST_PATH)
    if path is None:
        return None
    try:
        return load_manifest(path).version
    except Exception:  # noqa: BLE001 - an unreadable manifest leaves the version out
        return None


def build_fingerprint(
    repo_root: Path, *, judge_running: str | None, effective_config: str | None
) -> GateInputFingerprint | None:
    """The fingerprint of the checkout at `repo_root`, driven by the rule file committed there; None when unusable."""
    root = Path(repo_root)
    rule = _read_rule(root)
    if rule is None:
        return None
    files: dict[str, str] = {}
    for entry in rule.fingerprint_files:
        path = _inside(root, entry.path)
        if path is None:
            continue
        try:
            files[entry.name] = hashlib.sha256(path.read_bytes()).hexdigest()
        except OSError:
            continue
    if not files:
        return None
    recorded = {
        name: value
        for name, value in (
            (JUDGE_RUNNING, judge_running),
            (EFFECTIVE_CONFIG, effective_config),
        )
        if isinstance(value, str) and _SHA256.match(value)
    }
    return GateInputFingerprint(
        files=files, recorded=recorded, golden_set_version=_golden_version(root)
    )
