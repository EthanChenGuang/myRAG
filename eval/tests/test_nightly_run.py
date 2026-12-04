import json
import subprocess
from pathlib import Path

import pytest

from rag_eval.nightly_run import NightlyOutcome, run_nightly_tier

GOLDEN = Path("eval/fixtures/golden.jsonl")
DEFAULT_RERANK = {"value": 0.0, "n": 3}


class FakeRunner:
    """Answers each nightly step by the module or script it runs; writes the files the real step would write."""

    def __init__(
        self,
        out_dir: Path,
        codes: dict[str, int] | None = None,
        absolute: dict | None = None,
        write_absolute: bool = True,
        rerank: dict | None = DEFAULT_RERANK,
    ):
        self.out_dir = out_dir
        self.codes = codes or {}
        self.absolute = (
            absolute if absolute is not None else {"failed": [], "checks": []}
        )
        self.write_absolute = write_absolute
        self.rerank = rerank
        self.calls: list[list[str]] = []
        self.envs: list[dict[str, str]] = []
        self.kwargs: list[dict] = []

    @staticmethod
    def step(cmd: list[str]) -> str:
        joined = " ".join(cmd)
        if "run-nightly.mts" in joined or "run-smoke.mts" in joined:
            return "harness"
        if "rag_eval.runner" in joined:
            return "score"
        if "rag_eval.judge.run" in joined:
            return "judge"
        if "rag_eval.absolute_gate" in joined:
            return "absolute"
        raise AssertionError(f"unexpected command {cmd}")

    def __call__(self, cmd, **kwargs):
        assert isinstance(cmd, list), "commands are argument lists"
        assert kwargs.get("shell") in (None, False)
        self.calls.append(list(cmd))
        self.envs.append(dict(kwargs.get("env") or {}))
        self.kwargs.append(kwargs)
        name = self.step(cmd)
        code = self.codes.get(name, 0)
        if name == "harness" and code == 0:
            (self.out_dir / "traces.jsonl").write_text("", encoding="utf-8")
            (self.out_dir / "run.json").write_text(
                json.dumps({"effective_config_hash": "a" * 64}), encoding="utf-8"
            )
        if name == "score" and code == 0:
            report: dict = {"items": [{}, {}, {}]}
            if self.rerank is not None:
                report["rerank_skipped_rate"] = self.rerank
            (self.out_dir / "report.json").write_text(
                json.dumps(report), encoding="utf-8"
            )
        if name == "judge" and code == 0:
            (self.out_dir / "judge.json").write_text("{}", encoding="utf-8")
        if name == "absolute" and self.write_absolute:
            mode = cmd[cmd.index("--mode") + 1] if "--mode" in cmd else "enforce"
            (self.out_dir / "absolute.json").write_text(
                json.dumps({"mode": mode, **self.absolute}), encoding="utf-8"
            )
        return subprocess.CompletedProcess(cmd, code, "", "")

    def steps(self) -> list[str]:
        return [self.step(cmd) for cmd in self.calls]


def _parts(outcome: NightlyOutcome) -> dict[str, tuple[str, str | None]]:
    return {part.part: (part.result, part.reason) for part in outcome.parts}


def _run(tmp_path: Path, runner: FakeRunner, **kwargs) -> NightlyOutcome:
    return run_nightly_tier(
        GOLDEN,
        tmp_path,
        runner=runner,
        env={"PATH": "/usr/bin"},
        fingerprint=lambda: "f" * 64,
        **kwargs,
    )


def test_all_steps_pass(tmp_path):
    runner = FakeRunner(tmp_path)
    outcome = _run(tmp_path, runner)
    assert _parts(outcome) == {
        "nightly_absolute": ("passed", None),
        "judge_floors": ("passed", None),
    }
    assert runner.steps() == ["harness", "score", "judge", "absolute"]
    assert outcome.report_paths["report"] == tmp_path / "report.json"
    assert outcome.report_paths["absolute"] == tmp_path / "absolute.json"
    assert outcome.counts["items"] == 3
    assert outcome.effective_config_hash == "a" * 64


def test_judge_step_and_absolute_gate_get_calibration_gates_and_fingerprint(tmp_path):
    runner = FakeRunner(tmp_path)
    _run(tmp_path, runner)
    judge = next(cmd for cmd in runner.calls if FakeRunner.step(cmd) == "judge")
    assert "--calibration" in judge and judge[
        judge.index("--calibration") + 1
    ].endswith("eval/config/judge-calibration.json")
    assert "--gates" in judge and judge[judge.index("--gates") + 1].endswith(
        "eval/config/quality-gates.json"
    )
    absolute = next(cmd for cmd in runner.calls if FakeRunner.step(cmd) == "absolute")
    assert absolute[absolute.index("--tier") + 1] == "nightly"
    assert absolute[absolute.index("--judge-fingerprint") + 1] == "f" * 64
    assert absolute[absolute.index("--mode") + 1] == "enforce"
    harness = runner.calls[0]
    assert harness[harness.index("--generator") + 1] == "live"


