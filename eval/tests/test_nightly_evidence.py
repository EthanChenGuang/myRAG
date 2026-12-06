import json
from pathlib import Path

import pytest
from rag_sidecar.contracts.report import ItemResult

from rag_eval import nightly_evidence
from rag_eval.metrics import aggregate
from rag_eval.nightly_evidence import NightlyEvidence, main

REAL_TEXT_AT_COMMIT = nightly_evidence.registration_text_at_commit

LANGS = ("en", "it", "zh")
SHA_A = "a" * 40
SHA_B = "b" * 40
SHA_C = "c" * 40
RUN_CONFIG = "1" * 64
GOLDEN = "2" * 64
QUALITY_GATES = "3" * 64
NOISE = "4" * 64
RELEASE_GATE = "5" * 64
D66_ITEM = "zh-na-answered"
MARKER = "MARKERTEXTNEVERSTORED"
PACKS = {
    pack["code"]: pack["texts"]["labels"]["not_covered"]
    for pack in json.loads(
        (
            Path(__file__).resolve().parents[2]
            / "config"
            / "rag"
            / "language-packs.json"
        ).read_text(encoding="utf-8")
    )["packs"]
}


COMMIT_TEXT: dict[str, str | None] = {}


@pytest.fixture(autouse=True)
def commit_lookup(monkeypatch):
    """The registration file at a run's commit: by default the file the test wrote; per-sha answers override it."""
    COMMIT_TEXT.clear()

    def fake(sha: str, relative_path: str, repo_root: Path | None = None) -> str | None:
        if sha in COMMIT_TEXT:
            return COMMIT_TEXT[sha]
        path = Path(relative_path)
        return path.read_text(encoding="utf-8") if path.exists() else None

    monkeypatch.setattr(nightly_evidence, "registration_text_at_commit", fake)
    return COMMIT_TEXT


def _item(
    item_id: str,
    language: str,
    *,
    answerable: bool,
    refused: bool,
    split: str = "dev",
    **extra,
) -> dict:
    category = extra.pop("category", "general" if answerable else "no_answer")
    data = {
        "item_id": item_id,
        "language": language,
        "category": category,
        "split": split,
        "provenance": extra.pop("provenance", "synthetic_fixture"),
        "answerable": answerable,
        "refused": refused,
        "span_count": 1 if answerable else 0,
        "spans_hit_at_5": 1 if answerable else 0,
        "spans_hit_at_10": 1 if answerable else 0,
        "first_hit_rank": 1 if answerable else None,
    }
    data.update(extra)
    return data


def _items_and_traces() -> tuple[list[dict], list[dict]]:
    """Per language: three answerable (one sentinel-refused), three no-answer (server, sentinel, answered), one conversational."""
    items: list[dict] = []
    traces: list[dict] = []

    def add(item: dict, origin: str | None, answer: str) -> None:
        items.append(item)
        traces.append(
            {
                "item_id": item["item_id"],
                "query": f"{MARKER} query",
                "refused": item["refused"],
                "refusal_origin": origin,
                "answer": answer,
                "contexts": [{"content": f"{MARKER} context"}],
            }
        )

    for lang in LANGS:
        add(
            _item(f"{lang}-a-ok", lang, answerable=True, refused=False),
            None,
            f"{MARKER} fine",
        )
        add(
            _item(f"{lang}-a-ok2", lang, answerable=True, refused=False),
            None,
            f"{MARKER} fine",
        )
        add(
            _item(f"{lang}-a-sentinel", lang, answerable=True, refused=True),
            "model_relevance",
            "refusal",
        )
        add(
            _item(f"{lang}-na-server", lang, answerable=False, refused=True),
            "server",
            "refusal",
        )
        add(
            _item(f"{lang}-na-sentinel", lang, answerable=False, refused=True),
            "model_relevance",
            "refusal",
        )
        add(
            _item(f"{lang}-na-answered", lang, answerable=False, refused=False),
            None,
            f"{MARKER} {PACKS[lang]} more",
        )
        add(
            _item(
                f"{lang}-small-talk",
                lang,
                answerable=False,
                refused=True,
                category="small_talk",
                expected_behavior="conversational",
            ),
            None,
            "hello",
        )
        add(
            _item(
                f"{lang}-test-split",
                lang,
                answerable=False,
                refused=False,
                split="test",
            ),
            None,
            "x",
        )
    return items, traces


def _ceiling_rows(
    items: list[dict], *, bump_conversational: bool = False
) -> list[dict]:
    aggregated = aggregate(
        [ItemResult.model_validate(i) for i in items], gate_split="dev"
    )
    slices = {"overall": aggregated["overall"]}
    slices.update({f"language:{k}": v for k, v in aggregated["by_language"].items()})
    rows = []
    for name, metrics in slices.items():
        for check in ("false_answer_rate", "false_refusal_rate"):
            metric = getattr(metrics, check)
            numerator = None if metric.value is None else round(metric.value * metric.n)
            denominator = metric.n
            if bump_conversational and check == "false_answer_rate":
                denominator += 1 if name.startswith("language:") else len(LANGS)
            rows.append(
                {
                    "check": check,
                    "slice": name,
                    "measured": metric.value,
                    "numerator": numerator,
                    "denominator": denominator,
                    "limit": 0.5,
                    "limit_kind": "max",
                    "result": "passed",
                }
            )
    return rows


