"""Private run-directory files: JSON and JSON Lines validated by a contract model, written 0600 and atomically."""

import fcntl
import json
import os
from collections.abc import Iterable, Iterator
from contextlib import contextmanager
from pathlib import Path

from pydantic import BaseModel, ValidationError

from rag_eval.golden_io import write_private_atomic


class InputError(ValueError):
    """An input file is missing, unreadable or does not validate; the message names the file and never its text."""


LOCKS_DIR = ".locks"


class RunLocked(InputError):
    """Another command holds this lock of the run directory (exit 2)."""


@contextmanager
def run_lock(run_dir: Path, name: str) -> Iterator[None]:
    """An exclusive, non-blocking lock on `<run>/.locks/<name>.lock` for the life of the block (one per judge key, one
    for the translator, one for the decisions), released when the process ends, also on SIGKILL; as
    `rag_eval.finetune.budget.bundle_lock` does for a bundle. Two commands of one key cannot both read the same prior
    spend and send the same pending packets."""
    path = Path(run_dir) / LOCKS_DIR / f"{name}.lock"
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    fd = os.open(path, os.O_RDWR | os.O_CREAT | getattr(os, "O_NOFOLLOW", 0), 0o600)
    try:
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise RunLocked(f"another command holds the {name} lock of this run directory") from None
        try:
            yield
        finally:
            fcntl.flock(fd, fcntl.LOCK_UN)
    finally:
        os.close(fd)


def dump_line(model: BaseModel) -> str:
    return json.dumps(model.model_dump(mode="json"), sort_keys=True, ensure_ascii=False)


def write_jsonl(path: Path, models: Iterable[BaseModel]) -> None:
    write_private_atomic(Path(path), "".join(dump_line(model) + "\n" for model in models).encode("utf-8"))


def write_json(path: Path, model: BaseModel) -> None:
    text = json.dumps(model.model_dump(mode="json"), sort_keys=True, ensure_ascii=False, indent=2) + "\n"
    write_private_atomic(Path(path), text.encode("utf-8"))


def append_jsonl(path: Path, model: BaseModel) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.is_symlink():
        raise InputError(f"refusing to append through a symlink: {path.name}")
    fd = os.open(path, os.O_WRONLY | os.O_APPEND | os.O_CREAT | getattr(os, "O_NOFOLLOW", 0), 0o600)
    try:
        os.write(fd, (dump_line(model) + "\n").encode("utf-8"))
        os.fsync(fd)
    finally:
        os.close(fd)


def read_jsonl[T: BaseModel](path: Path, model: type[T], *, missing_ok: bool = False) -> list[T]:
    path = Path(path)
    try:
        text = path.read_text(encoding="utf-8")
    except FileNotFoundError:
        if missing_ok:
            return []
        raise InputError(f"missing file: {path.name}") from None
    rows: list[T] = []
    for number, line in enumerate(text.split("\n"), start=1):
        if not line.strip():
            continue
        try:
            rows.append(model.model_validate_json(line))
        except ValidationError:
            raise InputError(f"{path.name}: line {number} is not a valid {model.__name__}") from None
    return rows


def read_json[T: BaseModel](path: Path, model: type[T]) -> T:
    path = Path(path)
    try:
        raw = path.read_bytes()
    except FileNotFoundError:
        raise InputError(f"missing file: {path.name}") from None
    try:
        return model.model_validate_json(raw)
    except ValidationError:
        raise InputError(f"{path.name} is not a valid {model.__name__}") from None


def read_raw_jsonl(path: Path) -> list[dict]:
    """Plain JSON objects, one per line (the chunk export and the run files of the retrieval scripts)."""
    path = Path(path)
    try:
        text = path.read_text(encoding="utf-8")
    except FileNotFoundError:
        raise InputError(f"missing file: {path.name}") from None
    rows: list[dict] = []
    for number, line in enumerate(text.split("\n"), start=1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except ValueError:
            raise InputError(f"{path.name}: line {number} is not JSON") from None
        if not isinstance(row, dict):
            raise InputError(f"{path.name}: line {number} is not an object")
        rows.append(row)
    return rows
