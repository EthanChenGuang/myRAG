"""Schema validation of every file under configs/ (no eval run). Usage: cd eval && uv run --frozen python <this> <configs dir>."""
import hashlib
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
REVIEW = "golden-review.medical.json"  # the review configuration of G27-1; absent until amendment paragraph 38 adds it
DRAFT = "draft.medical.json"  # the draft configuration of plan 08.1-28; absent until amendment paragraph 56 adds it
arm_files = sorted(p for p in d.glob("*.json") if p.name not in {"gate-population.medical.json", "noise.medical.json", FINETUNE, REVIEW, DRAFT})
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

# V1b (gates amendment paragraph 67): REF-B with only BM25 lexical scoring added, to separate the latency of BM25 from
# that of the language settings V1 also changes.
v1b = RegressionRunConfig.model_validate_json((d / "v1b-bm25-refb.json").read_text()).env
v1b_diff = {k: v for k, v in v1b.items() if ref_b.env.get(k) != v}
assert v1b_diff == {"RAG_LEXICAL_SCORING": "bm25", "RAG_LEXICAL_BM25_B": "0.75", "RAG_LEXICAL_BM25_K1": "1.2"}, v1b_diff
assert all(k in v1b for k in ref_b.env)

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

# The review configuration of G27-1 (amendment paragraph 38, owner decision D-57): the repository's
# eval/config/golden-review.json with the registered values of plan 08.1-27 entered, and nothing else changed. The judge
# ids are those the gates offer for each key (definition "Cross-review", G24-6); each judge's limit is the one the gates
# give for its id inside the caps of checkpoint C-X5 (XREV-A 45.00, XREV-R 15.00); the router judge carries the
# provider policy of G24-4 with one standard upstream of its vendor.
review = None
if (d / REVIEW).exists():
    from rag_sidecar.contracts.golden_review import GoldenReviewConfig

    mine = json.loads((d / REVIEW).read_text())
    repo = json.loads(pathlib.Path("config/golden-review.json").read_text())
    review = GoldenReviewConfig.model_validate(mine)
    assert set(mine) == set(repo), REVIEW
    assert {k: mine[k] for k in ("schema_version", "near_duplicate_threshold", "max_concurrency")} == {
        k: repo[k] for k in ("schema_version", "near_duplicate_threshold", "max_concurrency")
    }, REVIEW
    J_A = {"claude-fable-5-2": 26.0}
    J_B = {"claude-opus-5-5": 13.0, "claude-sonnet-5-5": 7.0}
    J_G = {  # id: (vendor, limit, the standard upstreams of that vendor)
        "google/gemini-3.1-pro-preview": ("google", 15.0, ("google-vertex", "google-ai-studio")),
        "google/gemini-3.8-flash": ("google", 5.0, ("google-vertex", "google-ai-studio")),
        "openai/gpt-5.6-terra": ("openai", 15.0, ("openai",)),
    }
    CEILING = 16000
    SEED = 20261202
    judges = {j.key: j for j in review.judges}
    assert [j.key for j in review.judges] == ["J-A", "J-B", "J-G"], REVIEW
    priced = lambda price: all(type(v) in (int, float) and v > 0 for v in (price.input_usd_per_mtok, price.output_usd_per_mtok))
    # Amendment paragraph 56 (plan 08.1-28, owner's answer of 2026-12-08, target 500): the same judges and translator with
    # the limits inside the caps XEXP-A 78.00 and XEXP-R 22.00, cumulative over plan 08.1-28's run directory. Either the
    # limits of plan 08.1-27 (caps 45.00 and 15.00) or these stand, all four together.
    XEXP = {"J-A": ("claude-fable-5-2", 37.0), "J-B": ("claude-opus-5-5", 19.0), "J-G": ("google/gemini-3.1-pro-preview", 22.0), "translator": 6.0}
    xexp = all((judges[k].model, judges[k].budget_usd) == XEXP[k] for k in ("J-A", "J-B", "J-G")) and review.translator.budget_usd == XEXP["translator"]
    for key, offered in (("J-A", J_A), ("J-B", J_B)):
        j = judges[key]
        assert j.vendor == "anthropic" and j.route == "anthropic_direct" and j.batch is True, key
        assert j.model in offered and (xexp or j.budget_usd == offered[j.model]), key
        assert j.reasoning_effort == "high" and j.temperature is None and j.seed is None, key
        assert j.max_output_tokens == CEILING and priced(j.price), key
    assert judges["J-A"].model != judges["J-B"].model, REVIEW
    g = judges["J-G"]
    assert g.model in J_G and g.route == "openrouter" and g.batch is False, "J-G"
    vendor, limit, upstreams = J_G[g.model]
    assert g.vendor == vendor != "anthropic" and (xexp or g.budget_usd == limit) and priced(g.price), "J-G"
    assert len(g.provider_order) == 1 and g.provider_order[0] in upstreams, "J-G"
    assert (g.data_collection, g.allow_fallbacks, g.require_parameters, g.zdr) == ("deny", False, True, False), "J-G"
    assert g.reasoning_effort == "medium", "J-G"
    assert (g.temperature, g.seed) in ((None, None), (0, SEED)), "J-G"
    assert g.max_output_tokens == repo["judges"][2]["max_output_tokens"], "J-G"
    assert sum(1 for j in review.judges if j.vendor == "anthropic") == 2, REVIEW
    t = review.translator
    assert (t.route, t.model, t.target_languages) == ("anthropic_direct", "claude-opus-5-5", ["zh", "en"]) and (xexp or t.budget_usd == 5.0), "translator"
    assert t.max_output_tokens == repo["translator"]["max_output_tokens"] and priced(t.price), "translator"
    caps = (78.0, 22.0) if xexp else (45.0, 15.0)
    assert judges["J-A"].budget_usd + judges["J-B"].budget_usd + t.budget_usd <= caps[0] and g.budget_usd <= caps[1], REVIEW
    prompts_dir = pathlib.Path("src/rag_eval/golden_review/prompts")
    for field, name in (("judge_system_sha256", "judge_system.txt"), ("rubric_sha256", "rubric.txt"), ("translate_system_sha256", "translate_system.txt")):
        assert getattr(review.prompts, field) == hashlib.sha256((prompts_dir / name).read_bytes()).hexdigest(), field
    assert review.prompts.version == repo["prompts"]["version"], REVIEW
    assert mine["candidates"] == {"pool_top_k": 5, "lexical_top_k": 3, "cap": 8}, REVIEW
    assert mine["consensus"] == {
        "rule": "unanimous",
        "min_valid_verdicts": 3,
        "max_attempts": 3,
        "only_split": "dev",
        "audit_strata": {"no_answer": 10, "multi_span": 10, "other": 20},
        "audit_seed": SEED,
        "audit_needed": 30,
        "audit_pass_share": 0.05,
        "audit_second_share": 0.125,
        "audit_second_size": 40,
        "audit_second_needed": 60,
        "audit_second_pass_share": 0.075,
        "drop_audit_size": 10,
        "drop_audit_needed": 8,
        "drop_audit_fail_share": 0.3,
        "uncounted_proposer_on_fix": True,
        "drafter_vendor": "anthropic",
        "min_independent_accepts": 1,
        "correlation_kappa_margin": 0.2,
    }, REVIEW