def _report(items: list[dict], rerank: dict | None) -> dict:
    aggregated = aggregate(
        [ItemResult.model_validate(i) for i in items], gate_split="dev"
    )

    def dump(value):
        return value.model_dump(mode="json")

    data = {
        "run_id": "run-x",
        "tier": "nightly",
        "run_config_hash": "r" * 64,
        "golden_sha256": GOLDEN,
        "golden_filter": {"review_statuses": ["approved"], "gate_split": "dev"},
        "deployment_mode": "single-tenant",
        "request_options": {},
        "k_values": [5, 10],
        "overall": dump(aggregated["overall"]),
        "by_language": {k: dump(v) for k, v in aggregated["by_language"].items()},
        "by_category": {k: dump(v) for k, v in aggregated["by_category"].items()},
        "by_language_category": {},
        "by_split": {},
        "gate_population": aggregated["gate_population"],
        "items": items,
    }
    if rerank is not None:
        data["rerank_skipped_rate"] = rerank
    return data


PARTS_OK = [
    {"part": "nightly_absolute", "result": "passed", "reason": "report_only"},
    {"part": "judge_floors", "result": "passed"},
    {"part": "ship_check", "result": "not_applicable"},
    {"part": "pr_smoke", "result": "passed"},
]

DEFAULT = object()


def make_run(
    root: Path,
    name: str,
    *,
    sha: str = SHA_A,
    created_at: str = "2026-12-01T00:00:00Z",
    parts: list[dict] | None = None,
    result: dict | None = DEFAULT,
    run_config_hash: str | None = RUN_CONFIG,
    gate_hashes: dict | None = None,
    files: tuple[str, ...] = ("run", "report", "traces", "absolute"),
    item_count: int | None = None,
    edge_errors: int = 0,
    rerank: dict | None = DEFAULT,
    golden_sha: str = GOLDEN,
    rows: list[dict] | None = None,
    items: list[dict] | None = None,
    traces: list[dict] | None = None,
) -> Path:
    directory = root / name
    nightly = directory / "nightly"
    nightly.mkdir(parents=True)
    base_items, base_traces = _items_and_traces()
    items = items if items is not None else base_items
    traces = traces if traces is not None else base_traces
    parts = parts if parts is not None else PARTS_OK
    if result is DEFAULT:
        results = {p["result"] for p in parts}
        outcome = (
            "failed"
            if "failed" in results
            else "skipped"
            if "skipped" in results
            else "passed"
        )
        skip = (
            next((p["reason"] for p in parts if p["result"] == "skipped"), None)
            if outcome == "skipped"
            else None
        )
        report_hashes = {
            "report": "6" * 64,
            "absolute": "7" * 64,
            "effective_config": "8" * 64,
        }
        if run_config_hash is not None:
            report_hashes["run_config"] = run_config_hash
        result = {
            "sha": sha,
            "result": outcome,
            "skip_reason": skip,
            "parts": parts,
            "gate_file_hashes": gate_hashes
            or {
                "quality_gates": QUALITY_GATES,
                "release_gate": RELEASE_GATE,
                "noise": NOISE,
            },
            "source": "ci",
            "report_hashes": report_hashes,
            "created_at": created_at,
        }
    if result is not None:
        (directory / "release-gate.json").write_text(
            json.dumps(result), encoding="utf-8"
        )
    if "run" in files:
        (nightly / "run.json").write_text(
            json.dumps(
                {
                    "git_sha": sha,
                    "created_at": created_at,
                    "item_count": len(items) if item_count is None else item_count,
                    "edge_errors": edge_errors,
                    "golden_sha256": golden_sha,
                    "run_config": {"name": "tier-placeholder"},
                }
            ),
            encoding="utf-8",
        )
    if "report" in files:
        rerank_value = {"value": 0.0, "n": 9} if rerank is DEFAULT else rerank
        (nightly / "report.json").write_text(
            json.dumps(_report(items, rerank_value)), encoding="utf-8"
        )
    if "traces" in files:
        (nightly / "traces.jsonl").write_text(
            "".join(json.dumps(t) + "\n" for t in traces), encoding="utf-8"
        )
    if "absolute" in files:
        absolute = {
            "passed": True,
            "mode": "report",
            "rag_mode": "strict",
            "checks": rows if rows is not None else _ceiling_rows(items),
            "composition": {"languages": []},
            "stale_result": "passed",
            "failed": [],
            "exit_code": 0,
        }
        (nightly / "absolute.json").write_text(json.dumps(absolute), encoding="utf-8")
    return directory


def registration_lines(**overrides) -> str:
    items, _ = _items_and_traces()
    values = {
        "run_config_sha256": RUN_CONFIG,
        "golden_sha256": GOLDEN,
        "quality_gates_sha256": QUALITY_GATES,
        "noise_sha256": NOISE,
        "release_gate_sha256": RELEASE_GATE,
        "items_expected": len(items),
        "valid_runs_required": 1,
        "distinct_commits_required": 1,
        "rerank_skipped_max": 0,
        "d66_item": D66_ITEM,
    }
    values.update(overrides)
    return "".join(f"{key}: `{value}`\n" for key, value in values.items())


def write_registration(tmp_path: Path, text: str | None = None) -> Path:
    path = tmp_path / "GATES.md"
    path.write_text(
        "# Registration\n\n" + (text if text is not None else registration_lines()),
        encoding="utf-8",
    )
    return path


def collect(
    tmp_path: Path, registration: Path, runs: dict[str, Path], *extra: str
) -> tuple[int, dict | None, str]:
    out = tmp_path / "evidence.json"
    md = tmp_path / "evidence.md"
    out.unlink(missing_ok=True)
    md.unlink(missing_ok=True)
    args = [
        "collect",
        "--registration",
        str(registration),
        "--out",
        str(out),
        "--markdown",
        str(md),
    ]
    for name, directory in runs.items():
        args += ["--run", f"{name}={directory}"]
    code = main([*args, *extra])
    data = json.loads(out.read_text(encoding="utf-8")) if out.exists() else None
    text = md.read_text(encoding="utf-8") if md.exists() else ""
    return code, data, text


