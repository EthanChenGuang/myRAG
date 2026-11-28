"""Schema validation of every file under configs/ (no eval run). Usage: cd eval && uv run --frozen python <this> <configs dir>."""
import json
import pathlib
import re
import sys

from rag_eval.regression import load_incumbent
from rag_sidecar.contracts.baseline import NoiseConfig
from rag_sidecar.contracts.feedback_loop import GatePopulationConfig
from rag_sidecar.contracts.release import RegressionRunConfig
from rag_sidecar.contracts.retrieval import RetrievalOverrides

d = pathlib.Path(sys.argv[1])
NAME_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{0,63}$")

arm_files = sorted(p for p in d.glob("*.json") if p.name not in {"gate-population.medical.json", "noise.medical.json"})
for p in arm_files:
    cfg = RegressionRunConfig.model_validate_json(p.read_text())
    assert cfg.name == p.stem, p.name
GatePopulationConfig.model_validate_json((d / "gate-population.medical.json").read_text())
noise = NoiseConfig.model_validate_json((d / "noise.medical.json").read_text())
repo_noise = NoiseConfig.model_validate_json(pathlib.Path("config/noise.json").read_text())
assert noise.metrics == repo_noise.metrics and noise.floor == repo_noise.floor and noise.k == repo_noise.k
assert noise.gated_slice_prefixes == repo_noise.gated_slice_prefixes + ["category:"]

m0 = RegressionRunConfig.model_validate_json((d / "m0-default.json").read_text()).env
inc = load_incumbent().env
assert {k: v for k, v in m0.items() if inc.get(k) != v} == {"RAG_BEHAVIOR_MODE": "strict"} and all(k in m0 for k in inc)

ref_b = RegressionRunConfig.model_validate_json((d / "ref-b-general-production.json").read_text())
diff = {k: v for k, v in ref_b.env.items() if m0.get(k) != v}
assert diff == {
    "RAG_PIPELINE": "v2",
    "RAG_LEXICAL_SEARCH": "true",
    "RAG_RERANKER": "voyage",
    "RAG_SUPPORTED_LANGUAGES": "en,zh",
    "RAG_PRIMARY_LANGUAGE": "en",
}, diff
assert all(k in ref_b.env for k in m0)

harness = sorted((d / "harness").glob("*.json"))
for p in harness:
    raw = json.loads(p.read_text())
    assert set(raw) <= {"name", "overrides"}, p.name  # env-less: a live run refuses a non-empty env
    assert raw["name"] == p.stem and NAME_RE.match(raw["name"]), p.name
    RetrievalOverrides.model_validate(raw.get("overrides", {}))
print(f"ok arm_files={len(arm_files)} harness_files={len(harness)}")
