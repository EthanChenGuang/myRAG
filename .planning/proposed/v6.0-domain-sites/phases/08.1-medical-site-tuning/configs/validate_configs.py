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

FINETUNE = "finetune.medical.json"  # the fine-tune tool configuration of G15-0; absent until an amendment adds it
arm_files = sorted(p for p in d.glob("*.json") if p.name not in {"gate-population.medical.json", "noise.medical.json", FINETUNE})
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

# General production's two security values, relayed on 2026-11-29 (gates amendment of that date).
SECURITY = {"RAG_CONTEXT_TAGGING": "true", "RAG_INJECTION_CHECK": "drop"}
assert m0["RAG_CONTEXT_TAGGING"] == "false" and m0["RAG_INJECTION_CHECK"] == "off"  # REF-A stays the shipped defaults

# Expected difference of REF-B from M0. A value the owner desk corrects (G02-4) is changed here by the same amendment.
ref_b = RegressionRunConfig.model_validate_json((d / "ref-b-general-production.json").read_text())
diff = {k: v for k, v in ref_b.env.items() if m0.get(k) != v}
assert diff == {
    "RAG_PIPELINE": "v2",
    "RAG_LEXICAL_SEARCH": "true",
    "RAG_RERANKER": "voyage",
    "RAG_SUPPORTED_LANGUAGES": "en,zh,it",
    "RAG_PRIMARY_LANGUAGE": "en",
    "RAG_INGEST_PIPELINE": "unified",  # owner desk value under N10 (amendment of 2026-11-30)
    **SECURITY,
}, diff
assert all(k in ref_b.env for k in m0)

# Every arm file (v*, l*) and every component group (c-*) carries the two security values REF-B has.
guarded = [p for p in arm_files if re.match(r"^(?:[vl][0-9]|c-)", p.name)]
assert len(guarded) >= 11, [p.name for p in guarded]
for p in guarded:
    env = RegressionRunConfig.model_validate_json(p.read_text()).env
    assert {k: env.get(k) for k in SECURITY} == SECURITY, p.name

# V0 differs from REF-B only in the language settings; the three other keys write out values REF-B has by default.
v0 = RegressionRunConfig.model_validate_json((d / "v0-it-base.json").read_text()).env
v0_diff = {k: v for k, v in v0.items() if ref_b.env.get(k) != v}
assert v0_diff == {
    "RAG_SUPPORTED_LANGUAGES": "it",
    "RAG_PRIMARY_LANGUAGE": "it",
    "RAG_DOC_TRANSLATION": "off",
    "RAG_QUERY_TRANSLATE": "false",
    "RAG_RERANK_TIER_CHAT": "quality",
}, v0_diff
assert all(k in v0 for k in ref_b.env)

# The control DEP (gates amendment paragraph 29, owner decision D-53): the medical deployment as the inventory of plan
# 08.1-02 recorded it. It carries V0's keys and differs from V0 in four values: the two of the backbone (no lexical leg,
# no reranker) and the two security values, which the deployment has at their defaults. No override. It is a control and
# no arm of a family: the two security values of REF-B are not asked of it, and no combined arm is built on it.
dep = RegressionRunConfig.model_validate_json((d / "dep-site-recorded.json").read_text())
dep_diff = {k: v for k, v in dep.env.items() if v0.get(k) != v}
assert dep_diff == {
    "RAG_LEXICAL_SEARCH": "false",
    "RAG_RERANKER": "none",
    "RAG_CONTEXT_TAGGING": "false",
    "RAG_INJECTION_CHECK": "off",
}, dep_diff
assert set(dep.env) == set(v0) and dep.overrides == {}, "dep-site-recorded.json"
assert json.loads((d / "harness" / "dep-site-recorded.json").read_text()) == {"name": "dep-site-recorded"}