def run_of(data: dict, name: str) -> dict:
    return next(run for run in data["runs"] if run["name"] == name)


def test_collect_one_valid_run_writes_a_record(tmp_path):
    reg = write_registration(tmp_path)
    run = make_run(tmp_path / "runs", "run-1001")
    code, data, _ = collect(tmp_path, reg, {"run-1001": run})
    assert code == 0
    NightlyEvidence.model_validate(data)
    entry = run_of(data, "run-1001")
    assert entry["valid"] is True
    assert entry["invalid_reasons"] == []
    assert entry["sha"] == SHA_A
    assert entry["created_at"] == "2026-12-01T00:00:00Z"
    assert entry["items"] == len(_items_and_traces()[0])
    assert entry["edge_errors"] == 0
    assert entry["rerank_skipped"] == {"value": 0.0, "n": 9}
    assert entry["absolute_mode"] == "report"
    assert entry["hashes"]["run_config"] == RUN_CONFIG
    assert entry["hashes"]["golden"] == GOLDEN
    assert entry["hashes"]["quality_gates"] == QUALITY_GATES
    assert {p["part"] for p in entry["parts"]} == {
        "nightly_absolute",
        "judge_floors",
        "ship_check",
        "pr_smoke",
    }
    slices = {(c["check"], c["slice"]) for c in entry["ceilings"]}
    for name in ("overall", *(f"language:{lang}" for lang in LANGS)):
        assert ("false_answer_rate", name) in slices
        assert ("false_refusal_rate", name) in slices
    assert data["registration"]["sets"] == 1


def test_collect_counts_per_language_match_the_ceilings(tmp_path):
    reg = write_registration(tmp_path)
    run = make_run(tmp_path / "runs", "run-1001")
    _, data, _ = collect(tmp_path, reg, {"run-1001": run})
    entry = run_of(data, "run-1001")
    rows = {(c["check"], c["slice"]): c for c in entry["ceilings"]}
    assert set(entry["no_answer"]) == set(LANGS)
    for lang in LANGS:
        na = entry["no_answer"][lang]
        assert na == {
            "gated": 3,
            "server_refused": 1,
            "sentinel_refused": 1,
            "answered": 1,
            "sentinel_compliance": 0.5,
            "not_covered_label_answers": 1,
            "conversational_excluded": 1,
            "label_only_refused": 0,
        }
        assert (
            na["gated"]
            == na["server_refused"] + na["sentinel_refused"] + na["answered"]
        )
        assert (
            na["gated"]
            == rows[("false_answer_rate", f"language:{lang}")]["denominator"]
        )
        assert entry["answerable"][lang] == {
            "gated": 3,
            "sentinel_refused": 1,
            "server_refused": 0,
            "label_only_refused": 0,
            "label_only_answered": 0,
        }
        assert (
            entry["answerable"][lang]["gated"]
            == rows[("false_refusal_rate", f"language:{lang}")]["denominator"]
        )


def test_collect_conversational_items_are_counted_apart(tmp_path):
    reg = write_registration(tmp_path)
    run = make_run(tmp_path / "runs", "run-1001")
    _, data, _ = collect(tmp_path, reg, {"run-1001": run})
    entry = run_of(data, "run-1001")
    for lang in LANGS:
        assert entry["no_answer"][lang]["conversational_excluded"] == 1
        assert f"{lang}-small-talk" not in entry["false_answer_item_ids"]


def test_collect_false_answer_item_ids(tmp_path):
    reg = write_registration(tmp_path)
    run = make_run(tmp_path / "runs", "run-1001")
    _, data, _ = collect(tmp_path, reg, {"run-1001": run})
    assert run_of(data, "run-1001")["false_answer_item_ids"] == sorted(
        f"{lang}-na-answered" for lang in LANGS
    )


def test_collect_markdown_has_one_row_per_run_and_language(tmp_path):
    reg = write_registration(tmp_path)
    run = make_run(tmp_path / "runs", "run-1001")
    _, _, text = collect(tmp_path, reg, {"run-1001": run})
    for lang in LANGS:
        assert (
            sum(
                1
                for line in text.splitlines()
                if line.startswith(f"| run-1001 | {lang} |")
            )
            == 1
        )


@pytest.mark.parametrize("value", ["run-1001", "Bad Name=/tmp", "=x"])
def test_collect_malformed_run_value_is_an_input_error(tmp_path, value):
    reg = write_registration(tmp_path)
    out = tmp_path / "e.json"
    code = main(
        ["collect", "--registration", str(reg), "--out", str(out), "--run", value]
    )
    assert code == 2
    assert not out.exists()


def test_collect_name_given_twice_is_an_input_error(tmp_path):
    reg = write_registration(tmp_path)
    run = make_run(tmp_path / "runs", "run-1001")
    code, data, _ = collect(
        tmp_path, reg, {"run-1001": run}, "--run", f"run-1001={run}"
    )
    assert code == 2
    assert data is None


def test_collect_path_that_is_not_a_directory_is_an_input_error(tmp_path):
    reg = write_registration(tmp_path)
    code, data, _ = collect(tmp_path, reg, {"run-1001": tmp_path / "missing"})
    assert code == 2
    assert data is None


