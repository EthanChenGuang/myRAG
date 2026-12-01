import hashlib
import json
from pathlib import Path

import pytest
from rag_sidecar.contracts.query_additions import QueryAdditionsDecisionRecord
from rag_sidecar.contracts.report import EvalReport, ItemResult
from rag_sidecar.contracts.samples import build_samples

from rag_eval.compare import query_additions as qa
from rag_eval.compare.__main__ import main as compare_main

QUERY = "Which sample module reports status code QX-17?"
LETTERS = list("abcdefghi")
VOICE_KEY = "RAG_QUERY_VOICE_TRANSFORMS:translate"

REQUIRED_TESTS = [
    "tests/rag/query/glossary-translate.test.ts",
    "tests/rag/query/glossary-rewrite.test.ts",
    "tests/rag/ingest-translate-glossary.test.ts",
    "tests/rag/lang/detect-cases.test.ts",
    "tests/rag/lang/resolve-query-language.test.ts",
    "tests/rag/query/speculative.test.ts",
    "tests/rag/model-router.test.ts",
    "tests/rag/query/history-fallback.test.ts",
    "tests/whatsapp/history.test.ts",
    "tests/rag/scope/stage.test.ts",
]


def item(item_id: str, **update) -> dict:
    base = {
        "item_id": item_id,
        "language": "en",
        "category": "general",
        "split": "dev",
        "provenance": "synthetic_fixture",
        "answerable": True,
        "refused": False,
        "span_count": 1,
        "spans_hit_at_5": 1,
        "spans_hit_at_10": 1,
        "first_hit_rank": 1,
    }
    return ItemResult.model_validate({**base, **update}).model_dump(mode="json")


def subq(item_id: str, language: str, hits5: int, hits10: int, total: int = 2) -> dict:
    return item(
        item_id,
        language=language,
        category="scoped_compound",
        span_count=total,
        spans_hit_at_5=hits5,
        spans_hit_at_10=hits10,
        first_hit_rank=1 if hits10 else None,
        subq_total=total,
        subq_hit_at_5=hits5,
        subq_hit_at_10=hits10,
    )


def refusal_item(item_id: str, language: str, refused: bool) -> dict:
    return item(
        item_id,
        language=language,
        category="no_answer",
        answerable=False,
        refused=refused,
        span_count=0,
        spans_hit_at_5=0,
        spans_hit_at_10=0,
        first_hit_rank=None,
    )


def cross(item_id: str, language: str, evidence: str, hit: bool) -> dict:
    return item(
        item_id,
        language=language,
        category="cross_lingual",
        evidence_language=evidence,
        spans_hit_at_5=1 if hit else 0,
        spans_hit_at_10=1 if hit else 0,
        first_hit_rank=1 if hit else None,
    )


GENERAL = [item(f"{lang}-general-00{n}", language=lang) for lang in ("en", "it", "zh") for n in (1, 2)]
NO_ANSWER = [refusal_item(f"{lang}-no-answer-001", lang, refused=False) for lang in ("en", "it", "zh")]


def plan(variants=("original",), detection_source: str | None = None, language: str = "en") -> dict:
    payload = {
        "original": QUERY,
        "standalone": QUERY,
        "language": language,
        "gate": {"rewrite": True, "transforms": ["condense_history"], "reasons": ["R1"], "lang": language, "protected_tokens": []},
        "variants": [
            {"text": QUERY, "language": language, "kind": kind, "protected_ok": True, **({"sub_question_index": 0} if kind == "sub_question" else {})}
            for kind in variants
        ],
        "sub_questions": [],
        "skipped": [],
        "framework": "llamaindex",
    }
    if detection_source is not None:
        payload["language_detection"] = {"language": language, "confidence": 0.4, "source": detection_source}
    return payload


def trace(item_id: str, latency: dict, *, query_plan=None, **extra) -> dict:
    payload = {
        "item_id": item_id,
        "query": QUERY,
        "query_context": {
            "is_temporal_query": False,
            "is_financial_query": False,
            "required_precision": "medium",
            "suggested_threshold": 0.3,
            "search_strategy": "semantic_only",
        },
        "retrieval_strategy": "standard",
        "candidates": [],
        "kept": [],
        "used_documents": [],
        "context": "",
        "refused": False,
        "citations": [],
        "stage_latency_ms": latency,
        "effective_config": {"rag_env": {}, "deployment_mode": "single-tenant", "embedding_model": "fixture", "endpoint_version": "1", "rag_prompt_sha256": {}},
        "config_hash": "a" * 64,
        **extra,
    }
    if query_plan is not None:
        payload["query_plan"] = query_plan
    return payload


BASE_LATENCY = {"query_gate": 1.0, "condense": 100.0, "semantic_cache": 2.0, "embed": 20.0, "search": 30.0, "fuse": 1.0}


def default_traces(items: list[dict], latency: dict | None = None, **extra) -> list[dict]:
    return [trace(entry["item_id"], dict(latency or BASE_LATENCY), **extra) for entry in items]


def write_arm(root: Path, name: str, items: list[dict], traces: list[dict] | None = None, *, passed=True, all_zero=None) -> Path:
    sample = build_samples()["samples"]["EvalReport"]
    report = EvalReport.model_validate({**sample, "items": items, "embedder_id": "fixture-ngram"})
    directory = root / f"q62-{name}"
    directory.mkdir(parents=True, exist_ok=True)
    (directory / "report.json").write_text(report.model_dump_json(indent=2) + "\n", encoding="utf-8")
    gate = {"passed": passed, "offenders": [], "skipped": [], "mismatches": []}
    if all_zero is not None:
        gate["paired"] = {"seed": 1, "resamples": 1, "all_zero": all_zero, "slices": {}}
    (directory / "gate.json").write_text(json.dumps(gate) + "\n", encoding="utf-8")
    rows = traces if traces is not None else default_traces(items)
    (directory / "traces.jsonl").write_text("".join(json.dumps(row) + "\n" for row in rows), encoding="utf-8")
    return directory


def vitest_json(root: Path, failed: set[str] = frozenset()) -> Path:
    path = root / "vitest.json"
    results = [
        {"name": f"/checkout/{name}", "status": "failed" if name in failed else "passed", "assertionResults": [{"status": "passed"}]}
        for name in REQUIRED_TESTS
    ]
    path.write_text(json.dumps({"success": not failed, "testResults": results}), encoding="utf-8")
    return path


