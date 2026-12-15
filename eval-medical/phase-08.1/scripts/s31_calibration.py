"""Plan 08.1-31, G31-7: refusal calibration, cross-fitted on the dev split, measured and not applied (numbers only).

Usage (from eval/): uv run python ../eval-medical/phase-08.1/scripts/s31_calibration.py <out dir> <golden dev320>
Writes nothing outside stdout; never touches eval/config/refusal-thresholds.json.
"""
import hashlib
import json
import pathlib
import sys

from rag_eval.calibrate.refusal import (
    CALIBRATION_PATH, RerankerIdentity, collect_rows, fit_similarity_floor, fit_threshold_capped,
)
from rag_eval.golden_io import load_golden
from rag_sidecar.contracts.eval_run import RagTrace
from rag_sidecar.contracts.retrieval import RefusalCalibrationConfig

O = pathlib.Path(sys.argv[1])
golden = load_golden(pathlib.Path(sys.argv[2]))
by_id = {g.id: g for g in golden}
config = RefusalCalibrationConfig.model_validate(json.loads(pathlib.Path(CALIBRATION_PATH).read_text()))
mins = config.dev_minimums.live
CAP = 0.05

def traces(label):
    return [RagTrace.model_validate_json(l) for l in (O / label / "traces.jsonl").read_text().splitlines() if l.strip()]

def unit(item):
    if item.answerable and item.gold_evidence:
        return "doc:" + (item.gold_evidence[0].document or item.id)
    return "id:" + item.id

def fold(item):
    return int(hashlib.sha256(f"20261204:{unit(item)}".encode()).hexdigest()[:8], 16) % 5

def read(label, model):
    T = traces(label)
    rows, excluded = collect_rows(T, golden, RerankerIdentity(provider="voyage", model=model))
    r0 = rows[0] if rows else None
    if r0:
        print(f"calibration {label} cell: {r0.key.replace(' ', '')} tokenizer_version={r0.tokenizer_version} rerank_text_version={r0.rerank_text_version}")
    fitted, fa, fr = 0, 0, 0
    na_n = sum(1 for r in rows if not r.answerable); an_n = sum(1 for r in rows if r.answerable)
    for k in range(5):
        train = [r for r in rows if fold(by_id[r.item_id]) != k]
        test = [r for r in rows if fold(by_id[r.item_id]) == k]
        a = [r.score for r in train if r.answerable]; n = [r.score for r in train if not r.answerable]
        if len(a) < mins.answerable or len(n) < mins.no_answer:
            continue
        fit = fit_threshold_capped(a, n, CAP)
        if fit is None:
            continue
        fitted += 1
        fa += sum(1 for r in test if not r.answerable and r.score >= fit.threshold)
        fr += sum(1 for r in test if r.answerable and r.score < fit.threshold)
    ids = {r.item_id for r in rows}
    T_in = [t for t in T if t.item_id in ids]
    ifa = sum(1 for t in T_in if not by_id[t.item_id].answerable and not t.refused)
    ifr = sum(1 for t in T_in if by_id[t.item_id].answerable and t.refused)
    print(f"calibration {label} folds fitted: {fitted} of 5")
    print(f"calibration {label} simulated: false_answers={fa} of {na_n} false_refusals={fr} of {an_n}")
    print(f"calibration {label} in force: false_answers={ifa} of {na_n} false_refusals={ifr} of {an_n}")
    a = [r.score for r in rows if r.answerable]; n = [r.score for r in rows if not r.answerable]
    if len(a) < mins.answerable or len(n) < mins.no_answer:
        full = "insufficient_data"
    else:
        f = fit_threshold_capped(a, n, CAP)
        full = "cap_not_met" if f is None else "fitted"
        if f is not None:
            print(f"calibration {label} full fit threshold (number file): {f.threshold:.4f}")
    print(f"calibration {label} full fit: {full}")
    if fitted < 5:
        rd = "not read"
    else:
        rd = "improves" if fa <= CAP * na_n and (ifr / an_n - fr / an_n) > 0.020 else "does not improve"
    print(f"calibration {label} reading: {rd}")
    return excluded

ex = read("S2-REF.1", "rerank-3")
read("S2-VOYL", "rerank-3-lite")
print("calibration S2-LOC: not applicable (relative scores)")
floor = fit_similarity_floor(traces("S2-REF.1"), golden, config, environment="live")
print(f"similarity floor fit status: {floor.status}")
print(f"split_mismatch rows: {ex.get('split_mismatch', 0)}")
print("excluded (all reasons):", json.dumps(ex))