def test_collect_registration_missing_a_line_is_an_input_error(tmp_path, capsys):
    text = "".join(
        line + "\n"
        for line in registration_lines().splitlines()
        if not line.startswith("noise_sha256")
    )
    reg = write_registration(tmp_path, text)
    run = make_run(tmp_path / "runs", "run-1001")
    code, data, _ = collect(tmp_path, reg, {"run-1001": run})
    assert code == 2
    assert data is None
    assert "noise_sha256" in capsys.readouterr().err


# Task 2: validity rules, series, registration at commit, D-66, no text


def _codes(tmp_path: Path, run: Path, reg: Path | None = None) -> list[str]:
    reg = reg or write_registration(tmp_path)
    code, data, _ = collect(tmp_path, reg, {run.name: run})
    assert code == 0
    return run_of(data, run.name)["invalid_reasons"]


def test_validity_codes_tuple_has_nine_codes_result_missing_first():
    assert nightly_evidence.VALIDITY_CODES[0] == "result_missing"
    assert len(nightly_evidence.VALIDITY_CODES) == 9
    assert len(set(nightly_evidence.VALIDITY_CODES)) == 9


def test_invalid_skipped_part(tmp_path):
    parts = [dict(p) for p in PARTS_OK]
    parts[3] = {
        "part": "pr_smoke",
        "result": "skipped",
        "reason": "pr_smoke_not_completed",
    }
    assert _codes(tmp_path, make_run(tmp_path / "runs", "run-1", parts=parts)) == [
        "skipped_part"
    ]


def test_invalid_harness_incomplete(tmp_path):
    run = make_run(tmp_path / "runs", "run-1", files=("run", "report", "traces"))
    assert _codes(tmp_path, run) == ["harness_incomplete"]


def test_invalid_unparseable_nightly_file_is_harness_incomplete(tmp_path):
    run = make_run(tmp_path / "runs", "run-1")
    (run / "nightly" / "report.json").write_text("{not json", encoding="utf-8")
    assert _codes(tmp_path, run) == ["harness_incomplete"]


def test_invalid_item_count_mismatch(tmp_path):
    assert _codes(tmp_path, make_run(tmp_path / "runs", "run-1", item_count=3)) == [
        "item_count_mismatch"
    ]


def test_invalid_edge_errors(tmp_path):
    assert _codes(tmp_path, make_run(tmp_path / "runs", "run-1", edge_errors=2)) == [
        "edge_errors"
    ]


@pytest.mark.parametrize(
    "rerank",
    [{"value": 0.0, "n": 0}, {"value": None, "n": 4}, None, {"value": 0.25, "n": 4}],
)
def test_invalid_reranker_skipped(tmp_path, rerank):
    assert _codes(tmp_path, make_run(tmp_path / "runs", "run-1", rerank=rerank)) == [
        "reranker_skipped"
    ]


@pytest.mark.parametrize(
    "kwargs",
    [
        {"run_config_hash": "9" * 64},
        {"run_config_hash": None},
        {"golden_sha": "9" * 64},
        {
            "gate_hashes": {
                "quality_gates": "9" * 64,
                "release_gate": RELEASE_GATE,
                "noise": NOISE,
            }
        },
    ],
)
def test_invalid_unregistered_inputs(tmp_path, kwargs):
    assert _codes(tmp_path, make_run(tmp_path / "runs", "run-1", **kwargs)) == [
        "unregistered_inputs"
    ]


def test_invalid_several_codes_on_one_run(tmp_path):
    run = make_run(
        tmp_path / "runs",
        "run-1",
        edge_errors=1,
        item_count=1,
        run_config_hash="9" * 64,
    )
    assert _codes(tmp_path, run) == [
        "item_count_mismatch",
        "edge_errors",
        "unregistered_inputs",
    ]


def test_population_mismatch_on_a_differing_numerator(tmp_path):
    items, _ = _items_and_traces()
    rows = _ceiling_rows(items)
    for row in rows:
        if row["check"] == "false_refusal_rate" and row["slice"] == "language:it":
            row["numerator"] += 1
    assert _codes(tmp_path, make_run(tmp_path / "runs", "run-1", rows=rows)) == [
        "population_mismatch"
    ]


def test_population_conversational_items_counted_by_the_ceiling_are_a_mismatch(
    tmp_path,
):
    items, _ = _items_and_traces()
    run = make_run(
        tmp_path / "runs", "run-1", rows=_ceiling_rows(items, bump_conversational=True)
    )
    assert _codes(tmp_path, run) == ["population_mismatch"]


def test_population_conversational_items_left_out_keep_the_run_valid(tmp_path):
    assert _codes(tmp_path, make_run(tmp_path / "runs", "run-1")) == []