def test_judge_keys_missing_skips_and_starts_no_later_step(tmp_path):
    runner = FakeRunner(tmp_path, codes={"judge": 3})
    outcome = _run(tmp_path, runner)
    parts = _parts(outcome)
    assert parts["judge_floors"] == ("skipped", "judge_keys_missing")
    assert parts["nightly_absolute"] == ("skipped", "judge_keys_missing")
    assert runner.steps() == ["harness", "score", "judge"]


def test_generator_key_missing_skips_before_any_paid_step(tmp_path):
    runner = FakeRunner(tmp_path, codes={"harness": 4})
    outcome = _run(tmp_path, runner)
    assert {result for result, _ in _parts(outcome).values()} == {"skipped"}
    assert runner.steps() == ["harness"]


def test_absolute_exit_11_names_the_failed_checks(tmp_path):
    absolute = {
        "failed": ["false_answer_rate_exceeded"],
        "checks": [{"check": "false_answer_rate", "result": "failed"}],
    }
    runner = FakeRunner(tmp_path, codes={"absolute": 11}, absolute=absolute)
    parts = _parts(_run(tmp_path, runner))
    assert parts["nightly_absolute"] == ("failed", "false_answer_rate_exceeded")
    assert parts["judge_floors"] == ("passed", None)


def test_floor_failure_fails_judge_floors_only(tmp_path):
    absolute = {
        "failed": ["floor_not_met"],
        "checks": [
            {
                "check": "floor_faithfulness",
                "result": "failed",
                "reason": "floor_not_met",
            }
        ],
    }
    runner = FakeRunner(tmp_path, codes={"absolute": 11}, absolute=absolute)
    parts = _parts(_run(tmp_path, runner))
    assert parts["judge_floors"] == ("failed", "floor_not_met")
    assert parts["nightly_absolute"] == ("passed", None)


def test_report_only_floor_cells_never_fail(tmp_path):
    absolute = {
        "failed": [],
        "checks": [
            {
                "check": "floor_faithfulness",
                "result": "report_only",
                "reason": "uncalibrated",
            }
        ],
    }
    runner = FakeRunner(tmp_path, absolute=absolute)
    assert _parts(_run(tmp_path, runner))["judge_floors"] == ("passed", None)


@pytest.mark.parametrize(
    ("failed", "reason"),
    [
        (["no_answer_share_below_min"], "composition"),
        (["required_no_answer_kind_missing"], "composition"),
        (["stale_share_exceeded"], "stale_share_exceeded"),
    ],
)
def test_absolute_exit_12(tmp_path, failed, reason):
    runner = FakeRunner(
        tmp_path, codes={"absolute": 12}, absolute={"failed": failed, "checks": []}
    )
    outcome = _run(tmp_path, runner)
    assert _parts(outcome)["nightly_absolute"] == ("failed", reason)


REPORT_MODE_FAIL = {
    "failed": [
        "false_answer_rate_exceeded",
        "false_refusal_rate_exceeded",
        "no_answer_share_below_min",
    ],
    "checks": [
        {"check": "false_answer_rate", "result": "failed"},
        {"check": "false_refusal_rate", "result": "failed"},
    ],
}


def test_report_mode_passes_report_to_the_absolute_gate(tmp_path):
    runner = FakeRunner(tmp_path)
    _run(tmp_path, runner, absolute_mode="report")
    absolute = next(cmd for cmd in runner.calls if FakeRunner.step(cmd) == "absolute")
    assert absolute[absolute.index("--mode") + 1] == "report"


def test_report_mode_records_absolute_failures_without_gating(tmp_path):
    runner = FakeRunner(tmp_path, absolute=REPORT_MODE_FAIL)
    outcome = _run(tmp_path, runner, absolute_mode="report")
    parts = _parts(outcome)
    assert parts["nightly_absolute"] == (
        "passed",
        "report_only__false_answer_rate_exceeded__false_refusal_rate_exceeded__composition",
    )
    assert parts["judge_floors"] == ("passed", None)
    assert outcome.report_only_checks == (
        "false_answer_rate_exceeded",
        "false_refusal_rate_exceeded",
        "composition",
    )
    assert outcome.failed_checks == ()
    assert json.loads((tmp_path / "absolute.json").read_text())["mode"] == "report"


