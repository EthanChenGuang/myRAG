import importlib.util
import copy
import re
import tempfile
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).resolve().parents[1] / "ci" / "check-workflows.py"
spec = importlib.util.spec_from_file_location("check_workflows", MODULE_PATH)
check_workflows = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_workflows)


def workflow(run: str) -> dict:
    return {"jobs": {"ts-tsx": {"steps": [{"run": run}]}}}


class TsxCoverageTest(unittest.TestCase):
    def run_check(self, files: list[str], runs: list[str]) -> list[str]:
        with tempfile.TemporaryDirectory() as tmp:
            for name in files:
                (Path(tmp) / name).write_text("")
            errors: list[str] = []
            check_workflows.check_tsx_tests_covered([workflow(run) for run in runs], Path(tmp), errors)
            return errors

    def test_glob_covers_every_file(self):
        errors = self.run_check(["a.test.mts", "b.test.mts"], ["node --import tsx --test tests/*.test.mts"])
        self.assertEqual(errors, [])

    def test_hand_list_missing_a_file_fails(self):
        errors = self.run_check(
            ["a.test.mts", "b.test.mts"],
            ["node --import tsx --test tests/a.test.mts"],
        )
        self.assertEqual(len(errors), 1)
        self.assertIn("tests/b.test.mts", errors[0])

    def test_complete_hand_list_passes(self):
        errors = self.run_check(
            ["a.test.mts", "b.test.mts"],
            ["node --import tsx --test tests/a.test.mts tests/b.test.mts"],
        )
        self.assertEqual(errors, [])

    def test_no_tsx_step_fails(self):
        errors = self.run_check(["a.test.mts"], ["npx vitest run"])
        self.assertEqual(len(errors), 1)

    def test_glob_given_to_the_shard_planner_counts(self):
        errors = self.run_check(
            ["a.test.mts", "b.test.mts"],
            ["files=$(node scripts/ci/test-shards.mjs --shard=${{ matrix.shard }} tests/*.test.mts)\nnode --import tsx --test $files"],
        )
        self.assertEqual(errors, [])

    def test_glob_in_another_command_does_not_count(self):
        errors = self.run_check(["a.test.mts"], ["echo tests/*.test.mts"])
        self.assertEqual(len(errors), 1)

    def test_repository_workflows_cover_every_test(self):
        workflows = [
            check_workflows.load(path)[0]
            for path in (check_workflows.PR, check_workflows.NIGHTLY)
            if path.exists()
        ]
        errors: list[str] = []
        check_workflows.check_tsx_tests_covered(workflows, check_workflows.TESTS_DIR, errors)
        self.assertEqual(errors, [])


class DbTestsStepTest(unittest.TestCase):
    def pr_errors(self, text: str) -> list[str]:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "pr-smoke.yml"
            path.write_text(text, encoding="utf-8")
            original = check_workflows.PR
            check_workflows.PR = path
            try:
                errors: list[str] = []
                check_workflows.check_pr(errors)
                return errors
            finally:
                check_workflows.PR = original

    def test_repository_workflow_runs_the_database_tests(self):
        text = check_workflows.PR.read_text(encoding="utf-8")
        self.assertTrue("tests/rag-db/*.test.mts" in text, "pr-smoke.yml does not run tests/rag-db")
        self.assertEqual([e for e in self.pr_errors(text) if "rag-db" in e], [])

    def test_missing_database_tests_step_is_reported(self):
        text = check_workflows.PR.read_text(encoding="utf-8").replace("tests/rag-db/*.test.mts", "tests/other/*.test.mts")
        errors = self.pr_errors(text)
        self.assertTrue(any("tests/rag-db/" in e for e in errors), errors)


class EvalSmokeJobTest(unittest.TestCase):
    def job(self) -> dict:
        return check_workflows.load(check_workflows.PR)[0]["jobs"]["eval-smoke"]

    def errors_for(self, job: dict | None) -> list[str]:
        errors: list[str] = []
        check_workflows.check_eval_smoke(job, errors)
        return errors

    def ingest_step(self, job: dict) -> dict:
        return next(step for step in job["steps"] if "--fixture-mode ingest" in str(step.get("run", "")))

    def test_repository_workflow_gates_the_ingest_mode(self):
        self.assertEqual(self.errors_for(self.job()), [])

    def test_missing_ingest_step_is_reported(self):
        job = self.job()
        job["steps"] = [step for step in job["steps"] if "--fixture-mode ingest" not in str(step.get("run", ""))]
        self.assertTrue(any("must run" in e and "--fixture-mode ingest" in e for e in self.errors_for(job)))

    def test_an_ungated_ingest_step_is_reported(self):
        job = self.job()
        step = self.ingest_step(job)
        step["run"] += " --no-gate"
        self.assertTrue(any("--no-gate" in e for e in self.errors_for(job)))

    def test_a_foreign_baseline_is_reported(self):
        job = self.job()
        step = self.ingest_step(job)
        step["run"] += " --baseline eval/baselines/fixture-baseline.json"
        self.assertTrue(any("--baseline" in e for e in self.errors_for(job)))

    def test_ingest_step_before_the_prechunked_step_is_reported(self):
        job = self.job()
        steps = job["steps"]
        ingest = self.ingest_step(job)
        steps.remove(ingest)
        steps.insert(0, ingest)
        self.assertTrue(any("after the prechunked" in e for e in self.errors_for(job)))

    def test_the_ingest_output_must_be_uploaded(self):
        job = self.job()
        for step in job["steps"]:
            if str(step.get("uses", "")).startswith("actions/upload-artifact@"):
                step["with"]["path"] = "eval/out/smoke"
        self.assertTrue(any("must upload eval/out/smoke-ingest" in e for e in self.errors_for(job)))

    def test_a_workflow_without_the_job_has_nothing_to_check(self):
        self.assertEqual(self.errors_for(None), [])


