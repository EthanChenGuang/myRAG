"""Loads the review configuration and compares each prompt file's SHA-256 with the pinned one (exit 5 on a difference)."""

import hashlib
from pathlib import Path

from pydantic import ValidationError
from rag_sidecar.contracts.golden_review import GoldenReviewConfig, canonical_sha256

from rag_eval.paths import REPO_ROOT

PROMPTS_DIR = Path(__file__).resolve().parent / "prompts"
DEFAULT_CONFIG = REPO_ROOT / "eval" / "config" / "golden-review.json"
PROMPT_FILES: dict[str, str] = {
    "judge_system_sha256": "judge_system.txt",
    "rubric_sha256": "rubric.txt",
    "translate_system_sha256": "translate_system.txt",
}


class ConfigError(ValueError):
    """The configuration is missing or does not validate."""


class PromptMismatch(ValueError):
    """A prompt file's SHA-256 differs from the one the configuration pins."""


def load_config(path: Path | str) -> GoldenReviewConfig:
    path = Path(path)
    try:
        raw = path.read_bytes()
    except OSError:
        raise ConfigError(f"configuration not readable: {path.name}") from None
    try:
        return GoldenReviewConfig.model_validate_json(raw)
    except ValidationError as exc:
        first = exc.errors()[0]
        where = ".".join(str(part) for part in first["loc"])
        raise ConfigError(f"configuration {path.name} is invalid at {where}: {first['msg']}") from None


def file_sha256(path: Path) -> str:
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def prompt_mismatches(config: GoldenReviewConfig, prompts_dir: Path = PROMPTS_DIR) -> list[str]:
    """Names of the prompt files whose SHA-256 is not the pinned one (a missing file counts as a difference)."""
    found: list[str] = []
    for field, name in PROMPT_FILES.items():
        path = prompts_dir / name
        if not path.is_file() or file_sha256(path) != getattr(config.prompts, field):
            found.append(name)
    return found


def check_prompts(config: GoldenReviewConfig, prompts_dir: Path = PROMPTS_DIR) -> None:
    mismatched = prompt_mismatches(config, prompts_dir)
    if mismatched:
        raise PromptMismatch("prompt file hash differs from the configuration: " + ", ".join(mismatched))


def read_prompt(name: str, prompts_dir: Path = PROMPTS_DIR) -> str:
    return (prompts_dir / name).read_text(encoding="utf-8")


def judge_prompt_sha256(config: GoldenReviewConfig) -> str:
    """The prompt hash a judge record carries: the version and the two judge prompt files, as pinned."""
    return canonical_sha256([config.prompts.version, config.prompts.judge_system_sha256, config.prompts.rubric_sha256])


def judge_system_text(prompts_dir: Path = PROMPTS_DIR) -> str:
    """The system prompt every judge receives: the judge prompt, then the rubric (both pinned by hash)."""
    return read_prompt("judge_system.txt", prompts_dir).strip() + "\n\n" + read_prompt("rubric.txt", prompts_dir).strip()