def whatsapp(root: Path, passed: bool = True) -> Path:
    directory = root / "q62-whatsapp-multi-turn"
    directory.mkdir(parents=True, exist_ok=True)
    counts = {"items": 3, "condense_eligible": 3, "condensed": 3, "eligible_passed": 3 if passed else 1, "gold_retrieved": 3}
    report = {
        "schema_version": 1,
        "name": "q62-whatsapp-multi-turn",
        "entry_point": "whatsapp",
        "whatsapp_history": True,
        "items": [],
        "by_language": {"en": counts},
        "totals": counts,
        "passed": passed,
    }
    (directory / "whatsapp-report.json").write_text(json.dumps(report), encoding="utf-8")
    return directory


def compound(hits: list[tuple[int, int]]) -> list[dict]:
    return [subq(f"{lang}-compound-00{n}", lang, *hits[i]) for i, (lang, n) in enumerate([("en", 1), ("it", 1), ("zh", 1), ("en", 2)])]


VS_ARMS = ("vs-single-pass", "vs-decompose", "vs-completeness", "vs-subq-filters")
# 06.2-49: the first `level` of n gated en items per target find every sub-question, the rest none.
VS_LEVELS = {"vs-single-pass": 1, "vs-decompose": 4, "vs-completeness": 7, "vs-subq-filters": 10}


def target_items(level: int, n: int = 10, total: int = 2, categories=("scoped_compound", "version_compare")) -> list[dict]:
    rows = []
    for category in categories:
        for i in range(n):
            hit = total if i < level else 0
            rows.append(
                item(
                    f"en-{category.replace('_', '-')}-9{i:02d}",
                    category=category,
                    span_count=total,
                    spans_hit_at_5=hit,
                    spans_hit_at_10=hit,
                    first_hit_rank=1 if hit else None,
                    subq_total=total,
                    subq_hit_at_5=hit,
                    subq_hit_at_10=hit,
                )
            )
    return rows


def arms(root: Path, **overrides) -> list[Path]:
    """A full synthetic set where every switch is eligible; overrides replace one arm's items or traces."""
    weak = compound([(0, 1), (1, 1), (0, 0), (1, 1)])
    better = compound([(1, 2), (1, 2), (1, 1), (2, 2)])
    best = compound([(2, 2), (2, 2), (1, 2), (2, 2)])
    plain = GENERAL + NO_ANSWER
    gate_refusals = GENERAL + [refusal_item(f"{lang}-no-answer-001", lang, refused=True) for lang in ("en", "it", "zh")]
    xl_off = [cross("xl-en-zh-01", "en", "zh", False), cross("xl-zh-en-01", "zh", "en", True)]
    xl_on = [cross("xl-en-zh-01", "en", "zh", True), cross("xl-zh-en-01", "zh", "en", True)]
    voice = {"query_gate": 1.0, "condense": 80.0, "normalize_dates": 1.0, "semantic_cache": 1.0}
    spec = {
        "single-pass": (plain + weak, None),
        "decompose": (plain + better, None),
        "completeness": (plain + best, None),
        "subq-filters": (plain + compound([(2, 2), (2, 2), (2, 2), (2, 2)]), None),
        "glossary": (plain + weak, None),
        "scope-gate": (gate_refusals + weak, default_traces(gate_refusals + weak, scope_gate={"label": "out_of_scope", "score": 0.1, "negative_score": None, "reason": "below_threshold", "centroid_count": 3, "latency_ms": 2.0})),
        "speculative": (plain + weak, default_traces(plain + weak, {**BASE_LATENCY, "condense": 40.0}, speculative={"started_ms": 1.0, "overlap_ms": 60.0, "cancelled_by_cache": False, "wasted_searches": 0})),
        "routing": (plain + weak, default_traces(plain + weak, {**BASE_LATENCY, "generation": 50.0}, model_route={"tier": "fast", "rule": "simple_lookup", "selection": "auto"})),
        "voice-no-translate": (xl_off, default_traces(xl_off, voice)),
        "voice-translate": (xl_on, default_traces(xl_on, {**voice, "translate": 120.0})),
        **{name: (plain + target_items(level), None) for name, level in VS_LEVELS.items()},
    }
    spec.update(overrides)
    paths = []
    for name, arm in spec.items():
        if arm is None:
            continue
        items, traces = arm
        if name == "single-pass" and traces is None:
            traces = default_traces(items, {**BASE_LATENCY, "generation": 200.0})
        paths.append(write_arm(root, name, items, traces))
    paths.append(write_arm(root, "30-defaults", plain, all_zero=True))
    paths.append(whatsapp(root))
    return paths


def run_tool(tmp_path: Path, runs: list[Path], *extra: str, tests: Path | None = None) -> tuple[int, Path, Path]:
    out = tmp_path / "report"
    decision = tmp_path / "decision.json"
    argv = ["query-additions", "--runs", *map(str, runs), "--out", str(out), "--decision", str(decision)]
    argv += ["--tests", str(tests if tests is not None else vitest_json(tmp_path))]
    argv += ["--recorded-at", "2026-11-27T00:00:00Z", *extra]
    return compare_main(argv), out, decision


def record(decision: Path) -> QueryAdditionsDecisionRecord:
    return QueryAdditionsDecisionRecord.model_validate_json(decision.read_text(encoding="utf-8"))


def entry(rec: QueryAdditionsDecisionRecord, name: str):
    return next(switch for switch in rec.switches if switch.name == name)


def test_every_switch_is_keyed_by_its_variable_and_eligible_on_the_synthetic_set(tmp_path):
    code, out, decision = run_tool(tmp_path, arms(tmp_path / "runs"))
    assert code == 0
    rec = record(decision)
    assert [switch.name for switch in rec.switches] == list(qa.SWITCH_NAMES)
    assert set(qa.SWITCH_NAMES) == {
        "RAG_QUERY_DECOMPOSE",
        "RAG_QUERY_DECOMPOSE_COMPLETENESS",
        "RAG_QUERY_SUBQ_FILTERS",
        "RAG_TRANSLATION_GLOSSARY",
        "RAG_SPECULATIVE_RETRIEVAL",
        "RAG_MODEL_ROUTING",
        "RAG_SCOPE_GATE",
        VOICE_KEY,
        "RAG_REFUSAL_FLOOR_TRANSLATED",
    }
    # 06.2-47: the D-06 entry has no arm in this set, so it reads not_measured; the eight 06.2-39 entries stay eligible.
    floor = entry(rec, "RAG_REFUSAL_FLOOR_TRANSLATED")
    assert (floor.eligible, floor.notes.startswith("not_measured")) == (False, True)
    assert {s.name: s.eligible for s in rec.switches if s.name != floor.name} == {n: True for n in qa.SWITCH_NAMES if n != floor.name}
    assert "category:scoped_compound" in entry(rec, "RAG_QUERY_DECOMPOSE_COMPLETENESS").improved_slices
    assert (out / "report.json").is_file() and (out / "report.md").is_file()


