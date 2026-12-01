"""Build-time bake for the langid image target (Phase 6.2 D-18): one pinned download, a sha256 check, one load.

Runs only in the Dockerfile's langid stage; the sidecar never downloads the model at run time.
"""

import argparse
import hashlib
import sys
import urllib.request
from collections.abc import Callable
from pathlib import Path

LID176_URL = "https://dl.fbaipublicfiles.com/fasttext/supervised-models/lid.176.ftz"
LID176_SIZE = 938_013

Fetch = Callable[[str, Path], None]


class BakeError(SystemExit):
    def __init__(self, message: str) -> None:
        super().__init__(f"[Langid bake] {message}")


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def _fetch(url: str, dest: Path) -> None:
    with urllib.request.urlopen(url, timeout=120) as response, dest.open("wb") as out:  # noqa: S310 (pinned https URL)
        while block := response.read(1 << 20):
            out.write(block)


def bake(dest: Path, sha256: str, *, url: str = LID176_URL, fetch: Fetch = _fetch) -> Path:
    expected = sha256.strip().lower()
    if len(expected) != 64 or any(c not in "0123456789abcdef" for c in expected):
        raise BakeError("expected sha256 is not a 64-character hex digest")
    dest.parent.mkdir(parents=True, exist_ok=True)
    partial = dest.with_name(dest.name + ".part")
    fetch(url, partial)
    actual = file_sha256(partial)
    if actual != expected:
        partial.unlink(missing_ok=True)
        raise BakeError(f"sha256 mismatch for {dest.name}: expected {expected}, got {actual}")
    partial.replace(dest)
    return dest


def check_load(path: Path) -> None:
    from rag_sidecar.langid.service import _load_fasttext

    predict = _load_fasttext(path)
    if not predict("hello world"):
        raise BakeError("model loaded but returned no labels")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m rag_sidecar.langid.bake")
    parser.add_argument("dest")
    parser.add_argument("--sha256", required=True)
    args = parser.parse_args(argv)
    path = bake(Path(args.dest), args.sha256)
    check_load(path)
    print(f"[Langid bake] {path.name} verified", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