# The common-term cutoff of plan 08.1-34 (section G34, decision D-60), once its registration paragraph has added
# configs/cutoff/: cut-ref is s1-ref-site plus two keys; each cutoff arm is cut-ref but for the four cutoff keys; the
# three files under cutoff/ carry exactly the registered values. Plain JSON reads: no product contract.
CUT = d / "cutoff"
if CUT.exists():
    s1 = json.loads((d / "s1-ref-site.json").read_text())
    ref = json.loads((d / "cut-ref.json").read_text())
    assert ref["env"] == {**s1["env"], "RAG_LEXICAL_SCORING": "ts_rank_cd", "RAG_LEXICAL_DF_CUTOFF": "off"}, "cut-ref.json"
    assert ref["name"] == "cut-ref" and ref["overrides"] == {}, "cut-ref.json"
    CUT_KEYS = ("RAG_LEXICAL_DF_CUTOFF", "RAG_LEXICAL_DF_CUTOFF_SHARE", "RAG_LEXICAL_DF_CUTOFF_KEEP", "RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS")
    for stem, share in (("cut-010", "0.10"), ("cut-020", "0.20"), ("cut-030", "0.30")):
        arm = json.loads((d / f"{stem}.json").read_text())
        assert arm["name"] == stem and arm["overrides"] == {}, stem
        assert {k: v for k, v in arm["env"].items() if k not in CUT_KEYS} == {k: v for k, v in ref["env"].items() if k not in CUT_KEYS}, stem
        assert {k: arm["env"].get(k) for k in CUT_KEYS} == dict(zip(CUT_KEYS, ("on", share, "2", "1000"))), stem
        assert json.loads((d / "harness" / f"{stem}.json").read_text()) == {"name": stem}, stem
    assert json.loads((d / "harness" / "cut-ref.json").read_text()) == {"name": "cut-ref"}, "harness/cut-ref.json"
    assert sorted(p.name for p in CUT.iterdir()) == ["bench.json", "decision.json", "fixture-comparison.json"], "cutoff/"

    spec = json.loads((CUT / "fixture-comparison.json").read_text())
    assert (spec["schema_version"], spec["phase"], spec["plan"], spec["variant"]) == (1, "08.1", "08.1-34", "lexical_df_cutoff")
    assert (spec["noise"], spec["budgets"]) == ("eval/config/noise.json", "eval/config/latency-budgets.json")
    assert spec["no_slice_drop_rule"] == {"version": 2, "min_gate_n": 10}
    assert spec["baselines"] == {"prechunked": "eval/baselines/fixture-baseline.json", "ingest": "eval/baselines/fixture-ingest-baseline.json"}
    assert spec["lexical_env"] == {"RAG_LEXICAL_SEARCH": "true"} and spec["off_env"] == {"RAG_LEXICAL_DF_CUTOFF": "off"}
    assert spec["on_env"] == {"RAG_LEXICAL_DF_CUTOFF": "on", "RAG_LEXICAL_DF_CUTOFF_KEEP": "2", "RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS": "0"}
    assert spec["share_key"] == "RAG_LEXICAL_DF_CUTOFF_SHARE" and spec["shares"] == {"main": "0.20", "report_only": ["0.10", "0.30"]}
    want = []
    for mode in ("prechunked", "ingest"):
        want += [(f"default-{mode}", None, mode, "absent", None), (f"lex-absent-{mode}", "eval/config/runs/v2-default.json", mode, "absent", None),
                 (f"lex-off-{mode}", "eval/config/runs/v2-default.json", mode, "off", None)]
        want += [(f"lex-on-{s}-{mode}", "eval/config/runs/v2-default.json", mode, "on", f"0.{s[1:]}") for s in ("010", "020", "030")]
    assert [(r["name"], r["base"], r["fixture_mode"], r["cutoff"], r["share"]) for r in spec["runs"]] == want, "fixture runs"
    g = spec["gates"]
    assert [(x["run"], x["baseline"]) for x in g["off_identity"]["baseline_runs"]] == [("default-prechunked", "prechunked"), ("default-ingest", "ingest")]
    assert [(x["run"], x["reference"]) for x in g["off_identity"]["off_pairs"]] == [("lex-off-prechunked", "lex-absent-prechunked"), ("lex-off-ingest", "lex-absent-ingest")]
    assert [x["run"] for x in g["wiring"]["main_runs"]] == ["lex-on-020-prechunked", "lex-on-020-ingest"]
    assert g["wiring"]["dropped_code"] == "lexical_common_terms_dropped"
    assert g["wiring"]["failing_codes"] == ["lexical_common_terms_unavailable", "lexical_common_terms_small_corpus"]
    assert len(g["paired_report_only"]["pairs"]) == 6 and spec["readings"] == "wiring proof only (no verdict)"

    bench = json.loads((CUT / "bench.json").read_text())
    assert bench["corpus"]["sizes"] == [35000, 63000] and bench["corpus"]["generator"] == "scripts/rag/bench/lexical-scale-load.sql"
    q = bench["queries"]
    assert (q["count"], q["seed"], q["head"], q["middle"], q["tail"]) == (200, 20261208, {"tokens": 2, "share_above": 0.30},
        {"tokens": 1, "share_from": 0.05, "share_to": 0.20}, {"tokens": 3, "share_below": 0.01}), "bench queries"
    assert {k: bench["cutoff"][k] for k in ("main_share", "grid_shares", "keep", "min_chunks")} == {
        "main_share": "0.20", "grid_shares": ["0.10", "0.30"], "keep": 2, "min_chunks": 1000}, "bench cutoff"
    assert bench["gather"]["G50K"]["rag.lexical_gather_limit"] == 50000 and bench["gather"]["G0"]["rag.lexical_gather_limit"] is None
    assert bench["timing"] == {"warmup": 1, "timed": 5, "per_query": "median", "summary": ["p50", "p95"], "unit": "ms"}
    assert bench["overlap"] == {"top": 10, "against": "off"} and bench["reading"] == "report only"
    assert bench["labels"] == [f"B{s}-{leg}-{gl}" for s in (35, 63) for leg in ("TSR", "BM25") for gl in ("G0", "G50K")], "bench labels"

    dec = json.loads((CUT / "decision.json").read_text())
    assert dec["main_arm"] == {"label": "CUT-020", "file": "cut-020.json", "share": "0.20", "keep": 2, "min_chunks": 1000}
    assert [a["label"] for a in dec["report_only_arms"]] == ["CUT-010", "CUT-030"]
    assert dec["reference"]["runs"] == ["CUT-REF.1", "CUT-REF.2", "CUT-REF.3"] and dec["reference"]["file"] == "cut-ref.json"
    assert dec["population"] == {"items": 320, "answerable": 266, "no_answer": 54, "sample": 20}
    assert (dec["band"], dec["noise"], dec["slice_min_items"], dec["search_p95_ratio_max"]) == (0.020, "configs/noise.medical.json", 30, 0.90)
    assert dec["metrics"] == ["recall_at_5", "recall_at_10", "mrr", "correct_refusal_rate", "false_refusal_rate"]
    assert dec["latency"] == {"figure": "latency.retrieval_total", "budget_p50_ms": 1000, "budget_p95_ms": 2000, "allowance_p50_ms": 0, "allowance_p95_ms": 0}
    a = dec["answer_reading"]
    assert (a["subset"]["items"], a["subset"]["answerable"], a["subset"]["no_answer"], a["subset"]["seed"]) == (80, 64, 16, 20261208)
    assert a["cost_probe"] == {"items": 20, "answerable": 16, "no_answer": 4} and a["projection_items"] == 160
    assert (a["judge_file"], a["metric"], a["metric_band"], a["invalid_citation_rate_band"]) == ("eval/config/judge.json", "judge_answer_correctness", 0.020, 0.020)
    assert a["bootstrap"] == {"seed": 20261123, "resamples": 10000} and a["citations"] is True
    assert dec["no_kinds_order"] == ["search health", "slice", "shown worse", "latency", "search latency not improved", "answer quality"]
    assert dec["not_read_reasons"] == ["no baseline", "invalid run", "no run", "no answer reading"]
    assert (dec["proposed_cap_usd"], dec["report_only_cap_usd"], dec["fixture_min_chunks"]) == (5.00, 6.50, 0)
    assert dec["medical_values"] == dict(zip(CUT_KEYS, ("on", "0.20", "2", "1000")))