# A combined arm file (G13-1) holds only keys and values of its family's base file or of a component group.
groups = [RegressionRunConfig.model_validate_json((d / f"c-{n}.json").read_text()).env for n in ("bm25", "attr-filter", "terms")]
for family in ("v", "l"):
    combined = d / f"{family}9-combined.json"
    if combined.exists():
        base = RegressionRunConfig.model_validate_json((d / f"{family}0-it-base.json").read_text())
        cfg = RegressionRunConfig.model_validate_json(combined.read_text())
        allowed = set(base.env.items()).union(*(g.items() for g in groups))
        assert set(cfg.env.items()) <= allowed and all(k in cfg.env for k in base.env), combined.name
        assert cfg.overrides == base.overrides, combined.name

# The fine-tune tool configuration (G15-0), once an amendment has added it: the repository's file with the token prices
# of its generator and its judge filled in, and nothing else changed beside the three differences named below.
if (d / FINETUNE).exists():
    from rag_sidecar.contracts.finetune import FinetuneConfig

    mine = json.loads((d / FINETUNE).read_text())
    repo = json.loads(pathlib.Path("config/finetune.json").read_text())
    FinetuneConfig.model_validate(mine)
    # Gates amendment paragraph 20 (decision D-44): the tools force a tool call (eval/src/rag_eval/finetune/llm.py), and the
    # provider's documentation, read on 2026-11-30, says the repository's configured model answers a forced tool call with
    # an error. The registered file therefore names either the repository's model for both roles, or, for both roles,
    # the one model below: the same provider, the same egress row (E6), prices in the research table. Nothing else differs.
    MODELS = ("generator_model", "judge_model")
    ALTERNATIVE = "claude-sonnet-5"
    # Gates amendment paragraph 23 (owner decision D-49): the output ceiling of a request, `generation.max_tokens`, reads
    # the repository's value or the one value below. The tools pass it to the provider as `max_tokens` and read it nowhere
    # else (eval/src/rag_eval/finetune/llm.py): no batch, estimate, cache key or prompt depends on it. Every other key of
    # `generation`, `batch_chars` included, equals the repository's.
    CEILING = 16000
    # Gates amendment paragraph 24 (owner decision D-50): the number of requests the tools keep in flight at once, the
    # top-level key `max_concurrency`, is absent as in the repository's file (the tools then send one request at a time)
    # or reads the one value below. It is an execution setting (eval/src/rag_eval/finetune/concurrency.py): no batch,
    # estimate, cache key, prompt or request depends on it, and the tools' own configuration hash leaves it out.
    IN_FLIGHT = "max_concurrency"
    AT_ONCE = 4
    rest = lambda c: {k: v for k, v in c.items() if k not in ("prices", "generation", IN_FLIGHT) and k not in MODELS}
    cut = lambda c: {k: v for k, v in c["generation"].items() if k != "max_tokens"}
    assert rest(mine) == rest(repo), FINETUNE
    assert cut(mine) == cut(repo) and set(mine["generation"]) == set(repo["generation"]), FINETUNE
    assert type(mine["generation"]["max_tokens"]) is int, FINETUNE
    assert mine["generation"]["max_tokens"] in (repo["generation"]["max_tokens"], CEILING), FINETUNE
    assert mine.get(IN_FLIGHT) in (repo.get(IN_FLIGHT), AT_ONCE), FINETUNE
    assert IN_FLIGHT not in mine or type(mine[IN_FLIGHT]) is int, FINETUNE
    assert all(mine[k] == repo[k] for k in MODELS) or all(mine[k] == ALTERNATIVE for k in MODELS), FINETUNE
    assert set(mine["prices"]) == set(repo["prices"]), FINETUNE
    for role, value in mine["prices"].items():
        if role in ("generator", "judge"):
            assert set(value) == set(repo["prices"][role]) and all(type(v) in (int, float) and v > 0 for v in value.values()), role
        else:
            assert value == repo["prices"][role], role

harness = sorted((d / "harness").glob("*.json"))
for p in harness:
    raw = json.loads(p.read_text())
    assert set(raw) <= {"name", "overrides"}, p.name  # env-less: a live run refuses a non-empty env
    assert raw["name"] == p.stem and NAME_RE.match(raw["name"]), p.name
    RetrievalOverrides.model_validate(raw.get("overrides", {}))
print(f"ok arm_files={len(arm_files)} harness_files={len(harness)}")