def test_population_parity_with_the_metric():
    rows = []
    for lang in LANGS:
        rows += [
            _item(f"{lang}-a1", lang, answerable=True, refused=False),
            _item(f"{lang}-a2", lang, answerable=True, refused=True),
            _item(f"{lang}-n1", lang, answerable=False, refused=True),
            _item(f"{lang}-n2", lang, answerable=False, refused=False),
            _item(f"{lang}-n3", lang, answerable=False, refused=False),
            _item(
                f"{lang}-c1",
                lang,
                answerable=False,
                refused=False,
                category="small_talk",
                expected_behavior="conversational",
            ),
            _item(f"{lang}-t1", lang, answerable=False, refused=False, split="test"),
            _item(
                f"{lang}-r1",
                lang,
                answerable=False,
                refused=False,
                report_only_reason="native_review_pending",
            ),
            _item(
                f"{lang}-p1",
                lang,
                answerable=True,
                refused=True,
                provenance="paraphrased",
            ),
        ]
    items = [ItemResult.model_validate(r) for r in rows]
    aggregated = aggregate(items, gate_split="dev")
    assert aggregated["gate_population"] == "all"
    members = nightly_evidence.report_gate_items(
        items, "dev", aggregated["gate_population"]
    )
    no_answer, answerable, conversational = nightly_evidence.split_population(members)
    totals = {"na": 0, "a": 0, "fa": 0, "fr": 0}
    for lang in LANGS:
        metrics = aggregated["by_language"][lang]
        na = [r for r in no_answer if r.language == lang]
        ans = [r for r in answerable if r.language == lang]
        assert len(na) == metrics.false_answer_rate.n
        assert len(ans) == metrics.false_refusal_rate.n
        assert sum(1 for r in na if not r.refused) == round(
            metrics.false_answer_rate.value * metrics.false_answer_rate.n
        )
        assert sum(1 for r in ans if r.refused) == round(
            metrics.false_refusal_rate.value * metrics.false_refusal_rate.n
        )
        assert sum(1 for r in conversational if r.language == lang) == 1
        totals["na"] += len(na)
        totals["a"] += len(ans)
    assert totals["na"] == aggregated["overall"].false_answer_rate.n
    assert totals["a"] == aggregated["overall"].false_refusal_rate.n


def test_early_stop_missing_key_is_skipped_part_and_harness_incomplete(tmp_path):
    parts = [
        {
            "part": "nightly_absolute",
            "result": "skipped",
            "reason": "reranker_key_missing",
        },
        {"part": "judge_floors", "result": "skipped", "reason": "reranker_key_missing"},
        {"part": "ship_check", "result": "not_applicable"},
        {"part": "pr_smoke", "result": "passed"},
    ]
    run = make_run(tmp_path / "runs", "run-1", parts=parts, files=())
    assert _codes(tmp_path, run) == ["skipped_part", "harness_incomplete"]


def test_early_stop_skipped_reranker_is_harness_incomplete_and_reranker_skipped(
    tmp_path,
):
    parts = [
        {"part": "nightly_absolute", "result": "failed", "reason": "reranker_skipped"},
        {"part": "judge_floors", "result": "failed", "reason": "reranker_skipped"},
        {"part": "ship_check", "result": "not_applicable"},
        {"part": "pr_smoke", "result": "passed"},
    ]
    run = make_run(
        tmp_path / "runs",
        "run-1",
        parts=parts,
        files=("run", "report", "traces"),
        rerank={"value": 0.4, "n": 9},
    )
    assert _codes(tmp_path, run) == ["harness_incomplete", "reranker_skipped"]


def test_early_stop_pr_smoke_skipped_on_a_complete_run_is_skipped_part_only(tmp_path):
    parts = [dict(p) for p in PARTS_OK]
    parts[3] = {
        "part": "pr_smoke",
        "result": "skipped",
        "reason": "pr_smoke_not_completed",
    }
    assert _codes(tmp_path, make_run(tmp_path / "runs", "run-1", parts=parts)) == [
        "skipped_part"
    ]


def test_early_stop_failed_judge_floors_and_pr_smoke_do_not_invalidate(tmp_path):
    parts = [
        {"part": "nightly_absolute", "result": "passed", "reason": "report_only"},
        {"part": "judge_floors", "result": "failed", "reason": "floor_not_met"},
        {"part": "ship_check", "result": "not_applicable"},
        {"part": "pr_smoke", "result": "failed", "reason": "pr_smoke_failed"},
    ]
    assert _codes(tmp_path, make_run(tmp_path / "runs", "run-1", parts=parts)) == []


def test_override_result_is_listed_invalid_and_its_text_is_not_copied(tmp_path):
    actor = "markeractor"
    reason = f"{MARKER} emergency override reason"
    result = {
        "sha": SHA_A,
        "result": "passed",
        "parts": [
            {"part": name, "result": "skipped", "reason": "overridden"}
            for name in ("nightly_absolute", "judge_floors", "ship_check", "pr_smoke")
        ],
        "gate_file_hashes": {
            "quality_gates": QUALITY_GATES,
            "release_gate": RELEASE_GATE,
            "noise": NOISE,
        },
        "source": "override",
        "actor": actor,
        "override_reason": reason,
        "created_at": "2026-12-01T00:00:00Z",
    }
    directory = tmp_path / "runs" / "run-1"
    directory.mkdir(parents=True)
    (directory / "release-gate.json").write_text(json.dumps(result), encoding="utf-8")
    reg = write_registration(tmp_path)
    code, data, text = collect(tmp_path, reg, {"run-1": directory})
    assert code == 0
    assert run_of(data, "run-1")["invalid_reasons"] == [
        "skipped_part",
        "harness_incomplete",
        "unregistered_inputs",
    ]
    dumped = json.dumps(data)
    for marker in (actor, MARKER):
        assert marker not in dumped
        assert marker not in text


def test_result_missing_with_run_json(tmp_path):
    run = make_run(
        tmp_path / "runs",
        "run-1",
        result=None,
        sha=SHA_B,
        created_at="2026-12-02T00:00:00Z",
    )
    reg = write_registration(tmp_path)
    code, data, _ = collect(tmp_path, reg, {"run-1": run})
    assert code == 0
    entry = run_of(data, "run-1")
    assert entry["invalid_reasons"] == ["result_missing"]
    assert entry["sha"] == SHA_B
    assert entry["created_at"] == "2026-12-02T00:00:00Z"
    assert entry["result"] is None
    assert entry["parts"] == []
    assert entry["registration_sets_at_commit"] is None


