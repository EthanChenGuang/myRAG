"""Benign look-alike set (Phase 5.4 SEC-14, D-09, R-14): reader and check. Interface stub; the check lands in the next commit."""

import argparse
from dataclasses import dataclass
from pathlib import Path

from rag_sidecar.contracts.red_team_gate import BenignLookalikeItem, GateLookalikes

from rag_eval.paths import REPO_ROOT

SPEC_PATH = REPO_ROOT / "eval" / "config" / "red-team-gate.json"
DOMAIN_WORDS_PATH = REPO_ROOT / "scripts" / "ci" / "identifier-domain-words.json"

__all__ = ["BenignLookalikeItem", "GateLookalikes"]


@dataclass(frozen=True)
class DomainWords:
    words: frozenset[str]
    phrases: tuple[str, ...]


def load_lookalike_spec(path: Path = SPEC_PATH) -> GateLookalikes:
    raise NotImplementedError


def read_lookalikes(path: Path) -> list[BenignLookalikeItem]:
    return []


def has_structure(kind: str, text: str) -> bool:
    return False


def domain_words_in(text: str, domain_words: DomainWords) -> list[str]:
    return []


def check_lookalikes(items: list[BenignLookalikeItem], spec: GateLookalikes, domain_words: DomainWords) -> list[str]:
    return []


def cmd_lookalikes(args: argparse.Namespace) -> int:
    return 2
