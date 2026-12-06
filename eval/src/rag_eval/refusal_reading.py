"""Refusal readings (quick 261206-f2r): `o1` and `label_only_v1`, registered in eval/config/refusal-reading.json."""

import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool

from rag_eval.paths import REPO_ROOT
from rag_eval.refusal_text import is_refusal_answer

REFUSAL_READING_PATH = REPO_ROOT / "eval" / "config" / "refusal-reading.json"
RefusalReading = Literal["o1", "label_only_v1"]
TextRefusal = Literal["exact", "label_only"]


class RefusalReadingConfig(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    bare_label: StrictBool
    decided: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    decision: str = Field(min_length=1)
    items: Literal["unanswerable", "all"]
    label_key: str = Field(min_length=1)
    reading: RefusalReading
    schema_version: Literal[1]
    units: Literal["one", "every"]


def load_refusal_reading(path: Path | None = None) -> RefusalReadingConfig:
    source = path or REFUSAL_READING_PATH
    return RefusalReadingConfig.model_validate(json.loads(source.read_text(encoding="utf-8")))


def active_refusal_reading() -> RefusalReading:
    return load_refusal_reading().reading


def is_label_only_decline(
    answer: str | None,
    language: str,
    question_texts: list[str],
    *,
    has_citations: bool,
    config: RefusalReadingConfig,
) -> bool:
    return False


def text_refusal(
    answer: str | None,
    language: str,
    question_texts: list[str],
    *,
    has_citations: bool,
    reading: RefusalReading,
    config: RefusalReadingConfig | None,
) -> TextRefusal | None:
    if is_refusal_answer(answer, language):
        return "exact"
    return None
