"""fastText lid.176 predictor wrapper (Phase 6.2 D-18): lazy load, all labels, best enabled candidate.

The `fasttext` module comes from the optional `langid` extra (fasttext-predict); it is imported only on first use.
"""

from __future__ import annotations

import threading
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import Protocol

LABEL_PREFIX = "__label__"
MODEL_NAME = "fasttext-lid.176.ftz"
ALL_LABELS = -1


class LangidUnavailable(Exception):
    """The extra is not installed, the model path is unset or missing, or the model failed to load."""


class Predictor(Protocol):
    def __call__(self, text: str) -> Sequence[tuple[str, float]]: ...


def _load_fasttext(path: Path) -> Predictor:
    try:
        import fasttext  # type: ignore[import-not-found]
    except Exception as exc:
        raise LangidUnavailable("langid_extra_missing") from exc
    try:
        model = fasttext.load_model(str(path))
    except Exception as exc:
        raise LangidUnavailable("langid_model_load_failed") from exc

    def predict(text: str) -> Sequence[tuple[str, float]]:
        labels, scores = model.predict(text, k=ALL_LABELS, threshold=0.0)
        return list(zip(labels, (float(score) for score in scores), strict=False))

    return predict


def label_code(label: str) -> str:
    return label.removeprefix(LABEL_PREFIX).strip().lower()


def choose_candidate(
    predictions: Sequence[tuple[str, float]], candidates: Sequence[str]
) -> tuple[str | None, float]:
    """Highest-scoring label among the candidates; a label outside them is skipped (D-17)."""
    wanted = {code.lower(): code for code in candidates}
    best: tuple[str | None, float] = (None, 0.0)
    for label, score in predictions:
        code = wanted.get(label_code(label))
        if code is None:
            continue
        clamped = min(1.0, max(0.0, float(score)))
        if best[0] is None or clamped > best[1]:
            best = (code, clamped)
    return best


class LangidService:
    def __init__(
        self,
        model_path: str | None,
        loader: Callable[[Path], Predictor] = _load_fasttext,
        predictor: Predictor | None = None,
    ) -> None:
        self._path = Path(model_path) if model_path else None
        self._loader = loader
        self._predictor = predictor
        self._failed = False
        self._lock = threading.Lock()

    def available(self) -> bool:
        if self._predictor is not None:
            return True
        return not self._failed and self._path is not None and self._path.is_file()

    def _resolve(self) -> Predictor:
        if self._predictor is not None:
            return self._predictor
        with self._lock:
            if self._predictor is not None:
                return self._predictor
            if self._failed or self._path is None or not self._path.is_file():
                raise LangidUnavailable("langid_model_missing")
            try:
                self._predictor = self._loader(self._path)
            except LangidUnavailable:
                self._failed = True
                raise
            except Exception as exc:
                self._failed = True
                raise LangidUnavailable("langid_model_load_failed") from exc
            return self._predictor

    def identify(self, text: str, candidates: Sequence[str]) -> tuple[str | None, float]:
        predictor = self._resolve()
        flat = " ".join(text.split())
        if not flat:
            return None, 0.0
        try:
            predictions = predictor(flat)
        except Exception as exc:
            raise LangidUnavailable("langid_predict_failed") from exc
        return choose_candidate(predictions, candidates)
