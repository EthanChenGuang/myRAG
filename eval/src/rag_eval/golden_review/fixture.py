"""`run --fixture <private dir>`: the committed fixture through every layer with fake judges and no network call.

The fixture (eval/tests/fixtures/golden_review/) holds six invented items, a chunk export, two run files and a lexical
run file, the fake judges' answers, the owner's choices and a configuration with two judges of the drafter's vendor and
one independent judge. The items' language comes from the registry (the first pack written in Latin script), so the
fixture names no language. Running it twice into the same directory sends no second fake call and leaves the same files.
"""

import json
from dataclasses import dataclass
from pathlib import Path

from rag_sidecar.contracts.golden_review import (
    FixReference,
    OwnerDecision,
    OwnerDecisionFile,
)
from rag_sidecar.contracts.languages import LANGUAGE_CODES, get_language_pack

from rag_eval.draft import writer
from rag_eval.golden_io import write_private_atomic
from rag_eval.golden_review import pipeline
from rag_eval.golden_review.config import check_prompts, load_config
from rag_eval.golden_review.errors import EXIT_OK, exit_code_for, message_for
from rag_eval.golden_review.judges import FakeJudge
from rag_eval.golden_review.store import write_json
from rag_eval.paths import REPO_ROOT

FIXTURE_DIR = REPO_ROOT / "eval" / "tests" / "fixtures" / "golden_review"
LANGUAGE_TOKEN = "@language@"
FIXTURE_LISTS = (("pool-a", "lists/pool-a.jsonl"), ("pool-b", "lists/pool-b.jsonl"))
FIXTURE_LEXICAL = "lists/lexical.jsonl"
SOURCE = "source.jsonl"
DECISIONS_FILE = "fixture.json"


@dataclass(frozen=True)
class FixtureResult:
    exit_code: int
    judge_calls: int = 0


def fixture_language() -> str:
    return next(code for code in LANGUAGE_CODES if (pack := get_language_pack(code)) is not None and pack.script == "Latn")


def _decisions(queue, choices: dict) -> OwnerDecisionFile:
    decisions = []
    for entry in queue.entries:
        choice = choices.get(entry.item_id)
        if choice is None:
            continue
        fix = FixReference(judge=choice["judge"], index=choice["index"]) if choice["choice"] == "fix" else None
        decisions.append(OwnerDecision(item_id=entry.item_id, choice=choice["choice"], fix=fix))
    return OwnerDecisionFile(queue_sha256=queue.queue_sha256, decisions=decisions)


def run_fixture(out: Path, config_path: Path | None = None, fixture_dir: Path = FIXTURE_DIR) -> FixtureResult:
    try:
        return FixtureResult(EXIT_OK, _run(Path(out), config_path or fixture_dir / "config.json", fixture_dir))
    except Exception as exc:
        code = exit_code_for(exc)
        if code is None:
            raise
        print(f"[Golden Review] run: {message_for(exc)}")
        return FixtureResult(code)


def _run(out: Path, config_path: Path, fixture_dir: Path) -> int:
    writer.assert_private_path(out)
    config = load_config(config_path)
    check_prompts(config)
    run_dir = pipeline.ensure_run_dir(out)
    template = (fixture_dir / "golden.template.jsonl").read_text(encoding="utf-8")
    source = run_dir / SOURCE
    write_private_atomic(source, template.replace(LANGUAGE_TOKEN, fixture_language()).encode("utf-8"))
    lists = [(label, fixture_dir / rel) for label, rel in FIXTURE_LISTS]
    pipeline.run_prepare(run_dir, source, fixture_dir / "chunks.jsonl", lists, fixture_dir / FIXTURE_LEXICAL, config)
    table = json.loads((fixture_dir / "judges.json").read_text(encoding="utf-8"))
    clients = [FakeJudge(judge, table) for judge in config.judges]
    pipeline.run_judges(run_dir, config, clients)
    pipeline.run_consensus(run_dir, config)
    queue = pipeline.run_queue(run_dir, config)
    choices = json.loads((fixture_dir / "decisions.json").read_text(encoding="utf-8"))
    decisions_path = run_dir / pipeline.DECISIONS_DIR / DECISIONS_FILE
    write_json(decisions_path, _decisions(queue, choices))
    pipeline.run_decide(run_dir, config, source, decisions_path)
    pipeline.run_judges(run_dir, config, clients, "fix")
    report = pipeline.run_assemble(run_dir, config, source, run_dir / pipeline.REVIEWED)
    for line in pipeline.report_lines(report):
        print(f"[Golden Review] {line}")
    return sum(client.calls for client in clients)