IT_DROPPED = [item(row["item_id"], language=row["language"], spans_hit_at_5=0, spans_hit_at_10=0, first_hit_rank=None) if row["language"] == "it" else row for row in GENERAL]


# 06.2-49: the rule changed (06.2-49-GATES.md section C), so these two cases now act on the version-scope pair.
def test_completeness_with_a_drop_beyond_noise_on_another_slice_is_not_eligible(tmp_path):
    runs = tmp_path / "runs"
    _, _, decision = run_tool(tmp_path, arms(runs, **{"vs-completeness": (IT_DROPPED + NO_ANSWER + target_items(7), None)}))
    completeness = entry(record(decision), "RAG_QUERY_DECOMPOSE_COMPLETENESS")
    assert completeness.eligible is False
    assert "category:scoped_compound" in completeness.improved_slices
    assert "language:it:recall_at_5" in completeness.regressions


def test_completeness_without_an_improvement_is_not_eligible(tmp_path):
    runs = tmp_path / "runs"
    _, _, decision = run_tool(tmp_path, arms(runs, **{"vs-completeness": (GENERAL + NO_ANSWER + target_items(VS_LEVELS["vs-decompose"]), None)}))
    completeness = entry(record(decision), "RAG_QUERY_DECOMPOSE_COMPLETENESS")
    assert completeness.eligible is False
    assert completeness.improved_slices == []
    assert completeness.regressions == []


@pytest.mark.parametrize(("translate_ms", "eligible"), [(320.0, False), (280.0, True)])
def test_voice_translate_needs_the_improvement_within_the_voice_query_budget(tmp_path, translate_ms, eligible):
    xl_on = [cross("xl-en-zh-01", "en", "zh", True), cross("xl-zh-en-01", "zh", "en", True)]
    latency = {"query_gate": 1.0, "condense": 10.0, "normalize_dates": 1.0, "semantic_cache": 1.0, "translate": translate_ms - 12.0}
    _, out, decision = run_tool(tmp_path, arms(tmp_path / "runs", **{"voice-translate": (xl_on, default_traces(xl_on, latency))}))
    voice = entry(record(decision), VOICE_KEY)
    assert voice.eligible is eligible
    assert "pair:en->zh" in voice.improved_slices
    assert f"{translate_ms:g} ms" in voice.notes
    report = json.loads((out / "report.json").read_text(encoding="utf-8"))
    pairs = report["voice_pairs"]
    assert set(pairs) == {"pair:en->zh", "pair:zh->en"}
    assert pairs["pair:en->zh"]["reference"]["recall_at_5"] == 0.0 and pairs["pair:en->zh"]["candidate"]["recall_at_5"] == 1.0


def test_voice_translate_without_a_cross_lingual_improvement_is_not_eligible(tmp_path):
    xl_off = [cross("xl-en-zh-01", "en", "zh", False), cross("xl-zh-en-01", "zh", "en", True)]
    latency = {"query_gate": 1.0, "condense": 10.0, "translate": 50.0}
    _, _, decision = run_tool(tmp_path, arms(tmp_path / "runs", **{"voice-translate": (xl_off, default_traces(xl_off, latency))}))
    assert entry(record(decision), VOICE_KEY).eligible is False


def test_speculative_is_judged_on_the_all_turns_p95(tmp_path):
    plain = GENERAL + NO_ANSWER + compound([(0, 1), (1, 1), (0, 0), (1, 1)])
    # New-variant turns are faster with speculation, the slowest (no-new-variant) turns are unchanged: all-turns p95 equal.
    new_variant = plan(variants=("original", "condensed"))
    reference = [trace(row["item_id"], {**BASE_LATENCY, "generation": 200.0, "condense": 300.0 if i == 0 else 100.0}, query_plan=new_variant if i else plan()) for i, row in enumerate(plain)]
    candidate = [
        trace(row["item_id"], {**BASE_LATENCY, "condense": 300.0 if i == 0 else 50.0}, query_plan=new_variant if i else plan(), speculative={"started_ms": 1.0, "overlap_ms": 0.0, "cancelled_by_cache": False, "wasted_searches": 0})
        for i, row in enumerate(plain)
    ]
    _, out, decision = run_tool(tmp_path, arms(tmp_path / "runs", **{"single-pass": (plain, reference), "speculative": (plain, candidate)}))
    speculative = entry(record(decision), "RAG_SPECULATIVE_RETRIEVAL")
    assert speculative.eligible is False
    report = json.loads((out / "report.json").read_text(encoding="utf-8"))
    timing = report["arms"]["speculative"]["latency"]["pre_retrieval"]
    assert set(timing) == {"all_turns", "new_variant", "no_new_variant"}
    reference_timing = report["arms"]["single-pass"]["latency"]["pre_retrieval"]
    assert timing["all_turns"]["p95_ms"] == reference_timing["all_turns"]["p95_ms"]
    assert timing["new_variant"]["p95_ms"] < reference_timing["new_variant"]["p95_ms"]
    assert timing["all_turns"]["n"] == len(plain)
    assert timing["new_variant"]["n"] + timing["no_new_variant"]["n"] == len(plain)


def test_pre_retrieval_is_request_start_to_the_end_of_fuse():
    row = qa.RagTrace.model_validate(
        trace("x", {"query_gate": 1.0, "condense": 10.0, "expand": 30.0, "translate": 20.0, "semantic_cache": 2.0, "embed": 5.0, "search": 7.0, "fuse": 1.0, "rerank": 500.0, "generation": 900.0})
    )
    assert qa.pre_retrieval_ms(row) == 1.0 + 10.0 + 30.0 + 2.0 + 5.0 + 7.0 + 1.0
    overlapped = row.model_copy(update={"speculative": qa.SpeculativeTrace(started_ms=1.0, overlap_ms=12.0, cancelled_by_cache=False, wasted_searches=0)})
    assert qa.pre_retrieval_ms(overlapped) == 56.0 - 12.0
    assert qa.pre_retrieval_ms(qa.RagTrace.model_validate(trace("y", {"query_gate": 1.0}))) is None


