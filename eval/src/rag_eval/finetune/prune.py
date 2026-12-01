"""python -m rag_eval.finetune prune: retention for fine-tune bundles (FT-10; D-29, D-31).

Bundles are the run directories directly under --root (default eval/out/finetune) that hold a valid manifest.json; other
directories are left alone, except that under --tenant a directory without a manifest that holds text-bearing files is
listed as skipped (no_manifest) and the prune exits 1, since it cannot tell whose text it holds. Staging directories left
by an interrupted run (export .partial-* and kit .<out>.<pid>.staging directly under --root) are removed whole: always
under --tenant, and in age mode when the directory itself is older than the retention. A bundle is pruned when its manifest's created_at is more than --older-than-days ago (default
finetune.json retention.retention_days, 30); reading or touching files does not extend it. Or, with
--tenant <key>, whenever its manifest lists that tenant, whatever its age (D-29 revocation; bundles of other tenants only are
untouched). A relative --root is resolved against the repository root, whatever the working directory (`uv run
--directory eval` changes it). A missing root, or a directory skipped for an invalid manifest, exits 1.

Pruning deletes the text-bearing files: every *.jsonl (chunks, queries, pairs, training and dev sets), vector files
(*.f32 and the vectors/ directory), the generate and judge caches (cache/), kit directories inside the bundle (kit*/) and
temporary *.tmp files. Manifests and reports (the other *.json files at the bundle root: manifest, filter, mining, offline
reports, provenance, card) stay, since they hold ids, hashes, counts and metrics only. A kit written with --out outside the
bundle is not found here and is removed by the operator. Output names each pruned bundle by run id with the deleted file
names and their count; it never prints tenant keys or file contents.
"""
import argparse
import os
import re
import shutil
import sys
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import TextIO

from rag_sidecar.contracts.cache import TENANT_KEY_PATTERN

from rag_eval import paths
from rag_eval.finetune import bundle
from rag_eval.finetune.config import load_finetune_config
from rag_eval.finetune.export import DEFAULT_OUT

TEXT_DIRS = ("vectors", "cache")
KIT_DIR_PREFIX = "kit"
TEXT_SUFFIXES = (".jsonl", ".f32", ".tmp")
EXIT_OK = 0
EXIT_FAILED = 1
EXIT_USAGE = 2
_TENANT = re.compile(TENANT_KEY_PATTERN)
_STAGING = re.compile(r"\.partial-.+|\..+\.\d+\.staging")


@dataclass
class PruneResult:
    exit_code: int
    deleted: dict[str, list[str]] = field(default_factory=dict)
    skipped: list[str] = field(default_factory=list)


def is_text_bearing(relative: Path) -> bool:
    first = relative.parts[0]
    if len(relative.parts) > 1 and (first in TEXT_DIRS or first.startswith(KIT_DIR_PREFIX)):
        return True
    return relative.name.endswith(TEXT_SUFFIXES)


def _files(run_dir: Path) -> list[Path]:
    out: list[Path] = []
    for current, dirs, names in os.walk(run_dir, followlinks=False):
        dirs.sort()
        out.extend(Path(current) / name for name in sorted(names))
    return out


def _created_at(value: str) -> datetime:
    parsed = datetime.fromisoformat(value)
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=UTC)


def created_at(created: str) -> datetime:
    """The bundle's age reference (W3): the manifest's created_at, never file mtimes."""
    return _created_at(created)


def prune_bundle(run_dir: Path) -> list[str]:
    deleted: list[str] = []
    for path in _files(run_dir):
        relative = path.relative_to(run_dir)
        if is_text_bearing(relative):
            path.unlink(missing_ok=True)
            deleted.append(relative.as_posix())
    for current, dirs, _names in sorted(os.walk(run_dir, topdown=False, followlinks=False), key=lambda w: -len(w[0])):
        directory = Path(current)
        if directory != run_dir and not any(directory.iterdir()):
            directory.rmdir()
    return sorted(deleted)


def is_staging(name: str) -> bool:
    """An export staging directory (.partial-*) or a kit staging directory (.<out>.<pid>.staging)."""
    return _STAGING.fullmatch(name) is not None


