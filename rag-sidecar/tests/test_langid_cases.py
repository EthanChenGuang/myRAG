"""Detection cases through the real lid.176 model (Phase 6.2 D-18, research A2).

Runs only when the `langid` extra is installed and LANGID_MODEL_PATH names the model file; otherwise skipped.
Only cases whose expected source is the detector are scored; latency per call is measured against the 30 ms budget.
"""

import json
import os
import statistics
import time
from pathlib import Path

import pytest

from rag_sidecar.langid.service import LangidService

CASES = Path(__file__).resolve().parents[2] / "eval" / "fixtures" / "lang-detect" / "cases.jsonl"
BUDGET_MS = 30.0


def _model_path() -> str | None:
    path = (os.environ.get("LANGID_MODEL_PATH") or "").strip()
    return path if path and Path(path).is_file() else None


def _cases() -> list[dict]:
    return [json.loads(line) for line in CASES.read_text(encoding="utf-8").splitlines() if line.strip()]


@pytest.fixture(scope="module")
def service() -> LangidService:
    try:
        import fasttext  # type: ignore[import-not-found]  # noqa: F401
    except ImportError:
        pytest.skip("langid extra (fasttext-predict) is not installed")
    path = _model_path()
    if path is None:
        pytest.skip("LANGID_MODEL_PATH does not name a model file")
    return LangidService(path)


def test_detector_cases_through_the_real_model(service, record_property):
    cases = [case for case in _cases() if case["expected_source"] == "detector"]
    assert cases
    service.identify("warm up", list(cases[0]["enabled"]))
    latencies: list[float] = []
    misses: list[str] = []
    for case in cases:
        started = time.perf_counter()
        language, confidence = service.identify(case["text"], list(case["enabled"]))
        latencies.append((time.perf_counter() - started) * 1000)
        assert 0.0 <= confidence <= 1.0
        if language != case["expected_language"]:
            misses.append(case["id"])
    ordered = sorted(latencies)
    p50 = statistics.median(ordered)
    p95 = ordered[min(len(ordered) - 1, int(round(0.95 * (len(ordered) - 1))))]
    record_property("langid_p50_ms", round(p50, 3))
    record_property("langid_p95_ms", round(p95, 3))
    print(f"[Langid cases] n={len(cases)} misses={misses} p50_ms={p50:.3f} p95_ms={p95:.3f} budget_ms={BUDGET_MS}")
    assert not misses, misses
    assert p95 <= BUDGET_MS, p95