@pytest.mark.parametrize(("refused", "generation", "eligible"), [(False, 50.0, True), (True, 50.0, False), (False, 200.0, False)])
def test_routing_needs_refusals_within_noise_and_a_lower_generation_p95(tmp_path, refused, generation, eligible):
    weak = compound([(0, 1), (1, 1), (0, 0), (1, 1)])
    no_answer = [refusal_item("en-no-answer-001", "en", refused=refused), *NO_ANSWER[1:]]
    items = GENERAL + no_answer + weak
    traces = default_traces(items, {**BASE_LATENCY, "generation": generation}, model_route={"tier": "fast", "rule": "simple_lookup", "selection": "auto"})
    _, _, decision = run_tool(tmp_path, arms(tmp_path / "runs", routing=(items, traces)))
    routing = entry(record(decision), "RAG_MODEL_ROUTING")
    assert routing.eligible is eligible
    if refused:
        assert "language:en:correct_refusal_rate" in routing.regressions


def test_scope_gate_needs_correct_refusals_up_false_refusals_in_band_and_off_equal_to_baseline(tmp_path):
    _, _, decision = run_tool(tmp_path, arms(tmp_path / "runs"))
    assert entry(record(decision), "RAG_SCOPE_GATE").eligible is True

    falsely = [item(row["item_id"], language=row["language"], refused=True) if row["language"] == "en" else row for row in GENERAL]
    gate_refusals = [refusal_item(f"{lang}-no-answer-001", lang, refused=True) for lang in ("en", "it", "zh")]
    weak = compound([(0, 1), (1, 1), (0, 0), (1, 1)])
    _, _, decision = run_tool(tmp_path / "b", arms(tmp_path / "b" / "runs", **{"scope-gate": (falsely + gate_refusals + weak, None)}))
    scope = entry(record(decision), "RAG_SCOPE_GATE")
    assert scope.eligible is False
    assert "language:en:false_refusal_rate" in scope.regressions

    runs = arms(tmp_path / "c" / "runs")
    write_arm(tmp_path / "c" / "runs", "30-defaults", GENERAL + NO_ANSWER, all_zero=False)
    _, _, decision = run_tool(tmp_path / "c", runs)
    rec = record(decision)
    assert entry(rec, "RAG_SCOPE_GATE").eligible is False
    assert next(check for check in rec.d31_checklist if check.letter == "a").passed is False


def test_the_record_carries_the_report_hash_and_every_d31_letter(tmp_path):
    _, out, decision = run_tool(tmp_path, arms(tmp_path / "runs"))
    rec = record(decision)
    assert rec.decided_by == "rag_eval.compare query-additions"
    assert rec.source == "fixture"
    assert rec.report_hash == hashlib.sha256((out / "report.json").read_bytes()).hexdigest()
    assert [check.letter for check in rec.d31_checklist] == LETTERS
    assert all(check.passed for check in rec.d31_checklist), [(c.letter, c.evidence) for c in rec.d31_checklist if not c.passed]
    assert all(check.evidence for check in rec.d31_checklist)


def test_missing_evidence_fails_its_letters(tmp_path):
    runs = [path for path in arms(tmp_path / "runs") if not path.name.startswith("q62-whatsapp")]
    tests = vitest_json(tmp_path, failed={"tests/rag/lang/detect-cases.test.ts"})
    _, _, decision = run_tool(tmp_path, runs, tests=tests)
    checks = {check.letter: check for check in record(decision).d31_checklist}
    assert checks["d"].passed is False and "detect-cases.test.ts" in checks["d"].evidence
    assert checks["g"].passed is False
    assert checks["c"].passed is True


