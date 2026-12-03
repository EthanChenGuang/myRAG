"""Query vectors written by the TypeScript embed-queries are read by Python vectors_io with the same ids.

The fixture under tests/fixtures/finetune/query-vectors-raw is produced byte for byte by
tests/rag/finetune/embed-queries-raw.test.ts (raw rows keyed by query_id, a FinetunePair row by pair_id).
"""

from pathlib import Path

from rag_sidecar.contracts.finetune import RawSyntheticQuery as SidecarRawSyntheticQuery

from rag_eval.finetune.generate import RawSyntheticQuery
from rag_eval.finetune.vectors_io import read_query_vectors

REPO_ROOT = Path(__file__).resolve().parents[2]
FIXTURE = REPO_ROOT / "tests" / "fixtures" / "finetune" / "query-vectors-raw"


def test_python_reads_ts_query_vectors_with_query_and_pair_ids() -> None:
    vectors = read_query_vectors(FIXTURE, "s:default", "fixture-3", expected_dims=3)
    assert vectors.ids == ("rq1", "rq2", "rq3", "mp1")
    assert vectors.matrix.shape == (4, 3)
    assert vectors.index()["rq3"] == 2


def test_sidecar_raw_synthetic_query_matches_the_eval_row() -> None:
    assert SidecarRawSyntheticQuery.model_json_schema(mode="validation")["properties"] == RawSyntheticQuery.model_json_schema(
        mode="validation"
    )["properties"]
    assert SidecarRawSyntheticQuery.model_json_schema(mode="validation")["required"] == RawSyntheticQuery.model_json_schema(
        mode="validation"
    )["required"]