def test_result_missing_empty_directory(tmp_path):
    directory = tmp_path / "runs" / "run-1"
    directory.mkdir(parents=True)
    _, data, _ = collect(tmp_path, write_registration(tmp_path), {"run-1": directory})
    entry = run_of(data, "run-1")
    assert entry["invalid_reasons"] == ["result_missing"]
    assert entry["sha"] is None and entry["created_at"] is None


@pytest.mark.parametrize("content", ["{not json", json.dumps({"sha": "x"})])
def test_result_missing_unreadable_result(tmp_path, content):
    run = make_run(tmp_path / "runs", "run-1", result=None)
    (run / "release-gate.json").write_text(content, encoding="utf-8")
    assert _codes(tmp_path, run) == ["result_missing"]


def test_result_missing_looks_up_no_commit_and_does_not_affect_other_runs(
    tmp_path, commit_lookup
):
    commit_lookup[SHA_C] = None
    missing = make_run(tmp_path / "runs", "run-2", result=None, sha=SHA_C)
    valid = make_run(tmp_path / "runs", "run-1")
    code, data, _ = collect(
        tmp_path, write_registration(tmp_path), {"run-1": valid, "run-2": missing}
    )
    assert code == 0
    assert len(data["runs"]) == 2
    assert data["summary"]["valid_runs"] == 1
    assert data["summary"]["read_runs"] == ["run-1"]
    assert data["summary"]["invalid_runs"] == ["run-2"]
    assert run_of(data, "run-1")["valid"] is True


def _series(
    tmp_path: Path, commits: list[str], valid_runs: int = 5, distinct: int = 3
) -> dict:
    reg = write_registration(
        tmp_path,
        registration_lines(
            valid_runs_required=valid_runs, distinct_commits_required=distinct
        ),
    )
    runs = {}
    for index, sha in enumerate(commits):
        name = f"run-{index:02d}"
        runs[name] = make_run(
            tmp_path / "runs",
            name,
            sha=sha,
            created_at=f"2026-12-01T00:{index:02d}:00Z",
        )
    code, data, _ = collect(tmp_path, reg, runs)
    assert code == 0
    return data["summary"]


def test_series_five_runs_on_three_commits(tmp_path):
    summary = _series(tmp_path, [SHA_A, SHA_A, SHA_B, SHA_B, SHA_C])
    assert summary["enough"] is True
    assert len(summary["read_runs"]) == 5
    assert summary["not_read"] == []
    assert summary["valid_runs"] == 5
    assert summary["distinct_commits"] == 3


def test_series_five_on_one_commit_then_two_more_reads_seven(tmp_path):
    summary = _series(tmp_path, [SHA_A] * 5 + [SHA_B, SHA_C])
    assert summary["enough"] is True
    assert len(summary["read_runs"]) == 7
    assert summary["not_read"] == []


def test_series_eighth_valid_run_is_not_read(tmp_path):
    summary = _series(tmp_path, [SHA_A] * 5 + [SHA_B, SHA_C, SHA_C])
    assert len(summary["read_runs"]) == 7
    assert summary["not_read"] == ["run-07"]


def test_series_not_enough_reads_every_valid_run(tmp_path):
    summary = _series(tmp_path, [SHA_A] * 5)
    assert summary["enough"] is False
    assert len(summary["read_runs"]) == 5
    assert summary["distinct_commits"] == 1


def test_series_summary_lists_cover_runs_read_only(tmp_path):
    summary = _series(tmp_path, [SHA_A, SHA_B], valid_runs=1, distinct=1)
    assert summary["read_runs"] == ["run-00"]
    assert summary["not_read"] == ["run-01"]
    for lang in LANGS:
        entry = summary["per_language"][lang]
        assert [p["run"] for p in entry["false_answer"]] == ["run-00"]
        assert [p["run"] for p in entry["sentinel_compliance"]] == ["run-00"]
    assert {i["item_id"]: i["runs"] for i in summary["false_answer_items"]} == {
        f"{lang}-na-answered": 1 for lang in LANGS
    }
    assert summary["gate_files_unchanged"] is True


def test_enough_check_exits_3_and_still_writes(tmp_path):
    reg = write_registration(tmp_path, registration_lines(valid_runs_required=2))
    run = make_run(tmp_path / "runs", "run-1")
    code, data, _ = collect(tmp_path, reg, {"run-1": run}, "--check-enough")
    assert code == 3
    assert data["summary"]["enough"] is False
    code, _, _ = collect(tmp_path, reg, {"run-1": run})
    assert code == 0


def test_enough_check_exits_0_when_enough(tmp_path):
    code, data, _ = collect(
        tmp_path,
        write_registration(tmp_path),
        {"run-1": make_run(tmp_path / "runs", "run-1")},
        "--check-enough",
    )
    assert code == 0
    assert data["summary"]["enough"] is True


def test_unregistered_after_a_second_full_set(tmp_path):
    first = registration_lines()
    second = registration_lines(run_config_sha256="9" * 64)
    reg = write_registration(tmp_path, first + "\n## Amendment\n\n" + second)
    run = make_run(tmp_path / "runs", "run-1")
    code, data, _ = collect(tmp_path, reg, {"run-1": run})
    assert code == 0
    assert data["registration"]["sets"] == 2
    assert run_of(data, "run-1")["invalid_reasons"] == ["unregistered_inputs"]


@pytest.mark.parametrize(
    "text",
    [
        registration_lines() + "items_expected: 3\n",
        registration_lines()
        + "".join(
            line + "\n"
            for line in registration_lines().splitlines()
            if not line.startswith("d66_item")
        ),
    ],
)
def test_partial_set_is_an_input_error(tmp_path, text, capsys):
    reg = write_registration(tmp_path, text)
    code, data, _ = collect(
        tmp_path, reg, {"run-1": make_run(tmp_path / "runs", "run-1")}
    )
    assert code == 2
    assert data is None
    assert "full set" in capsys.readouterr().err