def test_two_runs_write_identical_files_and_check_rederives_the_record(tmp_path):
    runs = arms(tmp_path / "runs")
    _, out, decision = run_tool(tmp_path, runs)
    first = (decision.read_bytes(), (out / "report.json").read_bytes(), (out / "report.md").read_bytes())
    assert {"vs-single-pass", "vs-decompose", "vs-completeness", "vs-subq-filters"} <= set(json.loads(first[1])["arms"])
    code, _, _ = run_tool(tmp_path, runs)
    assert code == 0
    assert first == (decision.read_bytes(), (out / "report.json").read_bytes(), (out / "report.md").read_bytes())
    assert compare_main(["query-additions", "--check", str(decision), "--out", str(out)]) == 0

    edited = json.loads(decision.read_text(encoding="utf-8"))
    edited["switches"][0]["eligible"] = not edited["switches"][0]["eligible"]
    decision.write_text(json.dumps(edited, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    assert compare_main(["query-additions", "--check", str(decision), "--out", str(out)]) == qa.EXIT_STALE


def test_check_reads_the_committed_report_when_the_runs_are_gone(tmp_path):
    runs = arms(tmp_path / "runs")
    _, out, decision = run_tool(tmp_path, runs)
    for path in runs:
        for child in path.iterdir():
            child.unlink()
        path.rmdir()
    assert compare_main(["query-additions", "--check", str(decision), "--out", str(out)]) == 0


def test_language_source_slice_reports_items_resolved_by_the_lang08_chain(tmp_path):
    items = GENERAL + NO_ANSWER + compound([(0, 1), (1, 1), (0, 0), (1, 1)])
    traces = [
        trace(row["item_id"], {**BASE_LATENCY, "generation": 200.0}, query_plan=plan(detection_source="llm" if i < 2 else "detector"))
        for i, row in enumerate(items)
    ]
    _, out, _ = run_tool(tmp_path, arms(tmp_path / "runs", **{"single-pass": (items, traces)}))
    report = json.loads((out / "report.json").read_text(encoding="utf-8"))
    slices = report["arms"]["single-pass"]["language_source_slices"]
    assert set(slices) == {"language_source:llm"}
    assert slices["language_source:llm"]["items"] == 2
    assert "language_source:llm" in (out / "report.md").read_text(encoding="utf-8")


def test_unknown_run_directories_are_listed_and_ignored(tmp_path):
    runs = arms(tmp_path / "runs")
    stray = write_arm(tmp_path / "runs", "scratch-arm", GENERAL)
    code, out, _ = run_tool(tmp_path, [*runs, stray])
    assert code == 0
    report = json.loads((out / "report.json").read_text(encoding="utf-8"))
    assert report["ignored_runs"] == ["q62-scratch-arm"]


def test_a_missing_arm_makes_its_switch_ineligible_with_a_note(tmp_path):
    runs = [path for path in arms(tmp_path / "runs") if path.name != "q62-routing"]
    code, _, decision = run_tool(tmp_path, runs)
    assert code == 0
    routing = entry(record(decision), "RAG_MODEL_ROUTING")
    assert routing.eligible is False
    assert "routing" in routing.notes


def test_query_additions_is_registered_in_the_compare_cli(capsys):
    with pytest.raises(SystemExit):
        compare_main(["query-additions", "--help"])
    assert "--decision" in capsys.readouterr().out


# ---------- 06.2-47: RAG_REFUSAL_FLOOR_TRANSLATED (Phase 6 D-06 revision 1, owner's gate)

FLOOR_KEY = "RAG_REFUSAL_FLOOR_TRANSLATED"
EIGHT = [name for name in qa.SWITCH_NAMES if name != FLOOR_KEY]


def dom_no_answer(n: int, topic: str, refused: bool, *, split: str = "dev", language: str = "en") -> dict:
    return item(
        f"{language}-dom-no-answer-{topic}-{n:03d}",
        language=language,
        category="no_answer",
        answerable=False,
        refused=refused,
        split=split,
        span_count=0,
        spans_hit_at_5=0,
        spans_hit_at_10=0,
        first_hit_rank=None,
    )


def dom_answerable(n: int, refused: bool, *, split: str = "dev") -> dict:
    return item(
        f"xl-dom-en-zh-{n:03d}",
        category="cross_lingual",
        evidence_language="zh",
        refused=refused,
        split=split,
        spans_hit_at_5=0 if refused else 1,
        spans_hit_at_10=0 if refused else 1,
        first_hit_rank=None if refused else 1,
    )


def dom_set(*, near_answered: int = 0, far_answered: int = 0, refused_answerable: int = 3, near: int = 10, far: int = 10, split: str = "dev") -> list[dict]:
    rows = [dom_no_answer(i, "near", refused=i >= near_answered, split=split) for i in range(near)]
    rows += [dom_no_answer(i, "far", refused=i >= far_answered, split=split) for i in range(far)]
    rows += [dom_answerable(i, refused=i < refused_answerable, split=split) for i in range(3)]
    return rows


def dom_golden(root: Path, rows: list[dict]) -> Path:
    path = root / "golden.jsonl"
    lines = []
    for row in rows:
        topic = "near_topic" if "-near-" in row["item_id"] else "far_topic" if "-far-" in row["item_id"] else None
        tags = ["dominant_language", "phase62", *([topic] if topic else [])]
        lines.append(json.dumps({"id": row["item_id"], "answerable": row["answerable"], "tags": tags}))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return path


def translated_floor(root: Path, status: str = "calibrated", value: float | None = 0.4) -> Path:
    path = root / "fixture-score-calibration.translated.json"
    score = {"context_threshold_translated": value} if value is not None else {}
    payload = {"schema_version": 2, "source": "fixture", "modes": {"prechunked": {"status": status, "score_calibration": score, "golden_sha256": "a" * 64}}}
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload), encoding="utf-8")
    return path


def write_gated_arm(root: Path, name: str, items: list[dict], gate_split: str) -> Path:
    directory = write_arm(root, name, items)
    report = json.loads((directory / "report.json").read_text(encoding="utf-8"))
    report["golden_filter"]["gate_split"] = gate_split
    (directory / "report.json").write_text(json.dumps(report) + "\n", encoding="utf-8")
    return directory


def floor_runs(tmp_path: Path, *, reference=None, precal=None, candidate=None, extra=(), skip=()) -> tuple[list[Path], Path]:
    """The synthetic set plus the D-06 arms; every dominant row is added to all arms, the single-pass one is the reference."""
    root = tmp_path / "runs"
    ref = reference if reference is not None else dom_set()
    base = GENERAL + NO_ANSWER + list(extra)
    runs = [p for p in arms(root, **{"single-pass": (base + ref, None)}) if p.name not in skip]
    for name, rows in (("floor-translated-precal", precal), ("floor-translated", candidate)):
        if f"q62-{name}" in skip:
            continue
        runs.append(write_arm(root, name, base + (rows if rows is not None else dom_set(refused_answerable=0))))
    golden = dom_golden(tmp_path, ref + (candidate or []) + (precal or []))
    return runs, golden


def floor_entry(tmp_path: Path, runs: list[Path], golden: Path, floor: Path | None = None):
    floor = floor if floor is not None else translated_floor(tmp_path)
    code, out, decision = run_floor_tool(tmp_path, runs, "--golden", str(golden), "--translated-floor", str(floor))
    assert code == 0
    return entry(record(decision), FLOOR_KEY), out, decision


def run_floor_tool(tmp_path: Path, runs: list[Path], *extra: str):
    """run_tool, with a usage error reported as an exit code so the assertion names it."""
    try:
        return run_tool(tmp_path, runs, *extra)
    except SystemExit as exc:
        return f"usage error {exc.code}", tmp_path / "report", tmp_path / "decision.json"


def test_floor_translated_is_a_switch_of_the_record():
    assert FLOOR_KEY in qa.SWITCH_NAMES
    assert len(EIGHT) == 8


def test_floor_translated_equal_false_answers_no_regression_and_fewer_false_refusals_is_eligible(tmp_path):
    runs, golden = floor_runs(tmp_path)
    switch, out, _ = floor_entry(tmp_path, runs, golden)
    assert switch.eligible is True, switch.notes
    assert switch.regressions == []
    assert "dominant_answerable:false_refusal_rate" in switch.improved_slices
    assert "U n=20" in switch.notes and "near 10" in switch.notes and "far 10" in switch.notes
    report = json.loads((out / "report.json").read_text(encoding="utf-8"))
    dominant = report["arms"]["floor-translated"]["dominant"]
    assert dominant["unanswerable"] == {"n": 20, "misses": 0, "rate": 0.0}
    assert dominant["answerable"] == {"n": 3, "misses": 0, "rate": 0.0}


def test_floor_translated_false_answers_up_beyond_the_floor_on_u_is_not_eligible(tmp_path):
    runs, golden = floor_runs(tmp_path, candidate=dom_set(refused_answerable=0, far_answered=1))
    switch, _, _ = floor_entry(tmp_path, runs, golden)
    assert switch.eligible is False
    assert "dominant_unanswerable:false_answer_rate" in switch.regressions
    assert "0 -> 0.05" in switch.notes or "0.0 -> 0.05" in switch.notes