# The bounded BM25 leg of plan 08.1-40 (section G40, label BM25LAT): v1c-bm25-bounded carries V1b's application values
# byte for byte but for its name (candidates A and A2 change a database row only); v1c-bm25-cut020 is v1c plus the four
# cutoff values of cut-020 (candidates B and A+B); bm25lat/ holds exactly the decision file and the owner-desk read.
LAT = d / "bm25lat"
if LAT.exists():
    v1b_text = (d / "v1b-bm25-refb.json").read_text()
    assert (d / "v1c-bm25-bounded.json").read_text() == v1b_text.replace('"name": "v1b-bm25-refb"', '"name": "v1c-bm25-bounded"'), "v1c-bm25-bounded.json"
    v1c = json.loads((d / "v1c-bm25-bounded.json").read_text())
    c20 = json.loads((d / "v1c-bm25-cut020.json").read_text())
    LAT_CUT = ("RAG_LEXICAL_DF_CUTOFF", "RAG_LEXICAL_DF_CUTOFF_SHARE", "RAG_LEXICAL_DF_CUTOFF_KEEP", "RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS")
    cut020_env = json.loads((d / "cut-020.json").read_text())["env"]
    assert c20["name"] == "v1c-bm25-cut020" and c20["overrides"] == v1c["overrides"], "v1c-bm25-cut020.json"
    assert c20["env"] == {**v1c["env"], **{k: cut020_env[k] for k in LAT_CUT}}, "v1c-bm25-cut020.json"
    assert {k: c20["env"][k] for k in LAT_CUT} == dict(zip(LAT_CUT, ("on", "0.20", "2", "1000"))), "v1c-bm25-cut020.json"
    for stem in ("v1c-bm25-bounded", "v1c-bm25-cut020"):
        assert json.loads((d / "harness" / f"{stem}.json").read_text()) == {"name": stem, "overrides": {"rerank_model": "rerank-3"}}, stem
    assert sorted(p.name for p in LAT.iterdir()) == ["decision.json", "owner-desk-read.sql"], "bm25lat/"
    sql = (LAT / "owner-desk-read.sql").read_text()
    body = [x.strip() for x in sql.splitlines() if x.strip() and not x.strip().startswith("--")]
    assert body[0] == "BEGIN ISOLATION LEVEL READ COMMITTED;" and body[-1] == "ROLLBACK;", "owner-desk-read.sql: one transaction"
    code = "\n".join(body)
    outside_do = code.split("DO $bm25lat$", 1)[0] + code.split("$bm25lat$;", 1)[1]
    assert "SET TRANSACTION READ ONLY;" in body and not re.search(r"^(COMMIT|END)( WORK| TRANSACTION)?;$", code, re.M | re.I), "owner-desk-read.sql: no COMMIT"
    assert not re.search(r"\b(ALTER|INSERT|UPDATE|DELETE|TRUNCATE|GRANT|REVOKE|CREATE|DROP|COPY)\b", outside_do, re.I), "owner-desk-read.sql: S1, S3 to S5 read only"
    dec = json.loads((LAT / "decision.json").read_text())
    assert (dec["schema_version"], dec["phase"], dec["plan"], dec["rule"], dec["label"]) == (1, "08.1", "08.1-40", "G40", "BM25LAT")
    assert [(c["order"], c["id"], c["cell"], c["arm"], c["runtime_row"]) for c in dec["candidates"]] == [
        (1, "A", "3_bm25_fp_cap", "v1c-bm25-bounded.json", {"key": "bm25_first_pass_limit", "value": "1"}),
        (2, "A2", "4_bm25_fp_2000", "v1c-bm25-bounded.json", {"key": "bm25_first_pass_limit", "value": "2000"}),
        (3, "B", "6_bm25_unset_cut020", "v1c-bm25-cut020.json", None),
        (4, "A+B", "7_bm25_fp_cap_cut020", "v1c-bm25-cut020.json", {"key": "bm25_first_pass_limit", "value": "1"})], "candidates"
    ch = dec["choice"]
    assert (ch["statistic"], ch["warmup_calls"], ch["timed_calls"], ch["ts_cell"], ch["unset_cell"]) == ("median", 1, 5, "1_ts_rank_cd", "2_bm25_unset")
    assert (ch["W"], ch["M"], ch["none_line"]) == ({"max_ratio_to_ts": 2.0, "max_ratio_to_unset": 0.5}, {"max_ratio_to_ts": 2.0}, "BM25LAT chosen: none")
    assert dec["run_preconditions"]["effective_config_hash_A_A2"] == "37eef1396b84c39876372eee0286fa6931c84ead1d073c32b3415f1594fa7c39"
    e = dec["eligibility"]
    assert (e["recall_at_10_vs_ref_b"], e["v1b_recall_at_10"], e["recall_at_10_margin"], e["recall_at_10_min"]) == ("shown better", 0.757, 0.010, 0.747)
    assert e["paired_recall_at_10_vs_v1b_not"] == "shown worse" and e["refusals_equal_v1b"] == {"correct_refusal_rate": 0.648, "false_refusal_rate": 0.109}
    assert (e["search_stage_ratio"], e["ref_b_search_stage_upper_ms"]) == (1.3, {"p50": 406, "p95": 761})
    assert (e["search_stage_p50_max_ms"], e["search_stage_p95_max_ms"], e["retrieval_p95_max_ms"]) == (528, 989, 2000)
    assert e["search_stage_p50_max_ms"] == round(1.3 * 406) and e["search_stage_p95_max_ms"] == round(1.3 * 761)
    assert e["retrieval_p50_report_only"] == {"ref_b_ms": [1105, 1146], "budget_ms": 1000}
    pr = dec["proposals"]
    assert pr["C"] == {"index": "idx_document_chunks_lexical_tenant_profile", "migration": "1045", "w_gather_over_own_matches_min": 1.3}
    assert pr["E"] == {"minuend": "3_bm25_fp_cap", "subtrahend": "5_bm25_fp_cap_cand100", "share_of_minuend_min": 0.40}
    assert dec["population"] == {"golden": "v1", "items": 476, "golden_sha256": "a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0"}
    assert dec["money"] == {"proposed_cap_usd": 1.00, "estimate_usd": 0.82, "runs": 1}
    assert dec["medical_cut020_values"] == {k: cut020_env[k] for k in LAT_CUT}