@pytest.mark.parametrize(
    "change",
    [
        {"valid_runs_required": 2},
        {"items_expected": 99},
        {"d66_item": "en-na-answered"},
    ],
)
def test_predates_registration_on_a_same_hash_amendment(
    tmp_path, commit_lookup, change
):
    first = registration_lines()
    both = first + "\n## Amendment\n\n" + registration_lines(**change)
    reg = write_registration(tmp_path, both)
    commit_lookup[SHA_A] = first
    commit_lookup[SHA_B] = both
    old = make_run(tmp_path / "runs", "run-old", sha=SHA_A)
    new = make_run(
        tmp_path / "runs", "run-new", sha=SHA_B, created_at="2026-12-02T00:00:00Z"
    )
    code, data, _ = collect(tmp_path, reg, {"run-old": old, "run-new": new})
    assert code == 0
    old_entry = run_of(data, "run-old")
    assert "predates_registration" in old_entry["invalid_reasons"]
    assert "unregistered_inputs" not in old_entry["invalid_reasons"]
    assert old_entry["registration_sets_at_commit"] == 1
    new_entry = run_of(data, "run-new")
    assert "predates_registration" not in new_entry["invalid_reasons"]
    assert new_entry["registration_sets_at_commit"] == 2
    assert "run-old" in data["summary"]["invalid_runs"]


def test_predates_registration_without_file_at_commit(tmp_path, commit_lookup):
    commit_lookup[SHA_A] = None
    assert _codes(tmp_path, make_run(tmp_path / "runs", "run-1")) == [
        "predates_registration"
    ]


def test_commit_missing_from_the_repository_is_an_input_error(
    tmp_path, monkeypatch, capsys
):
    def unknown(sha, relative_path, repo_root=None):
        raise nightly_evidence.InputError(
            f"commit {sha[:12]} is not in the local repository"
        )

    monkeypatch.setattr(nightly_evidence, "registration_text_at_commit", unknown)
    code, data, _ = collect(
        tmp_path,
        write_registration(tmp_path),
        {"run-1": make_run(tmp_path / "runs", "run-1")},
    )
    assert code == 2
    assert data is None
    assert SHA_A[:12] in capsys.readouterr().err


def test_commit_lookup_reads_a_real_repository(tmp_path):
    import subprocess

    from rag_eval.nightly_evidence import InputError

    real = REAL_TEXT_AT_COMMIT
    repo = tmp_path / "repo"
    repo.mkdir()

    def git(*args):
        return subprocess.run(
            [
                "git",
                "-c",
                "user.name=Placeholder",
                "-c",
                "user.email=placeholder@example.invalid",
                *args,
            ],
            cwd=repo,
            check=True,
            capture_output=True,
            text=True,
        ).stdout.strip()

    git("init", "-q")
    (repo / "other.txt").write_text("x\n", encoding="utf-8")
    git("add", "other.txt")
    git("commit", "-q", "-m", "first")
    first = git("rev-parse", "HEAD")
    (repo / "GATES.md").write_text("set one\n", encoding="utf-8")
    git("add", "GATES.md")
    git("commit", "-q", "-m", "second")
    second = git("rev-parse", "HEAD")
    assert real(first, "GATES.md", repo) is None
    assert real(second, "GATES.md", repo) == "set one\n"
    with pytest.raises(InputError):
        real("d" * 40, "GATES.md", repo)


def test_d66_item_in_tier_runs_and_answer_rules(tmp_path):
    rules = tmp_path / "p52"
    rules.mkdir()
    (rules / "run.json").write_text(
        json.dumps(
            {
                "git_sha": SHA_B,
                "created_at": "2026-12-03T00:00:00Z",
                "run_config": {"name": "p52-rules-on"},
            }
        ),
        encoding="utf-8",
    )
    trace = {
        "item_id": D66_ITEM,
        "query": MARKER,
        "refused": True,
        "refusal_origin": "model_relevance",
        "answer": MARKER,
    }
    (rules / "traces.jsonl").write_text(json.dumps(trace) + "\n", encoding="utf-8")
    reg = write_registration(tmp_path)
    run = make_run(tmp_path / "runs", "run-1")
    code, data, text = collect(
        tmp_path, reg, {"run-1": run}, "--answer-rules", f"p52-1={rules}"
    )
    assert code == 0
    assert run_of(data, "run-1")["d66"] == {
        "item_id": D66_ITEM,
        "present": True,
        "refused": False,
        "refusal_origin": None,
    }
    assert data["answer_rules_runs"] == [
        {
            "name": "p52-1",
            "git_sha": SHA_B,
            "created_at": "2026-12-03T00:00:00Z",
            "run_config": "p52-rules-on",
            "d66": {
                "item_id": D66_ITEM,
                "present": True,
                "refused": True,
                "refusal_origin": "model_relevance",
            },
        }
    ]
    assert data["summary"]["d66"] == {
        "tier_runs": 1,
        "tier_refused": 0,
        "tier_by_sentinel": 0,
        "answer_rules_runs": 1,
        "answer_rules_refused_by_sentinel": 1,
    }
    assert MARKER not in json.dumps(data)
    assert MARKER not in text


def test_no_text_marker_in_traces_is_never_stored(tmp_path):
    reg = write_registration(tmp_path)
    code, data, text = collect(
        tmp_path, reg, {"run-1": make_run(tmp_path / "runs", "run-1")}
    )
    assert code == 0
    assert MARKER not in json.dumps(data)
    assert MARKER not in text