def test_floor_translated_near_topic_rise_alone_fails_and_a_small_sub_slice_is_not_measured(tmp_path):
    ref = dom_set(far_answered=1)
    runs, golden = floor_runs(tmp_path, reference=ref, candidate=dom_set(refused_answerable=0, near_answered=1))
    switch, _, _ = floor_entry(tmp_path, runs, golden)
    assert switch.eligible is False
    assert "dominant_unanswerable:near_topic:false_answer_rate" in switch.regressions
    assert "dominant_unanswerable:false_answer_rate" not in switch.regressions
    small = tmp_path / "small"
    runs, golden = floor_runs(small, reference=dom_set(near=9), candidate=dom_set(refused_answerable=0, near=9))
    switch, _, _ = floor_entry(small, runs, golden)
    assert switch.eligible is False
    assert switch.notes.startswith("not_measured")
    assert "near_topic n=9" in switch.notes


def test_floor_translated_non_dev_rise_with_ten_items_fails_and_both_populations_are_reported(tmp_path):
    # EvalReport pins gate_split to dev, so a fixture report's gated non-dev part is empty; the rule is exercised on summaries.
    runs, golden = floor_runs(tmp_path)
    _, out, _ = floor_entry(tmp_path, runs, golden)
    report = qa.QueryAdditionsReport.model_validate_json((out / "report.json").read_text(encoding="utf-8"))
    assert report.arms["floor-translated"].dominant.non_dev == qa.SliceRate(n=0, misses=0, rate=None)

    def with_non_dev(name: str, misses: int):
        arm = report.arms[name]
        return arm.model_copy(update={"dominant": arm.dominant.model_copy(update={"non_dev": qa.SliceRate(n=20, misses=misses, rate=misses / 20)})})

    arms_map = {**report.arms, "single-pass": with_non_dev("single-pass", 0), "floor-translated": with_non_dev("floor-translated", 1)}
    noise = qa.report_noise(report, Path(qa.resolve_cli_path(qa.DEFAULT_NOISE)))
    switch = qa.floor_translated_switch(arms_map, noise, report.translated_floor)
    assert switch.eligible is False
    assert "dominant_unanswerable:non_dev:false_answer_rate" in switch.regressions
    assert "dominant_unanswerable:false_answer_rate" not in switch.regressions
    assert "non-dev n=20" in switch.notes and "U n=20" in switch.notes
    small = {**arms_map, "single-pass": with_non_dev("single-pass", 0)}
    nine = report.arms["floor-translated"]
    small["floor-translated"] = nine.model_copy(update={"dominant": nine.dominant.model_copy(update={"non_dev": qa.SliceRate(n=9, misses=9, rate=1.0)})})
    assert "dominant_unanswerable:non_dev:false_answer_rate" not in qa.floor_translated_switch(small, noise, report.translated_floor).regressions


def test_floor_translated_small_u_or_a_missing_candidate_is_not_measured(tmp_path):
    runs, golden = floor_runs(tmp_path, reference=dom_set(near=4, far=5), candidate=dom_set(refused_answerable=0, near=4, far=5))
    switch, _, _ = floor_entry(tmp_path, runs, golden)
    assert (switch.eligible, switch.notes.startswith("not_measured")) == (False, True)
    assert "U n=9" in switch.notes
    other = tmp_path / "missing"
    runs, golden = floor_runs(other, skip=("q62-floor-translated", "q62-floor-translated-precal"))
    switch, _, _ = floor_entry(other, runs, golden)
    assert (switch.eligible, switch.notes.startswith("not_measured")) == (False, True)


def test_floor_translated_without_fewer_false_refusals_reads_no_gain(tmp_path):
    runs, golden = floor_runs(tmp_path, candidate=dom_set())
    switch, _, _ = floor_entry(tmp_path, runs, golden)
    assert switch.eligible is False
    assert "no gain" in switch.notes
    assert switch.improved_slices == []


def test_floor_translated_another_slice_beyond_the_band_with_ten_items_is_not_eligible(tmp_path):
    many = [item(f"en-general-1{n:02d}") for n in range(10)]
    dropped = [item(row["item_id"], spans_hit_at_5=0, spans_hit_at_10=0, first_hit_rank=None) for row in many]
    root = tmp_path / "runs"
    base = GENERAL + NO_ANSWER
    runs = [p for p in arms(root) if p.name != "q62-single-pass"]
    runs.append(write_arm(root, "single-pass", base + many + dom_set()))
    runs.append(write_arm(root, "floor-translated", base + dropped + dom_set(refused_answerable=0)))
    switch, _, _ = floor_entry(tmp_path, runs, dom_golden(tmp_path, dom_set()))
    assert switch.eligible is False
    assert "language:en:recall_at_5" in switch.regressions


def test_floor_translated_a_drop_on_a_slice_below_ten_items_is_reported_not_gated(tmp_path):
    dropped = [item(row["item_id"], language=row["language"], spans_hit_at_5=0, spans_hit_at_10=0, first_hit_rank=None) if row["language"] == "it" else row for row in GENERAL]
    root = tmp_path / "runs"
    runs = [p for p in arms(root) if p.name != "q62-single-pass"]
    runs.append(write_arm(root, "single-pass", GENERAL + NO_ANSWER + dom_set()))
    runs.append(write_arm(root, "floor-translated", dropped + NO_ANSWER + dom_set(refused_answerable=0)))
    switch, _, _ = floor_entry(tmp_path, runs, dom_golden(tmp_path, dom_set()))
    assert switch.eligible is True, switch.notes
    assert "below_min_n" in switch.notes and "language:it:recall_at_5" in switch.notes


def test_floor_translated_only_the_recalibrated_run_decides_and_both_are_reported(tmp_path):
    runs, golden = floor_runs(tmp_path, precal=dom_set(refused_answerable=0, near_answered=2, far_answered=2))
    switch, out, _ = floor_entry(tmp_path, runs, golden)
    assert switch.eligible is True, switch.notes
    assert "precal" in switch.notes and "0.2" in switch.notes
    report = json.loads((out / "report.json").read_text(encoding="utf-8"))
    assert report["arms"]["floor-translated-precal"]["dominant"]["unanswerable"]["misses"] == 4
    assert "translated floor calibrated 0.4" in switch.notes