def test_report_mode_clean_run_is_marked_report_only(tmp_path):
    parts = _parts(_run(tmp_path, FakeRunner(tmp_path), absolute_mode="report"))
    assert parts["nightly_absolute"] == ("passed", "report_only")


def test_report_mode_still_enforces_judge_floors(tmp_path):
    absolute = {
        "failed": ["false_answer_rate_exceeded", "floor_not_met"],
        "checks": [
            {"check": "false_answer_rate", "result": "failed"},
            {
                "check": "floor_faithfulness",
                "result": "failed",
                "reason": "floor_not_met",
            },
        ],
    }
    outcome = _run(
        tmp_path, FakeRunner(tmp_path, absolute=absolute), absolute_mode="report"
    )
    parts = _parts(outcome)
    assert parts["judge_floors"] == ("failed", "floor_not_met")
    assert parts["nightly_absolute"] == (
        "passed",
        "report_only__false_answer_rate_exceeded",
    )
    assert outcome.failed_checks == ("floor_not_met",)


def test_report_mode_judge_failure_still_fails_judge_floors(tmp_path):
    runner = FakeRunner(tmp_path, codes={"judge": 1})
    parts = _parts(_run(tmp_path, runner, absolute_mode="report"))
    assert parts["judge_floors"] == ("failed", "judge_failed")


def test_report_mode_needs_a_report_mode_absolute_file(tmp_path):
    class EnforcingRunner(FakeRunner):
        def __call__(self, cmd, **kwargs):
            result = super().__call__(cmd, **kwargs)
            if self.step(cmd) == "absolute":
                (self.out_dir / "absolute.json").write_text(
                    json.dumps({"mode": "enforce", "failed": [], "checks": []}),
                    encoding="utf-8",
                )
            return result

    parts = _parts(_run(tmp_path, EnforcingRunner(tmp_path), absolute_mode="report"))
    assert parts["nightly_absolute"] == ("failed", "internal_error")


def test_report_mode_nonzero_absolute_exit_is_internal_error(tmp_path):
    runner = FakeRunner(tmp_path, codes={"absolute": 11}, absolute=REPORT_MODE_FAIL)
    parts = _parts(_run(tmp_path, runner, absolute_mode="report"))
    assert parts["nightly_absolute"] == ("failed", "internal_error")


def test_report_mode_skipped_keys_stay_skipped(tmp_path):
    runner = FakeRunner(tmp_path, codes={"judge": 3})
    parts = _parts(_run(tmp_path, runner, absolute_mode="report"))
    assert parts["nightly_absolute"] == ("skipped", "judge_keys_missing")


def test_unknown_absolute_mode_is_refused(tmp_path):
    with pytest.raises(ValueError):
        _run(tmp_path, FakeRunner(tmp_path), absolute_mode="warn")


def test_absolute_exit_70_is_internal_error(tmp_path):
    runner = FakeRunner(tmp_path, codes={"absolute": 70})
    parts = _parts(_run(tmp_path, runner))
    assert parts["nightly_absolute"] == ("failed", "internal_error")


def test_missing_absolute_report_is_internal_error(tmp_path):
    runner = FakeRunner(tmp_path, write_absolute=False)
    parts = _parts(_run(tmp_path, runner))
    assert parts["nightly_absolute"] == ("failed", "internal_error")
    assert parts["judge_floors"] == ("failed", "internal_error")


def test_child_exception_never_raises(tmp_path):
    def broken(cmd, **kwargs):
        raise OSError("no such binary")

    outcome = run_nightly_tier(
        GOLDEN, tmp_path, runner=broken, env={}, fingerprint=lambda: None
    )
    assert {result for result, _ in _parts(outcome).values()} == {"failed"}


def test_env_is_the_callers_minus_excluded_names(tmp_path):
    runner = FakeRunner(tmp_path)
    run_nightly_tier(
        GOLDEN,
        tmp_path,
        runner=runner,
        env={
            "PATH": "/usr/bin",
            "GITHUB_TOKEN": "placeholder-token",
            "OPENAI_API_KEY": "placeholder",
        },
        exclude_env=["GITHUB_TOKEN"],
        fingerprint=lambda: None,
    )
    for env in runner.envs:
        assert "GITHUB_TOKEN" not in env
        assert env["OPENAI_API_KEY"] == "placeholder"


