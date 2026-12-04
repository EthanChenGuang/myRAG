import json
from pathlib import Path

import pytest
from rag_sidecar.contracts.report import ItemResult

from rag_eval import nightly_evidence
from rag_eval.metrics import aggregate
from rag_eval.nightly_evidence import NightlyEvidence, main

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