def test_floor_translated_insufficient_data_decides_on_the_single_candidate_run(tmp_path):
    runs, golden = floor_runs(tmp_path, precal=dom_set(refused_answerable=0, far_answered=2), skip=("q62-floor-translated",))
    switch, _, _ = floor_entry(tmp_path, runs, golden, translated_floor(tmp_path, status="insufficient_data", value=None))
    assert switch.eligible is False
    assert "insufficient_data" in switch.notes
    assert "dominant_unanswerable:false_answer_rate" in switch.regressions


def test_floor_translated_leaves_the_eight_entries_and_the_checklist_as_before(tmp_path):
    _, _, plain = run_tool(tmp_path / "a", arms(tmp_path / "a" / "runs"))
    root = tmp_path / "b" / "runs"
    runs = arms(root) + [write_arm(root, name, GENERAL + NO_ANSWER + dom_set(refused_answerable=0)) for name in ("floor-translated-precal", "floor-translated")]
    _, _, with_floor = floor_entry(tmp_path / "b", runs, dom_golden(tmp_path / "b", dom_set()))
    before, after = record(plain), record(with_floor)
    pick = lambda rec: [s.model_dump() for s in rec.switches if s.name != FLOOR_KEY]
    assert [s.name for s in before.switches if s.name != FLOOR_KEY] == EIGHT
    assert pick(after) == pick(before)
    assert [(c.letter, c.passed) for c in after.d31_checklist] == [(c.letter, c.passed) for c in before.d31_checklist]
    assert len(after.d31_checklist) == 9


def test_r8_counts_per_pair_are_reported_for_voice_arms(tmp_path):
    rows = dom_set()
    plan_r8 = plan(("original", "translated"))
    plan_r8["gate"]["reasons"] = ["R8_LANGUAGE_MISMATCH"]
    traces = [trace(row["item_id"], dict(BASE_LATENCY), query_plan=plan_r8) for row in rows]
    root = tmp_path / "runs"
    runs = arms(root) + [write_arm(root, "voice-translate-floor", rows, traces)]
    code, out, _ = run_floor_tool(tmp_path, runs, "--golden", str(dom_golden(tmp_path, rows)), "--translated-floor", str(translated_floor(tmp_path)))
    assert code == 0
    report = json.loads((out / "report.json").read_text(encoding="utf-8"))
    assert report["arms"]["voice-translate-floor"]["r8_items_by_pair"] == {"dominant_unanswerable:en": 20, "pair:en->zh": 3}


# ---------- 06.2-49: rule subq_vs (06.2-49-GATES.md section C), version-scope pairs with the base pair as guard


def letter(rec: QueryAdditionsDecisionRecord, name: str):
    return next(check for check in rec.d31_checklist if check.letter == name)


def test_letter_b_passes_on_the_version_scope_pair_with_both_targets_at_ten(tmp_path):
    code, out, decision = run_tool(tmp_path, arms(tmp_path / "runs"))
    assert code == 0
    b = letter(record(decision), "b")
    assert b.passed is True, b.evidence
    assert "q62-vs-completeness vs q62-vs-single-pass" in b.evidence
    assert "q62-completeness vs q62-single-pass" in b.evidence
    assert "category:scoped_compound n=10/10" in b.evidence and "category:version_compare n=10/10" in b.evidence
    assert "q62-vs-subq-filters vs q62-vs-single-pass" in b.evidence
    assert compare_main(["query-additions", "--check", str(decision), "--out", str(out)]) == 0


def test_letter_b_without_the_vs_completeness_arm_is_not_measured(tmp_path):
    code, _, decision = run_tool(tmp_path, arms(tmp_path / "runs", **{"vs-completeness": None}))
    assert code == 0
    b = letter(record(decision), "b")
    assert b.passed is False
    assert "not_measured" in b.evidence and "q62-vs-completeness" in b.evidence


def test_letter_b_does_not_read_the_base_pair_as_deciding(tmp_path):
    # Base completeness vs single-pass improves, the version-scope pair is flat: letter b fails.
    flat = GENERAL + NO_ANSWER + target_items(1)
    _, _, decision = run_tool(tmp_path, arms(tmp_path / "runs", **{"vs-completeness": (flat, None)}))
    b = letter(record(decision), "b")
    assert b.passed is False
    assert "improved none" in b.evidence


def test_vs_arm_directories_are_known_arms(tmp_path):
    code, out, _ = run_tool(tmp_path, arms(tmp_path / "runs"))
    assert code == 0
    report = json.loads((out / "report.json").read_text(encoding="utf-8"))
    assert report["ignored_runs"] == []
    assert set(VS_ARMS) <= set(report["arms"])
    assert set(VS_ARMS) <= qa.KNOWN_ARMS


SUBQ_KEYS = ("RAG_QUERY_DECOMPOSE", "RAG_QUERY_DECOMPOSE_COMPLETENESS", "RAG_QUERY_SUBQ_FILTERS")


def test_vs_pairs_decide_the_three_sub_question_entries_with_the_base_pair_as_guard(tmp_path):
    _, out, decision = run_tool(tmp_path, arms(tmp_path / "runs"))
    rec = record(decision)
    report = {s["name"]: s for s in json.loads((out / "report.json").read_text(encoding="utf-8"))["switches"]}
    for key in SUBQ_KEYS:
        candidate, reference, guard, guard_reference = qa.SUBQ_VS_PAIRS[key]
        assert entry(rec, key).eligible is True, entry(rec, key).notes
        assert set(entry(rec, key).improved_slices) == {"category:scoped_compound", "category:version_compare"}
        row = report[key]
        assert (row["arm"], row["reference_arm"], row["guard_arm"], row["guard_reference_arm"]) == (candidate, reference, guard, guard_reference)
    assert "vs-decompose vs vs-single-pass (guard decompose vs single-pass)" in (out / "report.md").read_text(encoding="utf-8")


def test_vs_pairs_invariant_candidate_and_reference_share_version_scope():
    assert set(qa.SUBQ_VS_PAIRS) == {*SUBQ_KEYS, "letter_b"}
    for key, (candidate, reference, guard, guard_reference) in qa.SUBQ_VS_PAIRS.items():
        assert candidate.startswith("vs-") and reference.startswith("vs-"), key
        assert not guard.startswith("vs-") and not guard_reference.startswith("vs-"), key
        assert (guard, guard_reference) == (candidate.removeprefix("vs-"), reference.removeprefix("vs-")), key