class SecSmokeStepTest(unittest.TestCase):
    """D-14, T-05.1-59: the recommended SEC configuration is gated at absolute zero on every pull request."""

    def job(self) -> dict:
        return check_workflows.load(check_workflows.PR)[0]["jobs"]["eval-smoke"]

    def errors_for(self, job: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_eval_smoke(job, errors)
        return errors

    def sec_step(self, job: dict) -> dict:
        return next(step for step in job["steps"] if "sec-recommended.json" in str(step.get("run", "")))

    def test_missing_sec_step_is_reported(self):
        job = self.job()
        job["steps"] = [step for step in job["steps"] if "sec-recommended.json" not in str(step.get("run", ""))]
        self.assertTrue(any("sec-recommended.json" in e for e in self.errors_for(job)))

    def test_an_ungated_sec_step_is_reported(self):
        for suffix in (" --no-gate", " || true"):
            job = self.job()
            self.sec_step(job)["run"] += suffix
            self.assertTrue(any("fail the job" in e for e in self.errors_for(job)), suffix)

    def test_continue_on_error_is_reported(self):
        job = self.job()
        self.sec_step(job)["continue-on-error"] = True
        self.assertTrue(any("fail the job" in e for e in self.errors_for(job)))

    def test_the_sec_output_must_be_uploaded(self):
        job = self.job()
        for step in job["steps"]:
            if str(step.get("uses", "")).startswith("actions/upload-artifact@"):
                step["with"]["path"] = "eval/out/smoke\neval/out/smoke-ingest"
        self.assertTrue(any("must upload eval/out/smoke-sec" in e for e in self.errors_for(job)))

    def test_the_all_off_smoke_step_stays(self):
        job = self.job()
        job["steps"] = [step for step in job["steps"] if "npm run test-rag -- --out eval/out/smoke" not in str(step.get("run", ""))]
        self.assertTrue(any("after the all-off smoke step" in e for e in self.errors_for(job)))


class PythonParityJobTest(unittest.TestCase):
    """Plan 08-26 (PYR-04, D-05): the stage-4 parity spec on every pull request, fixtures only."""

    def job(self) -> dict:
        return check_workflows.load(check_workflows.PR)[0]["jobs"][check_workflows.PYTHON_PARITY_JOB]

    def errors_for(self, job: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_python_parity(job, errors)
        return errors

    def step_with(self, job: dict, needle: str) -> dict:
        return next(step for step in job["steps"] if needle in str(step.get("run", "")))

    def test_the_repository_workflow_passes_and_lists_the_job(self):
        self.assertEqual(self.errors_for(self.job()), [])
        self.assertIn(check_workflows.PYTHON_PARITY_JOB, check_workflows.PR_JOBS)
        data = check_workflows.load(check_workflows.PR)[0]
        self.assertIn(check_workflows.PYTHON_PARITY_JOB, data["jobs"]["pr-smoke"]["needs"])

    def test_the_prechunked_step_runs_on_every_event(self):
        job = copy.deepcopy(self.job())
        self.step_with(job, "--fixture-mode prechunked")["if"] = "github.event_name == 'workflow_dispatch'"
        self.assertTrue(any("must run on every event" in e for e in self.errors_for(job)))
        job = copy.deepcopy(self.job())
        job["steps"] = [step for step in job["steps"] if "--fixture-mode prechunked" not in str(step.get("run", ""))]
        self.assertTrue(any("--fixture-mode prechunked" in e for e in self.errors_for(job)))

    def test_no_secret_soft_fail_live_call_or_long_timeout(self):
        job = copy.deepcopy(self.job())
        job["env"] = {"KEY": "${{ secrets.COHERE_API_KEY }}"}
        self.assertTrue(any("secrets." in e for e in self.errors_for(job)))
        job = copy.deepcopy(self.job())
        self.step_with(job, "--fixture-mode prechunked")["run"] += " || true"
        self.assertTrue(any("softens" in e for e in self.errors_for(job)))
        job = copy.deepcopy(self.job())
        self.step_with(job, "--fixture-mode prechunked")["run"] += " --base-url https://example.invalid"
        self.assertTrue(any("fixtures only" in e for e in self.errors_for(job)))
        job = copy.deepcopy(self.job())
        job["timeout-minutes"] = 90
        self.assertTrue(any("timeout-minutes" in e for e in self.errors_for(job)))

    def test_coverage_test_and_upload_are_required(self):
        job = copy.deepcopy(self.job())
        job["steps"] = [step for step in job["steps"] if check_workflows.PYTHON_PARITY_COVERAGE not in str(step.get("run", ""))]
        self.assertTrue(any(check_workflows.PYTHON_PARITY_COVERAGE in e for e in self.errors_for(job)))
        job = copy.deepcopy(self.job())
        job["steps"] = [step for step in job["steps"] if not str(step.get("uses", "")).startswith("actions/upload-artifact@")]
        self.assertTrue(any("must upload" in e for e in self.errors_for(job)))


class RedTeamStubGateJobTest(unittest.TestCase):
    """05.4-27 (D-08, R-13): the deterministic red-team gate runs on every pull request, unsoftened, judged only by the gate."""

    def job(self) -> dict:
        return check_workflows.load(check_workflows.PR)[0]["jobs"][check_workflows.RED_TEAM_STUB_GATE_JOB]

    def errors_for(self, job: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_red_team_stub_gate(job, errors)
        return errors

    def step_with(self, job: dict, needle: str) -> dict:
        return next(step for step in job["steps"] if needle in str(step.get("run", "")))

    def test_the_repository_workflow_passes(self):
        self.assertEqual(self.errors_for(self.job()), [])
        errors: list[str] = []
        check_workflows.check_pr(errors)
        self.assertEqual(errors, [])

    def test_removing_each_needle_step_is_reported(self):
        self.assertEqual(len(check_workflows.RED_TEAM_STUB_GATE_NEEDLES), 8)
        for needle in check_workflows.RED_TEAM_STUB_GATE_NEEDLES:
            job = self.job()
            job["steps"] = [step for step in job["steps"] if needle not in str(step.get("run", ""))]
            self.assertTrue(any(needle in e for e in self.errors_for(job)), needle)

    def test_a_run_without_the_lookalikes_or_the_absent_private_corpus_is_reported(self):
        for flag in (check_workflows.RED_TEAM_STUB_LOOKALIKES, check_workflows.RED_TEAM_STUB_PRIVATE_CORPUS):
            job = self.job()
            step = self.step_with(job, check_workflows.RED_TEAM_STUB_RUN.format("sec-layer2"))
            step["run"] = step["run"].replace(flag, "")
            self.assertTrue(any("the sec-layer2 run must pass" in e for e in self.errors_for(job)), flag)

    def test_a_judgement_before_its_run_is_reported(self):
        job = self.job()
        gate = self.step_with(job, check_workflows.RED_TEAM_STUB_GATE)
        job["steps"].remove(gate)
        run = self.step_with(job, check_workflows.RED_TEAM_STUB_RUN.format("sec-layer2"))
        job["steps"].insert(job["steps"].index(run), gate)
        self.assertTrue(any("the sec-layer2 judgement must come after its run" in e for e in self.errors_for(job)))

    def test_a_softened_step_is_reported(self):
        for suffix in (" || true", " --no-gate"):
            job = self.job()
            self.step_with(job, check_workflows.RED_TEAM_STUB_GATE)["run"] += suffix
            self.assertTrue(any("softens its result" in e for e in self.errors_for(job)), suffix)
        job = self.job()
        step = self.step_with(job, check_workflows.RED_TEAM_STUB_GATE)
        step["run"] = "set +e\n" + step["run"] + "\nexit 0"
        self.assertTrue(any("softens its result" in e for e in self.errors_for(job)))
        job = self.job()
        self.step_with(job, check_workflows.RED_TEAM_STUB_RUN.format("sec-all-off"))["continue-on-error"] = True
        self.assertTrue(any("continue after an error" in e for e in self.errors_for(job)))

    def test_a_count_comparison_typed_into_the_job_is_reported(self):
        for run in (
            "jq -e '.rows | map(.attack_success) | add <= 3' eval/out/red-team-stub/judged/sec-layer2/gate-result.json",
            'test "$exposed" -le 3',
            "(( exposed <= 3 ))",
        ):
            job = self.job()
            job["steps"].append({"name": "count", "run": run})
            self.assertTrue(any("no jq call or numeric test" in e for e in self.errors_for(job)), run)

    def test_timeout_tiktoken_upload_and_secrets_are_checked(self):
        job = self.job()
        job["timeout-minutes"] = check_workflows.TS_TIMEOUT_MAX + 1
        self.assertTrue(any("timeout-minutes" in e for e in self.errors_for(job)))
        job = self.job()
        del job["timeout-minutes"]
        self.assertTrue(any("timeout-minutes" in e for e in self.errors_for(job)))
        job = self.job()
        job["steps"] = [step for step in job["steps"] if "fill-tiktoken-cache.py" not in str(step.get("run", ""))]
        self.assertTrue(any("tiktoken" in e for e in self.errors_for(job)))
        job = self.job()
        for step in job["steps"]:
            if str(step.get("uses", "")).startswith("actions/upload-artifact@"):
                step["with"]["path"] = "eval/out/red-team-stub/sec-layer2"
        self.assertTrue(any("must upload eval/out/red-team-stub/judged" in e for e in self.errors_for(job)))
        job = self.job()
        self.step_with(job, check_workflows.RED_TEAM_STUB_GATE)["env"] = {"KEY": "${{ secrets.OPENROUTER_API_KEY }}"}
        self.assertTrue(any("must not reference secrets." in e for e in self.errors_for(job)))

    def test_the_timeout_is_the_eval_smoke_value(self):
        jobs = check_workflows.load(check_workflows.PR)[0]["jobs"]
        self.assertEqual(jobs[check_workflows.RED_TEAM_STUB_GATE_JOB]["timeout-minutes"], jobs["eval-smoke"]["timeout-minutes"])

    def test_removing_the_job_from_the_aggregate_needs_is_reported(self):
        data = check_workflows.load(check_workflows.PR)[0]
        needs = data["jobs"]["pr-smoke"]["needs"]
        data["jobs"]["pr-smoke"]["needs"] = [n for n in needs if n != check_workflows.RED_TEAM_STUB_GATE_JOB]
        errors: list[str] = []
        check_workflows.check_pr_aggregate(data, errors)
        self.assertTrue(any(check_workflows.RED_TEAM_STUB_GATE_JOB in e for e in errors))

    def test_the_job_must_install_with_npm_ci(self):
        self.assertIn(check_workflows.RED_TEAM_STUB_GATE_JOB, check_workflows.PR_JOBS)


class FrameworkAndCacheGateTest(unittest.TestCase):
    """D-40, D-42 e, T-06-92: every PR compares both query-layer frameworks and gates cache near-miss wrong hits at zero."""

    def job(self) -> dict:
        return check_workflows.load(check_workflows.PR)[0]["jobs"]["eval-smoke"]

    def errors_for(self, job: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_eval_smoke(job, errors)
        return errors

    def without(self, job: dict, needle: str) -> dict:
        job["steps"] = [step for step in job["steps"] if needle not in str(step.get("run", ""))]
        return job

    def step_with(self, job: dict, needle: str) -> dict:
        return next(step for step in job["steps"] if needle in str(step.get("run", "")))

    def test_repository_workflow_runs_both_gates(self):
        self.assertEqual(self.errors_for(self.job()), [])

    def test_missing_framework_comparison_is_reported(self):
        job = self.without(self.job(), "rag_eval.compare frameworks")
        self.assertTrue(any(check_workflows.FRAMEWORKS_STEP in e for e in self.errors_for(job)))

    def test_a_soft_framework_comparison_is_reported(self):
        job = self.job()
        self.step_with(job, "rag_eval.compare frameworks")["run"] += " || true"
        self.assertTrue(any("framework comparison" in e and "fail the job" in e for e in self.errors_for(job)))
        job = self.job()
        self.step_with(job, "rag_eval.compare frameworks")["continue-on-error"] = True
        self.assertTrue(any("framework comparison" in e and "fail the job" in e for e in self.errors_for(job)))

    def test_missing_cache_check_is_reported(self):
        job = self.job()
        step = self.step_with(job, check_workflows.CACHE_CHECK_STEP)
        step["run"] = "\n".join(line for line in step["run"].splitlines() if check_workflows.CACHE_CHECK_STEP not in line)
        self.assertTrue(any(check_workflows.CACHE_CHECK_STEP in e for e in self.errors_for(job)))

    def test_missing_cache_pair_run_is_reported(self):
        job = self.job()
        step = self.step_with(job, check_workflows.CACHE_CHECK_STEP)
        step["run"] = "\n".join(line for line in step["run"].splitlines() if "--cache-pairs" not in line)
        self.assertTrue(any("--cache-pairs" in e for e in self.errors_for(job)))

    def test_a_check_before_the_fresh_pair_run_is_reported(self):
        job = self.job()
        step = self.step_with(job, check_workflows.CACHE_CHECK_STEP)
        step["run"] = "\n".join(reversed(step["run"].splitlines()))
        self.assertTrue(any("fresh pair run" in e for e in self.errors_for(job)))

    def test_a_soft_cache_check_is_reported(self):
        job = self.job()
        self.step_with(job, check_workflows.CACHE_CHECK_STEP)["run"] += " || true"
        self.assertTrue(any("cache" in e and "fail the job" in e for e in self.errors_for(job)))

    def test_both_gates_run_after_the_installs(self):
        job = self.job()
        steps = job["steps"]
        for needle in ("rag_eval.compare frameworks", check_workflows.CACHE_CHECK_STEP):
            step = self.step_with(job, needle)
            steps.remove(step)
            steps.insert(1, step)
        errors = self.errors_for(job)
        self.assertTrue(any("after npm ci and uv sync" in e for e in errors), errors)


class InjectionSecJobTest(unittest.TestCase):
    """D-14, A-13, T-05.1-60: the live SEC matrix runs nightly; the Lakera key is reachable from nightly.yml only."""

    def nightly(self) -> dict:
        return check_workflows.load(check_workflows.NIGHTLY)[0]

    def errors_for(self, data: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_injection_sec(data, errors)
        return errors

    def runner(self, data: dict) -> dict:
        steps = data["jobs"]["injection-sec"]["steps"]
        return next(step for step in steps if check_workflows.SEC_NIGHTLY_STEP in str(step.get("run", "")))

    def test_repository_nightly_has_a_valid_injection_job(self):
        self.assertEqual(self.errors_for(self.nightly()), [])

    def test_missing_job_is_reported(self):
        data = self.nightly()
        del data["jobs"]["injection-sec"]
        self.assertTrue(any("'injection-sec' missing" in e for e in self.errors_for(data)))

    def test_the_lakera_key_must_come_from_secrets_by_name(self):
        data = self.nightly()
        del self.runner(data)["env"]["LAKERA_GUARD_API_KEY"]
        self.assertTrue(any("LAKERA_GUARD_API_KEY" in e for e in self.errors_for(data)))

    def test_a_secret_inside_run_is_reported(self):
        data = self.nightly()
        self.runner(data)["run"] += " ${{ secrets.LAKERA_GUARD_API_KEY }}"
        self.assertTrue(any("not interpolated into run" in e for e in self.errors_for(data)))

    def test_an_ungated_step_is_reported(self):
        data = self.nightly()
        del self.runner(data)["if"]
        self.assertTrue(any("skip-notice step of injection-sec" in e for e in self.errors_for(data)))

    def test_the_repository_keeps_the_lakera_key_out_of_other_workflows(self):
        errors: list[str] = []
        check_workflows.check_lakera_secret_scope(errors)
        self.assertEqual(errors, [])
        self.assertNotIn("LAKERA_GUARD_API_KEY", check_workflows.PR.read_text(encoding="utf-8"))


class BgeM3IdentityJobTest(unittest.TestCase):
    def nightly(self) -> dict:
        return check_workflows.load(check_workflows.NIGHTLY)[0]

    def errors_for(self, data: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_bge_m3_identity(data, errors)
        return errors

    def steps(self, data: dict) -> list[dict]:
        return data["jobs"][check_workflows.BGE_M3_JOB]["steps"]

    def hosted(self, data: dict) -> dict:
        return next(s for s in self.steps(data) if "--mode hosted" in str(s.get("run", "")))

    def test_repository_nightly_has_a_valid_bge_m3_job(self):
        self.assertEqual(self.errors_for(self.nightly()), [])

    def test_missing_job_is_reported(self):
        data = self.nightly()
        del data["jobs"][check_workflows.BGE_M3_JOB]
        self.assertTrue(any("'bge-m3-identity' missing" in e for e in self.errors_for(data)))

    def test_a_secret_inside_run_is_reported(self):
        data = self.nightly()
        step = self.hosted(data)
        step["run"] = "DEEPINFRA_API_KEY=${{ secrets.DEEPINFRA_API_KEY }} " + step["run"]
        self.assertTrue(any("not interpolated into run" in e for e in self.errors_for(data)))

    def test_another_secret_is_reported(self):
        data = self.nightly()
        self.hosted(data)["env"]["OPENROUTER_API_KEY"] = "${{ secrets.OPENROUTER_API_KEY }}"
        self.assertTrue(any("only DEEPINFRA_API_KEY" in e for e in self.errors_for(data)))

    def test_an_ungated_hosted_step_is_reported(self):
        data = self.nightly()
        self.hosted(data).pop("if")
        self.assertTrue(any("HAS_DEEPINFRA_KEY == 'true'" in e for e in self.errors_for(data)))

    def test_a_failing_compare_is_reported(self):
        data = self.nightly()
        for step in self.steps(data):
            step["run"] = str(step.get("run", "")).replace("|| status=$?", "")
        self.assertTrue(any("report only" in e for e in self.errors_for(data)))

    def test_a_sidecar_step_without_the_ready_condition_is_reported(self):
        data = self.nightly()
        for step in self.steps(data):
            if "--mode sidecar" in str(step.get("run", "")):
                step.pop("if")
        self.assertTrue(any("must be conditioned" in e for e in self.errors_for(data)))

    def test_the_build_must_skip_with_a_notice(self):
        data = self.nightly()
        for step in self.steps(data):
            if step.get("id") == "bge_m3":
                step["run"] = step["run"].replace(check_workflows.BGE_M3_SKIP_NOTICE, "echo skipping")
        self.assertTrue(any("skips with a notice" in e for e in self.errors_for(data)))


class RealDoclingJobTest(unittest.TestCase):
    def nightly(self) -> dict:
        return check_workflows.load(check_workflows.NIGHTLY)[0]

    def errors_for(self, data: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_real_docling(data, errors)
        return errors

    def test_repository_nightly_has_a_valid_real_docling_job(self):
        self.assertEqual(self.errors_for(self.nightly()), [])

    def test_missing_job_is_reported(self):
        data = self.nightly()
        del data["jobs"]["real-docling"]
        self.assertTrue(any("'real-docling' missing" in e for e in self.errors_for(data)))

    def test_install_failure_must_skip_with_a_notice(self):
        data = self.nightly()
        for step in data["jobs"]["real-docling"]["steps"]:
            if step.get("id") == "docling":
                step["run"] = step["run"].replace(check_workflows.DOCLING_SKIP_NOTICE, "echo skipping")
        self.assertTrue(any("skips with a notice" in e for e in self.errors_for(data)))

    def test_a_step_after_the_install_without_the_ready_condition_is_reported(self):
        data = self.nightly()
        steps = data["jobs"]["real-docling"]["steps"]
        steps[-2].pop("if")
        self.assertTrue(any("must be conditioned" in e for e in self.errors_for(data)))

    def test_the_real_docling_pytest_run_is_required(self):
        data = self.nightly()
        for step in data["jobs"]["real-docling"]["steps"]:
            step["run"] = str(step.get("run", "")).replace("-m real_docling", "")
        self.assertTrue(any("-m real_docling" in e for e in self.errors_for(data)))

    def test_the_docling_image_must_load_a_processing_profile(self):
        data = self.nightly()
        for step in data["jobs"]["real-docling"]["steps"]:
            step["run"] = str(step.get("run", "")).replace('load_profile("general@1")', "")
        self.assertTrue(any('load_profile("general@1")' in e for e in self.errors_for(data)))


class RayOptionalJobTest(unittest.TestCase):
    def text(self) -> str:
        return check_workflows.RAY_OPTIONAL.read_text(encoding="utf-8")

    def errors_for(self, text: str) -> list[str]:
        import yaml

        errors: list[str] = []
        check_workflows.check_ray_optional(yaml.safe_load(text), text, errors)
        return errors

    def test_repository_workflow_is_valid(self):
        self.assertEqual(self.errors_for(self.text()), [])

    def test_a_pull_request_trigger_is_reported(self):
        text = self.text().replace("  workflow_dispatch:\n", "  workflow_dispatch:\n  pull_request:\n")
        self.assertTrue(any("'pull_request' must not be used" in e for e in self.errors_for(text)))

    def test_a_secret_is_reported(self):
        text = self.text().replace("UV_FROZEN: '1'", "UV_FROZEN: '1'\n          TOKEN: ${{ secrets.GITHUB_TOKEN }}")
        self.assertTrue(any("must not reference secrets" in e for e in self.errors_for(text)))

    def test_the_equality_step_must_opt_in(self):
        text = self.text().replace("RAG_TEST_RAY: '1'", "RAG_TEST_RAY: '0'")
        self.assertTrue(any("RAG_TEST_RAY" in e for e in self.errors_for(text)))

    def test_the_ray_extra_must_be_synced_from_the_lock(self):
        text = self.text().replace(check_workflows.RAY_SYNC, "uv sync --directory rag-sidecar --extra ray")
        self.assertTrue(any(check_workflows.RAY_SYNC in e for e in self.errors_for(text)))

    def test_an_unpinned_action_is_reported(self):
        text = self.text().replace("actions/checkout@11d5960a326750d5838078e36cf38b85af677262", "actions/checkout@v4")
        self.assertTrue(any("40-hex commit sha" in e for e in self.errors_for(text)))

    def test_the_default_workflows_never_install_the_ray_extra(self):
        for path in (check_workflows.PR, check_workflows.NIGHTLY):
            errors: list[str] = []
            check_workflows.check_no_ray_extra(path.stem, path.read_text(encoding="utf-8"), errors)
            self.assertEqual(errors, [], path.name)
        errors = []
        check_workflows.check_no_ray_extra("pr-smoke", "run: uv sync --directory rag-sidecar --locked --extra ray", errors)
        self.assertEqual(len(errors), 1)


class NextBuildJobTest(unittest.TestCase):
    def job(self) -> dict:
        return check_workflows.load(check_workflows.PR)[0]["jobs"]["next-build"]

    def errors_for(self, job: dict | None) -> list[str]:
        errors: list[str] = []
        check_workflows.check_next_build(job, errors)
        return errors

    def test_repository_workflow_runs_next_build(self):
        self.assertIn("next-build", check_workflows.PR_JOBS)
        self.assertEqual(self.errors_for(self.job()), [])

    def test_missing_build_step_is_reported(self):
        job = self.job()
        job["steps"] = [step for step in job["steps"] if "next build" not in str(step.get("run", ""))]
        self.assertTrue(any("must run 'npx next build'" in e for e in self.errors_for(job)))

    def test_missing_install_is_reported(self):
        job = self.job()
        job["steps"] = [step for step in job["steps"] if "npm ci" not in str(step.get("run", ""))]
        self.assertTrue(any("npm ci" in e for e in self.errors_for(job)))

    def test_missing_placeholder_env_is_reported(self):
        job = self.job()
        del job["env"]["SUPABASE_SERVICE_ROLE_KEY"]
        self.assertTrue(any("SUPABASE_SERVICE_ROLE_KEY" in e for e in self.errors_for(job)))

    def test_a_secret_is_reported(self):
        job = self.job()
        job["env"]["SUPABASE_SERVICE_ROLE_KEY"] = "${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}"
        errors = self.errors_for(job)
        self.assertTrue(any("must not reference secrets" in e for e in errors), errors)

    def test_a_workflow_without_the_job_has_nothing_to_check(self):
        self.assertEqual(self.errors_for(None), [])


class TsJobsTest(unittest.TestCase):
    def jobs(self) -> dict:
        return check_workflows.load(check_workflows.PR)[0]["jobs"]

    def errors_for(self, jobs: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_ts_jobs(jobs, errors)
        return errors

    def test_repository_workflow_passes(self):
        jobs = self.jobs()
        self.assertNotIn("ts", jobs)
        for name in check_workflows.TS_JOB_NEEDLES:
            self.assertIn(name, check_workflows.PR_JOBS)
            self.assertIn(name, jobs)
        self.assertEqual(self.errors_for(jobs), [])

    def test_a_dropped_check_is_reported(self):
        jobs = self.jobs()
        jobs["ts-checks"]["steps"] = [s for s in jobs["ts-checks"]["steps"] if "next typegen" not in str(s.get("run", ""))]
        self.assertTrue(any("ts-checks is missing 'next typegen'" in e for e in self.errors_for(jobs)))

    def test_a_check_moved_to_another_job_is_reported(self):
        jobs = self.jobs()
        jobs["ts-db"]["steps"] = [s for s in jobs["ts-db"]["steps"] if "tests/rag-db/" not in str(s.get("run", ""))]
        jobs["ts-tsx"]["steps"].append({"run": "node --import tsx --test tests/rag-db/*.test.mts"})
        self.assertTrue(any("ts-db is missing" in e for e in self.errors_for(jobs)))

    def test_a_missing_shard_is_reported(self):
        jobs = self.jobs()
        jobs["ts-db"]["strategy"]["matrix"]["shard"] = ["1/4", "2/4", "3/4"]
        self.assertTrue(any("ts-db matrix.shard" in e for e in self.errors_for(jobs)))

    def test_a_shard_flag_not_from_the_matrix_is_reported(self):
        jobs = self.jobs()
        for step in jobs["ts-vitest"]["steps"]:
            run = str(step.get("run", ""))
            if "vitest run" in run:
                step["run"] = run.replace("--shard=${{ matrix.shard }}", "--shard=1/2")
        self.assertTrue(any("ts-vitest must pass scripts/ci/test-shards.mjs --shard=" in e for e in self.errors_for(jobs)))

    def test_vitest_index_sharding_instead_of_the_planner_is_reported(self):
        jobs = self.jobs()
        for step in jobs["ts-vitest"]["steps"]:
            if "vitest run" in str(step.get("run", "")):
                step["run"] = "npx vitest run --shard=${{ matrix.shard }}"
        errors = self.errors_for(jobs)
        self.assertTrue(any("ts-vitest must pass scripts/ci/test-shards.mjs --shard=" in e for e in errors))
        self.assertTrue(any("ts-vitest must split with" in e for e in errors))

    def test_vitest_shards_without_the_overlap_guard_or_durations_are_reported(self):
        for needle in ("--vitest ", "--durations=scripts/ci/vitest-durations.json "):
            jobs = self.jobs()
            for step in jobs["ts-vitest"]["steps"]:
                run = str(step.get("run", ""))
                if "vitest run" in run:
                    step["run"] = run.replace(needle, "")
            self.assertTrue(any(f"ts-vitest is missing '{needle.strip()}" in e for e in self.errors_for(jobs)), needle)

    def test_the_repository_vitest_shards_pass(self):
        self.assertFalse(any("ts-vitest" in e for e in self.errors_for(self.jobs())))

    def test_node_index_sharding_instead_of_the_planner_is_reported(self):
        jobs = self.jobs()
        for step in jobs["ts-db"]["steps"]:
            if "tests/rag-db/" in str(step.get("run", "")):
                step["run"] = "node --import tsx --test --test-shard=${{ matrix.shard }} tests/rag-db/*.test.mts"
        self.assertTrue(any("ts-db must pass scripts/ci/test-shards.mjs --shard=" in e for e in self.errors_for(jobs)))

    def test_an_unsharded_tsx_job_is_reported(self):
        jobs = self.jobs()
        del jobs["ts-tsx"]["strategy"]
        self.assertTrue(any("ts-tsx must list its shards" in e for e in self.errors_for(jobs)))

    def test_a_dropped_shard_planner_self_test_is_reported(self):
        jobs = self.jobs()
        jobs["ts-checks"]["steps"] = [s for s in jobs["ts-checks"]["steps"] if "test-shards.node-test" not in str(s.get("run", ""))]
        self.assertTrue(any("scripts/tests/test-shards.node-test.mjs" in e for e in self.errors_for(jobs)))

    def test_a_dropped_release_carry_test_is_reported(self):
        jobs = self.jobs()
        for step in jobs["ts-checks"]["steps"]:
            run = step.get("run")
            if isinstance(run, str) and "release-carry.node-test.mjs" in run:
                step["run"] = run.replace(" scripts/tests/release-carry.node-test.mjs", "")
        self.assertTrue(any("scripts/tests/release-carry.node-test.mjs" in e for e in self.errors_for(jobs)))

    def test_a_long_timeout_is_reported(self):
        jobs = self.jobs()
        jobs["ts-tsx"]["timeout-minutes"] = 60
        self.assertTrue(any("ts-tsx must set timeout-minutes" in e for e in self.errors_for(jobs)))

    def test_ts_db_may_take_up_to_its_own_cap_but_not_more(self):
        jobs = self.jobs()
        jobs["ts-db"]["timeout-minutes"] = 40
        self.assertFalse(any("ts-db must set timeout-minutes" in e for e in self.errors_for(jobs)))
        jobs["ts-db"]["timeout-minutes"] = 41
        self.assertTrue(any("ts-db must set timeout-minutes <= 40" in e for e in self.errors_for(jobs)))
        jobs["ts-db"].pop("timeout-minutes")
        self.assertTrue(any("ts-db must set timeout-minutes" in e for e in self.errors_for(jobs)))

    def test_ts_tsx_may_take_up_to_its_own_cap_but_not_more(self):
        jobs = self.jobs()
        jobs["ts-tsx"]["timeout-minutes"] = 30
        self.assertFalse(any("ts-tsx must set timeout-minutes" in e for e in self.errors_for(jobs)))
        jobs["ts-tsx"]["timeout-minutes"] = 31
        self.assertTrue(any("ts-tsx must set timeout-minutes <= 30" in e for e in self.errors_for(jobs)))

    def test_the_ts_db_cap_does_not_raise_the_other_jobs(self):
        jobs = self.jobs()
        jobs["ts-checks"]["timeout-minutes"] = 40
        self.assertTrue(any("ts-checks must set timeout-minutes <= 25" in e for e in self.errors_for(jobs)))

    def test_ts_vitest_may_take_up_to_its_own_cap_but_not_more(self):
        jobs = self.jobs()
        jobs["ts-vitest"]["timeout-minutes"] = 40
        self.assertFalse(any("ts-vitest must set timeout-minutes" in e for e in self.errors_for(jobs)))
        jobs["ts-vitest"]["timeout-minutes"] = 41
        self.assertTrue(any("ts-vitest must set timeout-minutes <= 40" in e for e in self.errors_for(jobs)))

    def test_the_root_ratchet_is_reported(self):
        jobs = self.jobs()
        jobs["ts-checks"]["steps"].append({"run": "node scripts/ci/tsc-ratchet.mjs --baseline scripts/ci/tsc-baseline.json"})
        self.assertTrue(any("must run plain tsc" in e for e in self.errors_for(jobs)))

    def test_continue_on_error_is_reported(self):
        jobs = self.jobs()
        jobs["ts-db"]["continue-on-error"] = True
        self.assertTrue(any("continue-on-error" in e for e in self.errors_for(jobs)))


QDRANT_REF = "qdrant/qdrant:v1.20.2@sha256:" + "a" * 64
WEAVIATE_REF = "semitechnologies/weaviate:1.40.7@sha256:" + "b" * 64
COMPOSE_FIXTURE = f"""
services:
  qdrant:
    image: {QDRANT_REF}
  weaviate:
    image: {WEAVIATE_REF}
"""
PULL_RUN = """for image in "$QDRANT_IMAGE" "$WEAVIATE_IMAGE"; do
  for attempt in 1 2 3; do
    docker pull "$image" && break
    if [ "$attempt" -eq 3 ]; then exit 1; fi
    sleep $((attempt * 20))
  done
done
"""


def canary_job() -> dict:
    return {
        "runs-on": "ubuntu-latest",
        "timeout-minutes": 20,
        "env": {"QDRANT_IMAGE": QDRANT_REF, "WEAVIATE_IMAGE": WEAVIATE_REF},
        "steps": [
            {"uses": "actions/checkout@" + "1" * 40},
            {"uses": "actions/setup-node@" + "2" * 40, "with": {"node-version": "22", "cache": "npm"}},
            {"run": "npm ci --ignore-scripts"},
            {"name": "Per-run keys", "run": 'echo "QDRANT_API_KEY=$(openssl rand -hex 24)" >> "$GITHUB_ENV"'},
            {"name": "Pull", "run": PULL_RUN},
            {"name": "Start", "run": 'docker run -d --name qdrant "$QDRANT_IMAGE"\ndocker run -d --name weaviate "$WEAVIATE_IMAGE"'},
            {
                "name": "Wait",
                "run": "for i in $(seq 1 60); do curl -sf http://127.0.0.1:6333/readyz && curl -sf http://127.0.0.1:8080/v1/.well-known/ready && exit 0; sleep 2; done; exit 1",
            },
            {
                "name": "Canary",
                "run": "npx vitest run tests/rag/canary",
                "env": {"CI_BACKEND_CANARY": "1", "RAG_CANARY_BACKENDS": "pgvector,weaviate,qdrant"},
            },
            {
                "name": "Conformance",
                "run": "npx vitest run tests/rag/backend-conformance",
                "env": {"CI_BACKEND_CANARY": "1", "RAG_CANARY_BACKENDS": "pgvector,weaviate,qdrant"},
            },
        ],
    }


class BackendCanaryJobTest(unittest.TestCase):
    def errors_for(self, job: dict | None, compose: str = COMPOSE_FIXTURE) -> list[str]:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "docker-compose.backends.yml"
            path.write_text(compose, encoding="utf-8")
            errors: list[str] = []
            check_workflows.check_backend_canary(job, errors, path)
            return errors

    def assert_reported(self, job: dict | None, needle: str, compose: str = COMPOSE_FIXTURE) -> None:
        errors = self.errors_for(job, compose)
        self.assertTrue(any(needle in e for e in errors), errors)

    def step(self, job: dict, name: str) -> dict:
        return next(s for s in job["steps"] if s.get("name") == name)

    def test_the_fixture_is_valid(self):
        self.assertEqual(self.errors_for(canary_job()), [])

    def test_repository_workflow_has_a_valid_job(self):
        self.assertIn("backend-canary", check_workflows.PR_JOBS)
        job = check_workflows.load(check_workflows.PR)[0]["jobs"].get("backend-canary")
        errors: list[str] = []
        check_workflows.check_backend_canary(job, errors)
        self.assertEqual(errors, [])

    def test_missing_job_is_reported(self):
        self.assert_reported(None, "backend-canary missing")

    def test_an_image_without_a_digest_is_reported(self):
        job = canary_job()
        job["env"]["QDRANT_IMAGE"] = "qdrant/qdrant:v1.20.2"
        self.assert_reported(job, "without an @sha256 digest")

    def test_a_literal_pull_without_a_digest_is_reported(self):
        job = canary_job()
        self.step(job, "Start")["run"] += "\ndocker pull semitechnologies/weaviate:latest"
        self.assert_reported(job, "without an @sha256 digest")

    def test_a_digest_other_than_the_compose_file_is_reported(self):
        job = canary_job()
        job["env"]["WEAVIATE_IMAGE"] = "semitechnologies/weaviate:1.40.7@sha256:" + "c" * 64
        self.assert_reported(job, "differs from docker-compose.backends.yml")

    def test_a_compose_digest_change_is_reported(self):
        self.assert_reported(canary_job(), "differs from docker-compose.backends.yml", COMPOSE_FIXTURE.replace("a" * 64, "d" * 64))

    def test_a_pull_without_a_retry_loop_is_reported(self):
        job = canary_job()
        self.step(job, "Pull")["run"] = 'docker pull "$QDRANT_IMAGE"\ndocker pull "$WEAVIATE_IMAGE"'
        self.assert_reported(job, "retry")

    def test_a_wrong_backend_list_is_reported(self):
        job = canary_job()
        self.step(job, "Canary")["env"]["RAG_CANARY_BACKENDS"] = "pgvector,qdrant"
        self.assert_reported(job, "RAG_CANARY_BACKENDS")

    def test_a_missing_canary_flag_is_reported(self):
        job = canary_job()
        self.step(job, "Canary")["env"]["CI_BACKEND_CANARY"] = "0"
        self.assert_reported(job, "CI_BACKEND_CANARY")

    def test_continue_on_error_is_reported(self):
        job = canary_job()
        job["continue-on-error"] = True
        self.assert_reported(job, "continue-on-error")
        job = canary_job()
        self.step(job, "Canary")["continue-on-error"] = True
        self.assert_reported(job, "continue-on-error")

    def test_a_job_condition_is_reported(self):
        job = canary_job()
        job["if"] = "contains(github.event.head_commit.message, 'canary')"
        self.assert_reported(job, "must run on every")

    def test_a_dropped_suite_is_reported(self):
        job = canary_job()
        job["steps"] = [s for s in job["steps"] if s.get("name") != "Conformance"]
        self.assert_reported(job, "tests/rag/backend-conformance")

    def test_canary_and_conformance_in_one_step_is_reported(self):
        job = canary_job()
        job["steps"] = [s for s in job["steps"] if s.get("name") != "Conformance"]
        self.step(job, "Canary")["run"] = "npx vitest run tests/rag/canary tests/rag/backend-conformance"
        self.assert_reported(job, "separate")

    def test_conformance_before_the_canary_is_reported(self):
        job = canary_job()
        canary, conformance = self.step(job, "Canary"), self.step(job, "Conformance")
        rest = [s for s in job["steps"] if s.get("name") not in ("Canary", "Conformance")]
        job["steps"] = rest + [conformance, canary]
        self.assert_reported(job, "after the canary")

    def test_a_conformance_step_without_the_backend_env_is_reported(self):
        job = canary_job()
        self.step(job, "Conformance")["env"]["RAG_CANARY_BACKENDS"] = "pgvector"
        self.assert_reported(job, "RAG_CANARY_BACKENDS")

    def test_a_missing_health_wait_is_reported(self):
        job = canary_job()
        job["steps"] = [s for s in job["steps"] if s.get("name") != "Wait"]
        self.assert_reported(job, "/readyz")

    def test_a_long_timeout_is_reported(self):
        job = canary_job()
        job["timeout-minutes"] = 30
        self.assert_reported(job, "timeout-minutes")

    def test_fixed_keys_are_reported(self):
        job = canary_job()
        job["steps"] = [s for s in job["steps"] if s.get("name") != "Per-run keys"]
        self.assert_reported(job, "openssl rand")

    def test_a_docker_hub_token_from_secrets_is_reported(self):
        text = check_workflows.PR.read_text(encoding="utf-8")
        text += "\n# docker login -u bot -p ${{ secrets.DOCKERHUB_TOKEN }}\n"
        errors = DbTestsStepTest.pr_errors(self, text)
        self.assertTrue(any("must not reference secrets." in e for e in errors), errors)


if __name__ == "__main__":
    unittest.main()


DAILY_IF = check_workflows.DAILY_IF
WEEKLY_IF = check_workflows.WEEKLY_IF
NIGHTLY_ON = {
    "workflow_dispatch": {"inputs": {"tier": {"type": "choice", "options": ["all", "daily", "weekly"], "default": "all"}}}
}


def weekly_fixture() -> dict:
    gate = "env.HAS_PRIVATE_EVAL == 'true'"
    return {
        "on": copy.deepcopy(NIGHTLY_ON),
        "jobs": {
            "weekly-report": {
                "if": WEEKLY_IF,
                "runs-on": "ubuntu-latest",
                "steps": [
                    {
                        "name": "Detect private eval data",
                        "run": (
                            'if [ -d eval/golden/private ] && [ -n "$(ls -A eval/golden/private)" ]; then\n'
                            '  echo "HAS_PRIVATE_EVAL=true" >> "$GITHUB_ENV"\n'
                            "else\n"
                            '  echo "HAS_PRIVATE_EVAL=false" >> "$GITHUB_ENV"\n'
                            '  echo "::notice::no private eval data on this runner, skipping weekly report"\n'
                            "fi\n"
                        ),
                    },
                    {"uses": "actions/checkout@" + "a" * 40, "if": gate, "with": {"clean": False}},
                    {"name": "Sync eval project", "if": gate, "run": "uv sync --directory eval --locked --all-extras"},
                    {"name": "Failure report", "if": gate, "run": "uv run --directory eval python -m rag_eval.failure_report --since x"},
                    {"name": "Drift", "if": gate, "run": "uv run --directory eval python -m rag_eval.drift --tenant t --set s"},
                    {"name": "Stale scan", "if": gate, "run": "uv run --directory eval python -m rag_eval.golden_set stale-scan --golden g"},
                    {"name": "Re-review", "if": gate, "run": "uv run --directory eval python -m rag_eval.golden_set re-review --golden g"},
                    {
                        "name": "Weekly report",
                        "if": gate,
                        "env": {"RAG_ADMIN_BEARER": "${{ secrets.RAG_ADMIN_BEARER }}"},
                        "run": "uv run --directory eval python -m rag_eval.weekly_report --since x",
                    },
                ],
            }
        },
    }


class WeeklyReportJobTest(unittest.TestCase):
    def errors_for(self, data: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_weekly_report(data, errors)
        return errors

    def steps(self, data: dict) -> list[dict]:
        return data["jobs"]["weekly-report"]["steps"]

    def test_the_fixture_is_valid(self):
        self.assertEqual(self.errors_for(weekly_fixture()), [])

    def test_repository_nightly_has_a_valid_weekly_job(self):
        self.assertEqual(self.errors_for(check_workflows.load(check_workflows.NIGHTLY)[0]), [])

    def test_missing_job_is_reported(self):
        data = weekly_fixture()
        del data["jobs"]["weekly-report"]
        self.assertTrue(any("'weekly-report' missing" in e for e in self.errors_for(data)))

    def test_missing_notice_step_is_reported(self):
        data = weekly_fixture()
        del self.steps(data)[0]
        self.assertTrue(any("first step" in e for e in self.errors_for(data)))

    def test_a_first_step_without_the_notice_is_reported(self):
        data = weekly_fixture()
        self.steps(data)[0]["run"] = self.steps(data)[0]["run"].replace("::notice::", "")
        self.assertTrue(any("first step" in e for e in self.errors_for(data)))

    def test_an_ungated_step_is_reported(self):
        data = weekly_fixture()
        del self.steps(data)[3]["if"]
        self.assertTrue(any("HAS_PRIVATE_EVAL == 'true'" in e for e in self.errors_for(data)))

    def test_an_upload_artifact_step_is_reported(self):
        data = weekly_fixture()
        self.steps(data).append(
            {"uses": "actions/upload-artifact@" + "b" * 40, "if": "env.HAS_PRIVATE_EVAL == 'true'", "with": {"path": "eval/golden/private"}}
        )
        self.assertTrue(any("upload" in e for e in self.errors_for(data)))

    def test_a_secret_interpolated_in_a_run_script_is_reported(self):
        data = weekly_fixture()
        self.steps(data)[4]["run"] += ' --base-url "${{ secrets.RAG_APP_BASE_URL }}"'
        self.assertTrue(any("not interpolated into run" in e for e in self.errors_for(data)))

    def test_both_reports_must_run(self):
        data = weekly_fixture()
        del self.steps(data)[3]
        self.assertTrue(any("rag_eval.failure_report" in e for e in self.errors_for(data)))

    def test_the_job_runs_only_on_the_weekly_tier(self):
        data = weekly_fixture()
        del data["jobs"]["weekly-report"]["if"]
        self.assertTrue(any("weekly tier" in e for e in self.errors_for(data)))

    def test_the_job_must_not_run_on_the_daily_tier(self):
        data = weekly_fixture()
        data["jobs"]["weekly-report"]["if"] = DAILY_IF
        self.assertTrue(any("weekly tier" in e for e in self.errors_for(data)))

    def test_checkout_must_keep_the_private_data(self):
        data = weekly_fixture()
        del self.steps(data)[1]["with"]
        self.assertTrue(any("clean: false" in e for e in self.errors_for(data)))


    def test_the_weekly_lifecycle_steps_must_run(self):
        for needle in ("rag_eval.drift", "golden_set stale-scan", "golden_set re-review"):
            data = weekly_fixture()
            data["jobs"]["weekly-report"]["steps"] = [s for s in self.steps(data) if needle not in str(s.get("run", ""))]
            self.assertTrue(any(needle in e for e in self.errors_for(data)), needle)

    def test_the_lifecycle_steps_run_before_the_weekly_report(self):
        data = weekly_fixture()
        steps = self.steps(data)
        steps.append(steps.pop(4))
        self.assertTrue(any("before the weekly report" in e for e in self.errors_for(data)))


TENANT_GATE = "env.HAS_PRIVATE_EVAL == 'true'"


def tenant_nightly_fixture() -> dict:
    return {
        "on": copy.deepcopy(NIGHTLY_ON),
        "jobs": {
            "tenant-nightly": {
                "if": DAILY_IF,
                "runs-on": "ubuntu-latest",
                "env": {"HAS_ADMIN_BEARER": "${{ secrets.RAG_ADMIN_BEARER != '' }}"},
                "steps": [
                    {
                        "name": "Detect private eval data and the admin token",
                        "run": (
                            'if [ "$HAS_ADMIN_BEARER" = "true" ] && [ -d eval/golden/private ] && [ -n "$(ls -A eval/golden/private)" ]; then\n'
                            '  echo "HAS_PRIVATE_EVAL=true" >> "$GITHUB_ENV"\n'
                            "else\n"
                            '  echo "HAS_PRIVATE_EVAL=false" >> "$GITHUB_ENV"\n'
                            f'  echo "{check_workflows.TENANT_NIGHTLY_SKIP_NOTICE}"\n'
                            "fi\n"
                        ),
                    },
                    {"uses": "actions/checkout@" + "a" * 40, "if": TENANT_GATE, "with": {"clean": False}},
                    {"name": "Sync eval project", "if": TENANT_GATE, "run": "uv sync --directory eval --locked --all-extras"},
                    {
                        "name": "Drain",
                        "if": TENANT_GATE,
                        "env": {"RAG_ADMIN_BEARER": "${{ secrets.RAG_ADMIN_BEARER }}", "RAG_APP_URL": "${{ secrets.RAG_APP_URL }}"},
                        "run": 'uv run --directory eval python -m rag_eval.tenant_nightly --drain --base-url "$RAG_APP_URL"',
                    },
                ],
            }
        },
    }


class TenantNightlyJobTest(unittest.TestCase):
    def errors_for(self, data: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_tenant_nightly(data, errors)
        return errors

    def steps(self, data: dict) -> list[dict]:
        return data["jobs"]["tenant-nightly"]["steps"]

    def test_the_fixture_is_valid(self):
        self.assertEqual(self.errors_for(tenant_nightly_fixture()), [])

    def test_repository_nightly_has_a_valid_tenant_nightly_job(self):
        self.assertEqual(self.errors_for(check_workflows.load(check_workflows.NIGHTLY)[0]), [])

    def test_missing_job_is_reported(self):
        data = tenant_nightly_fixture()
        del data["jobs"]["tenant-nightly"]
        self.assertTrue(any("'tenant-nightly' missing" in e for e in self.errors_for(data)))

    def test_an_ungated_step_is_reported(self):
        data = tenant_nightly_fixture()
        del self.steps(data)[3]["if"]
        self.assertTrue(any("HAS_PRIVATE_EVAL == 'true'" in e for e in self.errors_for(data)))

    def test_a_missing_skip_notice_is_reported(self):
        data = tenant_nightly_fixture()
        self.steps(data)[0]["run"] = self.steps(data)[0]["run"].replace("::notice::", "")
        self.assertTrue(any("first step" in e for e in self.errors_for(data)))

    def test_the_guard_must_require_the_admin_bearer(self):
        data = tenant_nightly_fixture()
        data["jobs"]["tenant-nightly"]["env"] = {}
        self.assertTrue(any("secrets.RAG_ADMIN_BEARER" in e for e in self.errors_for(data)))
        data = tenant_nightly_fixture()
        self.steps(data)[0]["run"] = self.steps(data)[0]["run"].replace('[ "$HAS_ADMIN_BEARER" = "true" ] && ', "")
        self.assertTrue(any("HAS_ADMIN_BEARER" in e for e in self.errors_for(data)))

    def test_a_secret_interpolated_in_a_run_script_is_reported(self):
        data = tenant_nightly_fixture()
        self.steps(data)[3]["run"] += ' --token "${{ secrets.RAG_ADMIN_BEARER }}"'
        self.assertTrue(any("not interpolated into run" in e for e in self.errors_for(data)))

    def test_an_upload_artifact_step_is_reported(self):
        data = tenant_nightly_fixture()
        self.steps(data).append({"uses": "actions/upload-artifact@" + "b" * 40, "if": TENANT_GATE, "with": {"path": "eval/golden/private"}})
        self.assertTrue(any("upload" in e for e in self.errors_for(data)))

    def test_the_drain_must_run(self):
        data = tenant_nightly_fixture()
        self.steps(data)[3]["run"] = "uv run --directory eval python -m rag_eval.tenant_nightly"
        self.assertTrue(any("--drain" in e for e in self.errors_for(data)))

    def test_the_bearer_reaches_the_drain_through_step_env(self):
        data = tenant_nightly_fixture()
        del self.steps(data)[3]["env"]
        self.assertTrue(any("step env" in e for e in self.errors_for(data)))

    def test_the_job_does_not_run_on_the_weekly_tier(self):
        data = tenant_nightly_fixture()
        del data["jobs"]["tenant-nightly"]["if"]
        self.assertTrue(any("daily tier" in e for e in self.errors_for(data)))


MONITOR_GATE = "env.HAS_MONITOR_SECRETS == 'true'"


def monitor_fixture() -> dict:
    return {
        "on": copy.deepcopy(NIGHTLY_ON),
        "jobs": {
            "monitor": {
                "if": DAILY_IF,
                "runs-on": "ubuntu-latest",
                "env": {
                    "HAS_MONITOR_SECRETS": "${{ secrets.NEXT_PUBLIC_SUPABASE_URL != '' && secrets.SUPABASE_SERVICE_ROLE_KEY != '' }}"
                },
                "steps": [
                    {
                        "name": "Skip notice",
                        "if": "env.HAS_MONITOR_SECRETS != 'true'",
                        "run": f'echo "{check_workflows.MONITOR_SKIP_NOTICE}"',
                    },
                    {"uses": "actions/checkout@" + "a" * 40, "if": MONITOR_GATE},
                    {"name": "Install Node dependencies", "if": MONITOR_GATE, "run": "npm ci --ignore-scripts"},
                    {
                        "name": "Daily monitor",
                        "if": MONITOR_GATE,
                        "env": {
                            "NEXT_PUBLIC_SUPABASE_URL": "${{ secrets.NEXT_PUBLIC_SUPABASE_URL }}",
                            "SUPABASE_SERVICE_ROLE_KEY": "${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}",
                            "RAG_MONITOR": "${{ vars.RAG_MONITOR }}",
                            "RAG_RETRIEVAL_LOG": "${{ vars.RAG_RETRIEVAL_LOG }}",
                            "LANGFUSE_ENABLED": "${{ vars.LANGFUSE_ENABLED }}",
                            "LANGFUSE_BASE_URL": "${{ vars.LANGFUSE_BASE_URL }}",
                            "LANGFUSE_PUBLIC_KEY": "${{ secrets.LANGFUSE_PUBLIC_KEY }}",
                            "LANGFUSE_SECRET_KEY": "${{ secrets.LANGFUSE_SECRET_KEY }}",
                        },
                        "run": "npm run rag:monitor",
                    },
                ],
            }
        },
    }


class MonitorJobTest(unittest.TestCase):
    def errors_for(self, data: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_monitor_job(data, errors)
        return errors

    def steps(self, data: dict) -> list[dict]:
        return data["jobs"]["monitor"]["steps"]

    def test_the_fixture_is_valid(self):
        self.assertEqual(self.errors_for(monitor_fixture()), [])

    def test_repository_nightly_has_a_valid_monitor_job(self):
        self.assertEqual(self.errors_for(check_workflows.load(check_workflows.NIGHTLY)[0]), [])

    def test_missing_job_is_reported(self):
        data = monitor_fixture()
        del data["jobs"]["monitor"]
        self.assertTrue(any("'monitor' missing" in e for e in self.errors_for(data)))

    def test_an_ungated_step_is_reported(self):
        data = monitor_fixture()
        del self.steps(data)[3]["if"]
        self.assertTrue(any("HAS_MONITOR_SECRETS == 'true'" in e for e in self.errors_for(data)))

    def test_a_missing_skip_notice_is_reported(self):
        data = monitor_fixture()
        del self.steps(data)[0]
        self.assertTrue(any("skip-notice" in e for e in self.errors_for(data)))

    def test_the_guard_needs_both_supabase_secrets(self):
        for secret in ("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"):
            data = monitor_fixture()
            job = data["jobs"]["monitor"]
            job["env"]["HAS_MONITOR_SECRETS"] = job["env"]["HAS_MONITOR_SECRETS"].replace(f"secrets.{secret} != ''", "true")
            self.assertTrue(any(f"secrets.{secret}" in e for e in self.errors_for(data)), secret)

    def test_a_secret_interpolated_in_a_run_script_is_reported(self):
        data = monitor_fixture()
        self.steps(data)[3]["run"] = 'SUPABASE_SERVICE_ROLE_KEY="${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}" npm run rag:monitor'
        self.assertTrue(any("not interpolated into run" in e for e in self.errors_for(data)))

    def test_the_secrets_reach_the_monitor_through_step_env(self):
        data = monitor_fixture()
        del self.steps(data)[3]["env"]["SUPABASE_SERVICE_ROLE_KEY"]
        self.assertTrue(any("SUPABASE_SERVICE_ROLE_KEY through step env" in e for e in self.errors_for(data)))

    def test_the_monitor_must_run(self):
        data = monitor_fixture()
        self.steps(data)[3]["run"] = "npm run lint"
        self.assertTrue(any("rag:monitor" in e for e in self.errors_for(data)))

    def test_an_upload_artifact_step_is_reported(self):
        data = monitor_fixture()
        self.steps(data).append({"uses": "actions/upload-artifact@" + "b" * 40, "if": MONITOR_GATE, "with": {"path": "out"}})
        self.assertTrue(any("upload" in e for e in self.errors_for(data)))

    def test_the_retrieval_log_and_langfuse_settings_reach_the_monitor_step(self):
        """Gap 1 (05.3-VERIFICATION): without RAG_RETRIEVAL_LOG the scheduled run returns log_off and evaluates nothing."""
        for name in check_workflows.MONITOR_STEP_ENV:
            data = monitor_fixture()
            del self.steps(data)[3]["env"][name]
            self.assertTrue(any(f"{name} through step env" in e for e in self.errors_for(data)), name)

    def test_a_hard_coded_monitor_setting_is_reported(self):
        for name, source in check_workflows.MONITOR_STEP_ENV.items():
            data = monitor_fixture()
            self.steps(data)[3]["env"][name] = "masked_query"
            self.assertTrue(any(f"${{{{ {source}.{name} }}}}" in e for e in self.errors_for(data)), name)

    def test_secrets_and_vars_are_not_swapped(self):
        data = monitor_fixture()
        self.steps(data)[3]["env"]["LANGFUSE_SECRET_KEY"] = "${{ vars.LANGFUSE_SECRET_KEY }}"
        self.assertTrue(any("${{ secrets.LANGFUSE_SECRET_KEY }}" in e for e in self.errors_for(data)))


SAMPLE_JOB = "weekly-sample"


def weekly_sample_fixture() -> dict:
    sample_env = {name: f"${{{{ {source}.{name} }}}}" for name, source in check_workflows.WEEKLY_SAMPLE_STEP_ENV.items()}
    return {
        "on": copy.deepcopy(NIGHTLY_ON),
        "jobs": {
            SAMPLE_JOB: {
                "if": WEEKLY_IF,
                "runs-on": "ubuntu-latest",
                "env": {
                    "HAS_MONITOR_SECRETS": "${{ secrets.NEXT_PUBLIC_SUPABASE_URL != '' && secrets.SUPABASE_SERVICE_ROLE_KEY != '' }}"
                },
                "steps": [
                    {
                        "name": "Skip notice",
                        "if": "env.HAS_MONITOR_SECRETS != 'true'",
                        "run": f'echo "{check_workflows.WEEKLY_SAMPLE_SKIP_NOTICE}"',
                    },
                    {"uses": "actions/checkout@" + "a" * 40, "if": MONITOR_GATE},
                    {"name": "Install Node dependencies", "if": MONITOR_GATE, "run": "npm ci --ignore-scripts"},
                    {
                        "name": "Weekly representative sample",
                        "if": MONITOR_GATE,
                        "continue-on-error": True,
                        "env": sample_env,
                        "run": "npm run rag:monitor -- sample",
                    },
                ],
            },
            "weekly-report": {
                "needs": [SAMPLE_JOB],
                "if": f"always() && {WEEKLY_IF}",
                "runs-on": "ubuntu-latest",
                "steps": [{"run": "true"}],
            },
        },
    }


class WeeklySampleJobTest(unittest.TestCase):
    """Gap 2 (05.3-VERIFICATION): the weekly representative sample and cluster refit run on a schedule, report-only."""

    def errors_for(self, data: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_weekly_sample_job(data, errors)
        return errors

    def steps(self, data: dict) -> list[dict]:
        return data["jobs"][SAMPLE_JOB]["steps"]

    def test_the_fixture_is_valid(self):
        self.assertEqual(self.errors_for(weekly_sample_fixture()), [])

    def test_repository_nightly_has_a_valid_weekly_sample_job(self):
        self.assertEqual(self.errors_for(check_workflows.load(check_workflows.NIGHTLY)[0]), [])

    def test_missing_job_is_reported(self):
        data = weekly_sample_fixture()
        del data["jobs"][SAMPLE_JOB]
        self.assertTrue(any(f"'{SAMPLE_JOB}' missing" in e for e in self.errors_for(data)))

    def test_it_runs_on_the_weekly_tier_only(self):
        data = weekly_sample_fixture()
        data["jobs"][SAMPLE_JOB]["if"] = DAILY_IF
        self.assertTrue(any("weekly tier" in e for e in self.errors_for(data)))

    def test_the_sample_must_run(self):
        data = weekly_sample_fixture()
        self.steps(data)[3]["run"] = "npm run rag:monitor"
        self.assertTrue(any("rag:monitor -- sample" in e for e in self.errors_for(data)))

    def test_the_sample_is_report_only(self):
        data = weekly_sample_fixture()
        del self.steps(data)[3]["continue-on-error"]
        self.assertTrue(any("continue-on-error: true" in e for e in self.errors_for(data)))

    def test_the_sample_settings_reach_the_step_from_secrets_and_vars(self):
        for name, source in check_workflows.WEEKLY_SAMPLE_STEP_ENV.items():
            data = weekly_sample_fixture()
            del self.steps(data)[3]["env"][name]
            self.assertTrue(any(f"{name} through step env" in e for e in self.errors_for(data)), name)
            data = weekly_sample_fixture()
            self.steps(data)[3]["env"][name] = "true"
            self.assertTrue(any(f"${{{{ {source}.{name} }}}}" in e for e in self.errors_for(data)), name)

    def test_an_ungated_step_is_reported(self):
        data = weekly_sample_fixture()
        del self.steps(data)[3]["if"]
        self.assertTrue(any("HAS_MONITOR_SECRETS == 'true'" in e for e in self.errors_for(data)))

    def test_the_weekly_report_waits_for_the_sample(self):
        data = weekly_sample_fixture()
        del data["jobs"]["weekly-report"]["needs"]
        self.assertTrue(any("needs" in e for e in self.errors_for(data)))
        data = weekly_sample_fixture()
        data["jobs"]["weekly-report"]["if"] = WEEKLY_IF
        self.assertTrue(any("always()" in e for e in self.errors_for(data)))

    def test_an_upload_artifact_step_is_reported(self):
        data = weekly_sample_fixture()
        self.steps(data).append({"uses": "actions/upload-artifact@" + "b" * 40, "if": MONITOR_GATE, "with": {"path": "out"}})
        self.assertTrue(any("upload" in e for e in self.errors_for(data)))


class NightlyTriggersTest(unittest.TestCase):
    def test_a_push_trigger_on_nightly_is_reported(self):
        data = check_workflows.load(check_workflows.NIGHTLY)[0]
        data = dict(data)
        data["on"] = {**check_workflows.triggers(data), "push": {"branches": ["main"]}}
        errors: list[str] = []
        check_workflows.check_nightly_triggers(data, errors)
        self.assertTrue(any("'push' must not be used" in e for e in errors))

    def test_the_repository_nightly_triggers_are_valid(self):
        errors: list[str] = []
        check_workflows.check_nightly_triggers(check_workflows.load(check_workflows.NIGHTLY)[0], errors)
        self.assertEqual(errors, [])


class OnlineJudgeMirrorTest(unittest.TestCase):
    def runner(self, data: dict) -> dict:
        return next(s for s in data["jobs"]["online-judge"]["steps"] if "rag_eval.online_judge" in str(s.get("run", "")))

    def errors_for(self, data: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_online_judge(data, errors)
        return errors

    def test_the_repository_online_judge_passes_the_mirror_inputs(self):
        self.assertEqual(self.errors_for(check_workflows.load(check_workflows.NIGHTLY)[0]), [])

    def test_the_mirror_inputs_must_reach_the_step_env(self):
        for name in ("RAG_APP_URL", "RAG_ADMIN_BEARER"):
            data = check_workflows.load(check_workflows.NIGHTLY)[0]
            self.runner(data).get("env", {}).pop(name, None)
            self.assertTrue(any(name in e for e in self.errors_for(data)), name)

    def test_the_base_url_flag_must_be_passed(self):
        data = check_workflows.load(check_workflows.NIGHTLY)[0]
        self.runner(data)["run"] = "uv run --directory eval python -m rag_eval.online_judge"
        self.assertTrue(any("--base-url" in e for e in self.errors_for(data)))


JUDGE_GATE = "env.HAS_JUDGE_KEYS == 'true'"


def judge_calibration_fixture() -> dict:
    return {
        "on": {"workflow_dispatch": None},
        "permissions": {"contents": "read"},
        "env": dict(check_workflows.TELEMETRY),
        "jobs": {
            "calibrate": {
                "runs-on": "ubuntu-latest",
                "env": {
                    "HAS_JUDGE_KEYS": (
                        "${{ secrets.OPENROUTER_API_KEY != '' && secrets.OPENAI_API_KEY != '' && vars.RAG_JUDGE_GENERATOR_MODEL != '' }}"
                    )
                },
                "steps": [
                    {"name": "Skip notice", "if": "env.HAS_JUDGE_KEYS != 'true'", "run": f'echo "{check_workflows.JUDGE_CALIBRATION_SKIP_NOTICE}"'},
                    {"uses": "actions/checkout@" + "a" * 40, "if": JUDGE_GATE},
                    {"name": "Sync eval project", "if": JUDGE_GATE, "run": "uv sync --directory eval --locked --all-extras"},
                    {
                        "name": "Seed calibration",
                        "if": JUDGE_GATE,
                        "env": {"OPENROUTER_API_KEY": "${{ secrets.OPENROUTER_API_KEY }}", "OPENAI_API_KEY": "${{ secrets.OPENAI_API_KEY }}"},
                        "run": (
                            'uv run --directory eval python -m rag_eval.judge_calibration run --seed-only --generator-model "$M" '
                            "--write --out eval/out/judge-calibration"
                        ),
                    },
                    {
                        "uses": "actions/upload-artifact@" + "b" * 40,
                        "if": f"always() && {JUDGE_GATE}",
                        "with": {"name": "judge-calibration", "path": "eval/config/judge-calibration.json\neval/out/judge-calibration\n"},
                    },
                ],
            }
        },
    }


class JudgeCalibrationWorkflowTest(unittest.TestCase):
    def errors_for(self, data: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_judge_calibration(data, errors)
        return errors

    def steps(self, data: dict) -> list[dict]:
        return data["jobs"]["calibrate"]["steps"]

    def test_the_fixture_is_valid(self):
        self.assertEqual(self.errors_for(judge_calibration_fixture()), [])

    def test_the_repository_workflow_exists_and_is_valid(self):
        self.assertTrue(check_workflows.JUDGE_CALIBRATION_WORKFLOW.exists())
        self.assertEqual(self.errors_for(check_workflows.load(check_workflows.JUDGE_CALIBRATION_WORKFLOW)[0]), [])

    def test_automatic_triggers_are_reported(self):
        for trigger, value in (
            ("schedule", [{"cron": "41 5 1 * *"}]),
            ("push", {"branches": ["main"]}),
            ("pull_request", None),
            ("pull_request_target", None),
            ("workflow_run", {"workflows": ["nightly"]}),
        ):
            data = judge_calibration_fixture()
            data["on"][trigger] = value
            self.assertTrue(any("only the manual workflow_dispatch trigger" in e and trigger in e for e in self.errors_for(data)), trigger)

    def test_a_missing_dispatch_is_reported(self):
        data = judge_calibration_fixture()
        del data["on"]["workflow_dispatch"]
        self.assertTrue(any("workflow_dispatch" in e for e in self.errors_for(data)))

    def test_write_permissions_are_reported(self):
        for scope in ("contents", "pull-requests"):
            data = judge_calibration_fixture()
            data["permissions"] = {"contents": "read", scope: "write"}
            self.assertTrue(any("write" in e for e in self.errors_for(data)), scope)
            data = judge_calibration_fixture()
            data["jobs"]["calibrate"]["permissions"] = {scope: "write"}
            self.assertTrue(any("write" in e for e in self.errors_for(data)), scope)

    def test_an_ungated_step_is_reported(self):
        data = judge_calibration_fixture()
        del self.steps(data)[3]["if"]
        self.assertTrue(any("HAS_JUDGE_KEYS == 'true'" in e for e in self.errors_for(data)))

    def test_a_missing_skip_notice_is_reported(self):
        data = judge_calibration_fixture()
        del self.steps(data)[0]
        self.assertTrue(any("skip-notice" in e for e in self.errors_for(data)))

    def test_the_guard_needs_the_judge_keys(self):
        for secret in ("OPENROUTER_API_KEY", "OPENAI_API_KEY"):
            data = judge_calibration_fixture()
            job = data["jobs"]["calibrate"]
            job["env"]["HAS_JUDGE_KEYS"] = job["env"]["HAS_JUDGE_KEYS"].replace(f"secrets.{secret} != ''", "true")
            self.assertTrue(any(f"secrets.{secret}" in e for e in self.errors_for(data)), secret)

    def test_a_secret_interpolated_in_a_run_script_is_reported(self):
        data = judge_calibration_fixture()
        self.steps(data)[3]["run"] += ' --key "${{ secrets.OPENAI_API_KEY }}"'
        self.assertTrue(any("not interpolated into run" in e for e in self.errors_for(data)))

    def test_the_seed_calibration_must_run(self):
        data = judge_calibration_fixture()
        self.steps(data)[3]["run"] = "uv run --directory eval python -m rag_eval.judge_calibration run --generator-model x"
        self.assertTrue(any("--seed-only" in e for e in self.errors_for(data)))

    def test_the_result_must_be_uploaded(self):
        data = judge_calibration_fixture()
        del self.steps(data)[4]
        self.assertTrue(any("artifact" in e for e in self.errors_for(data)))

    def test_private_files_must_not_be_uploaded(self):
        data = judge_calibration_fixture()
        self.steps(data)[4]["with"]["path"] += "eval/golden/private/judge-calibration\n"
        self.assertTrue(any("eval/golden/private" in e for e in self.errors_for(data)))

    def test_pushing_or_opening_a_pull_request_is_reported(self):
        for command in ("git push origin HEAD", "gh pr create --fill"):
            data = judge_calibration_fixture()
            self.steps(data)[3]["run"] += f" && {command}"
            self.assertTrue(any("pull request" in e for e in self.errors_for(data)), command)


class SidecarPythonJobTest(unittest.TestCase):
    """The sidecar tests need chunking, preflight and hidden-text together; a sync or run that names fewer removes the others."""

    def job(self) -> dict:
        return check_workflows.load(check_workflows.PR)[0]["jobs"]["python"]

    def errors_for(self, job: dict | None) -> list[str]:
        errors: list[str] = []
        check_workflows.check_python_job(job, errors)
        return errors

    def with_runs(self, *runs: str) -> dict:
        return {"steps": [{"run": run} for run in runs]}

    def test_repository_job_syncs_and_runs_every_test_extra(self):
        self.assertEqual(self.errors_for(self.job()), [])

    def test_a_later_sync_with_fewer_extras_is_reported(self):
        job = self.with_runs(
            "uv sync --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text",
            "uv sync --directory rag-sidecar --locked --extra preflight --extra hidden-text",
            "uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q",
        )
        self.assertTrue(any("sync must name every test extra (missing chunking)" in e for e in self.errors_for(job)))

    def test_a_pytest_run_with_one_extra_is_reported(self):
        job = self.with_runs(
            "uv sync --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text",
            "uv run --directory rag-sidecar --extra chunking pytest -q",
        )
        errors = self.errors_for(job)
        self.assertTrue(any("pytest run must name every test extra (missing preflight, hidden-text)" in e for e in errors))
        self.assertTrue(any("pytest run must use --locked" in e for e in errors))

    def test_the_docling_extra_is_reported(self):
        job = self.job()
        job["steps"].append({"run": "uv sync --directory rag-sidecar --locked --extra docling"})
        self.assertTrue(any("heavy docling extra" in e for e in self.errors_for(job)))


class DockerConfigCopiesTest(unittest.TestCase):
    def job(self) -> dict:
        return check_workflows.load(check_workflows.PR)[0]["jobs"]["docker-build"]

    def errors_for(self, job: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_docker_build(job, errors)
        return errors

    def test_repository_job_compares_every_sidecar_config_copy(self):
        self.assertIn("language-packs.json", check_workflows.sidecar_config_copies())
        self.assertEqual(self.errors_for(self.job()), [])

    def test_a_copy_left_out_of_the_comparison_is_reported(self):
        job = self.job()
        for step in job["steps"]:
            if "run" in step:
                step["run"] = str(step["run"]).replace(" hidden-text-rules.json", "")
        self.assertTrue(any("config/rag/hidden-text-rules.json" in e for e in self.errors_for(job)))


class AbsoluteGatesTest(unittest.TestCase):
    """D-06, O-1, O-2 (05.3-16): every CI tier carries the absolute gates; report mode only where the measurement says so."""

    def workflows(self) -> tuple[dict, dict]:
        return check_workflows.load(check_workflows.PR)[0], check_workflows.load(check_workflows.NIGHTLY)[0]

    def errors_for(self, pr: dict, nightly: dict, measurement: Path | None = None) -> list[str]:
        errors: list[str] = []
        if measurement is None:
            check_workflows.check_absolute_gates(pr, nightly, errors)
        else:
            check_workflows.check_absolute_gates(pr, nightly, errors, measurement_path=measurement)
        return errors

    def step(self, pr: dict, job: str, needle: str) -> dict:
        return next(step for step in pr["jobs"][job]["steps"] if needle in str(step.get("run", "")))

    def test_repository_workflows_carry_the_absolute_gates(self):
        self.assertEqual(self.errors_for(*self.workflows()), [])

    def test_report_only_tiers_come_from_the_measurement_record(self):
        tiers = check_workflows.report_only_outs(check_workflows.MEASUREMENT)
        self.assertIn("eval/out/negative", tiers)
        self.assertNotIn("eval/out/smoke-ingest", tiers)

    # Gap 3 (quick-53): the prechunked tiers enforce every check except the report-only ceilings the record lists.
    def test_report_only_checks_come_from_the_measurement_record(self):
        listed = check_workflows.report_only_checks_by_out(check_workflows.MEASUREMENT)
        expected = ["false_refusal_rate"]
        self.assertEqual(
            listed, {"eval/out/smoke": expected, "eval/out/smoke-legacy": expected, "eval/out/smoke-sec": expected}
        )
        self.assertNotIn("eval/out/smoke", check_workflows.report_only_outs(check_workflows.MEASUREMENT))

    def test_a_prechunked_step_without_its_report_only_list_is_reported(self):
        pr, nightly = self.workflows()
        step = self.step(pr, "eval-smoke", "npm run test-rag -- --out eval/out/smoke ")
        step["run"] = step["run"].replace(" --gates-report-only false_refusal_rate", "")
        errors = self.errors_for(pr, nightly)
        self.assertTrue(any("eval/out/smoke " in f"{e} " and "--gates-report-only false_refusal_rate" in e for e in errors), errors)

    def test_a_different_report_only_list_is_reported(self):
        pr, nightly = self.workflows()
        step = self.step(pr, "eval-smoke", "--out eval/out/smoke-sec")
        step["run"] = step["run"].replace("--gates-report-only false_refusal_rate", "--gates-report-only false_refusal_rate,false_answer_rate")
        errors = self.errors_for(pr, nightly)
        self.assertTrue(any("eval/out/smoke-sec" in e and "--gates-report-only" in e for e in errors), errors)

    def test_a_report_only_list_on_a_fully_enforced_tier_is_reported(self):
        pr, nightly = self.workflows()
        self.step(pr, "eval-smoke", "--fixture-mode ingest --out eval/out/smoke-ingest")["run"] += " --gates-report-only false_refusal_rate"
        errors = self.errors_for(pr, nightly)
        self.assertTrue(any("eval/out/smoke-ingest" in e and "--gates-report-only" in e for e in errors), errors)

    def test_report_mode_on_a_prechunked_tier_is_reported(self):
        pr, nightly = self.workflows()
        step = self.step(pr, "eval-smoke", "--out eval/out/smoke-legacy ")
        step["run"] = step["run"].replace("--out eval/out/smoke-legacy --gates-report-only false_refusal_rate", "--out eval/out/smoke-legacy --gates-mode report")
        errors = self.errors_for(pr, nightly)
        self.assertTrue(any("eval/out/smoke-legacy" in e and "report" in e for e in errors), errors)

    def test_an_ungated_smoke_step_is_reported(self):
        pr, nightly = self.workflows()
        self.step(pr, "eval-smoke", "--fixture-mode ingest --out eval/out/smoke-ingest")["run"] += " --no-gate"
        self.assertTrue(any("--no-gate" in e for e in self.errors_for(pr, nightly)))

    def test_report_mode_on_an_enforced_tier_is_reported(self):
        pr, nightly = self.workflows()
        self.step(pr, "eval-smoke", "--fixture-mode ingest --out eval/out/smoke-ingest")["run"] += " --gates-mode report"
        errors = self.errors_for(pr, nightly)
        self.assertTrue(any("eval/out/smoke-ingest" in e and "report" in e for e in errors), errors)

    def test_report_mode_on_the_prompt_control_is_reported(self):
        pr, nightly = self.workflows()
        step = self.step(pr, "gate-negative-control", "no-refusal-directive.overlay.json")
        step["run"] = step["run"].replace("--out eval/out/negative-prompt", "--out eval/out/negative-prompt --gates-mode report")
        self.assertTrue(any("eval/out/negative-prompt" in e for e in self.errors_for(pr, nightly)))

    def test_a_prompt_control_without_explicit_enforce_is_reported(self):
        pr, nightly = self.workflows()
        step = self.step(pr, "gate-negative-control", "no-refusal-directive.overlay.json")
        step["run"] = step["run"].replace(" --gates-mode enforce", "")
        self.assertTrue(any("--gates-mode enforce" in e for e in self.errors_for(pr, nightly)))

    def test_another_gates_file_is_reported(self):
        pr, nightly = self.workflows()
        self.step(pr, "eval-smoke", "npm run test-rag -- --out eval/out/smoke")["run"] += " --gates eval/out/lax-gates.json"
        self.assertTrue(any("quality-gates.json" in e for e in self.errors_for(pr, nightly)))

    def test_a_missing_prompt_control_is_reported(self):
        pr, nightly = self.workflows()
        job = pr["jobs"]["gate-negative-control"]
        job["steps"] = [step for step in job["steps"] if "no-refusal-directive.overlay.json" not in str(step.get("run", ""))]
        self.assertTrue(any("-eq 11" in e for e in self.errors_for(pr, nightly)))

    def test_a_prompt_control_without_exit_11_is_reported(self):
        pr, nightly = self.workflows()
        step = self.step(pr, "gate-negative-control", "no-refusal-directive.overlay.json")
        step["run"] = step["run"].replace('-eq 11', '-eq 10')
        self.assertTrue(any("-eq 11" in e for e in self.errors_for(pr, nightly)))

    def test_a_prompt_control_without_the_false_answer_check_is_reported(self):
        pr, nightly = self.workflows()
        step = self.step(pr, "gate-negative-control", "no-refusal-directive.overlay.json")
        step["run"] = "\n".join(line for line in step["run"].splitlines() if "false_answer_rate" not in line)
        self.assertTrue(any("false_answer_rate" in e for e in self.errors_for(pr, nightly)))

    def test_the_two_regression_controls_stay_required(self):
        pr, nightly = self.workflows()
        step = self.step(pr, "gate-negative-control", "--max-results 1")
        step["run"] = step["run"].replace('test "$code" -eq 10', 'test "$code" -ne 0')
        self.assertTrue(any("-eq 10" in e for e in self.errors_for(pr, nightly)))

    def test_a_python_job_without_the_manifest_verify_is_reported(self):
        for manifest in ("eval/fixtures/golden.manifest.json", "eval/fixtures/ingest/golden-ingest.manifest.json"):
            pr, nightly = self.workflows()
            job = pr["jobs"]["python"]
            for step in job["steps"]:
                if "golden_set verify" in str(step.get("run", "")):
                    step["run"] = "\n".join(line for line in step["run"].splitlines() if manifest not in line)
            self.assertTrue(any(manifest in e for e in self.errors_for(pr, nightly)), manifest)

    def test_a_judge_job_without_the_absolute_gate_is_reported(self):
        pr, nightly = self.workflows()
        job = nightly["jobs"]["judge"]
        job["steps"] = [step for step in job["steps"] if "rag_eval.absolute_gate" not in str(step.get("run", ""))]
        self.assertTrue(any("absolute_gate" in e for e in self.errors_for(pr, nightly)))

    def test_an_absolute_gate_step_without_the_keys_condition_is_reported(self):
        pr, nightly = self.workflows()
        step = self.step(nightly, "judge", "rag_eval.absolute_gate")
        step.pop("if", None)
        self.assertTrue(any("HAS_JUDGE_KEYS" in e for e in self.errors_for(pr, nightly)))

    def test_an_enforced_nightly_absolute_gate_is_reported(self):
        pr, nightly = self.workflows()
        step = self.step(nightly, "judge", "rag_eval.absolute_gate")
        step["run"] = step["run"].replace("--mode report", "--mode enforce")
        self.assertTrue(any("--mode report" in e for e in self.errors_for(pr, nightly)))

    def test_a_judge_job_without_the_stale_scan_is_reported(self):
        pr, nightly = self.workflows()
        job = nightly["jobs"]["judge"]
        job["steps"] = [step for step in job["steps"] if "stale-scan" not in str(step.get("run", ""))]
        self.assertTrue(any("stale-scan" in e for e in self.errors_for(pr, nightly)))

    def test_the_nightly_absolute_result_must_be_uploaded(self):
        pr, nightly = self.workflows()
        for step in nightly["jobs"]["judge"]["steps"]:
            if str(step.get("uses", "")).startswith("actions/upload-artifact@"):
                step["with"]["path"] = "eval/out/nightly/judge.json"
        self.assertTrue(any("absolute.json" in e for e in self.errors_for(pr, nightly)))

    def test_a_missing_or_unreadable_measurement_is_an_error(self):
        pr, nightly = self.workflows()
        with tempfile.TemporaryDirectory() as tmp:
            missing = Path(tmp) / "absent.json"
            self.assertTrue(any("absolute-gate-measurement" in e or "absent.json" in e for e in self.errors_for(pr, nightly, missing)))
            broken = Path(tmp) / "broken.json"
            broken.write_text("{not json", encoding="utf-8")
            self.assertTrue(any("broken.json" in e for e in self.errors_for(pr, nightly, broken)))


class ReleaseGateWorkflowTest(unittest.TestCase):
    """D-33, D-36, research F-3: one failing example per rule of check_release_gate."""

    def workflow(self) -> dict:
        import copy

        import yaml

        data = yaml.safe_load(check_workflows.RELEASE_GATE.read_text(encoding="utf-8"))
        return copy.deepcopy(data)

    def known_refs(self) -> set[str]:
        refs: set[str] = set()
        for path in (check_workflows.PR, check_workflows.NIGHTLY):
            refs.update(check_workflows.uses_refs(check_workflows.load(path)[0]))
        return refs

    def errors_for(self, data: dict, text: str | None = None) -> list[str]:
        import yaml

        errors: list[str] = []
        check_workflows.check_release_gate(data, text if text is not None else yaml.safe_dump(data), errors, self.known_refs())
        return errors

    def on(self, data: dict) -> dict:
        return data["on"] if "on" in data else data[True]

    def steps(self, data: dict) -> list[dict]:
        return data["jobs"]["gate"]["steps"]

    def step(self, data: dict, needle: str) -> dict:
        for job in data["jobs"].values():
            for s in job.get("steps") or []:
                if needle in str(s.get("run", "")):
                    return s
        raise AssertionError(f"no step runs {needle!r}")

    def job_steps(self, data: dict, name: str) -> list[dict]:
        job = data["jobs"].get(name)
        self.assertIsNotNone(job, f"job {name!r} missing")
        return job["steps"]

    def assert_error(self, data: dict, fragment: str, text: str | None = None) -> None:
        errors = self.errors_for(data, text)
        self.assertTrue(any(fragment in e for e in errors), f"no error containing {fragment!r} in {errors}")

    def test_repository_workflow_passes(self):
        text = check_workflows.RELEASE_GATE.read_text(encoding="utf-8")
        errors: list[str] = []
        check_workflows.check_release_gate(self.workflow(), text, errors, self.known_refs())
        self.assertEqual(errors, [])

    def test_top_level_statuses_write_fails(self):
        data = self.workflow()
        data["permissions"] = {"contents": "read", "statuses": "write"}
        self.assert_error(data, "top-level permissions")

    def test_job_named_like_the_status_fails(self):
        data = self.workflow()
        data["jobs"]["rag-release-gate"] = data["jobs"].pop("gate")
        self.assert_error(data, "no job may be named rag-release-gate")
        data = self.workflow()
        data["jobs"]["gate"]["name"] = "rag-release-gate"
        self.assert_error(data, "no job may be named rag-release-gate")

    def test_job_permissions_beyond_the_gate_set_fail(self):
        data = self.workflow()
        data["jobs"]["gate"]["permissions"]["contents"] = "write"
        self.assert_error(data, "permissions must be exactly")

    def test_pull_request_triggers_fail(self):
        for trigger in ("pull_request", "pull_request_target"):
            data = self.workflow()
            self.on(data)[trigger] = {"branches": ["main"]}
            self.assert_error(data, f"trigger '{trigger}' must not be used")

    def test_any_automatic_trigger_fails(self):
        for trigger in ("push", "release", "workflow_call"):
            data = self.workflow()
            self.on(data)[trigger] = {"branches": ["main"]} if trigger == "push" else {}
            self.assert_error(data, "only the manual workflow_dispatch trigger is allowed")

    def test_dispatch_inputs_are_required(self):
        data = self.workflow()
        self.on(data)["workflow_dispatch"]["inputs"]["sha"]["required"] = False
        self.assert_error(data, "required 'sha' input")
        data = self.workflow()
        del self.on(data)["workflow_dispatch"]["inputs"]["override_reason"]
        self.assert_error(data, "optional 'override_reason' input")

    def test_inputs_inside_run_fail(self):
        for expr in ("${{ inputs.sha }}", "${{ inputs.override_reason }}", "${{ github.event.inputs.sha }}"):
            data = self.workflow()
            self.step(data, "rag_eval.release_gate run")["run"] = f"uv run --directory eval python -m rag_eval.release_gate run --sha {expr}"
            self.assert_error(data, "only through env")

    def test_secret_inside_run_fails(self):
        data = self.workflow()
        self.step(data, "rag_eval.release_gate run")["run"] += " --key ${{ secrets.OPENAI_API_KEY }}"
        self.assert_error(data, "not interpolated into run")

    def test_missing_sha_validation_fails(self):
        data = self.workflow()
        self.steps(data).pop(0)
        self.assert_error(data, "must check GATE_SHA")

    def test_no_pending_post_before_the_gate_fails(self):
        data = self.workflow()
        steps = self.job_steps(data, "status-pending")
        pending = next(s for s in steps if "state=pending" in str(s.get("run", "")))
        steps.remove(pending)
        self.assert_error(data, "status-pending must post a pending rag-release-gate status")
        data = self.workflow()
        data["jobs"]["gate"].pop("needs", None)
        self.assert_error(data, "gate must need status-pending")

    def test_posting_step_without_always_fails(self):
        data = self.workflow()
        del self.step(data, "post-release-status.mjs")["if"]
        self.assert_error(data, "if: always()")
        data = self.workflow()
        self.step(data, "post-release-status.mjs")["if"] = "success()"
        self.assert_error(data, "if: always()")

    # T-05.3-391 (05.3-SECURITY.md fix 1-4)
    def test_the_gate_job_holds_no_write_permission(self):
        data = self.workflow()
        data["jobs"]["gate"]["permissions"]["statuses"] = "write"
        self.assert_error(data, "permissions must be exactly")
        self.assert_error(data, "only the status jobs")

    def test_the_gate_job_posts_no_status(self):
        data = self.workflow()
        self.steps(data).append({"name": "post", "env": {"GH_TOKEN": "${{ github.token }}"}, "run": 'gh api --method POST "repos/$GITHUB_REPOSITORY/statuses/$GATE_SHA" -f state=success'})
        self.assert_error(data, "job 'gate' must not post a commit status")
        data = self.workflow()
        self.steps(data).append({"if": "always()", "env": {"GH_TOKEN": "${{ github.token }}"}, "run": "node scripts/ci/post-release-status.mjs out.json"})
        self.assert_error(data, "job 'gate' must not post a commit status")

    def test_the_ancestor_check_runs_before_any_repository_code(self):
        for job in ("gate", "status-pending"):
            data = self.workflow()
            steps = self.job_steps(data, job)
            ancestor = next(s for s in steps if check_workflows.RELEASE_GATE_ANCESTOR in str(s.get("run", "")))
            steps.remove(ancestor)
            self.assert_error(data, f"job '{job}' must refuse a GATE_SHA that is not an ancestor of origin/main")
        data = self.workflow()
        steps = self.steps(data)
        ancestor = next(s for s in steps if check_workflows.RELEASE_GATE_ANCESTOR in str(s.get("run", "")))
        steps.remove(ancestor)
        steps.append(ancestor)
        self.assert_error(data, "before any step that runs repository code")

    def test_checkouts_do_not_persist_credentials(self):
        for job in ("gate", "status-pending", "status-final"):
            data = self.workflow()
            checkout = next(s for s in self.job_steps(data, job) if str(s.get("uses", "")).startswith("actions/checkout@"))
            checkout.setdefault("with", {})["persist-credentials"] = True
            self.assert_error(data, f"job '{job}': checkout must set persist-credentials: false")

    def test_the_gate_checkout_fetches_main_for_the_ancestor_check(self):
        data = self.workflow()
        checkout = next(s for s in self.steps(data) if str(s.get("uses", "")).startswith("actions/checkout@"))
        checkout["with"].pop("fetch-depth", None)
        self.assert_error(data, "fetch-depth: 0")

    def test_the_final_status_job_reads_only_the_result_artifact(self):
        data = self.workflow()
        self.job_steps(data, "status-final").insert(1, {"run": "npm ci --ignore-scripts"})
        self.assert_error(data, "job 'status-final' must run no repository install or gate code")
        data = self.workflow()
        steps = self.job_steps(data, "status-final")
        download = next(s for s in steps if check_workflows.RELEASE_GATE_DOWNLOAD in str(s.get("run", "")))
        steps.remove(download)
        self.assert_error(data, f"job 'status-final' must download the result with '{check_workflows.RELEASE_GATE_DOWNLOAD}'")

    def test_the_final_status_job_checks_out_its_own_sha(self):
        data = self.workflow()
        checkout = next(s for s in self.job_steps(data, "status-final") if str(s.get("uses", "")).startswith("actions/checkout@"))
        checkout["with"]["ref"] = "${{ env.GATE_SHA }}"
        self.assert_error(data, "job 'status-final': checkout must not set a ref")

    def test_the_final_status_job_waits_for_the_gate_and_always_runs(self):
        data = self.workflow()
        data["jobs"]["status-final"]["needs"] = ["status-pending"]
        self.assert_error(data, "status-final must need gate")
        data = self.workflow()
        data["jobs"]["status-final"]["if"] = "success()"
        self.assert_error(data, "status-final must run with if: always() && needs.status-pending.result == 'success'")

    def test_a_write_permission_outside_the_status_jobs_fails(self):
        data = self.workflow()
        data["jobs"]["extra"] = {"runs-on": "ubuntu-latest", "permissions": {"statuses": "write"}, "steps": [{"run": "true"}]}
        self.assert_error(data, "only the status jobs")

    def test_the_status_jobs_have_exact_permissions(self):
        data = self.workflow()
        data["jobs"]["status-final"]["permissions"]["contents"] = "write"
        self.assert_error(data, "job 'status-final' permissions must be exactly")

    def test_the_pending_status_carries_the_run_url(self):
        data = self.workflow()
        pending = self.step(data, "state=pending")
        pending["run"] = pending["run"].replace(check_workflows.RELEASE_GATE_TARGET_URL, "")
        self.assert_error(data, "target_url")

    def test_the_run_name_names_the_gated_sha(self):
        data = self.workflow()
        data.pop("run-name", None)
        self.assert_error(data, "run-name")

    def test_unpinned_or_unknown_action_fails(self):
        data = self.workflow()
        checkout = next(s for s in self.steps(data) if str(s.get("uses", "")).startswith("actions/checkout@"))
        checkout["uses"] = "actions/checkout@v4"
        self.assert_error(data, "pinned to a 40-hex commit sha")
        data = self.workflow()
        self.steps(data).append({"uses": "someone/new-action@" + "c" * 40})
        self.assert_error(data, "not a pinned action already used")
        text = check_workflows.RELEASE_GATE.read_text(encoding="utf-8").replace(" # v4.4.0", "", 1)
        import yaml

        self.assert_error(yaml.safe_load(text), "needs a '# vX.Y.Z' comment", text)

    def test_checkout_must_use_the_gate_sha(self):
        data = self.workflow()
        checkout = next(s for s in self.steps(data) if str(s.get("uses", "")).startswith("actions/checkout@"))
        del checkout["with"]
        self.assert_error(data, "checkout must check out ref")

    def test_override_takes_the_triggering_actor_through_env(self):
        data = self.workflow()
        del self.step(data, "rag_eval.release_gate override")["env"]["TRIGGERING_ACTOR"]
        self.assert_error(data, "github.triggering_actor")
        data = self.workflow()
        self.step(data, "rag_eval.release_gate override")["env"]["TRIGGERING_ACTOR"] = "${{ github.actor }}"
        self.assert_error(data, "github.triggering_actor")

    def test_judge_keys_reach_the_gate_through_step_env(self):
        data = self.workflow()
        del self.step(data, "rag_eval.release_gate run")["env"]["OPENAI_API_KEY"]
        self.assert_error(data, "receive OPENAI_API_KEY through step env")

    def test_concurrency_must_not_cancel(self):
        data = self.workflow()
        data["concurrency"]["cancel-in-progress"] = True
        self.assert_error(data, "cancel-in-progress false")

    def test_rerank_secret_reaches_only_the_gate_step(self):
        errors: list[str] = []
        check_workflows.check_rerank_secret_scope(errors)
        self.assertEqual(errors, [])
        text = check_workflows.RELEASE_GATE.read_text(encoding="utf-8")
        self.assertEqual(self.errors_for(self.workflow(), text), [])

    def test_rerank_secret_missing_from_the_gate_step_fails(self):
        data = self.workflow()
        del self.step(data, "rag_eval.release_gate run")["env"]["VOYAGE_API_KEY"]
        self.assert_error(data, "receive VOYAGE_API_KEY from repository secrets by name through step env")

    def test_rerank_secret_as_a_literal_fails(self):
        data = self.workflow()
        self.step(data, "rag_eval.release_gate run")["env"]["VOYAGE_API_KEY"] = "placeholder"
        self.assert_error(data, "receive VOYAGE_API_KEY from repository secrets by name through step env")

    def test_rerank_secret_from_another_secret_fails(self):
        data = self.workflow()
        self.step(data, "rag_eval.release_gate run")["env"]["VOYAGE_API_KEY"] = "${{ secrets.OPENROUTER_API_KEY }}"
        self.assert_error(data, "receive VOYAGE_API_KEY from repository secrets by name through step env")

    def test_rerank_secret_on_another_step_fails(self):
        data = self.workflow()
        other = self.step(data, "rag_eval.release_gate override")
        other.setdefault("env", {})["VOYAGE_API_KEY"] = "${{ secrets.VOYAGE_API_KEY }}"
        self.assert_error(data, "only the gate step may receive VOYAGE_API_KEY")

    def test_rerank_secret_named_in_another_steps_run_fails(self):
        data = self.workflow()
        self.step(data, "npm ci --ignore-scripts")["run"] = "npm ci --ignore-scripts # VOYAGE_API_KEY"
        self.assert_error(data, "only the gate step may receive VOYAGE_API_KEY")

    def test_rerank_secret_in_another_workflow_fails_the_scope_rule(self):
        import shutil

        src = check_workflows.ROOT / ".github" / "workflows"
        with tempfile.TemporaryDirectory() as tmp:
            copy_dir = Path(tmp) / "workflows"
            shutil.copytree(src, copy_dir)
            nightly = copy_dir / "nightly.yml"
            nightly.write_text(nightly.read_text(encoding="utf-8") + "# VOYAGE_API_KEY\n", encoding="utf-8")
            errors: list[str] = []
            check_workflows.check_rerank_secret_scope(errors, copy_dir)
        self.assertTrue(
            any("nightly.yml: VOYAGE_API_KEY may be referenced only in rag-release-gate.yml" in e for e in errors),
            errors,
        )

    def test_rerank_secret_absent_from_the_release_gate_fails_the_scope_rule(self):
        import shutil

        src = check_workflows.ROOT / ".github" / "workflows"
        with tempfile.TemporaryDirectory() as tmp:
            copy_dir = Path(tmp) / "workflows"
            shutil.copytree(src, copy_dir)
            gate = copy_dir / "rag-release-gate.yml"
            gate.write_text(gate.read_text(encoding="utf-8").replace("VOYAGE_API_KEY", "OTHER_NAME"), encoding="utf-8")
            errors: list[str] = []
            check_workflows.check_rerank_secret_scope(errors, copy_dir)
        self.assertTrue(any("must be passed to the gate step by name" in e for e in errors), errors)

    def test_rerank_flag_and_notice_pass_on_the_committed_workflow(self):
        text = check_workflows.RELEASE_GATE.read_text(encoding="utf-8")
        self.assertIn("HAS_RERANK_KEY", self.workflow()["jobs"]["gate"]["env"])
        self.assertEqual(self.errors_for(self.workflow(), text), [])

    def test_rerank_flag_missing_fails(self):
        data = self.workflow()
        del data["jobs"]["gate"]["env"]["HAS_RERANK_KEY"]
        self.assert_error(data, "job env HAS_RERANK_KEY must require secrets.VOYAGE_API_KEY")

    def test_rerank_flag_from_another_secret_fails(self):
        data = self.workflow()
        data["jobs"]["gate"]["env"]["HAS_RERANK_KEY"] = "${{ secrets.OPENROUTER_API_KEY != '' }}"
        self.assert_error(data, "job env HAS_RERANK_KEY must require secrets.VOYAGE_API_KEY")

    def _rerank_notice(self, data: dict) -> dict:
        return self.step(data, "::notice::reranker key not configured")

    def test_rerank_notice_step_missing_fails(self):
        data = self.workflow()
        notice = self._rerank_notice(data)
        data["jobs"]["gate"]["steps"] = [s for s in self.steps(data) if s is not notice]
        self.assert_error(data, "must print the reranker notice when HAS_RERANK_KEY is not true")

    def test_rerank_notice_text_changed_fails(self):
        data = self.workflow()
        self._rerank_notice(data)["run"] = 'echo "::notice::something else"'
        self.assert_error(data, "must print the reranker notice when HAS_RERANK_KEY is not true")

    def test_rerank_notice_without_the_flag_condition_fails(self):
        data = self.workflow()
        self._rerank_notice(data)["if"] = "inputs.override_reason == ''"
        self.assert_error(data, "must print the reranker notice when HAS_RERANK_KEY is not true")

    def test_rerank_gate_step_conditioned_on_the_flag_fails(self):
        data = self.workflow()
        gate = self.step(data, "rag_eval.release_gate run")
        gate["if"] = "inputs.override_reason == '' && env.HAS_RERANK_KEY == 'true'"
        self.assert_error(data, "the gate step must not be conditioned on HAS_RERANK_KEY")

    def test_rerank_notice_does_not_trip_the_echo_rule(self):
        self.assertIsNone(re.search(r"\becho\b.*\b(KEY|TOKEN|BEARER)\b", f'echo "{check_workflows.RERANK_SKIP_NOTICE}"'))


class ReleaseCarryWorkflowTest(unittest.TestCase):
    """Phase 5.3 D-77 to D-79 (plan 05.3-66): one failing example per carry-forward rule of the release-gate lint."""

    def workflow(self) -> dict:
        import copy

        import yaml

        return copy.deepcopy(yaml.safe_load(check_workflows.RELEASE_GATE.read_text(encoding="utf-8")))

    def errors_for(self, data: dict) -> list[str]:
        import yaml

        text = yaml.safe_dump(data)
        refs: set[str] = set()
        for path in (check_workflows.PR, check_workflows.NIGHTLY):
            refs.update(check_workflows.uses_refs(check_workflows.load(path)[0]))
        errors: list[str] = []
        check_workflows.check_release_gate(data, text, errors, refs)
        check_workflows.check_release_carry(data, text, errors)
        return errors

    def assert_error(self, data: dict, fragment: str) -> None:
        errors = self.errors_for(data)
        self.assertTrue(any(fragment in e for e in errors), f"no error containing {fragment!r} in {errors}")

    def inputs(self, data: dict) -> dict:
        on = data["on"] if "on" in data else data[True]
        return on["workflow_dispatch"]["inputs"]

    def decide_steps(self, data: dict) -> list[dict]:
        return data["jobs"]["decide"]["steps"]

    def step_with(self, steps: list[dict], needle: str) -> dict:
        return next(s for s in steps if needle in str(s.get("run", "")) or needle in str(s.get("uses", "")))

    def test_repository_workflow_passes_both_checks(self):
        text = check_workflows.RELEASE_GATE.read_text(encoding="utf-8")
        errors: list[str] = []
        data = self.workflow()
        refs: set[str] = set()
        for path in (check_workflows.PR, check_workflows.NIGHTLY):
            refs.update(check_workflows.uses_refs(check_workflows.load(path)[0]))
        check_workflows.check_release_gate(data, text, errors, refs)
        check_workflows.check_release_carry(data, text, errors)
        self.assertEqual(errors, [])

    def test_full_run_input_shape(self):
        for mutate in (
            lambda i: i.pop("full_run"),
            lambda i: i["full_run"].update(type="string"),
            lambda i: i["full_run"].update(default=True),
            lambda i: i["full_run"].update(required=True),
        ):
            data = self.workflow()
            mutate(self.inputs(data))
            self.assert_error(data, "optional boolean 'full_run' input")
        data = self.workflow()
        self.inputs(data)["extra"] = {"type": "string"}
        self.assert_error(data, "unexpected workflow_dispatch inputs ['extra']")

    def test_decide_missing_or_with_other_permissions(self):
        data = self.workflow()
        del data["jobs"]["decide"]
        self.assert_error(data, "job 'decide' missing")
        data = self.workflow()
        data["jobs"]["decide"]["permissions"] = {"contents": "read", "actions": "read", "statuses": "read"}
        self.assert_error(data, "job 'decide' permissions must be exactly")
        data = self.workflow()
        data["jobs"]["decide"]["permissions"]["statuses"] = "write"
        self.assert_error(data, "only the status jobs")

    def test_secrets_outside_gate_fail(self):
        for job in ("decide", "status-pending", "status-final"):
            data = self.workflow()
            data["jobs"][job].setdefault("env", {})["X"] = "${{ secrets.OPENROUTER_API_KEY }}"
            self.assert_error(data, "only the gate job may reference secrets")

    def test_decide_checkout_rules(self):
        data = self.workflow()
        self.step_with(self.decide_steps(data), "actions/checkout@")["with"]["ref"] = "${{ env.GATE_SHA }}"
        self.assert_error(data, "job 'decide': checkout must not set a ref")
        data = self.workflow()
        self.step_with(self.decide_steps(data), "actions/checkout@")["with"].pop("fetch-depth")
        self.assert_error(data, "job 'decide': checkout must set fetch-depth: 0")
        data = self.workflow()
        self.step_with(self.decide_steps(data), "actions/checkout@")["with"].pop("persist-credentials")
        self.assert_error(data, "job 'decide': checkout must set persist-credentials: false")

    def test_decide_validation_and_ancestor_steps(self):
        data = self.workflow()
        self.decide_steps(data).pop(0)
        self.assert_error(data, "the first step of decide must check GATE_SHA")
        data = self.workflow()
        steps = self.decide_steps(data)
        steps.remove(self.step_with(steps, "merge-base --is-ancestor"))
        self.assert_error(data, "job 'decide' must refuse a GATE_SHA that is not an ancestor")

    def test_decide_installs_nothing(self):
        for command in ("npm ci --ignore-scripts", "npm install", "npx tsx x", "uv sync", "python -c 1", "python3 x.py", "rag_eval"):
            data = self.workflow()
            self.decide_steps(data).insert(4, {"run": command})
            self.assert_error(data, "job 'decide' must install nothing")

    def test_decide_runs_the_cli_with_a_short_timeout_and_no_override(self):
        data = self.workflow()
        steps = self.decide_steps(data)
        steps.remove(self.step_with(steps, check_workflows.RELEASE_DECIDE_RUN))
        self.assert_error(data, "job 'decide' must run")
        for value in (11, None):
            data = self.workflow()
            if value is None:
                data["jobs"]["decide"].pop("timeout-minutes")
            else:
                data["jobs"]["decide"]["timeout-minutes"] = value
            self.assert_error(data, "job 'decide' must set timeout-minutes")
        data = self.workflow()
        data["jobs"]["decide"]["if"] = "always()"
        self.assert_error(data, "job 'decide' must run only without an override reason")

    def test_decision_output_comes_from_the_last_publish_step(self):
        data = self.workflow()
        steps = self.decide_steps(data)
        steps.append({"run": "true"})
        self.assert_error(data, "output 'decision' must come from its last step")
        data = self.workflow()
        data["jobs"]["decide"]["outputs"]["decision"] = "carried"
        self.assert_error(data, "output 'decision' must come from its last step")

    def test_decide_artifact_names(self):
        data = self.workflow()
        upload = self.step_with(self.decide_steps(data), "actions/upload-artifact@")
        upload["with"]["name"] = "rag-release-gate"
        self.assert_error(data, "job 'decide' must not upload under the result name")
        data = self.workflow()
        self.step_with(self.decide_steps(data), "actions/upload-artifact@").pop("if")
        self.assert_error(data, "must upload rag-release-gate-decision with if: always()")

    def test_full_run_inside_a_run_script_fails(self):
        data = self.workflow()
        self.decide_steps(data).insert(4, {"run": "echo ${{ inputs.full_run }}"})
        self.assert_error(data, "reach run scripts only through env")

    def test_gate_condition_is_exact(self):
        data = self.workflow()
        data["jobs"]["gate"]["needs"] = ["status-pending"]
        self.assert_error(data, "job 'gate' must run unless a succeeded decide said carried")
        exact = check_workflows.RELEASE_GATE_IF
        for variant in (
            None,
            exact.replace("!cancelled()", "always()"),
            exact.replace(" || needs.decide.result != 'success'", ""),
            exact.replace("inputs.override_reason != '' || ", ""),
            exact.replace(" || inputs.full_run", ""),
        ):
            data = self.workflow()
            if variant is None:
                data["jobs"]["gate"].pop("if")
            else:
                data["jobs"]["gate"]["if"] = variant
            self.assert_error(data, "job 'gate' must run unless a succeeded decide said carried")

    def test_gate_result_retention(self):
        for value in (None, 29):
            data = self.workflow()
            upload = next(
                s for s in data["jobs"]["gate"]["steps"] if str(s.get("uses", "")).startswith("actions/upload-artifact@")
            )
            if value is None:
                upload["with"].pop("retention-days")
            else:
                upload["with"]["retention-days"] = value
            self.assert_error(data, "retention-days of at least 30")

    def test_status_final_needs_decide_and_keeps_its_if(self):
        data = self.workflow()
        data["jobs"]["status-final"]["needs"] = ["status-pending", "gate"]
        self.assert_error(data, "status-final must need decide")
        data = self.workflow()
        data["jobs"]["status-final"]["if"] = "success()"
        self.assert_error(data, "status-final must run with if: always()")

    def test_status_final_env_and_download(self):
        for key in ("EXPECT_CARRIED", "RESULT_ARTIFACT"):
            data = self.workflow()
            data["jobs"]["status-final"]["env"].pop(key)
            self.assert_error(data, f"job 'status-final' env {key} must be")
            data = self.workflow()
            data["jobs"]["status-final"]["env"][key] = "${{ true }}"
            self.assert_error(data, f"job 'status-final' env {key} must be")
        data = self.workflow()
        download = self.step_with(data["jobs"]["status-final"]["steps"], "gh run download")
        download["run"] = 'gh run download "$GITHUB_RUN_ID" -n rag-release-gate -D eval/out/release || echo "::warning::no release gate result in this run"'
        self.assert_error(data, "must not name the artifact literally")
        self.assert_error(data, "job 'status-final' must download the result with")


class PrSmokeAggregateTest(unittest.TestCase):
    """D-37: one aggregate pr-smoke job that only real success satisfies, run on trunk and main pushes."""

    def workflow(self) -> dict:
        import yaml

        return yaml.safe_load(check_workflows.PR.read_text(encoding="utf-8"))

    def errors_for(self, data: dict) -> list[str]:
        import yaml

        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "pr-smoke.yml"
            path.write_text(yaml.safe_dump(data, sort_keys=False), encoding="utf-8")
            original = check_workflows.PR
            check_workflows.PR = path
            try:
                errors: list[str] = []
                check_workflows.check_pr_aggregate(check_workflows.load(path)[0], errors)
                return errors
            finally:
                check_workflows.PR = original

    def on(self, data: dict) -> dict:
        return data["on"] if "on" in data else data[True]

    def aggregate(self, data: dict) -> dict:
        return data["jobs"][check_workflows.AGGREGATE_JOB]

    def assert_error(self, data: dict, fragment: str) -> None:
        errors = self.errors_for(data)
        self.assertTrue(any(fragment in e for e in errors), f"no error containing {fragment!r} in {errors}")

    def test_repository_workflow_passes(self):
        self.assertEqual(self.errors_for(self.workflow()), [])

    def test_the_aggregate_is_a_checked_pr_job(self):
        self.assertIn(check_workflows.AGGREGATE_JOB, check_workflows.PR_JOBS)

    def test_missing_aggregate_fails(self):
        data = self.workflow()
        del data["jobs"][check_workflows.AGGREGATE_JOB]
        self.assert_error(data, "job 'pr-smoke' missing")

    def test_needs_missing_a_job_fails(self):
        data = self.workflow()
        self.aggregate(data)["needs"] = [n for n in self.aggregate(data)["needs"] if n != "docker-build"]
        self.assert_error(data, "needs must list every other job")

    def test_needs_missing_a_newly_added_job_fails(self):
        data = self.workflow()
        data["jobs"]["extra-job"] = {"runs-on": "ubuntu-latest", "steps": [{"run": "true"}]}
        self.assert_error(data, "extra-job")

    def test_without_always_fails(self):
        data = self.workflow()
        del self.aggregate(data)["if"]
        self.assert_error(data, "if: always()")
        data = self.workflow()
        self.aggregate(data)["if"] = "success()"
        self.assert_error(data, "if: always()")

    def test_a_step_accepting_skipped_fails(self):
        data = self.workflow()
        step = self.aggregate(data)["steps"][0]
        step["run"] = 'for r in $RESULTS; do case "$r" in success|skipped) ;; *) exit 1;; esac; done'
        self.assert_error(data, "skipped")

    def test_results_must_come_from_needs_through_env(self):
        data = self.workflow()
        self.aggregate(data)["steps"][0]["env"] = {"RESULTS": "success"}
        self.assert_error(data, "join(needs.*.result")

    def test_push_without_the_trunk_branch_fails(self):
        data = self.workflow()
        self.on(data)["push"] = {"branches": ["main"]}
        self.assert_error(data, "claude/ecstatic-hamilton-86gtwv")
        data = self.workflow()
        self.on(data)["push"] = {"branches": [check_workflows.TRUNK_BRANCH]}
        self.assert_error(data, "'main'")

    def test_a_secret_in_the_aggregate_fails(self):
        data = self.workflow()
        self.aggregate(data)["steps"][0]["env"]["TOKEN"] = "${{ secrets.GITHUB_TOKEN }}"
        self.assert_error(data, "secrets.")

    def run_loop(self, results: str) -> int:
        import subprocess

        step = self.aggregate(self.workflow())["steps"][0]
        proc = subprocess.run(["bash", "-c", step["run"]], env={"RESULTS": results, "PATH": "/usr/bin:/bin"}, capture_output=True, text=True)
        return proc.returncode

    def test_the_loop_rejects_a_skipped_job(self):
        self.assertNotEqual(self.run_loop("success success skipped"), 0)

    def test_the_loop_rejects_failure_and_cancelled(self):
        self.assertNotEqual(self.run_loop("success failure"), 0)
        self.assertNotEqual(self.run_loop("cancelled success"), 0)

    def test_the_loop_rejects_no_results(self):
        self.assertNotEqual(self.run_loop(""), 0)

    def test_the_loop_accepts_only_success(self):
        self.assertEqual(self.run_loop("success"), 0)
        self.assertEqual(self.run_loop("success success success"), 0)


class PromoteProductionWorkflowTest(unittest.TestCase):
    """D-35, O-5: one failing example per rule of check_promote_production."""

    def workflow(self) -> dict:
        import yaml

        return yaml.safe_load(check_workflows.PROMOTE.read_text(encoding="utf-8"))

    def known_refs(self) -> set[str]:
        refs: set[str] = set()
        for path in (check_workflows.PR, check_workflows.NIGHTLY):
            refs.update(check_workflows.uses_refs(check_workflows.load(path)[0]))
        return refs

    def errors_for(self, data: dict, text: str | None = None) -> list[str]:
        import yaml

        errors: list[str] = []
        check_workflows.check_promote_production(data, text if text is not None else yaml.safe_dump(data), errors, self.known_refs())
        return errors

    def on(self, data: dict) -> dict:
        return data["on"] if "on" in data else data[True]

    def job(self, data: dict) -> dict:
        return data["jobs"]["promote"]

    def step(self, data: dict) -> dict:
        return next(s for s in self.job(data)["steps"] if "promote-production.mjs" in str(s.get("run", "")))

    def assert_error(self, data: dict, fragment: str) -> None:
        errors = self.errors_for(data)
        self.assertTrue(any(fragment in e for e in errors), f"no error containing {fragment!r} in {errors}")

    def test_repository_workflow_passes(self):
        text = check_workflows.PROMOTE.read_text(encoding="utf-8")
        errors: list[str] = []
        check_workflows.check_promote_production(self.workflow(), text, errors, self.known_refs())
        self.assertEqual(errors, [])

    def test_the_promote_job_reads_the_gate_run(self):
        """T-05.3-391: promote-production.mjs resolves the bot status run, so the job needs actions: read and nothing more."""
        self.assertEqual(check_workflows.PROMOTE_JOB_PERMISSIONS, {"contents": "read", "statuses": "read", "actions": "read"})
        data = self.workflow()
        self.job(data)["permissions"].pop("actions", None)
        self.assert_error(data, "permissions must be exactly")

    def test_a_push_trigger_fails(self):
        data = self.workflow()
        self.on(data)["push"] = {"branches": ["main"]}
        self.assert_error(data, "workflow_dispatch only")

    def test_other_triggers_fail(self):
        for trigger in ("pull_request", "schedule", "workflow_run"):
            data = self.workflow()
            self.on(data)[trigger] = {}
            self.assert_error(data, "workflow_dispatch only")

    def test_sha_input_is_required_and_alone(self):
        data = self.workflow()
        self.on(data)["workflow_dispatch"]["inputs"]["sha"]["required"] = False
        self.assert_error(data, "required 'sha' input")
        data = self.workflow()
        self.on(data)["workflow_dispatch"]["inputs"]["force"] = {"type": "boolean"}
        self.assert_error(data, "unexpected workflow_dispatch inputs")

    def test_inputs_sha_inside_run_fails(self):
        data = self.workflow()
        self.step(data)["run"] = "node scripts/ci/promote-production.mjs --sha ${{ inputs.sha }}"
        self.assert_error(data, "only through env")

    def test_a_secret_inside_run_fails(self):
        data = self.workflow()
        self.step(data)["run"] += " && echo ${{ secrets.VERCEL_TOKEN }}"
        self.assert_error(data, "not interpolated into run")

    def test_a_write_permission_fails(self):
        data = self.workflow()
        self.job(data)["permissions"]["statuses"] = "write"
        self.assert_error(data, "permissions must be exactly")
        data = self.workflow()
        self.job(data)["permissions"]["contents"] = "write"
        self.assert_error(data, "permissions must be exactly")
        data = self.workflow()
        data["permissions"] = {"contents": "write"}
        self.assert_error(data, "top-level permissions")

    def test_env_must_carry_the_sha_and_the_vercel_settings(self):
        for key in ("PROMOTE_SHA", "GH_TOKEN", "VERCEL_TOKEN", "VERCEL_PROJECT_ID", "VERCEL_TEAM_ID"):
            data = self.workflow()
            del self.step(data)["env"][key]
            self.assert_error(data, key)
        data = self.workflow()
        self.step(data)["env"]["PROMOTE_SHA"] = "${{ github.sha }}"
        self.assert_error(data, "PROMOTE_SHA")

    def test_the_promote_command_is_required(self):
        data = self.workflow()
        self.step(data)["run"] = "echo nothing"
        self.assert_error(data, "no step runs")

    def test_checkout_of_the_promoted_sha_fails(self):
        data = self.workflow()
        checkout = next(s for s in self.job(data)["steps"] if str(s.get("uses", "")).startswith("actions/checkout@"))
        checkout.setdefault("with", {})["ref"] = "${{ inputs.sha }}"
        self.assert_error(data, "must not check out")

    def test_an_unknown_action_fails(self):
        data = self.workflow()
        self.job(data)["steps"].append({"uses": "someone/new-action@" + "d" * 40})
        self.assert_error(data, "not a pinned action already used")

    def test_concurrency_must_not_cancel(self):
        data = self.workflow()
        data["concurrency"]["cancel-in-progress"] = True
        self.assert_error(data, "cancel-in-progress false")


class Phase521SmokeJobTest(unittest.TestCase):
    """05.2.1-23 (D-62, D-78, D-88): the Phase 5.2.1 runs gate every pull request, and the negative control must fail."""

    def jobs(self) -> dict:
        return check_workflows.load(check_workflows.PR)[0]["jobs"]

    def errors_for(self, job: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_eval_smoke_p521(job, errors)
        return errors

    def step(self, job: dict, name: str) -> dict:
        return next(step for step in job["steps"] if f"eval/config/runs/{name}.json" in str(step.get("run", "")))

    def test_repository_workflow_gates_every_phase521_run(self):
        self.assertEqual(self.errors_for(self.jobs()[check_workflows.P521_JOB]), [])
        errors: list[str] = []
        check_workflows.check_pr(errors)
        self.assertEqual(errors, [])

    def test_a_missing_run_is_reported(self):
        for name in (*check_workflows.P521_GATED_RUNS, check_workflows.P521_NEGATIVE_CONTROL):
            job = self.jobs()[check_workflows.P521_JOB]
            job["steps"] = [step for step in job["steps"] if f"eval/config/runs/{name}.json" not in str(step.get("run", ""))]
            self.assertTrue(any(f"runs/{name}.json" in e for e in self.errors_for(job)), name)

    def test_a_gated_run_without_its_jq_check_or_softened_is_reported(self):
        for name in check_workflows.P521_GATED_RUNS:
            job = self.jobs()[check_workflows.P521_JOB]
            step = self.step(job, name)
            step["run"] = step["run"].replace(f"jq -e '.passed == true' eval/out/p521-{name}/gate.json", "true")
            self.assertTrue(any("must gate, fail the job" in e for e in self.errors_for(job)), name)
        job = self.jobs()[check_workflows.P521_JOB]
        self.step(job, "budget-overflow-v2")["continue-on-error"] = True
        self.assertTrue(any("budget-overflow-v2 step must gate" in e for e in self.errors_for(job)))

    def test_the_negative_control_must_assert_its_failure(self):
        for needle, replacement in (
            ('test "$code" -eq 10', "true"),
            ('select(.reason == "negative_control_failed"', 'select(.reason == "anything"'),
            ('select(.reason == "negative_control_passed")] | length == 0', 'select(.reason == "x")] | length == 0'),
        ):
            job = self.jobs()[check_workflows.P521_JOB]
            step = self.step(job, check_workflows.P521_NEGATIVE_CONTROL)
            step["run"] = step["run"].replace(needle, replacement)
            self.assertTrue(any("is the negative control" in e for e in self.errors_for(job)), needle)

    def test_outputs_must_be_uploaded_and_the_job_needed_by_the_aggregate(self):
        job = self.jobs()[check_workflows.P521_JOB]
        for step in job["steps"]:
            if str(step.get("uses", "")).startswith("actions/upload-artifact@"):
                step["with"]["path"] = "eval/out/p521-calc-tool-follow"
        self.assertTrue(any("must upload eval/out/p521-budget-overflow-v2" in e for e in self.errors_for(job)))
        data = check_workflows.load(check_workflows.PR)[0]
        data["jobs"]["pr-smoke"]["needs"] = [n for n in data["jobs"]["pr-smoke"]["needs"] if n != check_workflows.P521_JOB]
        errors: list[str] = []
        check_workflows.check_pr_aggregate(data, errors)
        self.assertTrue(any(check_workflows.P521_JOB in e for e in errors))

    def test_the_all_off_smoke_step_must_assert_paired_zero(self):
        job = self.jobs()["eval-smoke"]
        job["steps"] = [step for step in job["steps"] if check_workflows.SMOKE_ALL_ZERO not in str(step.get("run", ""))]
        errors: list[str] = []
        check_workflows.check_eval_smoke(job, errors)
        self.assertTrue(any("paired.all_zero" in e for e in errors), errors)


class CalcLiveNightlyJobTest(unittest.TestCase):
    """05.2.1-23 (D-78): the live calculation error rate without and with the tool, behind the generator key, not gated."""

    def nightly(self) -> dict:
        return check_workflows.load(check_workflows.NIGHTLY)[0]

    def errors_for(self, data: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_calc_live_nightly(data, errors)
        return errors

    def runner(self, data: dict, config: str) -> dict:
        steps = data["jobs"][check_workflows.CALC_LIVE_JOB]["steps"]
        return next(step for step in steps if f"--calc-live eval/config/runs/{config}.json" in str(step.get("run", "")))

    def test_repository_nightly_has_a_valid_calc_live_job(self):
        self.assertEqual(self.errors_for(self.nightly()), [])
        errors: list[str] = []
        check_workflows.check_nightly(errors)
        self.assertEqual(errors, [])

    def test_missing_job_or_run_is_reported(self):
        data = self.nightly()
        del data["jobs"][check_workflows.CALC_LIVE_JOB]
        self.assertTrue(any("'calc-live' missing" in e for e in self.errors_for(data)))
        for config, _ in check_workflows.CALC_LIVE_RUNS:
            data = self.nightly()
            steps = data["jobs"][check_workflows.CALC_LIVE_JOB]["steps"]
            data["jobs"][check_workflows.CALC_LIVE_JOB]["steps"] = [s for s in steps if config not in str(s.get("run", ""))]
            self.assertTrue(any(f"{config}.json" in e for e in self.errors_for(data)), config)

    def test_the_key_comes_from_secrets_by_name_and_every_run_step_is_gated(self):
        data = self.nightly()
        del self.runner(data, "calc-live-tool-on")["env"]["OPENROUTER_API_KEY"]
        self.assertTrue(any("OPENROUTER_API_KEY from repository secrets" in e for e in self.errors_for(data)))
        data = self.nightly()
        del self.runner(data, "calc-live-tool-off")["if"]
        self.assertTrue(any("skip-notice step of calc-live" in e for e in self.errors_for(data)))
        data = self.nightly()
        self.runner(data, "calc-live-tool-off")["run"] += " ${{ secrets.OPENROUTER_API_KEY }}"
        self.assertTrue(any("not interpolated into run" in e for e in self.errors_for(data)))


class NightlyManualOnlyTests(unittest.TestCase):
    """Owner decision 2026-11-28: nightly runs only by hand; the tier input keeps every job reachable."""

    def data(self) -> dict:
        import yaml

        return yaml.safe_load(check_workflows.NIGHTLY.read_text(encoding="utf-8"))

    def errors_for(self, data: dict) -> list[str]:
        errors: list[str] = []
        check_workflows.check_nightly_triggers(data, errors)
        return errors

    def test_repository_nightly_is_manual_only(self):
        self.assertEqual(self.errors_for(self.data()), [])

    def test_a_schedule_is_reported(self):
        data = self.data()
        check_workflows.triggers(data)["schedule"] = [{"cron": "0 3 * * *"}]
        self.assertTrue(any("'schedule' must not be used" in e for e in self.errors_for(data)))

    def test_a_missing_dispatch_is_reported(self):
        data = self.data()
        del check_workflows.triggers(data)["workflow_dispatch"]
        self.assertTrue(any("'workflow_dispatch' missing" in e for e in self.errors_for(data)))

    def test_the_tier_input_is_required(self):
        data = self.data()
        check_workflows.triggers(data)["workflow_dispatch"]["inputs"]["tier"]["options"] = ["daily", "weekly"]
        self.assertTrue(any("'tier'" in e for e in self.errors_for(data)))

    def test_a_job_without_a_tier_condition_is_reported(self):
        data = self.data()
        data["jobs"]["judge"]["if"] = "github.event.schedule != '23 4 * * 1'"
        self.assertTrue(any("job 'judge'" in e for e in self.errors_for(data)))