def remove_staging(directory: Path) -> list[str]:
    deleted = [path.relative_to(directory).as_posix() for path in _files(directory)]
    shutil.rmtree(directory)
    return deleted


def run_prune(
    root: Path,
    *,
    older_than_days: int | None = None,
    tenant: str | None = None,
    now: datetime | None = None,
    out: TextIO | None = None,
    err: TextIO | None = None,
) -> PruneResult:
    out = out or sys.stdout
    err = err or sys.stderr
    now = now or datetime.now(UTC)
    if tenant is not None and not _TENANT.fullmatch(tenant):
        print("[Finetune] prune refused: tenant_invalid", file=err)
        return PruneResult(EXIT_USAGE)
    if older_than_days is None:
        older_than_days = load_finetune_config().retention.retention_days
    if older_than_days < 1:
        print("[Finetune] prune refused: older_than_days_invalid (at least 1)", file=err)
        return PruneResult(EXIT_USAGE)
    root = Path(root)
    if not root.is_dir():
        print("[Finetune] prune failed: root_not_found (the bundle root does not exist; nothing was deleted)", file=err)
        return PruneResult(EXIT_FAILED)
    result = PruneResult(EXIT_OK)
    cutoff = now - timedelta(days=older_than_days)
    candidates = sorted(p for p in root.iterdir() if p.is_dir() and not p.is_symlink())
    for run_dir in candidates:
        if is_staging(run_dir.name):
            age = datetime.fromtimestamp(run_dir.stat().st_mtime, UTC)
            if tenant is not None or age < cutoff:
                deleted = remove_staging(run_dir)
                result.deleted[run_dir.name] = deleted
                print(f"[Finetune] prune: {run_dir.name}: removed staging directory, {len(deleted)} files", file=out)
            continue
        if not (run_dir / bundle.MANIFEST_FILE).is_file():
            if tenant is not None and any(is_text_bearing(path.relative_to(run_dir)) for path in _files(run_dir)):
                result.skipped.append(run_dir.name)
                print(f"[Finetune] prune: skipped {run_dir.name}: no_manifest (holds text files)", file=err)
            continue
        try:
            manifest = bundle.read_manifest(run_dir)
        except (ValueError, OSError):
            result.skipped.append(run_dir.name)
            print(f"[Finetune] prune: skipped {run_dir.name}: manifest_invalid", file=err)
            continue
        if tenant is not None:
            selected = tenant in manifest.tenant_keys
        else:
            selected = created_at(manifest.created_at) < cutoff
        if not selected:
            continue
        deleted = prune_bundle(run_dir)
        if deleted:
            result.deleted[run_dir.name] = deleted
            print(f"[Finetune] prune: {run_dir.name}: deleted {len(deleted)} files: {', '.join(deleted)}", file=out)
    if result.deleted:
        total = sum(len(names) for names in result.deleted.values())
        print(f"[Finetune] prune: {total} files in {len(result.deleted)} bundles", file=out)
    else:
        print("[Finetune] prune: nothing to prune", file=out)
    if result.skipped:
        print(f"[Finetune] prune incomplete: {len(result.skipped)} directories skipped; check them by hand", file=err)
        result.exit_code = EXIT_FAILED
    return result


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="python -m rag_eval.finetune prune")
    parser.add_argument("--root", type=Path, default=DEFAULT_OUT, help="bundle root (default eval/out/finetune)")
    parser.add_argument(
        "--older-than-days",
        type=int,
        default=None,
        help="retention in days (default finetune.json retention.retention_days)",
    )
    parser.add_argument("--tenant", default=None, help="prune every bundle listing this tenant, whatever its age")
    return parser


def main(argv: list[str] | None = None, *, now: datetime | None = None) -> int:
    try:
        args = _parser().parse_args(argv)
    except SystemExit as exc:
        return EXIT_USAGE if exc.code else EXIT_OK
    try:
        return run_prune(paths.resolve_cli_path(args.root), older_than_days=args.older_than_days, tenant=args.tenant, now=now).exit_code
    except ValueError:
        print("[Finetune] prune refused: config_invalid", file=sys.stderr)
        return EXIT_USAGE