def test_base_url_runs_the_live_tier_against_the_app(tmp_path):
    runner = FakeRunner(tmp_path)
    # The live harness scores its own traces, so the fake writes report.json on the harness step.
    original = runner.__call__

    def with_report(cmd, **kwargs):
        result = original(cmd, **kwargs)
        if FakeRunner.step(cmd) == "harness":
            (tmp_path / "report.json").write_text(
                json.dumps({"items": [{}]}), encoding="utf-8"
            )
        return result

    outcome = run_nightly_tier(
        GOLDEN,
        tmp_path,
        base_url="https://app.example.test",
        runner=with_report,
        env={},
        fingerprint=lambda: None,
    )
    harness = runner.calls[0]
    assert "run-smoke.mts" in " ".join(harness)
    assert harness[harness.index("--base-url") + 1] == "https://app.example.test"
    assert "score" not in runner.steps()
    assert _parts(outcome)["nightly_absolute"] == ("passed", None)


def test_run_config_is_passed_to_the_in_process_harness(tmp_path):
    config = tmp_path / "tier.json"
    config.write_text("{}", encoding="utf-8")
    runner = FakeRunner(tmp_path)
    _run(tmp_path, runner, run_config=config)
    harness = runner.calls[0]
    assert harness[-2:] == ["--run-config", str(config.resolve())]


def test_no_run_config_means_no_run_config_argument(tmp_path):
    runner = FakeRunner(tmp_path)
    _run(tmp_path, runner)
    assert "--run-config" not in runner.calls[0]


def test_reranker_key_missing_skips_before_any_later_step(tmp_path):
    runner = FakeRunner(tmp_path, codes={"harness": 5})
    outcome = _run(tmp_path, runner, run_config=GOLDEN, require_rerank=True)
    assert _parts(outcome) == {
        "nightly_absolute": ("skipped", "reranker_key_missing"),
        "judge_floors": ("skipped", "reranker_key_missing"),
    }
    assert runner.steps() == ["harness"]


def test_require_rerank_with_zero_skips_runs_judge_and_absolute(tmp_path):
    runner = FakeRunner(tmp_path, rerank={"value": 0.0, "n": 3})
    outcome = _run(tmp_path, runner, require_rerank=True)
    assert runner.steps() == ["harness", "score", "judge", "absolute"]
    assert _parts(outcome)["judge_floors"] == ("passed", None)


@pytest.mark.parametrize(
    "rerank",
    [
        {"value": 0.25, "n": 4},
        {"value": 0.0, "n": 0},
        {"value": None, "n": 3},
        {"value": False, "n": 3},
        None,
    ],
)
def test_require_rerank_fails_a_run_whose_reranker_did_not_run(tmp_path, rerank):
    runner = FakeRunner(tmp_path, rerank=rerank)
    outcome = _run(tmp_path, runner, require_rerank=True)
    assert _parts(outcome) == {
        "nightly_absolute": ("failed", "reranker_skipped"),
        "judge_floors": ("failed", "reranker_skipped"),
    }
    assert outcome.failed_checks == ("reranker_skipped",)
    assert runner.steps() == ["harness", "score"]


def test_require_rerank_fails_an_unreadable_report(tmp_path):
    class BrokenReport(FakeRunner):
        def __call__(self, cmd, **kwargs):
            result = super().__call__(cmd, **kwargs)
            if self.step(cmd) == "score":
                (self.out_dir / "report.json").write_text("{not json", encoding="utf-8")
            return result

    runner = BrokenReport(tmp_path)
    outcome = _run(tmp_path, runner, require_rerank=True)
    assert _parts(outcome)["nightly_absolute"] == ("failed", "reranker_skipped")
    assert runner.steps() == ["harness", "score"]


def test_without_require_rerank_the_metric_is_not_read(tmp_path):
    runner = FakeRunner(tmp_path, rerank={"value": 0.5, "n": 2})
    outcome = _run(tmp_path, runner)
    assert runner.steps() == ["harness", "score", "judge", "absolute"]
    assert _parts(outcome)["nightly_absolute"] == ("passed", None)


def test_run_config_with_base_url_is_refused(tmp_path):
    with pytest.raises(ValueError):
        _run(
            tmp_path,
            FakeRunner(tmp_path),
            run_config=GOLDEN,
            base_url="https://app.example.test",
        )


def test_reranker_key_stays_in_the_child_env(tmp_path):
    runner = FakeRunner(tmp_path)
    run_nightly_tier(
        GOLDEN,
        tmp_path,
        runner=runner,
        env={
            "PATH": "/usr/bin",
            "GITHUB_TOKEN": "placeholder-token",
            "VOYAGE_API_KEY": "placeholder",
        },
        exclude_env=["GITHUB_TOKEN"],
        fingerprint=lambda: None,
        run_config=GOLDEN,
        require_rerank=True,
    )
    for env in runner.envs:
        assert env["VOYAGE_API_KEY"] == "placeholder"
        assert "GITHUB_TOKEN" not in env