# The draft configuration of plan 08.1-28 (amendment paragraph 56): the repository's eval/config/draft.json with exactly
# the differences below; the model is the id the fine-tune configuration registered under D-47 (it accepts the tool's
# forced tool call), read again on the provider's page on 2026-12-08.
if (d / DRAFT).exists():
    from rag_eval.draft.config import DraftConfig

    mine = json.loads((d / DRAFT).read_text())
    repo = json.loads(pathlib.Path("config/draft.json").read_text())
    DraftConfig.model_validate(mine)
    CHANGED = {
        "languages": ["it"],
        "claude_share": 1.0,
        "claude_model": "claude-sonnet-5",
        "max_tokens": 16000,
        "min_items": 8,
        "max_items": 200,
        "claude_categories": ["general", "exact_term", "compound", "table", "no_answer"],
    }
    assert set(mine) == set(repo) | set(CHANGED), DRAFT
    assert {k: v for k, v in mine.items() if k not in CHANGED} == {k: v for k, v in repo.items() if k not in CHANGED}, DRAFT
    assert {k: mine[k] for k in CHANGED} == CHANGED, DRAFT

harness = sorted((d / "harness").glob("*.json"))
for p in harness:
    raw = json.loads(p.read_text())
    assert set(raw) <= {"name", "overrides"}, p.name  # env-less: a live run refuses a non-empty env
    assert raw["name"] == p.stem and NAME_RE.match(raw["name"]), p.name
    RetrievalOverrides.model_validate(raw.get("overrides", {}))
print(f"arm_files={len(arm_files)} harness_files={len(harness)} review_config={int(review is not None)}")
print("ok")
