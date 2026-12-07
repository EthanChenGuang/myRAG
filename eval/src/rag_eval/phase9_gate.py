"""Phase 9 gate tool (plan 09-26; D-20, D-43, CAP-10): the pre-registered gates of eval/config/phase9-gates.json, applied as data.

`check` validates the gates file; `evaluate` reads finished run directories. Numbers come from the gates file only."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from pydantic import ValidationError

from rag_eval.paths import resolve_cli_path
from rag_eval.phase_compare import SwitchComparisonSpec

EXIT_PASS = 0
EXIT_FAIL = 1
EXIT_INVALID = 2
EXIT_INTERNAL = 70


class InputError(Exception):
    pass


def load_spec(path: Path) -> dict:
    import json

    return json.loads(Path(path).read_text(encoding="utf-8"))


def evaluate_phase9(*_args, **_kwargs):
    raise NotImplementedError


def _cmd_check(args: argparse.Namespace) -> int:
    spec = load_spec(resolve_cli_path(args.spec))
    SwitchComparisonSpec.model_validate_json(resolve_cli_path(spec["comparison_spec"]).read_text(encoding="utf-8"))
    print("phase9_gate: comparison spec valid")
    return EXIT_PASS


def _main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="rag_eval.phase9_gate", description="Phase 9 pre-registered gates")
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("check")
    check.add_argument("--spec", required=True, type=Path)
    evaluate = commands.add_parser("evaluate")
    evaluate.add_argument("--spec", required=True, type=Path)
    evaluate.add_argument("--reports", required=True, type=Path)
    evaluate.add_argument("--out", required=True, type=Path)
    args = parser.parse_args(argv)
    try:
        if args.command == "check":
            return _cmd_check(args)
        raise InputError("evaluate is not implemented yet")
    except (OSError, ValidationError, ValueError, InputError, KeyError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_INVALID


def main(argv: list[str] | None = None) -> int:
    try:
        return _main(argv)
    except SystemExit:
        raise
    except Exception as exc:  # noqa: BLE001 - a crash must not look like a verdict
        print(f"phase9_gate: INTERNAL ERROR {type(exc).__name__}: {exc}", file=sys.stderr)
        return EXIT_INTERNAL


if __name__ == "__main__":
    raise SystemExit(main())
