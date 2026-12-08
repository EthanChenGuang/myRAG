"""PYR-03: the query-prompt files the Python transformer renders are byte-equal copies of the app's versioned prompt files.

The sidecar image ships `rag-sidecar/config/rag/` as `/app/config/rag/`, so the prompts live there as copies of
`src/lib/rag/query/prompts/`. A copy that differs from its original, or a copy without an original, fails here.
"""

from __future__ import annotations

from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
ORIGINALS = REPO_ROOT / "src" / "lib" / "rag" / "query" / "prompts"
COPIES = REPO_ROOT / "rag-sidecar" / "config" / "rag" / "query-prompts"
CONDENSE_PROMPTS = ("llamaindex.condense.v1.json", "shared.suffix.v1.json")


def copy_problems(copies: Path, originals: Path) -> list[str]:
    """One line per copy that has no original or differs from it byte for byte."""
    problems: list[str] = []
    for copy in sorted(copies.iterdir()):
        if not copy.is_file():
            problems.append(f"{copy.name}: not a file")
            continue
        original = originals / copy.name
        if not original.is_file():
            problems.append(f"{copy.name}: no original under {originals}")
        elif copy.read_bytes() != original.read_bytes():
            problems.append(f"{copy.name}: differs from its original")
    return problems


def test_the_condense_prompts_are_copied():
    for name in CONDENSE_PROMPTS:
        assert (COPIES / name).is_file(), name


def test_every_copy_is_byte_equal_to_its_original():
    assert copy_problems(COPIES, ORIGINALS) == []


def test_a_changed_copy_is_reported(tmp_path: Path):
    originals = tmp_path / "originals"
    copies = tmp_path / "copies"
    originals.mkdir()
    copies.mkdir()
    (originals / "a.v1.json").write_bytes(b'{"template": "x"}\n')
    (copies / "a.v1.json").write_bytes(b'{"template": "x" }\n')
    assert copy_problems(copies, originals) == ["a.v1.json: differs from its original"]


def test_a_copy_without_an_original_is_reported(tmp_path: Path):
    originals = tmp_path / "originals"
    copies = tmp_path / "copies"
    originals.mkdir()
    copies.mkdir()
    (copies / "orphan.v1.json").write_bytes(b"{}\n")
    assert copy_problems(copies, originals) == [f"orphan.v1.json: no original under {originals}"]


def test_an_equal_copy_passes(tmp_path: Path):
    originals = tmp_path / "originals"
    copies = tmp_path / "copies"
    originals.mkdir()
    copies.mkdir()
    for directory in (originals, copies):
        (directory / "a.v1.json").write_bytes(b"{}\n")
    assert copy_problems(copies, originals) == []