def test_answer_rules_artifact_without_the_item_is_not_present(tmp_path):
    rules = tmp_path / "p52"
    rules.mkdir()
    (rules / "run.json").write_text(
        json.dumps({"git_sha": SHA_C, "created_at": "2026-12-03T00:00:00Z"}),
        encoding="utf-8",
    )
    (rules / "traces.jsonl").write_text(
        json.dumps({"item_id": "en-a-ok", "refused": False}) + "\n", encoding="utf-8"
    )
    reg = write_registration(tmp_path)
    code, data, _ = collect(
        tmp_path,
        reg,
        {"run-1": make_run(tmp_path / "runs", "run-1")},
        "--answer-rules",
        f"p52-1={rules}",
    )
    assert code == 0
    assert data["answer_rules_runs"][0]["d66"] == {
        "item_id": D66_ITEM,
        "present": False,
        "refused": None,
        "refusal_origin": None,
    }
    assert data["answer_rules_runs"][0]["run_config"] is None
    assert data["summary"]["d66"]["answer_rules_runs"] == 0


# Quick 261206-f2r: label-only refusals and label-only replies to answerable items


def _f2r_items_and_traces(*, answerable_mark: str = "answered") -> tuple[list[dict], list[dict]]:
    items, traces = _items_and_traces()
    for lang in LANGS:
        refused = answerable_mark == "refused"
        items.append(
            _item(f"{lang}-na-label", lang, answerable=False, refused=True, label_only="refused")
        )
        traces.append(
            {"item_id": f"{lang}-na-label", "query": MARKER, "refused": False, "refusal_origin": None,
             "answer": f"{PACKS[lang]} {MARKER}"}
        )  # fmt: skip
        items.append(
            _item(f"{lang}-a-label", lang, answerable=True, refused=refused, label_only=answerable_mark)
        )
        traces.append(
            {"item_id": f"{lang}-a-label", "query": MARKER, "refused": False, "refusal_origin": None,
             "answer": f"{PACKS[lang]} {MARKER}"}
        )  # fmt: skip
    return items, traces


def _f2r_report_reading(run: Path, reading: str | None) -> None:
    path = run / "nightly" / "report.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    if reading is not None:
        data["refusal_reading"] = reading
    path.write_text(json.dumps(data), encoding="utf-8")


def test_f2r_label_only_refusals_are_counted_apart(tmp_path):
    items, traces = _f2r_items_and_traces()
    reg = write_registration(tmp_path)
    run = make_run(tmp_path / "runs", "run-1001", items=items, traces=traces, item_count=len(items))
    _f2r_report_reading(run, "label_only_v1")
    _, data, text = collect(tmp_path, reg, {"run-1001": run})
    entry = run_of(data, "run-1001")
    assert entry["refusal_reading"] == "label_only_v1"
    assert "POPULATION_MISMATCH".lower() not in entry["invalid_reasons"]
    assert "population_mismatch" not in entry["invalid_reasons"]
    for lang in LANGS:
        na = entry["no_answer"][lang]
        assert na["label_only_refused"] == 1
        assert na["server_refused"] == 1
        assert na["sentinel_refused"] == 1
        assert na["answered"] == 1
        assert na["not_covered_label_answers"] == 1
        assert na["gated"] == na["server_refused"] + na["sentinel_refused"] + na["label_only_refused"] + na["answered"]
        assert na["sentinel_compliance"] == pytest.approx(1 / 3)
        assert f"{lang}-na-label" not in entry["false_answer_item_ids"]
        assert entry["answerable"][lang]["label_only_answered"] == 1
        assert entry["answerable"][lang]["label_only_refused"] == 0
    assert "Label-only refused" in text and "Label-only on answerable" in text


def test_f2r_answerable_label_only_refusal_is_in_the_false_refusal_numerator(tmp_path):
    items, traces = _f2r_items_and_traces(answerable_mark="refused")
    reg = write_registration(tmp_path)
    run = make_run(tmp_path / "runs", "run-1001", items=items, traces=traces, item_count=len(items))
    _f2r_report_reading(run, "label_only_v1")
    _, data, _ = collect(tmp_path, reg, {"run-1001": run})
    entry = run_of(data, "run-1001")
    assert "population_mismatch" not in entry["invalid_reasons"]
    for lang in LANGS:
        assert entry["answerable"][lang]["label_only_refused"] == 1
        assert entry["answerable"][lang]["server_refused"] == 0
        assert entry["answerable"][lang]["label_only_answered"] == 0


def test_f2r_report_without_the_key_records_o1_and_zero_counts(tmp_path):
    reg = write_registration(tmp_path)
    run = make_run(tmp_path / "runs", "run-1001")
    _, data, _ = collect(tmp_path, reg, {"run-1001": run})
    entry = run_of(data, "run-1001")
    assert entry["refusal_reading"] == "o1"
    for lang in LANGS:
        assert entry["no_answer"][lang]["label_only_refused"] == 0
        assert entry["answerable"][lang]["label_only_answered"] == 0
        assert entry["answerable"][lang]["label_only_refused"] == 0


def test_f2r_d66_outcome_carries_the_marker(tmp_path):
    items, traces = _items_and_traces()
    for item in items:
        if item["item_id"] == D66_ITEM:
            item.update(refused=True, label_only="refused")
    reg = write_registration(tmp_path)
    run = make_run(tmp_path / "runs", "run-1001", items=items, traces=traces)
    _f2r_report_reading(run, "label_only_v1")
    _, data, _ = collect(tmp_path, reg, {"run-1001": run})
    assert run_of(data, "run-1001")["d66"].get("label_only") == "refused"