@pytest.mark.parametrize("short_arm", ["vs-decompose", "vs-single-pass"])
def test_vs_a_target_with_nine_gated_items_is_not_measured(tmp_path, short_arm):
    level = VS_LEVELS[short_arm]
    nine = GENERAL + NO_ANSWER + target_items(level, categories=("scoped_compound",)) + target_items(level, n=9, categories=("version_compare",))
    _, _, decision = run_tool(tmp_path, arms(tmp_path / "runs", **{short_arm: (nine, None)}))
    decompose = entry(record(decision), "RAG_QUERY_DECOMPOSE")
    assert decompose.eligible is False
    assert "not_measured" in decompose.notes and "category:version_compare n=9" in decompose.notes


def test_vs_only_scoped_compound_improved_with_version_compare_flat_is_not_eligible(tmp_path):
    rows = (
        GENERAL
        + NO_ANSWER
        + target_items(VS_LEVELS["vs-completeness"], categories=("scoped_compound",))
        + target_items(VS_LEVELS["vs-decompose"], categories=("version_compare",))
    )
    _, _, decision = run_tool(tmp_path, arms(tmp_path / "runs", **{"vs-completeness": (rows, None)}))
    completeness = entry(record(decision), "RAG_QUERY_DECOMPOSE_COMPLETENESS")
    assert completeness.eligible is False
    assert completeness.improved_slices == ["category:scoped_compound"]
    assert "not improved on both families: category:version_compare" in completeness.notes


def band_rows(extra_partial: bool) -> list[dict]:
    """50 gated items per target, all missed, except one full hit (+0.02 on both families) and optionally one half hit (+0.01 coverage)."""
    rows = []
    for category in ("scoped_compound", "version_compare"):
        hits = [2] + ([1] if extra_partial else []) + [0] * (49 - extra_partial)
        for i, hit in enumerate(hits):
            rows.append(
                item(
                    f"en-{category.replace('_', '-')}-8{i:02d}",
                    category=category,
                    span_count=2,
                    spans_hit_at_5=hit,
                    spans_hit_at_10=hit,
                    first_hit_rank=1 if hit else None,
                    subq_total=2,
                    subq_hit_at_5=hit,
                    subq_hit_at_10=hit,
                )
            )
    return rows


def test_vs_a_family_gain_exactly_at_the_band_does_not_count(tmp_path):
    zero = [item(row["item_id"], category=row["category"], span_count=2, spans_hit_at_5=0, spans_hit_at_10=0, first_hit_rank=None, subq_total=2, subq_hit_at_5=0, subq_hit_at_10=0) for row in band_rows(False)]
    overrides = {"vs-single-pass": (GENERAL + NO_ANSWER + zero, None), "vs-decompose": (GENERAL + NO_ANSWER + band_rows(True), None)}
    _, out, decision = run_tool(tmp_path, arms(tmp_path / "runs", **overrides))
    decompose = entry(record(decision), "RAG_QUERY_DECOMPOSE")
    report = json.loads((out / "report.json").read_text(encoding="utf-8"))["arms"]
    target = report["vs-decompose"]["slices"]["category:version_compare"]
    assert (target["all_evidence_recall_at_5"], target["subq_coverage_at_5"]) == (0.02, 0.03)
    assert decompose.eligible is False
    assert set(decompose.improved_slices) == {"category:scoped_compound", "category:version_compare"}
    assert "gain not beyond the band 0.02" in decompose.notes


def test_vs_all_target_metrics_equal_is_not_improved(tmp_path):
    same = GENERAL + NO_ANSWER + target_items(VS_LEVELS["vs-single-pass"])
    _, _, decision = run_tool(tmp_path, arms(tmp_path / "runs", **{"vs-decompose": (same, None)}))
    decompose = entry(record(decision), "RAG_QUERY_DECOMPOSE")
    assert (decompose.eligible, decompose.improved_slices) == (False, [])


def test_vs_a_regression_on_the_version_scope_pair_is_not_eligible(tmp_path):
    rows = IT_DROPPED + NO_ANSWER + target_items(VS_LEVELS["vs-decompose"])
    _, _, decision = run_tool(tmp_path, arms(tmp_path / "runs", **{"vs-decompose": (rows, None)}))
    decompose = entry(record(decision), "RAG_QUERY_DECOMPOSE")
    assert decompose.eligible is False
    assert "language:it:recall_at_5" in decompose.regressions


def test_vs_a_regression_only_in_the_base_guard_pair_is_not_eligible(tmp_path):
    weak = compound([(0, 1), (1, 1), (0, 0), (1, 1)])
    _, _, decision = run_tool(tmp_path, arms(tmp_path / "runs", decompose=(IT_DROPPED + NO_ANSWER + weak, None)))
    decompose = entry(record(decision), "RAG_QUERY_DECOMPOSE")
    assert decompose.eligible is False
    assert "base:language:it:recall_at_5" in decompose.regressions
    assert not [name for name in decompose.regressions if not name.startswith("base:")]
    assert "regressions below min_gate_n (still blocking)" in decompose.notes


def test_vs_a_missing_version_scope_arm_names_it(tmp_path):
    _, _, decision = run_tool(tmp_path, arms(tmp_path / "runs", **{"vs-subq-filters": None}))
    filters = entry(record(decision), "RAG_QUERY_SUBQ_FILTERS")
    assert filters.eligible is False
    assert "not_measured" in filters.notes and "q62-vs-subq-filters" in filters.notes


def test_vs_arms_leave_the_six_other_entries_and_the_other_letters_as_they_were(tmp_path):
    root = tmp_path / "b" / "runs"
    with_vs = arms(root)
    without_vs = [path for path in with_vs if path.name.removeprefix("q62-") not in VS_ARMS]
    (tmp_path / "a").mkdir()
    _, _, plain = run_tool(tmp_path / "a", without_vs)
    _, _, full = run_tool(tmp_path / "b", with_vs)
    pick = lambda rec: [s.model_dump() for s in rec.switches if s.name not in SUBQ_KEYS]
    # Letter i counts the arm directories given, so only its verdict is compared.
    letters = lambda rec: [c.model_dump() if c.letter != "i" else (c.letter, c.passed) for c in rec.d31_checklist if c.letter != "b"]
    assert pick(record(full)) == pick(record(plain))
    assert letters(record(full)) == letters(record(plain))
    assert [s.name for s in record(full).switches] == list(qa.SWITCH_NAMES)
    assert [c.letter for c in record(full).d31_checklist] == LETTERS
